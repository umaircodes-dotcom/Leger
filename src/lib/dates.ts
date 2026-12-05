/**
 * Returns local calendar date in YYYY-MM-DD format.
 */
export function getLocalDateString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Returns the first day (YYYY-MM-DD) of the current month.
 */
export function getMonthStartString(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  return `${year}-${month}-01`;
}

/**
 * Returns a date N days ago in YYYY-MM-DD format.
 */
export function getDaysAgoString(days: number, from: Date = new Date()): string {
  const copy = new Date(from);
  copy.setDate(copy.getDate() - days);
  return getLocalDateString(copy);
}

/**
 * Formats YYYY-MM-DD into a compact display label (e.g., "Dec 04").
 */
export function formatShortDate(isoDate: string): string {
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]);
  const month = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  const dt = new Date(year, month, day);
  return dt.toLocaleDateString(undefined, { month: 'short', day: '2-digit' });
}
