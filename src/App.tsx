import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import {
  ChevronRight,
  FolderPlus,
  LayoutGrid,
  List,
  Menu,
  Search,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { BucketSidebar } from './components/BucketSidebar';
import {
  ConfirmDeleteModal,
  CreateBucketModal,
  CreateFolderModal,
  FilePreviewModal,
} from './components/StorageModals';
import { StorageTable } from './components/StorageTable';
import {
  createBucketApi,
  createFolderApi,
  deleteBucketApi,
  deleteFileApi,
  deleteFolderApi,
  fetchStorage,
  uploadFileApi,
} from './lib/api';
import {
  buildFolderBreadcrumbs,
  buildFolderPathString,
  computeBucketUsage,
  formatBytes,
  searchStoredFiles,
  type FolderItem,
  type StorageSnapshot,
  type StoredFileItem,
} from './lib/storageLogic';

type DeleteTarget =
  | { kind: 'bucket'; id: string; name: string }
  | { kind: 'folder'; folder: FolderItem }
  | { kind: 'file'; file: StoredFileItem };

export default function App() {
  const [snapshot, setSnapshot] = useState<StorageSnapshot>({ buckets: [], folders: [], files: [] });
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [selectedBucketId, setSelectedBucketId] = useState<string | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'bucket' | 'all'>('all');
  const [extensionFilter, setExtensionFilter] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');

  const [createBucketOpen, setCreateBucketOpen] = useState(false);
  const [createFolderOpen, setCreateFolderOpen] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);
  const [previewFile, setPreviewFile] = useState<StoredFileItem | null>(null);

  const [isDragging, setIsDragging] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [notice, setNotice] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    let active = true;
    fetchStorage()
      .then((data) => {
        if (!active) return;
        setSnapshot(data);
        if (data.buckets.length > 0) {
          setSelectedBucketId(data.buckets[0].id);
        }
        setLoading(false);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setLoadError(err instanceof Error ? err.message : 'Gagal memuat data penyimpanan.');
        setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 4000);
    return () => window.clearTimeout(timer);
  }, [notice]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setCreateBucketOpen(false);
        setCreateFolderOpen(false);
        setDeleteTarget(null);
        setPreviewFile(null);
        setMobileSidebarOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const activeBucket = useMemo(
    () => snapshot.buckets.find((b) => b.id === selectedBucketId) ?? null,
    [snapshot.buckets, selectedBucketId],
  );

  const bucketFolders = useMemo(
    () => (activeBucket ? snapshot.folders.filter((f) => f.bucketId === activeBucket.id) : []),
    [snapshot.folders, activeBucket],
  );

  const breadcrumbs = useMemo(
    () => buildFolderBreadcrumbs(bucketFolders, currentFolderId),
    [bucketFolders, currentFolderId],
  );

  const currentFolders = useMemo(
    () =>
      bucketFolders
        .filter((f) => f.parentFolderId === currentFolderId)
        .sort((a, b) => a.name.localeCompare(b.name)),
    [bucketFolders, currentFolderId],
  );

  const currentFiles = useMemo(
    () =>
      activeBucket
        ? snapshot.files
            .filter((f) => f.bucketId === activeBucket.id && f.folderId === currentFolderId)
            .sort((a, b) => a.name.localeCompare(b.name))
        : [],
    [snapshot.files, activeBucket, currentFolderId],
  );

  const currentPath = useMemo(() => {
    if (!activeBucket) return '';
    return buildFolderPathString(activeBucket.name, bucketFolders, currentFolderId);
  }, [activeBucket, bucketFolders, currentFolderId]);

  const isSearching = searchQuery.trim().length > 0;

  const searchResults = useMemo(() => {
    if (!isSearching) return [];
    return searchStoredFiles(snapshot, searchQuery, {
      bucketId: searchScope === 'bucket' ? selectedBucketId : null,
      extensionFilter,
    });
  }, [isSearching, snapshot, searchQuery, searchScope, selectedBucketId, extensionFilter]);

  const activeBucketUsage = useMemo(() => {
    if (!activeBucket) return { bytes: 0, fileCount: 0 };
    return computeBucketUsage(activeBucket.id, snapshot.files);
  }, [activeBucket, snapshot.files]);

  const handleSelectBucket = (bucketId: string) => {
    setSelectedBucketId(bucketId);
    setCurrentFolderId(null);
    setSearchQuery('');
    setExtensionFilter(null);
  };

  const handleCreateBucket = async (name: string, description: string) => {
    setSubmitting(true);
    setModalError(null);
    try {
      const result = await createBucketApi(name, description);
      setSnapshot(result.snapshot);
      setSelectedBucketId(result.bucketId);
      setCurrentFolderId(null);
      setSearchQuery('');
      setCreateBucketOpen(false);
      setNotice({ type: 'success', text: `Bucket "${name.trim().toLowerCase()}" berhasil dibuat.` });
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleCreateFolder = async (name: string) => {
    if (!activeBucket) return;
    setSubmitting(true);
    setModalError(null);
    try {
      const result = await createFolderApi(activeBucket.id, currentFolderId, name);
      setSnapshot(result.snapshot);
      setCreateFolderOpen(false);
      setNotice({ type: 'success', text: `Folder "${name.trim()}" berhasil dibuat.` });
    } catch (err: unknown) {
      setModalError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleUploadFiles = async (fileList: FileList | File[]) => {
    if (!activeBucket) return;
    const files = Array.from(fileList);
    if (files.length === 0) return;

    setUploadingCount(files.length);
    try {
      let latestSnapshot = snapshot;
      for (const file of files) {
        latestSnapshot = await uploadFileApi(activeBucket.id, currentFolderId, file);
      }
      setSnapshot(latestSnapshot);
      setNotice({
        type: 'success',
        text:
          files.length === 1
            ? `File "${files[0].name}" berhasil diunggah.`
            : `${files.length} file berhasil diunggah ke ${currentPath}`,
      });
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal mengunggah file.',
      });
    } finally {
      setUploadingCount(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setSubmitting(true);
    try {
      let updated: StorageSnapshot;
      if (deleteTarget.kind === 'bucket') {
        updated = await deleteBucketApi(deleteTarget.id);
        if (selectedBucketId === deleteTarget.id) {
          setSelectedBucketId(updated.buckets[0]?.id ?? null);
          setCurrentFolderId(null);
        }
        setNotice({ type: 'success', text: `Bucket "${deleteTarget.name}" telah dihapus.` });
      } else if (deleteTarget.kind === 'folder') {
        updated = await deleteFolderApi(deleteTarget.folder.id);
        if (currentFolderId === deleteTarget.folder.id) {
          setCurrentFolderId(deleteTarget.folder.parentFolderId);
        }
        setNotice({ type: 'success', text: `Folder "${deleteTarget.folder.name}" telah dihapus.` });
      } else {
        updated = await deleteFileApi(deleteTarget.file.id);
        setNotice({ type: 'success', text: `File "${deleteTarget.file.name}" telah dihapus.` });
      }
      setSnapshot(updated);
      setDeleteTarget(null);
    } catch (err: unknown) {
      setNotice({
        type: 'error',
        text: err instanceof Error ? err.message : 'Gagal menghapus item.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    if (!activeBucket) return;
    setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    if (!activeBucket) return;
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files);
    }
  };

  const deleteModalInfo = (() => {
    if (!deleteTarget) return { title: '', message: '', confirmLabel: 'Hapus' };
    if (deleteTarget.kind === 'bucket') {
      const usage = computeBucketUsage(deleteTarget.id, snapshot.files);
      return {
        title: `Hapus bucket "${deleteTarget.name}"?`,
        message:
          usage.fileCount > 0
            ? `Bucket ini berisi ${usage.fileCount} file (${formatBytes(usage.bytes)}). Seluruh folder dan file di dalamnya akan dihapus permanen.`
            : 'Bucket ini akan dihapus permanen dari penyimpanan.',
        confirmLabel: 'Hapus bucket',
      };
    }
    if (deleteTarget.kind === 'folder') {
      return {
        title: `Hapus folder "${deleteTarget.folder.name}"?`,
        message: 'Seluruh subfolder dan file di dalam folder ini akan dihapus permanen.',
        confirmLabel: 'Hapus folder',
      };
    }
    return {
      title: `Hapus file "${deleteTarget.file.name}"?`,
      message: 'File ini akan dihapus permanen dari bucket.',
      confirmLabel: 'Hapus file',
    };
  })();

  const previewLocationPath = previewFile
    ? buildFolderPathString(
        snapshot.buckets.find((b) => b.id === previewFile.bucketId)?.name ?? 'bucket',
        snapshot.folders,
        previewFile.folderId,
      )
    : '';

  return (
    <div className="h-screen w-full flex bg-[#0E1411] text-[#F4F3EE] overflow-hidden">
      <BucketSidebar
        buckets={snapshot.buckets}
        files={snapshot.files}
        selectedBucketId={selectedBucketId}
        mobileOpen={mobileSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => {
          setModalError(null);
          setCreateBucketOpen(true);
        }}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full bg-[#0E1411]">
        {/* Top Workspace Bar */}
        <header className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 px-4 sm:px-6 py-3.5 bg-[#131A17]">
          <div className="flex items-center gap-2 min-w-0">
            <button
              type="button"
              onClick={() => setMobileSidebarOpen(true)}
              aria-label="Buka daftar bucket"
              className="md:hidden inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-white/15 text-[#E4E7E5] hover:bg-white/10 cursor-pointer"
            >
              <Menu className="h-4 w-4" aria-hidden="true" />
            </button>

            <nav aria-label="Lokasi folder" className="flex items-center gap-1 min-w-0 text-sm">
              {activeBucket ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setCurrentFolderId(null);
                      setSearchQuery('');
                    }}
                    className={`font-medium truncate max-w-[180px] sm:max-w-[240px] cursor-pointer ${
                      breadcrumbs.length === 0
                        ? 'text-[#F6F5F0] font-semibold'
                        : 'text-[#8D9992] hover:text-white'
                    }`}
                  >
                    {activeBucket.name}
                  </button>
                  {breadcrumbs.map((crumb, idx) => {
                    const isLast = idx === breadcrumbs.length - 1;
                    return (
                      <span key={crumb.id} className="inline-flex items-center gap-1 min-w-0">
                        <ChevronRight className="h-4 w-4 text-[#6E7C74] shrink-0" aria-hidden="true" />
                        <button
                          type="button"
                          onClick={() => {
                            setCurrentFolderId(crumb.id);
                            setSearchQuery('');
                          }}
                          className={`truncate max-w-[160px] cursor-pointer ${
                            isLast
                              ? 'font-semibold text-[#F6F5F0]'
                              : 'text-[#8D9992] hover:text-white'
                          }`}
                        >
                          {crumb.name}
                        </button>
                      </span>
                    );
                  })}
                </>
              ) : (
                <span className="font-semibold text-[#E4E7E5]">Pilih atau buat bucket</span>
              )}
            </nav>
          </div>

          {/* Search & Primary Actions */}
          <div className="flex flex-wrap items-center gap-2 w-full lg:w-auto justify-end">
            <div className="relative w-full sm:w-56">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#7D8A82]"
                aria-hidden="true"
              />
              <input
                type="text"
                role="searchbox"
                aria-label="Cari nama file"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari nama..."
                className="w-full rounded-lg border border-white/15 bg-[#0E1411] pl-8 pr-8 py-1.5 text-sm text-[#F4F3EE] placeholder:text-[#6E7C74] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="Bersihkan pencarian"
                  className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-[#8D9992] hover:text-white cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" aria-hidden="true" />
                </button>
              )}
            </div>

            <button
              type="button"
              disabled={!activeBucket}
              onClick={() => {
                setModalError(null);
                setCreateFolderOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#18211D] px-3 py-1.5 text-sm font-medium text-[#E4E7E5] hover:bg-[#1F2B25] disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FolderPlus className="h-4 w-4 text-[#9CA8A1]" aria-hidden="true" />
              <span>Folder baru</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              multiple
              aria-label="Pilih file untuk diunggah"
              className="hidden"
              onChange={(e) => {
                if (e.target.files) {
                  void handleUploadFiles(e.target.files);
                }
              }}
            />
            <button
              type="button"
              disabled={!activeBucket || uploadingCount > 0}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>{uploadingCount > 0 ? 'Mengunggah...' : 'Unggah file'}</span>
            </button>

            <button
              type="button"
              disabled={!activeBucket}
              onClick={() => {
                if (activeBucket) {
                  setDeleteTarget({ kind: 'bucket', id: activeBucket.id, name: activeBucket.name });
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-red-400/25 bg-red-500/10 px-3 py-1.5 text-sm font-medium text-red-300 hover:bg-red-500/20 disabled:opacity-45 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              <span>Hapus bucket</span>
            </button>
          </div>
        </header>

        {/* Main Workspace Scroll Area */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-6 space-y-5">
          {loading ? (
            <div className="space-y-3" aria-busy="true" aria-label="Memuat penyimpanan">
              <div className="h-8 w-64 rounded bg-[#18211D] animate-pulse" />
              <div className="h-24 w-full rounded-xl bg-[#18211D] animate-pulse" />
              <div className="h-48 w-full rounded-xl bg-[#18211D] animate-pulse" />
            </div>
          ) : loadError ? (
            <div role="alert" className="rounded-xl border border-red-400/30 bg-red-500/15 p-5 text-sm text-red-200">
              {loadError}
            </div>
          ) : !activeBucket ? (
            <div className="rounded-xl border border-white/10 bg-[#161F1B] py-16 px-6 text-center">
              <p className="font-display text-lg font-semibold text-[#F6F5F0]">Belum ada bucket aktif</p>
              <p className="mt-1 text-sm text-[#8D9992]">
                Buat bucket baru untuk mulai mengorganisir folder dan dokumen akademik.
              </p>
              <button
                type="button"
                onClick={() => {
                  setModalError(null);
                  setCreateBucketOpen(true);
                }}
                className="mt-4 inline-flex items-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 cursor-pointer"
              >
                Buat bucket pertama
              </button>
            </div>
          ) : (
            <>
              {/* Editorial Bucket Identity Header + View Toggle */}
              <div className="flex flex-wrap items-end justify-between gap-4 pb-1">
                <div className="min-w-0">
                  <h2 className="font-display text-2xl font-semibold tracking-tight text-[#F6F5F0] truncate">
                    {breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].name : activeBucket.name}
                  </h2>
                  <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#8D9992]">
                    <span className="font-medium text-[#C8D0CB]">{activeBucket.description}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums whitespace-nowrap">{bucketFolders.length} folder</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums whitespace-nowrap">{activeBucketUsage.fileCount} file</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono tabular-nums whitespace-nowrap text-emerald-300">
                      {formatBytes(activeBucketUsage.bytes)}
                    </span>
                    <span className="hidden sm:inline text-[#5C6962]" aria-hidden="true">·</span>
                    <span className="hidden sm:inline font-mono text-[#7D8A82] whitespace-nowrap">Akses publik</span>
                  </div>
                </div>

                {!isSearching && (
                  <div
                    className="inline-flex items-center rounded-lg bg-[#161F1B] border border-white/10 p-1 shrink-0"
                    role="group"
                    aria-label="Mode tampilan"
                  >
                    <button
                      type="button"
                      onClick={() => setViewMode('grid')}
                      aria-pressed={viewMode === 'grid'}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        viewMode === 'grid'
                          ? 'bg-[#24322B] text-white'
                          : 'text-[#9CA8A1] hover:text-white'
                      }`}
                    >
                      <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Kisi</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setViewMode('list')}
                      aria-pressed={viewMode === 'list'}
                      className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                        viewMode === 'list'
                          ? 'bg-[#24322B] text-white'
                          : 'text-[#9CA8A1] hover:text-white'
                      }`}
                    >
                      <List className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Daftar</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Tactile Architectural Drag & Drop Zone */}
              {!isSearching && (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  data-testid="upload-dropzone"
                  className={`dropzone-pattern rounded-xl border border-dashed px-5 py-5 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                    isDragging
                      ? 'border-emerald-400 bg-emerald-500/10'
                      : 'border-white/15 bg-[#131A17]/80 hover:border-white/25'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border ${
                        isDragging
                          ? 'border-emerald-400/50 bg-emerald-500/20 text-emerald-300'
                          : 'border-white/10 bg-[#1B2520] text-[#9CA8A1]'
                      }`}
                    >
                      <Upload className="h-4 w-4" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm text-[#C8D0CB]">
                        Seret file ke sini untuk mengunggah ke{' '}
                        <span className="font-mono font-medium text-[#F6F5F0]">{currentPath}</span>
                      </p>
                      <p className="mt-0.5 text-xs text-[#7D8A82]">
                        Format didukung: PDF, DOCX, XLSX, JPG, serta dokumen lain hingga 25 MB/file
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="self-start sm:self-center rounded-lg border border-white/15 bg-[#1B2520] px-3.5 py-1.5 text-xs font-medium text-[#E4E7E5] hover:bg-[#24322B] whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Pilih berkas
                  </button>
                </div>
              )}

              {/* Folder & File Content */}
              <StorageTable
                viewMode={viewMode}
                isSearching={isSearching}
                searchQuery={searchQuery}
                searchScope={searchScope}
                extensionFilter={extensionFilter}
                searchResults={searchResults}
                folders={currentFolders}
                files={currentFiles}
                allFiles={snapshot.files}
                allFolders={bucketFolders}
                currentPath={currentPath}
                onChangeSearchScope={setSearchScope}
                onChangeExtensionFilter={setExtensionFilter}
                onClearSearch={() => {
                  setSearchQuery('');
                  setExtensionFilter(null);
                }}
                onOpenFolder={(folderId) => setCurrentFolderId(folderId)}
                onNavigateToFileLocation={(bucketId, folderId) => {
                  setSelectedBucketId(bucketId);
                  setCurrentFolderId(folderId);
                  setSearchQuery('');
                  setExtensionFilter(null);
                }}
                onPreviewFile={(file) => setPreviewFile(file)}
                onRequestDeleteFolder={(folder) => setDeleteTarget({ kind: 'folder', folder })}
                onRequestDeleteFile={(file) => setDeleteTarget({ kind: 'file', file })}
                onOpenCreateFolder={() => {
                  setModalError(null);
                  setCreateFolderOpen(true);
                }}
                onTriggerUpload={() => fileInputRef.current?.click()}
              />
            </>
          )}
        </div>
      </main>

      {/* Feedback Toast */}
      {notice && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border px-4 py-2.5 text-sm shadow-xl ${
            notice.type === 'error'
              ? 'border-red-400/35 bg-[#2A1619] text-red-200'
              : 'border-emerald-500/35 bg-[#18211D] text-[#F4F3EE]'
          }`}
        >
          <span>{notice.text}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            aria-label="Tutup notifikasi"
            className="text-[#8D9992] hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      )}

      {/* Modals */}
      <CreateBucketModal
        open={createBucketOpen}
        submitting={submitting}
        serverError={modalError}
        onClose={() => setCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        open={createFolderOpen}
        locationLabel={currentPath}
        submitting={submitting}
        serverError={modalError}
        onClose={() => setCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <ConfirmDeleteModal
        open={deleteTarget !== null}
        title={deleteModalInfo.title}
        message={deleteModalInfo.message}
        confirmLabel={deleteModalInfo.confirmLabel}
        submitting={submitting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <FilePreviewModal
        file={previewFile}
        locationPath={previewLocationPath}
        onClose={() => setPreviewFile(null)}
      />
    </div>
  );
}
