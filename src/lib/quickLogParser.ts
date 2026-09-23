import type { Account, Category } from '../db/db';

// Extra words that imply a category beyond its own name — lets "egg puff" resolve to
// Food, "cab" resolve to Transport, etc., without the user having to say the category itself.
const CATEGORY_KEYWORDS: Record<string, string[]> = {
  food: ['food', 'snack', 'snacks', 'egg', 'puff', 'lunch', 'dinner', 'breakfast', 'restaurant', 'zomato', 'swiggy', 'coffee', 'tea', 'pizza', 'burger', 'meal', 'groceries', 'grocery'],
  transport: ['transport', 'cab', 'uber', 'ola', 'auto', 'bus', 'train', 'petrol', 'fuel', 'metro', 'taxi', 'parking'],
  shopping: ['shopping', 'amazon', 'flipkart', 'myntra', 'clothes', 'shoes'],
  health: ['health', 'medicine', 'doctor', 'hospital', 'pharmacy', 'medical'],
  travel: ['travel', 'flight', 'hotel', 'trip', 'vacation', 'airbnb'],
  rent: ['rent'],
  subscriptions: ['subscription', 'netflix', 'spotify', 'prime', 'hotstar', 'youtube'],
  loan: ['friend', 'lent', 'lend', 'loan', 'borrow', 'borrowed', 'iou'],
};

const CREDIT_PATTERN = /\b(received|credited|got|refunded?|deposit(?:ed)?)\b/i;
const AMOUNT_PATTERN = /([0-9]+(?:\.[0-9]{1,2})?)/;
const NOTE_PATTERN = /\bfor\s+([a-z0-9\s]+?)(?:\s+(?:from|via|using|with)\b|$)/i;

export interface ParsedQuickLog {
  amount: number;
  sign: 1 | -1;
  categoryId: number | null;
  accountId: number | null;
  note: string;
}

/** Turns a free-text reply like "paid 30 rupees for egg puff from my sbi account" into a
 * transaction — amount is a plain regex match, category/account are guessed by matching
 * words in the text against the user's actual category and account names (plus a small
 * synonym list per category), never a fixed enum, since categories/accounts are user-editable. */
export function parseQuickLogText(rawText: string, categories: Category[], accounts: Account[]): ParsedQuickLog | null {
  const text = rawText.trim();
  if (!text) return null;

  const amountMatch = text.match(AMOUNT_PATTERN);
  if (!amountMatch) return null;
  const amount = parseFloat(amountMatch[1]);
  if (!amount || amount <= 0) return null;

  const sign: 1 | -1 = CREDIT_PATTERN.test(text) ? 1 : -1;
  const lower = text.toLowerCase();

  let categoryId: number | null = null;
  for (const cat of categories) {
    const keywords = [cat.name.toLowerCase(), ...(CATEGORY_KEYWORDS[cat.name.toLowerCase()] ?? [])];
    if (keywords.some((k) => lower.includes(k))) {
      categoryId = cat.id!;
      break;
    }
  }

  let accountId: number | null = null;
  for (const acc of accounts) {
    const firstWord = acc.name.toLowerCase().split(' ')[0];
    if (firstWord.length >= 3 && lower.includes(firstWord)) {
      accountId = acc.id!;
      break;
    }
  }

  const noteMatch = text.match(NOTE_PATTERN);
  const note = noteMatch ? noteMatch[1].trim() : text;

  return { amount, sign, categoryId, accountId, note };
}
