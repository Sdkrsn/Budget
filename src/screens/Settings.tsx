import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type Category } from '../db/db';
import { resetAllData } from '../db/seed';
import { ChevronLeftIcon, TrashIcon, DotsIcon, PlusIcon } from '../components/Icons';
import { CategoryModal } from '../components/CategoryModal';
import {
  getBudgetAlertsEnabled, setBudgetAlertsEnabled,
  getDailyReminderEnabled, setDailyReminderEnabled,
  getReminderHour, setReminderHour,
  getBigPurchaseSettings, setBigPurchaseSettings,
  getSafeToSpendFloor, setSafeToSpendFloor,
} from '../lib/settings';
import { requestNotificationPermission, scheduleDailyReminder, cancelDailyReminder } from '../lib/notifications';
import { isSmsCaptureSupported, checkSmsPermission, requestSmsPermission } from '../lib/smsReader';
import { isPaymentCaptureSupported, checkNotificationAccess, openNotificationAccessSettings } from '../lib/paymentNotifications';
import { isAppCloseCaptureSupported, checkAppCloseAccess, openAppCloseAccessSettings } from '../lib/accessibilityCapture';
import { syncApprovedSms } from '../lib/smsSync';
import { syncQuickLogEntries } from '../lib/quickLogSync';
import { backfillAccountBalances } from '../lib/migrations';
import { exportBackupJSON, exportTransactionsCSV } from '../lib/exportData';
import { usePrivacy } from '../lib/privacy';
import { haptics } from '../lib/haptics';
import { getThemePreference, setThemePreference, type ThemePreference } from '../lib/theme';

function Switch({ on, onToggle }: { on: boolean; onToggle: () => void }) {
  return (
    <button className={`switch ${on ? 'on' : ''}`} onClick={() => { haptics.light(); onToggle(); }} aria-pressed={on}>
      <div className="thumb" />
    </button>
  );
}

const REMINDER_HOURS = [18, 19, 20, 21, 22, 23];

export function Settings() {
  const navigate = useNavigate();
  const privacy = usePrivacy();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<string | null>(null);
  const [confirmingReset, setConfirmingReset] = useState(false);
  const [budgetAlerts, setBudgetAlertsState] = useState(getBudgetAlertsEnabled());
  const [dailyReminder, setDailyReminderState] = useState(getDailyReminderEnabled());
  const [reminderHour, setReminderHourState] = useState(getReminderHour());
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [smsCapture, setSmsCapture] = useState(false);
  const [notifAccess, setNotifAccess] = useState(false);
  const [appCloseAccess, setAppCloseAccess] = useState(false);
  const [bigPurchase, setBigPurchaseState] = useState(getBigPurchaseSettings());
  const [safeFloor, setSafeFloorState] = useState(getSafeToSpendFloor());
  const [themePref, setThemePref] = useState<ThemePreference>(getThemePreference());

  function handleThemeChange(pref: ThemePreference) {
    haptics.light();
    setThemePref(pref);
    setThemePreference(pref);
  }

  const categories = useLiveQuery(() => db.categories.where('kind').equals('expense').toArray(), []);

  useEffect(() => {
    checkSmsPermission().then(setSmsCapture);
    checkNotificationAccess().then(setNotifAccess);
    checkAppCloseAccess().then(setAppCloseAccess);
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        checkNotificationAccess().then(setNotifAccess);
        checkAppCloseAccess().then(setAppCloseAccess);
      }
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  async function toggleSmsCapture() {
    if (smsCapture) {
      setStatus('SMS capture stays on at the Android level until you revoke it from Android Settings → Apps → Expenses → Permissions → SMS.');
      return;
    }
    const granted = await requestSmsPermission();
    if (!granted) {
      setStatus('SMS permission was denied — the app can’t read incoming texts without it.');
      return;
    }
    // The approve/decline alert is a plain Android notification — needs its own permission too.
    await requestNotificationPermission();
    setSmsCapture(true);
    setStatus('SMS capture is on. A card debit SMS will prompt you to approve or decline it.');
  }

  async function handleCheckNow() {
    setStatus('Checking…');
    const added = (await syncApprovedSms()) + (await syncQuickLogEntries());
    setStatus(added > 0 ? `Pulled in ${added} approved transaction${added > 1 ? 's' : ''}.` : 'Checked — nothing new to pull in.');
  }

  async function handleRecalculateBalances() {
    setStatus('Recalculating…');
    const fixed = await backfillAccountBalances();
    setStatus(
      fixed > 0
        ? `Fixed ${fixed} transaction${fixed > 1 ? 's' : ''} that hadn't been subtracted yet — balances are up to date.`
        : 'Already up to date — every transaction is already reflected in your balances.'
    );
  }

  async function toggleBudgetAlerts() {
    const next = !budgetAlerts;
    if (next) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        setStatus('Notification permission was denied — enable it in Android settings to use budget alerts.');
        return;
      }
    }
    setBudgetAlertsEnabled(next);
    setBudgetAlertsState(next);
  }

  async function toggleDailyReminder() {
    const next = !dailyReminder;
    if (next) {
      const granted = await requestNotificationPermission();
      if (!granted) {
        setStatus('Notification permission was denied — enable it in Android settings to use reminders.');
        return;
      }
      await scheduleDailyReminder(reminderHour);
    } else {
      await cancelDailyReminder();
    }
    setDailyReminderEnabled(next);
    setDailyReminderState(next);
  }

  async function handleReminderHourChange(hour: number) {
    setReminderHour(hour);
    setReminderHourState(hour);
    if (dailyReminder) await scheduleDailyReminder(hour);
  }

  async function handleLimitChange(categoryId: number, value: string) {
    const num = value.trim() === '' ? undefined : Number(value);
    await db.categories.update(categoryId, { monthlyLimit: num });
  }

  function updateBigPurchase(patch: Partial<typeof bigPurchase>) {
    const next = { ...bigPurchase, ...patch };
    setBigPurchaseState(next);
    setBigPurchaseSettings(next);
  }

  async function handleReset() {
    await resetAllData();
    setConfirmingReset(false);
    setStatus('Data reset. Fresh accounts and categories are ready.');
  }

  async function handleExport() {
    try {
      await exportBackupJSON();
      setStatus('Backup ready — pick where to save or send it.');
    } catch {
      setStatus('Could not export the backup.');
    }
  }

  async function handleExportCsv() {
    try {
      await exportTransactionsCSV();
      setStatus('CSV ready — pick where to save or send it.');
    } catch {
      setStatus('Could not export the CSV.');
    }
  }

  async function handleImportFile(file: File) {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed.accounts || !parsed.categories || !parsed.transactions) {
        setStatus('That file doesn’t look like a valid backup.');
        return;
      }
      await db.transaction('rw', db.accounts, db.categories, db.transactions, async () => {
        await db.accounts.clear();
        await db.categories.clear();
        await db.transactions.clear();
        await db.accounts.bulkAdd(parsed.accounts);
        await db.categories.bulkAdd(parsed.categories);
        await db.transactions.bulkAdd(parsed.transactions);
      });
      setStatus('Backup restored.');
    } catch {
      setStatus('Could not read that file.');
    }
  }

  return (
    <div className="grain">
      <div className="screen-plain">
        <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexShrink: 0 }}>
          <button className="card icon-btn" style={{ width: 36, height: 36 }} onClick={() => navigate(-1)}>
            <ChevronLeftIcon />
          </button>
          <div style={{ fontSize: 20, fontWeight: 700, letterSpacing: '-0.02em' }}>Settings</div>
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 22 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Appearance</div>
          <div style={{ display: 'flex', gap: 8 }}>
            {(['system', 'light', 'dark'] as ThemePreference[]).map((pref) => (
              <button
                key={pref}
                className={`pill ${themePref === pref ? 'active' : ''}`}
                style={{ flex: 1, justifyContent: 'center', padding: '9px 0', textTransform: 'capitalize' }}
                onClick={() => handleThemeChange(pref)}
              >
                {pref}
              </button>
            ))}
          </div>
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14, border: '1px solid rgba(57,135,229,0.35)' }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Account Balances</div>
          <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4, lineHeight: 1.5 }}>
            If a transaction was ever logged without lowering (or raising) its account's balance, this catches it up — no manual re-entry.
          </div>
          <button className="btn-primary" style={{ marginTop: 14, height: 44 }} onClick={handleRecalculateBalances}>
            Recalculate Balances Now
          </button>
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 12 }}>Notifications</div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ paddingRight: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 500 }}>Budget alerts</div>
              <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>Notify when a category hits its monthly limit</div>
            </div>
            <Switch on={budgetAlerts} onToggle={toggleBudgetAlerts} />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
            <div style={{ paddingRight: 12 }}>
              <div style={{ fontSize: 13, fontWeight: 500 }}>Daily reminder</div>
              <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2 }}>A nudge to log today's spending</div>
            </div>
            <Switch on={dailyReminder} onToggle={toggleDailyReminder} />
          </div>

          {dailyReminder && (
            <div style={{ marginTop: 12 }}>
              <select value={reminderHour} onChange={(e) => handleReminderHourChange(Number(e.target.value))}>
                {REMINDER_HOURS.map((h) => (
                  <option key={h} value={h}>
                    {h > 12 ? h - 12 : h}:00 {h >= 12 ? 'PM' : 'AM'}
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ paddingRight: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Hide numbers</div>
              <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4, lineHeight: 1.5 }}>
                Mask balances and amounts everywhere as •••••• — tap the eye icon to reveal with your fingerprint.
              </div>
            </div>
            <Switch on={privacy.enabled} onToggle={() => privacy.setEnabled(!privacy.enabled)} />
          </div>
        </div>

        {isSmsCaptureSupported() && (
          <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div style={{ paddingRight: 12 }}>
                <div style={{ fontSize: 14, fontWeight: 600 }}>SMS Auto-Capture</div>
                <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4, lineHeight: 1.5 }}>
                  When a card debit SMS arrives, you'll get a notification asking to Approve or Decline it — approved ones land in your Pending tray.
                </div>
              </div>
              <Switch on={smsCapture} onToggle={toggleSmsCapture} />
            </div>
            {smsCapture && (
              <button
                className="card"
                style={{ marginTop: 14, width: '100%', height: 44, borderRadius: 14, fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}
                onClick={handleCheckNow}
              >
                Check for new transactions now
              </button>
            )}
          </div>
        )}

        {isPaymentCaptureSupported() && (
          <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
            <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>UPI Auto-Capture (SBI)</div>
            <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2, lineHeight: 1.5 }}>
              SBI doesn't text or notify for UPI payments, so these two run together to catch every one automatically — no manual entry.
            </div>

            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
              <div style={{ paddingRight: 12 }}>
                <div style={{ fontSize: 13, fontWeight: 500 }}>Read GPay/BHIM notifications</div>
                <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2, lineHeight: 1.5 }}>
                  Catches the payment notification the instant either app posts it — the most reliable path when it fires.
                </div>
              </div>
              <div style={{ fontSize: 11, fontWeight: 700, color: notifAccess ? 'var(--positive)' : 'rgba(var(--text-rgb),0.4)', flexShrink: 0 }}>
                {notifAccess ? 'ON' : 'OFF'}
              </div>
            </div>
            <button
              className="card"
              style={{ marginTop: 10, width: '100%', height: 44, borderRadius: 14, fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}
              onClick={openNotificationAccessSettings}
            >
              {notifAccess ? 'Manage in Android Settings' : 'Grant Notification Access'}
            </button>

            {isAppCloseCaptureSupported() && (
              <>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 16, paddingTop: 16, borderTop: '1px solid rgba(var(--text-rgb),0.08)' }}>
                  <div style={{ paddingRight: 12 }}>
                    <div style={{ fontSize: 13, fontWeight: 500 }}>Prompt when GPay/BHIM closes</div>
                    <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 2, lineHeight: 1.5 }}>
                      Backstop for payments the notification misses — asks "did you just pay?" the moment you leave either app. Reply right in the notification, e.g. "paid 30 for egg puff from sbi", and it's logged and categorized automatically. Only watches which app is in front, never what's on screen.
                    </div>
                  </div>
                  <div style={{ fontSize: 11, fontWeight: 700, color: appCloseAccess ? 'var(--positive)' : 'rgba(var(--text-rgb),0.4)', flexShrink: 0 }}>
                    {appCloseAccess ? 'ON' : 'OFF'}
                  </div>
                </div>
                <button
                  className="card"
                  style={{ marginTop: 10, width: '100%', height: 44, borderRadius: 14, fontSize: 12.5, fontWeight: 600, color: 'var(--text)' }}
                  onClick={openAppCloseAccessSettings}
                >
                  {appCloseAccess ? 'Manage in Android Settings' : 'Grant Accessibility Access'}
                </button>
              </>
            )}
          </div>
        )}

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600 }}>Safe to Spend</div>
          <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4, lineHeight: 1.5 }}>
            Set each bank account's role from its edit screen in Accounts (Spending / Goals / Emergency). This is the floor
            — a simulated purchase that would drop your Spending balance below this gets flagged, no matter what the math says.
          </div>
          <div style={{ marginTop: 14 }}>
            <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginBottom: 6 }}>Never go below (₹)</div>
            <input
              inputMode="numeric"
              style={{ width: '100%' }}
              defaultValue={safeFloor}
              onBlur={(e) => {
                const v = Number(e.target.value.replace(/[^0-9]/g, '')) || 0;
                setSafeFloorState(v);
                setSafeToSpendFloor(v);
              }}
            />
          </div>
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Categories & Budgets</div>
          <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.45)', lineHeight: 1.5, marginBottom: 8 }}>
            Tap a category to rename it, change its color, or delete it. Set a monthly limit on the right — leave blank for no limit.
          </div>
          {categories?.map((c) => (
            <div key={c.id} className="limit-row">
              <button
                style={{ display: 'flex', alignItems: 'center', gap: 10, flex: 1, minWidth: 0, textAlign: 'left' }}
                onClick={() => setEditingCategory(c)}
              >
                <div style={{ width: 26, height: 26, borderRadius: 8, background: `${c.color}2e`, display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 13, flexShrink: 0 }}>
                  {c.emoji === '•••' ? <DotsIcon size={13} /> : c.emoji}
                </div>
                <span style={{ fontSize: 13, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{c.name}</span>
              </button>
              <input
                inputMode="numeric"
                placeholder="No limit"
                defaultValue={c.monthlyLimit ?? ''}
                onBlur={(e) => handleLimitChange(c.id!, e.target.value.replace(/[^0-9]/g, ''))}
              />
            </div>
          ))}

          <button className="btn-ghost" style={{ marginTop: 14 }} onClick={() => setShowAddCategory(true)}>
            <PlusIcon size={14} color="rgba(var(--text-rgb),0.4)" />
            Add Category
          </button>
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ paddingRight: 12 }}>
              <div style={{ fontSize: 14, fontWeight: 600 }}>Auto-rebalance big purchases</div>
              <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginTop: 4, lineHeight: 1.5 }}>
                When an expense crosses the threshold below, automatically pull that much out of a non-priority category's budget for the month.
              </div>
            </div>
            <Switch on={bigPurchase.enabled} onToggle={() => updateBigPurchase({ enabled: !bigPurchase.enabled })} />
          </div>

          {bigPurchase.enabled && (
            <div style={{ marginTop: 14, display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginBottom: 6 }}>Trigger amount (₹)</div>
                <input
                  inputMode="numeric"
                  style={{ width: '100%' }}
                  defaultValue={bigPurchase.threshold}
                  onBlur={(e) => updateBigPurchase({ threshold: Number(e.target.value.replace(/[^0-9]/g, '')) || 0 })}
                />
              </div>
              <div>
                <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.4)', marginBottom: 6 }}>Take budget from</div>
                <select
                  value={bigPurchase.categoryId ?? ''}
                  onChange={(e) => updateBigPurchase({ categoryId: e.target.value ? Number(e.target.value) : null })}
                  style={{ width: '100%' }}
                >
                  <option value="">Choose a category…</option>
                  {categories?.map((c) => (
                    <option key={c.id} value={c.id}>{c.name}</option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Backup & Restore</div>
          <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.45)', lineHeight: 1.5 }}>
            Everything here lives only on this device. Export a backup before switching phones or reinstalling.
          </div>

          <button className="btn-primary" style={{ marginTop: 16 }} onClick={handleExport}>
            Export Backup (JSON)
          </button>

          <button
            className="card"
            style={{ marginTop: 10, width: '100%', height: 50, borderRadius: 16, fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}
            onClick={handleExportCsv}
          >
            Export Transactions (CSV)
          </button>

          <button
            className="card"
            style={{ marginTop: 10, width: '100%', height: 50, borderRadius: 16, fontSize: 13.5, fontWeight: 600, color: 'var(--text)' }}
            onClick={() => fileInputRef.current?.click()}
          >
            Import Backup
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json"
            style={{ display: 'none' }}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleImportFile(file);
              e.target.value = '';
            }}
          />
        </div>

        <div className="card" style={{ borderRadius: 18, padding: 18, marginTop: 14 }}>
          <div style={{ fontSize: 14, fontWeight: 600, marginBottom: 4 }}>Reset Data</div>
          <div style={{ fontSize: 12, color: 'rgba(var(--text-rgb),0.45)', lineHeight: 1.5 }}>
            Wipes every account, category and transaction on this device and starts clean. Export a backup first if you want to keep anything.
          </div>
          <button
            style={{
              marginTop: 16, width: '100%', height: 50, borderRadius: 16, fontSize: 13.5, fontWeight: 600,
              display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8,
              background: confirmingReset ? 'rgba(255,107,91,0.16)' : 'rgba(var(--text-rgb),0.06)',
              border: `1px solid ${confirmingReset ? 'rgba(255,107,91,0.4)' : 'var(--hairline)'}`,
              color: confirmingReset ? 'var(--negative)' : 'var(--text)',
            }}
            onClick={() => (confirmingReset ? handleReset() : setConfirmingReset(true))}
          >
            <TrashIcon size={14} color={confirmingReset ? 'var(--negative)' : 'var(--text)'} />
            {confirmingReset ? 'Tap again to permanently reset' : 'Reset All Data'}
          </button>
        </div>

        {status && (
          <div style={{ fontSize: 11.5, color: 'var(--link)', marginTop: 14, lineHeight: 1.5 }}>{status}</div>
        )}

        <div style={{ fontSize: 11, color: 'rgba(var(--text-rgb),0.3)', marginTop: 18, lineHeight: 1.6 }}>
          Expense Tracker · local-only, no account, no cloud sync.
        </div>
      </div>

      {showAddCategory && <CategoryModal onClose={() => setShowAddCategory(false)} />}
      {editingCategory && <CategoryModal category={editingCategory} onClose={() => setEditingCategory(null)} />}
    </div>
  );
}
