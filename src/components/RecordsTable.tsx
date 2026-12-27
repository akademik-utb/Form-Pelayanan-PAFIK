import { useMemo, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Download,
  Edit3,
  Inbox,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import {
  PROGRESS_OPTIONS,
  ProgressStatus,
  ServiceRecord,
  STAFF_USERS,
} from '../types/service';
import {
  computeDuration,
  exportRecordsToCsv,
  parseDateTimeID,
} from '../utils/datetime';
import { ProgressLabel } from './ProgressLabel';

interface RecordsTableProps {
  records: ServiceRecord[];
  isLoading: boolean;
  onQuickComplete: (record: ServiceRecord) => void;
  onSelectRecord: (record: ServiceRecord) => void;
  onRequestDelete: (record: ServiceRecord) => void;
  onGoToForm: () => void;
}

type StatusFilter = 'Semua' | ProgressStatus;

export function RecordsTable({
  records,
  isLoading,
  onQuickComplete,
  onSelectRecord,
  onRequestDelete,
  onGoToForm,
}: RecordsTableProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [userFilter, setUserFilter] = useState<string>('Semua');
  const [sortOrder, setSortOrder] = useState<'desc' | 'asc'>('desc');

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      Semua: records.length,
      Menunggu: 0,
      Diproses: 0,
      Selesai: 0,
      Dibatalkan: 0,
    };
    for (const r of records) {
      counts[r.progress] = (counts[r.progress] ?? 0) + 1;
    }
    return counts;
  }, [records]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const filtered = records.filter((r) => {
      if (statusFilter !== 'Semua' && r.progress !== statusFilter) {
        return false;
      }
      if (
        userFilter !== 'Semua' &&
        r.user.trim().toLowerCase() !== userFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        r.idTiket.toLowerCase().includes(q) ||
        r.nim.toLowerCase().includes(q) ||
        r.namaMahasiswa.toLowerCase().includes(q) ||
        r.permasalahan.toLowerCase().includes(q) ||
        r.penyerahanForm.toLowerCase().includes(q) ||
        r.user.toLowerCase().includes(q) ||
        r.catatan.toLowerCase().includes(q)
      );
    });

    return filtered.sort((a, b) => {
      const timeA = parseDateTimeID(a.waktuMasuk)?.getTime() ?? a.rowNumber;
      const timeB = parseDateTimeID(b.waktuMasuk)?.getTime() ?? b.rowNumber;
      if (timeA === timeB) {
        return sortOrder === 'desc' ? b.rowNumber - a.rowNumber : a.rowNumber - b.rowNumber;
      }
      return sortOrder === 'desc' ? timeB - timeA : timeA - timeB;
    });
  }, [records, searchQuery, statusFilter, userFilter, sortOrder]);

  const filterTabs: StatusFilter[] = ['Semua', ...PROGRESS_OPTIONS];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Data Pelayanan Mahasiswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Pantau status, ubah progress (waktu selesai tercatat otomatis), atau ekspor laporan CSV.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => exportRecordsToCsv(filteredRecords)}
            disabled={filteredRecords.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh CSV
          </button>
          <button
            type="button"
            onClick={onGoToForm}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Input Baru
          </button>
        </div>
      </div>

      {/* Controls toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          role="tablist"
          aria-label="Filter status progress"
        >
          {filterTabs.map((tab) => {
            const isActive = statusFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setStatusFilter(tab)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono tabular-nums text-[11px] text-slate-500">
                  {statusCounts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] lg:w-64">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari NIM, nama, tiket..."
              aria-label="Cari data pelayanan"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <select
            value={userFilter}
            onChange={(e) => setUserFilter(e.target.value)}
            aria-label="Filter berdasarkan user petugas"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          >
            <option value="Semua">Semua User</option>
            {STAFF_USERS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setSortOrder((prev) => (prev === 'desc' ? 'asc' : 'desc'))}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50"
            title="Ubah urutan waktu masuk"
          >
            <ArrowUpDown className="h-3.5 w-3.5" aria-hidden="true" />
            {sortOrder === 'desc' ? 'Terbaru' : 'Terlama'}
          </button>
        </div>
      </div>

      {/* Table container */}
      <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
        {isLoading ? (
          <div className="divide-y divide-slate-100">
            {[1, 2, 3, 4, 5].map((i) => (
              <div key={i} className="grid grid-cols-6 items-center gap-4 px-5 py-4">
                <div className="h-4 w-24 animate-pulse rounded bg-slate-200" />
                <div className="h-4 w-36 animate-pulse rounded bg-slate-200" />
                <div className="col-span-2 h-4 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-4 w-20 animate-pulse rounded bg-slate-200" />
                <div className="ml-auto h-7 w-20 animate-pulse rounded bg-slate-100" />
              </div>
            ))}
          </div>
        ) : records.length === 0 ? (
          <div className="flex flex-col items-center justify-center px-6 py-16 text-center">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
              <Inbox className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
              Belum ada data pelayanan tercatat
            </h3>
            <p className="mt-1 max-w-sm text-sm text-slate-600">
              Mulai catat pengajuan mahasiswa pertama melalui formulir pelayanan agar langsung tersimpan di Google Sheets.
            </p>
            <button
              type="button"
              onClick={onGoToForm}
              className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              Input Pelayanan Pertama
            </button>
          </div>
        ) : filteredRecords.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-slate-800">
              Tidak ada data yang cocok dengan filter pencarian
            </p>
            <p className="mt-1 text-xs text-slate-500">
              Ubah kata kunci pencarian atau pilih tab status &ldquo;Semua&rdquo;.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearchQuery('');
                setStatusFilter('Semua');
                setUserFilter('Semua');
              }}
              className="mt-4 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              Reset Filter
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[980px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">Tiket &amp; Masuk</th>
                  <th className="px-4 py-3">Mahasiswa</th>
                  <th className="px-4 py-3">Permasalahan &amp; Catatan</th>
                  <th className="px-4 py-3">Penyerahan &amp; User</th>
                  <th className="px-4 py-3">Progress</th>
                  <th className="px-4 py-3">Waktu Selesai</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredRecords.map((record) => {
                  const duration = record.waktuSelesai
                    ? computeDuration(record.waktuMasuk, record.waktuSelesai)
                    : null;

                  return (
                    <tr
                      key={`${record.rowNumber}-${record.idTiket}`}
                      className="align-top transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold tabular-nums text-blue-900">
                          {record.idTiket || `#${record.rowNumber}`}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                          {record.waktuMasuk || '—'}
                        </p>
                      </td>

                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {record.namaMahasiswa || '—'}
                        </p>
                        <p className="mt-0.5 font-mono text-xs tabular-nums text-slate-600">
                          {record.nim || '—'}
                        </p>
                      </td>

                      <td className="max-w-[290px] px-4 py-3.5">
                        <p className="line-clamp-2 text-slate-800">
                          {record.permasalahan || '—'}
                        </p>
                        {record.catatan && (
                          <p className="mt-1 line-clamp-1 text-xs text-slate-500">
                            Catatan: {record.catatan}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="text-xs font-medium text-slate-800">
                          {record.penyerahanForm || '—'}
                        </p>
                        <p className="mt-0.5 text-xs text-slate-500">
                          {record.user || '—'}
                        </p>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <ProgressLabel status={record.progress} />
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {record.waktuSelesai ? (
                          <div>
                            <p className="font-mono text-[11px] tabular-nums text-slate-800">
                              {record.waktuSelesai}
                            </p>
                            {duration && duration !== '—' && (
                              <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                                Durasi {duration}
                              </p>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-slate-400">—</span>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {record.progress !== 'Selesai' && record.progress !== 'Dibatalkan' && (
                            <button
                              type="button"
                              onClick={() => onQuickComplete(record)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                              title="Tandai progress selesai dan catat jam selesai otomatis"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Selesai
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onSelectRecord(record)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                            title="Detail & ubah data"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDelete(record)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                            aria-label={`Hapus data ${record.namaMahasiswa}`}
                            title="Hapus baris dari spreadsheet"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
