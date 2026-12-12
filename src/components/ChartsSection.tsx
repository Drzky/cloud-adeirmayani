import { useState } from 'react';
import type { Bucket, FileFormat, StoredFile } from '../types';
import { formatBytes, getFormatVisual } from '../utils/formatters';

interface ChartsSectionProps {
  buckets: Bucket[];
  files: StoredFile[];
  onSelectBucket: (bucketId: string) => void;
}

const FORMAT_ORDER: FileFormat[] = ['PDF', 'DOCX', 'XLSX', 'JPG'];

export function ChartsSection({ buckets, files, onSelectBucket }: ChartsSectionProps) {
  const [barMetric, setBarMetric] = useState<'count' | 'size'>('count');
  const [hoveredBucketId, setHoveredBucketId] = useState<string | null>(null);
  const [hoveredFormat, setHoveredFormat] = useState<FileFormat | null>(null);

  const bucketStats = buckets.map((b) => {
    const bucketFiles = files.filter((f) => f.bucketId === b.id);
    const totalSize = bucketFiles.reduce((acc, f) => acc + f.size, 0);
    return {
      id: b.id,
      name: b.name,
      count: bucketFiles.length,
      size: totalSize,
    };
  });

  const maxVal = Math.max(
    1,
    ...bucketStats.map((s) => (barMetric === 'count' ? s.count : s.size))
  );

  const totalFiles = files.length || 1;
  const formatSlices = FORMAT_ORDER.map((fmt) => {
    const count = files.filter((f) => f.format === fmt).length;
    const visual = getFormatVisual(fmt);
    return {
      format: fmt,
      count,
      percent: Math.round((count / totalFiles) * 100),
      color: visual.chartColor,
    };
  });

  const radius = 58;
  const circumference = 2 * Math.PI * radius;
  let cumulativeOffset = 0;

  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
      {/* Left: Bar Chart Distribusi Bucket */}
      <section className="xl:col-span-7 silk-card rounded-3xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
          <div>
            <h2
              className="text-lg font-bold text-[#4A154B]"
              style={{ fontFamily: 'var(--font-display)' }}
            >
              Distribusi Data per Bucket
            </h2>
            <p className="text-xs text-[#86198F]/80">
              Perbandingan jumlah dokumen dan kapasitas penyimpanan
            </p>
          </div>

          <div className="inline-flex items-center p-1 rounded-2xl bg-[#FBCFE8]/55 border border-[#F472B6]/35">
            <button
              type="button"
              onClick={() => setBarMetric('count')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                barMetric === 'count'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-sm'
                  : 'text-[#831843] hover:bg-[#FCE7F3]'
              }`}
            >
              Jumlah File
            </button>
            <button
              type="button"
              onClick={() => setBarMetric('size')}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                barMetric === 'size'
                  ? 'bg-gradient-to-r from-[#9333EA] to-[#EC4899] text-white shadow-sm'
                  : 'text-[#831843] hover:bg-[#FCE7F3]'
              }`}
            >
              Kapasitas
            </button>
          </div>
        </div>

        {bucketStats.length === 0 ? (
          <div className="h-56 flex items-center justify-center text-sm text-[#86198F]">
            Belum ada bucket untuk ditampilkan.
          </div>
        ) : (
          <div className="space-y-3.5">
            {bucketStats.map((item) => {
              const rawVal = barMetric === 'count' ? item.count : item.size;
              const widthPct = rawVal === 0 ? 4 : Math.max(8, Math.round((rawVal / maxVal) * 100));
              const isHovered = hoveredBucketId === item.id;

              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectBucket(item.id)}
                  onMouseEnter={() => setHoveredBucketId(item.id)}
                  onMouseLeave={() => setHoveredBucketId(null)}
                  className="w-full text-left group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] rounded-2xl p-2 -mx-2 hover:bg-[#FCE7F3]/75 transition-colors cursor-pointer"
                >
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="font-mono font-semibold text-[#581C87] group-hover:text-[#BE185D] transition-colors">
                      {item.name}
                    </span>
                    <span className="font-mono font-bold text-[#9D174D] tabular-nums">
                      {barMetric === 'count' ? `${item.count} file` : formatBytes(item.size)}
                    </span>
                  </div>
                  <div className="h-3.5 w-full rounded-full bg-[#FBCFE8]/70 overflow-hidden p-0.5">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        isHovered
                          ? 'bg-gradient-to-r from-[#7E22CE] via-[#DB2777] to-[#F472B6]'
                          : 'bg-gradient-to-r from-[#9333EA] via-[#EC4899] to-[#F472B6]'
                      }`}
                      style={{ width: `${widthPct}%` }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Right: Donut Chart Komposisi Tipe File */}
      <section className="xl:col-span-5 silk-card rounded-3xl p-6 flex flex-col justify-between">
        <div className="mb-4">
          <h2
            className="text-lg font-bold text-[#4A154B]"
            style={{ fontFamily: 'var(--font-display)' }}
          >
            Komposisi Format Dokumen
          </h2>
          <p className="text-xs text-[#86198F]/80">
            Proporsi file PDF, DOCX, XLSX, dan JPG yang tersimpan
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center gap-6 my-auto">
          <div className="relative w-40 h-40 shrink-0 flex items-center justify-center">
            <svg viewBox="0 0 160 160" className="w-full h-full -rotate-90" aria-label="Grafik format dokumen">
              <circle
                cx="80"
                cy="80"
                r={radius}
                fill="none"
                stroke="#FBCFE8"
                strokeWidth="18"
              />
              {formatSlices.map((slice) => {
                const sliceLength = (slice.count / totalFiles) * circumference;
                const strokeDasharray = `${Math.max(0, sliceLength - 2)} ${circumference}`;
                const strokeDashoffset = -cumulativeOffset;
                cumulativeOffset += sliceLength;
                const isActive = hoveredFormat === slice.format;

                return (
                  <circle
                    key={slice.format}
                    cx="80"
                    cy="80"
                    r={radius}
                    fill="none"
                    stroke={slice.color}
                    strokeWidth={isActive ? 22 : 18}
                    strokeLinecap="round"
                    strokeDasharray={slice.count > 0 ? strokeDasharray : `0 ${circumference}`}
                    strokeDashoffset={strokeDashoffset}
                    className="transition-all duration-200 cursor-pointer"
                    onMouseEnter={() => setHoveredFormat(slice.format)}
                    onMouseLeave={() => setHoveredFormat(null)}
                  />
                );
              })}
            </svg>

            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none text-center">
              <span className="text-2xl font-bold text-[#4A154B] tabular-nums">
                {hoveredFormat
                  ? formatSlices.find((s) => s.format === hoveredFormat)?.count ?? 0
                  : files.length}
              </span>
              <span className="text-[11px] font-semibold text-[#9D174D]">
                {hoveredFormat ? `File ${hoveredFormat}` : 'Total File'}
              </span>
            </div>
          </div>

          <div className="flex-1 w-full space-y-2">
            {formatSlices.map((slice) => (
              <div
                key={slice.format}
                onMouseEnter={() => setHoveredFormat(slice.format)}
                onMouseLeave={() => setHoveredFormat(null)}
                className={`flex items-center justify-between px-3.5 py-2 rounded-2xl transition-colors cursor-default ${
                  hoveredFormat === slice.format
                    ? 'bg-[#FBCFE8]/70'
                    : 'bg-[#FCE7F3]/55 hover:bg-[#FBCFE8]/50'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: slice.color }}
                  />
                  <span className="text-xs font-bold text-[#4A154B]">{slice.format}</span>
                </div>
                <div className="flex items-center gap-2 text-xs tabular-nums">
                  <span className="font-bold text-[#9D174D]">{slice.count}</span>
                  <span className="text-[#86198F] w-9 text-right">{slice.percent}%</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
