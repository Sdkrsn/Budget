import { useState } from 'react';
import { db, type Account } from '../db/db';
import { CloseIcon } from './Icons';

export function QuickUpdateValueModal({ account, onClose }: { account: Account; onClose: () => void }) {
  const [value, setValue] = useState(String(account.balance));
  const canSave = value.trim().length > 0;

  async function handleSave() {
    if (!canSave || account.id == null) return;
    await db.accounts.update(account.id, { balance: Number(value) || 0 });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Update {account.name}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>
        <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.45)', marginBottom: 14, lineHeight: 1.5 }}>
          Check the current value in Groww and pop it in here — no login needed.
        </div>
        <div className="field">
          <label>Current value</label>
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="0"
            inputMode="numeric"
            autoFocus
          />
        </div>
        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          Update Value
        </button>
      </div>
    </div>
  );
}
