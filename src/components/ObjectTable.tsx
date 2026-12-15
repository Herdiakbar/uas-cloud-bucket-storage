import React from 'react';
import {
  Download,
  Eye,
  FileSpreadsheet,
  FileText,
  Folder,
  Image as ImageIcon,
  SearchX,
  Trash2,
} from 'lucide-react';
import { StorageFile, StorageFolder } from '../types/storage';

interface ObjectTableProps {
  folders: StorageFolder[];
  files: StorageFile[];
  isSearching: boolean;
  searchQuery: string;
  onOpenFolder: (folder: StorageFolder) => void;
  onPreviewFile: (file: StorageFile) => void;
  onDownloadFile: (file: StorageFile) => void;
  onDeleteFolder: (folder: StorageFolder) => void;
  onDeleteFile: (file: StorageFile) => void;
  onResetSearch: () => void;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatTimestamp(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return '-';
    return new Intl.DateTimeFormat('id-ID', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(date);
  } catch {
    return '-';
  }
}

function getFileBadge(extRaw: string) {
  const ext = (extRaw || 'FILE').toUpperCase();
  if (ext === 'PDF') {
    return {
      label: 'PDF',
      badgeClass: 'bg-rose-50 text-rose-700 border-rose-200',
      icon: <FileText className="w-4 h-4 text-rose-600 shrink-0" />,
    };
  }
  if (ext === 'DOCX' || ext === 'DOC') {
    return {
      label: ext,
      badgeClass: 'bg-blue-50 text-blue-700 border-blue-200',
      icon: <FileText className="w-4 h-4 text-blue-600 shrink-0" />,
    };
  }
  if (ext === 'XLSX' || ext === 'XLS') {
    return {
      label: ext,
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      icon: <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />,
    };
  }
  return {
    label: ext,
    badgeClass: 'bg-amber-50 text-amber-700 border-amber-200',
    icon: <ImageIcon className="w-4 h-4 text-amber-600 shrink-0" />,
  };
}

export const ObjectTable: React.FC<ObjectTableProps> = ({
  folders,
  files,
  isSearching,
  searchQuery,
  onOpenFolder,
  onPreviewFile,
  onDownloadFile,
  onDeleteFolder,
  onDeleteFile,
  onResetSearch,
}) => {
  if (folders.length === 0 && files.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
        <div className="w-11 h-11 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-3">
          {isSearching ? (
            <SearchX className="w-5 h-5" />
          ) : (
            <Folder className="w-5 h-5" />
          )}
        </div>
        <h3 className="text-sm font-bold text-slate-800">
          {isSearching
            ? `Tidak ada hasil untuk "${searchQuery}"`
            : 'Belum Ada Folder atau File'}
        </h3>
        <p className="text-xs text-slate-500 mt-1">
          {isSearching
            ? 'Coba kata kunci lain atau ubah cakupan pencarian ke Semua Bucket.'
            : 'Gunakan tombol Folder baru atau area unggah di atas untuk menambahkan objek.'}
        </p>
        {isSearching && (
          <button
            type="button"
            onClick={onResetSearch}
            className="mt-4 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
          >
            Reset Pencarian
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <th className="py-3 px-4">Nama Objek</th>
              <th className="py-3 px-3">Format</th>
              <th className="py-3 px-3">Ukuran</th>
              <th className="py-3 px-3">Lokasi Path</th>
              <th className="py-3 px-3">Waktu Unggah</th>
              <th className="py-3 px-4 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-sm">
            {folders.map((folder) => {
              const folderLocation = folder.full_path
                ? `${folder.bucket_name}/${folder.full_path}/`
                : `${folder.bucket_name}/`;

              return (
                <tr
                  key={folder.id}
                  className="hover:bg-blue-50/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onOpenFolder(folder)}
                      className="flex items-center gap-2.5 font-semibold text-slate-800 hover:text-blue-700 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-amber-50 border border-amber-200/70 text-amber-600 flex items-center justify-center shrink-0">
                        <Folder className="w-4 h-4" />
                      </div>
                      <span className="truncate max-w-xs">{folder.name}</span>
                    </button>
                  </td>
                  <td className="py-3 px-3">
                    <span className="inline-block px-2 py-0.5 rounded text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                      FOLDER
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-400 font-mono">-</td>
                  <td className="py-3 px-3 text-xs text-slate-500 font-mono truncate max-w-[200px]">
                    {folderLocation}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                    {formatTimestamp(folder.created_at)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onOpenFolder(folder)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-xs font-medium text-slate-700 transition cursor-pointer"
                      >
                        <Folder className="w-3.5 h-3.5 text-blue-600" />
                        <span>Buka</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFolder(folder)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}

            {files.map((file) => {
              const badge = getFileBadge(file.extension);
              const fileLocation = file.folder_path
                ? `${file.bucket_name}/${file.folder_path}/`
                : `${file.bucket_name}/`;

              return (
                <tr
                  key={file.id}
                  className="hover:bg-blue-50/40 transition-colors"
                >
                  <td className="py-3 px-4">
                    <button
                      type="button"
                      onClick={() => onPreviewFile(file)}
                      className="flex items-center gap-2.5 font-medium text-slate-800 hover:text-blue-700 text-left cursor-pointer"
                    >
                      <div className="w-8 h-8 rounded-lg bg-slate-50 border border-slate-200/80 flex items-center justify-center shrink-0">
                        {badge.icon}
                      </div>
                      <span className="truncate max-w-xs">{file.name}</span>
                    </button>
                  </td>
                  <td className="py-3 px-3">
                    <span
                      className={`inline-block px-2 py-0.5 rounded text-[11px] font-bold border ${badge.badgeClass}`}
                    >
                      {badge.label}
                    </span>
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-600 font-mono whitespace-nowrap">
                    {formatBytes(file.size_bytes)}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-500 font-mono truncate max-w-[200px]">
                    {fileLocation}
                  </td>
                  <td className="py-3 px-3 text-xs text-slate-500 whitespace-nowrap">
                    {formatTimestamp(file.uploaded_at)}
                  </td>
                  <td className="py-3 px-4">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => onPreviewFile(file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-xs font-medium text-slate-700 transition cursor-pointer"
                      >
                        <Eye className="w-3.5 h-3.5 text-blue-600" />
                        <span>Lihat</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDownloadFile(file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:text-blue-700 hover:border-blue-200 text-xs font-medium text-slate-700 transition cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5 text-blue-600" />
                        <span>Unduh</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeleteFile(file)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 text-xs font-medium text-rose-600 transition cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};
