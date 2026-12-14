import { useEffect, useState, type FormEvent } from 'react';
import { Download, FileText, X } from 'lucide-react';
import { getFileDownloadUrl } from '../lib/api';
import { formatBytes, type StoredFileItem } from '../lib/storageLogic';

interface CreateBucketModalProps {
  open: boolean;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (name: string, description: string) => void;
}

export function CreateBucketModal({
  open,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
      setDescription('');
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(name, description);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-bucket-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#161F1B] p-6 shadow-2xl text-[#F4F3EE]">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <h2 id="create-bucket-title" className="font-display text-lg font-semibold text-[#F6F5F0]">
            Buat bucket baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog buat bucket"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="bucket-name-input" className="block text-sm font-medium text-[#E4E7E5]">
              Nama bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. bucket-skripsi"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0E1411] px-3 py-2 text-sm text-[#F4F3EE] placeholder:text-[#6E7C74] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
            <p className="mt-1.5 text-xs text-[#8D9992]">
              Gunakan huruf kecil, angka, dan tanda hubung (-), 3–63 karakter.
            </p>
          </div>

          <div>
            <label htmlFor="bucket-desc-input" className="block text-sm font-medium text-[#E4E7E5]">
              Fungsi penyimpanan <span className="font-normal text-[#7D8A82]">(opsional)</span>
            </label>
            <input
              id="bucket-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="mis. Penyimpanan berkas tugas akhir mahasiswa"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0E1411] px-3 py-2 text-sm text-[#F4F3EE] placeholder:text-[#6E7C74] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>

          {serverError && (
            <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
              {serverError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#1D2823] px-4 py-2 text-sm font-medium text-[#E4E7E5] hover:bg-[#24322B] whitespace-nowrap cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {submitting ? 'Menyimpan...' : 'Buat bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  open: boolean;
  locationLabel: string;
  submitting: boolean;
  serverError: string | null;
  onClose: () => void;
  onSubmit: (name: string) => void;
}

export function CreateFolderModal({
  open,
  locationLabel,
  submitting,
  serverError,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');

  useEffect(() => {
    if (open) {
      setName('');
    }
  }, [open]);

  if (!open) {
    return null;
  }

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit(name);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="create-folder-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#161F1B] p-6 shadow-2xl text-[#F4F3EE]">
        <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/10">
          <h2 id="create-folder-title" className="font-display text-lg font-semibold text-[#F6F5F0]">
            Buat folder baru
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup dialog buat folder"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <p className="text-xs text-[#8D9992]">
            Lokasi: <span className="font-mono text-[#E4E7E5]">{locationLabel}</span>
          </p>

          <div>
            <label htmlFor="folder-name-input" className="block text-sm font-medium text-[#E4E7E5]">
              Nama folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="mis. Data_Mahasiswa"
              className="mt-1.5 w-full rounded-lg border border-white/15 bg-[#0E1411] px-3 py-2 text-sm text-[#F4F3EE] placeholder:text-[#6E7C74] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/25"
            />
          </div>

          {serverError && (
            <p role="alert" className="rounded-lg border border-red-400/30 bg-red-500/15 px-3 py-2 text-xs text-red-200">
              {serverError}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-white/15 bg-[#1D2823] px-4 py-2 text-sm font-medium text-[#E4E7E5] hover:bg-[#24322B] whitespace-nowrap cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {submitting ? 'Membuat...' : 'Simpan folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  message: string;
  confirmLabel: string;
  submitting: boolean;
  onClose: () => void;
  onConfirm: () => void;
}

export function ConfirmDeleteModal({
  open,
  title,
  message,
  confirmLabel,
  submitting,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  if (!open) {
    return null;
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="confirm-delete-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-md rounded-xl border border-white/15 bg-[#161F1B] p-6 shadow-2xl text-[#F4F3EE]">
        <h2 id="confirm-delete-title" className="font-display text-lg font-semibold text-[#F6F5F0]">
          {title}
        </h2>
        <p className="mt-2 text-sm text-[#A5B1AA] leading-relaxed">{message}</p>

        <div className="mt-6 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-white/15 bg-[#1D2823] px-4 py-2 text-sm font-medium text-[#E4E7E5] hover:bg-[#24322B] whitespace-nowrap cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={submitting}
            onClick={onConfirm}
            className="rounded-lg bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-500 disabled:opacity-50 whitespace-nowrap cursor-pointer"
          >
            {submitting ? 'Menghapus...' : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  file: StoredFileItem | null;
  locationPath: string;
  onClose: () => void;
}

export function FilePreviewModal({ file, locationPath, onClose }: FilePreviewModalProps) {
  if (!file) {
    return null;
  }

  const inlineUrl = getFileDownloadUrl(file.id, true);
  const downloadUrl = getFileDownloadUrl(file.id, false);
  const ext = file.extension.toUpperCase();
  const isImage = ['JPG', 'JPEG', 'PNG', 'WEBP', 'GIF', 'SVG'].includes(ext);
  const isPdf = ext === 'PDF';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="file-preview-title"
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-[1px]"
    >
      <div className="w-full max-w-3xl rounded-xl border border-white/15 bg-[#161F1B] shadow-2xl overflow-hidden flex flex-col max-h-[88vh] text-[#F4F3EE]">
        <div className="flex items-center justify-between gap-4 px-5 py-4 border-b border-white/10">
          <div className="min-w-0">
            <h2 id="file-preview-title" className="text-base font-semibold text-[#F6F5F0] truncate">
              {file.name}
            </h2>
            <p className="mt-0.5 text-xs text-[#8D9992] font-mono truncate">
              {locationPath} · {ext} · {formatBytes(file.sizeBytes)}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={downloadUrl}
              download={file.name}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Unduh</span>
            </a>
            <button
              type="button"
              onClick={onClose}
              aria-label="Tutup pratinjau file"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#9CA8A1] hover:bg-white/10 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-[#0E1411] p-5 flex items-center justify-center min-h-[320px]">
          {isImage ? (
            <img
              src={inlineUrl}
              alt={`Pratinjau ${file.name}`}
              referrerPolicy="no-referrer"
              className="max-h-[60vh] max-w-full rounded-lg border border-white/10 bg-[#161F1B] object-contain"
            />
          ) : isPdf ? (
            <iframe
              src={inlineUrl}
              title={`Pratinjau ${file.name}`}
              className="w-full h-[60vh] rounded-lg border border-white/10 bg-white"
            />
          ) : (
            <div className="max-w-md text-center space-y-3 py-8">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-white/10 bg-[#161F1B] text-[#9CA8A1]">
                <FileText className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="text-sm font-medium text-[#F4F3EE]">
                Dokumen {ext} siap diunduh
              </p>
              <p className="text-xs text-[#8D9992] leading-relaxed">
                Pratinjau langsung hanya tersedia untuk gambar dan PDF. Gunakan tombol Unduh di atas untuk membuka file ini di aplikasi terkait.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
