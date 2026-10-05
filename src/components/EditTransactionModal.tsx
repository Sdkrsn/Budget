import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Transaction } from '../db/db';
import { CloseIcon, DotsIcon } from './Icons';
import { editConfirmedTransaction } from '../lib/ledger';
import { haptics } from '../lib/haptics';

export function EditTransactionModal({ transaction, onClose }: { transaction: Transaction; onClose: () => void }) {
  const accounts = useLiveQuery(() => db.accounts.where('type').notEqual('investment').toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);

  const [amount, setAmount] = useState(String(transaction.amount));
  const [sign, setSign] = useState<1 | -1>(transaction.sign);
  const [accountId, setAccountId] = useState(transaction.accountId);
  const [categoryId, setCategoryId] = useState<number | null>(transaction.categoryId);
  const [note, setNote] = useState(transaction.note ?? '');
  const [date, setDate] = useState(transaction.date);

  if (!accounts || !categories) return null;

  const incomeTags = categories.filter((c) => c.kind === 'income');
  const incomeCategory = incomeTags.find((c) => c.name === 'Income') ?? incomeTags[0];
  const selectableCategories = categories.filter((c) => c.kind !== 'income');
  const canSave = Number(amount) > 0 && (sign === 1 || categoryId != null);

  async function handleSave() {
    if (!canSave) return;
    haptics.success();
    await editConfirmedTransaction(transaction, {
      accountId,
      amount: Number(amount),
      sign,
      categoryId: sign === 1 ? categoryId ?? incomeCategory?.id ?? null : categoryId,
      note: note || undefined,
      date,
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Edit Transaction</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 18 }}>
          <div className="card" style={{ display: 'flex', padding: 3, borderRadius: 100 }}>
            <button className={`pill ${sign === -1 ? 'active' : ''}`} style={{ padding: '7px 16px' }} onClick={() => { setSign(-1); setCategoryId(null); }}>
              Expense
            </button>
            <button className={`pill ${sign === 1 ? 'active' : ''}`} style={{ padding: '7px 16px' }} onClick={() => { setSign(1); setCategoryId(null); }}>
              Income
            </button>
          </div>
        </div>

        <div className="field">
          <label>Amount (₹)</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} inputMode="numeric" />
        </div>

        <div className="field">
          <label>Account</label>
          <select value={accountId} onChange={(e) => setAccountId(Number(e.target.value))}>
            {accounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        {(sign === 1 || sign === -1) && (
          <div className="field">
            <label>{sign === 1 ? 'Income source' : 'Category'}</label>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '9px 6px' }}>
              {(sign === 1 ? incomeTags : selectableCategories).map((c) => {
                const selected = categoryId === c.id;
                return (
                  <button key={c.id} className={`category-chip ${selected ? 'selected' : ''}`} onClick={() => { haptics.light(); setCategoryId(c.id!); }}>
                    <div
                      className="swatch"
                      style={
                        selected
                          ? { background: `${c.color}2e`, borderColor: c.color }
                          : { background: 'var(--card-bg)', borderColor: 'var(--hairline)' }
                      }
                    >
                      {c.emoji === '•••' ? <DotsIcon /> : c.emoji}
                    </div>
                    <span className="label">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div className="field">
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <div className="field">
          <label>Note</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="Optional" />
        </div>

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} disabled={!canSave} onClick={handleSave}>
          Save Changes
        </button>
      </div>
    </div>
  );
}
