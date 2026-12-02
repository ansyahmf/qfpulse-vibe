export type AssetCategory = 'US_STOCK' | 'CRYPTO';

export type AssetFilterTab = 'ALL' | 'US_STOCK' | 'CRYPTO';

export type TimeframeHours = 0.5 | 1 | 4 | 12 | 24;

export type CandleInterval = '5m' | '15m' | '1h' | '2h' | '4h';

export type SignalDirection = 'BULLISH' | 'NEUTRAL' | 'BEARISH';

export type HorizonStyle =
  | 'Micro-Scalp (30M)'
  | 'Short-Term Scalp (1-4J)'
  | 'Intraday Momentum (4-12J)'
  | 'Medium-Term Swing (24J+)';

export type ConfidenceLevel = 'Moderate' | 'High' | 'Very High';

export type MarketDataSource = 'live' | 'partial' | 'reference';

export interface OhlcvCandle {
  time: number;
  open: number;
  high: number;
  low: number;
  close: number;
  volume: number;
}

export interface PricePoint {
  label: string;
  priceUsd: number;
  isProjection: boolean;
}

export interface DiscoveredAsset {
  symbol: string;
  name: string;
  subtitle: string;
  category: AssetCategory;
  priceUsd: number;
  change24hPercent: number;
  high24hUsd: number;
  low24hUsd: number;
  volume24hUsd: number;
  marketCapUsd?: number;
  imageUrl?: string;
  binanceSymbol?: string;
  coingeckoId?: string;
  dexPairUrl?: string;
  dataSource: 'binance' | 'coingecko' | 'dexscreener' | 'yahoo' | 'reference';
  preFilterScore?: number;
}

export interface TechnicalIndicators {
  interval: CandleInterval;
  rsi14: number;
  rsiZone: 'Bullish Momentum' | 'Oversold Reversal' | 'Overbought' | 'Netral';
  ema9: number;
  ema21: number;
  ema50: number;
  ema200: number;
  emaShortBullish: boolean;
  emaMediumBullish: boolean;
  emaAlignmentLabel: string;
  macdLine: number;
  macdSignal: number;
  macdHistogram: number;
  macdBullishCross: boolean;
  macdExpanding: boolean;
  bbUpper: number;
  bbMiddle: number;
  bbLower: number;
  bbWidthPercent: number;
  bbSqueeze: boolean;
  bbBreakout: boolean;
  rvol: number;
  atr14: number;
  atrPercent: number;
  bullishConfluenceScore: number;
  detectedPattern: string;
  priceAccelerationPercent?: number;
  isBreakoutAlert?: boolean;
  isHighUpsideCandidate?: boolean;
}

export interface KeyLevels {
  support: number;
  resistance: number;
  invalidation: number;
}

export type UpsideBadgeType = 'HIGH_UPSIDE' | 'BREAKOUT_ALERT' | 'TOP_MOMENTUM' | null;

export interface ExpertPrediction {
  symbol: string;
  assetName: string;
  rank: number; // 0 for GOOGL (Pinned), 1-10 for Top 10 crypto, >10 for on-demand custom search
  timeframeHours: TimeframeHours;
  direction: SignalDirection;
  horizonStyle: HorizonStyle;
  predictedChangePercent: number;
  targetPriceUsd: number;
  probabilityPercent: number; // 55-94
  confidenceLevel: ConfidenceLevel;
  detectedPattern: string;
  technicalBreakdown: string[]; // 3 Indonesian points citing actual indicator values
  keyLevels: KeyLevels;
  riskRewardRatio: string;
  source: 'gemini' | 'quant';
  generatedAt: string;
  modelName?: string;
  isHighUpside?: boolean;
  isBreakoutAlert?: boolean;
}

export interface ScreenerAsset extends DiscoveredAsset {
  rank: number; // 0 for GOOGL, 1..10 for Top 10, 99 for on-demand searched asset
  isPinned?: boolean;
  isOnDemand?: boolean;
  isFallbackMomentum?: boolean;
  volatilityPercent: number;
  indicators: TechnicalIndicators;
  history: PricePoint[];
}

export interface ActiveExecutionReminder {
  id: string;
  symbol: string;
  name: string;
  timeframeHours: TimeframeHours;
  entryPriceUsd: number;
  targetPriceUsd: number;
  predictedChangePercent: number;
  entryMs: number;
  exitMs: number;
  entryLabelWib: string;
  exitLabelWib: string;
  createdAtMs: number;
  notified5MinBefore: boolean;
  notifiedTargetReached: boolean;
}

export interface DiscoveryApiResponse {
  usdIdrRate: number;
  marketStatus: MarketDataSource;
  updatedAt: string;
  totalDiscovered: number;
  googl: DiscoveredAsset & { candles: OhlcvCandle[] };
  cryptoPool: DiscoveredAsset[];
}

export interface CandlesApiResponse {
  interval: CandleInterval;
  candlesBySymbol: Record<string, OhlcvCandle[]>;
}
