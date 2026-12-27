import {
  NewNotePayload,
  NewServicePayload,
  NewTaskPayload,
  NOTE_HEADERS,
  PROGRESS_OPTIONS,
  ProgressStatus,
  ServiceRecord,
  SharedNote,
  SHEET_HEADERS,
  SheetTabInfo,
  SpreadsheetMetadata,
  TASK_HEADERS,
  TASK_PRIORITY_OPTIONS,
  TASK_STATUS_OPTIONS,
  TaskPriority,
  TaskStatus,
  TeamTask,
  UpdateNotePayload,
  UpdateServicePayload,
  UpdateTaskPayload,
} from '../types/service';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

/**
 * Fixed shared Google Spreadsheet ID used across all devices and logged-in accounts.
 */
export const FIXED_SPREADSHEET_ID = '1cwXHJXSJjYs_K9dlYwWtq10yHmkCEwQj6Krqq3-WG8o';
export const NOTES_SHEET_TITLE = 'Notes';
export const TASKS_SHEET_TITLE = 'Timeline Tugas';

export class UnauthorizedError extends Error {
  constructor(message = 'Sesi akses Google telah berakhir. Silakan masuk kembali.') {
    super(message);
    this.name = 'UnauthorizedError';
  }
}

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = 'SheetsApiError';
    this.status = status;
  }
}

function quoteSheetName(sheetName: string): string {
  const escaped = sheetName.replace(/'/g, "''");
  return `'${escaped}'`;
}

function normalizeProgress(value: string): ProgressStatus {
  const trimmed = (value || '').trim().toLowerCase();
  const found = PROGRESS_OPTIONS.find((opt) => opt.toLowerCase() === trimmed);
  return found ?? 'Menunggu';
}

async function apiRequest<T>(url: string, token: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(init?.headers ?? {}),
    },
  });

  if (response.status === 401) {
    throw new UnauthorizedError();
  }

  if (!response.ok) {
    let message = `Permintaan gagal (${response.status}).`;
    try {
      const errorData = await response.json();
      if (errorData?.error?.message) {
        message = errorData.error.message;
      }
    } catch {
      // Fallback to default message
    }
    throw new SheetsApiError(message, response.status);
  }

  return response.json() as Promise<T>;
}

/**
 * Fetch spreadsheet title and real sheet tab metadata (never hardcodes "Sheet1").
 */
export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string = FIXED_SPREADSHEET_ID
): Promise<SpreadsheetMetadata> {
  const params = new URLSearchParams({
    fields: 'spreadsheetId,properties.title,sheets(properties(sheetId,title,gridProperties))',
  });

  const data = await apiRequest<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{
      properties?: {
        sheetId?: number;
        title?: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}?${params.toString()}`, token);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title ?? 'Tanpa Judul',
    sheets: (data.sheets ?? []).map((s) => ({
      sheetId: s.properties?.sheetId ?? 0,
      title: s.properties?.title ?? 'Sheet1',
      rowCount: s.properties?.gridProperties?.rowCount ?? 1000,
      columnCount: s.properties?.gridProperties?.columnCount ?? 26,
    })),
  };
}

/**
 * Initialize or replace Row 1 column headers in the sheet tab.
 */
export async function initializeSheetHeaders(
  token: string,
  spreadsheetId: string,
  sheetName: string
): Promise<void> {
  const headerRange = encodeURIComponent(`${quoteSheetName(sheetName)}!A1:J1`);
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[...SHEET_HEADERS]],
      }),
    }
  );
}

/**
 * Read header row + all service rows from the specified tab.
 */
export async function fetchServiceRecords(
  token: string,
  spreadsheetId: string,
  sheetName: string
): Promise<{ records: ServiceRecord[]; headers: string[]; hasExpectedHeaders: boolean }> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A1:J`);
  const data = await apiRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?majorDimension=ROWS`,
    token
  );

  const values = data.values ?? [];
  if (values.length === 0) {
    return { records: [], headers: [], hasExpectedHeaders: false };
  }

  const headerRow = (values[0] ?? []).map((cell) => String(cell ?? '').trim());
  const hasExpectedHeaders =
    headerRow.length >= 10 &&
    headerRow[0].toLowerCase().includes('tiket') &&
    headerRow[2].toLowerCase().includes('nim');

  const records: ServiceRecord[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i] ?? [];
    const hasContent = row.some((cell) => String(cell ?? '').trim().length > 0);
    if (!hasContent) continue;

    records.push({
      rowNumber: i + 1,
      idTiket: String(row[0] ?? '').trim(),
      waktuMasuk: String(row[1] ?? '').trim(),
      nim: String(row[2] ?? '').trim(),
      namaMahasiswa: String(row[3] ?? '').trim(),
      permasalahan: String(row[4] ?? '').trim(),
      penyerahanForm: String(row[5] ?? '').trim(),
      user: String(row[6] ?? '').trim(),
      catatan: String(row[7] ?? '').trim(),
      progress: normalizeProgress(String(row[8] ?? '')),
      waktuSelesai: String(row[9] ?? '').trim(),
    });
  }

  return { records, headers: headerRow, hasExpectedHeaders };
}

/**
 * Append a new student service record to the connected sheet tab.
 */
export async function appendServiceRecord(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  payload: NewServicePayload
): Promise<void> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A:J`);
  const rowValues = [
    payload.idTiket,
    payload.waktuMasuk,
    payload.nim,
    payload.namaMahasiswa,
    payload.permasalahan,
    payload.penyerahanForm,
    payload.user,
    payload.catatan,
    payload.progress,
    payload.waktuSelesai,
  ];

  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}

/**
 * Update an existing row in the connected sheet tab.
 */
export async function updateServiceRecord(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  record: ServiceRecord,
  updates: UpdateServicePayload
): Promise<void> {
  const range = encodeURIComponent(
    `${quoteSheetName(sheetName)}!A${record.rowNumber}:J${record.rowNumber}`
  );
  const rowValues = [
    record.idTiket,
    record.waktuMasuk,
    updates.nim,
    updates.namaMahasiswa,
    updates.permasalahan,
    updates.penyerahanForm,
    updates.user,
    updates.catatan,
    updates.progress,
    updates.waktuSelesai,
  ];

  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}

/**
 * Delete a specific row cleanly from the sheet using deleteDimension.
 */
export async function deleteServiceRecord(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            deleteDimension: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: rowNumber - 1,
                endIndex: rowNumber,
              },
            },
          },
        ],
      }),
    }
  );
}

/**
 * Ensure a dedicated "Notes" tab exists in the shared spreadsheet.
 * Never overwrites or alters any existing tab.
 */
export async function ensureNotesSheet(
  token: string,
  spreadsheetId: string,
  existingTabs: SheetTabInfo[]
): Promise<SheetTabInfo> {
  const existing = existingTabs.find(
    (t) => t.title.trim().toLowerCase() === NOTES_SHEET_TITLE.toLowerCase()
  );
  if (existing) {
    return existing;
  }

  const addRes = await apiRequest<{
    replies?: Array<{
      addSheet?: {
        properties?: {
          sheetId?: number;
          title?: string;
          gridProperties?: { rowCount?: number; columnCount?: number };
        };
      };
    }>;
  }>(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title: NOTES_SHEET_TITLE,
              gridProperties: {
                rowCount: 1000,
                columnCount: 8,
                frozenRowCount: 1,
              },
            },
          },
        },
      ],
    }),
  });

  const props = addRes.replies?.[0]?.addSheet?.properties;
  const tab: SheetTabInfo = {
    sheetId: props?.sheetId ?? 0,
    title: props?.title ?? NOTES_SHEET_TITLE,
    rowCount: props?.gridProperties?.rowCount ?? 1000,
    columnCount: props?.gridProperties?.columnCount ?? 8,
  };

  // Write headers into Row 1
  const headerRange = encodeURIComponent(`${quoteSheetName(tab.title)}!A1:F1`);
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[...NOTE_HEADERS]],
      }),
    }
  );

  // Format header bar & column widths (best-effort)
  try {
    const widths = [150, 175, 130, 220, 420, 110];
    await apiRequest(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: tab.sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: NOTE_HEADERS.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.08, green: 0.21, blue: 0.45 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                    verticalAlignment: 'MIDDLE',
                    horizontalAlignment: 'LEFT',
                    padding: { top: 8, bottom: 8, left: 8, right: 8 },
                  },
                },
                fields:
                  'userEnteredFormat(backgroundColor,textFormat,verticalAlignment,horizontalAlignment,padding)',
              },
            },
            ...widths.map((px, idx) => ({
              updateDimensionProperties: {
                range: {
                  sheetId: tab.sheetId,
                  dimension: 'COLUMNS',
                  startIndex: idx,
                  endIndex: idx + 1,
                },
                properties: { pixelSize: px },
                fields: 'pixelSize',
              },
            })),
          ],
        }),
      }
    );
  } catch {
    // Non-fatal formatting failure
  }

  return tab;
}

/**
 * Fetch all shared notes from the Notes tab.
 */
export async function fetchNotes(
  token: string,
  spreadsheetId: string,
  sheetName: string
): Promise<SharedNote[]> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A1:F`);
  const data = await apiRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?majorDimension=ROWS`,
    token
  );

  const values = data.values ?? [];
  if (values.length <= 1) {
    return [];
  }

  const notes: SharedNote[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i] ?? [];
    const hasContent = row.some((cell) => String(cell ?? '').trim().length > 0);
    if (!hasContent) continue;

    const pinRaw = String(row[5] ?? '').trim().toLowerCase();
    notes.push({
      rowNumber: i + 1,
      idNote: String(row[0] ?? '').trim(),
      waktuDibuat: String(row[1] ?? '').trim(),
      user: String(row[2] ?? '').trim(),
      judul: String(row[3] ?? '').trim(),
      isiNote: String(row[4] ?? '').trim(),
      disematkan: pinRaw === 'ya' || pinRaw === 'true' || pinRaw === 'pinned',
    });
  }

  return notes;
}

/**
 * Append a new shared note to the Notes tab.
 */
export async function appendNote(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  payload: NewNotePayload
): Promise<void> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A:F`);
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            payload.idNote,
            payload.waktuDibuat,
            payload.user,
            payload.judul,
            payload.isiNote,
            payload.disematkan ? 'Ya' : 'Tidak',
          ],
        ],
      }),
    }
  );
}

/**
 * Update an existing shared note row in the Notes tab.
 */
export async function updateNote(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  note: SharedNote,
  updates: UpdateNotePayload
): Promise<void> {
  const range = encodeURIComponent(
    `${quoteSheetName(sheetName)}!A${note.rowNumber}:F${note.rowNumber}`
  );
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            note.idNote,
            note.waktuDibuat,
            updates.user,
            updates.judul,
            updates.isiNote,
            updates.disematkan ? 'Ya' : 'Tidak',
          ],
        ],
      }),
    }
  );
}

/**
 * Delete a shared note row from the Notes tab.
 */
export async function deleteNote(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await deleteServiceRecord(token, spreadsheetId, sheetId, rowNumber);
}

function normalizeTaskStatus(value: string): TaskStatus {
  const trimmed = (value || '').trim().toLowerCase();
  const found = TASK_STATUS_OPTIONS.find((s) => s.toLowerCase() === trimmed);
  return found ?? 'Belum Mulai';
}

function normalizeTaskPriority(value: string): TaskPriority {
  const trimmed = (value || '').trim().toLowerCase();
  const found = TASK_PRIORITY_OPTIONS.find((p) => p.toLowerCase() === trimmed);
  return found ?? 'Sedang';
}

function normalizeProgressPct(raw: string): number {
  const num = parseInt(String(raw ?? '').replace(/[^0-9-]/g, ''), 10);
  if (Number.isNaN(num)) return 0;
  return Math.max(0, Math.min(100, num));
}

/**
 * Ensure a dedicated "Timeline Tugas" tab exists in the shared spreadsheet.
 * Never overwrites or alters any existing tab.
 */
export async function ensureTasksSheet(
  token: string,
  spreadsheetId: string,
  existingTabs: SheetTabInfo[]
): Promise<SheetTabInfo> {
  const existing = existingTabs.find(
    (t) => t.title.trim().toLowerCase() === TASKS_SHEET_TITLE.toLowerCase()
  );
  if (existing) {
    return existing;
  }

  const addRes = await apiRequest<{
    replies?: Array<{
      addSheet?: {
        properties?: {
          sheetId?: number;
          title?: string;
          gridProperties?: { rowCount?: number; columnCount?: number };
        };
      };
    }>;
  }>(`${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`, token, {
    method: 'POST',
    body: JSON.stringify({
      requests: [
        {
          addSheet: {
            properties: {
              title: TASKS_SHEET_TITLE,
              gridProperties: {
                rowCount: 1000,
                columnCount: 12,
                frozenRowCount: 1,
              },
            },
          },
        },
      ],
    }),
  });

  const props = addRes.replies?.[0]?.addSheet?.properties;
  const tab: SheetTabInfo = {
    sheetId: props?.sheetId ?? 0,
    title: props?.title ?? TASKS_SHEET_TITLE,
    rowCount: props?.gridProperties?.rowCount ?? 1000,
    columnCount: props?.gridProperties?.columnCount ?? 12,
  };

  // Write headers into Row 1
  const headerRange = encodeURIComponent(`${quoteSheetName(tab.title)}!A1:K1`);
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${headerRange}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[...TASK_HEADERS]],
      }),
    }
  );

  // Format header bar & column widths (best-effort)
  try {
    const widths = [150, 230, 280, 120, 110, 130, 130, 145, 110, 320, 175];
    await apiRequest(
      `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      token,
      {
        method: 'POST',
        body: JSON.stringify({
          requests: [
            {
              repeatCell: {
                range: {
                  sheetId: tab.sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1,
                  startColumnIndex: 0,
                  endColumnIndex: TASK_HEADERS.length,
                },
                cell: {
                  userEnteredFormat: {
                    backgroundColor: { red: 0.08, green: 0.21, blue: 0.45 },
                    textFormat: {
                      foregroundColor: { red: 1, green: 1, blue: 1 },
                      bold: true,
                      fontSize: 10,
                    },
                    verticalAlignment: 'MIDDLE',
                    horizontalAlignment: 'LEFT',
                    padding: { top: 8, bottom: 8, left: 8, right: 8 },
                  },
                },
                fields:
                  'userEnteredFormat(backgroundColor,textFormat,verticalAlignment,horizontalAlignment,padding)',
              },
            },
            ...widths.map((px, idx) => ({
              updateDimensionProperties: {
                range: {
                  sheetId: tab.sheetId,
                  dimension: 'COLUMNS',
                  startIndex: idx,
                  endIndex: idx + 1,
                },
                properties: { pixelSize: px },
                fields: 'pixelSize',
              },
            })),
          ],
        }),
      }
    );
  } catch {
    // Non-fatal formatting failure
  }

  return tab;
}

/**
 * Fetch all team tasks from the Timeline Tugas tab.
 */
export async function fetchTasks(
  token: string,
  spreadsheetId: string,
  sheetName: string
): Promise<TeamTask[]> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A1:K`);
  const data = await apiRequest<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?majorDimension=ROWS`,
    token
  );

  const values = data.values ?? [];
  if (values.length <= 1) {
    return [];
  }

  const tasks: TeamTask[] = [];
  for (let i = 1; i < values.length; i++) {
    const row = values[i] ?? [];
    const hasContent = row.some((cell) => String(cell ?? '').trim().length > 0);
    if (!hasContent) continue;

    tasks.push({
      rowNumber: i + 1,
      idTugas: String(row[0] ?? '').trim(),
      namaTugas: String(row[1] ?? '').trim(),
      deskripsi: String(row[2] ?? '').trim(),
      pic: String(row[3] ?? '').trim(),
      prioritas: normalizeTaskPriority(String(row[4] ?? '')),
      tanggalMulai: String(row[5] ?? '').trim(),
      tanggalSelesai: String(row[6] ?? '').trim(),
      status: normalizeTaskStatus(String(row[7] ?? '')),
      progress: normalizeProgressPct(String(row[8] ?? '0')),
      catatanKerja: String(row[9] ?? '').trim(),
      terakhirDiperbarui: String(row[10] ?? '').trim(),
    });
  }

  return tasks;
}

/**
 * Append a new team task to the Timeline Tugas tab.
 */
export async function appendTask(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  payload: NewTaskPayload
): Promise<void> {
  const range = encodeURIComponent(`${quoteSheetName(sheetName)}!A:K`);
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
    token,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [
          [
            payload.idTugas,
            payload.namaTugas,
            payload.deskripsi,
            payload.pic,
            payload.prioritas,
            payload.tanggalMulai,
            payload.tanggalSelesai,
            payload.status,
            String(payload.progress),
            payload.catatanKerja,
            payload.terakhirDiperbarui,
          ],
        ],
      }),
    }
  );
}

/**
 * Update an existing team task row in the Timeline Tugas tab.
 */
export async function updateTask(
  token: string,
  spreadsheetId: string,
  sheetName: string,
  task: TeamTask,
  updates: UpdateTaskPayload
): Promise<void> {
  const range = encodeURIComponent(
    `${quoteSheetName(sheetName)}!A${task.rowNumber}:K${task.rowNumber}`
  );
  await apiRequest(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}?valueInputOption=RAW`,
    token,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [
          [
            task.idTugas,
            updates.namaTugas,
            updates.deskripsi,
            updates.pic,
            updates.prioritas,
            updates.tanggalMulai,
            updates.tanggalSelesai,
            updates.status,
            String(updates.progress),
            updates.catatanKerja,
            updates.terakhirDiperbarui,
          ],
        ],
      }),
    }
  );
}

/**
 * Delete a team task row from the Timeline Tugas tab.
 */
export async function deleteTask(
  token: string,
  spreadsheetId: string,
  sheetId: number,
  rowNumber: number
): Promise<void> {
  await deleteServiceRecord(token, spreadsheetId, sheetId, rowNumber);
}
