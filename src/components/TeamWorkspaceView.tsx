import { useState, useMemo, useEffect } from 'react';
import {
  AlertCircle,
  CalendarRange,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  Edit3,
  Eye,
  Loader2,
  Plus,
  Search,
  Table2,
  Trash2,
} from 'lucide-react';
import {
  NewTaskPayload,
  STAFF_USERS,
  TASK_STATUS_OPTIONS,
  TaskPriority,
  TaskStatus,
  TeamTask,
} from '../types/service';
import {
  exportTasksToCsv,
  formatDateTimeID,
  formatShortDateID,
  generateTaskId,
  getTodayIsoDate,
  isTaskDueSoon,
  isTaskOverdue,
  parseIsoDateLocal,
} from '../utils/datetime';

interface TeamWorkspaceViewProps {
  tasks: TeamTask[];
  tasksTabName: string;
  defaultUserName: string;
  isLoading: boolean;
  tasksError: string | null;
  onRetryLoad: () => void;
  onOpenCreateModal: () => void;
  onOpenEditModal: (task: TeamTask) => void;
  onQuickCreateTask: (payload: NewTaskPayload) => Promise<void>;
  onQuickCompleteTask: (task: TeamTask) => void;
  onRequestDeleteTask: (task: TeamTask) => void;
}

type SubView = 'timeline' | 'worksheet';
type StatusFilter = 'Semua' | TaskStatus;

const STATUS_STYLE: Record<
  TaskStatus,
  { text: string; barBg: string; barFill: string; Icon: typeof Clock }
> = {
  'Belum Mulai': {
    text: 'text-slate-600',
    barBg: 'bg-slate-200',
    barFill: 'bg-slate-500',
    Icon: Clock,
  },
  Dikerjakan: {
    text: 'text-blue-800',
    barBg: 'bg-blue-100',
    barFill: 'bg-blue-700',
    Icon: CalendarRange,
  },
  'Menunggu Review': {
    text: 'text-amber-800',
    barBg: 'bg-amber-100',
    barFill: 'bg-amber-600',
    Icon: Eye,
  },
  Selesai: {
    text: 'text-emerald-700',
    barBg: 'bg-emerald-100',
    barFill: 'bg-emerald-600',
    Icon: CheckCircle2,
  },
};

const PRIORITY_STYLE: Record<TaskPriority, string> = {
  Rendah: 'text-slate-500',
  Sedang: 'text-amber-700',
  Tinggi: 'text-red-700 font-semibold',
};

function TaskStatusLabel({ status }: { status: TaskStatus }) {
  const { text, Icon } = STATUS_STYLE[status] ?? STATUS_STYLE['Belum Mulai'];
  return (
    <span className={`inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap ${text}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      {status}
    </span>
  );
}

export function TeamWorkspaceView({
  tasks,
  tasksTabName,
  defaultUserName,
  isLoading,
  tasksError,
  onRetryLoad,
  onOpenCreateModal,
  onOpenEditModal,
  onQuickCreateTask,
  onQuickCompleteTask,
  onRequestDeleteTask,
}: TeamWorkspaceViewProps) {
  const matchStaffFromDefault = (raw: string): string => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return '';
    const match = STAFF_USERS.find((name) => normalized.includes(name.toLowerCase()));
    return match ?? '';
  };

  const [subView, setSubView] = useState<SubView>('timeline');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('Semua');
  const [picFilter, setPicFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  // Month navigation for the Gantt timeline
  const [timelineMonth, setTimelineMonth] = useState(() => {
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), 1);
  });

  // Quick inline worksheet logger state
  const [quickPic, setQuickPic] = useState(() => matchStaffFromDefault(defaultUserName));
  const [quickTitle, setQuickTitle] = useState('');
  const [quickWorklog, setQuickWorklog] = useState('');
  const [quickDue, setQuickDue] = useState(() => getTodayIsoDate());
  const [isQuickSaving, setIsQuickSaving] = useState(false);
  const [quickError, setQuickError] = useState<string | null>(null);

  useEffect(() => {
    if (!quickPic && defaultUserName) {
      const matched = matchStaffFromDefault(defaultUserName);
      if (matched) setQuickPic(matched);
    }
  }, [defaultUserName, quickPic]);

  // Summary metrics
  const stats = useMemo(() => {
    const total = tasks.length;
    const dikerjakan = tasks.filter(
      (t) => t.status === 'Dikerjakan' || t.status === 'Menunggu Review'
    ).length;
    const selesai = tasks.filter((t) => t.status === 'Selesai').length;
    const overdueOrSoon = tasks.filter(
      (t) => isTaskOverdue(t) || isTaskDueSoon(t, 2)
    ).length;
    const overdue = tasks.filter((t) => isTaskOverdue(t)).length;
    return { total, dikerjakan, selesai, overdueOrSoon, overdue };
  }, [tasks]);

  const statusCounts = useMemo(() => {
    const counts: Record<StatusFilter, number> = {
      Semua: tasks.length,
      'Belum Mulai': 0,
      Dikerjakan: 0,
      'Menunggu Review': 0,
      Selesai: 0,
    };
    for (const t of tasks) {
      counts[t.status] = (counts[t.status] ?? 0) + 1;
    }
    return counts;
  }, [tasks]);

  const filteredTasks = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return tasks
      .filter((t) => {
        if (statusFilter !== 'Semua' && t.status !== statusFilter) return false;
        if (
          picFilter !== 'Semua' &&
          t.pic.trim().toLowerCase() !== picFilter.toLowerCase()
        ) {
          return false;
        }
        if (!q) return true;
        return (
          t.idTugas.toLowerCase().includes(q) ||
          t.namaTugas.toLowerCase().includes(q) ||
          t.deskripsi.toLowerCase().includes(q) ||
          t.pic.toLowerCase().includes(q) ||
          t.catatanKerja.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        const startA = parseIsoDateLocal(a.tanggalMulai)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const startB = parseIsoDateLocal(b.tanggalMulai)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        if (startA !== startB) return startA - startB;
        const endA = parseIsoDateLocal(a.tanggalSelesai)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        const endB = parseIsoDateLocal(b.tanggalSelesai)?.getTime() ?? Number.MAX_SAFE_INTEGER;
        return endA - endB;
      });
  }, [tasks, statusFilter, picFilter, searchQuery]);

  // Calendar month day list for the horizontal Gantt timeline
  const timelineDays = useMemo(() => {
    const year = timelineMonth.getFullYear();
    const month = timelineMonth.getMonth();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: daysInMonth }, (_, i) => {
      const date = new Date(year, month, i + 1);
      const dayOfWeek = date.getDay();
      return {
        dayNum: i + 1,
        date,
        isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      };
    });
  }, [timelineMonth]);

  const monthLabel = useMemo(() => {
    return new Intl.DateTimeFormat('id-ID', {
      month: 'long',
      year: 'numeric',
    }).format(timelineMonth);
  }, [timelineMonth]);

  const monthStartMs = timelineDays[0].date.getTime();
  const monthEndDate = new Date(
    timelineMonth.getFullYear(),
    timelineMonth.getMonth(),
    timelineDays.length,
    23,
    59,
    59,
    999
  );
  const monthEndMs = monthEndDate.getTime();
  const dayCount = timelineDays.length;

  const todayIndex = useMemo(() => {
    const now = new Date();
    if (
      now.getFullYear() === timelineMonth.getFullYear() &&
      now.getMonth() === timelineMonth.getMonth()
    ) {
      return now.getDate() - 1;
    }
    return -1;
  }, [timelineMonth]);

  const handleShiftMonth = (delta: number) => {
    setTimelineMonth(
      (prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1)
    );
  };

  const handleGoCurrentMonth = () => {
    const now = new Date();
    setTimelineMonth(new Date(now.getFullYear(), now.getMonth(), 1));
  };

  const handleQuickLogSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setQuickError(null);

    if (!quickPic.trim()) {
      setQuickError('Pilih PIC terlebih dahulu.');
      return;
    }
    if (!quickTitle.trim()) {
      setQuickError('Isi nama pekerjaan yang sedang dikerjakan.');
      return;
    }

    const todayIso = getTodayIsoDate();
    const dueIso = quickDue && quickDue >= todayIso ? quickDue : todayIso;

    const payload: NewTaskPayload = {
      idTugas: generateTaskId(tasks.map((t) => t.idTugas).filter(Boolean)),
      namaTugas: quickTitle.trim(),
      deskripsi: '',
      pic: quickPic.trim(),
      prioritas: 'Sedang',
      tanggalMulai: todayIso,
      tanggalSelesai: dueIso,
      status: 'Dikerjakan',
      progress: 25,
      catatanKerja: quickWorklog.trim(),
      terakhirDiperbarui: formatDateTimeID(new Date()),
    };

    setIsQuickSaving(true);
    try {
      await onQuickCreateTask(payload);
      setQuickTitle('');
      setQuickWorklog('');
      setQuickDue(todayIso);
    } catch (err) {
      setQuickError(
        err instanceof Error ? err.message : 'Gagal mencatat pekerjaan.'
      );
    } finally {
      setIsQuickSaving(false);
    }
  };

  const filterTabs: StatusFilter[] = ['Semua', ...TASK_STATUS_OPTIONS];

  return (
    <div className="space-y-6">
      {/* Header + Sub-view switch + Primary CTA */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Timeline &amp; Lembar Kerja Tim
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Susun jadwal tugas dan catat apa yang sedang dikerjakan oleh seluruh anggota tim (tab{' '}
            <span className="font-medium text-slate-900">{tasksTabName}</span> di Google Sheets).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {/* Segmented Timeline / Lembar Kerja switch */}
          <div
            className="flex items-center gap-1 rounded-lg bg-slate-200/75 p-1"
            role="tablist"
            aria-label="Pilih tampilan Timeline atau Lembar Kerja"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'timeline'}
              onClick={() => setSubView('timeline')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                subView === 'timeline'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <CalendarRange className="h-3.5 w-3.5" aria-hidden="true" />
              Timeline
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subView === 'worksheet'}
              onClick={() => setSubView('worksheet')}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                subView === 'worksheet'
                  ? 'bg-white text-slate-900 shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Table2 className="h-3.5 w-3.5" aria-hidden="true" />
              Lembar Kerja
            </button>
          </div>

          <button
            type="button"
            onClick={onOpenCreateModal}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Tambah Tugas
          </button>
        </div>
      </div>

      {/* 4-column hairline summary strip */}
      <div className="grid grid-cols-2 divide-y divide-slate-200 overflow-hidden rounded-xl border border-slate-200 bg-white md:grid-cols-4 md:divide-x md:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Total Tugas</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-slate-900 sm:text-3xl">
            {isLoading ? '—' : stats.total}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Sedang Dikerjakan</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-blue-800 sm:text-3xl">
            {isLoading ? '—' : stats.dikerjakan}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Selesai</p>
          <p className="mt-1.5 font-mono text-2xl font-semibold tabular-nums text-emerald-700 sm:text-3xl">
            {isLoading ? '—' : stats.selesai}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-slate-500">Tenggat Dekat / Lewat</p>
          <p
            className={`mt-1.5 font-mono text-2xl font-semibold tabular-nums sm:text-3xl ${
              stats.overdue > 0 ? 'text-red-700' : 'text-amber-700'
            }`}
          >
            {isLoading ? '—' : stats.overdueOrSoon}
          </p>
          {stats.overdue > 0 && (
            <p className="mt-0.5 text-[11px] font-medium text-red-700">
              {stats.overdue} melewati tenggat
            </p>
          )}
        </div>
      </div>

      {/* Error banner */}
      {tasksError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <div className="flex items-center gap-2">
            <AlertCircle className="h-4 w-4 shrink-0 text-red-700" aria-hidden="true" />
            <span>{tasksError}</span>
          </div>
          <button
            type="button"
            onClick={onRetryLoad}
            className="whitespace-nowrap shrink-0 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Quick active-work logger in Lembar Kerja view */}
      {subView === 'worksheet' && (
        <form
          onSubmit={handleQuickLogSubmit}
          className="rounded-xl border border-slate-200 bg-white p-4 sm:p-5"
          noValidate
        >
          <p className="text-xs font-semibold text-slate-800">
            Catat Cepat Pekerjaan yang Sedang Dikerjakan
          </p>
          <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-[140px_1.1fr_1.2fr_150px_auto]">
            <select
              value={quickPic}
              onChange={(e) => setQuickPic(e.target.value)}
              aria-label="PIC pekerjaan cepat"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              <option value="">Pilih PIC...</option>
              {STAFF_USERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
            </select>

            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Tugas / pekerjaan saat ini..."
              aria-label="Nama tugas cepat"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />

            <input
              type="text"
              value={quickWorklog}
              onChange={(e) => setQuickWorklog(e.target.value)}
              placeholder="Progres / catatan kerja (opsional)"
              aria-label="Catatan kerja cepat"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />

            <input
              type="date"
              value={quickDue}
              min={getTodayIsoDate()}
              onChange={(e) => setQuickDue(e.target.value)}
              aria-label="Target selesai"
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-xs tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />

            <button
              type="submit"
              disabled={isQuickSaving}
              className="inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
            >
              {isQuickSaving && <Loader2 className="h-4 w-4 animate-spin" />}
              Catat
            </button>
          </div>
          {quickError && (
            <p className="mt-2 text-xs font-medium text-red-700" role="alert">
              {quickError}
            </p>
          )}
        </form>
      )}

      {/* Shared Filter Toolbar */}
      <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          role="tablist"
          aria-label="Filter status tugas"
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
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {statusCounts[tab]}
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[200px] sm:w-60">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari tugas atau catatan..."
              aria-label="Cari tugas tim"
              className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <select
            value={picFilter}
            onChange={(e) => setPicFilter(e.target.value)}
            aria-label="Filter berdasarkan PIC"
            className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          >
            <option value="Semua">Semua PIC</option>
            {STAFF_USERS.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => exportTasksToCsv(filteredTasks)}
            disabled={filteredTasks.length === 0}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Unduh CSV
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      {isLoading ? (
        <div className="rounded-xl border border-slate-200 bg-white divide-y divide-slate-100">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="grid grid-cols-5 items-center gap-4 px-5 py-4">
              <div className="h-4 w-40 animate-pulse rounded bg-slate-200" />
              <div className="col-span-3 h-6 w-full animate-pulse rounded bg-slate-100" />
              <div className="ml-auto h-4 w-16 animate-pulse rounded bg-slate-200" />
            </div>
          ))}
        </div>
      ) : tasks.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <CalendarRange className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
            Belum ada tugas di timeline tim
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-600">
            Tambahkan tugas atau pekerjaan pertama untuk memantau jadwal timeline dan lembar kerja bersama di Google Sheets.
          </p>
          <button
            type="button"
            onClick={onOpenCreateModal}
            className="mt-5 inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-blue-700 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            Tambah Tugas Pertama
          </button>
        </div>
      ) : filteredTasks.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada tugas yang cocok dengan filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Ubah kata kunci pencarian, PIC, atau pilih tab status &ldquo;Semua&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setStatusFilter('Semua');
              setPicFilter('Semua');
            }}
            className="mt-4 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filter
          </button>
        </div>
      ) : subView === 'timeline' ? (
        /* ================= TIMELINE (GANTT) VIEW ================= */
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-3.5">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleShiftMonth(-1)}
                className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-50"
                aria-label="Bulan sebelumnya"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <span className="min-w-[140px] text-center font-display text-sm font-semibold capitalize text-slate-900">
                {monthLabel}
              </span>
              <button
                type="button"
                onClick={() => handleShiftMonth(1)}
                className="rounded-md border border-slate-300 bg-white p-1.5 text-slate-600 transition-colors hover:bg-slate-50"
                aria-label="Bulan berikutnya"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={handleGoCurrentMonth}
                className="ml-1 whitespace-nowrap rounded-md border border-slate-300 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                Bulan Ini
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-slate-500" aria-hidden="true" />
                Belum Mulai
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-blue-700" aria-hidden="true" />
                Dikerjakan
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-600" aria-hidden="true" />
                Menunggu Review
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-600" aria-hidden="true" />
                Selesai
              </span>
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[1040px]">
              <div className="grid grid-cols-[270px_1fr] border-b border-slate-200 bg-slate-50/80">
                <div className="border-r border-slate-200 px-4 py-2.5 text-xs font-semibold text-slate-600">
                  Tugas &amp; PIC
                </div>
                <div
                  className="grid"
                  style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}
                >
                  {timelineDays.map((d, idx) => (
                    <div
                      key={d.dayNum}
                      className={`border-r border-slate-100 py-2 text-center font-mono text-[10px] tabular-nums last:border-r-0 ${
                        idx === todayIndex
                          ? 'bg-blue-100 font-bold text-blue-900'
                          : d.isWeekend
                            ? 'bg-slate-100/70 text-slate-400'
                            : 'text-slate-600'
                      }`}
                    >
                      {d.dayNum}
                    </div>
                  ))}
                </div>
              </div>

              <div className="divide-y divide-slate-100">
                {filteredTasks.map((task) => {
                  const startDate = parseIsoDateLocal(task.tanggalMulai);
                  const endDate = parseIsoDateLocal(task.tanggalSelesai);
                  const overdue = isTaskOverdue(task);
                  const style = STATUS_STYLE[task.status] ?? STATUS_STYLE['Belum Mulai'];

                  let barLeftPct = 0;
                  let barWidthPct = 0;
                  let isVisibleInMonth = false;

                  if (startDate && endDate) {
                    const taskStartMs = startDate.getTime();
                    const taskEndMs = endDate.getTime() + (24 * 60 * 60 * 1000 - 1);
                    if (taskEndMs >= monthStartMs && taskStartMs <= monthEndMs) {
                      isVisibleInMonth = true;
                      const clampedStart = Math.max(taskStartMs, monthStartMs);
                      const clampedEnd = Math.min(taskEndMs, monthEndMs);
                      const totalSpan = monthEndMs - monthStartMs + 1;
                      barLeftPct = ((clampedStart - monthStartMs) / totalSpan) * 100;
                      barWidthPct = Math.max(
                        ((clampedEnd - clampedStart + 1) / totalSpan) * 100,
                        (1 / dayCount) * 100
                      );
                    }
                  }

                  return (
                    <div
                      key={`${task.rowNumber}-${task.idTugas}`}
                      className="grid grid-cols-[270px_1fr] items-stretch transition-colors hover:bg-slate-50/80"
                    >
                      <button
                        type="button"
                        onClick={() => onOpenEditModal(task)}
                        className="flex flex-col justify-center border-r border-slate-200 px-4 py-3 text-left"
                      >
                        <p className="truncate text-sm font-semibold text-slate-900">
                          {task.namaTugas || 'Tanpa Nama'}
                        </p>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500">
                          <span className="font-medium text-slate-700">{task.pic || '—'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums">{task.progress}%</span>
                          {overdue && (
                            <>
                              <span aria-hidden="true">·</span>
                              <span className="font-semibold text-red-700">Terlambat</span>
                            </>
                          )}
                        </div>
                      </button>

                      <div className="relative flex min-h-[54px] items-center">
                        <div
                          className="pointer-events-none absolute inset-0 grid"
                          style={{ gridTemplateColumns: `repeat(${dayCount}, minmax(0, 1fr))` }}
                        >
                          {timelineDays.map((d, idx) => (
                            <div
                              key={d.dayNum}
                              className={`border-r border-slate-100 last:border-r-0 ${
                                idx === todayIndex
                                  ? 'bg-blue-50/60'
                                  : d.isWeekend
                                    ? 'bg-slate-50/80'
                                    : ''
                              }`}
                            />
                          ))}
                        </div>

                        {todayIndex >= 0 && (
                          <div
                            className="pointer-events-none absolute inset-y-0 z-10 w-px bg-blue-600/60"
                            style={{
                              left: `${((todayIndex + 0.5) / dayCount) * 100}%`,
                            }}
                            aria-hidden="true"
                          />
                        )}

                        {isVisibleInMonth ? (
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(task)}
                            style={{
                              left: `${barLeftPct}%`,
                              width: `${barWidthPct}%`,
                            }}
                            title={`${task.namaTugas} (${task.pic}) · ${formatShortDateID(task.tanggalMulai)} – ${formatShortDateID(task.tanggalSelesai)} · ${task.status} (${task.progress}%)`}
                            className={`absolute z-10 h-7 overflow-hidden rounded-md text-left transition-transform hover:scale-[1.01] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${style.barBg} ${
                              overdue ? 'ring-1 ring-red-600' : ''
                            }`}
                          >
                            <div
                              className={`h-full transition-all ${style.barFill}`}
                              style={{ width: `${Math.max(task.progress, task.status === 'Belum Mulai' ? 0 : 8)}%` }}
                            />
                            <span
                              className={`pointer-events-none absolute inset-0 flex items-center truncate px-2 text-[11px] font-semibold ${
                                task.progress >= 45 || task.status === 'Selesai'
                                  ? 'text-white'
                                  : 'text-slate-900'
                              }`}
                            >
                              {task.progress}% · {task.namaTugas}
                            </span>
                          </button>
                        ) : (
                          <span className="relative z-10 px-3 text-[11px] text-slate-400">
                            Di luar bulan ini ({formatShortDateID(task.tanggalMulai)} – {formatShortDateID(task.tanggalSelesai)})
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>
      ) : (
        /* ================= LEMBAR KERJA (WORKSHEET) VIEW ================= */
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1020px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-3">ID &amp; Jadwal</th>
                  <th className="px-4 py-3">Tugas / Pekerjaan</th>
                  <th className="px-4 py-3">PIC</th>
                  <th className="px-4 py-3">Prioritas</th>
                  <th className="px-4 py-3">Status &amp; Progress</th>
                  <th className="px-4 py-3">Catatan Sedang Dikerjakan</th>
                  <th className="px-4 py-3 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredTasks.map((task) => {
                  const overdue = isTaskOverdue(task);
                  const style = STATUS_STYLE[task.status] ?? STATUS_STYLE['Belum Mulai'];

                  return (
                    <tr
                      key={`${task.rowNumber}-${task.idTugas}`}
                      className="align-top transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <p className="font-mono text-xs font-semibold tabular-nums text-blue-900">
                          {task.idTugas || `#${task.rowNumber}`}
                        </p>
                        <p className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-500">
                          {formatShortDateID(task.tanggalMulai)} – {formatShortDateID(task.tanggalSelesai)}
                        </p>
                        {overdue && (
                          <p className="mt-0.5 text-[11px] font-semibold text-red-700">
                            Melewati tenggat
                          </p>
                        )}
                      </td>

                      <td className="max-w-[260px] px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {task.namaTugas || '—'}
                        </p>
                        {task.deskripsi && (
                          <p className="mt-0.5 line-clamp-2 text-xs text-slate-500">
                            {task.deskripsi}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className="text-xs font-semibold text-slate-800">
                          {task.pic || '—'}
                        </span>
                      </td>

                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <span className={`text-xs ${PRIORITY_STYLE[task.prioritas]}`}>
                          {task.prioritas}
                        </span>
                      </td>

                      <td className="min-w-[165px] px-4 py-3.5 whitespace-nowrap">
                        <TaskStatusLabel status={task.status} />
                        <div className="mt-1.5 flex items-center gap-2">
                          <div className={`h-1.5 w-24 overflow-hidden rounded-full ${style.barBg}`}>
                            <div
                              className={`h-full transition-all ${style.barFill}`}
                              style={{ width: `${task.progress}%` }}
                            />
                          </div>
                          <span className="font-mono text-[11px] tabular-nums text-slate-600">
                            {task.progress}%
                          </span>
                        </div>
                      </td>

                      <td className="max-w-[280px] px-4 py-3.5">
                        <p className="whitespace-pre-wrap text-xs leading-relaxed text-slate-700">
                          {task.catatanKerja || (
                            <span className="italic text-slate-400">Belum ada catatan kerja</span>
                          )}
                        </p>
                        {task.terakhirDiperbarui && (
                          <p className="mt-1 font-mono text-[10px] tabular-nums text-slate-400">
                            Update: {task.terakhirDiperbarui}
                          </p>
                        )}
                      </td>

                      <td className="px-4 py-3.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-1">
                          {task.status !== 'Selesai' && (
                            <button
                              type="button"
                              onClick={() => onQuickCompleteTask(task)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100"
                              title="Tandai tugas selesai (100%)"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                              Selesai
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenEditModal(task)}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100"
                            title="Edit tugas & catatan kerja"
                          >
                            <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTask(task)}
                            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                            aria-label={`Hapus tugas ${task.namaTugas}`}
                            title="Hapus tugas"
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
        </section>
      )}
    </div>
  );
}
