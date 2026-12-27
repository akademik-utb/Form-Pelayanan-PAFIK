import {
  NewServicePayload,
  PROGRESS_OPTIONS,
  ProgressStatus,
  ServiceRecord,
  SHEET_HEADERS,
  SpreadsheetMetadata,
  UpdateServicePayload,
} from '../types/service';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

/**
 * Fixed shared Google Spreadsheet ID used across all devices and logged-in accounts.
 */
export const FIXED_SPREADSHEET_ID = '1cwXHJXSJjYs_K9dlYwWtq10yHmkCEwQj6Krqq3-WG8o';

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
