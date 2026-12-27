import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  CloudOff,
  Loader2,
  RefreshCw,
} from 'lucide-react';

export type SyncState =
  | 'connecting'
  | 'saving'
  | 'syncing'
  | 'synced'
  | 'error'
  | 'offline';

export interface TabSyncInfo {
  id: string;
  label: string;
  tabName: string;
  count: number;
  isLoading: boolean;
  error: string | null;
  lastSyncedAt: Date | null;
}

interface SyncStatusIndicatorProps {
  state: SyncState;
  lastSyncedAt: Date | null;
  tabs: TabSyncInfo[];
  hasConnection: boolean;
  onSyncAll: () => void;
  onReconnect: () => void;
}

function formatClockTime(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `${hh}:${mm}`;
}

function formatClockTimeFull(date: Date): string {
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  const ss = String(date.getSeconds()).padStart(2, '0');
  return `${hh}:${mm}:${ss}`;
}

function formatRelativeAge(date: Date | null, nowMs: number): string {
  if (!date) return 'Belum pernah';
  const diffSec = Math.max(0, Math.floor((nowMs - date.getTime()) / 1000));
  if (diffSec < 10) return 'Baru saja';
  if (diffSec < 60) return `${diffSec} dtk lalu`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin} mnt lalu`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr} jam lalu`;
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

const STATE_CONFIG: Record<
  SyncState,
  {
    label: string;
    summary: string;
    textClass: string;
    iconClass: string;
    buttonHoverClass: string;
  }
> = {
  connecting: {
    label: 'Menghubungkan',
    summary: 'Membuka koneksi ke Google Sheets...',
    textClass: 'text-slate-700',
    iconClass: 'text-blue-700',
    buttonHoverClass: 'hover:bg-slate-100',
  },
  saving: {
    label: 'Menyimpan',
    summary: 'Menulis perubahan ke Google Sheets...',
    textClass: 'text-blue-900',
    iconClass: 'text-blue-700',
    buttonHoverClass: 'hover:bg-blue-50',
  },
  syncing: {
    label: 'Menyinkronkan',
    summary: 'Memuat data terbaru dari Google Sheets...',
    textClass: 'text-blue-900',
    iconClass: 'text-blue-700',
    buttonHoverClass: 'hover:bg-blue-50',
  },
  synced: {
    label: 'Tersinkron',
    summary: 'Semua tab terhubung dengan Google Sheets.',
    textClass: 'text-slate-700',
    iconClass: 'text-emerald-600',
    buttonHoverClass: 'hover:bg-slate-100',
  },
  error: {
    label: 'Gagal sinkron',
    summary: 'Ada gangguan saat membaca atau menyimpan data.',
    textClass: 'text-red-800',
    iconClass: 'text-red-600',
    buttonHoverClass: 'hover:bg-red-50',
  },
  offline: {
    label: 'Offline',
    summary: 'Koneksi internet terputus. Perubahan belum dapat disinkronkan.',
    textClass: 'text-amber-900',
    iconClass: 'text-amber-600',
    buttonHoverClass: 'hover:bg-amber-50',
  },
};

export function SyncStatusIndicator({
  state,
  lastSyncedAt,
  tabs,
  hasConnection,
  onSyncAll,
  onReconnect,
}: SyncStatusIndicatorProps) {
  const [open, setOpen] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    setNowMs(Date.now());
    const interval = window.setInterval(() => setNowMs(Date.now()), 15000);
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node)
      ) {
        setOpen(false);
      }
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open]);

  const config = STATE_CONFIG[state];
  const isBusy =
    state === 'connecting' || state === 'saving' || state === 'syncing';

  const renderIcon = (sizeClass = 'h-3.5 w-3.5') => {
    if (state === 'connecting' || state === 'saving') {
      return (
        <Loader2
          className={`${sizeClass} shrink-0 animate-spin ${config.iconClass}`}
          aria-hidden="true"
        />
      );
    }
    if (state === 'syncing') {
      return (
        <RefreshCw
          className={`${sizeClass} shrink-0 animate-spin ${config.iconClass}`}
          aria-hidden="true"
        />
      );
    }
    if (state === 'offline') {
      return (
        <CloudOff
          className={`${sizeClass} shrink-0 ${config.iconClass}`}
          aria-hidden="true"
        />
      );
    }
    if (state === 'error') {
      return (
        <AlertCircle
          className={`${sizeClass} shrink-0 ${config.iconClass}`}
          aria-hidden="true"
        />
      );
    }
    return (
      <CheckCircle2
        className={`${sizeClass} shrink-0 ${config.iconClass}`}
        aria-hidden="true"
      />
    );
  };

  return (
    <div ref={containerRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={`Status sinkronisasi: ${config.label}${
          lastSyncedAt && state === 'synced'
            ? `, terakhir pukul ${formatClockTime(lastSyncedAt)}`
            : ''
        }`}
        className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium transition-colors ${config.textClass} ${config.buttonHoverClass}`}
      >
        {renderIcon('h-3.5 w-3.5')}
        <span className="hidden md:inline">{config.label}</span>
        {state === 'synced' && lastSyncedAt && (
          <span className="hidden font-mono text-[11px] tabular-nums text-slate-500 lg:inline">
            {formatClockTime(lastSyncedAt)}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Detail status sinkronisasi"
          className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-slate-200 bg-white shadow-lg shadow-slate-900/10 sm:w-80"
        >
          <div className="border-b border-slate-100 px-4 py-3.5">
            <div className="flex items-start gap-2.5">
              <div className="mt-0.5">{renderIcon('h-4 w-4')}</div>
              <div className="min-w-0 flex-1">
                <p className={`text-sm font-semibold ${config.textClass}`}>
                  {config.label}
                </p>
                <p className="mt-0.5 text-xs text-slate-600">{config.summary}</p>
                {lastSyncedAt && (
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Sinkron terakhir:{' '}
                    <span className="font-mono tabular-nums text-slate-700">
                      {formatClockTimeFull(lastSyncedAt)}
                    </span>
                    <span className="mx-1" aria-hidden="true">
                      ·
                    </span>
                    {formatRelativeAge(lastSyncedAt, nowMs)}
                  </p>
                )}
              </div>
            </div>
          </div>

          {hasConnection && tabs.length > 0 && (
            <div className="divide-y divide-slate-100 px-4 py-1">
              {tabs.map((tab) => (
                <div
                  key={tab.id}
                  className="flex items-start justify-between gap-3 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-medium text-slate-900">
                      {tab.label}
                    </p>
                    <p className="truncate text-[11px] text-slate-500">
                      Tab: {tab.tabName}
                      {!tab.error && (
                        <>
                          <span className="mx-1" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-mono tabular-nums">
                            {tab.count}
                          </span>{' '}
                          baris
                        </>
                      )}
                    </p>
                    {tab.error && (
                      <p className="mt-0.5 text-[11px] text-red-700">
                        {tab.error}
                      </p>
                    )}
                  </div>
                  <div className="shrink-0 pt-0.5 text-right text-[11px]">
                    {tab.isLoading ? (
                      <span className="inline-flex items-center gap-1 font-medium text-blue-700">
                        <Loader2
                          className="h-3 w-3 animate-spin"
                          aria-hidden="true"
                        />
                        Memuat
                      </span>
                    ) : tab.error ? (
                      <span className="font-semibold text-red-700">Gagal</span>
                    ) : tab.lastSyncedAt ? (
                      <span className="font-mono tabular-nums text-emerald-700">
                        {formatClockTime(tab.lastSyncedAt)}
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="border-t border-slate-100 px-4 py-3">
            <button
              type="button"
              disabled={isBusy || state === 'offline'}
              onClick={() => {
                if (hasConnection) {
                  onSyncAll();
                } else {
                  onReconnect();
                }
                setOpen(false);
              }}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isBusy ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              {hasConnection ? 'Sinkronkan Semua Sekarang' : 'Coba Hubungkan Lagi'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
