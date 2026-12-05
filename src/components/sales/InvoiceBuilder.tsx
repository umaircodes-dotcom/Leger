import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Plus, Trash2 } from 'lucide-react';
import type { Account, Client, Product } from '../../types/models';
import {
  computeSaleLineAmounts,
  createSale,
  getNextInvoiceNumber,
  parseQuantityToMilli,
} from '../../lib/phase3Db';
import { getLocalDateString } from '../../lib/dates';
import { MoneyInput } from '../ui/MoneyInput';
import { MoneyDisplay } from '../ui/MoneyDisplay';
import { useApp } from '../../context/AppContext';

interface InvoiceLineDraft {
  key: string;
  product_id: number | null;
  description: string;
  quantityStr: string;
  unit_cost_minor: number;
  unit_price_minor: number;
  discount_minor: number;
  tax_rate_bps: number;
}

interface InvoiceBuilderProps {
  clients: Client[];
  products: Product[];
  accounts: Account[];
  onCancel: () => void;
  onCreated: (saleId: number) => void;
}

export function InvoiceBuilder({
  clients,
  products,
  accounts,
  onCancel,
  onCreated,
}: InvoiceBuilderProps) {
  const { settings, triggerRefresh } = useApp();
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [clientId, setClientId] = useState<string>('');
  const [saleDate, setSaleDate] = useState(getLocalDateString());
  const [dueDate, setDueDate] = useState('');
  const [invoiceDiscountMinor, setInvoiceDiscountMinor] = useState(0);
  const [paidMinor, setPaidMinor] = useState(0);
  const [paymentAccountId, setPaymentAccountId] = useState<number>(accounts[0]?.id ?? 0);
  const [notes, setNotes] = useState('');
  const [lines, setLines] = useState<InvoiceLineDraft[]>([
    {
      key: crypto.randomUUID(),
      product_id: null,
      description: '',
      quantityStr: '1',
      unit_cost_minor: 0,
      unit_price_minor: 0,
      discount_minor: 0,
      tax_rate_bps: 0,
    },
  ]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    void getNextInvoiceNumber().then(setInvoiceNumber);
  }, []);

  useEffect(() => {
    if (accounts.length > 0 && !accounts.some((a) => a.id === paymentAccountId)) {
      setPaymentAccountId(accounts[0].id);
    }
  }, [accounts, paymentAccountId]);

  const totals = useMemo(() => {
    let subtotalMinor = 0;
    let taxMinor = 0;

    const lineCalcs = lines.map((line) => {
      const qtyMilli = parseQuantityToMilli(line.quantityStr);
      const calc = computeSaleLineAmounts({
        quantity_milli: qtyMilli,
        unit_cost_minor: line.unit_cost_minor,
        unit_price_minor: line.unit_price_minor,
        discount_minor: line.discount_minor,
        tax_rate_bps: line.tax_rate_bps,
      });
      subtotalMinor += calc.netBeforeTax;
      taxMinor += calc.taxMinor;
      return calc;
    });

    const grandTotalMinor = Math.max(0, subtotalMinor - invoiceDiscountMinor + taxMinor);
    return { subtotalMinor, taxMinor, grandTotalMinor, lineCalcs };
  }, [lines, invoiceDiscountMinor]);

  const handleSelectProduct = (index: number, productIdStr: string) => {
    const prod = products.find((p) => String(p.id) === productIdStr);
    setLines((prev) =>
      prev.map((l, i) => {
        if (i !== index) return l;
        if (!prod) return { ...l, product_id: null };
        return {
          ...l,
          product_id: prod.id,
          description: prod.name,
          unit_cost_minor: prod.cost_price_minor,
          unit_price_minor: prod.selling_price_minor,
          tax_rate_bps: prod.tax_rate_bps,
        };
      })
    );
  };

  const addLine = () => {
    setLines((prev) => [
      ...prev,
      {
        key: crypto.randomUUID(),
        product_id: null,
        description: '',
        quantityStr: '1',
        unit_cost_minor: 0,
        unit_price_minor: 0,
        discount_minor: 0,
        tax_rate_bps: 0,
      },
    ]);
  };

  const removeLine = (index: number) => {
    if (lines.length <= 1) return;
    setLines((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validItems = lines
      .map((l) => ({
        product_id: l.product_id,
        description: l.description.trim(),
        quantity_milli: parseQuantityToMilli(l.quantityStr),
        unit_cost_minor: l.unit_cost_minor,
        unit_price_minor: l.unit_price_minor,
        discount_minor: l.discount_minor,
        tax_rate_bps: l.tax_rate_bps,
      }))
      .filter((l) => l.description && l.quantity_milli > 0);

    if (validItems.length === 0) {
      setError('Add at least one valid line item with a description and quantity.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const saleId = await createSale({
        invoice_number: invoiceNumber,
        client_id: clientId ? Number(clientId) : null,
        sale_date: saleDate,
        due_date: dueDate || null,
        invoice_discount_minor: invoiceDiscountMinor,
        paid_minor: paidMinor,
        payment_account_id: paidMinor > 0 ? paymentAccountId : null,
        notes,
        items: validItems,
      });
      triggerRefresh();
      onCreated(saleId);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="mx-auto max-w-6xl space-y-6">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
          <div>
            <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
              New Sales Invoice
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Itemized billing with automatic ledger & receivable updates.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="rounded-lg bg-slate-900 px-5 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            {saving ? 'Saving...' : 'Save Invoice'}
          </button>
        </div>
      </div>

      {/* Header fields */}
      <div className="grid grid-cols-1 gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Invoice #
          </label>
          <input
            type="text"
            required
            value={invoiceNumber}
            onChange={(e) => setInvoiceNumber(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Client
          </label>
          <select
            value={clientId}
            onChange={(e) => setClientId(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          >
            <option value="">Walk-in Customer</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Invoice Date
          </label>
          <input
            type="date"
            required
            value={saleDate}
            onChange={(e) => setSaleDate(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Due Date (Optional)
          </label>
          <input
            type="date"
            value={dueDate}
            onChange={(e) => setDueDate(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
      </div>

      {/* Line items */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">Line Items</h2>
          <button
            type="button"
            onClick={addLine}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Line
          </button>
        </div>

        <div className="space-y-3">
          {lines.map((line, idx) => {
            const calc = totals.lineCalcs[idx];
            return (
              <div
                key={line.key}
                className="grid grid-cols-1 items-end gap-2.5 rounded-lg border border-slate-100 bg-slate-50/50 p-3 md:grid-cols-12 dark:border-slate-800 dark:bg-slate-800/30"
              >
                <div className="md:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Catalog Item</label>
                  <select
                    value={line.product_id ?? ''}
                    onChange={(e) => handleSelectProduct(idx, e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  >
                    <option value="">Custom item...</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-3">
                  <label className="mb-1 block text-[11px] text-slate-500">Description</label>
                  <input
                    type="text"
                    required
                    value={line.description}
                    onChange={(e) =>
                      setLines((prev) =>
                        prev.map((l, i) =>
                          i === idx ? { ...l, description: e.target.value } : l
                        )
                      )
                    }
                    placeholder="Item description"
                    className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-1">
                  <label className="mb-1 block text-[11px] text-slate-500">Qty</label>
                  <input
                    type="text"
                    inputMode="decimal"
                    value={line.quantityStr}
                    onChange={(e) => {
                      if (/^\d*(\.\d{0,3})?$/.test(e.target.value)) {
                        setLines((prev) =>
                          prev.map((l, i) =>
                            i === idx ? { ...l, quantityStr: e.target.value } : l
                          )
                        );
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 bg-white px-2 py-2 text-right text-xs tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="mb-1 block text-[11px] text-slate-500">Unit Price</label>
                  <MoneyInput
                    valueMinor={line.unit_price_minor}
                    onChangeMinor={(m) =>
                      setLines((prev) =>
                        prev.map((l, i) => (i === idx ? { ...l, unit_price_minor: m } : l))
                      )
                    }
                    currencySymbol={settings?.currency_symbol ?? '$'}
                    decimals={settings?.currency_decimals ?? 2}
                  />
                </div>

                <div className="md:col-span-2 text-right">
                  <div className="mb-1 text-[11px] text-slate-500">Line Total</div>
                  <div className="py-2 text-xs font-semibold text-slate-900 dark:text-slate-100">
                    <MoneyDisplay amountMinor={calc?.lineTotalMinor ?? 0} />
                  </div>
                </div>

                <div className="flex justify-end md:col-span-1">
                  <button
                    type="button"
                    onClick={() => removeLine(idx)}
                    disabled={lines.length <= 1}
                    className="rounded-lg p-2 text-slate-400 hover:bg-rose-50 hover:text-rose-600 disabled:opacity-30 dark:hover:bg-rose-950/40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Totals & Payment */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Payment & Notes
          </h3>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                  Amount Paid Now
                </label>
                <button
                  type="button"
                  onClick={() => setPaidMinor(totals.grandTotalMinor)}
                  className="text-[11px] font-medium text-indigo-600 hover:underline dark:text-indigo-400"
                >
                  Full Paid
                </button>
              </div>
              <MoneyInput
                valueMinor={paidMinor}
                onChangeMinor={setPaidMinor}
                currencySymbol={settings?.currency_symbol ?? '$'}
                decimals={settings?.currency_decimals ?? 2}
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
                Deposit Account
              </label>
              <select
                value={paymentAccountId}
                onChange={(e) => setPaymentAccountId(Number(e.target.value))}
                disabled={paidMinor <= 0}
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Invoice Notes (Optional)
            </label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Payment terms or delivery notes..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="space-y-2.5 text-xs">
            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Subtotal</span>
              <MoneyDisplay amountMinor={totals.subtotalMinor} />
            </div>

            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Invoice Discount</span>
              <div className="w-36">
                <MoneyInput
                  valueMinor={invoiceDiscountMinor}
                  onChangeMinor={setInvoiceDiscountMinor}
                  currencySymbol={settings?.currency_symbol ?? '$'}
                  decimals={settings?.currency_decimals ?? 2}
                />
              </div>
            </div>

            <div className="flex items-center justify-between text-slate-600 dark:text-slate-300">
              <span>Tax</span>
              <MoneyDisplay amountMinor={totals.taxMinor} />
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-base font-semibold text-slate-900 dark:border-slate-800 dark:text-slate-100">
              <span>Total</span>
              <MoneyDisplay amountMinor={totals.grandTotalMinor} />
            </div>

            <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
              <span>Balance Due</span>
              <MoneyDisplay
                amountMinor={Math.max(0, totals.grandTotalMinor - paidMinor)}
                className="font-semibold text-amber-600 dark:text-amber-400"
              />
            </div>
          </div>

          {error && (
            <div className="mt-4 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
              {error}
            </div>
          )}
        </div>
      </div>
    </form>
  );
}
