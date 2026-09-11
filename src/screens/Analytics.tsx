import { useEffect, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { useNavigate } from 'react-router-dom';
import { ChevronLeftIcon, ChevronRightIcon, GearIcon } from '../components/Icons';
import { Donut } from '../components/Donut';
import { SpendLineChart } from '../components/SpendLineChart';
import { formatINR, formatPercent, monthLabel } from '../lib/format';
import { categoryMapOf, monthTotals, spendByCategory, dailySpend, percentChange, capSlicesWithOther } from '../lib/analytics';
import { PrivacyToggle } from '../components/PrivacyToggle';

export function Analytics() {
  const navigate = useNavigate();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const transactions = useLiveQuery(() => db.transactions.toArray(), []);

  useEffect(() => {
    setSelectedIndex(null);
  }, [monthOffset]);

  if (!categories || !transactions) return null;

  const now = new Date();
  const monthRef = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const prevMonthRef = new Date(monthRef.getFullYear(), monthRef.getMonth() - 1, 1);
  const catMap = categoryMapOf(categories);

  const { income, expense } = monthTotals(transactions, catMap, monthRef);
  const { income: prevIncome, expense: prevExpense } = monthTotals(transactions, catMap, prevMonthRef);
  const incomeDelta = percentChange(income, prevIncome);
  const expenseDelta = percentChange(expense, prevExpense);

  const slices = spendByCategory(transactions, catMap, monthRef);
  const donutData = capSlicesWithOther(slices);
  const { values, labels } = dailySpend(transactions, catMap, monthRef);

  const budgetItems = categories
    .filter((c) => c.monthlyLimit && c.monthlyLimit > 0)
    .map((c) => ({
      category: c,
      spent: slices.find((s) => s.category.id === c.id)?.value ?? 0,
      limit: c.monthlyLimit!,
    }));

  const selected = selectedIndex != null ? donutData[selectedIndex] : null;
  const centerLabel = selected ? selected.label : 'Total';
  const centerValue = selected ? formatINR(selected.value) : formatINR(expense);

  return (
    <div className="grain screen">
      <div className="glow-hero" style={{ height: 200 }}>
        <div className="blob-a" />
        <div className="fade" />
      </div>
      <div className="glow-bottom">
        <div className="blob-c" />
        <div className="blob-d" />
      </div>

      <div className="screen-fixed" style={{ paddingBottom: 4 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ fontSize: 21, fontWeight: 700, letterSpacing: '-0.02em' }}>Analytics</div>
          <div style={{ display: 'flex', gap: 8 }}>
            <PrivacyToggle />
            <button className="card icon-btn" onClick={() => navigate('/settings')}>
              <GearIcon />
            </button>
          </div>
        </div>
        <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 12 }}>
          <div className="card" style={{ display: 'flex', alignItems: 'center', gap: 4, padding: '6px 8px', borderRadius: 100 }}>
            <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setMonthOffset((o) => o - 1)}>
              <ChevronLeftIcon size={13} color="rgba(255,255,255,0.55)" />
            </button>
            <span style={{ fontSize: 12, fontWeight: 500, color: '#e5e4ea', padding: '0 2px' }}>{monthLabel(monthRef)}</span>
            <button className="icon-btn" style={{ width: 26, height: 26 }} onClick={() => setMonthOffset((o) => Math.min(0, o + 1))} disabled={monthOffset === 0}>
              <ChevronRightIcon size={13} color={monthOffset === 0 ? 'rgba(255,255,255,0.15)' : 'rgba(255,255,255,0.55)'} />
            </button>
          </div>
        </div>
      </div>

      <div className="screen-scroll">
        {expenseDelta != null && (
          <div className="card" style={{ borderRadius: 18, padding: 14, marginTop: 16, display: 'flex', alignItems: 'center', gap: 10 }}>
            <span style={{ fontSize: 18 }}>{expenseDelta <= 0 ? '🎉' : '📈'}</span>
            <div style={{ fontSize: 12.5, fontWeight: 500, lineHeight: 1.4 }}>
              You spent <strong>{formatPercent(Math.abs(expenseDelta), 0)}</strong> {expenseDelta <= 0 ? 'less' : 'more'} than last month.
            </div>
          </div>
        )}

        <div style={{ display: 'flex', gap: 10, marginTop: 10 }}>
          <div className="card" style={{ flex: 1, borderRadius: 18, padding: 14 }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Income</div>
            <div className="tabular" style={{ fontSize: 18, fontWeight: 700, marginTop: 5 }}>{formatINR(income)}</div>
            {incomeDelta != null && (
              <div style={{ fontSize: 10.5, color: incomeDelta >= 0 ? '#32d74b' : '#ff6b5b', fontWeight: 600, marginTop: 5 }}>
                {incomeDelta >= 0 ? '↑' : '↓'} {formatPercent(Math.abs(incomeDelta), 0)} vs last mo.
              </div>
            )}
          </div>
          <div className="card" style={{ flex: 1, borderRadius: 18, padding: 14 }}>
            <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.45)' }}>Expenses</div>
            <div className="tabular" style={{ fontSize: 18, fontWeight: 700, marginTop: 5 }}>{formatINR(expense)}</div>
            {expenseDelta != null && (
              <div style={{ fontSize: 10.5, color: expenseDelta <= 0 ? '#32d74b' : '#ff6b5b', fontWeight: 600, marginTop: 5 }}>
                {expenseDelta <= 0 ? '↓' : '↑'} {formatPercent(Math.abs(expenseDelta), 0)} vs last mo.
              </div>
            )}
          </div>
        </div>

        {budgetItems.length > 0 && (
          <div className="card" style={{ borderRadius: 20, padding: 16, marginTop: 12 }}>
            <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 12 }}>Budgets</div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
              {budgetItems.map(({ category, spent, limit }) => {
                const ratio = Math.min(spent / limit, 1);
                const over = spent >= limit;
                const barColor = over ? '#ff6b5b' : ratio >= 0.7 ? '#c98500' : '#32d74b';
                return (
                  <div key={category.id}>
                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 6 }}>
                      <span style={{ fontSize: 12, display: 'flex', alignItems: 'center', gap: 6 }}>
                        <span>{category.emoji === '•••' ? '•' : category.emoji}</span> {category.name}
                      </span>
                      <span style={{ fontSize: 11, color: over ? '#ff6b5b' : 'rgba(255,255,255,0.4)', fontWeight: over ? 700 : 400 }}>
                        {`${formatINR(spent)} / ${formatINR(limit)}`}
                      </span>
                    </div>
                    <div style={{ height: 6, borderRadius: 4, background: 'rgba(255,255,255,0.08)', overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${ratio * 100}%`, background: barColor, borderRadius: 4 }} />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div className="card" style={{ borderRadius: 20, padding: 16, marginTop: 12 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 11 }}>Spend by Category</div>
          {donutData.length === 0 ? (
            <div style={{ fontSize: 12.5, color: 'rgba(255,255,255,0.35)', padding: '20px 0' }}>No spend recorded this month.</div>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', gap: 16 }}>
              <Donut data={donutData} centerLabel={centerLabel} centerValue={centerValue} selectedIndex={selectedIndex} onSelect={setSelectedIndex} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 2, flex: 1, minWidth: 0 }}>
                {donutData.map((d, i) => {
                  const isSelected = selectedIndex === i;
                  return (
                    <button
                      key={d.label}
                      onClick={() => setSelectedIndex(isSelected ? null : i)}
                      style={{
                        display: 'flex', alignItems: 'center', justifyContent: 'space-between', fontSize: 11,
                        padding: '5px 6px', borderRadius: 9, width: '100%', textAlign: 'left',
                        background: isSelected ? `${d.color}1c` : 'transparent',
                        opacity: selectedIndex != null && !isSelected ? 0.5 : 1,
                        transition: 'background 0.15s ease, opacity 0.15s ease',
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: 6, color: 'rgba(255,255,255,0.8)', minWidth: 0, overflow: 'hidden' }}>
                        <span style={{ width: 7, height: 7, borderRadius: '50%', background: d.color, display: 'inline-block', flexShrink: 0 }} />
                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{d.label}</span>
                      </span>
                      <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 }}>
                        <span className="tabular" style={{ color: 'rgba(255,255,255,0.5)' }}>{formatINR(d.value)}</span>
                        <span style={{ color: 'rgba(255,255,255,0.35)', fontSize: 10, minWidth: 28, textAlign: 'right' }}>
                          {formatPercent((d.value / expense) * 100, 0)}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        <div className="card" style={{ borderRadius: 20, padding: 16, marginTop: 12 }}>
          <div style={{ fontSize: 13.5, fontWeight: 600, marginBottom: 2 }}>Spend Over Time</div>
          <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.35)', marginBottom: 6 }}>Drag across the chart for exact daily amounts</div>
          <SpendLineChart values={values} xLabels={labels} />
        </div>
      </div>
    </div>
  );
}
