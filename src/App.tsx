import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Database,
  FolderOpen,
  FolderPlus,
  Globe,
  Loader2,
  Menu,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Upload,
  UploadCloud,
  X,
} from 'lucide-react';
import {
  SupabaseConnectionError,
  createBucket,
  createFolder,
  deleteBucket,
  deleteFile,
  deleteFolder,
  downloadFile,
  fetchAllStorageData,
  uploadFileToBucket,
} from './lib/supabase';
import {
  RECOMMENDED_BUCKETS,
  SearchScope,
  StorageBucket,
  StorageFile,
  StorageFolder,
  isAllowedUploadFile,
} from './types/storage';
import { Sidebar } from './components/Sidebar';
import { ObjectTable } from './components/ObjectTable';
import {
  CreateBucketModal,
  CreateFolderModal,
  DeleteConfirmModal,
  DeleteTarget,
  FilePreviewModal,
  SqlSetupModal,
} from './components/Modals';

interface ToastMessage {
  id: number;
  type: 'success' | 'error';
  text: string;
}

export default function App() {
  const [buckets, setBuckets] = useState<StorageBucket[]>([]);
  const [folders, setFolders] = useState<StorageFolder[]>([]);
  const [files, setFiles] = useState<StorageFile[]>([]);

  const [activeBucketId, setActiveBucketId] = useState<string | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('current');

  const [isLoading, setIsLoading] = useState(true);
  const [connectionError, setConnectionError] = useState<SupabaseConnectionError | null>(null);
  const [isSqlModalOpen, setIsSqlModalOpen] = useState(false);

  const [isSidebarOpenMobile, setIsSidebarOpenMobile] = useState(false);
  const [isCreateBucketOpen, setIsCreateBucketOpen] = useState(false);
  const [isCreateFolderOpen, setIsCreateFolderOpen] = useState(false);
  const [previewFile, setPreviewFile] = useState<StorageFile | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [isSubmittingBucket, setIsSubmittingBucket] = useState(false);
  const [isSubmittingFolder, setIsSubmittingFolder] = useState(false);
  const [isDeleting, setIsDeleting] = useState(false);

  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [uploadingCount, setUploadingCount] = useState(0);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const dragDepthRef = useRef(0);

  const addToast = useCallback((type: 'success' | 'error', text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, type, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4500);
  }, []);

  const loadStorageData = useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await fetchAllStorageData();
      setBuckets(data.buckets);
      setFolders(data.folders);
      setFiles(data.files);
      setConnectionError(null);

      setActiveBucketId((prevId) => {
        if (prevId && data.buckets.some((b) => b.id === prevId)) {
          return prevId;
        }
        return data.buckets[0]?.id ?? null;
      });
    } catch (err) {
      const parsed = err as SupabaseConnectionError;
      setConnectionError({
        code: parsed?.code ?? 'UNKNOWN',
        message: parsed?.message ?? 'Gagal memuat data dari Supabase.',
        hint: parsed?.hint,
        isPermissionOrMissingTable: Boolean(parsed?.isPermissionOrMissingTable),
      });
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStorageData();
  }, [loadStorageData]);

  // Derived maps & counts
  const bucketMap = useMemo(
    () => new Map(buckets.map((b) => [b.id, b])),
    [buckets]
  );

  const folderMap = useMemo(
    () => new Map(folders.map((f) => [f.id, f])),
    [folders]
  );

  const activeBucket = useMemo(
    () => (activeBucketId ? bucketMap.get(activeBucketId) ?? null : null),
    [activeBucketId, bucketMap]
  );

  const fileCountByBucket = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const file of files) {
      counts[file.bucket_id] = (counts[file.bucket_id] ?? 0) + 1;
    }
    return counts;
  }, [files]);

  const totalSizeBytes = useMemo(
    () => files.reduce((sum, f) => sum + (Number.isFinite(f.size) ? f.size : 0), 0),
    [files]
  );

  // Build breadcrumb chain for currentFolderId
  const breadcrumbFolders = useMemo(() => {
    const chain: StorageFolder[] = [];
    let cursorId = currentFolderId;
    const visited = new Set<string>();
    while (cursorId) {
      if (visited.has(cursorId)) break;
      visited.add(cursorId);
      const folder = folderMap.get(cursorId);
      if (!folder) break;
      chain.unshift(folder);
      cursorId = folder.parent_id;
    }
    return chain;
  }, [currentFolderId, folderMap]);

  const currentFolderPath = useMemo(
    () => breadcrumbFolders.map((f) => f.name).join('/'),
    [breadcrumbFolders]
  );

  const dropzonePathDisplay = useMemo(() => {
    if (!activeBucket) return '';
    return currentFolderPath
      ? `${activeBucket.name}/${currentFolderPath}/`
      : `${activeBucket.name}/`;
  }, [activeBucket, currentFolderPath]);

  // Visible folders & files (with search & scope support)
  const { visibleFolders, visibleFiles, isSearching } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const searching = q.length > 0;

    if (searching) {
      const matchedFolders = folders
        .filter((folder) => {
          if (searchScope === 'current' && folder.bucket_id !== activeBucketId) {
            return false;
          }
          return folder.name.toLowerCase().includes(q);
        })
        .sort((a, b) => a.name.localeCompare(b.name));

      const matchedFiles = files
        .filter((file) => {
          if (searchScope === 'current' && file.bucket_id !== activeBucketId) {
            return false;
          }
          return file.name.toLowerCase().includes(q);
        })
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
        );

      return {
        visibleFolders: matchedFolders,
        visibleFiles: matchedFiles,
        isSearching: true,
      };
    }

    if (!activeBucketId) {
      return { visibleFolders: [], visibleFiles: [], isSearching: false };
    }

    const currentFolders = folders
      .filter(
        (f) => f.bucket_id === activeBucketId && f.parent_id === currentFolderId
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    const currentFiles = files
      .filter(
        (f) => f.bucket_id === activeBucketId && f.folder_id === currentFolderId
      )
      .sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      );

    return {
      visibleFolders: currentFolders,
      visibleFiles: currentFiles,
      isSearching: false,
    };
  }, [activeBucketId, currentFolderId, files, folders, searchQuery, searchScope]);

  const siblingFolderNames = useMemo(() => {
    if (!activeBucketId) return [];
    return folders
      .filter(
        (f) => f.bucket_id === activeBucketId && f.parent_id === currentFolderId
      )
      .map((f) => f.name);
  }, [activeBucketId, currentFolderId, folders]);

  // Handlers
  const handleSelectBucket = (bucketId: string) => {
    setActiveBucketId(bucketId);
    setCurrentFolderId(null);
    setSearchQuery('');
  };

  const handleOpenFolder = (folder: StorageFolder) => {
    if (folder.bucket_id !== activeBucketId) {
      setActiveBucketId(folder.bucket_id);
    }
    setCurrentFolderId(folder.id);
    setSearchQuery('');
  };

  const handleCreateBucket = async (name: string, description: string) => {
    setIsSubmittingBucket(true);
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketId(created.id);
      setCurrentFolderId(null);
      setIsCreateBucketOpen(false);
      addToast('success', `Bucket "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmittingBucket(false);
    }
  };

  const handleQuickCreatePresetBucket = async (name: string, description: string) => {
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketId(created.id);
      setCurrentFolderId(null);
      addToast('success', `Bucket "${created.name}" berhasil dibuat.`);
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? 'Gagal membuat bucket.';
      addToast('error', msg);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucket) return;
    setIsSubmittingFolder(true);
    try {
      const nextPath = currentFolderPath
        ? `${currentFolderPath}/${folderName}`
        : folderName;
      const created = await createFolder({
        bucketId: activeBucket.id,
        name: folderName,
        parentId: currentFolderId,
        path: nextPath,
      });
      setFolders((prev) => [...prev, created]);
      setIsCreateFolderOpen(false);
      addToast('success', `Folder "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmittingFolder(false);
    }
  };

  const handleUploadFiles = async (selectedFiles: FileList | File[]) => {
    if (!activeBucket) {
      addToast('error', 'Pilih atau buat bucket terlebih dahulu sebelum mengunggah file.');
      return;
    }

    const fileArray = Array.from(selectedFiles);
    if (fileArray.length === 0) return;

    const validFiles: File[] = [];
    const invalidNames: string[] = [];

    for (const f of fileArray) {
      if (isAllowedUploadFile(f)) {
        validFiles.push(f);
      } else {
        invalidNames.push(f.name);
      }
    }

    if (invalidNames.length > 0) {
      addToast(
        'error',
        `Format tidak didukung (${invalidNames.join(', ')}). Gunakan PDF, DOCX, XLSX, atau JPG.`
      );
    }

    if (validFiles.length === 0) return;

    setUploadingCount((c) => c + validFiles.length);

    let successCount = 0;
    for (const file of validFiles) {
      try {
        const uploaded = await uploadFileToBucket({
          file,
          bucket: activeBucket,
          folderId: currentFolderId,
          folderPath: currentFolderPath,
        });
        setFiles((prev) => [uploaded, ...prev]);
        successCount += 1;
      } catch (err) {
        const msg =
          (err as { message?: string })?.message ??
          `Gagal mengunggah "${file.name}".`;
        addToast('error', msg);
      } finally {
        setUploadingCount((c) => Math.max(0, c - 1));
      }
    }

    if (successCount > 0) {
      addToast(
        'success',
        successCount === 1
          ? `1 file berhasil diunggah ke ${dropzonePathDisplay}`
          : `${successCount} file berhasil diunggah ke ${dropzonePathDisplay}`
      );
    }
  };

  const handleDownloadFile = async (file: StorageFile) => {
    try {
      await downloadFile(file);
    } catch (err) {
      addToast(
        'error',
        err instanceof Error ? err.message : 'Gagal mengunduh file.'
      );
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);

    try {
      if (deleteTarget.type === 'bucket') {
        const targetBucket = deleteTarget.bucket;
        const bucketFiles = files.filter((f) => f.bucket_id === targetBucket.id);
        await deleteBucket(targetBucket, bucketFiles);

        const remainingBuckets = buckets.filter((b) => b.id !== targetBucket.id);
        setBuckets(remainingBuckets);
        setFolders((prev) => prev.filter((f) => f.bucket_id !== targetBucket.id));
        setFiles((prev) => prev.filter((f) => f.bucket_id !== targetBucket.id));

        if (activeBucketId === targetBucket.id) {
          setActiveBucketId(remainingBuckets[0]?.id ?? null);
          setCurrentFolderId(null);
        }
        addToast('success', `Bucket "${targetBucket.name}" beserta isinya berhasil dihapus.`);
      } else if (deleteTarget.type === 'folder') {
        const targetFolder = deleteTarget.folder;
        await deleteFolder(targetFolder, folders, files);

        // Compute removed folder IDs locally to sync state cleanly
        const removedFolderIds = new Set<string>([targetFolder.id]);
        let added = true;
        while (added) {
          added = false;
          for (const candidate of folders) {
            if (
              candidate.parent_id &&
              removedFolderIds.has(candidate.parent_id) &&
              !removedFolderIds.has(candidate.id)
            ) {
              removedFolderIds.add(candidate.id);
              added = true;
            }
          }
        }

        setFolders((prev) => prev.filter((f) => !removedFolderIds.has(f.id)));
        setFiles((prev) =>
          prev.filter((f) => !f.folder_id || !removedFolderIds.has(f.folder_id))
        );
        if (currentFolderId && removedFolderIds.has(currentFolderId)) {
          setCurrentFolderId(targetFolder.parent_id);
        }
        addToast('success', `Folder "${targetFolder.name}" berhasil dihapus.`);
      } else if (deleteTarget.type === 'file') {
        const targetFile = deleteTarget.file;
        await deleteFile(targetFile);
        setFiles((prev) => prev.filter((f) => f.id !== targetFile.id));
        if (previewFile?.id === targetFile.id) {
          setPreviewFile(null);
        }
        addToast('success', `File "${targetFile.name}" berhasil dihapus.`);
      }
      setDeleteTarget(null);
    } catch (err) {
      const msg =
        (err as { message?: string })?.message ?? 'Gagal menghapus item.';
      addToast('error', msg);
    } finally {
      setIsDeleting(false);
    }
  };

  // Drag & Drop handlers on Dropzone
  const handleDragEnter = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files);
    }
  };

  return (
    <div className="h-screen w-full flex overflow-hidden bg-[#F8FAFC] text-slate-900">
      {/* Left Sidebar (~260px) */}
      <Sidebar
        buckets={buckets}
        activeBucketId={activeBucketId}
        fileCountByBucket={fileCountByBucket}
        totalSizeBytes={totalSizeBytes}
        isConnected={!connectionError}
        isLoading={isLoading}
        isOpenMobile={isSidebarOpenMobile}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
        onSelectBucket={handleSelectBucket}
        onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
        onOpenSqlSetup={() => setIsSqlModalOpen(true)}
      />

      {/* Right Main Panel */}
      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar */}
        <header className="bg-white border-b border-slate-200 px-5 lg:px-6 py-4">
          <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
            {/* Left: Active bucket title, public badge, description */}
            <div className="flex items-start gap-3 min-w-0">
              <button
                type="button"
                onClick={() => setIsSidebarOpenMobile(true)}
                className="lg:hidden mt-0.5 p-2 rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50 shrink-0"
                aria-label="Buka daftar bucket"
              >
                <Menu className="w-4 h-4" />
              </button>

              {activeBucket ? (
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="text-lg font-bold text-[#146C53] tracking-tight truncate">
                      {activeBucket.name}
                    </h2>
                    <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-[#E6F2EE] text-[#146C53] text-xs font-semibold whitespace-nowrap shrink-0">
                      <Globe className="w-3 h-3" />
                      <span>Akses Publik</span>
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5 truncate">
                    {activeBucket.description || 'Penyimpanan dokumen akademik institusi'}
                  </p>
                </div>
              ) : (
                <div className="min-w-0">
                  <h2 className="text-lg font-bold text-slate-800 tracking-tight">
                    Cloud Bucket Storage
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Pilih atau buat bucket untuk mulai mengelola dokumen akademik
                  </p>
                </div>
              )}
            </div>

            {/* Right: Search + Scope + Folder baru + Unggah file + Hapus bucket */}
            <div className="flex flex-wrap items-center gap-2.5 shrink-0">
              {/* Search Box + Scope */}
              <div className="flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-[#146C53] focus-within:ring-2 focus-within:ring-[#146C53]/15 transition-all">
                <div className="relative flex items-center">
                  <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Cari nama..."
                    className="w-36 sm:w-44 pl-2 pr-2 py-2 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      className="p-1 mr-1 text-slate-400 hover:text-slate-600 cursor-pointer"
                      aria-label="Hapus pencarian"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="h-5 w-px bg-slate-200" />
                <div className="flex items-center p-0.5 gap-0.5">
                  <button
                    type="button"
                    onClick={() => setSearchScope('current')}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      searchScope === 'current'
                        ? 'bg-[#E6F2EE] text-[#146C53]'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Bucket Ini
                  </button>
                  <button
                    type="button"
                    onClick={() => setSearchScope('all')}
                    className={`px-2 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                      searchScope === 'all'
                        ? 'bg-[#E6F2EE] text-[#146C53]'
                        : 'text-slate-500 hover:text-slate-800'
                    }`}
                  >
                    Semua Bucket
                  </button>
                </div>
              </div>

              {/* Folder Baru */}
              <button
                type="button"
                disabled={!activeBucket}
                onClick={() => setIsCreateFolderOpen(true)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <FolderPlus className="w-4 h-4 text-slate-500" />
                <span>Folder baru</span>
              </button>

              {/* Unggah File */}
              <button
                type="button"
                disabled={!activeBucket || uploadingCount > 0}
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {uploadingCount > 0 ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Upload className="w-4 h-4" />
                )}
                <span>Unggah file</span>
              </button>

              {/* Hapus Bucket */}
              <button
                type="button"
                disabled={!activeBucket}
                onClick={() => {
                  if (!activeBucket) return;
                  const bucketFoldersCount = folders.filter(
                    (f) => f.bucket_id === activeBucket.id
                  ).length;
                  const bucketFilesCount = files.filter(
                    (f) => f.bucket_id === activeBucket.id
                  ).length;
                  setDeleteTarget({
                    type: 'bucket',
                    bucket: activeBucket,
                    folderCount: bucketFoldersCount,
                    fileCount: bucketFilesCount,
                  });
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-rose-200 bg-white hover:bg-rose-50 disabled:opacity-50 disabled:cursor-not-allowed text-rose-600 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-4 h-4" />
                <span>Hapus bucket</span>
              </button>
            </div>
          </div>
        </header>

        {/* Hidden File Input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.docx,.xlsx,.jpg,.jpeg,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,image/jpeg"
          onChange={(e) => {
            if (e.target.files) {
              void handleUploadFiles(e.target.files);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        {/* Connection / Permission Banner if Supabase returns error */}
        {connectionError && (
          <div className="mx-5 lg:mx-6 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              <AlertCircle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-xs text-amber-900 space-y-1">
                <p className="font-semibold text-sm">
                  Koneksi database Supabase memerlukan izin akses publik (role anon)
                </p>
                <p className="font-mono text-amber-800 break-all">
                  {connectionError.code}: {connectionError.message}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setIsSqlModalOpen(true)}
                className="px-3.5 py-2 rounded-lg bg-amber-700 hover:bg-amber-800 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
              >
                Lihat Panduan SQL
              </button>
              <button
                type="button"
                onClick={() => void loadStorageData()}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-amber-300 bg-white hover:bg-amber-100/60 text-amber-900 text-xs font-medium cursor-pointer whitespace-nowrap"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Muat Ulang</span>
              </button>
            </div>
          </div>
        )}

        {/* Breadcrumb Navigation & Stats */}
        {activeBucket && (
          <div className="bg-white border-b border-slate-200 px-5 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2">
            {isSearching ? (
              <div className="flex items-center gap-2 text-xs text-slate-600">
                <Search className="w-3.5 h-3.5 text-[#146C53]" />
                <span>
                  Hasil pencarian{' '}
                  <span className="font-semibold text-slate-900">"{searchQuery}"</span>{' '}
                  {searchScope === 'all' ? 'di semua bucket' : `di ${activeBucket.name}`}
                </span>
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  className="text-[#146C53] hover:underline font-medium ml-1 cursor-pointer"
                >
                  Reset
                </button>
              </div>
            ) : (
              <nav className="flex items-center flex-wrap gap-1 text-xs" aria-label="Breadcrumb">
                <button
                  type="button"
                  onClick={() => setCurrentFolderId(null)}
                  className={`px-1.5 py-1 rounded font-mono transition-colors cursor-pointer ${
                    currentFolderId === null
                      ? 'font-semibold text-[#146C53] bg-[#E6F2EE]'
                      : 'text-slate-600 hover:text-[#146C53] hover:bg-slate-100'
                  }`}
                >
                  {activeBucket.name}
                </button>
                {breadcrumbFolders.map((folder, index) => {
                  const isLast = index === breadcrumbFolders.length - 1;
                  return (
                    <React.Fragment key={folder.id}>
                      <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <button
                        type="button"
                        onClick={() => setCurrentFolderId(folder.id)}
                        className={`px-1.5 py-1 rounded font-mono transition-colors cursor-pointer ${
                          isLast
                            ? 'font-semibold text-[#146C53] bg-[#E6F2EE]'
                            : 'text-slate-600 hover:text-[#146C53] hover:bg-slate-100'
                        }`}
                      >
                        {folder.name}
                      </button>
                    </React.Fragment>
                  );
                })}
              </nav>
            )}

            <div className="flex items-center gap-2 text-xs text-slate-500 font-mono tabular-nums">
              <span>{visibleFolders.length} folder</span>
              <span aria-hidden="true">·</span>
              <span>{visibleFiles.length} file</span>
            </div>
          </div>
        )}

        {/* Scrollable Workspace Body */}
        <div className="flex-1 overflow-y-auto px-5 lg:px-6 py-5 space-y-5">
          {isLoading ? (
            <div className="space-y-4">
              <div className="h-28 rounded-xl border-2 border-dashed border-slate-200 bg-white animate-pulse" />
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
                {[1, 2, 3, 4].map((row) => (
                  <div key={row} className="h-10 rounded-lg bg-slate-100 animate-pulse" />
                ))}
              </div>
            </div>
          ) : !activeBucket ? (
            /* No Bucket Exists Yet */
            <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center max-w-2xl mx-auto mt-6">
              <div className="w-12 h-12 rounded-xl bg-[#E6F2EE] text-[#146C53] flex items-center justify-center mx-auto mb-4">
                <Database className="w-6 h-6" />
              </div>
              <h3 className="text-base font-bold text-slate-900">
                Belum Ada Bucket Penyimpanan
              </h3>
              <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                Buat bucket pertama Anda atau pilih salah satu bucket akademik standar di bawah ini untuk langsung memulai.
              </p>

              <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                {RECOMMENDED_BUCKETS.map((preset) => (
                  <button
                    key={preset.name}
                    type="button"
                    disabled={Boolean(connectionError)}
                    onClick={() =>
                      void handleQuickCreatePresetBucket(
                        preset.name,
                        preset.description
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-[#146C53] hover:text-[#146C53] disabled:opacity-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5 text-[#146C53]" />
                    <span>{preset.name}</span>
                  </button>
                ))}
              </div>

              <div className="mt-6">
                <button
                  type="button"
                  onClick={() => setIsCreateBucketOpen(true)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-[#146C53] hover:bg-[#0F5541] text-white text-sm font-semibold transition-colors cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Buat Bucket Kustom</span>
                </button>
              </div>
            </div>
          ) : (
            <>
              {/* Drag & Drop Dropzone */}
              {!isSearching && (
                <div
                  role="button"
                  tabIndex={0}
                  onClick={() => fileInputRef.current?.click()}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      fileInputRef.current?.click();
                    }
                  }}
                  onDragEnter={handleDragEnter}
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  className={`border-2 border-dashed rounded-xl px-6 py-7 text-center transition-colors cursor-pointer select-none ${
                    isDraggingOver
                      ? 'border-[#146C53] bg-[#E6F2EE]/60'
                      : 'border-slate-300 hover:border-[#146C53] bg-white'
                  }`}
                >
                  <div className="flex flex-col items-center justify-center gap-2">
                    <div
                      className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                        isDraggingOver
                          ? 'bg-[#146C53] text-white'
                          : 'bg-[#E6F2EE] text-[#146C53]'
                      }`}
                    >
                      {uploadingCount > 0 ? (
                        <Loader2 className="w-5 h-5 animate-spin" />
                      ) : (
                        <UploadCloud className="w-5 h-5" />
                      )}
                    </div>
                    <p className="text-sm font-medium text-slate-800">
                      {uploadingCount > 0
                        ? `Mengunggah ${uploadingCount} file ke Supabase Storage...`
                        : `Seret file ke sini untuk mengunggah ke ${dropzonePathDisplay}`}
                    </p>
                    <p className="text-xs text-slate-500">
                      atau klik area ini untuk memilih file (Mendukung format{' '}
                      <span className="font-mono font-medium text-slate-700">
                        PDF, DOCX, XLSX, JPG
                      </span>
                      )
                    </p>
                  </div>
                </div>
              )}

              {/* Content Area: Table or Empty State */}
              {visibleFolders.length === 0 && visibleFiles.length === 0 ? (
                <div className="bg-white border border-slate-200 rounded-xl px-6 py-12 text-center">
                  <div className="w-11 h-11 rounded-xl bg-slate-100 text-slate-400 flex items-center justify-center mx-auto mb-3">
                    {isSearching ? (
                      <Search className="w-5 h-5" />
                    ) : (
                      <FolderOpen className="w-5 h-5" />
                    )}
                  </div>

                  {isSearching ? (
                    <>
                      <p className="text-sm font-medium text-slate-700">
                        Tidak ada folder atau file yang cocok dengan "{searchQuery}".
                      </p>
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="mt-4 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        Reset Pencarian
                      </button>
                    </>
                  ) : (
                    <>
                      <p className="text-sm font-medium text-slate-700">
                        Folder ini kosong. Unggah file atau buat folder baru.
                      </p>
                      <div className="mt-4 flex items-center justify-center gap-2.5">
                        <button
                          type="button"
                          onClick={() => setIsCreateFolderOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-medium text-slate-700 cursor-pointer"
                        >
                          <FolderPlus className="w-3.5 h-3.5 text-slate-500" />
                          <span>Buat Folder</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => fileInputRef.current?.click()}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#146C53] hover:bg-[#0F5541] text-white text-xs font-semibold cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Unggah File</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <ObjectTable
                  folders={visibleFolders}
                  files={visibleFiles}
                  bucketMap={bucketMap}
                  isGlobalSearch={isSearching && searchScope === 'all'}
                  onOpenFolder={handleOpenFolder}
                  onPreviewFile={(file) => setPreviewFile(file)}
                  onDownloadFile={handleDownloadFile}
                  onRequestDeleteFolder={(folder) =>
                    setDeleteTarget({ type: 'folder', folder })
                  }
                  onRequestDeleteFile={(file) =>
                    setDeleteTarget({ type: 'file', file })
                  }
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* Modals */}
      <CreateBucketModal
        isOpen={isCreateBucketOpen}
        existingBucketNames={buckets.map((b) => b.name)}
        isSubmitting={isSubmittingBucket}
        onClose={() => setIsCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        activeBucket={activeBucket}
        currentPathDisplay={dropzonePathDisplay}
        existingSiblingNames={siblingFolderNames}
        isSubmitting={isSubmittingFolder}
        onClose={() => setIsCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <FilePreviewModal
        file={previewFile}
        bucketName={
          previewFile ? bucketMap.get(previewFile.bucket_id)?.name ?? 'bucket' : ''
        }
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        isDeleting={isDeleting}
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <SqlSetupModal
        isOpen={isSqlModalOpen}
        errorMessage={connectionError ? `${connectionError.code}: ${connectionError.message}` : null}
        onClose={() => setIsSqlModalOpen(false)}
        onRetryConnection={() => void loadStorageData()}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div
          className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`pointer-events-auto flex items-start gap-2.5 px-4 py-3 rounded-xl border shadow-lg text-xs font-medium ${
                toast.type === 'success'
                  ? 'bg-white border-emerald-200 text-slate-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {toast.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-[#146C53] shrink-0 mt-0.5" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              )}
              <span className="flex-1 leading-relaxed">{toast.text}</span>
              <button
                type="button"
                onClick={() =>
                  setToasts((prev) => prev.filter((t) => t.id !== toast.id))
                }
                className="text-slate-400 hover:text-slate-600 cursor-pointer"
                aria-label="Tutup notifikasi"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
