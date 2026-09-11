import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';

const DAILY_REMINDER_ID = 9001;
const BUDGET_ALERT_BASE_ID = 20000;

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
