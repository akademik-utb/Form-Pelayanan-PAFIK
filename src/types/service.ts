export type ProgressStatus = 'Menunggu' | 'Diproses' | 'Selesai' | 'Dibatalkan';

export const PROGRESS_OPTIONS: ProgressStatus[] = [
  'Menunggu',
  'Diproses',
  'Selesai',
  'Dibatalkan',
];

export const PENYERAHAN_OPTIONS = [
  'Langsung di Loket',
  'Online / WhatsApp',
  'Email Akademik',
  'Perwakilan / Titip',
  'Lainnya',
] as const;

export const PERMASALAHAN_TEMPLATES = [
  'KRS / Perwalian',
  'Surat Aktif Kuliah',
  'Transkrip / Nilai',
  'Cuti Akademik',
  'Pembayaran / UKT',
  'Wisuda / Ijazah',
] as const;

export const STAFF_USERS = [
  'Lute',
  'Alan',
  'Jae',
  'Ika',
  'Mery',
] as const;

export const SHEET_HEADERS = [
  'ID Tiket',
  'Tanggal & Jam Masuk',
  'NIM',
  'Nama Mahasiswa',
  'Permasalahan',
  'Penyerahan Form',
  'User',
  'Catatan',
  'Progress',
  'Tanggal & Jam Selesai',
] as const;

export interface ServiceRecord {
  /** 1-indexed row number inside Google Sheets (header is row 1) */
  rowNumber: number;
  idTiket: string;
  waktuMasuk: string;
  nim: string;
  namaMahasiswa: string;
  permasalahan: string;
  penyerahanForm: string;
  user: string;
  catatan: string;
  progress: ProgressStatus;
  waktuSelesai: string;
}

export interface NewServicePayload {
  idTiket: string;
  waktuMasuk: string;
  nim: string;
  namaMahasiswa: string;
  permasalahan: string;
  penyerahanForm: string;
  user: string;
  catatan: string;
  progress: ProgressStatus;
  waktuSelesai: string;
}

export interface UpdateServicePayload {
  nim: string;
  namaMahasiswa: string;
  permasalahan: string;
  penyerahanForm: string;
  user: string;
  catatan: string;
  progress: ProgressStatus;
  waktuSelesai: string;
}

export interface SheetTabInfo {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheets: SheetTabInfo[];
}

export interface SpreadsheetConnection {
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetId: number;
  sheetName: string;
}

export interface DriveSpreadsheetFile {
  id: string;
  name: string;
  modifiedTime?: string;
}

export type AppView = 'overview' | 'form' | 'records' | 'sheet';

export interface ConfirmDialogState {
  title: string;
  description: string;
  details?: Array<{ label: string; before?: string; after: string }>;
  warningNote?: string;
  confirmLabel: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}
