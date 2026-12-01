import { useState } from 'react';
import { db, type Account, type AccountType, type SpendRole } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';

const dotColors = ['#3987e5', '#199e70', '#c98500', '#d55181', '#9085e9', '#4fd1c5'];
const icons = ['🏦', '💳', '📈', '💰', '🏧', '💵', '🪙', '🏛️'];
const ROLES: { value: SpendRole; label: string }[] = [
  { value: 'spending', label: 'Spending' },
  { value: 'goals', label: 'Goals' },
  { value: 'emergency', label: 'Emergency' },
];

function defaultIconFor(type: AccountType): string {
  return type === 'credit_card' ? '💳' : type === 'investment' ? '📈' : '🏦';
}

export function AccountModal({
  account,
  defaultType = 'bank',
  onClose,
}: {
  account?: Account;
  defaultType?: AccountType;
  onClose: () => void;
}) {
  const isEditing = account != null;
  const [name, setName] = useState(account?.name ?? '');
  const [type, setType] = useState<AccountType>(account?.type ?? defaultType);
  const [last4, setLast4] = useState(account?.last4 ?? '');
  const [balance, setBalance] = useState(account ? String(account.balance) : '');
  const [investedAmount, setInvestedAmount] = useState(account?.investedAmount != null ? String(account.investedAmount) : '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [dotColor, setDotColor] = useState(account?.dotColor ?? dotColors[Math.floor(Math.random() * dotColors.length)]);
  const [icon, setIcon] = useState(account?.icon ?? defaultIconFor(type));
  const [spendRole, setSpendRole] = useState<SpendRole | undefined>(account?.spendRole);

  const canSave = name.trim().length > 0 && balance.trim().length > 0;

  async function handleSave() {
    if (!canSave) return;
    const payload = {
      name: name.trim(),
      type,
      last4: last4.trim() || '0000',
      balance: Number(balance) || 0,
      dotColor,
      icon,
      spendRole: type === 'bank' ? spendRole : undefined,
      ...(type === 'investment' ? { investedAmount: Number(investedAmount) || 0 } : { investedAmount: undefined }),
    };
    if (isEditing && account?.id != null) {
      await db.accounts.update(account.id, payload);
    } else {
      await db.accounts.add(payload);
    }
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || account?.id == null) return;
    await db.transaction('rw', db.accounts, db.transactions, async () => {
      await db.transactions.where('accountId').equals(account.id!).delete();
      await db.accounts.delete(account.id!);
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit Account' : 'Add Account'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Axis Bank" />
        </div>

        <div className="field">
          <label>Type</label>
          <select value={type} onChange={(e) => setType(e.target.value as AccountType)}>
            <option value="bank">Bank / Savings</option>
            <option value="credit_card">Credit Card</option>
            <option value="investment">Investment</option>
          </select>
        </div>

        {type === 'bank' && (
          <div className="field">
            <label>Role (for Safe to Spend)</label>
            <div style={{ display: 'flex', gap: 8 }}>
              {ROLES.map((r) => (
                <button
                  key={r.value}
                  onClick={() => setSpendRole(spendRole === r.value ? undefined : r.value)}
                  style={{
                    flex: 1, padding: '9px 0', borderRadius: 12, fontSize: 11.5, fontWeight: 600, textAlign: 'center',
                    background: spendRole === r.value ? 'var(--ink)' : 'rgba(var(--text-rgb),0.06)',
                    color: spendRole === r.value ? 'var(--accent)' : 'rgba(var(--text-rgb),0.6)',
                    border: '1.5px solid transparent',
                  }}
                >
                  {r.label}
                </button>
              ))}
            </div>
            <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.35)', marginTop: 6, lineHeight: 1.4 }}>
              Spending accounts count toward Safe to Spend. Goals and Emergency money stays out of it.
            </div>
          </div>
        )}

        <div className="field">
          <label>Icon</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {icons.map((i) => (
              <button
                key={i}
                onClick={() => setIcon(i)}
                style={{
                  width: 38, height: 38, borderRadius: 12, fontSize: 17, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: icon === i ? 'rgba(144,133,233,0.22)' : 'rgba(var(--text-rgb),0.06)',
                  border: icon === i ? '1.5px solid rgba(144,133,233,0.6)' : '1.5px solid transparent',
                }}
              >
                {i}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Color</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {dotColors.map((c) => (
              <button
                key={c}
                onClick={() => setDotColor(c)}
                style={{
                  width: 32, height: 32, borderRadius: '50%', background: c,
                  border: dotColor === c ? '2.5px solid #fff' : '2.5px solid transparent',
                  boxShadow: dotColor === c ? '0 0 0 2px rgba(0,0,0,0.4)' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <div className="field">
          <label>{type === 'investment' ? 'Nickname (e.g. MF)' : 'Last 4 digits'}</label>
          <input value={last4} onChange={(e) => setLast4(e.target.value)} placeholder="4521" maxLength={6} />
        </div>

        <div className="field">
          <label>{type === 'credit_card' ? 'Outstanding amount' : type === 'investment' ? 'Current value' : 'Balance'}</label>
          <input value={balance} onChange={(e) => setBalance(e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" inputMode="numeric" />
        </div>

        {type === 'investment' && (
          <div className="field">
            <label>Amount invested</label>
            <input value={investedAmount} onChange={(e) => setInvestedAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" inputMode="numeric" />
          </div>
        )}

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Save Account'}
        </button>

        {isEditing && (
          <button
            className="card"
            style={{
              marginTop: 10, width: '100%', height: 48, borderRadius: 16, fontSize: 13, fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 7,
              color: confirmingDelete ? 'var(--negative)' : 'rgba(var(--text-rgb),0.5)',
            }}
            onClick={() => (confirmingDelete ? handleDelete() : setConfirmingDelete(true))}
          >
            <TrashIcon size={13} color={confirmingDelete ? 'var(--negative)' : 'rgba(var(--text-rgb),0.5)'} />
            {confirmingDelete ? 'Tap again to permanently delete' : 'Delete Account'}
          </button>
        )}
      </div>
    </div>
  );
}
