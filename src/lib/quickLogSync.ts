import { db } from '../db/db';
import { drainQuickLogEntries } from './smsReader';
import { parseQuickLogText } from './quickLogParser';
import { applyToBalance } from './ledger';
import { getLastCaptureAccountId } from './settings';

/**
 * Drains free-text replies typed into the App-Close prompt's "Log it" box and turns each into
 * a transaction. When the text clearly names a category (its own name, or a known synonym —
 * "egg puff" -> Food), the transaction goes straight to Recent as confirmed, matching what the
 * user actually asked for ("it should know it's food and it should put the transaction"). When
 * it can't confidently guess a category, it lands in Pending like every other auto-capture path,
 * so a wrong guess never silently misfiles money.
 */
export async function syncQuickLogEntries(): Promise<number> {
  const entries = await drainQuickLogEntries();
  if (entries.length === 0) return 0;

  const accounts = await db.accounts.toArray();
  const categories = await db.categories.toArray();
  const card = accounts.find((a) => a.type === 'credit_card');
  const firstBank = accounts.find((a) => a.type === 'bank');

  let added = 0;
  for (const entry of entries) {
    const parsed = parseQuickLogText(entry.text, categories, accounts);
    if (!parsed) continue;

    const lastUsedId = getLastCaptureAccountId();
    const accountId = parsed.accountId ?? (lastUsedId != null && accounts.some((a) => a.id === lastUsedId) ? lastUsedId : parsed.sign < 0 ? card?.id ?? firstBank?.id : firstBank?.id ?? card?.id);
    if (!accountId) continue;

    const confirmed = parsed.categoryId != null;
    await db.transactions.add({
      accountId,
      categoryId: parsed.categoryId,
      amount: parsed.amount,
      sign: parsed.sign,
      note: parsed.note,
      date: new Date(entry.ts).toISOString().slice(0, 10),
      source: 'quick_log',
      status: confirmed ? 'confirmed' : 'pending',
      rawSmsText: entry.text,
      balanceApplied: confirmed,
    });
    if (confirmed) await applyToBalance(accountId, parsed.amount, parsed.sign);
    added++;
  }
  return added;
}
