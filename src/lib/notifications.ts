import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const DAILY_REMINDER_ID = 9001;
const BUDGET_ALERT_BASE_ID = 20000;
const SUBSCRIPTION_ALERT_BASE_ID = 30000;
const SIP_ALERT_BASE_ID = 40000;

function isNative(): boolean {
  return Capacitor.isNativePlatform();
}

/** Requests notification permission. Returns whether it was granted. */
export async function requestNotificationPermission(): Promise<boolean> {
  if (!isNative()) return false;
  const status = await LocalNotifications.checkPermissions();
  if (status.display === 'granted') return true;
  const req = await LocalNotifications.requestPermissions();
  return req.display === 'granted';
}

export async function scheduleDailyReminder(hour: number) {
  if (!isNative()) return;
  await LocalNotifications.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
  await LocalNotifications.schedule({
    notifications: [
      {
        id: DAILY_REMINDER_ID,
        title: 'Log today’s spending',
        body: 'Got a minute? Add anything you spent today before you forget.',
        schedule: { on: { hour, minute: 0 }, allowWhileIdle: true },
      },
    ],
  });
}

export async function cancelDailyReminder() {
  if (!isNative()) return;
  await LocalNotifications.cancel({ notifications: [{ id: DAILY_REMINDER_ID }] });
}

/** Reminds the day before a subscription's usual renewal day, every month (the "on" schedule
 *  repeats automatically at that granularity, same as scheduleDailyReminder's daily repeat). */
export async function scheduleSubscriptionRenewal(subscriptionId: number, name: string, amount: number, renewalDay: number) {
  if (!isNative()) return;
  const reminderDay = renewalDay > 1 ? renewalDay - 1 : 1;
  await LocalNotifications.cancel({ notifications: [{ id: SUBSCRIPTION_ALERT_BASE_ID + subscriptionId }] });
  await LocalNotifications.schedule({
    notifications: [
      {
        id: SUBSCRIPTION_ALERT_BASE_ID + subscriptionId,
        title: `${name} renews soon`,
        body: `₹${Math.round(amount).toLocaleString('en-IN')} usually goes out around the ${renewalDay}${ordinalSuffix(renewalDay)}.`,
        schedule: { on: { day: reminderDay, hour: 10, minute: 0 }, allowWhileIdle: true },
      },
    ],
  });
}

export async function cancelSubscriptionRenewal(subscriptionId: number) {
  if (!isNative()) return;
  await LocalNotifications.cancel({ notifications: [{ id: SUBSCRIPTION_ALERT_BASE_ID + subscriptionId }] });
}

/** Fires on the SIP's debit day itself (not the day before) — the point is to tell you
 *  money is about to leave today, so you're not surprised by the bank SMS. */
export async function scheduleSipReminder(sipId: number, fundName: string, amount: number, sipDay: number) {
  if (!isNative()) return;
  await LocalNotifications.cancel({ notifications: [{ id: SIP_ALERT_BASE_ID + sipId }] });
  await LocalNotifications.schedule({
    notifications: [
      {
        id: SIP_ALERT_BASE_ID + sipId,
        title: `${fundName} SIP today`,
        body: `₹${Math.round(amount).toLocaleString('en-IN')} will be debited today for your SIP.`,
        schedule: { on: { day: sipDay, hour: 9, minute: 0 }, allowWhileIdle: true },
      },
    ],
  });
}

export async function cancelSipReminder(sipId: number) {
  if (!isNative()) return;
  await LocalNotifications.cancel({ notifications: [{ id: SIP_ALERT_BASE_ID + sipId }] });
}

function ordinalSuffix(day: number): string {
  if (day % 10 === 1 && day !== 11) return 'st';
  if (day % 10 === 2 && day !== 12) return 'nd';
  if (day % 10 === 3 && day !== 13) return 'rd';
  return 'th';
}

export async function fireBudgetAlert(categoryId: number, categoryName: string, spent: number, limit: number) {
  if (!isNative()) return;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: BUDGET_ALERT_BASE_ID + categoryId,
        title: `${categoryName} budget reached`,
        body: `You've spent ₹${Math.round(spent).toLocaleString('en-IN')} of your ₹${Math.round(limit).toLocaleString('en-IN')} limit this month.`,
        schedule: { at: new Date(Date.now() + 500) },
      },
    ],
  });
}
