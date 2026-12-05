import React, { useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { Modal } from '../ui/Modal';
import type { Category } from '../../types/models';
import { createCategory, softDeleteCategory } from '../../lib/phase2Db';

interface CategoryManagerModalProps {
  open: boolean;
  onClose: () => void;
  categories: Category[];
  onUpdated: () => void;
}

const PRESET_COLORS = [
  '#ef4444',
  '#f97316',
  '#eab308',
  '#10b981',
  '#06b6d4',
  '#3b82f6',
  '#8b5cf6',
  '#ec4899',
  '#64748b',
];

export function CategoryManagerModal({
  open,
  onClose,
  categories,
  onUpdated,
}: CategoryManagerModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState('#3b82f6');
  const [saving, setSaving] = useState(false);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      await createCategory({ name, type: 'expense', color });
      setName('');
      onUpdated();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await softDeleteCategory(id);
    onUpdated();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Expense Categories"
      subtitle="Add custom expense categories for reporting and filtering."
    >
      <div className="space-y-4">
        <form onSubmit={handleAdd} className="flex items-center gap-2">
          <input
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="New category name..."
            className="flex-1 rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
          />
          <select
            value={color}
            onChange={(e) => setColor(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-2 py-2 text-xs text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
            aria-label="Category color"
          >
            {PRESET_COLORS.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
          <button
            type="submit"
            disabled={saving || !name.trim()}
            className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 dark:bg-slate-100 dark:text-slate-900"
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </button>
        </form>

        <div className="max-h-64 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
          {categories.map((cat) => (
            <div key={cat.id} className="flex items-center justify-between px-3.5 py-2.5 text-xs">
              <div className="flex items-center gap-2.5">
                <span
                  className="h-2.5 w-2.5 rounded-full"
                  style={{ backgroundColor: cat.color }}
                />
                <span className="font-medium text-slate-800 dark:text-slate-200">
                  {cat.name}
                </span>
                {cat.is_system === 1 && (
                  <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                    System
                  </span>
                )}
              </div>
              {cat.is_system === 0 && (
                <button
                  type="button"
                  onClick={() => void handleDelete(cat.id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40"
                  title="Archive category"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>
    </Modal>
  );
}
