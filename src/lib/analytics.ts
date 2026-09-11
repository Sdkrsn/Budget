import { db, type Account, type BudgetAdjustment, type Category, type Transaction } from '../db/db';
import { isSameMonth, dayOfMonth } from './format';

export function monthKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

/** Total budget pulled out of a category for the given month via big-purchase auto-rebalancing. */
export function budgetAdjustmentTotal(adjustments: BudgetAdjustment[], categoryId: number, monthRef: Date): number {
  const key = monthKey(monthRef);
  return adjustments
    .filter((a) => a.categoryId === categoryId && a.month === key)
    .reduce((sum, a) => sum + a.amount, 0);
}

export function categoryMapOf(categories: Category[]): Record<number, Category> {
  const map: Record<number, Category> = {};
  for (const c of categories) if (c.id != null) map[c.id] = c;
  return map;
}

export function netWorthOf(accounts: Account[]) {
  let cash = 0;
  let investments = 0;
  let creditCardDebt = 0;
  for (const a of accounts) {
    if (a.type === 'bank') cash += a.balance;
    else if (a.type === 'investment') investments += a.balance;
    else if (a.type === 'credit_card') creditCardDebt += a.balance;
  }
  return { cash, investments, creditCardDebt, netWorth: cash + investments - creditCardDebt };
}

export function monthTotals(transactions: Transaction[], categories: Record<number, Category>, monthRef: Date) {
  let income = 0;
  let expense = 0;
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.categoryId == null) continue;
    if (!isSameMonth(t.date, monthRef)) continue;
    const cat = categories[t.categoryId];
    if (!cat) continue;
    if (cat.kind === 'income') income += t.amount;
    else if (cat.kind === 'expense') expense += t.amount;
  }
  return { income, expense };
}

export function spendByCategory(transactions: Transaction[], categories: Record<number, Category>, monthRef: Date) {
  const totals = new Map<number, number>();
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.categoryId == null) continue;
    if (!isSameMonth(t.date, monthRef)) continue;
    const cat = categories[t.categoryId];
    if (!cat || !cat.inSpendChart) continue;
    totals.set(cat.id!, (totals.get(cat.id!) ?? 0) + t.amount);
  }
  return [...totals.entries()]
    .map(([categoryId, value]) => ({ category: categories[categoryId], value }))
    .filter((s) => s.value > 0)
    .sort((a, b) => b.value - a.value);
}

export interface ChartSlice {
  label: string;
  emoji: string;
  color: string;
  value: number;
  isOther?: boolean; // an "Other" bucket merging every category beyond the categorical color cap
}

/**
 * A categorical chart should never show more distinct hues than its validated palette
 * supports — past that, later series stop being reliably distinguishable. Keeps the
 * `cap - 1` biggest slices as themselves and merges everything smaller into one neutral
 * "Other" slice, so the chart never asks a color to do more than it can.
 */
export function capSlicesWithOther(
  slices: { category: Category; value: number }[],
  cap = 8
): ChartSlice[] {
  if (slices.length <= cap) {
    return slices.map((s) => ({ label: s.category.name, emoji: s.category.emoji, color: s.category.color, value: s.value }));
  }
  const kept = slices.slice(0, cap - 1);
  const overflow = slices.slice(cap - 1);
  const otherTotal = overflow.reduce((sum, s) => sum + s.value, 0);
  return [
    ...kept.map((s) => ({ label: s.category.name, emoji: s.category.emoji, color: s.category.color, value: s.value })),
    { label: `Other (${overflow.length})`, emoji: '•••', color: '#6f6e78', value: otherTotal, isOther: true },
  ];
}

export function dailySpend(transactions: Transaction[], categories: Record<number, Category>, monthRef: Date) {
  const daysInMonth = new Date(monthRef.getFullYear(), monthRef.getMonth() + 1, 0).getDate();
  const values = new Array(daysInMonth).fill(0);
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.categoryId == null || t.sign !== -1) continue;
    if (!isSameMonth(t.date, monthRef)) continue;
    const cat = categories[t.categoryId];
    if (!cat || !cat.inSpendChart) continue;
    const day = dayOfMonth(t.date);
    values[day - 1] += t.amount;
  }
  const labels = values.map((_, i) => {
    const day = i + 1;
    return day === 1 || day % 5 === 0 || day === daysInMonth ? String(day) : null;
  });
  return { values, labels };
}

export async function spendForCategoryThisMonth(categoryId: number, monthRef: Date): Promise<number> {
  const txs = await db.transactions.where('categoryId').equals(categoryId).toArray();
  return txs
    .filter((t) => t.status === 'confirmed' && t.sign === -1 && isSameMonth(t.date, monthRef))
    .reduce((sum, t) => sum + t.amount, 0);
}

export function percentChange(current: number, previous: number): number | null {
  if (previous <= 0) return null;
  return ((current - previous) / previous) * 100;
}

/** Daily expense totals for the trailing N days (oldest first), independent of calendar months. */
export function trailingDailySpend(transactions: Transaction[], categories: Record<number, Category>, days = 30): number[] {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const start = new Date(today);
  start.setDate(start.getDate() - (days - 1));
  const values = new Array(days).fill(0);
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.categoryId == null || t.sign !== -1) continue;
    const cat = categories[t.categoryId];
    if (!cat || !cat.inSpendChart) continue;
    const d = new Date(t.date + 'T00:00:00');
    const diff = Math.round((d.getTime() - start.getTime()) / 86400000);
    if (diff >= 0 && diff < days) values[diff] += t.amount;
  }
  return values;
}

/** The single largest confirmed expense within the given month. */
export function biggestExpenseOf(transactions: Transaction[], categories: Record<number, Category>, monthRef: Date): Transaction | null {
  let biggest: Transaction | null = null;
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.sign !== -1 || t.categoryId == null) continue;
    const cat = categories[t.categoryId];
    if (!cat || !cat.inSpendChart) continue;
    if (!isSameMonth(t.date, monthRef)) continue;
    if (!biggest || t.amount > biggest.amount) biggest = t;
  }
  return biggest;
}
