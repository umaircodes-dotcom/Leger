import { Layers } from 'lucide-react';

interface PlaceholderPageProps {
  title: string;
  phase: string;
  description: string;
}

export function PlaceholderPage({ title, phase, description }: PlaceholderPageProps) {
  return (
    <div className="mx-auto flex max-w-2xl flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white px-6 py-16 text-center dark:border-slate-700 dark:bg-slate-900">
      <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        <Layers className="h-5 w-5" />
      </div>
      <span className="mt-4 rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
        {phase}
      </span>
      <h1 className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
        {title}
      </h1>
      <p className="mt-1 max-w-md text-xs text-slate-500 dark:text-slate-400">
        {description}
      </p>
    </div>
  );
}
