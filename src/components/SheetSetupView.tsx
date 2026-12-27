import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  RefreshCw,
  Table2,
} from 'lucide-react';
import {
  ConfirmDialogState,
  SHEET_HEADERS,
  SheetTabInfo,
  SpreadsheetConnection,
} from '../types/service';
import {
  FIXED_SPREADSHEET_ID,
  initializeSheetHeaders,
  UnauthorizedError,
} from '../lib/sheetsApi';
import type { SyncState } from './SyncStatusIndicator';

interface SheetSetupViewProps {
  token: string;
  connection: SpreadsheetConnection | null;
  availableTabs: SheetTabInfo[];
  recordCount: number;
  hasExpectedHeaders: boolean;
  isLoading: boolean;
  lastSyncedAt?: Date | null;
  syncState?: SyncState;
  onSelectTab: (tab: SheetTabInfo) => void;
  onRefreshData: () => Promise<void>;
  onReconnect: () => Promise<void>;
  onUnauthorized: () => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function SheetSetupView({
  token,
  connection,
  availableTabs,
  recordCount,
  hasExpectedHeaders,
  isLoading,
  lastSyncedAt,
  syncState,
  onSelectTab,
  onRefreshData,
  onReconnect,
  onUnauthorized,
  onRequestConfirm,
  onNotify,
}: SheetSetupViewProps) {
  const spreadsheetId = connection?.spreadsheetId ?? FIXED_SPREADSHEET_ID;

  const handleInitializeHeaders = () => {
    if (!connection) return;
    onRequestConfirm({
      title: 'Pasang Header Kolom di Baris 1?',
      description: `Akan menulis 10 nama kolom standar pada baris pertama (A1:J1) tab "${connection.sheetName}" di spreadsheet "${connection.spreadsheetTitle}".`,
      details: [
        { label: 'Spreadsheet', after: connection.spreadsheetTitle },
        { label: 'Tab', after: connection.sheetName },
        { label: 'Kolom A–J', after: SHEET_HEADERS.join(', ') },
      ],
      warningNote:
        'Isi yang saat ini berada pada sel A1 sampai J1 akan diganti dengan nama kolom standar.',
      confirmLabel: 'Pasang Header',
      variant: 'primary',
      onConfirm: async () => {
        try {
          await initializeSheetHeaders(
            token,
            connection.spreadsheetId,
            connection.sheetName
          );
          await onRefreshData();
          onNotify('success', 'Header kolom berhasil dipasang pada baris 1.');
        } catch (err) {
          if (err instanceof UnauthorizedError) {
            onUnauthorized();
            return;
          }
          onNotify(
            'error',
            err instanceof Error ? err.message : 'Gagal memasang header kolom.'
          );
          throw err;
        }
      },
    });
  };

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Database Google Sheets
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Semua perangkat dan akun yang login otomatis menggunakan satu spreadsheet database bersama di bawah ini.
        </p>
      </div>

      {/* Fixed Spreadsheet Info Card */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
          <div className="flex items-start gap-3 min-w-0">
            <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
              <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-display text-base font-semibold text-slate-900">
                  {connection?.spreadsheetTitle ?? 'Database Pelayanan Mahasiswa'}
                </h3>
                {connection && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Terhubung
                  </span>
                )}
              </div>
              <p className="mt-1 break-all font-mono text-xs text-slate-600">
                ID: {spreadsheetId}
              </p>
              {connection && (
                <p className="mt-1 text-xs text-slate-500">
                  Tab aktif:{' '}
                  <span className="font-medium text-slate-700">{connection.sheetName}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">{recordCount}</span>{' '}
                  data tercatat
                  {lastSyncedAt && (
                    <>
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      {syncState === 'offline'
                        ? 'Offline'
                        : syncState === 'error'
                          ? 'Sinkron terakhir '
                          : 'Tersinkron '}
                      <span className="font-mono tabular-nums text-slate-700">
                        {new Intl.DateTimeFormat('id-ID', {
                          hour: '2-digit',
                          minute: '2-digit',
                          second: '2-digit',
                        })
                          .format(lastSyncedAt)
                          .replace(/\./g, ':')}
                      </span>
                    </>
                  )}
                </p>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void onReconnect()}
              disabled={isLoading}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isLoading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Muat Ulang
            </button>
            <a
              href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(spreadsheetId)}/edit`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
              Buka di Google Sheets
            </a>
          </div>
        </div>

        {/* Tab selector if spreadsheet has multiple tabs */}
        {connection && availableTabs.length > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
            <div>
              <label
                htmlFor="fixed-sheet-tab"
                className="block text-xs font-semibold text-slate-800"
              >
                Pilih Tab Sheet
              </label>
              <p className="mt-0.5 text-xs text-slate-500">
                Ditemukan {availableTabs.length} tab pada spreadsheet ini.
              </p>
            </div>
            <select
              id="fixed-sheet-tab"
              value={connection.sheetName}
              onChange={(e) => {
                const chosen = availableTabs.find((t) => t.title === e.target.value);
                if (chosen) onSelectTab(chosen);
              }}
              className="min-w-[200px] rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              {availableTabs.map((tab) => (
                <option key={tab.sheetId} value={tab.title}>
                  {tab.title}
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Header mismatch warning */}
        {connection && !hasExpectedHeaders && !isLoading && (
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-amber-100 bg-amber-50 px-6 py-4">
            <div className="max-w-2xl text-sm text-amber-900">
              <p className="font-semibold">Header kolom belum sesuai format standar</p>
              <p className="mt-0.5 text-xs text-amber-800">
                Klik tombol di samping untuk memasang 10 header kolom otomatis pada baris 1 ({SHEET_HEADERS.join(' · ')}).
              </p>
            </div>
            <button
              type="button"
              onClick={handleInitializeHeaders}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-amber-700 px-3.5 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800"
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Pasang Header Otomatis
            </button>
          </div>
        )}

        <div className="px-6 py-4">
          <p className="text-xs font-medium text-slate-500">
            Struktur Kolom Database (A1:J1)
          </p>
          <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1.5 text-xs text-slate-700">
            {SHEET_HEADERS.map((header, idx) => (
              <span key={header} className="inline-flex items-center gap-1">
                <span className="font-mono text-[11px] font-semibold text-blue-800">
                  {String.fromCharCode(65 + idx)}
                </span>
                <span>{header}</span>
                {idx < SHEET_HEADERS.length - 1 && (
                  <span className="ml-2 text-slate-300" aria-hidden="true">·</span>
                )}
              </span>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
