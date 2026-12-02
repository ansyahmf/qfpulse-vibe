import type { DiscoveredAsset } from '../types/market';

/**
 * Daftar Whitelist Ticker Spot Crypto Aktif di Pluang & Blacklist Permanen Koin Delisted/Bermasalah.
 * Memastikan Auto-Discovery pfPulse hanya mengambil dan menghitung pasangan pasar yang benar-benar
 * dapat diperdagangkan di Pluang Spot Crypto (ditambah saham AS GOOGL sebagai Pinned Asset).
 */

export const PLUANG_MAIN_CRYPTO_TICKERS = [
  'BTC',
  'ETH',
  'SOL',
  'XRP',
  'DOGE',
  'ADA',
  'AVAX',
  'LINK',
  'DOT',
  'POL',
  'NEAR',
  'APT',
  'SUI',
  'ARB',
  'OP',
  'INJ',
  'TIA',
  'SEI',
  'TON',
  'HBAR',
  'ICP',
  'FIL',
  'STX',
  'ATOM',
  'ALGO',
  'VET',
  'AAVE',
  'UNI',
  'MKR',
  'LDO',
  'GRT',
  'IMX',
  'SAND',
  'MANA',
  'AXS',
  'GALA',
  'CHZ',
  'PENDLE',
  'JUP',
  'PYTH',
  'JTO',
  'ENA',
  'ETHFI',
  'ONDO',
  'STRK',
  'ZK',
  'ZRO',
  'EIGEN',
] as const;

export const PLUANG_AI_MEME_ECOSYSTEM_TICKERS = [
  'RENDER',
  'FET',
  'TAO',
  'AR',
  'AKT',
  'WLD',
  'ARKM',
  'VIRTUAL',
  'AIXBT',
  'PENGU',
  'PEPE',
  'WIF',
  'BONK',
  'SHIB',
  'FLOKI',
  'POPCAT',
  'BOME',
  'NEIRO',
  'TURBO',
  'PNUT',
  'ACT',
  'TRUMP',
  'BERA',
  'KAITO',
  'LAYER',
  'SHELL',
  'RED',
  'GPS',
  'PARTI',
  'NIL',
  'MUBARAK',
  'TUT',
  'GUN',
  'BABY',
  'KERNEL',
  'WCT',
  'HYPER',
  'INIT',
  'SIGN',
  'HUMA',
  'SAHARA',
  'LA',
  'ERA',
  'PROVE',
] as const;

export const PLUANG_NEW_LISTING_TICKERS = [
  'CLOUD',
  'GNS',
  'FIGHT',
] as const;

export const PLUANG_ADDITIONAL_ACTIVE_SPOT_TICKERS = [
  'BNB',
  'TRX',
  'LTC',
  'BCH',
  'ETC',
  'XLM',
  'EOS',
  'XTZ',
  'THETA',
  'FLOW',
  'EGLD',
  'KAVA',
  'ROSE',
  'MINA',
  'ZIL',
  'ENJ',
  'BAT',
  'COMP',
  'SNX',
  'CRV',
  '1INCH',
  'SUSHI',
  'YFI',
  'DYDX',
  'GMX',
  'CAKE',
  'RUNE',
  'KSM',
  'ZEC',
  'DASH',
  'IOTX',
  'CELO',
  'ANKR',
  'STORJ',
  'SKL',
  'LRC',
  'AUDIO',
  'MASK',
  'ENS',
  'APE',
  'LPT',
  'API3',
  'UMA',
  'BAND',
  'RLC',
  'NMR',
  'GLM',
  'JASMY',
  'ACH',
  'COTI',
  'CHR',
  'ALICE',
  'TLM',
  'YGG',
  'ILV',
  'MAGIC',
  'SUPER',
  'HIGH',
  'HOOK',
  'ID',
  'EDU',
  'RDNT',
  'MAV',
  'CYBER',
  'ARK',
  'MEME',
  'ORDI',
  'SATS',
  '1000SATS',
  'TIA',
  'ACE',
  'NFP',
  'AI',
  'XAI',
  'MANTA',
  'ALT',
  'PIXEL',
  'PORTAL',
  'AEVO',
  'BOME',
  'ETHFI',
  'W',
  'TNSR',
  'SAGA',
  'OMNI',
  'REZ',
  'NOT',
  'IO',
  'LISTA',
  'ZRO',
  'BANANA',
  'DOGS',
  'HMSTR',
  'CATI',
  'EIGEN',
  'SCR',
  'USUAL',
  'ME',
  'MOVE',
  'VELODROME',
  'VANA',
  'BIO',
  'S',
  'ANIME',
  'TST',
  'IP',
  'PAXG',
  'QNT',
  'RSR',
  'SSV',
  'FXS',
  'RPL',
  'ASTR',
  'GLMR',
  'MOVR',
  'CKB',
  'CFX',
  'WOO',
  'CETUS',
  'COW',
  'DRIFT',
  'GRASS',
  'GOAT',
  'MOODENG',
  'CHILLGUY',
  'RAY',
  'ORCA',
  'METIS',
  'ZETA',
  'DYM',
  'RONIN',
  'AXL',
  'BLUR',
  'LOOKS',
  'PEOPLE',
  'SPELL',
  'CVX',
  'BICO',
  'AMP',
  'HOT',
  'RVN',
  'ICX',
  'ONT',
  'QTUM',
  'IOST',
  'ONG',
  'ZEN',
  'SC',
  'DGB',
  'SYS',
  'REQ',
  'POWR',
  'PHA',
  'SYN',
  'STG',
  'JOE',
  'QI',
  'AERO',
  'MORPHO',
  'SAFE',
  'ATH',
  'DEGEN',
  'BRETT',
  'MEW',
  'MOG',
  'SPX',
  'FARTCOIN',
  'HYPE',
] as const;

export const PLUANG_WHITELIST_TICKERS: readonly string[] = Array.from(
  new Set([
    ...PLUANG_MAIN_CRYPTO_TICKERS,
    ...PLUANG_AI_MEME_ECOSYSTEM_TICKERS,
    ...PLUANG_NEW_LISTING_TICKERS,
    ...PLUANG_ADDITIONAL_ACTIVE_SPOT_TICKERS,
  ])
);

/**
 * Daftar Permanen Koin Delisted / Bermasalah yang wajib diblokir dari Auto-Discovery & Pencarian.
 */
export const PLUANG_DELISTED_BLACKLIST_TICKERS = [
  'WAVES',
  'OMG',
  'XEM',
  'MULTI',
  'TORN',
  'BTS',
  'SRM',
  'FTT',
  'LUNC',
  'ANC',
  'MIR',
  'LOOM',
  'REEF',
  'UNFI',
  'KP3R',
  'OOKI',
  'BOND',
  'DOCK',
  'POLS',
  'MDX',
  'KLAY',
  'WRX',
  'BLZ',
  'STMX',
  'VITE',
  'TROY',
  'BADGER',
  'FIRO',
  'NULS',
  'SNT',
  'VIDT',
] as const;

export const PLUANG_DELISTED_BLACKLIST_SET: ReadonlySet<string> = new Set(
  PLUANG_DELISTED_BLACKLIST_TICKERS
);

export const PLUANG_WHITELIST_SET: ReadonlySet<string> = new Set(
  PLUANG_WHITELIST_TICKERS.filter((sym) => !PLUANG_DELISTED_BLACKLIST_SET.has(sym))
);

/**
 * Mengembalikan true jika simbol adalah koin yang sudah di-delist / diblokir permanen.
 */
export function isPluangDelistedSymbol(symbol: string): boolean {
  const clean = symbol.trim().toUpperCase();
  return PLUANG_DELISTED_BLACKLIST_SET.has(clean);
}

/**
 * Mengembalikan true jika simbol termasuk dalam daftar Whitelist Spot Crypto Pluang aktif
 * dan tidak berada di daftar Blacklist delisted.
 */
export function isPluangWhitelistedCrypto(symbol: string): boolean {
  const clean = symbol.trim().toUpperCase();
  if (!clean || PLUANG_DELISTED_BLACKLIST_SET.has(clean)) {
    return false;
  }
  return PLUANG_WHITELIST_SET.has(clean);
}

/**
 * Mengembalikan true jika aset diizinkan masuk ke dalam pfPulse Screener
 * (Saham AS Pinned GOOGL atau Spot Crypto resmi di Pluang Whitelist).
 */
export function isAllowedPluangScreenerSymbol(symbol: string): boolean {
  const clean = symbol.trim().toUpperCase();
  if (clean === 'GOOGL') return true;
  return isPluangWhitelistedCrypto(clean);
}

/**
 * Menyaring kumpulan DiscoveredAsset agar hanya menyisakan koin aktif yang terdaftar
 * di Pluang Whitelist dan bebas dari koin delisted.
 */
export function filterPluangActiveCryptoPool(pool: DiscoveredAsset[]): DiscoveredAsset[] {
  return pool.filter((item) => isPluangWhitelistedCrypto(item.symbol));
}
