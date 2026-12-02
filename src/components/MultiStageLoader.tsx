import { Check, Loader2, X } from 'lucide-react';
import type { ScanProgressInfo, ScanStage } from '../services/marketDiscovery';
import type { TimeframeHours } from '../types/market';

interface MultiStageLoaderProps {
  progress: ScanProgressInfo;
  timeframeHours: TimeframeHours;
  onCancel: () => void;
}

interface StageDefinition {
  id: ScanStage;
  title: string;
  getDescription: (progress: ScanProgressInfo) => string;
}

const STAGES: readonly StageDefinition[] = [
  {
    id: 1,
    title: 'Auto-Discovery Pasar',
    getDescription: (progress) =>
      progress.discoveredCount
        ? `Ditemukan ${progress.discoveredCount.toLocaleString('id-ID')} aset pasar aktif (Spot Crypto & saham GOOGL).`
        : 'Memindai 400+ pasangan Spot Crypto & data saham GOOGL secara live...',
  },
  {
    id: 2,
    title: 'Kalkulasi Kuantitatif',
    getDescription: (progress) =>
      progress.candidateCount
        ? `Menghitung RSI (14), EMA 9/21/50/200, MACD, RVOL pada ${progress.candidateCount} kandidat & menyaring Top 10...`
        : 'Menghitung RSI (14), EMA 9/21/50/200, MACD, RVOL & menyaring Top 10...',
  },
  {
    id: 3,
    title: 'Sintesis Pakar AI',
    getDescription: () =>
      'Menyusun proyeksi target, probabilitas terukur & level Support/Resistance via Gemini...',
  },
] as const;

export function MultiStageLoader({
  progress,
  timeframeHours,
  onCancel,
}: MultiStageLoaderProps) {
  const progressPercent = progress.stage === 1 ? 28 : progress.stage === 2 ? 64 : 92;

  return (
    <section
      aria-live="polite"
      aria-busy="true"
      aria-label="Proses analisis pasar multi-tahap"
      data-testid="multistage-loader"
      className="animate-panel-enter space-y-6 sm:space-y-8"
    >
      {/* Top Interactive Progress Stepper Card */}
      <div className="bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.6)] rounded-3xl p-6 sm:p-8">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-white/[0.07]">
          <div>
            <div className="flex items-center gap-2.5">
              <span className="text-xs sm:text-sm font-semibold tabular-nums text-[#60A5FA]">
                Stage {progress.stage}/3
              </span>
              <span aria-hidden="true" className="text-[#64748B]">·</span>
              <span className="text-xs sm:text-sm text-[#94A3B8] tabular-nums">
                Horizon {timeframeHours} Jam
              </span>
            </div>
            <h2 className="mt-1.5 text-lg sm:text-xl font-semibold text-[#F8FAFC] tracking-tight">
              {STAGES[progress.stage - 1].title}
            </h2>
          </div>

          <button
            type="button"
            onClick={onCancel}
            data-testid="cancel-scan-btn"
            className="self-start sm:self-center inline-flex items-center gap-2 min-h-[44px] px-4 py-2 rounded-xl text-sm font-medium text-[#F8FAFC] bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.1] active:scale-[0.98] transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <X className="w-4 h-4 text-[#94A3B8]" aria-hidden="true" />
            <span>Batalkan</span>
          </button>
        </div>

        {/* Continuous frosted progress bar */}
        <div className="mt-6 h-2 w-full rounded-full bg-white/[0.06] overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] transition-all duration-500 ease-out"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* 3-Stage Stepper Grid */}
        <ol className="mt-6 grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
          {STAGES.map((step) => {
            const isDone = progress.stage > step.id;
            const isActive = progress.stage === step.id;

            return (
              <li
                key={step.id}
                className={`rounded-2xl border p-5 transition-all duration-200 ${
                  isActive
                    ? 'bg-white/[0.05] border-white/[0.16]'
                    : isDone
                    ? 'bg-white/[0.025] border-white/[0.09]'
                    : 'bg-white/[0.015] border-white/[0.05] opacity-75'
                }`}
              >
                <div className="flex items-center gap-3">
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold tabular-nums ${
                      isDone
                        ? 'bg-[#10B981]/20 text-[#10B981] border border-[#10B981]/30'
                        : isActive
                        ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white'
                        : 'bg-white/[0.05] text-[#94A3B8] border border-white/[0.08]'
                    }`}
                  >
                    {isDone ? (
                      <Check className="w-4 h-4" aria-hidden="true" />
                    ) : isActive ? (
                      <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                    ) : (
                      step.id
                    )}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-medium text-[#94A3B8] tabular-nums">
                      Stage {step.id}/3
                    </p>
                    <p className="text-[15px] font-semibold text-[#F8FAFC] truncate">
                      {step.title}
                    </p>
                  </div>
                </div>
                <p className="mt-3 text-sm text-[#CBD5E1] leading-[1.6]">
                  {step.getDescription(progress)}
                </p>
              </li>
            );
          })}
        </ol>
      </div>

      {/* Matching Glass Shimmer Skeleton (65/35 Desktop Split) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start" aria-hidden="true">
        {/* Hero Card Skeleton (8/12) */}
        <div className="lg:col-span-8 bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.6)] rounded-3xl p-6 sm:p-8 space-y-7">
          <div className="flex items-center justify-between gap-4 pb-6 border-b border-white/[0.07]">
            <div className="flex items-center gap-4">
              <div className="w-12 h-12 rounded-full bg-white/[0.06] animate-pulse" />
              <div className="space-y-2.5">
                <div className="h-6 w-40 rounded-lg bg-white/[0.07] animate-pulse" />
                <div className="h-4 w-60 rounded-md bg-white/[0.04] animate-pulse" />
              </div>
            </div>
            <div className="h-10 w-32 rounded-xl bg-white/[0.05] animate-pulse" />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 pb-6 border-b border-white/[0.07]">
            <div className="sm:col-span-7 space-y-3">
              <div className="h-14 w-48 rounded-2xl bg-white/[0.07] animate-pulse" />
              <div className="h-4 w-56 rounded-md bg-white/[0.04] animate-pulse" />
            </div>
            <div className="sm:col-span-5 sm:flex sm:flex-col sm:items-end space-y-2.5">
              <div className="h-4 w-24 rounded-md bg-white/[0.04] animate-pulse" />
              <div className="h-8 w-36 rounded-lg bg-white/[0.07] animate-pulse" />
              <div className="h-4 w-44 rounded-md bg-white/[0.04] animate-pulse" />
            </div>
          </div>

          <div className="space-y-3 pb-6 border-b border-white/[0.07]">
            <div className="flex justify-between">
              <div className="h-4 w-36 rounded-md bg-white/[0.06] animate-pulse" />
              <div className="h-4 w-28 rounded-md bg-white/[0.04] animate-pulse" />
            </div>
            <div className="h-2.5 w-full rounded-full bg-white/[0.06] animate-pulse" />
          </div>

          <div className="h-48 w-full rounded-2xl bg-white/[0.025] border border-white/[0.05] animate-pulse" />
        </div>

        {/* Watchlist Skeleton (4/12) */}
        <div className="lg:col-span-4 bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.6)] rounded-3xl p-5 sm:p-6 space-y-4">
          <div className="h-11 w-full rounded-2xl bg-white/[0.04] animate-pulse" />
          <div className="h-11 w-full rounded-2xl bg-white/[0.04] animate-pulse" />
          <div className="space-y-2.5 pt-1">
            {[0, 1, 2, 3, 4, 5].map((idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-3 px-3.5 py-3.5 rounded-2xl bg-white/[0.025] border border-white/[0.05]"
              >
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-full bg-white/[0.06] animate-pulse" />
                  <div className="space-y-2">
                    <div className="h-4 w-16 rounded bg-white/[0.06] animate-pulse" />
                    <div className="h-3 w-24 rounded bg-white/[0.04] animate-pulse" />
                  </div>
                </div>
                <div className="space-y-2 text-right">
                  <div className="h-4 w-16 rounded bg-white/[0.06] animate-pulse ml-auto" />
                  <div className="h-3 w-12 rounded bg-white/[0.04] animate-pulse ml-auto" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
