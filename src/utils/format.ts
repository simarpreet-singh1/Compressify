export function formatBytes(bytes: number, decimals = 1): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B';
  const k = 1024;
  const units = ['B', 'KB', 'MB', 'GB', 'TB'];
  const i = Math.min(Math.floor(Math.log(bytes) / Math.log(k)), units.length - 1);
  const value = bytes / Math.pow(k, i);
  const places = i === 0 ? 0 : decimals;
  return `${value.toFixed(places)} ${units[i]}`;
}

export function calculateSavingsPercent(originalSize: number, compressedSize: number): number {
  if (!Number.isFinite(originalSize) || originalSize <= 0) return 0;
  return ((originalSize - compressedSize) / originalSize) * 100;
}

export function formatSavingsLabel(originalSize: number, compressedSize: number): string {
  if (originalSize <= 0) return '0%';
  const pct = calculateSavingsPercent(originalSize, compressedSize);
  if (Math.abs(pct) < 0.05) return '0%';
  if (pct > 0) return `-${pct.toFixed(pct >= 10 ? 0 : 1)}%`;
  return `+${Math.abs(pct).toFixed(Math.abs(pct) >= 10 ? 0 : 1)}%`;
}

export function formatDuration(ms: number): string {
  if (ms < 1000) return `${Math.max(1, Math.round(ms))} ms`;
  return `${(ms / 1000).toFixed(2)} s`;
}

export function getFileExtension(filename: string): string {
  const clean = filename.split(/[\\/]/).pop() ?? filename;
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0 || lastDot === clean.length - 1) return '';
  return clean.slice(lastDot + 1).toLowerCase();
}

export function stripExtension(filename: string): string {
  const clean = filename.split(/[\\/]/).pop() ?? filename;
  const lastDot = clean.lastIndexOf('.');
  if (lastDot <= 0) return clean;
  return clean.slice(0, lastDot);
}

export function mimeToExtension(mime: string, fallback = 'bin'): string {
  switch (mime.toLowerCase()) {
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg';
    case 'image/png':
      return 'png';
    case 'image/webp':
      return 'webp';
    case 'image/gif':
      return 'gif';
    case 'image/bmp':
    case 'image/x-ms-bmp':
      return 'bmp';
    case 'image/avif':
      return 'avif';
    case 'image/tiff':
      return 'tiff';
    case 'image/x-icon':
    case 'image/vnd.microsoft.icon':
      return 'ico';
    default:
      return fallback;
  }
}

export function extensionToMime(ext: string): string {
  switch (ext.toLowerCase()) {
    case 'jpg':
    case 'jpeg':
    case 'jfif':
      return 'image/jpeg';
    case 'png':
      return 'image/png';
    case 'webp':
      return 'image/webp';
    case 'gif':
      return 'image/gif';
    case 'bmp':
      return 'image/bmp';
    case 'avif':
      return 'image/avif';
    case 'tif':
    case 'tiff':
      return 'image/tiff';
    case 'ico':
      return 'image/x-icon';
    default:
      return 'application/octet-stream';
  }
}

export function formatShortMime(mime: string, filename?: string): string {
  const ext = mimeToExtension(mime, filename ? getFileExtension(filename) : '').toUpperCase();
  if (ext === 'JPEG') return 'JPG';
  return ext || 'FILE';
}

export function sanitizeFilename(name: string): string {
  const base = name
    .replace(/[\0<>:"/\\|?*\x00-\x1f]/g, '_')
    .replace(/^\.+/, '')
    .trim();
  return base || 'file';
}

export function buildCompressedFilename(originalName: string, outputMime: string, keepOriginal: boolean): string {
  if (keepOriginal) return sanitizeFilename(originalName);
  const stem = sanitizeFilename(stripExtension(originalName));
  const ext = mimeToExtension(outputMime, getFileExtension(originalName) || 'bin');
  return `${stem}.${ext}`;
}

export function ensureUniqueFilename(name: string, used: Set<string>): string {
  const normalized = name.toLowerCase();
  if (!used.has(normalized)) {
    used.add(normalized);
    return name;
  }

  const slashIdx = name.lastIndexOf('/');
  const dir = slashIdx >= 0 ? name.slice(0, slashIdx + 1) : '';
  const filePart = slashIdx >= 0 ? name.slice(slashIdx + 1) : name;
  const dotIdx = filePart.lastIndexOf('.');
  const stem = dotIdx > 0 ? filePart.slice(0, dotIdx) : filePart;
  const ext = dotIdx > 0 ? filePart.slice(dotIdx) : '';

  let counter = 1;
  while (counter < 10000) {
    const candidate = `${dir}${stem} (${counter})${ext}`;
    if (!used.has(candidate.toLowerCase())) {
      used.add(candidate.toLowerCase());
      return candidate;
    }
    counter += 1;
  }

  const fallback = `${dir}${stem}-${Date.now()}${ext}`;
  used.add(fallback.toLowerCase());
  return fallback;
}

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}
