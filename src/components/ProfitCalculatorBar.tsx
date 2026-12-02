import { Calculator } from 'lucide-react';
import {
  PROFIT_PRESET_AMOUNTS,
  calculateProfitSimulation,
  formatIdrNominal,
  formatSignedIdrNominal,
  parseIdrCapitalInput,
} from '../utils/profitSimulator';
import type { TimeframeHours } from '../types/market';

interface ProfitCalculatorBarProps {
  symbol: string;
  predictedChangePercent: number;
  timeframeHours: TimeframeHours;
  capitalIdr: number;
  onCapitalChange: (nextCapitalIdr: number) => void;
}

/**
 * Compact Frosted Glass IDR Profit Simulation Bar (0 API Quota Used):
 * 44px Rupiah input, ergonomic >=38px preset chips, and untruncated output figures.
 */
export function ProfitCalculatorBar({
  symbol,
  predictedChangePercent,
  timeframeHours,
  capitalIdr,
  onCapitalChange,
}: ProfitCalculatorBarProps) {
  const result = calculateProfitSimulation(capitalIdr, predictedChangePercent);
  const formattedInput = capitalIdr > 0 ? capitalIdr.toLocaleString('id-ID') : '';

  const profitColorClass = result.isNeutral
    ? 'text-[#CBD5E1]'
    : result.isProfit
    ? 'text-[#10B981]'
    : 'text-[#F43F5E]';

  return (
    <div
      data-testid="profit-calculator"
      className="mt-7 pt-7 border-t border-white/[0.07]"
    >
      <div className="flex flex-col sm:flex-row sm:items-baseline justify-between gap-2 mb-5">
        <div className="flex items-center gap-2.5">
          <Calculator className="w-4 h-4 text-[#60A5FA] shrink-0" aria-hidden="true" />
          <h3 className="text-base sm:text-[17px] font-semibold text-[#F8FAFC]">
            Simulasi Profit Pluang (IDR)
          </h3>
        </div>
        <span className="text-[13px] text-[#94A3B8] tabular-nums">
          Skenario target {symbol} ({timeframeHours} Jam)
        </span>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 lg:gap-6 items-stretch">
        {/* Left: 44px Rupiah Capital Input + Ergonomic 40-44px Preset Chips */}
        <div className="lg:col-span-6 flex flex-col justify-between gap-3.5">
          <div>
            <label
              htmlFor="pluang-capital-idr"
              className="block text-[13px] font-medium text-[#CBD5E1] mb-2"
            >
              Nominal Modal (Rupiah)
            </label>
            <div className="relative">
              <span
                aria-hidden="true"
                className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-sm font-semibold text-[#94A3B8]"
              >
                Rp
              </span>
              <input
                id="pluang-capital-idr"
                type="text"
                inputMode="numeric"
                value={formattedInput}
                onChange={(e) => onCapitalChange(parseIdrCapitalInput(e.target.value))}
                placeholder="1.000.000"
                className="w-full h-11 pl-11 pr-4 rounded-xl bg-white/[0.03] border border-white/[0.09] text-[15px] font-semibold tabular-nums text-[#F8FAFC] placeholder:text-[#94A3B8]/70 focus:outline-none focus:bg-white/[0.05] focus:border-white/[0.22] transition-colors"
              />
            </div>
          </div>

          <div
            role="group"
            aria-label="Nominal cepat modal Rupiah"
            className="grid grid-cols-4 gap-2"
          >
            {PROFIT_PRESET_AMOUNTS.map((preset) => {
              const active = capitalIdr === preset.amountIdr;
              return (
                <button
                  key={preset.label}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onCapitalChange(preset.amountIdr)}
                  className={`min-h-[42px] sm:min-h-[40px] px-3 py-2 rounded-xl text-[13px] sm:text-sm font-semibold tabular-nums transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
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

        {/* Right: Vertically Stacked Financial Ledger Rows (Never overflows even for Rp 100.000.000+) */}
        <div className="lg:col-span-6 rounded-2xl bg-white/[0.025] border border-white/[0.07] p-5 flex flex-col justify-center divide-y divide-white/[0.07]">
          <div className="flex items-baseline justify-between gap-4 pb-3.5">
            <p className="text-[13px] sm:text-sm text-[#94A3B8] shrink-0">Estimasi Nilai Akhir</p>
            <p
              data-testid="profit-final-value"
              className="text-lg sm:text-xl font-bold tabular-nums text-[#F8FAFC] whitespace-nowrap text-right"
            >
              {formatIdrNominal(result.finalValueIdr)}
            </p>
          </div>
          <div className="flex items-baseline justify-between gap-4 pt-3.5">
            <p className="text-[13px] sm:text-sm text-[#94A3B8] shrink-0">Potensi Profit/Loss</p>
            <p
              data-testid="profit-net-value"
              className={`text-lg sm:text-xl font-bold tabular-nums whitespace-nowrap text-right ${profitColorClass}`}
            >
              {formatSignedIdrNominal(result.netProfitIdr)}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
