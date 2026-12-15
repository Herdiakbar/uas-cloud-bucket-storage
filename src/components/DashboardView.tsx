import React from 'react';
import {
  Database,
  FileText,
  HardDrive,
  CloudCheck,
  Plus,
  FolderOpen,
  Search,
  ArrowUpRight,
} from 'lucide-react';
import { NavMenu } from './Sidebar';

interface BucketSummary {
  id: string;
  name: string;
  description?: string;
  fileCount?: number;
  totalSize?: number;
}

interface DashboardViewProps {
  buckets: BucketSummary[];
  totalFiles: number;
  totalSizeLabel: string;
  onNavigate: (menu: NavMenu) => void;
  onOpenBucket: (bucketId: string) => void;
  onOpenCreateBucket: () => void;
}

export const DashboardView: React.FC<DashboardViewProps> = ({
  buckets,
  totalFiles,
  totalSizeLabel,
  onNavigate,
  onOpenBucket,
  onOpenCreateBucket,
}) => {
  const maxFiles = Math.max(...buckets.map((b) => b.fileCount || 0), 1);

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-blue-600 to-sky-500 rounded-2xl p-6 text-white shadow-md shadow-blue-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <span className="inline-block text-xs font-semibold uppercase tracking-wider bg-white/15 px-3 py-1 rounded-full mb-2">
            Ringkasan Sistem Cloud
          </span>
          <h2 className="text-2xl font-bold">Dashboard Cloud Bucket Storage</h2>
          <p className="text-blue-100 text-sm mt-1">
            Pantau kapasitas penyimpanan objek, distribusi berkas per bucket, dan akses cepat layanan.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={onOpenCreateBucket}
            className="px-4 py-2.5 rounded-xl bg-white text-blue-700 hover:bg-blue-50 font-semibold text-sm flex items-center gap-2 shadow-xs transition"
          >
            <Plus className="w-4 h-4" />
            Buat Bucket
          </button>
          <button
            onClick={() => onNavigate('files')}
            className="px-4 py-2.5 rounded-xl bg-blue-800/60 hover:bg-blue-800 text-white border border-white/20 font-medium text-sm flex items-center gap-2 transition"
          >
            <FolderOpen className="w-4 h-4" />
            Buka File Manager
          </button>
        </div>
      </div>

      {/* 4 Kartu Statistik */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Bucket</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Database className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-3">{buckets.length} Bucket</p>
          <p className="text-xs text-slate-400 mt-1">Seluruh bucket berstatus Akses Publik</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Total Objek File</span>
            <div className="w-9 h-9 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center">
              <FileText className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-3">{totalFiles} File</p>
          <p className="text-xs text-slate-400 mt-1">Mendukung PDF, DOCX, XLSX, JPG</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Kapasitas Terpakai</span>
            <div className="w-9 h-9 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
              <HardDrive className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-slate-800 mt-3">{totalSizeLabel}</p>
          <p className="text-xs text-slate-400 mt-1">Tersinkronisasi dengan Supabase Storage</p>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium text-slate-500">Status Layanan</span>
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <CloudCheck className="w-5 h-5" />
            </div>
          </div>
          <p className="text-2xl font-bold text-blue-600 mt-3">Online</p>
          <p className="text-xs text-slate-400 mt-1">Vercel Edge + Supabase Cloud</p>
        </div>
      </div>

      {/* Distribusi File per Bucket & Pintasan */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white p-6 rounded-2xl border border-slate-200">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-bold text-slate-800">Distribusi File per Bucket</h3>
              <p className="text-xs text-slate-500">
                Klik nama bucket untuk langsung membuka isi folder dan file
              </p>
            </div>
            <button
              onClick={() => onNavigate('buckets')}
              className="text-xs font-semibold text-blue-600 hover:text-blue-700 flex items-center gap-1"
            >
              Kelola Semua <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="space-y-4">
            {buckets.map((bucket) => {
              const count = bucket.fileCount ?? 0;
              const pct = Math.round((count / maxFiles) * 100);
              return (
                <div
                  key={bucket.id}
                  onClick={() => onOpenBucket(bucket.id)}
                  className="p-3 rounded-xl border border-slate-100 hover:border-blue-200 hover:bg-blue-50/40 cursor-pointer transition"
                >
                  <div className="flex items-center justify-between text-sm mb-1.5">
                    <span className="font-semibold text-slate-700">{bucket.name}</span>
                    <span className="text-xs font-semibold text-blue-600">
                      {count} file
                    </span>
                  </div>
                  <div className="w-full h-2 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className="h-full bg-blue-600 rounded-full transition-all"
                      style={{ width: `${Math.max(pct, 8)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Pintasan Cepat */}
        <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col justify-between space-y-4">
          <div>
            <h3 className="font-bold text-slate-800 mb-1">Akses Cepat Fitur</h3>
            <p className="text-xs text-slate-500 mb-4">
              Navigasi langsung ke modul utama aplikasi
            </p>
            <div className="space-y-2.5">
              <button
                onClick={() => onNavigate('buckets')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-left flex items-center gap-3 transition"
              >
                <Database className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Bucket Storage</p>
                  <p className="text-xs text-slate-500">Tambah atau hapus wadah bucket</p>
                </div>
              </button>

              <button
                onClick={() => onNavigate('search')}
                className="w-full p-3 rounded-xl border border-slate-200 hover:border-blue-300 hover:bg-blue-50 text-left flex items-center gap-3 transition"
              >
                <Search className="w-5 h-5 text-blue-600 shrink-0" />
                <div>
                  <p className="text-sm font-semibold text-slate-800">Pencarian Global</p>
                  <p className="text-xs text-slate-500">Cari file di seluruh 5 bucket</p>
                </div>
              </button>
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-blue-50 border border-blue-100 text-xs text-blue-800">
            <p className="font-semibold mb-0.5">Tips Penggunaan Mobile</p>
            <p className="text-blue-600">
              Gunakan tombol menu di pojok kiri atas saat membuka aplikasi dari HP untuk berpindah halaman.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
