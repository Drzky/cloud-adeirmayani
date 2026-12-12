import { FileText, FileSpreadsheet, Image as ImageIcon, FileType } from 'lucide-react';
import type { FileFormat } from '../types';
import { getFormatVisual } from '../utils/formatters';

interface FileTypeBadgeProps {
  format: FileFormat;
  size?: 'sm' | 'md' | 'lg';
}

export function FileTypeIcon({ format, size = 'md' }: FileTypeBadgeProps) {
  const visual = getFormatVisual(format);
  const boxSize =
    size === 'lg' ? 'w-12 h-12 rounded-2xl' : size === 'sm' ? 'w-8 h-8 rounded-lg' : 'w-10 h-10 rounded-xl';
  const iconSize = size === 'lg' ? 'w-6 h-6' : size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';

  const Icon =
    format === 'PDF'
      ? FileText
      : format === 'DOCX'
      ? FileType
      : format === 'XLSX'
      ? FileSpreadsheet
      : format === 'JPG'
      ? ImageIcon
      : FileText;

  return (
    <div
      className={`${boxSize} ${visual.bgClass} ${visual.textClass} border ${visual.borderClass} flex items-center justify-center shrink-0`}
    >
      <Icon className={iconSize} strokeWidth={1.9} />
    </div>
  );
}
