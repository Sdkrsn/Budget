import Dexie, { type Table } from 'dexie';

export type AccountType = 'bank' | 'credit_card' | 'investment';
export type SpendRole = 'spending' | 'goals' | 'emergency';
export type CategoryKind = 'expense' | 'income' | 'invest';
export type TxSource = 'manual' | 'sms_auto' | 'quick_log' | 'transfer' | 'owe' | 'sip';
export type TxStatus = 'confirmed' | 'pending';

export interface Account {
  id?: number;
  name: string;
  type: AccountType;
  last4: string;
  dotColor: string;
  icon?: string; // custom emoji; falls back to a type-based default when unset
  balance: number; // bank: balance, credit_card: outstanding (positive number owed), investment: current value
  investedAmount?: number; // investment accounts only
  spendRole?: SpendRole; // bank accounts only — which pot this is, for Safe to Spend
}

export interface Category {
  id?: number;
  name: string;
  emoji: string;
  color: string;
  kind: CategoryKind;
  inSpendChart: boolean; // whether counted in the "spend by category" analytics
  monthlyLimit?: number; // optional budget cap for this category, per month
}

export interface Transaction {
  id?: number;
  accountId: number;
  categoryId: number | null; // null while pending / uncategorized
  amount: number; // positive magnitude
  sign: 1 | -1;
  note?: string;
  merchant?: string;
  date: string; // ISO date, e.g. 2026-09-09
  source: TxSource;
  status: TxStatus;
  rawSmsText?: string;
  balanceApplied?: boolean; // whether this transaction's effect has been folded into its account's balance
  transferAccountId?: number; // transfers only — the account on the OTHER side of this leg
  transferGroupId?: number; // transfers only — shared by both legs, so they can be edited/deleted together
  oweId?: number; // IOU-linked legs only — which Owe entry this balance effect belongs to
  oweLeg?: 'open' | 'settle'; // 'open' when the IOU is created, 'settle' when it's paid back
}

export interface Goal {
  id?: number;
  name: string;
  emoji: string;
  targetAmount: number;
  savedAmount: number;
  targetDate?: string; // ISO date, optional — open-ended goals have none
  createdAt: string; // ISO date
}

/** A month-scoped reduction applied to a category's available budget, e.g. when
 *  a big purchase auto-pulls money out of a "non-priority" category for the month. */
export interface BudgetAdjustment {
  id?: number;
  categoryId: number;
  month: string; // 'YYYY-MM'
  amount: number;
  note?: string;
}

/** A confirmed recurring charge — distinct from the raw "same amount seen twice" heuristic in
 *  lib/subscriptions.ts, which only detects candidates. Confirming one here gives it a name,
 *  an expected renewal day, and (optionally) a reminder before it renews. */
export interface Subscription {
  id?: number;
  name: string;
  emoji: string;
  amount: number;
  categoryId: number | null;
  renewalDay: number; // 1-31, day of month it typically renews
  active: boolean; // false once cancelled — kept for history, excluded from totals/reminders
  createdAt: string;
}

/** A recurring monthly mutual-fund/stock investment — reminds you on the debit day and lets
 *  you edit the amount/day/fund later, same spirit as Subscription but for money going OUT
 *  into an investment rather than a recurring expense. */
export interface Sip {
  id?: number;
  fundName: string; // e.g. "Motilal Oswal Midcap Fund"
  emoji: string;
  amount: number;
  sipDay: number; // 1-31, day of month it debits
  accountId: number | null; // bank account it debits from
  investmentAccountId?: number | null; // optional investment account this SIP contributes to
  active: boolean;
  createdAt: string;
  lastRunMonth?: string; // 'YYYY-MM' of the last month this SIP auto-posted a transaction for
}

export type OweDirection = 'they_owe_me' | 'i_owe_them';

/** A manually-tracked IOU — deliberately separate from Transaction/Account: it's a receivable
 *  or payable between you and a person, not money that has left or entered an account here. */
export interface Owe {
  id?: number;
  person: string;
  amount: number;
  direction: OweDirection;
  note?: string;
  date: string; // ISO date
  settled: boolean;
  accountId?: number; // lent: account the money left. borrowed: account it arrived in.
  settleAccountId?: number; // account the repayment went through, set when settled
}

class ExpenseDB extends Dexie {
  accounts!: Table<Account, number>;
  categories!: Table<Category, number>;
  transactions!: Table<Transaction, number>;
  goals!: Table<Goal, number>;
  budgetAdjustments!: Table<BudgetAdjustment, number>;
  owes!: Table<Owe, number>;
  subscriptions!: Table<Subscription, number>;
  sips!: Table<Sip, number>;

  constructor() {
    super('expenseTrackerDB');
    this.version(1).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date',
    });
    this.version(2).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date',
      goals: '++id',
      budgetAdjustments: '++id, categoryId, month',
    });
    this.version(3).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date',
      goals: '++id',
      budgetAdjustments: '++id, categoryId, month',
      owes: '++id, direction, settled',
    });
    this.version(4).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date',
      goals: '++id',
      budgetAdjustments: '++id, categoryId, month',
      owes: '++id, direction, settled',
      subscriptions: '++id',
    });
    this.version(5).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date, transferGroupId',
      goals: '++id',
      budgetAdjustments: '++id, categoryId, month',
      owes: '++id, direction, settled',
      subscriptions: '++id',
    });
    this.version(6).stores({
      accounts: '++id, type',
      categories: '++id, kind',
      transactions: '++id, accountId, categoryId, status, date, transferGroupId',
      goals: '++id',
      budgetAdjustments: '++id, categoryId, month',
      owes: '++id, direction, settled',
      subscriptions: '++id',
      sips: '++id, active',
    });
  }
}

export const db = new ExpenseDB();
