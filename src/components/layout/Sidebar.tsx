import React from 'react';
import {
  LayoutDashboard,
  Wallet,
  Receipt,
  Users,
  Package,
  FileText,
  Truck,
  BarChart3,
  Settings,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import type { AppRoute } from '../../types/models';
import type { TranslationKey } from '../../lib/i18n';
import { useApp } from '../../context/AppContext';

interface NavItem {
  id: AppRoute;
  labelKey: TranslationKey;
  icon: React.ComponentType<{ className?: string }>;
  phaseTag?: string;
}

const NAV_ITEMS: NavItem[] = [
  { id: 'dashboard', labelKey: 'nav.dashboard', icon: LayoutDashboard },
  { id: 'accounts', labelKey: 'nav.accounts', icon: Wallet },
  { id: 'expenses', labelKey: 'nav.expenses', icon: Receipt },
  { id: 'clients', labelKey: 'nav.clients', icon: Users },
  { id: 'products', labelKey: 'nav.products', icon: Package },
  { id: 'sales', labelKey: 'nav.sales', icon: FileText },
  { id: 'suppliers', labelKey: 'nav.suppliers', icon: Truck },
  { id: 'reports', labelKey: 'nav.reports', icon: BarChart3 },
];

export function Sidebar() {
  const { activeRoute, setActiveRoute, sidebarCollapsed, setSidebarCollapsed, settings, t } =
    useApp();

  return (
    <aside
      className={`flex h-full shrink-0 flex-col border-r border-slate-200 bg-white transition-all duration-150 dark:border-slate-800 dark:bg-slate-900 ${
        sidebarCollapsed ? 'w-16' : 'w-60'
      }`}
    >
      <div className="flex h-14 items-center justify-between border-b border-slate-200 px-3.5 dark:border-slate-800">
        {!sidebarCollapsed && (
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="bg-accent flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold">
              L
            </div>
            <div className="min-w-0">
              <div className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">
                {settings?.business_name || 'Leger'}
              </div>
              <div className="text-[11px] text-slate-500 dark:text-slate-400">
                {settings?.currency_code || 'USD'} Ledger
              </div>
            </div>
          </div>
        )}
        <button
          type="button"
          onClick={() => setSidebarCollapsed((c) => !c)}
          className="rounded-lg p-1.5 text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          aria-label="Toggle sidebar"
        >
          {sidebarCollapsed ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-2.5">
        {NAV_ITEMS.map((item) => {
          const Icon = item.icon;
          const active = activeRoute === item.id;
          const label = t(item.labelKey);
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveRoute(item.id)}
              title={sidebarCollapsed ? label : undefined}
              className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
                active
                  ? 'bg-accent'
                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
              } ${sidebarCollapsed ? 'justify-center' : ''}`}
            >
              <Icon className="h-4 w-4 shrink-0" />
              {!sidebarCollapsed && <span className="truncate">{label}</span>}
            </button>
          );
        })}
      </nav>

      <div className="border-t border-slate-200 p-2.5 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setActiveRoute('settings')}
          title={sidebarCollapsed ? t('nav.settings') : undefined}
          className={`flex w-full items-center gap-3 rounded-lg px-2.5 py-2 text-sm font-medium transition-colors ${
            activeRoute === 'settings'
              ? 'bg-accent'
              : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
          } ${sidebarCollapsed ? 'justify-center' : ''}`}
        >
          <Settings className="h-4 w-4 shrink-0" />
          {!sidebarCollapsed && <span>{t('nav.settings')}</span>}
        </button>
      </div>
    </aside>
  );
}
