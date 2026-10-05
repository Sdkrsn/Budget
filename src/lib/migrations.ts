import { db } from '../db/db';

/**
 * Catches up any confirmed transaction whose effect was never folded into its
 * account's balance — true for every transaction confirmed before the ledger
 * fix shipped, since confirming used to only write the row, never touch the
 * balance. Marks each one `balanceApplied` as it goes, so this is safe to call
 * on every app launch indefinitely: already-applied transactions (all new ones
 * going forward, via lib/ledger.ts) are skipped, nothing is ever double-counted.
 * Returns how many it just folded in, so callers can report it.
 */
export async function backfillAccountBalances(): Promise<number> {
  return db.transaction('rw', db.accounts, db.transactions, async () => {
    const unapplied = await db.transactions
      .where('status')
      .equals('confirmed')
      .filter((t) => !t.balanceApplied)
      .toArray();
    if (unapplied.length === 0) return 0;

    const accounts = await db.accounts.toArray();
    const deltas = new Map<number, number>();
    for (const t of unapplied) {
      const account = accounts.find((a) => a.id === t.accountId);
      if (!account) continue;
      const delta = account.type === 'credit_card' ? -t.sign * t.amount : t.sign * t.amount;
      deltas.set(t.accountId, (deltas.get(t.accountId) ?? 0) + delta);
    }

    for (const [accountId, delta] of deltas) {
      const account = accounts.find((a) => a.id === accountId);
      if (!account?.id) continue;
      await db.accounts.update(account.id, { balance: account.balance + delta });
    }

    await db.transactions.bulkPut(unapplied.map((t) => ({ ...t, balanceApplied: true })));
    return unapplied.length;
  });
}

// Old default category colors that failed color-vision/contrast validation, mapped to their
// validated replacements. Only ever touches a category still sitting at its exact original
// seeded hex — a color a user picked on purpose (even if it happens to match) is vanishingly
// unlikely, and re-running this is always a no-op once every match has already been updated.
const CATEGORY_COLOR_FIXES: Record<string, string> = {
  '#7d8590': '#e66767', // Shopping
  '#c9776a': '#008300', // Health
  '#5fb8c9': '#2a93b0', // Travel
};

export async function fixCategoryColors(): Promise<void> {
  const categories = await db.categories.toArray();
  const updates = categories.filter((c) => CATEGORY_COLOR_FIXES[c.color]);
  if (updates.length === 0) return;
  await db.categories.bulkPut(updates.map((c) => ({ ...c, color: CATEGORY_COLOR_FIXES[c.color] })));
}

/** Adds the "Loan" category to installs seeded before it existed — otherwise "paid a friend"
 *  style quick-log entries have nowhere to land and fall back to Pending forever. */
export async function ensureLoanCategory(): Promise<void> {
  const categories = await db.categories.toArray();
  const exists = categories.some((c) => c.name.toLowerCase() === 'loan');
  if (exists) return;
  await db.categories.add({ name: 'Loan', emoji: '🤝', color: '#a3763f', kind: 'expense', inSpendChart: false });
}

/** Removes the "Rent" starter category from installs seeded before it was dropped — not
 *  everyone pays rent. Any transaction already filed under it is uncategorized rather than
 *  deleted, same as manually deleting a category from Settings. */
export async function removeRentCategory(): Promise<void> {
  const categories = await db.categories.toArray();
  const rent = categories.find((c) => c.name.toLowerCase() === 'rent');
  if (!rent?.id) return;
  await db.transaction('rw', db.categories, db.transactions, async () => {
    await db.transactions.where('categoryId').equals(rent.id!).modify({ categoryId: null });
    await db.categories.delete(rent.id!);
  });
}

/** Adds the starter income tags (Salary, Interest, Refund, Gift) to installs seeded before they existed. */
export async function ensureIncomeTags(): Promise<void> {
  const categories = await db.categories.toArray();
  const names = new Set(categories.map((c) => c.name.toLowerCase()));
  const missing = [
    { name: 'Salary', emoji: '💼', color: '#1c8f5c' },
    { name: 'Interest', emoji: '🏦', color: '#2a93b0' },
    { name: 'Refund', emoji: '↩️', color: '#9085e9' },
    { name: 'Gift', emoji: '🎁', color: '#d55181' },
  ].filter((t) => !names.has(t.name.toLowerCase()));
  if (missing.length === 0) return;
  await db.categories.bulkAdd(missing.map((t) => ({ ...t, kind: 'income' as const, inSpendChart: false })));
}
