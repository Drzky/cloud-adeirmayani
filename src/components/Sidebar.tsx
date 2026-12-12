import {
  LayoutDashboard,
  Database,
  FolderHeart,
  Search,
  Cloud,
  X,
  Plus,
} from 'lucide-react';
import type { Bucket, NavSection, StoredFile } from '../types';
import { formatBytes } from '../utils/formatters';

interface SidebarProps {
  activeSection: NavSection;
  selectedBucketId: string | null;
  buckets: Bucket[];
  files: StoredFile[];
  totalBytes: number;
  mobileOpen: boolean;
  isAdmin: boolean;
  onCloseMobile: () => void;
  onNavigate: (section: NavSection, bucketId?: string | null) => void;
  onOpenCreateBucket: () => void;
}

export function Sidebar({
  activeSection,
  selectedBucketId,
  buckets,
  files,
  totalBytes,
  mobileOpen,
  isAdmin,
  onCloseMobile,
  onNavigate,
  onOpenCreateBucket,
}: SidebarProps) {
  const maxQuotaBytes = 100 * 1024 * 1024;
  const usagePercent = Math.min(100, Math.max(4, Math.round((totalBytes / maxQuotaBytes) * 100)));

  const navItems: { id: NavSection; label: string; icon: typeof LayoutDashboard }[] = [
    { id: 'dashboard', label: 'Dashboard 3D', icon: LayoutDashboard },
    { id: 'buckets', label: 'Bucket Storage', icon: Database },
    { id: 'files', label: 'File Manager', icon: FolderHeart },
    { id: 'search', label: 'Pencarian File', icon: Search },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col bg-gradient-to-b from-[#FDF2F8]/95 via-[#FAE8FF]/92 to-[#F5D0FE]/75 backdrop-blur-xl border-r border-[#F472B6]/30 shadow-[4px_0_32px_rgba(219,39,119,0.07)]">
      {/* Brand Header */}
      <div className="flex items-center justify-between px-5 h-[76px] border-b border-[#F472B6]/25 shrink-0">
        <button
          type="button"
          onClick={() => {
            onNavigate('dashboard');
            onCloseMobile();
          }}
          className="flex items-center gap-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] rounded-2xl cursor-pointer"
        >
          <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-[#9333EA] via-[#EC4899] to-[#F472B6] flex items-center justify-center text-white shadow-[0_8px_20px_rgba(236,72,153,0.34)] shrink-0">
            <Cloud className="w-5 h-5" strokeWidth={2.1} />
          </div>
          <div className="min-w-0">
            <span className="block text-[15px] font-bold tracking-tight bg-gradient-to-r from-[#831843] via-[#BE185D] to-[#7C3AED] bg-clip-text text-transparent whitespace-nowrap">
              Cloud Bucket Storage
            </span>
            <span className="block text-[11px] font-medium text-[#86198F]/80 whitespace-nowrap">
              Sistem Cloud Akademik
            </span>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label="Tutup menu"
          className="lg:hidden p-2 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8]/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Navigation */}
      <div className="flex-1 overflow-y-auto px-3.5 py-5 space-y-6">
        <nav aria-label="Menu Utama" className="space-y-1.5">
          <p className="px-3 pb-1 text-[11px] font-semibold tracking-wide text-[#9D174D]/75">
            Menu Utama
          </p>
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  onNavigate(item.id, item.id === 'files' ? selectedBucketId ?? buckets[0]?.id ?? null : null);
                  onCloseMobile();
                }}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-2xl text-sm font-semibold transition-all duration-150 whitespace-nowrap cursor-pointer ${
                  isActive
                    ? 'bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] text-white shadow-[0_8px_22px_rgba(236,72,153,0.28)]'
                    : 'text-[#581C87] hover:bg-[#FCE7F3]/90 hover:text-[#BE185D]'
                }`}
              >
                <Icon
                  className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-white' : 'text-[#C026D3]'}`}
                  strokeWidth={2}
                />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Bucket Quick Access List */}
        <div>
          <div className="flex items-center justify-between px-3 pb-2">
            <p className="text-[11px] font-semibold tracking-wide text-[#9D174D]/75">
              Koleksi Bucket ({buckets.length})
            </p>
            {isAdmin && (
              <button
                type="button"
                onClick={() => {
                  onOpenCreateBucket();
                  onCloseMobile();
                }}
                title="Buat Bucket Baru"
                className="p-1.5 rounded-lg text-[#BE185D] bg-[#FCE7F3] hover:bg-[#FBCFE8] transition-colors cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="space-y-1">
            {buckets.map((bucket) => {
              const count = files.filter((f) => f.bucketId === bucket.id).length;
              const isSelected = activeSection === 'files' && selectedBucketId === bucket.id;
              return (
                <button
                  key={bucket.id}
                  type="button"
                  onClick={() => {
                    onNavigate('files', bucket.id);
                    onCloseMobile();
                  }}
                  className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-2xl text-[13px] font-medium transition-all cursor-pointer ${
                    isSelected
                      ? 'bg-gradient-to-r from-[#FBCFE8]/85 to-[#E9D5FF]/85 text-[#831843] font-semibold shadow-xs border border-[#F472B6]/40'
                      : 'text-[#581C87]/90 hover:bg-[#FCE7F3]/75 hover:text-[#9D174D]'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Database
                      className={`w-4 h-4 shrink-0 ${isSelected ? 'text-[#DB2777]' : 'text-[#C026D3]/80'}`}
                    />
                    <span className="truncate font-mono text-[12.5px]">{bucket.name}</span>
                  </span>
                  <span className="text-xs tabular-nums text-[#9D174D]/75 shrink-0">{count}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Storage Usage Footer Card */}
      <div className="p-4 border-t border-[#F472B6]/25">
        <div className="rounded-2xl bg-gradient-to-br from-[#FCE7F3] via-[#FAE8FF] to-[#F3E8FF] border border-[#F472B6]/35 p-4 shadow-[0_6px_20px_rgba(236,72,153,0.10)]">
          <div className="flex items-center justify-between text-xs mb-2">
            <span className="font-bold text-[#831843]">Kapasitas Cloud</span>
            <span className="font-mono font-bold text-[#BE185D] tabular-nums">
              {formatBytes(totalBytes)}
            </span>
          </div>
          <div className="w-full h-2.5 rounded-full bg-[#FBCFE8]/80 overflow-hidden p-0.5">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#9333EA] via-[#EC4899] to-[#F472B6] transition-all duration-300"
              style={{ width: `${usagePercent}%` }}
            />
          </div>
          <p className="mt-2 text-[11px] font-medium text-[#7E22CE]/85 tabular-nums">
            {files.length} dokumen tersimpan di {buckets.length} bucket
          </p>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <aside className="hidden lg:block w-[272px] shrink-0 h-screen sticky top-0 z-20">
        {sidebarContent}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#4A154B]/40 backdrop-blur-xs"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative w-[280px] max-w-[85vw] h-full z-10 shadow-2xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
}
