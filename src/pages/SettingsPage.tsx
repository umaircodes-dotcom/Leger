import React, { useEffect, useState } from 'react';
import { Check, DatabaseBackup, Download, FolderOpen, Globe, Palette, RefreshCw, Save, Upload } from 'lucide-react';
import { open as openFileDialog, save as saveFileDialog } from '@tauri-apps/plugin-dialog';
import { copyFile } from '@tauri-apps/plugin-fs';
import { useApp } from '../context/AppContext';
import { closeDb, updateSettings } from '../lib/db';
import { createManualBackup, resolveAutoBackupDir, runAutoBackupIfDue } from '../lib/backup';
import { ACCENT_PRESETS } from '../lib/theme';
import { LANGUAGE_OPTIONS } from '../lib/i18n';
import { CURRENCY_PRESETS } from '../lib/currency';
import { getDatabasePath } from '../lib/paths';
import { getLocalDateString } from '../lib/dates';

export function SettingsPage() {
  const { settings, reloadSettings, setAccentColor, setLanguage, t } = useApp();

  const [businessName, setBusinessName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [currencyCode, setCurrencyCode] = useState('USD');
  const [currencySymbol, setCurrencySymbol] = useState('$');
  const [invoicePrefix, setInvoicePrefix] = useState('INV-');
  const [saving, setSaving] = useState(false);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [backupMsg, setBackupMsg] = useState<string | null>(null);
  const [dbPathDisplay, setDbPathDisplay] = useState('');
  const [autoBackupDirDisplay, setAutoBackupDirDisplay] = useState('');
  const [autoEnabled, setAutoEnabled] = useState(true);
  const [autoRetention, setAutoRetention] = useState(14);
  const [autoRunning, setAutoRunning] = useState(false);

  useEffect(() => {
    void getDatabasePath().then(setDbPathDisplay);
  }, []);

  useEffect(() => {
    if (!settings) return;
    setBusinessName(settings.business_name);
    setPhone(settings.business_phone);
    setEmail(settings.business_email);
    setAddress(settings.business_address);
    setCurrencyCode(settings.currency_code);
    setCurrencySymbol(settings.currency_symbol);
    setInvoicePrefix(settings.invoice_prefix);
    setAutoEnabled(settings.auto_backup_enabled === 1);
    setAutoRetention(settings.auto_backup_retention || 14);
    void resolveAutoBackupDir(settings.auto_backup_dir).then(setAutoBackupDirDisplay);
  }, [settings]);

  const handleSaveGeneral = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setStatusMsg(null);
    try {
      const preset = CURRENCY_PRESETS.find((p) => p.code === currencyCode);
      await updateSettings({
        business_name: businessName.trim() || 'My Business',
        business_phone: phone.trim(),
        business_email: email.trim(),
        business_address: address.trim(),
        currency_code: currencyCode,
        currency_symbol: currencySymbol.trim() || preset?.symbol || '$',
        currency_decimals: preset?.decimals ?? 2,
        invoice_prefix: invoicePrefix.trim() || 'INV-',
      });
      await reloadSettings();
      setStatusMsg('Settings saved.');
      setTimeout(() => setStatusMsg(null), 3000);
    } finally {
      setSaving(false);
    }
  };

  const handleBackupDb = async () => {
    setBackupMsg(null);
    const dest = await saveFileDialog({
      defaultPath: `leger-backup-${getLocalDateString()}.db`,
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    if (!dest) return;
    await createManualBackup(dest);
    setBackupMsg(`Backup saved to ${dest}`);
  };

  const handleToggleAutoBackup = async (enabled: boolean) => {
    setAutoEnabled(enabled);
    await updateSettings({ auto_backup_enabled: enabled ? 1 : 0 });
    await reloadSettings();
  };

  const handleRetentionChange = async (days: number) => {
    const safeDays = Math.max(1, Math.min(365, Math.trunc(days) || 14));
    setAutoRetention(safeDays);
    await updateSettings({ auto_backup_retention: safeDays });
    await reloadSettings();
  };

  const handlePickAutoBackupDir = async () => {
    const dir = await openFileDialog({
      directory: true,
      multiple: false,
      title: 'Choose Automatic Backup Folder',
    });
    if (typeof dir === 'string') {
      await updateSettings({ auto_backup_dir: dir });
      await reloadSettings();
    }
  };

  const handleRunAutoBackupNow = async () => {
    setAutoRunning(true);
    setBackupMsg(null);
    try {
      const savedPath = await runAutoBackupIfDue(true);
      await reloadSettings();
      if (savedPath) {
        setBackupMsg(`Auto-backup created: ${savedPath}`);
      }
    } finally {
      setAutoRunning(false);
    }
  };

  const handleRestoreDb = async () => {
    setBackupMsg(null);
    const src = await openFileDialog({
      multiple: false,
      title: 'Select Leger .db Backup File to Restore',
      filters: [{ name: 'SQLite Database', extensions: ['db'] }],
    });
    if (typeof src !== 'string') return;
    const dest = await getDatabasePath();
    await closeDb();
    await copyFile(src, dest);
    window.location.reload();
  };

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
          {t('settings.title')}
        </h1>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {t('settings.subtitle')}
        </p>
      </div>

      <form
        onSubmit={handleSaveGeneral}
        className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Business & Currency Profile
          </h2>
          {statusMsg && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {statusMsg}
            </span>
          )}
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Business Name
            </label>
            <input
              type="text"
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Invoice Prefix
            </label>
            <input
              type="text"
              value={invoicePrefix}
              onChange={(e) => setInvoicePrefix(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Phone
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Email
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Currency
            </label>
            <select
              value={currencyCode}
              onChange={(e) => {
                const code = e.target.value;
                setCurrencyCode(code);
                const preset = CURRENCY_PRESETS.find((p) => p.code === code);
                if (preset) setCurrencySymbol(preset.symbol);
              }}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {CURRENCY_PRESETS.map((p) => (
                <option key={p.code} value={p.code}>
                  {p.code} — {p.name} ({p.symbol})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Currency Symbol
            </label>
            <input
              type="text"
              value={currencySymbol}
              onChange={(e) => setCurrencySymbol(e.target.value)}
              maxLength={6}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Business Address
          </label>
          <input
            type="text"
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-medium disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Settings'}
          </button>
        </div>
      </form>

      {/* Language & Direction */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3 dark:border-slate-800">
          <Globe className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t('settings.languageTitle')}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {t('settings.languageDesc')}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {LANGUAGE_OPTIONS.map((lang) => {
            const active = (settings?.language || 'en') === lang.id;
            return (
              <button
                key={lang.id}
                type="button"
                onClick={() => void setLanguage(lang.id)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900 dark:border-slate-200 dark:bg-slate-800 dark:text-slate-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <div>
                  <div className="font-medium">{lang.nativeLabel}</div>
                  <div className="text-[11px] text-slate-500 dark:text-slate-400">
                    {lang.label} · {lang.dir.toUpperCase()}
                  </div>
                </div>
                {active && <Check className="h-3.5 w-3.5 text-slate-900 dark:text-slate-100" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Appearance & Accent Color */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3 dark:border-slate-800">
          <Palette className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Appearance & Accent Color
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose the primary accent color used across navigation and action buttons.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {ACCENT_PRESETS.map((preset) => {
            const active = (settings?.accent_color || 'indigo') === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => void setAccentColor(preset.id)}
                className={`flex items-center justify-between rounded-lg border px-3 py-2.5 text-left text-xs transition-colors ${
                  active
                    ? 'border-slate-900 bg-slate-50 font-semibold text-slate-900 dark:border-slate-200 dark:bg-slate-800 dark:text-slate-100'
                    : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <span
                    className="h-4 w-4 rounded-full border border-black/10 shadow-xs"
                    style={{ backgroundColor: preset.swatchHex }}
                  />
                  <span>{preset.label}</span>
                </span>
                {active && <Check className="h-3.5 w-3.5 text-slate-900 dark:text-slate-100" />}
              </button>
            );
          })}
        </div>
      </div>

      {/* Local Database Backup & Restore */}
      <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 pb-3 dark:border-slate-800">
          <DatabaseBackup className="h-4 w-4 text-slate-600 dark:text-slate-300" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Local Database Backup & Restore
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Export or restore a full offline `.db` snapshot to any folder.
            </p>
          </div>
        </div>

        <div className="rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600 dark:bg-slate-800/50 dark:text-slate-300">
          <span className="font-medium">Active SQLite Path:</span>{' '}
          <span className="break-all font-mono text-[11px]">{dbPathDisplay || '...'}</span>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={() => void handleBackupDb()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Download className="h-3.5 w-3.5" />
            Backup Database (.db)
          </button>

          <button
            type="button"
            onClick={() => void handleRestoreDb()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Upload className="h-3.5 w-3.5" />
            Restore from Backup (.db)
          </button>
        </div>

        {/* Automatic Daily Backups */}
        <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                Automatic Daily Backup
              </h3>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Automatically snapshots your database once per day on launch. Last backup:{' '}
                <span className="font-medium text-slate-700 dark:text-slate-200">
                  {settings?.last_auto_backup_date || 'Never'}
                </span>
              </p>
            </div>

            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-200">
              <input
                type="checkbox"
                checked={autoEnabled}
                onChange={(e) => void handleToggleAutoBackup(e.target.checked)}
                className="rounded border-slate-300"
              />
              Enabled
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                Auto-Backup Folder
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={autoBackupDirDisplay}
                  className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 font-mono text-[11px] text-slate-700 dark:border-slate-700 dark:bg-slate-800/50 dark:text-slate-300"
                />
                <button
                  type="button"
                  onClick={() => void handlePickAutoBackupDir()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <FolderOpen className="h-3.5 w-3.5" />
                  Change
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] text-slate-500 dark:text-slate-400">
                Keep Last (Snapshots)
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={365}
                  value={autoRetention}
                  onChange={(e) => void handleRetentionChange(Number(e.target.value))}
                  className="w-20 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <button
                  type="button"
                  disabled={autoRunning}
                  onClick={() => void handleRunAutoBackupNow()}
                  className="inline-flex flex-1 items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${autoRunning ? 'animate-spin' : ''}`} />
                  Run Now
                </button>
              </div>
            </div>
          </div>
        </div>

        {backupMsg && (
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
            {backupMsg}
          </div>
        )}
      </div>
    </div>
  );
}
