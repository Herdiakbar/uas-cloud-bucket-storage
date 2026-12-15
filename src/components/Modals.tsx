import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  ExternalLink,
  FileText,
  FolderPlus,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { SUPABASE_SETUP_SQL } from '../lib/supabase';
import { StorageBucket, StorageFile, StorageFolder } from '../types/storage';

export type DeleteTarget =
  | {
      type: 'bucket';
      bucket: StorageBucket;
      folderCount: number;
      fileCount: number;
    }
  | {
      type: 'folder';
      folder: StorageFolder;
    }
  | {
      type: 'file';
      file: StorageFile;
    };

interface CreateBucketModalProps {
  isOpen: boolean;
  isSubmitting: boolean;
  existingNames: string[];
  onClose: () => void;
  onSubmit: (name: string, description: string) => Promise<void> | void;
}

export const CreateBucketModal: React.FC<CreateBucketModalProps> = ({
  isOpen,
  isSubmitting,
  existingNames,
  onClose,
  onSubmit,
}) => {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setDescription('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, '-')
      .replace(/^-+|-+$/g, '');

    if (!cleanName) {
      setError('Nama bucket wajib diisi (huruf kecil, angka, atau tanda hubung).');
      return;
    }
    if (existingNames.includes(cleanName)) {
      setError(`Bucket "${cleanName}" sudah ada.`);
      return;
    }

    setError(null);
    try {
      await onSubmit(cleanName, description.trim());
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={isSubmitting ? undefined : onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <Plus className="w-5 h-5" />
            </div>
            <h3 className="text-base font-bold text-slate-800">Buat Bucket Baru</h3>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Bucket
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: bucket-skripsi"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm font-mono focus:outline-none focus:border-blue-600"
            />
            <p className="text-[11px] text-slate-400 mt-1">
              Gunakan huruf kecil tanpa spasi (otomatis diformat dengan tanda hubung).
            </p>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Deskripsi Bucket
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Penyimpanan dokumen tugas akhir"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Buat Bucket
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface CreateFolderModalProps {
  isOpen: boolean;
  bucketName: string;
  parentPath: string;
  existingNames: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void> | void;
}

export const CreateFolderModal: React.FC<CreateFolderModalProps> = ({
  isOpen,
  bucketName,
  parentPath,
  existingNames,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const [folderName, setFolderName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setFolderName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const locationPreview = parentPath
    ? `${bucketName}/${parentPath}/`
    : `${bucketName}/`;

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = folderName.trim().replace(/[\\/]+/g, '_');
    if (!clean) {
      setError('Nama folder tidak boleh kosong.');
      return;
    }
    if (existingNames.some((n) => n.toLowerCase() === clean.toLowerCase())) {
      setError(`Folder "${clean}" sudah ada di direktori ini.`);
      return;
    }

    setError(null);
    try {
      await onSubmit(clean);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={isSubmitting ? undefined : onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-800">Folder Baru</h3>
              <p className="text-[11px] font-mono text-slate-400 truncate max-w-[260px]">
                {locationPreview}
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={isSubmitting}
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleFormSubmit} className="space-y-4">
          {error && (
            <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Folder
            </label>
            <input
              type="text"
              required
              value={folderName}
              onChange={(e) => setFolderName(e.target.value)}
              placeholder="Contoh: Semester_Ganjil"
              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 text-sm focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isSubmitting}
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
              Buat Folder
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

interface FilePreviewModalProps {
  file: StorageFile | null;
  onClose: () => void;
  onDownload: (file: StorageFile) => void;
}

export const FilePreviewModal: React.FC<FilePreviewModalProps> = ({
  file,
  onClose,
  onDownload,
}) => {
  if (!file) return null;

  const ext = (file.extension || '').toUpperCase();
  const isImage = ext === 'JPG' || ext === 'JPEG' || ext === 'PNG';
  const isPdf = ext === 'PDF';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/50 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-3xl bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <FileText className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-bold text-slate-800 truncate">{file.name}</h3>
              <p className="text-[11px] text-slate-400 font-mono truncate">
                {file.bucket_name}/{file.folder_path ? `${file.folder_path}/` : ''}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {file.public_url && (
              <a
                href={file.public_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-50 text-xs font-medium text-slate-700"
              >
                <ExternalLink className="w-3.5 h-3.5" />
                <span>Tab Baru</span>
              </a>
            )}
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="flex-1 overflow-auto bg-slate-100 flex items-center justify-center p-4 min-h-[320px]">
          {isImage && file.public_url ? (
            <img
              src={file.public_url}
              alt={file.name}
              className="max-h-[68vh] w-auto rounded-lg shadow-sm object-contain"
            />
          ) : isPdf && file.public_url ? (
            <iframe
              src={file.public_url}
              title={file.name}
              className="w-full h-[68vh] rounded-lg border border-slate-200 bg-white"
            />
          ) : (
            <div className="bg-white p-8 rounded-2xl border border-slate-200 text-center max-w-sm space-y-3">
              <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto">
                <FileText className="w-6 h-6" />
              </div>
              <h4 className="text-sm font-bold text-slate-800">{file.name}</h4>
              <p className="text-xs text-slate-500">
                Pratinjau langsung hanya tersedia untuk PDF dan gambar. Silakan unduh dokumen ({ext || 'FILE'}) untuk membukanya.
              </p>
              <button
                type="button"
                onClick={() => onDownload(file)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh File Sekarang</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

interface DeleteConfirmModalProps {
  target: DeleteTarget | null;
  isDeleting: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
}

export const DeleteConfirmModal: React.FC<DeleteConfirmModalProps> = ({
  target,
  isDeleting,
  onClose,
  onConfirm,
}) => {
  if (!target) return null;

  let title = 'Hapus Item?';
  let description = '';
  let highlightName = '';

  if (target.type === 'bucket') {
    title = 'Hapus Bucket?';
    highlightName = target.bucket.name;
    description = `Bucket "${target.bucket.name}" beserta ${target.folderCount} folder dan ${target.fileCount} file di dalamnya akan dihapus permanen.`;
  } else if (target.type === 'folder') {
    title = 'Hapus Folder?';
    highlightName = target.folder.name;
    description = `Folder "${target.folder.name}" beserta seluruh sub-folder dan file di dalamnya akan dihapus permanen.`;
  } else {
    title = 'Hapus File?';
    highlightName = target.file.name;
    const kb = Math.max(1, Math.round((target.file.size_bytes || 0) / 1024));
    description = `File "${target.file.name}" (${kb} KB) akan dihapus permanen dari Supabase Storage dan metadata database.`;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={isDeleting ? undefined : onClose}
      />
      <div className="relative z-10 w-full max-w-md bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-full bg-rose-50 border border-rose-100 text-rose-600 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div className="min-w-0 flex-1 space-y-2">
            <h3 className="text-base font-bold text-slate-900">{title}</h3>
            <p className="text-xs text-slate-600 leading-relaxed">{description}</p>
            <div className="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 font-mono text-xs text-slate-700 break-all">
              {highlightName}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 pt-2">
          <button
            type="button"
            disabled={isDeleting}
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => void onConfirm()}
            className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-xs font-semibold inline-flex items-center gap-1.5 transition cursor-pointer"
          >
            {isDeleting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <Trash2 className="w-3.5 h-3.5" />
            )}
            <span>Ya, Hapus Permanen</span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface SqlSetupModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const SqlSetupModal: React.FC<SqlSetupModalProps> = ({ isOpen, onClose }) => {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-slate-900/45 backdrop-blur-xs"
        onClick={onClose}
      />
      <div className="relative z-10 w-full max-w-2xl bg-white rounded-2xl border border-slate-200 shadow-2xl p-6 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-800">
            Skrip Setup SQL Supabase
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-auto max-h-80">
          {SUPABASE_SETUP_SQL}
        </pre>

        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={() => void handleCopy()}
            className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{copied ? 'Tersalin' : 'Salin SQL'}</span>
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};
