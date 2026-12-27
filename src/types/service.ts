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

export const NOTE_HEADERS = [
  'ID Note',
  'Tanggal & Jam',
  'User',
  'Judul',
  'Isi Note',
  'Disematkan',
] as const;

export interface SharedNote {
  /** 1-indexed row number inside the Notes sheet tab (header is row 1) */
  rowNumber: number;
  idNote: string;
  waktuDibuat: string;
  user: string;
  judul: string;
  isiNote: string;
  disematkan: boolean;
}

export interface NewNotePayload {
  idNote: string;
  waktuDibuat: string;
  user: string;
  judul: string;
  isiNote: string;
  disematkan: boolean;
}

export interface UpdateNotePayload {
  user: string;
  judul: string;
  isiNote: string;
  disematkan: boolean;
}

export type TaskStatus = 'Belum Mulai' | 'Dikerjakan' | 'Menunggu Review' | 'Selesai';
export type TaskPriority = 'Rendah' | 'Sedang' | 'Tinggi';

export const TASK_STATUS_OPTIONS: TaskStatus[] = [
  'Belum Mulai',
  'Dikerjakan',
  'Menunggu Review',
  'Selesai',
];

export const TASK_PRIORITY_OPTIONS: TaskPriority[] = [
  'Rendah',
  'Sedang',
  'Tinggi',
];

export const TASK_HEADERS = [
  'ID Tugas',
  'Nama Tugas',
  'Deskripsi',
  'PIC',
  'Prioritas',
  'Tanggal Mulai',
  'Tanggal Selesai',
  'Status',
  'Progress (%)',
  'Catatan Kerja',
  'Terakhir Diperbarui',
] as const;

export interface TeamTask {
  /** 1-indexed row number inside the Timeline Tugas tab (header is row 1) */
  rowNumber: number;
  idTugas: string;
  namaTugas: string;
  deskripsi: string;
  pic: string;
  prioritas: TaskPriority;
  tanggalMulai: string; // YYYY-MM-DD
  tanggalSelesai: string; // YYYY-MM-DD
  status: TaskStatus;
  progress: number; // 0..100
  catatanKerja: string;
  terakhirDiperbarui: string;
}

export interface NewTaskPayload {
  idTugas: string;
  namaTugas: string;
  deskripsi: string;
  pic: string;
  prioritas: TaskPriority;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: TaskStatus;
  progress: number;
  catatanKerja: string;
  terakhirDiperbarui: string;
}

export interface UpdateTaskPayload {
  namaTugas: string;
  deskripsi: string;
  pic: string;
  prioritas: TaskPriority;
  tanggalMulai: string;
  tanggalSelesai: string;
  status: TaskStatus;
  progress: number;
  catatanKerja: string;
  terakhirDiperbarui: string;
}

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

export type AppView = 'home' | 'overview' | 'form' | 'records' | 'tasks' | 'sheet';

export interface ConfirmDialogState {
  title: string;
  description: string;
  details?: Array<{ label: string; before?: string; after: string }>;
  warningNote?: string;
  confirmLabel: string;
  variant?: 'primary' | 'danger';
  onConfirm: () => Promise<void> | void;
}
