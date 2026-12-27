import { useState, useEffect, useCallback } from 'react';
import {
  Check,
  ExternalLink,
  FileSpreadsheet,
  FolderOpen,
  Link2,
  Loader2,
  Plus,
  RefreshCw,
  Table2,
  Unlink,
} from 'lucide-react';
import {
  ConfirmDialogState,
  DriveSpreadsheetFile,
  SHEET_HEADERS,
  SpreadsheetConnection,
  SpreadsheetMetadata,
} from '../types/service';
import {
  createServiceSpreadsheet,
  extractSpreadsheetId,
  getSpreadsheetMetadata,
  initializeSheetHeaders,
  listAppSpreadsheets,
  UnauthorizedError,
} from '../lib/sheetsApi';
import { formatModifiedDateID } from '../utils/datetime';

interface SheetSetupViewProps {
  token: string;
  connection: SpreadsheetConnection | null;
  recordCount: number;
  hasExpectedHeaders: boolean;
  onSelectConnection: (conn: SpreadsheetConnection) => void;
  onDisconnect: () => void;
  onRefreshData: () => Promise<void>;
  onUnauthorized: () => void;
  onRequestConfirm: (dialog: ConfirmDialogState) => void;
  onNotify: (type: 'success' | 'error', message: string) => void;
}

export function SheetSetupView({
  token,
  connection,
  recordCount,
  hasExpectedHeaders,
  onSelectConnection,
  onDisconnect,
  onRefreshData,
  onUnauthorized,
  onRequestConfirm,
  onNotify,
}: SheetSetupViewProps) {
  const [newSheetTitle, setNewSheetTitle] = useState('Database Pelayanan Mahasiswa');
  const [isCreating, setIsCreating] = useState(false);

  const [urlInput, setUrlInput] = useState('');
  const [isCheckingUrl, setIsCheckingUrl] = useState(false);
  const [urlError, setUrlError] = useState<string | null>(null);
  const [pendingMeta, setPendingMeta] = useState<SpreadsheetMetadata | null>(null);
  const [selectedTabName, setSelectedTabName] = useState('');

  const [driveFiles, setDriveFiles] = useState<DriveSpreadsheetFile[]>([]);
  const [isLoadingFiles, setIsLoadingFiles] = useState(false);
  const [filesLoaded, setFilesLoaded] = useState(false);

  const loadDriveFiles = useCallback(async () => {
    setIsLoadingFiles(true);
    try {
      const files = await listAppSpreadsheets(token);
      setDriveFiles(files);
      setFilesLoaded(true);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        onUnauthorized();
        return;
      }
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal memuat daftar spreadsheet dari Google Drive.'
      );
    } finally {
      setIsLoadingFiles(false);
    }
  }, [token, onUnauthorized, onNotify]);

  useEffect(() => {
    if (!filesLoaded) {
      void loadDriveFiles();
    }
  }, [filesLoaded, loadDriveFiles]);

  const handleCreateSpreadsheet = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newSheetTitle.trim() || 'Database Pelayanan Mahasiswa';
    setIsCreating(true);
    try {
      const created = await createServiceSpreadsheet(token, title);
      onSelectConnection(created);
      setFilesLoaded(false);
      onNotify('success', `Spreadsheet "${created.spreadsheetTitle}" berhasil dibuat dan terhubung.`);
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        onUnauthorized();
        return;
      }
      onNotify(
        'error',
        err instanceof Error ? err.message : 'Gagal membuat spreadsheet baru.'
      );
    } finally {
      setIsCreating(false);
    }
  };

  const inspectSpreadsheet = async (spreadsheetId: string) => {
    setIsCheckingUrl(true);
    setUrlError(null);
    setPendingMeta(null);
    try {
      const meta = await getSpreadsheetMetadata(token, spreadsheetId);
      setPendingMeta(meta);
      setSelectedTabName(meta.sheets[0]?.title ?? '');
    } catch (err) {
      if (err instanceof UnauthorizedError) {
        onUnauthorized();
        return;
      }
      setUrlError(
        err instanceof Error
          ? err.message
          : 'Tidak dapat mengakses spreadsheet tersebut. Pastikan ID benar dan Anda memiliki izin edit.'
      );
    } finally {
      setIsCheckingUrl(false);
    }
  };

  const handleCheckUrl = async (e: React.FormEvent) => {
    e.preventDefault();
    const id = extractSpreadsheetId(urlInput);
    if (!id) {
      setUrlError('Format URL atau ID Spreadsheet Google tidak valid.');
      return;
    }
    await inspectSpreadsheet(id);
  };

  const handleConfirmPendingSheet = () => {
    if (!pendingMeta || !selectedTabName) return;
    const tab = pendingMeta.sheets.find((s) => s.title === selectedTabName);
    if (!tab) return;
    onSelectConnection({
      spreadsheetId: pendingMeta.spreadsheetId,
      spreadsheetTitle: pendingMeta.title,
      sheetId: tab.sheetId,
      sheetName: tab.title,
    });
    setPendingMeta(null);
    setUrlInput('');
    onNotify('success', `Terhubung ke "${pendingMeta.title}" (tab: ${tab.title}).`);
  };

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
          await initializeSheetHeaders(token, connection.spreadsheetId, connection.sheetName);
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
    <div className="space-y-8">
      <div>
        <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
          Pengaturan Database Spreadsheet
        </h2>
        <p className="mt-1 text-sm text-slate-600">
          Pilih Google Spreadsheet yang digunakan sebagai penyimpanan utama data pelayanan mahasiswa.
        </p>
      </div>

      {/* Active connection overview */}
      {connection && (
        <section className="rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 px-6 py-5">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                <FileSpreadsheet className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-display text-base font-semibold text-slate-900">
                    {connection.spreadsheetTitle}
                  </h3>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    Terhubung
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  Tab aktif: <span className="font-medium text-slate-700">{connection.sheetName}</span>
                  <span className="mx-1.5" aria-hidden="true">·</span>
                  <span className="font-mono tabular-nums text-slate-700">{recordCount}</span> data tercatat
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <a
                href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(connection.spreadsheetId)}/edit`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                Buka di Google Sheets
              </a>
              <button
                type="button"
                onClick={() => {
                  onRequestConfirm({
                    title: 'Putuskan Koneksi Spreadsheet?',
                    description: `Aplikasi akan berhenti terhubung ke "${connection.spreadsheetTitle}". Data di dalam Google Sheets tetap aman dan tidak akan dihapus.`,
                    confirmLabel: 'Putuskan Koneksi',
                    variant: 'danger',
                    onConfirm: () => {
                      onDisconnect();
                      onNotify('success', 'Koneksi spreadsheet berhasil diputuskan.');
                    },
                  });
                }}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-xs font-medium text-red-700 transition-colors hover:bg-red-50"
              >
                <Unlink className="h-3.5 w-3.5" aria-hidden="true" />
                Putuskan
              </button>
            </div>
          </div>

          {!hasExpectedHeaders && (
            <div className="flex flex-wrap items-center justify-between gap-4 bg-amber-50 px-6 py-4">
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
            <p className="text-xs font-medium text-slate-500">Struktur Kolom Database (A1:J1)</p>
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
      )}

      {/* Create & Connect options */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Option 1: Create new formatted spreadsheet */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-blue-50 text-blue-800">
              <Plus className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              Buat Spreadsheet Baru Otomatis
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Membuat file Google Sheets baru lengkap dengan header kolom terformat,
              baris judul terkunci, filter aktif, dan format teks agar angka nol di
              depan NIM tidak hilang.
            </p>
          </div>

          <form onSubmit={handleCreateSpreadsheet} className="mt-6 space-y-3">
            <div>
              <label
                htmlFor="new-sheet-title"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Spreadsheet
              </label>
              <input
                id="new-sheet-title"
                type="text"
                value={newSheetTitle}
                onChange={(e) => setNewSheetTitle(e.target.value)}
                placeholder="Database Pelayanan Mahasiswa"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
            <button
              type="submit"
              disabled={isCreating}
              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
            >
              {isCreating ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Membuat Spreadsheet...
                </>
              ) : (
                <>
                  <FileSpreadsheet className="h-4 w-4" />
                  Buat &amp; Hubungkan Spreadsheet
                </>
              )}
            </button>
          </form>
        </section>

        {/* Option 2: Connect existing spreadsheet by URL or ID */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-100 text-slate-700">
              <Link2 className="h-5 w-5" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              Hubungkan Spreadsheet yang Sudah Ada
            </h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
              Tempel tautan (URL) atau ID Google Spreadsheet yang sudah Anda miliki,
              lalu pilih tab sheet yang ingin digunakan sebagai database.
            </p>
          </div>

          <form onSubmit={handleCheckUrl} className="mt-6 space-y-3">
            <div>
              <label
                htmlFor="existing-sheet-url"
                className="block text-xs font-medium text-slate-700"
              >
                URL atau ID Google Spreadsheet
              </label>
              <input
                id="existing-sheet-url"
                type="text"
                value={urlInput}
                onChange={(e) => {
                  setUrlInput(e.target.value);
                  setUrlError(null);
                }}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            {urlError && (
              <p className="text-xs text-red-700" role="alert">
                {urlError}
              </p>
            )}

            <button
              type="submit"
              disabled={isCheckingUrl || !urlInput.trim()}
              className="inline-flex w-full items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-50"
            >
              {isCheckingUrl ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memeriksa Spreadsheet...
                </>
              ) : (
                <>
                  <Link2 className="h-4 w-4" />
                  Periksa &amp; Pilih Tab
                </>
              )}
            </button>
          </form>
        </section>
      </div>

      {/* Tab selector after inspecting a spreadsheet */}
      {pendingMeta && (
        <section className="rounded-xl border border-blue-200 bg-blue-50/50 p-6">
          <h3 className="font-display text-base font-semibold text-slate-900">
            Pilih Tab pada &ldquo;{pendingMeta.title}&rdquo;
          </h3>
          <p className="mt-1 text-sm text-slate-600">
            Ditemukan {pendingMeta.sheets.length} tab di dalam spreadsheet ini.
          </p>

          <div className="mt-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[240px] flex-1">
              <label
                htmlFor="tab-select"
                className="block text-xs font-medium text-slate-700"
              >
                Nama Tab Sheet
              </label>
              <select
                id="tab-select"
                value={selectedTabName}
                onChange={(e) => setSelectedTabName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {pendingMeta.sheets.map((tab) => (
                  <option key={tab.sheetId} value={tab.title}>
                    {tab.title}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleConfirmPendingSheet}
              className="whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              Gunakan Tab Ini
            </button>
            <button
              type="button"
              onClick={() => setPendingMeta(null)}
              className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
            >
              Batal
            </button>
          </div>
        </section>
      )}

      {/* Existing spreadsheets created/opened by this app */}
      <section className="rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div className="flex items-center gap-2.5">
            <FolderOpen className="h-4 w-4 text-slate-500" aria-hidden="true" />
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Spreadsheet Aplikasi di Google Drive
            </h3>
          </div>
          <button
            type="button"
            onClick={loadDriveFiles}
            disabled={isLoadingFiles}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${isLoadingFiles ? 'animate-spin' : ''}`} />
            Muat Ulang
          </button>
        </div>

        {isLoadingFiles && driveFiles.length === 0 ? (
          <div className="divide-y divide-slate-100 px-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between py-3.5">
                <div className="h-4 w-56 animate-pulse rounded bg-slate-200" />
                <div className="h-7 w-20 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : driveFiles.length === 0 ? (
          <div className="px-6 py-10 text-center">
            <p className="text-sm font-medium text-slate-700">
              Belum ada spreadsheet yang dibuat melalui aplikasi ini
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Buat spreadsheet baru di atas atau tempel URL spreadsheet Anda yang sudah ada.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {driveFiles.map((file) => {
              const isActive = connection?.spreadsheetId === file.id;
              return (
                <li
                  key={file.id}
                  className="flex flex-wrap items-center justify-between gap-4 px-6 py-3.5 transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">
                      {file.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 tabular-nums">
                      Diubah {formatModifiedDateID(file.modifiedTime)}
                    </p>
                  </div>
                  {isActive ? (
                    <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 whitespace-nowrap">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                      Aktif
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void inspectSpreadsheet(file.id)}
                      className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
                    >
                      Pilih
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}
