import { db, type Transaction } from '../db/db';

/**
 * Applies a confirmed transaction's effect to its account's balance.
 * Bank accounts: a debit (sign -1) lowers the balance, a credit (sign 1) raises it.
 * Credit cards store the outstanding amount owed as a positive number, so a debit
 * (spend) raises it and a credit (payment/refund) lowers it — the opposite sign.
 */
export async function applyToBalance(accountId: number, amount: number, sign: 1 | -1): Promise<void> {
  await db.transaction('rw', db.accounts, async () => {
    const account = await db.accounts.get(accountId);
    if (!account) return;
    const delta = account.type === 'credit_card' ? -sign * amount : sign * amount;
    await db.accounts.update(accountId, { balance: account.balance + delta });
  });
}

/** Reverses a previously-applied transaction, e.g. when editing or deleting a confirmed one. */
export async function revertBalance(accountId: number, amount: number, sign: 1 | -1): Promise<void> {
  await applyToBalance(accountId, amount, sign === 1 ? -1 : 1);
}

/** Deletes a transaction, undoing its balance effect first if it was ever applied. A transfer
 *  leg takes its sibling leg down with it — deleting only one side would leave the other
 *  account's balance permanently off by the transfer amount. */
export async function deleteTransaction(tx: Transaction): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    if (tx.source === 'transfer' && tx.transferGroupId != null) {
      const legs = await db.transactions.where('transferGroupId').equals(tx.transferGroupId).toArray();
      for (const leg of legs) {
        if (leg.status === 'confirmed' && leg.balanceApplied) {
          await revertBalance(leg.accountId, leg.amount, leg.sign);
        }
        await db.transactions.delete(leg.id!);
      }
      return;
    }
    if (tx.status === 'confirmed' && tx.balanceApplied) {
      await revertBalance(tx.accountId, tx.amount, tx.sign);
    }
    await db.transactions.delete(tx.id!);
  });
}

/** Moves money between two of the user's own accounts — two linked rows (a debit on the source,
 *  a credit on the destination), both carrying categoryId: null so they're automatically excluded
 *  from income/expense totals, category budgets and spend-by-category — a transfer isn't spend. */
export async function createTransfer(
  fromAccountId: number,
  toAccountId: number,
  amount: number,
  date: string,
  note?: string
): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    const fromId = await db.transactions.add({
      accountId: fromAccountId,
      categoryId: null,
      amount,
      sign: -1,
      note,
      date,
      source: 'transfer',
      status: 'confirmed',
      balanceApplied: true,
      transferAccountId: toAccountId,
    });
    await db.transactions.add({
      accountId: toAccountId,
      categoryId: null,
      amount,
      sign: 1,
      note,
      date,
      source: 'transfer',
      status: 'confirmed',
      balanceApplied: true,
      transferAccountId: fromAccountId,
      transferGroupId: fromId,
    });
    await db.transactions.update(fromId, { transferGroupId: fromId });
    await applyToBalance(fromAccountId, amount, -1);
    await applyToBalance(toAccountId, amount, 1);
  });
}

export interface TransactionEdits {
  accountId: number;
  amount: number;
  sign: 1 | -1;
  categoryId: number | null;
  note?: string;
  date: string;
}

/** Edits a confirmed transaction, undoing its old balance effect and applying the new one
 *  (correctly handling a changed account, amount, or sign in one move). */
export async function editConfirmedTransaction(original: Transaction, edits: TransactionEdits): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    if (original.status === 'confirmed' && original.balanceApplied) {
      await revertBalance(original.accountId, original.amount, original.sign);
    }
    await db.transactions.update(original.id!, {
      accountId: edits.accountId,
      amount: edits.amount,
      sign: edits.sign,
      categoryId: edits.categoryId,
      note: edits.note,
      date: edits.date,
      balanceApplied: true,
    });
    await applyToBalance(edits.accountId, edits.amount, edits.sign);
  });
}

/** The balance effect of an IOU: money leaves your account when you lend it, arrives when you
 *  borrow it, and the repayment does the reverse. Kept out of income/expense analytics by
 *  categoryId: null, same as transfers. */
export function oweLegSign(direction: 'they_owe_me' | 'i_owe_them', leg: 'open' | 'settle'): 1 | -1 {
  const lent = direction === 'they_owe_me';
  if (leg === 'open') return lent ? -1 : 1;
  return lent ? 1 : -1;
}

export async function addOweLeg(
  oweId: number,
  leg: 'open' | 'settle',
  accountId: number,
  amount: number,
  direction: 'they_owe_me' | 'i_owe_them',
  person: string,
  date: string
): Promise<void> {
  const sign = oweLegSign(direction, leg);
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    await db.transactions.add({
      accountId,
      categoryId: null,
      amount,
      sign,
      note: leg === 'open' ? `IOU · ${person}` : `Repaid · ${person}`,
      date,
      source: 'owe',
      status: 'confirmed',
      balanceApplied: true,
      oweId,
      oweLeg: leg,
    });
    await applyToBalance(accountId, amount, sign);
  });
}

/** Removes an IOU's balance effect (all legs, or just the settle leg when reopening). */
export async function removeOweLegs(oweId: number, leg?: 'open' | 'settle'): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    const legs = (await db.transactions.toArray()).filter((t) => t.oweId === oweId && (leg == null || t.oweLeg === leg));
    for (const l of legs) {
      if (l.balanceApplied) await revertBalance(l.accountId, l.amount, l.sign);
      await db.transactions.delete(l.id!);
    }
  });
}
