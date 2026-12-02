import { AlertCircle, ArrowDownRight, ArrowRight, ArrowUpRight, RefreshCw } from 'lucide-react';
import type {
  ActiveExecutionReminder,
  ExpertPrediction,
  MarketDataSource,
  PricePoint,
  ScreenerAsset,
} from '../types/market';
import {
  formatCompactVolume,
  formatIdrPrice,
  formatSignedPercent,
  formatUsdPrice,
  getConfidenceLabelId,
} from '../utils/marketMath';
import type {
  AssetMarketSessionStatus,
  EntryPlanMode,
  EntryPlanState,
  ExecutionWindowSummary,
} from '../utils/executionWindow';
import { AssetLogo } from './AssetLogo';
import { ExecutionWindowCard } from './ExecutionWindowCard';
import { PriceTrajectoryChart } from './PriceTrajectoryChart';
import { ProfitCalculatorBar } from './ProfitCalculatorBar';

interface HeroSpotlightProps {
  asset: ScreenerAsset;
  prediction: ExpertPrediction;
  trajectoryPoints: PricePoint[];
  usdIdrRate: number;
  marketStatus: MarketDataSource;
  isPredicting: boolean;
  predictionError: string | null;
  capitalIdr: number;
  onCapitalChange: (nextCapitalIdr: number) => void;
  entryPlan: EntryPlanState;
  executionWindow: ExecutionWindowSummary;
  marketSession: AssetMarketSessionStatus;
  activeReminderForSymbol: ActiveExecutionReminder | null;
  nowMs: number;
  onSelectEntryPreset: (mode: Exclude<EntryPlanMode, 'custom'>) => void;
  onCustomEntryTimeChange: (hhmmWib: string) => void;
  onConfirmEntryReminder: () => void;
  onCancelReminder: (reminderId: string) => void;
  onAnalyzeAsset: () => void;
}

export function HeroSpotlight({
  asset,
  prediction,
  trajectoryPoints,
  usdIdrRate,
  marketStatus,
  isPredicting,
  predictionError,
  capitalIdr,
  onCapitalChange,
  entryPlan,
  executionWindow,
  marketSession,
  activeReminderForSymbol,
  nowMs,
  onSelectEntryPreset,
  onCustomEntryTimeChange,
  onConfirmEntryReminder,
  onCancelReminder,
  onAnalyzeAsset,
}: HeroSpotlightProps) {
  const isBullish = prediction.direction === 'BULLISH';
  const isBearish = prediction.direction === 'BEARISH';
  const is24hUp = asset.change24hPercent >= 0;

  const directionColorClass = isBullish
    ? 'text-[#10B981]'
    : isBearish
    ? 'text-[#F43F5E]'
    : 'text-[#60A5FA]';

  const directionLabel = isBullish
    ? 'Bullish · Potensi Naik'
    : isBearish
    ? 'Bearish · Potensi Turun'
    : 'Netral · Konsolidasi';

  const formattedTime = new Date(prediction.generatedAt).toLocaleTimeString('id-ID', {
    hour: '2-digit',
    minute: '2-digit',
  });

  const marketLabel =
    marketStatus === 'live'
      ? 'Live Market'
      : marketStatus === 'partial'
      ? 'Live + Referensi'
      : 'Data Referensi';

  const rankLabel = asset.isPinned
    ? 'PINNED'
    : asset.isOnDemand
    ? 'ON-DEMAND'
    : `RANK #${asset.rank}`;

  const ind = asset.indicators;
  const isHighUpside = prediction.predictedChangePercent >= 5.0 || Boolean(prediction.isHighUpside);
  const isBreakoutAlert = Boolean(prediction.isBreakoutAlert || ind.isBreakoutAlert);
  const showFallbackMomentumBadge =
    asset.category === 'CRYPTO' && !isHighUpside && Boolean(asset.isFallbackMomentum);

  return (
    <section
      key={asset.symbol}
      aria-label={`Prediksi utama ${asset.symbol}`}
      data-testid="hero-spotlight"
      className="animate-panel-enter bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.6)] rounded-3xl p-6 sm:p-8"
    >
      {/* Top Bar: Asset Identity + Meta + Ergonomic 44px AI Refresh CTA */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 sm:pb-7 border-b border-white/[0.07]">
        <div className="flex items-start sm:items-center gap-3.5 sm:gap-4 min-w-0">
          <AssetLogo symbol={asset.symbol} imageUrl={asset.imageUrl} size="lg" />
          <div className="min-w-0">
            <div className="flex items-center gap-x-2.5 gap-y-1.5 flex-wrap">
              <h1 className="font-audiowave text-2xl sm:text-[28px] leading-tight tracking-[0.03em] text-[#F8FAFC]">
                {asset.symbol}
              </h1>
              <span className="text-[15px] sm:text-base font-medium text-[#CBD5E1] truncate">
                {asset.name}
              </span>
              <span
                className={`inline-flex items-center gap-2 text-xs sm:text-[13px] font-semibold tracking-wide whitespace-nowrap ${
                  asset.isPinned || asset.isOnDemand ? 'text-[#60A5FA]' : 'text-[#94A3B8]'
                }`}
              >
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span>{rankLabel}</span>
              </span>

              {isHighUpside && (
                <span
                  data-testid="hero-high-upside-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 shadow-[0_0_15px_-3px_rgba(16,185,129,0.35)] whitespace-nowrap"
                >
                  🔥 High Upside (+5%+)
                </span>
              )}

              {isBreakoutAlert && (
                <span
                  data-testid="hero-breakout-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-semibold text-blue-200 bg-blue-500/15 border border-blue-400/30 shadow-[0_0_15px_-3px_rgba(59,130,246,0.35)] whitespace-nowrap"
                >
                  ⚡ Breakout Alert
                </span>
              )}

              {showFallbackMomentumBadge && (
                <span
                  data-testid="hero-fallback-momentum-badge"
                  className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-lg text-xs font-medium text-[#CBD5E1] bg-white/[0.04] border border-white/[0.1] whitespace-nowrap"
                >
                  Top Momentum Tersedia
                </span>
              )}
            </div>
            <p className="text-[13px] text-[#94A3B8] mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 leading-snug">
              <span>{asset.subtitle}</span>
              <span className="inline-flex items-center gap-2 text-[#CBD5E1]">
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span>{prediction.horizonStyle}</span>
              </span>
              <span className="inline-flex items-center gap-2 text-[#CBD5E1]">
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span>{prediction.source === 'gemini' ? 'Gemini Expert AI' : 'Quant Screener'}</span>
              </span>
              <span className="inline-flex items-center gap-2">
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span>{marketLabel}</span>
              </span>
              <span className="inline-flex items-center gap-2 tabular-nums">
                <span aria-hidden="true" className="text-[#64748B]">·</span>
                <span>{formattedTime} WIB</span>
              </span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onAnalyzeAsset}
          disabled={isPredicting}
          className="self-start sm:self-center inline-flex items-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl text-sm font-medium text-[#F8FAFC] bg-white/[0.04] border border-white/[0.09] hover:bg-white/[0.09] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <RefreshCw
            className={`w-4 h-4 text-[#94A3B8] ${isPredicting ? 'animate-spin' : ''}`}
            aria-hidden="true"
          />
          <span>{isPredicting ? 'Menganalisis...' : `Analisis AI ${asset.symbol}`}</span>
        </button>
      </div>

      {/* Inline error notice if Gemini request fails */}
      {predictionError && (
        <div
          role="alert"
          className="mt-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl bg-[#F43F5E]/[0.08] border border-[#F43F5E]/25 px-5 py-4 text-sm text-rose-200 leading-relaxed"
        >
          <div className="flex items-start gap-3">
            <AlertCircle className="w-5 h-5 text-[#F43F5E] shrink-0 mt-0.5" aria-hidden="true" />
            <span>{predictionError}</span>
          </div>
          <button
            type="button"
            onClick={onAnalyzeAsset}
            className="self-start sm:self-center min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#F8FAFC] bg-white/[0.09] hover:bg-white/[0.15] transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Coba Lagi
          </button>
        </div>
      )}

      {/* 3-Second Instant Readout: Focal Prediction % vs Current Live Price */}
      <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 sm:gap-8 py-7 sm:py-8 border-b border-white/[0.07] items-end">
        <div className="sm:col-span-7">
          {isPredicting ? (
            <div className="space-y-3" aria-live="polite" aria-busy="true">
              <div className="h-14 w-52 rounded-2xl bg-white/[0.06] animate-pulse" />
              <div className="h-5 w-60 rounded-lg bg-white/[0.04] animate-pulse" />
            </div>
          ) : (
            <>
              <div className="flex items-baseline gap-3.5 flex-wrap">
                <span
                  className={`text-5xl sm:text-[3.5rem] font-bold tabular-nums tracking-tight leading-none ${directionColorClass}`}
                  data-testid="hero-predicted-percent"
                >
                  {formatSignedPercent(prediction.predictedChangePercent)}
                </span>
                <span className={`inline-flex items-center gap-1.5 text-[15px] font-semibold ${directionColorClass}`}>
                  {isBullish ? (
                    <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                  ) : isBearish ? (
                    <ArrowDownRight className="w-4 h-4" aria-hidden="true" />
                  ) : (
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  )}
                  <span>{directionLabel}</span>
                </span>
              </div>
              <p className="mt-3.5 text-[15px] text-[#94A3B8] leading-snug">
                Target{' '}
                <span className="font-semibold text-[#F8FAFC]">
                  {prediction.timeframeHours === 0.5 ? '30 Menit' : `${prediction.timeframeHours} Jam`}
                </span>
                <span aria-hidden="true" className="mx-2 text-[#64748B]">·</span>
                <span
                  className="tabular-nums font-semibold text-[#F8FAFC]"
                  data-testid="hero-target-price"
                >
                  {formatUsdPrice(prediction.targetPriceUsd)}
                </span>{' '}
                <span className="tabular-nums text-[#94A3B8] text-sm">
                  ({formatIdrPrice(prediction.targetPriceUsd, usdIdrRate)})
                </span>
              </p>
              <p className="mt-2 text-sm text-[#94A3B8]">
                Pola terdeteksi:{' '}
                <span className="text-[#E2E8F0] font-medium">{prediction.detectedPattern}</span>
              </p>
              {asset.symbol === 'GOOGL' && prediction.timeframeHours === 0.5 && (
                <div className="mt-3 inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-blue-500/[0.08] border border-blue-500/20 text-xs text-blue-200">
                  <span aria-hidden="true">💡</span>
                  <span>Low Volatility Window (Lebih optimal untuk Spot Crypto)</span>
                </div>
              )}
            </>
          )}
        </div>

        {/* Live Price USD & IDR */}
        <div className="sm:col-span-5 sm:text-right">
          <p className="text-[13px] font-medium text-[#94A3B8]">Harga Saat Ini</p>
          <p
            className="mt-1.5 text-[26px] sm:text-[32px] font-bold tabular-nums text-[#F8FAFC] leading-tight"
            data-testid="hero-current-price"
          >
            {formatUsdPrice(asset.priceUsd)}
          </p>
          <p className="mt-1.5 text-[15px] tabular-nums text-[#CBD5E1]">
            <span>{formatIdrPrice(asset.priceUsd, usdIdrRate)}</span>
            <span aria-hidden="true" className="mx-2 text-[#64748B]">·</span>
            <span className={is24hUp ? 'text-[#10B981] font-semibold' : 'text-[#F43F5E] font-semibold'}>
              {formatSignedPercent(asset.change24hPercent)} (24j)
            </span>
          </p>
          <p className="mt-2 text-[13px] tabular-nums text-[#94A3B8]">
            Skor Konfluensi:{' '}
            <span className="text-[#F8FAFC] font-semibold">{ind.bullishConfluenceScore}/100</span>
            <span aria-hidden="true" className="mx-2 text-[#64748B]">·</span>
            <span>R:R {prediction.riskRewardRatio}</span>
          </p>
        </div>
      </div>

      {/* Sleek Glass Probability Meter */}
      <div className="py-6 sm:py-7 border-b border-white/[0.07]">
        <div className="flex items-baseline justify-between gap-3 mb-3">
          <div className="flex items-baseline gap-2.5">
            <span
              className="text-xl font-bold tabular-nums text-[#F8FAFC]"
              data-testid="hero-probability"
            >
              {prediction.probabilityPercent}%
            </span>
            <span className="text-sm text-[#94A3B8]">Probabilitas Terukur</span>
          </div>
          <span className="text-[13px] sm:text-sm font-medium text-[#CBD5E1]">
            {getConfidenceLabelId(prediction.confidenceLevel)}
          </span>
        </div>

        <div
          role="progressbar"
          aria-label="Tingkat probabilitas prediksi AI"
          aria-valuenow={prediction.probabilityPercent}
          aria-valuemin={0}
          aria-valuemax={100}
          className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden"
        >
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] transition-all duration-500 ease-out"
            style={{ width: `${prediction.probabilityPercent}%` }}
          />
        </div>
      </div>

      {/* Smart Entry & Target Exit Time Planner (WIB) — 0 API Quota */}
      <ExecutionWindowCard
        symbol={asset.symbol}
        category={asset.category}
        timeframeHours={prediction.timeframeHours}
        entryPlan={entryPlan}
        windowSummary={executionWindow}
        marketSession={marketSession}
        activeReminderForSymbol={activeReminderForSymbol}
        nowMs={nowMs}
        onSelectPreset={onSelectEntryPreset}
        onCustomTimeChange={onCustomEntryTimeChange}
        onConfirmEntryReminder={onConfirmEntryReminder}
        onCancelReminder={onCancelReminder}
      />

      {/* Minimalist Trajectory Chart + Key Levels + Clean 3x2 Quantitative Indicators */}
      <div className="py-6 sm:py-7 border-b border-white/[0.07]">
        <PriceTrajectoryChart
          symbol={asset.symbol}
          points={trajectoryPoints}
          prediction={prediction}
          usdIdrRate={usdIdrRate}
        />

        {/* Structural Key Levels (4-column airy metric row) */}
        <div className="mt-6 pt-6 border-t border-white/[0.07] grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-5">
          <div>
            <p className="text-[13px] font-medium text-[#94A3B8]">Support</p>
            <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-[#F8FAFC]">
              {formatUsdPrice(prediction.keyLevels.support)}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-[#94A3B8]">Resistance</p>
            <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-[#F8FAFC]">
              {formatUsdPrice(prediction.keyLevels.resistance)}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-[#94A3B8]">Invalidasi</p>
            <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-[#CBD5E1]">
              {formatUsdPrice(prediction.keyLevels.invalidation)}
            </p>
          </div>
          <div>
            <p className="text-[13px] font-medium text-[#94A3B8]">Volume 24j</p>
            <p className="mt-1.5 text-[17px] font-semibold tabular-nums text-[#F8FAFC]">
              {formatCompactVolume(asset.volume24hUsd)}
            </p>
          </div>
        </div>

        {/* 6 Quantitative Indicators Grid (Clean Gestalt proximity without nested box clutter) */}
        <div className="mt-6 pt-6 border-t border-white/[0.07] grid grid-cols-2 sm:grid-cols-3 gap-x-6 gap-y-6">
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">RSI (14)</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">{ind.rsi14}</p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">{ind.rsiZone}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">EMA Ribbon</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">
              {ind.emaShortBullish ? 'EMA 9 > 21' : 'EMA 9 < 21'}
            </p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">
              {ind.emaMediumBullish ? 'EMA 50 > 200' : 'EMA 50 < 200'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">MACD (12/26)</p>
            <p className="mt-1 text-lg font-bold text-[#F8FAFC]">
              {ind.macdBullishCross ? 'Bullish Cross' : 'Netral'}
            </p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">
              {ind.macdExpanding ? 'Histogram Ekspansi' : 'Fase Konsolidasi'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">Bollinger (20)</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">
              {ind.bbWidthPercent}%
            </p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">
              {ind.bbBreakout ? 'Breakout Pita Atas' : ind.bbSqueeze ? 'Fase Squeeze' : 'Rentang Normal'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">RVOL (20)</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">
              {ind.rvol.toFixed(2)}x
            </p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">
              {ind.rvol >= 1.35 ? 'Akumulasi Aktif' : 'Volume Normal'}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-[#94A3B8]">ATR ({ind.interval})</p>
            <p className="mt-1 text-lg font-bold tabular-nums text-[#F8FAFC]">
              {ind.atrPercent.toFixed(2)}%
            </p>
            <p className="text-[13px] text-[#CBD5E1] mt-0.5">Volatilitas Intraday</p>
          </div>
        </div>
      </div>

      {/* 3 Concise Quantitative Technical Breakdown Points (Ideal 66ch measure, 15-16px reading size) */}
      <div className="pt-6 sm:pt-7">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <h2 className="text-base sm:text-[17px] font-semibold text-[#F8FAFC]">
            Ringkasan Teknikal Kuantitatif
          </h2>
          <span className="text-[13px] tabular-nums text-[#94A3B8]">
            Candle {ind.interval} · Kurs Rp {usdIdrRate.toLocaleString('id-ID')}
          </span>
        </div>

        {isPredicting ? (
          <div className="space-y-3.5">
            {[0, 1, 2].map((i) => (
              <div key={i} className="h-5 w-full rounded-lg bg-white/[0.05] animate-pulse" />
            ))}
          </div>
        ) : (
          <ol className="space-y-4">
            {prediction.technicalBreakdown.slice(0, 3).map((point, index) => (
              <li key={index} className="flex items-baseline gap-3.5">
                <span className="tabular-nums text-sm font-semibold text-[#60A5FA] shrink-0">
                  0{index + 1}.
                </span>
                <p className="text-[15px] sm:text-base text-[#CBD5E1] leading-[1.65] max-w-[66ch]">
                  {point}
                </p>
              </li>
            ))}
          </ol>
        )}
      </div>

      {/* Compact IDR Profit Simulation Bar (0 API Quota Used) */}
      <ProfitCalculatorBar
        symbol={asset.symbol}
        predictedChangePercent={prediction.predictedChangePercent}
        timeframeHours={prediction.timeframeHours}
        capitalIdr={capitalIdr}
        onCapitalChange={onCapitalChange}
      />
    </section>
  );
}
