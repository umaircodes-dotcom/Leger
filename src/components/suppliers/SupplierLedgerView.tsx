import { useEffect, useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import type { Supplier, SupplierLedgerEntry } from '../../types/models';
import { getSupplierLedger } from '../../lib/phase4Db';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface SupplierLedgerViewProps {
  supplierId: number;
  onBack: () => void;
}

export function SupplierLedgerView({ supplierId, onBack }: SupplierLedgerViewProps) {
  const [supplier, setSupplier] = useState<Supplier | null>(null);
  const [entries, setEntries] = useState<SupplierLedgerEntry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    getSupplierLedger(supplierId)
      .then((res) => {
        if (!cancelled) {
          setSupplier(res.supplier);
          setEntries(res.entries);
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [supplierId]);

  if (loading) {
    return <div className="py-12 text-center text-xs text-slate-400">Loading supplier ledger...</div>;
  }
  if (!supplier) return null;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              {supplier.name} — Payable Ledger
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {supplier.company_name ? `${supplier.company_name} · ` : ''}
              {supplier.phone || supplier.email || 'No contact info'}
            </p>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-right dark:border-slate-800 dark:bg-slate-900">
          <div className="text-[11px] text-slate-500 dark:text-slate-400">Payable Balance</div>
          <div className="text-lg font-semibold text-slate-900 dark:text-slate-100">
            <MoneyDisplay amountMinor={supplier.current_balance_minor} />
          </div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {entries.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500">
            No purchase bills or payments recorded for this supplier yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Type</th>
                  <th className="px-5 py-2.5 font-medium">Reference</th>
                  <th className="px-5 py-2.5 font-medium">Description</th>
                  <th className="px-5 py-2.5 text-right font-medium">Billed (Payable)</th>
                  <th className="px-5 py-2.5 text-right font-medium">Paid</th>
                  <th className="px-5 py-2.5 text-right font-medium">Balance</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {entries.map((e) => (
                  <tr key={e.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                      {e.date}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap capitalize text-slate-500 dark:text-slate-400">
                      {e.type}
                    </td>
                    <td className="px-5 py-2.5 whitespace-nowrap font-medium text-slate-900 dark:text-slate-100">
                      {e.reference}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                      {e.description}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      {e.credit_minor > 0 ? <MoneyDisplay amountMinor={e.credit_minor} /> : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                      {e.debit_minor > 0 ? <MoneyDisplay amountMinor={e.debit_minor} /> : '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                      <MoneyDisplay amountMinor={e.running_balance_minor} />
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
