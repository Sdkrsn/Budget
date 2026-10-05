import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Owe } from '../db/db';
import { GearIcon, HomeIcon, PlusIcon, SwapIcon } from '../components/Icons';
import { OweModal } from '../components/OweModal';
import { formatINR, formatRelativeDate } from '../lib/format';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { haptics } from '../lib/haptics';
import { addOweLeg, removeOweLegs } from '../lib/ledger';
import { OweSettleModal } from '../components/OweSettleModal';

export function Owe() {
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [editingOwe, setEditingOwe] = useState<Owe | null>(null);
  const [settlingOwe, setSettlingOwe] = useState<Owe | null>(null);
  const owes = useLiveQuery(() => db.owes.toArray(), []);

  if (!owes) return null;

  const active = owes.filter((o) => !o.settled).sort((a, b) => (a.date < b.date ? 1 : -1));
  const settled = owes.filter((o) => o.settled).sort((a, b) => (a.date < b.date ? 1 : -1));

  const owedToMe = active.filter((o) => o.direction === 'they_owe_me').reduce((sum, o) => sum + o.amount, 0);
  const iOwe = active.filter((o) => o.direction === 'i_owe_them').reduce((sum, o) => sum + o.amount, 0);

  async function reopen(o: Owe) {
    haptics.light();
    await removeOweLegs(o.id!, 'settle');
    await db.owes.update(o.id!, { settled: false, settleAccountId: undefined });
  }

  function onSettleTap(o: Owe) {
    if (o.settled) reopen(o);
    else setSettlingOwe(o);
  }

  return (
    <div className="grain screen">
      <div className="screen-fixed" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Owe</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <PrivacyToggle />
            <button className="card icon-btn" onClick={() => navigate('/')}>
              <HomeIcon />
            </button>
            <button className="card icon-btn" onClick={() => navigate('/settings')}>
              <GearIcon />
            </button>
          </div>
        </div>

        <div style={{ display: 'flex', gap: 10, marginTop: 16 }}>
          <div style={{ flex: 1, borderRadius: 18, padding: 14, background: '#1c8f5c', color: '#ffffff' }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>You're owed</div>
            <div className="display tabular" style={{ fontSize: 20, fontWeight: 700, marginTop: 5 }}>{formatINR(owedToMe)}</div>
          </div>
          <div style={{ flex: 1, borderRadius: 18, padding: 14, background: '#c23a2e', color: '#ffffff' }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.75)', fontWeight: 600 }}>You owe</div>
            <div className="display tabular" style={{ fontSize: 20, fontWeight: 700, marginTop: 5 }}>{formatINR(iOwe)}</div>
          </div>
        </div>
      </div>

      <div className="screen-scroll">
        {active.length === 0 && settled.length === 0 ? (
          <div className="card" style={{ borderRadius: 22, padding: '32px 24px', marginTop: 8, textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 16, background: 'rgba(163,118,63,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <SwapIcon size={22} color="#a3763f" />
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>Nothing tracked yet</div>
            <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.4)', marginTop: 6, lineHeight: 1.5 }}>
              Add who you lent money to, or who you owe — settle it once it's paid back.
            </div>
            <button className="btn-primary" style={{ marginTop: 18 }} onClick={() => setShowAdd(true)}>
              Add IOU
            </button>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                {active.map((o) => (
                  <div key={o.id} className="card" style={{ borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 12 }}>
                    <button style={{ flex: 1, minWidth: 0, textAlign: 'left' }} onClick={() => setEditingOwe(o)}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{o.person}</div>
                      <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>
                        {o.direction === 'they_owe_me' ? 'Owes you' : 'You owe'} · {formatRelativeDate(o.date)}{o.note ? ` · ${o.note}` : ''}
                      </div>
                    </button>
                    <div className="tabular" style={{ fontSize: 14, fontWeight: 700, color: o.direction === 'they_owe_me' ? 'var(--positive)' : 'var(--negative)', flexShrink: 0 }}>
                      {formatINR(o.amount)}
                    </div>
                    <button
                      className="pill"
                      style={{ padding: '6px 12px', fontSize: 11, fontWeight: 600, flexShrink: 0 }}
                      onClick={() => onSettleTap(o)}
                    >
                      Settle
                    </button>
                  </div>
                ))}
              </div>
            )}

            <button className="btn-ghost" style={{ marginTop: active.length > 0 ? 12 : 4 }} onClick={() => setShowAdd(true)}>
              <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
              Add IOU
            </button>

            {settled.length > 0 && (
              <div style={{ marginTop: 26 }}>
                <div className="section-title" style={{ marginBottom: 10, opacity: 0.6 }}>Settled</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {settled.map((o) => (
                    <div key={o.id} className="card" style={{ borderRadius: 16, padding: 12, display: 'flex', alignItems: 'center', gap: 12, opacity: 0.55 }}>
                      <button style={{ flex: 1, minWidth: 0, textAlign: 'left' }} onClick={() => setEditingOwe(o)}>
                        <div style={{ fontSize: 13, fontWeight: 600, textDecoration: 'line-through' }}>{o.person}</div>
                        <div style={{ fontSize: 10, color: 'rgba(var(--text-rgb),0.4)', marginTop: 1 }}>
                          {o.direction === 'they_owe_me' ? 'Owed you' : 'You owed'} · {formatRelativeDate(o.date)}
                        </div>
                      </button>
                      <div className="tabular" style={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(var(--text-rgb),0.4)', flexShrink: 0 }}>
                        {formatINR(o.amount)}
                      </div>
                      <button
                        className="pill"
                        style={{ padding: '5px 10px', fontSize: 10.5, fontWeight: 600, flexShrink: 0 }}
                        onClick={() => onSettleTap(o)}
                      >
                        Reopen
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {showAdd && <OweModal onClose={() => setShowAdd(false)} />}
      {editingOwe && <OweModal owe={editingOwe} onClose={() => setEditingOwe(null)} />}
      {settlingOwe && <OweSettleModal owe={settlingOwe} onClose={() => setSettlingOwe(null)} />}
    </div>
  );
}
