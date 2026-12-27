import { useState } from 'react';
import { GraduationCap, FileSpreadsheet, Clock, ShieldCheck } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice: string | null;
}

const HERO_IMAGE = '/src/assets/images/campus_academic_desk_1798339049687.jpg';

export function SignedOutLanding({
  onSignIn,
  isSigningIn,
  notice,
}: SignedOutLandingProps) {
  const [imageError, setImageError] = useState(false);

  return (
    <div className="min-h-screen bg-white text-slate-900 lg:grid lg:grid-cols-[1.08fr_0.92fr]">
      {/* Left panel: crisp copy + Google sign-in */}
      <div className="flex flex-col justify-between px-6 py-8 sm:px-12 lg:px-16 lg:py-12">
        <header className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-blue-900 text-white">
            <GraduationCap className="h-5 w-5" aria-hidden="true" />
          </div>
          <span className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap">
            Pelayanan Mahasiswa
          </span>
        </header>

        <main className="mx-auto my-12 w-full max-w-lg lg:mx-0">
          <p className="text-sm font-medium text-blue-800">
            Administrasi Akademik &amp; Layanan Terpadu
          </p>
          <h1 className="mt-3 text-balance font-display text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl lg:text-[2.65rem] lg:leading-[1.15]">
            Catat dan pantau pelayanan mahasiswa langsung di Google Sheets
          </h1>
          <p className="mt-4 text-base leading-relaxed text-slate-600">
            Setiap pengajuan tercatat rapi dengan tanggal dan jam masuk otomatis,
            data mahasiswa, progres pengerjaan, hingga cap waktu selesai otomatis
            yang tersimpan langsung ke spreadsheet pilihan Anda.
          </p>

          <div className="mt-8 space-y-3 border-y border-slate-200 py-5">
            <div className="flex items-start gap-3">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Waktu masuk &amp; selesai otomatis</span>{' '}
                — tercatat presisi saat formulir disimpan dan saat status diubah ke Selesai.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <FileSpreadsheet className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Database Google Sheets terpusat</span>{' '}
                — setelah masuk, aplikasi langsung terhubung ke spreadsheet database pelayanan bersama di semua perangkat.
              </p>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-blue-800" aria-hidden="true" />
              <p className="text-sm text-slate-700">
                <span className="font-semibold text-slate-900">Akses aman dengan izin Anda</span>{' '}
                — aplikasi membaca dan memperbarui data Google Sheets setelah Anda masuk menggunakan akun yang memiliki akses.
              </p>
            </div>
          </div>

          <div className="mt-8">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button w-full sm:w-auto sm:min-w-[260px]"
            >
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                    aria-hidden="true"
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    />
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    />
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    />
                  </svg>
                </div>
                <span>{isSigningIn ? 'Menghubungkan akun...' : 'Sign in with Google'}</span>
              </div>
            </button>

            <p className="mt-3 text-xs leading-relaxed text-slate-500">
              Kolom tercatat: ID Tiket · Tanggal &amp; Jam Masuk · NIM · Nama Mahasiswa ·
              Permasalahan · Penyerahan Form · User · Catatan · Progress · Tanggal &amp; Jam Selesai.
            </p>

            {notice && (
              <div
                role="alert"
                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800"
              >
                {notice}
              </div>
            )}
          </div>
        </main>

        <footer className="text-xs text-slate-500">
          Portal Pencatatan Pelayanan Akademik · Terintegrasi dengan Google Sheets
        </footer>
      </div>

      {/* Right panel: full-bleed architectural academic service hall photograph */}
      <div className="relative hidden min-h-screen overflow-hidden bg-slate-900 lg:block">
        {!imageError ? (
          <img
            src={HERO_IMAGE}
            alt="Suasana loket pelayanan akademik mahasiswa di kampus modern"
            referrerPolicy="no-referrer"
            onError={() => setImageError(true)}
            className="h-full w-full object-cover object-center"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-900 via-blue-950 to-slate-800 p-12 text-white">
            <div className="max-w-sm text-center">
              <GraduationCap className="mx-auto h-14 w-14 text-blue-200" />
              <p className="mt-4 font-display text-xl font-semibold">
                Layanan Akademik Mahasiswa
              </p>
            </div>
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent"
          aria-hidden="true"
        />
        <div className="absolute inset-x-0 bottom-0 p-10 text-white">
          <p className="max-w-md font-display text-xl font-semibold leading-snug">
            Satu catatan terpadu dari loket penerimaan hingga layanan selesai diproses.
          </p>
          <p className="mt-2 max-w-md text-sm text-slate-200">
            Data tersimpan rapi di akun Google Drive instansi Anda dan dapat dibuka kapan saja sebagai spreadsheet standar.
          </p>
        </div>
      </div>
    </div>
  );
}
