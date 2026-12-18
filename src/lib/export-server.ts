import ExcelJS from 'exceljs';

function sanitizeSpreadsheetCell(value: unknown): string {
  const str = String(value ?? '').replace(/\r\n/g, '\n');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

export async function generateXlsxBuffer(
  sheetTitle: string,
  headers: string[],
  rows: string[][],
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = 'IDEA BRIDGE';
  workbook.created = new Date();

  const safeSheetName = sheetTitle.replace(/[\\/?*[\]:]/g, '').slice(0, 31) || 'Data';
  const sheet = workbook.addWorksheet(safeSheetName, {
    views: [{ state: 'frozen', ySplit: 1 }],
  });

  const headerRow = sheet.addRow(headers.map(sanitizeSpreadsheetCell));
  headerRow.font = { bold: true, color: { argb: 'FFF5F0E5' }, size: 11 };
  headerRow.fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF142C20' },
  };
  headerRow.alignment = { vertical: 'middle', horizontal: 'left' };
  headerRow.height = 24;

  for (const r of rows) {
    sheet.addRow(r.map(sanitizeSpreadsheetCell));
  }

  sheet.columns.forEach((col, idx) => {
    const headerLen = headers[idx]?.length || 12;
    let maxLen = headerLen;
    for (const r of rows) {
      const cellLen = (r[idx] ?? '').length;
      if (cellLen > maxLen) maxLen = cellLen;
    }
    col.width = Math.min(48, Math.max(14, maxLen + 4));
  });

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

export function generateCsvString(headers: string[], rows: string[][]): string {
  const escapeCsvCell = (val: string) => {
    const safe = sanitizeSpreadsheetCell(val);
    if (/[",\n\r]/.test(safe)) {
      return `"${safe.replace(/"/g, '""')}"`;
    }
    return safe;
  };

  const lines = [
    headers.map((h) => escapeCsvCell(h)).join(','),
    ...rows.map((r) => r.map((c) => escapeCsvCell(c)).join(',')),
  ];
  return '\uFEFF' + lines.join('\r\n');
}
