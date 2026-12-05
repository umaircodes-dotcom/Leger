import React from 'react';
import { MoneyDisplay } from '../ui/MoneyDisplay';

interface KpiCardProps {
  title: string;
  amountMinor: number;
  subtitle?: string;
  icon: React.ComponentType<{ className?: string }>;
  colorize?: boolean;
  accentClass?: string;
}

export function KpiCard({
  title,
  amountMinor,
  subtitle,
  icon: Icon,
  colorize = false,
  accentClass = 'text-slate-500 dark:text-slate-400',
}: KpiCardProps) {
  return (
    <div className="rounded-xl border border-slate-200 bg-white p-5 transition-colors dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium tracking-wide text-slate-500 uppercase dark:text-slate-400">
          {title}
        </span>
        <div className={`rounded-lg bg-slate-100 p-2 dark:bg-slate-800 ${accentClass}`}>
          <Icon className="h-4 w-4" />
        </div>
      </div>
      <div className="mt-3 text-2xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
        <MoneyDisplay amountMinor={amountMinor} colorize={colorize} />
      </div>
      {subtitle && (
        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
      )}
    </div>
  );
}
