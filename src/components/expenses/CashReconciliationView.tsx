import React, { useEffect, useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import type { Account, CashReconciliation } from '../../types/models';
import { listCashReconciliations, saveCashReconciliation } from '../../lib/phase2Db';
import { getLocalDateString } from '../../lib/dates';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { MoneyInput } from '../ui/MoneyInput';
import { useApp } from '../../context/AppContext';

interface CashReconciliationViewProps {
  accounts: Account[];
}

export function CashReconciliationView({ accounts }: CashReconciliationViewProps) {
  const { settings } = useApp();
  const [accountId, setAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [date, setDate] = useState(getLocalDateString());
  const [countedMinor, setCountedMinor] = useState(0);
  const [notes, setNotes] = useState('');
  const [history, setHistory] = useState<CashReconciliation[]>([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === accountId)) {
      setAccountId(accounts[0].id);
    }
  }, [accounts, accountId]);

  const loadHistory = async () => {
    const rows = await listCashReconciliations(20);
    setHistory(rows);
  };

  useEffect(() => {
    void loadHistory();
  }, []);

  const selectedAccount = accounts.find((a) => a.id === accountId);
  const expectedMinor = selectedAccount?.current_balance_minor ?? 0;
  const varianceMinor = countedMinor - expectedMinor;

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAccount) return;
    setSaving(true);
    try {
      await saveCashReconciliation({
        account_id: selectedAccount.id,
        reconciliation_date: date,
        expected_balance_minor: expectedMinor,
        counted_balance_minor: countedMinor,
        notes,
      });
      setNotes('');
      await loadHistory();
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
      >
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Day-End Cash Reconciliation
        </h2>
        <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
          Compare your physical cash drawer count against the ledger balance.
        </p>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Account
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Expected System Balance
            </label>
            <div className="flex h-[38px] items-center justify-end rounded-lg border border-slate-200 bg-slate-50 px-3 text-sm dark:border-slate-800 dark:bg-slate-800/50">
              <MoneyDisplay amountMinor={expectedMinor} />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Counted Physical Cash
            </label>
            <MoneyInput
              valueMinor={countedMinor}
              onChangeMinor={setCountedMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
            />
          </div>
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-4 border-t border-slate-100 pt-4 dark:border-slate-800">
          <div className="flex items-center gap-4">
            <div className="text-xs text-slate-500 dark:text-slate-400">
              Variance:{' '}
              <MoneyDisplay
                amountMinor={varianceMinor}
                showSign
                colorize
                className="text-sm font-semibold"
              />
            </div>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Reconciliation notes (optional)"
              className="w-64 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={saving || !selectedAccount}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            {saving ? 'Saving...' : 'Save Day-End Count'}
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-3.5 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Reconciliation History
          </h3>
        </div>
        {history.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500">
            No cash reconciliations recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Account</th>
                  <th className="px-5 py-2.5 text-right font-medium">Expected</th>
                  <th className="px-5 py-2.5 text-right font-medium">Counted</th>
                  <th className="px-5 py-2.5 text-right font-medium">Variance</th>
                  <th className="px-5 py-2.5 font-medium">Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {history.map((row) => (
                  <tr key={row.id}>
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {row.reconciliation_date}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {row.account_name}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={row.expected_balance_minor} />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={row.counted_balance_minor} />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={row.variance_minor} showSign colorize />
                    </td>
                    <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">
                      {row.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
