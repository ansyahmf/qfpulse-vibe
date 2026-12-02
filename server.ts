import 'dotenv/config';
import express, { type Request, type Response } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type, type Schema } from '@google/genai';
import {
  ALLOWED_TIMEFRAMES,
  DEFAULT_USD_IDR_RATE,
  FALLBACK_GOOGL_ASSET,
  createFallbackScreenerAssets,
  generateAnchoredCandles,
} from './src/data/assets.ts';
import type {
  CandleInterval,
  CandlesApiResponse,
  DiscoveredAsset,
  DiscoveryApiResponse,
  ExpertPrediction,
  MarketDataSource,
  OhlcvCandle,
  TechnicalIndicators,
  TimeframeHours,
} from './src/types/market.ts';
import { sanitizeImageUrl } from './src/utils/indicators.ts';
import {
  normalizeExpertPrediction,
  type RawExpertPredictionPayload,
} from './src/utils/marketMath.ts';
import {
  isAllowedPluangScreenerSymbol,
  isPluangDelistedSymbol,
  isPluangWhitelistedCrypto,
} from './src/data/pluangWhitelist.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;

// Automatic Free-Tier model failover (puts verified high-quota Free Tier model first)
const FREE_TIER_MODELS = ['gemini-flash-lite-latest', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'] as const;

const DISCOVERY_CACHE_TTL_MS = 45_000;
const FX_CACHE_TTL_MS = 30 * 60_000;
const PREDICTION_CACHE_TTL_MS = 15 * 60_000;
const MODEL_COOLDOWN_MS = 5 * 60_000;
const MIN_BINANCE_QUOTE_VOLUME_USD = 1_000_000;

const SYMBOL_REGEX = /^[A-Z0-9]{1,15}$/;
const ALLOWED_INTERVALS = new Set<CandleInterval>(['5m', '15m', '1h', '2h', '4h']);

// Exclude fiat/stablecoin base symbols and leveraged tokens from Spot Crypto screener discovery
const EXCLUDED_STABLECOINS = new Set([
  'USDT',
  'USDC',
  'FDUSD',
  'TUSD',
  'USDP',
  'BUSD',
  'DAI',
  'EUR',
  'EURI',
  'AEUR',
  'GBP',
  'TRY',
  'BRL',
  'ARS',
  'UAH',
  'USD1',
  'USDE',
  'PYUSD',
  'RLUSD',
  'XUSD',
  'USDD',
  'FRAX',
  'CRVUSD',
  'GUSD',
  'SUSD',
  'BFUSD',
  'WBTC',
  'WETH',
  'STETH',
  'WSTETH',
  'WBETH',
  'BNSOL',
  'CBBTC',
]);

// Popular Solana / DEX / Pluang new-listing tokens supplemented via DexScreener if absent from Binance spot
const DEX_ECOSYSTEM_QUERIES = ['CLOUD', 'GNS', 'FIGHT', 'HYPE', 'VIRTUAL', 'AIXBT'] as const;

let cachedDiscovery: {
  cryptoPool: DiscoveredAsset[];
  googlBase: DiscoveredAsset;
  usdIdrRate: number;
  marketStatus: MarketDataSource;
  fetchedAt: number;
} | null = null;
const cachedGooglCandles = new Map<CandleInterval, { candles: OhlcvCandle[]; fetchedAt: number }>();
let cachedUsdIdr: { rate: number; fetchedAt: number } | null = null;
const predictionCache = new Map<string, { result: ExpertPrediction; fetchedAt: number }>();
const inFlightSinglePredictions = new Map<string, Promise<ExpertPrediction>>();
const inFlightBatchPredictions = new Map<string, Promise<{ predictions: ExpertPrediction[]; modelUsed: string }>>();
const modelCooldownUntil = new Map<string, number>();

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY_MISSING');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// Allowlisted upstream market API hosts only (prevents SSRF)
const ALLOWED_UPSTREAM_HOSTS = new Set([
  'data-api.binance.vision',
  'api.binance.com',
  'api.coingecko.com',
  'api.dexscreener.com',
  'query1.finance.yahoo.com',
  'open.er-api.com',
]);

const BINANCE_MARKET_HOSTS = ['data-api.binance.vision', 'api.binance.com'] as const;

async function fetchJsonWithTimeout<T>(url: string, timeoutMs = 5500): Promise<T> {
  const parsed = new URL(url);
  if (parsed.protocol !== 'https:' || !ALLOWED_UPSTREAM_HOSTS.has(parsed.hostname)) {
    throw new Error('BLOCKED_UPSTREAM_HOST');
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, {
      signal: controller.signal,
      headers: {
        Accept: 'application/json',
        'User-Agent': 'pfPulse/2.0',
      },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status}`);
    }
    return (await res.json()) as T;
  } finally {
    clearTimeout(timer);
  }
}

function isValidSymbol(raw: unknown): raw is string {
  return typeof raw === 'string' && SYMBOL_REGEX.test(raw);
}

function parseInterval(raw: unknown): CandleInterval {
  const s = String(raw || '1h').trim() as CandleInterval;
  return ALLOWED_INTERVALS.has(s) ? s : '1h';
}

function parseValidTimeframe(raw: unknown): TimeframeHours | null {
  const num = Number(raw);
  if (ALLOWED_TIMEFRAMES.includes(num as TimeframeHours)) {
    return num as TimeframeHours;
  }
  return null;
}

async function fetchUsdIdrRate(): Promise<number> {
  const now = Date.now();
  if (cachedUsdIdr && now - cachedUsdIdr.fetchedAt < FX_CACHE_TTL_MS) {
    return cachedUsdIdr.rate;
  }
  try {
    const data = await fetchJsonWithTimeout<{ rates?: Record<string, number> }>(
      'https://open.er-api.com/v6/latest/USD',
      3500
    );
    const idr = data?.rates?.IDR;
    if (typeof idr === 'number' && idr > 10_000 && idr < 30_000) {
      cachedUsdIdr = { rate: Math.round(idr), fetchedAt: now };
      return cachedUsdIdr.rate;
    }
  } catch {
    // Fallback to reference USD/IDR
  }
  cachedUsdIdr = { rate: DEFAULT_USD_IDR_RATE, fetchedAt: now };
  return DEFAULT_USD_IDR_RATE;
}

interface BinanceTicker24h {
  symbol: string;
  lastPrice: string;
  priceChangePercent: string;
  highPrice: string;
  lowPrice: string;
  quoteVolume: string;
}

interface CoinGeckoMarketCoin {
  id: string;
  symbol: string;
  name: string;
  image?: string;
  current_price?: number;
  market_cap?: number;
  total_volume?: number;
  high_24h?: number;
  low_24h?: number;
  price_change_percentage_24h?: number;
}

interface DexScreenerPair {
  chainId?: string;
  dexId?: string;
  url?: string;
  baseToken?: {
    symbol?: string;
    name?: string;
  };
  priceUsd?: string;
  priceChange?: {
    h24?: number;
  };
  volume?: {
    h24?: number;
  };
  liquidity?: {
    usd?: number;
  };
  marketCap?: number;
  fdv?: number;
  info?: {
    imageUrl?: string;
  };
}

interface YahooChartResponse {
  chart?: {
    result?: Array<{
      meta?: {
        regularMarketPrice?: number;
        chartPreviousClose?: number;
        previousClose?: number;
        regularMarketDayHigh?: number;
        regularMarketDayLow?: number;
        regularMarketVolume?: number;
      };
      timestamp?: number[];
      indicators?: {
        quote?: Array<{
          open?: Array<number | null>;
          high?: Array<number | null>;
          low?: Array<number | null>;
          close?: Array<number | null>;
          volume?: Array<number | null>;
        }>;
      };
    }>;
  };
}

function isLeveragedToken(base: string): boolean {
  return (
    base.endsWith('UP') && base.length > 4 ||
    base.endsWith('DOWN') && base.length > 5 ||
    base.endsWith('BULL') && base.length > 5 ||
    base.endsWith('BEAR') && base.length > 5
  );
}

async function fetchBinanceAllSpotPairs(): Promise<Map<string, DiscoveredAsset>> {
  const map = new Map<string, DiscoveredAsset>();
  for (const host of BINANCE_MARKET_HOSTS) {
    try {
      const tickers = await fetchJsonWithTimeout<BinanceTicker24h[]>(
        `https://${host}/api/v3/ticker/24hr`,
        7500
      );
      if (!Array.isArray(tickers) || tickers.length === 0) continue;

      for (const t of tickers) {
        if (!t.symbol || !t.symbol.endsWith('USDT')) continue;
        const base = t.symbol.slice(0, -4).toUpperCase();
        if (!SYMBOL_REGEX.test(base)) continue;
        if (EXCLUDED_STABLECOINS.has(base) || isLeveragedToken(base)) continue;
        if (!isPluangWhitelistedCrypto(base)) continue;

        const price = Number.parseFloat(t.lastPrice);
        const quoteVol = Number.parseFloat(t.quoteVolume);
        if (!Number.isFinite(price) || price <= 0) continue;
        if (!Number.isFinite(quoteVol) || quoteVol < MIN_BINANCE_QUOTE_VOLUME_USD) continue;

        const pct = Number.parseFloat(t.priceChangePercent);
        const high = Number.parseFloat(t.highPrice);
        const low = Number.parseFloat(t.lowPrice);

        map.set(base, {
          symbol: base,
          name: base,
          subtitle: 'Spot Crypto · Pluang',
          category: 'CRYPTO',
          priceUsd: price,
          change24hPercent: Number.isFinite(pct) ? Number(pct.toFixed(2)) : 0,
          high24hUsd: Number.isFinite(high) && high > 0 ? Math.max(high, price) : price * 1.02,
          low24hUsd: Number.isFinite(low) && low > 0 ? Math.min(low, price) : price * 0.98,
          volume24hUsd: quoteVol,
          binanceSymbol: t.symbol,
          dataSource: 'binance',
        });
      }
      if (map.size > 0) return map;
    } catch (err) {
      console.warn(`[Discovery] Binance (${host}) warning:`, err instanceof Error ? err.message : err);
    }
  }
  return map;
}

async function fetchCoinGeckoTopMarkets(): Promise<CoinGeckoMarketCoin[]> {
  try {
    const coins = await fetchJsonWithTimeout<CoinGeckoMarketCoin[]>(
      'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=volume_desc&per_page=250&page=1',
      6500
    );
    return Array.isArray(coins) ? coins : [];
  } catch (err) {
    console.warn('[Discovery] CoinGecko markets warning:', err instanceof Error ? err.message : err);
    return [];
  }
}

async function fetchDexScreenerToken(querySymbol: string): Promise<DiscoveredAsset | null> {
  const target = querySymbol.toUpperCase().trim();
  if (!SYMBOL_REGEX.test(target)) return null;

  try {
    const data = await fetchJsonWithTimeout<{ pairs?: DexScreenerPair[] }>(
      `https://api.dexscreener.com/latest/dex/search?q=${encodeURIComponent(target)}`,
      4500
    );
    const pairs = Array.isArray(data?.pairs) ? data.pairs : [];
    const exactMatches = pairs.filter((p) => {
      const sym = p.baseToken?.symbol?.trim().toUpperCase();
      const price = Number.parseFloat(p.priceUsd ?? '');
      const vol = p.volume?.h24 ?? 0;
      return sym === target && Number.isFinite(price) && price > 0 && vol > 50_000;
    });

    if (exactMatches.length === 0) return null;

    // Pick highest 24h volume / liquidity pair to avoid spoofed low-liquidity pools
    exactMatches.sort((a, b) => {
      const scoreA = (a.volume?.h24 ?? 0) + (a.liquidity?.usd ?? 0) * 0.5;
      const scoreB = (b.volume?.h24 ?? 0) + (b.liquidity?.usd ?? 0) * 0.5;
      return scoreB - scoreA;
    });

    const best = exactMatches[0];
    const price = Number.parseFloat(best.priceUsd ?? '0');
    const pct = typeof best.priceChange?.h24 === 'number' ? best.priceChange.h24 : 0;
    const spread = Math.max(0.02, Math.abs(pct) / 100 + 0.018);
    const imageUrl = sanitizeImageUrl(best.info?.imageUrl) ?? undefined;
    const chainLabel = best.chainId ? best.chainId.toUpperCase() : 'DEX';

    return {
      symbol: target,
      name: best.baseToken?.name?.trim() || target,
      subtitle: `Spot Crypto · ${chainLabel}`,
      category: 'CRYPTO',
      priceUsd: price,
      change24hPercent: Number(pct.toFixed(2)),
      high24hUsd: price * (1 + spread * 0.65),
      low24hUsd: Math.max(price * 0.05, price * (1 - spread * 0.65)),
      volume24hUsd: best.volume?.h24 ?? 500_000,
      marketCapUsd: best.marketCap ?? best.fdv,
      imageUrl,
      dexPairUrl: sanitizeImageUrl(best.url) ?? undefined,
      dataSource: 'dexscreener',
    };
  } catch {
    return null;
  }
}

async function fetchGooglWithCandles(
  interval: CandleInterval
): Promise<{ asset: DiscoveredAsset; candles: OhlcvCandle[] }> {
  const now = Date.now();
  const cachedC = cachedGooglCandles.get(interval);
  const yahooInterval = interval === '5m' ? '5m' : interval === '15m' ? '15m' : '1h';
  const yahooRange = interval === '5m' || interval === '15m' ? '5d' : '10d';

  try {
    const url = `https://query1.finance.yahoo.com/v8/finance/chart/GOOGL?interval=${yahooInterval}&range=${yahooRange}`;
    const data = await fetchJsonWithTimeout<YahooChartResponse>(url, 5000);
    const result = data?.chart?.result?.[0];
    const meta = result?.meta;
    const price = meta?.regularMarketPrice;

    if (typeof price === 'number' && Number.isFinite(price) && price > 0) {
      const prevClose = meta?.chartPreviousClose ?? meta?.previousClose ?? price;
      const changePct = prevClose > 0 ? ((price - prevClose) / prevClose) * 100 : 0;
      const high = Math.max(meta?.regularMarketDayHigh ?? price * 1.012, price);
      const low = Math.min(meta?.regularMarketDayLow ?? price * 0.988, price);
      const volumeShares = meta?.regularMarketVolume ?? 22_000_000;

      const timestamps = result?.timestamp ?? [];
      const quote = result?.indicators?.quote?.[0];
      const opens = quote?.open ?? [];
      const highs = quote?.high ?? [];
      const lows = quote?.low ?? [];
      const closes = quote?.close ?? [];
      const volumes = quote?.volume ?? [];

      const candles: OhlcvCandle[] = [];
      for (let i = 0; i < timestamps.length; i += 1) {
        const c = closes[i];
        if (typeof c !== 'number' || !Number.isFinite(c) || c <= 0) continue;
        const o = typeof opens[i] === 'number' && opens[i]! > 0 ? opens[i]! : c;
        const h = typeof highs[i] === 'number' && highs[i]! > 0 ? highs[i]! : Math.max(o, c);
        const l = typeof lows[i] === 'number' && lows[i]! > 0 ? lows[i]! : Math.min(o, c);
        const v = typeof volumes[i] === 'number' && volumes[i]! >= 0 ? volumes[i]! : 500_000;
        candles.push({
          time: timestamps[i] * 1000,
          open: o,
          high: Math.max(h, o, c),
          low: Math.min(l, o, c),
          close: c,
          volume: v,
        });
      }

      // Aggregate 1h Yahoo candles into 2h or 4h if needed so indicator math matches horizon
      const stepGroup = interval === '4h' ? 4 : interval === '2h' ? 2 : 1;
      const grouped: OhlcvCandle[] = [];
      if (stepGroup === 1) {
        grouped.push(...candles.slice(-65));
      } else {
        for (let i = 0; i < candles.length; i += stepGroup) {
          const chunk = candles.slice(i, i + stepGroup);
          if (chunk.length === 0) continue;
          grouped.push({
            time: chunk[0].time,
            open: chunk[0].open,
            high: Math.max(...chunk.map((x) => x.high)),
            low: Math.min(...chunk.map((x) => x.low)),
            close: chunk[chunk.length - 1].close,
            volume: chunk.reduce((acc, x) => acc + x.volume, 0),
          });
        }
      }

      const finalCandles =
        grouped.length >= 16
          ? grouped.slice(-65)
          : generateAnchoredCandles('GOOGL', price, changePct, high, low, volumeShares * price, interval, 60);

      cachedGooglCandles.set(interval, { candles: finalCandles, fetchedAt: now });

      return {
        asset: {
          symbol: 'GOOGL',
          name: 'Alphabet Inc.',
          subtitle: 'US Stock · NASDAQ',
          category: 'US_STOCK',
          priceUsd: price,
          change24hPercent: Number(changePct.toFixed(2)),
          high24hUsd: high,
          low24hUsd: low,
          volume24hUsd: volumeShares * price,
          dataSource: 'yahoo',
        },
        candles: finalCandles,
      };
    }
  } catch (err) {
    console.warn('[Discovery] Yahoo GOOGL warning:', err instanceof Error ? err.message : err);
  }

  const fallbackCandles =
    cachedC?.candles ??
    generateAnchoredCandles(
      FALLBACK_GOOGL_ASSET.symbol,
      FALLBACK_GOOGL_ASSET.priceUsd,
      FALLBACK_GOOGL_ASSET.change24hPercent,
      FALLBACK_GOOGL_ASSET.high24hUsd,
      FALLBACK_GOOGL_ASSET.low24hUsd,
      FALLBACK_GOOGL_ASSET.volume24hUsd,
      interval,
      60
    );

  return {
    asset: FALLBACK_GOOGL_ASSET,
    candles: fallbackCandles,
  };
}

async function getMarketDiscoverySnapshot(
  interval: CandleInterval,
  forceRefresh = false
): Promise<DiscoveryApiResponse> {
  const now = Date.now();
  if (!forceRefresh && cachedDiscovery && now - cachedDiscovery.fetchedAt < DISCOVERY_CACHE_TTL_MS) {
    const cachedC = cachedGooglCandles.get(interval);
    let googlCandles = cachedC?.candles;
    if (!googlCandles || now - (cachedC?.fetchedAt ?? 0) >= DISCOVERY_CACHE_TTL_MS) {
      const refreshedGoogl = await fetchGooglWithCandles(interval);
      googlCandles = refreshedGoogl.candles;
      cachedDiscovery.googlBase = refreshedGoogl.asset;
    }
    return {
      usdIdrRate: cachedDiscovery.usdIdrRate,
      marketStatus: cachedDiscovery.marketStatus,
      updatedAt: new Date(cachedDiscovery.fetchedAt).toISOString(),
      totalDiscovered: cachedDiscovery.cryptoPool.length + 1,
      googl: { ...cachedDiscovery.googlBase, candles: googlCandles },
      cryptoPool: cachedDiscovery.cryptoPool,
    };
  }

  // Run Layer 1 all-market discovery in parallel: Binance + CoinGecko + DexScreener + GOOGL + FX
  const [usdIdrRate, binanceMap, cgCoins, googlData, ...dexResults] = await Promise.all([
    fetchUsdIdrRate(),
    fetchBinanceAllSpotPairs(),
    fetchCoinGeckoTopMarkets(),
    fetchGooglWithCandles(interval),
    ...DEX_ECOSYSTEM_QUERIES.map((sym) => fetchDexScreenerToken(sym)),
  ]);

  // Enrich Binance tokens with CoinGecko metadata (official name, logo imageUrl, marketCap)
  // and append top CoinGecko tokens not listed on Binance spot
  for (const coin of cgCoins) {
    const sym = coin.symbol?.trim().toUpperCase();
    if (!sym || !SYMBOL_REGEX.test(sym) || EXCLUDED_STABLECOINS.has(sym)) continue;
    if (!isPluangWhitelistedCrypto(sym)) continue;
    const safeImage = sanitizeImageUrl(coin.image) ?? undefined;
    const existing = binanceMap.get(sym);

    if (existing) {
      // Only enrich if not already enriched (CoinGecko is sorted by volume_desc so first match is canonical)
      if (!existing.coingeckoId) {
        existing.name = coin.name || existing.name;
        existing.coingeckoId = coin.id;
        existing.imageUrl = safeImage ?? existing.imageUrl;
        if (typeof coin.market_cap === 'number' && coin.market_cap > 0) {
          existing.marketCapUsd = coin.market_cap;
        }
      }
    } else if (
      typeof coin.current_price === 'number' &&
      coin.current_price > 0 &&
      typeof coin.total_volume === 'number' &&
      coin.total_volume >= 500_000 &&
      !/tokenized stock|etf|2x long|3x long|2x short|3x short|wrapped |bridged /i.test(coin.name || '')
    ) {
      const pct = typeof coin.price_change_percentage_24h === 'number' ? coin.price_change_percentage_24h : 0;
      const high =
        typeof coin.high_24h === 'number' && coin.high_24h > 0
          ? Math.max(coin.high_24h, coin.current_price)
          : coin.current_price * 1.03;
      const low =
        typeof coin.low_24h === 'number' && coin.low_24h > 0
          ? Math.min(coin.low_24h, coin.current_price)
          : coin.current_price * 0.97;

      binanceMap.set(sym, {
        symbol: sym,
        name: coin.name || sym,
        subtitle: 'Spot Crypto · Pluang',
        category: 'CRYPTO',
        priceUsd: coin.current_price,
        change24hPercent: Number(pct.toFixed(2)),
        high24hUsd: high,
        low24hUsd: low,
        volume24hUsd: coin.total_volume,
        marketCapUsd: coin.market_cap,
        imageUrl: safeImage,
        coingeckoId: coin.id,
        dataSource: 'coingecko',
      });
    }
  }

  // Merge DexScreener Solana/DEX ecosystem tokens active on Pluang (CLOUD, GNS, FIGHT, HYPE, VIRTUAL, AIXBT)
  for (const dexAsset of dexResults) {
    if (!dexAsset || !isPluangWhitelistedCrypto(dexAsset.symbol)) continue;
    const existing = binanceMap.get(dexAsset.symbol);
    if (existing) {
      if (!existing.imageUrl && dexAsset.imageUrl) {
        existing.imageUrl = dexAsset.imageUrl;
      }
      if (existing.name === existing.symbol && dexAsset.name) {
        existing.name = dexAsset.name;
      }
    } else {
      binanceMap.set(dexAsset.symbol, dexAsset);
    }
  }

  let cryptoPool = Array.from(binanceMap.values()).filter((a) => isPluangWhitelistedCrypto(a.symbol));
  let marketStatus: MarketDataSource = 'live';

  if (cryptoPool.length === 0) {
    // Offline/blocked network fallback so app remains completely usable
    cryptoPool = createFallbackScreenerAssets(4)
      .filter((a) => a.category === 'CRYPTO')
      .map((a) => ({
        symbol: a.symbol,
        name: a.name,
        subtitle: a.subtitle,
        category: a.category,
        priceUsd: a.priceUsd,
        change24hPercent: a.change24hPercent,
        high24hUsd: a.high24hUsd,
        low24hUsd: a.low24hUsd,
        volume24hUsd: a.volume24hUsd,
        marketCapUsd: a.marketCapUsd,
        binanceSymbol: a.binanceSymbol,
        coingeckoId: a.coingeckoId,
        dataSource: 'reference',
      }));
    marketStatus = googlData.asset.dataSource === 'yahoo' ? 'partial' : 'reference';
  } else if (googlData.asset.dataSource !== 'yahoo') {
    marketStatus = 'partial';
  }

  cachedDiscovery = {
    cryptoPool,
    googlBase: googlData.asset,
    usdIdrRate,
    marketStatus,
    fetchedAt: now,
  };

  return {
    usdIdrRate,
    marketStatus,
    updatedAt: new Date(now).toISOString(),
    totalDiscovered: cryptoPool.length + 1,
    googl: { ...googlData.asset, candles: googlData.candles },
    cryptoPool,
  };
}

async function fetchBinanceKlines(
  binanceSymbol: string,
  interval: CandleInterval,
  limit = 65
): Promise<OhlcvCandle[] | null> {
  if (!/^[A-Z0-9]{3,20}USDT$/.test(binanceSymbol)) return null;
  for (const host of BINANCE_MARKET_HOSTS) {
    try {
      const url = `https://${host}/api/v3/klines?symbol=${encodeURIComponent(
        binanceSymbol
      )}&interval=${encodeURIComponent(interval)}&limit=${limit}`;
      const raw = await fetchJsonWithTimeout<Array<Array<string | number>>>(url, 4200);
      if (!Array.isArray(raw) || raw.length < 8) continue;

      const candles: OhlcvCandle[] = [];
      for (const row of raw) {
        const time = Number(row[0]);
        const open = Number.parseFloat(String(row[1]));
        const high = Number.parseFloat(String(row[2]));
        const low = Number.parseFloat(String(row[3]));
        const close = Number.parseFloat(String(row[4]));
        const volume = Number.parseFloat(String(row[5]));
        if (
          Number.isFinite(time) &&
          Number.isFinite(close) &&
          close > 0 &&
          Number.isFinite(high) &&
          Number.isFinite(low)
        ) {
          candles.push({
            time,
            open: Number.isFinite(open) && open > 0 ? open : close,
            high: Math.max(high, close),
            low: Math.min(low, close),
            close,
            volume: Number.isFinite(volume) && volume >= 0 ? volume : 0,
          });
        }
      }
      if (candles.length >= 8) return candles;
    } catch {
      // Try next mirror
    }
  }
  return null;
}

async function runWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let cursor = 0;

  async function next() {
    while (cursor < items.length) {
      const idx = cursor;
      cursor += 1;
      results[idx] = await worker(items[idx]);
    }
  }

  const workers = Array.from({ length: Math.min(limit, items.length) }, () => next());
  await Promise.all(workers);
  return results;
}

// Layer 3 Structured JSON Schemas (strictly matching ExpertPrediction contract)
const EXPERT_PREDICTION_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    symbol: {
      type: Type.STRING,
      description: 'Ticker simbol aset (contoh: GOOGL, BTC, SOL, HYPE).',
    },
    assetName: {
      type: Type.STRING,
      description: 'Nama lengkap aset (contoh: Alphabet Inc., Solana).',
    },
    rank: {
      type: Type.INTEGER,
      description: '0 untuk GOOGL (Pinned), 1-10 untuk Top 10 Crypto, atau 99 untuk pencarian on-demand.',
    },
    direction: {
      type: Type.STRING,
      enum: ['BULLISH', 'NEUTRAL', 'BEARISH'],
      description: 'Bias arah teknikal: BULLISH, NEUTRAL, atau BEARISH.',
    },
    horizonStyle: {
      type: Type.STRING,
      enum: [
        'Micro-Scalp (30M)',
        'Short-Term Scalp (1-4J)',
        'Intraday Momentum (4-12J)',
        'Medium-Term Swing (24J+)',
      ],
      description: 'Gaya trading sesuai horizon waktu.',
    },
    predictedChangePercent: {
      type: Type.NUMBER,
      description:
        'Target persentase perubahan harga yang terkalibrasi terhadap ATR (positif untuk BULLISH, negatif untuk BEARISH).',
    },
    probabilityPercent: {
      type: Type.INTEGER,
      description: 'Probabilitas terukur antara 55 hingga 94.',
    },
    detectedPattern: {
      type: Type.STRING,
      description:
        'Pola teknikal utama terdeteksi (misal: EMA 9/21 Bullish Cross + Bollinger Squeeze Breakout).',
    },
    technicalBreakdown: {
      type: Type.ARRAY,
      items: { type: Type.STRING },
      description:
        'Tepat 3 poin penjelasan objektif Bahasa Indonesia yang secara eksplisit menyebut angka RSI, EMA, MACD, RVOL, atau ATR aktual aset.',
    },
    keyLevels: {
      type: Type.OBJECT,
      properties: {
        support: { type: Type.NUMBER, description: 'Level support teknikal terdekat dalam USD.' },
        resistance: { type: Type.NUMBER, description: 'Level resistance/target terdekat dalam USD.' },
        invalidation: { type: Type.NUMBER, description: 'Level invalidasi skenario dalam USD.' },
      },
      required: ['support', 'resistance', 'invalidation'],
    },
    riskRewardRatio: {
      type: Type.STRING,
      description: 'Rasio Risk-to-Reward seperti "1 : 2.4".',
    },
  },
  required: [
    'symbol',
    'assetName',
    'rank',
    'direction',
    'horizonStyle',
    'predictedChangePercent',
    'probabilityPercent',
    'detectedPattern',
    'technicalBreakdown',
    'keyLevels',
    'riskRewardRatio',
  ],
};

const BATCH_EXPERT_SCHEMA: Schema = {
  type: Type.OBJECT,
  properties: {
    predictions: {
      type: Type.ARRAY,
      items: EXPERT_PREDICTION_SCHEMA,
      description: 'Array hasil analisis teknikal untuk GOOGL dan seluruh kandidat Top 10 Crypto.',
    },
  },
  required: ['predictions'],
};

function classifyGeminiError(err: unknown): { status: number; message: string; code: string } {
  const rawMessage = err instanceof Error ? err.message : String(err);
  const errStatus =
    typeof err === 'object' && err !== null && 'status' in err
      ? Number((err as { status?: unknown }).status)
      : 0;

  if (rawMessage === 'GEMINI_API_KEY_MISSING') {
    return {
      status: 503,
      code: 'KEY_MISSING',
      message:
        'GEMINI_API_KEY belum terdeteksi di server. Pastikan kunci API tersedia di panel Settings > Secrets Google AI Studio.',
    };
  }
  if (
    errStatus === 403 ||
    errStatus === 401 ||
    /403|401|PERMISSION_DENIED|API_KEY_INVALID|API key not valid/i.test(rawMessage)
  ) {
    return {
      status: 403,
      code: 'AUTH_ERROR',
      message:
        'API key Gemini tidak valid atau ditolak. Periksa konfigurasi kunci di panel Settings > Secrets.',
    };
  }
  if (errStatus === 429 || /429|RESOURCE_EXHAUSTED|quota/i.test(rawMessage)) {
    return {
      status: 429,
      code: 'RATE_LIMIT',
      message:
        'Kuota harian Free Tier Gemini sedang tercapai. Data live & skor kuantitatif 6 indikator tetap berjalan penuh; coba lagi nanti atau tingkatkan kunci API.',
    };
  }
  if (errStatus === 404 || /404|NOT_FOUND/i.test(rawMessage)) {
    return {
      status: 404,
      code: 'MODEL_NOT_FOUND',
      message: 'Model Gemini yang diminta sedang tidak tersedia. Silakan coba lagi.',
    };
  }
  if (errStatus === 400 || /400|INVALID_ARGUMENT/i.test(rawMessage)) {
    return {
      status: 400,
      code: 'INVALID_REQUEST',
      message: 'Permintaan analisis ke Gemini tidak valid. Silakan coba ulangi analisis.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_ERROR',
    message: 'Gagal menghubungi layanan analisis Gemini AI. Silakan coba beberapa saat lagi.',
  };
}

async function generateStructuredJson(
  ai: GoogleGenAI,
  prompt: string,
  systemInstruction: string,
  responseSchema: Schema
): Promise<{ text: string; modelUsed: string }> {
  const now = Date.now();
  const availableModels = FREE_TIER_MODELS.filter(
    (m) => (modelCooldownUntil.get(m) ?? 0) <= now
  );
  const modelsToTry = availableModels.length > 0 ? availableModels : [...FREE_TIER_MODELS];
  let lastError: unknown;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx += 1) {
    const model = modelsToTry[mIdx];
    for (let attempt = 0; attempt <= 1; attempt += 1) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            systemInstruction,
            responseMimeType: 'application/json',
            responseSchema,
          },
        });
        return { text: (response.text ?? '').trim(), modelUsed: model };
      } catch (err) {
        lastError = err;
        const msg = err instanceof Error ? err.message : String(err);
        const status =
          typeof err === 'object' && err !== null && 'status' in err
            ? Number((err as { status?: unknown }).status)
            : 0;
        const isQuotaOrNotFound =
          status === 404 ||
          status === 429 ||
          /404|429|NOT_FOUND|RESOURCE_EXHAUSTED|quota|not found|not supported/i.test(msg);

        if (isQuotaOrNotFound) {
          modelCooldownUntil.set(model, Date.now() + MODEL_COOLDOWN_MS);
          if (mIdx < modelsToTry.length - 1) {
            break;
          }
          throw err;
        }

        const isTransient =
          status === 503 ||
          status === 500 ||
          /503|500|ECONNRESET|ETIMEDOUT|fetch failed|UNAVAILABLE/i.test(msg);
        if (!isTransient || attempt === 1) {
          throw err;
        }
        await new Promise((resolve) => setTimeout(resolve, 600 * (attempt + 1)));
      }
    }
  }
  throw lastError;
}

interface PredictItemInput {
  symbol: string;
  name: string;
  category: 'US_STOCK' | 'CRYPTO';
  rank: number;
  priceUsd: number;
  change24hPercent: number;
  high24hUsd: number;
  low24hUsd: number;
  volume24hUsd: number;
  indicators: TechnicalIndicators;
}

function sanitizePredictItem(raw: unknown): PredictItemInput | null {
  if (!raw || typeof raw !== 'object') return null;
  const obj = raw as Record<string, unknown>;
  const sym = String(obj.symbol || '').trim().toUpperCase();
  if (!isValidSymbol(sym)) return null;
  const priceUsd = Number(obj.priceUsd);
  if (!Number.isFinite(priceUsd) || priceUsd <= 0) return null;
  const indicators = obj.indicators as TechnicalIndicators | undefined;
  if (!indicators || typeof indicators !== 'object' || !Number.isFinite(indicators.rsi14)) {
    return null;
  }

  return {
    symbol: sym,
    name: String(obj.name || sym).trim().slice(0, 60),
    category: obj.category === 'US_STOCK' ? 'US_STOCK' : 'CRYPTO',
    rank: Number.isFinite(Number(obj.rank)) ? Math.max(0, Math.min(99, Number(obj.rank))) : 1,
    priceUsd,
    change24hPercent: Number.isFinite(Number(obj.change24hPercent)) ? Number(obj.change24hPercent) : 0,
    high24hUsd: Number.isFinite(Number(obj.high24hUsd)) && Number(obj.high24hUsd) > 0 ? Number(obj.high24hUsd) : priceUsd * 1.02,
    low24hUsd: Number.isFinite(Number(obj.low24hUsd)) && Number(obj.low24hUsd) > 0 ? Number(obj.low24hUsd) : priceUsd * 0.98,
    volume24hUsd: Number.isFinite(Number(obj.volume24hUsd)) && Number(obj.volume24hUsd) >= 0 ? Number(obj.volume24hUsd) : 1_000_000,
    indicators,
  };
}

function formatItemForGeminiPrompt(item: PredictItemInput): string {
  const ind = item.indicators;
  return [
    `[Rank ${item.rank === 0 ? '0 PINNED' : item.rank}] ${item.symbol} (${item.name}, ${
      item.category === 'US_STOCK' ? 'US Stock NASDAQ' : 'Spot Crypto'
    })`,
    `Price=$${item.priceUsd}, 24h=${item.change24hPercent}%, Vol24h=$${Math.round(item.volume24hUsd)}`,
    `Candle=${ind.interval}, RSI14=${ind.rsi14} (${ind.rsiZone}), EMA9=${ind.ema9.toPrecision(5)}, EMA21=${ind.ema21.toPrecision(5)}, EMA50=${ind.ema50.toPrecision(5)}, EMA200=${ind.ema200.toPrecision(5)} (${ind.emaAlignmentLabel})`,
    `MACD_Hist=${ind.macdHistogram.toPrecision(4)} (BullCross=${ind.macdBullishCross}, Expanding=${ind.macdExpanding})`,
    `BB_Width=${ind.bbWidthPercent}% (Squeeze=${ind.bbSqueeze}, Breakout=${ind.bbBreakout}, Upper=${ind.bbUpper.toPrecision(5)}, Lower=${ind.bbLower.toPrecision(5)})`,
      `RVOL=${ind.rvol}x, ATR14=${ind.atr14.toPrecision(4)} (${ind.atrPercent}%), Accel=${
        ind.priceAccelerationPercent ?? 0
      }%, BreakoutAlert=${Boolean(ind.isBreakoutAlert)}, QuantScore=${ind.bullishConfluenceScore}/100, Pattern=${ind.detectedPattern}`,
  ].join(' | ');
}

const EXPERT_SYSTEM_INSTRUCTION =
  'Kamu adalah Senior Quantitative Breakout & Momentum Analyst untuk pfPulse (by programf) khusus ekosistem Pluang Spot Crypto dan saham AS GOOGL. Prioritaskan deteksi dini koin yang berpotensi mengalami lonjakan harga eksplosif (High-Upside Breakout >= +5.0% hingga +15%+) ketika terkonfirmasi sinyal RVOL > 1.8x, Bollinger Band Squeeze Breakout, bullish MACD crossover, dan momentum surge. Evaluasi metrik kuantitatif nyata (RSI 14, EMA 9/21/50/200, MACD, Bollinger Bands, RVOL, ATR 14) secara objektif dan sebutkan angka indikator aktual dalam 3 poin technicalBreakdown Bahasa Indonesia.';

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '250kb' }));

  // Layer 1: Unbounded All-Market Dynamic Discovery (Binance *USDT >= $1M + CoinGecko 250 + DexScreener + GOOGL)
  app.get('/api/screener/discover', async (req: Request, res: Response) => {
    try {
      const force = req.query.force === '1';
      const interval = parseInterval(req.query.interval);
      const snapshot = await getMarketDiscoverySnapshot(interval, force);
      res.json(snapshot);
    } catch (err) {
      console.error('[GET /api/screener/discover] error:', err);
      res.status(500).json({ error: 'Gagal memindai data pasar dinamis saat ini.' });
    }
  });

  // Layer 2: Parallel OHLCV Candlesticks Fetcher for Top 25 Screener Candidates
  app.post('/api/screener/candles', async (req: Request, res: Response) => {
    try {
      const interval = parseInterval(req.body?.interval);
      const rawSymbols = Array.isArray(req.body?.symbols) ? req.body.symbols.slice(0, 30) : [];

      interface CandleReqItem {
        symbol: string;
        binanceSymbol?: string;
        priceUsd: number;
        change24hPercent: number;
        high24hUsd: number;
        low24hUsd: number;
        volume24hUsd: number;
      }

      const validItems: CandleReqItem[] = [];
      for (const entry of rawSymbols) {
        if (!entry || typeof entry !== 'object') continue;
        const sym = String((entry as Record<string, unknown>).symbol || '').trim().toUpperCase();
        if (!isValidSymbol(sym)) continue;
        const priceUsd = Number((entry as Record<string, unknown>).priceUsd);
        if (!Number.isFinite(priceUsd) || priceUsd <= 0) continue;

        const rawBin = (entry as Record<string, unknown>).binanceSymbol;
        const binanceSymbol =
          typeof rawBin === 'string' && /^[A-Z0-9]{3,20}USDT$/.test(rawBin.trim().toUpperCase())
            ? rawBin.trim().toUpperCase()
            : undefined;

        validItems.push({
          symbol: sym,
          binanceSymbol,
          priceUsd,
          change24hPercent: Number((entry as Record<string, unknown>).change24hPercent) || 0,
          high24hUsd: Number((entry as Record<string, unknown>).high24hUsd) || priceUsd * 1.02,
          low24hUsd: Number((entry as Record<string, unknown>).low24hUsd) || priceUsd * 0.98,
          volume24hUsd: Number((entry as Record<string, unknown>).volume24hUsd) || 1_000_000,
        });
      }

      const candlesBySymbol: Record<string, OhlcvCandle[]> = {};

      await runWithConcurrency(validItems, 8, async (item) => {
        let candles: OhlcvCandle[] | null = null;
        if (item.binanceSymbol) {
          candles = await fetchBinanceKlines(item.binanceSymbol, interval, 65);
        }
        if (!candles) {
          candles = generateAnchoredCandles(
            item.symbol,
            item.priceUsd,
            item.change24hPercent,
            item.high24hUsd,
            item.low24hUsd,
            item.volume24hUsd,
            interval,
            60
          );
        }
        candlesBySymbol[item.symbol] = candles;
      });

      const payload: CandlesApiResponse = {
        interval,
        candlesBySymbol,
      };
      res.json(payload);
    } catch (err) {
      console.error('[POST /api/screener/candles] error:', err);
      res.status(500).json({ error: 'Gagal memuat data candlestick teknikal.' });
    }
  });

  // Unrestricted On-Demand Token Search (any Pluang/Binance/CoinGecko/DexScreener ticker)
  app.get('/api/screener/token/:symbol', async (req: Request, res: Response) => {
    try {
      const symbol = String(req.params.symbol || '').trim().toUpperCase();
      if (!isValidSymbol(symbol)) {
        res.status(400).json({ error: 'Format simbol token tidak valid (gunakan 1–15 huruf/angka).' });
        return;
      }
      if (isPluangDelistedSymbol(symbol)) {
        res.status(403).json({
          error: `Token "${symbol}" telah di-delist dari Pluang Spot dan diblokir secara permanen.`,
        });
        return;
      }
      if (!isAllowedPluangScreenerSymbol(symbol)) {
        res.status(404).json({
          error: `Token "${symbol}" tidak terdaftar pada daftar koin aktif Pluang Spot.`,
        });
        return;
      }

      const interval = parseInterval(req.query.interval);

      if (symbol === 'GOOGL') {
        const googlData = await fetchGooglWithCandles(interval);
        res.json({ asset: googlData.asset, candles: googlData.candles });
        return;
      }

      // 1. Check existing cached discovery pool first (fast path)
      const snapshot = await getMarketDiscoverySnapshot(interval, false);
      let found: DiscoveredAsset | null =
        snapshot.cryptoPool.find((item) => item.symbol === symbol) ?? null;

      // 2. If absent from cached pool, query Binance mirror + DexScreener live in parallel
      if (!found) {
        const [binanceTicker, dexAsset] = await Promise.all([
          fetchJsonWithTimeout<BinanceTicker24h>(
            `https://data-api.binance.vision/api/v3/ticker/24hr?symbol=${encodeURIComponent(`${symbol}USDT`)}`,
            3800
          ).catch(() => null),
          fetchDexScreenerToken(symbol),
        ]);

        if (binanceTicker && Number.parseFloat(binanceTicker.lastPrice) > 0) {
          const price = Number.parseFloat(binanceTicker.lastPrice);
          const pct = Number.parseFloat(binanceTicker.priceChangePercent) || 0;
          const high = Number.parseFloat(binanceTicker.highPrice) || price * 1.02;
          const low = Number.parseFloat(binanceTicker.lowPrice) || price * 0.98;
          const vol = Number.parseFloat(binanceTicker.quoteVolume) || 1_000_000;
          found = {
            symbol,
            name: dexAsset?.name || symbol,
            subtitle: 'Spot Crypto · Pluang',
            category: 'CRYPTO',
            priceUsd: price,
            change24hPercent: Number(pct.toFixed(2)),
            high24hUsd: Math.max(high, price),
            low24hUsd: Math.min(low, price),
            volume24hUsd: vol,
            imageUrl: dexAsset?.imageUrl,
            binanceSymbol: `${symbol}USDT`,
            dataSource: 'binance',
          };
        } else if (dexAsset) {
          found = dexAsset;
        }
      }

      // 3. Final live fallback via CoinGecko search API (covers brand-new CEX/Pluang listings)
      if (!found) {
        try {
          const searchData = await fetchJsonWithTimeout<{
            coins?: Array<{ id?: string; symbol?: string; name?: string; large?: string; thumb?: string }>;
          }>(`https://api.coingecko.com/api/v3/search?query=${encodeURIComponent(symbol)}`, 4200);
          const exactCoin = (searchData?.coins ?? []).find(
            (c) => c.symbol?.trim().toUpperCase() === symbol && c.id
          );
          if (exactCoin?.id) {
            const marketArr = await fetchJsonWithTimeout<CoinGeckoMarketCoin[]>(
              `https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&ids=${encodeURIComponent(
                exactCoin.id
              )}`,
              4200
            );
            const coin = Array.isArray(marketArr) ? marketArr[0] : undefined;
            if (coin && typeof coin.current_price === 'number' && coin.current_price > 0) {
              const pct = coin.price_change_percentage_24h ?? 0;
              found = {
                symbol,
                name: coin.name || exactCoin.name || symbol,
                subtitle: 'Spot Crypto · Pluang',
                category: 'CRYPTO',
                priceUsd: coin.current_price,
                change24hPercent: Number(pct.toFixed(2)),
                high24hUsd:
                  typeof coin.high_24h === 'number' && coin.high_24h > 0
                    ? Math.max(coin.high_24h, coin.current_price)
                    : coin.current_price * 1.03,
                low24hUsd:
                  typeof coin.low_24h === 'number' && coin.low_24h > 0
                    ? Math.min(coin.low_24h, coin.current_price)
                    : coin.current_price * 0.97,
                volume24hUsd: coin.total_volume ?? 500_000,
                marketCapUsd: coin.market_cap,
                imageUrl: sanitizeImageUrl(coin.image || exactCoin.large || exactCoin.thumb) ?? undefined,
                coingeckoId: coin.id,
                dataSource: 'coingecko',
              };
            }
          }
        } catch {
          // Ignore upstream search errors
        }
      }

      if (!found) {
        res.status(404).json({
          error: `Token "${symbol}" tidak ditemukan di Binance, CoinGecko, maupun DexScreener. Periksa kembali penulisan ticker.`,
        });
        return;
      }

      // Fetch real OHLCV candles if Binance spot pair exists, otherwise anchored candles
      const binPair = found.binanceSymbol ?? `${found.symbol}USDT`;
      const candles =
        (await fetchBinanceKlines(binPair, interval, 65)) ??
        generateAnchoredCandles(
          found.symbol,
          found.priceUsd,
          found.change24hPercent,
          found.high24hUsd,
          found.low24hUsd,
          found.volume24hUsd,
          interval,
          60
        );

      res.json({ asset: found, candles });
    } catch (err) {
      console.error('[GET /api/screener/token] error:', err);
      res.status(500).json({ error: 'Gagal mencari data langsung untuk token tersebut.' });
    }
  });

  // Layer 3A: Quota-Saving Batch Expert Analysis (1 Gemini API request for GOOGL + Top 10 dynamic tokens)
  app.post('/api/predict/screener-batch', async (req: Request, res: Response) => {
    const timeframeHours = parseValidTimeframe(req.body?.timeframeHours);
    const forceRefresh = Boolean(req.body?.forceRefresh);
    if (!timeframeHours) {
      res.status(400).json({ error: 'Horizon waktu harus 1, 4, 12, atau 24 jam.' });
      return;
    }

    const rawItems = Array.isArray(req.body?.items) ? req.body.items.slice(0, 15) : [];
    const items: PredictItemInput[] = rawItems
      .map((entry: unknown) => sanitizePredictItem(entry))
      .filter((x: PredictItemInput | null): x is PredictItemInput => x !== null);

    if (items.length === 0) {
      res.status(400).json({ error: 'Daftar kandidat aset untuk analisis batch tidak valid.' });
      return;
    }

    const now = Date.now();
    // If all requested items are still fresh in server cache and not forced, return immediately (0 quota used)
    if (!forceRefresh) {
      const allCached: ExpertPrediction[] = [];
      for (const item of items) {
        const c = predictionCache.get(`${item.symbol}:${timeframeHours}`);
        if (c && now - c.fetchedAt < PREDICTION_CACHE_TTL_MS) {
          allCached.push({ ...c.result, rank: item.rank });
        }
      }
      if (allCached.length === items.length) {
        res.json({
          timeframeHours,
          count: allCached.length,
          predictions: allCached,
          cached: true,
        });
        return;
      }
    }

    const batchKey = `${timeframeHours}:${items.map((i) => i.symbol).join(',')}`;
    try {
      const existingBatch = !forceRefresh ? inFlightBatchPredictions.get(batchKey) : undefined;
      if (existingBatch) {
        const { predictions, modelUsed } = await existingBatch;
        res.json({
          timeframeHours,
          count: predictions.length,
          predictions,
          modelName: modelUsed,
          cached: true,
        });
        return;
      }

      const ai = getGeminiClient();
      const rowsText = items.map(formatItemForGeminiPrompt).join('\n');
      const prompt = [
        `Evaluasi data kuantitatif 6 indikator nyata untuk GOOGL (Pinned) dan Top ${Math.max(
          0,
          items.length - 1
        )} kandidat Spot Crypto Pluang hasil High-Upside Breakout & Pump Screener pada horizon tepat ${timeframeHours} Jam ke depan:`,
        '',
        rowsText,
        '',
        `Aturan keluaran wajib:`,
        `1. Kembalikan tepat ${items.length} objek dalam array predictions (satu untuk tiap simbol di atas).`,
        `2. Pertahankan rank asli (0 untuk GOOGL, 1–10 untuk Top 10 Crypto Pluang).`,
        `3. Untuk koin Crypto dengan konfluensi kuat (RVOL > 1.8x, Bollinger Squeeze Breakout, Bullish MACD Cross, atau QuantScore >= 72), proyeksikan target kenaikan eksplosif yang realistis (predictedChangePercent >= +5.0% hingga +15%+) selaras dengan ATR dan momentum breakout.`,
        `4. Tentukan probabilityPercent antara 55 hingga 94 berdasarkan konfluensi RSI, EMA, MACD, BB, dan RVOL.`,
        `5. Tulis tepat 3 poin technicalBreakdown dalam Bahasa Indonesia yang menyebut angka indikator aktual (RSI, EMA, MACD, RVOL, atau ATR).`,
        `6. Pastikan keyLevels.support < harga saat ini < keyLevels.resistance dan sebutkan level invalidation yang logis serta riskRewardRatio (contoh "1 : 2.4").`,
      ].join('\n');

      const job = (async () => {
        const { text: rawText, modelUsed } = await generateStructuredJson(
          ai,
          prompt,
          EXPERT_SYSTEM_INSTRUCTION,
          BATCH_EXPERT_SCHEMA
        );

        const parsed = JSON.parse(rawText || '{"predictions":[]}') as {
          predictions?: RawExpertPredictionPayload[];
        };
        const rawList = Array.isArray(parsed.predictions) ? parsed.predictions : [];
        const bySymbol = new Map<string, RawExpertPredictionPayload>();
        for (const entry of rawList) {
          if (entry?.symbol) {
            bySymbol.set(String(entry.symbol).trim().toUpperCase(), entry);
          }
        }

        const stamp = Date.now();
        const predictions: ExpertPrediction[] = items.map((item) => {
          const rawItem = bySymbol.get(item.symbol) ?? {};
          const normalized = normalizeExpertPrediction(
            rawItem,
            item.symbol,
            item.name,
            item.rank,
            item.priceUsd,
            timeframeHours,
            item.indicators,
            'gemini',
            modelUsed
          );
          predictionCache.set(`${item.symbol}:${timeframeHours}`, {
            result: normalized,
            fetchedAt: stamp,
          });
          return normalized;
        });

        return { predictions, modelUsed };
      })();

      inFlightBatchPredictions.set(batchKey, job);
      try {
        const { predictions, modelUsed } = await job;
        res.json({
          timeframeHours,
          count: predictions.length,
          predictions,
          modelName: modelUsed,
          cached: false,
        });
      } finally {
        inFlightBatchPredictions.delete(batchKey);
      }
    } catch (err) {
      const { status, message, code } = classifyGeminiError(err);
      if (status === 429) {
        console.warn(`[POST /api/predict/screener-batch] Free-tier quota reached (${timeframeHours}h)`);
      } else {
        console.error('[POST /api/predict/screener-batch] error:', err);
      }
      res.status(status).json({ error: message, code });
    }
  });

  // Layer 3B: Single On-Demand Expert Analysis (for refreshed asset or custom searched token)
  app.post('/api/predict/token', async (req: Request, res: Response) => {
    const timeframeHours = parseValidTimeframe(req.body?.timeframeHours);
    const forceRefresh = Boolean(req.body?.forceRefresh);
    if (!timeframeHours) {
      res.status(400).json({ error: 'Horizon waktu harus 1, 4, 12, atau 24 jam.' });
      return;
    }

    const item = sanitizePredictItem(req.body?.item);
    if (!item) {
      res.status(400).json({ error: 'Data indikator token tidak valid.' });
      return;
    }

    const cacheKey = `${item.symbol}:${timeframeHours}`;
    const cached = predictionCache.get(cacheKey);
    if (!forceRefresh && cached && Date.now() - cached.fetchedAt < PREDICTION_CACHE_TTL_MS) {
      res.json({ prediction: { ...cached.result, rank: item.rank }, cached: true });
      return;
    }

    try {
      const existingJob = !forceRefresh ? inFlightSinglePredictions.get(cacheKey) : undefined;
      if (existingJob) {
        const prediction = await existingJob;
        res.json({ prediction, cached: true });
        return;
      }

      const ai = getGeminiClient();
      const prompt = [
        `Analisis mendalam 1 aset on-demand pada horizon tepat ${timeframeHours} Jam ke depan berdasarkan 6 indikator kuantitatif aktual berikut:`,
        formatItemForGeminiPrompt(item),
        '',
        `Aturan wajib:`,
        `1. Kalibrasi predictedChangePercent terhadap ATR14 dan horizon ${timeframeHours}J.`,
        `2. Tentukan direction (BULLISH / NEUTRAL / BEARISH) dan probabilityPercent (55–94).`,
        `3. Berikan tepat 3 poin technicalBreakdown dalam Bahasa Indonesia yang menyebut angka indikator nyata (RSI, EMA, MACD, BB, RVOL, ATR).`,
        `4. Pastikan keyLevels.support < harga saat ini < keyLevels.resistance dan sertakan level invalidation serta riskRewardRatio.`,
      ].join('\n');

      const job = (async () => {
        const { text: rawText, modelUsed } = await generateStructuredJson(
          ai,
          prompt,
          EXPERT_SYSTEM_INSTRUCTION,
          EXPERT_PREDICTION_SCHEMA
        );
        const parsed = JSON.parse(rawText || '{}') as RawExpertPredictionPayload;
        const normalized = normalizeExpertPrediction(
          parsed,
          item.symbol,
          item.name,
          item.rank,
          item.priceUsd,
          timeframeHours,
          item.indicators,
          'gemini',
          modelUsed
        );
        predictionCache.set(cacheKey, { result: normalized, fetchedAt: Date.now() });
        return normalized;
      })();

      inFlightSinglePredictions.set(cacheKey, job);
      try {
        const prediction = await job;
        res.json({ prediction, cached: false });
      } finally {
        inFlightSinglePredictions.delete(cacheKey);
      }
    } catch (err) {
      const { status, message, code } = classifyGeminiError(err);
      if (status === 429) {
        console.warn(`[POST /api/predict/token] Free-tier quota reached (${cacheKey})`);
      } else {
        console.error('[POST /api/predict/token] error:', err);
      }
      res.status(status).json({ error: message, code });
    }
  });

  if (process.env.NODE_ENV === 'production') {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`pfPulse server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start pfPulse server:', err);
  process.exit(1);
});
