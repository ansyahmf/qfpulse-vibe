import { useEffect, useRef, useState } from 'react';
import { ProgramfLogo } from './ProgramfLogo';

const MASCOT_GLB_SOURCES = [
  '/assets/programf-mascot-compress.glb',
  '/assets/aistudio/programf-mascot-compress.glb',
  'https://cdn.jsdelivr.net/gh/ansyahmf/qfpulse-vibe@main/public/assets/aistudio/programf-mascot-compress.glb',
] as const;

interface ProgramfMascotProps {
  className?: string;
}

/**
 * Interactive 3D Programf Mascot Stage powered by Google <model-viewer>.
 * Renders the real .glb 3D model with transparent canvas, strict left-right rotation clamping
 * (never showing back), automatic left-right looping oscillation, and touch/drag controls.
 */
export function ProgramfMascot({ className = '' }: ProgramfMascotProps) {
  const [sourceIndex, setSourceIndex] = useState(0);
  const viewerRef = useRef<any>(null);
  const isInteractingRef = useRef(false);
  const activeSrc = MASCOT_GLB_SOURCES[sourceIndex];

  useEffect(() => {
    const el = viewerRef.current;
    if (!el) return;

    const handleError = () => {
      setSourceIndex((prev) => (prev < MASCOT_GLB_SOURCES.length - 1 ? prev + 1 : prev));
    };

    el.addEventListener('error', handleError);

    const handlePointerDown = () => {
      isInteractingRef.current = true;
    };
    const handlePointerUp = () => {
      setTimeout(() => {
        isInteractingRef.current = false;
      }, 3000);
    };

    el.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('pointerup', handlePointerUp);

    // Smooth left-right oscillation loop
    let animId: number;
    const startTime = Date.now();

    const loop = () => {
      if (viewerRef.current && !isInteractingRef.current) {
        const elapsed = (Date.now() - startTime) * 0.001;
        // Oscillate theta smoothly between -35deg and +35deg
        const theta = Math.sin(elapsed * 1.1) * 35;
        viewerRef.current.cameraOrbit = `${theta.toFixed(1)}deg 75deg 105%`;
      }
      animId = requestAnimationFrame(loop);
    };
    animId = requestAnimationFrame(loop);

    return () => {
      el.removeEventListener('error', handleError);
      el.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('pointerup', handlePointerUp);
      cancelAnimationFrame(animId);
    };
  }, [sourceIndex]);

  return (
    <div
      data-testid="programf-mascot-3d-stage"
      className={`relative z-20 overflow-visible flex items-center justify-center select-none w-48 h-56 sm:w-60 sm:h-68 md:w-72 md:h-80 ${className}`}
    >
      {/* Dual Ambient Rim Backlight: Electric Blue (#3B82F6/25) & Indigo (#6366F1/20) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 sm:w-60 sm:h-60 md:w-72 md:h-72 rounded-full bg-[#3B82F6]/25 blur-3xl -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-[44%] left-[48%] -translate-x-1/2 -translate-y-1/2 w-36 h-36 sm:w-48 sm:h-48 md:w-60 md:h-60 rounded-full bg-[#6366F1]/20 blur-3xl -z-10"
      />

      {/* Thin Soft 3D Contact Shadow & Diffused Floor Reflection beneath Robot Feet */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-2 left-1/2 -translate-x-1/2 w-32 sm:w-40 md:w-52 h-3.5 rounded-full bg-black/80 blur-md -z-10"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-1 left-1/2 -translate-x-1/2 w-36 sm:w-44 md:w-56 h-5 rounded-full bg-gradient-to-r from-[#3B82F6]/30 via-[#60A5FA]/25 to-[#6366F1]/30 blur-xl -z-10"
      />

      {/* Interactive Real 3D .glb Model Viewer with strict left/right angle limits */}
      <model-viewer
        ref={viewerRef}
        data-testid="programf-model-viewer"
        src={activeSrc}
        alt="Model 3D Interaktif Maskot programf"
        camera-controls
        disable-zoom
        camera-orbit="0deg 75deg 105%"
        min-camera-orbit="-40deg 70deg auto"
        max-camera-orbit="40deg 80deg auto"
        shadow-intensity="1.2"
        shadow-softness="0.85"
        exposure="1.15"
        interaction-prompt="none"
        touch-action="pan-y"
        loading="eager"
        className="w-full h-full bg-transparent cursor-grab active:cursor-grabbing"
      >
        <div
          slot="poster"
          className="w-full h-full flex items-center justify-center bg-transparent"
        >
          <div className="w-18 h-18 sm:w-20 sm:h-20 rounded-2xl bg-white/[0.05] backdrop-blur-xl border border-white/[0.12] flex items-center justify-center shadow-[inset_0_1px_0_0_rgba(255,255,255,0.15)] animate-pulse">
            <ProgramfLogo size={34} />
          </div>
        </div>
      </model-viewer>
    </div>
  );
}
