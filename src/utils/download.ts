import JSZip from 'jszip';
import { ensureUniqueFilename, sanitizeFilename } from './format';

export function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = sanitizeFilename(filename);
  link.rel = 'noopener';
  document.body.appendChild(link);
  link.click();
  link.remove();
  // Defer revocation so browsers finish reading the blob URL
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export interface BatchDownloadFile {
  blob: Blob;
  filename: string;
}

export async function downloadFilesAsZip(
  files: BatchDownloadFile[],
  zipFilename: string,
  onProgress?: (percent: number) => void
): Promise<{ blob: Blob; size: number }> {
  const zip = new JSZip();
  const usedNames = new Set<string>();

  for (const entry of files) {
    const safeName = ensureUniqueFilename(entry.filename, usedNames);
    zip.file(safeName, entry.blob, { compression: 'DEFLATE', compressionOptions: { level: 6 } });
  }

  const blob = await zip.generateAsync(
    {
      type: 'blob',
      compression: 'DEFLATE',
      compressionOptions: { level: 6 },
    },
    (metadata) => {
      onProgress?.(Math.round(metadata.percent));
    }
  );

  triggerBlobDownload(blob, zipFilename);
  return { blob, size: blob.size };
}
