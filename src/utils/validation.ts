import { APP_CONFIG } from '../config/env';
import { extensionToMime, getFileExtension } from './format';

export const CLIENT_SUPPORTED_IMAGE_MIMES = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/bmp',
  'image/x-ms-bmp',
  'image/avif',
]);

export const CLIENT_SUPPORTED_IMAGE_EXTS = new Set([
  'jpg',
  'jpeg',
  'jfif',
  'png',
  'webp',
  'gif',
  'bmp',
  'avif',
]);

export const SERVER_EXTRA_IMAGE_EXTS = new Set(['tif', 'tiff', 'ico']);

export const IMAGE_ACCEPT_ATTR =
  'image/jpeg,image/png,image/webp,image/gif,image/bmp,image/avif,.jpg,.jpeg,.png,.webp,.gif,.bmp,.avif,.tif,.tiff,.ico';

export interface ValidationResult {
  valid: boolean;
  reason?: string;
  detectedMime?: string;
}

export function detectImageMime(file: File): string {
  if (file.type && file.type.startsWith('image/')) {
    return file.type === 'image/jpg' ? 'image/jpeg' : file.type.toLowerCase();
  }
  return extensionToMime(getFileExtension(file.name));
}

export function validateImageFile(
  file: File,
  serverAvailable: boolean
): ValidationResult {
  if (!file || file.size === 0) {
    return { valid: false, reason: `"${file?.name || 'File'}" is empty.` };
  }

  if (file.size > APP_CONFIG.maxImageSizeBytes) {
    return {
      valid: false,
      reason: `"${file.name}" exceeds the ${APP_CONFIG.maxImageSizeMb} MB limit.`,
    };
  }

  const ext = getFileExtension(file.name);
  const mime = detectImageMime(file);

  const isClientSupported =
    CLIENT_SUPPORTED_IMAGE_MIMES.has(mime) || CLIENT_SUPPORTED_IMAGE_EXTS.has(ext);
  const isServerOnly =
    SERVER_EXTRA_IMAGE_EXTS.has(ext) ||
    mime === 'image/tiff' ||
    mime === 'image/x-icon' ||
    mime === 'image/vnd.microsoft.icon';

  if (isClientSupported) {
    return { valid: true, detectedMime: mime };
  }

  if (isServerOnly) {
    if (serverAvailable) {
      return { valid: true, detectedMime: mime };
    }
    return {
      valid: false,
      reason: `"${file.name}" requires the optional Pillow server engine to compress .${ext || 'image'} files.`,
    };
  }

  return {
    valid: false,
    reason: `"${file.name}" is not a supported image format (JPG, PNG, WebP, GIF, BMP, AVIF).`,
  };
}

export function validateArchiveFile(file: File): ValidationResult {
  if (!file || file.size === 0) {
    return { valid: false, reason: `"${file?.name || 'File'}" is empty.` };
  }

  if (file.size > APP_CONFIG.maxArchiveSizeBytes) {
    return {
      valid: false,
      reason: `"${file.name}" exceeds the ${APP_CONFIG.maxArchiveSizeMb} MB archive limit.`,
    };
  }

  const ext = getFileExtension(file.name);
  const isZipMime =
    file.type === 'application/zip' ||
    file.type === 'application/x-zip-compressed' ||
    file.type === 'multipart/x-zip';

  if (ext !== 'zip' && !isZipMime) {
    return {
      valid: false,
      reason: `"${file.name}" does not appear to be a .zip archive.`,
    };
  }

  return { valid: true, detectedMime: 'application/zip' };
}

/**
 * Sanitizes an archive entry path to prevent Zip-Slip traversal attacks.
 * Returns null if the path is unsafe or empty.
 */
export function sanitizeArchivePath(rawPath: string): string | null {
  if (!rawPath || rawPath.includes('\0')) return null;

  // Normalize slashes and remove leading drive letters or slashes
  let cleaned = rawPath.replace(/\\/g, '/').trim();
  cleaned = cleaned.replace(/^[a-zA-Z]:/, '');
  cleaned = cleaned.replace(/^\/+/, '');

  const segments = cleaned.split('/').filter(Boolean);
  if (segments.length === 0) return null;

  const safeSegments: string[] = [];
  for (const seg of segments) {
    if (seg === '.' || seg === '..') {
      return null;
    }
    const safeSeg = seg.replace(/[:*?"<>|\x00-\x1f]/g, '_');
    if (!safeSeg) return null;
    safeSegments.push(safeSeg);
  }

  return safeSegments.join('/');
}
