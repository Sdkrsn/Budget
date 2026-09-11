import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { db } from '../db/db';

/**
 * Saves a file and hands it to the OS share sheet on native (Filesystem + Share) — a Blob URL
 * behind a synthetic `<a download>` click, the old approach, silently does nothing in a
 * Capacitor WebView since there's no browser download manager to catch it. Falls back to that
 * same Blob/anchor approach on the web build, where it works fine.
 */
async function saveAndShare(filename: string, contents: string, mimeType: string): Promise<void> {
  if (Capacitor.isNativePlatform()) {
    const written = await Filesystem.writeFile({
      path: filename,
      data: contents,
      directory: Directory.Cache,
      encoding: Encoding.UTF8,
    });
    await Share.share({ title: filename, url: written.uri });
    return;
  }

  const blob = new Blob([contents], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function exportBackupJSON(): Promise<void> {
  const data = {
    exportedAt: new Date().toISOString(),
    accounts: await db.accounts.toArray(),
    categories: await db.categories.toArray(),
    transactions: await db.transactions.toArray(),
  };
  const filename = `expense-backup-${data.exportedAt.slice(0, 10)}.json`;
  await saveAndShare(filename, JSON.stringify(data, null, 2), 'application/json');
}

function csvEscape(value: string): string {
  return /[",\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value;
}

export async function exportTransactionsCSV(): Promise<void> {
  const [transactions, accounts, categories] = await Promise.all([
    db.transactions.toArray(),
    db.accounts.toArray(),
    db.categories.toArray(),
  ]);
  const accountName = (id: number) => accounts.find((a) => a.id === id)?.name ?? '';
  const categoryName = (id: number | null) => (id != null ? categories.find((c) => c.id === id)?.name ?? '' : '');

  const header = ['Date', 'Amount', 'Type', 'Account', 'Category', 'Note', 'Status', 'Source'];
  const rows = transactions
    .slice()
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : (a.id ?? 0) - (b.id ?? 0)))
    .map((t) =>
      [
        t.date,
        String(t.amount),
        t.sign === 1 ? 'Income' : 'Expense',
        accountName(t.accountId),
        categoryName(t.categoryId),
        t.note ?? '',
        t.status,
        t.source === 'sms_auto' ? 'Auto-captured' : 'Manual',
      ]
        .map((v) => csvEscape(v))
        .join(',')
    );
  const csv = [header.join(','), ...rows].join('\n');
  const filename = `expense-transactions-${new Date().toISOString().slice(0, 10)}.csv`;
  await saveAndShare(filename, csv, 'text/csv');
}
