import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Subscription } from '../db/db';
import { GearIcon, HomeIcon, RepeatIcon, ChevronRightIcon, PlusIcon } from '../components/Icons';
import { SubscriptionModal } from '../components/SubscriptionModal';
import { formatINR, formatRelativeDate } from '../lib/format';
import { detectSubscriptions, isCandidateConfirmed, type SubscriptionCandidate } from '../lib/subscriptions';
import { isSubscriptionCandidateDismissed, dismissSubscriptionCandidate } from '../lib/settings';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { haptics } from '../lib/haptics';

export function Subscriptions() {
  const navigate = useNavigate();
  const [editingSub, setEditingSub] = useState<Subscription | null>(null);
  const [confirmingCandidate, setConfirmingCandidate] = useState<SubscriptionCandidate | null>(null);
  const [addingNew, setAddingNew] = useState(false);
  const [, forceRerender] = useState(0);

  const subscriptions = useLiveQuery(() => db.subscriptions.toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);

  if (!subscriptions || !categories || !transactions) return null;

  const catMap: Record<number, (typeof categories)[number]> = {};
  for (const c of categories) if (c.id != null) catMap[c.id] = c;

  const active = subscriptions.filter((s) => s.active).sort((a, b) => a.renewalDay - b.renewalDay);
  const cancelled = subscriptions.filter((s) => !s.active);
  const monthlyTotal = active.reduce((sum, s) => sum + s.amount, 0);

  const candidates = detectSubscriptions(transactions).filter(
    (c) => !isCandidateConfirmed(c, subscriptions) && !isSubscriptionCandidateDismissed(c.categoryId, c.amount)
  );

  function handleDismiss(c: SubscriptionCandidate) {
    haptics.light();
    dismissSubscriptionCandidate(c.categoryId, c.amount);
    forceRerender((n) => n + 1);
  }

  return (
    <div className="grain screen">
      <div className="screen-fixed" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Subscriptions</div>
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

        <div style={{ borderRadius: 24, padding: '20px 22px', marginTop: 16, background: 'linear-gradient(135deg,#6237d6,#3f1f9e)', color: '#ffffff' }}>
          <div style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>
            Monthly subscriptions
          </div>
          <div className="display tabular" style={{ fontSize: 32, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6 }}>
            {formatINR(monthlyTotal)}
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.65)', marginTop: 4 }}>
            {active.length} active subscription{active.length === 1 ? '' : 's'}
          </div>
        </div>
      </div>

      <div className="screen-scroll">
        <button className="btn-ghost" style={{ marginTop: 8, marginBottom: 14 }} onClick={() => setAddingNew(true)}>
          <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
          Add subscription
        </button>
        {active.length === 0 && candidates.length === 0 && cancelled.length === 0 ? (
          <div className="card" style={{ borderRadius: 22, padding: '32px 24px', marginTop: 8, textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 16, background: 'rgba(144,133,233,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <RepeatIcon size={20} color="#9085e9" />
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>Nothing detected yet</div>
            <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.4)', marginTop: 6, lineHeight: 1.5 }}>
              Once the same amount shows up in the same category across two different months, it'll show up here as a candidate.
            </div>
          </div>
        ) : (
          <>
            {active.length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginTop: 4 }}>
                {active.map((s) => (
                  <button key={s.id} className="card" style={{ borderRadius: 18, padding: 14, display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left' }} onClick={() => setEditingSub(s)}>
                    <div style={{ width: 38, height: 38, borderRadius: 13, background: 'rgba(144,133,233,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                      {s.emoji}
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{s.name}</div>
                      <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>
                        {s.categoryId != null ? `${catMap[s.categoryId]?.name} · ` : ''}Renews on the {s.renewalDay}
                        {s.renewalDay === 1 ? 'st' : s.renewalDay === 2 ? 'nd' : s.renewalDay === 3 ? 'rd' : 'th'}
                      </div>
                    </div>
                    <div className="tabular" style={{ fontSize: 14, fontWeight: 700, flexShrink: 0 }}>{formatINR(s.amount)}</div>
                    <ChevronRightIcon color="rgba(var(--text-rgb),0.3)" />
                  </button>
                ))}
              </div>
            )}

            {candidates.length > 0 && (
              <div style={{ marginTop: active.length > 0 ? 24 : 4 }}>
                <div className="section-title" style={{ marginBottom: 10 }}>Detected</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                  {candidates.map((c, i) => (
                    <div key={i} className="card" style={{ borderRadius: 18, padding: 14 }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                        <div style={{ width: 38, height: 38, borderRadius: 13, background: 'rgba(var(--text-rgb),0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>
                          {c.categoryId != null ? catMap[c.categoryId]?.emoji : '•••'}
                        </div>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontSize: 13, fontWeight: 600 }}>
                            {c.categoryId != null ? catMap[c.categoryId]?.name : 'Uncategorized'}
                          </div>
                          <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>
                            Seen {c.count}× · last {formatRelativeDate(c.lastDate)}
                          </div>
                        </div>
                        <div className="tabular" style={{ fontSize: 14, fontWeight: 700, flexShrink: 0 }}>{formatINR(c.amount)}</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, marginTop: 12, paddingTop: 12, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
                        <button className="pill" style={{ flex: 1, justifyContent: 'center', background: 'var(--ink)', color: 'var(--accent)', fontWeight: 700 }} onClick={() => setConfirmingCandidate(c)}>
                          It's a subscription
                        </button>
                        <button className="pill" style={{ flex: 1, justifyContent: 'center' }} onClick={() => handleDismiss(c)}>
                          Not a subscription
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {cancelled.length > 0 && (
              <div style={{ marginTop: 24 }}>
                <div className="section-title" style={{ marginBottom: 10, opacity: 0.6 }}>Cancelled</div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  {cancelled.map((s) => (
                    <button key={s.id} className="card" style={{ borderRadius: 16, padding: 12, display: 'flex', alignItems: 'center', gap: 12, width: '100%', textAlign: 'left', opacity: 0.55 }} onClick={() => setEditingSub(s)}>
                      <div style={{ fontSize: 15, flexShrink: 0 }}>{s.emoji}</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 13, fontWeight: 600, textDecoration: 'line-through' }}>{s.name}</div>
                      </div>
                      <div className="tabular" style={{ fontSize: 12.5, fontWeight: 600, color: 'rgba(var(--text-rgb),0.4)' }}>{formatINR(s.amount)}</div>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {addingNew && <SubscriptionModal onClose={() => setAddingNew(false)} />}
      {editingSub && <SubscriptionModal subscription={editingSub} onClose={() => setEditingSub(null)} />}
      {confirmingCandidate && (
        <SubscriptionModal
          prefill={{
            amount: confirmingCandidate.amount,
            categoryId: confirmingCandidate.categoryId,
            renewalDay: Number(confirmingCandidate.lastDate.slice(8, 10)),
          }}
          onClose={() => setConfirmingCandidate(null)}
        />
      )}
    </div>
  );
}
