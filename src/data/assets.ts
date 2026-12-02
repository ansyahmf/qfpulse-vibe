import type {
  CandleInterval,
  DiscoveredAsset,
  OhlcvCandle,
  ScreenerAsset,
  TimeframeHours,
} from '../types/market';
import {
  candlesToPricePoints,
  computeTechnicalIndicators,
  getCandleIntervalForHorizon,
} from '../utils/indicators';

export const ALLOWED_TIMEFRAMES: readonly TimeframeHours[] = [0.5, 1, 4, 12, 24] as const;

export const DEFAULT_USD_IDR_RATE = 16400;

export const FALLBACK_GOOGL_ASSET: DiscoveredAsset = {
  symbol: 'GOOGL',
  name: 'Alphabet Inc.',
  subtitle: 'US Stock · NASDAQ',
  category: 'US_STOCK',
  priceUsd: 299.98,
  change24hPercent: 1.42,
  high24hUsd: 303.1,
  low24hUsd: 295.4,
  volume24hUsd: 4_120_000_000,
  dataSource: 'reference',
};

const FALLBACK_CRYPTO_SEEDS: readonly DiscoveredAsset[] = [
  {
    symbol: 'BTC',
    name: 'Bitcoin',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 88420.5,
    change24hPercent: 2.34,
    high24hUsd: 89350.0,
    low24hUsd: 86120.0,
    volume24hUsd: 32_400_000_000,
    marketCapUsd: 1_750_000_000_000,
    binanceSymbol: 'BTCUSDT',
    coingeckoId: 'bitcoin',
    dataSource: 'reference',
  },
  {
    symbol: 'ETH',
    name: 'Ethereum',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 2465.8,
    change24hPercent: 3.12,
    high24hUsd: 2510.0,
    low24hUsd: 2378.4,
    volume24hUsd: 17_800_000_000,
    marketCapUsd: 296_000_000_000,
    binanceSymbol: 'ETHUSDT',
    coingeckoId: 'ethereum',
    dataSource: 'reference',
  },
  {
    symbol: 'SOL',
    name: 'Solana',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 174.35,
    change24hPercent: 4.85,
    high24hUsd: 178.9,
    low24hUsd: 164.4,
    volume24hUsd: 5_250_000_000,
    marketCapUsd: 84_000_000_000,
    binanceSymbol: 'SOLUSDT',
    coingeckoId: 'solana',
    dataSource: 'reference',
  },
  {
    symbol: 'SUI',
    name: 'Sui',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 3.48,
    change24hPercent: 6.15,
    high24hUsd: 3.59,
    low24hUsd: 3.21,
    volume24hUsd: 1_640_000_000,
    marketCapUsd: 10_400_000_000,
    binanceSymbol: 'SUIUSDT',
    coingeckoId: 'sui',
    dataSource: 'reference',
  },
  {
    symbol: 'LINK',
    name: 'Chainlink',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 19.62,
    change24hPercent: 4.12,
    high24hUsd: 20.18,
    low24hUsd: 18.65,
    volume24hUsd: 980_000_000,
    marketCapUsd: 12_500_000_000,
    binanceSymbol: 'LINKUSDT',
    coingeckoId: 'chainlink',
    dataSource: 'reference',
  },
  {
    symbol: 'XRP',
    name: 'XRP',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 2.42,
    change24hPercent: 2.95,
    high24hUsd: 2.49,
    low24hUsd: 2.33,
    volume24hUsd: 4_410_000_000,
    marketCapUsd: 138_000_000_000,
    binanceSymbol: 'XRPUSDT',
    coingeckoId: 'ripple',
    dataSource: 'reference',
  },
  {
    symbol: 'AVAX',
    name: 'Avalanche',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 34.85,
    change24hPercent: 3.74,
    high24hUsd: 35.9,
    low24hUsd: 33.15,
    volume24hUsd: 790_000_000,
    marketCapUsd: 14_200_000_000,
    binanceSymbol: 'AVAXUSDT',
    coingeckoId: 'avalanche-2',
    dataSource: 'reference',
  },
  {
    symbol: 'RENDER',
    name: 'Render',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 6.84,
    change24hPercent: 5.25,
    high24hUsd: 7.08,
    low24hUsd: 6.38,
    volume24hUsd: 490_000_000,
    marketCapUsd: 3_500_000_000,
    binanceSymbol: 'RENDERUSDT',
    coingeckoId: 'render-token',
    dataSource: 'reference',
  },
  {
    symbol: 'TAO',
    name: 'Bittensor',
    subtitle: 'Spot Crypto · Pluang',
    category: 'CRYPTO',
    priceUsd: 418.2,
    change24hPercent: 5.9,
    high24hUsd: 431.0,
    low24hUsd: 389.5,
    volume24hUsd: 420_000_000,
    marketCapUsd: 3_480_000_000,
    binanceSymbol: 'TAOUSDT',
    coingeckoId: 'bittensor',
    dataSource: 'reference',
  },
  {
    symbol: 'HYPE',
    name: 'Hyperliquid',
    subtitle: 'Spot Crypto · DEX',
    category: 'CRYPTO',
    priceUsd: 24.15,
    change24hPercent: 6.45,
    high24hUsd: 25.1,
    low24hUsd: 22.3,
    volume24hUsd: 360_000_000,
    marketCapUsd: 8_050_000_000,
    coingeckoId: 'hyperliquid',
    dataSource: 'reference',
  },
];

export function intervalToMs(interval: CandleInterval): number {
  switch (interval) {
    case '5m':
      return 5 * 60_000;
    case '15m':
      return 15 * 60_000;
    case '1h':
      return 60 * 60_000;
    case '2h':
      return 120 * 60_000;
    case '4h':
      return 240 * 60_000;
  }
}

/**
 * Generates deterministic OHLCV candles strictly anchored to a real asset's current price,
 * 24h change, high, low, and volume. Used only when an upstream kline endpoint is unavailable
 * (e.g. DEX-only tokens without a Binance spot pair or offline fallback).
 */
export function generateAnchoredCandles(
  symbol: string,
  currentPriceUsd: number,
  change24hPercent: number,
  high24hUsd: number,
  low24hUsd: number,
  volume24hUsd: number,
  interval: CandleInterval = '1h',
  count = 60
): OhlcvCandle[] {
  const safePrice = currentPriceUsd > 0 ? currentPriceUsd : 1;
  const open24h = safePrice / (1 + Math.max(-80, Math.min(200, change24hPercent)) / 100);
  const effHigh = Math.max(high24hUsd, safePrice, open24h);
  const effLow = Math.min(low24hUsd > 0 ? low24hUsd : safePrice * 0.96, safePrice, open24h);
  const span = Math.max(effHigh - effLow, safePrice * 0.015);
  const stepMs = intervalToMs(interval);
  const now = Date.now();
  const baseVol = Math.max(10_000, volume24hUsd / 24);

  let seed = 0;
  for (let i = 0; i < symbol.length; i += 1) {
    seed = (seed * 37 + symbol.charCodeAt(i)) % 1009;
  }

  const candles: OhlcvCandle[] = [];
  let prevClose = Math.max(effLow, Math.min(effHigh, open24h * (1 - change24hPercent / 300)));

  for (let i = 0; i < count; i += 1) {
    const progress = i / Math.max(1, count - 1);
    const time = now - (count - 1 - i) * stepMs;
    const isLast = i === count - 1;

    const trendTarget = open24h + (safePrice - open24h) * progress;
    const wave =
      Math.sin((i + 1) * 0.42 + seed * 0.11) * 0.22 +
      Math.cos((i + 2) * 0.19 + seed * 0.07) * 0.14;
    const close = isLast
      ? safePrice
      : Math.max(effLow * 0.99, Math.min(effHigh * 1.01, trendTarget + wave * span * (1 - progress * 0.45)));

    const open = i === 0 ? close * 0.996 : prevClose;
    const wickScale = span * (0.04 + ((seed + i * 7) % 10) * 0.006);
    const high = Math.max(open, close) + wickScale;
    const low = Math.max(safePrice * 0.05, Math.min(open, close) - wickScale * 0.85);

    const volWave = 0.72 + Math.abs(Math.sin(i * 0.55 + seed * 0.05)) * 0.75;
    const lateVolumeBoost = i >= count - 3 && change24hPercent > 0 ? 1.38 : 1.0;
    const volume = baseVol * volWave * lateVolumeBoost;

    candles.push({
      time,
      open,
      high,
      low,
      close,
      volume,
    });
    prevClose = close;
  }

  return candles;
}

export function createFallbackScreenerAssets(timeframeHours: TimeframeHours = 4): ScreenerAsset[] {
  const interval = getCandleIntervalForHorizon(timeframeHours);
  const allSeeds: Array<{ asset: DiscoveredAsset; rank: number; isPinned?: boolean }> = [
    { asset: FALLBACK_GOOGL_ASSET, rank: 0, isPinned: true },
    ...FALLBACK_CRYPTO_SEEDS.map((asset, idx) => ({ asset, rank: idx + 1 })),
  ];

  return allSeeds.map(({ asset, rank, isPinned }) => {
    const candles = generateAnchoredCandles(
      asset.symbol,
      asset.priceUsd,
      asset.change24hPercent,
      asset.high24hUsd,
      asset.low24hUsd,
      asset.volume24hUsd,
      interval,
      60
    );
    const indicators = computeTechnicalIndicators(candles, interval);
    const volatilityPercent = Number(
      (((asset.high24hUsd - asset.low24hUsd) / Math.max(asset.priceUsd, 1e-8)) * 100).toFixed(2)
    );

    return {
      ...asset,
      rank,
      isPinned,
      volatilityPercent,
      indicators,
      history: candlesToPricePoints(candles, 14),
    };
  });
}
