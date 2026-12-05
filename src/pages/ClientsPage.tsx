import { useCallback, useEffect, useState } from 'react';
import { BookOpen, Edit2, Plus, Search, Trash2 } from 'lucide-react';
import type { Client } from '../types/models';
import { listClients, softDeleteClient } from '../lib/phase3Db';
import { useDebounce } from '../hooks/useDebounce';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { ClientModal } from '../components/clients/ClientModal';
import { ClientLedgerView } from '../components/clients/ClientLedgerView';
import { useApp } from '../context/AppContext';

export function ClientsPage() {
  const { triggerRefresh } = useApp();
  const [clients, setClients] = useState<Client[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<Client | null>(null);
  const [ledgerClientId, setLedgerClientId] = useState<number | null>(null);

  const loadClients = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listClients(debouncedSearch);
      setClients(rows);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    void loadClients();
  }, [loadClients]);

  if (ledgerClientId !== null) {
    return (
      <ClientLedgerView
        clientId={ledgerClientId}
        onBack={() => {
          setLedgerClientId(null);
          void loadClients();
        }}
      />
    );
  }

  const totalReceivable = clients.reduce(
    (sum, c) => sum + (c.current_balance_minor > 0 ? c.current_balance_minor : 0),
    0
  );

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Clients
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Total Receivables:{' '}
            <MoneyDisplay
              amountMinor={totalReceivable}
              className="font-semibold text-slate-900 dark:text-slate-100"
            />
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingClient(null);
            setModalOpen(true);
          }}
          className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Client
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search clients by name, company, phone..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {clients.length} client{clients.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading clients...</div>
        ) : clients.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No clients found. Add your first client to start invoicing.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Client</th>
                  <th className="px-5 py-2.5 font-medium">Phone</th>
                  <th className="px-5 py-2.5 font-medium">Email</th>
                  <th className="px-5 py-2.5 text-right font-medium">Balance Due</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {clients.map((c) => (
                  <tr key={c.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                    <td className="px-5 py-2.5">
                      <div className="font-medium text-slate-900 dark:text-slate-100">
                        {c.name}
                      </div>
                      {c.company_name && (
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {c.company_name}
                        </div>
                      )}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                      {c.phone || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                      {c.email || '—'}
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <MoneyDisplay amountMinor={c.current_balance_minor} colorize />
                    </td>
                    <td className="px-5 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => setLedgerClientId(c.id)}
                          className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <BookOpen className="h-3 w-3" />
                          Ledger
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditingClient(c);
                            setModalOpen(true);
                          }}
                          className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                          title="Edit client"
                        >
                          <Edit2 className="h-3.5 w-3.5" />
                        </button>
                        {c.current_balance_minor === 0 && (
                          <button
                            type="button"
                            onClick={async () => {
                              await softDeleteClient(c.id);
                              triggerRefresh();
                              void loadClients();
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Archive client"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <ClientModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        client={editingClient}
        onSaved={() => void loadClients()}
      />
    </div>
  );
}
