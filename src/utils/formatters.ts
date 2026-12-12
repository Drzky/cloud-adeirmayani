import type { FileFormat } from '../types';

export function formatBytes(bytes: number): string {
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const k = 1024;
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  const value = bytes / Math.pow(k, i);
  return `${value >= 10 || i === 0 ? value.toFixed(0) : value.toFixed(1)} ${units[i]}`;
}

export function formatDateShort(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function formatDateTime(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '-';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatRelativeTime(isoString: string): string {
  const diffMs = Date.now() - new Date(isoString).getTime();
  const minutes = Math.floor(diffMs / 60000);
  if (minutes < 1) return 'Baru saja';
  if (minutes < 60) return `${minutes} mnt lalu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} jam lalu`;
  const days = Math.floor(hours / 24);
  return `${days} hari lalu`;
}

export interface FormatVisualConfig {
  label: string;
  bgClass: string;
  textClass: string;
  borderClass: string;
  chartColor: string;
}

export function getFormatVisual(format: FileFormat): FormatVisualConfig {
  switch (format) {
    case 'PDF':
      return {
        label: 'PDF',
        bgClass: 'bg-gradient-to-br from-[#FBCFE8] to-[#F9A8D4]/75',
        textClass: 'text-[#9D174D]',
        borderClass: 'border-[#F472B6]/50',
        chartColor: '#EC4899',
      };
    case 'DOCX':
      return {
        label: 'DOCX',
        bgClass: 'bg-gradient-to-br from-[#E9D5FF] to-[#D8B4FE]/75',
        textClass: 'text-[#6B21A8]',
        borderClass: 'border-[#C084FC]/55',
        chartColor: '#9333EA',
      };
    case 'XLSX':
      return {
        label: 'XLSX',
        bgClass: 'bg-gradient-to-br from-[#F5D0FE] to-[#F0ABFC]/75',
        textClass: 'text-[#86198F]',
        borderClass: 'border-[#E879F9]/50',
        chartColor: '#D946EF',
      };
    case 'JPG':
      return {
        label: 'JPG',
        bgClass: 'bg-gradient-to-br from-[#FCE7F3] to-[#F5D0FE]/85',
        textClass: 'text-[#BE185D]',
        borderClass: 'border-[#F472B6]/45',
        chartColor: '#F472B6',
      };
    default:
      return {
        label: 'FILE',
        bgClass: 'bg-gradient-to-br from-[#EDE9FE] to-[#FBCFE8]/70',
        textClass: 'text-[#5B21B6]',
        borderClass: 'border-[#C4B5FD]/50',
        chartColor: '#A855F7',
      };
  }
}
