import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Account, type Sip } from '../db/db';
import { GearIcon, HomeIcon, PlusIcon, TrendingUpIcon, RefreshIcon } from '../components/Icons';
import { AccountModal } from '../components/AccountModal';
import { QuickUpdateValueModal } from '../components/QuickUpdateValueModal';
import { SipModal } from '../components/SipModal';
import { formatINR, formatPercent } from '../lib/format';
import { Money } from '../components/Money';
import { PrivacyToggle } from '../components/PrivacyToggle';

export function Investments() {
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [updatingAccount, setUpdatingAccount] = useState<Account | null>(null);
  const [showAddSip, setShowAddSip] = useState(false);
  const [editingSip, setEditingSip] = useState<Sip | null>(null);
  const accounts = useLiveQuery(() => db.accounts.where('type').equals('investment').toArray(), []);
  const sips = useLiveQuery(() => db.sips.toArray(), []);
  const bankAccounts = useLiveQuery(() => db.accounts.where('type').equals('bank').toArray(), []);

  if (!accounts) return null;

  const totalInvested = accounts.reduce((sum, a) => sum + (a.investedAmount ?? 0), 0);
  const totalValue = accounts.reduce((sum, a) => sum + a.balance, 0);
  const totalGain = totalValue - totalInvested;
  const totalGainPct = totalInvested > 0 ? (totalGain / totalInvested) * 100 : 0;

  return (
    <div className="grain screen">
      <div className="glow-hero" style={{ height: 220 }}>
        <div className="blob-a" />
        <div className="fade" />
      </div>
      <div className="glow-bottom">
        <div className="blob-c" />
        <div className="blob-d" />
      </div>

      <div className="screen-fixed" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div className="display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Investments</div>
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

        {accounts.length > 0 && (
          <div style={{ borderRadius: 24, padding: '20px 22px', marginTop: 16, background: 'linear-gradient(135deg,#0f7a5c,#0a4a3a)', color: '#ffffff' }}>
            <div style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>Total Value</div>
            <Money className="display tabular" style={{ display: 'block', fontSize: 36, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6 }}>
              {formatINR(totalValue)}
            </Money>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.18)' }}>
              <div>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>Invested</div>
                <div className="display tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>{formatINR(totalInvested)}</div>
              </div>
              <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.18)' }} />
              <div>
                <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.65)' }}>Gain</div>
                <div className="display tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2, color: totalGain >= 0 ? '#8ff0ac' : '#ffb0a6' }}>
                  {`${totalGain >= 0 ? '↑' : '↓'} ${formatINR(Math.abs(totalGain))} · ${formatPercent(Math.abs(totalGainPct))}`}
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      <div className="screen-scroll">
        {accounts.length === 0 ? (
          <div className="card" style={{ borderRadius: 22, padding: '32px 24px', marginTop: 8, textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 16, background: 'rgba(79,209,197,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <TrendingUpIcon size={22} color="#4fd1c5" />
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>No investments yet</div>
            <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.4)', marginTop: 6, lineHeight: 1.5 }}>
              Track mutual funds, stocks or any holding — current value vs. what you put in.
            </div>
            <button className="btn-primary" style={{ marginTop: 18 }} onClick={() => setShowAdd(true)}>
              Add Investment
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
            {accounts.map((a) => {
              const gainAmount = a.investedAmount != null ? a.balance - a.investedAmount : 0;
              const gainPct = a.investedAmount ? (gainAmount / a.investedAmount) * 100 : 0;
              return (
                <div key={a.id} className="card" style={{ borderRadius: 20, padding: 16, width: '100%', textAlign: 'left' }}>
                  <button style={{ display: 'flex', alignItems: 'center', gap: 13, width: '100%', textAlign: 'left' }} onClick={() => setEditingAccount(a)}>
                    <div style={{ width: 42, height: 42, borderRadius: 13, background: 'rgba(79,209,197,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 17, flexShrink: 0 }}>{a.icon ?? '📈'}</div>
                    <div style={{ flex: 1 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{a.name}</div>
                        <Money className="tabular" style={{ fontSize: 14.5, fontWeight: 700 }}>{formatINR(a.balance)}</Money>
                      </div>
                      <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 3 }}>Mutual Funds · Stocks</div>
                    </div>
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 11, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
                    <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)' }}>{`${formatINR(a.investedAmount ?? 0)} invested`}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: gainPct >= 0 ? 'var(--positive)' : 'var(--negative)' }}>
                        {`${gainPct >= 0 ? '↑' : '↓'} ${formatINR(Math.abs(gainAmount))} · ${formatPercent(Math.abs(gainPct))}`}
                      </div>
                      <button
                        onClick={(e) => { e.stopPropagation(); setUpdatingAccount(a); }}
                        style={{ width: 26, height: 26, borderRadius: 8, background: 'rgba(var(--text-rgb),0.07)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}
                        aria-label="Update value"
                      >
                        <RefreshIcon size={12} color="rgba(var(--text-rgb),0.55)" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}

            <button className="btn-ghost" onClick={() => setShowAdd(true)}>
              <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
              Add Investment
            </button>
          </div>
        )}

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 28, marginBottom: 2 }}>
          <div style={{ fontSize: 14.5, fontWeight: 700 }}>SIPs</div>
        </div>
        <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginBottom: 10 }}>
          Recurring monthly investments — you'll get a reminder on the debit day.
        </div>

        {sips && sips.length > 0 && (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 10, marginBottom: 10 }}>
            {sips.map((s) => {
              const debitAccountName = bankAccounts?.find((a) => a.id === s.accountId)?.name;
              return (
                <button
                  key={s.id}
                  className="card"
                  style={{ borderRadius: 18, padding: 14, width: '100%', textAlign: 'left', display: 'flex', alignItems: 'center', gap: 12, opacity: s.active ? 1 : 0.5 }}
                  onClick={() => setEditingSip(s)}
                >
                  <div style={{ width: 38, height: 38, borderRadius: 12, background: 'rgba(79,209,197,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 16, flexShrink: 0 }}>
                    {s.emoji}
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 13, fontWeight: 600 }}>{s.fundName}</div>
                    <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>
                      {`${s.sipDay}${s.sipDay === 1 || s.sipDay === 21 || s.sipDay === 31 ? 'st' : s.sipDay === 2 || s.sipDay === 22 ? 'nd' : s.sipDay === 3 || s.sipDay === 23 ? 'rd' : 'th'} of every month`}
                      {debitAccountName ? ` · ${debitAccountName}` : ''}
                      {!s.active ? ' · Paused' : ''}
                    </div>
                  </div>
                  <Money className="tabular" style={{ fontSize: 14, fontWeight: 700 }}>{formatINR(s.amount)}</Money>
                </button>
              );
            })}
          </div>
        )}

        <button className="btn-ghost" onClick={() => setShowAddSip(true)}>
          <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
          Add SIP
        </button>
      </div>

      {showAdd && <AccountModal defaultType="investment" onClose={() => setShowAdd(false)} />}
      {editingAccount && <AccountModal account={editingAccount} onClose={() => setEditingAccount(null)} />}
      {updatingAccount && <QuickUpdateValueModal account={updatingAccount} onClose={() => setUpdatingAccount(null)} />}
      {showAddSip && <SipModal onClose={() => setShowAddSip(false)} />}
      {editingSip && <SipModal sip={editingSip} onClose={() => setEditingSip(null)} />}
    </div>
  );
}
