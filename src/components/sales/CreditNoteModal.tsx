import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import type { Account, Client, Sale } from '../../types/models';
import {
  createCreditNote,
  getNextCreditNoteNumber,
  listNonVoidSalesForClient,
} from '../../lib/phase4Db';
import { getLocalDateString } from '../../lib/dates';
import { useApp } from '../../context/AppContext';

interface CreditNoteModalProps {
  open: boolean;
  onClose: () => void;
  clients: Client[];
  accounts: Account[];
  onSaved: () => void;
}

export function CreditNoteModal({
  open,
  onClose,
  clients,
  accounts,
  onSaved,
}: CreditNoteModalProps) {
  const { settings, triggerRefresh } = useApp();
  const [cnNumber, setCnNumber] = useState('');
  const [clientId, setClientId] = useState<number>(clients[0]?.id ?? 0);
  const [saleId, setSaleId] = useState<string>('');
  const [clientSales, setClientSales] = useState<Sale[]>([]);
  const [returnDate, setReturnDate] = useState(getLocalDateString());
  const [totalMinor, setTotalMinor] = useState(0);
  const [refundedMinor, setRefundedMinor] = useState(0);
  const [accountId, setAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    void getNextCreditNoteNumber().then(setCnNumber);
    if (clients.length > 0) setClientId(clients[0].id);
    if (accounts.length > 0) setAccountId(accounts[0].id);
    setSaleId('');
    setReturnDate(getLocalDateString());
    setTotalMinor(0);
    setRefundedMinor(0);
    setReason('');
    setError(null);
  }, [open, clients, accounts]);

  useEffect(() => {
    if (!open || !clientId) {
      setClientSales([]);
      return;
    }
    void listNonVoidSalesForClient(clientId).then(setClientSales);
  }, [open, clientId]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!clientId) {
      setError('Select a client.');
      return;
    }
    if (totalMinor <= 0) {
      setError('Return amount must be greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createCreditNote({
        credit_note_number: cnNumber,
        sale_id: saleId ? Number(saleId) : null,
        client_id: clientId,
        account_id: refundedMinor > 0 ? accountId : null,
        return_date: returnDate,
        total_minor: totalMinor,
        refunded_minor: refundedMinor,
        reason,
      });
      triggerRefresh();
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Issue Sales Return / Credit Note"
      subtitle="Reduces client receivable balance and optionally refunds cash/bank."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Credit Note #
            </label>
            <input
              type="text"
              required
              value={cnNumber}
              onChange={(e) => setCnNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Return Date
            </label>
            <input
              type="date"
              required
              value={returnDate}
              onChange={(e) => setReturnDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Client
            </label>
            <select
              value={clientId}
              onChange={(e) => setClientId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Linked Invoice (Optional)
            </label>
            <select
              value={saleId}
              onChange={(e) => setSaleId(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="">General Credit</option>
              {clientSales.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.invoice_number} ({s.sale_date})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Total Return Credit
            </label>
            <MoneyInput
              valueMinor={totalMinor}
              onChangeMinor={setTotalMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Cash / Bank Refunded Now
            </label>
            <MoneyInput
              valueMinor={refundedMinor}
              onChangeMinor={setRefundedMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
            />
          </div>
        </div>

        {refundedMinor > 0 && (
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Refund Paid From Account
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Reason
          </label>
          <input
            type="text"
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Damaged goods returned"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        {error && (
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </div>
        )}

        <div className="flex justify-end gap-2 border-t border-slate-200 pt-4 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            {saving ? 'Issuing...' : 'Issue Credit Note'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
