import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Sip } from '../db/db';
import { CloseIcon, TrashIcon } from './Icons';
import { haptics } from '../lib/haptics';
import {
  requestNotificationPermission,
  scheduleSipReminder,
  cancelSipReminder,
} from '../lib/notifications';

export function SipModal({
  sip,
  defaultInvestmentAccountId,
  onClose,
}: {
  sip?: Sip;
  defaultInvestmentAccountId?: number;
  onClose: () => void;
}) {
  const isEditing = sip != null;
  const bankAccounts = useLiveQuery(() => db.accounts.where('type').equals('bank').toArray(), []);
  const investmentAccounts = useLiveQuery(() => db.accounts.where('type').equals('investment').toArray(), []);

  const [fundName, setFundName] = useState(sip?.fundName ?? '');
  const [emoji, setEmoji] = useState(sip?.emoji ?? '📈');
  const [amount, setAmount] = useState(String(sip?.amount ?? ''));
  const [sipDay, setSipDay] = useState(String(sip?.sipDay ?? 1));
  const [accountId, setAccountId] = useState<number | null>(sip?.accountId ?? null);
  const [investmentAccountId, setInvestmentAccountId] = useState<number | null>(
    sip?.investmentAccountId ?? defaultInvestmentAccountId ?? null,
  );
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  const canSave = fundName.trim().length > 0 && Number(amount) > 0;

  async function handleSave() {
    if (!canSave) return;
    const day = Math.min(Math.max(Number(sipDay) || 1, 1), 31);
    const payload = {
      fundName: fundName.trim(),
      emoji: emoji.trim() || '📈',
      amount: Number(amount) || 0,
      sipDay: day,
      accountId,
      investmentAccountId,
      active: sip?.active ?? true,
      createdAt: sip?.createdAt ?? new Date().toISOString().slice(0, 10),
    };

    let id: number;
    if (isEditing && sip?.id != null) {
      await db.sips.update(sip.id, payload);
      id = sip.id;
    } else {
      id = await db.sips.add(payload);
    }

    if (payload.active) {
      const granted = await requestNotificationPermission();
      if (granted) await scheduleSipReminder(id, payload.fundName, payload.amount, payload.sipDay);
    } else {
      await cancelSipReminder(id);
    }

    haptics.success();
    onClose();
  }

  async function handleToggleActive() {
    if (!isEditing || sip?.id == null) return;
    const nextActive = !sip.active;
    await db.sips.update(sip.id, { active: nextActive });
    if (nextActive) {
      const granted = await requestNotificationPermission();
      if (granted) await scheduleSipReminder(sip.id, sip.fundName, sip.amount, sip.sipDay);
    } else {
      await cancelSipReminder(sip.id);
    }
    haptics.light();
    onClose();
  }

  async function handleDelete() {
    if (!isEditing || sip?.id == null) return;
    await cancelSipReminder(sip.id);
    await db.sips.delete(sip.id);
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>{isEditing ? 'Edit SIP' : 'Add SIP'}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>Fund name</label>
          <input value={fundName} onChange={(e) => setFundName(e.target.value)} placeholder="e.g. Motilal Oswal Midcap Fund" autoFocus />
        </div>

        <div className="field">
          <label>Emoji</label>
          <input value={emoji} onChange={(e) => setEmoji(e.target.value)} placeholder="📈" maxLength={4} />
        </div>

        <div className="field">
          <label>Amount (₹)</label>
          <input value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))} placeholder="5000" inputMode="numeric" />
        </div>

        <div className="field">
          <label>Debits on (day of month)</label>
          <input
            value={sipDay}
            onChange={(e) => setSipDay(e.target.value.replace(/[^0-9]/g, ''))}
            placeholder="1"
            inputMode="numeric"
          />
        </div>

        <div className="field">
          <label>Debit account</label>
          <select value={accountId ?? ''} onChange={(e) => setAccountId(e.target.value ? Number(e.target.value) : null)} style={{ width: '100%' }}>
            <option value="">Not sure / cash</option>
            {bankAccounts?.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <div className="field">
          <label>Tracks toward (investment account)</label>
          <select
            value={investmentAccountId ?? ''}
            onChange={(e) => setInvestmentAccountId(e.target.value ? Number(e.target.value) : null)}
            style={{ width: '100%' }}
          >
            <option value="">None</option>
            {investmentAccounts?.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>

        <button className="btn-primary" style={{ marginTop: 6, opacity: canSave ? 1 : 0.5 }} onClick={handleSave} disabled={!canSave}>
          {isEditing ? 'Save Changes' : 'Add SIP'}
        </button>

        {isEditing && (
          <>
            <button
              className="card"
              style={{ marginTop: 10, width: '100%', height: 48, borderRadius: 16, fontSize: 13, fontWeight: 600, color: 'rgba(var(--text-rgb),0.6)' }}
              onClick={handleToggleActive}
            >
              {sip!.active ? 'Pause SIP' : 'Resume SIP'}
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
