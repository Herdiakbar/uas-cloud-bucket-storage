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
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  description text DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.storage_folders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id uuid NOT NULL REFERENCES public.storage_buckets(id) ON DELETE CASCADE,
  name text NOT NULL,
  parent_id uuid REFERENCES public.storage_folders(id) ON DELETE CASCADE,
  path text NOT NULL DEFAULT '',
  created_at timestamptz DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.storage_files (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  bucket_id uuid NOT NULL REFERENCES public.storage_buckets(id) ON DELETE CASCADE,
  folder_id uuid REFERENCES public.storage_folders(id) ON DELETE CASCADE,
  name text NOT NULL,
  size bigint NOT NULL DEFAULT 0,
  mime_type text DEFAULT '',
  storage_path text NOT NULL,
  public_url text NOT NULL,
  created_at timestamptz DEFAULT now()
);

-- Berikan hak akses tabel ke role anon & authenticated
GRANT USAGE ON SCHEMA public TO anon, authenticated;
GRANT ALL ON TABLE public.storage_buckets TO anon, authenticated;
GRANT ALL ON TABLE public.storage_folders TO anon, authenticated;
GRANT ALL ON TABLE public.storage_files TO anon, authenticated;

-- Aktifkan RLS dengan kebijakan akses publik penuh untuk simulasi Cloud Storage
ALTER TABLE public.storage_buckets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_folders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.storage_files ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public access buckets" ON public.storage_buckets;
CREATE POLICY "Public access buckets" ON public.storage_buckets FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access folders" ON public.storage_folders;
CREATE POLICY "Public access folders" ON public.storage_folders FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "Public access files" ON public.storage_files;
CREATE POLICY "Public access files" ON public.storage_files FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Kebijakan bucket fisik Supabase Storage: akademik-storage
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

function mapBucketRow(row: Record<string, unknown>): StorageBucket {
  return {
    id: String(row.id ?? ''),
    name: String(row.name ?? ''),
    description: String(row.description ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function mapFolderRow(row: Record<string, unknown>): StorageFolder {
  return {
    id: String(row.id ?? ''),
    bucket_id: String(row.bucket_id ?? ''),
    name: String(row.name ?? ''),
    parent_id: row.parent_id ? String(row.parent_id) : null,
    path: String(row.path ?? row.name ?? ''),
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
}

function deriveFolderPathFromStoragePath(storagePath: string, bucketName?: string): string {
  if (!storagePath) return '';
  const parts = storagePath.split('/').filter(Boolean);
  if (parts.length <= 1) return '';
  const withoutFile = parts.slice(0, -1);
  if (bucketName && withoutFile[0] === bucketName) {
    return withoutFile.slice(1).join('/');
  }
  return withoutFile.slice(1).join('/');
}

function mapFileRow(
  row: Record<string, unknown>,
  folderMap: Map<string, StorageFolder>,
  bucketMap: Map<string, StorageBucket>
): StorageFile {
  const name = String(row.name ?? row.file_name ?? 'dokumen');
  const mimeType = String(row.mime_type ?? row.content_type ?? row.file_type ?? '');
  const storagePath = String(row.storage_path ?? row.path ?? '');
  const bucketId = String(row.bucket_id ?? '');
  const folderId = row.folder_id ? String(row.folder_id) : null;

  const folder = folderId ? folderMap.get(folderId) : undefined;
  const bucket = bucketMap.get(bucketId);
  const explicitFolderPath = typeof row.folder_path === 'string' ? row.folder_path : '';
  const folderPath =
    explicitFolderPath ||
    folder?.path ||
    deriveFolderPathFromStoragePath(storagePath, bucket?.name);

  return {
    id: String(row.id ?? ''),
    bucket_id: bucketId,
    folder_id: folderId,
    name,
    size: Number(row.size ?? row.file_size ?? 0),
    mime_type: mimeType,
    extension: getFileFormat(name, mimeType),
    storage_path: storagePath,
    public_url: String(row.public_url ?? row.url ?? ''),
    folder_path: folderPath,
    created_at: String(row.created_at ?? row.uploaded_at ?? new Date().toISOString()),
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

  const buckets = (bucketsRes.data ?? []).map((r) => mapBucketRow(r as Record<string, unknown>));
  const folders = (foldersRes.data ?? []).map((r) => mapFolderRow(r as Record<string, unknown>));

  const bucketMap = new Map(buckets.map((b) => [b.id, b]));
  const folderMap = new Map(folders.map((f) => [f.id, f]));

  const files = (filesRes.data ?? []).map((r) =>
    mapFileRow(r as Record<string, unknown>, folderMap, bucketMap)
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
  bucketId: string;
  name: string;
  parentId: string | null;
  path: string;
}): Promise<StorageFolder> {
  const { data, error } = await supabase
    .from('storage_folders')
    .insert({
      bucket_id: params.bucketId,
      name: params.name,
      parent_id: params.parentId,
      path: params.path,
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
  folderId: string | null;
  folderPath: string;
}): Promise<StorageFile> {
  const { file, bucket, folderId, folderPath } = params;
  const timestamp = Date.now();
  const safeName = sanitizeFileName(file.name) || `dokumen_${timestamp}`;
  const cleanFolderPath = folderPath.replace(/^\/+|\/+$/g, '');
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

  const { data: insertedRow, error: dbError } = await supabase
    .from('storage_files')
    .insert({
      bucket_id: bucket.id,
      folder_id: folderId,
      name: file.name,
      size: file.size,
      mime_type: file.type || 'application/octet-stream',
      storage_path: storagePath,
      public_url: publicUrl,
    })
    .select()
    .single();

  if (dbError) {
    // Rollback orphaned storage object if metadata insert fails
    await supabase.storage.from(STORAGE_BUCKET).remove([storagePath]);
    throw parseSupabaseError(dbError);
  }

  const row = insertedRow as Record<string, unknown>;
  return {
    id: String(row.id ?? ''),
    bucket_id: bucket.id,
    folder_id: folderId,
    name: String(row.name ?? file.name),
    size: Number(row.size ?? file.size),
    mime_type: String(row.mime_type ?? file.type),
    extension: getFileFormat(file.name, file.type),
    storage_path: storagePath,
    public_url: publicUrl,
    folder_path: cleanFolderPath,
    created_at: String(row.created_at ?? new Date().toISOString()),
  };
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
  // Collect all descendant folder IDs recursively
  const folderIdsToDelete = new Set<string>([folder.id]);
  let added = true;
  while (added) {
    added = false;
    for (const candidate of allFolders) {
      if (candidate.parent_id && folderIdsToDelete.has(candidate.parent_id) && !folderIdsToDelete.has(candidate.id)) {
        folderIdsToDelete.add(candidate.id);
        added = true;
      }
    }
  }

  const filesToDelete = allFiles.filter(
    (f) => f.folder_id && folderIdsToDelete.has(f.folder_id)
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

  const { error: foldersDbError } = await supabase
    .from('storage_folders')
    .delete()
    .in('id', Array.from(folderIdsToDelete));

  if (foldersDbError) {
    throw parseSupabaseError(foldersDbError);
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

  // Delete database records (files -> folders -> bucket)
  const { error: filesErr } = await supabase
    .from('storage_files')
    .delete()
    .eq('bucket_id', bucket.id);
  if (filesErr) throw parseSupabaseError(filesErr);

  const { error: foldersErr } = await supabase
    .from('storage_folders')
    .delete()
    .eq('bucket_id', bucket.id);
  if (foldersErr) throw parseSupabaseError(foldersErr);

  const { error: bucketErr } = await supabase
    .from('storage_buckets')
    .delete()
    .eq('id', bucket.id);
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

  // Fallback to fetching public_url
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
