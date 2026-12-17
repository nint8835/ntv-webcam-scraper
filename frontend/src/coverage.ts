export const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export const pad = (n: number) => String(n).padStart(2, '0');
export const number = (n: number) => n.toLocaleString('en-CA');
export function dateLabel(date: string) {
  return new Date(date).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    timeZone: 'America/St_Johns',
  });
}
export function percent(value: number | undefined) {
  if (value === undefined) return 'Outside recorded range';
  if (value > 0 && value < 0.1) return '<0.1%';
  if (value > 99.9 && value < 100) return '>99.9%';
  return Number(value.toFixed(1)) + '%';
}
export function shade(value: number | undefined) {
  if (value === undefined)
    return 'bg-[repeating-linear-gradient(135deg,var(--color-slate-800)_0_3px,var(--color-slate-700)_3px_4px)]';
  if (value === 0) return 'bg-orange-400';
  if (value <= 25) return 'bg-sky-900';
  if (value <= 50) return 'bg-sky-700';
  if (value <= 75) return 'bg-sky-600';
  if (value < 100) return 'bg-sky-400';
  return 'bg-sky-300';
}
