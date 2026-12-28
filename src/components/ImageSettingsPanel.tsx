import { Lock, RefreshCw, RotateCcw, Server, ShieldCheck, Unlock } from 'lucide-react';
import type {
  BackendHealth,
  CompressionSettings,
  OutputImageFormat,
  ResizeMode,
} from '../types';
import { DEFAULT_COMPRESSION_SETTINGS } from '../types';

interface ImageSettingsPanelProps {
  settings: CompressionSettings;
  backendHealth: BackendHealth;
  disabled?: boolean;
  onChange: (next: CompressionSettings) => void;
  onRecheckBackend: () => void;
}

const FORMAT_OPTIONS: Array<{ value: OutputImageFormat; label: string }> = [
  { value: 'original', label: 'Keep original' },
  { value: 'image/webp', label: 'WebP (smallest)' },
  { value: 'image/jpeg', label: 'JPEG' },
  { value: 'image/png', label: 'PNG' },
];

const RESIZE_MODES: Array<{ value: ResizeMode; label: string }> = [
  { value: 'none', label: 'None' },
  { value: 'dimensions', label: 'Pixels' },
  { value: 'percentage', label: 'Scale %' },
];

function qualityHint(quality: number, format: OutputImageFormat): string {
  if (format === 'image/png') {
    if (quality >= 98) return 'Lossless PNG optimization';
    if (quality >= 75) return 'High quality palette quantization';
    if (quality >= 45) return 'Balanced PNG compression';
    return 'Aggressive color reduction';
  }
  if (quality >= 90) return 'Maximum visual fidelity';
  if (quality >= 75) return 'Recommended balance';
  if (quality >= 50) return 'Smaller file size';
  return 'Strong compression';
}

export function ImageSettingsPanel({
  settings,
  backendHealth,
  disabled = false,
  onChange,
  onRecheckBackend,
}: ImageSettingsPanelProps) {
  const update = <K extends keyof CompressionSettings>(
    key: K,
    value: CompressionSettings[K]
  ) => {
    onChange({ ...settings, [key]: value });
  };

  const handleReset = () => {
    onChange({
      ...DEFAULT_COMPRESSION_SETTINGS,
      engine: backendHealth.available ? settings.engine : 'client',
    });
  };

  return (
    <aside className="rounded-xl border border-neutral-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2 pb-4 border-b border-neutral-100">
        <div>
          <h2 className="text-sm font-semibold text-neutral-900">Compression settings</h2>
          <p className="text-xs text-neutral-500 mt-0.5">
            Changes apply when you click Compress
          </p>
        </div>
        <button
          type="button"
          onClick={handleReset}
          disabled={disabled}
          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900 disabled:opacity-50 cursor-pointer"
          title="Reset to defaults"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Reset
        </button>
      </div>

      <div className="mt-4 space-y-5">
        {/* Quality Slider */}
        <div>
          <div className="flex items-center justify-between">
            <label htmlFor="quality-range" className="text-xs font-medium text-neutral-700">
              Quality
            </label>
            <span className="text-xs font-semibold tabular-nums text-neutral-900">
              {settings.quality}%
            </span>
          </div>
          <input
            id="quality-range"
            type="range"
            min={1}
            max={100}
            step={1}
            disabled={disabled}
            value={settings.quality}
            onChange={(e) => update('quality', Number(e.target.value))}
            className="clean-range mt-2.5 w-full"
          />
          <p className="mt-1.5 text-xs text-neutral-500">
            {qualityHint(settings.quality, settings.outputFormat)}
          </p>
        </div>

        {/* Output Format */}
        <div>
          <label htmlFor="output-format" className="block text-xs font-medium text-neutral-700">
            Output format
          </label>
          <select
            id="output-format"
            disabled={disabled}
            value={settings.outputFormat}
            onChange={(e) => update('outputFormat', e.target.value as OutputImageFormat)}
            className="mt-1.5 w-full rounded-lg border border-neutral-200 bg-white px-3 py-2 text-sm text-neutral-900 focus:border-neutral-400 focus:outline-none disabled:opacity-50"
          >
            {FORMAT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
          {settings.outputFormat === 'image/jpeg' && (
            <div className="mt-2 flex items-center justify-between gap-2 rounded-lg bg-neutral-50 px-2.5 py-2 border border-neutral-200/70">
              <label htmlFor="jpeg-bg" className="text-xs text-neutral-600">
                Transparency background
              </label>
              <div className="flex items-center gap-1.5">
                <input
                  id="jpeg-bg"
                  type="color"
                  disabled={disabled}
                  value={settings.jpegBackground}
                  onChange={(e) => update('jpegBackground', e.target.value)}
                  className="h-5 w-6 cursor-pointer rounded border border-neutral-300 bg-white p-0"
                />
                <span className="font-mono text-[11px] uppercase text-neutral-500">
                  {settings.jpegBackground}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Resize Controls */}
        <div>
          <span className="block text-xs font-medium text-neutral-700">Resize</span>
          <div className="mt-1.5 grid grid-cols-3 gap-1 rounded-lg border border-neutral-200 bg-neutral-50 p-1">
            {RESIZE_MODES.map((mode) => (
              <button
                key={mode.value}
                type="button"
                disabled={disabled}
                onClick={() => update('resizeMode', mode.value)}
                className={`rounded-md px-2 py-1.5 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                  settings.resizeMode === mode.value
                    ? 'bg-white text-neutral-900 border border-neutral-200 shadow-xs'
                    : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
                }`}
              >
                {mode.label}
              </button>
            ))}
          </div>

          {settings.resizeMode === 'dimensions' && (
            <div className="mt-3 space-y-2.5">
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label htmlFor="max-width" className="block text-[11px] text-neutral-500">
                    Max width (px)
                  </label>
                  <input
                    id="max-width"
                    type="number"
                    min={1}
                    max={16384}
                    placeholder="Auto"
                    disabled={disabled}
                    value={settings.maxWidth ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      update('maxWidth', val ? Math.max(1, Number(val)) : null);
                    }}
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-sm tabular-nums text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none disabled:opacity-50"
                  />
                </div>
                <div>
                  <label htmlFor="max-height" className="block text-[11px] text-neutral-500">
                    Max height (px)
                  </label>
                  <input
                    id="max-height"
                    type="number"
                    min={1}
                    max={16384}
                    placeholder="Auto"
                    disabled={disabled}
                    value={settings.maxHeight ?? ''}
                    onChange={(e) => {
                      const val = e.target.value.trim();
                      update('maxHeight', val ? Math.max(1, Number(val)) : null);
                    }}
                    className="mt-1 w-full rounded-lg border border-neutral-200 bg-white px-2.5 py-1.5 text-sm tabular-nums text-neutral-900 placeholder:text-neutral-400 focus:border-neutral-400 focus:outline-none disabled:opacity-50"
                  />
                </div>
              </div>

              <button
                type="button"
                disabled={disabled}
                onClick={() => update('keepAspectRatio', !settings.keepAspectRatio)}
                className="inline-flex items-center gap-1.5 text-xs font-medium text-neutral-700 hover:text-neutral-900 cursor-pointer disabled:opacity-50"
              >
                {settings.keepAspectRatio ? (
                  <Lock className="h-3.5 w-3.5 text-neutral-800" />
                ) : (
                  <Unlock className="h-3.5 w-3.5 text-neutral-400" />
                )}
                <span>
                  {settings.keepAspectRatio
                    ? 'Aspect ratio locked (no upscaling)'
                    : 'Exact dimensions (may stretch)'}
                </span>
              </button>
            </div>
          )}

          {settings.resizeMode === 'percentage' && (
            <div className="mt-3">
              <div className="flex items-center justify-between">
                <label htmlFor="scale-pct" className="text-xs text-neutral-600">
                  Scale factor
                </label>
                <span className="text-xs font-semibold tabular-nums text-neutral-900">
                  {settings.percentage}%
                </span>
              </div>
              <input
                id="scale-pct"
                type="range"
                min={10}
                max={100}
                step={5}
                disabled={disabled}
                value={settings.percentage}
                onChange={(e) => update('percentage', Number(e.target.value))}
                className="clean-range mt-2 w-full"
              />
            </div>
          )}
        </div>

        {/* Options Checkboxes */}
        <div className="space-y-2.5 pt-2 border-t border-neutral-100">
          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={disabled}
              checked={settings.keepOriginalIfLarger}
              onChange={(e) => update('keepOriginalIfLarger', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-neutral-900 cursor-pointer"
            />
            <span className="text-xs text-neutral-700 leading-relaxed">
              Keep original if compressed result is larger
              <span className="block text-neutral-400">
                Skipped when resizing or converting formats
              </span>
            </span>
          </label>

          <label className="flex items-start gap-2.5 cursor-pointer">
            <input
              type="checkbox"
              disabled={disabled || settings.engine === 'client'}
              checked={settings.engine === 'client' ? true : settings.stripMetadata}
              onChange={(e) => update('stripMetadata', e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-neutral-300 accent-neutral-900 cursor-pointer disabled:opacity-60"
            />
            <span className="text-xs text-neutral-700 leading-relaxed">
              Strip EXIF metadata
              {settings.engine === 'client' && (
                <span className="block text-neutral-400">Always stripped in browser mode</span>
              )}
            </span>
          </label>
        </div>

        {/* Processing Engine */}
        <div className="pt-3 border-t border-neutral-100">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-neutral-700">Processing engine</span>
            <button
              type="button"
              onClick={onRecheckBackend}
              disabled={backendHealth.checking}
              className="inline-flex items-center gap-1 text-[11px] font-medium text-neutral-500 hover:text-neutral-800 cursor-pointer disabled:opacity-50"
              title="Check if optional Pillow server is running"
            >
              <RefreshCw className={`h-3 w-3 ${backendHealth.checking ? 'animate-spin' : ''}`} />
              Check server
            </button>
          </div>

          <div className="mt-2 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              disabled={disabled}
              onClick={() => update('engine', 'client')}
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:opacity-50 ${
                settings.engine === 'client'
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              Browser
            </button>
            <button
              type="button"
              disabled={disabled || !backendHealth.available}
              onClick={() => update('engine', 'server')}
              title={
                backendHealth.available
                  ? `FastAPI + Pillow ${backendHealth.pillowVersion ?? ''}`.trim()
                  : backendHealth.error ?? 'Start backend/main.py to enable Pillow server mode'
              }
              className={`flex items-center justify-center gap-1.5 rounded-lg border px-2.5 py-2 text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed disabled:opacity-45 ${
                settings.engine === 'server' && backendHealth.available
                  ? 'border-neutral-900 bg-neutral-900 text-white'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-neutral-50'
              }`}
            >
              <Server className="h-3.5 w-3.5" />
              Pillow
            </button>
          </div>

          <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500">
            {backendHealth.available
              ? `Optional Pillow ${backendHealth.pillowVersion ?? ''} server detected. Browser mode keeps files on your device.`
              : 'Running locally in your browser. Files never leave your device.'}
          </p>
        </div>
      </div>
    </aside>
  );
}
