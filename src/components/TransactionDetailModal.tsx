import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Account, type Category, type Transaction } from '../db/db';
import { CloseIcon, DotsIcon, SwapIcon, TrashIcon } from './Icons';
import { formatINR, formatSigned } from '../lib/format';
import { deleteTransaction } from '../lib/ledger';
import { EditTransactionModal } from './EditTransactionModal';

export function TransactionDetailModal({
  transaction,
  account,
  category,
  onClose,
}: {
  transaction: Transaction;
  account?: Account;
  category?: Category;
  onClose: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const isTransfer = transaction.source === 'transfer';
  const isOwe = transaction.source === 'owe';
  const otherAccount = useLiveQuery(
    () => (isTransfer && transaction.transferAccountId != null ? db.accounts.get(transaction.transferAccountId) : undefined),
    [isTransfer, transaction.transferAccountId]
  );
  const dateObj = new Date(transaction.date + 'T00:00:00');
  const fullDate = dateObj.toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  async function handleDelete() {
    await deleteTransaction(transaction);
    onClose();
  }

  if (editing) {
    return <EditTransactionModal transaction={transaction} onClose={onClose} />;
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', justifyContent: 'flex-end' }}>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div style={{ textAlign: 'center', marginTop: -6 }}>
          <div
            style={{
              width: 56, height: 56, borderRadius: 18, margin: '0 auto', fontSize: 24,
              display: 'flex', alignItems: 'center', justifyContent: 'center',
              background: isTransfer ? 'rgba(144,133,233,0.16)' : `${category?.color ?? '#6f6e78'}22`,
            }}
          >
            {isTransfer ? <SwapIcon size={22} color="#9085e9" /> : category?.emoji === '•••' ? <DotsIcon size={20} /> : category?.emoji ?? '💳'}
          </div>
          <div
            className="tabular"
            style={{
              fontSize: 34, fontWeight: 800, letterSpacing: '-0.03em', marginTop: 12,
              color: isTransfer ? 'var(--text)' : transaction.sign === 1 ? 'var(--positive)' : '#ffffff',
            }}
          >
            {formatSigned(transaction.amount, transaction.sign)}
          </div>
          <div style={{ fontSize: 13, color: 'rgba(var(--text-rgb),0.5)', marginTop: 4 }}>
            {isTransfer
              ? (transaction.sign === 1 ? `Transfer from ${otherAccount?.name ?? 'account'}` : `Transfer to ${otherAccount?.name ?? 'account'}`)
              : (transaction.note ?? category?.name ?? 'Transaction')}
          </div>
        </div>

        <div className="receipt-divider" />

        {isTransfer ? (
          <div className="receipt-row">
            <span className="label">{transaction.sign === 1 ? 'From' : 'To'}</span>
            <span className="value">{otherAccount?.name ?? '—'}</span>
          </div>
        ) : (
          <div className="receipt-row">
            <span className="label">Category</span>
            <span className="value">{category?.name ?? 'Uncategorized'}</span>
          </div>
        )}
        <div className="receipt-row">
          <span className="label">Account</span>
          <span className="value">{account?.name ?? '—'}</span>
        </div>
        <div className="receipt-row">
          <span className="label">Date</span>
          <span className="value">{fullDate}</span>
        </div>
        <div className="receipt-row">
          <span className="label">Amount</span>
          <span className="value tabular">{formatINR(transaction.amount)}</span>
        </div>
        <div className="receipt-row">
          <span className="label">Source</span>
          <span className="value">{isTransfer ? 'Self transfer' : isOwe ? 'IOU (Owe tab)' : transaction.source === 'sms_auto' ? 'Auto-captured (SMS)' : 'Manual entry'}</span>
        </div>

        {transaction.rawSmsText && (
          <>
            <div className="receipt-divider" />
            <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.06em' }}>
              Original message
            </div>
            <div className="receipt-sms">{transaction.rawSmsText}</div>
          </>
        )}

        <div className="receipt-barcode" />

        {isOwe && (
          <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.45)', marginTop: 18, textAlign: 'center', lineHeight: 1.5 }}>
            Edit or delete this from the Owe tab — it keeps the IOU and its balance in sync.
          </div>
        )}

        {!isOwe && <div style={{ display: 'flex', gap: 10, marginTop: 20 }}>
          {!isTransfer && (
            <button
              className="card"
              style={{ flex: 1, height: 46, borderRadius: 14, fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
          )}
          <button
            className="card"
            style={{
              flex: 1, height: 46, borderRadius: 14, fontSize: 12.5, fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6,
              color: confirmingDelete ? 'var(--negative)' : 'var(--text)',
              background: confirmingDelete ? 'rgba(255,107,91,0.14)' : undefined,
              border: confirmingDelete ? '1px solid rgba(255,107,91,0.4)' : undefined,
            }}
            onClick={() => (confirmingDelete ? handleDelete() : setConfirmingDelete(true))}
          >
            <TrashIcon size={13} color={confirmingDelete ? 'var(--negative)' : 'var(--text)'} />
            {confirmingDelete ? 'Confirm delete' : 'Delete'}
          </button>
        </div>}
      </div>
    </div>
  );
}
