import { Database, Plus, X } from 'lucide-react';
import {
  computeBucketUsage,
  computeTotalUsage,
  formatBytes,
  type BucketItem,
  type StoredFileItem,
} from '../lib/storageLogic';

interface BucketSidebarProps {
  buckets: BucketItem[];
  files: StoredFileItem[];
  selectedBucketId: string | null;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
}

export function BucketSidebar({
  buckets,
  files,
  selectedBucketId,
  mobileOpen,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
}: BucketSidebarProps) {
  const totalBytes = computeTotalUsage(files);

  const sidebarContent = (
    <div className="flex h-full flex-col bg-[#131A17] text-[#F4F3EE] border-r border-white/10">
      <div className="flex items-center justify-between px-5 pt-5 pb-4">
        <div className="flex items-center gap-3 min-w-0">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 border border-emerald-400/25">
            <Database className="h-4 w-4" aria-hidden="true" />
          </div>
          <h1 className="font-display text-lg font-semibold tracking-tight text-[#F6F5F0] whitespace-nowrap truncate">
            Bucket Storage
          </h1>
        </div>
        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup daftar bucket"
          className="md:hidden inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#9CA8A1] hover:bg-white/10 hover:text-white transition-colors"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="px-4 pb-4">
        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400 transition-colors whitespace-nowrap cursor-pointer"
        >
          <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Buat bucket</span>
        </button>
      </div>

      <div className="px-5 pb-2 flex items-center justify-between text-xs text-[#8D9992]">
        <span>Daftar bucket</span>
        <span className="font-mono tabular-nums">{buckets.length}</span>
      </div>

      <nav aria-label="Daftar bucket" className="flex-1 overflow-y-auto px-3 pb-4 space-y-1">
        {buckets.length === 0 ? (
          <p className="px-2 py-4 text-xs text-[#9CA8A1] leading-relaxed">
            Belum ada bucket. Buat bucket pertama untuk mulai menyimpan dokumen.
          </p>
        ) : (
          buckets.map((bucket, idx) => {
            const { bytes } = computeBucketUsage(bucket.id, files);
            const sharePercent = totalBytes > 0 ? Math.max((bytes / totalBytes) * 100, bytes > 0 ? 4 : 0) : 0;
            const isSelected = bucket.id === selectedBucketId;
            const indexLabel = String(idx + 1).padStart(2, '0');

            return (
              <button
                key={bucket.id}
                type="button"
                onClick={() => {
                  onSelectBucket(bucket.id);
                  onCloseMobile();
                }}
                aria-current={isSelected ? 'page' : undefined}
                className={`group w-full rounded-lg px-3 py-2.5 text-left transition-colors cursor-pointer border ${
                  isSelected
                    ? 'bg-[#1D2823] text-white border-emerald-400/35'
                    : 'text-[#C8D0CB] hover:bg-white/[0.05] hover:text-white border-transparent'
                }`}
              >
                <div className="flex items-center justify-between gap-2.5 text-sm">
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className={`font-mono text-[11px] tabular-nums shrink-0 ${
                        isSelected ? 'text-emerald-400' : 'text-[#6E7C74] group-hover:text-[#9CA8A1]'
                      }`}
                    >
                      {indexLabel}
                    </span>
                    <span className={`truncate ${isSelected ? 'font-medium' : ''}`}>{bucket.name}</span>
                  </div>
                  <span
                    className={`font-mono text-xs tabular-nums shrink-0 ${
                      isSelected ? 'text-emerald-300' : 'text-[#8D9992]'
                    }`}
                  >
                    {formatBytes(bytes)}
                  </span>
                </div>
                <div className="mt-2 h-[2px] w-full rounded-full bg-white/[0.06] overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-200 ${
                      isSelected ? 'bg-emerald-400' : 'bg-[#4E5C54]'
                    }`}
                    style={{ width: `${sharePercent}%` }}
                  />
                </div>
              </button>
            );
          })
        )}
      </nav>

      <div className="border-t border-white/10 px-5 py-4 space-y-2">
        <div className="flex items-center justify-between text-xs text-[#9CA8A1] tabular-nums">
          <span>Total terpakai</span>
          <span className="font-mono font-medium text-[#F6F5F0]">
            {formatBytes(totalBytes)} · {buckets.length} bucket
          </span>
        </div>
        <div className="h-1.5 w-full rounded-full bg-white/[0.08] overflow-hidden flex gap-0.5">
          {buckets.map((bucket) => {
            const { bytes } = computeBucketUsage(bucket.id, files);
            const pct = totalBytes > 0 ? (bytes / totalBytes) * 100 : 0;
            if (pct <= 0) return null;
            const active = bucket.id === selectedBucketId;
            return (
              <div
                key={bucket.id}
                style={{ width: `${pct}%` }}
                className={`h-full ${active ? 'bg-emerald-400' : 'bg-emerald-700/80'}`}
              />
            );
          })}
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden md:block w-[276px] shrink-0 h-full">{sidebarContent}</aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex md:hidden">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-[1px]"
            aria-hidden="true"
            onClick={onCloseMobile}
          />
          <aside className="relative z-50 w-[280px] max-w-[85vw] h-full shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
