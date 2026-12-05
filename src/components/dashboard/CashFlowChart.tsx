import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { DailyCashFlowPoint } from '../../types/models';
import { useApp } from '../../context/AppContext';

interface CashFlowChartProps {
  data: DailyCashFlowPoint[];
}

export function CashFlowChart({ data }: CashFlowChartProps) {
  const { formatMoney } = useApp();

  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Cash Flow (Last 14 Days)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Daily cash inflows vs outflows (transfers excluded)
          </p>
        </div>
        <div className="flex items-center gap-4 text-xs">
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
            Cash In
          </span>
          <span className="flex items-center gap-1.5 text-slate-600 dark:text-slate-300">
            <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
            Cash Out
          </span>
        </div>
      </div>

      <div className="h-64 w-full">
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} margin={{ top: 4, right: 8, left: 0, bottom: 0 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#334155" opacity={0.15} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              tick={{ fontSize: 11, fill: '#64748b' }}
              axisLine={false}
              tickLine={false}
              width={64}
              tickFormatter={(val: number) => formatMoney(val)}
            />
            <Tooltip
              cursor={{ fill: 'rgba(148, 163, 184, 0.1)' }}
              contentStyle={{
                borderRadius: '0.5rem',
                border: '1px solid #334155',
                backgroundColor: '#0f172a',
                color: '#f8fafc',
                fontSize: '12px',
              }}
              formatter={(value, name) => [
                formatMoney(Number(value ?? 0)),
                name === 'cashIn' ? 'Cash In' : 'Cash Out',
              ]}
            />
            <Bar dataKey="cashIn" fill="#10b981" radius={[4, 4, 0, 0]} maxBarSize={24} />
            <Bar dataKey="cashOut" fill="#f43f5e" radius={[4, 4, 0, 0]} maxBarSize={24} />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}
