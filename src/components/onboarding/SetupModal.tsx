import React, { useState } from 'react';
import { Building2, Check } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import { CURRENCY_PRESETS } from '../../lib/currency';
import { completeInitialSetup } from '../../lib/db';
import { useApp } from '../../context/AppContext';

export function SetupModal() {
  const { settings, reloadSettings, triggerRefresh } = useApp();
  const [businessName, setBusinessName] = useState(
    settings?.business_name && settings.business_name !== 'My Business'
      ? settings.business_name
      : ''
  );
  const [selectedCode, setSelectedCode] = useState(settings?.currency_code || 'PKR');
  const [customSymbol, setCustomSymbol] = useState('Rs.');
  const [openingCashMinor, setOpeningCashMinor] = useState(0);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const open = Boolean(settings && settings.is_setup_complete === 0);
  const activePreset = CURRENCY_PRESETS.find((p) => p.code === selectedCode);

  const handleSelectPreset = (code: string) => {
    setSelectedCode(code);
    const preset = CURRENCY_PRESETS.find((p) => p.code === code);
    if (preset) {
      setCustomSymbol(preset.symbol);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!businessName.trim()) {
      setError('Please enter your business name.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await completeInitialSetup({
        business_name: businessName.trim(),
        currency_code: activePreset?.code ?? selectedCode,
        currency_symbol: customSymbol.trim() || activePreset?.symbol || '$',
        currency_decimals: activePreset?.decimals ?? 2,
        symbol_position: activePreset?.symbolPosition ?? 'before',
        opening_cash_minor: openingCashMinor,
      });
      await reloadSettings();
      triggerRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      hideCloseButton
      title="Welcome to Leger"
      subtitle="Configure your business profile and base currency to initialize your local ledger."
      maxWidthClass="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        <div>
          <label
            htmlFor="setup-business-name"
            className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
          >
            Business Name
          </label>
          <div className="relative">
            <Building2 className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
            <input
              id="setup-business-name"
              type="text"
              autoFocus
              required
              value={businessName}
              onChange={(e) => setBusinessName(e.target.value)}
              placeholder="e.g. Acme Trading Co."
              className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-400"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Primary Currency
          </label>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {CURRENCY_PRESETS.map((preset) => {
              const selected = selectedCode === preset.code;
              return (
                <button
                  key={preset.code}
                  type="button"
                  onClick={() => handleSelectPreset(preset.code)}
                  className={`flex items-center justify-between rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                    selected
                      ? 'border-slate-900 bg-slate-900 text-white dark:border-slate-100 dark:bg-slate-100 dark:text-slate-900'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  <div>
                    <div className="font-semibold">{preset.code}</div>
                    <div className="text-[11px] opacity-75">{preset.symbol}</div>
                  </div>
                  {selected && <Check className="h-3.5 w-3.5 shrink-0" />}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="setup-currency-symbol"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Currency Symbol
            </label>
            <input
              id="setup-currency-symbol"
              type="text"
              value={customSymbol}
              onChange={(e) => setCustomSymbol(e.target.value)}
              maxLength={6}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-400"
            />
          </div>

          <div>
            <label
              htmlFor="setup-opening-cash"
              className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Opening Cash Drawer Balance (Optional)
            </label>
            <MoneyInput
              id="setup-opening-cash"
              valueMinor={openingCashMinor}
              onChangeMinor={setOpeningCashMinor}
              currencySymbol={customSymbol || '$'}
              decimals={activePreset?.decimals ?? 2}
            />
          </div>
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex items-center justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-slate-200"
          >
            {saving ? 'Initializing...' : 'Start Using Leger'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
