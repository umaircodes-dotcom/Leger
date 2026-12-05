import type { Transaction } from '../../types/models';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface DayBookViewProps {
  transactions: Transaction[];
  startDate: string;
  endDate: string;
}

export function DayBookView({ transactions, startDate, endDate }: DayBookViewProps) {
  const totalIn = transactions
    .filter((t) => t.direction === 'in')
    .reduce((s, t) => s + t.amount_minor, 0);
  const totalOut = transactions
    .filter((t) => t.direction === 'out')
    .reduce((s, t) => s + t.amount_minor, 0);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">Total Cash In</div>
          <div className="mt-1 text-lg font-semibold text-emerald-600 dark:text-emerald-400">
            <MoneyDisplay amountMinor={totalIn} />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">Total Cash Out</div>
          <div className="mt-1 text-lg font-semibold text-rose-600 dark:text-rose-400">
            <MoneyDisplay amountMinor={totalOut} />
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500">Net Movement ({startDate} → {endDate})</div>
          <div className="mt-1 text-lg font-semibold">
            <MoneyDisplay amountMinor={totalIn - totalOut} showSign colorize />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {transactions.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500">
            No transactions in this date range.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Account</th>
                  <th className="px-5 py-2.5 font-medium">Type</th>
                  <th className="px-5 py-2.5 font-medium">Description</th>
                  <th className="px-5 py-2.5 text-right font-medium">In</th>
                  <th className="px-5 py-2.5 text-right font-medium">Out</th>
                  <th className="px-5 py-2.5 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transactions.map((t) => (
                  <tr key={t.id}>
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {t.transaction_date}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {t.account_name}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap capitalize text-slate-500 dark:text-slate-400">
                      {t.txn_type.replace('_', ' ')}
                    </td>
                    <td className="px-5 py-2.5 text-slate-700 dark:text-slate-200">
                      {t.description || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                      {t.direction === 'in' ? <MoneyDisplay amountMinor={t.amount_minor} /> : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap text-rose-600 dark:text-rose-400">
                      {t.direction === 'out' ? <MoneyDisplay amountMinor={t.amount_minor} /> : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap font-medium">
                      <MoneyDisplay amountMinor={t.balance_after_minor} />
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
