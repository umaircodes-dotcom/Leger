import type { ClientAgingRow } from '../../lib/phase5Db';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface ReceivablesAgingViewProps {
  rows: ClientAgingRow[];
}

export function ReceivablesAgingView({ rows }: ReceivablesAgingViewProps) {
  const totals = rows.reduce(
    (acc, r) => ({
      total: acc.total + r.total_receivable_minor,
      d0_30: acc.d0_30 + r.current_0_30_minor,
      d31_60: acc.d31_60 + r.days_31_60_minor,
      d61_90: acc.d61_90 + r.days_61_90_minor,
      over90: acc.over90 + r.days_over_90_minor,
    }),
    { total: 0, d0_30: 0, d31_60: 0, d61_90: 0, over90: 0 }
  );

  return (
    <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
      <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Client Receivables & Aging Report
        </h3>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Outstanding client balances grouped by days past due / invoice date
        </p>
      </div>

      {rows.length === 0 ? (
        <div className="px-5 py-12 text-center text-xs text-slate-500">
          No outstanding client receivables.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                <th className="px-5 py-2.5 font-medium">Client</th>
                <th className="px-5 py-2.5 text-right font-medium">0–30 Days</th>
                <th className="px-5 py-2.5 text-right font-medium">31–60 Days</th>
                <th className="px-5 py-2.5 text-right font-medium">61–90 Days</th>
                <th className="px-5 py-2.5 text-right font-medium">90+ Days</th>
                <th className="px-5 py-2.5 text-right font-medium">Total Due</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {rows.map((r) => (
                <tr key={r.client_id}>
                  <td className="px-5 py-2.5">
                    <div className="font-medium text-slate-900 dark:text-slate-100">
                      {r.client_name}
                    </div>
                    {r.phone && <div className="text-[11px] text-slate-500">{r.phone}</div>}
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <MoneyDisplay amountMinor={r.current_0_30_minor} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <MoneyDisplay amountMinor={r.days_31_60_minor} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap">
                    <MoneyDisplay amountMinor={r.days_61_90_minor} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap text-rose-600 dark:text-rose-400">
                    <MoneyDisplay amountMinor={r.days_over_90_minor} />
                  </td>
                  <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold">
                    <MoneyDisplay amountMinor={r.total_receivable_minor} />
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="border-t-2 border-slate-200 bg-slate-50/70 font-semibold dark:border-slate-700 dark:bg-slate-800/40">
                <td className="px-5 py-2.5">Total</td>
                <td className="px-5 py-2.5 text-right"><MoneyDisplay amountMinor={totals.d0_30} /></td>
                <td className="px-5 py-2.5 text-right"><MoneyDisplay amountMinor={totals.d31_60} /></td>
                <td className="px-5 py-2.5 text-right"><MoneyDisplay amountMinor={totals.d61_90} /></td>
                <td className="px-5 py-2.5 text-right"><MoneyDisplay amountMinor={totals.over90} /></td>
                <td className="px-5 py-2.5 text-right"><MoneyDisplay amountMinor={totals.total} /></td>
              </tr>
            </tfoot>
          </table>
        </div>
      )}
    </div>
  );
}
