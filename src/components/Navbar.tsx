import { useEffect, useRef } from 'react';
import { RefreshCw, Search, X } from 'lucide-react';
import { ALLOWED_TIMEFRAMES } from '../data/assets';
import type { TimeframeHours } from '../types/market';
import { ProgramfLogo } from './ProgramfLogo';

interface NavbarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onSearchSubmit?: (q: string) => void;
  timeframeHours: TimeframeHours;
  onTimeframeChange: (tf: TimeframeHours) => void;
  isRefreshing: boolean;
  onRefresh: () => void;
  onBrandClick?: () => void;
  compact?: boolean;
}

export function Navbar({
  searchQuery,
  onSearchChange,
  onSearchSubmit,
  timeframeHours,
  onTimeframeChange,
  isRefreshing,
  onRefresh,
  onBrandClick,
  compact = false,
}: NavbarProps) {
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  // Cmd+K / Ctrl+K shortcut focuses the instant search bar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
      if (e.key === 'Escape' && document.activeElement === searchInputRef.current) {
        onSearchChange('');
        searchInputRef.current?.blur();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onSearchChange]);

  return (
    <div
      className={`md:sticky md:top-0 z-30 w-full px-4 sm:px-6 lg:px-8 ${
        compact ? 'pt-2 sm:pt-3.5 pb-0.5 sm:pb-1' : 'pt-4 sm:pt-5 pb-2'
      } bg-gradient-to-b from-[#0A0D12] via-[#0A0D12]/90 to-transparent`}
    >
      <header
        className={`mx-auto max-w-[1400px] bg-[#0A0D12]/70 backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.65)] rounded-2xl ${
          compact ? 'px-3 sm:px-5 py-2 sm:py-2.5' : 'px-4 sm:px-6 py-3.5'
        }`}
      >
        <div
          className={`flex flex-col md:flex-row md:items-center justify-between ${
            compact ? 'gap-1.5 sm:gap-2.5 md:gap-5' : 'gap-3.5 md:gap-6'
          }`}
        >
          {/* Left: Crisp programf logo + Audiowide pfPulse + unboxed by programf */}
          <div className="flex items-center justify-between md:justify-start gap-4 shrink-0">
            <button
              type="button"
              onClick={onBrandClick}
              aria-label="pfPulse — Kembali ke Standby Hub"
              className={`flex items-center gap-3 ${
                compact ? 'min-h-[38px] sm:min-h-[44px]' : 'min-h-[44px]'
              } min-w-0 text-left rounded-xl px-1 -ml-1 hover:opacity-95 transition-opacity focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 cursor-pointer`}
            >
              <ProgramfLogo size={compact ? 26 : 30} />
              <div className="flex items-baseline gap-2.5 min-w-0">
                <span className="font-audiowave text-base sm:text-[17px] leading-none text-[#F8FAFC] whitespace-nowrap">
                  pfPulse
                </span>
                <span className="text-xs sm:text-[13px] font-medium text-[#94A3B8] whitespace-nowrap">
                  by programf
                </span>
              </div>
            </button>

            {/* Mobile Refresh Button */}
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Perbarui data pasar dan analisis AI"
              className={`md:hidden inline-flex items-center justify-center ${
                compact ? 'w-9 h-9' : 'w-11 h-11'
              } rounded-xl bg-white/[0.04] border border-white/[0.08] text-[#CBD5E1] hover:text-white hover:bg-white/[0.08] disabled:opacity-50 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400`}
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Center: Instant & Unrestricted Token Search */}
          <div className="relative flex-1 md:max-w-md lg:max-w-lg">
            <label htmlFor="asset-search-input" className="sr-only">
              Cari aset Pluang atau ketik simbol token apapun
            </label>
            <Search
              className="w-4 h-4 text-[#94A3B8] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              ref={searchInputRef}
              id="asset-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && searchQuery.trim().length >= 2 && onSearchSubmit) {
                  e.preventDefault();
                  onSearchSubmit(searchQuery);
                }
              }}
              placeholder="Cari GOOGL atau token (HYPE, BTC)..."
              className={`w-full ${
                compact ? 'h-9 sm:h-11' : 'h-11'
              } pl-10 pr-10 sm:pr-14 rounded-xl bg-white/[0.03] border border-white/[0.08] text-xs sm:text-[15px] text-[#F8FAFC] placeholder:text-[#94A3B8]/80 focus:outline-none focus:bg-white/[0.05] focus:border-white/[0.22] transition-all duration-200`}
            />
            {searchQuery ? (
              <button
                type="button"
                onClick={() => onSearchChange('')}
                aria-label="Hapus pencarian"
                className="absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 inline-flex items-center justify-center text-[#94A3B8] hover:text-white hover:bg-white/[0.06] rounded-lg transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <kbd
                aria-hidden="true"
                className="hidden sm:inline-flex items-center gap-0.5 absolute right-3 top-1/2 -translate-y-1/2 px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-xs font-medium text-[#94A3B8] pointer-events-none"
              >
                ⌘K
              </kbd>
            )}
          </div>

          {/* Right: Glass Timeframe Segmented Control + Desktop Refresh */}
          <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
            <div
              role="group"
              aria-label="Pilih horizon waktu prediksi"
              className="grid grid-cols-5 md:inline-flex items-center gap-1 p-1 rounded-xl bg-white/[0.03] border border-white/[0.08] w-full md:w-auto md:h-11"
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
                    className={`${
                      compact ? 'min-h-[32px] sm:min-h-[38px]' : 'min-h-[40px]'
                    } md:min-h-[34px] md:h-full px-2.5 sm:px-3 rounded-lg text-xs sm:text-sm font-semibold tabular-nums transition-all duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                      selected
                        ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)]'
                        : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05]'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing}
              aria-label="Refresh Analisis"
              className="hidden md:inline-flex items-center gap-2 h-11 px-4 rounded-xl text-sm font-medium text-[#E2E8F0] bg-white/[0.035] border border-white/[0.09] hover:bg-white/[0.08] hover:text-white active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
            >
              <RefreshCw
                className={`w-4 h-4 ${isRefreshing ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              <span>{isRefreshing ? 'Memuat' : 'Refresh'}</span>
            </button>
          </div>
        </div>
      </header>
    </div>
  );
}
