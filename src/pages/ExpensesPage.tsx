import { useCallback, useEffect, useState } from 'react';
import { Ban, Paperclip, Plus, Search, Tags } from 'lucide-react';
import type { Account, Category, Expense } from '../types/models';
import {
  listAccounts,
  listCategories,
  listExpenses,
  voidExpense,
} from '../lib/phase2Db';
import { useApp } from '../context/AppContext';
import { useDebounce } from '../hooks/useDebounce';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { ExpenseModal } from '../components/expenses/ExpenseModal';
import { CategoryManagerModal } from '../components/expenses/CategoryManagerModal';
import { CashReconciliationView } from '../components/expenses/CashReconciliationView';
import { ConfirmVoidModal } from '../components/ui/ConfirmVoidModal';

export function ExpensesPage() {
  const { quickAction, setQuickAction, triggerRefresh } = useApp();
  const [tab, setTab] = useState<'expenses' | 'reconciliation'>('expenses');

  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [categoryFilter, setCategoryFilter] = useState<number>(0);
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');

  const [expenseModalOpen, setExpenseModalOpen] = useState(false);
  const [categoryModalOpen, setCategoryModalOpen] = useState(false);
  const [voidingExpense, setVoidingExpense] = useState<Expense | null>(null);

  useEffect(() => {
    if (quickAction === 'expense') {
      setTab('expenses');
      setExpenseModalOpen(true);
      setQuickAction(null);
    }
  }, [quickAction, setQuickAction]);

  const loadMetadata = useCallback(async () => {
    const [accs, cats] = await Promise.all([listAccounts(false), listCategories('expense')]);
    setAccounts(accs);
    setCategories(cats);
  }, []);

  const loadExpenses = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listExpenses({
        search: debouncedSearch,
        categoryId: categoryFilter || null,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
      });
      setExpenses(rows);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, categoryFilter, startDate, endDate]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadExpenses();
  }, [loadExpenses]);

  const totalFilteredMinor = expenses.reduce((sum, e) => sum + e.amount_minor, 0);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Expenses & Cash Reconciliation
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Track daily operating expenses and verify day-end cash balances.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCategoryModalOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Tags className="h-3.5 w-3.5" />
            Categories
          </button>

          <button
            type="button"
            onClick={() => setExpenseModalOpen(true)}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Expense
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('expenses')}
          className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
            tab === 'expenses'
              ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Daily Expenses
        </button>
        <button
          type="button"
          onClick={() => setTab('reconciliation')}
          className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
            tab === 'reconciliation'
              ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
          }`}
        >
          Day-End Cash Reconciliation
        </button>
      </div>

      {tab === 'reconciliation' ? (
        <CashReconciliationView accounts={accounts} />
      ) : (
        <>
          {/* Filters */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search vendor or description..."
                  className="w-56 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={0}>All Categories</option>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                title="From date"
              />
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                title="To date"
              />
            </div>

            <div className="text-xs text-slate-500 dark:text-slate-400">
              Total ({expenses.length}):{' '}
              <MoneyDisplay
                amountMinor={totalFilteredMinor}
                className="font-semibold text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {/* Expenses Table */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
            {loading ? (
              <div className="py-12 text-center text-xs text-slate-400">Loading expenses...</div>
            ) : expenses.length === 0 ? (
              <div className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
                No expenses found matching your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                      <th className="px-5 py-2.5 font-medium">Date</th>
                      <th className="px-5 py-2.5 font-medium">Category</th>
                      <th className="px-5 py-2.5 font-medium">Account</th>
                      <th className="px-5 py-2.5 font-medium">Vendor / Description</th>
                      <th className="px-5 py-2.5 text-right font-medium">Amount</th>
                      <th className="px-5 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {expenses.map((exp) => (
                      <tr
                        key={exp.id}
                        className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30"
                      >
                        <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {exp.expense_date}
                        </td>
                        <td className="px-5 py-2.5 whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                            <span
                              className="h-2 w-2 rounded-full"
                              style={{ backgroundColor: exp.category_color || '#64748b' }}
                            />
                            {exp.category_name}
                          </span>
                        </td>
                        <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                          {exp.account_name}
                        </td>
                        <td className="px-5 py-2.5">
                          <div className="flex items-center gap-2">
                            <span className="font-medium text-slate-900 dark:text-slate-100">
                              {exp.vendor_name ? `${exp.vendor_name} — ` : ''}
                              {exp.description}
                            </span>
                            {exp.receipt_path && (
                              <span title={exp.receipt_path}>
                                <Paperclip className="h-3 w-3 text-slate-400" />
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-2.5 text-right whitespace-nowrap text-rose-600 dark:text-rose-400">
                          <MoneyDisplay amountMinor={exp.amount_minor} />
                        </td>
                        <td className="px-5 py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setVoidingExpense(exp)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                          >
                            <Ban className="h-3 w-3" />
                            Void
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}

      <ExpenseModal
        open={expenseModalOpen}
        onClose={() => setExpenseModalOpen(false)}
        accounts={accounts}
        categories={categories}
        onSaved={() => {
          void loadExpenses();
          void loadMetadata();
        }}
      />

      <CategoryManagerModal
        open={categoryModalOpen}
        onClose={() => setCategoryModalOpen(false)}
        categories={categories}
        onUpdated={() => void loadMetadata()}
      />

      <ConfirmVoidModal
        open={Boolean(voidingExpense)}
        onClose={() => setVoidingExpense(null)}
        title="Void Expense"
        description="Voiding this expense will create a reversing ledger entry and restore the payment account balance."
        onConfirm={async (reason) => {
          if (!voidingExpense) return;
          await voidExpense(voidingExpense.id, reason);
          triggerRefresh();
          await loadExpenses();
          await loadMetadata();
        }}
      />
    </div>
  );
}
