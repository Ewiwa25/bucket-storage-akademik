import fs from 'node:fs';
import path from 'node:path';
import type { BucketItem, FolderItem, StorageSnapshot, StoredFileItem } from '../src/lib/storageLogic.ts';

function buildValidPdfBuffer(title: string, lines: string[]): Buffer {
  const escapePdfText = (input: string): string =>
    input.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

  const textOps = [
    'BT',
    '/F1 15 Tf',
    '54 740 Td',
    `(${escapePdfText(title)}) Tj`,
    '/F1 10 Tf',
    '0 -26 Td',
    ...lines.flatMap((line) => [`(${escapePdfText(line)}) Tj`, '0 -16 Td']),
    'ET',
  ].join('\n');

  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${Buffer.byteLength(textOps, 'utf8')} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(Buffer.byteLength(pdf, 'utf8'));
    pdf += obj;
  }

  const xrefOffset = Buffer.byteLength(pdf, 'utf8');
  pdf += `xref\n0 ${objects.length + 1}\n`;
  pdf += '0000000000 65535 f \n';
  for (let i = 1; i < offsets.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'utf8');
}

// Valid minimal 1x1 solid teal JPEG (JFIF) so browsers render <img> cleanly with naturalWidth > 0
const MINIMAL_VALID_JPEG_BASE64 =
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=';

function crc32(buf: Buffer): number {
  let crc = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    crc ^= buf[i];
    for (let j = 0; j < 8; j += 1) {
      const mask = -(crc & 1);
      crc = (crc >>> 1) ^ (0xedb88320 & mask);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function buildMinimalZip(entries: Array<{ name: string; content: string }>): Buffer {
  const localParts: Buffer[] = [];
  const centralParts: Buffer[] = [];
  let offset = 0;

  for (const entry of entries) {
    const nameBuf = Buffer.from(entry.name, 'utf8');
    const dataBuf = Buffer.from(entry.content, 'utf8');
    const crc = crc32(dataBuf);

    const localHeader = Buffer.alloc(30);
    localHeader.writeUInt32LE(0x04034b50, 0);
    localHeader.writeUInt16LE(20, 4);
    localHeader.writeUInt16LE(0, 6);
    localHeader.writeUInt16LE(0, 8);
    localHeader.writeUInt16LE(0, 10);
    localHeader.writeUInt16LE(0, 12);
    localHeader.writeUInt32LE(crc, 14);
    localHeader.writeUInt32LE(dataBuf.length, 18);
    localHeader.writeUInt32LE(dataBuf.length, 22);
    localHeader.writeUInt16LE(nameBuf.length, 26);
    localHeader.writeUInt16LE(0, 28);

    const centralHeader = Buffer.alloc(46);
    centralHeader.writeUInt32LE(0x02014b50, 0);
    centralHeader.writeUInt16LE(20, 4);
    centralHeader.writeUInt16LE(20, 6);
    centralHeader.writeUInt16LE(0, 8);
    centralHeader.writeUInt16LE(0, 10);
    centralHeader.writeUInt16LE(0, 12);
    centralHeader.writeUInt16LE(0, 14);
    centralHeader.writeUInt32LE(crc, 16);
    centralHeader.writeUInt32LE(dataBuf.length, 20);
    centralHeader.writeUInt32LE(dataBuf.length, 24);
    centralHeader.writeUInt16LE(nameBuf.length, 28);
    centralHeader.writeUInt16LE(0, 30);
    centralHeader.writeUInt16LE(0, 32);
    centralHeader.writeUInt16LE(0, 34);
    centralHeader.writeUInt16LE(0, 36);
    centralHeader.writeUInt32LE(0, 38);
    centralHeader.writeUInt32LE(offset, 42);

    localParts.push(localHeader, nameBuf, dataBuf);
    centralParts.push(centralHeader, nameBuf);
    offset += localHeader.length + nameBuf.length + dataBuf.length;
  }

  const centralDir = Buffer.concat(centralParts);
  const endRecord = Buffer.alloc(22);
  endRecord.writeUInt32LE(0x06054b50, 0);
  endRecord.writeUInt16LE(0, 4);
  endRecord.writeUInt16LE(0, 6);
  endRecord.writeUInt16LE(entries.length, 8);
  endRecord.writeUInt16LE(entries.length, 10);
  endRecord.writeUInt32LE(centralDir.length, 12);
  endRecord.writeUInt32LE(offset, 16);
  endRecord.writeUInt16LE(0, 20);

  return Buffer.concat([...localParts, centralDir, endRecord]);
}

function buildSampleDocxBuffer(title: string, body: string): Buffer {
  return buildMinimalZip([
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>',
    },
    {
      name: 'word/document.xml',
      content: `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body><w:p><w:r><w:t>${title}</w:t></w:r></w:p><w:p><w:r><w:t>${body}</w:t></w:r></w:p></w:body></w:document>`,
    },
  ]);
}

function buildSampleXlsxBuffer(sheetTitle: string, summary: string): Buffer {
  return buildMinimalZip([
    {
      name: '[Content_Types].xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>',
    },
    {
      name: '_rels/.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>',
    },
    {
      name: 'xl/workbook.xml',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheets><sheet name="Data" sheetId="1" r:id="rId1" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"/></sheets></workbook>',
    },
    {
      name: 'xl/_rels/workbook.xml.rels',
      content:
        '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>',
    },
    {
      name: 'xl/worksheets/sheet1.xml',
      content: `<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData><row r="1"><c r="A1" t="inlineStr"><is><t>${sheetTitle}</t></is></c><c r="B1" t="inlineStr"><is><t>${summary}</t></is></c></row></sheetData></worksheet>`,
    },
  ]);
}

export function seedInitialAcademicStorage(filesDir: string): StorageSnapshot {
  fs.mkdirSync(filesDir, { recursive: true });

  const now = '2026-11-17T08:00:00.000Z';
  const buckets: BucketItem[] = [
    { id: 'b-akademik', name: 'bucket-akademik', description: 'Penyimpanan data mahasiswa', createdAt: now },
    { id: 'b-dosen', name: 'bucket-dosen', description: 'Penyimpanan data dosen', createdAt: now },
    { id: 'b-materi', name: 'bucket-materi', description: 'Penyimpanan materi perkuliahan', createdAt: now },
    { id: 'b-administrasi', name: 'bucket-administrasi', description: 'Dokumen administrasi', createdAt: now },
    { id: 'b-arsip', name: 'bucket-arsip', description: 'Penyimpanan arsip akademik', createdAt: now },
  ];

  const folders: FolderItem[] = [
    // bucket-akademik
    { id: 'f-ak-1', bucketId: 'b-akademik', parentFolderId: null, name: 'Data_Mahasiswa', createdAt: now },
    { id: 'f-ak-2', bucketId: 'b-akademik', parentFolderId: null, name: 'Data_Nilai', createdAt: now },
    { id: 'f-ak-3', bucketId: 'b-akademik', parentFolderId: null, name: 'Kartu_Rencana_Studi', createdAt: now },
    { id: 'f-ak-4', bucketId: 'b-akademik', parentFolderId: null, name: 'Transkrip_Nilai', createdAt: now },
    // bucket-dosen
    { id: 'f-ds-1', bucketId: 'b-dosen', parentFolderId: null, name: 'Data_Dosen', createdAt: now },
    { id: 'f-ds-2', bucketId: 'b-dosen', parentFolderId: null, name: 'RPS', createdAt: now },
    { id: 'f-ds-3', bucketId: 'b-dosen', parentFolderId: null, name: 'Materi_Pengajaran', createdAt: now },
    // bucket-materi
    { id: 'f-mt-1', bucketId: 'b-materi', parentFolderId: null, name: 'Pertemuan_01_Pengantar', createdAt: now },
    { id: 'f-mt-2', bucketId: 'b-materi', parentFolderId: null, name: 'Modul_Praktikum', createdAt: now },
    { id: 'f-mt-3', bucketId: 'b-materi', parentFolderId: null, name: 'Referensi_Arsitektur', createdAt: now },
    // bucket-administrasi
    { id: 'f-ad-1', bucketId: 'b-administrasi', parentFolderId: null, name: 'Surat_Tugas', createdAt: now },
    { id: 'f-ad-2', bucketId: 'b-administrasi', parentFolderId: null, name: 'Jadwal_Perkuliahan', createdAt: now },
    { id: 'f-ad-3', bucketId: 'b-administrasi', parentFolderId: null, name: 'Berita_Acara', createdAt: now },
    // bucket-arsip
    { id: 'f-ar-1', bucketId: 'b-arsip', parentFolderId: null, name: 'Arsip_Semester_Gasal', createdAt: now },
    { id: 'f-ar-2', bucketId: 'b-arsip', parentFolderId: null, name: 'Laporan_Akreditasi', createdAt: now },
    { id: 'f-ar-3', bucketId: 'b-arsip', parentFolderId: null, name: 'Dokumen_Kurikulum', createdAt: now },
  ];

  const seedSpecs: Array<{
    id: string;
    bucketId: string;
    folderId: string;
    name: string;
    extension: string;
    mimeType: string;
    uploadedAt: string;
    buffer: Buffer;
  }> = [
    // bucket-akademik (4 files)
    {
      id: 'file-ak-1',
      bucketId: 'b-akademik',
      folderId: 'f-ak-1',
      name: 'Rekap_Data_Mahasiswa_SI_2026.xlsx',
      extension: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      uploadedAt: '2026-11-17T08:10:00.000Z',
      buffer: buildSampleXlsxBuffer('Data Mahasiswa SI', 'Semester Gasal 2026/2027 - 142 Mahasiswa Aktif'),
    },
    {
      id: 'file-ak-2',
      bucketId: 'b-akademik',
      folderId: 'f-ak-2',
      name: 'Rekap_Nilai_Cloud_Computing.xlsx',
      extension: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      uploadedAt: '2026-11-17T08:12:00.000Z',
      buffer: buildSampleXlsxBuffer('Nilai UAS Cloud Computing', 'Kelas Reguler CK/CS - Tahun Akademik 2026/2027'),
    },
    {
      id: 'file-ak-3',
      bucketId: 'b-akademik',
      folderId: 'f-ak-3',
      name: 'KRS_Semester_5_Sistem_Informasi.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:15:00.000Z',
      buffer: buildValidPdfBuffer('Kartu Rencana Studi - Semester 5', [
        'Program Studi: Sistem Informasi S-1',
        'Mata Kuliah: Cloud Computing (3 SKS)',
        'Tahun Akademik: 2026 / 2027 Semester Gasal',
        'Status Validasi: Disetujui Dosen Pembimbing Akademik',
      ]),
    },
    {
      id: 'file-ak-4',
      bucketId: 'b-akademik',
      folderId: 'f-ak-4',
      name: 'Transkrip_Nilai_Sementara.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:18:00.000Z',
      buffer: buildValidPdfBuffer('Transkrip Nilai Akademik', [
        'Fakultas Ilmu Komputer - Program Studi Sistem Informasi S-1',
        'Total SKS Ditempuh: 112 SKS',
        'Indeks Prestasi Kumulatif: 3.78',
      ]),
    },
    // bucket-dosen (3 files)
    {
      id: 'file-ds-1',
      bucketId: 'b-dosen',
      folderId: 'f-ds-1',
      name: 'Profil_Dosen_Pengampu_2026.docx',
      extension: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedAt: '2026-11-17T08:20:00.000Z',
      buffer: buildSampleDocxBuffer(
        'Data Dosen Pengampu Cloud Computing',
        'Subarkah Abdullah, S.Kom., M.Kom. - Fakultas Ilmu Komputer Sistem Informasi S-1',
      ),
    },
    {
      id: 'file-ds-2',
      bucketId: 'b-dosen',
      folderId: 'f-ds-2',
      name: 'RPS_Cloud_Computing_S1.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:22:00.000Z',
      buffer: buildValidPdfBuffer('Rencana Pembelajaran Semester (RPS)', [
        'Mata Kuliah: Cloud Computing (3 SKS)',
        'Dosen Pengampu: Subarkah Abdullah, S.Kom., M.Kom.',
        'Topik Utama: Virtualisasi, Arsitektur IaaS/PaaS/SaaS, Object Bucket Storage',
      ]),
    },
    {
      id: 'file-ds-3',
      bucketId: 'b-dosen',
      folderId: 'f-ds-3',
      name: 'Panduan_Pengajaran_Praktikum.docx',
      extension: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedAt: '2026-11-17T08:25:00.000Z',
      buffer: buildSampleDocxBuffer(
        'Panduan Pengajaran Praktikum Cloud',
        'Skenario praktikum infrastruktur penyimpanan bucket berbasis web dan deployment cloud server.',
      ),
    },
    // bucket-materi (3 files)
    {
      id: 'file-mt-1',
      bucketId: 'b-materi',
      folderId: 'f-mt-1',
      name: 'Slide_Pengantar_Cloud_Computing.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:30:00.000Z',
      buffer: buildValidPdfBuffer('Pengantar Cloud Computing', [
        'Pertemuan 01 - Konsep Komputasi Awan dan Efisiensi Operasional',
        'Model Layanan: IaaS, PaaS, SaaS serta Object Storage',
      ]),
    },
    {
      id: 'file-mt-2',
      bucketId: 'b-materi',
      folderId: 'f-mt-2',
      name: 'Modul_Praktikum_Bucket_Storage.docx',
      extension: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedAt: '2026-11-17T08:32:00.000Z',
      buffer: buildSampleDocxBuffer(
        'Modul Praktikum Bucket Storage',
        'Langkah implementasi bucket, folder terstruktur, upload file, pencarian objek, dan deploy publik.',
      ),
    },
    {
      id: 'file-mt-3',
      bucketId: 'b-materi',
      folderId: 'f-mt-3',
      name: 'Diagram_Arsitektur_Object_Storage.jpg',
      extension: 'JPG',
      mimeType: 'image/jpeg',
      uploadedAt: '2026-11-17T08:35:00.000Z',
      buffer: Buffer.from(MINIMAL_VALID_JPEG_BASE64, 'base64'),
    },
    // bucket-administrasi (3 files)
    {
      id: 'file-ad-1',
      bucketId: 'b-administrasi',
      folderId: 'f-ad-1',
      name: 'Surat_Tugas_Mengajar_Gasal_2026.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:40:00.000Z',
      buffer: buildValidPdfBuffer('Surat Tugas Pengajaran', [
        'Semester Gasal Tahun Akademik 2026 / 2027',
        'Program Studi Sistem Informasi S-1 Fakultas Ilmu Komputer',
      ]),
    },
    {
      id: 'file-ad-2',
      bucketId: 'b-administrasi',
      folderId: 'f-ad-2',
      name: 'Jadwal_Perkuliahan_Reguler_CK_CS.xlsx',
      extension: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      uploadedAt: '2026-11-17T08:42:00.000Z',
      buffer: buildSampleXlsxBuffer('Jadwal Kuliah SI', 'Cloud Computing - Kelas Reguler CK/CS'),
    },
    {
      id: 'file-ad-3',
      bucketId: 'b-administrasi',
      folderId: 'f-ad-3',
      name: 'Berita_Acara_UAS_Cloud_Computing.docx',
      extension: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedAt: '2026-11-17T08:45:00.000Z',
      buffer: buildSampleDocxBuffer(
        'Berita Acara Pelaksanaan UAS',
        'Pelaksanaan Ujian Akhir Semester Mata Kuliah Cloud Computing Program Studi Sistem Informasi.',
      ),
    },
    // bucket-arsip (3 files)
    {
      id: 'file-ar-1',
      bucketId: 'b-arsip',
      folderId: 'f-ar-1',
      name: 'Arsip_Soal_UAS_2026.pdf',
      extension: 'PDF',
      mimeType: 'application/pdf',
      uploadedAt: '2026-11-17T08:50:00.000Z',
      buffer: buildValidPdfBuffer('Arsip Soal Ujian Akhir Semester', [
        'Mata Kuliah: Cloud Computing (C6 - Merancang & Membangun Bucket Storage)',
        'Estimasi Waktu: 100 Menit',
      ]),
    },
    {
      id: 'file-ar-2',
      bucketId: 'b-arsip',
      folderId: 'f-ar-2',
      name: 'Rekap_Borang_Akreditasi_Prodi.xlsx',
      extension: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      uploadedAt: '2026-11-17T08:52:00.000Z',
      buffer: buildSampleXlsxBuffer('Arsip Akreditasi', 'Kelengkapan Dokumen Sistem Informasi S-1'),
    },
    {
      id: 'file-ar-3',
      bucketId: 'b-arsip',
      folderId: 'f-ar-3',
      name: 'Dokumen_Kurikulum_OBP_2026.docx',
      extension: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      uploadedAt: '2026-11-17T08:55:00.000Z',
      buffer: buildSampleDocxBuffer(
        'Dokumen Kurikulum Sistem Informasi',
        'Capaian Pembelajaran Mata Kuliah Cloud Computing Semester 5.',
      ),
    },
  ];

  const files: StoredFileItem[] = seedSpecs.map((spec) => {
    const diskFileName = `${spec.id}.${spec.extension.toLowerCase()}`;
    fs.writeFileSync(path.join(filesDir, diskFileName), spec.buffer);
    return {
      id: spec.id,
      bucketId: spec.bucketId,
      folderId: spec.folderId,
      name: spec.name,
      extension: spec.extension,
      mimeType: spec.mimeType,
      sizeBytes: spec.buffer.length,
      uploadedAt: spec.uploadedAt,
      diskFileName,
    };
  });

  return { buckets, folders, files };
}
