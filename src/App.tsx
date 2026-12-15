import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Cloud,
  Database,
  Eye,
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
  AppUser,
  clearSession,
  getSavedSession,
  saveSession,
} from './lib/auth';
import {
  RECOMMENDED_BUCKETS,
  SearchScope,
  StorageBucket,
  StorageFile,
  StorageFolder,
  isAllowedUploadFile,
} from './types/storage';
import { LoginView } from './components/LoginView';
import { NavMenu, Sidebar } from './components/Sidebar';
import { DashboardView } from './components/DashboardView';
import { BucketStorageView } from './components/BucketStorageView';
import { ActivityView, appendActivityLog } from './components/ActivityView';
import { SettingsView } from './components/SettingsView';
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
  const [currentUser, setCurrentUser] = useState<AppUser | null>(() => getSavedSession());

  const [buckets, setBuckets] = useState<StorageBucket[]>([]);
  const [folders, setFolders] = useState<StorageFolder[]>([]);
  const [files, setFiles] = useState<StorageFile[]>([]);

  const [activeMenu, setActiveMenu] = useState<NavMenu>('dashboard');
  const [activeBucketName, setActiveBucketName] = useState<string | null>(null);
  const [currentFolderPath, setCurrentFolderPath] = useState<string>('');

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

  const isAdmin = currentUser?.role === 'admin';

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

      setActiveBucketName((prevName) => {
        if (prevName && data.buckets.some((b) => b.name === prevName)) {
          return prevName;
        }
        return data.buckets[0]?.name ?? null;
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
    if (currentUser) {
      void loadStorageData();
    }
  }, [currentUser, loadStorageData]);

  const bucketMap = useMemo(
    () => new Map(buckets.map((b) => [b.name, b])),
    [buckets]
  );

  const activeBucket = useMemo(
    () => (activeBucketName ? bucketMap.get(activeBucketName) ?? null : null),
    [activeBucketName, bucketMap]
  );

  const fileCountByBucket = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const file of files) {
      counts[file.bucket_name] = (counts[file.bucket_name] ?? 0) + 1;
    }
    return counts;
  }, [files]);

  const bucketSummaries = useMemo(
    () =>
      buckets.map((b) => ({
        id: b.name,
        name: b.name,
        description: b.description,
        fileCount: fileCountByBucket[b.name] ?? 0,
      })),
    [buckets, fileCountByBucket]
  );

  const totalSizeBytes = useMemo(
    () => files.reduce((sum, f) => sum + (Number.isFinite(f.size_bytes) ? f.size_bytes : 0), 0),
    [files]
  );

  const totalSizeLabel = useMemo(() => {
    if (totalSizeBytes === 0) return '0 B';
    if (totalSizeBytes < 1024) return `${totalSizeBytes} B`;
    if (totalSizeBytes < 1024 * 1024) {
      return `${(totalSizeBytes / 1024).toFixed(1)} KB`;
    }
    return `${Math.round(totalSizeBytes / (1024 * 1024))} MB`;
  }, [totalSizeBytes]);

  const breadcrumbSegments = useMemo(
    () => currentFolderPath.split('/').filter(Boolean),
    [currentFolderPath]
  );

  const dropzonePathDisplay = useMemo(() => {
    if (!activeBucket) return '';
    return currentFolderPath
      ? `${activeBucket.name}/${currentFolderPath}/`
      : `${activeBucket.name}/`;
  }, [activeBucket, currentFolderPath]);

  const { visibleFolders, visibleFiles, isSearching } = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const searching = q.length > 0;

    if (searching) {
      const matchedFolders = folders
        .filter((folder) => {
          if (searchScope === 'current' && folder.bucket_name !== activeBucketName) {
            return false;
          }
          return folder.name.toLowerCase().includes(q);
        })
        .sort((a, b) => a.name.localeCompare(b.name));

      const matchedFiles = files
        .filter((file) => {
          if (searchScope === 'current' && file.bucket_name !== activeBucketName) {
            return false;
          }
          return file.name.toLowerCase().includes(q);
        })
        .sort(
          (a, b) =>
            new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime()
        );

      return {
        visibleFolders: matchedFolders,
        visibleFiles: matchedFiles,
        isSearching: true,
      };
    }

    if (activeMenu === 'search') {
      const allFolders = [...folders].sort((a, b) => a.name.localeCompare(b.name));
      const allFiles = [...files].sort(
        (a, b) =>
          new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime()
      );
      return {
        visibleFolders: allFolders,
        visibleFiles: allFiles,
        isSearching: false,
      };
    }

    if (!activeBucketName) {
      return { visibleFolders: [], visibleFiles: [], isSearching: false };
    }

    const currentFolders = folders
      .filter(
        (f) =>
          f.bucket_name === activeBucketName &&
          f.parent_path === currentFolderPath
      )
      .sort((a, b) => a.name.localeCompare(b.name));

    const currentFiles = files
      .filter(
        (f) =>
          f.bucket_name === activeBucketName &&
          f.folder_path === currentFolderPath
      )
      .sort(
        (a, b) =>
          new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime()
      );

    return {
      visibleFolders: currentFolders,
      visibleFiles: currentFiles,
      isSearching: false,
    };
  }, [activeBucketName, activeMenu, currentFolderPath, files, folders, searchQuery, searchScope]);

  const siblingFolderNames = useMemo(() => {
    if (!activeBucketName) return [];
    return folders
      .filter(
        (f) =>
          f.bucket_name === activeBucketName &&
          f.parent_path === currentFolderPath
      )
      .map((f) => f.name);
  }, [activeBucketName, currentFolderPath, folders]);

  if (!currentUser) {
    return (
      <LoginView
        onLoginSuccess={(user) => {
          saveSession(user);
          setCurrentUser(user);
          setActiveMenu('dashboard');
        }}
      />
    );
  }

  const handleLogout = () => {
    clearSession();
    setCurrentUser(null);
  };

  const handleNavigateMenu = (menu: NavMenu) => {
    setActiveMenu(menu);
    if (menu === 'search') {
      setSearchScope('all');
    } else if (menu === 'files') {
      setSearchQuery('');
    }
  };

  const handleSelectBucket = (bucketName: string) => {
    setActiveBucketName(bucketName);
    setCurrentFolderPath('');
    setSearchQuery('');
    setActiveMenu('files');
  };

  const handleOpenFolder = (folder: StorageFolder) => {
    if (folder.bucket_name !== activeBucketName) {
      setActiveBucketName(folder.bucket_name);
    }
    setCurrentFolderPath(folder.full_path);
    setSearchQuery('');
    setActiveMenu('files');
  };

  const handleOpenCreateBucketGuard = () => {
    if (!isAdmin) {
      addToast('error', 'Mode Pengguna: Hanya Admin yang dapat membuat bucket baru.');
      return;
    }
    setIsCreateBucketOpen(true);
  };

  const handleCreateBucket = async (name: string, description: string) => {
    if (!isAdmin) return;
    setIsSubmittingBucket(true);
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketName(created.name);
      setCurrentFolderPath('');
      setActiveMenu('files');
      setIsCreateBucketOpen(false);
      appendActivityLog('bucket', `Membuat Bucket "${created.name}"`, description || 'Bucket publik baru');
      addToast('success', `Bucket "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmittingBucket(false);
    }
  };

  const handleQuickCreatePresetBucket = async (name: string, description: string) => {
    if (!isAdmin) return;
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketName(created.name);
      setCurrentFolderPath('');
      setActiveMenu('files');
      appendActivityLog('bucket', `Membuat Bucket "${created.name}"`, description);
      addToast('success', `Bucket "${created.name}" berhasil dibuat.`);
    } catch (err) {
      const msg = (err as { message?: string })?.message ?? 'Gagal membuat bucket.';
      addToast('error', msg);
    }
  };

  const handleCreateFolder = async (folderName: string) => {
    if (!activeBucket || !isAdmin) return;
    setIsSubmittingFolder(true);
    try {
      const created = await createFolder({
        bucketName: activeBucket.name,
        name: folderName,
        parentPath: currentFolderPath,
      });
      setFolders((prev) => [...prev, created]);
      setIsCreateFolderOpen(false);
      appendActivityLog(
        'folder',
        `Membuat Folder "${created.name}"`,
        `Lokasi: ${activeBucket.name}/${created.full_path}/`
      );
      addToast('success', `Folder "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmittingFolder(false);
    }
  };

  const handleUploadFiles = async (selectedFiles: FileList | File[]) => {
    if (!isAdmin) {
      addToast('error', 'Mode Pengguna: Hanya Admin yang dapat mengunggah file.');
      return;
    }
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
          folderPath: currentFolderPath,
        });
        setFiles((prev) => [uploaded, ...prev]);
        successCount += 1;
        appendActivityLog(
          'upload',
          `Mengunggah "${uploaded.name}"`,
          `Tujuan: ${dropzonePathDisplay}`
        );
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
    if (!deleteTarget || !isAdmin) return;
    setIsDeleting(true);

    try {
      if (deleteTarget.type === 'bucket') {
        const targetBucket = deleteTarget.bucket;
        const bucketFiles = files.filter((f) => f.bucket_name === targetBucket.name);
        await deleteBucket(targetBucket, bucketFiles);

        const remainingBuckets = buckets.filter((b) => b.name !== targetBucket.name);
        setBuckets(remainingBuckets);
        setFolders((prev) => prev.filter((f) => f.bucket_name !== targetBucket.name));
        setFiles((prev) => prev.filter((f) => f.bucket_name !== targetBucket.name));

        if (activeBucketName === targetBucket.name) {
          setActiveBucketName(remainingBuckets[0]?.name ?? null);
          setCurrentFolderPath('');
        }
        appendActivityLog('delete', `Menghapus Bucket "${targetBucket.name}"`, 'Seluruh isi bucket ikut dihapus');
        addToast('success', `Bucket "${targetBucket.name}" beserta isinya berhasil dihapus.`);
      } else if (deleteTarget.type === 'folder') {
        const targetFolder = deleteTarget.folder;
        await deleteFolder(targetFolder, folders, files);

        const targetPrefix = targetFolder.full_path;
        setFolders((prev) =>
          prev.filter(
            (f) =>
              !(
                f.bucket_name === targetFolder.bucket_name &&
                (f.id === targetFolder.id ||
                  f.parent_path === targetPrefix ||
                  f.parent_path.startsWith(`${targetPrefix}/`))
              )
          )
        );
        setFiles((prev) =>
          prev.filter(
            (f) =>
              !(
                f.bucket_name === targetFolder.bucket_name &&
                (f.folder_path === targetPrefix ||
                  f.folder_path.startsWith(`${targetPrefix}/`))
              )
          )
        );
        if (
          activeBucketName === targetFolder.bucket_name &&
          (currentFolderPath === targetPrefix ||
            currentFolderPath.startsWith(`${targetPrefix}/`))
        ) {
          setCurrentFolderPath(targetFolder.parent_path);
        }
        appendActivityLog('delete', `Menghapus Folder "${targetFolder.name}"`, `Bucket: ${targetFolder.bucket_name}`);
        addToast('success', `Folder "${targetFolder.name}" berhasil dihapus.`);
      } else if (deleteTarget.type === 'file') {
        const targetFile = deleteTarget.file;
        await deleteFile(targetFile);
        setFiles((prev) => prev.filter((f) => f.id !== targetFile.id));
        if (previewFile?.id === targetFile.id) {
          setPreviewFile(null);
        }
        appendActivityLog('delete', `Menghapus File "${targetFile.name}"`, `Bucket: ${targetFile.bucket_name}`);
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

  const handleDragEnter = (e: React.DragEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current += 1;
    setIsDraggingOver(true);
  };

  const handleDragOver = (e: React.DragEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragLeave = (e: React.DragEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current -= 1;
    if (dragDepthRef.current <= 0) {
      dragDepthRef.current = 0;
      setIsDraggingOver(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    if (!isAdmin) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepthRef.current = 0;
    setIsDraggingOver(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      void handleUploadFiles(e.dataTransfer.files);
    }
  };

  const menuTitleMap: Record<NavMenu, string> = {
    dashboard: 'Dashboard',
    buckets: 'Bucket Storage',
    files: 'File Manager',
    search: 'Pencarian Global',
    activity: 'Aktivitas',
    settings: 'Pengaturan',
  };

  return (
    <div className="h-dvh w-full max-w-full flex overflow-hidden bg-[#F8FAFC] text-slate-900">
      <Sidebar
        currentUser={currentUser}
        onLogout={handleLogout}
        activeMenu={activeMenu}
        onSelectMenu={handleNavigateMenu}
        buckets={bucketSummaries}
        selectedBucketId={activeBucketName ?? ''}
        onSelectBucket={handleSelectBucket}
        totalSizeLabel={totalSizeLabel}
        onOpenCreateBucket={handleOpenCreateBucketGuard}
        isOpenMobile={isSidebarOpenMobile}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
      />

      <main className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top Bar Mobile */}
        <div className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-600"
              aria-label="Buka Menu Navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <Cloud className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-800 text-sm">
                {menuTitleMap[activeMenu]}
              </span>
            </div>
          </div>
          <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-blue-50 text-blue-700">
            {isAdmin ? 'Admin' : 'Pengguna'}
          </span>
        </div>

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

        {connectionError && (
          <div className="mx-4 lg:mx-6 mt-4 p-4 rounded-xl bg-amber-50 border border-amber-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shrink-0">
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
                className="px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold cursor-pointer whitespace-nowrap"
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

        {(activeMenu === 'files' || activeMenu === 'search') && (
          <>
            <header className="bg-white border-b border-slate-200 px-4 lg:px-6 py-4 shrink-0">
              <div className="flex flex-col xl:flex-row xl:items-center xl:justify-between gap-4">
                <div className="min-w-0">
                  {activeMenu === 'search' ? (
                    <>
                      <h2 className="text-lg font-bold text-blue-700 tracking-tight">
                        Pencarian Objek Cloud Storage
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Cari file dan folder di seluruh {buckets.length} bucket secara instan
                      </p>
                    </>
                  ) : activeBucket ? (
                    <>
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-bold text-blue-700 tracking-tight truncate">
                          {activeBucket.name}
                        </h2>
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-blue-50 text-blue-700 text-xs font-semibold whitespace-nowrap shrink-0">
                          <Globe className="w-3 h-3" />
                          <span>Akses Publik</span>
                        </span>
                        {!isAdmin && (
                          <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md bg-slate-100 text-slate-600 text-xs font-semibold whitespace-nowrap shrink-0">
                            <Eye className="w-3 h-3" />
                            <span>Mode Pengguna (Lihat & Unduh)</span>
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {activeBucket.description || 'Penyimpanan dokumen akademik institusi'}
                      </p>
                    </>
                  ) : (
                    <>
                      <h2 className="text-lg font-bold text-slate-800 tracking-tight">
                        File Manager
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pilih atau buat bucket untuk mulai mengelola dokumen akademik
                      </p>
                    </>
                  )}
                </div>

                {/* Toolbar Aksi */}
                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <div className="flex items-center rounded-lg border border-slate-200 bg-white focus-within:border-blue-600 focus-within:ring-2 focus-within:ring-blue-600/15 transition-all">
                    <div className="relative flex items-center">
                      <Search className="w-4 h-4 text-slate-400 ml-3 shrink-0" />
                      <input
                        type="text"
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Cari nama file/folder..."
                        className="w-36 sm:w-48 pl-2 pr-2 py-2 text-sm text-slate-800 placeholder:text-slate-400 bg-transparent focus:outline-none"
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
                            ? 'bg-blue-50 text-blue-700'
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
                            ? 'bg-blue-50 text-blue-700'
                            : 'text-slate-500 hover:text-slate-800'
                        }`}
                      >
                        Semua Bucket
                      </button>
                    </div>
                  </div>

                  {/* Tombol Tambah/Hapus khusus Admin */}
                  {activeMenu === 'files' && isAdmin && (
                    <>
                      <button
                        type="button"
                        disabled={!activeBucket}
                        onClick={() => setIsCreateFolderOpen(true)}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-blue-50 hover:border-blue-200 hover:text-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-slate-700 text-sm font-medium transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <FolderPlus className="w-4 h-4 text-blue-600" />
                        <span>Folder baru</span>
                      </button>

                      <button
                        type="button"
                        disabled={!activeBucket || uploadingCount > 0}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0"
                      >
                        {uploadingCount > 0 ? (
                          <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                          <Upload className="w-4 h-4" />
                        )}
                        <span>Unggah file</span>
                      </button>

                      <button
                        type="button"
                        disabled={!activeBucket}
                        onClick={() => {
                          if (!activeBucket) return;
                          const bucketFoldersCount = folders.filter(
                            (f) => f.bucket_name === activeBucket.name
                          ).length;
                          const bucketFilesCount = files.filter(
                            (f) => f.bucket_name === activeBucket.name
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
                    </>
                  )}
                </div>
              </div>
            </header>

            {activeBucket && (
              <div className="bg-white border-b border-slate-200 px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
                {isSearching || activeMenu === 'search' ? (
                  <div className="flex items-center gap-2 text-xs text-slate-600">
                    <Search className="w-3.5 h-3.5 text-blue-600" />
                    <span>
                      {isSearching ? (
                        <>
                          Hasil pencarian{' '}
                          <span className="font-semibold text-slate-900">"{searchQuery}"</span>{' '}
                          {searchScope === 'all' ? 'di semua bucket' : `di ${activeBucket.name}`}
                        </>
                      ) : (
                        'Menampilkan seluruh folder dan file dari semua bucket'
                      )}
                    </span>
                    {isSearching && (
                      <button
                        type="button"
                        onClick={() => setSearchQuery('')}
                        className="text-blue-600 hover:underline font-medium ml-1 cursor-pointer"
                      >
                        Reset
                      </button>
                    )}
                  </div>
                ) : (
                  <nav className="flex items-center flex-wrap gap-1 text-xs" aria-label="Breadcrumb">
                    <button
                      type="button"
                      onClick={() => setCurrentFolderPath('')}
                      className={`px-1.5 py-1 rounded font-mono transition-colors cursor-pointer ${
                        currentFolderPath === ''
                          ? 'font-semibold text-blue-700 bg-blue-50'
                          : 'text-slate-600 hover:text-blue-700 hover:bg-slate-100'
                      }`}
                    >
                      {activeBucket.name}
                    </button>
                    {breadcrumbSegments.map((segment, index) => {
                      const isLast = index === breadcrumbSegments.length - 1;
                      const targetPath = breadcrumbSegments.slice(0, index + 1).join('/');
                      return (
                        <React.Fragment key={targetPath}>
                          <ChevronRight className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                          <button
                            type="button"
                            onClick={() => setCurrentFolderPath(targetPath)}
                            className={`px-1.5 py-1 rounded font-mono transition-colors cursor-pointer ${
                              isLast
                                ? 'font-semibold text-blue-700 bg-blue-50'
                                : 'text-slate-600 hover:text-blue-700 hover:bg-slate-100'
                            }`}
                          >
                            {segment}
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
          </>
        )}

        {/* Konten Menu Aktif */}
        <div className="flex-1 overflow-y-auto px-4 lg:px-6 py-5 space-y-5">
          {activeMenu === 'dashboard' && (
            <DashboardView
              buckets={bucketSummaries}
              totalFiles={files.length}
              totalSizeLabel={totalSizeLabel}
              onNavigate={handleNavigateMenu}
              onOpenBucket={handleSelectBucket}
              onOpenCreateBucket={handleOpenCreateBucketGuard}
            />
          )}

          {activeMenu === 'buckets' && (
            <BucketStorageView
              buckets={bucketSummaries}
              onOpenBucket={handleSelectBucket}
              onOpenCreateBucket={handleOpenCreateBucketGuard}
              onDeleteBucket={
                isAdmin
                  ? (bucketName) => {
                      const target = bucketMap.get(bucketName);
                      if (!target) return;
                      const bucketFoldersCount = folders.filter(
                        (f) => f.bucket_name === target.name
                      ).length;
                      const bucketFilesCount = files.filter(
                        (f) => f.bucket_name === target.name
                      ).length;
                      setDeleteTarget({
                        type: 'bucket',
                        bucket: target,
                        folderCount: bucketFoldersCount,
                        fileCount: bucketFilesCount,
                      });
                    }
                  : undefined
              }
            />
          )}

          {activeMenu === 'activity' && <ActivityView />}

          {activeMenu === 'settings' && (
            <SettingsView
              currentUser={currentUser}
              onRefreshData={() => void loadStorageData()}
            />
          )}

          {(activeMenu === 'files' || activeMenu === 'search') && (
            <>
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
                <div className="bg-white border border-slate-200 rounded-xl p-8 sm:p-10 text-center max-w-2xl mx-auto mt-6">
                  <div className="w-12 h-12 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mx-auto mb-4">
                    <Database className="w-6 h-6" />
                  </div>
                  <h3 className="text-base font-bold text-slate-900">
                    Belum Ada Bucket Penyimpanan
                  </h3>
                  <p className="text-sm text-slate-500 mt-1.5 max-w-md mx-auto leading-relaxed">
                    {isAdmin
                      ? 'Buat bucket pertama Anda atau pilih salah satu bucket akademik standar di bawah ini.'
                      : 'Admin belum membuat bucket penyimpanan pada sistem ini.'}
                  </p>

                  {isAdmin && (
                    <>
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
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-white hover:border-blue-600 hover:text-blue-600 disabled:opacity-50 text-xs font-medium text-slate-700 transition-colors cursor-pointer"
                          >
                            <Plus className="w-3.5 h-3.5 text-blue-600" />
                            <span>{preset.name}</span>
                          </button>
                        ))}
                      </div>

                      <div className="mt-6">
                        <button
                          type="button"
                          onClick={() => setIsCreateBucketOpen(true)}
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold transition-colors cursor-pointer"
                        >
                          <Plus className="w-4 h-4" />
                          <span>Buat Bucket Kustom</span>
                        </button>
                      </div>
                    </>
                  )}
                </div>
              ) : (
                <>
                  {/* Dropzone Upload (Khusus Admin) */}
                  {activeMenu === 'files' && !isSearching && isAdmin && (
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
                          ? 'border-blue-600 bg-blue-50/70'
                          : 'border-slate-300 hover:border-blue-600 bg-white'
                      }`}
                    >
                      <div className="flex flex-col items-center justify-center gap-2">
                        <div
                          className={`w-10 h-10 rounded-full flex items-center justify-center transition-colors ${
                            isDraggingOver
                              ? 'bg-blue-600 text-white'
                              : 'bg-blue-50 text-blue-600'
                          }`}
                        >
                          {uploadingCount > 0 ? (
                            <Loader2 className="w-5 h-5 animate-spin" />
                          ) : (
                            <UploadCloud className="w-5 h-5" />
                          )}
                        </div>
                        <p className="text-sm font-medium text-slate-700">
                          Seret file ke sini untuk mengunggah ke{' '}
                          <span className="font-mono font-semibold text-blue-700">
                            {dropzonePathDisplay}
                          </span>
                        </p>
                        <p className="text-xs text-slate-400">
                          atau klik area ini untuk memilih file (Mendukung format PDF, DOCX, XLSX, JPG)
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Tabel Folder & File */}
                  <ObjectTable
                    folders={visibleFolders}
                    files={visibleFiles}
                    isSearching={isSearching || activeMenu === 'search'}
                    searchQuery={searchQuery}
                    onOpenFolder={handleOpenFolder}
                    onPreviewFile={setPreviewFile}
                    onDownloadFile={handleDownloadFile}
                    onDeleteFolder={(folder) => {
                      if (!isAdmin) {
                        addToast('error', 'Mode Pengguna: Hanya Admin yang dapat menghapus folder.');
                        return;
                      }
                      setDeleteTarget({ type: 'folder', folder });
                    }}
                    onDeleteFile={(file) => {
                      if (!isAdmin) {
                        addToast('error', 'Mode Pengguna: Hanya Admin yang dapat menghapus file.');
                        return;
                      }
                      setDeleteTarget({ type: 'file', file });
                    }}
                    onResetSearch={() => setSearchQuery('')}
                  />
                </>
              )}
            </>
          )}
        </div>
      </main>

      {/* Modals */}
      <CreateBucketModal
        isOpen={isCreateBucketOpen}
        isSubmitting={isSubmittingBucket}
        existingNames={buckets.map((b) => b.name)}
        onClose={() => setIsCreateBucketOpen(false)}
        onSubmit={handleCreateBucket}
      />

      <CreateFolderModal
        isOpen={isCreateFolderOpen}
        bucketName={activeBucket?.name ?? ''}
        parentPath={currentFolderPath}
        existingNames={siblingFolderNames}
        isSubmitting={isSubmittingFolder}
        onClose={() => setIsCreateFolderOpen(false)}
        onSubmit={handleCreateFolder}
      />

      <FilePreviewModal
        file={previewFile}
        onClose={() => setPreviewFile(null)}
        onDownload={handleDownloadFile}
      />

      <DeleteConfirmModal
        target={deleteTarget}
        isDeleting={isDeleting}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      <SqlSetupModal
        isOpen={isSqlModalOpen}
        onClose={() => setIsSqlModalOpen(false)}
      />

      {/* Toast Notifications */}
      {toasts.length > 0 && (
        <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm">
          {toasts.map((t) => (
            <div
              key={t.id}
              className={`px-4 py-3 rounded-xl shadow-lg border text-xs font-medium flex items-center gap-2.5 ${
                t.type === 'success'
                  ? 'bg-white border-blue-200 text-slate-800'
                  : 'bg-rose-50 border-rose-200 text-rose-800'
              }`}
            >
              {t.type === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-blue-600 shrink-0" />
              ) : (
                <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              )}
              <span>{t.text}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
