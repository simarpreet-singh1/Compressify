import { describe, expect, it } from 'vitest';
import {
  calculateTargetDimensions,
  resolveOutputMime,
} from '../src/services/imageCompressor';
import { DEFAULT_COMPRESSION_SETTINGS, type CompressionSettings } from '../src/types';

function withOverrides(overrides: Partial<CompressionSettings>): CompressionSettings {
  return { ...DEFAULT_COMPRESSION_SETTINGS, ...overrides };
}

describe('image compression calculations', () => {
  it('preserves dimensions when resize mode is none', () => {
    expect(calculateTargetDimensions(1920, 1080, withOverrides({ resizeMode: 'none' }))).toEqual({
      width: 1920,
      height: 1080,
    });
  });

  it('scales by percentage accurately', () => {
    expect(
      calculateTargetDimensions(1000, 500, withOverrides({ resizeMode: 'percentage', percentage: 50 }))
    ).toEqual({ width: 500, height: 250 });
  });

  it('fits within max dimensions while locking aspect ratio and preventing upscaling', () => {
    expect(
      calculateTargetDimensions(
        2000,
        1000,
        withOverrides({
          resizeMode: 'dimensions',
          maxWidth: 1000,
          maxHeight: 1000,
          keepAspectRatio: true,
        })
      )
    ).toEqual({ width: 1000, height: 500 });

    // Smaller image should not upscale when locked
    expect(
      calculateTargetDimensions(
        400,
        300,
        withOverrides({
          resizeMode: 'dimensions',
          maxWidth: 1200,
          maxHeight: 1200,
          keepAspectRatio: true,
        })
      )
    ).toEqual({ width: 400, height: 300 });
  });

  it('allows exact target dimensions when aspect ratio is unlocked', () => {
    expect(
      calculateTargetDimensions(
        2000,
        1000,
        withOverrides({
          resizeMode: 'dimensions',
          maxWidth: 800,
          maxHeight: 600,
          keepAspectRatio: false,
        })
      )
    ).toEqual({ width: 800, height: 600 });
  });

  it('resolves output mime types sensibly', () => {
    expect(resolveOutputMime('image/jpeg', 'original')).toBe('image/jpeg');
    expect(resolveOutputMime('image/png', 'original')).toBe('image/png');
    expect(resolveOutputMime('image/bmp', 'original')).toBe('image/webp');
    expect(resolveOutputMime('image/png', 'image/jpeg')).toBe('image/jpeg');
  });
});
