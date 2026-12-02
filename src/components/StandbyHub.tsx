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
      className="animate-panel-enter relative mx-auto my-auto w-full max-w-4xl pt-5 sm:pt-9 md:pt-8 pb-0.5 sm:pb-1"
    >
      {/* Dual Ambient Backlight Points (#3B82F6/15 & #6366F1/15) illuminating the geometric pattern behind the glass */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-6 left-4 sm:left-12 w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[#3B82F6]/15 blur-3xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-6 right-4 sm:right-12 w-56 h-56 sm:w-72 sm:h-72 rounded-full bg-[#6366F1]/15 blur-3xl -z-10"
      />

      {/* Asymmetric 2-Column 3D Showcase Glass Console */}
      <div className="relative overflow-visible bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_24px_48px_-15px_rgba(0,0,0,0.65)] rounded-3xl p-3.5 sm:p-6 md:p-7 lg:p-8">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-2.5 sm:gap-5 md:gap-7 items-center">
          {/* Left Column (5/12): 3D Mascot Stage with Pop-Out Beyond Top & Left Card Boundaries */}
          <div className="md:col-span-5 relative flex flex-col items-center justify-center overflow-visible">
            <div className="relative z-20 -mt-10 sm:-mt-16 md:-mt-16 lg:-mt-20 md:-ml-3 lg:-ml-5 flex flex-col items-center">
              <ProgramfMascot size="showcase" interactiveWindow />
            </div>

            {/* Subtle 3D Stage Caption Pill under Mascot Feet */}
            <div className="mt-0.5 sm:mt-2 inline-flex items-center gap-2 px-3 py-0.5 sm:py-1 rounded-full bg-white/[0.03] border border-white/[0.07] text-[11px] sm:text-xs font-medium text-slate-400">
              <Radar className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
              <span>400+ Spot Crypto &amp; GOOGL</span>
            </div>
          </div>

          {/* Right Column (7/12): Control Console & Brand Identity */}
          <div className="md:col-span-7 flex flex-col text-left">
            {/* Top Pill Badge Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.09] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]">
                <ProgramfLogo size={16} />
                <span className="text-xs font-semibold tracking-wide text-[#F8FAFC]">
                  by programf
                </span>
              </div>

              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.025] border border-white/[0.07] text-xs font-medium text-slate-300">
                <span
                  aria-hidden="true"
                  className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.65)]"
                />
                <span>Standby • 0 API Quota</span>
              </div>
            </div>

            {/* Main Title (H1 Audiowide with ice-blue gradient) */}
            <h1 className="mt-2 sm:mt-3.5 font-audiowave text-2xl sm:text-4xl md:text-[42px] leading-[1.1] tracking-[0.04em] bg-gradient-to-r from-white via-white to-blue-200 bg-clip-text text-transparent">
              pfPulse
            </h1>

            {/* Concise 2-Line Subtitle in Karla */}
            <p className="mt-1 sm:mt-2 text-xs sm:text-sm md:text-[15px] text-slate-400 leading-relaxed max-w-[52ch]">
              Pemindai kuantitatif real-time &amp; probabilitas AI untuk saham AS{' '}
              <span className="text-slate-200 font-semibold">GOOGL</span> dan ratusan aset{' '}
              <span className="text-slate-200 font-semibold">Spot Crypto Pluang</span>.
            </p>

            {/* Compact Configuration Panel: Horizon Selector Pill Bar */}
            <div className="mt-2.5 sm:mt-4 pt-2.5 sm:pt-3.5 border-t border-white/[0.07]">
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
                className="grid grid-cols-5 gap-1.5 bg-white/[0.03] border border-white/10 rounded-xl p-1"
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
                      className={`min-h-[38px] sm:min-h-[42px] py-1.5 sm:py-2 px-2 rounded-lg text-xs sm:text-sm font-semibold tabular-nums transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                        selected
                          ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.25),0_4px_14px_-2px_rgba(59,130,246,0.45)]'
                          : 'text-slate-400 hover:text-[#F8FAFC] hover:bg-white/[0.05]'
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
                className="mt-4 rounded-xl bg-[#F43F5E]/[0.08] border border-[#F43F5E]/25 px-4 py-3 text-xs sm:text-sm text-rose-200 leading-relaxed"
              >
                {lastError}
              </div>
            )}

            {/* Action Button Hierarchy */}
            <div className="mt-3.5 sm:mt-4 flex flex-col gap-2">
              <button
                type="button"
                onClick={onStartScan}
                data-testid="start-analysis-btn"
                className="w-full min-h-[44px] sm:min-h-[48px] inline-flex items-center justify-center gap-2.5 px-6 py-2.5 rounded-xl text-sm sm:text-base font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#6366F1] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.26),0_12px_28px_-8px_rgba(59,130,246,0.45)] hover:brightness-110 active:scale-[0.99] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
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
                  className="w-full min-h-[38px] inline-flex flex-wrap items-center justify-center gap-x-2.5 gap-y-1 px-4 py-1.5 rounded-xl text-xs font-medium text-slate-300 bg-white/[0.025] hover:bg-white/[0.06] hover:text-white border border-white/[0.08] active:scale-[0.99] transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
                >
                  <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                    <History className="w-3.5 h-3.5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                    <span>Lihat Hasil Scan Terakhir (WIB)</span>
                  </span>
                  <span className="text-slate-400 tabular-nums inline-flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-500 shrink-0" aria-hidden="true" />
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
        <div className="mt-4 sm:mt-5 pt-3.5 sm:pt-4 border-t border-white/[0.07] grid grid-cols-3 gap-2.5 sm:gap-6 text-left">
          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-blue-500/10 border border-blue-400/20 text-[10px] sm:text-[11px] font-bold text-[#60A5FA] shrink-0">
              1
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-[13px] font-semibold text-[#F8FAFC]">
                <span className="sm:hidden">Discovery</span>
                <span className="hidden sm:inline">Auto-Discovery</span>
              </p>
              <p className="hidden sm:block text-xs text-slate-400 mt-0.5 leading-relaxed">
                400+ token aktif &amp; GOOGL.
              </p>
              <p className="sm:hidden text-[10px] text-slate-400 mt-0.5 leading-tight">
                400+ Token
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-blue-500/10 border border-blue-400/20 text-[10px] sm:text-[11px] font-bold text-[#60A5FA] shrink-0">
              2
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-[13px] font-semibold text-[#F8FAFC] truncate">
                6-Indikator
              </p>
              <p className="hidden sm:block text-xs text-slate-400 mt-0.5 leading-relaxed">
                RSI, EMA, MACD, BB, RVOL &amp; ATR.
              </p>
              <p className="sm:hidden text-[10px] text-slate-400 mt-0.5 leading-tight">
                Quant Lokal
              </p>
            </div>
          </div>

          <div className="flex items-start gap-2">
            <span className="mt-0.5 inline-flex items-center justify-center w-4 h-4 sm:w-5 sm:h-5 rounded-md bg-blue-500/10 border border-blue-400/20 text-[10px] sm:text-[11px] font-bold text-[#60A5FA] shrink-0">
              <Layers className="w-2.5 h-2.5 sm:w-3 sm:h-3" aria-hidden="true" />
            </span>
            <div className="min-w-0">
              <p className="text-[11px] sm:text-[13px] font-semibold text-[#F8FAFC] truncate">
                1x Batch AI
              </p>
              <p className="hidden sm:block text-xs text-slate-400 mt-0.5 leading-relaxed">
                GOOGL + Top 10 hemat Free Tier.
              </p>
              <p className="sm:hidden text-[10px] text-slate-400 mt-0.5 leading-tight">
                Free Tier $0
              </p>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
