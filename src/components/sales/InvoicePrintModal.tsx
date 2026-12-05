import { useEffect, useState } from 'react';
import { Printer, X } from 'lucide-react';
import type { Client, Sale, SaleItem } from '../../types/models';
import { formatMilliQuantity, getSaleWithItems } from '../../lib/phase3Db';
import { useApp } from '../../context/AppContext';

interface InvoicePrintModalProps {
  saleId: number | null;
  onClose: () => void;
}

export function InvoicePrintModal({ saleId, onClose }: InvoicePrintModalProps) {
  const { settings, formatMoney } = useApp();
  const [data, setData] = useState<{
    sale: Sale;
    items: SaleItem[];
    client: Client | null;
  } | null>(null);

  useEffect(() => {
    if (!saleId) {
      setData(null);
      return;
    }
    void getSaleWithItems(saleId).then(setData);
  }, [saleId]);

  useEffect(() => {
    if (!saleId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [saleId, onClose]);

  if (!saleId || !data) return null;

  const { sale, items, client } = data;
  const balanceDue = Math.max(0, sale.total_minor - sale.paid_minor);

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center overflow-y-auto bg-slate-950/60 p-6 backdrop-blur-[2px] print:static print:bg-white print:p-0">
      <div className="mb-4 flex w-full max-w-[210mm] items-center justify-between rounded-xl bg-white px-4 py-3 shadow-lg dark:bg-slate-900 print:hidden">
        <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
          A4 Invoice Preview — {sale.invoice_number}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900"
          >
            <Printer className="h-3.5 w-3.5" />
            Print / Save PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* A4 Sheet */}
      <div className="print-invoice-sheet w-full max-w-[210mm] rounded-xl bg-white p-10 text-slate-900 shadow-2xl print:max-w-none print:rounded-none print:p-0 print:shadow-none">
        <div className="flex items-start justify-between border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-slate-900">
              {settings?.business_name || 'Leger Business'}
            </h1>
            {settings?.business_address && (
              <p className="mt-1 text-xs text-slate-600">{settings.business_address}</p>
            )}
            {(settings?.business_phone || settings?.business_email) && (
              <p className="mt-0.5 text-xs text-slate-600">
                {[settings.business_phone, settings.business_email].filter(Boolean).join(' · ')}
              </p>
            )}
          </div>

          <div className="text-right">
            <div className="text-xs font-semibold tracking-wider text-slate-400 uppercase">
              Invoice
            </div>
            <div className="mt-1 text-lg font-bold tabular-nums text-slate-900">
              {sale.invoice_number}
            </div>
            <div className="mt-1 text-xs text-slate-600">Date: {sale.sale_date}</div>
            {sale.due_date && (
              <div className="text-xs text-slate-600">Due: {sale.due_date}</div>
            )}
          </div>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-6 text-xs">
          <div>
            <div className="font-semibold tracking-wider text-slate-400 uppercase">Bill To</div>
            <div className="mt-1.5 font-semibold text-slate-900">
              {client?.name || sale.client_name || 'Walk-in Customer'}
            </div>
            {client?.company_name && <div className="text-slate-600">{client.company_name}</div>}
            {client?.address && <div className="text-slate-600">{client.address}</div>}
            {client?.phone && <div className="text-slate-600">{client.phone}</div>}
          </div>
          <div className="text-right">
            <div className="font-semibold tracking-wider text-slate-400 uppercase">Status</div>
            <div className="mt-1.5 inline-block rounded bg-slate-100 px-2.5 py-0.5 font-semibold uppercase text-slate-800">
              {sale.status}
            </div>
          </div>
        </div>

        <table className="mt-8 w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b-2 border-slate-900 text-slate-600">
              <th className="py-2 font-semibold">Description</th>
              <th className="py-2 text-right font-semibold">Qty</th>
              <th className="py-2 text-right font-semibold">Unit Price</th>
              <th className="py-2 text-right font-semibold">Tax</th>
              <th className="py-2 text-right font-semibold">Total</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200">
            {items.map((item) => (
              <tr key={item.id}>
                <td className="py-2.5 text-slate-900">{item.description}</td>
                <td className="py-2.5 text-right tabular-nums text-slate-700">
                  {formatMilliQuantity(item.quantity_milli)}
                </td>
                <td className="py-2.5 text-right tabular-nums text-slate-700">
                  {formatMoney(item.unit_price_minor)}
                </td>
                <td className="py-2.5 text-right tabular-nums text-slate-700">
                  {formatMoney(item.tax_minor)}
                </td>
                <td className="py-2.5 text-right font-medium tabular-nums text-slate-900">
                  {formatMoney(item.line_total_minor)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="mt-8 flex justify-end">
          <div className="w-64 space-y-2 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Subtotal</span>
              <span className="tabular-nums">{formatMoney(sale.subtotal_minor)}</span>
            </div>
            {sale.discount_minor > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Discount</span>
                <span className="tabular-nums">-{formatMoney(sale.discount_minor)}</span>
              </div>
            )}
            {sale.tax_minor > 0 && (
              <div className="flex justify-between text-slate-600">
                <span>Tax</span>
                <span className="tabular-nums">{formatMoney(sale.tax_minor)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-900 pt-2 text-sm font-bold text-slate-900">
              <span>Total</span>
              <span className="tabular-nums">{formatMoney(sale.total_minor)}</span>
            </div>
            <div className="flex justify-between text-slate-600">
              <span>Amount Paid</span>
              <span className="tabular-nums">{formatMoney(sale.paid_minor)}</span>
            </div>
            <div className="flex justify-between border-t border-slate-200 pt-2 font-semibold text-slate-900">
              <span>Balance Due</span>
              <span className="tabular-nums">{formatMoney(balanceDue)}</span>
            </div>
          </div>
        </div>

        {sale.notes && (
          <div className="mt-8 border-t border-slate-200 pt-4 text-xs text-slate-600">
            <span className="font-semibold text-slate-800">Notes: </span>
            {sale.notes}
          </div>
        )}
      </div>
    </div>
  );
}
