import type { Settings } from '../types/models';

export interface CurrencyPreset {
  code: string;
  symbol: string;
  name: string;
  decimals: number;
  symbolPosition: 'before' | 'after';
}

export const CURRENCY_PRESETS: CurrencyPreset[] = [
  { code: 'PKR', symbol: 'Rs.', name: 'Pakistani Rupee', decimals: 2, symbolPosition: 'before' },
  { code: 'USD', symbol: '$', name: 'US Dollar', decimals: 2, symbolPosition: 'before' },
  { code: 'EUR', symbol: '€', name: 'Euro', decimals: 2, symbolPosition: 'before' },
  { code: 'GBP', symbol: '£', name: 'British Pound', decimals: 2, symbolPosition: 'before' },
  { code: 'AED', symbol: 'AED', name: 'UAE Dirham', decimals: 2, symbolPosition: 'before' },
  { code: 'SAR', symbol: 'SAR', name: 'Saudi Riyal', decimals: 2, symbolPosition: 'before' },
  { code: 'INR', symbol: '₹', name: 'Indian Rupee', decimals: 2, symbolPosition: 'before' },
  { code: 'CAD', symbol: 'CA$', name: 'Canadian Dollar', decimals: 2, symbolPosition: 'before' },
];

export type CurrencyFormatConfig = Pick<
  Settings,
  'currency_symbol' | 'currency_decimals' | 'symbol_position' | 'thousand_separator' | 'decimal_separator'
>;

export const DEFAULT_CURRENCY_CONFIG: CurrencyFormatConfig = {
  currency_symbol: '$',
  currency_decimals: 2,
  symbol_position: 'before',
  thousand_separator: ',',
  decimal_separator: '.',
};

/**
 * Formats an integer minor-unit amount (e.g., 15050 -> "$150.50") without floating-point math.
 */
export function formatMinorCurrency(
  amountMinor: number,
  config: CurrencyFormatConfig = DEFAULT_CURRENCY_CONFIG,
  options?: { showSign?: boolean }
): string {
  const safeInt = Math.trunc(Number.isFinite(amountMinor) ? amountMinor : 0);
  const isNegative = safeInt < 0;
  const absInt = Math.abs(safeInt);
  const decimals = Math.max(0, Math.min(3, config.currency_decimals));

  const factor = Math.pow(10, decimals);
  const wholePart = Math.floor(absInt / factor);
  const fracPart = absInt % factor;

  const wholeStr = wholePart
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, config.thousand_separator || ',');

  const formattedNumber =
    decimals > 0
      ? `${wholeStr}${config.decimal_separator || '.'}${fracPart.toString().padStart(decimals, '0')}`
      : wholeStr;

  const withSymbol =
    config.symbol_position === 'after'
      ? `${formattedNumber} ${config.currency_symbol}`
      : `${config.currency_symbol}${formattedNumber}`;

  if (isNegative) {
    return `-${withSymbol}`;
  }
  if (options?.showSign && safeInt > 0) {
    return `+${withSymbol}`;
  }
  return withSymbol;
}

/**
 * Parses a decimal string (e.g. "1,250.50") into integer minor units (e.g. 125050)
 * using pure string digit manipulation — zero floating-point arithmetic.
 */
export function parseDecimalToMinor(rawInput: string, decimals = 2): number {
  const cleaned = rawInput.trim().replace(/,/g, '');
  if (!cleaned) return 0;

  const isNegative = cleaned.startsWith('-');
  const unsigned = isNegative ? cleaned.slice(1) : cleaned;
  const match = unsigned.match(/^(\d*)(?:\.(\d*))?$/);
  if (!match) return 0;

  const wholeDigits = match[1] || '0';
  const fracDigits = (match[2] || '').slice(0, decimals).padEnd(decimals, '0');
  const combined = `${wholeDigits}${fracDigits}`;
  const parsed = Number.parseInt(combined, 10);

  if (!Number.isSafeInteger(parsed)) return 0;
  return isNegative ? -parsed : parsed;
}

/**
 * Converts integer minor units to an editable decimal string (e.g., 15050 -> "150.50").
 */
export function minorToDecimalString(amountMinor: number, decimals = 2): string {
  const safeInt = Math.trunc(Number.isFinite(amountMinor) ? amountMinor : 0);
  if (decimals <= 0) return String(safeInt);

  const isNegative = safeInt < 0;
  const absInt = Math.abs(safeInt);
  const factor = Math.pow(10, decimals);
  const whole = Math.floor(absInt / factor);
  const frac = (absInt % factor).toString().padStart(decimals, '0');
  return `${isNegative ? '-' : ''}${whole}.${frac}`;
}
