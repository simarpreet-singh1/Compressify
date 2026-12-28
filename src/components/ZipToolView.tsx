import { useState } from 'react';
import { FolderOpen, PackagePlus } from 'lucide-react';
import type { ToastVariant, ZipSubTab } from '../types';
import { ZipCreatorPanel } from './ZipCreatorPanel';
import { ZipExtractorPanel } from './ZipExtractorPanel';

interface ZipToolViewProps {
  onNotify: (variant: ToastVariant, title: string, description?: string) => void;
}

export function ZipToolView({ onNotify }: ZipToolViewProps) {
  const [subTab, setSubTab] = useState<ZipSubTab>('create');

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-neutral-900">
            ZIP Archive
          </h1>
          <p className="mt-1 text-sm text-neutral-500">
            Create compressed ZIP archives or inspect and extract existing archives locally.
          </p>
        </div>

        <div className="inline-flex w-fit rounded-lg border border-neutral-200 bg-neutral-50 p-1">
          <button
            type="button"
            onClick={() => setSubTab('create')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'create'
                ? 'bg-white text-neutral-900 border border-neutral-200/80 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
            }`}
          >
            <PackagePlus className="h-4 w-4" />
            Create ZIP
          </button>
          <button
            type="button"
            onClick={() => setSubTab('extract')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              subTab === 'extract'
                ? 'bg-white text-neutral-900 border border-neutral-200/80 shadow-xs'
                : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
            }`}
          >
            <FolderOpen className="h-4 w-4" />
            Extract ZIP
          </button>
        </div>
      </div>

      {subTab === 'create' ? (
        <ZipCreatorPanel onNotify={onNotify} />
      ) : (
        <ZipExtractorPanel onNotify={onNotify} />
      )}
    </section>
  );
}
