import { formatBytes, formatSavingsLabel } from '../utils/format';

interface StatsSummaryBarProps {
  totalFiles: number;
  completedFiles: number;
  originalBytes: number;
  compressedBytes: number;
}

export function StatsSummaryBar({
  totalFiles,
  completedFiles,
  originalBytes,
  compressedBytes,
}: StatsSummaryBarProps) {
  const savedBytes = originalBytes - compressedBytes;
  const isReduced = savedBytes > 0;
  const isIncreased = savedBytes < 0;

  return (
    <div className="grid grid-cols-2 gap-3 rounded-xl border border-neutral-200 bg-white p-4 sm:grid-cols-4">
      <div>
        <p className="text-xs font-medium text-neutral-500">Processed</p>
        <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
          {completedFiles} / {totalFiles}
        </p>
      </div>
      <div>
        <p className="text-xs font-medium text-neutral-500">Original size</p>
        <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
          {formatBytes(originalBytes)}
        </p>
      </div>
      <div>
        <p className="text-xs font-medium text-neutral-500">Compressed size</p>
        <p className="mt-1 text-base font-semibold tabular-nums text-neutral-900">
          {completedFiles > 0 ? formatBytes(compressedBytes) : '—'}
        </p>
      </div>
      <div>
        <p className="text-xs font-medium text-neutral-500">
          {isIncreased ? 'Size change' : 'Total saved'}
        </p>
        <p
          className={`mt-1 text-base font-semibold tabular-nums ${
            completedFiles === 0
              ? 'text-neutral-400'
              : isReduced
              ? 'text-emerald-700'
              : isIncreased
              ? 'text-amber-700'
              : 'text-neutral-700'
          }`}
        >
          {completedFiles > 0 ? (
            <>
              {formatSavingsLabel(originalBytes, compressedBytes)}
              {isReduced && (
                <span className="ml-1.5 text-xs font-medium text-emerald-600">
                  ({formatBytes(savedBytes)})
                </span>
              )}
            </>
          ) : (
            '—'
          )}
        </p>
      </div>
    </div>
  );
}
