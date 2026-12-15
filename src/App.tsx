import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  ChevronRight,
  Cloud,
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

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB'];
  const index = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / Math.pow(1024, index);
  return `${value >= 10 || index === 0 ? Math.round(value) : value.toFixed(1)} ${units[index]}`;
}

const MENU_TITLES: Record<NavMenu, string> = {
  dashboard: 'Dashboard',
  buckets: 'Bucket Storage',
  files: 'File Manager',
  search: 'Pencarian Global',
  activity: 'Aktivitas Sistem',
  settings: 'Pengaturan',
};

export default function App() {
  const [buckets, setBuckets] = useState<StorageBucket[]>([]);
  const [folders, setFolders] = useState<StorageFolder[]>([]);
  const [files, setFiles] = useState<StorageFile[]>([]);

  const [activeMenu, setActiveMenu] = useState<NavMenu>('dashboard');
  const [activeBucketName, setActiveBucketName] = useState<string | null>(null);
  const [currentFolderPath, setCurrentFolderPath] = useState<string>('');

  const [searchQuery, setSearchQuery] = useState('');
  const [searchScope, setSearchScope] = useState<SearchScope>('current');
  const [globalSearchQuery, setGlobalSearchQuery] = useState('');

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
    void loadStorageData();
  }, [loadStorageData]);

  // Derived maps & counts keyed by bucket.name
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

  const totalSizeLabel = useMemo(() => formatBytes(totalSizeBytes), [totalSizeBytes]);

  // Breadcrumb path segments derived from currentFolderPath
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

  // Visible folders & files for File Manager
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
  }, [activeBucketName, currentFolderPath, files, folders, searchQuery, searchScope]);

  // Global search results for Pencarian menu
  const { globalMatchedFolders, globalMatchedFiles } = useMemo(() => {
    const q = globalSearchQuery.trim().toLowerCase();
    const matchedFolders = folders
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.bucket_name.toLowerCase().includes(q))
      .sort((a, b) => a.name.localeCompare(b.name));

    const matchedFiles = files
      .filter((f) => !q || f.name.toLowerCase().includes(q) || f.bucket_name.toLowerCase().includes(q))
      .sort(
        (a, b) =>
          new Date(b.uploaded_at).getTime() - new Date(a.uploaded_at).getTime()
      );

    return {
      globalMatchedFolders: matchedFolders,
      globalMatchedFiles: matchedFiles,
    };
  }, [files, folders, globalSearchQuery]);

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

  // Handlers
  const handleSelectBucket = (bucketName: string) => {
    setActiveBucketName(bucketName);
    setCurrentFolderPath('');
    setSearchQuery('');
  };

  const handleOpenBucketInManager = (bucketName: string) => {
    handleSelectBucket(bucketName);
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

  const handleCreateBucket = async (name: string, description: string) => {
    setIsSubmittingBucket(true);
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketName(created.name);
      setCurrentFolderPath('');
      setActiveMenu('files');
      setIsCreateBucketOpen(false);
      appendActivityLog(
        'bucket',
        `Membuat bucket "${created.name}"`,
        created.description || 'Bucket publik baru ditambahkan ke cloud'
      );
      addToast('success', `Bucket "${created.name}" berhasil dibuat.`);
    } finally {
      setIsSubmittingBucket(false);
    }
  };

  const handleQuickCreatePresetBucket = async (name: string, description: string) => {
    try {
      const created = await createBucket(name, description);
      setBuckets((prev) => [...prev, created]);
      setActiveBucketName(created.name);
      setCurrentFolderPath('');
      appendActivityLog(
        'bucket',
        `Membuat bucket "${created.name}"`,
        created.description || 'Bucket akademik standar ditambahkan'
      );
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
      const created = await createFolder({
        bucketName: activeBucket.name,
        name: folderName,
        parentPath: currentFolderPath,
      });
      setFolders((prev) => [...prev, created]);
      setIsCreateFolderOpen(false);
      appendActivityLog(
        'folder',
        `Membuat folder "${created.name}"`,
        `Lokasi: ${activeBucket.name}/${created.full_path}/`
      );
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
      appendActivityLog(
        'upload',
        `Mengunggah ${successCount} berkas baru`,
        `Tujuan: ${dropzonePathDisplay}`
      );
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

  const handleRequestDeleteBucketById = (bucketId: string) => {
    const target = bucketMap.get(bucketId);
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
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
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
        appendActivityLog(
          'delete',
          `Menghapus bucket "${targetBucket.name}"`,
          'Bucket beserta seluruh folder dan file di dalamnya dihapus'
        );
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
        appendActivityLog(
          'delete',
          `Menghapus folder "${targetFolder.name}"`,
          `Dari bucket ${targetFolder.bucket_name}`
        );
        addToast('success', `Folder "${targetFolder.name}" berhasil dihapus.`);
      } else if (deleteTarget.type === 'file') {
        const targetFile = deleteTarget.file;
        await deleteFile(targetFile);
        setFiles((prev) => prev.filter((f) => f.id !== targetFile.id));
        if (previewFile?.id === targetFile.id) {
          setPreviewFile(null);
        }
        appendActivityLog(
          'delete',
          `Menghapus file "${targetFile.name}"`,
          `Dari bucket ${targetFile.bucket_name}`
        );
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
    <div className="min-h-screen lg:h-screen w-full flex flex-col lg:flex-row lg:overflow-hidden bg-slate-50 text-slate-900">
      {/* Navigation Sidebar (Desktop & Mobile Drawer) */}
      <Sidebar
        activeMenu={activeMenu}
        onSelectMenu={setActiveMenu}
        buckets={bucketSummaries}
        selectedBucketId={activeBucketName ?? ''}
        onSelectBucket={handleSelectBucket}
        totalSizeLabel={totalSizeLabel}
        onOpenCreateBucket={() => setIsCreateBucketOpen(true)}
        isOpenMobile={isSidebarOpenMobile}
        onCloseMobile={() => setIsSidebarOpenMobile(false)}
      />

      {/* Right Main Content Column */}
      <main className="flex-1 flex flex-col min-w-0 lg:h-full lg:overflow-hidden">
        {/* Persistent Mobile Top Navbar */}
        <div className="lg:hidden sticky top-0 z-30 bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <button
              type="button"
              onClick={() => setIsSidebarOpenMobile(true)}
              className="p-2 rounded-xl border border-slate-200 text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition shrink-0"
              aria-label="Buka menu navigasi"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 min-w-0">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center shrink-0">
                <Cloud className="w-4 h-4" />
              </div>
              <span className="font-bold text-slate-800 text-sm truncate">
                {MENU_TITLES[activeMenu]}
              </span>
