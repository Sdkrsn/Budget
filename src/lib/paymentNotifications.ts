import { registerPlugin, Capacitor } from '@capacitor/core';

interface NotificationAccessPluginApi {
  checkAccess(): Promise<{ granted: boolean }>;
  openSettings(): Promise<void>;
}

const NotificationAccess = registerPlugin<NotificationAccessPluginApi>('NotificationAccess');

export function isPaymentCaptureSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/** Whether the user has granted "Notification access" — required for GPay capture, and only
 *  grantable from Android Settings itself (no in-app permission dialog exists for this). */
export async function checkNotificationAccess(): Promise<boolean> {
  if (!isPaymentCaptureSupported()) return false;
  const { granted } = await NotificationAccess.checkAccess();
  return granted;
}

/** Opens the system "Notification access" settings screen for the user to grant it manually. */
export async function openNotificationAccessSettings(): Promise<void> {
  if (!isPaymentCaptureSupported()) return;
  await NotificationAccess.openSettings();
}
