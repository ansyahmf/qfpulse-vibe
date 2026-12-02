import type {
  AssetFilterTab,
  ConfidenceLevel,
  ExpertPrediction,
  HorizonStyle,
  PricePoint,
  ScreenerAsset,
  SignalDirection,
  TechnicalIndicators,
  TimeframeHours,
} from '../types/market';
import { getHorizonStyle } from './indicators';

export function formatUsdPrice(price: number): string {
  if (!Number.isFinite(price) || price <= 0) {
    return '$0.00';
  }
  if (price >= 1000) {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (price >= 1) {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  if (price >= 0.01) {
    return `$${price.toLocaleString('en-US', {
      minimumFractionDigits: 4,
      maximumFractionDigits: 4,
    })}`;
  }
  if (price >= 0.0001) {
    return `$${price.toFixed(6)}`;
  }
  return `$${price.toFixed(8)}`;
}

export function formatIdrPrice(priceUsd: number, usdIdrRate: number): string {
  const idr = priceUsd * usdIdrRate;
  if (!Number.isFinite(idr) || idr <= 0) {
    return 'Rp 0';
  }
  if (idr >= 100) {
    return `Rp ${Math.round(idr).toLocaleString('id-ID')}`;
  }
  if (idr >= 1) {
    return `Rp ${idr.toLocaleString('id-ID', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;
  }
  return `Rp ${idr.toLocaleString('id-ID', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 4,
  })}`;
}

export function formatSignedPercent(value: number): string {
  if (!Number.isFinite(value)) return '0.00%';
  const rounded = Number(value.toFixed(2));
  const prefix = rounded > 0 ? '+' : '';
  return `${prefix}${rounded.toFixed(2)}%`;
}

export function formatCompactVolume(volumeUsd: number): string {
  if (!Number.isFinite(volumeUsd) || volumeUsd <= 0) return '$0';
  if (volumeUsd >= 1_000_000_000) {
    return `$${(volumeUsd / 1_000_000_000).toFixed(2)}B`;
  }
  if (volumeUsd >= 1_000_000) {
    return `$${(volumeUsd / 1_000_000).toFixed(1)}M`;
  }
  if (volumeUsd >= 1_000) {
    return `$${(volumeUsd / 1_000).toFixed(1)}K`;
  }
  return `$${volumeUsd.toFixed(0)}`;
}

export function deriveConfidenceLevel(probabilityPercent: number): ConfidenceLevel {
  if (probabilityPercent >= 80) return 'Very High';
  if (probabilityPercent >= 68) return 'High';
  return 'Moderate';
}

export function getConfidenceLabelId(level: ConfidenceLevel): string {
  switch (level) {
    case 'Very High':
      return 'Very High Confidence';
    case 'High':
      return 'High Confidence';
    default:
      return 'Moderate Confidence';
  }
}

export interface RawExpertPredictionPayload {
  symbol?: string;
  assetName?: string;
  rank?: number;
  direction?: string;
  horizonStyle?: string;
  predictedChangePercent?: number;
  probabilityPercent?: number;
  detectedPattern?: string;
  technicalBreakdown?: unknown;
  keyLevels?: {
    support?: number;
    resistance?: number;
    invalidation?: number;
  };
  riskRewardRatio?: string;
}

const VALID_HORIZON_STYLES: HorizonStyle[] = [
  'Micro-Scalp (30M)',
  'Short-Term Scalp (1-4J)',
  'Intraday Momentum (4-12J)',
  'Medium-Term Swing (24J+)',
];

export function normalizeExpertPrediction(
  raw: RawExpertPredictionPayload,
  symbol: string,
  assetName: string,
  rank: number,
  currentPriceUsd: number,
  timeframeHours: TimeframeHours,
  indicators: TechnicalIndicators,
  source: 'gemini' | 'quant' = 'gemini',
  modelName?: string
): ExpertPrediction {
  const safeCurrent = currentPriceUsd > 0 ? currentPriceUsd : 1;
  const maxMove =
    timeframeHours === 0.5 ? 6.5 : timeframeHours === 1 ? 8.5 : timeframeHours === 4 ? 13.5 : timeframeHours === 12 ? 17.5 : 24;

  let pct =
    typeof raw.predictedChangePercent === 'number' && Number.isFinite(raw.predictedChangePercent)
      ? raw.predictedChangePercent
      : 1.85;

  const direction: SignalDirection =
    raw.direction === 'BULLISH' || raw.direction === 'BEARISH' || raw.direction === 'NEUTRAL'
      ? raw.direction
      : pct > 0.35
      ? 'BULLISH'
      : pct < -0.35
      ? 'BEARISH'
      : 'NEUTRAL';

  if (direction === 'BULLISH' && pct < 0) pct = Math.abs(pct);
  if (direction === 'BEARISH' && pct > 0) pct = -Math.abs(pct);
  pct = Number(Math.max(-maxMove, Math.min(maxMove, pct)).toFixed(2));

  const targetPriceUsd = safeCurrent * (1 + pct / 100);
  const rawProb =
    typeof raw.probabilityPercent === 'number' && Number.isFinite(raw.probabilityPercent)
      ? Math.round(raw.probabilityPercent)
      : 72;
  const probabilityPercent = Math.max(55, Math.min(94, rawProb));
  const confidenceLevel = deriveConfidenceLevel(probabilityPercent);

  const horizonStyle: HorizonStyle = VALID_HORIZON_STYLES.includes(raw.horizonStyle as HorizonStyle)
    ? (raw.horizonStyle as HorizonStyle)
    : getHorizonStyle(timeframeHours);

  const atrSpan = Math.max(indicators.atr14, safeCurrent * 0.012);
  const fallbackSupport = Math.min(safeCurrent * 0.99, safeCurrent - atrSpan * 1.2);
  const fallbackResistance = Math.max(targetPriceUsd * 1.005, safeCurrent + atrSpan * 1.4);
  const fallbackInvalidation =
    direction === 'BEARISH'
      ? fallbackResistance * 1.01
      : Math.max(safeCurrent * 0.8, fallbackSupport - atrSpan * 0.55);

  const rawSup = raw.keyLevels?.support;
  const rawRes = raw.keyLevels?.resistance;
  const rawInv = raw.keyLevels?.invalidation;

  let support =
    typeof rawSup === 'number' && Number.isFinite(rawSup) && rawSup > 0 && rawSup < safeCurrent * 1.02
      ? rawSup
      : fallbackSupport;
  let resistance =
    typeof rawRes === 'number' && Number.isFinite(rawRes) && rawRes > 0 && rawRes > safeCurrent * 0.98
      ? rawRes
      : fallbackResistance;
  if (support >= resistance) {
    support = fallbackSupport;
    resistance = fallbackResistance;
  }
  const invalidation =
    typeof rawInv === 'number' && Number.isFinite(rawInv) && rawInv > 0
      ? rawInv
      : fallbackInvalidation;

  const detectedPattern =
    typeof raw.detectedPattern === 'string' && raw.detectedPattern.trim().length > 2
      ? raw.detectedPattern.trim()
      : indicators.detectedPattern;

  const breakdown = Array.isArray(raw.technicalBreakdown)
    ? raw.technicalBreakdown
        .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
        .map((s) => s.trim())
        .slice(0, 3)
    : [];

  const fallbacks = [
    `RSI (14) tercatat di ${indicators.rsi14} (${indicators.rsiZone}) dengan struktur ${indicators.emaAlignmentLabel}.`,
    `MACD ${indicators.macdBullishCross ? 'bullish crossover' : 'konsolidasi'} dan Relative Volume (RVOL) berada di ${indicators.rvol.toFixed(2)}x rata-rata 20 candle.`,
    `Volatilitas ATR ${indicators.atrPercent.toFixed(2)}% memetakan support di ${formatUsdPrice(support)} serta resistance di ${formatUsdPrice(resistance)}.`,
  ];
  while (breakdown.length < 3) {
    breakdown.push(fallbacks[breakdown.length]);
  }

  const riskRewardRatio =
    typeof raw.riskRewardRatio === 'string' && /\d/.test(raw.riskRewardRatio)
      ? raw.riskRewardRatio.trim()
      : '1 : 2.1';

  const isHighUpside = pct >= 5.0;
  const isBreakoutAlert =
    Boolean(indicators.isBreakoutAlert) || (pct >= 5.0 && indicators.rvol > 1.8);

  return {
    symbol,
    assetName: raw.assetName?.trim() || assetName,
    rank,
    timeframeHours,
    direction,
    horizonStyle,
    predictedChangePercent: pct,
    targetPriceUsd,
    probabilityPercent,
    confidenceLevel,
    detectedPattern,
    technicalBreakdown: breakdown,
    keyLevels: {
      support,
      resistance,
      invalidation,
    },
    riskRewardRatio,
    source,
    generatedAt: new Date().toISOString(),
    modelName,
    isHighUpside,
    isBreakoutAlert,
  };
}

export function buildTrajectorySeries(
  history: PricePoint[],
  currentPriceUsd: number,
  prediction: ExpertPrediction
): PricePoint[] {
  const baseHistory: PricePoint[] =
    history.length >= 2
      ? history.map((pt, idx) =>
          idx === history.length - 1
            ? { ...pt, label: 'Saat ini', priceUsd: currentPriceUsd, isProjection: false }
            : { ...pt, isProjection: false }
        )
      : [
          { label: '-2', priceUsd: currentPriceUsd * 0.996, isProjection: false },
          { label: '-1', priceUsd: currentPriceUsd * 0.998, isProjection: false },
          { label: 'Saat ini', priceUsd: currentPriceUsd, isProjection: false },
        ];

  const steps = 4;
  const projected: PricePoint[] = [];
  const delta = prediction.targetPriceUsd - currentPriceUsd;

  for (let i = 1; i <= steps; i += 1) {
    const t = i / steps;
    const eased = 1 - Math.pow(1 - t, 1.55);
    const hoursAhead = Number(((prediction.timeframeHours * i) / steps).toFixed(1));
    const label =
      i === steps
        ? `+${prediction.timeframeHours}j`
        : `+${Number.isInteger(hoursAhead) ? hoursAhead : hoursAhead.toFixed(1)}j`;

    projected.push({
      label,
      priceUsd: currentPriceUsd + delta * eased,
      isProjection: true,
    });
  }

  return [...baseHistory, ...projected];
}

export function filterScreenerAssets(
  assets: ScreenerAsset[],
  tab: AssetFilterTab,
  query: string
): ScreenerAsset[] {
  const normalizedQuery = query.trim().toLowerCase();
  return assets.filter((asset) => {
    if (tab !== 'ALL' && asset.category !== tab) {
      return false;
    }
    if (!normalizedQuery) {
      return true;
    }
    return (
      asset.symbol.toLowerCase().includes(normalizedQuery) ||
      asset.name.toLowerCase().includes(normalizedQuery) ||
      asset.subtitle.toLowerCase().includes(normalizedQuery)
    );
  });
}

export function makePredictionCacheKey(symbol: string, timeframeHours: TimeframeHours): string {
  return `${symbol.toUpperCase()}:${timeframeHours}`;
}
