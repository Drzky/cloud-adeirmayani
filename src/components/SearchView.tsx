import { useState, type ReactNode } from 'react';
import { Search, Eye, Download, FolderHeart, Database, X } from 'lucide-react';
import type { Bucket, FileFormat, Folder, StoredFile } from '../types';
import { formatBytes, formatDateTime, getFormatVisual } from '../utils/formatters';
import { FileTypeIcon } from './FileTypeBadge';

interface SearchViewProps {
  query: string;
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
  onQueryChange: (q: string) => void;
  onPreviewFile: (file: StoredFile) => void;
  onDownloadFile: (file: StoredFile) => void;
  onNavigateToFolder: (bucketId: string, folderId: string | null) => void;
}

const FORMATS: ('ALL' | FileFormat)[] = ['ALL', 'PDF', 'DOCX', 'XLSX', 'JPG'];

function highlightMatch(text: string, query: string): ReactNode {
  const trimmed = query.trim();
  if (!trimmed) return text;
  const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escaped})`, 'gi');
  const parts = text.split(regex);
  return parts.map((part, idx) =>
    part.toLowerCase() === trimmed.toLowerCase() ? (
      <mark
        key={idx}
        className="bg-gradient-to-r from-[#F9A8D4]/80 to-[#D8B4FE]/80 text-[#831843] font-bold px-1 rounded-md"
      >
        {part}
      </mark>
    ) : (
      part
    )
  );
}

export function SearchView({
  query,
  buckets,
  folders,
  files,
  onQueryChange,
  onPreviewFile,
  onDownloadFile,
  onNavigateToFolder,
}: SearchViewProps) {
  const [bucketFilter, setBucketFilter] = useState<string>('ALL');
  const [formatFilter, setFormatFilter] = useState<'ALL' | FileFormat>('ALL');

  const q = query.trim().toLowerCase();

  const results = files.filter((file) => {
    if (bucketFilter !== 'ALL' && file.bucketId !== bucketFilter) return false;
    if (formatFilter !== 'ALL' && file.format !== formatFilter) return false;
    if (!q) return true;

    const folderName = folders.find((f) => f.id === file.folderId)?.name ?? '';
    return (
      file.name.toLowerCase().includes(q) ||
      file.bucketId.toLowerCase().includes(q) ||
      folderName.toLowerCase().includes(q) ||
      file.format.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <div className="silk-card rounded-3xl p-5 sm:p-6 space-y-4">
        <div>
          <h2
            className="text-xl font-bold text-[#4A154B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Pencarian Global Dokumen Cloud
          </h2>
          <p className="text-xs sm:text-sm text-[#86198F]/85 mt-0.5">
            Temukan file akademik berdasarkan nama file, format dokumen, folder, atau nama bucket.
          </p>
        </div>

        <div className="flex flex-col md:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-5 h-5 text-[#DB2777] absolute left-4 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={query}
              onChange={(e) => onQueryChange(e.target.value)}
              placeholder="Ketik kata kunci pencarian (misal: Nilai, RPS, Modul, Mahasiswa, Akreditasi)..."
              className="w-full h-12 pl-12 pr-10 text-sm silk-input rounded-2xl focus:outline-none transition-all placeholder:text-[#9D174D]/55"
            />
            {query && (
              <button
                type="button"
                onClick={() => onQueryChange('')}
                aria-label="Hapus kata kunci"
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1.5 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8] cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          <select
            value={bucketFilter}
            onChange={(e) => setBucketFilter(e.target.value)}
            aria-label="Filter Bucket"
            className="h-12 px-4 text-sm font-semibold silk-input rounded-2xl focus:outline-none"
          >
            <option value="ALL">Semua Bucket ({buckets.length})</option>
            {buckets.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="inline-flex items-center p-1 rounded-2xl bg-[#FBCFE8]/55 border border-[#F472B6]/35">
            {FORMATS.map((fmt) => (
              <button
                key={fmt}
                type="button"
                onClick={() => setFormatFilter(fmt)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                  formatFilter === fmt
                    ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-xs'
                    : 'text-[#831843] hover:bg-[#FCE7F3]'
                }`}
              >
                {fmt === 'ALL' ? 'Semua Format' : fmt}
              </button>
            ))}
          </div>

          <span className="text-xs font-semibold text-[#86198F] tabular-nums">
            Ditemukan <span className="text-[#BE185D] font-bold">{results.length}</span> dokumen yang sesuai
          </span>
        </div>
      </div>

      {results.length === 0 ? (
        <div className="silk-card rounded-3xl p-12 text-center">
          <div className="w-12 h-12 mx-auto rounded-2xl bg-gradient-to-br from-[#FBCFE8] to-[#E9D5FF] text-[#BE185D] flex items-center justify-center mb-3">
            <Search className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-[#4A154B]">Tidak Ada Dokumen Ditemukan</h3>
          <p className="text-sm text-[#86198F] mt-1">
            Coba gunakan kata kunci lain atau ubah filter bucket dan format file.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {results.map((file) => {
            const folder = folders.find((f) => f.id === file.folderId);
            const formatVisual = getFormatVisual(file.format);

            return (
              <article
                key={file.id}
                className="silk-card rounded-3xl p-5 hover:border-[#EC4899]/65 hover:shadow-[0_14px_34px_rgba(236,72,153,0.14)] transition-all flex flex-col justify-between gap-4"
              >
                <div className="flex items-start gap-3.5">
                  <FileTypeIcon format={file.format} size="md" />
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-bold text-[#4A154B] break-all leading-snug">
                      {highlightMatch(file.name, query)}
                    </h3>
                    <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[#86198F]">
                      <span className="inline-flex items-center gap-1 font-mono text-[#7C3AED]">
                        <Database className="w-3 h-3" />
                        {highlightMatch(file.bucketId, query)}
                      </span>
                      <span aria-hidden="true">/</span>
                      <span className="font-mono text-[#BE185D]">
                        {highlightMatch(folder?.name ?? 'Root', query)}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-[#86198F] tabular-nums">
                      <span className={`font-bold ${formatVisual.textClass}`}>{file.format}</span>
                      {' · '}
                      {formatBytes(file.size)}
                      {' · '}
                      {formatDateTime(file.uploadedAt)}
                    </p>
                  </div>
                </div>

                <div className="pt-3 border-t border-[#F472B6]/25 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNavigateToFolder(file.bucketId, file.folderId)}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-[#9333EA] hover:text-[#EC4899] transition-colors cursor-pointer"
                  >
                    <FolderHeart className="w-3.5 h-3.5" />
                    <span>Buka di Folder</span>
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onPreviewFile(file)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-[#831843] bg-[#FBCFE8]/70 border border-[#F472B6]/40 hover:bg-[#FBCFE8] transition-colors cursor-pointer"
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>Pratinjau</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onDownloadFile(file)}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] transition-all cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Unduh</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
