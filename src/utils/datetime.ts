import { ServiceRecord, TeamTask } from '../types/service';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/**
 * Format Date as readable Indonesian timestamp: DD/MM/YYYY HH:mm:ss
 * Stored as plain string (RAW) in Google Sheets to prevent locale flipping.
 */
export function formatDateTimeID(date: Date = new Date()): string {
  const day = pad2(date.getDate());
  const month = pad2(date.getMonth() + 1);
  const year = date.getFullYear();
  const hours = pad2(date.getHours());
  const minutes = pad2(date.getMinutes());
  const seconds = pad2(date.getSeconds());
  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
}

/**
 * Parse DD/MM/YYYY HH:mm:ss (or ISO fallback) back into Date for duration & sorting.
 */
export function parseDateTimeID(raw: string): Date | null {
  if (!raw || !raw.trim()) return null;
  const trimmed = raw.trim();

  // Match DD/MM/YYYY HH:mm:ss or DD/MM/YYYY HH:mm
  const match = trimmed.match(
    /^(\d{1,2})[/-](\d{1,2})[/-](\d{4})(?:\s+(\d{1,2}):(\d{2})(?::(\d{2}))?)?$/
  );
  if (match) {
    const [, d, m, y, hh = '0', mm = '0', ss = '0'] = match;
    const date = new Date(
      Number(y),
      Number(m) - 1,
      Number(d),
      Number(hh),
      Number(mm),
      Number(ss)
    );
    return Number.isNaN(date.getTime()) ? null : date;
  }

  const parsed = new Date(trimmed);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/**
 * Format Indonesian day + date label for live header clock display.
 */
export function formatReadableDateID(date: Date = new Date()): string {
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

/**
 * Format short Indonesian date-time string for relative / secondary display.
 */
export function formatModifiedDateID(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

/**
 * Compute concise Indonesian duration string between start and completion timestamps.
 */
export function computeDuration(startRaw: string, endRaw: string): string {
  const start = parseDateTimeID(startRaw);
  const end = parseDateTimeID(endRaw);
  if (!start || !end) return '—';

  const diffMs = end.getTime() - start.getTime();
  if (diffMs < 0) return '—';

  const totalMinutes = Math.floor(diffMs / 60000);
  const totalSeconds = Math.floor(diffMs / 1000);

  if (totalSeconds < 60) {
    return `${totalSeconds} dtk`;
  }
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `${days} hr ${hours} j`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} j ${minutes} mnt` : `${hours} j`;
  }
  return `${minutes} mnt`;
}

/**
 * Generate a human-readable, collision-resistant ticket ID: PL-YYYYMMDD-NNN
 */
export function generateTicketId(existingIds: string[], date: Date = new Date()): string {
  const prefix = `PL-${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-`;
  let maxNum = 0;

  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const suffix = id.slice(prefix.length);
      const parsed = parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Generate a human-readable, collision-resistant note ID: NT-YYYYMMDD-NNN
 */
export function generateNoteId(existingIds: string[], date: Date = new Date()): string {
  const prefix = `NT-${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-`;
  let maxNum = 0;

  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const suffix = id.slice(prefix.length);
      const parsed = parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Generate a human-readable, collision-resistant task ID: TG-YYYYMMDD-NNN
 */
export function generateTaskId(existingIds: string[], date: Date = new Date()): string {
  const prefix = `TG-${date.getFullYear()}${pad2(date.getMonth() + 1)}${pad2(date.getDate())}-`;
  let maxNum = 0;

  for (const id of existingIds) {
    if (id.startsWith(prefix)) {
      const suffix = id.slice(prefix.length);
      const parsed = parseInt(suffix, 10);
      if (!Number.isNaN(parsed) && parsed > maxNum) {
        maxNum = parsed;
      }
    }
  }

  return `${prefix}${String(maxNum + 1).padStart(3, '0')}`;
}

/**
 * Return local date formatted as YYYY-MM-DD for native date inputs.
 */
export function getTodayIsoDate(date: Date = new Date()): string {
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(date.getDate())}`;
}

/**
 * Parse YYYY-MM-DD string safely as local midnight Date.
 */
export function parseIsoDateLocal(raw: string): Date | null {
  if (!raw) return null;
  const match = raw.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!match) return null;
  const [, y, m, d] = match;
  const date = new Date(Number(y), Number(m) - 1, Number(d), 0, 0, 0, 0);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Format YYYY-MM-DD into concise Indonesian display date (e.g. "26 Des 2026").
 */
export function formatShortDateID(raw: string): string {
  const d = parseIsoDateLocal(raw);
  if (!d) return raw || '—';
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(d);
}

/**
 * Check if a task is past its due date and not yet completed.
 */
export function isTaskOverdue(task: TeamTask): boolean {
  if (task.status === 'Selesai') return false;
  const due = parseIsoDateLocal(task.tanggalSelesai);
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return due.getTime() < today.getTime();
}

/**
 * Check if a task is due within the next N days (inclusive of today) and not yet completed.
 */
export function isTaskDueSoon(task: TeamTask, days = 2): boolean {
  if (task.status === 'Selesai') return false;
  const due = parseIsoDateLocal(task.tanggalSelesai);
  if (!due) return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = (due.getTime() - today.getTime()) / (1000 * 60 * 60 * 24);
  return diffDays >= 0 && diffDays <= days;
}

/**
 * Check whether a timestamp string falls on the current local calendar day.
 */
export function isToday(raw: string): boolean {
  const d = parseDateTimeID(raw);
  if (!d) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  );
}

/**
 * Check whether a timestamp string falls in the current local calendar week (Monday–Sunday).
 */
export function isThisWeek(raw: string): boolean {
  const d = parseDateTimeID(raw);
  if (!d) return false;
  const now = new Date();
  const startOfWeek = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const day = startOfWeek.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;
  startOfWeek.setDate(startOfWeek.getDate() + diffToMonday);
  startOfWeek.setHours(0, 0, 0, 0);

  const endOfWeek = new Date(startOfWeek);
  endOfWeek.setDate(startOfWeek.getDate() + 7);

  return d >= startOfWeek && d < endOfWeek;
}

/**
 * Check whether a timestamp string falls in the current local calendar month.
 */
export function isThisMonth(raw: string): boolean {
  const d = parseDateTimeID(raw);
  if (!d) return false;
  const now = new Date();
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth()
  );
}

/**
 * Format millisecond duration into concise Indonesian text.
 */
export function formatDurationMs(diffMs: number): string {
  if (!Number.isFinite(diffMs) || diffMs < 0) return '—';

  const totalSeconds = Math.round(diffMs / 1000);
  if (totalSeconds < 60) {
    return `${totalSeconds} dtk`;
  }

  const totalMinutes = Math.round(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return hours > 0 ? `${days} hr ${hours} j` : `${days} hr`;
  }
  if (hours > 0) {
    return minutes > 0 ? `${hours} j ${minutes} mnt` : `${hours} j`;
  }
  return `${minutes} mnt`;
}

/**
 * Compute average completion duration across records with valid start and end timestamps.
 */
export function computeAverageDuration(records: ServiceRecord[]): {
  label: string;
  sampleCount: number;
} {
  let totalMs = 0;
  let sampleCount = 0;

  for (const r of records) {
    if (!r.waktuMasuk || !r.waktuSelesai) continue;
    const start = parseDateTimeID(r.waktuMasuk);
    const end = parseDateTimeID(r.waktuSelesai);
    if (!start || !end) continue;
    const diff = end.getTime() - start.getTime();
    if (diff < 0) continue;
    totalMs += diff;
    sampleCount += 1;
  }

  if (sampleCount === 0) {
    return { label: '—', sampleCount: 0 };
  }

  return {
    label: formatDurationMs(totalMs / sampleCount),
    sampleCount,
  };
}

/**
 * Safely escape CSV cell and export records to downloadable UTF-8 BOM CSV file.
 */
export function exportRecordsToCsv(records: ServiceRecord[], filenamePrefix = 'pelayanan-mahasiswa'): void {
  const headers = [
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
  ];

  const escapeCell = (val: string) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...records.map((r) =>
      [
        r.idTiket,
        r.waktuMasuk,
        // Prefix apostrophe-safe or quoted formula text? Keep clean text; Excel users read CSV nicely
        r.nim,
        r.namaMahasiswa,
        r.permasalahan,
        r.penyerahanForm,
        r.user,
        r.catatan,
        r.progress,
        r.waktuSelesai,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export team worksheet tasks to downloadable UTF-8 BOM CSV file.
 */
export function exportTasksToCsv(
  tasks: TeamTask[],
  filenamePrefix = 'lembar-kerja-tim'
): void {
  const headers = [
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
  ];

  const escapeCell = (val: string | number) => {
    const str = String(val ?? '');
    if (/[",\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const lines = [
    headers.map(escapeCell).join(','),
    ...tasks.map((t) =>
      [
        t.idTugas,
        t.namaTugas,
        t.deskripsi,
        t.pic,
        t.prioritas,
        t.tanggalMulai,
        t.tanggalSelesai,
        t.status,
        t.progress,
        t.catatanKerja,
        t.terakhirDiperbarui,
      ]
        .map(escapeCell)
        .join(',')
    ),
  ];

  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const now = new Date();
  const stamp = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${stamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
