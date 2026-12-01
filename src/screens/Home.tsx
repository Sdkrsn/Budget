import { useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { useNavigate } from 'react-router-dom';
import { db, type Transaction } from '../db/db';
import { GearIcon, ChevronRightIcon, CardIcon, FlameIcon, RepeatIcon, BarChartIcon, TrendingUpIcon, TargetIcon, WalletIcon, SwapIcon, SearchIcon, CloseIcon } from '../components/Icons';
import { formatINR, formatSigned, formatRelativeDate } from '../lib/format';
import { categoryMapOf, netWorthOf, monthTotals, trailingDailySpend, biggestExpenseOf, spendByCategory, budgetAdjustmentTotal } from '../lib/analytics';
import { computeSafeToSpend } from '../lib/affordability';
import { hexToRgba } from '../lib/color';
import { detectSubscriptions, isCandidateConfirmed } from '../lib/subscriptions';
import { isSubscriptionCandidateDismissed } from '../lib/settings';
import { Money } from '../components/Money';
import { PrivacyToggle } from '../components/PrivacyToggle';
import { Sparkline } from '../components/Sparkline';
import { BudgetRing } from '../components/BudgetRing';
import { Skeleton } from '../components/Skeleton';
import { PullToRefresh } from '../components/PullToRefresh';
import { TransactionDetailModal } from '../components/TransactionDetailModal';
import { syncApprovedSms } from '../lib/smsSync';
import { syncQuickLogEntries } from '../lib/quickLogSync';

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
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState('');
  const accounts = useLiveQuery(() => db.accounts.toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);
  const budgetAdjustments = useLiveQuery(() => db.budgetAdjustments.toArray(), []);
  const confirmedSubs = useLiveQuery(() => db.subscriptions.toArray(), []);
  const goals = useLiveQuery(() => db.goals.toArray(), []);

  if (!accounts || !categories || !transactions || !budgetAdjustments || !confirmedSubs || !goals) return <HomeSkeleton />;

  const catMap = categoryMapOf(categories);
  const { cash, investments, netWorth } = netWorthOf(accounts);
  const now = new Date();
  const { expense: spentThisMonth } = monthTotals(transactions, catMap, now);
  const safeToSpend = computeSafeToSpend(accounts, confirmedSubs, goals, transactions, catMap, now);
  const sparklineValues = trailingDailySpend(transactions, catMap, 30);
  const biggestExpense = biggestExpenseOf(transactions, catMap, now);
  const subscriptions = detectSubscriptions(transactions)
    .filter((c) => !isCandidateConfirmed(c, confirmedSubs) && !isSubscriptionCandidateDismissed(c.categoryId, c.amount))
    .slice(0, 2);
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

  const trimmedQuery = query.trim().toLowerCase();
  const filteredRecent = trimmedQuery
    ? recent.filter((t) => {
        const cat = t.categoryId != null ? catMap[t.categoryId] : undefined;
        const account = accountById(t.accountId);
        const haystack = [t.note, t.merchant, cat?.name, account?.name, t.rawSmsText].filter(Boolean).join(' ').toLowerCase();
        return haystack.includes(trimmedQuery);
      })
    : recent;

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

      <PullToRefresh onRefresh={async () => { await syncApprovedSms(); await syncQuickLogEntries(); }}>
        <div style={{ paddingTop: 'calc(env(safe-area-inset-top, 0px) + 4px)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div>
            <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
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

        <div style={{ borderRadius: 24, padding: '22px 22px 20px', marginTop: 16, position: 'relative', overflow: 'hidden', background: 'var(--accent)', color: 'var(--accent-text)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative' }}>
            <div style={{ fontSize: 10.5, letterSpacing: '0.1em', textTransform: 'uppercase', fontWeight: 800, color: 'rgba(20,18,15,0.6)' }}>Net Worth</div>
          </div>
          <Money
            className="display tabular"
            style={{ position: 'relative', display: 'block', fontSize: 42, fontWeight: 700, letterSpacing: '-0.03em', marginTop: 12, lineHeight: 1 }}
          >
            {formatINR(netWorth)}
          </Money>
          <div style={{ position: 'relative', display: 'flex', alignItems: 'center', gap: 16, marginTop: 16, paddingTop: 14, borderTop: '1.5px solid rgba(20,18,15,0.16)' }}>
            <div>
              <div style={{ fontSize: 9.5, color: 'rgba(20,18,15,0.55)', fontWeight: 700 }}>CASH</div>
              <Money className="display tabular" style={{ display: 'block', fontSize: 14.5, fontWeight: 700, marginTop: 4 }}>{formatINR(cash)}</Money>
            </div>
            {investmentAccount && (
              <>
                <div style={{ width: 1.5, height: 26, background: 'rgba(20,18,15,0.16)' }} />
                <div>
                  <div style={{ fontSize: 9.5, color: 'rgba(20,18,15,0.55)', fontWeight: 700 }}>INVESTED</div>
                  <div className="display tabular" style={{ fontSize: 14.5, fontWeight: 700, marginTop: 4 }}>
                    <Money>{formatINR(investments)}</Money> <span style={{ fontSize: 11, fontWeight: 700 }}>↑{gainPct.toFixed(1)}%</span>
                  </div>
                </div>
              </>
            )}
            <div style={{ width: 1.5, height: 26, background: 'rgba(20,18,15,0.16)' }} />
            <div>
              <div style={{ fontSize: 9.5, color: 'rgba(20,18,15,0.55)', fontWeight: 700 }}>SPENT</div>
              <div className="display tabular" style={{ fontSize: 14.5, fontWeight: 700, marginTop: 4 }}>{formatINR(spentThisMonth)}</div>
            </div>
          </div>
          {sparklineValues.some((v) => v > 0) && (
            <div style={{ position: 'relative', marginTop: 14 }}>
              <div style={{ fontSize: 9.5, color: 'rgba(20,18,15,0.5)', marginBottom: 3, textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 700 }}>Last 30 days</div>
              <Sparkline values={sparklineValues} color="#14120f" height={26} />
            </div>
          )}
        </div>

        <button
          style={{
            display: 'block', width: '100%', textAlign: 'left', borderRadius: 22, padding: '15px 17px',
            marginTop: 12, background: 'var(--ink)', color: 'var(--ink-text)',
          }}
          onClick={() => navigate('/can-i-afford')}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 10.5, letterSpacing: '0.07em', textTransform: 'uppercase', fontWeight: 700, color: 'var(--accent)' }}>
              Safe to Spend
            </div>
            {safeToSpend.hasSpendingAccount && (
              <div style={{ fontSize: 9, fontWeight: 700, color: 'var(--ink-text-45)' }}>
                {safeToSpend.nextPayday ? `${safeToSpend.daysToPayday}d to payday` : `~${safeToSpend.daysToPayday}d`}
              </div>
            )}
          </div>
          {safeToSpend.hasSpendingAccount ? (
            <>
              <Money className="display tabular" style={{ display: 'block', fontSize: 26, fontWeight: 700, marginTop: 6 }}>
                {formatINR(safeToSpend.amount)}
              </Money>
              <div style={{ fontSize: 10.5, color: 'var(--ink-text-45)', marginTop: 4 }}>After this cycle's upcoming bills</div>
            </>
          ) : (
            <div style={{ fontSize: 12, color: 'var(--ink-text-45)', marginTop: 6, lineHeight: 1.4 }}>
              Tag an account "Spending" in Accounts to turn this on →
            </div>
          )}
        </button>

        <div className="scrubbable" style={{ marginTop: 18 }}>
          <div style={{ display: 'flex', gap: 18, padding: '0 4px' }}>
            {[
              { to: '/analytics', label: 'Insights', Icon: BarChartIcon },
              { to: '/investments', label: 'Invest', Icon: TrendingUpIcon },
              { to: '/goals', label: 'Goals', Icon: TargetIcon },
              { to: '/accounts', label: 'Accounts', Icon: WalletIcon },
              { to: '/owe', label: 'Owe', Icon: SwapIcon },
              { to: '/subscriptions', label: 'Subs', Icon: RepeatIcon },
            ].map(({ to, label, Icon }) => (
              <button
                key={to}
                onClick={() => navigate(to)}
                style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0 }}
              >
                <div className="card" style={{ width: 50, height: 50, borderRadius: 18, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                  <Icon size={19} color="var(--text-70)" />
                </div>
                <span style={{ fontSize: 10, color: 'var(--text-55)', fontWeight: 600 }}>{label}</span>
              </button>
            ))}
          </div>
        </div>
        </div>

        <div style={{ marginBottom: 22, marginTop: 28 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div className="section-title">Accounts</div>
            <button style={{ fontSize: 12.5, color: 'var(--link)', fontWeight: 500 }} onClick={() => navigate('/accounts')}>
              See all
            </button>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10 }}>
            {accounts.map((a) => {
              const isInvestment = a.type === 'investment';
              const isCredit = a.type === 'credit_card';
              return (
                <div
                  key={a.id}
                  style={{
                    borderRadius: 18, padding: 14, height: 92, position: 'relative', overflow: 'hidden',
                    background: a.dotColor, display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: 9.5, letterSpacing: '0.05em', color: 'rgba(255,255,255,0.8)', fontWeight: 700 }}>
                      {a.icon ? `${a.icon} ` : ''}{a.name.toUpperCase()}
                    </span>
                    {isCredit && (
                      <span style={{ fontSize: 7.5, fontWeight: 700, letterSpacing: '0.04em', color: '#14120f', background: 'var(--accent)', padding: '2px 6px', borderRadius: 5 }}>CREDIT</span>
                    )}
                  </div>
                  <div>
                    <Money className="display tabular" style={{ display: 'block', fontSize: 17, fontWeight: 700, color: '#ffffff' }}>{formatINR(a.balance)}</Money>
                    {isInvestment ? (
                      <div style={{ fontSize: 9.5, color: 'var(--accent)', marginTop: 2, fontWeight: 700 }}>↑ {gainPct.toFixed(1)}%</div>
                    ) : (
                      <div style={{ fontSize: 9.5, color: 'rgba(255,255,255,0.65)', marginTop: 2, fontWeight: 600 }}>•••• {a.last4}</div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {budgetItems.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <div className="section-title" style={{ marginBottom: 10 }}>Budgets</div>
            <div className="scrubbable">
              <div style={{ display: 'flex', gap: 14 }}>
                {budgetItems.map(({ category, spent, limit }) => {
                  const ratio = spent / limit;
                  const over = spent >= limit;
                  const ringColor = over ? 'var(--negative)' : ratio >= 0.7 ? '#c98500' : category.color;
                  return (
                    <div key={category.id} style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6, flexShrink: 0, width: 64 }}>
                      <div style={{ position: 'relative', width: 44, height: 44, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <BudgetRing ratio={ratio} color={ringColor} />
                        <span style={{ position: 'absolute', fontSize: 14 }}>{category.emoji === '•••' ? '•' : category.emoji}</span>
                      </div>
                      <span style={{ fontSize: 9.5, color: 'rgba(var(--text-rgb),0.5)', textAlign: 'center', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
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
                  <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.45)' }}>Biggest this month</div>
                  <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 1 }}>
                    {`${formatINR(biggestExpense.amount)} · ${catMap[biggestExpense.categoryId!]?.name ?? 'Uncategorized'}`}
                  </div>
                </div>
              </div>
            )}
            {subscriptions.length > 0 && (
              <div style={{ marginTop: biggestExpense ? 14 : 0, paddingTop: biggestExpense ? 14 : 0, borderTop: biggestExpense ? '1px solid rgba(var(--text-rgb),0.08)' : 'none' }}>
                {subscriptions.map((s, i) => (
                  <button
                    key={i}
                    style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: i > 0 ? 10 : 0, width: '100%', textAlign: 'left' }}
                    onClick={() => navigate('/subscriptions')}
                  >
                    <div style={{ width: 30, height: 30, borderRadius: 10, background: 'rgba(144,133,233,0.15)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                      <RepeatIcon size={13} color="#9085e9" />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.45)' }}>Looks recurring · seen {s.count}× · tap to review</div>
                      <div className="tabular" style={{ fontSize: 13, fontWeight: 700, marginTop: 1 }}>
                        {`${formatINR(s.amount)} · ${s.categoryId != null ? catMap[s.categoryId]?.name ?? 'Uncategorized' : 'Uncategorized'}`}
                      </div>
                    </div>
                    <ChevronRightIcon color="rgba(var(--text-rgb),0.3)" />
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {pending.length > 0 && (
          <div style={{ marginBottom: 22 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 10 }}>
              <div className="section-title">Pending</div>
              <div style={{ minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9, background: 'var(--ink)', color: 'var(--accent)', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 10, fontWeight: 800 }}>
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
                      <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.42)', marginTop: 1 }}>
                        {accountById(t.accountId)?.name} · tap to categorize
                      </div>
                    </div>
                  </div>
                  <ChevronRightIcon color="rgba(var(--text-rgb),0.3)" />
                </button>
              ))}
            </div>
          </div>
        )}

        <div>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 }}>
            <div className="section-title">Recent</div>
            <button
              className="card icon-btn"
              style={{ width: 30, height: 30 }}
              onClick={() => {
                setSearching((s) => !s);
                if (searching) setQuery('');
              }}
            >
              {searching ? <CloseIcon size={13} /> : <SearchIcon size={14} />}
            </button>
          </div>

          {searching && (
            <div className="card" style={{ borderRadius: 14, padding: '10px 14px', marginBottom: 10, display: 'flex', alignItems: 'center', gap: 9 }}>
              <SearchIcon size={14} color="rgba(var(--text-rgb),0.35)" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search by note, category, account…"
                style={{ flex: 1, fontSize: 13, background: 'none', border: 'none', outline: 'none', color: 'var(--text)', fontFamily: 'inherit' }}
              />
            </div>
          )}

          {recent.length === 0 ? (
            <div className="card" style={{ borderRadius: 18, padding: '26px 20px', textAlign: 'center' }}>
              <div style={{ width: 40, height: 40, borderRadius: 13, background: 'rgba(57,135,229,0.14)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 10px', fontSize: 17 }}>
                📝
              </div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>No transactions yet</div>
              <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4 }}>Tap the + to add your first one.</div>
            </div>
          ) : filteredRecent.length === 0 ? (
            <div className="card" style={{ borderRadius: 18, padding: '26px 20px', textAlign: 'center' }}>
              <div style={{ fontSize: 13, fontWeight: 600 }}>No matches for "{query.trim()}"</div>
              <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4 }}>Try a different word, or part of the amount.</div>
            </div>
          ) : (
          <div className="card row-list" style={{ borderRadius: 18, maxHeight: 420, overflowY: 'auto', WebkitOverflowScrolling: 'touch' }}>
            {filteredRecent.map((t) => {
              const cat = t.categoryId != null ? catMap[t.categoryId] : undefined;
              const account = accountById(t.accountId);
              const isOwe = t.source === 'owe';
              const isTransfer = t.source === 'transfer';
              const otherAccount = isTransfer && t.transferAccountId != null ? accountById(t.transferAccountId) : undefined;
              const transferTitle = t.sign === 1 ? `Transfer from ${otherAccount?.name ?? 'account'}` : `Transfer to ${otherAccount?.name ?? 'account'}`;
              return (
                <button
                  key={t.id}
                  className="row-item"
                  style={{ width: '100%', textAlign: 'left', background: isTransfer ? 'none' : `linear-gradient(90deg, ${hexToRgba(cat?.color ?? '#6f6e78', 0.07)}, transparent 65%)` }}
                  onClick={() => setSelectedTx(t)}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <div style={{ width: 32, height: 32, borderRadius: 10, background: isTransfer ? 'rgba(144,133,233,0.15)' : hexToRgba(cat?.color ?? '#6f6e78', 0.15), display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 14 }}>
                      {isTransfer || isOwe ? <SwapIcon size={14} color="#9085e9" /> : (cat?.emoji ?? '•')}
                    </div>
                    <div>
                      <div style={{ fontSize: 12.5, fontWeight: 600 }}>{isTransfer ? transferTitle : (t.note ?? cat?.name ?? 'Transaction')}</div>
                      <div style={{ fontSize: 10, color: 'rgba(var(--text-rgb),0.38)', marginTop: 1 }}>
                        {isTransfer || isOwe ? `${account?.name} · ${formatRelativeDate(t.date)}` : `${cat?.name} · ${account?.name} · ${formatRelativeDate(t.date)}`}
                      </div>
                    </div>
                  </div>
                  <div className="tabular" style={{ fontSize: 13, fontWeight: 600, color: isTransfer ? 'var(--text)' : t.sign === 1 ? 'var(--positive)' : 'var(--negative)' }}>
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
