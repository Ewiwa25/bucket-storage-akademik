import type { StorageSnapshot } from './storageLogic';

async function parseJsonOrThrow<T>(response: Response): Promise<T> {
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Permintaan gagal (${response.status}).`);
  }
  return data;
}

export async function fetchStorage(): Promise<StorageSnapshot> {
  const res = await fetch('/api/storage');
  return parseJsonOrThrow<StorageSnapshot>(res);
}

export async function createBucketApi(name: string, description: string): Promise<{ snapshot: StorageSnapshot; bucketId: string }> {
  const res = await fetch('/api/buckets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, description }),
  });
  const data = await parseJsonOrThrow<{ bucket: { id: string }; snapshot: StorageSnapshot }>(res);
  return { snapshot: data.snapshot, bucketId: data.bucket.id };
}

export async function deleteBucketApi(bucketId: string): Promise<StorageSnapshot> {
  const res = await fetch(`/api/buckets/${encodeURIComponent(bucketId)}`, {
    method: 'DELETE',
  });
  const data = await parseJsonOrThrow<{ snapshot: StorageSnapshot }>(res);
  return data.snapshot;
}

export async function createFolderApi(
  bucketId: string,
  parentFolderId: string | null,
  name: string,
): Promise<{ snapshot: StorageSnapshot; folderId: string }> {
  const res = await fetch('/api/folders', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ bucketId, parentFolderId, name }),
  });
  const data = await parseJsonOrThrow<{ folder: { id: string }; snapshot: StorageSnapshot }>(res);
  return { snapshot: data.snapshot, folderId: data.folder.id };
}

export async function deleteFolderApi(folderId: string): Promise<StorageSnapshot> {
  const res = await fetch(`/api/folders/${encodeURIComponent(folderId)}`, {
    method: 'DELETE',
  });
  const data = await parseJsonOrThrow<{ snapshot: StorageSnapshot }>(res);
  return data.snapshot;
}

export async function uploadFileApi(
  bucketId: string,
  folderId: string | null,
  file: File,
): Promise<StorageSnapshot> {
  const buffer = await file.arrayBuffer();
  const res = await fetch('/api/files/upload', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/octet-stream',
      'x-bucket-id': bucketId,
      'x-folder-id': folderId ?? '',
      'x-file-name': encodeURIComponent(file.name),
      'x-file-mime': file.type || 'application/octet-stream',
    },
    body: buffer,
  });
  const data = await parseJsonOrThrow<{ snapshot: StorageSnapshot }>(res);
  return data.snapshot;
}

export async function deleteFileApi(fileId: string): Promise<StorageSnapshot> {
  const res = await fetch(`/api/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
  const data = await parseJsonOrThrow<{ snapshot: StorageSnapshot }>(res);
  return data.snapshot;
}

export function getFileDownloadUrl(fileId: string, inline = false): string {
  return `/api/files/${encodeURIComponent(fileId)}/download${inline ? '?inline=1' : ''}`;
}
