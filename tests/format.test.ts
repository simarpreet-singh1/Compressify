import { describe, expect, it } from 'vitest';
import {
  buildCompressedFilename,
  calculateSavingsPercent,
  ensureUniqueFilename,
  formatBytes,
  formatSavingsLabel,
  getFileExtension,
  mimeToExtension,
  sanitizeFilename,
} from '../src/utils/format';

describe('format utilities', () => {
  it('formats byte sizes cleanly', () => {
    expect(formatBytes(0)).toBe('0 B');
    expect(formatBytes(512)).toBe('512 B');
    expect(formatBytes(1024)).toBe('1.0 KB');
    expect(formatBytes(1536)).toBe('1.5 KB');
    expect(formatBytes(1024 * 1024 * 2.5)).toBe('2.5 MB');
  });

  it('calculates and formats savings percentages', () => {
    expect(calculateSavingsPercent(1000, 400)).toBeCloseTo(60, 5);
    expect(formatSavingsLabel(1000, 400)).toBe('-60%');
    expect(formatSavingsLabel(1000, 955)).toBe('-4.5%');
    expect(formatSavingsLabel(1000, 1200)).toBe('+20%');
    expect(formatSavingsLabel(1000, 1000)).toBe('0%');
    expect(formatSavingsLabel(0, 100)).toBe('0%');
  });

  it('extracts extensions and maps mimes correctly', () => {
    expect(getFileExtension('photo.JPG')).toBe('jpg');
    expect(getFileExtension('folder/archive.tar.gz')).toBe('gz');
    expect(getFileExtension('noext')).toBe('');
    expect(mimeToExtension('image/jpeg')).toBe('jpg');
    expect(mimeToExtension('image/webp')).toBe('webp');
    expect(mimeToExtension('image/png')).toBe('png');
  });

  it('sanitizes filenames and builds output names', () => {
    expect(sanitizeFilename('bad:name*file?.png')).toBe('bad_name_file_.png');
    expect(sanitizeFilename('...hidden.jpg')).toBe('hidden.jpg');
    expect(buildCompressedFilename('photo.png', 'image/webp', false)).toBe('photo.webp');
    expect(buildCompressedFilename('photo.png', 'image/png', true)).toBe('photo.png');
  });

  it('deduplicates colliding filenames including paths', () => {
    const used = new Set<string>();
    expect(ensureUniqueFilename('img/photo.jpg', used)).toBe('img/photo.jpg');
    expect(ensureUniqueFilename('img/photo.jpg', used)).toBe('img/photo (1).jpg');
    expect(ensureUniqueFilename('IMG/PHOTO.JPG', used)).toBe('IMG/PHOTO (2).JPG');
  });
});
