import React, { useState, useEffect } from 'react';
import { Activity, Upload, FolderPlus, Database, Trash2, Clock } from 'lucide-react';

export interface ActivityLog {
  id: string;
  action: 'upload' | 'folder' | 'bucket' | 'delete';
  title: string;
  detail: string;
  timestamp: string;
}

const STORAGE_KEY = 'cloud_bucket_activity_logs';

export const appendActivityLog = (
  action: ActivityLog['action'],
  title: string,
  detail: string
) => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const logs: ActivityLog[] = raw ? JSON.parse(raw) : [];
    const newItem: ActivityLog = {
      id: Date.now().toString(),
      action,
      title,
      detail,
      timestamp: new Date().toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify([newItem, ...logs].slice(0, 50)));
  } catch {
    // Abaikan jika storage penuh
  }
};

export const ActivityView: React.FC = () => {
  const [logs, setLogs] = useState<ActivityLog[]>([]);

  useEffect(() => {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      setLogs(JSON.parse(raw));
    } else {
      setLogs([
        {
          id: 'init-1',
          action: 'bucket',
          title: 'Inisialisasi 5 Bucket Akademik',
          detail: 'bucket-akademik, bucket-dosen, bucket-materi, bucket-administrasi, bucket-arsip',
          timestamp: '15 Des 2026, 15.30',
        },
        {
          id: 'init-2',
          action: 'upload',
          title: 'Sinkronisasi 15 Berkas Uji',
          detail: 'Seluruh bucket telah terisi masing-masing 3 berkas (21 MB)',
          timestamp: '15 Des 2026, 15.46',
        },
      ]);
    }
  }, []);

  const clearLogs = () => {
    localStorage.removeItem(STORAGE_KEY);
    setLogs([]);
  };

  const renderIcon = (action: ActivityLog['action']) => {
    switch (action) {
      case 'upload':
        return <Upload className="w-4 h-4 text-blue-600" />;
      case 'folder':
        return <FolderPlus className="w-4 h-4 text-sky-600" />;
      case 'bucket':
        return <Database className="w-4 h-4 text-indigo-600" />;
      case 'delete':
        return <Trash2 className="w-4 h-4 text-rose-600" />;
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
            <Activity className="w-5 h-5" />
          </div>
          <div>
            <h2 className="text-xl font-bold text-slate-800">Log Aktivitas Sistem</h2>
            <p className="text-sm text-slate-500">
              Riwayat unggah berkas, pembuatan folder, dan pengelolaan bucket
            </p>
          </div>
        </div>

        {logs.length > 0 && (
          <button
            onClick={clearLogs}
            className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 text-xs font-semibold text-slate-600 transition"
          >
            Bersihkan Riwayat
          </button>
        )}
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 divide-y divide-slate-100">
        {logs.length === 0 ? (
          <div className="p-10 text-center text-sm text-slate-400">
            Belum ada catatan aktivitas baru pada sesi ini.
          </div>
        ) : (
          logs.map((log) => (
            <div key={log.id} className="p-4 sm:p-5 flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5">
                <div className="w-9 h-9 rounded-xl bg-blue-50 flex items-center justify-center shrink-0 mt-0.5">
                  {renderIcon(log.action)}
                </div>
                <div>
                  <p className="text-sm font-semibold text-slate-800">{log.title}</p>
                  <p className="text-xs text-slate-500 mt-0.5">{log.detail}</p>
                </div>
              </div>
              <span className="inline-flex items-center gap-1 text-xs text-slate-400 shrink-0">
                <Clock className="w-3.5 h-3.5" />
                {log.timestamp}
              </span>
            </div>
          ))
        )}
      </div>
    </div>
  );
};
