import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import type { Account, Transaction } from '../../types/models';
import { getAccountLedger } from '../../lib/phase2Db';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface AccountLedgerDrawerProps {
  account: Account | null;
  onClose: () => void;
}

export function AccountLedgerDrawer({ account, onClose }: AccountLedgerDrawerProps) {
  const [txns, setTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!account) return;
    let cancelled = false;
    setLoading(true);
    getAccountLedger(account.id, 100)
      .then((rows) => {
        if (!cancelled) setTxns(rows);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [account]);

  useEffect(() => {
    if (!account) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [account, onClose]);

  if (!account) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/40 backdrop-blur-[1px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex h-full w-full max-w-2xl flex-col border-l border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              {account.name} — Ledger History
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Current Balance: <MoneyDisplay amountMinor={account.current_balance_minor} />
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-6">
          {loading ? (
            <div className="py-12 text-center text-xs text-slate-400">Loading history...</div>
          ) : txns.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500">
              No transactions recorded for this account yet.
            </div>
          ) : (
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Date</th>
                  <th className="py-2 pr-3 font-medium">Type</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 text-right font-medium">Amount</th>
                  <th className="py-2 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {txns.map((t) => {
                  const signed = t.direction === 'in' ? t.amount_minor : -t.amount_minor;
                  return (
                    <tr
                      key={t.id}
                      className={t.is_void === 1 ? 'opacity-45 line-through' : ''}
                    >
                      <td className="py-2.5 pr-3 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {t.transaction_date}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap capitalize text-slate-500 dark:text-slate-400">
                        {t.txn_type.replace('_', ' ')}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-700 dark:text-slate-200">
                        {t.description || '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={signed} showSign colorize />
                      </td>
                      <td className="py-2.5 text-right whitespace-nowrap text-slate-900 dark:text-slate-100">
                        <MoneyDisplay amountMinor={t.balance_after_minor} />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}
