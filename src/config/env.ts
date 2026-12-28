function parsePositiveNumber(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const MB = 1024 * 1024;

export const APP_CONFIG = {
  apiBaseUrl: (import.meta.env.VITE_API_BASE_URL ?? '').trim().replace(/\/+$/, ''),
  maxImageSizeMb: parsePositiveNumber(import.meta.env.VITE_MAX_IMAGE_SIZE_MB, 50),
  maxArchiveSizeMb: parsePositiveNumber(import.meta.env.VITE_MAX_ARCHIVE_SIZE_MB, 200),
  maxExtractedSizeMb: parsePositiveNumber(import.meta.env.VITE_MAX_EXTRACTED_SIZE_MB, 300),
  maxBatchFiles: Math.floor(parsePositiveNumber(import.meta.env.VITE_MAX_BATCH_FILES, 50)),
  get maxImageSizeBytes(): number {
    return this.maxImageSizeMb * MB;
  },
  get maxArchiveSizeBytes(): number {
    return this.maxArchiveSizeMb * MB;
  },
  get maxExtractedSizeBytes(): number {
    return this.maxExtractedSizeMb * MB;
  },
};
