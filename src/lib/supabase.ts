import { createClient } from '@supabase/supabase-js';
import {
  StorageBucket,
  StorageFile,
  StorageFolder,
  getFileFormat,
  sanitizeFileName,
} from '../types/storage';

export const SUPABASE_URL = 'https://ubnggfpfvyrqugapjlzq.supabase.co';
export const SUPABASE_ANON_KEY = 'sb_publishable_g5ExHnPQUwKfa2LyPrZPqA_oa7jThUY';
export const STORAGE_BUCKET = 'akademik-storage';

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

export interface SupabaseConnectionError {
  code: string;
  message: string;
  hint?: string;
  isPermissionOrMissingTable: boolean;
}

export const SUPABASE_SETUP_SQL = `-- Jalankan skrip ini di Supabase SQL Editor untuk menyiapkan tabel & akses publik

CREATE TABLE IF NOT EXISTS public.storage_buckets (
  name text PRIMARY KEY,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.storage_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_name text NOT NULL REFERENCES public.storage_buckets(name) ON DELETE CASCADE,
  name text NOT NULL,
  parent_path text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.storage_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_name text NOT NULL REFERENCES public.storage_buckets(name) ON DELETE CASCADE,
  folder_path text NOT NULL DEFAULT '',
  name text NOT NULL,
  file_type text DEFAULT '',
  size_bytes bigint NOT NULL DEFAULT 0,
  storage_path text NOT NULL,
  public_url text NOT NULL,
  uploaded_at timestamptz DEFAULT now(),
  created_at timestamptz DEFAULT now()
);

GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.storage_buckets TO anon, authenticated;
GRANT ALL ON TABLE public.storage_folders TO anon, authenticated;
GRANT ALL ON TABLE public.storage_files TO anon, authenticated;

ALTER TABLE public.storage_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access buckets" ON public.storage_buckets;
CREATE POLICY "Public access buckets" ON public.storage_buckets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access folders" ON public.storage_folders;
CREATE POLICY "Public access folders" ON public.storage_folders FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access files" ON public.storage_files;
CREATE POLICY "Public access files" ON public.storage_files FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

INSERT INTO storage.buckets (id, name, public)
VALUES ('akademik-storage', 'akademik-storage', true)
ON CONFLICT (id) DO UPDATE SET public = true;

DROP POLICY IF EXISTS "Public read akademik-storage" ON storage.objects;
CREATE POLICY "Public read akademik-storage" ON storage.objects FOR SELECT TO anon, authenticated USING (bucket_id = 'akademik-storage');

DROP POLICY IF EXISTS "Public upload akademik-storage" ON storage.objects;
CREATE POLICY "Public upload akademik-storage" ON storage.objects FOR INSERT TO anon, authenticated WITH CHECK (bucket_id = 'akademik-storage');

DROP POLICY IF EXISTS "Public delete akademik-storage" ON storage.objects;
CREATE POLICY "Public delete akademik-storage" ON storage.objects FOR DELETE TO anon, authenticated USING (bucket_id = 'akademik-storage');
`;

function parseSupabaseError(error: unknown): SupabaseConnectionError {
  const err = error as { code?: string; message?: string; hint?: string } | null;
  const code = err?.code ?? 'UNKNOWN';
  const message = err?.message ?? 'Gagal terhubung ke Supabase.';
  const hint = err?.hint;
  const isPermissionOrMissingTable =
    code === '42501' ||
    code === '42P01' ||
    code === 'PGRST205' ||
    message.toLowerCase().includes('permission denied') ||
    message.toLowerCase().includes('does not exist');

  return {
    code,
    message,
    hint,
    isPermissionOrMissingTable,
  };
}

function normalizePath(path: unknown): string {
  if (typeof path !== 'string') return '';
  return path.replace(/^\/+|\/+$/g, '');
}

function mapBucketRow(row: Record<string, unknown>): StorageBucket {
  return {
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapFolderRow(row: Record<string, unknown>): StorageFolder {
  const name = String(row.name ?? '');
  const parentPath = normalizePath(row.parent_path);
  const fullPath = parentPath ? `${parentPath}/${name}` : name;

  return {
    id: String(row.id ?? `${row.bucket_name ?? ''}:${fullPath}`),
    bucket_name: String(row.bucket_name ?? ''),
    name,
    parent_path: parentPath,
    full_path: fullPath,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function deriveFolderPathFromStoragePath(storagePath: string, bucketName: string): string {
  if (!storagePath) return '';
  const parts = storagePath.split('/').filter(Boolean);
  if (parts.length <= 1) return '';
  const withoutFile = parts.slice(0, -1);
  if (bucketName && withoutFile[0] === bucketName) {
    return withoutFile.slice(1).join('/');
  }
  return withoutFile.slice(1).join('/');
}

function mapFileRow(row: Record<string, unknown>): StorageFile {
  const name = String(row.name ?? 'dokumen');
  const fileType = String(row.file_type ?? row.mime_type ?? '');
  const storagePath = String(row.storage_path ?? '');
  const bucketName = String(row.bucket_name ?? '');
  const explicitFolderPath = normalizePath(row.folder_path);
  const folderPath =
    explicitFolderPath || deriveFolderPathFromStoragePath(storagePath, bucketName);

  return {
    id: String(row.id ?? ''),
    bucket_name: bucketName,
    folder_path: folderPath,
    name,
    size_bytes: Number(row.size_bytes ?? row.size ?? 0),
    file_type: fileType,
    extension: getFileFormat(name, fileType),
    storage_path: storagePath,
    public_url: String(row.public_url ?? ''),
    uploaded_at: String(row.uploaded_at ?? row.created_at ?? new Date().toISOString()),
  };
}

export async function fetchAllStorageData(): Promise<{
  buckets: StorageBucket[];
  folders: StorageFolder[];
  files: StorageFile[];
}> {
  const [bucketsRes, foldersRes, filesRes] = await Promise.all([
    supabase.from('storage_buckets').select('*').order('created_at', { ascending: true }),
    supabase.from('storage_folders').select('*').order('name', { ascending: true }),
    supabase.from('storage_files').select('*').order('created_at', { ascending: false }),
  ]);

  if (bucketsRes.error) throw parseSupabaseError(bucketsRes.error);
  if (foldersRes.error) throw parseSupabaseError(foldersRes.error);
  if (filesRes.error) throw parseSupabaseError(filesRes.error);

  const buckets = (bucketsRes.data ?? [])
    .map((r) => mapBucketRow(r as Record<string, unknown>))
    .filter((b) => Boolean(b.name));
  const folders = (foldersRes.data ?? []).map((r) =>
    mapFolderRow(r as Record<string, unknown>)
  );
  const files = (filesRes.data ?? []).map((r) =>
    mapFileRow(r as Record<string, unknown>)
  );

  return { buckets, folders, files };
}

export async function createBucket(name: string, description: string): Promise<StorageBucket> {
  const { data, error } = await supabase
    .from('storage_buckets')
    .insert({ name, description })
    .select()
    .single();

  if (error) {
    throw parseSupabaseError(error);
  }
  return mapBucketRow(data as Record<string, unknown>);
}

export async function createFolder(params: {
  bucketName: string;
  name: string;
  parentPath: string;
}): Promise<StorageFolder> {
  const cleanParentPath = normalizePath(params.parentPath);

  const { data, error } = await supabase
    .from('storage_folders')
    .insert({
      bucket_name: params.bucketName,
      name: params.name,
      parent_path: cleanParentPath,
    })
    .select()
    .single();

  if (error) {
    throw parseSupabaseError(error);
  }
  return mapFolderRow(data as Record<string, unknown>);
}

export async function uploadFileToBucket(params: {
  file: File;
  bucket: StorageBucket;
  folderPath: string;
}): Promise<StorageFile> {
  const { file, bucket, folderPath } = params;
  const timestamp = Date.now();
  const safeName = sanitizeFileName(file.name) || `dokumen_${timestamp}`;
  const cleanFolderPath = normalizePath(folderPath);
  const storagePath = cleanFolderPath
    ? `${bucket.name}/${cleanFolderPath}/${timestamp}_${safeName}`
    : `${bucket.name}/${timestamp}_${safeName}`;

  const { error: uploadError } = await supabase.storage
    .from(STORAGE_BUCKET)
    .upload(storagePath, file, {
      cacheControl: '3600',
      upsert: false,
      contentType: file.type || undefined,
    });

  if (uploadError) {
    throw parseSupabaseError(uploadError);
  }

  const { data: urlData } = supabase.storage.from(STORAGE_BUCKET).getPublicUrl(storagePath);
  const publicUrl = urlData.publicUrl;
  const format = getFileFormat(file.name, file.type);

  const { data: insertedRow, error: dbError } = await supabase
    .from('storage_files')
    .insert({
      bucket_name: bucket.name,
      folder_path: cleanFolderPath,
      name: file.name,
      file_type: format,
      size_bytes: file.size,
      storage_path: storagePath,
      public_url: publicUrl,
    })
    .select()
    .single();

  if (dbError) {
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    throw parseSupabaseError(dbError);
  }

  return mapFileRow(insertedRow as Record<string, unknown>);
}

export async function deleteFile(file: StorageFile): Promise<void> {
  if (file.storage_path) {
    const { error: storageError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove([file.storage_path]);
    if (storageError) {
      throw parseSupabaseError(storageError);
    }
  }

  const { error: dbError } = await supabase.from('storage_files').delete().eq('id', file.id);
  if (dbError) {
    throw parseSupabaseError(dbError);
  }
}

export async function deleteFolder(
  folder: StorageFolder,
  allFolders: StorageFolder[],
  allFiles: StorageFile[]
): Promise<void> {
  const targetPrefix = folder.full_path;

  const foldersToDelete = allFolders.filter(
    (f) =>
      f.bucket_name === folder.bucket_name &&
      (f.id === folder.id ||
        f.parent_path === targetPrefix ||
        f.parent_path.startsWith(`${targetPrefix}/`))
  );

  const filesToDelete = allFiles.filter(
    (f) =>
      f.bucket_name === folder.bucket_name &&
      (f.folder_path === targetPrefix ||
        f.folder_path.startsWith(`${targetPrefix}/`))
  );

  const storagePaths = filesToDelete.map((f) => f.storage_path).filter(Boolean);

  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove(storagePaths);
    if (storageError) {
      throw parseSupabaseError(storageError);
    }
  }

  if (filesToDelete.length > 0) {
    const { error: filesDbError } = await supabase
      .from('storage_files')
      .delete()
      .in(
        'id',
        filesToDelete.map((f) => f.id)
      );
    if (filesDbError) {
      throw parseSupabaseError(filesDbError);
    }
  }

  if (foldersToDelete.length > 0) {
    const { error: foldersDbError } = await supabase
      .from('storage_folders')
      .delete()
      .in(
        'id',
        foldersToDelete.map((f) => f.id)
      );
    if (foldersDbError) {
      throw parseSupabaseError(foldersDbError);
    }
  }
}

export async function deleteBucket(
  bucket: StorageBucket,
  bucketFiles: StorageFile[]
): Promise<void> {
  const storagePaths = bucketFiles.map((f) => f.storage_path).filter(Boolean);

  if (storagePaths.length > 0) {
    const { error: storageError } = await supabase.storage
      .from(STORAGE_BUCKET)
      .remove(storagePaths);
    if (storageError) {
      throw parseSupabaseError(storageError);
    }
  }

  const { error: filesErr } = await supabase
    .from('storage_files')
    .delete()
    .eq('bucket_name', bucket.name);
  if (filesErr) throw parseSupabaseError(filesErr);

  const { error: foldersErr } = await supabase
    .from('storage_folders')
    .delete()
    .eq('bucket_name', bucket.name);
  if (foldersErr) throw parseSupabaseError(foldersErr);

  const { error: bucketErr } = await supabase
    .from('storage_buckets')
    .delete()
    .eq('name', bucket.name);
  if (bucketErr) throw parseSupabaseError(bucketErr);
}

export async function downloadFile(file: StorageFile): Promise<void> {
  if (file.storage_path) {
    const { data, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .download(file.storage_path);
    if (!error && data) {
      const url = URL.createObjectURL(data);
      const link = document.createElement('a');
      link.href = url;
      link.download = file.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      return;
    }
  }

  const response = await fetch(file.public_url);
  if (!response.ok) {
    throw new Error('Gagal mengunduh file dari Supabase Storage.');
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}
