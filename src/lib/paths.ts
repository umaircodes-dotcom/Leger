import { appDataDir, join } from '@tauri-apps/api/path';

export const DB_FILENAME = 'leger.db';

/**
 * Resolves the cross-platform SQLite database file path inside Tauri's appDataDir.
 * Works identically on Windows (%APPDATA%/com.leger.app/leger.db) and macOS.
 */
export async function getDatabasePath(): Promise<string> {
  const baseDir = await appDataDir();
  return join(baseDir, DB_FILENAME);
}

/**
 * Resolves the cross-platform receipts directory inside appDataDir.
 */
export async function getReceiptsDir(): Promise<string> {
  const baseDir = await appDataDir();
  return join(baseDir, 'receipts');
}

/**
 * Resolves the cross-platform backups directory inside appDataDir.
 */
export async function getBackupsDir(): Promise<string> {
  const baseDir = await appDataDir();
  return join(baseDir, 'backups');
}
