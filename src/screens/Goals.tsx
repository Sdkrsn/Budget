import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Goal } from '../db/db';
import { GearIcon, HomeIcon, PlusIcon, TargetIcon } from '../components/Icons';
import { GoalModal } from '../components/GoalModal';
import { ContributeGoalModal } from '../components/ContributeGoalModal';
import { BudgetRing } from '../components/BudgetRing';
import { formatINR } from '../lib/format';
import { monthTotals, categoryMapOf } from '../lib/analytics';
import { PrivacyToggle } from '../components/PrivacyToggle';

function monthsUntil(targetDate: string): number {
  const now = new Date();
  const target = new Date(targetDate + 'T00:00:00');
  const months = (target.getFullYear() - now.getFullYear()) * 12 + (target.getMonth() - now.getMonth());
  return Math.max(months, 1);
}

function monthlyNeedFor(goal: Goal): number | null {
  if (!goal.targetDate) return null;
  const remaining = Math.max(goal.targetAmount - goal.savedAmount, 0);
  if (remaining === 0) return 0;
  return remaining / monthsUntil(goal.targetDate);
}

export function Goals() {
  const navigate = useNavigate();
  const [showAdd, setShowAdd] = useState(false);
  const [editingGoal, setEditingGoal] = useState<Goal | null>(null);
  const [contributingGoal, setContributingGoal] = useState<Goal | null>(null);

  const goals = useLiveQuery(() => db.goals.toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);

  if (!goals || !categories || !transactions) return null;

  const catMap = categoryMapOf(categories);
  const { income, expense } = monthTotals(transactions, catMap, new Date());
  const savedThisMonth = income - expense;
  const monthlyNeeded = goals.reduce((sum, g) => sum + (monthlyNeedFor(g) ?? 0), 0);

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
          <div className="display" style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em' }}>Goals</div>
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

        <div style={{ borderRadius: 24, padding: '18px 20px', marginTop: 16, background: 'linear-gradient(135deg,#6237d6,#3f1f9e)', color: '#ffffff' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>Saved this month</div>
              <div className="display tabular" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6, color: savedThisMonth >= 0 ? '#c4ffb0' : '#ffb0a6' }}>
                {formatINR(savedThisMonth)}
              </div>
            </div>
            {monthlyNeeded > 0 && (
              <>
                <div style={{ width: 1, height: 34, background: 'rgba(255,255,255,0.2)' }} />
                <div style={{ flex: 1 }}>
                  <div style={{ fontSize: 11, letterSpacing: '0.08em', textTransform: 'uppercase', fontWeight: 700, color: 'rgba(255,255,255,0.7)' }}>Need for goals</div>
                  <div className="display tabular" style={{ fontSize: 24, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 6 }}>
                    {formatINR(monthlyNeeded)}
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="screen-scroll">
        {goals.length === 0 ? (
          <div className="card" style={{ borderRadius: 22, padding: '32px 24px', marginTop: 8, textAlign: 'center' }}>
            <div style={{ width: 48, height: 48, borderRadius: 16, background: 'rgba(144,133,233,0.16)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 14px' }}>
              <TargetIcon size={22} color="#9085e9" />
            </div>
            <div style={{ fontSize: 14.5, fontWeight: 600 }}>No goals yet</div>
            <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.4)', marginTop: 6, lineHeight: 1.5 }}>
              Set something to save towards — an iPhone, a trip, an emergency fund — and track your progress.
            </div>
            <button className="btn-primary" style={{ marginTop: 18 }} onClick={() => setShowAdd(true)}>
              Add Goal
            </button>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 4 }}>
            {goals.map((g) => {
              const ratio = g.targetAmount > 0 ? g.savedAmount / g.targetAmount : 0;
              const reached = ratio >= 1;
              const need = monthlyNeedFor(g);
              return (
                <div key={g.id} className="card" style={{ borderRadius: 20, padding: 16 }}>
                  <button style={{ display: 'flex', alignItems: 'center', gap: 13, width: '100%', textAlign: 'left' }} onClick={() => setEditingGoal(g)}>
                    <div style={{ position: 'relative', width: 46, height: 46, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <BudgetRing ratio={ratio} color={reached ? 'var(--positive)' : '#9085e9'} size={46} />
                      <span style={{ position: 'absolute', fontSize: 17 }}>{g.emoji}</span>
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ fontSize: 13.5, fontWeight: 600 }}>{g.name}</div>
                        <div style={{ fontSize: 11.5, fontWeight: 700, color: reached ? 'var(--positive)' : 'rgba(var(--text-rgb),0.6)' }}>
                          {Math.min(ratio * 100, 100).toFixed(0)}%
                        </div>
                      </div>
                      <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 3 }}>
                        {formatINR(g.savedAmount)} of {formatINR(g.targetAmount)}
                      </div>
                    </div>
                  </button>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 12, paddingTop: 11, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
                    <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.4)' }}>
                      {reached ? 'Goal reached 🎉' : need != null ? <>Save {formatINR(need)}/mo to hit it</> : 'No target date set'}
                    </div>
                    <button
                      className="pill"
                      style={{ padding: '5px 12px', fontSize: 11.5, fontWeight: 600 }}
                      onClick={() => setContributingGoal(g)}
                    >
                      + Add
                    </button>
                  </div>
                </div>
              );
            })}

            <button className="btn-ghost" onClick={() => setShowAdd(true)}>
              <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
              Add Goal
            </button>
          </div>
        )}
      </div>

      {showAdd && <GoalModal onClose={() => setShowAdd(false)} />}
      {editingGoal && <GoalModal goal={editingGoal} onClose={() => setEditingGoal(null)} />}
      {contributingGoal && <ContributeGoalModal goal={contributingGoal} onClose={() => setContributingGoal(null)} />}
    </div>
  );
}
