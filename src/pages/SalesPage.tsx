import { useCallback, useEffect, useState } from 'react';
import { Ban, CreditCard, Plus, Printer, RotateCcw, Search } from 'lucide-react';
import type { Account, Client, CreditNote, Product, Sale, SaleStatus } from '../types/models';
import { listAccounts } from '../lib/phase2Db';
import { listClients, listProducts, listSales, voidSale } from '../lib/phase3Db';
import { listCreditNotes, voidCreditNote } from '../lib/phase4Db';
import { useApp } from '../context/AppContext';
import { useDebounce } from '../hooks/useDebounce';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { InvoiceBuilder } from '../components/sales/InvoiceBuilder';
import { SalePaymentModal } from '../components/sales/SalePaymentModal';
import { InvoicePrintModal } from '../components/sales/InvoicePrintModal';
import { CreditNoteModal } from '../components/sales/CreditNoteModal';
import { ConfirmVoidModal } from '../components/ui/ConfirmVoidModal';

const STATUS_BADGE: Record<SaleStatus, string> = {
  paid: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300',
  partial: 'bg-amber-50 text-amber-700 dark:bg-amber-950/50 dark:text-amber-300',
  unpaid: 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300',
  draft: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  void: 'bg-slate-100 text-slate-400 line-through dark:bg-slate-800 dark:text-slate-500',
};

export function SalesPage() {
  const { quickAction, setQuickAction, triggerRefresh } = useApp();
  const [mode, setMode] = useState<'list' | 'create'>('list');
  const [tab, setTab] = useState<'invoices' | 'returns'>('invoices');

  const [sales, setSales] = useState<Sale[]>([]);
  const [creditNotes, setCreditNotes] = useState<CreditNote[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);
  const [statusFilter, setStatusFilter] = useState<SaleStatus | 'all'>('all');

  const [payingSale, setPayingSale] = useState<Sale | null>(null);
  const [printingSaleId, setPrintingSaleId] = useState<number | null>(null);
  const [voidingSale, setVoidingSale] = useState<Sale | null>(null);
  const [cnModalOpen, setCnModalOpen] = useState(false);
  const [voidingCn, setVoidingCn] = useState<CreditNote | null>(null);

  useEffect(() => {
    if (quickAction === 'sale') {
      setMode('create');
      setQuickAction(null);
    }
  }, [quickAction, setQuickAction]);

  const loadMetadata = useCallback(async () => {
    const [cls, prods, accs] = await Promise.all([
      listClients(),
      listProducts('', true),
      listAccounts(false),
    ]);
    setClients(cls);
    setProducts(prods);
    setAccounts(accs);
  }, []);

  const loadSales = useCallback(async () => {
    setLoading(true);
    try {
      const [rows, cns] = await Promise.all([
        listSales({ search: debouncedSearch, status: statusFilter }),
        listCreditNotes(),
      ]);
      setSales(rows);
      setCreditNotes(cns);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, statusFilter]);

  useEffect(() => {
    void loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    void loadSales();
  }, [loadSales]);

  if (mode === 'create') {
    return (
      <InvoiceBuilder
        clients={clients}
        products={products}
        accounts={accounts}
        onCancel={() => setMode('list')}
        onCreated={(newSaleId) => {
          setMode('list');
          setPrintingSaleId(newSaleId);
          void loadSales();
        }}
      />
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Sales & Invoices
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Create itemized invoices, record partial/full payments, and print A4 PDFs.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCnModalOpen(true)}
            disabled={clients.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Sales Return
          </button>

          <button
            type="button"
            onClick={() => setMode('create')}
            className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
          >
            <Plus className="h-3.5 w-3.5" />
            New Invoice
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-1 border-b border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={() => setTab('invoices')}
          className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
            tab === 'invoices'
              ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
          }`}
        >
          Invoices ({sales.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('returns')}
          className={`border-b-2 px-4 py-2.5 text-xs font-medium transition-colors ${
            tab === 'returns'
              ? 'border-slate-900 text-slate-900 dark:border-slate-100 dark:text-slate-100'
              : 'border-transparent text-slate-500 hover:text-slate-800 dark:text-slate-400'
          }`}
        >
          Returns & Credit Notes ({creditNotes.length})
        </button>
      </div>

      {tab === 'returns' ? (
        <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
          {creditNotes.length === 0 ? (
            <div className="px-5 py-12 text-center text-xs text-slate-500">
              No sales returns or credit notes issued yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                    <th className="px-5 py-2.5 font-medium">Credit Note #</th>
                    <th className="px-5 py-2.5 font-medium">Date</th>
                    <th className="px-5 py-2.5 font-medium">Client</th>
                    <th className="px-5 py-2.5 font-medium">Invoice</th>
                    <th className="px-5 py-2.5 font-medium">Reason</th>
                    <th className="px-5 py-2.5 text-right font-medium">Credit Total</th>
                    <th className="px-5 py-2.5 text-right font-medium">Refunded</th>
                    <th className="px-5 py-2.5 text-right font-medium">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {creditNotes.map((cn) => (
                    <tr
                      key={cn.id}
                      className={cn.is_void === 1 ? 'opacity-45 line-through' : ''}
                    >
                      <td className="px-5 py-2.5 font-semibold text-slate-900 dark:text-slate-100">
                        {cn.credit_note_number}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {cn.return_date}
                      </td>
                      <td className="px-5 py-2.5 text-slate-700 dark:text-slate-200">
                        {cn.client_name}
                      </td>
                      <td className="px-5 py-2.5 text-slate-500 dark:text-slate-400">
                        {cn.invoice_number || 'General'}
                      </td>
                      <td className="max-w-xs truncate px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {cn.reason}
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={cn.total_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap text-rose-600 dark:text-rose-400">
                        <MoneyDisplay amountMinor={cn.refunded_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        {cn.is_void === 0 ? (
                          <button
                            type="button"
                            onClick={() => setVoidingCn(cn)}
                            className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                            title="Void credit note"
                          >
                            <Ban className="h-3.5 w-3.5" />
                          </button>
                        ) : (
                          <span className="text-[11px] text-slate-400">Voided</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="relative">
            <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search invoice # or client..."
              className="w-60 rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as SaleStatus | 'all')}
            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            <option value="all">All Statuses</option>
            <option value="unpaid">Unpaid</option>
            <option value="partial">Partial</option>
            <option value="paid">Paid</option>
            <option value="void">Void</option>
          </select>
        </div>

        <span className="text-xs text-slate-500 dark:text-slate-400">
          {sales.length} invoice{sales.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading invoices...</div>
        ) : sales.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No invoices found. Click "New Invoice" or press Ctrl+N to create one.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Invoice #</th>
                  <th className="px-5 py-2.5 font-medium">Date</th>
                  <th className="px-5 py-2.5 font-medium">Client</th>
                  <th className="px-5 py-2.5 font-medium">Status</th>
                  <th className="px-5 py-2.5 text-right font-medium">Total</th>
                  <th className="px-5 py-2.5 text-right font-medium">Paid</th>
                  <th className="px-5 py-2.5 text-right font-medium">Balance Due</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {sales.map((s) => {
                  const due = Math.max(0, s.total_minor - s.paid_minor);
                  return (
                    <tr
                      key={s.id}
                      className={
                        s.is_void === 1
                          ? 'opacity-50'
                          : 'hover:bg-slate-50/70 dark:hover:bg-slate-800/30'
                      }
                    >
                      <td className="px-5 py-2.5 whitespace-nowrap font-semibold text-slate-900 dark:text-slate-100">
                        {s.invoice_number}
                      </td>
                      <td className="px-5 py-2.5 whitespace-nowrap text-slate-600 dark:text-slate-300">
                        {s.sale_date}
                      </td>
                      <td className="px-5 py-2.5 text-slate-700 dark:text-slate-200">
                        {s.client_name}
                      </td>
                      <td className="px-5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-semibold uppercase ${
                            STATUS_BADGE[s.status]
                          }`}
                        >
                          {s.status}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={s.total_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap text-emerald-600 dark:text-emerald-400">
                        <MoneyDisplay amountMinor={s.paid_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold">
                        <MoneyDisplay amountMinor={due} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => setPrintingSaleId(s.id)}
                            className="rounded p-1 text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800"
                            title="Print / A4 PDF"
                          >
                            <Printer className="h-3.5 w-3.5" />
                          </button>
                          {s.is_void === 0 && due > 0 && (
                            <button
                              type="button"
                              onClick={() => setPayingSale(s)}
                              className="inline-flex items-center gap-1 rounded px-2 py-1 text-[11px] font-medium text-indigo-600 hover:bg-indigo-50 dark:text-indigo-400 dark:hover:bg-indigo-950/40"
                            >
                              <CreditCard className="h-3 w-3" />
                              Pay
                            </button>
                          )}
                          {s.is_void === 0 && (
                            <button
                              type="button"
                              onClick={() => setVoidingSale(s)}
                              className="rounded p-1 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/40"
                              title="Void invoice"
                            >
                              <Ban className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <SalePaymentModal
        sale={payingSale}
        accounts={accounts}
        onClose={() => setPayingSale(null)}
        onSaved={() => void loadSales()}
      />

      <InvoicePrintModal
        saleId={printingSaleId}
        onClose={() => setPrintingSaleId(null)}
      />

      <CreditNoteModal
        open={cnModalOpen}
        onClose={() => setCnModalOpen(false)}
        clients={clients}
        accounts={accounts}
        onSaved={() => void loadSales()}
      />

      <ConfirmVoidModal
        open={Boolean(voidingSale)}
        onClose={() => setVoidingSale(null)}
        title={`Void Invoice ${voidingSale?.invoice_number ?? ''}`}
        description="Voiding this invoice will reverse any recorded payments, restore account balances, and adjust the client's receivable balance."
        onConfirm={async (reason) => {
          if (!voidingSale) return;
          await voidSale(voidingSale.id, reason);
          triggerRefresh();
          await loadSales();
        }}
      />

      <ConfirmVoidModal
        open={Boolean(voidingCn)}
        onClose={() => setVoidingCn(null)}
        title={`Void Credit Note ${voidingCn?.credit_note_number ?? ''}`}
        description="Voiding this credit note will restore the client receivable balance and reverse any cash refund."
        onConfirm={async (reason) => {
          if (!voidingCn) return;
          await voidCreditNote(voidingCn.id, reason);
          triggerRefresh();
          await loadSales();
        }}
      />
        </>
      )}
    </div>
  );
}
