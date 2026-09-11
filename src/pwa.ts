import { Capacitor } from '@capacitor/core';

/**
 * The service worker exists only for the browser/PWA deployment (Phase 1).
 * Inside the native Capacitor app it's actively harmful: it can intercept
 * requests and keep serving an OLD cached build even after installing a
 * fresh APK, which looks exactly like "my update didn't take". So natively
 * we scrub any previously-registered worker + caches (in case an earlier
 * build installed one) and never register a new one; on the web we register
 * normally so installed PWAs keep getting updates.
 */
export async function bootstrapServiceWorker() {
  if (Capacitor.isNativePlatform()) {
    if ('serviceWorker' in navigator) {
      const registrations = await navigator.serviceWorker.getRegistrations();
      await Promise.all(registrations.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    return;
  }

  const { registerSW } = await import('virtual:pwa-register');
  registerSW({ immediate: true });
}
