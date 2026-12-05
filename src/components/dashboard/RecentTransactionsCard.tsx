import type { Transaction } from '../../types/models';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface RecentTransactionsCardProps {
  transactions: Transaction[];
}

export function RecentTransactionsCard({ transactions }: RecentTransactionsCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Recent Ledger Activity
        </h3>
      </div>

      {transactions.length === 0 ? (
        <div className="px-5 py-10 text-center text-xs text-slate-500 dark:text-slate-400">
          No transactions recorded yet. Record an expense, sale, or opening balance to see ledger entries here.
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
                <th className="px-5 py-2.5 text-right font-medium">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {transactions.map((txn) => {
                const signedAmount =
                  txn.direction === 'in' ? txn.amount_minor : -txn.amount_minor;
                return (
                  <tr key={txn.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {txn.transaction_date}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {txn.account_name || `#${txn.account_id}`}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap capitalize text-slate-500 dark:text-slate-400">
                      {txn.txn_type.replace('_', ' ')}
                    </td>
                    <td className="max-w-xs truncate px-5 py-2.5 text-slate-600 dark:text-slate-300">
                      {txn.description || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={signedAmount} showSign colorize />
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
