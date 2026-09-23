import { useState } from 'react';
import { db, type Goal } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';

const emojis = ['📱', '🏠', '✈️', '🚗', '💍', '🎓', '🏖️', '💻', '🎸', '🩺', '🐣', '🎯'];

export function GoalModal({ goal, onClose }: { goal?: Goal; onClose: () => void }) {
  const isEditing = goal != null;
  const [name, setName] = useState(goal?.name ?? '');
  const [emoji, setEmoji] = useState(goal?.emoji ?? emojis[0]);
  const [targetAmount, setTargetAmount] = useState(goal ? String(goal.targetAmount) : '');
  const [savedAmount, setSavedAmount] = useState(goal ? String(goal.savedAmount) : '0');
  const [targetDate, setTargetDate] = useState(goal?.targetDate ?? '');
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = name.trim().length > 0 && Number(targetAmount) > 0;

  async function handleSave() {
    if (!canSave) return;
    const payload = {
      name: name.trim(),
      emoji,
      targetAmount: Number(targetAmount) || 0,
      savedAmount: Number(savedAmount) || 0,
      targetDate: targetDate || undefined,
      createdAt: goal?.createdAt ?? new Date().toISOString().slice(0, 10),
    };
    if (isEditing && goal?.id != null) {
      await db.goals.update(goal.id, payload);
    } else {
      await db.goals.add(payload);
    }
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || goal?.id == null) return;
    await db.goals.delete(goal.id);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit Goal' : 'New Goal'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. iPhone 17" />
        </div>

        <div className="field">
          <label>Icon</label>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {emojis.map((e) => (
              <button
                key={e}
                onClick={() => setEmoji(e)}
                style={{
                  width: 38, height: 38, borderRadius: 12, fontSize: 17, display: 'flex', alignItems: 'center', justifyContent: 'center',
                  background: emoji === e ? 'rgba(144,133,233,0.22)' : 'rgba(var(--text-rgb),0.06)',
                  border: emoji === e ? '1.5px solid rgba(144,133,233,0.6)' : '1.5px solid transparent',
                }}
              >
                {e}
              </button>
            ))}
          </div>
        </div>

        <div className="field">
          <label>Target amount (₹)</label>
          <input value={targetAmount} onChange={(e) => setTargetAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="80000" inputMode="numeric" />
        </div>

        <div className="field">
          <label>Already saved (₹)</label>
          <input value={savedAmount} onChange={(e) => setSavedAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="0" inputMode="numeric" />
        </div>

        <div className="field">
          <label>Target date (optional)</label>
          <input type="date" value={targetDate} onChange={(e) => setTargetDate(e.target.value)} />
        </div>

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Save Goal'}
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
            {confirmingDelete ? 'Tap again to permanently delete' : 'Delete Goal'}
          </button>
        )}
      </div>
    </div>
  );
}
