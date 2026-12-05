import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import type { Account, Sale } from '../../types/models';
import { recordSalePayment } from '../../lib/phase3Db';
import { getLocalDateString } from '../../lib/dates';
import { useApp } from '../../context/AppContext';

interface SalePaymentModalProps {
  sale: Sale | null;
  accounts: Account[];
  onClose: () => void;
  onSaved: () => void;
}

export function SalePaymentModal({
  sale,
  accounts,
  onClose,
  onSaved,
}: SalePaymentModalProps) {
  const { settings, triggerRefresh } = useApp();
  const remaining = sale ? Math.max(0, sale.total_minor - sale.paid_minor) : 0;

  const [accountId, setAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [amountMinor, setAmountMinor] = useState(remaining);
  const [paymentDate, setPaymentDate] = useState(getLocalDateString());
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!sale) return;
    setAmountMinor(Math.max(0, sale.total_minor - sale.paid_minor));
    if (accounts.length > 0) setAccountId(accounts[0].id);
    setPaymentDate(getLocalDateString());
    setNotes('');
    setError(null);
  }, [sale, accounts]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sale) return;
    setSaving(true);
    setError(null);
    try {
      await recordSalePayment({
        sale_id: sale.id,
        account_id: accountId,
        amount_minor: amountMinor,
        payment_date: paymentDate,
        notes,
      });
      triggerRefresh();
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={Boolean(sale)}
      onClose={onClose}
      title={`Record Payment — ${sale?.invoice_number ?? ''}`}
      subtitle={`Remaining balance: `}
    >
      {sale && (
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5 text-xs dark:bg-slate-800/50">
            <span className="text-slate-500 dark:text-slate-400">Balance Remaining</span>
            <MoneyDisplay amountMinor={remaining} className="font-semibold" />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Amount Received
              </label>
              <MoneyInput
                valueMinor={amountMinor}
                onChangeMinor={setAmountMinor}
                currencySymbol={settings?.currency_symbol ?? '$'}
                decimals={settings?.currency_decimals ?? 2}
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Payment Date
              </label>
              <input
                type="date"
                required
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Deposit Into Account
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
              Notes (Optional)
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Bank transfer ref #9821"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
            >
              {saving ? 'Recording...' : 'Record Payment'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
