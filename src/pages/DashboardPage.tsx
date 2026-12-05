import { useEffect, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import {
  getActiveAccounts,
  getDailyCashFlow,
  getDashboardMetrics,
  getRecentTransactions,
} from '../lib/db';
import type {
  Account,
  DailyCashFlowPoint,
  DashboardMetrics,
  Transaction,
} from '../types/models';
import { KpiCard } from '../components/dashboard/KpiCard';
import { CashFlowChart } from '../components/dashboard/CashFlowChart';
import { AccountBalancesCard } from '../components/dashboard/AccountBalancesCard';
import { RecentTransactionsCard } from '../components/dashboard/RecentTransactionsCard';

const EMPTY_METRICS: DashboardMetrics = {
  todayCashInMinor: 0,
  todayCashOutMinor: 0,
  monthlyRevenueMinor: 0,
  monthlyExpensesMinor: 0,
  monthlyNetProfitMinor: 0,
  totalReceivablesMinor: 0,
  totalBalanceMinor: 0,
};

export function DashboardPage() {
  const { settings, refreshKey, t } = useApp();
  const [metrics, setMetrics] = useState<DashboardMetrics>(EMPTY_METRICS);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [cashFlow, setCashFlow] = useState<DailyCashFlowPoint[]>([]);
  const [recentTxns, setRecentTxns] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!settings) return;
    let cancelled = false;

    async function load() {
      setLoading(true);
      try {
        const [m, accs, flow, txns] = await Promise.all([
          getDashboardMetrics(),
          getActiveAccounts(),
          getDailyCashFlow(14),
          getRecentTransactions(8),
        ]);
        if (!cancelled) {
          setMetrics(m);
          setAccounts(accs);
          setCashFlow(flow);
          setRecentTxns(txns);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [settings, refreshKey]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            {t('dash.title')}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {t('dash.subtitle')} {settings?.business_name || 'your business'}
          </p>
        </div>
        {loading && (
          <span className="text-xs text-slate-400 dark:text-slate-500">Refreshing...</span>
        )}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <KpiCard
          title={t('dash.todayIn')}
          amountMinor={metrics.todayCashInMinor}
          icon={ArrowDownLeft}
          accentClass="text-emerald-600 dark:text-emerald-400"
          subtitle="Payments & inflows today"
        />
        <KpiCard
          title={t('dash.todayOut')}
          amountMinor={metrics.todayCashOutMinor}
          icon={ArrowUpRight}
          accentClass="text-rose-600 dark:text-rose-400"
          subtitle="Expenses & payouts today"
        />
        <KpiCard
          title={t('dash.monthlyProfit')}
          amountMinor={metrics.monthlyNetProfitMinor}
          icon={TrendingUp}
          colorize
          accentClass="text-indigo-600 dark:text-indigo-400"
          subtitle="Revenue minus COGS & expenses"
        />
        <KpiCard
          title={t('dash.receivables')}
          amountMinor={metrics.totalReceivablesMinor}
          icon={Users}
          accentClass="text-amber-600 dark:text-amber-400"
          subtitle="Outstanding client balances"
        />
        <KpiCard
          title={t('dash.totalCashBank')}
          amountMinor={metrics.totalBalanceMinor}
          icon={Wallet}
          accentClass="text-slate-700 dark:text-slate-300"
          subtitle={`${accounts.length} active account${accounts.length === 1 ? '' : 's'}`}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <CashFlowChart data={cashFlow} />
        </div>
        <div>
          <AccountBalancesCard accounts={accounts} />
        </div>
      </div>

      <RecentTransactionsCard transactions={recentTxns} />
    </div>
  );
}
