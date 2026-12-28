/// <reference types="vite/client" />

interface ImportMetaEnv {
  readonly VITE_API_BASE_URL?: string;
  readonly VITE_MAX_IMAGE_SIZE_MB?: string;
  readonly VITE_MAX_ARCHIVE_SIZE_MB?: string;
  readonly VITE_MAX_BATCH_FILES?: string;
  readonly VITE_MAX_EXTRACTED_SIZE_MB?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}

declare module 'upng-js' {
  interface UPNGImage {
    width: number;
    height: number;
    depth: number;
    ctype: number;
    frames: Array<{
      rect: { x: number; y: number; width: number; height: number };
      delay: number;
      dispose: number;
      blend: number;
    }>;
    data: Uint8Array;
  }

  export function encode(
    imgs: ArrayBuffer[],
    w: number,
    h: number,
    cnum: number,
    dels?: number[]
  ): ArrayBuffer;

  export function decode(buff: ArrayBuffer): UPNGImage;
  export function toRGBA8(img: UPNGImage): ArrayBuffer[];
}
