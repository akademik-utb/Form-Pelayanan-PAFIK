import {
  DriveSpreadsheetFile,
  NewServicePayload,
  PROGRESS_OPTIONS,
  ProgressStatus,
  ServiceRecord,
  SHEET_HEADERS,
  SpreadsheetMetadata,
  UpdateServicePayload,
} from '../types/service';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';
const DRIVE_BASE = 'https://www.googleapis.com/drive/v3/files';

export const CONNECTION_STORAGE_KEY = 'utb_pelayanan_sheet_connection_v1';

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
 * Extract Google Spreadsheet ID from either a full URL or raw ID string.
 */
export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }

  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }

  return null;
}

/**
 * List Google Spreadsheets created or opened by this app (drive.file scope).
 */
export async function listAppSpreadsheets(token: string): Promise<DriveSpreadsheetFile[]> {
  const params = new URLSearchParams({
    q: "mimeType='application/vnd.google-apps.spreadsheet' and trashed=false",
    fields: 'files(id,name,modifiedTime)',
    orderBy: 'modifiedTime desc',
    pageSize: '25',
  });

  const data = await apiRequest<{ files?: DriveSpreadsheetFile[] }>(
    `${DRIVE_BASE}?${params.toString()}`,
    token
  );
  return data.files ?? [];
}

/**
 * Fetch spreadsheet title and real sheet tab metadata (never hardcodes "Sheet1").
 */
export async function getSpreadsheetMetadata(
  token: string,
  spreadsheetId: string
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
 * Create a brand-new formatted Google Spreadsheet for student services.
 */
export async function createServiceSpreadsheet(
  token: string,
  title = 'Database Pelayanan Mahasiswa'
): Promise<{
  spreadsheetId: string;
  spreadsheetTitle: string;
  sheetId: number;
  sheetName: string;
}> {
  const sheetTitle = 'Data Pelayanan';

  const createResponse = await apiRequest<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: Array<{ properties?: { sheetId?: number; title?: string } }>;
  }>(SHEETS_BASE, token, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title,
        locale: 'id_ID',
      },
      sheets: [
        {
          properties: {
            title: sheetTitle,
            gridProperties: {
              rowCount: 1000,
              columnCount: 12,
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const spreadsheetId = createResponse.spreadsheetId;
  const sheetId = createResponse.sheets?.[0]?.properties?.sheetId ?? 0;

  // Write headers as row 1
  const headerRange = encodeURIComponent(`${quoteSheetName(sheetTitle)}!A1:J1`);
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

  // Format header styling, column widths, text format for NIM/timestamps, and basic filter
  const columnWidths = [155, 175, 130, 210, 280, 170, 170, 240, 120, 175];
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
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
                startColumnIndex: 0,
                endColumnIndex: SHEET_HEADERS.length,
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
          {
            updateDimensionProperties: {
              range: {
                sheetId,
                dimension: 'ROWS',
                startIndex: 0,
                endIndex: 1,
              },
              properties: { pixelSize: 40 },
              fields: 'pixelSize',
            },
          },
          ...columnWidths.map((px, index) => ({
            updateDimensionProperties: {
              range: {
                sheetId,
                dimension: 'COLUMNS',
                startIndex: index,
                endIndex: index + 1,
              },
              properties: { pixelSize: px },
              fields: 'pixelSize',
            },
          })),
          // Keep NIM & timestamp columns formatted as plain text so leading zeros aren't dropped
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 1,
                endRowIndex: 1000,
                startColumnIndex: 1,
                endColumnIndex: 3,
              },
              cell: {
                userEnteredFormat: {
                  numberFormat: { type: 'TEXT' },
                },
              },
              fields: 'userEnteredFormat.numberFormat',
            },
          },
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 1,
                endRowIndex: 1000,
                startColumnIndex: 9,
                endColumnIndex: 10,
              },
              cell: {
                userEnteredFormat: {
                  numberFormat: { type: 'TEXT' },
                },
              },
              fields: 'userEnteredFormat.numberFormat',
            },
          },
          {
            setBasicFilter: {
              filter: {
                range: {
                  sheetId,
                  startRowIndex: 0,
                  endRowIndex: 1000,
                  startColumnIndex: 0,
                  endColumnIndex: SHEET_HEADERS.length,
                },
              },
            },
          },
        ],
      }),
    }
  );

  return {
    spreadsheetId,
    spreadsheetTitle: createResponse.properties?.title ?? title,
    sheetId,
    sheetName: sheetTitle,
  };
}

/**
 * Initialize or replace Row 1 column headers in an existing sheet tab.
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
    // Skip completely blank trailing rows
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
