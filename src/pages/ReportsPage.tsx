import { useCallback, useEffect, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import type { Account, Transaction } from '../types/models';
import { listAccounts } from '../lib/phase2Db';
import {
  getDayBookTransactions,
  getProfitAndLoss,
  getReceivablesAging,
  type ClientAgingRow,
  type ProfitAndLossReport,
} from '../lib/phase5Db';
import { getLocalDateString, getMonthStartString } from '../lib/dates';
import { exportToCsv } from '../lib/export';
import { useApp } from '../context/AppContext';
import { ProfitAndLossView } from '../components/reports/ProfitAndLossView';
import { DayBookView } from '../components/reports/DayBookView';
import { ExpenseBreakdownView } from '../components/reports/ExpenseBreakdownView';
import { ReceivablesAgingView } from '../components/reports/ReceivablesAgingView';

type ReportTab = 'pnl' | 'daybook' | 'expenses' | 'aging';

const EMPTY_PNL: ProfitAndLossReport = {
  grossSalesMinor: 0,
  salesReturnsMinor: 0,
  netSalesMinor: 0,
  cogsMinor: 0,
  grossProfitMinor: 0,
  expensesByCategory: [],
  totalExpensesMinor: 0,
  netProfitMinor: 0,
};

export function ReportsPage() {
  const { formatMoney } = useApp();
  const [tab, setTab] = useState<ReportTab>('pnl');
  const [startDate, setStartDate] = useState(getMonthStartString());
  const [endDate, setEndDate] = useState(getLocalDateString());
  const [accountFilter, setAccountFilter] = useState<number>(0);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pnl, setPnl] = useState<ProfitAndLossReport>(EMPTY_PNL);
  const [dayBook, setDayBook] = useState<Transaction[]>([]);
  const [aging, setAging] = useState<ClientAgingRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [exportMessage, setExportMessage] = useState<string | null>(null);

  useEffect(() => {
    void listAccounts(true).then(setAccounts);
  }, []);

  const loadReports = useCallback(async () => {
    setLoading(true);
    try {
      const [p, dbTxns, ag] = await Promise.all([
        getProfitAndLoss(startDate, endDate),
        getDayBookTransactions(startDate, endDate, accountFilter || null),
        getReceivablesAging(),
      ]);
      setPnl(p);
      setDayBook(dbTxns);
      setAging(ag);
    } finally {
      setLoading(false);
    }
  }, [startDate, endDate, accountFilter]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const handleExportCsv = async () => {
    setExportMessage(null);
    let saved = false;

    if (tab === 'pnl') {
      saved = await exportToCsv(
        `profit-and-loss-${startDate}-to-${endDate}.csv`,
        ['Line Item', 'Amount'],
        [
          ['Gross Sales Revenue', formatMoney(pnl.grossSalesMinor)],
          ['Sales Returns', formatMoney(-pnl.salesReturnsMinor)],
          ['Net Sales', formatMoney(pnl.netSalesMinor)],
          ['Cost of Goods Sold', formatMoney(-pnl.cogsMinor)],
          ['Gross Profit', formatMoney(pnl.grossProfitMinor)],
          ...pnl.expensesByCategory.map((c) => [`Expense: ${c.category_name}`, formatMoney(c.total_minor)]),
          ['Total Operating Expenses', formatMoney(pnl.totalExpensesMinor)],
          ['Net Profit', formatMoney(pnl.netProfitMinor)],
        ]
      );
    } else if (tab === 'daybook') {
      saved = await exportToCsv(
        `daybook-${startDate}-to-${endDate}.csv`,
        ['Date', 'Account', 'Type', 'Description', 'Direction', 'Amount', 'Balance After'],
        dayBook.map((t) => [
          t.transaction_date,
          t.account_name || '',
          t.txn_type,
          t.description,
          t.direction,
          formatMoney(t.amount_minor),
          formatMoney(t.balance_after_minor),
        ])
      );
    } else if (tab === 'expenses') {
      saved = await exportToCsv(
        `expense-breakdown-${startDate}-to-${endDate}.csv`,
        ['Category', 'Amount'],
        pnl.expensesByCategory.map((c) => [c.category_name, formatMoney(c.total_minor)])
      );
    } else {
      saved = await exportToCsv(
        `receivables-aging-${getLocalDateString()}.csv`,
        ['Client', 'Phone', '0-30 Days', '31-60 Days', '61-90 Days', '90+ Days', 'Total Due'],
        aging.map((r) => [
          r.client_name,
          r.phone,
          formatMoney(r.current_0_30_minor),
          formatMoney(r.days_31_60_minor),
          formatMoney(r.days_61_90_minor),
          formatMoney(r.days_over_90_minor),
          formatMoney(r.total_receivable_minor),
        ])
      );
    }

    if (saved) {
      setExportMessage('CSV exported successfully.');
      setTimeout(() => setExportMessage(null), 3000);
    }
  };

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Financial Reports
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Date-filtered statements with one-click CSV/Excel and PDF export.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {exportMessage && (
            <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
              {exportMessage}
            </span>
          )}
          <button
            type="button"
            onClick={() => void handleExportCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV / Excel
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / PDF
          </button>
        </div>
      </div>

      {/* Tabs & Date Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-2 dark:border-slate-800 print:hidden">
        <div className="flex flex-wrap items-center gap-1">
          {[
            { id: 'pnl', label: 'Profit & Loss' },
            { id: 'daybook', label: 'Daily Cashbook' },
            { id: 'expenses', label: 'Expense Breakdown' },
            { id: 'aging', label: 'Receivables Aging' },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id as ReportTab)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                tab === item.id
                  ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-900'
                  : 'text-slate-600 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {tab !== 'aging' && (
          <div className="flex flex-wrap items-center gap-2">
            {tab === 'daybook' && (
              <select
                value={accountFilter}
                onChange={(e) => setAccountFilter(Number(e.target.value))}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value={0}>All Accounts</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            />
          </div>
        )}
      </div>

      {loading ? (
        <div className="py-12 text-center text-xs text-slate-400">Generating report...</div>
      ) : tab === 'pnl' ? (
        <ProfitAndLossView report={pnl} startDate={startDate} endDate={endDate} />
      ) : tab === 'daybook' ? (
        <DayBookView transactions={dayBook} startDate={startDate} endDate={endDate} />
      ) : tab === 'expenses' ? (
        <ExpenseBreakdownView report={pnl} />
      ) : (
        <ReceivablesAgingView rows={aging} />
      )}
    </div>
  );
}
