import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Account } from '../db/db';
import { GearIcon, ChevronRightIcon, PlusIcon } from '../components/Icons';
import { AccountModal } from '../components/AccountModal';
import { formatINR, formatPercent, formatRelativeDate } from '../lib/format';
import { Money } from '../components/Money';
import { PrivacyToggle } from '../components/PrivacyToggle';

export function Accounts() {
  const navigate = useNavigate();
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.where('status').equals('confirmed').toArray(), []);

  if (!accounts || !transactions) return null;

  const lastActivityFor = (accountId: number) => {
    const tx = transactions
      .filter((t) => t.accountId === accountId)
      .sort((a, b) => (a.date === b.date ? (b.id! - a.id!) : a.date < b.date ? 1 : -1))[0];
    if (!tx) return 'No activity yet';
    return `${tx.note ?? 'Transaction'} · ${formatRelativeDate(tx.date)}`;
  };

  const banks = accounts.filter((a) => a.type === 'bank');
  const investments = accounts.filter((a) => a.type === 'investment');
  const cards = accounts.filter((a) => a.type === 'credit_card');

  return (
    <div className="grain screen">
      <div className="glow-hero" style={{ height: 220 }}>
        <div className="blob-b" />
        <div className="fade" />
      </div>
      <div className="glow-bottom">
        <div className="blob-c" />
        <div className="blob-d" />
      </div>

      <div className="screen-fixed" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em' }}>Accounts</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <PrivacyToggle />
            <button className="card icon-btn" onClick={() => navigate('/settings')}>
              <GearIcon />
            </button>
          </div>
        </div>
      </div>

      <div className="screen-scroll">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
          {banks.map((a) => (
            <button
              key={a.id}
              className="card"
              style={{ borderRadius: 20, padding: 15, display: 'flex', alignItems: 'center', gap: 13, width: '100%', textAlign: 'left' }}
              onClick={() => setEditingAccount(a)}
            >
              <div style={{ width: 42, height: 42, borderRadius: 13, background: 'rgba(255,255,255,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: a.icon ? 17 : 14, fontWeight: 700, color: a.dotColor, flexShrink: 0 }}>
                {a.icon ?? a.name.charAt(0)}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name}</div>
                  <Money className="tabular" style={{ fontSize: 14.5, fontWeight: 700 }}>{formatINR(a.balance)}</Money>
                </div>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.4)', marginTop: 3 }}>Savings · •••• {a.last4}</div>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.3)', marginTop: 5 }}>{lastActivityFor(a.id!)}</div>
              </div>
            </button>
          ))}

          {investments.map((a) => {
            const gainAmount = a.investedAmount != null ? a.balance - a.investedAmount : 0;
            const gainPct = a.investedAmount ? (gainAmount / a.investedAmount) * 100 : 0;
            return (
              <button key={a.id} className="card" style={{ borderRadius: 20, padding: 15, width: '100%', textAlign: 'left' }} onClick={() => setEditingAccount(a)}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                  <div style={{ width: 42, height: 42, borderRadius: 13, background: 'rgba(79,209,197,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>{a.icon ?? '📈'}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name} · Investments</div>
                      <Money className="tabular" style={{ fontSize: 14.5, fontWeight: 700 }}>{formatINR(a.balance)}</Money>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.4)', marginTop: 3 }}>Mutual Funds · Stocks</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 11, borderTop: '1px solid rgba(255,255,255,0.08)' }}>
                  <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.4)' }}>{`${formatINR(a.investedAmount ?? 0)} invested`}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: gainPct >= 0 ? '#32d74b' : '#ff6b5b' }}>
                    {`${gainPct >= 0 ? '↑' : '↓'} ${formatINR(Math.abs(gainAmount))} · ${formatPercent(Math.abs(gainPct))}`}
                  </div>
                </div>
              </button>
            );
          })}

          {cards.map((a) => (
            <button
              key={a.id}
              style={{
                borderRadius: 20, padding: 17, position: 'relative', overflow: 'hidden', width: '100%', textAlign: 'left',
                background: 'linear-gradient(160deg,#45454e 0%,#232328 55%,#18181c 100%)', border: '1px solid rgba(255,255,255,0.10)',
                boxShadow: '0 24px 40px -28px rgba(0,0,0,0.8)',
              }}
              onClick={() => setEditingAccount(a)}
            >
              <div style={{ position: 'absolute', top: -50, right: -40, width: 140, height: 140, borderRadius: '50%', background: 'linear-gradient(135deg, rgba(57,135,229,0.32), rgba(144,133,233,0.22))', filter: 'blur(20px)' }} />
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name}</div>
                  <span style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: '0.04em', color: '#0a0a0c', background: 'linear-gradient(135deg,#3987e5,#9085e9)', padding: '2px 6px', borderRadius: 5 }}>CREDIT</span>
                </div>
                <ChevronRightIcon color="rgba(255,255,255,0.4)" />
              </div>
              <div style={{ position: 'relative', fontSize: 10.5, color: 'rgba(255,255,255,0.4)', marginTop: 9 }}>•••• {a.last4} · Outstanding</div>
              <Money className="tabular" style={{ position: 'relative', display: 'block', fontSize: 19, fontWeight: 700, marginTop: 4 }}>{formatINR(a.balance)}</Money>
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6, marginTop: 11 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'rgba(255,255,255,0.3)' }} />
                <span style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)' }}>Added manually · auto SMS capture coming in the Android app</span>
              </div>
            </button>
          ))}

          <button className="btn-ghost" onClick={() => setShowAdd(true)}>
            <PlusIcon size={14} color="rgba(255,255,255,0.4)" />
            Add Account
          </button>
        </div>
      </div>

      {showAdd && <AccountModal onClose={() => setShowAdd(false)} />}
      {editingAccount && <AccountModal account={editingAccount} onClose={() => setEditingAccount(null)} />}
    </div>
  );
}
