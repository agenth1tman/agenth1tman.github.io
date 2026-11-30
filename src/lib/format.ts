const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-11" → "Nov 2026", "2020" → "2020". */
export function formatMonth(value?: string) {
  if (!value) return '';
  if (value === 'present') return 'Present';
  const [y, m] = value.split('-');
  return m ? `${MONTHS[Number(m) - 1]} ${y}` : y;
}

/** "Nov 2026 – Present", "2020 – 2022", "Jul 2026". Empty when undated. */
export function formatRange(start?: string, end?: string) {
  if (!start) return '';
  return end ? `${formatMonth(start)} – ${formatMonth(end)}` : formatMonth(start);
}

export function pad(n: number, width = 2) {
  return String(n).padStart(width, '0');
}

export function formatNumber(n: number) {
  return n.toLocaleString('en-GB');
}
