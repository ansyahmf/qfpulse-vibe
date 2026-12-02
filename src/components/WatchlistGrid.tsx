import { Layers, Pin, Radar, RotateCcw, Search } from 'lucide-react';
import type {
  AssetFilterTab,
  DiscoveredAsset,
  ExpertPrediction,
  ScreenerAsset,
  TimeframeHours,
} from '../types/market';
import {
  formatIdrPrice,
  formatSignedPercent,
  formatUsdPrice,
} from '../utils/marketMath';
import { AssetLogo } from './AssetLogo';

interface WatchlistGridProps {
  assets: ScreenerAsset[];
  selectedSymbol: string;
  timeframeHours: TimeframeHours;
  usdIdrRate: number;
  activeTab: AssetFilterTab;
  onTabChange: (tab: AssetFilterTab) => void;
  counts: {
    all: number;
    stock: number;
    crypto: number;
  };
  totalDiscovered: number;
  isScanningMarket: boolean;
  searchQuery: string;
  poolMatches: DiscoveredAsset[];
  isSearchingToken: boolean;
  tokenSearchError: string | null;
  getPredictionForAsset: (asset: ScreenerAsset) => ExpertPrediction;
  onSelectAsset: (symbol: string) => void;
  onAnalyzeOnDemandToken: (symbol: string) => void;
  onResetFilters: () => void;
  watchlistTargetLabel: string;
  isBatchLoading: boolean;
  onRunBatch: () => void;
}

const TABS: Array<{ id: AssetFilterTab; label: string; countKey: 'all' | 'stock' | 'crypto' }> = [
  { id: 'ALL', label: 'Semua', countKey: 'all' },
  { id: 'US_STOCK', label: 'US Stock', countKey: 'stock' },
  { id: 'CRYPTO', label: 'Crypto', countKey: 'crypto' },
];

export function WatchlistGrid({
  assets,
  selectedSymbol,
  timeframeHours,
  usdIdrRate,
  activeTab,
  onTabChange,
  counts,
  totalDiscovered,
  isScanningMarket,
  searchQuery,
  poolMatches,
  isSearchingToken,
  tokenSearchError,
  getPredictionForAsset,
  onSelectAsset,
  onAnalyzeOnDemandToken,
  onResetFilters,
  watchlistTargetLabel,
  isBatchLoading,
  onRunBatch,
}: WatchlistGridProps) {
  const normalizedSymbolQuery = searchQuery
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '');

  const isAlreadyInVisible = assets.some((a) => a.symbol === normalizedSymbolQuery);
  const canRunDirectLookup =
    normalizedSymbolQuery.length >= 2 &&
    normalizedSymbolQuery.length <= 15 &&
    !isAlreadyInVisible;

  return (
    <aside
      aria-label="Panel dynamic screener watchlist Pluang"
      className="bg-white/[0.03] backdrop-blur-2xl border border-white/[0.08] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.09),0_20px_40px_-15px_rgba(0,0,0,0.6)] rounded-3xl p-5 sm:p-6 flex flex-col gap-5"
    >
      {/* Live Dynamic Scan Scope Indicator (>=12px WCAG AA contrast) */}
      <div
        className="rounded-2xl bg-white/[0.025] border border-white/[0.07] px-4 py-3 flex items-center gap-3"
        data-testid="scan-scope-status"
      >
        <Radar
          className={`w-4 h-4 text-[#60A5FA] shrink-0 ${isScanningMarket ? 'animate-spin' : ''}`}
          aria-hidden="true"
        />
        <p className="text-xs sm:text-[13px] leading-snug text-[#CBD5E1]">
          {isScanningMarket ? (
            <span>Memindai seluruh pasar Spot Crypto &amp; GOOGL secara dinamis...</span>
          ) : (
            <>
              Memindai{' '}
              <span className="tabular-nums font-semibold text-[#F8FAFC]">
                {totalDiscovered.toLocaleString('id-ID')}
              </span>{' '}
              aset pasar <span aria-hidden="true">→</span>{' '}
              <span className="text-[#F8FAFC] font-medium">GOOGL + Top 10</span>
            </>
          )}
        </p>
      </div>

      {/* Header row + 1-Call Batch Expert AI CTA (40px target) */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-baseline gap-2.5 min-w-0">
          <h2 className="text-base sm:text-lg font-semibold tracking-tight text-[#F8FAFC] whitespace-nowrap">
            Top Screener
          </h2>
          <span className="text-xs sm:text-sm font-medium tabular-nums text-[#94A3B8]">
            {assets.length}
          </span>
        </div>

        <button
          type="button"
          onClick={onRunBatch}
          disabled={isBatchLoading || isScanningMarket}
          aria-label="Analisis AI Batch GOOGL dan Top 10"
          className="inline-flex items-center gap-2 min-h-[42px] px-3.5 py-2 rounded-xl text-[13px] font-medium text-[#F8FAFC] bg-white/[0.04] border border-white/[0.09] hover:bg-white/[0.09] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
        >
          <Layers
            className={`w-4 h-4 text-[#94A3B8] ${isBatchLoading ? 'animate-pulse' : ''}`}
            aria-hidden="true"
          />
          <span>{isBatchLoading ? 'Menganalisis...' : 'Analisis AI Batch'}</span>
        </button>
      </div>

      {/* Category Segmented Tabs (>=40px touch height) */}
      <div
        role="tablist"
        aria-label="Kategori aset screener"
        className="grid grid-cols-3 gap-1.5 p-1.5 rounded-2xl bg-white/[0.03] border border-white/[0.07]"
      >
        {TABS.map((tab) => {
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => onTabChange(tab.id)}
              className={`min-h-[40px] px-2.5 py-2 rounded-xl text-[13px] font-semibold transition-all duration-200 whitespace-nowrap cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                active
                  ? 'bg-gradient-to-r from-[#3B82F6] to-[#6366F1] text-white shadow-[inset_0_1px_0_0_rgba(255,255,255,0.22)]'
                  : 'text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.05]'
              }`}
            >
              <span>{tab.label}</span>
              <span
                className={`ml-1.5 tabular-nums text-xs ${
                  active ? 'text-blue-100' : 'text-[#94A3B8]'
                }`}
              >
                {counts[tab.countKey]}
              </span>
            </button>
          );
        })}
      </div>

      {/* Pluang Whitelist On-Demand Token Search Option */}
      {canRunDirectLookup && (
        <div
          className="rounded-2xl bg-white/[0.035] border border-white/[0.1] p-4 space-y-3"
          data-testid="ondemand-search-card"
        >
          <div>
            <p className="text-sm font-semibold text-[#F8FAFC]">
              Pencarian Koin Aktif Pluang Spot
            </p>
            <p className="text-xs text-[#94A3B8] mt-1 leading-relaxed">
              Hanya memindai koin yang terdaftar aktif di Pluang Spot (otomatis memblokir koin delisted).
            </p>
          </div>

          <button
            type="button"
            disabled={isSearchingToken}
            onClick={() => onAnalyzeOnDemandToken(normalizedSymbolQuery)}
            className="w-full min-h-[44px] inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#6366F1] hover:brightness-110 active:scale-[0.99] disabled:opacity-60 transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400"
          >
            <Search className="w-4 h-4" aria-hidden="true" />
            <span>
              {isSearchingToken
                ? `Menganalisis ${normalizedSymbolQuery}...`
                : `Analisis Langsung ${normalizedSymbolQuery}`}
            </span>
          </button>

          {poolMatches.length > 0 && (
            <div className="pt-3 border-t border-white/[0.07] space-y-2">
              <p className="text-xs font-medium text-[#94A3B8]">
                Ditemukan di Whitelist Pluang Live
              </p>
              {poolMatches.slice(0, 3).map((match) => (
                <button
                  key={match.symbol}
                  type="button"
                  disabled={isSearchingToken}
                  onClick={() => onAnalyzeOnDemandToken(match.symbol)}
                  className="w-full min-h-[52px] flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl bg-white/[0.025] hover:bg-white/[0.06] border border-white/[0.06] text-left transition-colors cursor-pointer"
                >
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <AssetLogo symbol={match.symbol} imageUrl={match.imageUrl} size="sm" />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#F8FAFC] truncate">
                        {match.symbol}
                      </p>
                      <p className="text-xs text-[#94A3B8] truncate">{match.name}</p>
                    </div>
                  </div>
                  <span className="text-xs sm:text-sm font-medium tabular-nums text-[#E2E8F0] shrink-0">
                    {formatUsdPrice(match.priceUsd)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {tokenSearchError && (
            <p role="alert" className="text-xs sm:text-[13px] text-rose-300 leading-relaxed">
              {tokenSearchError}
            </p>
          )}
        </div>
      )}

      {/* Watchlist Rows: GOOGL (Pinned) + Top 10 Ranked Crypto */}
      {assets.length === 0 ? (
        !canRunDirectLookup && (
          <div className="py-12 px-5 text-center rounded-2xl bg-white/[0.025] border border-white/[0.06]">
            <p className="text-base font-semibold text-[#F8FAFC]">Belum ada hasil di kategori ini</p>
            <p className="text-sm text-[#94A3B8] mt-1.5 leading-relaxed">
              Ketik simbol koin aktif Pluang (misal CLOUD, FIGHT, GNS, VIRTUAL) atau tampilkan semua aset.
            </p>
            <button
              type="button"
              onClick={onResetFilters}
              className="mt-5 min-h-[42px] inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold text-white bg-gradient-to-r from-[#3B82F6] to-[#6366F1] hover:brightness-110 transition-all cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reset Filter</span>
            </button>
          </div>
        )
      ) : (
        <div
          className="flex flex-col gap-2.5 lg:max-h-[min(680px,calc(100vh-310px))] lg:overflow-y-auto lg:pr-1"
          data-testid="watchlist-grid"
        >
          {assets.map((asset) => {
            const pred = getPredictionForAsset(asset);
            const isSelected = asset.symbol === selectedSymbol;
            const isBullish = pred.direction === 'BULLISH';
            const isBearish = pred.direction === 'BEARISH';
            const isHighUpside = pred.predictedChangePercent >= 5.0 || Boolean(pred.isHighUpside);
            const isBreakoutAlert = Boolean(pred.isBreakoutAlert || asset.indicators.isBreakoutAlert);
            const showFallbackMomentum =
              asset.category === 'CRYPTO' && !isHighUpside && Boolean(asset.isFallbackMomentum);

            return (
              <button
                key={asset.symbol}
                type="button"
                onClick={() => onSelectAsset(asset.symbol)}
                aria-pressed={isSelected}
                aria-label={`Pilih ${asset.symbol} ${asset.name}, harga ${formatUsdPrice(
                  asset.priceUsd
                )}, prediksi ${formatSignedPercent(
                  pred.predictedChangePercent
                )} dalam ${timeframeHours} jam, probabilitas ${pred.probabilityPercent}%, ${watchlistTargetLabel}`}
                className={`w-full text-left flex flex-col gap-2.5 px-3.5 py-3.5 rounded-2xl border transition-all duration-200 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-400 ${
                  isSelected
                    ? 'bg-white/[0.07] border-white/[0.18] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]'
                    : 'bg-white/[0.025] hover:bg-white/[0.055] border-white/[0.06]'
                }`}
              >
                <div className="w-full flex items-center justify-between gap-3">
                  {/* Left: Rank/Pin + Dynamic Asset Logo + Ticker & Name */}
                  <div className="flex items-center gap-3 flex-1 min-w-0">
                    <div className="w-6 text-center shrink-0">
                      {asset.isPinned ? (
                        <Pin className="w-3.5 h-3.5 text-[#60A5FA] mx-auto" aria-hidden="true" />
                      ) : asset.isOnDemand ? (
                        <span className="text-xs font-semibold text-[#60A5FA]">★</span>
                      ) : (
                        <span className="text-xs font-medium tabular-nums text-[#94A3B8]">
                          #{asset.rank}
                        </span>
                      )}
                    </div>

                    <AssetLogo symbol={asset.symbol} imageUrl={asset.imageUrl} size="sm" />

                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="text-sm font-bold text-[#F8FAFC] tracking-tight truncate">
                          {asset.symbol}
                        </span>
                        {pred.source === 'gemini' && (
                          <span className="text-xs font-medium text-[#94A3B8] shrink-0">
                            · AI
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[#94A3B8] truncate mt-0.5">
                        {asset.name}
                      </p>
                    </div>
                  </div>

                  {/* Middle: Current Price USD & IDR (never truncated, >=12px readable) */}
                  <div className="text-right shrink-0 pl-1">
                    <p className="text-[13px] sm:text-sm font-semibold tabular-nums text-[#F8FAFC] whitespace-nowrap">
                      {formatUsdPrice(asset.priceUsd)}
                    </p>
                    <p className="text-xs tabular-nums text-[#94A3B8] whitespace-nowrap mt-0.5">
                      {formatIdrPrice(asset.priceUsd, usdIdrRate)}
                    </p>
                  </div>

                  {/* Right: Prediction % / hours + Probability */}
                  <div className="text-right shrink-0 min-w-[82px] pl-2.5 border-l border-white/[0.07]">
                    {isBatchLoading ? (
                      <div className="h-4 w-14 ml-auto rounded bg-white/[0.06] animate-pulse" />
                    ) : (
                      <p
                        className={`text-[13px] sm:text-sm font-bold tabular-nums whitespace-nowrap ${
                          isBullish
                            ? 'text-[#10B981]'
                            : isBearish
                            ? 'text-[#F43F5E]'
                            : 'text-[#60A5FA]'
                        }`}
                      >
                        {formatSignedPercent(pred.predictedChangePercent)}
                        <span className="text-xs font-normal text-[#94A3B8] ml-0.5">
                          /{timeframeHours === 0.5 ? '30M' : `${timeframeHours}J`}
                        </span>
                      </p>
                    )}
                    <p className="text-xs tabular-nums text-[#CBD5E1] mt-0.5 whitespace-nowrap">
                      {pred.probabilityPercent}% prob.
                    </p>
                  </div>
                </div>

                {/* High-Upside (+5%+) / Breakout Alert / Fallback Momentum Badge + WIB Target Exit Time Summary */}
                <div className="w-full pt-2 border-t border-white/[0.05] flex flex-wrap items-center justify-between gap-2 text-[11px] sm:text-xs">
                  <div className="flex flex-wrap items-center gap-1.5 min-w-0">
                    {isHighUpside ? (
                      <span
                        data-testid={`badge-high-upside-${asset.symbol}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-emerald-200 bg-emerald-500/15 border border-emerald-400/30 shadow-[0_0_12px_-3px_rgba(16,185,129,0.35)] whitespace-nowrap"
                      >
                        🔥 High Upside (+5%+)
                      </span>
                    ) : isBreakoutAlert ? (
                      <span
                        data-testid={`badge-breakout-${asset.symbol}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-blue-200 bg-blue-500/15 border border-blue-400/30 shadow-[0_0_12px_-3px_rgba(59,130,246,0.35)] whitespace-nowrap"
                      >
                        ⚡ Breakout Alert
                      </span>
                    ) : showFallbackMomentum ? (
                      <span
                        data-testid={`badge-fallback-momentum-${asset.symbol}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium text-[#CBD5E1] bg-white/[0.04] border border-white/[0.09] whitespace-nowrap"
                      >
                        Top Momentum Tersedia
                      </span>
                    ) : (
                      <span className="text-[#94A3B8] truncate">
                        {asset.category === 'US_STOCK' ? 'US Stock · NASDAQ' : 'Pluang Spot Crypto'}
                      </span>
                    )}

                    {isHighUpside && isBreakoutAlert && (
                      <span
                        data-testid={`badge-breakout-${asset.symbol}`}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold text-blue-200 bg-blue-500/15 border border-blue-400/30 whitespace-nowrap"
                      >
                        ⚡ Breakout Alert
                      </span>
                    )}
                  </div>

                  <span
                    data-testid="watchlist-target-time"
                    className="tabular-nums font-medium text-[#CBD5E1] whitespace-nowrap shrink-0 ml-auto"
                  >
                    {watchlistTargetLabel}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </aside>
  );
}
