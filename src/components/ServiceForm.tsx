import { useState, useEffect } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  RotateCcw,
  Send,
  ArrowRight,
  Info,
} from 'lucide-react';
import {
  NewServicePayload,
  PENYERAHAN_OPTIONS,
  PERMASALAHAN_TEMPLATES,
  PROGRESS_OPTIONS,
  ProgressStatus,
  SpreadsheetConnection,
  STAFF_USERS,
} from '../types/service';
import {
  formatDateTimeID,
  formatReadableDateID,
  generateTicketId,
} from '../utils/datetime';

interface ServiceFormProps {
  connection: SpreadsheetConnection;
  defaultUserName: string;
  existingTicketIds: string[];
  onSubmitRecord: (payload: NewServicePayload) => Promise<void>;
  onGoToRecords: () => void;
}

export function ServiceForm({
  connection,
  defaultUserName,
  existingTicketIds,
  onSubmitRecord,
  onGoToRecords,
}: ServiceFormProps) {
  const [now, setNow] = useState(() => new Date());

  const matchStaffFromDefault = (raw: string): string => {
    const normalized = raw.trim().toLowerCase();
    if (!normalized) return '';
    const match = STAFF_USERS.find((name) => normalized.includes(name.toLowerCase()));
    return match ?? '';
  };

  const [nim, setNim] = useState('');
  const [namaMahasiswa, setNamaMahasiswa] = useState('');
  const [permasalahan, setPermasalahan] = useState('');
  const [penyerahanOption, setPenyerahanOption] = useState<string>(PENYERAHAN_OPTIONS[0]);
  const [penyerahanLainnya, setPenyerahanLainnya] = useState('');
  const [userStaff, setUserStaff] = useState(() => matchStaffFromDefault(defaultUserName));
  const [userLainnya, setUserLainnya] = useState('');
  const [catatan, setCatatan] = useState('');
  const [progress, setProgress] = useState<ProgressStatus>('Menunggu');

  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [lastSubmitted, setLastSubmitted] = useState<NewServicePayload | null>(null);

  // Live automatic clock ticking every second
  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 1000);
    return () => window.clearInterval(timer);
  }, []);

  // Sync default staff name once if empty and matches STAFF_USERS
  useEffect(() => {
    if (!userStaff && defaultUserName) {
      const matched = matchStaffFromDefault(defaultUserName);
      if (matched) setUserStaff(matched);
    }
  }, [defaultUserName, userStaff]);

  const handleReset = () => {
    setNim('');
    setNamaMahasiswa('');
    setPermasalahan('');
    setPenyerahanOption(PENYERAHAN_OPTIONS[0]);
    setPenyerahanLainnya('');
    setUserStaff(matchStaffFromDefault(defaultUserName));
    setUserLainnya('');
    setCatatan('');
    setProgress('Menunggu');
    setFormError(null);
  };

  const handleTemplateClick = (template: string) => {
    setPermasalahan((prev) => {
      const trimmed = prev.trim();
      if (!trimmed) return `${template} — `;
      if (trimmed.toLowerCase().includes(template.toLowerCase())) return prev;
      return `${template}: ${trimmed}`;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    const cleanNim = nim.trim();
    const cleanNama = namaMahasiswa.trim();
    const cleanPermasalahan = permasalahan.trim();
    const cleanUser =
      userStaff === 'Lainnya' ? userLainnya.trim() : userStaff.trim();
    const finalPenyerahan =
      penyerahanOption === 'Lainnya'
        ? penyerahanLainnya.trim() || 'Lainnya'
        : penyerahanOption;

    if (!cleanNim) {
      setFormError('NIM wajib diisi.');
      return;
    }
    if (!cleanNama) {
      setFormError('Nama Mahasiswa wajib diisi.');
      return;
    }
    if (!cleanPermasalahan) {
      setFormError('Permasalahan mahasiswa wajib diisi.');
      return;
    }
    if (!cleanUser) {
      setFormError('Nama User / Petugas wajib diisi.');
      return;
    }

    const submitDate = new Date();
    const waktuMasuk = formatDateTimeID(submitDate);
    const idTiket = generateTicketId(existingTicketIds, submitDate);
    const waktuSelesai = progress === 'Selesai' ? waktuMasuk : '';

    const payload: NewServicePayload = {
      idTiket,
      waktuMasuk,
      nim: cleanNim,
      namaMahasiswa: cleanNama,
      permasalahan: cleanPermasalahan,
      penyerahanForm: finalPenyerahan,
      user: cleanUser,
      catatan: catatan.trim(),
      progress,
      waktuSelesai,
    };

    setIsSubmitting(true);
    try {
      await onSubmitRecord(payload);
      setLastSubmitted(payload);
      handleReset();
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Terjadi kesalahan saat menyimpan ke Google Sheets.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const liveClockFormatted = formatDateTimeID(now);
  const nextTicketPreview = generateTicketId(existingTicketIds, now);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="font-display text-2xl font-bold tracking-tight text-slate-900">
            Input Form Pelayanan Mahasiswa
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Data tersimpan langsung ke tab{' '}
            <span className="font-medium text-slate-900">{connection.sheetName}</span> di{' '}
            <span className="font-medium text-slate-900">{connection.spreadsheetTitle}</span>.
          </p>
        </div>

        <div className="flex items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-2.5">
          <Clock className="h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
          <div className="leading-tight">
            <p className="text-[11px] font-medium text-slate-500">
              Tanggal &amp; Jam Masuk Otomatis
            </p>
            <p className="font-mono text-sm font-semibold tabular-nums text-slate-900">
              {liveClockFormatted}
            </p>
          </div>
        </div>
      </div>

      {/* Submission confirmation banner */}
      {lastSubmitted && (
        <div
          role="status"
          className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-emerald-200 bg-emerald-50 px-5 py-4"
        >
          <div className="flex items-start gap-3">
            <CheckCircle2
              className="mt-0.5 h-5 w-5 shrink-0 text-emerald-700"
              aria-hidden="true"
            />
            <div className="text-sm">
              <p className="font-semibold text-emerald-950">
                Pelayanan berhasil dicatat ke Google Sheets
              </p>
              <p className="mt-1 text-xs text-emerald-900">
                <span className="font-mono font-semibold">{lastSubmitted.idTiket}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                {lastSubmitted.namaMahasiswa} ({lastSubmitted.nim})
                <span className="mx-1.5" aria-hidden="true">·</span>
                Masuk: <span className="font-mono tabular-nums">{lastSubmitted.waktuMasuk}</span>
                {lastSubmitted.waktuSelesai && (
                  <>
                    <span className="mx-1.5" aria-hidden="true">·</span>
                    Selesai:{' '}
                    <span className="font-mono tabular-nums">{lastSubmitted.waktuSelesai}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onGoToRecords}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-emerald-300 bg-white px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100/60"
            >
              Lihat Data
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setLastSubmitted(null)}
              className="whitespace-nowrap shrink-0 rounded-lg px-2.5 py-1.5 text-xs font-medium text-emerald-800 hover:bg-emerald-100/60"
            >
              Tutup
            </button>
          </div>
        </div>
      )}

      {/* Main Form */}
      <form
        onSubmit={handleSubmit}
        className="rounded-xl border border-slate-200 bg-white"
        noValidate
      >
        {/* Automatic metadata strip */}
        <div className="grid grid-cols-1 gap-4 border-b border-slate-100 bg-slate-50/70 px-6 py-4 sm:grid-cols-3">
          <div>
            <p className="text-xs font-medium text-slate-500">Nomor Tiket (Otomatis)</p>
            <p className="mt-0.5 font-mono text-sm font-semibold tabular-nums text-slate-900">
              {nextTicketPreview}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Tanggal Hari Ini</p>
            <p className="mt-0.5 text-sm font-medium text-slate-900">
              {formatReadableDateID(now)}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500">Waktu Selesai (Otomatis)</p>
            <p className="mt-0.5 font-mono text-sm tabular-nums text-slate-700">
              {progress === 'Selesai'
                ? `${liveClockFormatted} (saat disimpan)`
                : 'Dicatat saat progress Selesai'}
            </p>
          </div>
        </div>

        <div className="space-y-6 p-6">
          {/* Student Identity */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="input-nim"
                className="block text-sm font-medium text-slate-800"
              >
                NIM <span className="text-red-600">*</span>
              </label>
              <input
                id="input-nim"
                type="text"
                inputMode="numeric"
                value={nim}
                onChange={(e) => setNim(e.target.value)}
                placeholder="Contoh: 22552011001"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 font-mono text-sm tabular-nums text-slate-900 transition-colors placeholder:font-sans placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
              <p className="mt-1 text-xs text-slate-500">
                Disimpan sebagai teks sehingga angka 0 di awal NIM tetap utuh.
              </p>
            </div>

            <div>
              <label
                htmlFor="input-nama"
                className="block text-sm font-medium text-slate-800"
              >
                Nama Mahasiswa <span className="text-red-600">*</span>
              </label>
              <input
                id="input-nama"
                type="text"
                value={namaMahasiswa}
                onChange={(e) => setNamaMahasiswa(e.target.value)}
                placeholder="Masukkan nama lengkap mahasiswa"
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              />
            </div>
          </div>

          {/* Permasalahan */}
          <div>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <label
                htmlFor="input-permasalahan"
                className="block text-sm font-medium text-slate-800"
              >
                Permasalahan <span className="text-red-600">*</span>
              </label>
              <span className="text-xs text-slate-500">Pilih kategori cepat jika perlu</span>
            </div>

            <div className="mt-2 flex flex-wrap gap-1.5">
              {PERMASALAHAN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl}
                  type="button"
                  onClick={() => handleTemplateClick(tpl)}
                  className="whitespace-nowrap shrink-0 rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-800"
                >
                  {tpl}
                </button>
              ))}
            </div>

            <textarea
              id="input-permasalahan"
              rows={3}
              value={permasalahan}
              onChange={(e) => setPermasalahan(e.target.value)}
              placeholder="Jelaskan kebutuhan atau kendala akademik mahasiswa secara singkat dan jelas..."
              required
              className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          {/* Penyerahan Form & User */}
          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label
                htmlFor="input-penyerahan"
                className="block text-sm font-medium text-slate-800"
              >
                Penyerahan Form <span className="text-red-600">*</span>
              </label>
              <select
                id="input-penyerahan"
                value={penyerahanOption}
                onChange={(e) => setPenyerahanOption(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                {PENYERAHAN_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>

              {penyerahanOption === 'Lainnya' && (
                <input
                  type="text"
                  value={penyerahanLainnya}
                  onChange={(e) => setPenyerahanLainnya(e.target.value)}
                  placeholder="Sebutkan cara penyerahan form..."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              )}
            </div>

            <div>
              <label
                htmlFor="input-user"
                className="block text-sm font-medium text-slate-800"
              >
                User (Petugas Penerima) <span className="text-red-600">*</span>
              </label>
              <select
                id="input-user"
                value={userStaff}
                onChange={(e) => setUserStaff(e.target.value)}
                required
                className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm text-slate-900 transition-colors focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
              >
                <option value="">Pilih nama petugas...</option>
                {STAFF_USERS.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
                <option value="Lainnya">Lainnya</option>
              </select>

              {userStaff === 'Lainnya' ? (
                <input
                  type="text"
                  value={userLainnya}
                  onChange={(e) => setUserLainnya(e.target.value)}
                  placeholder="Masukkan nama petugas..."
                  className="mt-2 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
                />
              ) : (
                <p className="mt-1 text-xs text-slate-500">
                  Pilih petugas: {STAFF_USERS.join(', ')}.
                </p>
              )}
            </div>
          </div>

          {/* Catatan */}
          <div>
            <label
              htmlFor="input-catatan"
              className="block text-sm font-medium text-slate-800"
            >
              Catatan <span className="text-xs font-normal text-slate-500">(opsional)</span>
            </label>
            <textarea
              id="input-catatan"
              rows={2}
              value={catatan}
              onChange={(e) => setCatatan(e.target.value)}
              placeholder="Contoh: Berkas lengkap, menunggu tanda tangan Ketua Program Studi..."
              className="mt-1.5 w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm leading-relaxed text-slate-900 transition-colors placeholder:text-slate-400 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-700/15"
            />
          </div>

          {/* Progress segmented selector */}
          <div>
            <span className="block text-sm font-medium text-slate-800">
              Progress Awal <span className="text-red-600">*</span>
            </span>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {PROGRESS_OPTIONS.map((opt) => {
                const isSelected = progress === opt;
                return (
                  <button
                    key={opt}
                    type="button"
                    onClick={() => setProgress(opt)}
                    aria-pressed={isSelected}
                    className={`rounded-lg border px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                      isSelected
                        ? opt === 'Selesai'
                          ? 'border-emerald-700 bg-emerald-50 text-emerald-900'
                          : opt === 'Diproses'
                            ? 'border-amber-600 bg-amber-50 text-amber-900'
                            : opt === 'Dibatalkan'
                              ? 'border-red-700 bg-red-50 text-red-900'
                              : 'border-blue-700 bg-blue-50 text-blue-900'
                        : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {progress === 'Selesai' && (
              <div className="mt-3 flex items-start gap-2 rounded-lg border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-700" aria-hidden="true" />
                <span>
                  Karena progress langsung dipilih <strong>Selesai</strong>, kolom{' '}
                  <strong>Tanggal &amp; Jam Selesai</strong> akan terisi otomatis saat formulir disimpan.
                </span>
              </div>
            )}
          </div>

          {formError && (
            <div
              role="alert"
              className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
            >
              {formError}
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-6 py-4">
          <button
            type="button"
            onClick={handleReset}
            disabled={isSubmitting}
            className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
          >
            <RotateCcw className="h-4 w-4" aria-hidden="true" />
            Bersihkan Form
          </button>

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:opacity-60"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Menyimpan ke Spreadsheet...
              </>
            ) : (
              <>
                <Send className="h-4 w-4" aria-hidden="true" />
                Simpan ke Spreadsheet
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
