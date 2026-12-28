import { useEffect, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Columns2, Download, MoveHorizontal, X } from 'lucide-react';
import type { ImageItem } from '../types';
import {
  calculateSavingsPercent,
  formatBytes,
  formatSavingsLabel,
  formatShortMime,
} from '../utils/format';

interface CompareModalProps {
  item: ImageItem;
  onClose: () => void;
  onDownload: (item: ImageItem) => void;
}

type ViewMode = 'slider' | 'side-by-side';

export function CompareModal({ item, onClose, onDownload }: CompareModalProps) {
  const [viewMode, setViewMode] = useState<ViewMode>('slider');
  const [position, setPosition] = useState(50);
  const [showGrid, setShowGrid] = useState(true);
  const containerRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const compressedUrl = item.compressedUrl ?? item.originalUrl;
  const compressedSize = item.compressedSize ?? item.originalSize;
  const savingsPct = calculateSavingsPercent(item.originalSize, compressedSize);
  const isSaved = savingsPct > 0.05;

  const updatePositionFromClientX = (clientX: number) => {
    const rect = containerRef.current?.getBoundingClientRect();
    if (!rect || rect.width <= 0) return;
    const pct = ((clientX - rect.left) / rect.width) * 100;
    setPosition(Math.max(0, Math.min(100, pct)));
  };

  const handlePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    draggingRef.current = true;
    e.currentTarget.setPointerCapture(e.pointerId);
    updatePositionFromClientX(e.clientX);
  };

  const handlePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!draggingRef.current) return;
    updatePositionFromClientX(e.clientX);
  };

  const handlePointerUp = () => {
    draggingRef.current = false;
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Before and after preview for ${item.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center bg-neutral-900/50 p-3 sm:p-6"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-neutral-200 bg-white shadow-xl">
        {/* Top Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-neutral-200 px-4 py-3 sm:px-5">
          <div className="min-w-0">
            <h3 className="truncate text-sm font-semibold text-neutral-900">{item.name}</h3>
            <p className="mt-0.5 text-xs text-neutral-500 tabular-nums">
              {formatShortMime(item.originalType, item.name)} {formatBytes(item.originalSize)}
              {item.originalWidth && item.originalHeight
                ? ` (${item.originalWidth}×${item.originalHeight})`
                : ''}
              {'  →  '}
              {formatShortMime(item.compressedType ?? item.originalType, item.compressedName)}{' '}
              {formatBytes(compressedSize)}
              {item.compressedWidth && item.compressedHeight
                ? ` (${item.compressedWidth}×${item.compressedHeight})`
                : ''}
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Mode Toggle */}
            <div className="inline-flex rounded-lg border border-neutral-200 bg-neutral-50 p-0.5">
              <button
                type="button"
                onClick={() => setViewMode('slider')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'slider'
                    ? 'bg-white text-neutral-900 border border-neutral-200'
                    : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
                }`}
              >
                <MoveHorizontal className="h-3.5 w-3.5" />
                Slider
              </button>
              <button
                type="button"
                onClick={() => setViewMode('side-by-side')}
                className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1 text-xs font-medium cursor-pointer ${
                  viewMode === 'side-by-side'
                    ? 'bg-white text-neutral-900 border border-neutral-200'
                    : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
                }`}
              >
                <Columns2 className="h-3.5 w-3.5" />
                Side by side
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              aria-label="Close preview"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-neutral-200 text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Comparison Viewport */}
        <div className="flex-1 overflow-auto bg-neutral-100 p-4 sm:p-6">
          {viewMode === 'slider' ? (
            <div className="flex flex-col items-center">
              <div
                ref={containerRef}
                onPointerDown={handlePointerDown}
                onPointerMove={handlePointerMove}
                onPointerUp={handlePointerUp}
                onPointerCancel={handlePointerUp}
                className={`relative mx-auto inline-block max-w-full select-none overflow-hidden rounded-lg border border-neutral-300 touch-none cursor-ew-resize ${
                  showGrid ? 'checkerboard' : 'bg-white'
                }`}
              >
                {/* After (compressed) — base layer */}
                <img
                  src={compressedUrl}
                  alt="Compressed preview"
                  draggable={false}
                  className="block max-h-[60vh] max-w-full w-auto h-auto object-contain"
                />

                {/* Before (original) — clipped overlay */}
                <img
                  src={item.originalUrl}
                  alt="Original preview"
                  draggable={false}
                  style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
                  className="pointer-events-none absolute inset-0 h-full w-full object-contain"
                />

                {/* Divider line & handle */}
                <div
                  style={{ left: `${position}%` }}
                  className="pointer-events-none absolute inset-y-0 w-px bg-white shadow-[0_0_0_1px_rgba(0,0,0,0.35)]"
                >
                  <div className="absolute left-1/2 top-1/2 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border border-neutral-300 bg-white text-neutral-800 shadow-sm">
                    <MoveHorizontal className="h-4 w-4" />
                  </div>
                </div>

                {/* Corner Labels */}
                <span className="pointer-events-none absolute left-2.5 top-2.5 rounded bg-neutral-900/80 px-2 py-0.5 text-[11px] font-medium text-white">
                  Original · {formatBytes(item.originalSize)}
                </span>
                <span className="pointer-events-none absolute right-2.5 top-2.5 rounded bg-neutral-900/80 px-2 py-0.5 text-[11px] font-medium text-white">
                  Compressed · {formatBytes(compressedSize)}
                </span>
              </div>

              <div className="mt-3 flex w-full max-w-md items-center gap-3">
                <span className="text-xs text-neutral-500">Original</span>
                <input
                  type="range"
                  min={0}
                  max={100}
                  value={Math.round(position)}
                  aria-label="Comparison slider position"
                  onChange={(e) => setPosition(Number(e.target.value))}
                  className="clean-range flex-1"
                />
                <span className="text-xs text-neutral-500">Compressed</span>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white">
                <div className="flex items-center justify-between border-b border-neutral-100 px-3 py-2 text-xs">
                  <span className="font-semibold text-neutral-900">Original</span>
                  <span className="tabular-nums text-neutral-500">
                    {formatBytes(item.originalSize)}
                    {item.originalWidth && item.originalHeight
                      ? ` · ${item.originalWidth}×${item.originalHeight}`
                      : ''}
                  </span>
                </div>
                <div
                  className={`flex min-h-[240px] flex-1 items-center justify-center p-3 ${
                    showGrid ? 'checkerboard' : 'bg-white'
                  }`}
                >
                  <img
                    src={item.originalUrl}
                    alt="Original"
                    className="max-h-[52vh] max-w-full object-contain"
                  />
                </div>
              </div>

              <div className="flex flex-col overflow-hidden rounded-lg border border-neutral-200 bg-white">
                <div className="flex items-center justify-between border-b border-neutral-100 px-3 py-2 text-xs">
                  <span className="font-semibold text-neutral-900">Compressed</span>
                  <span className="tabular-nums text-neutral-500">
                    {formatBytes(compressedSize)}
                    {item.compressedWidth && item.compressedHeight
                      ? ` · ${item.compressedWidth}×${item.compressedHeight}`
                      : ''}
                  </span>
                </div>
                <div
                  className={`flex min-h-[240px] flex-1 items-center justify-center p-3 ${
                    showGrid ? 'checkerboard' : 'bg-white'
                  }`}
                >
                  <img
                    src={compressedUrl}
                    alt="Compressed"
                    className="max-h-[52vh] max-w-full object-contain"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-neutral-200 bg-white px-4 py-3 sm:px-5">
          <div className="flex flex-wrap items-center gap-4">
            <label className="inline-flex items-center gap-2 text-xs text-neutral-600 cursor-pointer">
              <input
                type="checkbox"
                checked={showGrid}
                onChange={(e) => setShowGrid(e.target.checked)}
                className="h-3.5 w-3.5 rounded border-neutral-300 accent-neutral-900 cursor-pointer"
              />
              Transparency grid
            </label>

            <span
              className={`text-xs font-semibold tabular-nums ${
                isSaved
                  ? 'text-emerald-700'
                  : savingsPct < -0.05
                  ? 'text-amber-700'
                  : 'text-neutral-600'
              }`}
            >
              {isSaved
                ? `Saved ${formatSavingsLabel(item.originalSize, compressedSize)} (${formatBytes(
                    item.originalSize - compressedSize
                  )})`
                : `Size change: ${formatSavingsLabel(item.originalSize, compressedSize)}`}
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-neutral-200 bg-white px-3.5 py-1.5 text-sm font-medium text-neutral-700 hover:bg-neutral-50 cursor-pointer"
            >
              Close
            </button>
            <button
              type="button"
              onClick={() => onDownload(item)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-neutral-900 px-3.5 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 cursor-pointer"
            >
              <Download className="h-4 w-4" />
              Download
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
