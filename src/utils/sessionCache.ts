import type {
  DiscoveredAsset,
  ExpertPrediction,
  MarketDataSource,
  ScreenerAsset,
  TimeframeHours,
} from '../types/market';

export const LAST_SCAN_STORAGE_KEY = 'pluangpulse_last_scan_v1';

export interface CachedScanSnapshot {
  savedAt: string;
  timeframeHours: TimeframeHours;
  usdIdrRate: number;
  marketStatus: MarketDataSource;
  totalDiscovered: number;
  selectedSymbol: string;
  screenerAssets: ScreenerAsset[];
  customAsset: ScreenerAsset | null;
  cryptoPool: DiscoveredAsset[];
  predictionsMap: Record<string, ExpertPrediction>;
}

export function loadLastScanSnapshot(): CachedScanSnapshot | null {
  try {
    const raw = window.localStorage.getItem(LAST_SCAN_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CachedScanSnapshot>;
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      typeof parsed.savedAt !== 'string' ||
      !Array.isArray(parsed.screenerAssets) ||
      parsed.screenerAssets.length === 0
    ) {
      return null;
    }
    return {
      savedAt: parsed.savedAt,
      timeframeHours: parsed.timeframeHours ?? 4,
      usdIdrRate: typeof parsed.usdIdrRate === 'number' ? parsed.usdIdrRate : 16400,
      marketStatus: parsed.marketStatus ?? 'live',
      totalDiscovered: typeof parsed.totalDiscovered === 'number' ? parsed.totalDiscovered : parsed.screenerAssets.length,
      selectedSymbol: typeof parsed.selectedSymbol === 'string' ? parsed.selectedSymbol : 'GOOGL',
      screenerAssets: parsed.screenerAssets,
      customAsset: parsed.customAsset ?? null,
      cryptoPool: Array.isArray(parsed.cryptoPool) ? parsed.cryptoPool : [],
      predictionsMap: parsed.predictionsMap && typeof parsed.predictionsMap === 'object' ? parsed.predictionsMap : {},
    };
  } catch {
    return null;
  }
}

export function saveLastScanSnapshot(snapshot: CachedScanSnapshot): void {
  try {
    // Store compact cryptoPool metadata (top 180 by volume) so localStorage stays well under quota
    const compactPool = [...snapshot.cryptoPool]
      .sort((a, b) => b.volume24hUsd - a.volume24hUsd)
      .slice(0, 180);

    const payload: CachedScanSnapshot = {
      ...snapshot,
      cryptoPool: compactPool,
    };
    window.localStorage.setItem(LAST_SCAN_STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Fallback: retry without cryptoPool if browser storage is tight
    try {
      window.localStorage.setItem(
        LAST_SCAN_STORAGE_KEY,
        JSON.stringify({ ...snapshot, cryptoPool: [] })
      );
    } catch {
      // Ignore storage quota errors cleanly
    }
  }
}
