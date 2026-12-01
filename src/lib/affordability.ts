import type { Account, Category, Goal, SpendRole, Subscription, Transaction } from '../db/db';

function daysInMonth(year: number, month: number): number {
  return new Date(year, month + 1, 0).getDate();
}

function addMonthClamped(d: Date): Date {
  const day = d.getDate();
  const month = (d.getMonth() + 1) % 12;
  const year = d.getMonth() === 11 ? d.getFullYear() + 1 : d.getFullYear();
  return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

/** Projects when the next Salary-tagged transaction should land, from the most recent one on
 *  record — same day next month, clamped to short months. Null until there's any Salary history. */
export function nextPayday(transactions: Transaction[], categories: Record<number, Category>, today: Date): Date | null {
  const salaryDates = transactions
    .filter((t) => t.status === 'confirmed' && t.categoryId != null && categories[t.categoryId]?.name.toLowerCase() === 'salary')
    .map((t) => t.date)
    .sort((a, b) => (a < b ? 1 : -1));
  if (salaryDates.length === 0) return null;
  let next = new Date(salaryDates[0] + 'T00:00:00');
  let guard = 0;
  while (next <= today && guard < 24) {
    next = addMonthClamped(next);
    guard++;
  }
  return next;
}

export function accountsWithRole(accounts: Account[], role: SpendRole): Account[] {
  return accounts.filter((a) => a.spendRole === role);
}

export function balanceForRole(accounts: Account[], role: SpendRole): number {
  return accountsWithRole(accounts, role).reduce((sum, a) => sum + a.balance, 0);
}

function clampedRenewalDate(year: number, month: number, day: number): Date {
  return new Date(year, month, Math.min(day, daysInMonth(year, month)));
}

/** Sum of active subscriptions whose next renewal falls between `from` and `to`. */
export function upcomingBillsTotal(subscriptions: Subscription[], from: Date, to: Date): number {
  let total = 0;
  for (const s of subscriptions) {
    if (!s.active) continue;
    let renewal = clampedRenewalDate(from.getFullYear(), from.getMonth(), s.renewalDay);
    if (renewal < from) {
      const nextMonth = from.getMonth() === 11 ? 0 : from.getMonth() + 1;
      const nextYear = from.getMonth() === 11 ? from.getFullYear() + 1 : from.getFullYear();
      renewal = clampedRenewalDate(nextYear, nextMonth, s.renewalDay);
    }
    if (renewal <= to) total += s.amount;
  }
  return total;
}

function monthsUntil(targetDate: string, today: Date): number {
  const target = new Date(targetDate + 'T00:00:00');
  const months = (target.getFullYear() - today.getFullYear()) * 12 + (target.getMonth() - today.getMonth());
  return Math.max(months, 1);
}

/** Each goal's monthly-needed contribution, prorated across the window and summed. */
export function goalContributionOwed(goals: Goal[], from: Date, to: Date): number {
  const daysInWindow = Math.max(1, Math.round((to.getTime() - from.getTime()) / 86400000));
  let total = 0;
  for (const g of goals) {
    if (!g.targetDate) continue;
    const remaining = Math.max(g.targetAmount - g.savedAmount, 0);
    if (remaining === 0) continue;
    const monthlyNeed = remaining / monthsUntil(g.targetDate, from);
    total += (monthlyNeed / 30) * daysInWindow;
  }
  return total;
}

export interface SafeToSpendBreakdown {
  hasSpendingAccount: boolean;
  spendableBalance: number;
  goalsParked: number;
  emergencyHeld: number;
  billsDeducted: number;
  goalsDeducted: number;
  amount: number;
  nextPayday: Date | null;
  daysToPayday: number;
}

export function computeSafeToSpend(
  accounts: Account[],
  subscriptions: Subscription[],
  goals: Goal[],
  transactions: Transaction[],
  categories: Record<number, Category>,
  today: Date
): SafeToSpendBreakdown {
  const spendableBalance = balanceForRole(accounts, 'spending');
  const goalsParked = balanceForRole(accounts, 'goals');
  const emergencyHeld = balanceForRole(accounts, 'emergency');
  const hasSpendingAccount = accountsWithRole(accounts, 'spending').length > 0;

  const payday = nextPayday(transactions, categories, today);
  const horizon = payday ?? new Date(today.getFullYear(), today.getMonth(), today.getDate() + 30);
  const daysToPayday = Math.max(1, Math.round((horizon.getTime() - today.getTime()) / 86400000));

  const billsDeducted = upcomingBillsTotal(subscriptions, today, horizon);
  // Goals are shown as a reference only — a bill is a near-certain scheduled debit, a goal is a
  // savings intention, so it's never subtracted out of what's actually safe to spend right now.
  const goalsDeducted = goalContributionOwed(goals, today, horizon);
  const amount = Math.max(spendableBalance - billsDeducted, 0);

  return { hasSpendingAccount, spendableBalance, goalsParked, emergencyHeld, billsDeducted, goalsDeducted, amount, nextPayday: payday, daysToPayday };
}

export type AffordVerdict = 'good' | 'tight' | 'danger';

export interface AffordResult {
  remainingSafe: number;
  remainingBalance: number;
  verdict: AffordVerdict;
}

/** `floor` is the hard balance line the user never wants a Spending account to cross. */
export function simulatePurchase(breakdown: SafeToSpendBreakdown, purchaseAmount: number, floor: number): AffordResult {
  const remainingSafe = breakdown.amount - purchaseAmount;
  const remainingBalance = breakdown.spendableBalance - purchaseAmount;
  const verdict: AffordVerdict = remainingBalance < floor ? 'danger' : remainingSafe < 0 ? 'tight' : 'good';
  return { remainingSafe, remainingBalance, verdict };
}
