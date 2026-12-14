import {
  ArrowUpRight,
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  FolderPlus,
  Image as ImageIcon,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { getFileDownloadUrl } from '../lib/api';
import {
  formatBytes,
  type FolderItem,
  type SearchMatch,
  type StoredFileItem,
} from '../lib/storageLogic';

function formatDateShort(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) {
    return '-';
  }
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

function getFormatAccent(extension: string): { iconBg: string; labelColor: string } {
  const ext = extension.toUpperCase();
  if (ext === 'XLSX' || ext === 'XLS' || ext === 'CSV') {
    return { iconBg: 'bg-emerald-500/12 border-emerald-400/25', labelColor: 'text-emerald-300' };
  }
  if (ext === 'JPG' || ext === 'JPEG' || ext === 'PNG' || ext === 'WEBP') {
    return { iconBg: 'bg-amber-500/12 border-amber-400/25', labelColor: 'text-amber-300' };
  }
  if (ext === 'PDF') {
    return { iconBg: 'bg-rose-500/12 border-rose-400/25', labelColor: 'text-rose-300' };
  }
  return { iconBg: 'bg-sky-500/12 border-sky-400/25', labelColor: 'text-sky-300' };
}

function FileTypeIcon({ extension }: { extension: string }) {
  const ext = extension.toUpperCase();
  if (ext === 'XLSX' || ext === 'XLS' || ext === 'CSV') {
    return <FileSpreadsheet className="h-4 w-4 text-emerald-400 shrink-0" aria-hidden="true" />;
  }
  if (ext === 'JPG' || ext === 'JPEG' || ext === 'PNG' || ext === 'WEBP') {
    return <ImageIcon className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />;
  }
  if (ext === 'PDF') {
    return <FileText className="h-4 w-4 text-rose-400 shrink-0" aria-hidden="true" />;
  }
  return <FileText className="h-4 w-4 text-sky-400 shrink-0" aria-hidden="true" />;
}

interface StorageTableProps {
  viewMode: 'list' | 'grid';
  isSearching: boolean;
  searchQuery: string;
  searchScope: 'bucket' | 'all';
  extensionFilter: string | null;
  searchResults: SearchMatch[];
  folders: FolderItem[];
  files: StoredFileItem[];
  allFiles: StoredFileItem[];
  allFolders: FolderItem[];
  currentPath: string;
  onChangeSearchScope: (scope: 'bucket' | 'all') => void;
  onChangeExtensionFilter: (ext: string | null) => void;
  onClearSearch: () => void;
  onOpenFolder: (folderId: string) => void;
  onNavigateToFileLocation: (bucketId: string, folderId: string | null) => void;
  onPreviewFile: (file: StoredFileItem) => void;
  onRequestDeleteFolder: (folder: FolderItem) => void;
  onRequestDeleteFile: (file: StoredFileItem) => void;
  onOpenCreateFolder: () => void;
  onTriggerUpload: () => void;
}

const FORMAT_FILTERS: Array<{ label: string; value: string | null }> = [
  { label: 'Semua', value: null },
  { label: 'PDF', value: 'PDF' },
  { label: 'DOCX', value: 'DOCX' },
  { label: 'XLSX', value: 'XLSX' },
  { label: 'JPG', value: 'JPG' },
];

export function StorageTable({
  viewMode,
  isSearching,
  searchQuery,
  searchScope,
  extensionFilter,
  searchResults,
  folders,
  files,
  allFiles,
  allFolders,
  onChangeSearchScope,
  onChangeExtensionFilter,
  onClearSearch,
  onOpenFolder,
  onNavigateToFileLocation,
  onPreviewFile,
  onRequestDeleteFolder,
  onRequestDeleteFile,
  onOpenCreateFolder,
  onTriggerUpload,
}: StorageTableProps) {
  if (isSearching) {
    return (
      <div className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/10">
          <div className="flex items-center gap-2 text-sm text-[#B8C2BC]">
            <Search className="h-4 w-4 text-[#7D8A82] shrink-0" aria-hidden="true" />
            <span>
              Hasil untuk <span className="font-semibold text-[#F4F3EE]">&ldquo;{searchQuery}&rdquo;</span>
            </span>
            <span className="text-[#5C6962]" aria-hidden="true">·</span>
            <span className="font-mono text-xs text-[#8D9992] tabular-nums">
              {searchResults.length} file
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center rounded-lg bg-[#161F1B] border border-white/10 p-1" role="group" aria-label="Cakupan pencarian">
              <button
                type="button"
                onClick={() => onChangeSearchScope('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  searchScope === 'all'
                    ? 'bg-[#24322B] text-white'
                    : 'text-[#9CA8A1] hover:text-white'
                }`}
              >
                Semua bucket
              </button>
              <button
                type="button"
                onClick={() => onChangeSearchScope('bucket')}
                className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  searchScope === 'bucket'
                    ? 'bg-[#24322B] text-white'
                    : 'text-[#9CA8A1] hover:text-white'
                }`}
              >
                Bucket aktif
              </button>
            </div>

            <div className="inline-flex items-center rounded-lg bg-[#161F1B] border border-white/10 p-1" role="group" aria-label="Filter format file">
              {FORMAT_FILTERS.map((item) => (
                <button
                  key={item.label}
                  type="button"
                  onClick={() => onChangeExtensionFilter(item.value)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    extensionFilter === item.value
                      ? 'bg-[#24322B] text-white'
                      : 'text-[#9CA8A1] hover:text-white'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {searchResults.length === 0 ? (
          <div className="rounded-xl border border-white/10 bg-[#161F1B] py-14 px-6 text-center">
            <p className="text-sm font-medium text-[#E4E7E5]">
              Tidak ada file yang cocok dengan kata kunci &ldquo;{searchQuery}&rdquo;.
            </p>
            <p className="mt-1 text-xs text-[#8D9992]">
              Coba kata kunci lain atau ubah cakupan ke Semua bucket.
            </p>
            <button
              type="button"
              onClick={onClearSearch}
              className="mt-4 inline-flex items-center rounded-lg border border-white/15 bg-[#1D2823] px-3.5 py-2 text-xs font-medium text-[#E4E7E5] hover:bg-[#24322B] cursor-pointer"
            >
              Kembali ke daftar folder
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#161F1B]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/10 bg-[#121916] text-xs font-medium text-[#8D9992]">
                  <th className="py-2.5 px-4">Nama file</th>
                  <th className="py-2.5 px-4">Lokasi bucket / folder</th>
                  <th className="py-2.5 px-4 hidden sm:table-cell">Format</th>
                  <th className="py-2.5 px-4 text-right">Ukuran</th>
                  <th className="py-2.5 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-white/[0.06] text-sm">
                {searchResults.map(({ file, folderPath }) => (
                  <tr key={file.id} className="hover:bg-white/[0.03] transition-colors">
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onPreviewFile(file)}
                        className="inline-flex items-center gap-2.5 font-medium text-[#F4F3EE] hover:text-emerald-300 text-left cursor-pointer"
                      >
                        <FileTypeIcon extension={file.extension} />
                        <span className="truncate max-w-[180px] sm:max-w-[280px]">{file.name}</span>
                      </button>
                    </td>
                    <td className="py-2.5 px-4">
                      <button
                        type="button"
                        onClick={() => onNavigateToFileLocation(file.bucketId, file.folderId)}
                        className="inline-flex items-center gap-1 font-mono text-xs text-[#9CA8A1] hover:text-emerald-300 hover:underline text-left cursor-pointer"
                      >
                        <span className="truncate max-w-[180px] sm:max-w-none">{folderPath}</span>
                        <ArrowUpRight className="h-3 w-3 shrink-0" aria-hidden="true" />
                      </button>
                    </td>
                    <td className="py-2.5 px-4 hidden sm:table-cell font-mono text-xs text-[#8D9992]">
                      {file.extension}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono text-xs text-[#B8C2BC] tabular-nums whitespace-nowrap">
                      {formatBytes(file.sizeBytes)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          aria-label={`Pratinjau ${file.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <Eye className="h-4 w-4" aria-hidden="true" />
                        </button>
                        <a
                          href={getFileDownloadUrl(file.id)}
                          download={file.name}
                          aria-label={`Unduh ${file.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white"
                        >
                          <Download className="h-4 w-4" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteFile(file)}
                          aria-label={`Hapus ${file.name}`}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  }

  if (folders.length === 0 && files.length === 0) {
    return (
      <div className="rounded-xl border border-white/10 bg-[#161F1B] py-14 px-6 text-center">
        <p className="text-sm font-medium text-[#E4E7E5]">
          Folder ini kosong. Unggah file atau buat folder baru.
        </p>
        <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
          <button
            type="button"
            onClick={onOpenCreateFolder}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-[#1D2823] px-3.5 py-2 text-xs font-medium text-[#E4E7E5] hover:bg-[#24322B] whitespace-nowrap cursor-pointer"
          >
            <FolderPlus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Buat folder</span>
          </button>
          <button
            type="button"
            onClick={onTriggerUpload}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap cursor-pointer"
          >
            <Upload className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Unggah file</span>
          </button>
        </div>
      </div>
    );
  }

  if (viewMode === 'grid') {
    return (
      <div className="space-y-6">
        {folders.length > 0 && (
          <section aria-label="Daftar folder" className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#8D9992]">
              Folder · <span className="font-mono tabular-nums">{folders.length}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {folders.map((folder) => {
                const directSubfolders = allFolders.filter((f) => f.parentFolderId === folder.id).length;
                const directFiles = allFiles.filter((f) => f.folderId === folder.id).length;
                const folderSummary =
                  directFiles + directSubfolders === 0
                    ? 'Kosong'
                    : `${directFiles} file${directSubfolders > 0 ? ` · ${directSubfolders} folder` : ''}`;

                return (
                  <div
                    key={folder.id}
                    className="group relative rounded-xl border border-white/10 bg-[#161F1B] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[#19241F]"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(folder.id)}
                        className="flex-1 min-w-0 text-left cursor-pointer"
                      >
                        <div className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-amber-500/12 border border-amber-400/25 text-amber-400">
                          <Folder className="h-4 w-4" aria-hidden="true" />
                        </div>
                        <p className="mt-3 text-sm font-semibold text-[#F4F3EE] group-hover:text-emerald-300 truncate">
                          {folder.name}
                        </p>
                        <p className="mt-1 text-xs text-[#8D9992] tabular-nums">
                          {folderSummary} · {formatDateShort(folder.createdAt)}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRequestDeleteFolder(folder)}
                        aria-label={`Hapus folder ${folder.name}`}
                        className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-md text-[#7D8A82] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {files.length > 0 && (
          <section aria-label="Daftar file" className="space-y-2.5">
            <h3 className="text-xs font-medium text-[#8D9992]">
              Dokumen · <span className="font-mono tabular-nums">{files.length}</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
              {files.map((file) => {
                const accent = getFormatAccent(file.extension);

                return (
                  <div
                    key={file.id}
                    className="group flex flex-col justify-between rounded-xl border border-white/10 bg-[#161F1B] p-4 transition-all duration-150 hover:-translate-y-0.5 hover:border-white/20 hover:bg-[#19241F]"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div
                          className={`inline-flex h-10 w-10 items-center justify-center rounded-lg border ${accent.iconBg}`}
                        >
                          <FileTypeIcon extension={file.extension} />
                        </div>

                        <span className={`font-mono text-[11px] font-medium ${accent.labelColor}`}>
                          {file.extension}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => onPreviewFile(file)}
                        className="mt-3 block w-full text-left cursor-pointer"
                      >
                        <p className="text-sm font-semibold text-[#F4F3EE] group-hover:text-emerald-300 truncate">
                          {file.name}
                        </p>
                      </button>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/[0.08] flex items-center justify-between gap-2">
                      <span className="font-mono text-xs text-[#8D9992] tabular-nums">
                        {formatBytes(file.sizeBytes)}
                      </span>
                      <div className="flex items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          aria-label={`Pratinjau ${file.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
                        >
                          <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                        <a
                          href={getFileDownloadUrl(file.id)}
                          download={file.name}
                          aria-label={`Unduh ${file.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white"
                        >
                          <Download className="h-3.5 w-3.5" aria-hidden="true" />
                        </a>
                        <button
                          type="button"
                          onClick={() => onRequestDeleteFile(file)}
                          aria-label={`Hapus ${file.name}`}
                          className="inline-flex h-7 w-7 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                        >
                          <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}
      </div>
    );
  }

  return (
    <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#161F1B]">
      <table className="w-full text-left border-collapse">
        <thead>
          <tr className="border-b border-white/10 bg-[#121916] text-xs font-medium text-[#8D9992]">
            <th className="py-2.5 px-4">Nama</th>
            <th className="py-2.5 px-4 hidden sm:table-cell">Tipe</th>
            <th className="py-2.5 px-4 text-right whitespace-nowrap">Ukuran</th>
            <th className="py-2.5 px-4 hidden md:table-cell whitespace-nowrap">Diperbarui</th>
            <th className="py-2.5 px-4 text-right whitespace-nowrap">Aksi</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-white/[0.06] text-sm">
          {folders.map((folder) => {
            const directSubfolders = allFolders.filter((f) => f.parentFolderId === folder.id).length;
            const directFiles = allFiles.filter((f) => f.folderId === folder.id).length;
            const folderSummary =
              directFiles + directSubfolders === 0
                ? 'Kosong'
                : `${directFiles} file${directSubfolders > 0 ? ` · ${directSubfolders} folder` : ''}`;

            return (
              <tr key={folder.id} className="hover:bg-white/[0.03] transition-colors">
                <td className="py-2.5 px-3 sm:px-4">
                  <button
                    type="button"
                    onClick={() => onOpenFolder(folder.id)}
                    className="inline-flex items-center gap-2.5 font-medium text-[#F4F3EE] hover:text-emerald-300 text-left cursor-pointer"
                  >
                    <Folder className="h-4 w-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span className="truncate max-w-[160px] sm:max-w-[320px]">{folder.name}</span>
                  </button>
                </td>
                <td className="py-2.5 px-4 hidden sm:table-cell text-xs text-[#8D9992] whitespace-nowrap">
                  Folder · {folderSummary}
                </td>
                <td className="py-2.5 px-2 sm:px-4 text-right font-mono text-xs text-[#6E7C74] tabular-nums whitespace-nowrap">—</td>
                <td className="py-2.5 px-4 hidden md:table-cell text-xs text-[#8D9992] tabular-nums whitespace-nowrap">
                  {formatDateShort(folder.createdAt)}
                </td>
                <td className="py-2.5 px-2 sm:px-4">
                  <div className="flex items-center justify-end gap-1">
                    <button
                      type="button"
                      onClick={() => onRequestDeleteFolder(folder)}
                      aria-label={`Hapus folder ${folder.name}`}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                </td>
              </tr>
            );
          })}

          {files.map((file) => (
            <tr key={file.id} className="hover:bg-white/[0.03] transition-colors">
              <td className="py-2.5 px-3 sm:px-4">
                <button
                  type="button"
                  onClick={() => onPreviewFile(file)}
                  className="inline-flex items-center gap-2 font-medium text-[#F4F3EE] hover:text-emerald-300 text-left cursor-pointer"
                >
                  <FileTypeIcon extension={file.extension} />
                  <span className="truncate max-w-[130px] sm:max-w-[320px]">{file.name}</span>
                </button>
              </td>
              <td className="py-2.5 px-4 hidden sm:table-cell font-mono text-xs text-[#8D9992] whitespace-nowrap">
                {file.extension}
              </td>
              <td className="py-2.5 px-2 sm:px-4 text-right font-mono text-xs text-[#B8C2BC] tabular-nums whitespace-nowrap">
                {formatBytes(file.sizeBytes)}
              </td>
              <td className="py-2.5 px-4 hidden md:table-cell text-xs text-[#8D9992] tabular-nums whitespace-nowrap">
                {formatDateShort(file.uploadedAt)}
              </td>
              <td className="py-2.5 px-2 sm:px-4">
                <div className="flex items-center justify-end gap-0.5 sm:gap-1">
                  <button
                    type="button"
                    onClick={() => onPreviewFile(file)}
                    aria-label={`Pratinjau ${file.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
                  >
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  </button>
                  <a
                    href={getFileDownloadUrl(file.id)}
                    download={file.name}
                    aria-label={`Unduh ${file.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-white/10 hover:text-white"
                  >
                    <Download className="h-4 w-4" aria-hidden="true" />
                  </a>
                  <button
                    type="button"
                    onClick={() => onRequestDeleteFile(file)}
                    aria-label={`Hapus ${file.name}`}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-md text-[#9CA8A1] hover:bg-red-500/15 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
