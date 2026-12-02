import type {
  CandleInterval,
  DiscoveredAsset,
  ExpertPrediction,
  HorizonStyle,
  OhlcvCandle,
  PricePoint,
  SignalDirection,
  TechnicalIndicators,
  TimeframeHours,
} from '../types/market';

export function getCandleIntervalForHorizon(hours: TimeframeHours): CandleInterval {
  switch (hours) {
    case 0.5:
      return '5m';
    case 1:
      return '15m';
    case 4:
      return '1h';
    case 12:
      return '2h';
    case 24:
      return '4h';
  }
}

export function getHorizonStyle(hours: TimeframeHours): HorizonStyle {
  if (hours <= 0.5) return 'Micro-Scalp (30M)';
  if (hours <= 4) return 'Short-Term Scalp (1-4J)';
  if (hours <= 12) return 'Intraday Momentum (4-12J)';
  return 'Medium-Term Swing (24J+)';
}

export function calculateEMASeries(values: number[], period: number): number[] {
  if (values.length === 0) return [];
  const k = 2 / (period + 1);
  const ema: number[] = [values[0]];
  for (let i = 1; i < values.length; i += 1) {
    ema.push(values[i] * k + ema[i - 1] * (1 - k));
  }
  return ema;
}

export function calculateEMA(values: number[], period: number): number {
  const series = calculateEMASeries(values, period);
  return series.length > 0 ? series[series.length - 1] : 0;
}

export function calculateRSI(closes: number[], period = 14): number {
  if (closes.length < 2) return 50;
  const effectivePeriod = Math.min(period, closes.length - 1);
  let gains = 0;
  let losses = 0;

  for (let i = 1; i <= effectivePeriod; i += 1) {
    const diff = closes[i] - closes[i - 1];
    if (diff >= 0) gains += diff;
    else losses += Math.abs(diff);
  }

  let avgGain = gains / effectivePeriod;
  let avgLoss = losses / effectivePeriod;

  for (let i = effectivePeriod + 1; i < closes.length; i += 1) {
    const diff = closes[i] - closes[i - 1];
    const gain = diff > 0 ? diff : 0;
    const loss = diff < 0 ? Math.abs(diff) : 0;
    avgGain = (avgGain * (effectivePeriod - 1) + gain) / effectivePeriod;
    avgLoss = (avgLoss * (effectivePeriod - 1) + loss) / effectivePeriod;
  }

  if (avgLoss === 0) return avgGain === 0 ? 50 : 88;
  const rs = avgGain / avgLoss;
  const rsi = 100 - 100 / (1 + rs);
  return Number(Math.max(5, Math.min(95, rsi)).toFixed(1));
}

export function calculateMACD(closes: number[]): {
  macdLine: number;
  macdSignal: number;
  macdHistogram: number;
  bullishCross: boolean;
  expanding: boolean;
} {
  if (closes.length < 4) {
    return {
      macdLine: 0,
      macdSignal: 0,
      macdHistogram: 0,
      bullishCross: false,
      expanding: false,
    };
  }
  const ema12 = calculateEMASeries(closes, 12);
  const ema26 = calculateEMASeries(closes, 26);
  const macdSeries = ema12.map((v, idx) => v - ema26[idx]);
  const signalSeries = calculateEMASeries(macdSeries, 9);
  const histSeries = macdSeries.map((v, idx) => v - signalSeries[idx]);

  const last = macdSeries.length - 1;
  const prev = Math.max(0, last - 1);
  const prev2 = Math.max(0, last - 2);

  const macdLine = macdSeries[last];
  const macdSignal = signalSeries[last];
  const macdHistogram = histSeries[last];

  const crossedRecently =
    (macdSeries[prev] <= signalSeries[prev] && macdLine > macdSignal) ||
    (macdSeries[prev2] <= signalSeries[prev2] && macdLine > macdSignal);
  const bullishCross = crossedRecently || (macdLine > macdSignal && macdHistogram > 0);
  const expanding = macdHistogram > histSeries[prev] && macdHistogram > 0;

  return {
    macdLine,
    macdSignal,
    macdHistogram,
    bullishCross,
    expanding,
  };
}

export function calculateBollingerBands(
  closes: number[],
  period = 20,
  stdDevMult = 2
): {
  upper: number;
  middle: number;
  lower: number;
  widthPercent: number;
  isSqueeze: boolean;
  isBreakout: boolean;
} {
  if (closes.length === 0) {
    return { upper: 0, middle: 0, lower: 0, widthPercent: 0, isSqueeze: false, isBreakout: false };
  }

  const computeWindow = (slice: number[]) => {
    const mean = slice.reduce((acc, v) => acc + v, 0) / slice.length;
    const variance = slice.reduce((acc, v) => acc + (v - mean) ** 2, 0) / slice.length;
    const std = Math.sqrt(variance);
    const upper = mean + std * stdDevMult;
    const lower = mean - std * stdDevMult;
    const widthPercent = mean > 0 ? ((upper - lower) / mean) * 100 : 0;
    return { upper, middle: mean, lower, widthPercent };
  };

  const windowSize = Math.min(period, closes.length);
  const latest = computeWindow(closes.slice(-windowSize));
  const lastPrice = closes[closes.length - 1];

  // Compare current bandwidth against trailing bandwidths to detect squeeze
  const widths: number[] = [];
  if (closes.length > windowSize + 4) {
    const start = Math.max(windowSize, closes.length - 20);
    for (let end = start; end <= closes.length; end += 1) {
      widths.push(computeWindow(closes.slice(end - windowSize, end)).widthPercent);
    }
  }
  const avgWidth =
    widths.length > 0 ? widths.reduce((acc, v) => acc + v, 0) / widths.length : latest.widthPercent;

  const isSqueeze = latest.widthPercent > 0 && (latest.widthPercent < avgWidth * 0.85 || latest.widthPercent < 3.6);
  const isBreakout = lastPrice >= latest.upper * 0.996 && lastPrice > latest.middle;

  return {
    upper: latest.upper,
    middle: latest.middle,
    lower: latest.lower,
    widthPercent: Number(latest.widthPercent.toFixed(2)),
    isSqueeze,
    isBreakout,
  };
}

export function calculateRVOL(volumes: number[], period = 20): number {
  if (volumes.length < 2) return 1.0;
  const lastVol = volumes[volumes.length - 1];
  const baselineSlice = volumes.slice(Math.max(0, volumes.length - 1 - period), volumes.length - 1);
  if (baselineSlice.length === 0) return 1.0;
  const avgVol = baselineSlice.reduce((acc, v) => acc + v, 0) / baselineSlice.length;
  if (avgVol <= 0) return 1.0;
  return Number(Math.max(0.2, Math.min(9.9, lastVol / avgVol)).toFixed(2));
}

export function calculateATR(candles: OhlcvCandle[], period = 14): {
  atr14: number;
  atrPercent: number;
} {
  if (candles.length === 0) return { atr14: 0, atrPercent: 1.2 };
  if (candles.length === 1) {
    const c = candles[0];
    const tr = Math.max(c.high - c.low, c.close * 0.008);
    return { atr14: tr, atrPercent: Number(((tr / Math.max(c.close, 1e-8)) * 100).toFixed(2)) };
  }

  const trueRanges: number[] = [];
  for (let i = 1; i < candles.length; i += 1) {
    const curr = candles[i];
    const prevClose = candles[i - 1].close;
    const tr = Math.max(
      curr.high - curr.low,
      Math.abs(curr.high - prevClose),
      Math.abs(curr.low - prevClose)
    );
    trueRanges.push(tr);
  }

  const slice = trueRanges.slice(-Math.min(period, trueRanges.length));
  const atr14 = slice.reduce((acc, v) => acc + v, 0) / slice.length;
  const lastClose = candles[candles.length - 1].close;
  const atrPercent = lastClose > 0 ? Number(((atr14 / lastClose) * 100).toFixed(2)) : 1.2;

  return { atr14, atrPercent };
}

/**
 * Layer 1 Pre-Filter Momentum Scoring (400+ tokens -> Top 25 candidates).
 * Balances volume-to-liquidity velocity, 24h range position, and sustainable positive intraday trend.
 */
export function scoreInitialMomentum(asset: DiscoveredAsset): number {
  const safePrice = Math.max(asset.priceUsd, 1e-10);
  const range = Math.max(asset.high24hUsd - asset.low24hUsd, safePrice * 0.005);
  const rangePosition = Math.max(0, Math.min(1, (safePrice - asset.low24hUsd) / range));

  // Liquidity / volume velocity score (0..32)
  const logVol = Math.log10(Math.max(asset.volume24hUsd, 100_000));
  const volumeScore = Math.max(0, Math.min(22, (logVol - 5.5) * 6.5));
  const turnoverRatio =
    asset.marketCapUsd && asset.marketCapUsd > 0 ? asset.volume24hUsd / asset.marketCapUsd : 0.14;
  const turnoverScore = Math.min(12, turnoverRatio * 28);

  // Price strength within 24h High/Low band (0..30) — rewards holding upper quadrant
  const rangeScore = rangePosition * 30;

  // Intraday momentum trend (0..36) — sweet spot +1.5% to +16% avoids dead coins & extreme blow-off tops
  const chg = asset.change24hPercent;
  let trendScore = 0;
  if (chg >= 1.2 && chg <= 18) {
    trendScore = 18 + Math.min(18, chg * 1.15);
  } else if (chg > 18 && chg <= 40) {
    trendScore = 30 - (chg - 18) * 0.4;
  } else if (chg > 0 && chg < 1.2) {
    trendScore = 10 + chg * 6;
  } else if (chg <= -4 && chg >= -12) {
    // Oversold bounce candidate
    trendScore = 11;
  } else {
    trendScore = Math.max(0, 8 + chg * 0.5);
  }

  return Number((volumeScore + turnoverScore + rangeScore + trendScore).toFixed(2));
}

export function selectTopCandidates(
  pool: DiscoveredAsset[],
  limit = 25
): DiscoveredAsset[] {
  return [...pool]
    .map((item) => ({
      ...item,
      preFilterScore: scoreInitialMomentum(item),
    }))
    .sort((a, b) => (b.preFilterScore ?? 0) - (a.preFilterScore ?? 0))
    .slice(0, limit);
}

/**
 * Layer 2 Deep Quantitative Technical Screener:
 * Computes RSI(14), EMA(9,21,50,200), MACD(12,26,9), BB(20,2), RVOL, ATR(14)
 * and synthesizes a deterministic bullishConfluenceScore (0-100).
 */
export function computeTechnicalIndicators(
  candles: OhlcvCandle[],
  interval: CandleInterval
): TechnicalIndicators {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const lastPrice = closes[closes.length - 1] ?? 1;

  const rsi14 = calculateRSI(closes, 14);
  const rsiZone: TechnicalIndicators['rsiZone'] =
    rsi14 >= 52 && rsi14 <= 68
      ? 'Bullish Momentum'
      : rsi14 < 35
      ? 'Oversold Reversal'
      : rsi14 > 72
      ? 'Overbought'
      : 'Netral';

  const ema9 = calculateEMA(closes, 9);
  const ema21 = calculateEMA(closes, 21);
  const ema50 = calculateEMA(closes, Math.min(50, closes.length));
  const ema200 = calculateEMA(closes, Math.min(200, closes.length));
  const emaShortBullish = ema9 > ema21;
  const emaMediumBullish = ema50 >= ema200;

  const emaAlignmentLabel =
    emaShortBullish && emaMediumBullish && lastPrice > ema9
      ? 'Full Bullish Ribbon'
      : emaShortBullish
      ? 'Short-Term Bullish (EMA9 > EMA21)'
      : emaMediumBullish
      ? 'Medium-Term Support (EMA50 > EMA200)'
      : 'Bearish Alignment';

  const macd = calculateMACD(closes);
  const bb = calculateBollingerBands(closes, 20, 2);
  const rvol = calculateRVOL(volumes, 20);
  const { atr14, atrPercent } = calculateATR(candles, 14);

  // Bullish Confluence Score (0..100)
  let score = 26;

  // 1. RSI contribution (max +20; sweet spot 52-68 ranks highest above overextended >75)
  if (rsi14 >= 52 && rsi14 <= 68) score += 20;
  else if (rsi14 < 35) score += 16; // oversold bounce setup
  else if (rsi14 > 68 && rsi14 <= 75) score += 11;
  else if (rsi14 >= 45 && rsi14 < 52) score += 9;
  else if (rsi14 > 75) score += 4;

  // 2. EMA alignment (max +22)
  if (emaShortBullish) score += 11;
  if (emaMediumBullish) score += 7;
  if (lastPrice > ema9 && ema9 > ema21) score += 4;

  // 3. MACD momentum (max +15)
  if (macd.bullishCross) score += 9;
  if (macd.expanding) score += 6;

  // 4. Bollinger Squeeze & Breakout (max +12)
  if (bb.isBreakout && bb.isSqueeze) score += 12;
  else if (bb.isBreakout) score += 8;
  else if (bb.isSqueeze && lastPrice >= bb.middle) score += 7;

  // 5. Relative Volume accumulation (max +15)
  if (rvol >= 2.0) score += 15;
  else if (rvol >= 1.35) score += 11;
  else if (rvol >= 1.05) score += 6;

  const bullishConfluenceScore = Math.max(15, Math.min(98, Math.round(score)));

  // Identify primary readable technical pattern
  const patternParts: string[] = [];
  if (emaShortBullish && lastPrice > ema21) {
    patternParts.push('EMA 9/21 Bullish Cross');
  } else if (rsi14 < 35) {
    patternParts.push(`RSI Oversold Reversal (${rsi14})`);
  } else if (emaMediumBullish) {
    patternParts.push('EMA 50/200 Trend Support');
  } else {
    patternParts.push('Konsolidasi Intraday');
  }

  if (bb.isBreakout && bb.isSqueeze) {
    patternParts.push('Bollinger Squeeze Breakout');
  } else if (bb.isBreakout) {
    patternParts.push('Upper Band Breakout');
  } else if (bb.isSqueeze) {
    patternParts.push('Bollinger Squeeze');
  } else if (macd.bullishCross && macd.expanding) {
    patternParts.push('MACD Histogram Ekspansi');
  }

  if (rvol >= 1.35) {
    patternParts.push(`RVOL ${rvol.toFixed(1)}x`);
  }

  const detectedPattern = patternParts.slice(0, 2).join(' + ');

  return {
    interval,
    rsi14,
    rsiZone,
    ema9,
    ema21,
    ema50,
    ema200,
    emaShortBullish,
    emaMediumBullish,
    emaAlignmentLabel,
    macdLine: macd.macdLine,
    macdSignal: macd.macdSignal,
    macdHistogram: macd.macdHistogram,
    macdBullishCross: macd.bullishCross,
    macdExpanding: macd.expanding,
    bbUpper: bb.upper,
    bbMiddle: bb.middle,
    bbLower: bb.lower,
    bbWidthPercent: bb.widthPercent,
    bbSqueeze: bb.isSqueeze,
    bbBreakout: bb.isBreakout,
    rvol,
    atr14,
    atrPercent,
    bullishConfluenceScore,
    detectedPattern,
  };
}

export function candlesToPricePoints(candles: OhlcvCandle[], maxPoints = 14): PricePoint[] {
  const slice = candles.slice(-maxPoints);
  if (slice.length === 0) return [];
  return slice.map((c, idx) => {
    const isLast = idx === slice.length - 1;
    const stepsBack = slice.length - 1 - idx;
    return {
      label: isLast ? 'Saat ini' : `-${stepsBack}`,
      priceUsd: c.close,
      isProjection: false,
    };
  });
}

/**
 * Generates an ATR-calibrated quantitative baseline prediction from actual Layer-2 indicators.
 * Explicitly tagged source: 'quant' (never impersonates Gemini output).
 */
export function buildQuantitativePrediction(
  asset: DiscoveredAsset,
  indicators: TechnicalIndicators,
  rank: number,
  timeframeHours: TimeframeHours
): ExpertPrediction {
  const safePrice = Math.max(asset.priceUsd, 1e-10);
  const score = indicators.bullishConfluenceScore;

  const direction: SignalDirection =
    score >= 58 ? 'BULLISH' : score <= 40 ? 'BEARISH' : 'NEUTRAL';

  // Calibrate target move strictly against ATR(14) and horizon duration
  const horizonFactor =
    timeframeHours === 0.5 ? 0.35 : timeframeHours === 1 ? 0.65 : timeframeHours === 4 ? 1.15 : timeframeHours === 12 ? 1.85 : 2.6;
  const baseAtrMove = Math.max(0.45, Math.min(indicators.atrPercent, 6.5)) * horizonFactor;

  let pct: number;
  if (direction === 'BULLISH') {
    const convictionScale = 0.75 + ((score - 55) / 45) * 0.65;
    pct = Math.min(asset.category === 'US_STOCK' ? 4.8 : 14.5, baseAtrMove * convictionScale);
  } else if (direction === 'BEARISH') {
    pct = -Math.min(asset.category === 'US_STOCK' ? 4.2 : 11.0, baseAtrMove * 0.85);
  } else {
    pct = (asset.change24hPercent >= 0 ? 1 : -1) * Math.min(1.1, baseAtrMove * 0.35);
  }
  pct = Number(pct.toFixed(2));

  const targetPriceUsd = safePrice * (1 + pct / 100);
  const probabilityPercent = Math.max(
    55,
    Math.min(92, Math.round(54 + (score / 100) * 34 + (indicators.rvol >= 1.5 ? 4 : 0)))
  );
  const confidenceLevel =
    probabilityPercent >= 80 ? 'Very High' : probabilityPercent >= 68 ? 'High' : 'Moderate';

  const atrSpan = Math.max(indicators.atr14, safePrice * 0.012);
  const support = Math.min(
    safePrice * 0.992,
    Math.max(safePrice - atrSpan * 1.4, indicators.bbLower)
  );
  const resistance = Math.max(
    targetPriceUsd * 1.005,
    safePrice + atrSpan * 1.6,
    indicators.bbUpper
  );
  const invalidation =
    direction === 'BEARISH'
      ? Math.max(resistance * 1.008, safePrice + atrSpan * 1.1)
      : Math.max(safePrice * 0.82, support - atrSpan * 0.65);

  const rewardDist = Math.abs(targetPriceUsd - safePrice);
  const riskDist = Math.max(Math.abs(safePrice - invalidation), safePrice * 0.005);
  const rrNumeric = Math.max(1.1, Math.min(4.5, rewardDist / riskDist));

  const formatNum = (n: number) =>
    n >= 1 ? `$${n.toFixed(2)}` : n >= 0.01 ? `$${n.toFixed(4)}` : `$${n.toFixed(6)}`;

  const technicalBreakdown = [
    `RSI (14) berada di ${indicators.rsi14} (${indicators.rsiZone}) dengan struktur ${indicators.emaAlignmentLabel} pada candle ${indicators.interval}.`,
    `MACD ${indicators.macdBullishCross ? 'terkonfirmasi bullish crossover' : 'dalam fase konsolidasi'}${
      indicators.macdExpanding ? ' dengan histogram mengembang' : ''
    }, serta Bollinger Bands ${
      indicators.bbBreakout
        ? 'menunjukkan breakout pita atas'
        : indicators.bbSqueeze
        ? `menyempit (${indicators.bbWidthPercent}%) menuju potensi ekspansi`
        : `lebar ${indicators.bbWidthPercent}%`
    }.`,
    `Relative Volume (RVOL) tercatat ${indicators.rvol.toFixed(2)}x rata-rata 20 candle dengan ATR ${indicators.atrPercent.toFixed(
      2
    )}%, menempatkan support di ${formatNum(support)} dan resistance di ${formatNum(resistance)}.`,
  ];

  return {
    symbol: asset.symbol,
    assetName: asset.name,
    rank,
    timeframeHours,
    direction,
    horizonStyle: getHorizonStyle(timeframeHours),
    predictedChangePercent: pct,
    targetPriceUsd,
    probabilityPercent,
    confidenceLevel,
    detectedPattern: indicators.detectedPattern,
    technicalBreakdown,
    keyLevels: {
      support,
      resistance,
      invalidation,
    },
    riskRewardRatio: `1 : ${rrNumeric.toFixed(1)}`,
    source: 'quant',
    generatedAt: new Date().toISOString(),
  };
}

/**
 * Layer 4 Dynamic Asset Logo URL validation & multi-fallback chain builder.
 * Strictly permits only safe HTTPS URLs to prevent XSS/SSRF schemes.
 */
export function sanitizeImageUrl(url?: string): string | null {
  if (!url || typeof url !== 'string') return null;
  const trimmed = url.trim();
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:') return null;
    if (/^(localhost|127\.|10\.|192\.168\.|169\.254\.)/i.test(parsed.hostname)) return null;
    return parsed.toString();
  } catch {
    return null;
  }
}

export function getCryptoLogoFallbackUrls(symbol: string, imageUrl?: string): string[] {
  const cleanTicker = symbol.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
  const urls: string[] = [];
  const safePrimary = sanitizeImageUrl(imageUrl);
  if (safePrimary) {
    urls.push(safePrimary);
  }
  if (cleanTicker) {
    urls.push(`https://assets.coincap.io/assets/icons/${cleanTicker}@2x.png`);
    urls.push(
      `https://cdn.jsdelivr.net/gh/atomiclabs/cryptocurrency-icons@1a63530be6e374711a8554f31b17e4cb92c25fa5/128/color/${cleanTicker}.png`
    );
  }
  return urls;
}
