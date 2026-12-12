import {
  Database,
  FolderHeart,
  Files,
  HardDrive,
  ArrowRight,
  Eye,
  Download,
  Plus,
} from 'lucide-react';
import type { Bucket, Folder, StoredFile } from '../types';
import { formatBytes, formatDateShort } from '../utils/formatters';
import { ChartsSection } from './ChartsSection';
import { FileTypeIcon } from './FileTypeBadge';
import { CloudVault3D } from './CloudVault3D';
import { Tilt3DCard } from './Tilt3DCard';

interface DashboardViewProps {
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
  isAdmin: boolean;
  onOpenBucket: (bucketId: string) => void;
  onOpenAllBuckets: () => void;
  onOpenCreateBucket: () => void;
  onPreviewFile: (file: StoredFile) => void;
  onDownloadFile: (file: StoredFile) => void;
}

export function DashboardView({
  buckets,
  folders,
  files,
  isAdmin,
  onOpenBucket,
  onOpenAllBuckets,
  onOpenCreateBucket,
  onPreviewFile,
  onDownloadFile,
}: DashboardViewProps) {
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);

  const statCards = [
    {
      label: 'Total Bucket Cloud',
      value: String(buckets.length),
      hint: 'Unit penyimpanan aktif',
      icon: Database,
      gradient: 'from-[#9333EA] to-[#C026D3]',
    },
    {
      label: 'Struktur Folder',
      value: String(folders.length),
      hint: 'Direktori tertata rapi',
      icon: FolderHeart,
      gradient: 'from-[#A855F7] to-[#EC4899]',
    },
    {
      label: 'Dokumen Tersimpan',
      value: String(files.length),
      hint: 'PDF, DOCX, XLSX & JPG',
      icon: Files,
      gradient: 'from-[#DB2777] to-[#F472B6]',
    },
    {
      label: 'Kapasitas Terpakai',
      value: formatBytes(totalBytes),
      hint: 'Dari kuota 100 MB',
      icon: HardDrive,
      gradient: 'from-[#C026D3] to-[#F472B6]',
    },
  ];

  const recentFiles = [...files]
    .sort((a, b) => new Date(b.uploadedAt).getTime() - new Date(a.uploadedAt).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-8">
      {/* Interactive 3D Cloud Vault Diorama */}
      <CloudVault3D buckets={buckets} files={files} onSelectBucket={onOpenBucket} />

      {/* Stat Cards Grid with 3D Tilt */}
      <section aria-label="Ringkasan Statistik Cloud" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-5">
        {statCards.map((stat) => {
          const Icon = stat.icon;
          return (
            <Tilt3DCard key={stat.label} maxTilt={7} className="rounded-3xl">
              <div className="silk-card rounded-3xl p-5 h-full">
                <div className="flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold text-[#9D174D]/85">{stat.label}</p>
                    <p className="mt-2 text-3xl font-bold tracking-tight text-[#4A154B] tabular-nums">
                      {stat.value}
                    </p>
                    <p className="mt-1.5 text-xs text-[#86198F]/85">{stat.hint}</p>
                  </div>
                  <div
                    className={`w-12 h-12 rounded-2xl bg-gradient-to-br ${stat.gradient} text-white flex items-center justify-center shadow-[0_8px_20px_rgba(236,72,153,0.28)] shrink-0`}
                  >
                    <Icon className="w-6 h-6" strokeWidth={1.9} />
                  </div>
                </div>
              </div>
            </Tilt3DCard>
          );
        })}
      </section>

      {/* Analytics Charts */}
      <ChartsSection buckets={buckets} files={files} onSelectBucket={onOpenBucket} />

      {/* Bucket Overview Strip with 3D Tilt Cards */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2
              className="text-xl font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Bucket Penyimpanan Aktif
            </h2>
            <p className="text-xs text-[#86198F]/85">
              Klik salah satu bucket untuk membuka folder dan mengelola dokumen
            </p>
          </div>
          <div className="flex items-center gap-2.5">
            <button
              type="button"
              onClick={onOpenAllBuckets}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#831843] silk-card-soft hover:bg-[#FBCFE8]/75 transition-colors whitespace-nowrap cursor-pointer"
            >
              <span>Lihat Semua</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
            {isAdmin && (
              <button
                type="button"
                onClick={onOpenCreateBucket}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.26)] transition-all whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Buat Bucket</span>
              </button>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
          {buckets.slice(0, 6).map((bucket) => {
            const bucketFolders = folders.filter((f) => f.bucketId === bucket.id);
            const bucketFiles = files.filter((f) => f.bucketId === bucket.id);
            const bucketBytes = bucketFiles.reduce((sum, f) => sum + f.size, 0);

            return (
              <Tilt3DCard key={bucket.id} maxTilt={6} className="rounded-3xl">
                <div
                  onClick={() => onOpenBucket(bucket.id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onOpenBucket(bucket.id);
                    }
                  }}
                  className="group silk-card rounded-3xl p-5 hover:border-[#EC4899]/60 transition-all duration-200 cursor-pointer flex flex-col justify-between h-full"
                >
                  <div className="flex items-start gap-3.5">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#9333EA] via-[#C026D3] to-[#EC4899] text-white flex items-center justify-center shadow-[0_8px_20px_rgba(236,72,153,0.28)] shrink-0">
                      <Database className="w-5 h-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-mono text-sm font-bold text-[#4A154B] group-hover:text-[#BE185D] truncate transition-colors">
                        {bucket.name}
                      </h3>
                      <p className="mt-1 text-xs text-[#701A75]/85 line-clamp-2 leading-relaxed">
                        {bucket.description}
                      </p>
                    </div>
                  </div>

                  <div className="mt-4 pt-3.5 border-t border-[#F472B6]/25 flex items-center justify-between text-xs">
                    <span className="text-[#86198F] tabular-nums">
                      {bucketFolders.length} folder · {bucketFiles.length} file · {formatBytes(bucketBytes)}
                    </span>
                    <span className="font-bold text-[#BE185D] group-hover:text-[#9333EA] inline-flex items-center gap-1 transition-colors whitespace-nowrap">
                      Buka <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              </Tilt3DCard>
            );
          })}
        </div>
      </section>

      {/* Recent Files Table */}
      <section className="silk-card rounded-3xl overflow-hidden">
        <div className="px-6 py-4 border-b border-[#F472B6]/25 flex items-center justify-between gap-4">
          <div>
            <h2
              className="text-lg font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Dokumen Terbaru Diunggah
            </h2>
            <p className="text-xs text-[#86198F]/80">
              Akses cepat untuk melihat pratinjau atau mengunduh berkas akademik
            </p>
          </div>
          <span className="text-xs font-bold text-[#BE185D] tabular-nums">
            {recentFiles.length} file terbaru
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-gradient-to-r from-[#FBCFE8]/65 to-[#E9D5FF]/65 border-b border-[#F472B6]/30 text-[11px] font-bold text-[#831843]">
                <th className="py-3.5 px-6">Nama Dokumen</th>
                <th className="py-3.5 px-4">Lokasi Bucket / Folder</th>
                <th className="py-3.5 px-4">Format</th>
                <th className="py-3.5 px-4 text-right">Ukuran</th>
                <th className="py-3.5 px-4 text-right">Tanggal</th>
                <th className="py-3.5 px-6 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#F472B6]/20 text-sm">
              {recentFiles.map((file) => {
                const folderName =
                  folders.find((fl) => fl.id === file.folderId)?.name ?? 'Root';
                return (
                  <tr
                    key={file.id}
                    className="hover:bg-[#FBCFE8]/35 transition-colors"
                  >
                    <td className="py-3.5 px-6">
                      <div className="flex items-center gap-3 min-w-[200px]">
                        <FileTypeIcon format={file.format} size="sm" />
                        <span className="font-semibold text-[#4A154B] truncate max-w-[260px]">
                          {file.name}
                        </span>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-[#701A75] whitespace-nowrap">
                      {file.bucketId} / {folderName}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-bold text-[#BE185D] whitespace-nowrap">
                      {file.format}
                    </td>
                    <td className="py-3.5 px-4 text-xs font-mono text-[#581C87] text-right tabular-nums whitespace-nowrap">
                      {formatBytes(file.size)}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#86198F] text-right tabular-nums whitespace-nowrap">
                      {formatDateShort(file.uploadedAt)}
                    </td>
                    <td className="py-3.5 px-6 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => onPreviewFile(file)}
                          title="Pratinjau Dokumen"
                          className="p-2 rounded-xl text-[#9333EA] hover:bg-[#E9D5FF]/70 transition-colors cursor-pointer"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onDownloadFile(file)}
                          title="Unduh Dokumen"
                          className="p-2 rounded-xl text-[#DB2777] hover:bg-[#FBCFE8]/70 transition-colors cursor-pointer"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
