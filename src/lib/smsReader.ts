import { registerPlugin, Capacitor } from '@capacitor/core';

interface ApprovedSmsItem {
  amount: number;
  sign: 1 | -1;
  acctSuffix: string | null;
  raw: string;
  bankHint: string;
  ts: number;
}

export interface QuickLogItem {
  text: string;
  ts: number;
}

interface SmsReaderPluginApi {
  checkPermission(): Promise<{ granted: boolean }>;
  requestSmsPermission(): Promise<{ granted: boolean }>;
  scanForNewSms(): Promise<void>;
  drainApprovedQueue(): Promise<{ items: ApprovedSmsItem[] }>;
  drainQuickLogQueue(): Promise<{ items: QuickLogItem[] }>;
}

const SmsReader = registerPlugin<SmsReaderPluginApi>('SmsReader');

export function isSmsCaptureSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.getPlatform() === 'android';
}

export async function checkSmsPermission(): Promise<boolean> {
  if (!isSmsCaptureSupported()) return false;
  const { granted } = await SmsReader.checkPermission();
  return granted;
}

export async function requestSmsPermission(): Promise<boolean> {
  if (!isSmsCaptureSupported()) return false;
  const { granted } = await SmsReader.requestSmsPermission();
  return granted;
}

export async function drainApprovedSms(): Promise<ApprovedSmsItem[]> {
  if (!isSmsCaptureSupported()) return [];
  const { items } = await SmsReader.drainApprovedQueue();
  return items;
}

/** Scans the SMS inbox for anything new since last time and pops an approve/decline
 * notification for matches — this is the reliable path (see native SmsScanner). */
export async function scanForNewSms(): Promise<void> {
  if (!isSmsCaptureSupported()) return;
  await SmsReader.scanForNewSms();
}

/** Drains free-text replies typed into the "Log it" box on the App-Close prompt —
 * queued natively (SmsActionReceiver), parsed and categorized on the JS side. */
export async function drainQuickLogEntries(): Promise<QuickLogItem[]> {
  if (!isSmsCaptureSupported()) return [];
  const { items } = await SmsReader.drainQuickLogQueue();
  return items;
}
