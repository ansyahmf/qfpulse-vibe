import { useId, useState } from 'react';

interface ProgramfLogoProps {
  size?: number;
  className?: string;
}

/**
 * Official programf mark: renders the uploaded crisp brand icon directly
 * with a geometrically faithful inline SVG fallback matching the exact p|f silhouette.
 */
export function ProgramfLogo({ size = 28, className = '' }: ProgramfLogoProps) {
  const uid = useId().replace(/:/g, '');
  const gradId = `pf-grad-${uid}`;
  const [imgFailed, setImgFailed] = useState(false);

  if (!imgFailed) {
    return (
      <img
        src="/assets/aistudio/programf-icon48_38708262.png"
        alt="programf"
        width={size}
        height={Math.round(size * 0.84)}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`object-contain select-none shrink-0 ${className}`}
        style={{ width: size, height: Math.round(size * 0.84) }}
      />
    );
  }

  return (
    <svg
      width={size}
      height={Math.round(size * 0.84)}
      viewBox="0 0 64 54"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="4" y1="6" x2="60" y2="48" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor="#3B82F6" />
          <stop offset="100%" stopColor="#6366F1" />
        </linearGradient>
      </defs>
      {/* Left: Rounded geometric 'p' */}
      <path
        d="M5 12C5 9.79086 6.79086 8 9 8H17C24.732 8 30 13.4 30 21.5C30 29.6 24.732 35 17 35H13.5V30.5C13.5 28.8 14.8 27.5 16.5 27.5H17C20.5 27.5 22.8 25.1 22.8 21.5C22.8 17.9 20.5 15.5 17 15.5H12.2V47.5C12.2 49.4 10.6 51 8.6 51C6.6 51 5 49.4 5 47.5V12Z"
        fill={`url(#${gradId})`}
      />
      {/* Center: Quarter-rounded vertical capsule */}
      <path
        d="M32.5 19.5C32.5 14.8 36 11.2 40.5 11.2V29.5C40.5 31.7 38.7 33.5 36.5 33.5C34.3 33.5 32.5 31.7 32.5 29.5V19.5Z"
        fill={`url(#${gradId})`}
      />
      {/* Right: Rounded geometric 'f' stem & top bar */}
      <path
        d="M43.5 6.5C43.5 4.3 45.3 2.5 47.5 2.5H61.5V6.5C61.5 9.5 59.1 11.8 56.1 11.8H51V39.5C51 41.7 49.2 43.5 47.2 43.5C45.2 43.5 43.5 41.7 43.5 39.5V6.5Z"
        fill={`url(#${gradId})`}
      />
      {/* Right: Leaf petal crossbar */}
      <path
        d="M53.2 21.2C53.2 16.4 57.1 13.5 62 13.5V16.8C62 21.6 58.1 24.5 53.2 24.5V21.2Z"
        fill={`url(#${gradId})`}
      />
    </svg>
  );
}
