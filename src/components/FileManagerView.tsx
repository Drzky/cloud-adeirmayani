import { useState, useRef, type DragEvent } from 'react';
import {
  ChevronRight,
  Database,
  FolderHeart,
  FolderPlus,
  UploadCloud,
  Trash2,
  Eye,
  Download,
  FileUp,
  Search,
} from 'lucide-react';
import type { Bucket, FileFormat, Folder, StoredFile } from '../types';
import { formatBytes, formatDateTime, getFormatVisual } from '../utils/formatters';
import { FileTypeIcon } from './FileTypeBadge';

interface FileManagerViewProps {
  buckets: Bucket[];
  folders: Folder[];
  files: StoredFile[];
  selectedBucketId: string | null;
  selectedFolderId: string | null;
  uploading: boolean;
  isAdmin: boolean;
  onSelectBucket: (bucketId: string) => void;
  onSelectFolder: (folderId: string | null) => void;
  onOpenCreateFolder: () => void;
  onDeleteBucket: (bucket: Bucket) => void;
  onDeleteFolder: (folder: Folder) => void;
  onUploadFiles: (files: FileList, bucketId: string, folderId: string | null) => void;
  onPreviewFile: (file: StoredFile) => void;
  onDownloadFile: (file: StoredFile) => void;
  onDeleteFile: (file: StoredFile) => void;
}

const FORMAT_FILTERS: ('ALL' | FileFormat)[] = ['ALL', 'PDF', 'DOCX', 'XLSX', 'JPG'];

export function FileManagerView({
  buckets,
  folders,
  files,
  selectedBucketId,
  selectedFolderId,
  uploading,
  isAdmin,
  onSelectBucket,
  onSelectFolder,
  onOpenCreateFolder,
  onDeleteBucket,
  onDeleteFolder,
  onUploadFiles,
  onPreviewFile,
  onDownloadFile,
  onDeleteFile,
}: FileManagerViewProps) {
  const [isDragging, setIsDragging] = useState(false);
  const [formatFilter, setFormatFilter] = useState<'ALL' | FileFormat>('ALL');
  const [localFilter, setLocalFilter] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const activeBucket = buckets.find((b) => b.id === selectedBucketId) ?? buckets[0] ?? null;

  if (!activeBucket) {
    return (
      <div className="silk-card rounded-3xl p-12 text-center">
        <p className="text-base font-bold text-[#4A154B]">Tidak ada bucket yang dipilih</p>
        <p className="text-sm text-[#86198F] mt-1">Silakan pilih atau buat bucket terlebih dahulu.</p>
      </div>
    );
  }

  const folderChain: Folder[] = [];
  let cursorId = selectedFolderId;
  while (cursorId) {
    const found = folders.find((f) => f.id === cursorId && f.bucketId === activeBucket.id);
    if (!found) break;
    folderChain.unshift(found);
    cursorId = found.parentId;
  }

  const currentFolder = folderChain.length > 0 ? folderChain[folderChain.length - 1] : null;
  const currentParentId = currentFolder ? currentFolder.id : null;

  const childFolders = folders.filter(
    (f) => f.bucketId === activeBucket.id && f.parentId === currentParentId
  );

  const filesInCurrentScope = files.filter((f) => {
    if (f.bucketId !== activeBucket.id) return false;
    if (currentParentId !== null) return f.folderId === currentParentId;
    return true;
  });

  const filteredFiles = filesInCurrentScope.filter((f) => {
    const matchesFormat = formatFilter === 'ALL' || f.format === formatFilter;
    const matchesQuery =
      !localFilter.trim() || f.name.toLowerCase().includes(localFilter.trim().toLowerCase());
    return matchesFormat && matchesQuery;
  });

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onUploadFiles(e.dataTransfer.files, activeBucket.id, currentParentId);
    }
  };

  return (
    <div className="space-y-6">
      {/* Bucket Switcher Strip & Actions */}
      <div className="silk-card rounded-3xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 overflow-x-auto pb-1">
            {buckets.map((b) => {
              const active = b.id === activeBucket.id;
              return (
                <button
                  key={b.id}
                  type="button"
                  onClick={() => {
                    onSelectBucket(b.id);
                    onSelectFolder(null);
                  }}
                  className={`inline-flex items-center gap-2 px-4 py-2 rounded-2xl text-xs font-mono font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-[0_6px_16px_rgba(236,72,153,0.26)]'
                      : 'bg-[#FCE7F3]/85 text-[#831843] border border-[#F472B6]/35 hover:bg-[#FBCFE8]/85'
                  }`}
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>{b.name}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onOpenCreateFolder}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-[#831843] bg-[#FCE7F3] border border-[#F472B6]/40 hover:bg-[#FBCFE8] transition-colors whitespace-nowrap cursor-pointer"
            >
              <FolderPlus className="w-4 h-4 text-[#BE185D]" />
              <span>Folder Baru</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              disabled={uploading}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.26)] transition-all whitespace-nowrap cursor-pointer disabled:opacity-60"
            >
              <UploadCloud className="w-4 h-4" />
              <span>{uploading ? 'Mengunggah...' : 'Unggah File'}</span>
            </button>

            {isAdmin && (
              <button
                type="button"
                onClick={() => onDeleteBucket(activeBucket)}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-2xl text-xs font-semibold text-[#9D174D] bg-[#FBCFE8]/65 border border-[#F472B6]/45 hover:bg-[#F9A8D4]/55 transition-colors whitespace-nowrap cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Hapus Bucket</span>
              </button>
            )}
          </div>
        </div>

        {/* Breadcrumb Path */}
        <nav aria-label="Lokasi folder" className="flex flex-wrap items-center gap-1.5 text-xs pt-2.5 border-t border-[#F472B6]/25">
          <button
            type="button"
            onClick={() => onSelectFolder(null)}
            className={`font-mono font-semibold px-2.5 py-1 rounded-xl transition-colors cursor-pointer ${
              currentFolder === null
                ? 'bg-[#FBCFE8]/85 text-[#831843]'
                : 'text-[#86198F] hover:text-[#BE185D] hover:bg-[#FCE7F3]'
            }`}
          >
            {activeBucket.name}
          </button>

          {folderChain.map((fld, idx) => {
            const isLast = idx === folderChain.length - 1;
            return (
              <div key={fld.id} className="flex items-center gap-1.5">
                <ChevronRight className="w-3.5 h-3.5 text-[#EC4899]" />
                <button
                  type="button"
                  onClick={() => onSelectFolder(fld.id)}
                  className={`font-mono font-semibold px-2.5 py-1 rounded-xl transition-colors cursor-pointer ${
                    isLast
                      ? 'bg-gradient-to-r from-[#FBCFE8] to-[#E9D5FF] text-[#831843]'
                      : 'text-[#86198F] hover:text-[#BE185D] hover:bg-[#FCE7F3]'
                  }`}
                >
                  {fld.name}
                </button>
              </div>
            );
          })}

          <span className="ml-auto text-[11px] text-[#86198F]/85 hidden sm:inline">
            {activeBucket.description}
          </span>
        </nav>
      </div>

      {/* Drag & Drop Upload Zone */}
      <div
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={() => fileInputRef.current?.click()}
        role="button"
        tabIndex={0}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            fileInputRef.current?.click();
          }
        }}
        className={`group rounded-3xl border-2 border-dashed p-6 sm:p-8 text-center transition-all duration-200 cursor-pointer ${
          isDragging
            ? 'border-[#EC4899] bg-gradient-to-br from-[#FBCFE8]/85 to-[#E9D5FF]/85 scale-[1.005] shadow-[0_14px_34px_rgba(236,72,153,0.18)]'
            : 'border-[#F472B6]/70 bg-gradient-to-br from-[#FCE7F3]/85 via-[#FAE8FF]/80 to-[#F3E8FF]/85 hover:from-[#FBCFE8]/70 hover:to-[#E9D5FF]/80 hover:border-[#EC4899]'
        }`}
      >
        <input
          ref={fileInputRef}
          type="file"
          multiple
          accept=".pdf,.doc,.docx,.xls,.xlsx,.csv,.jpg,.jpeg,.png"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onUploadFiles(e.target.files, activeBucket.id, currentParentId);
              e.target.value = '';
            }
          }}
          className="hidden"
        />

        <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#9333EA] via-[#D946EF] to-[#EC4899] text-white flex items-center justify-center shadow-[0_8px_22px_rgba(236,72,153,0.28)] group-hover:-translate-y-0.5 transition-transform">
          <FileUp className="w-7 h-7" />
        </div>

        <h3
          className="mt-3.5 text-base sm:text-lg font-bold text-[#4A154B]"
          style={{ fontFamily: 'var(--font-display)' }}
        >
          {uploading
            ? 'Sedang mengunggah berkas ke cloud...'
            : isDragging
            ? 'Lepaskan berkas untuk langsung mengunggah'
            : `Seret & lepas file ke sini untuk mengunggah ke ${
                currentFolder ? `${activeBucket.name}/${currentFolder.name}` : activeBucket.name
              }`}
        </h3>
        <p className="mt-1 text-xs text-[#86198F]">
          Mendukung format <span className="font-bold text-[#BE185D]">PDF, DOCX, XLSX, JPG</span> · Klik area ini atau gunakan tombol Unggah File
        </p>
      </div>

      {/* Folders Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h3
            className="text-base font-bold text-[#4A154B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Struktur Folder ({childFolders.length})
          </h3>
          {currentFolder && (
            <button
              type="button"
              onClick={() => onSelectFolder(currentFolder.parentId)}
              className="text-xs font-bold text-[#BE185D] hover:text-[#9333EA] transition-colors cursor-pointer"
            >
              Kembali ke atas
            </button>
          )}
        </div>

        {childFolders.length === 0 ? (
          <div className="silk-card rounded-2xl px-5 py-4 text-xs text-[#86198F] flex items-center justify-between">
            <span>
              {currentFolder
                ? `Belum ada subfolder di dalam "${currentFolder.name}".`
                : 'Belum ada folder di bucket ini.'}
            </span>
            <button
              type="button"
              onClick={onOpenCreateFolder}
              className="font-bold text-[#BE185D] hover:text-[#9333EA] transition-colors cursor-pointer"
            >
              + Buat Folder
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {childFolders.map((folder) => {
              const count = files.filter((f) => f.folderId === folder.id).length;
              return (
                <div
                  key={folder.id}
                  className="group silk-card rounded-2xl p-4 hover:shadow-[0_12px_28px_rgba(219,39,119,0.13)] hover:border-[#EC4899]/55 transition-all flex items-center justify-between gap-3"
                >
                  <button
                    type="button"
                    onClick={() => onSelectFolder(folder.id)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
                  >
                    <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#FBCFE8] to-[#E9D5FF] text-[#BE185D] group-hover:from-[#9333EA] group-hover:to-[#EC4899] group-hover:text-white flex items-center justify-center transition-all shrink-0">
                      <FolderHeart className="w-5 h-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="font-mono text-xs font-bold text-[#4A154B] group-hover:text-[#BE185D] truncate">
                        {folder.name}
                      </p>
                      <p className="text-[11px] text-[#86198F] tabular-nums">{count} file</p>
                    </div>
                  </button>

                  {isAdmin && (
                    <button
                      type="button"
                      onClick={() => onDeleteFolder(folder)}
                      title={`Hapus folder ${folder.name}`}
                      className="p-1.5 rounded-xl text-[#9D174D]/65 hover:text-[#BE185D] hover:bg-[#FBCFE8]/75 transition-colors shrink-0 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* File Manager Table */}
      <section className="silk-card rounded-3xl overflow-hidden">
        <div className="p-4 sm:px-6 border-b border-[#F472B6]/25 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <h3
              className="text-lg font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Daftar Berkas {currentFolder ? `di ${currentFolder.name}` : `di ${activeBucket.name}`}
            </h3>
            <p className="text-xs text-[#86198F] tabular-nums">
              Menampilkan {filteredFiles.length} dari {filesInCurrentScope.length} dokumen
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-[#DB2777] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={localFilter}
                onChange={(e) => setLocalFilter(e.target.value)}
                placeholder="Filter nama file..."
                className="h-9 pl-8 pr-3 text-xs silk-input rounded-xl focus:outline-none placeholder:text-[#9D174D]/55"
              />
            </div>

            <div className="inline-flex items-center p-1 rounded-2xl bg-[#FBCFE8]/55 border border-[#F472B6]/35">
              {FORMAT_FILTERS.map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => setFormatFilter(fmt)}
                  className={`px-2.5 py-1 rounded-xl text-[11px] font-semibold transition-all whitespace-nowrap cursor-pointer ${
                    formatFilter === fmt
                      ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-xs'
                      : 'text-[#831843] hover:bg-[#FCE7F3]'
                  }`}
                >
                  {fmt === 'ALL' ? 'Semua' : fmt}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredFiles.length === 0 ? (
          <div className="p-10 text-center">
            <p className="text-sm font-bold text-[#831843]">
              {filesInCurrentScope.length === 0
                ? 'Folder ini masih kosong.'
                : 'Tidak ada file yang cocok dengan filter.'}
            </p>
            <p className="text-xs text-[#86198F] mt-1">
              Unggah dokumen PDF, DOCX, XLSX, atau JPG melalui area unggah di atas.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-gradient-to-r from-[#FBCFE8]/65 to-[#E9D5FF]/65 border-b border-[#F472B6]/30 text-[11px] font-bold text-[#831843]">
                  <th className="py-3.5 px-6">Nama File</th>
                  <th className="py-3.5 px-4">Folder</th>
                  <th className="py-3.5 px-4">Tipe</th>
                  <th className="py-3.5 px-4 text-right">Ukuran</th>
                  <th className="py-3.5 px-4 text-right">Waktu Unggah</th>
                  <th className="py-3.5 px-6 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F472B6]/20 text-sm">
                {filteredFiles.map((file) => {
                  const folderObj = folders.find((fl) => fl.id === file.folderId);
                  const formatVisual = getFormatVisual(file.format);

                  return (
                    <tr key={file.id} className="hover:bg-[#FBCFE8]/35 transition-colors">
                      <td className="py-3.5 px-6">
                        <div className="flex items-center gap-3 min-w-[220px]">
                          <FileTypeIcon format={file.format} size="sm" />
                          <button
                            type="button"
                            onClick={() => onPreviewFile(file)}
                            className="font-semibold text-[#4A154B] hover:text-[#BE185D] text-left truncate max-w-[280px] transition-colors cursor-pointer"
                          >
                            {file.name}
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#701A75] whitespace-nowrap">
                        {folderObj ? folderObj.name : 'Root'}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <span className={`text-xs font-bold ${formatVisual.textClass}`}>
                          {file.format}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-xs font-mono text-[#581C87] text-right tabular-nums whitespace-nowrap">
                        {formatBytes(file.size)}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#86198F] text-right tabular-nums whitespace-nowrap">
                        {formatDateTime(file.uploadedAt)}
                      </td>
                      <td className="py-3.5 px-6 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onPreviewFile(file)}
                            title="Pratinjau"
                            className="p-2 rounded-xl text-[#9333EA] hover:bg-[#E9D5FF]/70 transition-colors cursor-pointer"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDownloadFile(file)}
                            title="Unduh"
                            className="p-2 rounded-xl text-[#DB2777] hover:bg-[#FBCFE8]/70 transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" />
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onDeleteFile(file)}
                              title="Hapus"
                              className="p-2 rounded-xl text-[#9D174D]/65 hover:text-[#BE185D] hover:bg-[#FBCFE8]/70 transition-colors cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
