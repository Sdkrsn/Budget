import { db, type Account } from '../db/db';
import { drainApprovedSms, scanForNewSms } from './smsReader';
import { getLastCaptureAccountId } from './settings';

/**
 * Catches up on SMS: scans the inbox for anything new (pops an approve/decline
 * notification for matches), then pulls in whatever was already approved —
 * possibly while the app wasn't even open — into the Pending tray.
 *
 * Covers both directions: a card/account debit (expense) and a bank account
 * credit (income, e.g. salary/deposit alerts). Each approved item carries the
 * trailing account-number digits the SMS itself mentioned (if any), which is
 * matched against each account's `last4` (set in Accounts > edit) to route it
 * to the right account. Falls back to the credit card for debits and the
 * first bank account for credits when no account matches — the common case
 * before last4 values are filled in.
 */
/** Matches an SMS sender address or Gmail sender name (e.g. "AXISBK", "Axis Bank Alerts") to a bank account by its first word. */
function accountForBankHint(hint: string, accounts: Account[]): Account | undefined {
  const h = hint.toUpperCase();
  if (!h) return undefined;
  return accounts.find((a) => {
    if (a.type !== 'bank') return false;
    const key = a.name.split(' ')[0].toUpperCase().slice(0, 5);
    return key.length >= 3 && h.includes(key);
  });
}

export async function syncApprovedSms(): Promise<number> {
  await scanForNewSms();
  const items = await drainApprovedSms();
  if (items.length === 0) return 0;

  const accounts = await db.accounts.toArray();
  const card = accounts.find((a) => a.type === 'credit_card');
  const firstBank = accounts.find((a) => a.type === 'bank');

  let added = 0;
  for (const item of items) {
    const matched = item.acctSuffix
      ? accounts.find((a) => a.last4 && a.last4 !== '0000' && item.acctSuffix!.endsWith(a.last4))
      : undefined;
    const byBank = accountForBankHint(item.bankHint ?? '', accounts);
    const lastUsed = accounts.find((a) => a.id === getLastCaptureAccountId());
    const account = matched ?? byBank ?? lastUsed ?? (item.sign < 0 ? card ?? firstBank : firstBank ?? card);
    if (!account) continue;

    const exists = await db.transactions
      .where('accountId')
      .equals(account.id!)
      .filter((t) => t.amount === item.amount && t.rawSmsText === item.raw)
      .first();
    if (exists) continue;

    await db.transactions.add({
      accountId: account.id!,
      categoryId: null,
      amount: item.amount,
      sign: item.sign < 0 ? -1 : 1,
      date: new Date(item.ts).toISOString().slice(0, 10),
      source: 'sms_auto',
      status: 'pending',
      rawSmsText: item.raw,
    });
    added++;
  }
  return added;
}
