export interface StorageBucket {
  name: string;
  description: string;
  created_at: string;
}

export interface StorageFolder {
  id: string;
  bucket_name: string;
  name: string;
  parent_path: string;
  full_path: string;
  created_at: string;
}

export interface StorageFile {
  id: string;
  bucket_name: string;
  folder_path: string;
  name: string;
  size_bytes: number;
  file_type: string;
  extension: FileFormat;
  storage_path: string;
  public_url: string;
  uploaded_at: string;
}

export type FileFormat = 'PDF' | 'DOCX' | 'XLSX' | 'JPG' | 'OTHER';

export type SearchScope = 'current' | 'all';

export interface BucketPreset {
  name: string;
  description: string;
}

export const RECOMMENDED_BUCKETS: BucketPreset[] = [
  {
    name: 'bucket-akademik',
    description: 'Penyimpanan data mahasiswa',
  },
  {
    name: 'bucket-dosen',
    description: 'Penyimpanan data dosen',
  },
  {
    name: 'bucket-materi',
    description: 'Penyimpanan materi perkuliahan',
  },
  {
    name: 'bucket-administrasi',
    description: 'Dokumen administrasi',
  },
  {
    name: 'bucket-arsip',
    description: 'Penyimpanan arsip akademik',
  },
];

export const FOLDER_SUGGESTIONS: Record<string, string[]> = {
  'bucket-akademik': [
    'Data_Mahasiswa',
    'Data_Nilai',
    'Kartu_Rencana_Studi',
    'Transkrip_Nilai',
  ],
  'bucket-dosen': [
    'Data_Dosen',
    'RPS',
    'Materi_Pengajaran',
    'Jadwal_Mengajar',
  ],
  'bucket-materi': [
    'Modul_Perkuliahan',
    'Slide_Presentasi',
    'Silabus_Mata_Kuliah',
    'Panduan_Praktikum',
  ],
  'bucket-administrasi': [
    'Surat_Keputusan',
    'Kalender_Akademik',
    'Formulir_Akademik',
    'Berita_Acara',
  ],
  'bucket-arsip': [
    'Arsip_Wisuda',
    'Arsip_Akreditasi',
    'Dokumen_Kurikulum',
    'Laporan_Semester',
  ],
};

export const DEFAULT_FOLDER_SUGGESTIONS: string[] = [
  'Dokumen_Utama',
  'Lampiran',
  'Arsip_Tahunan',
  'Laporan',
];

export const ALLOWED_EXTENSIONS = ['pdf', 'docx', 'xlsx', 'jpg', 'jpeg'] as const;

export function getFileFormat(fileName: string, mimeOrType?: string): FileFormat {
  const ext = fileName.split('.').pop()?.toLowerCase() ?? '';
  const typeUpper = (mimeOrType ?? '').toUpperCase();
  if (ext === 'pdf' || typeUpper === 'PDF' || mimeOrType === 'application/pdf') return 'PDF';
  if (
    ext === 'docx' ||
    typeUpper === 'DOCX' ||
    mimeOrType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  ) {
    return 'DOCX';
  }
  if (
    ext === 'xlsx' ||
    typeUpper === 'XLSX' ||
    mimeOrType === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
  ) {
    return 'XLSX';
  }
  if (
    ext === 'jpg' ||
    ext === 'jpeg' ||
    typeUpper === 'JPG' ||
    typeUpper === 'JPEG' ||
    mimeOrType === 'image/jpeg'
  ) {
    return 'JPG';
  }
  return 'OTHER';
}

export function isAllowedUploadFile(file: File): boolean {
  const ext = file.name.split('.').pop()?.toLowerCase() ?? '';
  return (ALLOWED_EXTENSIONS as readonly string[]).includes(ext);
}

export function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const exponent = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, exponent);
  if (exponent === 0) return `${bytes} B`;
  return `${value < 10 ? value.toFixed(1) : Math.round(value)} ${units[exponent]}`;
}

export function formatTimestamp(isoString: string): string {
  if (!isoString) return '—';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function sanitizeBucketName(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/\s+/g, '-')
    .replace(/[^a-z0-9-]/g, '')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function sanitizeFolderName(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

export function sanitizeFileName(input: string): string {
  return input
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^a-zA-Z0-9._-]/g, '');
}
