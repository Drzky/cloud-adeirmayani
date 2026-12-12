import type {
  ActivityItem,
  AppStateResponse,
  Bucket,
  FileFormat,
  Folder,
  StoredFile,
} from '../types';

const STORAGE_KEY = 'cloud_bucket_storage_state_v1';
const TOMBSTONE_KEY = 'cloud_bucket_deleted_tombstones_v1';
const memoryFileBlobs = new Map<string, Blob>();

export interface DeletedTombstones {
  buckets: string[];
  folders: string[];
  files: string[];
}

export function loadTombstones(): DeletedTombstones {
  try {
    const raw = localStorage.getItem(TOMBSTONE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DeletedTombstones>;
      return {
        buckets: Array.isArray(parsed.buckets) ? parsed.buckets : [],
        folders: Array.isArray(parsed.folders) ? parsed.folders : [],
        files: Array.isArray(parsed.files) ? parsed.files : [],
      };
    }
  } catch {
    // ignore
  }
  return { buckets: [], folders: [], files: [] };
}

export function recordTombstones(add: Partial<DeletedTombstones>): DeletedTombstones {
  const current = loadTombstones();
  const next: DeletedTombstones = {
    buckets: Array.from(new Set([...current.buckets, ...(add.buckets || [])])).slice(-200),
    folders: Array.from(new Set([...current.folders, ...(add.folders || [])])).slice(-300),
    files: Array.from(new Set([...current.files, ...(add.files || [])])).slice(-500),
  };
  try {
    localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
  return next;
}

export function clearTombstonesForIds(ids: Partial<DeletedTombstones>): void {
  const current = loadTombstones();
  const rmBuckets = new Set(ids.buckets || []);
  const rmFolders = new Set(ids.folders || []);
  const rmFiles = new Set(ids.files || []);
  const next: DeletedTombstones = {
    buckets: current.buckets.filter((id) => !rmBuckets.has(id)),
    folders: current.folders.filter((id) => !rmFolders.has(id)),
    files: current.files.filter((id) => !rmFiles.has(id)),
  };
  try {
    localStorage.setItem(TOMBSTONE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function storeLocalFileBlob(fileId: string, blob: Blob): void {
  memoryFileBlobs.set(fileId, blob);
}

export function getLocalFileBlob(fileId: string): Blob | null {
  return memoryFileBlobs.get(fileId) ?? null;
}

export function detectFileFormat(fileName: string, mimeType: string): FileFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  if (ext === 'pdf' || mimeType.includes('pdf')) return 'PDF';
  if (ext === 'docx' || ext === 'doc' || mimeType.includes('wordprocessingml')) return 'DOCX';
  if (ext === 'xlsx' || ext === 'xls' || ext === 'csv' || mimeType.includes('spreadsheetml')) return 'XLSX';
  if (ext === 'jpg' || ext === 'jpeg' || ext === 'png' || ext === 'webp' || mimeType.startsWith('image/')) {
    return 'JPG';
  }
  return 'OTHER';
}

export function createSeedState(): AppStateResponse {
  const now = new Date('2026-12-10T08:30:00.000Z');
  const iso = (minutesAgo: number) => new Date(now.getTime() - minutesAgo * 60_000).toISOString();

  const buckets: Bucket[] = [
    {
      id: 'bucket-akademik',
      name: 'bucket-akademik',
      description: 'Penyimpanan data mahasiswa, nilai, KRS, dan transkrip akademik',
      region: 'ap-southeast-1 (Jakarta)',
      access: 'Publik',
      createdAt: iso(4320),
    },
    {
      id: 'bucket-dosen',
      name: 'bucket-dosen',
      description: 'Penyimpanan data dosen, RPS, dan materi pengajaran',
      region: 'ap-southeast-1 (Jakarta)',
      access: 'Publik',
      createdAt: iso(4200),
    },
    {
      id: 'bucket-materi',
      name: 'bucket-materi',
      description: 'Penyimpanan materi perkuliahan dan modul praktikum',
      region: 'ap-southeast-1 (Jakarta)',
      access: 'Publik',
      createdAt: iso(4100),
    },
    {
      id: 'bucket-administrasi',
      name: 'bucket-administrasi',
      description: 'Dokumen administrasi fakultas, SK, dan jadwal perkuliahan',
      region: 'ap-southeast-1 (Jakarta)',
      access: 'Publik',
      createdAt: iso(3900),
    },
    {
      id: 'bucket-arsip',
      name: 'bucket-arsip',
      description: 'Penyimpanan arsip akademik tahunan dan laporan akreditasi',
      region: 'ap-southeast-1 (Jakarta)',
      access: 'Publik',
      createdAt: iso(3600),
    },
  ];

  const folders: Folder[] = [
    { id: 'fld-aka-1', bucketId: 'bucket-akademik', parentId: null, name: 'Data_Mahasiswa', createdAt: iso(3500) },
    { id: 'fld-aka-2', bucketId: 'bucket-akademik', parentId: null, name: 'Data_Nilai', createdAt: iso(3490) },
    { id: 'fld-aka-3', bucketId: 'bucket-akademik', parentId: null, name: 'Kartu_Rencana_Studi', createdAt: iso(3480) },
    { id: 'fld-aka-4', bucketId: 'bucket-akademik', parentId: null, name: 'Transkrip_Nilai', createdAt: iso(3470) },
    { id: 'fld-dos-1', bucketId: 'bucket-dosen', parentId: null, name: 'Data_Dosen', createdAt: iso(3400) },
    { id: 'fld-dos-2', bucketId: 'bucket-dosen', parentId: null, name: 'RPS', createdAt: iso(3390) },
    { id: 'fld-dos-3', bucketId: 'bucket-dosen', parentId: null, name: 'Materi_Pengajaran', createdAt: iso(3380) },
    { id: 'fld-mat-1', bucketId: 'bucket-materi', parentId: null, name: 'Pertemuan_01_07', createdAt: iso(3300) },
    { id: 'fld-mat-2', bucketId: 'bucket-materi', parentId: null, name: 'Pertemuan_08_14', createdAt: iso(3290) },
    { id: 'fld-mat-3', bucketId: 'bucket-materi', parentId: null, name: 'Modul_Praktikum', createdAt: iso(3280) },
    { id: 'fld-adm-1', bucketId: 'bucket-administrasi', parentId: null, name: 'Surat_Keputusan', createdAt: iso(3200) },
    { id: 'fld-adm-2', bucketId: 'bucket-administrasi', parentId: null, name: 'Jadwal_Kuliah', createdAt: iso(3190) },
    { id: 'fld-adm-3', bucketId: 'bucket-administrasi', parentId: null, name: 'Berita_Acara', createdAt: iso(3180) },
    { id: 'fld-ars-1', bucketId: 'bucket-arsip', parentId: null, name: 'Arsip_2025', createdAt: iso(3100) },
    { id: 'fld-ars-2', bucketId: 'bucket-arsip', parentId: null, name: 'Arsip_2026', createdAt: iso(3090) },
    { id: 'fld-ars-3', bucketId: 'bucket-arsip', parentId: null, name: 'Laporan_Akademik', createdAt: iso(3080) },
  ];

  const files: StoredFile[] = [
    {
      id: 'fil-aka-1',
      bucketId: 'bucket-akademik',
      folderId: 'fld-aka-1',
      name: 'Daftar_Mahasiswa_SI_Semester5.xlsx',
      format: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 24576,
      uploadedAt: iso(1200),
      uploadedBy: 'Admin Akademik',
      diskName: 'fil-aka-1_Daftar_Mahasiswa_SI_Semester5.xlsx',
    },
    {
      id: 'fil-aka-2',
      bucketId: 'bucket-akademik',
      folderId: 'fld-aka-2',
      name: 'Rekap_Nilai_Cloud_Computing_2026.pdf',
      format: 'PDF',
      mimeType: 'application/pdf',
      size: 48120,
      uploadedAt: iso(980),
      uploadedBy: 'Admin Akademik',
      diskName: 'fil-aka-2_Rekap_Nilai_Cloud_Computing_2026.pdf',
    },
    {
      id: 'fil-aka-3',
      bucketId: 'bucket-akademik',
      folderId: 'fld-aka-3',
      name: 'KRS_Mahasiswa_Reguler_CK.docx',
      format: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 18432,
      uploadedAt: iso(840),
      uploadedBy: 'Bagian Akademik',
      diskName: 'fil-aka-3_KRS_Mahasiswa_Reguler_CK.docx',
    },
    {
      id: 'fil-dos-1',
      bucketId: 'bucket-dosen',
      folderId: 'fld-dos-1',
      name: 'Biodata_Dosen_Sistem_Informasi.pdf',
      format: 'PDF',
      mimeType: 'application/pdf',
      size: 36240,
      uploadedAt: iso(600),
      uploadedBy: 'Bagian Kepegawaian',
      diskName: 'fil-dos-1_Biodata_Dosen_Sistem_Informasi.pdf',
    },
    {
      id: 'fil-dos-2',
      bucketId: 'bucket-dosen',
      folderId: 'fld-dos-2',
      name: 'RPS_Cloud_Computing_SI_2026.docx',
      format: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 22100,
      uploadedAt: iso(540),
      uploadedBy: 'Subarkah Abdullah',
      diskName: 'fil-dos-2_RPS_Cloud_Computing_SI_2026.docx',
    },
    {
      id: 'fil-dos-3',
      bucketId: 'bucket-dosen',
      folderId: 'fld-dos-3',
      name: 'Jadwal_Mengajar_Semester_Gasal.xlsx',
      format: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 19400,
      uploadedAt: iso(480),
      uploadedBy: 'Sekretariat Prodi',
      diskName: 'fil-dos-3_Jadwal_Mengajar_Semester_Gasal.xlsx',
    },
    {
      id: 'fil-mat-1',
      bucketId: 'bucket-materi',
      folderId: 'fld-mat-1',
      name: 'Modul_01_Arsitektur_Cloud_Storage.pdf',
      format: 'PDF',
      mimeType: 'application/pdf',
      size: 62400,
      uploadedAt: iso(420),
      uploadedBy: 'Tim Pengajar Cloud',
      diskName: 'fil-mat-1_Modul_01_Arsitektur_Cloud_Storage.pdf',
    },
    {
      id: 'fil-mat-2',
      bucketId: 'bucket-materi',
      folderId: 'fld-mat-3',
      name: 'Panduan_Praktikum_Bucket_Storage.docx',
      format: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 28500,
      uploadedAt: iso(360),
      uploadedBy: 'Asisten Lab Cloud',
      diskName: 'fil-mat-2_Panduan_Praktikum_Bucket_Storage.docx',
    },
    {
      id: 'fil-mat-3',
      bucketId: 'bucket-materi',
      folderId: 'fld-mat-2',
      name: 'Tabel_Perbandingan_Cloud_Provider.xlsx',
      format: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 21800,
      uploadedAt: iso(300),
      uploadedBy: 'Tim Pengajar Cloud',
      diskName: 'fil-mat-3_Tabel_Perbandingan_Cloud_Provider.xlsx',
    },
    {
      id: 'fil-adm-1',
      bucketId: 'bucket-administrasi',
      folderId: 'fld-adm-1',
      name: 'SK_Kalender_Akademik_2026_2027.pdf',
      format: 'PDF',
      mimeType: 'application/pdf',
      size: 41200,
      uploadedAt: iso(190),
      uploadedBy: 'Tata Usaha Fakultas',
      diskName: 'fil-adm-1_SK_Kalender_Akademik_2026_2027.pdf',
    },
    {
      id: 'fil-adm-2',
      bucketId: 'bucket-administrasi',
      folderId: 'fld-adm-2',
      name: 'Jadwal_Perkuliahan_Fakultas_Ilkom.xlsx',
      format: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 25600,
      uploadedAt: iso(140),
      uploadedBy: 'Tata Usaha Fakultas',
      diskName: 'fil-adm-2_Jadwal_Perkuliahan_Fakultas_Ilkom.xlsx',
    },
    {
      id: 'fil-adm-3',
      bucketId: 'bucket-administrasi',
      folderId: 'fld-adm-3',
      name: 'Berita_Acara_Ujian_Akhir_Semester.docx',
      format: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 20400,
      uploadedAt: iso(95),
      uploadedBy: 'Panitia Ujian',
      diskName: 'fil-adm-3_Berita_Acara_Ujian_Akhir_Semester.docx',
    },
    {
      id: 'fil-ars-1',
      bucketId: 'bucket-arsip',
      folderId: 'fld-ars-1',
      name: 'Laporan_Evaluasi_Pembelajaran_2025.pdf',
      format: 'PDF',
      mimeType: 'application/pdf',
      size: 38900,
      uploadedAt: iso(65),
      uploadedBy: 'Arsiparis Utama',
      diskName: 'fil-ars-1_Laporan_Evaluasi_Pembelajaran_2025.pdf',
    },
    {
      id: 'fil-ars-2',
      bucketId: 'bucket-arsip',
      folderId: 'fld-ars-2',
      name: 'Rekap_Kelulusan_Mahasiswa_2026.xlsx',
      format: 'XLSX',
      mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      size: 27400,
      uploadedAt: iso(40),
      uploadedBy: 'Arsiparis Utama',
      diskName: 'fil-ars-2_Rekap_Kelulusan_Mahasiswa_2026.xlsx',
    },
    {
      id: 'fil-ars-3',
      bucketId: 'bucket-arsip',
      folderId: 'fld-ars-3',
      name: 'Dokumen_Akreditasi_Prodi_SI.docx',
      format: 'DOCX',
      mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      size: 23800,
      uploadedAt: iso(18),
      uploadedBy: 'Tim Akreditasi',
      diskName: 'fil-ars-3_Dokumen_Akreditasi_Prodi_SI.docx',
    },
  ];

  const activities: ActivityItem[] = [
    {
      id: 'act-seed-1',
      action: 'upload',
      title: 'Dokumen_Akreditasi_Prodi_SI.docx diunggah',
      detail: 'bucket-arsip / Laporan_Akademik',
      timestamp: iso(18),
    },
    {
      id: 'act-seed-2',
      action: 'create_bucket',
      title: '5 Bucket Akademik Siap Digunakan',
      detail: 'Cloud Bucket Storage',
      timestamp: iso(1200),
    },
  ];

  return { buckets, folders, files, activities };
}

export function loadLocalFallbackState(): AppStateResponse {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<AppStateResponse>;
      if (Array.isArray(parsed.buckets)) {
        return {
          buckets: parsed.buckets,
          folders: Array.isArray(parsed.folders) ? parsed.folders : [],
          files: Array.isArray(parsed.files) ? parsed.files : [],
          activities: Array.isArray(parsed.activities) ? parsed.activities : [],
        };
      }
    }
  } catch {
    // Ignore storage read errors
  }
  const seeded = createSeedState();
  saveLocalFallbackState(seeded);
  return seeded;
}

export function saveLocalFallbackState(state: AppStateResponse): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // Ignore storage quota errors
  }
}

function createClientMinimalPdf(title: string, subtitle: string, lines: string[]): Blob {
  const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');
  const textOps = [
    'BT',
    '/F1 16 Tf',
    '56 760 Td',
    `(${esc(title)}) Tj`,
    '/F1 11 Tf',
    '0 -24 Td',
    `(${esc(subtitle)}) Tj`,
    '0 -18 Td',
    '(------------------------------------------------------------------------) Tj',
    ...lines.flatMap((line) => ['0 -20 Td', `(${esc(line)}) Tj`]),
    'ET',
  ].join('\n');

  const objects = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${textOps.length} >>\nstream\n${textOps}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefOffset = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i += 1) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return new Blob([pdf], { type: 'application/pdf' });
}

export function buildGeneratedFileBlob(file: StoredFile): Blob {
  const existing = getLocalFileBlob(file.id);
  if (existing) return existing;

  if (file.format === 'PDF') {
    return createClientMinimalPdf(
      file.name,
      `Bucket: ${file.bucketId} | Diunggah oleh: ${file.uploadedBy}`,
      [
        `Waktu Unggah : ${file.uploadedAt}`,
        `Ukuran Berkas: ${file.size} bytes`,
        'Status Cloud : Tersinkron Real-Time di Cloud Bucket Storage',
      ]
    );
  }

  const text = [
    'CLOUD BUCKET STORAGE - DOKUMEN AKADEMIK',
    `Nama Berkas : ${file.name}`,
    `Bucket      : ${file.bucketId}`,
    `Diunggah    : ${file.uploadedAt}`,
    `Pengunggah  : ${file.uploadedBy}`,
  ].join('\n');
  return new Blob([text], { type: file.mimeType || 'text/plain;charset=utf-8' });
}
