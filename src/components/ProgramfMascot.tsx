import { useEffect, useRef, useState, type MouseEvent } from 'react';

interface ProgramfMascotProps {
  size?: 'sm' | 'md' | 'lg' | 'xl' | 'showcase';
  interactiveWindow?: boolean;
  className?: string;
}

const SIZE_STYLES = {
  sm: {
    container: 'w-24 h-24 sm:w-28 sm:h-28',
    image: 'w-24 h-24 sm:w-28 sm:h-28',
    rimBlue: 'w-24 h-24',
    rimCyan: 'w-20 h-20',
    shadowDisc: 'w-16 h-3',
    pedestalRing: 'w-20 h-2.5',
  },
  md: {
    container: 'w-32 h-32 sm:w-36 sm:h-36',
    image: 'w-32 h-32 sm:w-36 sm:h-36',
    rimBlue: 'w-32 h-32',
    rimCyan: 'w-24 h-24',
    shadowDisc: 'w-24 h-3.5',
    pedestalRing: 'w-28 h-3',
  },
  lg: {
    container: 'w-36 h-36 sm:w-44 sm:h-44',
    image: 'w-36 h-36 sm:w-44 sm:h-44',
    rimBlue: 'w-40 h-40',
    rimCyan: 'w-32 h-32',
    shadowDisc: 'w-28 h-4',
    pedestalRing: 'w-32 h-3.5',
  },
  xl: {
    container: 'w-48 h-48 sm:w-60 sm:h-60',
    image: 'w-48 h-48 sm:w-60 sm:h-60',
    rimBlue: 'w-52 h-52',
    rimCyan: 'w-40 h-40',
    shadowDisc: 'w-36 h-5',
    pedestalRing: 'w-44 h-4',
  },
  showcase: {
    container: 'w-36 h-36 sm:w-52 sm:h-52 md:w-64 md:h-64 lg:w-72 lg:h-72',
    image: 'w-36 h-36 sm:w-52 sm:h-52 md:w-64 md:h-64 lg:w-72 lg:h-72',
    rimBlue: 'w-40 h-40 sm:w-56 sm:h-56 md:w-64 md:h-64 lg:w-72 lg:h-72',
    rimCyan: 'w-28 h-28 sm:w-44 sm:h-44 md:w-52 md:h-52 lg:w-56 lg:h-56',
    shadowDisc: 'w-24 sm:w-40 md:w-44 lg:w-48 h-3.5 sm:h-5',
    pedestalRing: 'w-28 sm:w-44 md:w-48 lg:w-52 h-3 sm:h-4',
  },
};

/**
 * Programf 3D Mascot Stage with seamless dark background blending (mix-blend-lighten + radial mask),
 * dual electric-blue & cyan ambient rim backlight, 3D contact shadow disc, continuous 5s float + rotation,
 * and 3D mouse parallax tilt.
 */
export function ProgramfMascot({
  size = 'md',
  interactiveWindow = false,
  className = '',
}: ProgramfMascotProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tiltTransform, setTiltTransform] = useState<string>(
    'perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)'
  );
  const styles = SIZE_STYLES[size];

  useEffect(() => {
    if (!interactiveWindow) return;

    const handleWindowMouseMove = (e: globalThis.MouseEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const centerX = rect.left + rect.width / 2;
      const centerY = rect.top + rect.height / 2;
      const normX = Math.max(-1, Math.min(1, (e.clientX - centerX) / (window.innerWidth * 0.45)));
      const normY = Math.max(-1, Math.min(1, (e.clientY - centerY) / (window.innerHeight * 0.45)));
      const rotateX = -normY * 8.5;
      const rotateY = normX * 10.5;
      setTiltTransform(
        `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`
      );
    };

    const handleWindowMouseLeave = () => {
      setTiltTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
    };

    window.addEventListener('mousemove', handleWindowMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleWindowMouseLeave);
    return () => {
      window.removeEventListener('mousemove', handleWindowMouseMove);
      document.removeEventListener('mouseleave', handleWindowMouseLeave);
    };
  }, [interactiveWindow]);

  const handleLocalMouseMove = (e: MouseEvent<HTMLDivElement>) => {
    if (interactiveWindow) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left - rect.width / 2;
    const y = e.clientY - rect.top - rect.height / 2;
    const rotateX = (-y / (rect.height / 2)) * 8;
    const rotateY = (x / (rect.width / 2)) * 8;
    setTiltTransform(
      `perspective(1000px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.02, 1.02, 1.02)`
    );
  };

  const handleLocalMouseLeave = () => {
    if (interactiveWindow) return;
    setTiltTransform('perspective(1000px) rotateX(0deg) rotateY(0deg) scale3d(1, 1, 1)');
  };

  return (
    <div
      ref={containerRef}
      className={`relative flex items-center justify-center select-none group ${styles.container} ${className}`}
      onMouseMove={handleLocalMouseMove}
      onMouseLeave={handleLocalMouseLeave}
      style={{ perspective: '1000px' }}
    >
      {/* Ambient Rim Backlight: Electric Blue (#3B82F6/25) & Cyan (#38BDF8/15) */}
      <div
        aria-hidden="true"
        className={`absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 ${styles.rimBlue} rounded-full bg-[#3B82F6]/25 blur-3xl -z-10 pointer-events-none transition-transform duration-500 group-hover:scale-105`}
      />
      <div
        aria-hidden="true"
        className={`absolute top-[42%] left-[46%] -translate-x-1/2 -translate-y-1/2 ${styles.rimCyan} rounded-full bg-[#38BDF8]/15 blur-2xl -z-10 pointer-events-none`}
      />

      {/* 3D Contact Shadow & Frosted Stage Disc beneath Mascot Feet */}
      <div
        aria-hidden="true"
        className={`absolute bottom-1 left-1/2 -translate-x-1/2 ${styles.shadowDisc} rounded-full bg-black/75 blur-md pointer-events-none`}
      />
      <div
        aria-hidden="true"
        className={`absolute bottom-1.5 left-1/2 -translate-x-1/2 ${styles.pedestalRing} rounded-full bg-gradient-to-r from-[#3B82F6]/25 via-[#38BDF8]/20 to-[#6366F1]/25 blur-lg pointer-events-none`}
      />
      <div
        aria-hidden="true"
        className={`absolute bottom-2 left-1/2 -translate-x-1/2 ${styles.pedestalRing} rounded-full bg-white/[0.03] border border-white/[0.1] backdrop-blur-md shadow-[inset_0_1px_0_0_rgba(255,255,255,0.18)] pointer-events-none`}
      />

      {/* Outer 3D Parallax Tilt Container */}
      <div
        className="relative transition-transform duration-200 ease-out pointer-events-none"
        style={{ transform: tiltTransform }}
      >
        {/* Inner Continuous 5s Floating & Subtle Rotation Container */}
        <div className="animate-float">
          <img
            src="/assets/aistudio/programf-maskot_314bacd0.png"
            alt="programf 3D Mascot"
            loading="eager"
            decoding="async"
            referrerPolicy="no-referrer"
            className={`${styles.image} object-contain pointer-events-none drop-shadow-[0_22px_38px_rgba(59,130,246,0.28)]`}
            style={{
              mixBlendMode: 'lighten',
              maskImage: 'radial-gradient(circle at 50% 50%, black 64%, transparent 98%)',
              WebkitMaskImage: 'radial-gradient(circle at 50% 50%, black 64%, transparent 98%)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
