import React, { useMemo } from 'react';
import { Sidebar } from './Sidebar';
import { TopBar } from './TopBar';
import { CommandPalette } from './CommandPalette';
import { useApp } from '../../context/AppContext';
import { useKeyboardShortcuts } from '../../hooks/useKeyboardShortcuts';

export function AppShell({ children }: { children: React.ReactNode }) {
  const { setSearchOpen, setActiveRoute, setQuickAction } = useApp();

  const bindings = useMemo(
    () => [
      {
        shortcut: { key: 'k', ctrlOrMeta: true },
        allowInInput: true,
        handler: () => setSearchOpen((prev) => !prev),
      },
      {
        shortcut: { key: 'n', ctrlOrMeta: true },
        allowInInput: false,
        handler: () => {
          setActiveRoute('sales');
          setQuickAction('sale');
        },
      },
    ],
    [setSearchOpen, setActiveRoute, setQuickAction]
  );

  useKeyboardShortcuts(bindings);

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <Sidebar />
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <TopBar />
        <main className="flex-1 overflow-y-auto p-6">{children}</main>
      </div>
      <CommandPalette />
    </div>
  );
}
