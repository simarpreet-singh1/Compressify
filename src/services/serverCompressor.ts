import { APP_CONFIG } from '../config/env';
import type {
  BackendHealth,
  CompressionResult,
  CompressionSettings,
} from '../types';
import { buildCompressedFilename } from '../utils/format';
import { detectImageMime } from '../utils/validation';

export async function checkBackendHealth(signal?: AbortSignal): Promise<BackendHealth> {
  if (!APP_CONFIG.apiBaseUrl) {
    return {
      available: false,
      checking: false,
      error: 'No backend URL configured.',
    };
  }

  const controller = new AbortController();
  const timeoutId = window.setTimeout(() => controller.abort(), 2500);
  try {
    const mergedSignal = signal ?? controller.signal;

    const response = await fetch(`${APP_CONFIG.apiBaseUrl}/api/health`, {
      method: 'GET',
      signal: mergedSignal,
      headers: { Accept: 'application/json' },
    });

    if (!response.ok) {
      return {
        available: false,
        checking: false,
        error: `Backend responded with HTTP ${response.status}`,
      };
    }

    const data = (await response.json()) as {
      status?: string;
      engine?: string;
      pillow_version?: string;
      supported_formats?: string[];
    };

    return {
      available: data.status === 'ok',
      checking: false,
      engine: data.engine,
      pillowVersion: data.pillow_version,
      supportedFormats: data.supported_formats,
    };
  } catch {
    return {
      available: false,
      checking: false,
      error: 'Optional Pillow server is not running.',
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function compressImageServerSide(
  file: File,
  settings: CompressionSettings
): Promise<CompressionResult> {
  if (!APP_CONFIG.apiBaseUrl) {
    throw new Error('Server compression endpoint is not configured.');
  }

  const start = performance.now();
  const formData = new FormData();
  formData.append('file', file);
  formData.append('quality', String(Math.round(settings.quality)));
  formData.append('output_format', settings.outputFormat);
  formData.append('resize_mode', settings.resizeMode);
  if (settings.maxWidth) formData.append('max_width', String(Math.round(settings.maxWidth)));
  if (settings.maxHeight) formData.append('max_height', String(Math.round(settings.maxHeight)));
  formData.append('percentage', String(Math.round(settings.percentage)));
  formData.append('keep_aspect_ratio', String(settings.keepAspectRatio));
  formData.append('keep_original_if_larger', String(settings.keepOriginalIfLarger));
  formData.append('strip_metadata', String(settings.stripMetadata));
  formData.append('jpeg_background', settings.jpegBackground);

  const response = await fetch(`${APP_CONFIG.apiBaseUrl}/api/compress-image`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    let message = `Server compression failed (HTTP ${response.status}).`;
    try {
      const payload = (await response.json()) as { detail?: string };
      if (payload.detail) message = payload.detail;
    } catch {
      // Keep default message
    }
    throw new Error(message);
  }

  const blob = await response.blob();
  const outputMime = response.headers.get('content-type')?.split(';')[0].trim() || detectImageMime(file);
  const width = Number(response.headers.get('x-output-width')) || 0;
  const height = Number(response.headers.get('x-output-height')) || 0;
  const keptOriginal = response.headers.get('x-kept-original') === 'true';
  const headerName = response.headers.get('x-output-filename');

  return {
    blob,
    type: outputMime,
    filename: headerName
      ? decodeURIComponent(headerName)
      : buildCompressedFilename(file.name, outputMime, keptOriginal),
    width,
    height,
    keptOriginal,
    engineUsed: 'server',
    processingMs: performance.now() - start,
  };
}
