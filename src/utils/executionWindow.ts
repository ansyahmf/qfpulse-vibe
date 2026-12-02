import type { AssetCategory, TimeframeHours } from '../types/market';

export const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;

export type EntryPlanMode = 'now' | 'plus15' | 'plus30' | 'custom';

export interface EntryPlanState {
  mode: EntryPlanMode;
  /** Epoch ms representing the anchor time when mode is now / +15m / +30m */
  anchorMs: number;
  /** 24-hour HH:mm string in WIB (UTC+7) when mode is 'custom' */
  customTimeWib: string;
}

export interface ExecutionWindowSummary {
  entryMs: number;
  exitMs: number;
  entryTimeInputValue: string;
  entryLabel: string;
  exitLabel: string;
  watchlistTargetLabel: string;
  isNextDay: boolean;
  isLiveCountdown: boolean;
  remainingMs: number;
  progressPercent: number;
  countdownText: string;
  isExpired: boolean;
}

export type UsMarketSessionState = 'OPEN' | 'EXTENDED' | 'CLOSED';

export interface UsMarketSessionInfo {
  state: UsMarketSessionState;
  label: string;
  isActive: boolean;
}

export interface AssetMarketSessionStatus {
  badgeLabel: string;
  tone: 'active' | 'extended' | 'closed';
  exitWarning: string | null;
}

interface WibDateParts {
  year: number;
  month: number; // 0-indexed
  day: number;
  hours: number;
  minutes: number;
  seconds: number;
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, '0');
}

/**
 * Extracts deterministic calendar & clock parts in WIB (Asia/Jakarta, UTC+7)
 * regardless of the host machine or browser timezone.
 */
export function getWibParts(timestampMs: number): WibDateParts {
  const shifted = new Date(timestampMs + WIB_OFFSET_MS);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth(),
    day: shifted.getUTCDate(),
    hours: shifted.getUTCHours(),
    minutes: shifted.getUTCMinutes(),
    seconds: shifted.getUTCSeconds(),
  };
}

export function formatWibHHmm(timestampMs: number): string {
  const { hours, minutes } = getWibParts(timestampMs);
  return `${pad2(hours)}:${pad2(minutes)}`;
}

export function formatWibTimeLabel(timestampMs: number): string {
  return `${formatWibHHmm(timestampMs)} WIB`;
}

/**
 * Parses a 24-hour HH:mm string into an epoch timestamp on the same WIB calendar day as referenceNowMs.
 */
export function parseWibTimeToTimestamp(hhmm: string, referenceNowMs: number): number {
  const match = /^(\d{1,2}):(\d{2})$/.exec(hhmm.trim());
  if (!match) return referenceNowMs;

  const hours = Number(match[1]);
  const minutes = Number(match[2]);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return referenceNowMs;
  }

  const ref = getWibParts(referenceNowMs);
  return Date.UTC(ref.year, ref.month, ref.day, hours, minutes, 0, 0) - WIB_OFFSET_MS;
}

export function createDefaultEntryPlan(anchorMs = Date.now()): EntryPlanState {
  return {
    mode: 'now',
    anchorMs,
    customTimeWib: formatWibHHmm(anchorMs),
  };
}

export function formatCountdownDuration(remainingMs: number): string {
  const totalSeconds = Math.max(0, Math.floor(remainingMs / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  return `${pad2(hours)}j ${pad2(minutes)}m ${pad2(seconds)}d`;
}

/**
 * Computes exact WIB Entry & Target Exit timestamps, "Besok, HH:mm WIB" rollover formatting,
 * Watchlist mini target string, and live countdown progress (0 API calls).
 */
export function computeExecutionWindow(
  plan: EntryPlanState,
  timeframeHours: TimeframeHours,
  nowMs: number
): ExecutionWindowSummary {
  let entryMs: number;
  if (plan.mode === 'plus15') {
    entryMs = plan.anchorMs + 15 * 60_000;
  } else if (plan.mode === 'plus30') {
    entryMs = plan.anchorMs + 30 * 60_000;
  } else if (plan.mode === 'custom') {
    entryMs = parseWibTimeToTimestamp(plan.customTimeWib, nowMs);
  } else {
    entryMs = plan.anchorMs;
  }

  const durationMs = timeframeHours * 60 * 60 * 1000;
  const exitMs = entryMs + durationMs;

  const entryParts = getWibParts(entryMs);
  const exitParts = getWibParts(exitMs);

  const entryDayIndex = Math.floor(Date.UTC(entryParts.year, entryParts.month, entryParts.day) / 86_400_000);
  const exitDayIndex = Math.floor(Date.UTC(exitParts.year, exitParts.month, exitParts.day) / 86_400_000);
  const isNextDay = exitDayIndex > entryDayIndex;

  const entryHHmm = formatWibHHmm(entryMs);
  const exitHHmm = formatWibHHmm(exitMs);

  const entryLabel = `${entryHHmm} WIB`;
  const exitLabel = isNextDay ? `Besok, ${exitHHmm} WIB` : `${exitHHmm} WIB`;
  const watchlistTargetLabel = isNextDay
    ? `Target s/d Besok ${exitHHmm} WIB`
    : `Target s/d ${exitHHmm} WIB`;

  const isLiveCountdown = plan.mode === 'now';
  const remainingMs = Math.max(0, exitMs - nowMs);
  const elapsedMs = Math.max(0, Math.min(durationMs, nowMs - entryMs));
  const progressPercent = durationMs > 0 ? Math.round((elapsedMs / durationMs) * 1000) / 10 : 0;
  const isExpired = isLiveCountdown && nowMs >= exitMs;

  return {
    entryMs,
    exitMs,
    entryTimeInputValue: entryHHmm,
    entryLabel,
    exitLabel,
    watchlistTargetLabel,
    isNextDay,
    isLiveCountdown,
    remainingMs,
    progressPercent,
    countdownText: formatCountdownDuration(remainingMs),
    isExpired,
  };
}

/**
 * Evaluates US Stock Exchange (NASDAQ / NYSE) session status at any epoch timestamp
 * using America/New_York timezone rules (automatically handles EST/EDT DST transitions).
 * - Regular Open: Mon-Fri 09:30 - 16:00 ET
 * - Extended Hours: Mon-Fri 04:00 - 09:30 ET & 16:00 - 20:00 ET
 * - Closed: Sat-Sun or 20:00 - 04:00 ET
 */
export function getUsMarketSessionAt(timestampMs: number): UsMarketSessionInfo {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const parts = formatter.formatToParts(new Date(timestampMs));
  const weekday = parts.find((p) => p.type === 'weekday')?.value ?? 'Mon';
  const hour = Number(parts.find((p) => p.type === 'hour')?.value ?? '0');
  const minute = Number(parts.find((p) => p.type === 'minute')?.value ?? '0');

  if (weekday === 'Sat' || weekday === 'Sun') {
    return { state: 'CLOSED', label: 'US Market Closed', isActive: false };
  }

  const minutesSinceMidnight = hour * 60 + minute;
  const regularStart = 9 * 60 + 30; // 09:30 ET
  const regularEnd = 16 * 60; // 16:00 ET
  const preMarketStart = 4 * 60; // 04:00 ET
  const afterHoursEnd = 20 * 60; // 20:00 ET

  if (minutesSinceMidnight >= regularStart && minutesSinceMidnight < regularEnd) {
    return { state: 'OPEN', label: 'US Market Open', isActive: true };
  }

  if (
    (minutesSinceMidnight >= preMarketStart && minutesSinceMidnight < regularStart) ||
    (minutesSinceMidnight >= regularEnd && minutesSinceMidnight < afterHoursEnd)
  ) {
    return { state: 'EXTENDED', label: 'US Extended Hours', isActive: true };
  }

  return { state: 'CLOSED', label: 'US Market Closed', isActive: false };
}

/**
 * Returns market availability badge & optional target-exit gap warning for Crypto vs US Stocks (GOOGL).
 */
export function getAssetMarketSessionStatus(
  category: AssetCategory,
  nowMs: number,
  exitMs: number
): AssetMarketSessionStatus {
  if (category === 'CRYPTO') {
    return {
      badgeLabel: '24/7 Market Active',
      tone: 'active',
      exitWarning: null,
    };
  }

  const currentSession = getUsMarketSessionAt(nowMs);
  const exitSession = getUsMarketSessionAt(exitMs);

  let badgeLabel: string;
  let tone: 'active' | 'extended' | 'closed';

  if (currentSession.state === 'OPEN') {
    badgeLabel = 'US Market Open';
    tone = 'active';
  } else if (currentSession.state === 'EXTENDED') {
    badgeLabel = 'US Extended Hours';
    tone = 'extended';
  } else {
    badgeLabel = 'US Market Closed';
    tone = 'closed';
  }

  let exitWarning: string | null = null;
  if (exitSession.state === 'CLOSED') {
    exitWarning =
      'Target jam jual jatuh di luar jam aktif bursa AS. Waspadai potensi gap harga saat pembukaan pasar berikutnya.';
  } else if (exitSession.state === 'EXTENDED') {
    exitWarning =
      'Target jam jual jatuh pada sesi Extended Hours AS — likuiditas lebih tipis dan spread dapat melebar dibanding jam reguler.';
  }

  return {
    badgeLabel,
    tone,
    exitWarning,
  };
}
