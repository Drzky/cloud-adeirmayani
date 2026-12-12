import { useState, useRef, useEffect } from 'react';
import {
  Bell,
  Search,
  Menu,
  Database,
  FolderPlus,
  Trash2,
  CheckCircle2,
  RefreshCw,
  LogOut,
  LogIn,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import type { ActivityItem, NavSection, PortalSession } from '../types';
import { formatBytes, formatRelativeTime } from '../utils/formatters';

interface HeaderProps {
  activeSection: NavSection;
  activeBucketName?: string | null;
  searchQuery: string;
  activities: ActivityItem[];
  totalBuckets: number;
  totalFiles: number;
  totalBytes: number;
  portalSession: PortalSession;
  firebaseUser: User | null;
  firebaseSyncing: boolean;
  emailAuthDisabled: boolean;
  firebaseProjectId: string;
  onConnectFirebase: () => void;
  onSyncNow: () => void;
  onDisconnectFirebase: () => void;
  onLogoutPortal: () => void;
  onSearchChange: (q: string) => void;
  onSearchSubmit: () => void;
  onOpenMobileMenu: () => void;
}

const SECTION_TITLES: Record<NavSection, string> = {
  dashboard: 'Dashboard 3D Cloud Storage',
  buckets: 'Koleksi Bucket Storage',
  files: 'File Manager',
  search: 'Pencarian Dokumen',
};

export function Header({
  activeSection,
  activeBucketName,
  searchQuery,
  activities,
  totalBuckets,
  totalFiles,
  totalBytes,
  portalSession,
  firebaseUser,
  firebaseSyncing,
  emailAuthDisabled,
  firebaseProjectId,
  onConnectFirebase,
  onSyncNow,
  onDisconnectFirebase,
  onLogoutPortal,
  onSearchChange,
  onSearchSubmit,
  onOpenMobileMenu,
}: HeaderProps) {
  const [notifOpen, setNotifOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);
  const profileRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) {
        setNotifOpen(false);
      }
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  return (
    <header className="sticky top-0 z-30 bg-gradient-to-r from-[#FDF2F8]/90 via-[#FCE7F3]/88 to-[#F5E8FF]/90 backdrop-blur-xl border-b border-[#F472B6]/30 h-[76px] px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-4">
      {/* Left: Mobile Trigger + Title */}
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          aria-label="Buka navigasi"
          className="lg:hidden p-2.5 rounded-2xl border border-[#F472B6]/40 bg-[#FCE7F3] text-[#9D174D] hover:bg-[#FBCFE8] transition-colors shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="min-w-0">
          <h1
            className="text-lg sm:text-xl font-bold text-[#4A154B] truncate"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            {activeSection === 'files' && activeBucketName
              ? `File Manager · ${activeBucketName}`
              : SECTION_TITLES[activeSection]}
          </h1>
          <p className="hidden sm:block text-xs text-[#86198F]/80 truncate">
            {portalSession.role === 'admin'
              ? 'Mode Admin / Dosen · Akses Penuh Kelola Bucket & Dokumen'
              : 'Mode Mahasiswa · Lihat, Unggah, Buat Folder & Unduh Dokumen'}
          </p>
        </div>
      </div>

      {/* Right: Search Bar + Firebase Sync + Notifications + Profile */}
      <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit();
          }}
          className="relative hidden md:flex items-center w-[220px] lg:w-[270px]"
        >
          <Search className="w-4 h-4 text-[#DB2777] absolute left-3.5 pointer-events-none" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Cari file, dokumen, folder..."
            aria-label="Cari file di seluruh bucket"
            className="w-full h-10 pl-10 pr-4 text-sm silk-input rounded-2xl focus:outline-none transition-all placeholder:text-[#9D174D]/55"
          />
        </form>

        {/* Notifications Popover */}
        <div className="relative" ref={notifRef}>
          <button
            type="button"
            onClick={() => {
              setNotifOpen((v) => !v);
              setProfileOpen(false);
            }}
            aria-label="Aktivitas & Notifikasi"
            className="relative w-10 h-10 rounded-2xl border border-[#F472B6]/40 bg-[#FCE7F3]/90 hover:bg-[#FBCFE8] flex items-center justify-center text-[#BE185D] transition-colors cursor-pointer"
          >
            <Bell className="w-[18px] h-[18px]" />
            {activities.length > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-gradient-to-r from-[#EC4899] to-[#9333EA] text-white text-[10px] font-bold flex items-center justify-center tabular-nums shadow-xs">
                {Math.min(9, activities.length)}
              </span>
            )}
          </button>

          {notifOpen && (
            <div className="absolute right-0 mt-2.5 w-80 sm:w-96 rounded-3xl silk-card overflow-hidden z-50 backdrop-blur-xl">
              <div className="px-5 py-3.5 bg-gradient-to-r from-[#FBCFE8]/75 to-[#E9D5FF]/75 border-b border-[#F472B6]/30 flex items-center justify-between">
                <span className="text-sm font-bold text-[#831843]">Aktivitas Terbaru</span>
                <span className="text-xs text-[#9333EA] font-semibold tabular-nums">
                  {activities.length} catatan
                </span>
              </div>
              <div className="max-h-80 overflow-y-auto divide-y divide-[#F472B6]/20">
                {activities.length === 0 ? (
                  <p className="p-4 text-sm text-[#86198F] text-center">Belum ada aktivitas tercatat.</p>
                ) : (
                  activities.slice(0, 8).map((act) => {
                    const Icon =
                      act.action === 'create_bucket'
                        ? Database
                        : act.action === 'create_folder'
                        ? FolderPlus
                        : act.action === 'delete_bucket' || act.action === 'delete_file'
                        ? Trash2
                        : CheckCircle2;
                    return (
                      <div key={act.id} className="px-4 py-3 flex items-start gap-3 hover:bg-[#FBCFE8]/35 transition-colors">
                        <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-[#FBCFE8] to-[#E9D5FF] text-[#BE185D] flex items-center justify-center shrink-0 mt-0.5">
                          <Icon className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-xs font-semibold text-[#4A154B] truncate">{act.title}</p>
                          <p className="text-[11px] text-[#86198F]/85 truncate">{act.detail}</p>
                        </div>
                        <span className="text-[11px] text-[#9D174D]/75 whitespace-nowrap tabular-nums">
                          {formatRelativeTime(act.timestamp)}
                        </span>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile & Firebase Popover */}
        <div className="relative" ref={profileRef}>
          <button
            type="button"
            onClick={() => {
              setProfileOpen((v) => !v);
              setNotifOpen(false);
            }}
            aria-label="Profil Pengguna & Firebase"
            className="flex items-center gap-2.5 p-1 pr-3 rounded-2xl border border-[#F472B6]/40 bg-[#FCE7F3]/90 hover:bg-[#FBCFE8]/85 transition-colors cursor-pointer"
          >
            <div className="w-8 h-8 rounded-xl p-[1.5px] bg-gradient-to-br from-[#EC4899] to-[#9333EA] shrink-0">
              <img
                src="/assets/aistudio/Logo-Universitas-Pamulang-UNPAM-1024x1024_e60a4528.png"
                alt="Logo Universitas Pamulang"
                className="w-full h-full object-contain rounded-[10px] bg-[#FCE7F3] p-[1px]"
              />
            </div>
            <span className="hidden xl:block text-xs font-bold text-[#831843] whitespace-nowrap max-w-[140px] truncate">
              {portalSession.role === 'admin' ? 'Admin / Dosen' : 'Mahasiswa'}
            </span>
          </button>

          {profileOpen && (
            <div className="absolute right-0 mt-2.5 w-80 rounded-3xl silk-card overflow-hidden z-50 backdrop-blur-xl">
              <div className="p-4 bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] text-white">
                <p className="text-sm font-bold truncate">
                  {portalSession.role === 'admin' ? 'Admin / Dosen UNPAM' : 'Mahasiswa UNPAM'}
                </p>
                <p className="text-xs text-white/90 truncate">{portalSession.email}</p>
              </div>
              <div className="p-4 space-y-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="text-[#86198F]">Status Cloud Sync</span>
                  <span className="font-bold text-[#4A154B]">
                    {firebaseUser ? 'Terhubung Firestore & Server' : 'Sinkron Real-Time Aktif'}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#86198F]">Firebase Project</span>
                  <span className="font-mono text-[11px] font-bold text-[#4A154B] truncate max-w-[140px]">
                    {firebaseProjectId}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#86198F]">Total Bucket Tersedia</span>
                  <span className="font-bold text-[#4A154B] tabular-nums">{totalBuckets} Bucket</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#86198F]">Total Dokumen</span>
                  <span className="font-bold text-[#4A154B] tabular-nums">{totalFiles} File</span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#86198F]">Kapasitas Terpakai</span>
                  <span className="font-bold text-[#BE185D] tabular-nums">{formatBytes(totalBytes)}</span>
                </div>

                {emailAuthDisabled && !firebaseUser && (
                  <div className="p-2.5 rounded-xl bg-[#FBCFE8]/75 border border-[#F472B6]/45 text-[11px] text-[#831843]">
                    Aktifkan provider <strong>Email/Password</strong> di Firebase Console agar sinkronisasi otomatis untuk semua akun, atau hubungkan Google di bawah.
                  </div>
                )}

                <div className="pt-2 border-t border-[#F472B6]/25 flex flex-col gap-2">
                  {firebaseUser && !firebaseUser.isAnonymous ? (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSyncNow();
                          setProfileOpen(false);
                        }}
                        disabled={firebaseSyncing}
                        className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#9333EA] text-white font-bold flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer disabled:opacity-60"
                      >
                        <RefreshCw className={`w-3.5 h-3.5 ${firebaseSyncing ? 'animate-spin' : ''}`} />
                        <span>Sinkronkan Sekarang ke Firestore</span>
                      </button>
                      {firebaseUser.providerData?.some((p) => p.providerId === 'google.com') && (
                        <button
                          type="button"
                          onClick={() => {
                            onDisconnectFirebase();
                            setProfileOpen(false);
                          }}
                          className="w-full py-2 px-3 rounded-2xl border border-[#F472B6]/40 bg-[#FCE7F3] hover:bg-[#FBCFE8] text-[#9D174D] font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                        >
                          <LogOut className="w-3.5 h-3.5" />
                          <span>Putuskan Koneksi Google</span>
                        </button>
                      )}
                    </>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        onConnectFirebase();
                        setProfileOpen(false);
                      }}
                      className="w-full py-2.5 px-3 rounded-2xl bg-gradient-to-r from-[#EC4899] to-[#9333EA] text-white font-bold flex items-center justify-center gap-2 hover:brightness-105 transition-all cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Hubungkan Akun Google (Opsional)</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setProfileOpen(false);
                      onLogoutPortal();
                    }}
                    className="w-full py-2 px-3 rounded-2xl border border-[#F472B6]/45 bg-[#FDF2F8] hover:bg-[#FBCFE8] text-[#831843] font-bold flex items-center justify-center gap-2 transition-colors cursor-pointer"
                  >
                    <LogOut className="w-3.5 h-3.5" />
                    <span>Keluar / Ganti Akun</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
