import { join } from '@tauri-apps/api/path';
import { copyFile, mkdir, readDir, remove } from '@tauri-apps/plugin-fs';
import { getDb, getSettings, updateSettings } from './db';
import { getBackupsDir, getDatabasePath } from './paths';
import { getLocalDateString } from './dates';

/**
 * Flushes SQLite WAL frames into the main .db file before copying.
 */
export async function checkpointDatabase(): Promise<void> {
  const db = await getDb();
  await db.execute('PRAGMA wal_checkpoint(TRUNCATE);');
}

/**
 * Copies the checkpointed SQLite database to a user-selected destination path.
 */
export async function createManualBackup(destPath: string): Promise<void> {
  await checkpointDatabase();
  const srcPath = await getDatabasePath();
  await copyFile(srcPath, destPath);
}

/**
 * Resolves the active auto-backup directory (custom folder or default appDataDir/backups).
 */
export async function resolveAutoBackupDir(customDir?: string): Promise<string> {
  if (customDir && customDir.trim()) {
    return customDir.trim();
  }
  return getBackupsDir();
}

/**
 * Runs a daily automatic backup if enabled and not yet run today (or when forced).
 * Keeps the most recent `auto_backup_retention` snapshots and prunes older ones.
 */
export async function runAutoBackupIfDue(force = false): Promise<string | null> {
  const settings = await getSettings();
  if (settings.is_setup_complete !== 1) return null;
  if (!force && settings.auto_backup_enabled !== 1) return null;

  const today = getLocalDateString();
  if (!force && settings.last_auto_backup_date === today) {
    return null;
  }

  const targetDir = await resolveAutoBackupDir(settings.auto_backup_dir);
  await mkdir(targetDir, { recursive: true });

  await checkpointDatabase();
  const srcPath = await getDatabasePath();
  const filename = `leger-auto-${today}.db`;
  const destPath = await join(targetDir, filename);

  await copyFile(srcPath, destPath);
  await updateSettings({ last_auto_backup_date: today });

  // Prune old auto-backups beyond retention count
  try {
    const entries = await readDir(targetDir);
    const autoFiles = entries
      .filter((e) => e.isFile && e.name.startsWith('leger-auto-') && e.name.endsWith('.db'))
      .map((e) => e.name)
      .sort((a, b) => b.localeCompare(a));

    const keep = Math.max(1, settings.auto_backup_retention || 14);
    for (const oldName of autoFiles.slice(keep)) {
      const oldPath = await join(targetDir, oldName);
      await remove(oldPath);
    }
  } catch {
    // Non-fatal if directory listing/pruning is restricted
  }

  return destPath;
}
