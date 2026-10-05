import { useState } from 'react';
import { db, type Category } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';

// A validated categorical palette (passes CVD-separation + contrast checks against the app's
// dark surface) — see PLAN.md for the validation run. #6f6e78 is a deliberate neutral for
// "everything else"-style categories, not a competing hue.
const SWATCHES = ['#3987e5', '#d95926', '#199e70', '#c98500', '#d55181', '#9085e9', '#e66767', '#008300', '#2a93b0', '#6f6e78'];

export function CategoryModal({
  category,
  kind = 'expense',
  onClose,
  onCreated,
}: {
  category?: Category;
  kind?: 'expense' | 'income';
  onClose: () => void;
  onCreated?: (id: number) => void;
}) {
  const isEditing = category != null;
  const [name, setName] = useState(category?.name ?? '');
  const [emoji, setEmoji] = useState(category?.emoji ?? '🏷️');
  const [color, setColor] = useState(category?.color ?? SWATCHES[0]);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = name.trim().length > 0;

  async function handleSave() {
    if (!canSave) return;
    if (isEditing && category?.id != null) {
      await db.categories.update(category.id, { name: name.trim(), emoji: emoji.trim() || '🏷️', color });
    } else {
      const id = await db.categories.add({
        name: name.trim(),
        emoji: emoji.trim() || '🏷️',
        color,
        kind,
        inSpendChart: kind === 'expense',
      });
      onCreated?.(id);
    }
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || category?.id == null) return;
    await db.transaction('rw', db.categories, db.transactions, async () => {
      await db.transactions.where('categoryId').equals(category.id!).modify({ categoryId: null });
      await db.categories.delete(category.id!);
    });
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit Category' : 'Add Category'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Pets" />
        </div>

        <div className="field">
          <label>Emoji</label>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🐾" maxLength={4} />
        </div>

        <div className="field">
          <label>Color</label>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 10 }}>
            {SWATCHES.map((s) => (
              <button
                key={s}
                onClick={() => setColor(s)}
                style={{
                  width: 32, height: 32, borderRadius: '50%', background: s,
                  border: color === s ? '2.5px solid #ffffff' : '2.5px solid transparent',
                  boxShadow: color === s ? '0 0 0 2px rgba(var(--text-rgb),0.15)' : 'none',
                }}
              />
            ))}
          </div>
        </div>

        <button className="btn-primary" style={{ marginTop: 10, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Add Category'}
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
            {confirmingDelete ? 'Tap again to delete (past transactions kept)' : 'Delete Category'}
          </button>
        )}
      </div>
    </div>
  );
}
