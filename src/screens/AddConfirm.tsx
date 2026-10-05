import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { ChevronLeftIcon, DotsIcon, PlusIcon } from '../components/Icons';
import { CategoryModal } from '../components/CategoryModal';
import { BudgetExceededModal } from '../components/BudgetExceededModal';
import { formatINR } from '../lib/format';
import { spendForCategoryThisMonth, monthKey, budgetAdjustmentTotal } from '../lib/analytics';
import { getBudgetAlertsEnabled, hasNotifiedBudget, markBudgetNotified, clearBudgetNotified, getBigPurchaseSettings, setLastCaptureAccountId } from '../lib/settings';
import { haptics } from '../lib/haptics';
import { applyToBalance, createTransfer } from '../lib/ledger';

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
  const [toAccountId, setToAccountId] = useState<number | null>(null);
  const [categoryId, setCategoryId] = useState<number | null>(null);
  const [mode, setMode] = useState<'expense' | 'income' | 'transfer'>('expense');
  const [note, setNote] = useState('');
  const [initialized, setInitialized] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [budgetPrompt, setBudgetPrompt] = useState<{ categoryId: number; categoryName: string; spent: number; limit: number } | null>(null);

  useEffect(() => {
    if (initialized) return;
    if (pendingId != null) {
      if (pendingTx) {
        setAmount(String(pendingTx.amount));
        setAccountId(pendingTx.accountId);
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
  const isTransfer = !isPending && mode === 'transfer';
  const sign: 1 | -1 = isPending ? (pendingTx?.sign ?? -1) : mode === 'income' ? 1 : -1;
  const incomeTags = categories.filter((c) => c.kind === 'income');
  const incomeCategory = incomeTags.find((c) => c.name === 'Income') ?? incomeTags[0];
  const selectableCategories = categories.filter((c) => c.kind !== 'income');

  const canConfirm = isTransfer
    ? Number(amount) > 0 && accountId != null && toAccountId != null && accountId !== toAccountId
    : Number(amount) > 0 && accountId != null && (sign === 1 || categoryId != null);

  /** Returns true when it put up the "you went over budget" prompt — the caller holds off on
   *  navigating away until the user picks Finish & Reset or Let It Exceed. */
  async function checkBudget(catId: number | null): Promise<boolean> {
    if (catId == null) return false;
    const cat = categories?.find((c) => c.id === catId);
    if (!cat?.monthlyLimit || !getBudgetAlertsEnabled()) return false;
    const now = new Date();
    if (hasNotifiedBudget(catId, now)) return false;
    const rawSpent = await spendForCategoryThisMonth(catId, now);
    const adjustments = await db.budgetAdjustments.toArray();
    const effectiveSpent = rawSpent + budgetAdjustmentTotal(adjustments, catId, now);
    if (effectiveSpent < cat.monthlyLimit) return false;
    markBudgetNotified(catId, now);
    setBudgetPrompt({ categoryId: catId, categoryName: cat.name, spent: effectiveSpent, limit: cat.monthlyLimit });
    return true;
  }

  function finishAndNavigate() {
    if (toast) {
      setTimeout(() => navigate('/'), 1300);
    } else {
      navigate('/');
    }
  }

  async function handleFinishReset() {
    if (!budgetPrompt) return;
    haptics.light();
    await db.budgetAdjustments.add({
      categoryId: budgetPrompt.categoryId,
      month: monthKey(new Date()),
      amount: -budgetPrompt.spent,
      note: 'Finished & reset after going over budget',
    });
    clearBudgetNotified(budgetPrompt.categoryId, new Date());
    setBudgetPrompt(null);
    finishAndNavigate();
  }

  function handleExceed() {
    haptics.light();
    setBudgetPrompt(null);
    finishAndNavigate();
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

  function chooseMode(next: 'expense' | 'income' | 'transfer') {
    setMode(next);
    setCategoryId(null);
  }

  async function handleConfirm() {
    if (!canConfirm) return;
    haptics.success();

    if (isTransfer) {
      await createTransfer(accountId!, toAccountId!, Number(amount), new Date().toISOString().slice(0, 10), note || undefined);
      navigate('/');
      return;
    }

    const finalCategoryId = sign === 1 ? categoryId ?? incomeCategory?.id ?? null : categoryId;
    const finalAmount = Number(amount);
    const finalAccountId = accountId!;
    const finalSign = isPending ? pendingTx!.sign : sign;

    if (isPending && pendingTx) {
      setLastCaptureAccountId(finalAccountId);
      await db.transactions.update(pendingTx.id!, {
        accountId: finalAccountId,
        categoryId: finalCategoryId,
        amount: finalAmount,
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
    const rebalanceMessage = await maybeRebalanceBigPurchase(finalAmount, finalSign, finalCategoryId);
    if (rebalanceMessage) setToast(rebalanceMessage);

    const prompted = await checkBudget(finalCategoryId);
    if (!prompted) finishAndNavigate();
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
              <button className={`pill ${mode === 'expense' ? 'active' : ''}`} style={{ padding: '7px 14px' }} onClick={() => chooseMode('expense')}>
                Expense
              </button>
              <button className={`pill ${mode === 'income' ? 'active' : ''}`} style={{ padding: '7px 14px' }} onClick={() => chooseMode('income')}>
                Income
              </button>
              <button className={`pill ${mode === 'transfer' ? 'active' : ''}`} style={{ padding: '7px 14px' }} onClick={() => chooseMode('transfer')}>
                Transfer
              </button>
            </div>
          </div>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', marginTop: 22 }}>
          <div style={{ display: 'flex', alignItems: 'flex-start' }}>
            <span style={{ fontSize: 26, marginTop: 9, color: 'rgba(var(--text-rgb),0.4)' }}>₹</span>
            <input
              className="amount-input tabular"
              style={{ width: 220 }}
              inputMode="numeric"
              placeholder="0"
              value={amount}
              onChange={(e) => setAmount(e.target.value.replace(/[^0-9]/g, ''))}
              autoFocus={!isPending}
            />
          </div>
          <div style={{ fontSize: 11.5, color: 'rgba(var(--text-rgb),0.35)', marginTop: 8 }}>
            {isPending && Number(amount) === pendingTx?.amount ? 'Amount from SMS — tap to correct it' : 'Tap to edit amount'}
          </div>
        </div>

        {!isTransfer ? (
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
              <div style={{ fontSize: 10.5, color: 'rgba(var(--text-rgb),0.35)', marginTop: 6 }}>
                Originally guessed as {pendingAccount?.name} — tap a different account above to correct it.
              </div>
            )}
          </div>
        ) : (
          <>
            <div style={{ marginTop: 22 }}>
              <div className="eyebrow" style={{ marginBottom: 9 }}>From</div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                {accounts.map((a) => (
                  <button
                    key={a.id}
                    className={`card pill ${accountId === a.id ? 'active' : ''}`}
                    style={{ whiteSpace: 'nowrap' }}
                    onClick={() => { setAccountId(a.id!); if (toAccountId === a.id) setToAccountId(null); }}
                  >
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ marginTop: 18 }}>
              <div className="eyebrow" style={{ marginBottom: 9 }}>To</div>
              <div style={{ display: 'flex', gap: 8, overflowX: 'auto' }}>
                {accounts.filter((a) => a.id !== accountId).map((a) => (
                  <button key={a.id} className={`card pill ${toAccountId === a.id ? 'active' : ''}`} style={{ whiteSpace: 'nowrap' }} onClick={() => setToAccountId(a.id!)}>
                    {a.name}
                  </button>
                ))}
              </div>
            </div>
          </>
        )}

        {!isTransfer && (
          <div style={{ marginTop: 20 }}>
            <div className="eyebrow" style={{ marginBottom: 9 }}>{sign === 1 ? 'Income source' : 'Category'}</div>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0,1fr))', gap: '9px 6px' }}>
              {(sign === 1 ? incomeTags : selectableCategories).map((c) => {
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
              <button className="category-chip" onClick={() => setShowAddCategory(true)}>
                <div className="swatch" style={{ background: 'var(--card-bg)', borderColor: 'var(--hairline)', borderStyle: 'dashed' }}>
                  <PlusIcon size={16} color="rgba(var(--text-rgb),0.4)" />
                </div>
                <span className="label">Add</span>
              </button>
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

      {showAddCategory && (
        <CategoryModal
          kind={sign === 1 ? 'income' : 'expense'}
          onClose={() => setShowAddCategory(false)}
          onCreated={(id) => { setCategoryId(id); haptics.light(); }}
        />
      )}

      {budgetPrompt && (
        <BudgetExceededModal
          categoryName={budgetPrompt.categoryName}
          spent={budgetPrompt.spent}
          limit={budgetPrompt.limit}
          onFinishReset={handleFinishReset}
          onExceed={handleExceed}
        />
      )}
    </div>
  );
}
