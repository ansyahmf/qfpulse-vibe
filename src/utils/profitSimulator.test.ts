import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateProfitSimulation,
  formatIdrNominal,
  formatRelativeScanTime,
  formatSignedIdrNominal,
  parseIdrCapitalInput,
} from './profitSimulator';

test('parseIdrCapitalInput extracts clean numeric capital from formatted Rupiah strings', () => {
  assert.equal(parseIdrCapitalInput('Rp 1.000.000'), 1_000_000);
  assert.equal(parseIdrCapitalInput('500000'), 500_000);
  assert.equal(parseIdrCapitalInput(''), 0);
  assert.equal(parseIdrCapitalInput('abc'), 0);
});

test('calculateProfitSimulation computes accurate final value and net profit/loss in IDR', () => {
  const bullish = calculateProfitSimulation(1_000_000, 3.25);
  assert.equal(bullish.finalValueIdr, 1_032_500);
  assert.equal(bullish.netProfitIdr, 32_500);
  assert.equal(bullish.isProfit, true);
  assert.equal(bullish.isNeutral, false);

  const bearish = calculateProfitSimulation(5_000_000, -2.4);
  assert.equal(bearish.finalValueIdr, 4_880_000);
  assert.equal(bearish.netProfitIdr, -120_000);
  assert.equal(bearish.isProfit, false);
  assert.equal(bearish.isNeutral, false);

  const zero = calculateProfitSimulation(0, 4.5);
  assert.equal(zero.finalValueIdr, 0);
  assert.equal(zero.netProfitIdr, 0);
  assert.equal(zero.isNeutral, true);
});

test('formatIdrNominal and formatSignedIdrNominal produce Indonesian Rupiah strings', () => {
  assert.equal(formatIdrNominal(1_032_500), 'Rp 1.032.500');
  assert.equal(formatSignedIdrNominal(32_500), '+Rp 32.500');
  assert.equal(formatSignedIdrNominal(-120_000), '-Rp 120.000');
  assert.equal(formatSignedIdrNominal(0), 'Rp 0');
});

test('formatRelativeScanTime returns human-readable Bahasa Indonesia timestamps', () => {
  const base = Date.UTC(2026, 5, 1, 12, 0, 0);
  assert.equal(formatRelativeScanTime(new Date(base - 15_000).toISOString(), base), 'Baru saja');
  assert.equal(formatRelativeScanTime(new Date(base - 14 * 60_000).toISOString(), base), '14 menit lalu');
  assert.equal(formatRelativeScanTime(new Date(base - 3 * 3600_000).toISOString(), base), '3 jam lalu');
  assert.equal(formatRelativeScanTime(new Date(base - 48 * 3600_000).toISOString(), base), '2 hari lalu');
});
