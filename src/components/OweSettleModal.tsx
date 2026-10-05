import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Owe } from '../db/db';
import { CloseIcon } from './Icons';
import { haptics } from '../lib/haptics';
import { addOweLeg } from '../lib/ledger';

export function OweSettleModal({ owe, onClose }: { owe: Owe; onClose: () => void }) {
  const accounts = useLiveQuery(() => db.accounts.where('type').notEqual('investment').toArray(), []);
  const [accountId, setAccountId] = useState<number | null>(owe.accountId ?? null);
  const label = owe.direction === 'they_owe_me' ? 'Repaid into account' : 'Paid back from account';

  async function handleSettle() {
    haptics.success();
    await db.owes.update(owe.id!, { settled: true, settleAccountId: accountId ?? undefined });
    if (accountId != null) {
      await addOweLeg(owe.id!, 'settle', accountId, owe.amount, owe.direction, owe.person, new Date().toISOString().slice(0, 10));
    }
    onClose();
  }

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal-sheet" onClick={(e) => e.stopPropagation()}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 18 }}>
          <div style={{ fontSize: 16, fontWeight: 600 }}>Settle {owe.person}</div>
          <button className="card icon-btn" style={{ width: 32, height: 32 }} onClick={onClose}>
            <CloseIcon size={14} />
          </button>
        </div>

        <div className="field">
          <label>{label}</label>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
            <button className={`card pill ${accountId == null ? 'active' : ''}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setAccountId(null)}>
              None
            </button>
            {accounts?.map((a) => (
              <button key={a.id} className={`card pill ${accountId === a.id ? 'active' : ''}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setAccountId(a.id!)}>
                {a.name}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.35)', marginTop: 6 }}>
            {accountId == null ? "Marks it settled without changing any balance." : 'Adds this repayment to that account right away.'}
          </div>
        </div>

        <button className="btn-primary" style={{ marginTop: 6 }} onClick={handleSettle}>
          Mark as settled
        </button>
      </div>
    </div>
  );
}
