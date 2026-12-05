import { save } from '@tauri-apps/plugin-dialog';
import { writeTextFile } from '@tauri-apps/plugin-fs';

function escapeCsvCell(value: string | number | null | undefined): string {
  const str = value === null || value === undefined ? '' : String(value);
  if (/[",\n\r]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

/**
 * Exports tabular data as a UTF-8 BOM CSV file (opens cleanly in Microsoft Excel on Windows).
 */
export async function exportToCsv(
  defaultFilename: string,
  headers: string[],
  rows: (string | number | null | undefined)[][]
): Promise<boolean> {
  const filePath = await save({
    defaultPath: defaultFilename.endsWith('.csv') ? defaultFilename : `${defaultFilename}.csv`,
    filters: [{ name: 'CSV / Excel', extensions: ['csv'] }],
  });

  if (!filePath) return false;

  const lines = [
    headers.map(escapeCsvCell).join(','),
    ...rows.map((r) => r.map(escapeCsvCell).join(',')),
  ];

  // UTF-8 BOM ensures Excel on Windows displays currency symbols properly
  const csvContent = `\uFEFF${lines.join('\r\n')}`;
  await writeTextFile(filePath, csvContent);
  return true;
}
