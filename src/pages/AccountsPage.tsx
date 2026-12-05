import { useCallback, useEffect, useState } from 'react';
import {
  ArrowLeftRight,
  Ban,
  Edit2,
  History,
  Landmark,
  Plus,
  Smartphone,
  Wallet,
} from 'lucide-react';
import type { Account, Transfer } from '../types/models';
import { listAccounts, listTransfers, voidTransfer } from '../lib/phase2Db';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { AccountModal } from '../components/accounts/AccountModal';
import { TransferModal } from '../components/accounts/TransferModal';
import { AccountLedgerDrawer } from '../components/accounts/AccountLedgerDrawer';
import { ConfirmVoidModal } from '../components/ui/ConfirmVoidModal';
import { useApp } from '../context/AppContext';

function getIcon(type: Account['account_type']) {
  switch (type) {
    case 'bank':
      return Landmark;
    case 'wallet':
      return Smartphone;
    default:
      return Wallet;
  }
}

export function AccountsPage() {
  const { triggerRefresh } = useApp();
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transfers, setTransfers] = useState<Transfer[]>([]);
  const [loading, setLoading] = useState(true);

  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [transferModalOpen, setTransferModalOpen] = useState(false);
  const [historyAccount, setHistoryAccount] = useState<Account | null>(null);
  const [voidingTransfer, setVoidingTransfer] = useState<Transfer | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [accs, trs] = await Promise.all([listAccounts(true), listTransfers(50)]);
      setAccounts(accs);
      setTransfers(trs);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const totalBalance = accounts
    .filter((a) => a.is_active === 1)
    .reduce((sum, a) => sum + a.current_balance_minor, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Accounts & Transfers
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total across active accounts:{' '}
            <MoneyDisplay
              amountMinor={totalBalance}
              className="font-semibold text-slate-900 dark:text-slate-100"
            />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setTransferModalOpen(true)}
            disabled={accounts.filter((a) => a.is_active === 1).length < 2}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <ArrowLeftRight className="h-3.5 w-3.5" />
            Transfer Funds
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingAccount(null);
              setAccountModalOpen(true);
            }}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Account
          </button>
        </div>
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Loading accounts...</div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {accounts.map((acc) => {
            const Icon = getIcon(acc.account_type);
            return (
              <div
                key={acc.id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900"
              >
                <div>
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div>
                        <div className="flex items-center gap-2">
                          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                            {acc.name}
                          </h3>
                          {acc.is_default === 1 && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                              Default
                            </span>
                          )}
                        </div>
                        <p className="text-xs capitalize text-slate-500 dark:text-slate-400">
                          {acc.account_type}
                          {acc.account_number ? ` · ${acc.account_number}` : ''}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setEditingAccount(acc);
                        setAccountModalOpen(true);
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200"
                      title="Edit account"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  <div className="mt-4 text-2xl font-semibold text-slate-900 dark:text-slate-100">
                    <MoneyDisplay amountMinor={acc.current_balance_minor} />
                  </div>
                </div>

                <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3 text-xs dark:border-slate-800">
                  <span className="text-slate-500 dark:text-slate-400">
                    Opening: <MoneyDisplay amountMinor={acc.opening_balance_minor} />
                  </span>
                  <button
                    type="button"
                    onClick={() => setHistoryAccount(acc)}
                    className="inline-flex items-center gap-1 font-medium text-slate-700 hover:text-slate-900 dark:text-slate-300 dark:hover:text-slate-100"
                  >
                    <History className="h-3.5 w-3.5" />
                    History
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Recent Transfers */}
      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Account Transfers
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Internal money movements (excluded from Profit & Loss)
          </p>
        </div>

        {transfers.length === 0 ? (
          <div className="px-5 py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            No transfers recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">From</th>
                  <th className="px-5 py-2.5 font-medium">To</th>
                  <th className="px-5 py-2.5 font-medium">Notes</th>
                  <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                  <th className="px-5 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {transfers.map((tr) => (
                  <tr
                    key={tr.id}
                    className={
                      tr.is_void === 1
                        ? 'opacity-45 line-through'
                        : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                    }
                  >
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {tr.transfer_date}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {tr.from_account_name}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {tr.to_account_name}
                    </td>
                    <td className="max-w-xs truncate px-5 py-2.5 text-slate-500 dark:text-slate-400">
                      {tr.notes || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={tr.amount_minor} />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      {tr.is_void === 0 ? (
                        <button
                          type="button"
                          onClick={() => setVoidingTransfer(tr)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                        >
                          <Ban className="h-3 w-3" />
                          Void
                        </button>
                      ) : (
                        <span className="text-[11px] text-slate-400">Voided</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <AccountModal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        account={editingAccount}
        onSaved={() => void loadData()}
      />

      <TransferModal
        open={transferModalOpen}
        onClose={() => setTransferModalOpen(false)}
        accounts={accounts.filter((a) => a.is_active === 1)}
        onSaved={() => void loadData()}
      />

      <AccountLedgerDrawer account={historyAccount} onClose={() => setHistoryAccount(null)} />

      <ConfirmVoidModal
        open={Boolean(voidingTransfer)}
        onClose={() => setVoidingTransfer(null)}
        title="Void Account Transfer"
        description="Voiding this transfer will create reversing ledger entries and restore both account balances."
        onConfirm={async (reason) => {
          if (!voidingTransfer) return;
          await voidTransfer(voidingTransfer.id, reason);
          triggerRefresh();
          await loadData();
        }}
      />
    </div>
  );
}
