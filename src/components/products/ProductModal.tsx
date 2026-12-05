import React, { useEffect, useState } from 'react';
import { Modal } from '../ui/Modal';
import { MoneyInput } from '../ui/MoneyInput';
import type { Product } from '../../types/models';
import {
  createProduct,
  formatMilliQuantity,
  parseQuantityToMilli,
  updateProduct,
} from '../../lib/phase3Db';
import { useApp } from '../../context/AppContext';

interface ProductModalProps {
  open: boolean;
  onClose: () => void;
  product?: Product | null;
  onSaved: () => void;
}

export function ProductModal({ open, onClose, product, onSaved }: ProductModalProps) {
  const { settings } = useApp();
  const [sku, setSku] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [unit, setUnit] = useState('pcs');
  const [costMinor, setCostMinor] = useState(0);
  const [sellingMinor, setSellingMinor] = useState(0);
  const [taxPercentStr, setTaxPercentStr] = useState('0');
  const [gauge, setGauge] = useState('');
  const [thicknessMm, setThicknessMm] = useState('');
  const [weightStr, setWeightStr] = useState('');
  const [weightUnit, setWeightUnit] = useState('kg');
  const [isService, setIsService] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    if (product) {
      setSku(product.sku);
      setName(product.name);
      setDescription(product.description);
      setUnit(product.unit);
      setCostMinor(product.cost_price_minor);
      setSellingMinor(product.selling_price_minor);
      setTaxPercentStr(String(product.tax_rate_bps / 100));
      setGauge(product.gauge || '');
      setThicknessMm(product.thickness_mm || '');
      setWeightStr(product.weight_milli > 0 ? formatMilliQuantity(product.weight_milli) : '');
      setWeightUnit(product.weight_unit || 'kg');
      setIsService(product.is_service === 1);
    } else {
      setSku('');
      setName('');
      setDescription('');
      setUnit('pcs');
      setCostMinor(0);
      setSellingMinor(0);
      setTaxPercentStr('0');
      setGauge('');
      setThicknessMm('');
      setWeightStr('');
      setWeightUnit('kg');
      setIsService(false);
    }
    setError(null);
  }, [open, product]);

  const parseTaxToBps = (raw: string): number => {
    const cleaned = raw.trim();
    if (!cleaned) return 0;
    const match = cleaned.match(/^(\d*)(?:\.(\d*))?$/);
    if (!match) return 0;
    const whole = match[1] || '0';
    const frac = (match[2] || '').slice(0, 2).padEnd(2, '0');
    return Number.parseInt(`${whole}${frac}`, 10) || 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Product or service name is required.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const taxBps = parseTaxToBps(taxPercentStr);
      const weightMilli = parseQuantityToMilli(weightStr);
      if (product) {
        await updateProduct(product.id, {
          sku,
          name,
          description,
          unit,
          cost_price_minor: costMinor,
          selling_price_minor: sellingMinor,
          tax_rate_bps: taxBps,
          gauge,
          thickness_mm: thicknessMm,
          weight_milli: weightMilli,
          weight_unit: weightUnit,
          is_service: isService,
        });
      } else {
        await createProduct({
          sku,
          name,
          description,
          unit,
          cost_price_minor: costMinor,
          selling_price_minor: sellingMinor,
          tax_rate_bps: taxBps,
          gauge,
          thickness_mm: thicknessMm,
          weight_milli: weightMilli,
          weight_unit: weightUnit,
          is_service: isService,
        });
      }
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
      title={product ? 'Edit Product / Service' : 'Add Product / Service'}
      subtitle="Cost and selling prices are stored in integer minor units for exact gross profit."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="sm:col-span-2">
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Name
            </label>
            <input
              type="text"
              autoFocus
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Web Design Package or USB-C Cable"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              SKU / Code
            </label>
            <input
              type="text"
              value={sku}
              onChange={(e) => setSku(e.target.value)}
              placeholder="SKU-001"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Cost Price (For Gross Profit)
            </label>
            <MoneyInput
              valueMinor={costMinor}
              onChangeMinor={setCostMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Selling Price
            </label>
            <MoneyInput
              valueMinor={sellingMinor}
              onChangeMinor={setSellingMinor}
              currencySymbol={settings?.currency_symbol ?? '$'}
              decimals={settings?.currency_decimals ?? 2}
              required
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Unit
            </label>
            <input
              type="text"
              value={unit}
              onChange={(e) => setUnit(e.target.value)}
              placeholder="pcs, hrs, kg, box"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Default Tax (%)
            </label>
            <input
              type="text"
              inputMode="decimal"
              value={taxPercentStr}
              onChange={(e) => {
                if (/^\d*(\.\d{0,2})?$/.test(e.target.value)) {
                  setTaxPercentStr(e.target.value);
                }
              }}
              placeholder="0"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-right text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Gauge
            </label>
            <input
              type="text"
              value={gauge}
              onChange={(e) => setGauge(e.target.value)}
              placeholder="e.g. 16G, 18G, 20G"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Thickness (in 1000mm)
            </label>
            <input
              type="text"
              value={thicknessMm}
              onChange={(e) => setThicknessMm(e.target.value)}
              placeholder="e.g. 1.2mm × 1000mm"
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
              Weight
            </label>
            <div className="flex items-center gap-1.5">
              <input
                type="text"
                inputMode="decimal"
                value={weightStr}
                onChange={(e) => {
                  if (/^\d*(\.\d{0,3})?$/.test(e.target.value)) {
                    setWeightStr(e.target.value);
                  }
                }}
                placeholder="0.00"
                className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-right text-sm tabular-nums text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
              <select
                value={weightUnit}
                onChange={(e) => setWeightUnit(e.target.value)}
                className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="kg">kg</option>
                <option value="g">g</option>
                <option value="lbs">lbs</option>
                <option value="ton">ton</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
            Description (Optional)
          </label>
          <input
            type="text"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>

        <label className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300">
          <input
            type="checkbox"
            checked={isService}
            onChange={(e) => setIsService(e.target.checked)}
            className="rounded border-slate-300"
          />
          This is a service (non-physical item)
        </label>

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
            {saving ? 'Saving...' : product ? 'Save Changes' : 'Create Item'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
