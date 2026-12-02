import { AlertTriangle, ArrowRight, Clock, Globe } from 'lucide-react';
import type { AssetCategory, TimeframeHours } from '../types/market';
import type {
  AssetMarketSessionStatus,
  EntryPlanMode,
  EntryPlanState,
  ExecutionWindowSummary,
} from '../utils/executionWindow';

interface ExecutionWindowCardProps {
  symbol: string;
  category: AssetCategory;
  timeframeHours: TimeframeHours;
  entryPlan: EntryPlanState;
  windowSummary: ExecutionWindowSummary;
  marketSession: AssetMarketSessionStatus;
  onSelectPreset: (mode: Exclude<EntryPlanMode, 'custom'>) => void;
  onCustomTimeChange: (hhmmWib: string) => void;
}

const PRESETS: ReadonlyArray<{ mode: Exclude<EntryPlanMode, 'custom'>; label: string }> = [
  { mode: 'now', label: 'Sekarang' },
  { mode: 'plus15', label: '+15m' },
  { mode: 'plus30', label: '+30m' },
];

/**
 * Smart Entry & Target Exit Time Planner (WIB) — 0 API Quota Used.
 * Clean Minimalist Frosted Glass block inside HeroSpotlight with Karla tabular-nums,
 * interactive entry simulation, live countdown bar, and GOOGL vs 24/7 Crypto session awareness.
 */
export function ExecutionWindowCard({
  symbol,
  category,
  timeframeHours,
  entryPlan,
  windowSummary,
  marketSession,
  onSelectPreset,
  onCustomTimeChange,
}: ExecutionWindowCardProps) {
  const sessionToneClass =
    marketSession.tone === 'active'
      ? 'text-[#10B981]'
      : marketSession.tone === 'extended'
      ? 'text-[#60A5FA]'
      : 'text-[#F59E0B]';

  return (
    <div
      data-testid="execution-window"
      className="py-6 sm:py-7 border-b border-white/[0.07]"
    >
      {/* Header: Execution Window title + Market Timezone Status (Crypto 24/7 vs GOOGL US Session) */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 mb-5">
        <div className="flex items-center gap-2.5">
          <Clock className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
          <h2 className="text-base sm:text-[17px] font-semibold text-[#F8FAFC]">
            Execution Window
          </h2>
          <span className="text-[13px] text-[#94A3B8] tabular-nums">
            · {timeframeHours} Jam
          </span>
        </div>

        <div
          data-testid="market-session-status"
          className={`inline-flex items-center gap-1.5 text-[13px] font-semibold whitespace-nowrap ${sessionToneClass}`}
        >
          <Globe className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
          <span>{marketSession.badgeLabel}</span>
        </div>
      </div>

      {/* Main Split: Entry -> Target Exit Visual Schedule + Interactive Entry Simulator */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-stretch">
        {/* Left: High-Contrast Entry -> Target Jual Schedule */}
        <div className="xl:col-span-7 rounded-2xl bg-white/[0.025] border border-white/[0.07] p-4 sm:p-5 flex flex-col justify-between gap-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
            <div className="min-w-0">
              <p className="text-xs font-medium text-[#94A3B8]">Jam Entry (WIB)</p>
              <p
                data-testid="execution-entry-time"
                className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#F8FAFC] whitespace-nowrap"
              >
                {windowSummary.entryLabel}
              </p>
            </div>

            <div className="hidden sm:flex items-center justify-center text-[#64748B] shrink-0" aria-hidden="true">
              <ArrowRight className="w-5 h-5" />
            </div>

            <div className="min-w-0 sm:text-right pt-3 sm:pt-0 border-t sm:border-t-0 border-white/[0.07]">
              <p className="text-xs font-medium text-[#94A3B8]">Target Jual ideal (Take Profit)</p>
              <p
                data-testid="execution-exit-time"
                className="mt-1 text-lg sm:text-xl font-bold tabular-nums text-[#10B981] whitespace-nowrap"
              >
                {windowSummary.exitLabel}
              </p>
            </div>
          </div>

          {/* Live Countdown Timer (active when Entry mode === 'now') or Simulation Note */}
          {windowSummary.isLiveCountdown ? (
            <div className="pt-3.5 border-t border-white/[0.07]">
              <div className="flex items-baseline justify-between gap-3 mb-2">
                <span className="text-[13px] text-[#94A3B8]">
                  {windowSummary.isExpired ? 'Window Selesai' : 'Sisa Window'}
                </span>
                <span
                  data-testid="execution-countdown"
                  className="text-sm font-semibold tabular-nums text-[#F8FAFC]"
                >
                  {windowSummary.isExpired ? '00j 00m 00d' : windowSummary.countdownText}
                </span>
              </div>
              <div
                role="progressbar"
                aria-label={`Progres durasi window prediksi ${symbol}`}
                aria-valuenow={Math.round(windowSummary.progressPercent)}
                aria-valuemin={0}
                aria-valuemax={100}
                className="h-1.5 w-full rounded-full bg-white/[0.06] overflow-hidden"
              >
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] transition-all duration-500 ease-out"
                  style={{ width: `${Math.max(2, windowSummary.progressPercent)}%` }}
                />
              </div>
            </div>
          ) : (
            <div className="pt-3.5 border-t border-white/[0.07] flex items-center justify-between gap-3 text-[13px] text-[#94A3B8]">
              <span>Mode Simulasi Jadwal Entry</span>
              <span className="tabular-nums text-[#CBD5E1] font-medium">
                Durasi +{timeframeHours} Jam (WIB)
              </span>
            </div>
          )}
        </div>

        {/* Right: Minimalist Glass Entry Time Simulator (<input type="time"> + Quick Presets) */}
        <div className="xl:col-span-5 flex flex-col justify-between gap-3">
          <div>
            <label
              htmlFor="simulasi-jam-entry"
              className="block text-[13px] font-medium text-[#CBD5E1] mb-2"
            >
              Simulasi Jam Entry (WIB)
            </label>
            <input
              id="simulasi-jam-entry"
              data-testid="entry-time-input"
              type="time"
              value={windowSummary.entryTimeInputValue}
              onChange={(e) => {
                if (e.target.value) {
                  onCustomTimeChange(e.target.value);
                }
              }}
              className="w-full h-11 px-4 rounded-xl bg-white/[0.03] border border-white/[0.09] text-[15px] font-semibold tabular-nums text-[#F8FAFC] [color-scheme:dark] focus:outline-none focus:bg-white/[0.05] focus:border-white/[0.22] transition-colors cursor-pointer"
            />
          </div>

          <div
            role="group"
            aria-label="Preset cepat jam entry"
            className="grid grid-cols-3 gap-2"
          >
            {PRESETS.map((preset) => {
              const active = entryPlan.mode === preset.mode;
              return (
                <button
                  key={preset.mode}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onSelectPreset(preset.mode)}
                  className={`min-h-[42px] sm:min-h-[40px] px-3 py-2 rounded-xl text-[13px] sm:text-sm font-semibold tabular-nums transition-all whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                    active
                      ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.2)]'
                      : 'bg-white/[0.035] hover:bg-white/[0.08] border border-white/[0.08] text-[#CBD5E1] hover:text-[#F8FAFC]'
                  }`}
                >
                  {preset.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Subtle US Stock (GOOGL) Out-of-Hours Gap Caution Note */}
      {category === 'US_STOCK' && marketSession.exitWarning && (
        <div
          data-testid="us-market-warning"
          className="mt-4 flex items-start gap-2.5 rounded-xl bg-amber-500/[0.07] border border-amber-400/20 px-4 py-3 text-[13px] text-amber-100/90 leading-relaxed"
        >
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" aria-hidden="true" />
          <p>{marketSession.exitWarning}</p>
        </div>
      )}
    </div>
  );
}
