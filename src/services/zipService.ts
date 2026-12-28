import JSZip from 'jszip';
import { APP_CONFIG } from '../config/env';
import type {
  CreatedZipResult,
  InspectedZip,
  ZipArchiveEntry,
  ZipSourceFile,
} from '../types';
import {
  createId,
  ensureUniqueFilename,
  sanitizeFilename,
} from '../utils/format';
import { sanitizeArchivePath } from '../utils/validation';

interface JSZipInternalObject {
  _data?: {
    uncompressedSize?: number;
    compressedSize?: number;
  };
  encrypted?: boolean;
}

export interface CreateZipOptions {
  archiveName: string;
  compressionLevel: number; // 0 (store) - 9 (maximum)
  onProgress?: (percent: number, currentFile: string) => void;
}

export async function createZipArchive(
  files: ZipSourceFile[],
  options: CreateZipOptions
): Promise<CreatedZipResult> {
  if (files.length === 0) {
    throw new Error('Add at least one file before creating a ZIP archive.');
  }

  const start = performance.now();
  const zip = new JSZip();
  const usedPaths = new Set<string>();
  const level = Math.max(0, Math.min(9, Math.round(options.compressionLevel)));
  const method = level === 0 ? 'STORE' : 'DEFLATE';

  let originalTotalSize = 0;

  for (const item of files) {
    const safePath = sanitizeArchivePath(item.path) ?? sanitizeFilename(item.file.name);
    const uniquePath = ensureUniqueFilename(safePath, usedPaths);
    originalTotalSize += item.size;
    zip.file(uniquePath, item.file, {
      date: new Date(item.lastModified || Date.now()),
      compression: method,
      compressionOptions: { level },
    });
  }

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: method,
      compressionOptions: { level },
    },
    (metadata) => {
      options.onProgress?.(
        Math.round(metadata.percent),
        metadata.currentFile ?? ''
      );
    }
  );

  const rawName = sanitizeFilename(options.archiveName.trim() || 'archive');
  const filename = rawName.toLowerCase().endsWith('.zip') ? rawName : `${rawName}.zip`;

  return {
    blob,
    filename,
    originalTotalSize,
    compressedSize: blob.size,
    fileCount: files.length,
    durationMs: performance.now() - start,
  };
}

export async function inspectZipArchive(file: File): Promise<InspectedZip> {
  let zip: JSZip;
  try {
    const buffer = await file.arrayBuffer();
    zip = await JSZip.loadAsync(buffer);
  } catch (err) {
    const message = err instanceof Error ? err.message : '';
    if (/encrypted/i.test(message)) {
      throw new Error('Password-protected ZIP archives are not supported in the browser.');
    }
    throw new Error('Could not read this ZIP archive. It may be corrupted or invalid.');
  }

  const entries: ZipArchiveEntry[] = [];
  let totalUncompressedSize = 0;
  let fileCount = 0;
  let folderCount = 0;
  const seenFolders = new Set<string>();

  zip.forEach((relativePath, zipObj) => {
    const safePath = sanitizeArchivePath(relativePath);
    if (!safePath) return;

    // Skip macOS metadata clutter gracefully? Keep visible or let user filter.
    const internal = zipObj as unknown as JSZipInternalObject;
    const uncompressedSize = Number(internal._data?.uncompressedSize ?? 0);
    const compressedSize = Number(internal._data?.compressedSize ?? 0);

    if (zipObj.dir) {
      if (!seenFolders.has(safePath)) {
        seenFolders.add(safePath);
        folderCount += 1;
        entries.push({
          id: createId(),
          name: safePath,
          baseName: safePath.split('/').pop() ?? safePath,
          folder: safePath.includes('/') ? safePath.slice(0, safePath.lastIndexOf('/')) : '',
          isDirectory: true,
          uncompressedSize: 0,
          compressedSize: 0,
          date: zipObj.date ?? null,
          encrypted: Boolean(internal.encrypted),
        });
      }
      return;
    }

    const lastSlash = safePath.lastIndexOf('/');
    const baseName = lastSlash >= 0 ? safePath.slice(lastSlash + 1) : safePath;
    const folder = lastSlash >= 0 ? safePath.slice(0, lastSlash) : '';

    fileCount += 1;
    totalUncompressedSize += Math.max(0, uncompressedSize);

    entries.push({
      id: createId(),
      name: safePath,
      baseName,
      folder,
      isDirectory: false,
      uncompressedSize: Math.max(0, uncompressedSize),
      compressedSize: Math.max(0, compressedSize),
      date: zipObj.date ?? null,
      encrypted: Boolean(internal.encrypted),
    });
  });

  // Sort folders first, then files alphabetically
  entries.sort((a, b) => {
    if (a.isDirectory !== b.isDirectory) return a.isDirectory ? -1 : 1;
    return a.name.localeCompare(b.name);
  });

  return {
    file,
    archiveName: file.name,
    archiveSize: file.size,
    entries,
    totalUncompressedSize,
    fileCount,
    folderCount,
  };
}

export async function extractSingleZipEntry(
  archiveFile: File,
  entryName: string
): Promise<{ blob: Blob; filename: string }> {
  const safeTarget = sanitizeArchivePath(entryName);
  if (!safeTarget) {
    throw new Error('Unsafe archive entry path.');
  }

  const zip = await JSZip.loadAsync(await archiveFile.arrayBuffer());
  let matchedObj: JSZip.JSZipObject | null = null;

  zip.forEach((relativePath, obj) => {
    if (!obj.dir && sanitizeArchivePath(relativePath) === safeTarget) {
      matchedObj = obj;
    }
  });

  if (!matchedObj) {
    throw new Error(`Could not find "${entryName}" inside the archive.`);
  }

  const targetObj = matchedObj as JSZip.JSZipObject;
  const internal = targetObj as unknown as JSZipInternalObject;
  if (internal.encrypted) {
    throw new Error('Encrypted entries cannot be extracted without a password.');
  }

  const expectedSize = Number(internal._data?.uncompressedSize ?? 0);
  if (expectedSize > APP_CONFIG.maxExtractedSizeBytes) {
    throw new Error(
      `Entry exceeds the ${APP_CONFIG.maxExtractedSizeMb} MB safety extraction limit.`
    );
  }

  const blob = await targetObj.async('blob');
  if (blob.size > APP_CONFIG.maxExtractedSizeBytes) {
    throw new Error(
      `Extracted file exceeds the ${APP_CONFIG.maxExtractedSizeMb} MB safety limit.`
    );
  }

  const filename = sanitizeFilename(safeTarget.split('/').pop() ?? safeTarget);
  return { blob, filename };
}

export interface ExtractedBundleFile {
  path: string;
  filename: string;
  blob: Blob;
}

export async function extractEntriesAsArray(
  archiveFile: File,
  entryNames: string[],
  onProgress?: (percent: number, currentFile: string) => void
): Promise<ExtractedBundleFile[]> {
  const allowedPaths = new Set(
    entryNames.map((n) => sanitizeArchivePath(n)).filter((n): n is string => Boolean(n))
  );
  if (allowedPaths.size === 0) {
    throw new Error('Select at least one file to extract.');
  }

  const zip = await JSZip.loadAsync(await archiveFile.arrayBuffer());
  const targets: Array<{ safePath: string; obj: JSZip.JSZipObject }> = [];

  zip.forEach((relativePath, obj) => {
    if (obj.dir) return;
    const safePath = sanitizeArchivePath(relativePath);
    if (safePath && allowedPaths.has(safePath)) {
      targets.push({ safePath, obj });
    }
  });

  const results: ExtractedBundleFile[] = [];
  let totalBytes = 0;

  for (let i = 0; i < targets.length; i += 1) {
    const { safePath, obj } = targets[i];
    const internal = obj as unknown as JSZipInternalObject;
    if (internal.encrypted) {
      throw new Error(`"${safePath}" is password-protected and cannot be extracted.`);
    }

    onProgress?.(Math.round((i / targets.length) * 100), safePath);
    const blob = await obj.async('blob');
    totalBytes += blob.size;

    if (totalBytes > APP_CONFIG.maxExtractedSizeBytes) {
      throw new Error(
        `Total extracted data exceeds the ${APP_CONFIG.maxExtractedSizeMb} MB safety limit.`
      );
    }

    results.push({
      path: safePath,
      filename: sanitizeFilename(safePath.split('/').pop() ?? safePath),
      blob,
    });
  }

  onProgress?.(100, '');
  return results;
}
