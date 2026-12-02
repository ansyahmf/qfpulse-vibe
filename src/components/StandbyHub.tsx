import { ArrowRight, Clock, History, Layers, Radar, Sparkles } from 'lucide-react';
import { ALLOWED_TIMEFRAMES } from '../data/assets';
import type { TimeframeHours } from '../types/market';
import { formatWibTimeLabel } from '../utils/executionWindow';
import { formatRelativeScanTime } from '../utils/profitSimulator';
import type { CachedScanSnapshot } from '../utils/sessionCache';
import { ProgramfLogo } from './ProgramfLogo';
import { ProgramfMascot } from './ProgramfMascot';

interface StandbyHubProps {
  timeframeHours: TimeframeHours;
  onTimeframeChange: (hours: TimeframeHours) => void;
  cachedScan: CachedScanSnapshot | null;
  lastError: string | null;
  onStartScan: () => void;
  onRestoreCachedScan: () => void;
}

function getCompactTradingStyleLabel(hours: TimeframeHours): string {
  if (hours <= 0.5) return 'Micro-Scalp • Candle 5m';
  if (hours <= 4) return `Intraday • Candle ${hours === 1 ? '15m' : '1h'}`;
  return `Swing • Candle ${hours === 12 ? '2h' : '4h'}`;
}

/**
 * Asymmetric 3D Showcase Glass Console (On-Demand Session Mode — 0 API Quota Used on Startup).
 * Precision-calibrated for 100dvh viewport centering across mobile, tablet, laptop, and desktop.
 * Enhanced with elite frosted glass styling, refined mobile typography, and constrained mascot stage.
 */
export function StandbyHub({
  timeframeHours,
  onTimeframeChange,
  cachedScan,
  lastError,
  onStartScan,
  onRestoreCachedScan,
}: StandbyHubProps) {
  const relativeLastScan = cachedScan ? formatRelativeScanTime(cachedScan.savedAt) : null;
  const savedTimestampMs =
    cachedScan && Number.isFinite(Date.parse(cachedScan.savedAt))
      ? Date.parse(cachedScan.savedAt)
      : null;
  const savedWibLabel = savedTimestampMs ? formatWibTimeLabel(savedTimestampMs) : null;
  const cachedHorizonBadge =
    cachedScan?.timeframeHours === 0.5 ? '30M' : `${cachedScan?.timeframeHours ?? 4}J`;

  return (
    <section
      aria-label="Standby Glass Hub pfPulse"
      data-testid="standby-hub"
      className="animate-panel-enter relative mx-auto my-auto w-full max-w-4xl pt-3 sm:pt-8 md:pt-10 pb-2 sm:pb-4"
    >
      {/* Dual Ambient Backlight Points (#3B82F6/20 & #6366F1/20) illuminating the geometric pattern behind the glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-8 left-6 sm:left-16 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-[#3B82F6]/20 blur-3xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-8 right-6 sm:right-16 w-64 h-64 sm:w-80 sm:h-80 rounded-full bg-[#6366F1]/20 blur-3xl -z-10"
      />

      {/* Asymmetric 2-Column 3D Showcase Glass Console with Elite Frosted Styling */}
      <div className="relative overflow-visible bg-gradient-to-br from-white/[0.06] via-white/[0.025] to-white/[0.01] backdrop-blur-3xl border border-white/[0.12] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18),0_30px_60px_-15px_rgba(0,0,0,0.75)] rounded-3xl p-4 sm:p-6 md:p-8 lg:p-9">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 sm:gap-6 md:gap-8 items-center">
          {/* Left Column (5/12): 3D Mascot Stage with Pop-Out Beyond Top Card Boundary */}
          <div className="md:col-span-5 relative z-20 flex flex-col items-center justify-center overflow-visible">
            <div className="relative z-20 overflow-visible -mt-12 sm:-mt-16 md:-mt-20 lg:-mt-24 flex flex-col items-center">
              <ProgramfMascot />
            </div>

            {/* Subtle 3D Stage Caption Pill under Mascot Feet */}
            <div className="mt-1 sm:mt-2 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-xs font-medium text-slate-300 shadow-[0_4px_16px_-4px_rgba(59,130,246,0.3)]">
              <Radar className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>400+ Spot Crypto &amp; GOOGL</span>
            </div>
          </div>

          {/* Right Column (7/12): Control Console & Brand Identity */}
          <div className="md:col-span-7 flex flex-col text-left">
            {/* Top Pill Badge Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-white/[0.05] border border-white/[0.1] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]">
                <ProgramfLogo size={16} />
                <span className="text-xs font-semibold tracking-wide text-[#F8FAFC]">
                  by programf
                </span>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.03] border border-white/[0.08] text-xs font-medium text-slate-300">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_10px_rgba(16,185,129,0.75)] animate-pulse"
                />
                <span>Standby • 0 API Quota</span>
              </div>
            </div>

            {/* Main Title (H1 Audiowide with ice-blue gradient) */}
            <h1 className="mt-3 sm:mt-4 font-audiowave text-3xl sm:text-4xl md:text-[44px] leading-[1.08] tracking-[0.04em] bg-gradient-to-r from-white via-white to-blue-200 bg-clip-text text-transparent">
              pfPulse
            </h1>

            {/* Concise Subtitle in Karla */}
            <p className="mt-2 text-xs sm:text-sm md:text-[15px] text-slate-300 leading-relaxed max-w-[54ch]">
              Pemindai kuantitatif real-time &amp; probabilitas AI untuk saham AS{' '}
              <span className="text-white font-semibold">GOOGL</span> dan ratusan aset{' '}
              <span className="text-white font-semibold">Spot Crypto Pluang</span>.
            </p>

            {/* Compact Configuration Panel: Horizon Selector Pill Bar */}
            <div className="mt-3.5 sm:mt-5 pt-3 sm:pt-4 border-t border-white/[0.08]">
              <div className="flex items-center justify-between gap-2 mb-2">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-300">
                  Horizon Prediksi
                </span>
                <span className="text-xs font-medium text-[#60A5FA] tabular-nums">
                  {getCompactTradingStyleLabel(timeframeHours)}
                </span>
              </div>

              <div
                role="group"
                aria-label="Pilih horizon waktu sebelum memindai"
                className="grid grid-cols-5 gap-1.5 bg-white/[0.035] border border-white/[0.12] rounded-xl p-1 shadow-[inset_0_2px_4px_rgba(0,0,0,0.4)]"
              >
                {ALLOWED_TIMEFRAMES.map((hours) => {
                  const selected = timeframeHours === hours;
                  const label = hours === 0.5 ? '30M' : `${hours}J`;
                  return (
                    <button
                      key={hours}
                      type="button"
                      aria-pressed={selected}
                      aria-label={`Horizon ${hours === 0.5 ? '30 Menit' : `${hours} Jam`}`}
                      onClick={() => onTimeframeChange(hours)}
                      className={`min-h-[40px] sm:min-h-[44px] py-1.5 sm:py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold tabular-nums transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        selected
                          ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),0_6px_18px_-2px_rgba(59,130,246,0.55)] scale-[1.02]'
                          : 'text-slate-300 hover:text-white hover:bg-white/[0.07]'
                      }`}
                    >
                      {label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Error notice if a prior attempt failed */}
            {lastError && (
              <div
                role="alert"
                className="mt-4 rounded-xl bg-[#F43F5E]/[0.1] border border-[#F43F5E]/30 px-4 py-3 text-xs sm:text-sm text-rose-200 leading-relaxed"
              >
                {lastError}
              </div>
            )}

            {/* Action Button Hierarchy */}
            <div className="mt-4 sm:mt-5 flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onStartScan}
                data-testid="start-analysis-btn"
                className="w-full min-h-[46px] sm:min-h-[50px] inline-flex items-center justify-center gap-2.5 px-6 py-3 rounded-xl text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#6366F1] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.3),0_16px_32px_-8px_rgba(59,130,246,0.55)] hover:brightness-110 active:scale-[0.99] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
              >
                <Sparkles className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Mulai Analisis Pasar AI</span>
                <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
              </button>

              {cachedScan && (
                <button
                  type="button"
                  onClick={onRestoreCachedScan}
                  data-testid="restore-cached-scan-btn"
                  className="w-full min-h-[40px] inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-2 rounded-xl text-xs font-medium text-slate-200 bg-white/[0.035] hover:bg-white/[0.08] hover:text-white border border-white/[0.1] active:scale-[0.99] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-white">
                    <History className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                    <span>Lihat Hasil Scan Terakhir (WIB)</span>
                  </span>
                  <span className="text-slate-300 tabular-nums inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    <span>
                      {savedWibLabel ? `${savedWibLabel} (${relativeLastScan})` : relativeLastScan} •{' '}
                      {cachedHorizonBadge}
                    </span>
                  </span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Compact Bottom 3-Layer Pipeline Strip (3-Column across all devices for 100dvh precision) */}
        <div className="mt-5 sm:mt-6 pt-4 sm:pt-5 border-t border-white/[0.08] grid grid-cols-3 gap-3 sm:gap-6 text-left">
          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-blue-500/15 border border-blue-400/30 text-[11px] sm:text-xs font-bold text-[#60A5FA] shrink-0">
              1
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F8FAFC]">
                <span className="sm:hidden">Discovery</span>
                <span className="hidden sm:inline">Auto-Discovery</span>
              </p>
              <p className="hidden sm:block text-xs text-slate-300 mt-0.5 leading-relaxed">
                400+ token aktif &amp; GOOGL.
              </p>
              <p className="sm:hidden text-[11px] text-slate-300 mt-0.5 leading-tight">
                400+ Token
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-blue-500/15 border border-blue-400/30 text-[11px] sm:text-xs font-bold text-[#60A5FA] shrink-0">
              2
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                6-Indikator
              </p>
              <p className="hidden sm:block text-xs text-slate-300 mt-0.5 leading-relaxed">
                RSI, EMA, MACD, BB, RVOL &amp; ATR.
              </p>
              <p className="sm:hidden text-[11px] text-slate-300 mt-0.5 leading-tight">
                Quant Lokal
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2.5">
            <span className="mt-0.5 inline-flex items-center justify-center w-5 h-5 sm:w-6 sm:h-6 rounded-lg bg-blue-500/15 border border-blue-400/30 text-[11px] sm:text-xs font-bold text-[#60A5FA] shrink-0">
              <Layers className="w-3 h-3 sm:w-3.5 sm:h-3.5" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-xs sm:text-sm font-semibold text-[#F8FAFC] truncate">
                1x Batch AI
              </p>
              <p className="hidden sm:block text-xs text-slate-300 mt-0.5 leading-relaxed">
                GOOGL + Top 10 hemat Free Tier.
              </p>
              <p className="sm:hidden text-[11px] text-slate-300 mt-0.5 leading-tight">
                Free Tier $0
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
