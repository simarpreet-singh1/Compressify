import { useMemo, useState } from 'react';
import {
  Download,
  File as FileIcon,
  Folder,
  Loader2,
  Search,
  Trash2,
} from 'lucide-react';
import { APP_CONFIG } from '../config/env';
import {
  extractEntriesAsArray,
  extractSingleZipEntry,
  inspectZipArchive,
} from '../services/zipService';
import type { InspectedZip, ToastVariant, ZipArchiveEntry } from '../types';
import { downloadFilesAsZip, triggerBlobDownload } from '../utils/download';
import { formatBytes, stripExtension } from '../utils/format';
import { validateArchiveFile } from '../utils/validation';
import { DropZone } from './DropZone';

interface ZipExtractorPanelProps {
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function ZipExtractorPanel({ onNotify }: ZipExtractorPanelProps) {
  const [archive, setArchive] = useState<InspectedZip | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedPaths, setSelectedPaths] = useState<Set<string>>(new Set());
  const [extractingEntry, setExtractingEntry] = useState<string | null>(null);
  const [isBatchExtracting, setIsBatchExtracting] = useState(false);
  const [extractProgress, setExtractProgress] = useState(0);

  const handleArchiveSelected = async (files: File[]) => {
    const file = files[0];
    if (!file) return;

    const validation = validateArchiveFile(file);
    if (!validation.valid) {
      onNotify('error', 'Invalid archive', validation.reason);
      return;
    }

    setIsLoading(true);
    setArchive(null);
    setSearchQuery('');
    setSelectedPaths(new Set());

    try {
      const inspected = await inspectZipArchive(file);
      setArchive(inspected);
      const selectable = new Set(
        inspected.entries.filter((e) => !e.isDirectory).map((e) => e.name)
      );
      setSelectedPaths(selectable);
      onNotify(
        'success',
        'Archive loaded',
        `Found ${inspected.fileCount} file${inspected.fileCount !== 1 ? 's' : ''} inside ${inspected.archiveName}.`
      );
    } catch (err) {
      onNotify(
        'error',
        'Could not open ZIP',
        err instanceof Error ? err.message : 'Unexpected error.'
      );
    } finally {
      setIsLoading(false);
    }
  };

  const fileEntries = useMemo(
    () => (archive ? archive.entries.filter((e) => !e.isDirectory) : []),
    [archive]
  );

  const visibleEntries = useMemo(() => {
    if (!archive) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return archive.entries;
    return archive.entries.filter((entry) => entry.name.toLowerCase().includes(q));
  }, [archive, searchQuery]);

  const toggleSelect = (name: string) => {
    setSelectedPaths((prev) => {
      const next = new Set(prev);
      if (next.has(name)) next.delete(name);
      else next.add(name);
      return next;
    });
  };

  const allSelected = fileEntries.length > 0 && selectedPaths.size === fileEntries.length;

  const toggleSelectAll = () => {
    if (allSelected) {
      setSelectedPaths(new Set());
    } else {
      setSelectedPaths(new Set(fileEntries.map((e) => e.name)));
    }
  };

  const handleDownloadEntry = async (entry: ZipArchiveEntry) => {
    if (!archive || entry.isDirectory) return;
    setExtractingEntry(entry.name);
    try {
      const extracted = await extractSingleZipEntry(archive.file, entry.name);
      triggerBlobDownload(extracted.blob, extracted.filename);
    } catch (err) {
      onNotify(
        'error',
        'Extraction failed',
        err instanceof Error ? err.message : 'Could not extract file.'
      );
    } finally {
      setExtractingEntry(null);
    }
  };

  const handleExtractSelectedIndividually = async () => {
    if (!archive || selectedPaths.size === 0) return;
    setIsBatchExtracting(true);
    setExtractProgress(0);

    try {
      const extracted = await extractEntriesAsArray(
        archive.file,
        Array.from(selectedPaths),
        (pct) => setExtractProgress(pct)
      );

      if (extracted.length === 1) {
        triggerBlobDownload(extracted[0].blob, extracted[0].filename);
        onNotify('success', 'File extracted', extracted[0].filename);
        return;
      }

      // Trigger sequential downloads for small batches, or bundle if many to avoid browser popup blocks
      if (extracted.length <= 5) {
        for (let i = 0; i < extracted.length; i += 1) {
          triggerBlobDownload(extracted[i].blob, extracted[i].filename);
          if (i < extracted.length - 1) {
            await new Promise((resolve) => window.setTimeout(resolve, 250));
          }
        }
        onNotify(
          'success',
          `Extracted ${extracted.length} files`,
          'Each file has been downloaded separately.'
        );
      } else {
        const zipName = `${stripExtension(archive.archiveName)}-selected.zip`;
        await downloadFilesAsZip(
          extracted.map((item) => ({ blob: item.blob, filename: item.path })),
          zipName
        );
        onNotify(
          'success',
          `Downloaded ${extracted.length} selected files`,
          `Bundled into ${zipName} so your browser doesn't block multiple downloads.`
        );
      }
    } catch (err) {
      onNotify(
        'error',
        'Extraction failed',
        err instanceof Error ? err.message : 'Unexpected error.'
      );
    } finally {
      setIsBatchExtracting(false);
    }
  };

  const handleClear = () => {
    setArchive(null);
    setSearchQuery('');
    setSelectedPaths(new Set());
  };

  return (
    <div className="space-y-4">
      <DropZone
        title={archive ? 'Open a different ZIP archive' : 'Drop a .zip file here or click to browse'}
        subtitle="Inspect contents and extract individual or selected files privately"
        hint={`Max archive ${APP_CONFIG.maxArchiveSizeMb} MB · Extraction safety limit ${APP_CONFIG.maxExtractedSizeMb} MB`}
        accept=".zip,application/zip,application/x-zip-compressed"
        multiple={false}
        compact={Boolean(archive)}
        disabled={isLoading || isBatchExtracting}
        onFilesSelected={handleArchiveSelected}
      />

      {isLoading && (
        <div className="flex items-center justify-center gap-2 rounded-xl border border-neutral-200 bg-white py-10 text-sm text-neutral-600">
          <Loader2 className="h-4 w-4 animate-spin" />
          <span>Inspecting ZIP archive...</span>
        </div>
      )}

      {archive && !isLoading && (
        <>
          {/* Archive Summary */}
          <div className="grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-4">
            <div className="col-span-2 sm:col-span-1 min-w-0">
              <p className="text-xs font-medium text-neutral-500">Archive</p>
              <p
                className="mt-1 truncate text-sm font-semibold text-neutral-900"
                title={archive.archiveName}
              >
                {archive.archiveName}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-neutral-500">Archive size</p>
              <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
                {formatBytes(archive.archiveSize)}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-neutral-500">Uncompressed</p>
              <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
                {archive.totalUncompressedSize > 0
                  ? formatBytes(archive.totalUncompressedSize)
                  : '—'}
              </p>
            </div>
            <div>
              <p className="text-xs font-medium text-neutral-500">Contents</p>
              <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
                {archive.fileCount} file{archive.fileCount !== 1 ? 's' : ''}
                {archive.folderCount > 0 && (
                  <span className="text-xs font-normal text-neutral-500">
                    {' '}
                    ({archive.folderCount} folder{archive.folderCount !== 1 ? 's' : ''})
                  </span>
                )}
              </p>
            </div>
          </div>

          {/* Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-neutral-400" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Filter files..."
                className="w-full rounded-lg border border-neutral-200 bg-white py-2 pl-9 pr-3 text-sm text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={isBatchExtracting || selectedPaths.size === 0}
                onClick={handleExtractSelectedIndividually}
                className="inline-flex items-center gap-2 rounded-lg bg-neutral-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-neutral-800 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
              >
                {isBatchExtracting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Extracting ({extractProgress}%)...
                  </>
                ) : (
                  <>
                    <Download className="h-4 w-4" />
                    Extract selected ({selectedPaths.size})
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={handleClear}
                disabled={isBatchExtracting}
                className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-50 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
                Close
              </button>
            </div>
          </div>

          {/* Entry Table */}
          <div className="overflow-hidden rounded-xl border border-neutral-200 bg-white">
            <div className="flex items-center justify-between gap-3 border-b border-neutral-100 bg-neutral-50 px-4 py-2.5 text-xs font-medium text-neutral-500">
              <label className="inline-flex items-center gap-2.5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={allSelected}
                  onChange={toggleSelectAll}
                  disabled={fileEntries.length === 0}
                  className="h-4 w-4 rounded border-neutral-300 accent-neutral-900 cursor-pointer"
                />
                <span>Name</span>
              </label>
              <span className="hidden sm:inline pr-24">Size</span>
            </div>

            {visibleEntries.length === 0 ? (
              <p className="px-4 py-8 text-center text-sm text-neutral-500">
                {archive.entries.length === 0
                  ? 'This ZIP archive is empty.'
                  : 'No files match your filter.'}
              </p>
            ) : (
              <ul className="max-h-[460px] divide-y divide-neutral-100 overflow-y-auto">
                {visibleEntries.map((entry) => {
                  const isBusy = extractingEntry === entry.name;
                  return (
                    <li
                      key={entry.id}
                      className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-neutral-50/70"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        {entry.isDirectory ? (
                          <span className="w-4 shrink-0" aria-hidden="true" />
                        ) : (
                          <input
                            type="checkbox"
                            checked={selectedPaths.has(entry.name)}
                            onChange={() => toggleSelect(entry.name)}
                            aria-label={`Select ${entry.name}`}
                            className="h-4 w-4 shrink-0 rounded border-neutral-300 accent-neutral-900 cursor-pointer"
                          />
                        )}
                        {entry.isDirectory ? (
                          <Folder className="h-4 w-4 shrink-0 text-neutral-400" />
                        ) : (
                          <FileIcon className="h-4 w-4 shrink-0 text-neutral-400" />
                        )}
                        <div className="min-w-0">
                          <p
                            className="truncate text-neutral-900"
                            title={entry.name}
                          >
                            {entry.name}
                          </p>
                          {entry.encrypted && (
                            <p className="text-[11px] text-amber-700">Password-protected</p>
                          )}
                        </div>
                      </div>

                      {!entry.isDirectory && (
                        <div className="flex shrink-0 items-center gap-3">
                          <span className="hidden sm:inline text-xs tabular-nums text-neutral-500">
                            {entry.uncompressedSize > 0
                              ? formatBytes(entry.uncompressedSize)
                              : '—'}
                          </span>
                          <button
                            type="button"
                            disabled={isBusy || entry.encrypted || isBatchExtracting}
                            onClick={() => handleDownloadEntry(entry)}
                            className="inline-flex items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 py-1 text-xs font-medium text-neutral-700 hover:bg-neutral-50 hover:text-neutral-900 disabled:cursor-not-allowed disabled:opacity-50 cursor-pointer"
                          >
                            {isBusy ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Download className="h-3.5 w-3.5" />
                            )}
                            <span>Extract</span>
                          </button>
                        </div>
                      )}
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </>
      )}
    </div>
  );
}
