import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildFolderBreadcrumbs,
  buildFolderPathString,
  collectDescendantFolderIds,
  computeBucketUsage,
  computeTotalUsage,
  formatBytes,
  getFileExtension,
  searchStoredFiles,
  validateBucketName,
  validateFolderName,
  type StorageSnapshot,
} from './storageLogic';

test('formatBytes formats byte units accurately', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(512), '512 B');
  assert.equal(formatBytes(1024), '1.0 KB');
  assert.equal(formatBytes(1536), '1.5 KB');
  assert.equal(formatBytes(2 * 1024 * 1024), '2.0 MB');
});

test('validateBucketName enforces slug rules and uniqueness', () => {
  const existing = ['bucket-akademik', 'bucket-dosen'];
  assert.equal(validateBucketName('', existing).valid, false);
  assert.equal(validateBucketName('ab', existing).valid, false);
  assert.equal(validateBucketName('Bucket Akademik', existing).valid, false);
  assert.equal(validateBucketName('bucket--test', existing).valid, false);
  assert.equal(validateBucketName('bucket_invalid', existing).valid, false);
  const ok = validateBucketName('  Bucket-Skripsi  ', existing);
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'bucket-skripsi');
});

test('validateFolderName prevents empty, illegal chars, and duplicates', () => {
  const siblings = ['Data_Mahasiswa', 'Data_Nilai'];
  assert.equal(validateFolderName('   ', siblings).valid, false);
  assert.equal(validateFolderName('Folder/Baru', siblings).valid, false);
  assert.equal(validateFolderName('data_mahasiswa', siblings).valid, false);
  const ok = validateFolderName('Transkrip_Nilai', siblings);
  assert.equal(ok.valid, true);
  assert.equal(ok.normalized, 'Transkrip_Nilai');
});

test('getFileExtension extracts uppercase extension safely', () => {
  assert.equal(getFileExtension('KRS_Semester_5.pdf'), 'PDF');
  assert.equal(getFileExtension('rekap.nilai.xlsx'), 'XLSX');
  assert.equal(getFileExtension('README'), 'FILE');
});

test('breadcrumb, descendant folders, usage, and search logic work end-to-end', () => {
  const snapshot: StorageSnapshot = {
    buckets: [
      { id: 'b1', name: 'bucket-akademik', description: 'Akademik', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'b2', name: 'bucket-dosen', description: 'Dosen', createdAt: '2026-11-01T00:00:00Z' },
    ],
    folders: [
      { id: 'f1', bucketId: 'b1', parentFolderId: null, name: 'Data_Mahasiswa', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'f2', bucketId: 'b1', parentFolderId: 'f1', name: 'Angkatan_2024', createdAt: '2026-11-01T00:00:00Z' },
      { id: 'f3', bucketId: 'b2', parentFolderId: null, name: 'RPS', createdAt: '2026-11-01T00:00:00Z' },
    ],
    files: [
      {
        id: 'file1',
        bucketId: 'b1',
        folderId: 'f2',
        name: 'Daftar_Mahasiswa_SI.xlsx',
        extension: 'XLSX',
        mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        sizeBytes: 2048,
        uploadedAt: '2026-11-10T10:00:00Z',
        diskFileName: 'file1.xlsx',
      },
      {
        id: 'file2',
        bucketId: 'b2',
        folderId: 'f3',
        name: 'RPS_Cloud_Computing.pdf',
        extension: 'PDF',
        mimeType: 'application/pdf',
        sizeBytes: 4096,
        uploadedAt: '2026-11-11T10:00:00Z',
        diskFileName: 'file2.pdf',
      },
    ],
  };

  const crumbs = buildFolderBreadcrumbs(snapshot.folders, 'f2');
  assert.deepEqual(
    crumbs.map((c) => c.name),
    ['Data_Mahasiswa', 'Angkatan_2024'],
  );
  assert.equal(buildFolderPathString('bucket-akademik', snapshot.folders, 'f2'), 'bucket-akademik/Data_Mahasiswa/Angkatan_2024/');

  const descendants = collectDescendantFolderIds(snapshot.folders, 'f1');
  assert.equal(descendants.has('f1'), true);
  assert.equal(descendants.has('f2'), true);
  assert.equal(descendants.has('f3'), false);

  assert.deepEqual(computeBucketUsage('b1', snapshot.files), { bytes: 2048, fileCount: 1 });
  assert.equal(computeTotalUsage(snapshot.files), 6144);

  const globalResults = searchStoredFiles(snapshot, 'Cloud');
  assert.equal(globalResults.length, 1);
  assert.equal(globalResults[0].bucketName, 'bucket-dosen');

  const scopedResults = searchStoredFiles(snapshot, 'Cloud', { bucketId: 'b1' });
  assert.equal(scopedResults.length, 0);
});
