import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BellRing, CheckCircle2, Clock, Volume2, X } from 'lucide-react';
import { Footer } from './components/Footer';
import { HeroSpotlight } from './components/HeroSpotlight';
import { MultiStageLoader } from './components/MultiStageLoader';
import { Navbar } from './components/Navbar';
import { SplashScreen } from './components/SplashScreen';
import { StandbyHub } from './components/StandbyHub';
import { WatchlistGrid } from './components/WatchlistGrid';
import { DEFAULT_USD_IDR_RATE, createFallbackScreenerAssets } from './data/assets';
import {
  fetchOnDemandToken,
  requestBatchExpertAnalysis,
  requestSingleTokenExpertAnalysis,
  runDynamicMarketScan,
  type ScanProgressInfo,
} from './services/marketDiscovery';
import type {
  ActiveExecutionReminder,
  AssetFilterTab,
  DiscoveredAsset,
  ExpertPrediction,
  MarketDataSource,
  ScreenerAsset,
  TimeframeHours,
} from './types/market';
import {
  buildQuantitativePrediction,
  selectHighUpsideTop10,
} from './utils/indicators';
import {
  buildTrajectorySeries,
  filterScreenerAssets,
  formatSignedPercent,
  formatUsdPrice,
  makePredictionCacheKey,
} from './utils/marketMath';
import {
  computeExecutionWindow,
  createDefaultEntryPlan,
  getAssetMarketSessionStatus,
  type EntryPlanMode,
  type EntryPlanState,
} from './utils/executionWindow';
import {
  createExecutionReminder,
  evaluateReminderTriggers,
  formatReminderCountdownShort,
  loadActiveReminders,
  playGentleTakeProfitChime,
  requestBrowserNotificationPermission,
  saveActiveReminders,
  sendBrowserExecutionNotification,
  type ReminderAlertToast,
} from './utils/executionReminder';
import { DEFAULT_SIMULATION_CAPITAL_IDR } from './utils/profitSimulator';
import {
  loadLastScanSnapshot,
  saveLastScanSnapshot,
  type CachedScanSnapshot,
} from './utils/sessionCache';

type SessionView = 'standby' | 'loading' | 'active';

function isAbortError(err: unknown): boolean {
  return err instanceof DOMException && err.name === 'AbortError';
}

/**
 * Re-ranks the 10 Pluang Spot Crypto assets (preserving pinned GOOGL at index 0)
 * using the latest predictions map so that all coins with predictedChangePercent >= +5.0%
 * appear at the top first, and remaining slots < +5.0% are marked with isFallbackMomentum: true.
 */
function rerankScreenerAssetsByHighUpside(
  assets: ScreenerAsset[],
  predictionsMap: Record<string, ExpertPrediction>,
  timeframeHours: TimeframeHours
): ScreenerAsset[] {
  const pinnedAssets = assets.filter((a) => a.isPinned || a.category === 'US_STOCK');
  const cryptoAssets = assets.filter((a) => !a.isPinned && a.category === 'CRYPTO');

  const evaluated = cryptoAssets.map((asset) => {
    const key = makePredictionCacheKey(asset.symbol, timeframeHours);
    const pred =
      predictionsMap[key] ??
      buildQuantitativePrediction(asset, asset.indicators, asset.rank, timeframeHours);
    return {
      asset,
      pred,
      isHighUpside: pred.predictedChangePercent >= 5.0,
    };
  });

  const highUpsideBucket = evaluated
    .filter((item) => item.isHighUpside)
    .sort((a, b) => {
      const breakoutA = a.pred.isBreakoutAlert || a.asset.indicators.isBreakoutAlert ? 1 : 0;
      const breakoutB = b.pred.isBreakoutAlert || b.asset.indicators.isBreakoutAlert ? 1 : 0;
      if (breakoutA !== breakoutB) return breakoutB - breakoutA;
      const pctDiff = b.pred.predictedChangePercent - a.pred.predictedChangePercent;
      if (Math.abs(pctDiff) >= 0.4) return pctDiff;
      return b.asset.indicators.bullishConfluenceScore - a.asset.indicators.bullishConfluenceScore;
    });

  const fallbackBucket = evaluated
    .filter((item) => !item.isHighUpside)
    .sort((a, b) => {
      const probDiff = b.pred.probabilityPercent - a.pred.probabilityPercent;
      if (probDiff !== 0) return probDiff;
      const scoreDiff =
        b.asset.indicators.bullishConfluenceScore - a.asset.indicators.bullishConfluenceScore;
      if (scoreDiff !== 0) return scoreDiff;
      return b.pred.predictedChangePercent - a.pred.predictedChangePercent;
    });

  const rankedCrypto: ScreenerAsset[] = [
    ...highUpsideBucket.map((item) => ({ ...item.asset, isFallbackMomentum: false })),
    ...fallbackBucket.map((item) => ({ ...item.asset, isFallbackMomentum: true })),
  ]
    .slice(0, 10)
    .map((asset, idx) => ({
      ...asset,
      rank: idx + 1,
    }));

  return [...pinnedAssets, ...rankedCrypto];
}

export default function App() {
  // 1. Minimalist Glass Splash Screen (~1.4s, 0 API calls) -> On-Demand Standby Glass Hub
  const [showSplash, setShowSplash] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    return new URLSearchParams(window.location.search).get('autostart') !== '1';
  });
  const [sessionView, setSessionView] = useState<SessionView>('standby');
  const [cachedScan, setCachedScan] = useState<CachedScanSnapshot | null>(() =>
    loadLastScanSnapshot()
  );

  const [screenerAssets, setScreenerAssets] = useState<ScreenerAsset[]>(() =>
    createFallbackScreenerAssets(4)
  );
  const [customAsset, setCustomAsset] = useState<ScreenerAsset | null>(null);
  const [cryptoPool, setCryptoPool] = useState<DiscoveredAsset[]>([]);
  const [totalDiscovered, setTotalDiscovered] = useState<number>(11);

  const [usdIdrRate, setUsdIdrRate] = useState<number>(DEFAULT_USD_IDR_RATE);
  const [marketStatus, setMarketStatus] = useState<MarketDataSource>('reference');

  const [activeTab, setActiveTab] = useState<AssetFilterTab>('ALL');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedSymbol, setSelectedSymbol] = useState<string>('GOOGL');
  const [timeframeHours, setTimeframeHours] = useState<TimeframeHours>(4);
  const [capitalIdr, setCapitalIdr] = useState<number>(DEFAULT_SIMULATION_CAPITAL_IDR);
  const [entryPlan, setEntryPlan] = useState<EntryPlanState>(() => createDefaultEntryPlan(Date.now()));
  const [nowMs, setNowMs] = useState<number>(() => Date.now());

  // Multi-Layer Execution Reminders (persisted in localStorage, 0 API quota)
  const [activeReminders, setActiveReminders] = useState<ActiveExecutionReminder[]>(() =>
    loadActiveReminders()
  );
  const [reminderAlerts, setReminderAlerts] = useState<ReminderAlertToast[]>([]);

  const [predictionsMap, setPredictionsMap] = useState<Record<string, ExpertPrediction>>({});
  const [scanProgress, setScanProgress] = useState<ScanProgressInfo>({ stage: 1 });

  const [isPredicting, setIsPredicting] = useState<boolean>(false);
  const [isBatchLoading, setIsBatchLoading] = useState<boolean>(false);
  const [isSearchingToken, setIsSearchingToken] = useState<boolean>(false);
  const [predictionError, setPredictionError] = useState<string | null>(null);
  const [standbyError, setStandbyError] = useState<string | null>(null);
  const [tokenSearchError, setTokenSearchError] = useState<string | null>(null);
  const [batchNotice, setBatchNotice] = useState<string | null>(null);

  const scanAbortRef = useRef<AbortController | null>(null);
  const previousViewBeforeLoadRef = useRef<SessionView>('standby');
  const predictSeqRef = useRef<number>(0);
  const heroSectionRef = useRef<HTMLDivElement | null>(null);

  const handleSplashComplete = useCallback(() => {
    setShowSplash(false);
  }, []);

  // Persist completed scan state to localStorage whenever user updates predictions/custom token in active mode
  const persistCurrentSnapshot = useCallback(
    (overrides?: Partial<CachedScanSnapshot>) => {
      const snapshot: CachedScanSnapshot = {
        savedAt: overrides?.savedAt ?? new Date().toISOString(),
        timeframeHours: overrides?.timeframeHours ?? timeframeHours,
        usdIdrRate: overrides?.usdIdrRate ?? usdIdrRate,
        marketStatus: overrides?.marketStatus ?? marketStatus,
        totalDiscovered: overrides?.totalDiscovered ?? totalDiscovered,
        selectedSymbol: overrides?.selectedSymbol ?? selectedSymbol,
        screenerAssets: overrides?.screenerAssets ?? screenerAssets,
        customAsset: overrides?.customAsset !== undefined ? overrides.customAsset : customAsset,
        cryptoPool: overrides?.cryptoPool ?? cryptoPool,
        predictionsMap: overrides?.predictionsMap ?? predictionsMap,
      };
      saveLastScanSnapshot(snapshot);
      setCachedScan(snapshot);
    },
    [
      timeframeHours,
      usdIdrRate,
      marketStatus,
      totalDiscovered,
      selectedSymbol,
      screenerAssets,
      customAsset,
      cryptoPool,
      predictionsMap,
    ]
  );

  // Full 3-Stage On-Demand Scan (Layer 1 Discovery -> Layer 2 6-Indicator Quant -> Layer 3 1-Call Gemini Batch)
  const executeFullOnDemandScan = useCallback(
    async (targetHours: TimeframeHours, forceRefresh = true) => {
      scanAbortRef.current?.abort();
      const controller = new AbortController();
      scanAbortRef.current = controller;

      previousViewBeforeLoadRef.current = sessionView === 'active' ? 'active' : 'standby';
      setSessionView('loading');
      setScanProgress({ stage: 1 });
      setPredictionError(null);
      setStandbyError(null);
      setBatchNotice(null);

      try {
        // Stage 1/3 -> Stage 2/3
        const scan = await runDynamicMarketScan(targetHours, {
          forceRefresh,
          signal: controller.signal,
          onProgress: (info) => setScanProgress(info),
        });

        if (controller.signal.aborted) return;

        // Seed Layer-2 quantitative predictions immediately
        const mergedPredictions: Record<string, ExpertPrediction> = { ...predictionsMap };
        for (const [sym, qPred] of Object.entries(scan.quantPredictions)) {
          mergedPredictions[makePredictionCacheKey(sym, targetHours)] = qPred;
        }

        // Stage 3/3: 1-call Batch Expert Gemini Analysis for GOOGL + Top 10
        setScanProgress({
          stage: 3,
          discoveredCount: scan.totalDiscovered,
          candidateCount: scan.candidateCount,
        });

        let geminiNotice: string | null = null;
        let geminiErr: string | null = null;

        try {
          const { predictions } = await requestBatchExpertAnalysis(
            scan.screenerAssets,
            targetHours,
            forceRefresh,
            controller.signal
          );
          if (controller.signal.aborted) return;

          for (const item of predictions) {
            mergedPredictions[makePredictionCacheKey(item.symbol, targetHours)] = item;
          }
          geminiNotice = `Pemindaian selesai: ${scan.totalDiscovered.toLocaleString(
            'id-ID'
          )} aset Pluang dipindai → GOOGL + Top ${Math.max(
            0,
            predictions.length - 1
          )} High-Upside dianalisis untuk horizon ${
            targetHours === 0.5 ? '30 Menit' : `${targetHours} Jam`
          }.`;
        } catch (err) {
          if (isAbortError(err) || controller.signal.aborted) return;
          geminiErr =
            err instanceof Error
              ? err.message
              : 'Analisis Gemini AI sementara tidak tersedia. Data pasar live & 6 indikator kuantitatif tetap aktif.';
        }

        if (controller.signal.aborted) return;

        const rerankedAssets = rerankScreenerAssetsByHighUpside(
          scan.screenerAssets,
          mergedPredictions,
          targetHours
        );

        setScreenerAssets(rerankedAssets);
        setCryptoPool(scan.cryptoPool);
        setTotalDiscovered(scan.totalDiscovered);
        setUsdIdrRate(scan.usdIdrRate || DEFAULT_USD_IDR_RATE);
        setMarketStatus(scan.marketStatus);
        setPredictionsMap(mergedPredictions);
        setSelectedSymbol((prev) =>
          rerankedAssets.some((a) => a.symbol === prev) ? prev : 'GOOGL'
        );
        setPredictionError(geminiErr);
        setBatchNotice(geminiNotice);
        const completedAtMs = Date.now();
        setEntryPlan(createDefaultEntryPlan(completedAtMs));
        setNowMs(completedAtMs);
        setSessionView('active');

        persistCurrentSnapshot({
          savedAt: new Date(completedAtMs).toISOString(),
          timeframeHours: targetHours,
          usdIdrRate: scan.usdIdrRate || DEFAULT_USD_IDR_RATE,
          marketStatus: scan.marketStatus,
          totalDiscovered: scan.totalDiscovered,
          selectedSymbol: 'GOOGL',
          screenerAssets: rerankedAssets,
          customAsset: null,
          cryptoPool: scan.cryptoPool,
          predictionsMap: mergedPredictions,
        });
      } catch (err) {
        if (isAbortError(err) || controller.signal.aborted) {
          return;
        }
        const msg =
          err instanceof Error
            ? err.message
            : 'Gagal memindai data pasar saat ini. Silakan coba beberapa saat lagi.';
        if (previousViewBeforeLoadRef.current === 'active') {
          setPredictionError(msg);
          setSessionView('active');
        } else {
          setStandbyError(msg);
          setSessionView('standby');
        }
      } finally {
        if (scanAbortRef.current === controller) {
          scanAbortRef.current = null;
        }
      }
    },
    [sessionView, predictionsMap, persistCurrentSnapshot]
  );

  // Cancel in-flight multi-stage scan cleanly
  const handleCancelScan = useCallback(() => {
    scanAbortRef.current?.abort();
    scanAbortRef.current = null;
    setSessionView(previousViewBeforeLoadRef.current);
  }, []);

  // Restore last cached scan from localStorage with 0 API calls
  const handleRestoreCachedScan = useCallback(() => {
    const snapshot = cachedScan ?? loadLastScanSnapshot();
    if (!snapshot) return;

    const reranked = rerankScreenerAssetsByHighUpside(
      snapshot.screenerAssets,
      snapshot.predictionsMap,
      snapshot.timeframeHours
    );

    setScreenerAssets(reranked);
    setCustomAsset(snapshot.customAsset);
    setCryptoPool(snapshot.cryptoPool);
    setTotalDiscovered(snapshot.totalDiscovered);
    setUsdIdrRate(snapshot.usdIdrRate);
    setMarketStatus(snapshot.marketStatus);
    setTimeframeHours(snapshot.timeframeHours);
    setPredictionsMap(snapshot.predictionsMap);
    setSelectedSymbol(snapshot.selectedSymbol || 'GOOGL');
    setPredictionError(null);
    setStandbyError(null);
    setBatchNotice(null);
    const restoredAnchorMs = Number.isFinite(Date.parse(snapshot.savedAt))
      ? Date.parse(snapshot.savedAt)
      : Date.now();
    setEntryPlan(createDefaultEntryPlan(restoredAnchorMs));
    setNowMs(Date.now());
    setSessionView('active');
  }, [cachedScan]);

  // 1-second local clock for live Execution Window countdown & Multi-Layer Take Profit Reminders (0 API calls)
  useEffect(() => {
    if (sessionView !== 'active' && activeReminders.length === 0) return;
    setNowMs(Date.now());
    const timer = window.setInterval(() => {
      const currentNow = Date.now();
      setNowMs(currentNow);

      setActiveReminders((prevReminders) => {
        if (prevReminders.length === 0) return prevReminders;
        let changed = false;
        const newlyTriggeredAlerts: ReminderAlertToast[] = [];

        const updated = prevReminders.map((rem) => {
          const trigger = evaluateReminderTriggers(rem, currentNow);
          if (!trigger) return rem;

          changed = true;
          if (trigger === 'FIVE_MIN_WARNING') {
            const title = `⏳ 5 Menit Menuju Target Jual ${rem.symbol}`;
            const message = `Bersiap Take Profit ${rem.symbol} di Pluang pada ${rem.exitLabelWib} (Target ${formatUsdPrice(
              rem.targetPriceUsd
            )} · ${formatSignedPercent(rem.predictedChangePercent)}).`;

            playGentleTakeProfitChime('FIVE_MIN_WARNING');
            sendBrowserExecutionNotification(title, message);
            newlyTriggeredAlerts.push({
              id: `${rem.id}-5min-${currentNow}`,
              reminderId: rem.id,
              symbol: rem.symbol,
              type: 'FIVE_MIN_WARNING',
              title,
              message,
              targetLabelWib: rem.exitLabelWib,
              entryPriceUsd: rem.entryPriceUsd,
              targetPriceUsd: rem.targetPriceUsd,
              predictedChangePercent: rem.predictedChangePercent,
              triggeredAtMs: currentNow,
            });
            return { ...rem, notified5MinBefore: true };
          }

          const title = `🎯 Waktunya Take Profit ${rem.symbol} di Pluang!`;
          const message = `Target Jam Jual ${rem.exitLabelWib} telah tercapai untuk ${rem.symbol} (Entry ${formatUsdPrice(
            rem.entryPriceUsd
          )} → Target ${formatUsdPrice(rem.targetPriceUsd)}).`;

          playGentleTakeProfitChime('TARGET_REACHED');
          sendBrowserExecutionNotification(title, message);
          newlyTriggeredAlerts.push({
            id: `${rem.id}-target-${currentNow}`,
            reminderId: rem.id,
            symbol: rem.symbol,
            type: 'TARGET_REACHED',
            title,
            message,
            targetLabelWib: rem.exitLabelWib,
            entryPriceUsd: rem.entryPriceUsd,
            targetPriceUsd: rem.targetPriceUsd,
            predictedChangePercent: rem.predictedChangePercent,
            triggeredAtMs: currentNow,
          });
          return { ...rem, notified5MinBefore: true, notifiedTargetReached: true };
        });

        if (changed) {
          saveActiveReminders(updated);
          if (newlyTriggeredAlerts.length > 0) {
            setReminderAlerts((prev) => [...newlyTriggeredAlerts, ...prev].slice(0, 4));
          }
          return updated;
        }
        return prevReminders;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [sessionView, activeReminders.length]);

  // Clean up any active scan request on unmount
  useEffect(() => {
    return () => {
      scanAbortRef.current?.abort();
    };
  }, []);

  // Combine GOOGL + Top 10 Crypto + any active On-Demand searched token
  const displayAssets = useMemo(() => {
    if (customAsset && !screenerAssets.some((a) => a.symbol === customAsset.symbol)) {
      return [screenerAssets[0], customAsset, ...screenerAssets.slice(1)];
    }
    return screenerAssets;
  }, [screenerAssets, customAsset]);

  const selectedAsset = useMemo(() => {
    return displayAssets.find((item) => item.symbol === selectedSymbol) ?? displayAssets[0];
  }, [displayAssets, selectedSymbol]);

  const getPredictionForAsset = useCallback(
    (asset: ScreenerAsset): ExpertPrediction => {
      const key = makePredictionCacheKey(asset.symbol, timeframeHours);
      const cached = predictionsMap[key];
      if (cached) {
        return {
          ...cached,
          rank: asset.rank,
        };
      }
      return buildQuantitativePrediction(asset, asset.indicators, asset.rank, timeframeHours);
    },
    [predictionsMap, timeframeHours]
  );

  const activePrediction = useMemo(
    () => getPredictionForAsset(selectedAsset),
    [getPredictionForAsset, selectedAsset]
  );

  const executionWindow = useMemo(
    () => computeExecutionWindow(entryPlan, timeframeHours, nowMs),
    [entryPlan, timeframeHours, nowMs]
  );

  const selectedMarketSession = useMemo(
    () => getAssetMarketSessionStatus(selectedAsset.category, nowMs, executionWindow.exitMs),
    [selectedAsset.category, nowMs, executionWindow.exitMs]
  );

  const activeReminderForSelectedSymbol = useMemo(
    () => activeReminders.find((r) => r.symbol === selectedAsset.symbol) ?? null,
    [activeReminders, selectedAsset.symbol]
  );

  const handleConfirmEntryReminder = useCallback(async () => {
    void requestBrowserNotificationPermission();

    const currentNow = Date.now();
    const effectiveEntryMs =
      executionWindow.exitMs <= currentNow ? currentNow : executionWindow.entryMs;
    const effectiveExitMs =
      executionWindow.exitMs <= currentNow
        ? currentNow + Math.round(timeframeHours * 3_600_000)
        : executionWindow.exitMs;

    const newReminder = createExecutionReminder({
      symbol: selectedAsset.symbol,
      name: selectedAsset.name,
      timeframeHours,
      entryMs: effectiveEntryMs,
      exitMs: effectiveExitMs,
      entryLabelWib: executionWindow.entryLabel,
      exitLabelWib: executionWindow.exitLabel,
      entryPriceUsd: selectedAsset.priceUsd,
      targetPriceUsd: activePrediction.targetPriceUsd,
      predictedChangePercent: activePrediction.predictedChangePercent,
      nowMs: currentNow,
    });

    playGentleTakeProfitChime('FIVE_MIN_WARNING');

    setActiveReminders((prev) => {
      const withoutSameSymbol = prev.filter((item) => item.symbol !== selectedAsset.symbol);
      const next = [newReminder, ...withoutSameSymbol];
      saveActiveReminders(next);
      return next;
    });
  }, [selectedAsset, timeframeHours, executionWindow, activePrediction]);

  const handleCancelReminder = useCallback((reminderId: string) => {
    setActiveReminders((prev) => {
      const next = prev.filter((item) => item.id !== reminderId);
      saveActiveReminders(next);
      return next;
    });
    setReminderAlerts((prev) => prev.filter((a) => a.reminderId !== reminderId));
  }, []);

  const handleDismissReminderAlert = useCallback((alertId: string) => {
    setReminderAlerts((prev) => prev.filter((a) => a.id !== alertId));
  }, []);

  const handleSelectEntryPreset = useCallback((mode: Exclude<EntryPlanMode, 'custom'>) => {
    const currentNow = Date.now();
    setNowMs(currentNow);
    setEntryPlan((prev) => ({
      ...prev,
      mode,
      anchorMs: currentNow,
    }));
  }, []);

  const handleCustomEntryTimeChange = useCallback((hhmmWib: string) => {
    setEntryPlan((prev) => ({
      ...prev,
      mode: 'custom',
      customTimeWib: hhmmWib,
    }));
  }, []);

  const trajectoryPoints = useMemo(() => {
    return buildTrajectorySeries(selectedAsset.history, selectedAsset.priceUsd, activePrediction);
  }, [selectedAsset.history, selectedAsset.priceUsd, activePrediction]);

  const filteredAssets = useMemo(() => {
    return filterScreenerAssets(displayAssets, activeTab, searchQuery);
  }, [displayAssets, activeTab, searchQuery]);

  const poolMatches = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (q.length < 2) return [];
    const topSymbols = new Set(displayAssets.map((a) => a.symbol));
    return cryptoPool
      .filter(
        (item) =>
          !topSymbols.has(item.symbol) &&
          (item.symbol.toLowerCase().includes(q) || item.name.toLowerCase().includes(q))
      )
      .sort((a, b) => {
        const exactA = a.symbol.toLowerCase() === q ? 1 : 0;
        const exactB = b.symbol.toLowerCase() === q ? 1 : 0;
        if (exactA !== exactB) return exactB - exactA;
        return b.volume24hUsd - a.volume24hUsd;
      })
      .slice(0, 4);
  }, [cryptoPool, displayAssets, searchQuery]);

  const counts = useMemo(() => {
    const stock = displayAssets.filter((a) => a.category === 'US_STOCK').length;
    const crypto = displayAssets.filter((a) => a.category === 'CRYPTO').length;
    return { all: displayAssets.length, stock, crypto };
  }, [displayAssets]);

  const handleSelectAsset = (symbol: string) => {
    predictSeqRef.current += 1;
    setIsPredicting(false);
    setSelectedSymbol(symbol);
    setPredictionError(null);
    if (window.innerWidth < 1024 && heroSectionRef.current) {
      heroSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const handleTimeframeChange = (hours: TimeframeHours) => {
    predictSeqRef.current += 1;
    setIsPredicting(false);
    setTimeframeHours(hours);
    setPredictionError(null);
    setBatchNotice(null);

    // In Standby mode, changing horizon uses 0 API quota until user presses "Mulai Analisis Pasar AI".
    // In Active mode, run the 3-stage scan for the newly chosen horizon cleanly.
    if (sessionView === 'active') {
      void executeFullOnDemandScan(hours, false);
    }
  };

  const handleAnalyzeSingleAsset = async (targetAsset: ScreenerAsset, forceRefresh = true) => {
    const seq = ++predictSeqRef.current;
    setIsPredicting(true);
    setPredictionError(null);
    try {
      const prediction = await requestSingleTokenExpertAnalysis(
        targetAsset,
        timeframeHours,
        forceRefresh
      );
      if (seq !== predictSeqRef.current) return;
      const nextMap = {
        ...predictionsMap,
        [makePredictionCacheKey(targetAsset.symbol, timeframeHours)]: prediction,
      };
      const reranked = rerankScreenerAssetsByHighUpside(screenerAssets, nextMap, timeframeHours);
      setScreenerAssets(reranked);
      setPredictionsMap(nextMap);
      persistCurrentSnapshot({
        screenerAssets: reranked,
        predictionsMap: nextMap,
        selectedSymbol: targetAsset.symbol,
      });
    } catch (err) {
      if (seq !== predictSeqRef.current) return;
      const msg =
        err instanceof Error
          ? err.message
          : `Gagal menjalankan analisis AI untuk ${targetAsset.symbol}.`;
      setPredictionError(msg);
    } finally {
      if (seq === predictSeqRef.current) {
        setIsPredicting(false);
      }
    }
  };

  const handleRunBatchInActive = async () => {
    setIsBatchLoading(true);
    setPredictionError(null);
    try {
      const { predictions } = await requestBatchExpertAnalysis(
        screenerAssets,
        timeframeHours,
        true
      );
      const nextMap = { ...predictionsMap };
      for (const item of predictions) {
        nextMap[makePredictionCacheKey(item.symbol, timeframeHours)] = item;
      }
      const reranked = rerankScreenerAssetsByHighUpside(screenerAssets, nextMap, timeframeHours);
      setScreenerAssets(reranked);
      setPredictionsMap(nextMap);
      setBatchNotice(
        `Analisis AI Batch selesai: GOOGL + Top ${Math.max(
          0,
          predictions.length - 1
        )} crypto Pluang diperbarui untuk horizon ${
          timeframeHours === 0.5 ? '30 Menit' : `${timeframeHours} Jam`
        } (1 request).`
      );
      persistCurrentSnapshot({ screenerAssets: reranked, predictionsMap: nextMap });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Gagal menjalankan analisis batch Gemini AI. Metrik kuantitatif tetap aktif.';
      setPredictionError(msg);
    } finally {
      setIsBatchLoading(false);
    }
  };

  // Pluang Whitelist On-Demand Token Search handler (works from Active or directly from Standby search bar)
  const handleAnalyzeOnDemandToken = async (rawSymbol: string) => {
    const clean = rawSymbol.trim().toUpperCase().replace(/[^A-Z0-9]/g, '');
    if (clean.length < 2) return;

    const existing = displayAssets.find((a) => a.symbol === clean);
    if (existing && sessionView === 'active') {
      setSelectedSymbol(existing.symbol);
      setSearchQuery('');
      setTokenSearchError(null);
      return;
    }

    setIsSearchingToken(true);
    setTokenSearchError(null);
    setPredictionError(null);
    setBatchNotice(null);

    try {
      const { asset, quantPrediction } = await fetchOnDemandToken(clean, timeframeHours);

      setCustomAsset(asset);
      setSelectedSymbol(asset.symbol);
      setActiveTab('ALL');
      setSearchQuery('');
      setSessionView('active');

      const withQuant = {
        ...predictionsMap,
        [makePredictionCacheKey(asset.symbol, timeframeHours)]: quantPrediction,
      };
      setPredictionsMap(withQuant);

      if (window.innerWidth < 1024 && heroSectionRef.current) {
        heroSectionRef.current.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }

      const aiPred = await requestSingleTokenExpertAnalysis(asset, timeframeHours, false);
      const withAi = {
        ...withQuant,
        [makePredictionCacheKey(asset.symbol, timeframeHours)]: aiPred,
      };
      setPredictionsMap(withAi);
      persistCurrentSnapshot({
        customAsset: asset,
        selectedSymbol: asset.symbol,
        predictionsMap: withAi,
      });
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : `Token ${clean} tidak ditemukan di daftar koin aktif Pluang Spot.`;
      if (sessionView === 'standby') {
        setStandbyError(msg);
      } else {
        setTokenSearchError(msg);
      }
    } finally {
      setIsSearchingToken(false);
    }
  };

  const handleResetFilters = () => {
    setActiveTab('ALL');
    setSearchQuery('');
    setTokenSearchError(null);
  };

  return (
    <div className="relative min-h-dvh flex flex-col bg-[#0A0D12] text-[#F8FAFC] overflow-x-clip">
      {/* Minimalist Glass Splash Screen (~1.4s on initial mount, 0 API calls) */}
      {showSplash && <SplashScreen onComplete={handleSplashComplete} />}

      {/* Single subtle diffused top ambient light (strictly <= 8% opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-x-0 top-0 h-[520px] z-0"
        style={{
          background:
            'radial-gradient(ellipse 68% 58% at 50% -12%, rgba(59, 130, 246, 0.08) 0%, rgba(99, 102, 241, 0.045) 45%, rgba(10, 13, 18, 0) 100%)',
        }}
      />

      {/* Signature Geometric Pattern programf — strictly scoped to Welcome Screen (sessionView === 'standby') */}
      {sessionView === 'standby' && (
        <div
          aria-hidden="true"
          data-testid="programf-pattern-bg"
          className="pointer-events-none fixed inset-0 z-0 opacity-[0.028]"
          style={{
            backgroundImage: "url('/assets/aistudio/pattern-fairpay_ce12d3c6.svg')",
            backgroundSize: '560px auto',
            backgroundRepeat: 'repeat',
            backgroundPosition: 'center top',
            filter: 'brightness(1.85) saturate(1.1)',
            maskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
            WebkitMaskImage: 'radial-gradient(ellipse at center, black 30%, transparent 78%)',
          }}
        />
      )}

      {/* Floating Glass Header (Always visible on Welcome Screen, Loader, and Active Dashboard) */}
      <Navbar
        searchQuery={searchQuery}
        onSearchChange={(q) => {
          setSearchQuery(q);
          setTokenSearchError(null);
        }}
        onSearchSubmit={(q) => void handleAnalyzeOnDemandToken(q)}
        timeframeHours={timeframeHours}
        onTimeframeChange={handleTimeframeChange}
        isRefreshing={sessionView === 'loading' || isPredicting || isBatchLoading || isSearchingToken}
        onRefresh={() => void executeFullOnDemandScan(timeframeHours, true)}
        onBrandClick={() => {
          setSessionView('standby');
        }}
        compact={sessionView !== 'active'}
      />

      {/* On-Screen Frosted Glass Multi-Layer Take Profit / 5-Minute Alert Modal/Toast */}
      {reminderAlerts.length > 0 && (
        <div
          data-testid="reminder-alert-toast-container"
          className="fixed bottom-5 right-4 sm:right-6 z-50 flex flex-col gap-3 max-w-md w-[calc(100vw-2rem)]"
        >
          {reminderAlerts.map((alert) => {
            const isTargetReached = alert.type === 'TARGET_REACHED';
            return (
              <div
                key={alert.id}
                role="alert"
                data-testid="reminder-alert-toast"
                className={`rounded-2xl backdrop-blur-2xl p-4 sm:p-5 shadow-[0_20px_50px_-12px_rgba(0,0,0,0.85)] border transition-all ${
                  isTargetReached
                    ? 'bg-[#0A0D12]/90 border-[#10B981]/45'
                    : 'bg-[#0A0D12]/90 border-[#3B82F6]/45'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2.5">
                    {isTargetReached ? (
                      <CheckCircle2 className="w-5 h-5 text-[#10B981] shrink-0" aria-hidden="true" />
                    ) : (
                      <Clock className="w-5 h-5 text-[#60A5FA] shrink-0" aria-hidden="true" />
                    )}
                    <h3 className="text-sm sm:text-[15px] font-bold text-[#F8FAFC]">
                      {alert.title}
                    </h3>
                  </div>
                  <button
                    type="button"
                    aria-label="Tutup notifikasi reminder"
                    onClick={() => handleDismissReminderAlert(alert.id)}
                    className="p-1 rounded-lg text-[#94A3B8] hover:text-[#F8FAFC] hover:bg-white/[0.08] transition-colors cursor-pointer"
                  >
                    <X className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <p className="mt-2 text-xs sm:text-[13px] text-[#CBD5E1] leading-relaxed">
                  {alert.message}
                </p>

                <div className="mt-3 pt-2.5 border-t border-white/[0.08] flex items-center justify-between gap-2 text-xs text-[#94A3B8]">
                  <span className="inline-flex items-center gap-1.5 text-[#10B981] font-medium">
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Web Audio Chime Aktif</span>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleDismissReminderAlert(alert.id)}
                    className="px-3 py-1 rounded-lg text-xs font-semibold text-[#F8FAFC] bg-white/[0.08] hover:bg-white/[0.14] transition-colors cursor-pointer"
                  >
                    Mengerti
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Main Content Area: 100dvh Centered Welcome Screen -> Multi-Stage Loader -> Active 65/35 Workspace */}
      <main
        className={`relative z-10 flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-8 ${
          sessionView === 'active'
            ? 'pt-6 sm:pt-8'
            : 'flex flex-col justify-center py-1.5 sm:py-2.5'
        }`}
      >
        {sessionView === 'standby' && (
          <StandbyHub
            timeframeHours={timeframeHours}
            onTimeframeChange={handleTimeframeChange}
            cachedScan={cachedScan}
            lastError={standbyError}
            onStartScan={() => void executeFullOnDemandScan(timeframeHours, true)}
            onRestoreCachedScan={handleRestoreCachedScan}
          />
        )}

        {sessionView === 'loading' && (
          <MultiStageLoader
            progress={scanProgress}
            timeframeHours={timeframeHours}
            onCancel={handleCancelScan}
          />
        )}

        {sessionView === 'active' && (
          <>
            {/* Active Reminder Monitoring Bar at Top of Dashboard */}
            {activeReminders.length > 0 && (
              <div
                data-testid="active-reminder-bar"
                className="mb-5 flex flex-col gap-2.5"
              >
                {activeReminders.map((rem) => {
                  const remainingMs = rem.exitMs - nowMs;
                  const countdownLabel = formatReminderCountdownShort(remainingMs);
                  return (
                    <div
                      key={rem.id}
                      className="rounded-2xl bg-gradient-to-r from-[#3B82F6]/[0.12] via-[#6366F1]/[0.10] to-[#10B981]/[0.10] backdrop-blur-2xl border border-white/[0.14] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-3 shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)]"
                    >
                      <button
                        type="button"
                        onClick={() => handleSelectAsset(rem.symbol)}
                        className="flex items-center gap-2.5 text-left min-w-0 cursor-pointer group"
                      >
                        <BellRing
                          className="w-4 h-4 text-[#10B981] shrink-0 animate-pulse"
                          aria-hidden="true"
                        />
                        <p className="text-xs sm:text-sm text-[#F8FAFC] tabular-nums">
                          <span className="font-semibold">🔔 Reminder Aktif: {rem.symbol}</span>
                          <span aria-hidden="true" className="mx-2 text-[#64748B]">•</span>
                          <span className="text-[#E2E8F0]">
                            Target Jual <strong className="text-[#10B981]">{rem.exitLabelWib}</strong>
                          </span>
                          <span aria-hidden="true" className="mx-2 text-[#64748B]">•</span>
                          <span className="font-semibold text-[#60A5FA]">
                            Sisa {countdownLabel}
                          </span>
                          <span className="hidden md:inline text-xs text-[#94A3B8] ml-2">
                            (Entry {formatUsdPrice(rem.entryPriceUsd)} → Target {formatUsdPrice(rem.targetPriceUsd)})
                          </span>
                        </p>
                      </button>

                      <button
                        type="button"
                        data-testid={`cancel-active-reminder-${rem.symbol}`}
                        onClick={() => handleCancelReminder(rem.id)}
                        className="inline-flex items-center gap-1.5 min-h-[36px] px-3 py-1.5 rounded-xl text-xs font-semibold text-rose-200 bg-rose-500/15 hover:bg-rose-500/25 border border-rose-400/25 transition-colors whitespace-nowrap cursor-pointer shrink-0"
                      >
                        <X className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>Batalkan Reminder</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}

            {batchNotice && (
              <div
                role="status"
                className="mb-6 rounded-2xl bg-white/[0.035] backdrop-blur-xl border border-white/[0.09] px-5 py-3.5 text-sm text-[#E2E8F0] flex items-center justify-between gap-4"
              >
                <span>{batchNotice}</span>
                <button
                  type="button"
                  onClick={() => setBatchNotice(null)}
                  className="min-h-[40px] px-3.5 rounded-xl text-sm font-medium text-[#CBD5E1] hover:text-[#F8FAFC] hover:bg-white/[0.07] whitespace-nowrap cursor-pointer transition-colors"
                >
                  Tutup
                </button>
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start">
              {/* Left Primary Prediction Panel (~65% = 8/12) with matching top breathing gap when sticky */}
              <div ref={heroSectionRef} className="lg:col-span-8 lg:sticky lg:top-[126px] scroll-mt-32">
                <HeroSpotlight
                  asset={selectedAsset}
                  prediction={activePrediction}
                  trajectoryPoints={trajectoryPoints}
                  usdIdrRate={usdIdrRate}
                  marketStatus={marketStatus}
                  isPredicting={isPredicting || isSearchingToken}
                  predictionError={predictionError}
                  capitalIdr={capitalIdr}
                  onCapitalChange={setCapitalIdr}
                  entryPlan={entryPlan}
                  executionWindow={executionWindow}
                  marketSession={selectedMarketSession}
                  activeReminderForSymbol={activeReminderForSelectedSymbol}
                  nowMs={nowMs}
                  onSelectEntryPreset={handleSelectEntryPreset}
                  onCustomEntryTimeChange={handleCustomEntryTimeChange}
                  onConfirmEntryReminder={() => void handleConfirmEntryReminder()}
                  onCancelReminder={handleCancelReminder}
                  onAnalyzeAsset={() => void handleAnalyzeSingleAsset(selectedAsset, true)}
                />
              </div>

              {/* Right Dynamic Glass Watchlist Panel (~35% = 4/12) with exact 32px gap below sticky Navbar */}
              <div className="lg:col-span-4 lg:sticky lg:top-[126px]">
                <WatchlistGrid
                  assets={filteredAssets}
                  selectedSymbol={selectedAsset.symbol}
                  timeframeHours={timeframeHours}
                  usdIdrRate={usdIdrRate}
                  activeTab={activeTab}
                  onTabChange={setActiveTab}
                  counts={counts}
                  totalDiscovered={totalDiscovered}
                  isScanningMarket={false}
                  searchQuery={searchQuery}
                  poolMatches={poolMatches}
                  isSearchingToken={isSearchingToken}
                  tokenSearchError={tokenSearchError}
                  getPredictionForAsset={getPredictionForAsset}
                  onSelectAsset={handleSelectAsset}
                  onAnalyzeOnDemandToken={(sym) => void handleAnalyzeOnDemandToken(sym)}
                  onResetFilters={handleResetFilters}
                  watchlistTargetLabel={executionWindow.watchlistTargetLabel}
                  isBatchLoading={isBatchLoading}
                  onRunBatch={() => void handleRunBatchInActive()}
                />
              </div>
            </div>
          </>
        )}
      </main>

      <Footer compact={sessionView !== 'active'} />
    </div>
  );
}

