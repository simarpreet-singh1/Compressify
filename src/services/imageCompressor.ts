import UPNGModule from 'upng-js';
import type {
  CompressionResult,
  CompressionSettings,
  OutputImageFormat,
} from '../types';
import { buildCompressedFilename } from '../utils/format';
import { detectImageMime } from '../utils/validation';

// Safe interop for UMD upng-js under Vite/ESM bundling
type UPNGApi = {
  encode: (
    imgs: ArrayBuffer[],
    w: number,
    h: number,
    cnum: number,
    dels?: number[]
  ) => ArrayBuffer;
};

const upng: UPNGApi =
  typeof (UPNGModule as unknown as UPNGApi)?.encode === 'function'
    ? (UPNGModule as unknown as UPNGApi)
    : ((UPNGModule as unknown as { default?: UPNGApi })?.default as UPNGApi);

export interface TargetDimensions {
  width: number;
  height: number;
}

export function calculateTargetDimensions(
  srcWidth: number,
  srcHeight: number,
  settings: CompressionSettings
): TargetDimensions {
  if (srcWidth <= 0 || srcHeight <= 0) {
    return { width: Math.max(1, srcWidth), height: Math.max(1, srcHeight) };
  }

  if (settings.resizeMode === 'percentage') {
    const pct = Math.max(10, Math.min(100, settings.percentage)) / 100;
    return {
      width: Math.max(1, Math.round(srcWidth * pct)),
      height: Math.max(1, Math.round(srcHeight * pct)),
    };
  }

  if (settings.resizeMode === 'dimensions') {
    const maxW =
      settings.maxWidth && settings.maxWidth > 0 ? Math.round(settings.maxWidth) : null;
    const maxH =
      settings.maxHeight && settings.maxHeight > 0 ? Math.round(settings.maxHeight) : null;

    if (!maxW && !maxH) {
      return { width: srcWidth, height: srcHeight };
    }

    if (settings.keepAspectRatio) {
      let scale = 1;
      if (maxW && maxH) {
        scale = Math.min(maxW / srcWidth, maxH / srcHeight, 1);
      } else if (maxW) {
        scale = Math.min(maxW / srcWidth, 1);
      } else if (maxH) {
        scale = Math.min(maxH / srcHeight, 1);
      }
      return {
        width: Math.max(1, Math.round(srcWidth * scale)),
        height: Math.max(1, Math.round(srcHeight * scale)),
      };
    }

    return {
      width: Math.max(1, maxW ?? srcWidth),
      height: Math.max(1, maxH ?? srcHeight),
    };
  }

  return { width: srcWidth, height: srcHeight };
}

export function resolveOutputMime(
  originalMime: string,
  requested: OutputImageFormat
): string {
  if (requested !== 'original') {
    return requested;
  }
  switch (originalMime) {
    case 'image/jpeg':
    case 'image/png':
    case 'image/webp':
      return originalMime;
    case 'image/bmp':
    case 'image/x-ms-bmp':
    case 'image/gif':
    case 'image/avif':
      // Canvas cannot encode BMP/GIF reliably; WebP gives strong real savings
      return 'image/webp';
    default:
      return 'image/jpeg';
  }
}

export async function readImageDimensions(file: File): Promise<{ width: number; height: number } | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await loadHtmlImage(url);
    return { width: img.naturalWidth, height: img.naturalHeight };
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function loadHtmlImage(url: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not decode this image file.'));
    img.src = url;
  });
}

function createCanvas(width: number, height: number): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

/**
 * Multi-step downsampling produces noticeably sharper output than a single large resize.
 */
function renderResizedCanvas(
  source: HTMLImageElement,
  targetWidth: number,
  targetHeight: number,
  fillBackground?: string
): HTMLCanvasElement {
  const srcW = source.naturalWidth;
  const srcH = source.naturalHeight;

  let currentCanvas: HTMLCanvasElement | null = null;
  let currW = srcW;
  let currH = srcH;

  // Step down by half while significantly larger than target
  while (currW * 0.5 > targetWidth && currH * 0.5 > targetHeight) {
    const nextW = Math.max(targetWidth, Math.round(currW * 0.5));
    const nextH = Math.max(targetHeight, Math.round(currH * 0.5));
    const stepCanvas = createCanvas(nextW, nextH);
    const stepCtx = stepCanvas.getContext('2d');
    if (!stepCtx) {
      throw new Error('Browser canvas context is unavailable.');
    }
    stepCtx.imageSmoothingEnabled = true;
    stepCtx.imageSmoothingQuality = 'high';
    if (currentCanvas) {
      stepCtx.drawImage(currentCanvas, 0, 0, currW, currH, 0, 0, nextW, nextH);
    } else {
      stepCtx.drawImage(source, 0, 0, srcW, srcH, 0, 0, nextW, nextH);
    }
    currentCanvas = stepCanvas;
    currW = nextW;
    currH = nextH;
  }

  const finalCanvas = createCanvas(targetWidth, targetHeight);
  const ctx = finalCanvas.getContext('2d');
  if (!ctx) {
    throw new Error('Browser canvas context is unavailable.');
  }

  if (fillBackground) {
    ctx.fillStyle = fillBackground;
    ctx.fillRect(0, 0, targetWidth, targetHeight);
  }

  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';

  if (currentCanvas) {
    ctx.drawImage(currentCanvas, 0, 0, currW, currH, 0, 0, targetWidth, targetHeight);
  } else {
    ctx.drawImage(source, 0, 0, srcW, srcH, 0, 0, targetWidth, targetHeight);
  }

  return finalCanvas;
}

function canvasToBlob(canvas: HTMLCanvasElement, mime: string, quality: number): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error(`Browser could not encode image as ${mime}.`));
          return;
        }
        resolve(blob);
      },
      mime,
      Math.max(0.01, Math.min(1, quality))
    );
  });
}

function qualityToPngColors(quality: number): number {
  if (quality >= 98) return 0; // Lossless re-encode
  // Non-linear palette sizing: q=80 -> ~192 colors, q=60 -> ~126, q=40 -> ~72, q=20 -> ~32
  const normalized = Math.max(1, Math.min(97, quality)) / 97;
  return Math.max(8, Math.min(256, Math.round(8 + Math.pow(normalized, 1.35) * 248)));
}

async function encodePngWithUpng(
  canvas: HTMLCanvasElement,
  quality: number
): Promise<Blob> {
  if (!upng || typeof upng.encode !== 'function') {
    return canvasToBlob(canvas, 'image/png', 1);
  }

  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) {
    throw new Error('Could not read pixel data from canvas.');
  }

  const { width, height } = canvas;
  const imageData = ctx.getImageData(0, 0, width, height);
  const rgbaBuffer = imageData.data.buffer.slice(
    imageData.data.byteOffset,
    imageData.data.byteOffset + imageData.data.byteLength
  );

  const cnum = qualityToPngColors(quality);
  const encoded = upng.encode([rgbaBuffer], width, height, cnum);
  let bestBlob = new Blob([encoded], { type: 'image/png' });

  // For lossless-like quality or unusually small palettes, compare against browser canvas PNG
  if (cnum === 0) {
    const canvasBlob = await canvasToBlob(canvas, 'image/png', 1);
    if (canvasBlob.size < bestBlob.size) {
      bestBlob = canvasBlob;
    }
  }

  return bestBlob;
}

export async function compressImageClientSide(
  file: File,
  settings: CompressionSettings
): Promise<CompressionResult> {
  const start = performance.now();
  const originalMime = detectImageMime(file);
  const outputMime = resolveOutputMime(originalMime, settings.outputFormat);
  const url = URL.createObjectURL(file);

  try {
    const img = await loadHtmlImage(url);
    const srcWidth = img.naturalWidth;
    const srcHeight = img.naturalHeight;

    if (srcWidth === 0 || srcHeight === 0) {
      throw new Error('Image has invalid dimensions.');
    }

    const target = calculateTargetDimensions(srcWidth, srcHeight, settings);
    const fillBg = outputMime === 'image/jpeg' ? settings.jpegBackground : undefined;
    const canvas = renderResizedCanvas(img, target.width, target.height, fillBg);

    let compressedBlob: Blob;
    if (outputMime === 'image/png') {
      compressedBlob = await encodePngWithUpng(canvas, settings.quality);
    } else {
      compressedBlob = await canvasToBlob(canvas, outputMime, settings.quality / 100);
      // Verify browser actually encoded to requested MIME (e.g. older browsers lack WebP encode)
      if (outputMime === 'image/webp' && compressedBlob.type !== 'image/webp') {
        throw new Error('Your browser does not support WebP encoding.');
      }
    }

    const didResize = target.width !== srcWidth || target.height !== srcHeight;
    const didConvert = outputMime !== originalMime;

    if (
      settings.keepOriginalIfLarger &&
      !didResize &&
      !didConvert &&
      compressedBlob.size >= file.size
    ) {
      return {
        blob: file,
        type: originalMime,
        filename: buildCompressedFilename(file.name, originalMime, true),
        width: srcWidth,
        height: srcHeight,
        keptOriginal: true,
        engineUsed: 'client',
        processingMs: performance.now() - start,
      };
    }

    return {
      blob: compressedBlob,
      type: outputMime,
      filename: buildCompressedFilename(file.name, outputMime, false),
      width: target.width,
      height: target.height,
      keptOriginal: false,
      engineUsed: 'client',
      processingMs: performance.now() - start,
    };
  } finally {
    URL.revokeObjectURL(url);
  }
}
