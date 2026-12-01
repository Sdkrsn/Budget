const KEYS = {
  budgetAlerts: 'expense.settings.budgetAlerts',
  dailyReminder: 'expense.settings.dailyReminder',
  reminderHour: 'expense.settings.reminderHour',
  notifiedBudgets: 'expense.settings.notifiedBudgets', // "categoryId:YYYY-MM" set already alerted this month
  privacyMode: 'expense.settings.privacyMode',
  bigPurchase: 'expense.settings.bigPurchase',
  dismissedSubscriptions: 'expense.settings.dismissedSubscriptions', // "categoryId:amount" set the user said "not a subscription" to
  safeToSpendFloor: 'expense.settings.safeToSpendFloor', // never let a simulated purchase drop a Spending account below this
} as const;

export interface BigPurchaseSettings {
  enabled: boolean;
  threshold: number; // an expense at or above this amount triggers the auto-rebalance
  categoryId: number | null; // the "non-priority" category to pull budget from
}

const DEFAULT_BIG_PURCHASE: BigPurchaseSettings = { enabled: false, threshold: 5000, categoryId: null };

export function getBigPurchaseSettings(): BigPurchaseSettings {
  const raw = localStorage.getItem(KEYS.bigPurchase);
  if (!raw) return DEFAULT_BIG_PURCHASE;
  try {
    return { ...DEFAULT_BIG_PURCHASE, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_BIG_PURCHASE;
  }
}

export function setBigPurchaseSettings(settings: BigPurchaseSettings) {
  localStorage.setItem(KEYS.bigPurchase, JSON.stringify(settings));
}

export function getPrivacyModeEnabled(): boolean {
  return localStorage.getItem(KEYS.privacyMode) === '1';
}

export function setPrivacyModeEnabled(enabled: boolean) {
  localStorage.setItem(KEYS.privacyMode, enabled ? '1' : '0');
}

export function getBudgetAlertsEnabled(): boolean {
  return localStorage.getItem(KEYS.budgetAlerts) === '1';
}

export function setBudgetAlertsEnabled(enabled: boolean) {
  localStorage.setItem(KEYS.budgetAlerts, enabled ? '1' : '0');
}

export function getDailyReminderEnabled(): boolean {
  return localStorage.getItem(KEYS.dailyReminder) === '1';
}

export function setDailyReminderEnabled(enabled: boolean) {
  localStorage.setItem(KEYS.dailyReminder, enabled ? '1' : '0');
}

export function getReminderHour(): number {
  const v = Number(localStorage.getItem(KEYS.reminderHour));
  return Number.isFinite(v) && v >= 0 && v <= 23 ? v : 20; // default 8 PM
}

export function setReminderHour(hour: number) {
  localStorage.setItem(KEYS.reminderHour, String(hour));
}

function notifiedKey(categoryId: number, monthRef: Date): string {
  return `${categoryId}:${monthRef.getFullYear()}-${monthRef.getMonth()}`;
}

export function hasNotifiedBudget(categoryId: number, monthRef: Date): boolean {
  const raw = localStorage.getItem(KEYS.notifiedBudgets);
  if (!raw) return false;
  try {
    const set: string[] = JSON.parse(raw);
    return set.includes(notifiedKey(categoryId, monthRef));
  } catch {
    return false;
  }
}

export function markBudgetNotified(categoryId: number, monthRef: Date) {
  const raw = localStorage.getItem(KEYS.notifiedBudgets);
  let set: string[] = [];
  try {
    set = raw ? JSON.parse(raw) : [];
  } catch {
    set = [];
  }
  const key = notifiedKey(categoryId, monthRef);
  if (!set.includes(key)) set.push(key);
  // keep it small — only remember the last ~50 alerts
  localStorage.setItem(KEYS.notifiedBudgets, JSON.stringify(set.slice(-50)));
}

/** Un-marks a category as "already alerted" this month — used after "Finish & Reset" so a
 *  fresh overage past the reset point can prompt again, instead of staying silenced. */
export function clearBudgetNotified(categoryId: number, monthRef: Date) {
  const raw = localStorage.getItem(KEYS.notifiedBudgets);
  if (!raw) return;
  try {
    const set: string[] = JSON.parse(raw);
    const key = notifiedKey(categoryId, monthRef);
    localStorage.setItem(KEYS.notifiedBudgets, JSON.stringify(set.filter((k) => k !== key)));
  } catch {
    // ignore
  }
}

function subscriptionCandidateKey(categoryId: number | null, amount: number): string {
  return `${categoryId ?? 'none'}:${amount}`;
}

export function isSubscriptionCandidateDismissed(categoryId: number | null, amount: number): boolean {
  const raw = localStorage.getItem(KEYS.dismissedSubscriptions);
  if (!raw) return false;
  try {
    const set: string[] = JSON.parse(raw);
    return set.includes(subscriptionCandidateKey(categoryId, amount));
  } catch {
    return false;
  }
}

export function dismissSubscriptionCandidate(categoryId: number | null, amount: number) {
  const raw = localStorage.getItem(KEYS.dismissedSubscriptions);
  let set: string[] = [];
  try {
    set = raw ? JSON.parse(raw) : [];
  } catch {
    set = [];
  }
  const key = subscriptionCandidateKey(categoryId, amount);
  if (!set.includes(key)) set.push(key);
  localStorage.setItem(KEYS.dismissedSubscriptions, JSON.stringify(set.slice(-100)));
}

export function getSafeToSpendFloor(): number {
  const v = Number(localStorage.getItem(KEYS.safeToSpendFloor));
  return Number.isFinite(v) && v >= 0 ? v : 0;
}

export function setSafeToSpendFloor(amount: number) {
  localStorage.setItem(KEYS.safeToSpendFloor, String(Math.max(0, Math.round(amount))));
}

export function getLastCaptureAccountId(): number | null {
  const v = Number(localStorage.getItem('expense.settings.lastCaptureAccountId'));
  return Number.isFinite(v) && v > 0 ? v : null;
}

export function setLastCaptureAccountId(accountId: number) {
  localStorage.setItem('expense.settings.lastCaptureAccountId', String(accountId));
}
