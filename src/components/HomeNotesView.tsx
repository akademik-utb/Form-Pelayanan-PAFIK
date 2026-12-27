import { useState, useMemo, useEffect } from 'react';
import {
  Edit3,
  Loader2,
  Pin,
  PinOff,
  Plus,
  Search,
  Send,
  StickyNote,
  Trash2,
} from 'lucide-react';
import {
  NewNotePayload,
  SharedNote,
  STAFF_USERS,
} from '../types/service';
import {
  formatDateTimeID,
  generateNoteId,
  parseDateTimeID,
} from '../utils/datetime';

interface HomeNotesViewProps {
  notes: SharedNote[];
  notesTabName: string;
  defaultUserName: string;
  isLoading: boolean;
  notesError: string | null;
  onRetryLoad: () => void;
  onCreateNote: (payload: NewNotePayload) => Promise<void>;
  onTogglePin: (note: SharedNote) => void;
  onSelectNote: (note: SharedNote) => void;
  onRequestDelete: (note: SharedNote) => void;
  onGoToForm: () => void;
}

export function HomeNotesView({
  notes,
  notesTabName,
  defaultUserName,
  isLoading,
  notesError,
  onRetryLoad,
  onCreateNote,
  onTogglePin,
  onSelectNote,
  onRequestDelete,
  onGoToForm,
}: HomeNotesViewProps) {
  const matchStaffFromDefault = (raw: string): string => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return '';
    const match = STAFF_USERS.find((name) => normalized.includes(name.toLowerCase()));
    return match ?? '';
  };

  // Composer state
  const [userStaff, setUserStaff] = useState(() => matchStaffFromDefault(defaultUserName));
  const [userLainnya, setUserLainnya] = useState('');
  const [judul, setJudul] = useState('');
  const [isiNote, setIsiNote] = useState('');
  const [disematkan, setDisematkan] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Filter state
  const [userFilter, setUserFilter] = useState<string>('Semua');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    if (!userStaff && defaultUserName) {
      const matched = matchStaffFromDefault(defaultUserName);
      if (matched) setUserStaff(matched);
    }
  }, [defaultUserName, userStaff]);

  const userCounts = useMemo(() => {
    const counts: Record<string, number> = { Semua: notes.length };
    for (const name of STAFF_USERS) {
      counts[name] = 0;
    }
    for (const n of notes) {
      const matched = STAFF_USERS.find(
        (name) => name.toLowerCase() === n.user.trim().toLowerCase()
      );
      if (matched) {
        counts[matched] = (counts[matched] ?? 0) + 1;
      }
    }
    return counts;
  }, [notes]);

  const filteredNotes = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = notes.filter((n) => {
      if (
        userFilter !== 'Semua' &&
        n.user.trim().toLowerCase() !== userFilter.toLowerCase()
      ) {
        return false;
      }
      if (!q) return true;
      return (
        n.judul.toLowerCase().includes(q) ||
        n.isiNote.toLowerCase().includes(q) ||
        n.user.toLowerCase().includes(q) ||
        n.idNote.toLowerCase().includes(q)
      );
    });

    // Sort pinned notes first, then newest timestamp
    return list.sort((a, b) => {
      if (a.disematkan !== b.disematkan) {
        return a.disematkan ? -1 : 1;
      }
      const tA = parseDateTimeID(a.waktuDibuat)?.getTime() ?? a.rowNumber;
      const tB = parseDateTimeID(b.waktuDibuat)?.getTime() ?? b.rowNumber;
      if (tA === tB) return b.rowNumber - a.rowNumber;
      return tB - tA;
    });
  }, [notes, userFilter, searchQuery]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const finalUser =
      userStaff === 'Lainnya' ? userLainnya.trim() : userStaff.trim();
    const cleanIsi = isiNote.trim();

    if (!finalUser) {
      setFormError('Pilih nama petugas terlebih dahulu.');
      return;
    }
    if (!cleanIsi) {
      setFormError('Isi note wajib diisi.');
      return;
    }

    const payload: NewNotePayload = {
      idNote: generateNoteId(notes.map((n) => n.idNote).filter(Boolean)),
      waktuDibuat: formatDateTimeID(new Date()),
      user: finalUser,
      judul: judul.trim(),
      isiNote: cleanIsi,
      disematkan,
    };

    setIsSubmitting(true);
    try {
      await onCreateNote(payload);
      setJudul('');
      setIsiNote('');
      setDisematkan(false);
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan note ke Google Sheets.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const filterTabs = ['Semua', ...STAFF_USERS];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Beranda — Notes Bersama
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Catatan dan pengumuman tim yang dibuat oleh semua user dan dapat dilihat bersama (tab{' '}
            <span className="font-medium text-slate-900">{notesTabName}</span> di Google Sheets).
          </p>
        </div>

        <button
          type="button"
          onClick={onGoToForm}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition-colors hover:bg-slate-50"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Input Pelayanan Mahasiswa
        </button>
      </div>

      {/* Quick composer */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6"
        noValidate
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-[200px_1fr]">
          <div>
            <label
              htmlFor="note-user"
              className="block text-xs font-medium text-slate-700"
            >
              User <span className="text-red-600">*</span>
            </label>
            <select
              id="note-user"
              value={userStaff}
              onChange={(e) => setUserStaff(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            >
              <option value="">Pilih petugas...</option>
              {STAFF_USERS.map((name) => (
                <option key={name} value={name}>
                  {name}
                </option>
              ))}
              <option value="Lainnya">Lainnya</option>
            </select>

            {userStaff === 'Lainnya' && (
              <input
                type="text"
                value={userLainnya}
                onChange={(e) => setUserLainnya(e.target.value)}
                placeholder="Nama user..."
                className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            )}
          </div>

          <div>
            <label
              htmlFor="note-judul"
              className="block text-xs font-medium text-slate-700"
            >
              Judul Note <span className="font-normal text-slate-400">(opsional)</span>
            </label>
            <input
              id="note-judul"
              type="text"
              value={judul}
              onChange={(e) => setJudul(e.target.value)}
              placeholder="Contoh: Info batas akhir revisi KRS atau serah terima shift"
              className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>
        </div>

        <div className="mt-4">
          <label
            htmlFor="note-isi"
            className="block text-xs font-medium text-slate-700"
          >
            Isi Note <span className="text-red-600">*</span>
          </label>
          <textarea
            id="note-isi"
            rows={3}
            value={isiNote}
            onChange={(e) => setIsiNote(e.target.value)}
            placeholder="Tulis catatan yang ingin dibagikan ke seluruh user..."
            className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>

        {formError && (
          <p className="mt-3 text-xs font-medium text-red-700" role="alert">
            {formError}
          </p>
        )}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 hover:text-slate-900">
            <input
              type="checkbox"
              checked={disematkan}
              onChange={(e) => setDisematkan(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-blue-700 focus:ring-blue-700"
            />
            <Pin className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
            <span>Sematkan di atas</span>
          </label>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan Note...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Bagikan Note
              </>
            )}
          </button>
        </div>
      </form>

      {/* Error banner for loading notes */}
      {notesError && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-900"
        >
          <span>{notesError}</span>
          <button
            type="button"
            onClick={onRetryLoad}
            className="whitespace-nowrap shrink-0 rounded-md border border-red-300 bg-white px-3 py-1 text-xs font-semibold text-red-800 hover:bg-red-100"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* Filter & search bar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex flex-wrap items-center gap-1 rounded-lg bg-slate-200/70 p-1"
          role="tablist"
          aria-label="Filter note berdasarkan user"
        >
          {filterTabs.map((tab) => {
            const isActive = userFilter === tab;
            return (
              <button
                key={tab}
                type="button"
                role="tab"
                aria-selected={isActive}
                onClick={() => setUserFilter(tab)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  isActive
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <span>{tab}</span>
                <span className="font-mono text-[11px] tabular-nums text-slate-500">
                  {userCounts[tab] ?? 0}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative w-full lg:w-72">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari judul atau isi note..."
            aria-label="Cari notes bersama"
            className="w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
          />
        </div>
      </div>

      {/* Notes board */}
      {isLoading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <div
              key={i}
              className="rounded-xl border border-slate-200 bg-white p-5 space-y-3"
            >
              <div className="h-3.5 w-40 animate-pulse rounded bg-slate-200" />
              <div className="h-5 w-3/4 animate-pulse rounded bg-slate-200" />
              <div className="space-y-1.5">
                <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
                <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-100" />
              </div>
            </div>
          ))}
        </div>
      ) : notes.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-slate-200 bg-white px-6 py-16 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-slate-100 text-slate-500">
            <StickyNote className="h-6 w-6" aria-hidden="true" />
          </div>
          <h3 className="mt-4 font-display text-base font-semibold text-slate-900">
            Belum ada note bersama
          </h3>
          <p className="mt-1 max-w-sm text-sm text-slate-600">
            Bagikan catatan, pengumuman, atau informasi tindak lanjut pertama di formulir atas agar dapat dilihat oleh seluruh user.
          </p>
        </div>
      ) : filteredNotes.length === 0 ? (
        <div className="rounded-xl border border-slate-200 bg-white px-6 py-14 text-center">
          <p className="text-sm font-semibold text-slate-800">
            Tidak ada note yang cocok dengan filter
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Coba ganti kata kunci pencarian atau pilih tab &ldquo;Semua&rdquo;.
          </p>
          <button
            type="button"
            onClick={() => {
              setSearchQuery('');
              setUserFilter('Semua');
            }}
            className="mt-4 whitespace-nowrap rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            Reset Filter
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {filteredNotes.map((note) => (
            <article
              key={`${note.rowNumber}-${note.idNote}`}
              className={`flex flex-col justify-between rounded-xl border p-5 transition-colors ${
                note.disematkan
                  ? 'border-blue-200 bg-blue-50/40'
                  : 'border-slate-200 bg-white'
              }`}
            >
              <div>
                {/* Clean unboxed metadata header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-500">
                    <span className="font-semibold text-slate-900">
                      {note.user || 'Anonim'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[11px] tabular-nums">
                      {note.waktuDibuat || '—'}
                    </span>
                    {note.disematkan && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-semibold text-blue-800">
                          <Pin className="h-3 w-3" aria-hidden="true" />
                          Disematkan
                        </span>
                      </>
                    )}
                  </div>

                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      onClick={() => onTogglePin(note)}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-blue-800"
                      title={note.disematkan ? 'Lepas sematan' : 'Sematkan note di atas'}
                      aria-label={note.disematkan ? 'Lepas sematan note' : 'Sematkan note'}
                    >
                      {note.disematkan ? (
                        <PinOff className="h-3.5 w-3.5" aria-hidden="true" />
                      ) : (
                        <Pin className="h-3.5 w-3.5" aria-hidden="true" />
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectNote(note)}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-800"
                      title="Edit note"
                      aria-label="Edit note"
                    >
                      <Edit3 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRequestDelete(note)}
                      className="rounded-md p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-700"
                      title="Hapus note"
                      aria-label="Hapus note"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                {note.judul && (
                  <h3 className="mt-2.5 font-display text-base font-semibold text-slate-900">
                    {note.judul}
                  </h3>
                )}

                <p className="mt-2 whitespace-pre-wrap break-words text-sm leading-relaxed text-slate-700">
                  {note.isiNote}
                </p>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
