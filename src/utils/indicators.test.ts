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
