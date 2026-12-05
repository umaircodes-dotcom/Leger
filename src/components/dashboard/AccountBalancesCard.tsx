import { Landmark, Smartphone, Wallet } from 'lucide-react';
import type { Account } from '../../types/models';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { useApp } from '../../context/AppContext';

interface AccountBalancesCardProps {
  accounts: Account[];
}

function getAccountIcon(type: Account['account_type']) {
  switch (type) {
    case 'bank':
      return Landmark;
    case 'wallet':
      return Smartphone;
    default:
      return Wallet;
  }
}

export function AccountBalancesCard({ accounts }: AccountBalancesCardProps) {
  const { setActiveRoute } = useApp();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Account Balances
        </h3>
        <button
          type="button"
          onClick={() => setActiveRoute('accounts')}
          className="text-xs font-medium text-slate-500 transition-colors hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100"
        >
          Manage →
        </button>
      </div>

      {accounts.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
          No accounts yet. Complete setup or add an account.
        </div>
      ) : (
        <div className="divide-y divide-slate-100 dark:divide-slate-800">
          {accounts.map((acc) => {
            const Icon = getAccountIcon(acc.account_type);
            return (
              <div key={acc.id} className="flex items-center justify-between py-2.5 first:pt-0 last:pb-0">
                <div className="flex items-center gap-3">
                  <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    <Icon className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {acc.name}
                    </div>
                    <div className="text-[11px] capitalize text-slate-500 dark:text-slate-400">
                      {acc.account_type}
                    </div>
                  </div>
                </div>
                <MoneyDisplay
                  amountMinor={acc.current_balance_minor}
                  className="text-sm text-slate-900 dark:text-slate-100"
                />
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
