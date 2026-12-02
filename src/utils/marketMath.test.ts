import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTrajectorySeries,
  deriveConfidenceLevel,
  filterScreenerAssets,
  formatCompactVolume,
  formatIdrPrice,
  formatSignedPercent,
  formatUsdPrice,
  normalizeExpertPrediction,
} from './marketMath';
import { buildQuantitativePrediction } from './indicators';
import { createFallbackScreenerAssets } from '../data/assets';

test('formatUsdPrice adapts decimal precision for BTC, GOOGL, and micro-cap tokens', () => {
  assert.equal(formatUsdPrice(96420.5), '$96,420.50');
  assert.equal(formatUsdPrice(299.98), '$299.98');
  assert.equal(formatUsdPrice(0.3865), '$0.3865');
  assert.equal(formatUsdPrice(0.00001985), '$0.00001985');
});

test('formatIdrPrice converts USD to IDR accurately across asset scales', () => {
  assert.equal(formatIdrPrice(100, 16400), 'Rp 1.640.000');
  assert.match(formatIdrPrice(0.00002, 16400), /^Rp 0,32/);
});

test('formatSignedPercent and formatCompactVolume produce readable strings', () => {
  assert.equal(formatSignedPercent(2.45), '+2.45%');
  assert.equal(formatSignedPercent(-1.15), '-1.15%');
  assert.equal(formatCompactVolume(4_120_000_000), '$4.12B');
  assert.equal(formatCompactVolume(540_000_000), '$540.0M');
});

test('normalizeExpertPrediction clamps probability 55-94, aligns direction sign, and fills 3 breakdown points', () => {
  const assets = createFallbackScreenerAssets(4);
  const googl = assets[0];

  const normalized = normalizeExpertPrediction(
    {
      symbol: 'GOOGL',
      assetName: 'Alphabet Inc.',
      rank: 0,
      direction: 'BEARISH',
      horizonStyle: 'Short-Term Scalp (1-4J)',
      predictedChangePercent: 3.5, // mismatched positive sign should flip negative
      probabilityPercent: 108, // should clamp to 94
      detectedPattern: 'EMA Breakdown',
      technicalBreakdown: ['Tekanan jual meningkat di resistance intraday.'],
      keyLevels: {
        support: 320, // invalid: higher than resistance
        resistance: 290,
      },
      riskRewardRatio: '1 : 2.2',
    },
    'GOOGL',
    'Alphabet Inc.',
    0,
    300,
    4,
    googl.indicators,
    'gemini',
    'gemini-3.1-flash-lite'
  );

  assert.equal(normalized.direction, 'BEARISH');
  assert.equal(normalized.predictedChangePercent, -3.5);
  assert.equal(normalized.probabilityPercent, 94);
  assert.equal(normalized.confidenceLevel, 'Very High');
  assert.equal(normalized.technicalBreakdown.length, 3);
  assert.ok(normalized.keyLevels.support < normalized.keyLevels.resistance);
  assert.ok(normalized.targetPriceUsd < 300);
});

test('deriveConfidenceLevel maps probability bands consistently', () => {
  assert.equal(deriveConfidenceLevel(58), 'Moderate');
  assert.equal(deriveConfidenceLevel(72), 'High');
  assert.equal(deriveConfidenceLevel(86), 'Very High');
});

test('buildTrajectorySeries appends 4 projected points ending at target price', () => {
  const assets = createFallbackScreenerAssets(12);
  const googl = assets[0];
  const prediction = buildQuantitativePrediction(googl, googl.indicators, 0, 12);
  const series = buildTrajectorySeries(googl.history, googl.priceUsd, prediction);

  assert.equal(series.length, googl.history.length + 4);
  assert.equal(series[googl.history.length - 1].isProjection, false);
  assert.equal(series[googl.history.length].isProjection, true);
  const lastPoint = series[series.length - 1];
  assert.equal(lastPoint.label, '+12j');
  assert.ok(Math.abs(lastPoint.priceUsd - prediction.targetPriceUsd) < 1e-6);
});

test('filterScreenerAssets filters GOOGL pinned + Top 10 dynamic crypto assets', () => {
  const assets = createFallbackScreenerAssets(4);
  assert.equal(assets.length, 11); // GOOGL + Top 10
  assert.equal(filterScreenerAssets(assets, 'ALL', '').length, 11);
  assert.equal(filterScreenerAssets(assets, 'US_STOCK', '').length, 1);
  assert.equal(filterScreenerAssets(assets, 'CRYPTO', '').length, 10);

  const solSearch = filterScreenerAssets(assets, 'CRYPTO', 'sol');
  assert.equal(solSearch.length, 1);
  assert.equal(solSearch[0].symbol, 'SOL');

  const emptySearch = filterScreenerAssets(assets, 'ALL', 'NONEXISTENTXYZ');
  assert.equal(emptySearch.length, 0);
});
