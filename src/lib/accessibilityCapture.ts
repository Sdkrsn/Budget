import { registerPlugin, Capacitor } from '@capacitor/core';

interface AccessibilityAccessPluginApi {
  checkAccess(): Promise<{ granted: boolean }>;
  openSettings(): Promise<void>;
}

const AccessibilityAccess = registerPlugin<AccessibilityAccessPluginApi>('AccessibilityAccess');

export function isAppCloseCaptureSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

/** Whether the user has enabled the "App-Close Capture" accessibility service — required for the
 *  "did you just pay?" prompt, and only grantable from Android Settings itself. */
export async function checkAppCloseAccess(): Promise<boolean> {
  if (!isAppCloseCaptureSupported()) return false;
  const { granted } = await AccessibilityAccess.checkAccess();
  return granted;
}

/** Opens the system Accessibility settings screen for the user to grant it manually. */
export async function openAppCloseAccessSettings(): Promise<void> {
  if (!isAppCloseCaptureSupported()) return;
  await AccessibilityAccess.openSettings();
}
