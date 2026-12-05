import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import type { ProfitAndLossReport } from '../../lib/phase5Db';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { useApp } from '../../context/AppContext';

interface ExpenseBreakdownViewProps {
  report: ProfitAndLossReport;
}

export function ExpenseBreakdownView({ report }: ExpenseBreakdownViewProps) {
  const { formatMoney } = useApp();
  const total = report.totalExpensesMinor;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h3 className="mb-4 text-sm font-semibold text-slate-900 dark:text-slate-100">
          Expenses by Category
        </h3>
        {report.expensesByCategory.length === 0 ? (
          <div className="py-16 text-center text-xs text-slate-500">
            No expenses recorded in this period.
          </div>
        ) : (
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={report.expensesByCategory} layout="vertical" margin={{ left: 16, right: 16 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#334155" opacity={0.15} />
                <XAxis
                  type="number"
                  tick={{ fontSize: 11, fill: '#64748b' }}
                  tickFormatter={(v: number) => formatMoney(v)}
                />
                <YAxis
                  type="category"
                  dataKey="category_name"
                  width={120}
                  tick={{ fontSize: 11, fill: '#64748b' }}
                />
                <Tooltip
                  formatter={(v) => [formatMoney(Number(v ?? 0)), 'Amount']}
                  contentStyle={{
                    borderRadius: '0.5rem',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="total_minor" radius={[0, 4, 4, 0]} maxBarSize={22}>
                  {report.expensesByCategory.map((entry) => (
                    <Cell key={entry.category_name} fill={entry.color || '#64748b'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Category Summary
          </h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
              <th className="px-5 py-2.5 font-medium">Category</th>
              <th className="px-5 py-2.5 text-right font-medium">Share</th>
              <th className="px-5 py-2.5 text-right font-medium">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {report.expensesByCategory.map((row) => {
              const pct = total > 0 ? ((row.total_minor / total) * 100).toFixed(1) : '0.0';
              return (
                <tr key={row.category_name}>
                  <td className="px-5 py-2.5">
                    <span className="flex items-center gap-2 font-medium text-slate-900 dark:text-slate-100">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: row.color }}
                      />
                      {row.category_name}
                    </span>
                  </td>
                  <td className="px-5 py-2.5 text-right tabular-nums text-slate-500">
                    {pct}%
                  </td>
                  <td className="px-5 py-2.5 text-right font-semibold">
                    <MoneyDisplay amountMinor={row.total_minor} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}
