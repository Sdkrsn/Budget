# Expense Tracker — Plan

**Status: Phase 12 (real redesign — flat/bento UI, dual theme) built.**

- **Picked the "flat bento" direction** (of three design-canvas explorations — metallic glass, holographic, flat/bento) and implemented it for real, with both light AND dark theme, not just one static look. Previous rounds recolored the same glass-card look with the same system font stack, which is why they read as "the same" on-device — Android never actually has SF Pro Display, so both prior mockups silently fell back to the same default font regardless of what the CSS asked for.
- **Real self-hosted fonts** (`@fontsource/space-grotesk` + `@fontsource/inter`, imported in `src/main.tsx`) instead of a system-font stack or a network-dependent Google Fonts `<link>` — matters for an offline-first app that shouldn't need connectivity to render its own UI.
- **Full light/dark theme system** (`src/styles/global.css`): semantic CSS custom properties (`--bg`, `--text`, `--text-NN`, `--card-bg`, `--ink`/`--ink-text` for the always-dark chip surfaces like the tab bar, `--accent`/`--accent-text` for the lime highlight, `--positive`/`--negative`) redefined per theme via `@media (prefers-color-scheme: dark)` (system default) and `:root[data-theme]` (explicit override) — flat cards (no more glass/blur), lime-and-ink-black brand system, bento 2-column account grid on Home replacing the horizontal card carousel. `src/lib/theme.ts` + a new "Appearance" card in Settings (System/Light/Dark) persist the explicit choice.
- **Every hardcoded `rgba(255,255,255,X)` / stray hex text color across every screen** (109 occurrences) was swept to theme-aware tokens (`rgba(var(--text-rgb),X)`, `var(--positive)`, `var(--negative)`, `var(--link)`, etc.) via a scripted pass, not hand-edited one by one — this is what makes every screen (Accounts, Analytics, Goals, Investments, Settings, Add/Confirm, all modals), not just Home, actually legible in both themes instead of just the flagship screen looking right.
- Verified with a headless-Chromium screenshot pass (Playwright, since `chromium-cli` wasn't available in this environment) across Home/Accounts/Analytics/Add/Settings/Goals/Investments in both color schemes — zero console errors, confirmed visually legible and on-brand in both light and dark before calling it done.
- Three design-canvas directions remain live for reference/comparison if you want to revisit: [metallic](https://claude.ai/artifact/1abVB5svzNncBHy6ntdutX), [holographic](https://claude.ai/artifact/ShZWdvFBmmE9yyyEUSRpLK), [flat/bento](https://claude.ai/artifact/6jMZdq2TJm9sdGmGFEbEVh) (the one actually built).

## Parked ideas (discussed, not built)

- **Jarvis (personal AI assistant) integration** — the app is local-only (Dexie/IndexedDB, no backend), so any bridge has to go through something the app can already do or add cheaply. Options discussed, from least to most work:
  1. **Shared-folder auto-sync** — reuse the now-working JSON/CSV export (`src/lib/exportData.ts`) to write a periodic snapshot into a Drive/Syncthing/Dropbox-synced folder; Jarvis polls that folder. No new permissions, no server.
  2. **On-device HTTP API** — small local server in-app (e.g. NanoHTTPD via a native plugin) exposing read endpoints (`/networth`, `/transactions`, `/budgets`, `/goals`); Jarvis queries it over LAN/Tailscale for live data instead of a snapshot.
  3. **Structured broadcast events** — fire an Android broadcast Intent with structured extras on key events (transaction confirmed, budget crossed, goal hit), for Jarvis (or Tasker/MacroDroid) to react to in near-real-time without polling.
  4. **Tool-calling / MCP surface** — expose `get_net_worth()`, `get_recent_transactions()`, `get_budget_status()`, `get_goal_progress()` etc. as callable tools so Jarvis's own reasoning loop pulls data on demand rather than being pushed a dump — best fit if Jarvis is itself LLM-based.
  - Open question before picking one: does Jarvis need this data only when phone + Jarvis are on the same device/network (favors 1–3, stays fully local/private), or does it need to reason about finances from anywhere (means data leaves the phone somehow — a deliberate privacy tradeoff, not a default). Revisit once that's decided.

**Status: Phase 11 (chart overhaul, working export) built.**

- **Category color palette re-validated against the dataviz skill's CVD/contrast checks** (`node scripts/validate_palette.js`) — Shopping (#7d8590), Health (#c9776a), and Travel (#5fb8c9) all failed the chroma floor and/or lightness band and read as muddy/gray, which is most of why the charts looked dull. Replaced with a validated set (Shopping → red #e66767, Health → green #008300, Travel → cyan #2a93b0); Rent/Food/Transport/Subscriptions/GF/Therapy were already on validated slots and untouched. A migration (`fixCategoryColors` in `src/lib/migrations.ts`) updates any category still sitting at the old exact hex, so existing installs pick up the fix automatically; `CategoryModal`'s swatch picker uses the same validated set for new/custom categories.
- **Donut chart is now interactive**: tapping a slice or its legend row highlights that slice (dims the rest) and swaps the center label from "Total" to that category's own name + amount — the touch equivalent of the hover layer the dataviz skill calls for. Legend rows now show amount *and* percent, not just percent. A `capSlicesWithOther` helper (`src/lib/analytics.ts`) folds anything past the 8th category into a single neutral "Other" slice, so a categorical palette is never asked to carry more distinct hues than it can separate.
- **Spend-over-time line chart got the interaction and axis labels it was missing**: drag/press across it for a crosshair + tooltip bubble with the exact day's amount, y-axis reference labels (max and half-max) so the shape has scale context, a smoothed (Catmull-Rom) line instead of straight segments, and a proper "No spending recorded yet" empty state instead of a flat line at zero. All verified live on the emulator, including the tap-to-select donut behavior.
- **Fixed a real bug, not just a look**: Export Backup (JSON) built a Blob URL behind a synthetic `<a download>` click — that's a no-op in a Capacitor Android WebView (no browser download manager to catch it), so tapping Export did nothing visible. Replaced with `@capacitor/filesystem` + `@capacitor/share` (`src/lib/exportData.ts`): write the file, then hand it to the native Android share sheet. Also added a CSV export of every transaction (date, amount, type, account, category, note, status, source) alongside the JSON backup, since CSV didn't exist at all before. Verified both live — the real Android share sheet opens with the correctly named file ready to send to Drive, Gmail, etc.

**Status: Phase 10 (privacy masking scoped down to totals only) built.**

- **"Hide numbers" now only masks the "how much money do I have" figures** — Net Worth, Cash, Invested (Home hero card), and every account/investment tile's balance (Home, Accounts, Investments). Every other number — individual transaction amounts everywhere (Recent, Pending, the receipt view), Analytics' income/expense/category totals, Goals' saved/target/monthly-need figures, budget-vs-limit numbers — is always visible now, never masked. Previously every single `<Money>`-wrapped figure in the app got blanked out under privacy mode, which was more than asked for. Verified live: with Hide Numbers on, Net Worth/Cash/account tiles show dots while the Recent list's transaction amounts stay fully visible in the same screen.

**Status: Phase 9 (GPay notification capture for SBI, editable pending-account) built.**

- **The SBI problem**: SBI doesn't send an SMS for UPI payments at all, so there was nothing for the SMS pipeline to ever catch — Axis works today only because Axis *does* text. Fix: a new `PaymentNotificationListenerService` (native `android.service.notification.NotificationListenerService`) reads Google Pay's own payment notification the instant it posts, regardless of which bank was behind it. New `GPayNotificationParser.java` looks for "paid"/"sent" (debit) or "received" (credit) phrasing plus a ₹ amount, and explicitly excludes anything with "request/pending/processing/fail/remind" so a collect-request or a not-yet-final payment never gets captured as if it happened. A matched payment flows through the *exact same* approve/decline notification, SharedPreferences queue, and dedupe window the SMS path already uses (`SmsParser`), so it lands in the same Pending tray the same way — no new JS-side plumbing needed for that part.
- **New Settings card, "GPay Auto-Capture"**, next to SMS Auto-Capture — shows ON/OFF and a button that opens Android's own Notification Access settings screen (`NotificationAccessPlugin.java`, `Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS`) — there's no in-app permission dialog for this, only a manual per-app toggle the user grants in system settings. Verified end-to-end on the emulator: the button opens the real system screen, our service shows up there labeled "Payment Capture", granting it flips to "Allow notification access for Expenses?" (Android's own confirmation, screenshotted), and the app's status correctly flips to ON when returning.
- **Pending confirm screen now lets you change the account**, not just view it — needed because GPay's notification text doesn't say which bank was used, so a GPay-captured item can't be auto-routed with confidence the way an SMS with an account suffix can. Falls back to a guess (credit card, or first bank) same as before; a small note appears if you pick something different than the guess.
- **Honest caveat**: the GPay text-parsing regex is a best-effort match against commonly-seen Google Pay phrasing — it was NOT tuned against a live sample, since there's no way to trigger a real GPay notification in this dev/test environment (no GPay installed, no real UPI transaction possible here). If it doesn't catch a real payment once granted on your phone, or catches something it shouldn't, send the exact notification text (long-press it → notification history, or just describe what it says) and the regex gets a one-line fix.

**Status: Phase 8 (edit/delete transactions, tab bar fix, "recalculate" made prominent) built.**

- **Edit & delete any transaction**: the receipt view (tap a Recent row) now has Edit and Delete buttons. Edit (`src/components/EditTransactionModal.tsx`) lets you change amount, account, category, date, note — on save it reverses the transaction's old balance effect and applies the new one (`editConfirmedTransaction` in `src/lib/ledger.ts`), so moving ₹2,200 down to ₹500 correctly nudges Net Worth back up by ₹1,700, not just overwrites the number. Delete (two-tap confirm, same pattern as account/goal deletion) reverses the effect and removes the row. Verified both live: editing an amount and deleting a transaction each moved Net Worth by exactly the expected delta.
- **Tab bar alignment fix**: the active pill's icon+label weren't reliably centered — depended on natural content height, which could drift on a real device's font metrics. Now the row has a fixed height and the content is centered inside it directly (`justify-content: center` + pinned `line-height`), so it can't drift regardless of device.
- **"Recalculate Balances Now" moved to the very top of Settings**, first card, with a highlighted border — it was easy to miss buried further down. Also wired the same backfill into the app's `visibilitychange` handler as a defensive backstop, in case a stale process from before an update never gets a fresh cold start to run the one-time fix.
- **Root-caused a "credit card balance went the wrong way" report**: for an account typed `credit_card`, balance represents the amount *owed*, so a purchase correctly *increases* it — that's real credit-card behavior, not a bug. An account that's actually a prepaid/stored-value card (e.g. a metro travel card that decrements as you spend) needs to be typed `bank` instead, via Edit Account — that's a one-time settings fix, not manual transaction re-entry, and every past transaction on that account will immediately compute the other way once switched.

**Status: Phase 7 (retroactive balance fix, transaction receipt view) built.**

- **Retroactive balance backfill** (`src/lib/migrations.ts`, `backfillAccountBalances`): the Phase 6 ledger fix only made *future* confirmations update balances — anything confirmed before that update (i.e. everything logged so far) still didn't count. Added `Transaction.balanceApplied` (marked `true` whenever `AddConfirm.tsx` confirms something) and a migration that runs on every app launch, finds any confirmed transaction still missing that flag, folds its effect into the account balance once, and marks it applied. Safe to run forever — already-applied transactions (everything going forward) are skipped every time, so there's no double-counting even across repeated launches or future updates. Verified by restoring a hand-built "pre-fix" backup (accounts at a stale balance + confirmed transactions with no `balanceApplied`) and confirming a cold relaunch correctly recalculated balances exactly once, then stayed put on a second relaunch.
- **Transaction detail / receipt view** (`src/components/TransactionDetailModal.tsx`): tapping any row in Home's Recent list now opens a bill-style bottom sheet — big amount, category emoji, a dashed-divider line-item list (category, account, full date, amount, source), and, for anything auto-captured from SMS, an "Original message" section showing the exact text it parsed, in a monospace quote box, with a decorative barcode strip at the bottom. Manual entries just skip the message section.

**Status: Phase 6 (balance bug fix, goals, auto-rebalance) built.**

- **Critical fix — confirmed transactions now actually change balances.** Previously, confirming a transaction (manual or from the SMS Pending tray) only wrote a `Transaction` row; nothing ever touched `Account.balance`, so Net Worth and account tiles stayed frozen forever regardless of activity. Added `src/lib/ledger.ts` (`applyToBalance`), called from `AddConfirm.tsx`'s `handleConfirm` for both the manual-add and pending-confirm paths. Bank accounts: a debit lowers the balance, a credit raises it. Credit cards store the outstanding amount owed as a positive number, so it's the reverse (a debit/spend raises it, a payment/credit lowers it). Verified end-to-end on the emulator: confirming a ₹12,000 credit raised Net Worth from ₹0 → ₹12,000, and a ₹6,000 Food expense right after correctly dropped it to ₹6,000.
- **Goals** (`src/screens/Goals.tsx`, new `goals` table, `GoalModal.tsx`, `ContributeGoalModal.tsx`): a 5th tab. Set a name, emoji, target amount, and optional target date (e.g. "iPhone 17, ₹80,000, by Dec"); a manual "+ Add" button lets you log contributions towards it. The top summary card shows this month's actual savings (income − expense) next to how much you'd need to save monthly across all dated goals to hit them on time.
- **Auto-rebalance for big purchases** (Settings → "Auto-rebalance big purchases"): set a trigger amount and a "non-priority" category. Any expense at or above that amount automatically records a `budgetAdjustment` (new table, month-scoped) that eats into the chosen category's budget ring for the month — a same-screen toast confirms it when it fires. This doesn't move real money (categories aren't separate pots against one shared bank balance) — it's a soft budget reallocation so the category's ring visibly reflects less room left. Verified: enabling it with a ₹5,000 threshold pulling from "Subscriptions" (limit ₹2,000), then confirming a ₹7,000 Transport expense, correctly made a Subscriptions budget ring appear on Home already over-limit.
- **Scrollable transaction history**: Home's Recent list no longer hard-caps at 20 items — it shows everything, in its own scrollable card (`max-height` + `overflow-y: auto`) instead of relying solely on the whole-page scroll.

**Status: Phase 5 (motion & polish) built.**

- **Haptics** (`@capacitor/haptics`, `src/lib/haptics.ts`): light tap feedback on toggles, tab switches, category selection, pull-to-refresh; a success buzz on confirming a transaction.
- **Sliding tab-bar indicator**: a glowing pill (`.tab-indicator` in `global.css`) animates between tabs instead of a flat color change.
- **Pull-to-refresh on Home** (`src/components/PullToRefresh.tsx`): pull down to re-check SMS, custom spinner, no library — plain touch handlers.
- **Skeleton loading shimmer**: `src/components/Skeleton.tsx`, used for Home's loading state instead of a blank flash.
- **Donut chart draw-in animation**: `Donut.tsx` animates each slice in via `stroke-dasharray` transition, staggered per segment.
- **Smooth tab transitions**: `App.tsx`'s `TabbedLayout` keys the routed screen by pathname and applies a `.screen-enter` fade/slide-up on mount.
- **Category color tinting**: Home's Recent transaction rows carry a subtle left-to-right gradient tint of their category color.
- **Sound on Approve/Decline**: native `ToneGenerator` tones (`SmsActionReceiver.java`) play through the notification audio stream when tapping Approve/Decline — no bundled audio asset needed.
- **Custom app icon & splash**: replaced the default Capacitor teal/robot adaptive icon (`ic_launcher_background.xml` / `drawable-v24/ic_launcher_foreground.xml`) with a dark aurora-gradient background + white arrow glyph, and the splash (`drawable/splash_gradient.xml`, referenced from `styles.xml`) with matching blobs + a centered badge. **Note:** on the test emulator the OS-level Android 12+ splash-screen system appeared to still be showing an older cached icon during rapid `install -r` cycles — this is a known OS/launcher icon-cache quirk, not a build error (the resources compiled cleanly). It should resolve on a real device install; if the old icon still shows after installing, a reboot or fresh install (not just `-r`) should clear it.

**Status: Phase 4 (privacy mode, investment quick-update, Home insights, account customization) built.**

- **Hide numbers / privacy mode** (Settings → "Hide numbers"): masks every balance/amount app-wide as `••••••`. An eye icon (Home/Accounts/Investments/Analytics headers) reveals — gated behind the device fingerprint/face via `@aparajita/capacitor-biometric-auth` (`src/lib/privacy.ts`, `src/components/Money.tsx`). Auto re-hides when the app backgrounds. Falls back to revealing without a prompt if the device has no biometry enrolled (no lockout).
- **Investments ↔ Groww**: no safe API/login integration exists (would mean storing brokerage credentials in the app), so instead there's a fast manual "Update Value" flow — tap the refresh icon on an investment card, type the current value from Groww, done (`src/components/QuickUpdateValueModal.tsx`).
- **Home screen additions**: a 30-day spend sparkline under Net Worth, circular budget-limit rings (for categories with a monthly limit set in Settings), a "Biggest expense this month" callout, and same-amount/same-category recurring-charge ("looks like a subscription") detection — all in `src/screens/Home.tsx`, heuristics in `src/lib/analytics.ts` and `src/lib/subscriptions.ts`.
- **Analytics month-over-month recap**: a plain-language "You spent X% less/more than last month" line, reusing the existing month-delta calculation.
- **Account customization**: pick an emoji icon + accent color per account in the Add/Edit Account sheet (`icon` field added to `Account`, no DB migration needed since it's unindexed).
- **Deferred**: a full light theme was requested but not built this round — most of the app's colors are hardcoded inline per screen rather than through the CSS token system, so a real (non-half-broken) light mode means auditing every screen's inline styles, not just flipping a toggle. Flagged as its own follow-up rather than shipped partially working.

**Status: Phase 3 (SMS auto-capture) built, now bidirectional.** A real, installable `.apk` was generated via Capacitor and sent to you directly — no PC, no Wi-Fi, no dev server needed once it's installed. See "Running it" at the end of this file for how to rebuild it after future changes.

**SMS auto-capture is built and verified end-to-end — for both debit and credit alerts, across all accounts, not just the card.** A custom native Android plugin (`android/app/src/main/java/com/siddharth/expensetracker/sms/`) detects a bank/card transaction SMS (matches on "debited"/"spent"/"paid" for expenses and "credited"/"deposited"/"received" for income, following the real SBI wording "your A/C XXXXX224470 has debit/credit for Rs.X...") and shows a system notification — "₹X spent/received — is this real? Detected from an SMS on ••XXXX. Spam/duplicate, or should I add it?" — with Approve/Decline buttons, directly addressing the fact that banks sometimes send duplicate/repeat alerts for one transaction. Approve queues it into the existing Pending tray (tap to categorize, same as before, correct +/- sign pre-filled); Decline discards it. Neither needs the app open.

**Which account it lands on:** the SMS's own account digits (e.g. "224470" from "A/C XXXXX224470") are matched against each account's `last4` (set via Accounts → edit). Until you fill in real last4 values (they're seeded as placeholder "0000"), it falls back to the credit card for debits and the first bank account for credits — set the real last 4 digits on each account in Accounts to get automatic, correct routing.

How it actually reads SMS: there are two mechanisms working together. A live `RECEIVE_SMS` broadcast listener (`SmsReceiver`) catches messages instantly — on this test emulator it reliably wins the race against Google Messages despite that being the default SMS app, thanks to a high manifest priority. As a backstop for phones where it doesn't, `SmsScanner` reads the shared SMS inbox (`content://sms/inbox`) on app launch/resume and via a "Check for new transactions now" button in Settings, so nothing is missed even if the live listener is starved on a given device.

**Two real bugs found and fixed:**
1. The `Context` handed to a plugin call can be a `ReceiverRestrictedContext`, and notifications posted through one can silently fail to persist (no exception, `notify()` just doesn't stick). Fixed by always calling `context.getApplicationContext()` before posting — see the comment in `SmsParser.java`.
2. **A bigger one:** `SmsReaderPlugin`'s permission check compared `getPermissionState("sms").toString()` against `"GRANTED"`, but this Capacitor version returns the lowercase `"granted"` — the comparison was always false, silently disabling `SmsScanner` (the "reliable" inbox-scan path) entirely from day one. It only looked like it worked in earlier testing because the live broadcast receiver (which has no such check) happened to catch every test message first. Fixed with a case-insensitive check in `SmsReaderPlugin.isSmsGranted()`. This means the inbox-scan backstop is only trustworthy as of this fix — if you were relying on "Check for new transactions now" before and it silently did nothing, that's why.

**Regex note:** the detection pattern now matches the real SBI wording you provided ("has debit/credit for Rs.X"), verified against simulated messages in that exact format. If a real message doesn't fire a notification, send a sample (amount can be fake) and `SmsParser.java`'s patterns can be tuned further.

Personal expense tracker for 3-4 bank accounts + an SBI Metro credit card, built for someone who won't manually log every transaction. Local-only (no login, no cloud), Android phone, ships first as an installable website (PWA) and later wraps into a real Android app via Capacitor.

## Core idea

- **SBI Metro Card** sends debit SMS ("₹64 debited...") → the Android app auto-reads and parses these, drops them into a **Pending** tray, user just taps a category and confirms. No typing amounts.
- **Everything else** (the 3-4 savings accounts, which don't send SMS) → a fast manual-add flow: number pad, emoji category grid, last-used account pre-selected. 2-3 taps.
- **All parsing happens on-device.** Nothing is sent to a server — this is a local-only app, no account, no login.

## Accounts tracked

- 3-4 bank/savings accounts (manual entry)
- 1 SBI Metro credit card (SMS auto-capture)
- 1 investments account (mutual funds / stocks — e.g. Groww/Zerodha), manual entry or balance updates

Each account is a card-style tile: name, masked number, balance/outstanding, last activity. The SBI card is visually distinct (metallic/gradient) from the plain savings accounts.

**Investments are treated as a holding, not spend.** Money moving from a bank account into an investment is still logged as a transaction (tagged with the `Invest` category, distinct teal color) so cash balances stay accurate, but it's excluded from the "spend by category" analytics — putting money into a mutual fund isn't an expense, it's a transfer into an asset. The investments account separately tracks **current value vs. amount invested**, showing a gain/loss % (green/red, same convention as everything else). The Home screen's top metric becomes **Net Worth** (cash + investment value) instead of just cash balance, with a breakdown row underneath.

## Categories

Starter set: Food, Rent, Transport, Subscriptions, Health, Travel, Shopping, Income, Misc — plus user-defined ones like **GF** and **Therapy**. Every category gets an emoji + a fixed color, and that color is reused everywhere the category appears (transaction list, add screen, analytics chart) so it always reads as the same thing.

## Screens

1. **Home / Dashboard** — total balance, this-month spend, horizontal account tiles, a "Pending" tray of SMS-captured transactions awaiting categorization, recent transactions list (amount colored green for income / red-ish for expense).
2. **Add / Confirm Transaction** — big amount entry, account chip selector, emoji category grid, optional note, confirm button. Doubles as the confirmation screen for auto-captured SMS transactions.
3. **Analytics** — month selector, spend-by-category donut, spend-over-time chart, income vs. expense comparison with month-over-month delta.
4. **Accounts** — full account/card list with balances and last activity, add-account action.

## Data model (rough)

```
Account   { id, name, type: bank | credit_card | investment, last4, color, balance }
Investment extends Account { investedAmount, currentValue }   // gain % = derived
Category  { id, name, emoji, color, kind: expense | income | invest }
Transaction {
  id, accountId, categoryId, amount, sign: + | -,
  note, date, source: manual | sms_auto,
  rawSmsText?, status: confirmed | pending
}
```

## Local storage & backup

Everything lives on-device (IndexedDB via Dexie.js) — no server, no account. Trade-off: uninstalling the app or switching phones loses data unless backed up. So the app includes a one-tap **export to JSON/CSV** (and matching import) as a manual backup/restore mechanism — not auto-sync, just an escape hatch.

## Tech stack

| Layer | Choice | Why |
|---|---|---|
| UI | React + TypeScript + Vite + plain CSS (design tokens) | fast iteration; plain CSS matched the bespoke glass/gradient system more precisely than fighting Tailwind's utility syntax for one-off values |
| Charts | Recharts / hand-rolled SVG | clean, themeable |
| Local DB | Dexie.js (IndexedDB) | real local database, not just localStorage |
| Packaging (now) | **PWA** — manifest + service worker | installable on the phone home screen, works offline, no App Store needed to start using it |
| Packaging (later) | **Capacitor** wrapping the same React app | real Android app shell without a rewrite |
| SMS capture (later) | Small Android-only Capacitor plugin (SMS Retriever/Broadcast Receiver) | feeds matched SBI debit texts into the same parsing logic already in the app |

## Path: website → phone → real app

1. **Phase 1 (now):** Ship as a responsive PWA. Add it to your home screen from the browser — it opens full-screen like an app, works offline, no SMS access yet (browsers can't read SMS), so all entries are manual during this phase.
2. **Phase 2:** Wrap the same codebase in Capacitor to get a real Android app shell — same UI, same local DB, no rewrite.
3. **Phase 3:** Add the native SMS-read Capacitor plugin (Android only) so the SBI card's debit texts auto-populate the Pending tray.

Local storage carries through all three phases unchanged.

## Running it

**The app itself (day to day):** just use it on your phone — it's installed like any other app now. No PC, no Wi-Fi, no dev server required.

**Rebuilding the `.apk` after future code changes** (this project uses Capacitor to wrap the web app as a native Android app):

```
npm install
npm run build          # builds the web app into dist/
npx cap sync android    # copies dist/ into the native android/ project
cd android
./gradlew.bat assembleDebug     # (Windows) or ./gradlew assembleDebug
```

The APK lands at `android/app/build/outputs/apk/debug/app-debug.apk` — install it over the old one (same package id, so it updates in place; your data stays since it's stored in the app's local database, untouched by reinstalling the same package... though uninstalling first would wipe it, so don't do that without exporting a backup via Settings first).

This machine already had the Android SDK + a JDK installed, which is why the native build worked without installing Android Studio — command-line SDK tools (`sdkmanager`, `adb`, Gradle) are all that's actually required.

**Signing:** `android/app/keystore/debug.keystore` is a project-local debug keystore, pinned explicitly in `android/app/build.gradle`'s `signingConfigs.debug` — deliberately NOT the machine-wide `~/.android/debug.keystore`. This means every debug build (from this Gradle CLI, from Android Studio, from a future CI) signs identically, so installing a new build always updates the app in place instead of requiring an uninstall first. Don't delete or regenerate this file — do that and every device with the app installed needs a fresh uninstall/reinstall once.

**Faster iteration with an emulator:** once an Android Studio virtual device (AVD) is running, `adb devices` will show it, and either `npx cap run android` (builds, installs, and launches in one step) or a plain `adb install -r android/app/build/outputs/apk/debug/app-debug.apk` pushes updates directly — no manual APK file transfer needed at all.

Data lives entirely in the app's local WebView storage on the phone — nothing synced elsewhere. Use Settings → Export/Import for backups, same as before.

## Open assumptions (flag if wrong)

- SBI Metro Card SMS alerts follow a consistent enough pattern to parse (amount, sometimes merchant) — will need a couple of real sample SMS texts to write the parser regex.
- The 3-4 savings accounts stay fully manual since they don't send transaction SMS.
- No cloud sync — single device, single phone, manual export as the only backup.
