import type {
  CandlesApiResponse,
  DiscoveredAsset,
  DiscoveryApiResponse,
  ExpertPrediction,
  MarketDataSource,
  OhlcvCandle,
  ScreenerAsset,
  TimeframeHours,
} from '../types/market';
import {
  buildQuantitativePrediction,
  candlesToPricePoints,
  computeTechnicalIndicators,
  getCandleIntervalForHorizon,
  selectTopCandidates,
} from '../utils/indicators';
import { generateAnchoredCandles } from '../data/assets';

export type ScanStage = 1 | 2 | 3;

export interface ScanProgressInfo {
  stage: ScanStage;
  discoveredCount?: number;
  candidateCount?: number;
}

export interface DynamicScanOptions {
  forceRefresh?: boolean;
  signal?: AbortSignal;
  onProgress?: (info: ScanProgressInfo) => void;
}

export interface DynamicScanResult {
  usdIdrRate: number;
  marketStatus: MarketDataSource;
  updatedAt: string;
  totalDiscovered: number;
  candidateCount: number;
  cryptoPool: DiscoveredAsset[];
  screenerAssets: ScreenerAsset[]; // GOOGL (rank 0 pinned) + Top 10 Crypto (rank 1..10)
  quantPredictions: Record<string, ExpertPrediction>;
}

export interface OnDemandTokenResult {
  asset: ScreenerAsset;
  quantPrediction: ExpertPrediction;
}

function throwIfAborted(signal?: AbortSignal) {
  if (signal?.aborted) {
    throw new DOMException('Scan cancelled by user', 'AbortError');
  }
}

/**
 * Orchestrates Layer 1 (Unbounded Dynamic Discovery across 400+ Pluang-grade Spot Crypto + GOOGL)
 * and Layer 2 (Browser-side Quantitative Technical Screening of Top 25 -> Top 10),
 * emitting live progress stages and supporting clean AbortController cancellation.
 */
export async function runDynamicMarketScan(
  timeframeHours: TimeframeHours,
  options: DynamicScanOptions = {}
): Promise<DynamicScanResult> {
  const { forceRefresh = false, signal, onProgress } = options;
  const interval = getCandleIntervalForHorizon(timeframeHours);

  onProgress?.({ stage: 1 });
  throwIfAborted(signal);

  // Layer 1A: Fetch live dynamic all-market pool (Binance *USDT >= $1M + CoinGecko + DexScreener + GOOGL)
  const discoverRes = await fetch(
    forceRefresh
      ? `/api/screener/discover?force=1&interval=${encodeURIComponent(interval)}`
      : `/api/screener/discover?interval=${encodeURIComponent(interval)}`,
    { signal }
  );
  if (!discoverRes.ok) {
    throw new Error(`Discovery HTTP ${discoverRes.status}`);
  }
  const discovery = (await discoverRes.json()) as DiscoveryApiResponse;
  throwIfAborted(signal);

  // Layer 1B: Instant browser-side Pre-Filter Momentum Scoring (400+ -> Top 25)
  const top25Candidates = selectTopCandidates(discovery.cryptoPool, 25);

  onProgress?.({
    stage: 2,
    discoveredCount: discovery.totalDiscovered,
    candidateCount: top25Candidates.length,
  });

  // Layer 2A: Parallel OHLCV candlestick fetch for Top 25 candidates matched to selected horizon
  const candlesRes = await fetch('/api/screener/candles', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      interval,
      symbols: top25Candidates.map((item) => ({
        symbol: item.symbol,
        binanceSymbol: item.binanceSymbol,
        priceUsd: item.priceUsd,
        change24hPercent: item.change24hPercent,
        high24hUsd: item.high24hUsd,
        low24hUsd: item.low24hUsd,
        volume24hUsd: item.volume24hUsd,
      })),
    }),
  });
  throwIfAborted(signal);

  let candlesBySymbol: Record<string, OhlcvCandle[]> = {};
  if (candlesRes.ok) {
    const candleData = (await candlesRes.json()) as CandlesApiResponse;
    candlesBySymbol = candleData.candlesBySymbol ?? {};
  }

  // Layer 2B: Compute all 6 quantitative indicators in the browser & rank Top 25 -> Top 10
  const evaluatedCryptos = top25Candidates.map((candidate) => {
    const rawCandles = candlesBySymbol[candidate.symbol];
    const candles =
      Array.isArray(rawCandles) && rawCandles.length >= 8
        ? rawCandles
        : generateAnchoredCandles(
            candidate.symbol,
            candidate.priceUsd,
            candidate.change24hPercent,
            candidate.high24hUsd,
            candidate.low24hUsd,
            candidate.volume24hUsd,
            interval,
            60
          );

    const indicators = computeTechnicalIndicators(candles, interval);
    const volatilityPercent = Number(
      (((candidate.high24hUsd - candidate.low24hUsd) / Math.max(candidate.priceUsd, 1e-8)) * 100).toFixed(2)
    );

    return {
      ...candidate,
      rank: 0,
      volatilityPercent,
      indicators,
      history: candlesToPricePoints(candles, 14),
    } satisfies ScreenerAsset;
  });

  const top10Crypto: ScreenerAsset[] = evaluatedCryptos
    .sort((a, b) => {
      const scoreDiff = b.indicators.bullishConfluenceScore - a.indicators.bullishConfluenceScore;
      if (scoreDiff !== 0) return scoreDiff;
      return (b.preFilterScore ?? 0) - (a.preFilterScore ?? 0);
    })
    .slice(0, 10)
    .map((item, idx) => ({
      ...item,
      rank: idx + 1,
    }));

  // Compute GOOGL indicators from real Yahoo Finance candles (Rank 0, PINNED)
  const googlCandles =
    Array.isArray(discovery.googl.candles) && discovery.googl.candles.length >= 8
      ? discovery.googl.candles
      : generateAnchoredCandles(
          discovery.googl.symbol,
          discovery.googl.priceUsd,
          discovery.googl.change24hPercent,
          discovery.googl.high24hUsd,
          discovery.googl.low24hUsd,
          discovery.googl.volume24hUsd,
          interval,
          60
        );

  const googlIndicators = computeTechnicalIndicators(googlCandles, interval);
  const googlAsset: ScreenerAsset = {
    symbol: discovery.googl.symbol,
    name: discovery.googl.name,
    subtitle: discovery.googl.subtitle,
    category: 'US_STOCK',
    priceUsd: discovery.googl.priceUsd,
    change24hPercent: discovery.googl.change24hPercent,
    high24hUsd: discovery.googl.high24hUsd,
    low24hUsd: discovery.googl.low24hUsd,
    volume24hUsd: discovery.googl.volume24hUsd,
    imageUrl: discovery.googl.imageUrl,
    dataSource: discovery.googl.dataSource,
    rank: 0,
    isPinned: true,
    volatilityPercent: Number(
      (
        ((discovery.googl.high24hUsd - discovery.googl.low24hUsd) /
          Math.max(discovery.googl.priceUsd, 1e-8)) *
        100
      ).toFixed(2)
    ),
    indicators: googlIndicators,
    history: candlesToPricePoints(googlCandles, 14),
  };

  const screenerAssets: ScreenerAsset[] = [googlAsset, ...top10Crypto];

  const quantPredictions: Record<string, ExpertPrediction> = {};
  for (const asset of screenerAssets) {
    quantPredictions[asset.symbol] = buildQuantitativePrediction(
      asset,
      asset.indicators,
      asset.rank,
      timeframeHours
    );
  }

  return {
    usdIdrRate: discovery.usdIdrRate,
    marketStatus: discovery.marketStatus,
    updatedAt: discovery.updatedAt,
    totalDiscovered: discovery.totalDiscovered,
    candidateCount: top25Candidates.length,
    cryptoPool: discovery.cryptoPool,
    screenerAssets,
    quantPredictions,
  };
}

/**
 * Unrestricted On-Demand Token Search:
 * Fetches live price, logo, and OHLCV candles for ANY ticker on Pluang/Binance/CoinGecko/DexScreener.
 */
export async function fetchOnDemandToken(
  rawSymbol: string,
  timeframeHours: TimeframeHours,
  signal?: AbortSignal
): Promise<OnDemandTokenResult> {
  const cleanSymbol = rawSymbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (!cleanSymbol || cleanSymbol.length > 15) {
    throw new Error('Simbol token tidak valid. Gunakan 1–15 karakter alfanumerik (contoh: HYPE, VIRTUAL, CLOUD).');
  }

  const interval = getCandleIntervalForHorizon(timeframeHours);
  const res = await fetch(
    `/api/screener/token/${encodeURIComponent(cleanSymbol)}?interval=${encodeURIComponent(interval)}`,
    { signal }
  );
  const payload = (await res.json()) as {
    asset?: DiscoveredAsset;
    candles?: OhlcvCandle[];
    error?: string;
  };
  if (!res.ok || !payload.asset) {
    throw new Error(payload.error || `Token ${cleanSymbol} tidak ditemukan di feed pasar aktif.`);
  }

  const assetData = payload.asset;
  const candles =
    Array.isArray(payload.candles) && payload.candles.length >= 8
      ? payload.candles
      : generateAnchoredCandles(
          assetData.symbol,
          assetData.priceUsd,
          assetData.change24hPercent,
          assetData.high24hUsd,
          assetData.low24hUsd,
          assetData.volume24hUsd,
          interval,
          60
        );

  const indicators = computeTechnicalIndicators(candles, interval);
  const screenerAsset: ScreenerAsset = {
    ...assetData,
    rank: assetData.symbol === 'GOOGL' ? 0 : 99,
    isPinned: assetData.symbol === 'GOOGL',
    isOnDemand: assetData.symbol !== 'GOOGL',
    volatilityPercent: Number(
      (((assetData.high24hUsd - assetData.low24hUsd) / Math.max(assetData.priceUsd, 1e-8)) * 100).toFixed(2)
    ),
    indicators,
    history: candlesToPricePoints(candles, 14),
  };

  const quantPrediction = buildQuantitativePrediction(
    screenerAsset,
    indicators,
    screenerAsset.rank,
    timeframeHours
  );

  return { asset: screenerAsset, quantPrediction };
}

/**
 * Layer 3: Batch Expert Analysis in 1 single Gemini API request for GOOGL + Top 10 Crypto.
 */
export async function requestBatchExpertAnalysis(
  assets: ScreenerAsset[],
  timeframeHours: TimeframeHours,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<{ predictions: ExpertPrediction[]; modelName?: string }> {
  const res = await fetch('/api/predict/screener-batch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      timeframeHours,
      forceRefresh,
      items: assets.map((a) => ({
        symbol: a.symbol,
        name: a.name,
        category: a.category,
        rank: a.rank,
        priceUsd: a.priceUsd,
        change24hPercent: a.change24hPercent,
        high24hUsd: a.high24hUsd,
        low24hUsd: a.low24hUsd,
        volume24hUsd: a.volume24hUsd,
        indicators: a.indicators,
      })),
    }),
  });

  const payload = (await res.json()) as {
    predictions?: ExpertPrediction[];
    modelName?: string;
    error?: string;
  };
  if (!res.ok || !Array.isArray(payload.predictions)) {
    throw new Error(payload.error || 'Gagal menjalankan analisis batch Gemini AI.');
  }

  return { predictions: payload.predictions, modelName: payload.modelName };
}

/**
 * Single on-demand Gemini expert analysis for any selected or custom-searched token.
 */
export async function requestSingleTokenExpertAnalysis(
  asset: ScreenerAsset,
  timeframeHours: TimeframeHours,
  forceRefresh = false,
  signal?: AbortSignal
): Promise<ExpertPrediction> {
  const res = await fetch('/api/predict/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal,
    body: JSON.stringify({
      timeframeHours,
      forceRefresh,
      item: {
        symbol: asset.symbol,
        name: asset.name,
        category: asset.category,
        rank: asset.rank,
        priceUsd: asset.priceUsd,
        change24hPercent: asset.change24hPercent,
        high24hUsd: asset.high24hUsd,
        low24hUsd: asset.low24hUsd,
        volume24hUsd: asset.volume24hUsd,
        indicators: asset.indicators,
      },
    }),
  });

  const payload = (await res.json()) as {
    prediction?: ExpertPrediction;
    error?: string;
  };
  if (!res.ok || !payload.prediction) {
    throw new Error(payload.error || `Gagal menjalankan analisis AI untuk ${asset.symbol}.`);
  }

  return payload.prediction;
}
