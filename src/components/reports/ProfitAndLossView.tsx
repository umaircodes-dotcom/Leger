import type { ProfitAndLossReport } from '../../lib/phase5Db';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface ProfitAndLossViewProps {
  report: ProfitAndLossReport;
  startDate: string;
  endDate: string;
}

export function ProfitAndLossView({ report, startDate, endDate }: ProfitAndLossViewProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-5 border-b border-slate-200 pb-4 dark:border-slate-800">
        <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
          Profit & Loss Statement
        </h2>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Period: {startDate} to {endDate} · Internal account transfers excluded
        </p>
      </div>

      <div className="space-y-3 text-xs">
        <div className="flex justify-between py-1 text-slate-700 dark:text-slate-200">
          <span>Gross Sales Revenue</span>
          <MoneyDisplay amountMinor={report.grossSalesMinor} />
        </div>
        <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
          <span>Less: Sales Returns & Credit Notes</span>
          <MoneyDisplay amountMinor={-report.salesReturnsMinor} />
        </div>
        <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
          <span>Net Sales</span>
          <MoneyDisplay amountMinor={report.netSalesMinor} />
        </div>
        <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
          <span>Less: Cost of Goods Sold (COGS)</span>
          <MoneyDisplay amountMinor={-report.cogsMinor} />
        </div>
        <div className="flex justify-between border-t border-slate-200 pt-2 text-sm font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
          <span>Gross Profit</span>
          <MoneyDisplay amountMinor={report.grossProfitMinor} colorize />
        </div>

        <div className="pt-4">
          <div className="mb-2 text-[11px] font-semibold tracking-wider text-slate-400 uppercase">
            Operating Expenses
          </div>
          {report.expensesByCategory.length === 0 ? (
            <div className="py-2 text-slate-500">No expenses recorded in this period.</div>
          ) : (
            <div className="space-y-1.5 pl-3">
              {report.expensesByCategory.map((cat) => (
                <div
                  key={cat.category_name}
                  className="flex justify-between text-slate-600 dark:text-slate-300"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    {cat.category_name}
                  </span>
                  <MoneyDisplay amountMinor={cat.total_minor} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="flex justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
          <span>Total Operating Expenses</span>
          <MoneyDisplay amountMinor={report.totalExpensesMinor} />
        </div>

        <div className="flex justify-between border-t-2 border-slate-900 pt-3 text-base font-bold text-slate-900 dark:border-slate-100 dark:text-slate-100">
          <span>Net Profit</span>
          <MoneyDisplay amountMinor={report.netProfitMinor} colorize />
        </div>
      </div>
    </div>
  );
}
