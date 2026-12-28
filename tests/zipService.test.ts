import { describe, expect, it } from 'vitest';
import {
  createZipArchive,
  extractEntriesAsArray,
  extractSingleZipEntry,
  inspectZipArchive,
} from '../src/services/zipService';

describe('zipService (real JSZip compression & extraction)', () => {
  it('creates a real DEFLATE-compressed ZIP and extracts entries intact', async () => {
    const repetitiveText = 'Compressify real compression test line.\n'.repeat(200);
    const jsonContent = JSON.stringify({ project: 'Compressify', items: [1, 2, 3, 4] });

    const textFile = new File([repetitiveText], 'notes.txt', { type: 'text/plain' });
    const jsonFile = new File([jsonContent], 'config.json', { type: 'application/json' });

    const created = await createZipArchive(
      [
        {
          id: '1',
          file: textFile,
          path: 'docs/notes.txt',
          size: textFile.size,
          type: textFile.type,
          lastModified: Date.now(),
        },
        {
          id: '2',
          file: jsonFile,
          path: 'config.json',
          size: jsonFile.size,
          type: jsonFile.type,
          lastModified: Date.now(),
        },
      ],
      { archiveName: 'bundle', compressionLevel: 9 }
    );

    expect(created.filename).toBe('bundle.zip');
    expect(created.fileCount).toBe(2);
    expect(created.compressedSize).toBeLessThan(created.originalTotalSize);

    const zipFile = new File([created.blob], created.filename, { type: 'application/zip' });
    const inspected = await inspectZipArchive(zipFile);

    expect(inspected.fileCount).toBe(2);
    const names = inspected.entries.filter((e) => !e.isDirectory).map((e) => e.name);
    expect(names).toContain('docs/notes.txt');
    expect(names).toContain('config.json');

    const extractedOne = await extractSingleZipEntry(zipFile, 'docs/notes.txt');
    expect(extractedOne.filename).toBe('notes.txt');
    expect(await extractedOne.blob.text()).toBe(repetitiveText);

    const batch = await extractEntriesAsArray(zipFile, ['config.json']);
    expect(batch).toHaveLength(1);
    expect(await batch[0].blob.text()).toBe(jsonContent);
  });

  it('throws a friendly error on corrupted zip data', async () => {
    const badZip = new File([new Uint8Array([1, 2, 3, 4, 5])], 'broken.zip', {
      type: 'application/zip',
    });
    await expect(inspectZipArchive(badZip)).rejects.toThrow(/corrupted|invalid/i);
  });

  it('throws on unsafe traversal path during extraction', async () => {
    const created = await createZipArchive(
      [
        {
          id: '1',
          file: new File(['hello'], 'ok.txt', { type: 'text/plain' }),
          path: 'ok.txt',
          size: 5,
          type: 'text/plain',
          lastModified: Date.now(),
        },
      ],
      { archiveName: 'test', compressionLevel: 6 }
    );
    const zipFile = new File([created.blob], created.filename, { type: 'application/zip' });
    await expect(extractSingleZipEntry(zipFile, '../evil.txt')).rejects.toThrow(/unsafe/i);
  });
});
