import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Account } from '../db/db';
import { GearIcon, HomeIcon, ChevronRightIcon, PlusIcon } from '../components/Icons';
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
    if (tx.source === 'transfer') {
      const other = tx.transferAccountId != null ? accounts.find((a) => a.id === tx.transferAccountId) : undefined;
      const label = tx.sign === 1 ? `Transfer from ${other?.name ?? 'account'}` : `Transfer to ${other?.name ?? 'account'}`;
      return `${label} · ${formatRelativeDate(tx.date)}`;
    }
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
          <div className="display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Accounts</div>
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
      </div>

      <div className="screen-scroll">
        <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}>
          {banks.map((a) => (
            <button
              key={a.id}
              style={{ borderRadius: 22, padding: 18, width: '100%', textAlign: 'left', background: a.dotColor, color: '#ffffff' }}
              onClick={() => setEditingAccount(a)}
            >
              <div style={{ fontSize: 11, letterSpacing: '0.06em', color: 'rgba(255,255,255,0.8)', fontWeight: 700 }}>
                {a.icon ? `${a.icon} ` : ''}{a.name.toUpperCase()}
              </div>
              <div style={{ display: 'flex', alignItems: 'flex-end', justifyContent: 'space-between', marginTop: 14 }}>
                <div>
                  <Money className="display tabular" style={{ display: 'block', fontSize: 23, fontWeight: 700 }}>{formatINR(a.balance)}</Money>
                  <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.68)', marginTop: 4, fontWeight: 600 }}>Savings · •••• {a.last4}</div>
                </div>
                <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.6)', textAlign: 'right', maxWidth: 120 }}>{lastActivityFor(a.id!)}</div>
              </div>
            </button>
          ))}

          {investments.map((a) => {
            const gainAmount = a.investedAmount != null ? a.balance - a.investedAmount : 0;
            const gainPct = a.investedAmount ? (gainAmount / a.investedAmount) * 100 : 0;
            return (
              <button
                key={a.id}
                style={{ borderRadius: 22, padding: 18, width: '100%', textAlign: 'left', background: 'linear-gradient(135deg,#0f7a5c,#0a4a3a)', color: '#ffffff' }}
                onClick={() => setEditingAccount(a)}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: 13 }}>
                  <div style={{ width: 40, height: 40, borderRadius: 13, background: 'rgba(255,255,255,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>{a.icon ?? '📈'}</div>
                  <div style={{ flex: 1 }}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div style={{ fontSize: 13.5, fontWeight: 700 }}>{a.name} · Investments</div>
                      <Money className="display tabular" style={{ fontSize: 15, fontWeight: 700 }}>{formatINR(a.balance)}</Money>
                    </div>
                    <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)', marginTop: 3 }}>Mutual Funds · Stocks</div>
                  </div>
                </div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 11, borderTop: '1px solid rgba(255,255,255,0.18)' }}>
                  <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>{`${formatINR(a.investedAmount ?? 0)} invested`}</div>
                  <div style={{ fontSize: 12, fontWeight: 700, color: gainPct >= 0 ? '#8ff0ac' : '#ffb0a6' }}>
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
                borderRadius: 22, padding: 18, position: 'relative', overflow: 'hidden', width: '100%', textAlign: 'left',
                background: 'var(--ink)', color: 'var(--ink-text)', border: '1px solid var(--hairline)',
              }}
              onClick={() => setEditingAccount(a)}
            >
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                  <div style={{ fontSize: 13.5, fontWeight: 700 }}>{a.name}</div>
                  <span style={{ fontSize: 7.5, fontWeight: 800, letterSpacing: '0.04em', color: '#14120f', background: 'var(--accent)', padding: '2px 6px', borderRadius: 5 }}>CREDIT</span>
                </div>
                <ChevronRightIcon color="var(--ink-text-45)" />
              </div>
              <div style={{ fontSize: 10.5, color: 'var(--ink-text-45)', marginTop: 9 }}>•••• {a.last4} · Outstanding</div>
              <Money className="display tabular" style={{ display: 'block', fontSize: 20, fontWeight: 700, marginTop: 4 }}>{formatINR(a.balance)}</Money>
              <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 11 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: 'var(--accent)' }} />
                <span style={{ fontSize: 10.5, color: 'var(--ink-text-45)' }}>Added manually · auto SMS capture coming in the Android app</span>
              </div>
            </button>
          ))}

          <button className="btn-ghost" onClick={() => setShowAdd(true)}>
            <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
            Add Account
          </button>
        </div>
      </div>

      {showAdd && <AccountModal onClose={() => setShowAdd(false)} />}
      {editingAccount && <AccountModal account={editingAccount} onClose={() => setEditingAccount(null)} />}
    </div>
  );
}
