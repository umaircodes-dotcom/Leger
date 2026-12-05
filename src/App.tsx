import { AppProvider, useApp } from './context/AppContext';
import { AppShell } from './components/layout/AppShell';
import { SetupModal } from './components/onboarding/SetupModal';
import { DashboardPage } from './pages/DashboardPage';
import { AccountsPage } from './pages/AccountsPage';
import { ExpensesPage } from './pages/ExpensesPage';
import { ClientsPage } from './pages/ClientsPage';
import { ProductsPage } from './pages/ProductsPage';
import { SalesPage } from './pages/SalesPage';
import { SuppliersPage } from './pages/SuppliersPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';

function MainContent() {
  const { activeRoute, loading, dbError } = useApp();

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 text-sm text-slate-500 dark:bg-slate-950 dark:text-slate-400">
        Initializing local SQLite ledger...
      </div>
    );
  }

  if (dbError) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 p-6 dark:bg-slate-950">
        <div className="max-w-md rounded-xl border border-rose-200 bg-white p-6 text-sm dark:border-rose-900/50 dark:bg-slate-900">
          <h1 className="font-semibold text-rose-600 dark:text-rose-400">
            Database Initialization Error
          </h1>
          <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">{dbError}</p>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Ensure Leger is running inside the Tauri desktop runtime (`npm run tauri dev`).
          </p>
        </div>
      </div>
    );
  }

  const renderPage = () => {
    switch (activeRoute) {
      case 'dashboard':
        return <DashboardPage />;
      case 'accounts':
        return <AccountsPage />;
      case 'expenses':
        return <ExpensesPage />;
      case 'clients':
        return <ClientsPage />;
      case 'products':
        return <ProductsPage />;
      case 'sales':
        return <SalesPage />;
      case 'suppliers':
        return <SuppliersPage />;
      case 'reports':
        return <ReportsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <>
      <AppShell>{renderPage()}</AppShell>
      <SetupModal />
    </>
  );
}

export function App() {
  return (
    <AppProvider>
      <MainContent />
    </AppProvider>
  );
}

export default App;
