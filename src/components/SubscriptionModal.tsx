import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Subscription } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';
import { haptics } from '../lib/haptics';
import {
  requestNotificationPermission,
  scheduleSubscriptionRenewal,
  cancelSubscriptionRenewal,
} from '../lib/notifications';

export function SubscriptionModal({
  subscription,
  prefill,
  onClose,
}: {
  subscription?: Subscription;
  prefill?: { amount: number; categoryId: number | null; renewalDay: number };
  onClose: () => void;
}) {
  const isEditing = subscription != null;
  const categories = useLiveQuery(() => db.categories.where('kind').equals('expense').toArray(), []);

  const [name, setName] = useState(subscription?.name ?? '');
  const [emoji, setEmoji] = useState(subscription?.emoji ?? '🔁');
  const [amount, setAmount] = useState(String(subscription?.amount ?? prefill?.amount ?? ''));
  const [categoryId, setCategoryId] = useState<number | null>(subscription?.categoryId ?? prefill?.categoryId ?? null);
  const [renewalDay, setRenewalDay] = useState(String(subscription?.renewalDay ?? prefill?.renewalDay ?? 1));
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = name.trim().length > 0 && Number(amount) > 0;

  async function handleSave() {
    if (!canSave) return;
    const day = Math.min(Math.max(Number(renewalDay) || 1, 1), 31);
    const payload = {
      name: name.trim(),
      emoji: emoji.trim() || '🔁',
      amount: Number(amount) || 0,
      categoryId,
      renewalDay: day,
      active: subscription?.active ?? true,
      createdAt: subscription?.createdAt ?? new Date().toISOString().slice(0, 10),
    };

    let id: number;
    if (isEditing && subscription?.id != null) {
      await db.subscriptions.update(subscription.id, payload);
      id = subscription.id;
    } else {
      id = await db.subscriptions.add(payload);
    }

    if (payload.active) {
      const granted = await requestNotificationPermission();
      if (granted) await scheduleSubscriptionRenewal(id, payload.name, payload.amount, payload.renewalDay);
    } else {
      await cancelSubscriptionRenewal(id);
    }

    haptics.success();
    onClose();
  }

  async function handleToggleActive() {
    if (!isEditing || subscription?.id == null) return;
    const nextActive = !subscription.active;
    await db.subscriptions.update(subscription.id, { active: nextActive });
    if (nextActive) {
      const granted = await requestNotificationPermission();
      if (granted) await scheduleSubscriptionRenewal(subscription.id, subscription.name, subscription.amount, subscription.renewalDay);
    } else {
      await cancelSubscriptionRenewal(subscription.id);
    }
    haptics.light();
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || subscription?.id == null) return;
    await cancelSubscriptionRenewal(subscription.id);
    await db.subscriptions.delete(subscription.id);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit Subscription' : 'Confirm Subscription'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Name</label>
          <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Netflix" autoFocus />
        </div>

        <div className="field">
          <label>Emoji</label>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="🔁" maxLength={4} />
        </div>

        <div className="field">
          <label>Amount (₹)</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="199" inputMode="numeric" />
        </div>

        <div className="field">
          <label>Category</label>
          <select value={categoryId ?? ''} onChange={(e) => setCategoryId(e.target.value ? Number(e.target.value) : null)} style={{ width: '100%' }}>
            <option value="">Uncategorized</option>
            {categories?.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Renews on (day of month)</label>
          <input
            value={renewalDay}
            onChange={(e) => setRenewalDay(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="1"
            inputMode="numeric"
          />
        </div>

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Confirm Subscription'}
        </button>

        {isEditing && (
          <>
            <button
              className="card"
              style={{ marginTop: 10, width: '100%', height: 48, borderRadius: 16, fontSize: 13, fontWeight: 600, color: 'rgba(var(--text-rgb),0.6)' }}
              onClick={handleToggleActive}
            >
              {subscription!.active ? 'Mark as Cancelled' : 'Reactivate'}
            </button>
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
              {confirmingDelete ? 'Tap again to permanently delete' : 'Delete'}
            </button>
          </>
        )}
      </div>
    </div>
  );
}
