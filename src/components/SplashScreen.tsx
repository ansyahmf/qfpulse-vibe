import { useEffect, useState } from 'react';
import { ProgramfLogo } from './ProgramfLogo';

interface SplashScreenProps {
  onComplete: () => void;
}

/**
 * Minimalist Glass Splash Screen (~1.4s total, 0 API calls):
 * Displays lightweight frosted glass programf emblem capsule, Audiowide H1 "pfPulse",
 * Karla subtitle, and progress bar for instant startup without waiting for 3D asset downloads.
 */
export function SplashScreen({ onComplete }: SplashScreenProps) {
  const [isFadingOut, setIsFadingOut] = useState(false);

  useEffect(() => {
    const fadeTimer = window.setTimeout(() => {
      setIsFadingOut(true);
    }, 1100);

    const doneTimer = window.setTimeout(() => {
      onComplete();
    }, 1450);

    return () => {
      window.clearTimeout(fadeTimer);
      window.clearTimeout(doneTimer);
    };
  }, [onComplete]);

  return (
    <div
      role="status"
      aria-live="polite"
      aria-label="Memuat pfPulse oleh programf"
      data-testid="splash-screen"
      className={`fixed inset-0 z-50 flex flex-col items-center justify-center bg-[#0A0D12] px-6 transition-opacity duration-350 ease-out ${
        isFadingOut ? 'opacity-0 pointer-events-none' : 'opacity-100'
      }`}
    >
      {/* Subtle top-center ambient light (<= 8% opacity) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 52% 42% at 50% 42%, rgba(59, 130, 246, 0.08) 0%, rgba(99, 102, 241, 0.045) 45%, rgba(10, 13, 18, 0) 100%)',
        }}
      />

      <div className="relative z-10 flex flex-col items-center text-center max-w-md w-full">
        {/* Lightweight Frosted Glass Logo Capsule for Instant Splash Rendering */}
        <div
          data-testid="splash-logo-capsule"
          className="mb-6 w-20 h-20 rounded-2xl bg-white/[0.04] backdrop-blur-2xl border border-white/[0.1] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.14),0_20px_40px_-14px_rgba(59,130,246,0.3)] flex items-center justify-center"
        >
          <ProgramfLogo size={42} />
        </div>

        <h1 className="font-audiowave text-[28px] sm:text-4xl leading-tight text-[#F8FAFC] tracking-[0.04em]">
          pfPulse
        </h1>

        <p className="mt-3 text-sm sm:text-[15px] text-[#94A3B8] tracking-wide">
          Institutional Market Intelligence <span aria-hidden="true">•</span> by programf
        </p>

        {/* Glass initialization bar (0% -> 100%) */}
        <div
          aria-hidden="true"
          className="mt-8 w-60 h-1.5 rounded-full bg-white/[0.06] border border-white/[0.08] overflow-hidden p-[1px]"
        >
          <div className="h-full w-full rounded-full bg-gradient-to-r from-[#3B82F6] to-[#6366F1] animate-splash-bar" />
        </div>
      </div>
    </div>
  );
}
