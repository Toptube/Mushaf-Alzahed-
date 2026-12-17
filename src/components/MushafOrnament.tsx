import React from 'react';
import {
  ArrowDown,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Film,
  Search,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { toArabicIndicDigits } from '../data/quranFallback';
import { BorderStyleId, MushafTheme, SurahInfo } from '../types/mushaf';
import {
  GoldGradientDivider,
  IslamicTessellationOverlay,
} from './IslamicPatterns';

interface MushafPageFrameProps {
  borderId: BorderStyleId;
  theme: MushafTheme;
  pageNumber: number;
  surahName: string;
  juzName: string;
  pureFocusMode: boolean;
  pageZoom?: number;
  autoScrollSpeed?: number;
  bookSpineSide?: 'right' | 'left' | 'none';
  showControlsInFrame?: boolean;
  hideFooterControls?: boolean;
  onOpenSearch?: () => void;
  onOpenJuz?: () => void;
  onOpenMenu?: () => void;
  onOpenStudio?: () => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onToggleFocus?: () => void;
  onCycleAutoScroll?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
  children: React.ReactNode;
  compact?: boolean;
}

/**
 * 6 Distinct, Vivid Islamic Illuminated Mushaf Border Ribbon SVGs
 */
function buildTazheebRibbonSvg(
  borderId: BorderStyleId,
  accent: string,
  gold: string,
  secondary: string,
  pageBg: string,
): string {
  if (borderId === 'ottoman-floral') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
      <rect width='48' height='48' fill='#103E52'/>
      <rect x='2' y='2' width='44' height='44' fill='none' stroke='${gold}' stroke-width='1.4'/>
      <path d='M24 4 C29 14 34 14 44 24 C34 34 29 34 24 44 C19 34 14 34 4 24 C14 14 19 14 24 4 Z' fill='#8C2332' fill-opacity='0.88' stroke='${gold}' stroke-width='1.3'/>
      <circle cx='24' cy='24' r='6.5' fill='#1A6D7E' stroke='${gold}' stroke-width='1.2'/>
      <circle cx='24' cy='24' r='2.5' fill='#F9E7A8'/>
      <circle cx='8' cy='8' r='2.4' fill='${gold}'/>
      <circle cx='40' cy='8' r='2.4' fill='${gold}'/>
      <circle cx='8' cy='40' r='2.4' fill='${gold}'/>
      <circle cx='40' cy='40' r='2.4' fill='${gold}'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  if (borderId === 'andalusian-vine') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='46' height='46' viewBox='0 0 46 46'>
      <rect width='46' height='46' fill='${accent}' fill-opacity='0.24'/>
      <path d='M0 23 Q11.5 6 23 23 T46 23' fill='none' stroke='${gold}' stroke-width='2.2'/>
      <path d='M23 0 Q6 11.5 23 23 T23 46' fill='none' stroke='${accent}' stroke-width='2'/>
      <path d='M12 12 Q23 18 34 12 Q28 23 34 34 Q23 28 12 34 Q18 23 12 12 Z' fill='${secondary}' fill-opacity='0.48' stroke='${gold}' stroke-width='1.2'/>
      <circle cx='23' cy='23' r='4.5' fill='${gold}'/>
      <circle cx='23' cy='23' r='2' fill='${pageBg}'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  if (borderId === 'islamic-girih') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='42' height='42' viewBox='0 0 42 42'>
      <rect width='42' height='42' fill='#142D4C'/>
      <polygon points='21,2 26,16 40,21 26,26 21,40 16,26 2,21 16,16' fill='${gold}' fill-opacity='0.82' stroke='#F9ECC2' stroke-width='1'/>
      <rect x='13' y='13' width='16' height='16' fill='#1E4E6E' stroke='${gold}' stroke-width='1.4' transform='rotate(45 21 21)'/>
      <circle cx='21' cy='21' r='4' fill='${accent}' stroke='#F9ECC2' stroke-width='1'/>
      <circle cx='5' cy='5' r='2' fill='${gold}'/>
      <circle cx='37' cy='5' r='2' fill='${gold}'/>
      <circle cx='5' cy='37' r='2' fill='${gold}'/>
      <circle cx='37' cy='37' r='2' fill='${gold}'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  if (borderId === 'mamluk-geometric') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'>
      <rect width='44' height='44' fill='#3B2A15'/>
      <path d='M0 11 H44 M0 33 H44 M11 0 V44 M33 0 V44' stroke='${gold}' stroke-width='1.8' stroke-opacity='0.72'/>
      <polygon points='22,5 32,12 39,22 32,32 22,39 12,32 5,22 12,12' fill='#6A4A23' stroke='#E9C46A' stroke-width='1.5'/>
      <polygon points='22,12 28,22 22,32 16,22' fill='${accent}' stroke='#E9C46A' stroke-width='1'/>
      <circle cx='22' cy='22' r='2.8' fill='#FDF2D0'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  if (borderId === 'mihrab-nabawi') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48'>
      <rect width='48' height='48' fill='#0D452D'/>
      <path d='M4 44 V22 Q24 2 44 22 V44' fill='#156241' stroke='${gold}' stroke-width='1.8'/>
      <path d='M12 44 V26 Q24 12 36 26 V44' fill='none' stroke='#F3DF98' stroke-width='1.2'/>
      <circle cx='24' cy='24' r='3.5' fill='${gold}'/>
      <circle cx='6' cy='6' r='2' fill='${gold}'/>
      <circle cx='42' cy='6' r='2' fill='${gold}'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  if (borderId === 'maghribi-knot') {
    const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'>
      <rect width='44' height='44' fill='#163E7A'/>
      <rect x='3' y='3' width='38' height='38' fill='none' stroke='${gold}' stroke-width='1.6'/>
      <rect x='11' y='11' width='22' height='22' fill='#1F529B' stroke='#F7DF9C' stroke-width='1.3' transform='rotate(45 22 22)'/>
      <rect x='14' y='14' width='16' height='16' fill='#C57B1C' fill-opacity='0.82' stroke='#FAF0CA' stroke-width='1.1'/>
      <circle cx='22' cy='22' r='3' fill='#FAF0CA'/>
    </svg>`;
    return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
  }

  // royal-madinah default: vivid jewel-toned Medinan Tazheeb medallion tile
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='44' height='44' viewBox='0 0 44 44'>
    <rect width='44' height='44' fill='${accent}' fill-opacity='0.28'/>
    <rect x='2' y='2' width='40' height='40' fill='none' stroke='${gold}' stroke-width='1.4'/>
    <polygon points='22,3 27,17 41,22 27,27 22,41 17,27 3,22 17,17' fill='${secondary}' fill-opacity='0.76' stroke='${gold}' stroke-width='1.3'/>
    <circle cx='22' cy='22' r='6.5' fill='${accent}' stroke='${gold}' stroke-width='1.2'/>
    <circle cx='22' cy='22' r='2.6' fill='#FAF0CA'/>
    <circle cx='7' cy='7' r='2.2' fill='${gold}'/>
    <circle cx='37' cy='7' r='2.2' fill='${gold}'/>
    <circle cx='7' cy='37' r='2.2' fill='${gold}'/>
    <circle cx='37' cy='37' r='2.2' fill='${gold}'/>
  </svg>`;
  return `url("data:image/svg+xml,${encodeURIComponent(svg)}")`;
}

function CornerMedallion({
  borderId,
  gold,
  accent,
  position,
}: {
  borderId: BorderStyleId;
  gold: string;
  accent: string;
  position: 'tr' | 'tl' | 'br' | 'bl';
}) {
  if (borderId === 'minimal-focus') return null;

  const posClasses =
    position === 'tr'
      ? 'top-0.5 right-0.5'
      : position === 'tl'
        ? 'top-0.5 left-0.5 -scale-x-100'
        : position === 'br'
          ? 'bottom-0.5 right-0.5 -scale-y-100'
          : 'bottom-0.5 left-0.5 -scale-x-100 -scale-y-100';

  if (borderId === 'mihrab-nabawi') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={`pointer-events-none absolute w-5 h-5 sm:w-6 sm:h-6 z-20 ${posClasses}`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 2 H26 Q14 14 2 26 Z"
          fill="#115E3C"
          stroke={gold}
          strokeWidth="1.6"
        />
        <circle cx="8.5" cy="8.5" r="2.6" fill="#F9E7A8" />
      </svg>
    );
  }

  if (borderId === 'maghribi-knot') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={`pointer-events-none absolute w-5 h-5 sm:w-6 sm:h-6 z-20 ${posClasses}`}
        fill="none"
        aria-hidden="true"
      >
        <rect x="2" y="2" width="18" height="18" fill="#163E7A" stroke={gold} strokeWidth="1.5" />
        <rect x="6" y="6" width="10" height="10" fill="#C57B1C" stroke="#FAF0CA" strokeWidth="1" />
      </svg>
    );
  }

  if (borderId === 'ottoman-floral') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={`pointer-events-none absolute w-5 h-5 sm:w-6 sm:h-6 z-20 ${posClasses}`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 2 H26 C18 11 11 18 2 26 Z"
          fill="#8C2332"
          stroke={gold}
          strokeWidth="1.6"
        />
        <circle cx="9" cy="9" r="3" fill="#F9E7A8" />
      </svg>
    );
  }

  if (borderId === 'islamic-girih' || borderId === 'mamluk-geometric') {
    return (
      <svg
        viewBox="0 0 36 36"
        className={`pointer-events-none absolute w-5 h-5 sm:w-6 sm:h-6 z-20 ${posClasses}`}
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M2 2 H24 L17 9 L9 17 L2 24 Z"
          fill={gold}
          fillOpacity="0.88"
          stroke={accent}
          strokeWidth="1.4"
        />
        <rect x="4" y="4" width="6" height="6" fill={accent} stroke="#FAF0CA" strokeWidth="1" />
      </svg>
    );
  }

  return (
    <svg
      viewBox="0 0 36 36"
      className={`pointer-events-none absolute w-5 h-5 sm:w-6 sm:h-6 z-20 ${posClasses}`}
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3 3 H22 Q13 13 3 22 Z"
        fill={accent}
        fillOpacity="0.85"
        stroke={gold}
        strokeWidth="1.6"
      />
      <circle cx="8.5" cy="8.5" r="2.6" fill={gold} />
    </svg>
  );
}

function PointedCartouche({
  label,
  theme,
  onClick,
}: {
  label: string;
  theme: MushafTheme;
  onClick?: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="relative inline-flex items-center justify-center px-2.5 sm:px-4 py-0.5 rounded-full border text-[11px] sm:text-xs font-bold whitespace-nowrap cursor-pointer transition-transform hover:scale-[1.02] truncate max-w-[140px] sm:max-w-none"
      style={{
        backgroundColor: theme.pageBg,
        borderColor: theme.goldAccent,
        color: theme.inkColor,
        boxShadow: `0 2px 6px ${theme.goldAccent}2E, inset 0 0 0 1px ${theme.accent}33`,
        fontFamily: 'var(--font-quran-amiri)',
      }}
    >
      <span
        className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full ml-1 shrink-0"
        style={{ backgroundColor: theme.goldAccent }}
      />
      <span className="truncate">{label}</span>
      <span
        className="w-1 h-1 sm:w-1.5 sm:h-1.5 rounded-full mr-1 shrink-0"
        style={{ backgroundColor: theme.goldAccent }}
      />
    </button>
  );
}

export const MushafPageFrame: React.FC<MushafPageFrameProps> = ({
  borderId,
  theme,
  pageNumber,
  surahName,
  juzName,
  pureFocusMode,
  pageZoom = 1,
  autoScrollSpeed = 0,
  bookSpineSide = 'none',
  showControlsInFrame = true,
  hideFooterControls = false,
  onOpenSearch,
  onOpenJuz,
  onOpenMenu: _onOpenMenu,
  onOpenStudio,
  onPrevPage,
  onNextPage,
  onToggleFocus,
  onCycleAutoScroll,
  onZoomIn,
  onZoomOut,
  children,
  compact = false,
}) => {
  const isGlass = theme.surfaceStyle === 'glass';
  const isParchment = theme.surfaceStyle === 'parchment';
  const isMihrabArch = theme.surfaceStyle === 'mihrab-arch';
  const isMinimal = borderId === 'minimal-focus';
  const isFatihahOpening = pageNumber === 1 && !isMinimal;

  const ribbonBg = isMinimal
    ? 'none'
    : buildTazheebRibbonSvg(
        borderId,
        theme.accent,
        theme.goldAccent,
        theme.secondaryAccent,
        theme.pageBg,
      );

  const spineGradient =
    bookSpineSide === 'right'
      ? 'linear-gradient(to right, rgba(0,0,0,0.24) 0%, rgba(0,0,0,0.08) 18px, transparent 54px)'
      : bookSpineSide === 'left'
        ? 'linear-gradient(to left, rgba(0,0,0,0.24) 0%, rgba(0,0,0,0.08) 18px, transparent 54px)'
        : 'none';

  // Inner paper frame ring varies per borderId so every ornamental border transforms the frame look
  const innerRingColor =
    borderId === 'ottoman-floral'
      ? '#8C2332'
      : borderId === 'islamic-girih'
        ? '#1A4B73'
        : borderId === 'mamluk-geometric'
          ? '#6A4A23'
          : borderId === 'mihrab-nabawi'
            ? '#115E3C'
            : borderId === 'maghribi-knot'
              ? '#163E7A'
              : theme.accent;

  const innerFrameRadius =
    borderId === 'islamic-girih' ||
    borderId === 'mamluk-geometric' ||
    borderId === 'maghribi-knot'
      ? 'rounded-sm'
      : borderId === 'ottoman-floral' || borderId === 'andalusian-vine'
        ? 'rounded-2xl'
        : borderId === 'mihrab-nabawi'
          ? 'rounded-t-[26px] rounded-b-lg'
          : 'rounded-lg';

  return (
    <div
      className={`relative w-full max-w-full h-full flex flex-col overflow-hidden rounded-xl transition-all duration-300 select-text ${
        isGlass ? 'backdrop-blur-xl' : ''
      }`}
      style={{
        backgroundColor: theme.pageBg,
        color: theme.inkColor,
        border: `2px solid ${theme.goldAccent}`,
        boxShadow: isGlass
          ? '0 22px 60px -15px rgba(0,0,0,0.65), inset 0 1px 0 rgba(255,255,255,0.1)'
          : theme.isDark
            ? '0 22px 54px -15px rgba(0,0,0,0.72)'
            : '0 16px 44px -14px rgba(38, 48, 22, 0.22)',
        backgroundImage: ribbonBg,
        backgroundRepeat: 'repeat',
        padding: isMinimal
          ? compact
            ? '8px'
            : '10px'
          : compact
            ? '11px'
            : 'clamp(11px, 1.8vw, 18px)',
      }}
    >
      {/* Realistic Spine Crease Shadow */}
      {bookSpineSide !== 'none' && (
        <div
          className="pointer-events-none absolute inset-0 z-20"
          style={{ backgroundImage: spineGradient }}
        />
      )}

      {/* Top Ornamental Bar Embedded Directly in Frame */}
      {showControlsInFrame && (
        <div className="relative z-10 shrink-0 flex items-center justify-between gap-1.5 pb-1.5 px-0.5">
          <div className="flex items-center gap-1.5 min-w-0">
            {!pureFocusMode && onOpenSearch && (
              <button
                type="button"
                onClick={onOpenSearch}
                title="بحث وفهرس السور"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center shrink-0 cursor-pointer transition-transform hover:scale-105"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <Search className="w-3.5 h-3.5" />
              </button>
            )}
            <PointedCartouche
              label={`سُورَةُ ${surahName}`}
              theme={theme}
              onClick={onOpenSearch}
            />
          </div>

          <div className="flex items-center gap-1.5 min-w-0">
            <PointedCartouche
              label={juzName}
              theme={theme}
              onClick={onOpenJuz || onOpenSearch}
            />
          </div>
        </div>
      )}

      {/* Non-scrolling Ornamental Border Shell containing Pinned Corners + Scrollable Text Area */}
      <div
        className={`relative z-10 flex-1 min-h-0 w-full max-w-full flex flex-col overflow-hidden ${innerFrameRadius}`}
        style={{
          backgroundColor: theme.pageBg,
          border: `2px solid ${innerRingColor}`,
          boxShadow: `inset 0 0 0 2px ${theme.pageBg}, inset 0 0 0 4px ${theme.goldAccent}`,
        }}
      >
        <CornerMedallion
          borderId={borderId}
          gold={theme.goldAccent}
          accent={innerRingColor}
          position="tr"
        />
        <CornerMedallion
          borderId={borderId}
          gold={theme.goldAccent}
          accent={innerRingColor}
          position="tl"
        />
        <CornerMedallion
          borderId={borderId}
          gold={theme.goldAccent}
          accent={innerRingColor}
          position="br"
        />
        <CornerMedallion
          borderId={borderId}
          gold={theme.goldAccent}
          accent={innerRingColor}
          position="bl"
        />

        {!isMinimal && (
          <IslamicTessellationOverlay
            accent={innerRingColor}
            gold={theme.goldAccent}
            variant={
              borderId === 'andalusian-vine'
                ? 'andalusian-vine'
                : borderId === 'islamic-girih'
                  ? 'lapis-lattice'
                  : theme.patternVariant
            }
            opacity={isGlass ? 0.032 : isParchment ? 0.022 : 0.015}
          />
        )}

        {/* Architectural Mihrab Arch Crest when using Rawda / Mihrab Theme */}
        {isMihrabArch && !isMinimal && (
          <div className="relative z-10 shrink-0 flex justify-center pt-1 pb-0.5 pointer-events-none">
            <svg viewBox="0 0 280 28" className="w-48 sm:w-64 h-5 sm:h-6" fill="none" aria-hidden="true">
              <path
                d="M10 26 C55 26 95 6 140 2 C185 6 225 26 270 26"
                stroke={theme.goldAccent}
                strokeWidth="1.8"
                fill={theme.accent}
                fillOpacity="0.14"
              />
              <circle cx="140" cy="14" r="4" fill={theme.goldAccent} />
            </svg>
          </div>
        )}

        <div
          data-mushaf-scroll="true"
          className="relative z-10 flex-1 min-h-0 w-full max-w-full overflow-y-auto overflow-x-hidden"
          style={{
            padding: compact
              ? '14px 16px'
              : 'clamp(16px, 2.4vw, 28px) clamp(18px, 3vw, 32px)',
          }}
        >
          {/* Special Illuminated Opening Medallion Frame for Al-Fatihah */}
          {isFatihahOpening ? (
            <div
              className="relative z-10 rounded-2xl border-2 px-3 py-3 sm:px-6 sm:py-5 my-0.5 min-h-full flex flex-col justify-center"
              style={{
                borderColor: theme.goldAccent,
                backgroundColor: theme.pageInnerBg,
                boxShadow: `inset 0 0 0 3px ${theme.pageBg}, inset 0 0 0 5px ${innerRingColor}77`,
              }}
            >
              <div className="flex flex-col items-center mb-2">
                <svg
                  viewBox="0 0 240 44"
                  className="w-36 sm:w-52 h-8"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M10 38 C50 38 78 12 120 4 C162 12 190 38 230 38 Z"
                    fill={innerRingColor}
                    fillOpacity="0.18"
                    stroke={theme.goldAccent}
                    strokeWidth="1.8"
                  />
                  <polygon
                    points="120,6 126,18 138,20 126,24 120,36 114,24 102,20 114,18"
                    fill={theme.goldAccent}
                  />
                </svg>
              </div>

              <div className="relative z-10 w-full max-w-full overflow-hidden">
                {children}
              </div>

              <div className="flex justify-center mt-2">
                <svg
                  viewBox="0 0 180 34"
                  className="w-32 sm:w-44 h-6"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M12 4 C48 4 70 24 90 30 C110 24 132 4 168 4"
                    stroke={theme.goldAccent}
                    strokeWidth="1.6"
                    fill={innerRingColor}
                    fillOpacity="0.15"
                  />
                  <circle cx="90" cy="18" r="4.5" fill={theme.goldAccent} />
                </svg>
              </div>
            </div>
          ) : (
            <div className="relative z-10 w-full max-w-full">{children}</div>
          )}
        </div>
      </div>

      {/* Bottom Ornamental Bar Embedded in Frame (hidden while audio player bar is active) */}
      {showControlsInFrame && !hideFooterControls && (
        <div className="relative z-10 shrink-0 pt-1.5 px-0.5 flex items-center justify-between gap-1.5">
          <div className="flex items-center gap-1">
            {onPrevPage && (
              <button
                type="button"
                onClick={onPrevPage}
                disabled={pageNumber <= 1}
                title="الصفحة السابقة"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center disabled:opacity-35 cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            )}
            {onToggleFocus && (
              <button
                type="button"
                onClick={onToggleFocus}
                title={pureFocusMode ? 'إظهار الأدوات' : 'وضع الخشوع (إخفاء الأزرار)'}
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                {pureFocusMode ? (
                  <EyeOff className="w-3.5 h-3.5" />
                ) : (
                  <Eye className="w-3.5 h-3.5" />
                )}
              </button>
            )}
            {!pureFocusMode && onCycleAutoScroll && (
              <button
                type="button"
                onClick={onCycleAutoScroll}
                title="التمرير التلقائي السلس أثناء القراءة"
                className="h-7 sm:h-8 px-2 rounded-full border flex items-center justify-center gap-0.5 text-[10px] font-bold tabular-nums cursor-pointer"
                style={{
                  backgroundColor: autoScrollSpeed > 0 ? theme.accent : theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: autoScrollSpeed > 0 ? theme.pageBg : theme.accent,
                }}
              >
                <ArrowDown className="w-3 h-3" />
                {autoScrollSpeed > 0 && <span>{toArabicIndicDigits(autoScrollSpeed)}×</span>}
              </button>
            )}
            {!pureFocusMode && onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                title="استوديو الزاهد"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <Film className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={onOpenSearch}
            title="الانتقال إلى صفحة"
            className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full border text-[11px] sm:text-xs font-bold tabular-nums cursor-pointer shrink-0"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.goldAccent,
              color: theme.accent,
              boxShadow: `0 2px 6px ${theme.goldAccent}2E`,
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{toArabicIndicDigits(pageNumber)}</span>
          </button>

          <div className="flex items-center gap-1">
            {!pureFocusMode && onZoomOut && onZoomIn && (
              <div
                className="inline-flex items-center rounded-full border px-1 py-0.5 text-[10px] sm:text-[11px] font-semibold tabular-nums"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <button
                  type="button"
                  onClick={onZoomOut}
                  title="تصغير الصفحة"
                  className="p-0.5 sm:p-1 cursor-pointer"
                >
                  <ZoomOut className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
                <span className="px-0.5">{Math.round(pageZoom * 100)}٪</span>
                <button
                  type="button"
                  onClick={onZoomIn}
                  title="تكبير الصفحة"
                  className="p-0.5 sm:p-1 cursor-pointer"
                >
                  <ZoomIn className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
                </button>
              </div>
            )}

            {onNextPage && (
              <button
                type="button"
                onClick={onNextPage}
                disabled={pageNumber >= 604}
                title="الصفحة التالية"
                className="w-7 h-7 sm:w-8 sm:h-8 rounded-full border flex items-center justify-center disabled:opacity-35 cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export const SurahBanner: React.FC<{
  surah: SurahInfo;
  theme: MushafTheme;
  showBismillah?: boolean;
  fontFamily: string;
}> = ({ surah, theme, showBismillah = true, fontFamily }) => {
  return (
    <div className="my-2 first:mt-0 w-full max-w-full overflow-hidden">
      <div
        className="relative overflow-hidden rounded-xl border-2 px-4 py-1.5 flex items-center justify-between gap-3"
        style={{
          backgroundColor: theme.bannerBg,
          borderColor: theme.bannerBorder,
          boxShadow: `0 3px 10px ${theme.goldAccent}2E`,
        }}
      >
        <svg
          viewBox="0 0 40 40"
          className="w-5 h-5 sm:w-6 sm:h-6 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="20,3 25,15 37,20 25,25 20,37 15,25 3,20 15,15"
            stroke={theme.goldAccent}
            strokeWidth="1.6"
            fill={theme.goldAccent}
            fillOpacity="0.22"
          />
          <circle cx="20" cy="20" r="3.2" fill={theme.goldAccent} />
        </svg>

        <div className="text-center flex-1 min-w-0">
          <div
            className="text-lg sm:text-2xl font-bold leading-snug truncate"
            style={{ fontFamily, color: '#FAF4E4' }}
          >
            سُورَةُ {surah.nameArabic}
          </div>
        </div>

        <svg
          viewBox="0 0 40 40"
          className="w-5 h-5 sm:w-6 sm:h-6 shrink-0"
          fill="none"
          aria-hidden="true"
        >
          <polygon
            points="20,3 25,15 37,20 25,25 20,37 15,25 3,20 15,15"
            stroke={theme.goldAccent}
            strokeWidth="1.6"
            fill={theme.goldAccent}
            fillOpacity="0.22"
          />
          <circle cx="20" cy="20" r="3.2" fill={theme.goldAccent} />
        </svg>
      </div>

      {showBismillah && surah.bismillahPre && (
        <div className="pt-1.5 pb-1">
          <div
            className="text-center text-lg sm:text-2xl quran-text-render"
            style={{ fontFamily, color: theme.inkColor }}
          >
            بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
          </div>
          <GoldGradientDivider
            gold={theme.goldAccent}
            accent={theme.accent}
            withStar={false}
          />
        </div>
      )}
    </div>
  );
};

export const AyahRosette: React.FC<{
  verseNumber: number;
  theme: MushafTheme;
  isActive?: boolean;
}> = ({ verseNumber, theme, isActive = false }) => {
  const digits = toArabicIndicDigits(verseNumber);
  const numFontScale =
    verseNumber >= 100 ? '0.42em' : verseNumber >= 10 ? '0.48em' : '0.56em';

  return (
    <span
      className="relative inline-flex items-center justify-center w-[1.78em] h-[1.78em] shrink-0 mx-1 align-middle select-none transition-transform duration-200"
      style={{
        fontFamily: 'var(--font-quran-amiri)',
        transform: isActive ? 'scale(1.06)' : 'scale(1)',
      }}
      title={`الآية ${digits}`}
    >
      <svg
        viewBox="0 0 40 40"
        className="w-full h-full pointer-events-none"
        fill="none"
        aria-hidden="true"
      >
        {/* 8-lobed ornate Islamic Quranic Ayah medallion */}
        <path
          d="M20 2 L24 7 L31 6 L32 13 L38 17 L34 23 L37 30 L30 32 L26 38 L20 35 L14 38 L10 32 L3 30 L6 23 L2 17 L8 13 L9 6 L16 7 Z"
          fill={isActive ? theme.accent : theme.pageInnerBg}
          stroke={isActive ? theme.goldAccent : theme.goldAccent}
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
        <circle
          cx="20"
          cy="20"
          r="12.2"
          fill={isActive ? theme.accent : theme.pageBg}
          stroke={isActive ? '#FAF0CA' : theme.accent}
          strokeWidth="1.1"
        />
      </svg>
      <span
        className="absolute inset-0 flex items-center justify-center font-bold leading-none tabular-nums"
        style={{
          fontSize: numFontScale,
          color: isActive ? '#FAF4E4' : theme.inkColor,
          WebkitTextStrokeWidth: '0px',
          paddingTop: '0.06em',
        }}
      >
        {digits}
      </span>
    </span>
  );
};

export const SajdahMarkGlyph: React.FC<{
  theme: MushafTheme;
  onClick?: (e: React.MouseEvent) => void;
}> = ({ theme, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title="موضع سجدة التلاوة (اضغط للتفصيل)"
    className="inline-flex items-center justify-center w-[1.28em] h-[1.28em] mx-0.5 align-middle cursor-pointer transition-transform hover:scale-110"
  >
    <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
      <path
        d="M7 27 V14 Q16 3 25 14 V27 Z"
        fill={theme.ayahHighlight}
        stroke={theme.goldAccent}
        strokeWidth="2"
      />
      <circle cx="16" cy="17" r="2.6" fill={theme.accent} />
      <path d="M5 27 H27" stroke={theme.accent} strokeWidth="2.2" />
    </svg>
  </button>
);

export const MutashabihMarkGlyph: React.FC<{
  theme: MushafTheme;
  onClick?: (e: React.MouseEvent) => void;
}> = ({ theme, onClick }) => (
  <button
    type="button"
    onClick={onClick}
    title="علامة متشابهات الحفاظ (اضغط للمقارنة)"
    className="inline-flex items-center justify-center w-[1.18em] h-[1.18em] mx-0.5 align-middle cursor-pointer transition-transform hover:scale-110"
  >
    <svg viewBox="0 0 32 32" className="w-full h-full" fill="none" aria-hidden="true">
      <polygon
        points="11,5 17,16 11,27 5,16"
        fill={theme.ayahHighlight}
        stroke={theme.goldAccent}
        strokeWidth="1.9"
      />
      <polygon
        points="21,5 27,16 21,27 15,16"
        fill={theme.ayahHighlight}
        stroke={theme.accent}
        strokeWidth="1.9"
      />
    </svg>
  </button>
);

export const TajweedLegendBar: React.FC<{
  theme: MushafTheme;
  showTajweedColors?: boolean;
  onOpenRules?: (tab: 'tajweed' | 'waqf' | 'sajdah') => void;
}> = ({ theme, showTajweedColors = true, onOpenRules }) => {
  const rules = [
    { label: 'غنة وإخفاء', color: theme.isDark ? '#4ADE80' : '#15803D' },
    { label: 'قلقلة', color: theme.isDark ? '#38BDF8' : '#0369A1' },
    { label: 'مد لازم / واجب', color: theme.isDark ? '#F87171' : '#B91C1C' },
    { label: 'إدغام بغنة', color: theme.isDark ? '#C084FC' : '#7E22CE' },
    { label: 'تفخيم / صلة', color: theme.isDark ? '#FBBF24' : '#B45309' },
  ];

  return (
    <div
      className="mt-3 pt-2 border-t flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px]"
      style={{ borderColor: theme.surfaceBorder, color: theme.mutedText }}
    >
      {showTajweedColors && (
        <>
          <span className="font-bold" style={{ color: theme.accent }}>
            أحكام التجويد:
          </span>
          {rules.map((r) => (
            <span key={r.label} className="inline-flex items-center gap-1">
              <span
                className="w-2.5 h-2.5 rounded-sm inline-block shrink-0"
                style={{ backgroundColor: r.color }}
              />
              <span>{r.label}</span>
            </span>
          ))}
        </>
      )}

      {/* Marginal Quranic Symbol Key (Zero non-Quran text inside Ayahs) */}
      <span className="inline-flex items-center gap-1">
        <svg viewBox="0 0 32 32" className="w-3.5 h-3.5 shrink-0" fill="none">
          <path
            d="M7 27 V14 Q16 3 25 14 V27 Z"
            fill={theme.ayahHighlight}
            stroke={theme.goldAccent}
            strokeWidth="2"
          />
          <circle cx="16" cy="17" r="2.6" fill={theme.accent} />
        </svg>
        <span>سجدة تلاوة</span>
      </span>

      <span className="inline-flex items-center gap-1">
        <svg viewBox="0 0 32 32" className="w-3.5 h-3.5 shrink-0" fill="none">
          <polygon
            points="11,5 17,16 11,27 5,16"
            fill={theme.ayahHighlight}
            stroke={theme.goldAccent}
            strokeWidth="1.9"
          />
          <polygon
            points="21,5 27,16 21,27 15,16"
            fill={theme.ayahHighlight}
            stroke={theme.accent}
            strokeWidth="1.9"
          />
        </svg>
        <span>علامة المتشابه</span>
      </span>

      {onOpenRules && (
        <button
          type="button"
          onClick={() => onOpenRules('tajweed')}
          className="px-2 py-0.5 rounded-lg border font-bold cursor-pointer transition-opacity hover:opacity-90"
          style={{
            backgroundColor: theme.surfaceBg,
            borderColor: theme.goldAccent,
            color: theme.accent,
          }}
        >
          أحكام التلاوة والوقفات
        </button>
      )}
    </div>
  );
};

