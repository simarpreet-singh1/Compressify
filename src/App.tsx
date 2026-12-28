import { useCallback, useEffect, useState } from 'react';
import { Header } from './components/Header';
import { ImageCompressorView } from './components/ImageCompressorView';
import { ToastContainer } from './components/ToastContainer';
import { ZipToolView } from './components/ZipToolView';
import { checkBackendHealth } from './services/serverCompressor';
import {
  DEFAULT_COMPRESSION_SETTINGS,
  type AppTab,
  type BackendHealth,
  type CompressionSettings,
  type ToastMessage,
  type ToastVariant,
} from './types';
import { createId } from './utils/format';

export default function App() {
  const [activeTab, setActiveTab] = useState<AppTab>('images');
  const [settings, setSettings] = useState<CompressionSettings>(
    DEFAULT_COMPRESSION_SETTINGS
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);
  const [backendHealth, setBackendHealth] = useState<BackendHealth>({
    available: false,
    checking: false,
  });

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback(
    (variant: ToastVariant, title: string, description?: string) => {
      const id = createId();
      setToasts((prev) => [...prev.slice(-3), { id, variant, title, description }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, variant === 'error' ? 6000 : 4200);
    },
    []
  );

  const probeBackend = useCallback(async (showFeedback = false) => {
    setBackendHealth((prev) => ({ ...prev, checking: true }));
    const health = await checkBackendHealth();
    setBackendHealth(health);

    if (!health.available) {
      setSettings((prev) =>
        prev.engine === 'server' ? { ...prev, engine: 'client' } : prev
      );
    }

    if (showFeedback) {
      if (health.available) {
        notify(
          'success',
          'Pillow server connected',
          `FastAPI + Pillow ${health.pillowVersion ?? ''} is ready.`
        );
      } else {
        notify(
          'info',
          'Using browser engine',
          health.error
            ? `${health.error} All processing stays local.`
            : 'Optional Pillow server is not running. All processing stays local.'
        );
      }
    }
  }, [notify]);

  useEffect(() => {
    void probeBackend(false);
  }, [probeBackend]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F9FA] text-neutral-900">
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        engine={settings.engine}
        backendHealth={backendHealth}
      />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        {activeTab === 'images' ? (
          <ImageCompressorView
            settings={settings}
            backendHealth={backendHealth}
            onSettingsChange={setSettings}
            onRecheckBackend={() => void probeBackend(true)}
            onNotify={notify}
          />
        ) : (
          <ZipToolView onNotify={notify} />
        )}
      </main>

      <footer className="border-t border-neutral-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-2 px-4 py-4 text-xs text-neutral-500 sm:flex-row sm:px-6">
          <span>Compressify — fast, minimal image &amp; file compression.</span>
          <span>Client-side processing by default · MIT Licensed</span>
        </div>
      </footer>

      <ToastContainer toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}
