import type { Subscription, Transaction } from '../db/db';

export interface SubscriptionCandidate {
  amount: number;
  categoryId: number | null;
  count: number;
  lastDate: string;
}

/**
 * Flags recurring same-amount, same-category expenses seen in at least two
 * distinct months — a cheap heuristic for subscriptions/recurring charges
 * that doesn't depend on a merchant field (SMS captures rarely have one).
 */
export function detectSubscriptions(transactions: Transaction[]): SubscriptionCandidate[] {
  const groups = new Map<string, Transaction[]>();
  for (const t of transactions) {
    if (t.status !== 'confirmed' || t.sign !== -1) continue;
    const key = `${t.categoryId ?? 'none'}:${t.amount}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(t);
  }

  const candidates: SubscriptionCandidate[] = [];
  for (const txs of groups.values()) {
    const distinctMonths = new Set(txs.map((t) => t.date.slice(0, 7)));
    if (distinctMonths.size < 2) continue;
    const sorted = [...txs].sort((a, b) => (a.date < b.date ? 1 : -1));
    candidates.push({
      amount: sorted[0].amount,
      categoryId: sorted[0].categoryId,
      count: txs.length,
      lastDate: sorted[0].date,
    });
  }
  return candidates.sort((a, b) => b.amount - a.amount);
}

/** A candidate and a confirmed Subscription refer to the same recurring charge when their
 *  category + amount match — the same key detectSubscriptions groups by. */
export function isCandidateConfirmed(candidate: SubscriptionCandidate, subscriptions: Subscription[]): boolean {
  return subscriptions.some((s) => s.active && s.categoryId === candidate.categoryId && s.amount === candidate.amount);
}
