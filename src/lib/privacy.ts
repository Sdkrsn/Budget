import { createContext, useContext, useEffect, useState, useCallback, createElement, type ReactNode } from 'react';
import { Capacitor } from '@capacitor/core';
import { BiometricAuth } from '@aparajita/capacitor-biometric-auth';
import { getPrivacyModeEnabled, setPrivacyModeEnabled } from './settings';

interface PrivacyState {
  enabled: boolean;
  hidden: boolean;
  reveal: () => Promise<boolean>;
  hide: () => void;
  setEnabled: (next: boolean) => void;
}

const MASK = '••••••';

const PrivacyContext = createContext<PrivacyState>({
  enabled: false,
  hidden: false,
  reveal: async () => true,
  hide: () => {},
  setEnabled: () => {},
});

export function usePrivacy() {
  return useContext(PrivacyContext);
}

export function maskAmount(text: string, hidden: boolean): string {
  return hidden ? MASK : text;
}

export function PrivacyProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabledState] = useState(getPrivacyModeEnabled());
  const [hidden, setHidden] = useState(getPrivacyModeEnabled());

  useEffect(() => {
    const onVisibility = () => {
      if (document.visibilityState !== 'visible' && enabled) setHidden(true);
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => document.removeEventListener('visibilitychange', onVisibility);
  }, [enabled]);

  const reveal = useCallback(async () => {
    if (!enabled) return true;
    if (!Capacitor.isNativePlatform()) {
      setHidden(false);
      return true;
    }
    try {
      const check = await BiometricAuth.checkBiometry();
      if (!check.isAvailable) {
        // No fingerprint/face enrolled on this device — nothing to gate behind, just reveal.
        setHidden(false);
        return true;
      }
      await BiometricAuth.authenticate({ reason: 'Unlock to view your numbers', cancelTitle: 'Cancel' });
      setHidden(false);
      return true;
    } catch {
      return false;
    }
  }, [enabled]);

  const hide = useCallback(() => setHidden(true), []);

  const setEnabled = useCallback((next: boolean) => {
    setPrivacyModeEnabled(next);
    setEnabledState(next);
    setHidden(next);
  }, []);

  return createElement(PrivacyContext.Provider, { value: { enabled, hidden, reveal, hide, setEnabled } }, children);
}
