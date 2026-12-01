import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db } from '../db/db';
import { ChevronLeftIcon } from '../components/Icons';
import { formatINR } from '../lib/format';
import { categoryMapOf } from '../lib/analytics';
import { computeSafeToSpend, simulatePurchase, type AffordResult, type AffordVerdict } from '../lib/affordability';
import { getSafeToSpendFloor } from '../lib/settings';

const ROLE_META: Record<string, { label: string; color: string }> = {
  spending: { label: 'SPENDING', color: '#d4ff5c' },
  goals: { label: 'GOALS', color: '#b4abf2' },
  emergency: { label: 'EMERGENCY', color: '#f0998c' },
};

const VERDICT_META: Record<AffordVerdict, { title: string; sub: (r: AffordResult, floor: number) => string; bg: string; icon: string }> = {
  good: { title: "You're good", sub: (r) => `${formatINR(r.remainingSafe)} left, still positive until payday`, bg: 'linear-gradient(135deg,#1c8f5c,#0f6b45)', icon: '✓' },
  tight: {
    title: 'Tight',
    sub: (r) => `${formatINR(Math.abs(r.remainingSafe))} under once bills & goals are covered`,
    bg: 'linear-gradient(135deg,#c98500,#9a6600)', icon: '!',
  },
  danger: {
    title: "Don't buy this",
    sub: (r, floor) => `Would drop you ${formatINR(Math.max(floor - r.remainingBalance, 0))} below your floor`,
    bg: 'linear-gradient(135deg,#c23a2e,#8f281f)', icon: '✕',
  },
};

export function CanIAfford() {
  const navigate = useNavigate();
  const [amountStr, setAmountStr] = useState('');
  const [note, setNote] = useState('');

  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);
  const subscriptions = useLiveQuery(() => db.subscriptions.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);

  if (!accounts || !categories || !transactions || !subscriptions || !goals) return null;

  const catMap = categoryMapOf(categories);
  const today = new Date();
  const breakdown = computeSafeToSpend(accounts, subscriptions, goals, transactions, catMap, today);
  const floor = getSafeToSpendFloor();
  const amount = Number(amountStr) || 0;
  const result = amount > 0 ? simulatePurchase(breakdown, amount, floor) : null;
  const verdict = result ? VERDICT_META[result.verdict] : null;

  const spendingAccounts = accounts.filter((a) => a.spendRole === 'spending');
  const roleAccounts = accounts.filter((a) => a.spendRole != null);

  if (!breakdown.hasSpendingAccount) {
    return (
      <div className="grain">
        <div className="screen-plain">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
            <button className="card icon-btn" style={{ width: 36, height: 36 }} onClick={() => navigate(-1)}>
              <ChevronLeftIcon />
            </button>
            <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>Can I Afford This?</div>
          </div>

          <div className="card" style={{ borderRadius: 20, padding: '28px 22px', marginTop: 24, textAlign: 'center' }}>
            <div style={{ fontSize: 28 }}>💳</div>
            <div style={{ fontSize: 15, fontWeight: 700, marginTop: 10 }}>Set up your accounts first</div>
            <div style={{ fontSize: 12.5, color: 'rgba(var(--text-rgb),0.45)', marginTop: 6, lineHeight: 1.5 }}>
              Open an account in Accounts and set its role to <b>Spending</b> — that's the pot this screen will track.
            </div>
            <button className="btn-primary" style={{ marginTop: 18 }} onClick={() => navigate('/accounts')}>
              Go to Accounts
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="grain">
      <div className="screen-plain">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <button className="card icon-btn" style={{ width: 36, height: 36 }} onClick={() => navigate(-1)}>
            <ChevronLeftIcon />
          </button>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>Can I Afford This?</div>
        </div>

        <div className="card" style={{ borderRadius: 16, padding: '10px 14px', marginTop: 20, display: 'flex' }}>
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: 9, color: 'rgba(var(--text-rgb),0.35)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Spending from</div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3 }}>{spendingAccounts.map((a) => a.name).join(', ')}</div>
          </div>
          <div style={{ width: 1, background: 'rgba(var(--text-rgb),0.08)' }} />
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: 9, color: 'rgba(var(--text-rgb),0.35)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
              {breakdown.nextPayday ? 'Next payday' : 'Horizon (est.)'}
            </div>
            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 3 }}>{breakdown.daysToPayday} days</div>
          </div>
          <div style={{ width: 1, background: 'rgba(var(--text-rgb),0.08)' }} />
          <div style={{ flex: 1, textAlign: 'center' }}>
            <div style={{ fontSize: 9, color: 'rgba(var(--text-rgb),0.35)', letterSpacing: '0.04em', textTransform: 'uppercase' }}>Safe to spend</div>
            <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 3, color: 'var(--positive)' }}>{formatINR(breakdown.amount)}</div>
          </div>
        </div>

        <div className="card" style={{ borderRadius: 20, padding: 20, marginTop: 12, textAlign: 'center' }}>
          <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.45)', fontWeight: 600 }}>What do you want to buy?</div>
          <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'center', gap: 3, marginTop: 8 }}>
            <span className="display" style={{ fontSize: 26, fontWeight: 700, color: 'rgba(var(--text-rgb),0.35)' }}>₹</span>
            <input
              autoFocus
              inputMode="numeric"
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value.replace(/[^0-9]/g, ''))}
              placeholder="0"
              className="display tabular"
              style={{ fontSize: 40, fontWeight: 700, letterSpacing: '-0.02em', width: 160, textAlign: 'center', background: 'none', border: 'none', outline: 'none' }}
            />
          </div>
          <input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="for… (optional)"
            style={{ marginTop: 10, textAlign: 'center', background: 'none', border: 'none', outline: 'none', fontSize: 12.5, color: 'rgba(var(--text-rgb),0.5)', width: '100%' }}
          />
        </div>

        {result && verdict && (
          <div style={{ borderRadius: 20, padding: '16px 18px', marginTop: 12, background: verdict.bg, color: '#fff' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 9 }}>
              <div style={{ width: 30, height: 30, borderRadius: 10, background: 'rgba(255,255,255,0.18)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14, fontWeight: 800 }}>
                {verdict.icon}
              </div>
              <div>
                <div style={{ fontSize: 14, fontWeight: 700 }}>{verdict.title}{note ? ` — ${note}` : ''}</div>
                <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.78)', marginTop: 1 }}>{verdict.sub(result, floor)}</div>
              </div>
            </div>

            <div style={{ marginTop: 13 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                <span style={{ color: 'rgba(255,255,255,0.75)' }}>Safe to spend now</span>
                <span className="tabular" style={{ fontWeight: 700 }}>{formatINR(breakdown.amount)}</span>
              </div>
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                <span style={{ color: 'rgba(255,255,255,0.75)' }}>This purchase</span>
                <span className="tabular" style={{ fontWeight: 700 }}>− {formatINR(amount)}</span>
              </div>
              {breakdown.billsDeducted > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>Upcoming bills (untouched)</span>
                  <span className="tabular" style={{ fontWeight: 700 }}>{formatINR(breakdown.billsDeducted)}</span>
                </div>
              )}
              {breakdown.goalsDeducted > 0 && (
                <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, padding: '9px 0', borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                  <span style={{ color: 'rgba(255,255,255,0.75)' }}>Goals this cycle (untouched)</span>
                  <span className="tabular" style={{ fontWeight: 700 }}>{formatINR(breakdown.goalsDeducted)}</span>
                </div>
              )}
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12.5, padding: '9px 0 0', borderTop: '1px solid rgba(255,255,255,0.16)' }}>
                <span style={{ color: 'rgba(255,255,255,0.85)', fontWeight: 600 }}>Remaining after this</span>
                <span className="tabular" style={{ fontWeight: 800 }}>{formatINR(Math.max(result.remainingSafe, 0))}</span>
              </div>
            </div>
          </div>
        )}

        {roleAccounts.length > 0 && (
          <div style={{ marginTop: 20 }}>
            <div className="section-title" style={{ marginBottom: 9 }}>Where your money actually is</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {roleAccounts.map((a) => {
                const meta = ROLE_META[a.spendRole!];
                return (
                  <div key={a.id} className="card" style={{ borderRadius: 14, padding: '10px 13px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ width: 8, height: 8, borderRadius: '50%', background: a.dotColor, flexShrink: 0 }} />
                    <span style={{ fontSize: 11.5, fontWeight: 600, flex: 1 }}>{a.name}</span>
                    <span style={{ fontSize: 8.5, fontWeight: 800, letterSpacing: '0.03em', padding: '3px 7px', borderRadius: 7, background: `${meta.color}2a`, color: meta.color }}>
                      {meta.label}
                    </span>
                    <span className="tabular" style={{ fontSize: 11.5, fontWeight: 600, color: 'rgba(var(--text-rgb),0.5)' }}>{formatINR(a.balance)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
