import { useState, useEffect, type FormEvent } from 'react';
import {
  X,
  Database,
  FolderPlus,
  AlertTriangle,
  Download,
  Copy,
  Check,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import type { StoredFile } from '../types';
import { formatBytes, formatDateTime } from '../utils/formatters';
import { buildGeneratedFileBlob, getLocalFileBlob } from '../utils/localCloudFallback';
import { FileTypeIcon } from './FileTypeBadge';

interface CreateBucketModalProps {
  open: boolean;
  onClose: () => void;
  onSubmit: (data: { name: string; description: string; access: 'Publik' | 'Institusi' }) => Promise<void>;
}

export function CreateBucketModal({ open, onClose, onSubmit }: CreateBucketModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [access, setAccess] = useState<'Publik' | 'Institusi'>('Publik');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit({ name, description, access });
      setName('');
      setDescription('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat bucket.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A154B]/45 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl silk-card overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#FBCFE8]/75 to-[#E9D5FF]/75 border-b border-[#F472B6]/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center shadow-sm">
              <Database className="w-4 h-4" />
            </div>
            <h3
              className="text-base font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Buat Bucket Storage Baru
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8]/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-2xl bg-[#FBCFE8]/75 border border-[#F472B6]/50 text-xs font-semibold text-[#9D174D]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#831843] mb-1.5">
              Nama Bucket (huruf kecil &amp; tanda hubung)
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: bucket-penelitian"
              className="w-full h-11 px-3.5 text-sm font-mono silk-input rounded-2xl focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#831843] mb-1.5">
              Fungsi / Deskripsi Bucket
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="contoh: Penyimpanan dokumen penelitian dan jurnal"
              className="w-full h-11 px-3.5 text-sm silk-input rounded-2xl focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-[#831843] mb-1.5">
              Kebijakan Akses
            </label>
            <select
              value={access}
              onChange={(e) => setAccess(e.target.value as 'Publik' | 'Institusi')}
              className="w-full h-11 px-3.5 text-sm silk-input rounded-2xl focus:outline-none"
            >
              <option value="Publik">Publik (Dapat diakses tanpa login)</option>
              <option value="Institusi">Institusi (Khusus pengguna yang login)</option>
            </select>
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#831843] bg-[#FBCFE8]/65 hover:bg-[#FBCFE8] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.28)] transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Menyimpan...' : 'Buat Bucket'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface CreateFolderModalProps {
  open: boolean;
  bucketName: string;
  parentFolderName: string | null;
  onClose: () => void;
  onSubmit: (folderName: string) => Promise<void>;
}

export function CreateFolderModal({
  open,
  bucketName,
  parentFolderName,
  onClose,
  onSubmit,
}: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  if (!open) return null;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      await onSubmit(name);
      setName('');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat folder.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A154B]/45 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl silk-card overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#FBCFE8]/75 to-[#E9D5FF]/75 border-b border-[#F472B6]/30 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#9333EA] to-[#EC4899] text-white flex items-center justify-center shadow-sm">
              <FolderPlus className="w-4 h-4" />
            </div>
            <h3
              className="text-base font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Buat Folder Baru
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8]/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <p className="text-xs text-[#86198F]">
            Lokasi: <span className="font-mono font-bold text-[#9D174D]">{bucketName}{parentFolderName ? ` / ${parentFolderName}` : ''}</span>
          </p>

          {error && (
            <div className="p-3 rounded-2xl bg-[#FBCFE8]/75 border border-[#F472B6]/50 text-xs font-semibold text-[#9D174D]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-[#831843] mb-1.5">
              Nama Folder
            </label>
            <input
              type="text"
              required
              autoFocus
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="contoh: Data_Mahasiswa"
              className="w-full h-11 px-3.5 text-sm font-mono silk-input rounded-2xl focus:outline-none"
            />
          </div>

          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#831843] bg-[#FBCFE8]/65 hover:bg-[#FBCFE8] transition-colors cursor-pointer"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.28)] transition-all cursor-pointer disabled:opacity-60"
            >
              {submitting ? 'Membuat...' : 'Simpan Folder'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface ConfirmDeleteModalProps {
  open: boolean;
  title: string;
  description: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
}

export function ConfirmDeleteModal({
  open,
  title,
  description,
  onClose,
  onConfirm,
}: ConfirmDeleteModalProps) {
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const handleConfirm = async () => {
    setLoading(true);
    try {
      await onConfirm();
      onClose();
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A154B]/45 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-3xl silk-card overflow-hidden p-6 space-y-4">
        <div className="flex items-start gap-3.5">
          <div className="w-11 h-11 rounded-2xl bg-[#FBCFE8] text-[#BE185D] border border-[#F472B6]/50 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <h3
              className="text-base font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              {title}
            </h3>
            <p className="mt-1 text-sm text-[#701A75] leading-relaxed">{description}</p>
          </div>
        </div>

        <div className="pt-2 flex items-center justify-end gap-2.5">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 rounded-2xl text-xs font-semibold text-[#831843] bg-[#FBCFE8]/65 hover:bg-[#FBCFE8] transition-colors cursor-pointer"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={handleConfirm}
            className="px-5 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#BE185D] to-[#EC4899] hover:from-[#9D174D] hover:to-[#DB2777] transition-all cursor-pointer disabled:opacity-60"
          >
            {loading ? 'Menghapus...' : 'Ya, Hapus Permanen'}
          </button>
        </div>
      </div>
    </div>
  );
}

interface FilePreviewModalProps {
  file: StoredFile | null;
  folderName: string;
  onDownloadFile: (file: StoredFile) => void;
  onClose: () => void;
}

export function FilePreviewModal({
  file,
  folderName,
  onDownloadFile,
  onClose,
}: FilePreviewModalProps) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [loadingPreview, setLoadingPreview] = useState(false);

  const isImage = Boolean(file && (file.format === 'JPG' || file.mimeType.startsWith('image/')));
  const isPdf = Boolean(file && file.format === 'PDF');

  useEffect(() => {
    if (!file || (!isImage && !isPdf)) {
      setBlobUrl(null);
      return;
    }

    const cachedBlob = getLocalFileBlob(file.id);
    if (cachedBlob) {
      const localUrl = URL.createObjectURL(cachedBlob);
      setBlobUrl(localUrl);
      setLoadingPreview(false);
      return () => {
        URL.revokeObjectURL(localUrl);
      };
    }

    let active = true;
    let createdUrl: string | null = null;
    setLoadingPreview(true);

    fetch(`/api/files/${file.id}/content`)
      .then((res) => {
        const ct = res.headers.get('content-type') || '';
        if (!res.ok || ct.includes('text/html') || ct.includes('application/json')) return null;
        return res.blob();
      })
      .then((blob) => {
        if (!active) return;
        const resolvedBlob = blob ?? (isPdf ? buildGeneratedFileBlob(file) : null);
        if (!resolvedBlob) return;
        createdUrl = URL.createObjectURL(resolvedBlob);
        setBlobUrl(createdUrl);
      })
      .catch(() => {
        if (!active || !isPdf) return;
        createdUrl = URL.createObjectURL(buildGeneratedFileBlob(file));
        setBlobUrl(createdUrl);
      })
      .finally(() => {
        if (active) setLoadingPreview(false);
      });

    return () => {
      active = false;
      if (createdUrl) URL.revokeObjectURL(createdUrl);
    };
  }, [file, isImage, isPdf]);

  if (!file) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A154B]/50 backdrop-blur-sm">
      <div className="w-full max-w-3xl rounded-3xl silk-card overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 bg-gradient-to-r from-[#FBCFE8]/75 to-[#E9D5FF]/75 border-b border-[#F472B6]/30 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <FileTypeIcon format={file.format} size="sm" />
            <div className="min-w-0">
              <h3 className="text-sm sm:text-base font-bold text-[#4A154B] truncate">{file.name}</h3>
              <p className="text-xs text-[#86198F] truncate tabular-nums">
                {file.bucketId} / {folderName} · {formatBytes(file.size)} · {formatDateTime(file.uploadedAt)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => onDownloadFile(file)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] transition-all cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Unduh</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-2 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8]/60 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="p-6 overflow-y-auto flex-1 bg-gradient-to-br from-[#FCE7F3]/75 to-[#F3E8FF]/75">
          {isImage || isPdf ? (
            loadingPreview ? (
              <div className="h-[50vh] flex items-center justify-center text-sm font-semibold text-[#831843]">
                Memuat pratinjau dokumen...
              </div>
            ) : blobUrl && isImage ? (
              <div className="rounded-2xl overflow-hidden border border-[#F472B6]/35 bg-[#FDF2F8] flex items-center justify-center">
                <img
                  src={blobUrl}
                  alt={file.name}
                  referrerPolicy="no-referrer"
                  className="max-h-[60vh] w-auto object-contain"
                />
              </div>
            ) : blobUrl && isPdf ? (
              <iframe
                src={blobUrl}
                title={file.name}
                className="w-full h-[60vh] rounded-2xl border border-[#F472B6]/35 bg-[#FDF2F8]"
              />
            ) : (
              <div className="p-8 text-center text-sm text-[#9D174D]">
                Pratinjau gambar tidak tersedia di browser ini. Silakan klik tombol Unduh.
              </div>
            )
          ) : (
            <div className="silk-card-soft rounded-3xl p-8 text-center space-y-3">
              <div className="flex justify-center">
                <FileTypeIcon format={file.format} size="lg" />
              </div>
              <h4 className="text-base font-bold text-[#4A154B]">{file.name}</h4>
              <p className="text-sm text-[#701A75] max-w-md mx-auto">
                Berkas format <span className="font-semibold text-[#9D174D]">{file.format}</span> tersimpan aman di{' '}
                <span className="font-mono text-[#7C3AED]">{file.bucketId}/{folderName}</span>. Klik tombol Unduh untuk membuka dokumen lengkapnya.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => onDownloadFile(file)}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] transition-all shadow-[0_6px_18px_rgba(236,72,153,0.26)] cursor-pointer"
                >
                  <Download className="w-4 h-4" />
                  <span>Unduh Dokumen ({formatBytes(file.size)})</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

interface FirebaseDomainModalProps {
  open: boolean;
  hostname: string;
  projectId: string;
  onClose: () => void;
  onRetry: () => void;
}

export function FirebaseDomainModal({
  open,
  hostname,
  projectId,
  onClose,
  onRetry,
}: FirebaseDomainModalProps) {
  const [copied, setCopied] = useState(false);

  if (!open) return null;

  const authSettingsUrl = `https://console.firebase.google.com/project/${projectId}/authentication/settings`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(hostname);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      // Fallback ignored
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#4A154B]/50 backdrop-blur-sm">
      <div className="w-full max-w-lg rounded-3xl silk-card overflow-hidden">
        <div className="px-6 py-4 bg-gradient-to-r from-[#FBCFE8]/75 to-[#E9D5FF]/75 border-b border-[#F472B6]/30 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#EC4899] to-[#9333EA] text-white flex items-center justify-center shadow-xs">
              <ShieldAlert className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#4A154B]">Otorisasi Domain Hosting Firebase</h3>
              <p className="text-xs text-[#86198F]">Langkah 1x agar login Google & sync otomatis di domain ini</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl text-[#9D174D] hover:bg-[#FBCFE8]/60 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm text-[#4A154B]">
          <p className="text-xs leading-relaxed text-[#701A75]">
            Pembacaan data publik Firestore sudah terhubung otomatis. Namun untuk{' '}
            <span className="font-bold text-[#9D174D]">sinkronisasi tulis & akun Google</span> di alamat hosting baru,
            Firebase mewajibkan domain di bawah ini ditambahkan ke daftar{' '}
            <span className="font-semibold">Authorized Domains</span>:
          </p>

          <div className="p-3.5 rounded-2xl border border-[#F472B6]/45 bg-[#FDF2F8]/90 flex items-center justify-between gap-3">
            <span className="font-mono text-xs font-bold text-[#831843] break-all">{hostname}</span>
            <button
              type="button"
              onClick={handleCopy}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#EC4899] to-[#9333EA] text-white text-xs font-bold cursor-pointer hover:brightness-105"
            >
              {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Tersalin' : 'Salin'}</span>
            </button>
          </div>

          <ol className="text-xs text-[#701A75] space-y-1.5 list-decimal list-inside">
            <li>Buka pengaturan Autentikasi Firebase lewat tombol di bawah.</li>
            <li>Pilih tab <span className="font-semibold text-[#4A154B]">Settings → Authorized domains → Add domain</span>.</li>
            <li>Tempel domain di atas lalu simpan, kemudian tekan <span className="font-semibold text-[#4A154B]">Coba Hubungkan Lagi</span>.</li>
          </ol>

          <div className="pt-2 flex flex-wrap items-center justify-end gap-2.5">
            <a
              href={authSettingsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-[#F472B6]/45 bg-[#FCE7F3] hover:bg-[#FBCFE8] text-xs font-bold text-[#831843] transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              <span>Buka Firebase Console</span>
            </a>
            <button
              type="button"
              onClick={() => {
                onClose();
                onRetry();
              }}
              className="px-4 py-2.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-[#9333EA] to-[#EC4899] hover:from-[#7E22CE] hover:to-[#DB2777] shadow-[0_6px_18px_rgba(236,72,153,0.28)] cursor-pointer"
            >
              Coba Hubungkan Lagi
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
