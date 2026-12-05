import { useApp } from '../../context/AppContext';

interface MoneyDisplayProps {
  amountMinor: number;
  showSign?: boolean;
  colorize?: boolean;
  className?: string;
}

export function MoneyDisplay({
  amountMinor,
  showSign = false,
  colorize = false,
  className = '',
}: MoneyDisplayProps) {
  const { formatMoney } = useApp();

  let colorClass = '';
  if (colorize) {
    if (amountMinor > 0) colorClass = 'text-emerald-600 dark:text-emerald-400';
    else if (amountMinor < 0) colorClass = 'text-rose-600 dark:text-rose-400';
  }

  return (
    <span className={`tabular-nums font-medium ${colorClass} ${className}`}>
      {formatMoney(amountMinor, { showSign })}
    </span>
  );
}
