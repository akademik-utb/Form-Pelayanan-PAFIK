import { useState, useEffect } from 'react';
import { CheckCircle2, Clock, Trash2, X } from 'lucide-react';
import {
  PENYERAHAN_OPTIONS,
  PROGRESS_OPTIONS,
  ProgressStatus,
  ServiceRecord,
  STAFF_USERS,
  UpdateServicePayload,
} from '../types/service';
import { computeDuration, formatDateTimeID } from '../utils/datetime';
import { ProgressLabel } from './ProgressLabel';

interface RecordDetailModalProps {
  record: ServiceRecord | null;
  onClose: () => void;
  onRequestUpdate: (record: ServiceRecord, updates: UpdateServicePayload) => void;
  onRequestDelete: (record: ServiceRecord) => void;
}

export function RecordDetailModal({
  record,
  onClose,
  onRequestUpdate,
  onRequestDelete,
}: RecordDetailModalProps) {
  const [nim, setNim] = useState('');
  const [namaMahasiswa, setNamaMahasiswa] = useState('');
  const [permasalahan, setPermasalahan] = useState('');
  const [penyerahanForm, setPenyerahanForm] = useState('');
  const [userStaff, setUserStaff] = useState('');
  const [catatan, setCatatan] = useState('');
  const [progress, setProgress] = useState<ProgressStatus>('Menunggu');
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (record) {
      setNim(record.nim);
      setNamaMahasiswa(record.namaMahasiswa);
      setPermasalahan(record.permasalahan);
      setPenyerahanForm(record.penyerahanForm);
      setUserStaff(record.user);
      setCatatan(record.catatan);
      setProgress(record.progress);
      setError(null);
    }
  }, [record]);

  useEffect(() => {
    if (!record) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [record, onClose]);

  if (!record) return null;

  const isTransitioningToDone =
    record.progress !== 'Selesai' && progress === 'Selesai';
  const isLeavingDone =
    record.progress === 'Selesai' && progress !== 'Selesai';

  const projectedWaktuSelesai = isTransitioningToDone
    ? formatDateTimeID(new Date())
    : isLeavingDone
      ? ''
      : record.waktuSelesai;

  const hasChanges =
    nim.trim() !== record.nim ||
    namaMahasiswa.trim() !== record.namaMahasiswa ||
    permasalahan.trim() !== record.permasalahan ||
    penyerahanForm.trim() !== record.penyerahanForm ||
    userStaff.trim() !== record.user ||
    catatan.trim() !== record.catatan ||
    progress !== record.progress;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nim.trim() || !namaMahasiswa.trim() || !permasalahan.trim() || !userStaff.trim()) {
      setError('NIM, Nama Mahasiswa, Permasalahan, dan User tidak boleh kosong.');
      return;
    }

    const finalWaktuSelesai =
      record.progress !== 'Selesai' && progress === 'Selesai'
        ? formatDateTimeID(new Date())
        : record.progress === 'Selesai' && progress !== 'Selesai'
          ? ''
          : record.waktuSelesai;

    onRequestUpdate(record, {
      nim: nim.trim(),
      namaMahasiswa: namaMahasiswa.trim(),
      permasalahan: permasalahan.trim(),
      penyerahanForm: penyerahanForm.trim(),
      user: userStaff.trim(),
      catatan: catatan.trim(),
      progress,
      waktuSelesai: finalWaktuSelesai,
    });
  };

  const duration = record.waktuSelesai
    ? computeDuration(record.waktuMasuk, record.waktuSelesai)
    : '—';

  const isCustomPenyerahan =
    penyerahanForm &&
    !PENYERAHAN_OPTIONS.includes(penyerahanForm as (typeof PENYERAHAN_OPTIONS)[number]);

  const isCustomUser =
    userStaff &&
    !STAFF_USERS.includes(userStaff as (typeof STAFF_USERS)[number]);

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="detail-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2
                id="detail-modal-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                Detail &amp; Update Pelayanan
              </h2>
              <ProgressLabel status={record.progress} />
            </div>
            <p className="mt-1 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">{record.idTiket || 'Tanpa ID'}</span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              Baris {record.rowNumber} di Google Sheets
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup detail"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5">
          {/* Timestamps summary */}
          <div className="grid grid-cols-1 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-4 sm:grid-cols-3">
            <div>
              <p className="text-[11px] font-medium text-slate-500">Tanggal &amp; Jam Masuk</p>
              <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                {record.waktuMasuk || '—'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Tanggal &amp; Jam Selesai</p>
              <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                {isTransitioningToDone
                  ? 'Akan dicatat otomatis'
                  : isLeavingDone
                    ? 'Akan dikosongkan'
                    : projectedWaktuSelesai || 'Belum selesai'}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-medium text-slate-500">Durasi Penyelesaian</p>
              <p className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-slate-900">
                {duration}
              </p>
            </div>
          </div>

          <div className="mt-5 space-y-4">
            {/* Progress selector */}
            <div>
              <span className="block text-sm font-medium text-slate-800">Progress</span>
              <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {PROGRESS_OPTIONS.map((opt) => {
                  const isSelected = progress === opt;
                  return (
                    <button
                      key={opt}
                      type="button"
                      onClick={() => setProgress(opt)}
                      aria-pressed={isSelected}
                      className={`rounded-lg border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
                        isSelected
                          ? opt === 'Selesai'
                            ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                            : opt === 'Diproses'
                              ? 'border-amber-600 bg-amber-50 text-amber-900'
                              : opt === 'Dibatalkan'
                                ? 'border-red-700 bg-red-50 text-red-900'
                                : 'border-blue-700 bg-blue-50 text-blue-900'
                          : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      {opt}
                    </button>
                  );
                })}
              </div>

              {isTransitioningToDone && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-emerald-800">
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Tanggal &amp; jam selesai akan dicatat otomatis saat perubahan dikonfirmasi.
                </p>
              )}
              {isLeavingDone && (
                <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-amber-800">
                  <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  Mengubah status dari Selesai akan mengosongkan kolom Tanggal &amp; Jam Selesai.
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-nim" className="block text-xs font-medium text-slate-700">
                  NIM
                </label>
                <input
                  id="edit-nim"
                  type="text"
                  value={nim}
                  onChange={(e) => setNim(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm tabular-nums text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>

              <div>
                <label htmlFor="edit-nama" className="block text-xs font-medium text-slate-700">
                  Nama Mahasiswa
                </label>
                <input
                  id="edit-nama"
                  type="text"
                  value={namaMahasiswa}
                  onChange={(e) => setNamaMahasiswa(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              </div>
            </div>

            <div>
              <label htmlFor="edit-permasalahan" className="block text-xs font-medium text-slate-700">
                Permasalahan
              </label>
              <textarea
                id="edit-permasalahan"
                rows={3}
                value={permasalahan}
                onChange={(e) => setPermasalahan(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="edit-penyerahan" className="block text-xs font-medium text-slate-700">
                  Penyerahan Form
                </label>
                <select
                  id="edit-penyerahan"
                  value={penyerahanForm}
                  onChange={(e) => setPenyerahanForm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                >
                  {PENYERAHAN_OPTIONS.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                  {isCustomPenyerahan && (
                    <option value={penyerahanForm}>{penyerahanForm}</option>
                  )}
                </select>
              </div>

              <div>
                <label htmlFor="edit-user" className="block text-xs font-medium text-slate-700">
                  User (Petugas)
                </label>
                <select
                  id="edit-user"
                  value={userStaff}
                  onChange={(e) => setUserStaff(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                >
                  {STAFF_USERS.map((name) => (
                    <option key={name} value={name}>
                      {name}
                    </option>
                  ))}
                  {isCustomUser && <option value={userStaff}>{userStaff}</option>}
                </select>
              </div>
            </div>

            <div>
              <label htmlFor="edit-catatan" className="block text-xs font-medium text-slate-700">
                Catatan
              </label>
              <textarea
                id="edit-catatan"
                rows={3}
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Tambahkan catatan tindak lanjut atau keterangan penyelesaian..."
                className="mt-1 w-full rounded-lg border border-slate-300 px-3 py-2 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>

            {error && (
              <p className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => onRequestDelete(record)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus Data
            </button>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={!hasChanges}
                className="whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 disabled:cursor-not-allowed disabled:opacity-50"
              >
                Simpan Perubahan
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
