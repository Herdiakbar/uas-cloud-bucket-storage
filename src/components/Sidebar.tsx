import React from 'react';
import {
  LayoutDashboard,
  Database,
  FolderOpen,
  Search,
  Activity,
  Settings,
  Plus,
  Cloud,
  X,
  LogOut,
  ShieldCheck,
  Eye,
} from 'lucide-react';
import { AppUser } from '../lib/auth';

export type NavMenu =
  | 'dashboard'
  | 'buckets'
  | 'files'
  | 'search'
  | 'activity'
  | 'settings';

interface BucketItem {
  id: string;
  name: string;
  fileCount?: number;
}

interface SidebarProps {
  currentUser: AppUser;
  onLogout: () => void;
  activeMenu: NavMenu;
  onSelectMenu: (menu: NavMenu) => void;
  buckets: BucketItem[];
  selectedBucketId: string;
  onSelectBucket: (bucketId: string) => void;
  totalSizeLabel: string;
  onOpenCreateBucket: () => void;
  isOpenMobile: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentUser,
  onLogout,
  activeMenu,
  onSelectMenu,
  buckets,
  selectedBucketId,
  onSelectBucket,
  totalSizeLabel,
  onOpenCreateBucket,
  isOpenMobile,
  onCloseMobile,
}) => {
  const isAdmin = currentUser.role === 'admin';

  const navItems: { id: NavMenu; label: string; icon: React.ReactNode; badge?: string }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    {
      id: 'buckets',
      label: 'Bucket Storage',
      icon: <Database className="w-4 h-4" />,
      badge: String(buckets.length),
    },
    { id: 'files', label: 'File Manager', icon: <FolderOpen className="w-4 h-4" /> },
    { id: 'search', label: 'Pencarian', icon: <Search className="w-4 h-4" /> },
    { id: 'activity', label: 'Aktivitas', icon: <Activity className="w-4 h-4" /> },
    { id: 'settings', label: 'Pengaturan', icon: <Settings className="w-4 h-4" /> },
  ];

  const handleNavClick = (menu: NavMenu) => {
    onSelectMenu(menu);
    onCloseMobile();
  };

  const sidebarContent = (
    <aside className="w-72 h-full bg-white border-r border-slate-200 flex flex-col justify-between select-none">
      <div className="p-4 overflow-y-auto space-y-5">
        {/* Header Brand */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-blue-600 to-sky-500 text-white flex items-center justify-center shadow-sm shadow-blue-200">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h1 className="font-bold text-slate-800 text-base leading-tight">
                Cloud Bucket
              </h1>
              <p className="text-xs text-slate-500">Object Storage Akademik</p>
            </div>
          </div>
          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:bg-slate-100"
            aria-label="Tutup Menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Kartu Profil Aktor Aktif */}
        <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 flex items-center justify-between gap-2">
          <div className="min-w-0">
            <p className="text-xs font-bold text-slate-800 truncate">{currentUser.nama}</p>
            <p className="text-[11px] text-slate-500 truncate">@{currentUser.username}</p>
          </div>
          <span
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg text-[11px] font-semibold shrink-0 ${
              isAdmin
                ? 'bg-blue-600 text-white'
                : 'bg-sky-100 text-sky-800'
            }`}
          >
            {isAdmin ? <ShieldCheck className="w-3 h-3" /> : <Eye className="w-3 h-3" />}
            {isAdmin ? 'Admin' : 'Pengguna'}
          </span>
        </div>

        {/* Tombol Buat Bucket (Khusus Admin) */}
        {isAdmin && (
          <button
            onClick={() => {
              onOpenCreateBucket();
              onCloseMobile();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium text-sm flex items-center justify-center gap-2 shadow-sm shadow-blue-200 transition cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            Buat Bucket Baru
          </button>
        )}

        {/* Menu Utama (6 Tampilan) */}
        <div>
          <p className="px-2 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Menu Navigasi
          </p>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const isActive = activeMenu === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => handleNavClick(item.id)}
                  className={`w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-medium transition cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-200'
                      : 'text-slate-600 hover:bg-blue-50 hover:text-blue-700'
                  }`}
                >
                  <span className="flex items-center gap-3">
                    {item.icon}
                    {item.label}
                  </span>
                  {item.badge && (
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                        isActive
                          ? 'bg-blue-500 text-white'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        {/* Akses Cepat Bucket */}
        <div className="pt-2 border-t border-slate-100">
          <div className="flex items-center justify-between px-2 mb-2">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Akses Cepat Bucket
            </span>
            <span className="text-xs font-semibold text-blue-600">
              {buckets.length}
            </span>
          </div>
          <div className="space-y-1 max-h-40 overflow-y-auto pr-1">
            {buckets.map((bucket) => {
              const isSelected =
                bucket.id === selectedBucketId && activeMenu === 'files';
              return (
                <button
                  key={bucket.id}
                  onClick={() => {
                    onSelectBucket(bucket.id);
                    onSelectMenu('files');
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition cursor-pointer ${
                    isSelected
                      ? 'bg-blue-50 text-blue-700 border border-blue-200'
                      : 'text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  <span className="flex items-center gap-2 truncate">
                    <Database className="w-3.5 h-3.5 text-blue-500 shrink-0" />
                    <span className="truncate">{bucket.name}</span>
                  </span>
                  <span className="text-[11px] text-slate-400 font-semibold">
                    {bucket.fileCount ?? 0}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Status Cloud & Logout */}
      <div className="p-4 border-t border-slate-100 bg-slate-50/70 space-y-3">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-slate-500">Total Terpakai</span>
            <span className="font-semibold text-slate-800">{totalSizeLabel}</span>
          </div>
          <div className="w-full h-1.5 bg-slate-200 rounded-full overflow-hidden">
            <div className="h-full bg-blue-600 rounded-full w-1/3" />
          </div>
        </div>

        <button
          type="button"
          onClick={onLogout}
          className="w-full py-2 px-3 rounded-xl border border-rose-200 bg-white hover:bg-rose-50 text-rose-600 text-xs font-semibold flex items-center justify-center gap-2 transition cursor-pointer"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar / Ganti Akun
        </button>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block h-screen sticky top-0 shrink-0">
        {sidebarContent}
      </div>

      {isOpenMobile && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 h-full">{sidebarContent}</div>
        </div>
      )}
    </>
  );
};
