import { useState } from 'react';
import { db, type Goal } from '../db/db';
import { CloseIcon } from './Icons';
import { haptics } from '../lib/haptics';

export function ContributeGoalModal({ goal, onClose }: { goal: Goal; onClose: () => void }) {
  const [amount, setAmount] = useState('');
  const canSave = Number(amount) > 0;

  async function handleSave() {
    if (!canSave || goal.id == null) return;
    await db.goals.update(goal.id, { savedAmount: goal.savedAmount + Number(amount) });
    haptics.success();
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 14 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Add to {goal.name}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>
        <div className="field">
          <label>Amount (₹)</label>
          <input
            value={amount}
            onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="0"
            inputMode="numeric"
            autoFocus
          />
        </div>
        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          Add to Goal
        </button>
      </div>
    </div>
  );
}
