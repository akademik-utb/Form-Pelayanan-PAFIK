import { useMemo } from 'react';
import {
  ArrowRight,
  ExternalLink,
  FileSpreadsheet,
  Plus,
} from 'lucide-react';
import {
  ServiceRecord,
  SpreadsheetConnection,
  STAFF_USERS,
} from '../types/service';
import {
  computeAverageDuration,
  isThisMonth,
  isThisWeek,
  isToday,
  parseDateTimeID,
} from '../utils/datetime';
import { ProgressLabel } from './ProgressLabel';

interface OverviewViewProps {
  connection: SpreadsheetConnection;
  records: ServiceRecord[];
  isLoading: boolean;
  onGoToForm: () => void;
  onGoToRecords: () => void;
  onSelectRecord: (record: ServiceRecord) => void;
}

export function OverviewView({
  connection,
  records,
  isLoading,
  onGoToForm,
  onGoToRecords,
  onSelectRecord,
}: OverviewViewProps) {
  const stats = useMemo(() => {
    const total = records.length;
    const perHari = records.filter((r) => isToday(r.waktuMasuk)).length;
    const perMinggu = records.filter((r) => isThisWeek(r.waktuMasuk)).length;
    const perBulan = records.filter((r) => isThisMonth(r.waktuMasuk)).length;
    const menunggu = records.filter((r) => r.progress === 'Menunggu').length;
    const diproses = records.filter((r) => r.progress === 'Diproses').length;
    const selesai = records.filter((r) => r.progress === 'Selesai').length;
    const dibatalkan = records.filter((r) => r.progress === 'Dibatalkan').length;
    const avgDuration = computeAverageDuration(records);

    const perUser = STAFF_USERS.map((name) => {
      const userRecords = records.filter(
        (r) => r.user.trim().toLowerCase() === name.toLowerCase()
      );
      const userDone = userRecords.filter((r) => r.progress === 'Selesai').length;
      const userAvg = computeAverageDuration(userRecords);
      return {
        name,
        total: userRecords.length,
        selesai: userDone,
        avgDuration: userAvg.label,
      };
    });

    return {
      total,
      perHari,
      perMinggu,
      perBulan,
      menunggu,
      diproses,
      selesai,
      dibatalkan,
      avgDuration,
      perUser,
    };
  }, [records]);

  const recentRecords = useMemo(() => {
    return [...records]
      .sort((a, b) => {
        const tA = parseDateTimeID(a.waktuMasuk)?.getTime() ?? a.rowNumber;
        const tB = parseDateTimeID(b.waktuMasuk)?.getTime() ?? b.rowNumber;
        return tB - tA;
      })
      .slice(0, 6);
  }, [records]);

  const pct = (value: number) =>
    stats.total > 0 ? Math.round((value / stats.total) * 100) : 0;

  return (
    <div className="space-y-8">
      {/* Header banner */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Ringkasan Pelayanan
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Total {stats.total} pelayanan tercatat
            <span className="mx-1.5" aria-hidden="true">·</span>
            Database:{' '}
            <span className="font-medium text-slate-900">
              {connection.spreadsheetTitle}
            </span>{' '}
            ({connection.sheetName})
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <a
            href={`https://docs.google.com/spreadsheets/d/${encodeURIComponent(connection.spreadsheetId)}/edit`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
          >
            <ExternalLink className="h-4 w-4" aria-hidden="true" />
            Buka Sheet
          </a>
          <button
            type="button"
            onClick={onGoToForm}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Input Pelayanan Baru
          </button>
        </div>
      </div>

      {/* Period & average duration KPI strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white lg:grid-cols-4 lg:divide-x lg:divide-y-0">
        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Per Hari (Hari Ini)</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {isLoading ? '—' : stats.perHari}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Pengajuan masuk hari ini
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Per Minggu (Minggu Ini)</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-slate-900">
            {isLoading ? '—' : stats.perMinggu}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Senin sampai Minggu
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Per Bulan (Bulan Ini)</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-blue-900">
            {isLoading ? '—' : stats.perBulan}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Dari total {stats.total} pelayanan
          </p>
        </div>

        <div className="p-5">
          <p className="text-xs font-medium text-slate-500">Rata-rata Durasi</p>
          <p className="mt-2 font-mono text-3xl font-semibold tabular-nums text-emerald-700">
            {isLoading ? '—' : stats.avgDuration.label}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            {stats.avgDuration.sampleCount > 0
              ? `Dari ${stats.avgDuration.sampleCount} layanan selesai`
              : 'Belum ada layanan selesai'}
          </p>
        </div>
      </div>

      {/* Status progress distribution + Per User summary */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Status breakdown */}
        <section className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-6">
          <div>
            <div className="flex items-center justify-between gap-2">
              <h3 className="font-display text-sm font-semibold text-slate-900">
                Status Progress Keseluruhan
              </h3>
              <span className="font-mono text-xs tabular-nums text-slate-500">
                {stats.total} data
              </span>
            </div>

            <div className="mt-4 grid grid-cols-2 gap-x-6 gap-y-4 sm:grid-cols-4 lg:grid-cols-2">
              <div>
                <p className="text-xs text-slate-500">Menunggu</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-slate-800">
                  {isLoading ? '—' : stats.menunggu}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {pct(stats.menunggu)}%
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Diproses</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">
                  {isLoading ? '—' : stats.diproses}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {pct(stats.diproses)}%
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Selesai</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-700">
                  {isLoading ? '—' : stats.selesai}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {pct(stats.selesai)}%
                  </span>
                </p>
              </div>
              <div>
                <p className="text-xs text-slate-500">Dibatalkan</p>
                <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700">
                  {isLoading ? '—' : stats.dibatalkan}
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    {pct(stats.dibatalkan)}%
                  </span>
                </p>
              </div>
            </div>
          </div>

          <div className="mt-6">
            <div className="flex h-3 w-full overflow-hidden rounded-full bg-slate-100">
              {stats.total > 0 && (
                <>
                  {stats.selesai > 0 && (
                    <div
                      className="h-full bg-emerald-600 transition-all"
                      style={{ width: `${(stats.selesai / stats.total) * 100}%` }}
                      title={`Selesai: ${stats.selesai}`}
                    />
                  )}
                  {stats.diproses > 0 && (
                    <div
                      className="h-full bg-amber-500 transition-all"
                      style={{ width: `${(stats.diproses / stats.total) * 100}%` }}
                      title={`Diproses: ${stats.diproses}`}
                    />
                  )}
                  {stats.menunggu > 0 && (
                    <div
                      className="h-full bg-slate-400 transition-all"
                      style={{ width: `${(stats.menunggu / stats.total) * 100}%` }}
                      title={`Menunggu: ${stats.menunggu}`}
                    />
                  )}
                  {stats.dibatalkan > 0 && (
                    <div
                      className="h-full bg-red-500 transition-all"
                      style={{ width: `${(stats.dibatalkan / stats.total) * 100}%` }}
                      title={`Dibatalkan: ${stats.dibatalkan}`}
                    />
                  )}
                </>
              )}
            </div>
            <p className="mt-2 text-xs text-slate-500">
              Tingkat penyelesaian saat ini: {pct(stats.selesai)}%
            </p>
          </div>
        </section>

        {/* Per User breakdown */}
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
            <h3 className="font-display text-sm font-semibold text-slate-900">
              Rekap per Petugas (User)
            </h3>
            <span className="text-xs text-slate-500">{STAFF_USERS.length} petugas</span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/70 text-xs font-medium text-slate-500">
                  <th className="px-6 py-2.5">Nama</th>
                  <th className="px-4 py-2.5 text-right">Total</th>
                  <th className="px-4 py-2.5 text-right">Selesai</th>
                  <th className="px-6 py-2.5 text-right">Rata-rata Durasi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stats.perUser.map((u) => (
                  <tr key={u.name} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-medium text-slate-900">{u.name}</td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-slate-800">
                      {isLoading ? '—' : u.total}
                    </td>
                    <td className="px-4 py-3 text-right font-mono text-xs tabular-nums text-emerald-700">
                      {isLoading ? '—' : u.selesai}
                    </td>
                    <td className="px-6 py-3 text-right font-mono text-xs tabular-nums text-slate-600">
                      {isLoading ? '—' : u.avgDuration}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Recent records list */}
      <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <h3 className="font-display text-sm font-semibold text-slate-900">
            Pelayanan Terbaru
          </h3>
          <button
            type="button"
            onClick={onGoToRecords}
            className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 text-xs font-semibold text-blue-800 hover:text-blue-900"
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>

        {isLoading ? (
          <div className="divide-y divide-slate-100 px-6">
            {[1, 2, 3].map((i) => (
              <div key={i} className="flex items-center justify-between gap-4 py-4">
                <div className="space-y-1.5">
                  <div className="h-4 w-48 animate-pulse rounded bg-slate-200" />
                  <div className="h-3 w-64 animate-pulse rounded bg-slate-100" />
                </div>
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
              </div>
            ))}
          </div>
        ) : recentRecords.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-12 text-center">
            <FileSpreadsheet className="h-8 w-8 text-slate-400" aria-hidden="true" />
            <p className="mt-3 text-sm font-semibold text-slate-800">
              Spreadsheet masih kosong
            </p>
            <p className="mt-1 max-w-sm text-xs text-slate-500">
              Catat pengajuan mahasiswa pertama untuk melihat ringkasan harian, mingguan, bulanan, dan rata-rata durasi pelayanan di sini.
            </p>
            <button
              type="button"
              onClick={onGoToForm}
              className="mt-4 inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Input Pelayanan Pertama
            </button>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {recentRecords.map((r) => (
              <li key={`${r.rowNumber}-${r.idTiket}`}>
                <button
                  type="button"
                  onClick={() => onSelectRecord(r)}
                  className="flex w-full flex-wrap items-center justify-between gap-3 px-6 py-3.5 text-left transition-colors hover:bg-slate-50"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-semibold text-slate-900">
                        {r.namaMahasiswa || '—'}
                      </span>
                      <span className="text-slate-300" aria-hidden="true">·</span>
                      <span className="font-mono text-xs tabular-nums text-slate-600">
                        {r.nim || '—'}
                      </span>
                      {r.user && (
                        <>
                          <span className="text-slate-300" aria-hidden="true">·</span>
                          <span className="text-xs text-slate-500">{r.user}</span>
                        </>
                      )}
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600">
                      {r.permasalahan || '—'}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 whitespace-nowrap">
                    <span className="hidden font-mono text-[11px] tabular-nums text-slate-500 sm:inline">
                      {r.waktuMasuk}
                    </span>
                    <ProgressLabel status={r.progress} />
                  </div>
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
