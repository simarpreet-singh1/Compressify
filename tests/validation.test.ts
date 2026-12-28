import { describe, expect, it } from 'vitest';
import {
  sanitizeArchivePath,
  validateArchiveFile,
  validateImageFile,
} from '../src/utils/validation';

function makeFile(name: string, type: string, size = 1024): File {
  return new File([new Uint8Array(size)], name, { type });
}

describe('validation utilities', () => {
  it('accepts supported client-side image formats', () => {
    expect(validateImageFile(makeFile('a.jpg', 'image/jpeg'), false).valid).toBe(true);
    expect(validateImageFile(makeFile('b.png', 'image/png'), false).valid).toBe(true);
    expect(validateImageFile(makeFile('c.webp', 'image/webp'), false).valid).toBe(true);
    expect(validateImageFile(makeFile('d.gif', 'image/gif'), false).valid).toBe(true);
    expect(validateImageFile(makeFile('e.bmp', 'image/bmp'), false).valid).toBe(true);
  });

  it('gates TIFF/ICO based on optional Pillow backend availability', () => {
    expect(validateImageFile(makeFile('scan.tiff', 'image/tiff'), false).valid).toBe(false);
    expect(validateImageFile(makeFile('scan.tiff', 'image/tiff'), true).valid).toBe(true);
  });

  it('rejects empty and unsupported files', () => {
    expect(validateImageFile(makeFile('empty.jpg', 'image/jpeg', 0), false).valid).toBe(false);
    expect(validateImageFile(makeFile('doc.pdf', 'application/pdf', 2048), false).valid).toBe(false);
  });

  it('validates ZIP archives properly', () => {
    expect(validateArchiveFile(makeFile('data.zip', 'application/zip', 512)).valid).toBe(true);
    expect(validateArchiveFile(makeFile('data.zip', '', 512)).valid).toBe(true);
    expect(validateArchiveFile(makeFile('notes.txt', 'text/plain', 512)).valid).toBe(false);
    expect(validateArchiveFile(makeFile('empty.zip', 'application/zip', 0)).valid).toBe(false);
  });

  it('sanitizes archive paths and blocks Zip-Slip traversal', () => {
    expect(sanitizeArchivePath('folder/sub/file.txt')).toBe('folder/sub/file.txt');
    expect(sanitizeArchivePath('C:\\docs\\readme.md')).toBe('docs/readme.md');
    expect(sanitizeArchivePath('../../etc/passwd')).toBeNull();
    expect(sanitizeArchivePath('safe/../../evil.sh')).toBeNull();
    expect(sanitizeArchivePath('bad\0name.txt')).toBeNull();
    expect(sanitizeArchivePath('/')).toBeNull();
  });
});
