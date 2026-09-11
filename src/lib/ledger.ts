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

/** Deletes a transaction, undoing its balance effect first if it was ever applied. */
export async function deleteTransaction(tx: Transaction): Promise<void> {
  await db.transaction('rw', db.accounts, db.transactions, async () => {
    if (tx.status === 'confirmed' && tx.balanceApplied) {
      await revertBalance(tx.accountId, tx.amount, tx.sign);
    }
    await db.transactions.delete(tx.id!);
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
