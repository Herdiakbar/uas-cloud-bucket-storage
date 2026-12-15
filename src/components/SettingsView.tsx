import React, { useState } from 'react';
import { Settings, Server, ShieldCheck, RefreshCw, Check } from 'lucide-react';

interface SettingsViewProps {
  onRefreshData: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({ onRefreshData }) => {
  const [autoUnderscore, setAutoUnderscore] = useState(true);
  const [publicDefault, setPublicDefault] = useState(true);
  const [synced, setSynced] = useState(false);

  const handleSync = () => {
    onRefreshData();
    setSynced(true);
    setTimeout(() => setSynced(false), 2000);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
          <Settings className="w-5 h-5" />
        </div>
        <div>
          <h2 className="text-xl font-bold text-slate-800">Pengaturan Penyimpanan</h2>
          <p className="text-sm text-slate-500">
            Konfigurasi koneksi Supabase Cloud Storage, aturan penamaan, dan sinkronisasi
          </p>
        </div>
      </div>

      {/* Info Infrastruktur */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <h3 className="font-bold text-slate-800 flex items-center gap-2">
          <Server className="w-4 h-4 text-blue-600" />
          Infrastruktur Cloud & Endpoint
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-400">Penyedia Object Storage</p>
            <p className="font-semibold text-slate-800 mt-0.5">Supabase Cloud Storage + PostgreSQL</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-400">Domain Publik Aplikasi</p>
            <p className="font-semibold text-blue-600 mt-0.5 truncate">
              uas-cloud-bucket-storage-peach.vercel.app
            </p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-400">Format Berkas Didukung</p>
            <p className="font-semibold text-slate-800 mt-0.5">PDF, DOCX, XLSX, JPG</p>
          </div>
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
            <p className="text-xs text-slate-400">Status Koneksi API</p>
            <p className="font-semibold text-blue-600 mt-0.5 flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4" /> Terhubung & Aktif
            </p>
          </div>
        </div>
      </div>

      {/* Preferensi Sistem */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200 space-y-4">
        <h3 className="font-bold text-slate-800">Preferensi Manajemen Objek</h3>

        <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Konversi Spasi Otomatis ke Garis Bawah (`_`)
            </p>
            <p className="text-xs text-slate-500">
              Mencegah error URL path saat membuat folder atau bucket baru
            </p>
          </div>
          <input
            type="checkbox"
            checked={autoUnderscore}
            onChange={(e) => setAutoUnderscore(e.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />
        </label>

        <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-100 hover:bg-slate-50 cursor-pointer">
          <div>
            <p className="text-sm font-semibold text-slate-800">
              Akses Publik Default untuk Bucket Baru
            </p>
            <p className="text-xs text-slate-500">
              Memungkinkan pratinjau langsung berkas dokumen dan gambar melalui tautan publik
            </p>
          </div>
          <input
            type="checkbox"
            checked={publicDefault}
            onChange={(e) => setPublicDefault(e.target.checked)}
            className="w-4 h-4 accent-blue-600"
          />
        </label>

        <div className="pt-2 flex justify-end">
          <button
            onClick={handleSync}
            className="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center gap-2 transition"
          >
            {synced ? <Check className="w-4 h-4" /> : <RefreshCw className="w-4 h-4" />}
            {synced ? 'Data Tersinkronisasi' : 'Sinkronisasi Ulang Data Cloud'}
          </button>
        </div>
      </div>
    </div>
  );
};
