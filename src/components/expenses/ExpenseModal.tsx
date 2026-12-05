import React, { useEffect, useState } from 'react';
import { Paperclip } from 'lucide-react';
import { open as openFileDialog } from '@tauri-apps/plugin-dialog';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import type { Account, Category } from '../../types/models';
import { createExpense } from '../../lib/phase2Db';
import { getLocalDateString } from '../../lib/dates';
import { useApp } from '../../context/AppContext';

interface ExpenseModalProps {
  open: boolean;
  onClose: () => void;
  accounts: Account[];
  categories: Category[];
  onSaved: () => void;
}

export function ExpenseModal({
  open,
  onClose,
  accounts,
  categories,
  onSaved,
}: ExpenseModalProps) {
  const { settings, triggerRefresh } = useApp();
  const [categoryId, setCategoryId] = useState<number>(0);
  const [accountId, setAccountId] = useState<number>(0);
  const [expenseDate, setExpenseDate] = useState(getLocalDateString());
  const [vendorName, setVendorName] = useState('');
  const [description, setDescription] = useState('');
  const [amountMinor, setAmountMinor] = useState(0);
  const [referenceNo, setReferenceNo] = useState('');
  const [receiptPath, setReceiptPath] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (categories.length > 0) setCategoryId(categories[0].id);
    if (accounts.length > 0) setAccountId(accounts[0].id);
    setExpenseDate(getLocalDateString());
    setVendorName('');
    setDescription('');
    setAmountMinor(0);
    setReferenceNo('');
    setReceiptPath(null);
    setError(null);
  }, [open, categories, accounts]);

  const handlePickReceipt = async () => {
    try {
      const selected = await openFileDialog({
        multiple: false,
        title: 'Attach Receipt Image or PDF',
        filters: [{ name: 'Receipts', extensions: ['png', 'jpg', 'jpeg', 'webp', 'pdf'] }],
      });
      if (typeof selected === 'string') {
        setReceiptPath(selected);
      }
    } catch {
      // User cancelled or dialog unavailable
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!categoryId || !accountId) {
      setError('Select both a category and a payment account.');
      return;
    }
    if (amountMinor <= 0) {
      setError('Expense amount must be greater than zero.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createExpense({
        category_id: categoryId,
        account_id: accountId,
        expense_date: expenseDate,
        vendor_name: vendorName,
        description: description || 'Business Expense',
        amount_minor: amountMinor,
        receipt_path: receiptPath,
        reference_no: referenceNo,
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
      title="Record Expense"
      subtitle="Deducts from the selected payment account and posts to the central ledger."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Amount
            </label>
            <MoneyInput
              valueMinor={amountMinor}
              onChangeMinor={setAmountMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
              required
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={expenseDate}
              onChange={(e) => setExpenseDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Category
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Paid From Account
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
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Vendor / Payee (Optional)
            </label>
            <input
              type="text"
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="e.g. Electric Company"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Reference / Bill # (Optional)
            </label>
            <input
              type="text"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              placeholder="e.g. BILL-402"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Description
          </label>
          <input
            type="text"
            autoFocus
            required
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="e.g. Monthly office electricity bill"
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div className="flex items-center justify-between rounded-lg border border-dashed border-slate-300 px-3 py-2 text-xs dark:border-slate-700">
          <span className="truncate text-slate-500 dark:text-slate-400">
            {receiptPath ? receiptPath : 'No receipt attached (optional)'}
          </span>
          <button
            type="button"
            onClick={() => void handlePickReceipt()}
            className="ml-2 inline-flex shrink-0 items-center gap-1 rounded border border-slate-200 bg-white px-2.5 py-1 font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            <Paperclip className="h-3 w-3" />
            Attach
          </button>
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
            className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            {saving ? 'Saving...' : 'Save Expense'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
