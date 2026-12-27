import { useState, useEffect } from 'react';
import { Loader2, Trash2, X } from 'lucide-react';
import {
  NewTaskPayload,
  STAFF_USERS,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_OPTIONS,
  TaskPriority,
  TaskStatus,
  TeamTask,
  UpdateTaskPayload,
} from '../types/service';
import {
  formatDateTimeID,
  generateTaskId,
  getTodayIsoDate,
} from '../utils/datetime';

interface TaskFormModalProps {
  isOpen: boolean;
  editingTask: TeamTask | null;
  existingTaskIds: string[];
  defaultUserName: string;
  onClose: () => void;
  onCreateTask: (payload: NewTaskPayload) => Promise<void>;
  onRequestUpdateTask: (task: TeamTask, updates: UpdateTaskPayload) => void;
  onRequestDeleteTask: (task: TeamTask) => void;
}

export function TaskFormModal({
  isOpen,
  editingTask,
  existingTaskIds,
  defaultUserName,
  onClose,
  onCreateTask,
  onRequestUpdateTask,
  onRequestDeleteTask,
}: TaskFormModalProps) {
  const matchStaffFromDefault = (raw: string): string => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return '';
    const match = STAFF_USERS.find((name) => normalized.includes(name.toLowerCase()));
    return match ?? '';
  };

  const [namaTugas, setNamaTugas] = useState('');
  const [deskripsi, setDeskripsi] = useState('');
  const [pic, setPic] = useState('');
  const [picLainnya, setPicLainnya] = useState('');
  const [prioritas, setPrioritas] = useState<TaskPriority>('Sedang');
  const [tanggalMulai, setTanggalMulai] = useState(() => getTodayIsoDate());
  const [tanggalSelesai, setTanggalSelesai] = useState(() => getTodayIsoDate());
  const [status, setStatus] = useState<TaskStatus>('Dikerjakan');
  const [progress, setProgress] = useState(0);
  const [catatanKerja, setCatatanKerja] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setIsSubmitting(false);

    if (editingTask) {
      setNamaTugas(editingTask.namaTugas);
      setDeskripsi(editingTask.deskripsi);
      const isListed = STAFF_USERS.includes(
        editingTask.pic as (typeof STAFF_USERS)[number]
      );
      if (isListed) {
        setPic(editingTask.pic);
        setPicLainnya('');
      } else if (editingTask.pic) {
        setPic('Lainnya');
        setPicLainnya(editingTask.pic);
      } else {
        setPic('');
        setPicLainnya('');
      }
      setPrioritas(editingTask.prioritas);
      setTanggalMulai(editingTask.tanggalMulai || getTodayIsoDate());
      setTanggalSelesai(editingTask.tanggalSelesai || getTodayIsoDate());
      setStatus(editingTask.status);
      setProgress(editingTask.progress);
      setCatatanKerja(editingTask.catatanKerja);
    } else {
      const today = getTodayIsoDate();
      const plusThree = new Date();
      plusThree.setDate(plusThree.getDate() + 3);
      setNamaTugas('');
      setDeskripsi('');
      setPic(matchStaffFromDefault(defaultUserName));
      setPicLainnya('');
      setPrioritas('Sedang');
      setTanggalMulai(today);
      setTanggalSelesai(getTodayIsoDate(plusThree));
      setStatus('Belum Mulai');
      setProgress(0);
      setCatatanKerja('');
    }
  }, [isOpen, editingTask, defaultUserName]);

  useEffect(() => {
    if (!isOpen) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isSubmitting) onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isSubmitting, onClose]);

  if (!isOpen) return null;

  const handleStatusChange = (nextStatus: TaskStatus) => {
    setStatus(nextStatus);
    if (nextStatus === 'Selesai') {
      setProgress(100);
    } else if (nextStatus === 'Belum Mulai' && progress === 100) {
      setProgress(0);
    } else if (nextStatus === 'Dikerjakan' && progress === 0) {
      setProgress(25);
    } else if (nextStatus === 'Menunggu Review' && progress < 80) {
      setProgress(90);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanNama = namaTugas.trim();
    const finalPic = pic === 'Lainnya' ? picLainnya.trim() : pic.trim();

    if (!cleanNama) {
      setError('Nama tugas wajib diisi.');
      return;
    }
    if (!finalPic) {
      setError('PIC (petugas penanggung jawab) wajib dipilih.');
      return;
    }
    if (!tanggalMulai || !tanggalSelesai) {
      setError('Tanggal mulai dan tanggal selesai wajib diisi.');
      return;
    }
    if (tanggalSelesai < tanggalMulai) {
      setError('Tanggal selesai tidak boleh lebih awal dari tanggal mulai.');
      return;
    }

    const nowStamp = formatDateTimeID(new Date());
    const clampedProgress = Math.max(0, Math.min(100, Math.round(progress)));

    if (editingTask) {
      onRequestUpdateTask(editingTask, {
        namaTugas: cleanNama,
        deskripsi: deskripsi.trim(),
        pic: finalPic,
        prioritas,
        tanggalMulai,
        tanggalSelesai,
        status,
        progress: status === 'Selesai' ? 100 : clampedProgress,
        catatanKerja: catatanKerja.trim(),
        terakhirDiperbarui: nowStamp,
      });
      return;
    }

    const payload: NewTaskPayload = {
      idTugas: generateTaskId(existingTaskIds),
      namaTugas: cleanNama,
      deskripsi: deskripsi.trim(),
      pic: finalPic,
      prioritas,
      tanggalMulai,
      tanggalSelesai,
      status,
      progress: status === 'Selesai' ? 100 : clampedProgress,
      catatanKerja: catatanKerja.trim(),
      terakhirDiperbarui: nowStamp,
    };

    setIsSubmitting(true);
    try {
      await onCreateTask(payload);
      onClose();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan tugas ke Google Sheets.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2
              id="task-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              {editingTask ? 'Edit Tugas & Lembar Kerja' : 'Tambah Tugas Baru'}
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              {editingTask
                ? `${editingTask.idTugas || `Baris ${editingTask.rowNumber}`} · Terakhir diperbarui ${editingTask.terakhirDiperbarui || '—'}`
                : 'Tugas otomatis tampil di Timeline dan Lembar Kerja semua anggota tim.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup form tugas"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div>
            <label htmlFor="task-nama" className="block text-xs font-medium text-slate-700">
              Nama Tugas / Pekerjaan <span className="text-red-600">*</span>
            </label>
            <input
              id="task-nama"
              type="text"
              value={namaTugas}
              onChange={(e) => setNamaTugas(e.target.value)}
              placeholder="Contoh: Verifikasi berkas yudisium gelombang 2"
              required
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div>
            <label htmlFor="task-desc" className="block text-xs font-medium text-slate-700">
              Deskripsi / Target Output <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <textarea
              id="task-desc"
              rows={2}
              value={deskripsi}
              onChange={(e) => setDeskripsi(e.target.value)}
              placeholder="Jelaskan lingkup pekerjaan atau hasil akhir yang diharapkan..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-pic" className="block text-xs font-medium text-slate-700">
                PIC (Penanggung Jawab) <span className="text-red-600">*</span>
              </label>
              <select
                id="task-pic"
                value={pic}
                onChange={(e) => setPic(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                <option value="">Pilih PIC...</option>
                {STAFF_USERS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value="Lainnya">Lainnya</option>
              </select>
              {pic === 'Lainnya' && (
                <input
                  type="text"
                  value={picLainnya}
                  onChange={(e) => setPicLainnya(e.target.value)}
                  placeholder="Nama PIC..."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              )}
            </div>

            <div>
              <label htmlFor="task-priority" className="block text-xs font-medium text-slate-700">
                Prioritas
              </label>
              <select
                id="task-priority"
                value={prioritas}
                onChange={(e) => setPrioritas(e.target.value as TaskPriority)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {TASK_PRIORITY_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-start" className="block text-xs font-medium text-slate-700">
                Tanggal Mulai <span className="text-red-600">*</span>
              </label>
              <input
                id="task-start"
                type="date"
                value={tanggalMulai}
                onChange={(e) => setTanggalMulai(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div>
              <label htmlFor="task-end" className="block text-xs font-medium text-slate-700">
                Tanggal Selesai (Target) <span className="text-red-600">*</span>
              </label>
              <input
                id="task-end"
                type="date"
                value={tanggalSelesai}
                min={tanggalMulai}
                onChange={(e) => setTanggalSelesai(e.target.value)}
                required
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="task-status" className="block text-xs font-medium text-slate-700">
                Status
              </label>
              <select
                id="task-status"
                value={status}
                onChange={(e) => handleStatusChange(e.target.value as TaskStatus)}
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {TASK_STATUS_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <label htmlFor="task-progress" className="block text-xs font-medium text-slate-700">
                  Progress
                </label>
                <span className="font-mono text-xs font-semibold tabular-nums text-blue-800">
                  {status === 'Selesai' ? 100 : progress}%
                </span>
              </div>
              <input
                id="task-progress"
                type="range"
                min={0}
                max={100}
                step={5}
                value={status === 'Selesai' ? 100 : progress}
                disabled={status === 'Selesai'}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="mt-3 w-full accent-blue-700 disabled:opacity-50"
              />
            </div>
          </div>

          <div>
            <label htmlFor="task-worklog" className="block text-xs font-medium text-slate-700">
              Catatan Kerja / Yang Sedang Dikerjakan
            </label>
            <textarea
              id="task-worklog"
              rows={3}
              value={catatanKerja}
              onChange={(e) => setCatatanKerja(e.target.value)}
              placeholder="Catat progres terbaru, berkas yang sudah selesai, atau kendala yang ditemui..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            {editingTask ? (
              <button
                type="button"
                onClick={() => onRequestDeleteTask(editingTask)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                Hapus Tugas
              </button>
            ) : (
              <div />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                disabled={isSubmitting}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={isSubmitting}
                className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:opacity-60"
              >
                {isSubmitting && <Loader2 className="h-4 w-4 animate-spin" />}
                {editingTask ? 'Simpan Perubahan' : 'Tambahkan Tugas'}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
