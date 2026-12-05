import { useCallback, useEffect, useState } from 'react';
import { Edit2, Plus, Search, Trash2 } from 'lucide-react';
import type { Product } from '../types/models';
import { formatMilliQuantity, listProducts, softDeleteProduct } from '../lib/phase3Db';
import { useDebounce } from '../hooks/useDebounce';
import { MoneyDisplay } from '../components/ui/MoneyDisplay';
import { ProductModal } from '../components/products/ProductModal';

export function ProductsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const debouncedSearch = useDebounce(search, 200);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);

  const loadProducts = useCallback(async () => {
    setLoading(true);
    try {
      const rows = await listProducts(debouncedSearch);
      setProducts(rows);
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch]);

  useEffect(() => {
    void loadProducts();
  }, [loadProducts]);

  return (
    <div className="mx-auto max-w-7xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-slate-900 dark:text-slate-100">
            Products & Services
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reusable catalog with cost & selling prices for gross profit tracking.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setEditingProduct(null);
            setModalOpen(true);
          }}
          className="btn-accent inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          Add Item
        </button>
      </div>

      <div className="flex items-center justify-between rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-800 dark:bg-slate-900">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute top-2.5 left-3 h-3.5 w-3.5 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, SKU, or description..."
            className="w-full rounded-lg border border-slate-200 bg-white py-1.5 pr-3 pl-8 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
        </div>
        <span className="text-xs text-slate-500 dark:text-slate-400">
          {products.length} item{products.length === 1 ? '' : 's'}
        </span>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        {loading ? (
          <div className="py-12 text-center text-xs text-slate-400">Loading catalog...</div>
        ) : products.length === 0 ? (
          <div className="px-5 py-12 text-center text-xs text-slate-500 dark:text-slate-400">
            No products or services yet. Add items to speed up invoicing.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/70 text-slate-500 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-400">
                  <th className="px-5 py-2.5 font-medium">Item</th>
                  <th className="px-5 py-2.5 font-medium">SKU</th>
                  <th className="px-5 py-2.5 font-medium">Specs (Gauge / Thickness / Weight)</th>
                  <th className="px-5 py-2.5 font-medium">Type</th>
                  <th className="px-5 py-2.5 text-right font-medium">Cost</th>
                  <th className="px-5 py-2.5 text-right font-medium">Selling Price</th>
                  <th className="px-5 py-2.5 text-right font-medium">Unit Profit</th>
                  <th className="px-5 py-2.5 text-right font-medium">Tax</th>
                  <th className="px-5 py-2.5 text-right font-medium">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {products.map((p) => {
                  const unitProfit = p.selling_price_minor - p.cost_price_minor;
                  return (
                    <tr key={p.id} className="hover:bg-slate-50/70 dark:hover:bg-slate-800/30">
                      <td className="px-5 py-2.5">
                        <div className="font-medium text-slate-900 dark:text-slate-100">
                          {p.name}
                        </div>
                        {p.description && (
                          <div className="max-w-xs truncate text-[11px] text-slate-500 dark:text-slate-400">
                            {p.description}
                          </div>
                        )}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {p.sku || '—'}
                      </td>
                      <td className="px-5 py-2.5 text-slate-600 dark:text-slate-300">
                        {[
                          p.gauge,
                          p.thickness_mm,
                          p.weight_milli > 0
                            ? `${formatMilliQuantity(p.weight_milli)} ${p.weight_unit}`
                            : '',
                        ]
                          .filter(Boolean)
                          .join(' · ') || '—'}
                      </td>
                      <td className="px-5 py-2.5">
                        <span className="rounded bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                          {p.is_service === 1 ? 'Service' : 'Product'} · {p.unit}
                        </span>
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={p.cost_price_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap font-semibold">
                        <MoneyDisplay amountMinor={p.selling_price_minor} />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <MoneyDisplay amountMinor={unitProfit} colorize />
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap tabular-nums text-slate-500 dark:text-slate-400">
                        {(p.tax_rate_bps / 100).toFixed(2)}%
                      </td>
                      <td className="px-5 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingProduct(p);
                              setModalOpen(true);
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 dark:hover:bg-slate-800"
                            title="Edit item"
                          >
                            <Edit2 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              await softDeleteProduct(p.id);
                              void loadProducts();
                            }}
                            className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                            title="Archive item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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

      <ProductModal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        product={editingProduct}
        onSaved={() => void loadProducts()}
      />
    </div>
  );
}
