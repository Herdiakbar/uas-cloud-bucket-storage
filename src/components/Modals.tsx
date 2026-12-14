import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Copy,
  Database,
  Download,
  ExternalLink,
  FileSpreadsheet,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Loader2,
  Trash2,
  X,
} from 'lucide-react';
import {
  DEFAULT_FOLDER_SUGGESTIONS,
  FOLDER_SUGGESTIONS,
  RECOMMENDED_BUCKETS,
  StorageBucket,
  StorageFile,
  StorageFolder,
  formatBytes,
  formatTimestamp,
  sanitizeBucketName,
  sanitizeFolderName,
} from '../types/storage';
import { SUPABASE_SETUP_SQL } from '../lib/supabase';

/* -------------------------------------------------------------------------- */
/* 1. Create Bucket Modal                                                     */
/* -------------------------------------------------------------------------- */

interface CreateBucketModalProps {
  isOpen: boolean;
  existingBucketNames: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (name: string, description: string) => Promise<void>;
}

export function CreateBucketModal({
  isOpen,
  existingBucketNames,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateBucketModalProps) {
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

  const existingSet = new Set(existingBucketNames.map((n) => n.toLowerCase()));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeBucketName(name);
    if (!cleaned) {
      setError('Nama bucket wajib diisi (huruf kecil, angka, dan tanda hubung).');
      return;
    }
    if (cleaned.length < 3) {
      setError('Nama bucket minimal 3 karakter.');
      return;
    }
    if (existingSet.has(cleaned)) {
      setError(`Bucket "${cleaned}" sudah ada.`);
      return;
    }
    setError(null);
    try {
      await onSubmit(cleaned, description.trim() || 'Penyimpanan dokumen akademik');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]">
      <div
        className="w-full max-w-lg bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-bucket-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E6F2EE] text-[#146C53] flex items-center justify-center">
              <Database className="w-4 h-4" />
            </div>
            <div>
              <h2 id="create-bucket-title" className="text-base font-bold text-slate-900">
                Buat Bucket Baru
              </h2>
              <p className="text-xs text-slate-500">
                Wadah objek penyimpanan publik untuk dokumen akademik
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Quick-fill Pills */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Pilih Cepat Bucket Akademik Standar
            </label>
            <div className="flex flex-wrap gap-2">
              {RECOMMENDED_BUCKETS.map((preset) => {
                const alreadyExists = existingSet.has(preset.name);
                const isSelected = sanitizeBucketName(name) === preset.name;
                return (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={alreadyExists}
                    onClick={() => {
                      setName(preset.name);
                      setDescription(preset.description);
                      setError(null);
                    }}
                    title={preset.description}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      alreadyExists
                        ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                        : isSelected
                          ? 'bg-[#E6F2EE] text-[#146C53] border-[#146C53] font-semibold cursor-pointer'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#146C53] hover:text-[#146C53] cursor-pointer'
                    }`}
                  >
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Nama Bucket */}
          <div>
            <label htmlFor="bucket-name-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama Bucket
            </label>
            <input
              id="bucket-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: bucket-akademik"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#146C53]/20 focus:border-[#146C53]"
              autoFocus
            />
            <p className="mt-1 text-xs text-slate-500">
              Format slug otomatis: huruf kecil, angka, dan tanda hubung (<code className="font-mono">-</code>).
            </p>
          </div>

          {/* Keterangan Fungsi */}
          <div>
            <label htmlFor="bucket-desc-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Keterangan Fungsi
            </label>
            <input
              id="bucket-desc-input"
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Contoh: Penyimpanan data mahasiswa"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#146C53]/20 focus:border-[#146C53]"
            />
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Buat Bucket</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 2. Create Folder Modal                                                     */
/* -------------------------------------------------------------------------- */

interface CreateFolderModalProps {
  isOpen: boolean;
  activeBucket: StorageBucket | null;
  currentPathDisplay: string;
  existingSiblingNames: string[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  isOpen,
  activeBucket,
  currentPathDisplay,
  existingSiblingNames,
  isSubmitting,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen) {
      setName('');
      setError(null);
    }
  }, [isOpen]);

  if (!isOpen || !activeBucket) return null;

  const suggestions =
    FOLDER_SUGGESTIONS[activeBucket.name] ?? DEFAULT_FOLDER_SUGGESTIONS;
  const existingSet = new Set(existingSiblingNames.map((n) => n.toLowerCase()));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = sanitizeFolderName(name);
    if (!cleaned) {
      setError('Nama folder tidak boleh kosong.');
      return;
    }
    if (existingSet.has(cleaned.toLowerCase())) {
      setError(`Folder "${cleaned}" sudah ada di lokasi ini.`);
      return;
    }
    setError(null);
    try {
      await onSubmit(cleaned);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-folder-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-[#E6F2EE] text-[#146C53] flex items-center justify-center">
              <FolderPlus className="w-4 h-4" />
            </div>
            <div>
              <h2 id="create-folder-title" className="text-base font-bold text-slate-900">
                Buat Folder Baru
              </h2>
              <p className="text-xs text-slate-500 font-mono truncate max-w-[260px]">
                {currentPathDisplay}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
            aria-label="Tutup modal"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-5">
          {/* Saran Folder Otomatis */}
          <div>
            <label className="block text-xs font-semibold text-slate-600 mb-2">
              Saran Folder untuk {activeBucket.name}
            </label>
            <div className="flex flex-wrap gap-2">
              {suggestions.map((suggestion) => {
                const alreadyExists = existingSet.has(suggestion.toLowerCase());
                const isSelected = sanitizeFolderName(name) === suggestion;
                return (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={alreadyExists}
                    onClick={() => {
                      setName(suggestion);
                      setError(null);
                    }}
                    className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap ${
                      alreadyExists
                        ? 'bg-slate-50 text-slate-400 border-slate-200 cursor-not-allowed line-through'
                        : isSelected
                          ? 'bg-[#E6F2EE] text-[#146C53] border-[#146C53] font-semibold cursor-pointer'
                          : 'bg-white text-slate-700 border-slate-200 hover:border-[#146C53] hover:text-[#146C53] cursor-pointer'
                    }`}
                  >
                    {suggestion}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label htmlFor="folder-name-input" className="block text-sm font-medium text-slate-700 mb-1.5">
              Nama Folder
            </label>
            <input
              id="folder-name-input"
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Data_Mahasiswa"
              className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 text-sm font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-[#146C53]/20 focus:border-[#146C53]"
              autoFocus
            />
            <p className="mt-1 text-xs text-slate-500">
              Spasi otomatis diubah menjadi garis bawah (<code className="font-mono">_</code>).
            </p>
          </div>

          {error && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700">
              {error}
            </div>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isSubmitting && <Loader2 className="w-4 h-4 animate-spin" />}
              <span>Buat Folder</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 3. File Preview Modal                                                      */
/* -------------------------------------------------------------------------- */

interface FilePreviewModalProps {
  file: StorageFile | null;
  bucketName: string;
  onClose: () => void;
  onDownload: (file: StorageFile) => void;
}

export function FilePreviewModal({
  file,
  bucketName,
  onClose,
  onDownload,
}: FilePreviewModalProps) {
  const [copied, setCopied] = useState(false);
  const [imageError, setImageError] = useState(false);

  useEffect(() => {
    setCopied(false);
    setImageError(false);
  }, [file]);

  if (!file) return null;

  const fullPath = file.folder_path
    ? `${bucketName}/${file.folder_path}/${file.name}`
    : `${bucketName}/${file.name}`;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(file.public_url);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard fallback ignored silently
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/55 backdrop-blur-[2px]">
      <div
        className="w-full max-w-4xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="preview-file-title"
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-4 px-6 py-4 border-b border-slate-200 bg-white">
          <div className="min-w-0">
            <h2
              id="preview-file-title"
              className="text-base font-bold text-slate-900 truncate"
            >
              {file.name}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-[#146C53]">
                {file.extension}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{formatBytes(file.size_bytes)}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono truncate max-w-[320px]">{fullPath}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">{formatTimestamp(file.uploaded_at)}</span>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownload(file)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] text-white text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
              aria-label="Tutup pratinjau"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-auto bg-slate-50 p-6 flex items-center justify-center min-h-[320px]">
          {file.extension === 'JPG' && !imageError ? (
            <div className="max-w-full max-h-[60vh] rounded-lg overflow-hidden border border-slate-200 bg-white shadow-sm">
              <img
                src={file.public_url}
                alt={file.name}
                referrerPolicy="no-referrer"
                onError={() => setImageError(true)}
                className="max-w-full max-h-[60vh] object-contain mx-auto"
              />
            </div>
          ) : file.extension === 'PDF' ? (
            <div className="w-full h-[62vh] flex flex-col gap-3">
              <iframe
                src={file.public_url}
                title={file.name}
                className="w-full flex-1 rounded-lg border border-slate-200 bg-white"
              />
              <div className="flex items-center justify-between text-xs text-slate-500">
                <span>
                  Jika pratinjau PDF tidak tampil karena pembatasan browser, buka langsung di tab baru.
                </span>
                <a
                  href={file.public_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-medium text-[#146C53] hover:underline whitespace-nowrap"
                >
                  <span>Buka PDF di Tab Baru</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ) : (
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl p-8 text-center space-y-4">
              <div className="w-14 h-14 mx-auto rounded-xl bg-slate-100 flex items-center justify-center">
                {file.extension === 'XLSX' ? (
                  <FileSpreadsheet className="w-7 h-7 text-emerald-600" />
                ) : file.extension === 'JPG' ? (
                  <ImageIcon className="w-7 h-7 text-violet-600" />
                ) : (
                  <FileText className="w-7 h-7 text-sky-600" />
                )}
              </div>
              <div>
                <h3 className="text-sm font-bold text-slate-900">{file.name}</h3>
                <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                  {imageError
                    ? 'Gambar gagal dimuat langsung. Anda dapat mengunduh atau membuka tautan publik file ini.'
                    : `Pratinjau langsung belum tersedia untuk dokumen berformat ${file.extension}. Silakan unduh file untuk membukanya.`}
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => onDownload(file)}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] text-white text-xs font-semibold cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Dokumen ({formatBytes(file.size_bytes)})</span>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Public URL */}
        <div className="px-6 py-3 border-t border-slate-200 bg-white flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2 min-w-0 flex-1">
            <span className="text-xs font-medium text-slate-500 shrink-0">URL Publik:</span>
            <input
              type="text"
              readOnly
              value={file.public_url}
              className="flex-1 min-w-0 text-xs font-mono text-slate-600 bg-slate-50 border border-slate-200 rounded-md px-2.5 py-1.5 focus:outline-none"
            />
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyUrl}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer whitespace-nowrap"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#146C53]" />
                  <span className="text-[#146C53]">Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin URL</span>
                </>
              )}
            </button>
            <a
              href={file.public_url}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Tautan</span>
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 4. Delete Confirmation Modal                                               */
/* -------------------------------------------------------------------------- */

export type DeleteTarget =
  | { type: 'bucket'; bucket: StorageBucket; fileCount: number; folderCount: number }
  | { type: 'folder'; folder: StorageFolder }
  | { type: 'file'; file: StorageFile };

interface DeleteConfirmModalProps {
  target: DeleteTarget | null;
  isDeleting: boolean;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}

export function DeleteConfirmModal({
  target,
  isDeleting,
  onCancel,
  onConfirm,
}: DeleteConfirmModalProps) {
  if (!target) return null;

  let title = '';
  let description = '';
  let itemName = '';

  if (target.type === 'bucket') {
    title = 'Hapus Bucket Permanen?';
    itemName = target.bucket.name;
    description = `Tindakan ini akan menghapus bucket "${target.bucket.name}" beserta seluruh ${target.folderCount} folder dan ${target.fileCount} file di dalamnya dari database dan Supabase Storage.`;
  } else if (target.type === 'folder') {
    title = 'Hapus Folder?';
    itemName = target.folder.name;
    description = `Folder "${target.folder.name}" beserta seluruh subfolder dan file di dalamnya akan dihapus permanen dari database dan Supabase Storage.`;
  } else {
    title = 'Hapus File?';
    itemName = target.file.name;
    description = `File "${target.file.name}" (${formatBytes(target.file.size_bytes)}) akan dihapus permanen dari Supabase Storage dan metadata database.`;
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/45 backdrop-blur-[2px]">
      <div
        className="w-full max-w-md bg-white rounded-xl border border-slate-200 shadow-xl overflow-hidden"
        role="dialog"
        aria-modal="true"
        aria-labelledby="delete-confirm-title"
      >
        <div className="p-6 space-y-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
            <div>
              <h2 id="delete-confirm-title" className="text-base font-bold text-slate-900">
                {title}
              </h2>
              <p className="mt-1.5 text-sm text-slate-600 leading-relaxed">
                {description}
              </p>
              <div className="mt-3 px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 font-mono text-xs text-slate-800 break-all">
                {itemName}
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancel}
              className="px-4 py-2 rounded-lg border border-slate-200 text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
            >
              Batal
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onConfirm}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white text-sm font-semibold transition-colors cursor-pointer"
            >
              {isDeleting ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Trash2 className="w-4 h-4" />
              )}
              <span>Ya, Hapus Permanen</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* 5. SQL Setup Helper Modal (only opened when Supabase reports permission err)*/
/* -------------------------------------------------------------------------- */

interface SqlSetupModalProps {
  isOpen: boolean;
  errorMessage: string | null;
  onClose: () => void;
  onRetryConnection: () => void;
}

export function SqlSetupModal({
  isOpen,
  errorMessage,
  onClose,
  onRetryConnection,
}: SqlSetupModalProps) {
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SETUP_SQL);
      setCopied(true);
      setTimeout(() => setCopied(false), 2500);
    } catch {
      // ignore
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-[2px]">
      <div
        className="w-full max-w-2xl bg-white rounded-xl border border-slate-200 shadow-2xl overflow-hidden flex flex-col max-h-[88vh]"
        role="dialog"
        aria-modal="true"
        aria-labelledby="sql-setup-title"
      >
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-200">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center">
              <AlertTriangle className="w-4 h-4" />
            </div>
            <div>
              <h2 id="sql-setup-title" className="text-base font-bold text-slate-900">
                Konfigurasi Tabel & Izin Akses Supabase
              </h2>
              <p className="text-xs text-slate-500">
                Jalankan skrip SQL berikut di Supabase SQL Editor agar role publik (anon) dapat mengakses tabel
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-4">
          {errorMessage && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-800 font-mono break-words">
              Detail error Supabase: {errorMessage}
            </div>
          )}

          <div className="relative">
            <button
              type="button"
              onClick={handleCopy}
              className="absolute top-3 right-3 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium cursor-pointer"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-400" />
                  <span>SQL Disalin</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Salin SQL</span>
                </>
              )}
            </button>
            <pre className="p-4 rounded-xl bg-slate-900 text-slate-100 text-xs font-mono overflow-x-auto leading-relaxed max-h-[360px]">
              {SUPABASE_SETUP_SQL}
            </pre>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-lg border border-slate-200 bg-white text-sm font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={() => {
              onClose();
              onRetryConnection();
            }}
            className="px-4 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] text-white text-sm font-semibold cursor-pointer"
          >
            Muat Ulang Koneksi
          </button>
        </div>
      </div>
    </div>
  );
}
