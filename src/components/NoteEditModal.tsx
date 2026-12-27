import { useState, useEffect } from 'react';
import { Pin, Trash2, X } from 'lucide-react';
import {
  SharedNote,
  STAFF_USERS,
  UpdateNotePayload,
} from '../types/service';

interface NoteEditModalProps {
  note: SharedNote | null;
  onClose: () => void;
  onRequestUpdate: (note: SharedNote, updates: UpdateNotePayload) => void;
  onRequestDelete: (note: SharedNote) => void;
}

export function NoteEditModal({
  note,
  onClose,
  onRequestUpdate,
  onRequestDelete,
}: NoteEditModalProps) {
  const [userStaff, setUserStaff] = useState('');
  const [judul, setJudul] = useState('');
  const [isiNote, setIsiNote] = useState('');
  const [disematkan, setDisematkan] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (note) {
      setUserStaff(note.user);
      setJudul(note.judul);
      setIsiNote(note.isiNote);
      setDisematkan(note.disematkan);
      setError(null);
    }
  }, [note]);

  useEffect(() => {
    if (!note) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [note, onClose]);

  if (!note) return null;

  const isCustomUser =
    userStaff && !STAFF_USERS.includes(userStaff as (typeof STAFF_USERS)[number]);

  const hasChanges =
    userStaff.trim() !== note.user ||
    judul.trim() !== note.judul ||
    isiNote.trim() !== note.isiNote ||
    disematkan !== note.disematkan;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!userStaff.trim()) {
      setError('Nama User pembuat note wajib dipilih.');
      return;
    }
    if (!isiNote.trim()) {
      setError('Isi note tidak boleh kosong.');
      return;
    }

    onRequestUpdate(note, {
      user: userStaff.trim(),
      judul: judul.trim(),
      isiNote: isiNote.trim(),
      disematkan,
    });
  };

  return (
    <div
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/40 p-4 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="edit-note-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-xl flex-col rounded-xl border border-slate-200 bg-white shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 px-6 py-4">
          <div>
            <h2
              id="edit-note-modal-title"
              className="font-display text-lg font-bold text-slate-900"
            >
              Edit Note Bersama
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">
              <span className="font-mono font-semibold text-slate-700">
                {note.idNote || `Baris ${note.rowNumber}`}
              </span>
              <span className="mx-1.5" aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{note.waktuDibuat}</span>
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-700"
            aria-label="Tutup dialog edit note"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-5 space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="edit-note-user"
                className="block text-xs font-medium text-slate-700"
              >
                User (Pembuat Note)
              </label>
              <select
                id="edit-note-user"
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

            <div>
              <label
                htmlFor="edit-note-judul"
                className="block text-xs font-medium text-slate-700"
              >
                Judul <span className="font-normal text-slate-400">(opsional)</span>
              </label>
              <input
                id="edit-note-judul"
                type="text"
                value={judul}
                onChange={(e) => setJudul(e.target.value)}
                placeholder="Ringkasan singkat note..."
                className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="edit-note-isi"
              className="block text-xs font-medium text-slate-700"
            >
              Isi Note
            </label>
            <textarea
              id="edit-note-isi"
              rows={5}
              value={isiNote}
              onChange={(e) => setIsiNote(e.target.value)}
              placeholder="Tulis informasi atau catatan untuk seluruh petugas..."
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          <label className="flex cursor-pointer items-center gap-2.5 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={disematkan}
              onChange={(e) => setDisematkan(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <Pin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Sematkan note ini di bagian paling atas Beranda</span>
          </label>

          {error && (
            <p
              className="rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800"
              role="alert"
            >
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => onRequestDelete(note)}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-red-200 bg-white px-3.5 py-2 text-sm font-medium text-red-700 transition-colors hover:bg-red-50"
            >
              <Trash2 className="h-4 w-4" aria-hidden="true" />
              Hapus Note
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
