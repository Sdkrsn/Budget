import { db, type Account, type Category } from './db';

const categorySeed: Category[] = [
  { name: 'Food', emoji: '🍔', color: '#d95926', kind: 'expense', inSpendChart: true },
  { name: 'Transport', emoji: '🚕', color: '#199e70', kind: 'expense', inSpendChart: true },
  { name: 'Subscriptions', emoji: '🔁', color: '#c98500', kind: 'expense', inSpendChart: true },
  { name: 'GF', emoji: '💜', color: '#d55181', kind: 'expense', inSpendChart: true },
  { name: 'Therapy', emoji: '🧠', color: '#9085e9', kind: 'expense', inSpendChart: true },
  { name: 'Shopping', emoji: '🛍️', color: '#e66767', kind: 'expense', inSpendChart: true },
  { name: 'Health', emoji: '💊', color: '#008300', kind: 'expense', inSpendChart: true },
  { name: 'Travel', emoji: '✈️', color: '#2a93b0', kind: 'expense', inSpendChart: true },
  { name: 'Loan', emoji: '🤝', color: '#a3763f', kind: 'expense', inSpendChart: false },
  { name: 'Misc', emoji: '•••', color: '#6f6e78', kind: 'expense', inSpendChart: true },
  { name: 'Invest', emoji: '📈', color: '#4fd1c5', kind: 'invest', inSpendChart: false },
  { name: 'Income', emoji: '💰', color: '#32d74b', kind: 'income', inSpendChart: false },
  { name: 'Salary', emoji: '💼', color: '#1c8f5c', kind: 'income', inSpendChart: false },
  { name: 'Interest', emoji: '🏦', color: '#2a93b0', kind: 'income', inSpendChart: false },
  { name: 'Refund', emoji: '↩️', color: '#9085e9', kind: 'income', inSpendChart: false },
  { name: 'Gift', emoji: '🎁', color: '#d55181', kind: 'income', inSpendChart: false },
];

const accountSeed: Account[] = [
  { name: 'Axis Bank', type: 'bank', last4: '0000', dotColor: '#3987e5', balance: 0 },
  { name: 'IndusInd Bank', type: 'bank', last4: '0000', dotColor: '#199e70', balance: 0 },
  { name: 'SBI', type: 'bank', last4: '0000', dotColor: '#c98500', balance: 0 },
];

async function writeStarterData() {
  await db.categories.bulkAdd(categorySeed);
  await db.accounts.bulkAdd(accountSeed);
}

let seedPromise: Promise<void> | null = null;

export function seedIfEmpty(): Promise<void> {
  if (!seedPromise) {
    seedPromise = (async () => {
      const accountCount = await db.accounts.count();
      if (accountCount > 0) return;
      await writeStarterData();
    })();
  }
  return seedPromise;
}

/** Wipes all local data and reseeds the default categories + starter accounts (balances at 0). */
export async function resetAllData(): Promise<void> {
  await db.transaction('rw', db.accounts, db.categories, db.transactions, async () => {
    await db.transactions.clear();
    await db.accounts.clear();
    await db.categories.clear();
    await writeStarterData();
  });
}
