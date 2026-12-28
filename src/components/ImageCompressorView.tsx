import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Download, Loader2, Play, Trash2 } from 'lucide-react';
import { APP_CONFIG } from '../config/env';
import {
  compressImageClientSide,
  readImageDimensions,
} from '../services/imageCompressor';
import { compressImageServerSide } from '../services/serverCompressor';
import type {
  BackendHealth,
  CompressionSettings,
  ImageItem,
  ToastVariant,
} from '../types';
import { downloadFilesAsZip, triggerBlobDownload } from '../utils/download';
import { createId, formatBytes } from '../utils/format';
import {
  IMAGE_ACCEPT_ATTR,
  detectImageMime,
  validateImageFile,
} from '../utils/validation';
import { CompareModal } from './CompareModal';
import { DropZone } from './DropZone';
import { ImageQueueItem } from './ImageQueueItem';
import { ImageSettingsPanel } from './ImageSettingsPanel';
import { StatsSummaryBar } from './StatsSummaryBar';

interface ImageCompressorViewProps {
  settings: CompressionSettings;
  backendHealth: BackendHealth;
  onSettingsChange: (next: CompressionSettings) => void;
  onRecheckBackend: () => void;
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function ImageCompressorView({
  settings,
  backendHealth,
  onSettingsChange,
  onRecheckBackend,
  onNotify,
}: ImageCompressorViewProps) {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [compareItemId, setCompareItemId] = useState<string | null>(null);
  const itemsRef = useRef<ImageItem[]>([]);
  itemsRef.current = items;

  // Clean up object URLs on unmount only
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.originalUrl);
        if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
      }
    };
  }, []);

  const handleFilesSelected = useCallback(
    async (files: File[]) => {
      const remainingSlots = APP_CONFIG.maxBatchFiles - itemsRef.current.length;
      if (remainingSlots <= 0) {
        onNotify(
          'warning',
          'Batch limit reached',
          `Maximum ${APP_CONFIG.maxBatchFiles} images at a time. Clear some items first.`
        );
        return;
      }

      const toProcess = files.slice(0, remainingSlots);
      if (files.length > remainingSlots) {
        onNotify(
          'warning',
          'Some files were skipped',
          `Added ${remainingSlots} of ${files.length} files (limit: ${APP_CONFIG.maxBatchFiles}).`
        );
      }

      const newItems: ImageItem[] = [];
      const errors: string[] = [];

      for (const file of toProcess) {
        const validation = validateImageFile(file, backendHealth.available);
        if (!validation.valid) {
          errors.push(validation.reason ?? `Skipped "${file.name}".`);
          continue;
        }

        const originalUrl = URL.createObjectURL(file);
        newItems.push({
          id: createId(),
          file,
          name: file.name,
          originalSize: file.size,
          originalType: validation.detectedMime ?? detectImageMime(file),
          originalUrl,
          originalWidth: null,
          originalHeight: null,
          status: 'pending',
        });
      }

      if (errors.length > 0) {
        onNotify(
          'error',
          `${errors.length} file${errors.length > 1 ? 's' : ''} rejected`,
          errors.slice(0, 2).join(' ')
        );
      }

      if (newItems.length === 0) return;

      setItems((prev) => [...prev, ...newItems]);

      // Resolve natural dimensions asynchronously without blocking UI
      for (const item of newItems) {
        readImageDimensions(item.file).then((dims) => {
          if (!dims) return;
          setItems((prev) =>
            prev.map((current) =>
              current.id === item.id
                ? {
                    ...current,
                    originalWidth: dims.width,
                    originalHeight: dims.height,
                  }
                : current
            )
          );
        });
      }
    },
    [backendHealth.available, onNotify]
  );

  const compressOne = useCallback(
    async (item: ImageItem, activeSettings: CompressionSettings): Promise<boolean> => {
      const useServer =
        activeSettings.engine === 'server' && backendHealth.available;

      setItems((prev) =>
        prev.map((current) =>
          current.id === item.id
            ? {
                ...current,
                status: 'processing',
                progressText: useServer
                  ? 'Optimizing on Pillow server...'
                  : 'Compressing in browser...',
                error: undefined,
              }
            : current
        )
      );

      // Yield briefly so React paints the active processing status
      await new Promise((resolve) => window.setTimeout(resolve, 16));

      try {
        const result = useServer
          ? await compressImageServerSide(item.file, activeSettings)
          : await compressImageClientSide(item.file, activeSettings);

        const nextUrl = URL.createObjectURL(result.blob);

        setItems((prev) =>
          prev.map((current) => {
            if (current.id !== item.id) return current;
            if (current.compressedUrl) URL.revokeObjectURL(current.compressedUrl);
            return {
              ...current,
              status: 'done',
              progressText: undefined,
              error: undefined,
              compressedBlob: result.blob,
              compressedUrl: nextUrl,
              compressedSize: result.blob.size,
              compressedType: result.type,
              compressedName: result.filename,
              compressedWidth: result.width || current.originalWidth || undefined,
              compressedHeight: result.height || current.originalHeight || undefined,
              keptOriginal: result.keptOriginal,
              engineUsed: result.engineUsed,
              processingMs: result.processingMs,
            };
          })
        );
        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : 'Unexpected compression error.';
        setItems((prev) =>
          prev.map((current) =>
            current.id === item.id
              ? {
                  ...current,
                  status: 'error',
                  progressText: undefined,
                  error: message,
                }
              : current
          )
        );
        return false;
      }
    },
    [backendHealth.available]
  );

  const handleCompressAll = useCallback(async () => {
    const queue = itemsRef.current;
    if (queue.length === 0 || isProcessing) return;

    setIsProcessing(true);
    let successCount = 0;
    let failCount = 0;

    for (const item of queue) {
      // Skip items removed while batch was running
      if (!itemsRef.current.some((current) => current.id === item.id)) continue;
      const ok = await compressOne(item, settings);
      if (ok) successCount += 1;
      else failCount += 1;
    }

    setIsProcessing(false);

    if (failCount === 0 && successCount > 0) {
      onNotify(
        'success',
        `Compressed ${successCount} image${successCount > 1 ? 's' : ''}`,
        'Review before/after previews or download individually / as ZIP.'
      );
    } else if (failCount > 0) {
      onNotify(
        'warning',
        `Finished with ${failCount} error${failCount > 1 ? 's' : ''}`,
        `${successCount} succeeded.`
      );
    }
  }, [compressOne, isProcessing, onNotify, settings]);

  const handleRetryOne = useCallback(
    async (item: ImageItem) => {
      if (isProcessing) return;
      setIsProcessing(true);
      await compressOne(item, settings);
      setIsProcessing(false);
    },
    [compressOne, isProcessing, settings]
  );

  const handleDownloadOne = useCallback((item: ImageItem) => {
    if (!item.compressedBlob) return;
    triggerBlobDownload(item.compressedBlob, item.compressedName ?? item.name);
  }, []);

  const handleDownloadAllZip = useCallback(async () => {
    const completed = itemsRef.current.filter(
      (item): item is ImageItem & { compressedBlob: Blob } =>
        item.status === 'done' && Boolean(item.compressedBlob)
    );
    if (completed.length === 0) return;

    setIsZipping(true);
    try {
      const files = completed.map((item) => ({
        blob: item.compressedBlob,
        filename: item.compressedName ?? item.name,
      }));
      const result = await downloadFilesAsZip(files, 'compressify-images.zip');
      onNotify(
        'success',
        'ZIP download ready',
        `${completed.length} image${completed.length > 1 ? 's' : ''} bundled (${formatBytes(
          result.size
        )}).`
      );
    } catch (err) {
      onNotify(
        'error',
        'Could not create ZIP',
        err instanceof Error ? err.message : 'Unexpected error.'
      );
    } finally {
      setIsZipping(false);
    }
  }, [onNotify]);

  const handleRemove = useCallback((id: string) => {
    setCompareItemId((prev) => (prev === id ? null : prev));
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.originalUrl);
        if (target.compressedUrl) URL.revokeObjectURL(target.compressedUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    setCompareItemId(null);
    for (const item of itemsRef.current) {
      URL.revokeObjectURL(item.originalUrl);
      if (item.compressedUrl) URL.revokeObjectURL(item.compressedUrl);
    }
    setItems([]);
  }, []);

  const stats = useMemo(() => {
    const completed = items.filter(
      (item) => item.status === 'done' && item.compressedSize !== undefined
    );
    const originalBytes =
      completed.length > 0
        ? completed.reduce((acc, item) => acc + item.originalSize, 0)
        : items.reduce((acc, item) => acc + item.originalSize, 0);
    const compressedBytes = completed.reduce(
      (acc, item) => acc + (item.compressedSize ?? 0),
      0
    );
    return {
      totalFiles: items.length,
      completedFiles: completed.length,
      originalBytes,
      compressedBytes,
      hasCompleted: completed.length > 0,
      hasPending: items.some((item) => item.status === 'pending'),
    };
  }, [items]);

  const compareItem = useMemo(
    () => items.find((item) => item.id === compareItemId) ?? null,
    [compareItemId, items]
  );

  return (
    <section className="space-y-6">
      {/* Page Heading */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
          Image Compressor
        </h1>
        <p className="text-sm text-neutral-500">
          Compress, resize, and convert JPG, PNG, WebP, GIF, BMP, and AVIF images directly in your browser.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_1fr] lg:items-start">
        {/* Left Settings Sidebar */}
        <ImageSettingsPanel
          settings={settings}
          backendHealth={backendHealth}
          disabled={isProcessing}
          onChange={onSettingsChange}
          onRecheckBackend={onRecheckBackend}
        />

        {/* Right Main Column */}
        <div className="min-w-0 space-y-4">
          <DropZone
            title={
              items.length > 0
                ? 'Add more images'
                : 'Drop images here or click to browse'
            }
            subtitle="Supports JPG, PNG, WebP, GIF, BMP, and AVIF"
            hint={`Up to ${APP_CONFIG.maxBatchFiles} files · Max ${APP_CONFIG.maxImageSizeMb} MB each${
              backendHealth.available ? ' · TIFF & ICO supported in Pillow mode' : ''
            }`}
            accept={IMAGE_ACCEPT_ATTR}
            multiple
            compact={items.length > 0}
            disabled={isProcessing}
            onFilesSelected={handleFilesSelected}
          />

          {items.length > 0 && (
            <>
              <StatsSummaryBar
                totalFiles={stats.totalFiles}
                completedFiles={stats.completedFiles}
                originalBytes={stats.originalBytes}
                compressedBytes={stats.compressedBytes}
              />

              {/* Action Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    disabled={isProcessing || items.length === 0}
                    onClick={handleCompressAll}
                    className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                  >
                    {isProcessing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Compressing...
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        {stats.hasCompleted && !stats.hasPending
                          ? `Re-compress all (${items.length})`
                          : `Compress all (${items.length})`}
                      </>
                    )}
                  </button>

                  {stats.hasCompleted && (
                    <button
                      type="button"
                      disabled={isZipping || isProcessing}
                      onClick={handleDownloadAllZip}
                      className="inline-flex items-center gap-2 rounded-lg border border-neutral-200 bg-white px-4 py-2 text-sm font-medium text-neutral-800 hover:bg-neutral-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                    >
                      {isZipping ? (
                        <>
                          <Loader2 className="h-4 w-4 animate-spin" />
                          Creating ZIP...
                        </>
                      ) : (
                        <>
                          <Download className="h-4 w-4" />
                          Download all as ZIP
                        </>
                      )}
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  disabled={isProcessing}
                  onClick={handleClearAll}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear all
                </button>
              </div>

              {/* File Queue */}
              <div className="space-y-2.5">
                {items.map((item) => (
                  <ImageQueueItem
                    key={item.id}
                    item={item}
                    busy={isProcessing}
                    onCompare={(target) => setCompareItemId(target.id)}
                    onDownload={handleDownloadOne}
                    onRetry={handleRetryOne}
                    onRemove={handleRemove}
                  />
                ))}
              </div>
            </>
          )}
        </div>
      </div>

      {compareItem && (
        <CompareModal
          item={compareItem}
          onClose={() => setCompareItemId(null)}
          onDownload={handleDownloadOne}
        />
      )}
    </section>
  );
}
