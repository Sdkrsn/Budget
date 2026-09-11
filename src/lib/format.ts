const inrFormatter = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export function formatINR(value: number): string {
  return `₹${inrFormatter.format(Math.round(value))}`;
}

export function formatSigned(amount: number, sign: 1 | -1): string {
  const prefix = sign === 1 ? '+' : '−';
  return `${prefix}${formatINR(amount)}`;
}

export function formatPercent(value: number, digits = 1): string {
  return `${value.toFixed(digits)}%`;
}

const relativeDayLabels: Record<number, string> = {
  0: 'Today',
  1: 'Yesterday',
};

export function formatRelativeDate(iso: string): string {
  const date = new Date(iso + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);
  if (diffDays in relativeDayLabels) return relativeDayLabels[diffDays];
  if (diffDays > 1 && diffDays < 7) return `${diffDays} days ago`;
  return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export function monthLabel(date: Date): string {
  return date.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });
}

export function isSameMonth(iso: string, ref: Date): boolean {
  const d = new Date(iso + 'T00:00:00');
  return d.getFullYear() === ref.getFullYear() && d.getMonth() === ref.getMonth();
}

export function dayOfMonth(iso: string): number {
  return Number(iso.slice(8, 10));
}
