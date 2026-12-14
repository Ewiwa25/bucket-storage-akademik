import express from 'express';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {
  collectDescendantFolderIds,
  getFileExtension,
  validateBucketName,
  validateFolderName,
  type BucketItem,
  type FolderItem,
  type StorageSnapshot,
  type StoredFileItem,
} from '../src/lib/storageLogic.ts';
import { seedInitialAcademicStorage } from './seedData.ts';

function resolveStorageDir(): string {
  if (process.env.STORAGE_DIR) {
    return path.resolve(process.env.STORAGE_DIR);
  }
  if (process.env.VERCEL === '1') {
    return path.join(os.tmpdir(), 'bucket-storage');
  }
  return path.resolve(process.cwd(), 'storage');
}

export function createApiApp() {
  const STORAGE_DIR = resolveStorageDir();
  const FILES_DIR = path.join(STORAGE_DIR, 'files');
  const METADATA_PATH = path.join(STORAGE_DIR, 'metadata.json');

  function ensureStorageReady(): StorageSnapshot {
    fs.mkdirSync(FILES_DIR, { recursive: true });
    if (!fs.existsSync(METADATA_PATH)) {
      const initial = seedInitialAcademicStorage(FILES_DIR);
      fs.writeFileSync(METADATA_PATH, JSON.stringify(initial, null, 2), 'utf8');
      return initial;
    }
    const raw = fs.readFileSync(METADATA_PATH, 'utf8');
    return JSON.parse(raw) as StorageSnapshot;
  }

  function saveStorageSnapshot(snapshot: StorageSnapshot): void {
    fs.mkdirSync(STORAGE_DIR, { recursive: true });
    fs.writeFileSync(METADATA_PATH, JSON.stringify(snapshot, null, 2), 'utf8');
  }

  function removeDiskFileSafe(diskFileName: string): void {
    const safeName = path.basename(diskFileName);
    const fullPath = path.join(FILES_DIR, safeName);
    if (fs.existsSync(fullPath)) {
      fs.unlinkSync(fullPath);
    }
  }

  ensureStorageReady();

  const app = express();

  app.use('/api/files/upload', express.raw({ type: '*/*', limit: '25mb' }));
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/storage', (_req, res) => {
    const snapshot = ensureStorageReady();
    res.json(snapshot);
  });

  app.post('/api/buckets', (req, res) => {
    const { name, description } = req.body as { name?: string; description?: string };
    const snapshot = ensureStorageReady();
    const validation = validateBucketName(
      name ?? '',
      snapshot.buckets.map((b) => b.name),
    );
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const newBucket: BucketItem = {
      id: `b-${crypto.randomUUID().slice(0, 8)}`,
      name: validation.normalized,
      description: (description ?? '').trim() || 'Penyimpanan dokumen institusi',
      createdAt: new Date().toISOString(),
    };

    snapshot.buckets.push(newBucket);
    saveStorageSnapshot(snapshot);
    res.status(201).json({ bucket: newBucket, snapshot });
  });

  app.delete('/api/buckets/:bucketId', (req, res) => {
    const { bucketId } = req.params;
    const snapshot = ensureStorageReady();
    const exists = snapshot.buckets.some((b) => b.id === bucketId);
    if (!exists) {
      res.status(404).json({ error: 'Bucket tidak ditemukan.' });
      return;
    }

    const removedFiles = snapshot.files.filter((f) => f.bucketId === bucketId);
    for (const file of removedFiles) {
      removeDiskFileSafe(file.diskFileName);
    }

    snapshot.buckets = snapshot.buckets.filter((b) => b.id !== bucketId);
    snapshot.folders = snapshot.folders.filter((f) => f.bucketId !== bucketId);
    snapshot.files = snapshot.files.filter((f) => f.bucketId !== bucketId);
    saveStorageSnapshot(snapshot);
    res.json({ snapshot });
  });

  app.post('/api/folders', (req, res) => {
    const { bucketId, parentFolderId, name } = req.body as {
      bucketId?: string;
      parentFolderId?: string | null;
      name?: string;
    };
    const snapshot = ensureStorageReady();
    const bucket = snapshot.buckets.find((b) => b.id === bucketId);
    if (!bucket) {
      res.status(404).json({ error: 'Bucket tujuan tidak ditemukan.' });
      return;
    }

    const normalizedParentId = parentFolderId || null;
    if (normalizedParentId) {
      const parentExists = snapshot.folders.some(
        (f) => f.id === normalizedParentId && f.bucketId === bucket.id,
      );
      if (!parentExists) {
        res.status(404).json({ error: 'Folder induk tidak ditemukan.' });
        return;
      }
    }

    const siblingNames = snapshot.folders
      .filter((f) => f.bucketId === bucket.id && f.parentFolderId === normalizedParentId)
      .map((f) => f.name);

    const validation = validateFolderName(name ?? '', siblingNames);
    if (!validation.valid) {
      res.status(400).json({ error: validation.error });
      return;
    }

    const newFolder: FolderItem = {
      id: `f-${crypto.randomUUID().slice(0, 8)}`,
      bucketId: bucket.id,
      parentFolderId: normalizedParentId,
      name: validation.normalized,
      createdAt: new Date().toISOString(),
    };

    snapshot.folders.push(newFolder);
    saveStorageSnapshot(snapshot);
    res.status(201).json({ folder: newFolder, snapshot });
  });

  app.delete('/api/folders/:folderId', (req, res) => {
    const { folderId } = req.params;
    const snapshot = ensureStorageReady();
    const target = snapshot.folders.find((f) => f.id === folderId);
    if (!target) {
      res.status(404).json({ error: 'Folder tidak ditemukan.' });
      return;
    }

    const toDeleteIds = collectDescendantFolderIds(snapshot.folders, folderId);
    const removedFiles = snapshot.files.filter((f) => f.folderId && toDeleteIds.has(f.folderId));
    for (const file of removedFiles) {
      removeDiskFileSafe(file.diskFileName);
    }

    snapshot.folders = snapshot.folders.filter((f) => !toDeleteIds.has(f.id));
    snapshot.files = snapshot.files.filter((f) => !f.folderId || !toDeleteIds.has(f.folderId));
    saveStorageSnapshot(snapshot);
    res.json({ snapshot });
  });

  app.post('/api/files/upload', (req, res) => {
    const bucketId = String(req.headers['x-bucket-id'] ?? '');
    const rawFolderId = String(req.headers['x-folder-id'] ?? '');
    const folderId = rawFolderId ? rawFolderId : null;
    const encodedName = String(req.headers['x-file-name'] ?? '');
    const fileName = encodedName ? decodeURIComponent(encodedName).trim() : '';
    const mimeType = String(req.headers['x-file-mime'] ?? 'application/octet-stream');

    if (!fileName) {
      res.status(400).json({ error: 'Nama file wajib disertakan.' });
      return;
    }

    const snapshot = ensureStorageReady();
    const bucket = snapshot.buckets.find((b) => b.id === bucketId);
    if (!bucket) {
      res.status(404).json({ error: 'Bucket tujuan tidak ditemukan.' });
      return;
    }

    if (folderId) {
      const folderExists = snapshot.folders.some((f) => f.id === folderId && f.bucketId === bucket.id);
      if (!folderExists) {
        res.status(404).json({ error: 'Folder tujuan tidak ditemukan.' });
        return;
      }
    }

    const bodyBuffer = Buffer.isBuffer(req.body) ? req.body : Buffer.alloc(0);
    const fileId = `file-${crypto.randomUUID().slice(0, 8)}`;
    const ext = getFileExtension(fileName);
    const safeExt = ext === 'FILE' ? 'bin' : ext.toLowerCase().replace(/[^a-z0-9]/g, '');
    const diskFileName = `${fileId}.${safeExt || 'bin'}`;

    fs.mkdirSync(FILES_DIR, { recursive: true });
    fs.writeFileSync(path.join(FILES_DIR, diskFileName), bodyBuffer);

    const newFile: StoredFileItem = {
      id: fileId,
      bucketId: bucket.id,
      folderId,
      name: path.basename(fileName),
      extension: ext,
      mimeType,
      sizeBytes: bodyBuffer.length,
      uploadedAt: new Date().toISOString(),
      diskFileName,
    };

    snapshot.files.push(newFile);
    saveStorageSnapshot(snapshot);
    res.status(201).json({ file: newFile, snapshot });
  });

  app.get('/api/files/:fileId/download', (req, res) => {
    const { fileId } = req.params;
    const inline = req.query.inline === '1';
    const snapshot = ensureStorageReady();
    const file = snapshot.files.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }

    const safeName = path.basename(file.diskFileName);
    const filePath = path.join(FILES_DIR, safeName);
    if (!fs.existsSync(filePath)) {
      res.status(404).json({ error: 'Berkas fisik tidak ditemukan di server.' });
      return;
    }

    res.setHeader('Content-Type', file.mimeType || 'application/octet-stream');
    const disposition = inline ? 'inline' : 'attachment';
    res.setHeader(
      'Content-Disposition',
      `${disposition}; filename="${encodeURIComponent(file.name)}"`,
    );
    res.sendFile(filePath);
  });

  app.delete('/api/files/:fileId', (req, res) => {
    const { fileId } = req.params;
    const snapshot = ensureStorageReady();
    const file = snapshot.files.find((f) => f.id === fileId);
    if (!file) {
      res.status(404).json({ error: 'File tidak ditemukan.' });
      return;
    }

    removeDiskFileSafe(file.diskFileName);
    snapshot.files = snapshot.files.filter((f) => f.id !== fileId);
    saveStorageSnapshot(snapshot);
    res.json({ snapshot });
  });

  app.post('/api/storage/reset', (_req, res) => {
    fs.rmSync(FILES_DIR, { recursive: true, force: true });
    const resetSnapshot = seedInitialAcademicStorage(FILES_DIR);
    saveStorageSnapshot(resetSnapshot);
    res.json(resetSnapshot);
  });

  return app;
}
