export type AppTab = 'images' | 'zip';
export type ZipSubTab = 'create' | 'extract';
export type ProcessingEngine = 'client' | 'server';

export type OutputImageFormat =
  | 'original'
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp';

export type ResizeMode = 'none' | 'dimensions' | 'percentage';

export interface CompressionSettings {
  quality: number; // 1 - 100
  outputFormat: OutputImageFormat;
  resizeMode: ResizeMode;
  maxWidth: number | null;
  maxHeight: number | null;
  percentage: number; // 10 - 100
  keepAspectRatio: boolean;
  keepOriginalIfLarger: boolean;
  engine: ProcessingEngine;
  stripMetadata: boolean;
  jpegBackground: string;
}

export type ImageItemStatus = 'pending' | 'processing' | 'done' | 'error';

export interface ImageItem {
  id: string;
  file: File;
  name: string;
  originalSize: number;
  originalType: string;
  originalUrl: string;
  originalWidth: number | null;
  originalHeight: number | null;
  status: ImageItemStatus;
  progressText?: string;
  error?: string;
  compressedBlob?: Blob;
  compressedUrl?: string;
  compressedSize?: number;
  compressedType?: string;
  compressedName?: string;
  compressedWidth?: number;
  compressedHeight?: number;
  keptOriginal?: boolean;
  engineUsed?: ProcessingEngine;
  processingMs?: number;
}

export interface CompressionResult {
  blob: Blob;
  type: string;
  filename: string;
  width: number;
  height: number;
  keptOriginal: boolean;
  engineUsed: ProcessingEngine;
  processingMs: number;
}

export interface BackendHealth {
  available: boolean;
  checking: boolean;
  engine?: string;
  pillowVersion?: string;
  supportedFormats?: string[];
  error?: string;
}

export interface ZipSourceFile {
  id: string;
  file: File;
  path: string; // relative path inside archive
  size: number;
  type: string;
  lastModified: number;
}

export interface CreatedZipResult {
  blob: Blob;
  filename: string;
  originalTotalSize: number;
  compressedSize: number;
  fileCount: number;
  durationMs: number;
}

export interface ZipArchiveEntry {
  id: string;
  name: string; // full sanitized path in archive
  baseName: string;
  folder: string;
  isDirectory: boolean;
  uncompressedSize: number;
  compressedSize: number;
  date: Date | null;
  encrypted: boolean;
}

export interface InspectedZip {
  file: File;
  archiveName: string;
  archiveSize: number;
  entries: ZipArchiveEntry[];
  totalUncompressedSize: number;
  fileCount: number;
  folderCount: number;
}

export type ToastVariant = 'info' | 'success' | 'warning' | 'error';

export interface ToastMessage {
  id: string;
  variant: ToastVariant;
  title: string;
  description?: string;
}

export const DEFAULT_COMPRESSION_SETTINGS: CompressionSettings = {
  quality: 80,
  outputFormat: 'original',
  resizeMode: 'none',
  maxWidth: null,
  maxHeight: null,
  percentage: 75,
  keepAspectRatio: true,
  keepOriginalIfLarger: true,
  engine: 'client',
  stripMetadata: true,
  jpegBackground: '#ffffff',
};
