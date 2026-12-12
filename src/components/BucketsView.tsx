import { Database, FolderHeart, Trash2, Plus, ArrowRight, Globe, Lock } from 'lucide-react';
import type { Bucket, Folder, StoredFile } from '../types';
import { formatBytes, formatDateShort } from '../utils/formatters';
import { Tilt3DCard } from './Tilt3DCard';

interface BucketsViewProps {
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
  isAdmin: boolean;
  onOpenBucket: (bucketId: string) => void;
  onCreateBucket: () => void;
  onDeleteBucket: (bucket: Bucket) => void;
}

export function BucketsView({
  buckets,
  folders,
  files,
  isAdmin,
  onOpenBucket,
  onCreateBucket,
  onDeleteBucket,
}: BucketsViewProps) {
  return (
    <div className="space-y-6">
      {/* Action Header */}
      <div className="silk-card rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2
            className="text-xl font-bold text-[#4A154B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Koleksi Cloud Bucket Storage
          </h2>
          <p className="text-xs sm:text-sm text-[#86198F]/85 mt-0.5">
            {isAdmin
              ? 'Kelola bucket penyimpanan data akademik, buat bucket baru, atau buka folder dokumen di dalamnya.'
              : 'Lihat daftar bucket penyimpanan data akademik dan buka folder untuk mengunggah atau mengunduh dokumen.'}
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={onCreateBucket}
            className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold text-white bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_8px_22px_rgba(236,72,153,0.28)] transition-all whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Buat Bucket Baru</span>
          </button>
        )}
      </div>

      {/* Buckets Grid with 3D Tilt */}
      {buckets.length === 0 ? (
        <div className="silk-card rounded-3xl border-dashed border-2 border-[#F472B6] p-12 text-center">
          <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center mb-4">
            <Database className="w-7 h-7" />
          </div>
          <h3 className="text-base font-bold text-[#4A154B]">Belum Ada Bucket Storage</h3>
          <p className="text-sm text-[#86198F] mt-1 max-w-md mx-auto">
            Hubungi Administrator untuk membuat bucket penyimpanan pertama Anda.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
          {buckets.map((bucket) => {
            const bucketFolders = folders.filter((f) => f.bucketId === bucket.id);
            const bucketFiles = files.filter((f) => f.bucketId === bucket.id);
            const totalSize = bucketFiles.reduce((sum, f) => sum + f.size, 0);

            return (
              <Tilt3DCard key={bucket.id} maxTilt={6} className="rounded-3xl">
                <article className="group silk-card rounded-3xl p-6 hover:border-[#EC4899]/60 transition-all duration-200 flex flex-col justify-between h-full">
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="w-13 h-13 rounded-2xl bg-gradient-to-br from-[#9333EA] via-[#D946EF] to-[#EC4899] text-white flex items-center justify-center shadow-[0_8px_22px_rgba(236,72,153,0.30)] shrink-0">
                        <Database className="w-6 h-6" />
                      </div>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => onDeleteBucket(bucket)}
                          title={`Hapus ${bucket.name}`}
                          aria-label={`Hapus ${bucket.name}`}
                          className="p-2 rounded-xl text-[#9D174D]/70 hover:text-[#BE185D] hover:bg-[#FBCFE8]/75 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <h3 className="mt-4 font-mono text-base font-bold text-[#4A154B] group-hover:text-[#BE185D] transition-colors truncate">
                      {bucket.name}
                    </h3>
                    <p className="mt-1.5 text-sm text-[#701A75]/85 leading-relaxed min-h-[40px]">
                      {bucket.description}
                    </p>

                    <div className="mt-4 pt-3.5 border-t border-[#F472B6]/25 space-y-2 text-xs text-[#86198F]">
                      <div className="flex items-center justify-between">
                        <span>Akses &amp; Region</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-[#831843]">
                          {bucket.access === 'Publik' ? (
                            <Globe className="w-3.5 h-3.5 text-[#DB2777]" />
                          ) : (
                            <Lock className="w-3.5 h-3.5 text-[#9333EA]" />
                          )}
                          {bucket.access} · {bucket.region.split(' ')[0]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Isi Penyimpanan</span>
                        <span className="font-bold text-[#4A154B] tabular-nums">
                          {bucketFolders.length} folder · {bucketFiles.length} file · {formatBytes(totalSize)}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span>Dibuat Pada</span>
                        <span className="tabular-nums">{formatDateShort(bucket.createdAt)}</span>
                      </div>
                    </div>
                  </div>

                  <div className="mt-5 pt-4 border-t border-[#F472B6]/25 flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => onOpenBucket(bucket.id)}
                      className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] via-[#C026D3] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.26)] transition-all whitespace-nowrap cursor-pointer"
                    >
                      <FolderHeart className="w-4 h-4" />
                      <span>Buka Bucket</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </article>
              </Tilt3DCard>
            );
          })}
        </div>
      )}
    </div>
  );
}
