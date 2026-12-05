import React, { useEffect, useMemo, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import type { Account, Product, Supplier } from '../../types/models';
import { parseQuantityToMilli } from '../../lib/phase3Db';
import { createPurchaseBill } from '../../lib/phase4Db';
import { getLocalDateString } from '../../lib/dates';
import { useApp } from '../../context/AppContext';

interface PurchaseBillModalProps {
  open: boolean;
  onClose: () => void;
  suppliers: Supplier[];
  products: Product[];
  accounts: Account[];
  onSaved: () => void;
}

interface BillLine {
  key: string;
  product_id: number | null;
  description: string;
  quantityStr: string;
  unit_cost_minor: number;
}

export function PurchaseBillModal({
  open,
  onClose,
  suppliers,
  products,
  accounts,
  onSaved,
}: PurchaseBillModalProps) {
  const { settings, triggerRefresh } = useApp();
  const [billNumber, setBillNumber] = useState('');
  const [supplierId, setSupplierId] = useState<number>(suppliers[0]?.id ?? 0);
  const [purchaseDate, setPurchaseDate] = useState(getLocalDateString());
  const [paidMinor, setPaidMinor] = useState(0);
  const [accountId, setAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<BillLine[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setBillNumber(`BILL-${String(Date.now()).slice(-4)}`);
    if (suppliers.length > 0) setSupplierId(suppliers[0].id);
    if (accounts.length > 0) setAccountId(accounts[0].id);
    setPurchaseDate(getLocalDateString());
    setPaidMinor(0);
    setNotes('');
    setLines([
      {
        key: crypto.randomUUID(),
        product_id: null,
        description: '',
        quantityStr: '1',
        unit_cost_minor: 0,
      },
    ]);
    setError(null);
  }, [open, suppliers, accounts]);

  const totalMinor = useMemo(() => {
    return lines.reduce((sum, l) => {
      const qty = parseQuantityToMilli(l.quantityStr);
      return sum + Math.round((l.unit_cost_minor * qty) / 1000);
    }, 0);
  }, [lines]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!supplierId) {
      setError('Select a supplier.');
      return;
    }
    const validItems = lines
      .map((l) => ({
        product_id: l.product_id,
        description: l.description.trim(),
        quantity_milli: parseQuantityToMilli(l.quantityStr),
        unit_cost_minor: l.unit_cost_minor,
      }))
      .filter((l) => l.description && l.quantity_milli > 0);

    if (validItems.length === 0) {
      setError('Add at least one valid line item.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await createPurchaseBill({
        bill_number: billNumber,
        supplier_id: supplierId,
        purchase_date: purchaseDate,
        due_date: null,
        items: validItems,
        discount_minor: 0,
        tax_minor: 0,
        paid_minor: paidMinor,
        payment_account_id: paidMinor > 0 ? accountId : null,
        notes,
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
      title="Record Purchase Bill"
      subtitle="Logs supplier payable and optional immediate payment."
      maxWidthClass="max-w-2xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Bill #
            </label>
            <input
              type="text"
              required
              value={billNumber}
              onChange={(e) => setBillNumber(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Supplier
            </label>
            <select
              value={supplierId}
              onChange={(e) => setSupplierId(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {suppliers.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Date
            </label>
            <input
              type="date"
              required
              value={purchaseDate}
              onChange={(e) => setPurchaseDate(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-slate-700 dark:text-slate-300">Items</span>
            <button
              type="button"
              onClick={() =>
                setLines((prev) => [
                  ...prev,
                  {
                    key: crypto.randomUUID(),
                    product_id: null,
                    description: '',
                    quantityStr: '1',
                    unit_cost_minor: 0,
                  },
                ])
              }
              className="inline-flex items-center gap-1 text-xs font-medium text-indigo-600 hover:underline dark:text-indigo-400"
            >
              <Plus className="h-3 w-3" /> Add Row
            </button>
          </div>

          {lines.map((line, idx) => (
            <div key={line.key} className="grid grid-cols-12 items-center gap-2">
              <select
                value={line.product_id ?? ''}
                onChange={(e) => {
                  const prod = products.find((p) => String(p.id) === e.target.value);
                  setLines((prev) =>
                    prev.map((l, i) =>
                      i !== idx
                        ? l
                        : prod
                          ? {
                              ...l,
                              product_id: prod.id,
                              description: prod.name,
                              unit_cost_minor: prod.cost_price_minor,
                            }
                          : { ...l, product_id: null }
                    )
                  );
                }}
                className="col-span-3 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="">Custom...</option>
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>

              <input
                type="text"
                required
                value={line.description}
                onChange={(e) =>
                  setLines((prev) =>
                    prev.map((l, i) => (i === idx ? { ...l, description: e.target.value } : l))
                  )
                }
                placeholder="Description"
                className="col-span-4 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />

              <input
                type="text"
                inputMode="decimal"
                value={line.quantityStr}
                onChange={(e) => {
                  if (/^\d*(\.\d{0,3})?$/.test(e.target.value)) {
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, quantityStr: e.target.value } : l))
                    );
                  }
                }}
                className="col-span-2 rounded-lg border border-slate-200 bg-white px-2 py-1.5 text-right text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />

              <div className="col-span-2">
                <MoneyInput
                  valueMinor={line.unit_cost_minor}
                  onChangeMinor={(m) =>
                    setLines((prev) =>
                      prev.map((l, i) => (i === idx ? { ...l, unit_cost_minor: m } : l))
                    )
                  }
                  currencySymbol={settings?.currency_symbol ?? '$'}
                  decimals={settings?.currency_decimals ?? 2}
                />
              </div>

              <button
                type="button"
                onClick={() => lines.length > 1 && setLines((p) => p.filter((_, i) => i !== idx))}
                disabled={lines.length <= 1}
                className="col-span-1 flex justify-center text-slate-400 hover:text-rose-600 disabled:opacity-30"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 gap-3 border-t border-slate-200 pt-3 sm:grid-cols-3 dark:border-slate-800">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Paid Now (Optional)
            </label>
            <MoneyInput
              valueMinor={paidMinor}
              onChangeMinor={setPaidMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Paid From Account
            </label>
            <select
              value={accountId}
              onChange={(e) => setAccountId(Number(e.target.value))}
              disabled={paidMinor <= 0}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              {accounts.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col justify-end text-right">
            <span className="text-[11px] text-slate-500">Bill Total</span>
            <MoneyDisplay amountMinor={totalMinor} className="text-base font-semibold" />
          </div>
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
            {saving ? 'Saving...' : 'Save Purchase Bill'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
