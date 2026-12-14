import { CheckCircle2, Database, HardDrive, Plus, AlertTriangle, X } from 'lucide-react';
import { StorageBucket, formatBytes } from '../types/storage';

interface SidebarProps {
  buckets: StorageBucket[];
  activeBucketName: string | null;
  fileCountByBucket: Record<string, number>;
  totalSizeBytes: number;
  isConnected: boolean;
  isLoading: boolean;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
  onSelectBucket: (bucketName: string) => void;
  onOpenCreateBucket: () => void;
  onOpenSqlSetup?: () => void;
}

export function Sidebar({
  buckets,
  activeBucketName,
  fileCountByBucket,
  totalSizeBytes,
  isConnected,
  isLoading,
  isOpenMobile,
  onCloseMobile,
  onSelectBucket,
  onOpenCreateBucket,
  onOpenSqlSetup,
}: SidebarProps) {
  const sidebarContent = (
    <aside className="w-[260px] shrink-0 bg-white border-r border-slate-200 flex flex-col h-full select-none">
      {/* Header */}
      <div className="p-5 border-b border-slate-200">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-lg bg-[#E6F2EE] text-[#146C53] flex items-center justify-center shrink-0">
              <HardDrive className="w-4 h-4" />
            </div>
            <div className="min-w-0">
              <h1 className="text-[15px] font-bold text-slate-900 leading-tight truncate">
                Bucket Storage
              </h1>
              <p className="text-xs text-slate-500 mt-0.5 truncate">
                Cloud Object Storage Akademik
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-md text-slate-400 hover:text-slate-600 hover:bg-slate-100"
            aria-label="Tutup sidebar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <button
          type="button"
          onClick={onOpenCreateBucket}
          className="mt-4 w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#146C53] hover:bg-[#0F5541] active:bg-[#0B4232] text-white text-sm font-semibold transition-colors cursor-pointer whitespace-nowrap"
        >
          <Plus className="w-4 h-4 shrink-0" />
          <span>Buat bucket</span>
        </button>
      </div>

      {/* Bucket List */}
      <div className="flex-1 overflow-y-auto px-3 py-4">
        <div className="px-2.5 mb-2 flex items-center justify-between text-xs font-medium text-slate-500">
          <span>Daftar Bucket</span>
          <span className="font-mono tabular-nums">{buckets.length}</span>
        </div>

        {isLoading ? (
          <div className="space-y-1.5 px-1">
            {[1, 2, 3].map((item) => (
              <div
                key={item}
                className="h-9 rounded-lg bg-slate-100 animate-pulse"
              />
            ))}
          </div>
        ) : buckets.length === 0 ? (
          <div className="px-2.5 py-6 text-center">
            <p className="text-xs text-slate-500 leading-relaxed">
              Belum ada bucket tersedia. Buat bucket akademik pertama Anda.
            </p>
          </div>
        ) : (
          <nav className="space-y-1" aria-label="Daftar Bucket">
            {buckets.map((bucket) => {
              const isActive = bucket.name === activeBucketName;
              const fileCount = fileCountByBucket[bucket.name] ?? 0;

              return (
                <button
                  key={bucket.name}
                  type="button"
                  onClick={() => {
                    onSelectBucket(bucket.name);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-sm transition-colors cursor-pointer text-left ${
                    isActive
                      ? 'bg-[#E6F2EE] text-[#146C53] font-semibold'
                      : 'text-slate-700 hover:bg-slate-50 hover:text-slate-900 font-medium'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Database
                      className={`w-4 h-4 shrink-0 ${
                        isActive ? 'text-[#146C53]' : 'text-slate-400'
                      }`}
                    />
                    <span className="truncate">{bucket.name}</span>
                  </span>
                  <span
                    className={`font-mono tabular-nums text-xs shrink-0 ${
                      isActive ? 'text-[#146C53]' : 'text-slate-400'
                    }`}
                  >
                    {fileCount}
                  </span>
                </button>
              );
            })}
          </nav>
        )}
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-slate-200 bg-slate-50/70 space-y-2.5">
        <div className="text-xs text-slate-600 leading-relaxed">
          Total terpakai:{' '}
          <span className="font-semibold text-slate-900 font-mono tabular-nums">
            {formatBytes(totalSizeBytes)}
          </span>{' '}
          di{' '}
          <span className="font-semibold text-slate-900 font-mono tabular-nums">
            {buckets.length}
          </span>{' '}
          bucket
        </div>

        {isConnected ? (
          <div className="flex items-center gap-2 text-xs font-medium text-[#146C53]">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span>Supabase Cloud Storage Aktif</span>
          </div>
        ) : (
          <button
            type="button"
            onClick={onOpenSqlSetup}
            className="w-full flex items-center gap-2 text-xs font-medium text-amber-700 hover:text-amber-800 text-left cursor-pointer"
          >
            <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            <span className="underline underline-offset-2">
              Perlu Konfigurasi Izin SQL
            </span>
          </button>
        )}
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <div className="hidden lg:block h-full">{sidebarContent}</div>

      {/* Mobile Drawer Overlay */}
      {isOpenMobile && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-10 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}
