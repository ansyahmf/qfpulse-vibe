import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildQuantitativePrediction,
  calculateATR,
  calculateBollingerBands,
  calculateEMA,
  calculateMACD,
  calculateRSI,
  calculateRVOL,
  computeTechnicalIndicators,
  getCandleIntervalForHorizon,
  getCryptoLogoFallbackUrls,
  sanitizeImageUrl,
  selectTopCandidates,
} from './indicators';
import type { DiscoveredAsset, OhlcvCandle } from '../types/market';

function makeTrendingCandles(count = 60, start = 100, step = 0.8): OhlcvCandle[] {
  const candles: OhlcvCandle[] = [];
  let price = start;
  for (let i = 0; i < count; i += 1) {
    // Realistic market structure: gentle oscillation/pullbacks then accelerating breakout in final 14 candles
    const isBreakoutPhase = i >= count - 14;
    const delta = isBreakoutPhase
      ? step * (0.9 + ((i - (count - 14)) / 14) * 0.9) + (i % 4 === 0 ? -step * 0.35 : 0)
      : Math.sin(i * 0.55) * step * 1.1 + step * 0.12;
    const open = price;
    const close = Math.max(1, price + delta);
    const high = Math.max(open, close) * 1.008;
    const low = Math.min(open, close) * 0.994;
    const volume = i === count - 1 ? 3500 : 1200 + (i % 5) * 80;
    candles.push({ time: 1700000000000 + i * 3600_000, open, high, low, close, volume });
    price = close;
  }
  return candles;
}

test('getCandleIntervalForHorizon maps 1/4/12/24h to 15m/1h/2h/4h', () => {
  assert.equal(getCandleIntervalForHorizon(1), '15m');
  assert.equal(getCandleIntervalForHorizon(4), '1h');
  assert.equal(getCandleIntervalForHorizon(12), '2h');
  assert.equal(getCandleIntervalForHorizon(24), '4h');
});

test('RSI, EMA, MACD, Bollinger, RVOL, and ATR calculate valid bullish values on uptrend', () => {
  const candles = makeTrendingCandles(60, 100, 0.7);
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);

  const rsi = calculateRSI(closes, 14);
  assert.ok(rsi > 55 && rsi <= 95, `expected bullish RSI, got ${rsi}`);

  const ema9 = calculateEMA(closes, 9);
  const ema21 = calculateEMA(closes, 21);
  assert.ok(ema9 > ema21, 'EMA9 should exceed EMA21 in uptrend');

  const macd = calculateMACD(closes);
  assert.equal(macd.bullishCross, true);

  const bb = calculateBollingerBands(closes, 20, 2);
  assert.ok(bb.upper > bb.middle && bb.middle > bb.lower);

  const rvol = calculateRVOL(volumes, 20);
  assert.ok(rvol > 2.0, `expected elevated RVOL > 2, got ${rvol}`);

  const { atr14, atrPercent } = calculateATR(candles, 14);
  assert.ok(atr14 > 0 && atrPercent > 0);
});

test('computeTechnicalIndicators produces high bullishConfluenceScore and structured prediction', () => {
  const candles = makeTrendingCandles(60, 50, 0.45);
  const indicators = computeTechnicalIndicators(candles, '1h');
  assert.ok(indicators.bullishConfluenceScore >= 60);
  assert.ok(indicators.detectedPattern.length > 5);

  const asset: DiscoveredAsset = {
    symbol: 'SOL',
    name: 'Solana',
    subtitle: 'Pluang Spot Crypto',
    category: 'CRYPTO',
    priceUsd: candles[candles.length - 1].close,
    change24hPercent: 6.4,
    high24hUsd: candles[candles.length - 1].high,
    low24hUsd: candles[0].low,
    volume24hUsd: 450_000_000,
    dataSource: 'binance',
  };

  const pred = buildQuantitativePrediction(asset, indicators, 1, 4);
  assert.equal(pred.rank, 1);
  assert.equal(pred.direction, 'BULLISH');
  assert.ok(pred.probabilityPercent >= 55 && pred.probabilityPercent <= 94);
  assert.equal(pred.technicalBreakdown.length, 3);
  assert.ok(pred.keyLevels.support < pred.keyLevels.resistance);
  assert.match(pred.riskRewardRatio, /^1 : \d+\.\d$/);
});

test('selectTopCandidates filters 400+ synthetic tokens down to top 25 strongest momentum candidates', () => {
  const pool: DiscoveredAsset[] = Array.from({ length: 420 }, (_, i) => ({
    symbol: `TOK${i}`,
    name: `Token ${i}`,
    subtitle: 'Spot Crypto',
    category: 'CRYPTO',
    priceUsd: 10,
    change24hPercent: i === 77 ? 8.5 : (i % 15) - 6,
    high24hUsd: i === 77 ? 10.1 : 11.2,
    low24hUsd: 8.8,
    volume24hUsd: i === 77 ? 800_000_000 : 1_500_000 + i * 50_000,
    dataSource: 'binance',
  }));

  const top25 = selectTopCandidates(pool, 25);
  assert.equal(top25.length, 25);
  assert.equal(top25[0].symbol, 'TOK77');
});

test('getCryptoLogoFallbackUrls builds 3-tier priority chain and blocks unsafe URLs', () => {
  assert.equal(sanitizeImageUrl('javascript:alert(1)'), null);
  assert.equal(sanitizeImageUrl('http://localhost:3000/x.png'), null);
  assert.equal(
    sanitizeImageUrl('https://assets.coingecko.com/coins/images/1/large/bitcoin.png'),
    'https://assets.coingecko.com/coins/images/1/large/bitcoin.png'
  );

  const chain = getCryptoLogoFallbackUrls(
    'SOL',
    'https://assets.coingecko.com/coins/images/4128/large/solana.png'
  );
  assert.equal(chain.length, 3);
  assert.equal(chain[0], 'https://assets.coingecko.com/coins/images/4128/large/solana.png');
  assert.equal(chain[1], 'https://assets.coincap.io/assets/icons/sol@2x.png');
  assert.match(chain[2], /atomiclabs\/cryptocurrency-icons.*\/sol\.png$/);
});

test('Pluang Whitelist allows active coins (including CLOUD, GNS, FIGHT) and permanently blocks delisted tickers', async () => {
  const {
    isPluangWhitelistedCrypto,
    isPluangDelistedSymbol,
    isAllowedPluangScreenerSymbol,
    filterPluangActiveCryptoPool,
  } = await import('../data/pluangWhitelist');

  // Active Pluang coins
  for (const ticker of ['BTC', 'ETH', 'SOL', 'RENDER', 'VIRTUAL', 'CLOUD', 'GNS', 'FIGHT', 'PEPE']) {
    assert.equal(isPluangWhitelistedCrypto(ticker), true, `${ticker} should be whitelisted`);
    assert.equal(isPluangDelistedSymbol(ticker), false, `${ticker} should not be delisted`);
  }

  // Pinned US stock GOOGL
  assert.equal(isAllowedPluangScreenerSymbol('GOOGL'), true);

  // Permanently blocked delisted coins
  for (const delisted of ['WAVES', 'OMG', 'XEM', 'MULTI', 'TORN', 'BTS', 'SRM', 'FTT', 'LUNC', 'ANC', 'MIR', 'LOOM', 'REEF', 'UNFI', 'KLAY', 'WRX', 'STMX', 'VIDT']) {
    assert.equal(isPluangDelistedSymbol(delisted), true, `${delisted} must be blacklisted`);
    assert.equal(isPluangWhitelistedCrypto(delisted), false, `${delisted} must not be allowed`);
  }

  const makePoolItem = (symbol: string): DiscoveredAsset => ({
    symbol,
    name: symbol,
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 10,
    change24hPercent: 5,
    high24hUsd: 11,
    low24hUsd: 9,
    volume24hUsd: 10_000_000,
    dataSource: 'binance',
  });

  const mixedPool: DiscoveredAsset[] = [
    makePoolItem('SOL'),
    makePoolItem('CLOUD'),
    makePoolItem('FIGHT'),
    makePoolItem('WAVES'),
    makePoolItem('FTT'),
    makePoolItem('UNKNOWNCOINXYZ'),
  ];
  const filtered = filterPluangActiveCryptoPool(mixedPool);
  assert.deepEqual(
    filtered.map((item) => item.symbol),
    ['SOL', 'CLOUD', 'FIGHT']
  );
});

test('selectHighUpsideTop10 prioritizes >= +5.0% coins first and tags remaining fallback slots with isFallbackMomentum', async () => {
  const { selectHighUpsideTop10 } = await import('./indicators');
  const strongCandles = makeTrendingCandles(60, 50, 0.75);
  const strongIndicators = computeTechnicalIndicators(strongCandles, '1h');

  const mildCandles = makeTrendingCandles(60, 100, 0.04);
  const mildIndicators = {
    ...computeTechnicalIndicators(mildCandles, '1h'),
    bullishConfluenceScore: 54,
    rvol: 0.95,
    bbBreakout: false,
    bbSqueeze: false,
    macdBullishCross: false,
    isBreakoutAlert: false,
    isHighUpsideCandidate: false,
    atrPercent: 0.45,
  };

  const makeMockAsset = (
    symbol: string,
    change24hPercent: number,
    highUpside: boolean
  ): DiscoveredAsset & { indicators: typeof strongIndicators } => ({
    symbol,
    name: symbol,
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 10,
    change24hPercent,
    high24hUsd: highUpside ? 11.4 : 10.12,
    low24hUsd: highUpside ? 9.1 : 9.92,
    volume24hUsd: 50_000_000,
    dataSource: 'binance',
    indicators: highUpside ? strongIndicators : mildIndicators,
  });

  const evaluated = [
    makeMockAsset('BTC', 0.4, false),
    makeMockAsset('VIRTUAL', 9.2, true),
    makeMockAsset('ETH', 0.6, false),
    makeMockAsset('CLOUD', 7.8, true),
    makeMockAsset('FIGHT', 6.5, true),
  ];

  const top5 = selectHighUpsideTop10(evaluated, 4, 5);
  assert.equal(top5.length, 5);
  // First 3 have >= +5.0% -> isFallbackMomentum is false
  assert.equal(top5[0].isFallbackMomentum, false);
  assert.equal(top5[1].isFallbackMomentum, false);
  assert.equal(top5[2].isFallbackMomentum, false);
  assert.ok(top5[0].quantPrediction.predictedChangePercent >= 5.0);
  assert.ok(top5[1].quantPrediction.predictedChangePercent >= 5.0);
  assert.ok(top5[2].quantPrediction.predictedChangePercent >= 5.0);
  // Remaining 2 have < +5.0% -> isFallbackMomentum is true ("Top Momentum Tersedia")
  assert.equal(top5[3].isFallbackMomentum, true);
  assert.equal(top5[4].isFallbackMomentum, true);
});

test('executionReminder locks entry/exit WIB schedule and fires 5-minute warning & target-reached triggers accurately', async () => {
  const {
    createExecutionReminder,
    evaluateReminderTriggers,
    formatReminderCountdownShort,
  } = await import('./executionReminder');

  const nowMs = 1_700_000_000_000;
  const exitMs = nowMs + 60 * 60_000; // +1 hour

  const reminder = createExecutionReminder({
    symbol: 'SOL',
    name: 'Solana',
    timeframeHours: 1,
    entryMs: nowMs,
    exitMs,
    entryLabelWib: 'Hari ini, 20:30 WIB',
    exitLabelWib: 'Hari ini, 21:30 WIB',
    entryPriceUsd: 174.35,
    targetPriceUsd: 185.5,
    predictedChangePercent: 6.4,
    nowMs,
  });

  assert.equal(reminder.notified5MinBefore, false);
  assert.equal(reminder.notifiedTargetReached, false);

  // 20 minutes before target -> no trigger yet
  assert.equal(evaluateReminderTriggers(reminder, exitMs - 20 * 60_000), null);

  // 4 minutes 30 seconds before target -> FIVE_MIN_WARNING
  assert.equal(
    evaluateReminderTriggers(reminder, exitMs - 4.5 * 60_000),
    'FIVE_MIN_WARNING'
  );

  // At target time -> TARGET_REACHED
  assert.equal(
    evaluateReminderTriggers({ ...reminder, notified5MinBefore: true }, exitMs + 500),
    'TARGET_REACHED'
  );

  assert.equal(formatReminderCountdownShort(74 * 60_000), '01j 14m');
});

