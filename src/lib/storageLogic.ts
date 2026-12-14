export interface BucketItem {
  id: string;
  name: string;
  description: string;
  createdAt: string;
}

export interface FolderItem {
  id: string;
  bucketId: string;
  parentFolderId: string | null;
  name: string;
  createdAt: string;
}

export interface StoredFileItem {
  id: string;
  bucketId: string;
  folderId: string | null;
  name: string;
  extension: string;
  mimeType: string;
  sizeBytes: number;
  uploadedAt: string;
  diskFileName: string;
}

export interface StorageSnapshot {
  buckets: BucketItem[];
  folders: FolderItem[];
  files: StoredFileItem[];
}

export interface SearchMatch {
  file: StoredFileItem;
  bucketName: string;
  folderPath: string;
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) {
    return '0 B';
  }
  const units = ['B', 'KB', 'MB', 'GB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  if (exponent === 0) {
    return `${Math.round(value)} B`;
  }
  return `${value >= 100 ? value.toFixed(0) : value.toFixed(1)} ${units[exponent]}`;
}

export function validateBucketName(rawName: string, existingNames: string[]): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim().toLowerCase().replace(/\s+/g, '-');
  if (!normalized) {
    return { valid: false, normalized, error: 'Nama bucket wajib diisi.' };
  }
  if (normalized.length < 3 || normalized.length > 63) {
    return { valid: false, normalized, error: 'Nama bucket harus terdiri dari 3 sampai 63 karakter.' };
  }
  if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$/.test(normalized)) {
    return {
      valid: false,
      normalized,
      error: 'Gunakan huruf kecil, angka, dan tanda hubung (-) tanpa spasi atau simbol lain.',
    };
  }
  if (normalized.includes('--')) {
    return { valid: false, normalized, error: 'Nama bucket tidak boleh memiliki tanda hubung ganda (--).' };
  }
  if (existingNames.some((n) => n.toLowerCase() === normalized)) {
    return { valid: false, normalized, error: `Bucket "${normalized}" sudah ada.` };
  }
  return { valid: true, normalized };
}

export function validateFolderName(
  rawName: string,
  siblingFolderNames: string[],
): { valid: boolean; normalized: string; error?: string } {
  const normalized = rawName.trim();
  if (!normalized) {
    return { valid: false, normalized, error: 'Nama folder wajib diisi.' };
  }
  if (normalized.length > 80) {
    return { valid: false, normalized, error: 'Nama folder maksimal 80 karakter.' };
  }
  if (/[\\/:*?"<>|]/.test(normalized)) {
    return { valid: false, normalized, error: 'Nama folder tidak boleh mengandung karakter \\ / : * ? " < > |.' };
  }
  if (siblingFolderNames.some((n) => n.toLowerCase() === normalized.toLowerCase())) {
    return { valid: false, normalized, error: `Folder "${normalized}" sudah ada di lokasi ini.` };
  }
  return { valid: true, normalized };
}

export function getFileExtension(fileName: string): string {
  const dotIdx = fileName.lastIndexOf('.');
  if (dotIdx <= 0 || dotIdx === fileName.length - 1) {
    return 'FILE';
  }
  return fileName.slice(dotIdx + 1).toUpperCase();
}

export function computeBucketUsage(bucketId: string, files: StoredFileItem[]): { bytes: number; fileCount: number } {
  let bytes = 0;
  let fileCount = 0;
  for (const file of files) {
    if (file.bucketId === bucketId) {
      bytes += file.sizeBytes;
      fileCount += 1;
    }
  }
  return { bytes, fileCount };
}

export function computeTotalUsage(files: StoredFileItem[]): number {
  return files.reduce((sum, f) => sum + f.sizeBytes, 0);
}

export function buildFolderBreadcrumbs(folders: FolderItem[], currentFolderId: string | null): FolderItem[] {
  if (!currentFolderId) {
    return [];
  }
  const byId = new Map<string, FolderItem>();
  for (const folder of folders) {
    byId.set(folder.id, folder);
  }
  const trail: FolderItem[] = [];
  const visited = new Set<string>();
  let cursor: string | null = currentFolderId;
  while (cursor && !visited.has(cursor)) {
    visited.add(cursor);
    const found = byId.get(cursor);
    if (!found) {
      break;
    }
    trail.unshift(found);
    cursor = found.parentFolderId;
  }
  return trail;
}

export function buildFolderPathString(
  bucketName: string,
  folders: FolderItem[],
  folderId: string | null,
): string {
  const crumbs = buildFolderBreadcrumbs(folders, folderId);
  if (crumbs.length === 0) {
    return `${bucketName}/`;
  }
  return `${bucketName}/${crumbs.map((c) => c.name).join('/')}/`;
}

export function collectDescendantFolderIds(folders: FolderItem[], rootFolderId: string): Set<string> {
  const result = new Set<string>([rootFolderId]);
  let added = true;
  while (added) {
    added = false;
    for (const folder of folders) {
      if (folder.parentFolderId && result.has(folder.parentFolderId) && !result.has(folder.id)) {
        result.add(folder.id);
        added = true;
      }
    }
  }
  return result;
}

export function searchStoredFiles(
  snapshot: StorageSnapshot,
  query: string,
  options?: { bucketId?: string | null; extensionFilter?: string | null },
): SearchMatch[] {
  const q = query.trim().toLowerCase();
  const extFilter = options?.extensionFilter?.trim().toUpperCase() || null;
  const bucketMap = new Map<string, BucketItem>();
  for (const b of snapshot.buckets) {
    bucketMap.set(b.id, b);
  }

  const matches: SearchMatch[] = [];
  for (const file of snapshot.files) {
    if (options?.bucketId && file.bucketId !== options.bucketId) {
      continue;
    }
    if (extFilter && file.extension.toUpperCase() !== extFilter) {
      continue;
    }
    const bucket = bucketMap.get(file.bucketId);
    const bucketName = bucket ? bucket.name : 'unknown';
    const folderPath = buildFolderPathString(bucketName, snapshot.folders, file.folderId);
    const matchesName = !q || file.name.toLowerCase().includes(q) || folderPath.toLowerCase().includes(q);
    if (matchesName) {
      matches.push({
        file,
        bucketName,
        folderPath,
      });
    }
  }

  return matches.sort((a, b) => b.file.uploadedAt.localeCompare(a.file.uploadedAt));
}
