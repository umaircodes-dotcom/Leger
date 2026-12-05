import React, { useEffect, useState } from 'react';
import { minorToDecimalString, parseDecimalToMinor } from '../../lib/currency';

interface MoneyInputProps {
  valueMinor: number;
  onChangeMinor: (minor: number) => void;
  decimals?: number;
  currencySymbol?: string;
  placeholder?: string;
  id?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export function MoneyInput({
  valueMinor,
  onChangeMinor,
  decimals = 2,
  currencySymbol = '$',
  placeholder = '0.00',
  id,
  required,
  disabled,
  className = '',
}: MoneyInputProps) {
  const [text, setText] = useState(() =>
    valueMinor === 0 ? '' : minorToDecimalString(valueMinor, decimals)
  );
  const [isFocused, setIsFocused] = useState(false);

  useEffect(() => {
    if (!isFocused) {
      setText(valueMinor === 0 ? '' : minorToDecimalString(valueMinor, decimals));
    }
  }, [valueMinor, decimals, isFocused]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    // Allow digits, optional leading minus, and one decimal point
    if (!/^-?\d*(\.\d*)?$/.test(raw)) return;
    setText(raw);
    onChangeMinor(parseDecimalToMinor(raw, decimals));
  };

  const handleBlur = () => {
    setIsFocused(false);
    if (valueMinor === 0) {
      setText('');
    } else {
      setText(minorToDecimalString(valueMinor, decimals));
    }
  };

  return (
    <div className={`relative flex items-center ${className}`}>
      <span className="pointer-events-none absolute left-3 text-sm font-medium text-slate-500 dark:text-slate-400">
        {currencySymbol}
      </span>
      <input
        id={id}
        type="text"
        inputMode="decimal"
        value={text}
        onChange={handleChange}
        onFocus={() => setIsFocused(true)}
        onBlur={handleBlur}
        placeholder={placeholder}
        required={required}
        disabled={disabled}
        className="w-full rounded-lg border border-slate-200 bg-white py-2 pr-3 pl-10 text-right text-sm tabular-nums text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:focus:border-slate-400"
      />
    </div>
  );
}
