import { ProgramfLogo } from './ProgramfLogo';

interface FooterProps {
  compact?: boolean;
}

export function Footer({ compact = false }: FooterProps) {
  return (
    <footer
      className={
        compact
          ? 'relative z-10 mt-auto border-t border-white/[0.06] bg-[#0A0D12]/60 backdrop-blur-md'
          : 'relative z-10 mt-12 border-t border-white/[0.07]'
      }
    >
      <div
        className={`mx-auto max-w-[1400px] px-4 sm:px-6 lg:px-8 flex flex-col md:flex-row md:items-center justify-between ${
          compact ? 'py-3 sm:py-3.5 gap-2' : 'py-7 gap-5'
        }`}
      >
        <div className="flex items-center gap-2.5 shrink-0">
          <ProgramfLogo size={compact ? 20 : 24} />
          <div className="flex items-baseline gap-2">
            <span className="font-audiowave text-xs sm:text-sm text-[#F8FAFC]">pfPulse</span>
            <span className="text-xs text-[#94A3B8]">by programf</span>
          </div>
        </div>

        <p className="text-[11px] sm:text-xs text-[#94A3B8] leading-snug max-w-2xl md:text-right">
          Disclaimer: Proyeksi harga dan tingkat probabilitas dihasilkan oleh AI berbasis data
          pasar publik sebagai referensi analisis teknikal, bukan saran finansial mutlak.
        </p>
      </div>
    </footer>
  );
}
