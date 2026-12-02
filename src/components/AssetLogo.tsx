import { useEffect, useMemo, useState } from 'react';
import { getCryptoLogoFallbackUrls } from '../utils/indicators';

interface AssetLogoProps {
  symbol: string;
  imageUrl?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<'sm' | 'md' | 'lg', { box: string; text: string; svg: string }> = {
  sm: { box: 'w-9 h-9', text: 'text-[11px]', svg: 'w-4 h-4' },
  md: { box: 'w-10 h-10', text: 'text-xs', svg: 'w-5 h-5' },
  lg: { box: 'w-12 h-12', text: 'text-xs', svg: 'w-6 h-6' },
};

/**
 * Layer 4 Dynamic Asset Logo Component (Anti-Broken Image):
 * - GOOGL: crisp official multicolor Google/Alphabet vector mark inside frosted circle.
 * - Crypto Priority 1: imageUrl from CoinGecko / DexScreener (HTTPS sanitized).
 * - Crypto Priority 2: CoinCap CDN (assets.coincap.io).
 * - Crypto Priority 3: AtomicLabs Cryptocurrency Icons CDN (jsDelivr).
 * - Final Fallback (onError): Frosted Glass circular monogram with 2-3 ticker letters.
 */
export function AssetLogo({ symbol, imageUrl, size = 'md' }: AssetLogoProps) {
  const upper = symbol.trim().toUpperCase();
  const sizing = SIZE_CLASSES[size];

  const fallbackUrls = useMemo(
    () => (upper === 'GOOGL' ? [] : getCryptoLogoFallbackUrls(upper, imageUrl)),
    [upper, imageUrl]
  );

  const [urlIndex, setUrlIndex] = useState<number>(0);

  // Reset image fallback cursor whenever asset or upstream URL changes
  useEffect(() => {
    setUrlIndex(0);
  }, [upper, imageUrl]);

  if (upper === 'GOOGL') {
    return (
      <div
        className={`${sizing.box} rounded-full bg-white/[0.06] border border-white/[0.12] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.12)] flex items-center justify-center shrink-0 select-none`}
        aria-hidden="true"
      >
        <svg viewBox="0 0 24 24" className={sizing.svg} fill="none">
          <path
            d="M21.8 12.23c0-.72-.06-1.41-.18-2.08H12v3.94h5.5a4.7 4.7 0 0 1-2.04 3.08v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5Z"
            fill="#4285F4"
          />
          <path
            d="M12 22c2.76 0 5.08-.91 6.77-2.47l-3.3-2.56c-.91.61-2.08.97-3.47.97-2.67 0-4.93-1.8-5.74-4.22H2.85v2.64A10.22 10.22 0 0 0 12 22Z"
            fill="#34A853"
          />
          <path
            d="M6.26 13.72a6.13 6.13 0 0 1 0-3.94V7.14H2.85a10.22 10.22 0 0 0 0 9.22l3.41-2.64Z"
            fill="#FBBC05"
          />
          <path
            d="M12 5.56c1.5 0 2.85.52 3.91 1.53l2.93-2.93C17.07 2.52 14.76 1.5 12 1.5A10.22 10.22 0 0 0 2.85 7.14l3.41 2.64C7.07 7.36 9.33 5.56 12 5.56Z"
            fill="#EA4335"
          />
        </svg>
      </div>
    );
  }

  const activeUrl = urlIndex < fallbackUrls.length ? fallbackUrls[urlIndex] : null;
  const monogram = upper.replace(/[^A-Z0-9]/g, '').slice(0, 3) || '?';

  if (activeUrl) {
    return (
      <div
        className={`${sizing.box} rounded-full bg-white/[0.06] border border-white/[0.12] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] flex items-center justify-center overflow-hidden shrink-0 select-none p-1.5`}
        aria-hidden="true"
      >
        <img
          src={activeUrl}
          alt=""
          loading="lazy"
          decoding="async"
          referrerPolicy="no-referrer"
          onError={() => setUrlIndex((prev) => prev + 1)}
          className="w-full h-full object-contain rounded-full"
        />
      </div>
    );
  }

  return (
    <div
      className={`${sizing.box} rounded-full bg-white/[0.06] border border-white/[0.12] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.1)] flex items-center justify-center shrink-0 select-none`}
      aria-hidden="true"
    >
      <span className={`${sizing.text} font-semibold tracking-tight text-slate-200 font-mono`}>
        {monogram}
      </span>
    </div>
  );
}
