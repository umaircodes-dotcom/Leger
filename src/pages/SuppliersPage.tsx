import { useCallback, useEffect, useState } from 'react';
import { Ban, BookOpen, CreditCard, Edit2, FilePlus, Plus, Search } from 'lucide-react';
import type { Account, Product, Purchase, Supplier } from '../types/models';
import { listAccounts } from '../lib/phase2Db';
import { listProducts } from '../lib/phase3Db';
import { listPurchases, listSuppliers, voidPurchaseBill } from '../lib/phase4Db';
import { useDebounce } from '../hooks/useDebounce';
import { useApp } from '../context/AppContext';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { SupplierModal } from '../components/suppliers/SupplierModal';
import { PurchaseBillModal } from '../components/suppliers/PurchaseBillModal';
import { SupplierPaymentModal } from '../components/suppliers/SupplierPaymentModal';
import { SupplierLedgerView } from '../components/suppliers/SupplierLedgerView';
import { ConfirmVoidModal } from '../components/ui/ConfirmVoidModal';

export function SuppliersPage() {
  const { triggerRefresh } = useApp();
  const [tab, setTab] = useState<'suppliers' | 'bills'>('suppliers');

  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [bills, setBills] = useState<Purchase[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);

  const [supplierModalOpen, setSupplierModalOpen] = useState(false);
  const [editingSupplier, setEditingSupplier] = useState<Supplier | null>(null);
  const [billModalOpen, setBillModalOpen] = useState(false);
  const [payingBill, setPayingBill] = useState<Purchase | null>(null);
  const [voidingBill, setVoidingBill] = useState<Purchase | null>(null);
  const [ledgerSupplierId, setLedgerSupplierId] = useState<number | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const [sups, purs, prods, accs] = await Promise.all([
        listSuppliers(debouncedSearch),
        listPurchases({ search: debouncedSearch }),
        listProducts('', true),
        listAccounts(false),
      ]);
      setSuppliers(sups);
      setBills(purs);
      setProducts(prods);
      setAccounts(accs);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  if (ledgerSupplierId !== null) {
    return (
      <SupplierLedgerView
        supplierId={ledgerSupplierId}
        onBack={() => {
          setLedgerSupplierId(null);
          void loadData();
        }}
      />
    );
  }

  const totalPayables = suppliers.reduce(
    (sum, s) => sum + (s.current_balance_minor > 0 ? s.current_balance_minor : 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Suppliers & Payables
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total Payables:{' '}
            <MoneyDisplay
              amountMinor={totalPayables}
              className="font-semibold text-slate-900 dark:text-slate-100"
            />
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setBillModalOpen(true)}
            disabled={suppliers.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <FilePlus className="h-3.5 w-3.5" />
            New Purchase Bill
          </button>

          <button
            type="button"
            onClick={() => {
              setEditingSupplier(null);
              setSupplierModalOpen(true);
            }}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Supplier
          </button>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => setTab('suppliers')}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === 'suppliers'
                ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Suppliers ({suppliers.length})
          </button>
          <button
            type="button"
            onClick={() => setTab('bills')}
            className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
              tab === 'bills'
                ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
                : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
            }`}
          >
            Purchase Bills ({bills.length})
          </button>
        </div>

        <div className="relative pb-2">
          <Search className="pointer-events-none absolute top-2 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search suppliers or bills..."
            className="w-60 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading...</div>
        ) : tab === 'suppliers' ? (
          suppliers.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-500">
              No suppliers yet. Add a supplier to record purchase bills.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Supplier</th>
                    <th className="px-5 py-2.5 font-medium">Phone</th>
                    <th className="px-5 py-2.5 text-right font-medium">Payable Balance</th>
                    <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {suppliers.map((s) => (
                    <tr key={s.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {s.name}
                        </div>
                        {s.company_name && (
                          <div className="text-[11px] text-slate-500">{s.company_name}</div>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {s.phone || '—'}
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold">
                        <MoneyDisplay amountMinor={s.current_balance_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setLedgerSupplierId(s.id)}
                            className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                          >
                            <BookOpen className="h-3 w-3" />
                            Ledger
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingSupplier(s);
                              setSupplierModalOpen(true);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )
        ) : bills.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500">
            No purchase bills recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Bill #</th>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Supplier</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  <th className="px-5 py-2.5 text-right font-medium">Paid</th>
                  <th className="px-5 py-2.5 text-right font-medium">Due</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {bills.map((b) => {
                  const due = Math.max(0, b.total_minor - b.paid_minor);
                  return (
                    <tr
                      key={b.id}
                      className={b.is_void === 1 ? 'opacity-45 line-through' : ''}
                    >
                      <td className="px-5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                        {b.bill_number}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {b.purchase_date}
                      </td>
                      <td className="px-5 py-2.5 text-slate-700 dark:text-slate-200">
                        {b.supplier_name}
                      </td>
                      <td className="px-5 py-2.5 uppercase text-[10px] font-semibold">
                        {b.status}
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={b.total_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                        <MoneyDisplay amountMinor={b.paid_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold">
                        <MoneyDisplay amountMinor={due} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {b.is_void === 0 && due > 0 && (
                            <button
                              type="button"
                              onClick={() => setPayingBill(b)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400"
                            >
                              <CreditCard className="h-3 w-3" />
                              Pay
                            </button>
                          )}
                          {b.is_void === 0 && (
                            <button
                              type="button"
                              onClick={() => setVoidingBill(b)}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SupplierModal
        open={supplierModalOpen}
        onClose={() => setSupplierModalOpen(false)}
        supplier={editingSupplier}
        onSaved={() => void loadData()}
      />

      <PurchaseBillModal
        open={billModalOpen}
        onClose={() => setBillModalOpen(false)}
        suppliers={suppliers}
        products={products}
        accounts={accounts}
        onSaved={() => void loadData()}
      />

      <SupplierPaymentModal
        bill={payingBill}
        accounts={accounts}
        onClose={() => setPayingBill(null)}
        onSaved={() => void loadData()}
      />

      <ConfirmVoidModal
        open={Boolean(voidingBill)}
        onClose={() => setVoidingBill(null)}
        title={`Void Bill ${voidingBill?.bill_number ?? ''}`}
        description="Voiding this bill will reverse any payments made and adjust the supplier payable balance."
        onConfirm={async (reason) => {
          if (!voidingBill) return;
          await voidPurchaseBill(voidingBill.id, reason);
          triggerRefresh();
          await loadData();
        }}
      />
    </div>
  );
}
