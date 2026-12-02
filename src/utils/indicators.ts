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
 * Layer 1 Pre-Filter Momentum Scoring (Pluang Whitelist tokens -> Top 25 candidates).
 * Prioritizes abnormal volume velocity, upper 24h range breakout, and strong intraday momentum surge.
 */
export function scoreInitialMomentum(asset: DiscoveredAsset): number {
  const safePrice = Math.max(asset.priceUsd, 1e-10);
  const range = Math.max(asset.high24hUsd - asset.low24hUsd, safePrice * 0.005);
  const rangePosition = Math.max(0, Math.min(1, (safePrice - asset.low24hUsd) / range));
  const rangePercent = (range / safePrice) * 100;

  // Liquidity / volume velocity score (0..32)
  const logVol = Math.log10(Math.max(asset.volume24hUsd, 100_000));
  const volumeScore = Math.max(0, Math.min(20, (logVol - 5.5) * 6.0));
  const turnoverRatio =
    asset.marketCapUsd && asset.marketCapUsd > 0 ? asset.volume24hUsd / asset.marketCapUsd : 0.18;
  const turnoverScore = Math.min(14, turnoverRatio * 34);

  // Price strength within 24h High/Low band (0..28) — rewards holding upper breakout quadrant
  const rangeScore = rangePosition * 24 + Math.min(6, Math.max(0, rangePercent - 3) * 0.5);

  // Intraday momentum & breakout potential (0..38) — favors explosive +2.5% to +22% setups
  const chg = asset.change24hPercent;
  let trendScore = 0;
  if (chg >= 2.5 && chg <= 22) {
    trendScore = 20 + Math.min(18, chg * 1.15);
  } else if (chg > 22 && chg <= 45) {
    trendScore = 33 - (chg - 22) * 0.35;
  } else if (chg >= 0.8 && chg < 2.5) {
    trendScore = 13 + chg * 4;
  } else if (chg > 0 && chg < 0.8) {
    trendScore = 9 + chg * 4;
  } else if (chg <= -3.5 && chg >= -12) {
    // High-volatility oversold reversal setup
    trendScore = 12;
  } else {
    trendScore = Math.max(0, 7 + chg * 0.5);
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
 * Layer 2 Deep Quantitative Technical & High-Upside Breakout Screener:
 * Computes RSI(14), EMA(9,21,50,200), MACD(12,26,9), BB(20,2), RVOL, ATR(14), and short-term price acceleration,
 * giving highest weight to RVOL > 1.8x, Bollinger Squeeze Breakout, Bullish MACD Cross, and Momentum Surge.
 */
export function computeTechnicalIndicators(
  candles: OhlcvCandle[],
  interval: CandleInterval
): TechnicalIndicators {
  const closes = candles.map((c) => c.close);
  const volumes = candles.map((c) => c.volume);
  const lastPrice = closes[closes.length - 1] ?? 1;

  // Short-term price acceleration across last 4 candles (momentum surge detection)
  const lookbackIdx = Math.max(0, closes.length - 5);
  const anchorClose = closes[lookbackIdx] && closes[lookbackIdx] > 0 ? closes[lookbackIdx] : lastPrice;
  const priceAccelerationPercent = Number((((lastPrice - anchorClose) / anchorClose) * 100).toFixed(2));
  const hasMomentumSurge = priceAccelerationPercent >= 1.65;

  const rsi14 = calculateRSI(closes, 14);
  const rsiZone: TechnicalIndicators['rsiZone'] =
    rsi14 >= 52 && rsi14 <= 70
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

  // High-Upside Breakout & Pump Confluence Score (0..100)
  let score = 24;

  // 1. Abnormal Volume Surge (RVOL > 1.8x receives highest breakout priority, max +22)
  if (rvol >= 2.2) score += 22;
  else if (rvol > 1.8) score += 19;
  else if (rvol >= 1.4) score += 13;
  else if (rvol >= 1.05) score += 7;

  // 2. Bollinger Band Squeeze Breakout & Volatility Expansion (max +18)
  if (bb.isBreakout && bb.isSqueeze) score += 18;
  else if (bb.isBreakout) score += 14;
  else if (bb.isSqueeze && lastPrice >= bb.middle) score += 10;

  // 3. Bullish MACD Crossover & Expanding Histogram (max +16)
  if (macd.bullishCross && macd.expanding) score += 16;
  else if (macd.bullishCross) score += 11;
  else if (macd.expanding) score += 7;

  // 4. EMA Trend Ribbon & Short-Term Momentum Surge (max +22)
  if (emaShortBullish) score += 10;
  if (emaMediumBullish) score += 6;
  if (lastPrice > ema9 && ema9 > ema21) score += 3;
  if (hasMomentumSurge) score += 6;
  else if (priceAccelerationPercent >= 0.75) score += 3;

  // 5. RSI Momentum Sweet Spot (max +18; 52-70 prime breakout zone, <35 reversal coil)
  if (rsi14 >= 52 && rsi14 <= 70) score += 18;
  else if (rsi14 < 35) score += 15;
  else if (rsi14 > 70 && rsi14 <= 76) score += 12;
  else if (rsi14 >= 45 && rsi14 < 52) score += 8;
  else if (rsi14 > 76) score += 5;

  const bullishConfluenceScore = Math.max(15, Math.min(98, Math.round(score)));

  const isBreakoutAlert =
    (rvol > 1.8 && (bb.isBreakout || macd.bullishCross || hasMomentumSurge)) ||
    (bb.isSqueeze && bb.isBreakout && macd.bullishCross) ||
    (bullishConfluenceScore >= 78 && rvol >= 1.5);

  const isHighUpsideCandidate =
    isBreakoutAlert || (bullishConfluenceScore >= 68 && (atrPercent >= 1.4 || hasMomentumSurge));

  // Identify primary readable technical pattern
  const patternParts: string[] = [];
  if (bb.isBreakout && bb.isSqueeze) {
    patternParts.push('Bollinger Squeeze Breakout');
  } else if (bb.isBreakout) {
    patternParts.push('Upper Band Breakout');
  } else if (emaShortBullish && lastPrice > ema21) {
    patternParts.push('EMA 9/21 Bullish Cross');
  } else if (rsi14 < 35) {
    patternParts.push(`RSI Oversold Reversal (${rsi14})`);
  } else if (emaMediumBullish) {
    patternParts.push('EMA 50/200 Trend Support');
  } else {
    patternParts.push('Konsolidasi Intraday');
  }

  if (rvol > 1.8) {
    patternParts.push(`RVOL Surge ${rvol.toFixed(1)}x`);
  } else if (macd.bullishCross && macd.expanding) {
    patternParts.push('MACD Histogram Ekspansi');
  } else if (hasMomentumSurge) {
    patternParts.push(`Momentum Surge +${priceAccelerationPercent.toFixed(1)}%`);
  } else if (bb.isSqueeze) {
    patternParts.push('Bollinger Squeeze');
  } else if (rvol >= 1.35) {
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
    priceAccelerationPercent,
    isBreakoutAlert,
    isHighUpsideCandidate,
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
 * Generates an ATR- and Breakout-calibrated quantitative baseline prediction from actual Layer-2 indicators.
 * Calibrated to detect explosive +5.0% to +16.5% upside setups on high-confluence crypto breakouts.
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
    score >= 56 ? 'BULLISH' : score <= 40 ? 'BEARISH' : 'NEUTRAL';

  // Calibrate target move against ATR(14), horizon duration, and breakout momentum multipliers
  const horizonFactor =
    timeframeHours === 0.5
      ? 0.75
      : timeframeHours === 1
      ? 1.25
      : timeframeHours === 4
      ? 1.95
      : timeframeHours === 12
      ? 2.65
      : 3.35;
  const effectiveAtr = Math.max(
    asset.category === 'CRYPTO' ? 1.55 : 0.65,
    Math.min(indicators.atrPercent, 7.5)
  );
  const baseAtrMove = effectiveAtr * horizonFactor;

  // Breakout amplification when RVOL > 1.8x, Bollinger Breakout, or Bullish MACD Cross co-occur
  let breakoutBonus = 0;
  if (asset.category === 'CRYPTO' && direction === 'BULLISH') {
    if (indicators.rvol > 1.8) breakoutBonus += 1.45;
    else if (indicators.rvol >= 1.4) breakoutBonus += 0.75;
    if (indicators.bbBreakout && indicators.bbSqueeze) breakoutBonus += 1.65;
    else if (indicators.bbBreakout) breakoutBonus += 1.1;
    if (indicators.macdBullishCross && indicators.macdExpanding) breakoutBonus += 0.95;
    if ((indicators.priceAccelerationPercent ?? 0) >= 1.65) breakoutBonus += 0.85;
  }

  let pct: number;
  if (direction === 'BULLISH') {
    const convictionScale = 0.85 + Math.max(0, (score - 54) / 44) * 0.85;
    const rawBullishMove = baseAtrMove * convictionScale + breakoutBonus;
    const floorForBreakout =
      asset.category === 'CRYPTO' && (indicators.isBreakoutAlert || score >= 72)
        ? Math.min(14.8, 5.15 + ((score - 68) / 30) * 3.8 + (indicators.rvol > 1.8 ? 1.2 : 0))
        : 0;
    pct = Math.min(
      asset.category === 'US_STOCK' ? 5.4 : 16.8,
      Math.max(rawBullishMove, floorForBreakout)
    );
  } else if (direction === 'BEARISH') {
    pct = -Math.min(asset.category === 'US_STOCK' ? 4.2 : 11.0, baseAtrMove * 0.85);
  } else {
    pct = (asset.change24hPercent >= 0 ? 1 : -1) * Math.min(1.4, baseAtrMove * 0.35);
  }
  pct = Number(pct.toFixed(2));

  const targetPriceUsd = safePrice * (1 + pct / 100);
  const probabilityPercent = Math.max(
    55,
    Math.min(
      94,
      Math.round(
        54 +
          (score / 100) * 34 +
          (indicators.rvol > 1.8 ? 5 : indicators.rvol >= 1.4 ? 3 : 0) +
          (indicators.bbBreakout ? 2 : 0)
      )
    )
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
  const rrNumeric = Math.max(1.1, Math.min(4.8, rewardDist / riskDist));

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

  const isHighUpside = pct >= 5.0;
  const isBreakoutAlert = Boolean(indicators.isBreakoutAlert);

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
    isHighUpside,
    isBreakoutAlert,
  };
}

/**
 * Ranks Top 10 Spot Crypto candidates with High-Upside Priority (>= +5.0% predictedChangePercent first).
 * If fewer than `limit` coins reach >= +5.0% in a quiet market, all >= +5.0% coins are ranked at the top,
 * and remaining slots are filled with the highest-probability/confluence momentum runners tagged with
 * `isFallbackMomentum: true` ("Top Momentum Tersedia").
 */
export function selectHighUpsideTop10<T extends DiscoveredAsset & { indicators: TechnicalIndicators }>(
  evaluatedCryptos: T[],
  timeframeHours: TimeframeHours,
  limit = 10
): Array<T & { rank: number; isFallbackMomentum: boolean; quantPrediction: ExpertPrediction }> {
  const withQuant = evaluatedCryptos.map((asset) => {
    const quantPrediction = buildQuantitativePrediction(asset, asset.indicators, 0, timeframeHours);
    return {
      asset,
      quantPrediction,
      isHighUpside: quantPrediction.predictedChangePercent >= 5.0,
    };
  });

  const highUpsideBucket = withQuant
    .filter((item) => item.isHighUpside)
    .sort((a, b) => {
      const breakoutA = a.asset.indicators.isBreakoutAlert ? 1 : 0;
      const breakoutB = b.asset.indicators.isBreakoutAlert ? 1 : 0;
      if (breakoutA !== breakoutB) return breakoutB - breakoutA;
      const pctDiff = b.quantPrediction.predictedChangePercent - a.quantPrediction.predictedChangePercent;
      if (Math.abs(pctDiff) >= 0.4) return pctDiff;
      return b.asset.indicators.bullishConfluenceScore - a.asset.indicators.bullishConfluenceScore;
    });

  const fallbackMomentumBucket = withQuant
    .filter((item) => !item.isHighUpside)
    .sort((a, b) => {
      const probDiff = b.quantPrediction.probabilityPercent - a.quantPrediction.probabilityPercent;
      if (probDiff !== 0) return probDiff;
      const scoreDiff =
        b.asset.indicators.bullishConfluenceScore - a.asset.indicators.bullishConfluenceScore;
      if (scoreDiff !== 0) return scoreDiff;
      return b.quantPrediction.predictedChangePercent - a.quantPrediction.predictedChangePercent;
    });

  const combined = [
    ...highUpsideBucket.map((item) => ({ ...item, isFallbackMomentum: false })),
    ...fallbackMomentumBucket.map((item) => ({ ...item, isFallbackMomentum: true })),
  ].slice(0, limit);

  return combined.map((entry, idx) => {
    const rank = idx + 1;
    return {
      ...entry.asset,
      rank,
      isFallbackMomentum: entry.isFallbackMomentum,
      quantPrediction: {
        ...entry.quantPrediction,
        rank,
      },
    };
  });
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
