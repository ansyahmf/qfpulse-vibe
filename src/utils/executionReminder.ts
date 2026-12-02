import type { ActiveExecutionReminder, TimeframeHours } from '../types/market';

export const ACTIVE_REMINDERS_STORAGE_KEY = 'pfpulse_active_reminders_v1';

export type ReminderTriggerType = 'FIVE_MIN_WARNING' | 'TARGET_REACHED';

export interface ReminderAlertToast {
  id: string;
  reminderId: string;
  symbol: string;
  type: ReminderTriggerType;
  title: string;
  message: string;
  targetLabelWib: string;
  entryPriceUsd: number;
  targetPriceUsd: number;
  predictedChangePercent: number;
  triggeredAtMs: number;
}

export interface CreateExecutionReminderInput {
  symbol: string;
  name: string;
  timeframeHours: TimeframeHours;
  entryMs: number;
  exitMs: number;
  entryLabelWib: string;
  exitLabelWib: string;
  entryPriceUsd: number;
  targetPriceUsd: number;
  predictedChangePercent: number;
  nowMs?: number;
}

/**
 * Pure function to create an ActiveExecutionReminder record locking entry time, entry price,
 * and target sell time in WIB.
 */
export function createExecutionReminder(
  input: CreateExecutionReminderInput
): ActiveExecutionReminder {
  const createdAtMs = input.nowMs ?? Date.now();
  const remainingAtCreation = input.exitMs - createdAtMs;

  return {
    id: `${input.symbol}-${input.exitMs}`,
    symbol: input.symbol,
    name: input.name,
    timeframeHours: input.timeframeHours,
    entryMs: input.entryMs,
    exitMs: input.exitMs,
    entryLabelWib: input.entryLabelWib,
    exitLabelWib: input.exitLabelWib,
    entryPriceUsd: input.entryPriceUsd,
    targetPriceUsd: input.targetPriceUsd,
    predictedChangePercent: input.predictedChangePercent,
    notified5MinBefore: remainingAtCreation <= 5 * 60_000,
    notifiedTargetReached: remainingAtCreation <= 0,
    createdAtMs,
  };
}

/**
 * Pure function evaluating whether a reminder should fire a 5-minute preparation warning
 * or a target-reached Take Profit notification at `nowMs`.
 */
export function evaluateReminderTriggers(
  reminder: ActiveExecutionReminder,
  nowMs: number
): ReminderTriggerType | null {
  const remainingMs = reminder.exitMs - nowMs;

  if (remainingMs <= 0 && !reminder.notifiedTargetReached) {
    return 'TARGET_REACHED';
  }

  if (
    remainingMs > 0 &&
    remainingMs <= 5 * 60_000 &&
    !reminder.notified5MinBefore
  ) {
    return 'FIVE_MIN_WARNING';
  }

  return null;
}

/**
 * Formats remaining milliseconds into a concise Indonesian countdown string ("01j 14m" or "04m 25d").
 */
export function formatReminderCountdownShort(remainingMs: number): string {
  if (remainingMs <= 0) {
    return 'Target Tercapai (00m 00d)';
  }
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const hh = String(hours).padStart(2, '0');
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');

  if (hours > 0) {
    return `${hh}j ${mm}m`;
  }
  return `${mm}m ${ss}d`;
}

export function loadActiveReminders(): ActiveExecutionReminder[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(ACTIVE_REMINDERS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is ActiveExecutionReminder =>
        Boolean(item) &&
        typeof item.id === 'string' &&
        typeof item.symbol === 'string' &&
        typeof item.exitMs === 'number' &&
        typeof item.entryPriceUsd === 'number'
    );
  } catch {
    return [];
  }
}

export function saveActiveReminders(reminders: ActiveExecutionReminder[]): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(ACTIVE_REMINDERS_STORAGE_KEY, JSON.stringify(reminders));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Requests browser Notification permission gracefully without throwing.
 */
export async function requestBrowserNotificationPermission(): Promise<NotificationPermission | 'unsupported'> {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted' || Notification.permission === 'denied') {
    return Notification.permission;
  }
  try {
    return await Notification.requestPermission();
  } catch {
    return Notification.permission;
  }
}

/**
 * Dispatches a native browser Push Notification if permission is granted.
 */
export function sendBrowserExecutionNotification(title: string, body: string): void {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;
  try {
    new Notification(title, {
      body,
      icon: '/assets/aistudio/programf-icon48_38708262.png',
      tag: `pfpulse-${Date.now()}`,
    });
  } catch {
    // Ignore notification errors in restricted contexts
  }
}

/**
 * Synthesizes a soft, glass-like two-tone chime using the Web Audio API (no external .mp3 needed).
 */
export function playGentleTakeProfitChime(variant: ReminderTriggerType = 'TARGET_REACHED'): void {
  if (typeof window === 'undefined') return;
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;

    const ctx = new AudioCtx();
    const now = ctx.currentTime;

    const notes =
      variant === 'TARGET_REACHED'
        ? [587.33, 880.0, 1174.66] // D5 -> A5 -> D6 crystalline chord
        : [523.25, 659.25]; // C5 -> E5 gentle 5-min warning chime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + idx * 0.12);

      gain.gain.setValueAtTime(0.0001, now + idx * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.11, now + idx * 0.12 + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.12 + 0.55);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + idx * 0.12);
      osc.stop(now + idx * 0.12 + 0.58);
    });

    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1200);
  } catch {
    // Ignore Web Audio API restriction errors
  }
}
