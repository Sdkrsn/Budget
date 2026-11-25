import { db } from '../db/db';
import { applyToBalance } from './ledger';

/**
 * Auto-posts each active SIP's transaction once its debit day has passed for the current
 * month — you shouldn't have to manually log a payment you already told the app to expect.
 * Runs once per month per SIP (tracked via lastRunMonth), on whichever app-open happens to
 * land on or after the debit day, so a day you don't open the app just posts a bit late
 * rather than being skipped.
 */
export async function syncSips(): Promise<number> {
  const today = new Date();
  const currentMonth = today.toISOString().slice(0, 7); // 'YYYY-MM'
  const todayDay = today.getDate();

  const activeSips = (await db.sips.toArray()).filter((s) => s.active);

  const categories = await db.categories.toArray();
  const investCategory = categories.find((c) => c.kind === 'invest');

  let posted = 0;
  for (const sip of activeSips) {
    if (sip.id == null) continue;
    if (sip.lastRunMonth === currentMonth) continue;
    if (todayDay < sip.sipDay) continue;
    // No debit account picked yet — keep retrying every app-open instead of silently
    // marking this month "done" with nothing actually posted.
    if (sip.accountId == null) continue;

    await db.transactions.add({
      accountId: sip.accountId,
      categoryId: investCategory?.id ?? null,
      amount: sip.amount,
      sign: -1,
      note: sip.fundName,
      date: today.toISOString().slice(0, 10),
      source: 'sip',
      status: 'confirmed',
      balanceApplied: true,
    });
    await applyToBalance(sip.accountId, sip.amount, -1);

    if (sip.investmentAccountId != null) {
      const investmentAccount = await db.accounts.get(sip.investmentAccountId);
      if (investmentAccount) {
        await db.accounts.update(sip.investmentAccountId, {
          investedAmount: (investmentAccount.investedAmount ?? 0) + sip.amount,
          balance: investmentAccount.balance + sip.amount,
        });
      }
    }

    await db.sips.update(sip.id, { lastRunMonth: currentMonth });
    posted++;
  }
  return posted;
}
