import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

const authClient = createClient(supabaseUrl, supabaseAnonKey);

export type UserRole = 'admin' | 'pengguna';

export interface AppUser {
  id: string;
  nama: string;
  username: string;
  role: UserRole;
  created_at?: string;
}

const SESSION_KEY = 'cloud_bucket_active_user';

export function getSavedSession(): AppUser | null {
  try {
    const raw = localStorage.getItem(SESSION_KEY);
    return raw ? (JSON.parse(raw) as AppUser) : null;
  } catch {
    return null;
  }
}

export function saveSession(user: AppUser): void {
  localStorage.setItem(SESSION_KEY, JSON.stringify(user));
}

export function clearSession(): void {
  localStorage.removeItem(SESSION_KEY);
}

export async function loginUser(username: string, password: string): Promise<AppUser> {
  const cleanUsername = username.trim().toLowerCase();
  const { data, error } = await authClient
    .from('app_users')
    .select('id, nama, username, role, created_at')
    .eq('username', cleanUsername)
    .eq('password', password)
    .maybeSingle();

  if (error) {
    throw new Error(`Gagal terhubung ke database akun: ${error.message}`);
  }
  if (!data) {
    throw new Error('Username atau password salah.');
  }
  return data as AppUser;
}

export async function createUserAccount(params: {
  nama: string;
  username: string;
  password: string;
  role: UserRole;
}): Promise<AppUser> {
  const cleanUsername = params.username.trim().toLowerCase().replace(/\s+/g, '');
  if (!params.nama.trim() || !cleanUsername || !params.password.trim()) {
    throw new Error('Nama, username, dan password wajib diisi.');
  }

  const { data, error } = await authClient
    .from('app_users')
    .insert({
      nama: params.nama.trim(),
      username: cleanUsername,
      password: params.password,
      role: params.role,
    })
    .select('id, nama, username, role, created_at')
    .single();

  if (error) {
    if (error.code === '23505') {
      throw new Error(`Username "${cleanUsername}" sudah digunakan.`);
    }
    throw new Error(`Gagal membuat akun: ${error.message}`);
  }
  return data as AppUser;
}

export async function fetchAllUsers(): Promise<AppUser[]> {
  const { data, error } = await authClient
    .from('app_users')
    .select('id, nama, username, role, created_at')
    .order('created_at', { ascending: true });

  if (error) {
    throw new Error(`Gagal memuat daftar akun: ${error.message}`);
  }
  return (data ?? []) as AppUser[];
}

export async function deleteUserById(id: string): Promise<void> {
  const { error } = await authClient.from('app_users').delete().eq('id', id);
  if (error) {
    throw new Error(`Gagal menghapus akun: ${error.message}`);
  }
}
