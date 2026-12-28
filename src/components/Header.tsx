import { FileArchive, Image as ImageIcon, ShieldCheck, Server } from 'lucide-react';
import type { AppTab, BackendHealth, ProcessingEngine } from '../types';

interface HeaderProps {
  activeTab: AppTab;
  onTabChange: (tab: AppTab) => void;
  engine: ProcessingEngine;
  backendHealth: BackendHealth;
}

export function Header({ activeTab, onTabChange, engine, backendHealth }: HeaderProps) {
  const isServerActive = engine === 'server' && backendHealth.available;

  return (
    <header className="sticky top-0 z-30 border-b border-neutral-200 bg-white">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={() => onTabChange('images')}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-neutral-400 rounded-lg"
        >
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              className="h-4 w-4"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 9h14M5 15h14M12 3v4M12 21v-4M9.5 5.5L12 7.5l2.5-2M9.5 18.5L12 16.5l2.5 2" />
            </svg>
          </span>
          <span className="text-[15px] font-semibold tracking-tight text-neutral-900">
            Compressify
          </span>
        </button>

        {/* Primary Navigation */}
        <nav
          aria-label="Primary tools"
          className="flex items-center gap-1 rounded-lg border border-neutral-200 bg-neutral-50 p-1"
        >
          <button
            type="button"
            onClick={() => onTabChange('images')}
            aria-current={activeTab === 'images' ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'images'
                ? 'bg-white text-neutral-900 shadow-xs border border-neutral-200/80'
                : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
            }`}
          >
            <ImageIcon className="h-4 w-4" />
            <span>Images</span>
          </button>
          <button
            type="button"
            onClick={() => onTabChange('zip')}
            aria-current={activeTab === 'zip' ? 'page' : undefined}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors cursor-pointer ${
              activeTab === 'zip'
                ? 'bg-white text-neutral-900 shadow-xs border border-neutral-200/80'
                : 'text-neutral-600 hover:text-neutral-900 border border-transparent'
            }`}
          >
            <FileArchive className="h-4 w-4" />
            <span>ZIP Archive</span>
          </button>
        </nav>

        {/* Privacy / Processing Mode Indicator */}
        <div
          className="hidden sm:inline-flex items-center gap-1.5 rounded-full border border-neutral-200 bg-neutral-50 px-3 py-1 text-xs font-medium text-neutral-600"
          title={
            isServerActive
              ? 'Images are processed by your local FastAPI + Pillow server.'
              : 'All compression runs directly in your browser. Files never leave your device.'
          }
        >
          {isServerActive ? (
            <>
              <Server className="h-3.5 w-3.5 text-neutral-700" />
              <span>Pillow server</span>
            </>
          ) : (
            <>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              <span>Local &amp; private</span>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
