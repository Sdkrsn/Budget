import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { ChevronLeftIcon, DotsIcon } from '../components/Icons';
import { formatINR } from '../lib/format';
import { spendForCategoryThisMonth, monthKey } from '../lib/analytics';
import { getBudgetAlertsEnabled, hasNotifiedBudget, markBudgetNotified, getBigPurchaseSettings } from '../lib/settings';
import { requestNotificationPermission, fireBudgetAlert } from '../lib/notifications';
import { haptics } from '../lib/haptics';
import { applyToBalance } from '../lib/ledger';

export function AddConfirm() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const pendingId = params.get('pendingId') ? Number(params.get('pendingId')) : null;

  const pendingTx = useLiveQuery(() => (pendingId != null ? db.transactions.get(pendingId) : undefined), [pendingId]);
  const accounts = useLiveQuery(() => db.accounts.where('type').notEqual('investment').toArray(), []);
  const categories = useLiveQuery(() => db.categories.toArray(), []);
  const pendingAccount = useLiveQuery(
    () => (pendingTx ? db.accounts.get(pendingTx.accountId) : undefined),
    [pendingTx]
  );

  const [amount, setAmount] = useState('');
  const [accountId, setAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [sign, setSign] = useState<1 | -1>(-1);
  const [note, setNote] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  useEffect(() => {
    if (initialized) return;
    if (pendingId != null) {
      if (pendingTx) {
        setAmount(String(pendingTx.amount));
        setAccountId(pendingTx.accountId);
        setSign(pendingTx.sign);
        setInitialized(true);
      }
    } else if (accounts && accounts.length > 0) {
      setAccountId(accounts[0].id!);
      setInitialized(true);
    }
  }, [pendingId, pendingTx, accounts, initialized]);

  if (!accounts || !categories) return null;
  if (pendingId != null && !pendingTx) return null;

  const isPending = pendingId != null;
  const incomeCategory = categories.find((c) => c.kind === 'income');
  const selectableCategories = categories.filter((c) => c.kind !== 'income');

  const canConfirm =
    Number(amount) > 0 &&
    accountId != null &&
    (sign === 1 || categoryId != null);

  async function checkBudget(catId: number | null) {
    if (catId == null) return;
    const cat = categories?.find((c) => c.id === catId);
    if (!cat?.monthlyLimit || !getBudgetAlertsEnabled()) return;
    const now = new Date();
    if (hasNotifiedBudget(catId, now)) return;
    const spent = await spendForCategoryThisMonth(catId, now);
    if (spent >= cat.monthlyLimit) {
      const granted = await requestNotificationPermission();
      if (granted) {
        await fireBudgetAlert(catId, cat.name, spent, cat.monthlyLimit);
        markBudgetNotified(catId, now);
      }
    }
  }

  async function maybeRebalanceBigPurchase(txAmount: number, txSign: 1 | -1, txCategoryId: number | null): Promise<string | null> {
    const rule = getBigPurchaseSettings();
    if (!rule.enabled || txSign !== -1 || txCategoryId == null) return null;
    if (rule.categoryId == null || rule.categoryId === txCategoryId) return null;
    if (txAmount < rule.threshold) return null;
    const sourceCategory = categories?.find((c) => c.id === rule.categoryId);
    if (!sourceCategory) return null;
    await db.budgetAdjustments.add({
      categoryId: rule.categoryId,
      month: monthKey(new Date()),
      amount: txAmount,
      note: 'Auto-rebalanced for a big purchase',
    });
    return `Big purchase — moved ${formatINR(txAmount)} out of ${sourceCategory.name}'s budget this month`;
  }

  async function handleConfirm() {
    if (!canConfirm) return;
    haptics.success();
    const finalCategoryId = isPending ? categoryId : sign === 1 ? incomeCategory?.id ?? null : categoryId;
    const finalAmount = Number(amount);
    const finalAccountId = accountId!;
    const finalSign = isPending ? pendingTx!.sign : sign;

    if (isPending && pendingTx) {
      await db.transactions.update(pendingTx.id!, {
        accountId: finalAccountId,
        categoryId,
        note: note || undefined,
        status: 'confirmed',
        balanceApplied: true,
      });
    } else {
      await db.transactions.add({
        accountId: accountId!,
        categoryId: finalCategoryId,
        amount: finalAmount,
        sign,
        note: note || undefined,
        date: new Date().toISOString().slice(0, 10),
        source: 'manual',
        status: 'confirmed',
        balanceApplied: true,
      });
    }
    await applyToBalance(finalAccountId, finalAmount, finalSign);
    await checkBudget(finalCategoryId);
    const rebalanceMessage = await maybeRebalanceBigPurchase(finalAmount, finalSign, finalCategoryId);
    if (rebalanceMessage) {
      setToast(rebalanceMessage);
      setTimeout(() => navigate('/'), 1300);
    } else {
      navigate('/');
    }
  }

  return (
    <div className="grain">
      <div className="glow-hero" style={{ height: 260 }}>
        <div className="blob-b" />
        <div className="fade" />
      </div>

      <div className="screen-plain">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <button className="card icon-btn" style={{ width: 36, height: 36 }} onClick={() => navigate(-1)}>
            <ChevronLeftIcon />
          </button>
          <div style={{ fontSize: 15, fontWeight: 600 }}>{isPending ? 'Confirm Transaction' : 'Add Transaction'}</div>
          <div style={{ width: 36, height: 36 }} />
        </div>

        {isPending && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '6px 12px', borderRadius: 100, background: 'rgba(57,135,229,0.14)', border: '1px solid rgba(57,135,229,0.28)' }}>
              <span style={{ width: 6, height: 6, borderRadius: '50%', background: '#3987e5' }} />
              <span style={{ fontSize: 11, color: '#9cc2f2', fontWeight: 500 }}>
                Auto-captured from {pendingAccount?.name ?? 'card'} SMS
              </span>
            </div>
          </div>
        )}

        {!isPending && (
          <div style={{ display: 'flex', justifyContent: 'center', marginTop: 16 }}>
            <div className="card" style={{ display: 'flex', padding: 3, borderRadius: 100 }}>
              <button
                className={`pill ${sign === -1 ? 'active' : ''}`}
                style={{ padding: '7px 16px' }}
                onClick={() => setSign(-1)}
              >
                Expense
              </button>
              <button
                className={`pill ${sign === 1 ? 'active' : ''}`}
                style={{ padding: '7px 16px' }}
                onClick={() => setSign(1)}
              >
                Income
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 22 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 26, marginTop: 9, color: 'rgba(255,255,255,0.4)' }}>₹</span>
            {isPending ? (
              <div className="tabular" style={{ fontSize: 54, fontWeight: 800, letterSpacing: '-0.03em', lineHeight: 1 }}>
                {amount ? Number(amount).toLocaleString('en-IN') : '0'}
              </div>
            ) : (
              <input
                className="amount-input tabular"
                style={{ width: 220 }}
                inputMode="numeric"
                placeholder="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
                autoFocus
              />
            )}
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(255,255,255,0.35)', marginTop: 8 }}>
            {isPending ? 'Amount from SMS' : 'Tap to edit amount'}
          </div>
        </div>

        <div style={{ marginTop: 22 }}>
          <div className="eyebrow" style={{ marginBottom: 9 }}>Account</div>
          <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
            {accounts.map((a) => (
              <button key={a.id} className={`card pill ${accountId === a.id ? 'active' : ''}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setAccountId(a.id!)}>
                {a.name}
              </button>
            ))}
          </div>
          {isPending && accountId !== pendingTx?.accountId && (
            <div style={{ fontSize: 10.5, color: 'rgba(255,255,255,0.35)', marginTop: 6 }}>
              Originally guessed as {pendingAccount?.name} — tap a different account above to correct it.
            </div>
          )}
        </div>

        {sign === -1 && (
          <div style={{ marginTop: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 9 }}>Category</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '9px 6px' }}>
              {selectableCategories.map((c) => {
                const selected = categoryId === c.id;
                return (
                  <button key={c.id} className={`category-chip ${selected ? 'selected' : ''}`} onClick={() => { haptics.light(); setCategoryId(c.id!); }}>
                    <div
                      className="swatch"
                      style={
                        selected
                          ? { background: `${c.color}2e`, borderColor: c.color }
                          : { background: 'var(--card-bg)', borderColor: 'var(--hairline)' }
                      }
                    >
                      {c.emoji === '•••' ? <DotsIcon /> : c.emoji}
                    </div>
                    <span className="label">{c.name}</span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ marginTop: 18 }}>
          <input
            className="card"
            style={{ width: '100%', borderRadius: 16, padding: '12px 16px', fontSize: 12.5, border: '1px solid var(--hairline)', background: 'var(--card-bg)' }}
            placeholder="Add a note (optional)"
            value={note}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>

        <div style={{ flex: 1 }} />

        <div style={{ paddingBottom: 30, paddingTop: 18 }}>
          <button className="btn-primary" style={{ opacity: canConfirm ? 1 : 0.5 }} disabled={!canConfirm} onClick={handleConfirm}>
            Confirm {amount ? formatINR(Number(amount)) : ''}
          </button>
        </div>
      </div>

      {toast && (
        <div
          style={{
            position: 'fixed', left: '50%', bottom: 'calc(env(safe-area-inset-bottom, 0px) + 28px)', transform: 'translateX(-50%)',
            maxWidth: 320, padding: '10px 16px', borderRadius: 100, background: 'rgba(201,133,0,0.16)', border: '1px solid rgba(201,133,0,0.4)',
            fontSize: 12, fontWeight: 500, color: '#f0c26b', textAlign: 'center', zIndex: 20,
          }}
        >
          {toast}
        </div>
      )}
    </div>
  );
}
