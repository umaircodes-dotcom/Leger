import { Moon, Plus, Search, Sun } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { formatShortcutLabel } from '../../lib/shortcuts';

export function TopBar() {
  const { settings, setSearchOpen, setQuickAction, setActiveRoute, toggleTheme, t } = useApp();

  const prefersDark =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-color-scheme: dark)').matches;
  const isDark =
    settings?.theme === 'dark' || (settings?.theme === 'system' && prefersDark);

  return (
    <header className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-slate-200 bg-white px-6 dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        onClick={() => setSearchOpen(true)}
        className="flex w-full max-w-md items-center justify-between rounded-lg border border-slate-200 bg-slate-50 px-3 py-1.5 text-sm text-slate-500 transition-colors hover:border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800/60 dark:text-slate-400 dark:hover:border-slate-600"
      >
        <span className="flex items-center gap-2">
          <Search className="h-4 w-4" />
          <span>{t('topbar.search')}</span>
        </span>
        <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium text-slate-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400">
          {formatShortcutLabel('K')}
        </kbd>
      </button>

      <div className="flex items-center gap-2">
        <button
          type="button"
          onClick={() => {
            setActiveRoute('expenses');
            setQuickAction('expense');
          }}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
        >
          <Plus className="h-3.5 w-3.5 text-rose-500" />
          <span>{t('topbar.quickExpense')}</span>
        </button>

        <button
          type="button"
          onClick={() => {
            setActiveRoute('sales');
            setQuickAction('sale');
          }}
          className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>{t('topbar.quickSale')}</span>
        </button>

        <button
          type="button"
          onClick={() => void toggleTheme()}
          className="ml-1 rounded-lg border border-slate-200 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          title="Toggle Light/Dark theme"
          aria-label="Toggle theme"
        >
          {isDark ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>
      </div>
    </header>
  );
}
