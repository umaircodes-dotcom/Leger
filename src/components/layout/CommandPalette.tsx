import { useEffect, useState } from 'react';
import { FileText, Package, Search, Users, Wallet } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { searchGlobal, type GlobalSearchResult } from '../../lib/db';
import type { AppRoute } from '../../types/models';

const TYPE_ROUTE_MAP: Record<GlobalSearchResult['type'], AppRoute> = {
  account: 'accounts',
  client: 'clients',
  product: 'products',
  sale: 'sales',
};

const TYPE_ICON_MAP = {
  account: Wallet,
  client: Users,
  product: Package,
  sale: FileText,
};

export function CommandPalette() {
  const { searchOpen, setSearchOpen, setActiveRoute } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<GlobalSearchResult[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!searchOpen) {
      setQuery('');
      setResults([]);
      return;
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setSearchOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [searchOpen, setSearchOpen]);

  useEffect(() => {
    if (!searchOpen) return;
    const timer = setTimeout(async () => {
      if (!query.trim()) {
        setResults([]);
        return;
      }
      setLoading(true);
      try {
        const res = await searchGlobal(query);
        setResults(res);
      } finally {
        setLoading(false);
      }
    }, 150);
    return () => clearTimeout(timer);
  }, [query, searchOpen]);

  if (!searchOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-950/50 pt-24 p-4 backdrop-blur-[2px]"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) setSearchOpen(false);
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-2.5 border-b border-slate-200 px-4 py-3 dark:border-slate-800">
          <Search className="h-4 w-4 text-slate-400" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search accounts, clients, products, or invoice numbers..."
            className="w-full bg-transparent text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none dark:text-slate-100"
          />
          <kbd className="rounded border border-slate-200 px-1.5 py-0.5 text-[10px] text-slate-400 dark:border-slate-700">
            ESC
          </kbd>
        </div>

        <div className="max-h-72 overflow-y-auto p-2">
          {!query.trim() ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Type to search across your offline SQLite ledger.
            </div>
          ) : loading ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              Searching...
            </div>
          ) : results.length === 0 ? (
            <div className="px-3 py-6 text-center text-xs text-slate-500 dark:text-slate-400">
              No matching records found for "{query}".
            </div>
          ) : (
            <div className="space-y-1">
              {results.map((item) => {
                const Icon = TYPE_ICON_MAP[item.type];
                return (
                  <button
                    key={`${item.type}-${item.id}`}
                    type="button"
                    onClick={() => {
                      setActiveRoute(TYPE_ROUTE_MAP[item.type]);
                      setSearchOpen(false);
                    }}
                    className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-left transition-colors hover:bg-slate-100 dark:hover:bg-slate-800"
                  >
                    <Icon className="h-4 w-4 text-slate-400" />
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {item.title}
                      </div>
                      <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {item.subtitle}
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
