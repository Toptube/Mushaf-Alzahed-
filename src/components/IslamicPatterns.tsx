import React from 'react';

interface GirihPatternProps {
  accent: string;
  gold: string;
  variant: 'girih-star' | 'andalusian-vine' | 'lapis-lattice';
  opacity?: number;
}

/**
 * Procedural SVG Islamic geometric tessellation (inspired by Hankin polygons-in-contact
 * and Girih star strapwork) used for frames, dividers, and subtle surface texture.
 */
export const IslamicTessellationOverlay: React.FC<GirihPatternProps> = ({
  accent,
  gold,
  variant,
  opacity = 0.08,
}) => {
  const patternId = `islamic-pattern-${variant}`;

  return (
    <svg
      className="pointer-events-none absolute inset-0 w-full h-full"
      style={{ opacity }}
      aria-hidden="true"
    >
      <defs>
        {variant === 'girih-star' && (
          <pattern
            id={patternId}
            width="64"
            height="64"
            patternUnits="userSpaceOnUse"
          >
            {/* 8-pointed Rub el Hizb interlaced star */}
            <path
              d="M32 4 L40 24 L60 32 L40 40 L32 60 L24 40 L4 32 L24 24 Z"
              fill="none"
              stroke={gold}
              strokeWidth="1"
            />
            <rect
              x="16"
              y="16"
              width="32"
              height="32"
              fill="none"
              stroke={accent}
              strokeWidth="0.9"
            />
            <rect
              x="16"
              y="16"
              width="32"
              height="32"
              transform="rotate(45 32 32)"
              fill="none"
              stroke={gold}
              strokeWidth="0.9"
            />
            <circle cx="32" cy="32" r="4" fill="none" stroke={accent} strokeWidth="0.9" />
          </pattern>
        )}

        {variant === 'andalusian-vine' && (
          <pattern
            id={patternId}
            width="72"
            height="72"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M0 36 Q18 12 36 36 T72 36 M36 0 Q12 18 36 36 T36 72"
              fill="none"
              stroke={gold}
              strokeWidth="1"
            />
            <circle cx="36" cy="36" r="10" fill="none" stroke={accent} strokeWidth="0.9" />
            <polygon
              points="36,20 42,30 52,36 42,42 36,52 30,42 20,36 30,30"
              fill="none"
              stroke={gold}
              strokeWidth="0.8"
            />
          </pattern>
        )}

        {variant === 'lapis-lattice' && (
          <pattern
            id={patternId}
            width="56"
            height="56"
            patternUnits="userSpaceOnUse"
          >
            <polygon
              points="28,2 54,28 28,54 2,28"
              fill="none"
              stroke={gold}
              strokeWidth="0.9"
            />
            <polygon
              points="28,10 46,28 28,46 10,28"
              fill="none"
              stroke={accent}
              strokeWidth="0.8"
            />
            <circle cx="28" cy="28" r="2.2" fill={gold} />
          </pattern>
        )}
      </defs>
      <rect width="100%" height="100%" fill={`url(#${patternId})`} />
    </svg>
  );
};

export const GoldGradientDivider: React.FC<{
  gold: string;
  accent: string;
  withStar?: boolean;
}> = ({ gold, accent, withStar = true }) => (
  <div className="flex items-center justify-center gap-3 my-2">
    <div
      className="h-[1px] flex-1"
      style={{
        background: `linear-gradient(to left, ${gold}, transparent)`,
      }}
    />
    {withStar && (
      <svg
        viewBox="0 0 24 24"
        className="w-4 h-4 shrink-0"
        fill="none"
        aria-hidden="true"
      >
        <polygon
          points="12,1 14.8,9.2 23,12 14.8,14.8 12,23 9.2,14.8 1,12 9.2,9.2"
          fill={gold}
          fillOpacity="0.35"
          stroke={accent}
          strokeWidth="1.2"
        />
      </svg>
    )}
    <div
      className="h-[1px] flex-1"
      style={{
        background: `linear-gradient(to right, ${gold}, transparent)`,
      }}
    />
  </div>
);

export const SacredCornerArch: React.FC<{
  gold: string;
  accent: string;
  position: 'top-right' | 'top-left' | 'bottom-right' | 'bottom-left';
}> = ({ gold, accent, position }) => {
  const transformClass =
    position === 'top-right'
      ? ''
      : position === 'top-left'
        ? '-scale-x-100'
        : position === 'bottom-right'
          ? '-scale-y-100'
          : '-scale-x-100 -scale-y-100';

  const posClass =
    position === 'top-right'
      ? 'top-1.5 right-1.5'
      : position === 'top-left'
        ? 'top-1.5 left-1.5'
        : position === 'bottom-right'
          ? 'bottom-1.5 right-1.5'
          : 'bottom-1.5 left-1.5';

  return (
    <svg
      viewBox="0 0 72 72"
      className={`pointer-events-none absolute ${posClass} w-11 h-11 sm:w-14 sm:h-14 transition-transform duration-500 ease-out ${transformClass}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M2 2 H58 C42 10 34 18 28 32 C18 34 10 42 2 58 Z"
        fill={gold}
        fillOpacity="0.14"
        stroke={accent}
        strokeWidth="1.3"
      />
      <path
        d="M7 7 H42 C31 14 25 21 21 31 C15 32 10 37 7 44 Z"
        stroke={gold}
        strokeWidth="1.1"
      />
      <polygon
        points="16,9 18.5,13.5 23,16 18.5,18.5 16,23 13.5,18.5 9,16 13.5,13.5"
        fill={gold}
        fillOpacity="0.7"
      />
    </svg>
  );
};
