import test from 'node:test';
import assert from 'node:assert/strict';
import {
  WIB_OFFSET_MS,
  computeExecutionWindow,
  formatCountdownDuration,
  formatWibHHmm,
  getAssetMarketSessionStatus,
  getUsMarketSessionAt,
  parseWibTimeToTimestamp,
  type EntryPlanState,
} from './executionWindow';

test('computeExecutionWindow calculates same-day WIB exit and countdown in now mode', () => {
  // 2026-12-01 10:00:00 WIB = 2026-12-01 03:00:00 UTC
  const entry10Wib = Date.UTC(2026, 11, 1, 10, 0, 0) - WIB_OFFSET_MS;
  const now1017Wib = entry10Wib + (17 * 60 + 42) * 1000; // 17m 42s elapsed

  const plan: EntryPlanState = {
    mode: 'now',
    anchorMs: entry10Wib,
    customTimeWib: '10:00',
  };

  const result = computeExecutionWindow(plan, 4, now1017Wib);
  assert.equal(result.entryLabel, '10:00 WIB');
  assert.equal(result.exitLabel, '14:00 WIB');
  assert.equal(result.watchlistTargetLabel, 'Target s/d 14:00 WIB');
  assert.equal(result.isNextDay, false);
  assert.equal(result.isLiveCountdown, true);
  assert.equal(result.countdownText, '03j 42m 18d');
  assert.ok(result.progressPercent > 7 && result.progressPercent < 8);
});

test('computeExecutionWindow rolls over past 23:59 with Besok prefix for 12h/24h or late custom entries', () => {
  const refNow = Date.UTC(2026, 11, 1, 15, 0, 0) - WIB_OFFSET_MS;
  const plan: EntryPlanState = {
    mode: 'custom',
    anchorMs: refNow,
    customTimeWib: '22:30',
  };

  const result4h = computeExecutionWindow(plan, 4, refNow);
  assert.equal(result4h.entryLabel, '22:30 WIB');
  assert.equal(result4h.exitLabel, 'Besok, 02:30 WIB');
  assert.equal(result4h.watchlistTargetLabel, 'Target s/d Besok 02:30 WIB');
  assert.equal(result4h.isNextDay, true);
  assert.equal(result4h.isLiveCountdown, false);

  const result24h = computeExecutionWindow(
    { mode: 'custom', anchorMs: refNow, customTimeWib: '08:30' },
    24,
    refNow
  );
  assert.equal(result24h.exitLabel, 'Besok, 08:30 WIB');
  assert.equal(result24h.isNextDay, true);
});

test('computeExecutionWindow handles +15m and +30m quick offsets accurately', () => {
  const anchor = Date.UTC(2026, 11, 1, 8, 30, 0) - WIB_OFFSET_MS;

  const plus15 = computeExecutionWindow({ mode: 'plus15', anchorMs: anchor, customTimeWib: '08:30' }, 4, anchor);
  assert.equal(plus15.entryLabel, '08:45 WIB');
  assert.equal(plus15.exitLabel, '12:45 WIB');

  const plus30 = computeExecutionWindow({ mode: 'plus30', anchorMs: anchor, customTimeWib: '08:30' }, 1, anchor);
  assert.equal(plus30.entryLabel, '09:00 WIB');
  assert.equal(plus30.exitLabel, '10:00 WIB');
});

test('parseWibTimeToTimestamp round-trips HH:mm in WIB regardless of host timezone', () => {
  const refNow = Date.UTC(2026, 11, 1, 14, 0, 0) - WIB_OFFSET_MS;
  const parsed = parseWibTimeToTimestamp('09:15', refNow);
  assert.equal(formatWibHHmm(parsed), '09:15');
  assert.equal(formatCountdownDuration(3661_000), '01j 01m 01d');
});

test('getUsMarketSessionAt and getAssetMarketSessionStatus distinguish OPEN, EXTENDED, CLOSED, and 24/7 Crypto', () => {
  // Tuesday 2026-12-01 11:00 EST (UTC-5) = 16:00 UTC = 23:00 WIB -> US Market Open
  const regularUsOpenUtc = Date.UTC(2026, 11, 1, 16, 0, 0);
  assert.equal(getUsMarketSessionAt(regularUsOpenUtc).state, 'OPEN');

  // Tuesday 2026-12-01 07:00 EST (UTC-5) = 12:00 UTC = 19:00 WIB -> US Extended Hours (Pre-market)
  const preMarketUtc = Date.UTC(2026, 11, 1, 12, 0, 0);
  assert.equal(getUsMarketSessionAt(preMarketUtc).state, 'EXTENDED');

  // Tuesday 2026-12-01 22:00 EST (UTC-5) = Wednesday 03:00 UTC = 10:00 WIB -> US Market Closed
  const overnightClosedUtc = Date.UTC(2026, 11, 2, 3, 0, 0);
  assert.equal(getUsMarketSessionAt(overnightClosedUtc).state, 'CLOSED');

  // Saturday -> US Market Closed
  const saturdayUtc = Date.UTC(2026, 11, 5, 16, 0, 0);
  assert.equal(getUsMarketSessionAt(saturdayUtc).state, 'CLOSED');

  // Crypto is always 24/7 active with no gap warning
  const cryptoStatus = getAssetMarketSessionStatus('CRYPTO', overnightClosedUtc, saturdayUtc);
  assert.equal(cryptoStatus.badgeLabel, '24/7 Market Active');
  assert.equal(cryptoStatus.exitWarning, null);

  // GOOGL with exit in closed session returns warning
  const googlClosedExit = getAssetMarketSessionStatus('US_STOCK', regularUsOpenUtc, overnightClosedUtc);
  assert.equal(googlClosedExit.badgeLabel, 'US Market Open');
  assert.ok(googlClosedExit.exitWarning && googlClosedExit.exitWarning.includes('gap'));
});
