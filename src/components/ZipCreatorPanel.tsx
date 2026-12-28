import { useMemo, useRef, useState } from 'react';
import type { ChangeEvent } from 'react';
import {
  Archive,
  Download,
  File as FileIcon,
  FolderPlus,
  Loader2,
  Trash2,
} from 'lucide-react';
import { APP_CONFIG } from '../config/env';
import { createZipArchive } from '../services/zipService';
import type { CreatedZipResult, ToastVariant, ZipSourceFile } from '../types';
import { triggerBlobDownload } from '../utils/download';
import {
  createId,
  formatBytes,
  formatDuration,
  formatSavingsLabel,
} from '../utils/format';
import { DropZone } from './DropZone';

interface ZipCreatorPanelProps {
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

const LEVEL_LABELS: Record<number, string> = {
  0: 'Store (no compression)',
  1: 'Fastest',
  2: 'Fast',
  3: 'Fast',
  4: 'Balanced',
  5: 'Balanced',
  6: 'Recommended (default)',
  7: 'Better',
  8: 'High',
  9: 'Maximum compression',
};

export function ZipCreatorPanel({ onNotify }: ZipCreatorPanelProps) {
  const [files, setFiles] = useState<ZipSourceFile[]>([]);
  const [archiveName, setArchiveName] = useState('compressify-archive');
  const [compressionLevel, setCompressionLevel] = useState(6);
  const [isCreating, setIsCreating] = useState(false);
  const [progress, setProgress] = useState(0);
  const [progressFile, setProgressFile] = useState('');
  const [result, setResult] = useState<CreatedZipResult | null>(null);
  const folderInputRef = useRef<HTMLInputElement>(null);

  const appendFiles = (incoming: File[]) => {
    const valid: ZipSourceFile[] = [];
    const rejected: string[] = [];

    for (const file of incoming) {
      if (file.size === 0 && !file.name) continue;
      if (file.size > APP_CONFIG.maxArchiveSizeBytes) {
        rejected.push(file.name);
        continue;
      }
      const relativePath =
        (file as File & { webkitRelativePath?: string }).webkitRelativePath ||
        file.name;
      valid.push({
        id: createId(),
        file,
        path: relativePath,
        size: file.size,
        type: file.type || 'application/octet-stream',
        lastModified: file.lastModified || Date.now(),
      });
    }

    if (rejected.length > 0) {
      onNotify(
        'warning',
        `Skipped ${rejected.length} large file${rejected.length > 1 ? 's' : ''}`,
        `Files must be under ${APP_CONFIG.maxArchiveSizeMb} MB each.`
      );
    }

    if (valid.length > 0) {
      setResult(null);
      setFiles((prev) => [...prev, ...valid]);
    }
  };

  const handleFolderPick = (e: ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    if (selected.length > 0) appendFiles(selected);
    e.target.value = '';
  };

  const handleRemove = (id: string) => {
    setResult(null);
    setFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const handleClear = () => {
    setResult(null);
    setProgress(0);
    setProgressFile('');
    setFiles([]);
  };

  const totalSize = useMemo(
    () => files.reduce((sum, item) => sum + item.size, 0),
    [files]
  );

  const handleCreateZip = async () => {
    if (files.length === 0 || isCreating) return;
    setIsCreating(true);
    setProgress(0);
    setProgressFile('');
    setResult(null);

    try {
      const created = await createZipArchive(files, {
        archiveName,
        compressionLevel,
        onProgress: (pct, current) => {
          setProgress(pct);
          setProgressFile(current);
        },
      });
      setResult(created);
      triggerBlobDownload(created.blob, created.filename);
      onNotify(
        'success',
        'ZIP archive created',
        `${created.filename} (${formatBytes(created.compressedSize)}) downloaded.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Failed to create ZIP',
        err instanceof Error ? err.message : 'Unexpected error.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[310px_1fr] lg:items-start">
      {/* Settings Sidebar */}
      <aside className="rounded-xl border border-neutral-200 bg-white p-5 space-y-5">
        <div className="pb-4 border-b border-neutral-100">
          <h2 className="text-sm font-semibold text-neutral-900">Archive settings</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Creates standard DEFLATE .zip archives locally
          </p>
        </div>

        <div>
          <label htmlFor="zip-name" className="block text-xs font-medium text-neutral-700">
            Archive filename
          </label>
          <div className="mt-1.5 flex items-center rounded-lg border border-neutral-200 bg-white focus-within:border-neutral-400">
            <input
              id="zip-name"
              type="text"
              disabled={isCreating}
              value={archiveName}
              onChange={(e) => setArchiveName(e.target.value)}
              placeholder="archive"
              className="w-full bg-transparent px-3 py-2 text-sm text-neutral-900 focus:outline-none disabled:opacity-50"
            />
            <span className="pr-3 text-xs font-medium text-neutral-400">.zip</span>
          </div>
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="zip-level" className="text-xs font-medium text-neutral-700">
              Compression level
            </label>
            <span className="text-xs font-semibold tabular-nums text-neutral-900">
              {compressionLevel} / 9
            </span>
          </div>
          <input
            id="zip-level"
            type="range"
            min={0}
            max={9}
            step={1}
            disabled={isCreating}
            value={compressionLevel}
            onChange={(e) => setCompressionLevel(Number(e.target.value))}
            className="clean-range mt-2.5 w-full"
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            {LEVEL_LABELS[compressionLevel] ?? 'Balanced'}
          </p>
        </div>

        <div className="pt-2 border-t border-neutral-100">
          <input
            ref={folderInputRef}
            type="file"
            multiple
            onChange={handleFolderPick}
            className="hidden"
            {...({ webkitdirectory: '', directory: '' } as Record<string, string>)}
          />
          <button
            type="button"
            disabled={isCreating}
            onClick={() => folderInputRef.current?.click()}
            className="flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-700 hover:bg-neutral-50 disabled:opacity-50 cursor-pointer"
          >
            <FolderPlus className="h-4 w-4" />
            Add entire folder
          </button>
          <p className="mt-1.5 text-[11px] text-neutral-400">
            Folder structure is preserved inside the ZIP.
          </p>
        </div>
      </aside>

      {/* Main Content */}
      <div className="min-w-0 space-y-4">
        <DropZone
          title={
            files.length > 0 ? 'Add more files to archive' : 'Drop files here or click to browse'
          }
          subtitle="Any file type supported — documents, images, code, media"
          hint={`All files are zipped directly in your browser`}
          multiple
          compact={files.length > 0}
          disabled={isCreating}
          onFilesSelected={appendFiles}
        />

        {files.length > 0 && (
          <>
            {/* Actions Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-neutral-200 bg-white px-4 py-3">
              <div className="text-sm text-neutral-700 tabular-nums">
                <span className="font-semibold text-neutral-900">{files.length}</span>{' '}
                file{files.length !== 1 ? 's' : ''} ·{' '}
                <span className="font-medium text-neutral-900">{formatBytes(totalSize)}</span>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={handleClear}
                  className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium text-neutral-500 hover:bg-neutral-100 hover:text-neutral-800 disabled:opacity-50 cursor-pointer"
                >
                  <Trash2 className="h-4 w-4" />
                  Clear
                </button>
                <button
                  type="button"
                  disabled={isCreating}
                  onClick={handleCreateZip}
                  className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-4 py-1.5 text-sm font-medium text-white hover:bg-neutral-800 disabled:opacity-60 cursor-pointer"
                >
                  {isCreating ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creating ({progress}%)...
                    </>
                  ) : (
                    <>
                      <Archive className="h-4 w-4" />
                      Create &amp; download ZIP
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Live Progress Bar */}
            {isCreating && (
              <div className="rounded-xl border border-neutral-200 bg-white p-4">
                <div className="flex items-center justify-between text-xs text-neutral-600">
                  <span className="truncate pr-4">
                    {progressFile ? `Compressing ${progressFile}` : 'Packing archive...'}
                  </span>
                  <span className="font-semibold tabular-nums">{progress}%</span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-100">
                  <div
                    className="h-full bg-neutral-900 transition-[width] duration-150"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              </div>
            )}

            {/* Result Summary */}
            {result && !isCreating && (
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-neutral-900">{result.filename}</p>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs tabular-nums text-neutral-600">
                    <span>Original: {formatBytes(result.originalTotalSize)}</span>
                    <span>→</span>
                    <span className="font-semibold text-neutral-900">
                      ZIP: {formatBytes(result.compressedSize)}
                    </span>
                    <span
                      className={`font-semibold ${
                        result.compressedSize < result.originalTotalSize
                          ? 'text-emerald-700'
                          : 'text-amber-700'
                      }`}
                    >
                      {formatSavingsLabel(result.originalTotalSize, result.compressedSize)}
                    </span>
                    <span className="text-neutral-400">
                      {formatDuration(result.durationMs)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => triggerBlobDownload(result.blob, result.filename)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-medium text-neutral-900 hover:bg-emerald-50 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  Download again
                </button>
              </div>
            )}

            {/* File List */}
            <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
              <div className="border-b border-neutral-100 bg-neutral-50 px-4 py-2 text-xs font-medium text-neutral-500 flex justify-between">
                <span>File path</span>
                <span className="pr-8">Size</span>
              </div>
              <ul className="max-h-[420px] divide-y divide-neutral-100 overflow-y-auto">
                {files.map((item) => (
                  <li
                    key={item.id}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-neutral-50/70"
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <FileIcon className="h-4 w-4 shrink-0 text-neutral-400" />
                      <span className="truncate text-neutral-800" title={item.path}>
                        {item.path}
                      </span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3">
                      <span className="text-xs tabular-nums text-neutral-500">
                        {formatBytes(item.size)}
                      </span>
                      <button
                        type="button"
                        disabled={isCreating}
                        onClick={() => handleRemove(item.id)}
                        aria-label={`Remove ${item.path}`}
                        className="rounded p-1 text-neutral-400 hover:bg-neutral-100 hover:text-neutral-700 disabled:opacity-40 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
