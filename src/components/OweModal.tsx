import { useState } from 'react';
import { db, type Owe, type OweDirection } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';
import { haptics } from '../lib/haptics';

export function OweModal({ owe, onClose }: { owe?: Owe; onClose: () => void }) {
  const isEditing = owe != null;
  const [person, setPerson] = useState(owe?.person ?? '');
  const [amount, setAmount] = useState(owe ? String(owe.amount) : '');
  const [direction, setDirection] = useState<OweDirection>(owe?.direction ?? 'they_owe_me');
  const [note, setNote] = useState(owe?.note ?? '');
  const [date, setDate] = useState(owe?.date ?? new Date().toISOString().slice(0, 10));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = person.trim().length > 0 && Number(amount) > 0;

  async function handleSave() {
    if (!canSave) return;
    const payload = {
      person: person.trim(),
      amount: Number(amount) || 0,
      direction,
      note: note.trim() || undefined,
      date,
      settled: owe?.settled ?? false,
    };
    if (isEditing && owe?.id != null) {
      await db.owes.update(owe.id, payload);
    } else {
      await db.owes.add(payload);
    }
    haptics.success();
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || owe?.id == null) return;
    await db.owes.delete(owe.id);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit IOU' : 'New IOU'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Who</label>
          <input value={person} onChange={(e) => setPerson(e.target.value)} placeholder="e.g. Rahul" autoFocus />
        </div>

        <div className="field">
          <label>Direction</label>
          <div style={{ display: 'flex', gap: 8 }}>
            <button
              className={`pill ${direction === 'they_owe_me' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center', padding: '10px 0' }}
              onClick={() => { haptics.light(); setDirection('they_owe_me'); }}
            >
              They owe me
            </button>
            <button
              className={`pill ${direction === 'i_owe_them' ? 'active' : ''}`}
              style={{ flex: 1, justifyContent: 'center', padding: '10px 0' }}
              onClick={() => { haptics.light(); setDirection('i_owe_them'); }}
            >
              I owe them
            </button>
          </div>
        </div>

        <div className="field">
          <label>Amount (₹)</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="500" inputMode="numeric" />
        </div>

        <div className="field">
          <label>Note (optional)</label>
          <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Dinner split" />
        </div>

        <div className="field">
          <label>Date</label>
          <input type="date" value={date} onChange={(e) => setDate(e.target.value)} />
        </div>

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Save IOU'}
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
            {confirmingDelete ? 'Tap again to permanently delete' : 'Delete IOU'}
          </button>
        )}
      </div>
    </div>
  );
}
