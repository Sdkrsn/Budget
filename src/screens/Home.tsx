import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Transaction } from '../db/db';
import { GearIcon, ChevronRightIcon, CardIcon, FlameIcon, RepeatIcon } from '../components/Icons';
import { formatINR, formatSigned, formatRelativeDate } from '../lib/format';
import { categoryMapOf, netWorthOf, monthTotals, trailingDailySpend, biggestExpenseOf, spendByCategory, budgetAdjustmentTotal } from '../lib/analytics';
import { hexToRgba } from '../lib/color';
import { detectSubscriptions } from '../lib/subscriptions';
import { Money } from '../components/Money';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { Sparkline } from '../components/Sparkline';
import { BudgetRing } from '../components/BudgetRing';
import { Skeleton } from '../components/Skeleton';
import { PullToRefresh } from '../components/PullToRefresh';
import { TransactionDetailModal } from '../components/TransactionDetailModal';
import { syncApprovedSms } from '../lib/smsSync';

function HomeSkeleton() {
  return (
    <div className="grain screen">
      <div className="screen-fixed">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <Skeleton width={110} height={11} />
            <Skeleton width={150} height={22} style={{ marginTop: 8 }} />
          </div>
          <Skeleton width={38} height={38} radius={13} />
        </div>
        <Skeleton height={168} radius={26} style={{ marginTop: 16 }} />
        <div style={{ marginTop: 18 }}>
          <Skeleton width={90} height={14} style={{ marginBottom: 10 }} />
          <div style={{ display: 'flex', gap: 11 }}>
            <Skeleton width={122} height={92} radius={20} />
            <Skeleton width={122} height={92} radius={20} />
            <Skeleton width={122} height={92} radius={20} />
          </div>
        </div>
      </div>
    </div>
  );
}

export function Home() {
  const navigate = useNavigate();
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);
  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);
  const budgetAdjustments = useLiveQuery(() => db.budgetAdjustments.toArray(), []);

  if (!accounts || !categories || !transactions || !budgetAdjustments) return <HomeSkeleton />;

  const catMap = categoryMapOf(categories);
  const { cash, investments, netWorth } = netWorthOf(accounts);
  const now = new Date();
  const { expense: spentThisMonth } = monthTotals(transactions, catMap, now);
  const sparklineValues = trailingDailySpend(transactions, catMap, 30);
  const biggestExpense = biggestExpenseOf(transactions, catMap, now);
  const subscriptions = detectSubscriptions(transactions).slice(0, 2);
  const hasInsights = biggestExpense != null || subscriptions.length > 0;

  const monthSlices = spendByCategory(transactions, catMap, now);
  const budgetItems = categories
    .filter((c) => c.monthlyLimit && c.monthlyLimit > 0)
    .map((c) => ({
      category: c,
      spent: (monthSlices.find((s) => s.category.id === c.id)?.value ?? 0) + budgetAdjustmentTotal(budgetAdjustments, c.id!, now),
      limit: c.monthlyLimit!,
    }));

  const pending = transactions
    .filter((t) => t.status === 'pending')
    .sort((a, b) => (a.date < b.date ? 1 : -1));

  const recent = transactions
    .filter((t) => t.status === 'confirmed')
    .sort((a, b) => (a.date === b.date ? (b.id! - a.id!) : a.date < b.date ? 1 : -1));

  const accountById = (id: number) => accounts.find((a) => a.id === id);
  const investmentAccount = accounts.find((a) => a.type === 'investment');
  const gainPct = investmentAccount?.investedAmount
    ? ((investmentAccount.balance - investmentAccount.investedAmount) / investmentAccount.investedAmount) * 100
    : 0;

  return (
    <div className="grain screen">
      <div className="glow-hero">
        <div className="blob-a" />
        <div className="blob-b" />
        <div className="fade" />
      </div>
      <div className="glow-bottom">
        <div className="blob-c" />
        <div className="blob-d" />
      </div>

      <div className="screen-fixed">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
              {now.toLocaleDateString('en-IN', { weekday: 'long', month: 'short', day: 'numeric' })}
            </div>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.02em', marginTop: 2 }}>Good evening</div>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <PrivacyToggle />
            <button className="card icon-btn" onClick={() => navigate('/settings')}>
              <GearIcon />
            </button>
          </div>
        </div>

        <div className="card" style={{ borderRadius: 26, padding: '18px 22px 16px', marginTop: 16, position: 'relative', overflow: 'hidden' }}>
          <div style={{ position: 'absolute', top: -60, right: -50, width: 180, height: 180, borderRadius: '50%', background: 'radial-gradient(circle, rgba(144,133,233,0.22), transparent 70%)', pointerEvents: 'none' }} />
          <div
            style={{
              position: 'absolute', top: -10, right: 6, fontSize: 110, fontWeight: 800, color: 'rgba(255,255,255,0.03)',
              lineHeight: 1, pointerEvents: 'none', userSelect: 'none',
            }}
          >
            ₹
          </div>
          <div className="eyebrow" style={{ position: 'relative' }}>Net Worth</div>
          <Money className="tabular" style={{ position: 'relative', display: 'block', fontSize: 40, fontWeight: 800, letterSpacing: '-0.04em', marginTop: 6, lineHeight: 1 }}>
            {formatINR(netWorth)}
          </Money>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 16, marginTop: 14, paddingTop: 12, borderTop: '1px solid rgba(255,255,255,0.09)' }}>
            <div>
              <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)' }}>Cash</div>
              <Money className="tabular" style={{ display: 'block', fontSize: 14, fontWeight: 700, marginTop: 2 }}>{formatINR(cash)}</Money>
            </div>
            {investmentAccount && (
              <>
                <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.1)' }} />
                <div>
                  <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)' }}>Invested</div>
                  <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>
                    <Money>{formatINR(investments)}</Money> <span style={{ color: '#32d74b', fontSize: 11.5, fontWeight: 700 }}>↑{gainPct.toFixed(1)}%</span>
                  </div>
                </div>
              </>
            )}
            <div style={{ width: 1, height: 26, background: 'rgba(255,255,255,0.1)' }} />
            <div>
              <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.45)' }}>Spent, {now.toLocaleDateString('en-IN', { month: 'short' })}</div>
              <div className="tabular" style={{ fontSize: 14, fontWeight: 700, marginTop: 2 }}>{formatINR(spentThisMonth)}</div>
            </div>
          </div>
          {sparklineValues.some((v) => v > 0) && (
            <div style={{ position: 'relative', marginTop: 14 }}>
              <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.35)', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em' }}>Last 30 days</div>
              <Sparkline values={sparklineValues} color="#9085e9" height={26} />
            </div>
          )}
        </div>

        <div style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div className="section-title">Accounts</div>
            <button style={{ fontSize: 12.5, color: '#8fbaff', fontWeight: 500 }} onClick={() => navigate('/accounts')}>
              See all
            </button>
          </div>
          <div className="scrubbable">
            <div style={{ display: 'flex', gap: 11 }}>
              {accounts.map((a) => {
                if (a.type === 'credit_card') {
                  return (
                    <div
                      key={a.id}
                      style={{
                        minWidth: 122, width: 122, height: 92, borderRadius: 20, padding: 13, flexShrink: 0, position: 'relative', overflow: 'hidden',
                        background: 'linear-gradient(160deg,#45454e 0%,#232328 55%,#18181c 100%)', border: '1px solid rgba(255,255,255,0.10)',
                        boxShadow: '0 24px 40px -28px rgba(0,0,0,0.8)',
                      }}
                    >
                      <div style={{ position: 'absolute', top: -40, right: -30, width: 110, height: 110, borderRadius: '50%', background: 'linear-gradient(135deg, rgba(57,135,229,0.35), rgba(144,133,233,0.25))', filter: 'blur(18px)' }} />
                      <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <span style={{ fontSize: 9.5, letterSpacing: '0.05em', color: 'rgba(255,255,255,0.8)', fontWeight: 600 }}>{a.name.toUpperCase()}</span>
                        <span style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: '0.04em', color: '#0a0a0c', background: 'linear-gradient(135deg,#3987e5,#9085e9)', padding: '2px 6px', borderRadius: 5 }}>CREDIT</span>
                      </div>
                      <Money className="tabular" style={{ position: 'relative', display: 'block', fontSize: 15, fontWeight: 700, marginTop: 12 }}>{formatINR(a.balance)}</Money>
                      <div style={{ position: 'relative', fontSize: 10, color: 'rgba(255,255,255,0.4)', marginTop: 3 }}>•••• {a.last4}</div>
                    </div>
                  );
                }
                const isInvestment = a.type === 'investment';
                return (
                  <div key={a.id} className="card" style={{ minWidth: 122, width: 122, height: 92, borderRadius: 20, padding: 13, flexShrink: 0, position: 'relative', overflow: 'hidden' }}>
                    <div style={{ position: 'absolute', top: -34, right: -28, width: 90, height: 90, borderRadius: '50%', background: `radial-gradient(circle, ${hexToRgba(a.dotColor, 0.22)}, transparent 70%)`, pointerEvents: 'none' }} />
                    <div style={{ position: 'absolute', top: 0, left: 0, right: 0, height: 2.5, background: a.dotColor, opacity: 0.8 }} />
                    <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 6 }}>
                      {a.icon ? (
                        <span style={{ fontSize: 11 }}>{a.icon}</span>
                      ) : (
                        <span style={{ width: 6, height: 6, borderRadius: '50%', background: a.dotColor, display: 'inline-block' }} />
                      )}
                      <span style={{ fontSize: 9.5, letterSpacing: '0.05em', color: 'rgba(255,255,255,0.5)', fontWeight: 600 }}>{a.name.toUpperCase()}</span>
                    </div>
                    <Money className="tabular" style={{ position: 'relative', display: 'block', fontSize: 16, fontWeight: 700, marginTop: 12 }}>{formatINR(a.balance)}</Money>
                    {isInvestment ? (
                      <div style={{ position: 'relative', fontSize: 10, color: '#32d74b', marginTop: 3, fontWeight: 600 }}>↑ {gainPct.toFixed(1)}%</div>
                    ) : (
                      <div style={{ position: 'relative', fontSize: 10, color: 'rgba(255,255,255,0.35)', marginTop: 3 }}>•••• {a.last4}</div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      <PullToRefresh onRefresh={async () => { await syncApprovedSms(); }}>
        {budgetItems.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <div className="section-title" style={{ marginBottom: 10 }}>Budgets</div>
            <div className="scrubbable">
              <div style={{ display: 'flex', gap: 14 }}>
                {budgetItems.map(({ category, spent, limit }) => {
                  const ratio = spent / limit;
                  const over = spent >= limit;
                  const ringColor = over ? '#ff6b5b' : ratio >= 0.7 ? '#c98500' : category.color;
                  return (
                    <div key={category.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0, width: 64 }}>
                      <div style={{ position: 'relative', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <BudgetRing ratio={ratio} color={ringColor} />
                        <span style={{ position: 'absolute', fontSize: 14 }}>{category.emoji === '•••' ? '•' : category.emoji}</span>
                      </div>
                      <span style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.5)', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                        {category.name}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {hasInsights && (
          <div className="card" style={{ borderRadius: 18, padding: 16, marginBottom: 22 }}>
            {biggestExpense && (
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <div style={{ width: 30, height: 30, borderRadius: 10, background: 'rgba(255,107,91,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <FlameIcon size={14} color="#ff6b5b" />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.45)' }}>Biggest this month</div>
                  <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 1 }}>
                    {`${formatINR(biggestExpense.amount)} · ${catMap[biggestExpense.categoryId!]?.name ?? 'Uncategorized'}`}
                  </div>
                </div>
              </div>
            )}
            {subscriptions.length > 0 && (
              <div style={{ marginTop: biggestExpense ? 14 : 0, paddingTop: biggestExpense ? 14 : 0, borderTop: biggestExpense ? '1px solid rgba(255,255,255,0.08)' : 'none' }}>
                {subscriptions.map((s, i) => (
                  <div key={i} style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: i > 0 ? 10 : 0 }}>
                    <div style={{ width: 30, height: 30, borderRadius: 10, background: 'rgba(144,133,233,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <RepeatIcon size={13} color="#9085e9" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.45)' }}>Looks recurring · seen {s.count}×</div>
                      <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 1 }}>
                        {`${formatINR(s.amount)} · ${s.categoryId != null ? catMap[s.categoryId]?.name ?? 'Uncategorized' : 'Uncategorized'}`}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {pending.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div className="section-title">Pending</div>
              <div style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: 'linear-gradient(135deg,#3987e5,#9085e9)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 700 }}>
                {pending.length}
              </div>
            </div>
            <div className="card row-list" style={{ borderRadius: 18, overflow: 'hidden' }}>
              {pending.map((t) => (
                <button key={t.id} className="row-item" style={{ width: '100%', textAlign: 'left' }} onClick={() => navigate(`/add?pendingId=${t.id}`)}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 34, height: 34, borderRadius: 11, background: 'rgba(57,135,229,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <CardIcon />
                    </div>
                    <div>
                      <div style={{ fontSize: 13, fontWeight: 600 }}>{formatINR(t.amount)}</div>
                      <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.42)', marginTop: 1 }}>
                        {accountById(t.accountId)?.name} · tap to categorize
                      </div>
                    </div>
                  </div>
                  <ChevronRightIcon color="rgba(255,255,255,0.3)" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div className="section-title">Recent</div>
          </div>
          {recent.length === 0 ? (
            <div className="card" style={{ borderRadius: 18, padding: '26px 20px', textAlign: 'center' }}>
              <div style={{ width: 40, height: 40, borderRadius: 13, background: 'rgba(57,135,229,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', fontSize: 17 }}>
                📝
              </div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>No transactions yet</div>
              <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.4)', marginTop: 4 }}>Tap the + to add your first one.</div>
            </div>
          ) : (
          <div className="card row-list" style={{ borderRadius: 18, maxHeight: 420, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {recent.map((t) => {
              const cat = t.categoryId != null ? catMap[t.categoryId] : undefined;
              const account = accountById(t.accountId);
              return (
                <button
                  key={t.id}
                  className="row-item"
                  style={{ width: '100%', textAlign: 'left', background: `linear-gradient(90deg, ${hexToRgba(cat?.color ?? '#6f6e78', 0.07)}, transparent 65%)` }}
                  onClick={() => setSelectedTx(t)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 10, background: hexToRgba(cat?.color ?? '#6f6e78', 0.15), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                      {cat?.emoji ?? '•'}
                    </div>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{t.note ?? cat?.name ?? 'Transaction'}</div>
                      <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.38)', marginTop: 1 }}>
                        {cat?.name} · {account?.name} · {formatRelativeDate(t.date)}
                      </div>
                    </div>
                  </div>
                  <div className="tabular" style={{ fontSize: 13, fontWeight: 600, color: t.sign === 1 ? '#32d74b' : '#ff6b5b' }}>
                    {formatSigned(t.amount, t.sign)}
                  </div>
                </button>
              );
            })}
          </div>
          )}
        </div>
      </PullToRefresh>

      {selectedTx && (
        <TransactionDetailModal
          transaction={selectedTx}
          account={accountById(selectedTx.accountId)}
          category={selectedTx.categoryId != null ? catMap[selectedTx.categoryId] : undefined}
          onClose={() => setSelectedTx(null)}
        />
      )}
    </div>
  );
}
