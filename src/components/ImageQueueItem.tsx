import {
  AlertCircle,
  Check,
  Columns2,
  Download,
  Loader2,
  RotateCw,
  Trash2,
} from 'lucide-react';
import type { ImageItem } from '../types';
import {
  calculateSavingsPercent,
  formatBytes,
  formatDuration,
  formatSavingsLabel,
  formatShortMime,
} from '../utils/format';

interface ImageQueueItemProps {
  item: ImageItem;
  busy: boolean;
  onCompare: (item: ImageItem) => void;
  onDownload: (item: ImageItem) => void;
  onRetry: (item: ImageItem) => void;
  onRemove: (id: string) => void;
}

export function ImageQueueItem({
  item,
  busy,
  onCompare,
  onDownload,
  onRetry,
  onRemove,
}: ImageQueueItemProps) {
  const hasResult = item.status === 'done' && item.compressedSize !== undefined;
  const savingsPct = hasResult
    ? calculateSavingsPercent(item.originalSize, item.compressedSize!)
    : 0;
  const savedMore = savingsPct > 0.05;
  const gotLarger = savingsPct < -0.05;

  const originalBadge = formatShortMime(item.originalType, item.name);
  const compressedBadge =
    item.compressedType ? formatShortMime(item.compressedType, item.compressedName) : null;

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-neutral-200 bg-white p-3.5 sm:flex-row sm:items-center sm:gap-4">
      {/* Thumbnail */}
      <button
        type="button"
        onClick={() => hasResult && onCompare(item)}
        disabled={!hasResult}
        title={hasResult ? 'Open before/after preview' : item.name}
        className={`checkerboard relative h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-neutral-200 ${
          hasResult ? 'cursor-pointer hover:border-neutral-400' : 'cursor-default'
        }`}
      >
        <img
          src={item.compressedUrl ?? item.originalUrl}
          alt={item.name}
          className="h-full w-full object-cover"
          loading="lazy"
        />
      </button>

      {/* File Details */}
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
          <p className="truncate text-sm font-medium text-neutral-900" title={item.name}>
            {item.name}
          </p>
          <span className="inline-flex items-center rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
            {originalBadge}
            {compressedBadge && compressedBadge !== originalBadge && (
              <> → {compressedBadge}</>
            )}
          </span>
          {item.keptOriginal && (
            <span className="inline-flex items-center rounded bg-neutral-100 px-1.5 py-0.5 text-[10px] font-medium text-neutral-600">
              Kept original
            </span>
          )}
        </div>

        {/* Dimensions & Size Row */}
        <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-neutral-500 tabular-nums">
          <span>
            {formatBytes(item.originalSize)}
            {item.originalWidth && item.originalHeight && (
              <span className="text-neutral-400">
                {' '}
                ({item.originalWidth}×{item.originalHeight})
              </span>
            )}
          </span>

          {hasResult && (
            <>
              <span className="text-neutral-300">→</span>
              <span className="font-medium text-neutral-900">
                {formatBytes(item.compressedSize!)}
                {item.compressedWidth && item.compressedHeight && (
                  <span className="font-normal text-neutral-400">
                    {' '}
                    ({item.compressedWidth}×{item.compressedHeight})
                  </span>
                )}
              </span>

              <span
                className={`inline-flex items-center rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                  savedMore
                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200/70'
                    : gotLarger
                    ? 'bg-amber-50 text-amber-700 border border-amber-200/70'
                    : 'bg-neutral-100 text-neutral-600'
                }`}
              >
                {formatSavingsLabel(item.originalSize, item.compressedSize!)}
              </span>

              {item.processingMs !== undefined && (
                <span className="text-neutral-400">
                  {formatDuration(item.processingMs)}
                </span>
              )}
            </>
          )}
        </div>

        {/* Status Feedback */}
        {item.status === 'processing' && (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-neutral-600">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-neutral-500" />
            <span>{item.progressText ?? 'Compressing...'}</span>
          </div>
        )}

        {item.status === 'error' && (
          <div className="mt-1.5 flex items-center gap-1.5 text-xs text-red-600">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate" title={item.error}>
              {item.error ?? 'Failed to compress image.'}
            </span>
          </div>
        )}

        {item.status === 'pending' && (
          <p className="mt-1.5 text-xs text-neutral-400">Ready to compress</p>
        )}

        {item.status === 'done' && !item.error && (
          <p className="mt-1 flex items-center gap-1 text-[11px] text-neutral-400">
            <Check className="h-3 w-3 text-emerald-600" />
            <span>
              Processed with {item.engineUsed === 'server' ? 'Pillow server' : 'browser engine'}
            </span>
          </p>
        )}
      </div>

      {/* Actions */}
      <div className="flex shrink-0 items-center justify-end gap-1.5 pt-2 border-t border-neutral-100 sm:border-t-0 sm:pt-0">
        {hasResult && (
          <>
            <button
              type="button"
              onClick={() => onCompare(item)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
              title="Compare before and after"
            >
              <Columns2 className="h-3.5 w-3.5" />
              <span className="hidden md:inline">Compare</span>
            </button>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-neutral-800 cursor-pointer"
              title="Download compressed image"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </>
        )}

        {item.status === 'error' && (
          <button
            type="button"
            disabled={busy}
            onClick={() => onRetry(item)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-xs font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            <RotateCw className="h-3.5 w-3.5" />
            Retry
          </button>
        )}

        <button
          type="button"
          disabled={item.status === 'processing'}
          onClick={() => onRemove(item.id)}
          aria-label={`Remove ${item.name}`}
          title="Remove from queue"
          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-transparent text-neutral-400 hover:border-neutral-200 hover:bg-neutral-50 hover:text-neutral-700 disabled:opacity-40 cursor-pointer"
        >
          <Trash2 className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
