import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Award,
  Bookmark,
  BookOpen,
  Check,
  Compass,
  Copy,
  EyeOff,
  FileText,
  Film,
  GitCompare,
  Play,
  Settings,
  Share2,
  Volume2,
  X,
} from 'lucide-react';
import {
  getJuzForPage,
  getSurahForPage,
  SURAHS,
  toArabicIndicDigits,
} from '../data/quranFallback';
import { getMutashabihatForVerse } from '../data/mutashabihat';
import { getSajdahForVerse } from '../data/tajweedAndSajdah';
import { QURAN_FONTS, RIWAYAT_OPTIONS } from '../data/themes';
import {
  MushafPageData,
  MushafSettings,
  MushafTheme,
  QuranVerse,
  QuranWord,
} from '../types/mushaf';
import {
  AyahRosette,
  MushafPageFrame,
  MutashabihMarkGlyph,
  SajdahMarkGlyph,
  SurahBanner,
  TajweedLegendBar,
} from './MushafOrnament';

interface MushafPage2DProps {
  pageData: MushafPageData;
  theme: MushafTheme;
  settings: MushafSettings;
  activeVerseKey: string | null;
  playingVerseKey: string | null;
  activeWordPosition?: number | null;
  popoverVerseKey: string | null;
  bookmarkedKeys: Set<string>;
  riwayahTexts?: Record<string, string>;
  bookSpineSide?: 'right' | 'left' | 'none';
  showControlsInFrame?: boolean;
  hideFooterControls?: boolean;
  compact?: boolean;
  onSelectVerse: (verse: QuranVerse) => void;
  onDismissPopover: () => void;
  onOpenTafsir: (verse: QuranVerse) => void;
  onPlayVerse: (verse: QuranVerse) => void;
  onToggleBookmark: (verse: QuranVerse) => void;
  onInspectWord?: (word: QuranWord, verse: QuranVerse) => void;
  onOpenMutashabihat?: (verse: QuranVerse) => void;
  onOpenStudio?: (verse: QuranVerse) => void;
  onOpenTajweedRules?: (tab?: 'tajweed' | 'waqf' | 'sajdah') => void;
  onCycleAutoScroll?: () => void;
  onResetRiwayah?: () => void;
  onOpenSearch?: () => void;
  onOpenJuz?: () => void;
  onOpenMenu?: () => void;
  onOpenHifzKhatmah?: () => void;
  onDisableHifz?: () => void;
  onPrevPage?: () => void;
  onNextPage?: () => void;
  onToggleFocus?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
}

interface TajweedSegment {
  text: string;
  rule?: string;
}

function stripEndDigits(text: string): string {
  return text.replace(/[\s\u06DD\u0660-\u0669\u06F0-\u06F90-9۝]+$/g, '').trim();
}

function parseTajweedMarkup(raw: string): TajweedSegment[] {
  const segments: TajweedSegment[] = [];
  const regex =
    /<tajweed\s+class=([^>\s]+)>([^<]*)<\/tajweed>|<span\s+class=([^>\s]+)>([^<]*)<\/span>/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;

  while ((match = regex.exec(raw)) !== null) {
    if (match.index > lastIndex) {
      const plain = raw.slice(lastIndex, match.index).replace(/<[^>]+>/g, '');
      if (plain) segments.push({ text: plain });
    }
    const rule = (match[1] || match[3] || '').replace(/["']/g, '');
    const text = match[2] || match[4] || '';
    if (text && rule.toLowerCase() !== 'end') {
      segments.push({ text, rule });
    }
    lastIndex = regex.lastIndex;
  }

  if (lastIndex < raw.length) {
    const rest = raw.slice(lastIndex).replace(/<[^>]+>/g, '');
    const cleaned = stripEndDigits(rest);
    if (cleaned) segments.push({ text: cleaned });
  }

  // Also ensure the very last segment has no trailing verse digits
  if (segments.length > 0) {
    const lastIdx = segments.length - 1;
    segments[lastIdx] = {
      ...segments[lastIdx],
      text: stripEndDigits(segments[lastIdx].text),
    };
    if (!segments[lastIdx].text) segments.pop();
  }

  return segments;
}

function getTajweedRuleColor(rule: string, isDark: boolean): string | undefined {
  const r = rule.toLowerCase();
  if (r.includes('ghunnah') || r.includes('ikhfa')) {
    return isDark ? '#4ADE80' : '#15803D';
  }
  if (r.includes('qalqalah')) {
    return isDark ? '#38BDF8' : '#0369A1';
  }
  if (r.includes('madda_necessary') || r.includes('madda_obligatory')) {
    return isDark ? '#F87171' : '#B91C1C';
  }
  if (r.includes('madda')) {
    return isDark ? '#FB923C' : '#C2410C';
  }
  if (r.includes('idgham')) {
    return isDark ? '#C084FC' : '#7E22CE';
  }
  if (
    r.includes('lam_shamsiyyah') ||
    r.includes('ham_wasl') ||
    r.includes('silent')
  ) {
    return isDark ? '#94A3B8' : '#64748B';
  }
  if (r.includes('iqlab')) {
    return isDark ? '#FBBF24' : '#B45309';
  }
  return undefined;
}

export const MushafPage2D: React.FC<MushafPage2DProps> = ({
  pageData,
  theme,
  settings,
  activeVerseKey,
  playingVerseKey,
  activeWordPosition = null,
  popoverVerseKey,
  bookmarkedKeys,
  riwayahTexts,
  bookSpineSide = 'none',
  showControlsInFrame = true,
  hideFooterControls = false,
  compact = false,
  onSelectVerse,
  onDismissPopover,
  onOpenTafsir,
  onPlayVerse,
  onToggleBookmark,
  onInspectWord,
  onOpenMutashabihat,
  onOpenStudio,
  onOpenTajweedRules,
  onCycleAutoScroll,
  onResetRiwayah,
  onOpenSearch,
  onOpenJuz,
  onOpenMenu,
  onOpenHifzKhatmah,
  onDisableHifz,
  onPrevPage,
  onNextPage,
  onToggleFocus,
  onZoomIn,
  onZoomOut,
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [hoveredWord, setHoveredWord] = useState<{
    word: QuranWord;
    verse: QuranVerse;
  } | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [imlaeiVerse, setImlaeiVerse] = useState<QuranVerse | null>(null);
  const [revealedKeys, setRevealedKeys] = useState<Set<string>>(() => new Set());

  useEffect(() => {
    setRevealedKeys(new Set());
  }, [pageData.pageNumber, settings.hifzMode]);

  const toggleRevealVerse = (verseKey: string) => {
    if (settings.hifzMode === 'off') return;
    setRevealedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(verseKey)) next.delete(verseKey);
      else next.add(verseKey);
      return next;
    });
  };

  // Track viewport size so default font fits Phone / Tablet / Desktop smoothly
  const [vpSize, setVpSize] = useState<{ w: number; h: number }>(() =>
    typeof window !== 'undefined'
      ? { w: window.innerWidth, h: window.innerHeight }
      : { w: 1024, h: 800 },
  );

  useEffect(() => {
    const onResize = () =>
      setVpSize({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // Auto-scroll active playing Ayah cleanly inside the Mushaf inner paper box
  useEffect(() => {
    if (!playingVerseKey || !containerRef.current) return;
    const timer = window.setTimeout(() => {
      if (!containerRef.current) return;
      const escaped = playingVerseKey.replace(/:/g, '\\:');
      const target = containerRef.current.querySelector(
        `[data-verse-key="${escaped}"]`,
      ) as HTMLElement | null;
      if (target) {
        target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
    }, 80);
    return () => window.clearTimeout(timer);
  }, [playingVerseKey, pageData.pageNumber]);

  // Smooth Continuous Auto-Scroll during Reading
  useEffect(() => {
    const speed = settings.autoScrollSpeed || 0;
    if (speed <= 0 || !containerRef.current) return;
    const scrollEl = containerRef.current.querySelector(
      '[data-mushaf-scroll="true"]',
    ) as HTMLElement | null;
    if (!scrollEl) return;

    let rafId = 0;
    let lastTime = performance.now();
    let userPausedUntil = 0;
    let accumulator = 0;

    const pauseBriefly = () => {
      userPausedUntil = performance.now() + 1800;
    };

    scrollEl.addEventListener('wheel', pauseBriefly, { passive: true });
    scrollEl.addEventListener('touchstart', pauseBriefly, { passive: true });

    const pxPerSec = speed === 1 ? 18 : speed === 2 ? 34 : 56;

    const step = (now: number) => {
      const dt = Math.min(0.1, (now - lastTime) / 1000);
      lastTime = now;

      if (now >= userPausedUntil) {
        accumulator += pxPerSec * dt;
        if (accumulator >= 1) {
          const delta = Math.floor(accumulator);
          accumulator -= delta;
          if (
            scrollEl.scrollTop + scrollEl.clientHeight <
            scrollEl.scrollHeight - 2
          ) {
            scrollEl.scrollTop += delta;
          }
        }
      }
      rafId = requestAnimationFrame(step);
    };

    rafId = requestAnimationFrame(step);
    return () => {
      cancelAnimationFrame(rafId);
      scrollEl.removeEventListener('wheel', pauseBriefly);
      scrollEl.removeEventListener('touchstart', pauseBriefly);
    };
  }, [settings.autoScrollSpeed, pageData.pageNumber]);

  // Long-press (~580ms) for contextual Ayah Popover & Double-tap/Double-click for playback jump
  const holdTimerRef = useRef<number | null>(null);
  const pointerStartRef = useRef<{ x: number; y: number } | null>(null);
  const longPressFiredRef = useRef<boolean>(false);
  const lastTapRef = useRef<{ key: string; time: number } | null>(null);

  const clearHoldTimer = () => {
    if (holdTimerRef.current !== null) {
      window.clearTimeout(holdTimerRef.current);
      holdTimerRef.current = null;
    }
  };

  useEffect(() => () => clearHoldTimer(), []);

  const handleVersePointerDown = (
    e: React.PointerEvent,
    verse: QuranVerse,
  ) => {
    if (e.button !== 0 && e.pointerType === 'mouse') return;
    clearHoldTimer();
    longPressFiredRef.current = false;
    pointerStartRef.current = { x: e.clientX, y: e.clientY };

    holdTimerRef.current = window.setTimeout(() => {
      longPressFiredRef.current = true;
      onSelectVerse(verse);
    }, 580);
  };

  const handleVersePointerMove = (e: React.PointerEvent) => {
    if (!pointerStartRef.current) return;
    const dx = Math.abs(e.clientX - pointerStartRef.current.x);
    const dy = Math.abs(e.clientY - pointerStartRef.current.y);
    if (dx > 10 || dy > 10) {
      clearHoldTimer();
      pointerStartRef.current = null;
    }
  };

  const handleVersePointerUp = (
    e: React.PointerEvent,
    verse: QuranVerse,
  ) => {
    clearHoldTimer();
    pointerStartRef.current = null;

    if (longPressFiredRef.current) {
      longPressFiredRef.current = false;
      e.stopPropagation();
      return;
    }

    // Detect double-tap (touch/pen) within 320ms to jump audio reading to that Ayah
    if (e.pointerType !== 'mouse') {
      const now = Date.now();
      if (
        lastTapRef.current &&
        lastTapRef.current.key === verse.verseKey &&
        now - lastTapRef.current.time < 320
      ) {
        lastTapRef.current = null;
        e.stopPropagation();
        onPlayVerse(verse);
        return;
      }
      lastTapRef.current = { key: verse.verseKey, time: now };
    }

    if (settings.hifzMode !== 'off') {
      toggleRevealVerse(verse.verseKey);
    }
  };

  const handleVerseDoubleClick = (
    e: React.MouseEvent,
    verse: QuranVerse,
  ) => {
    e.stopPropagation();
    clearHoldTimer();
    onPlayVerse(verse);
  };

  const handleVerseContextMenu = (
    e: React.MouseEvent,
    verse: QuranVerse,
  ) => {
    e.preventDefault();
    e.stopPropagation();
    clearHoldTimer();
    onSelectVerse(verse);
  };

  const fontOption = useMemo(
    () => QURAN_FONTS.find((f) => f.id === settings.fontId) || QURAN_FONTS[0],
    [settings.fontId],
  );

  const primarySurah = useMemo(
    () => getSurahForPage(pageData.pageNumber),
    [pageData.pageNumber],
  );
  const juzInfo = useMemo(
    () => getJuzForPage(pageData.pageNumber),
    [pageData.pageNumber],
  );

  const popoverVerse = useMemo(
    () =>
      popoverVerseKey
        ? pageData.verses.find((v) => v.verseKey === popoverVerseKey) || null
        : null,
    [pageData.verses, popoverVerseKey],
  );

  // Adaptive font & line-height scaling across Mobile, Tablet, and Desktop
  const responsiveScale = useMemo(() => {
    if (vpSize.w < 480) return 0.76;
    if (vpSize.w < 768) return 0.86;
    if (vpSize.w < 1024) return 0.94;
    return 1;
  }, [vpSize.w]);

  const computedFontSize = Math.round(
    (compact ? Math.max(16, settings.fontSize - 4) : settings.fontSize) *
      responsiveScale *
      settings.pageZoom,
  );

  const computedLineHeight =
    vpSize.h < 720
      ? Math.max(1.65, settings.lineHeight - 0.16)
      : settings.lineHeight;

  const activeWeight = settings.fontWeight || 500;
  const weightStrokePx = Math.max(0, ((activeWeight - 400) / 400) * 0.65);
  const weightVars = {
    fontWeight: activeWeight,
    '--quran-stroke': weightStrokePx > 0 ? `${weightStrokePx.toFixed(2)}px` : '0px',
  } as React.CSSProperties;

  const handleCopyVerse = (verse: QuranVerse) => {
    const text =
      settings.scriptType === 'imlaei'
        ? verse.textImlaei
        : settings.scriptType === 'indopak'
          ? verse.textIndopak
          : verse.textUthmani;
    const surah = SURAHS.find((s) => s.id === verse.surahId);
    const formatted = `﴿${text}﴾ [سورة ${surah?.nameArabic || ''}: ${verse.verseNumber}]`;
    if (navigator.share) {
      navigator.share({ text: formatted }).catch(() => {
        navigator.clipboard?.writeText(formatted);
      });
    } else {
      navigator.clipboard?.writeText(formatted);
    }
    setCopiedKey(verse.verseKey);
    window.setTimeout(() => setCopiedKey(null), 1500);
  };

  const renderWordText = (word: QuranWord) => {
    if (settings.scriptType === 'imlaei') return word.textImlaei;
    if (settings.scriptType === 'indopak') return word.textIndopak;
    return word.textUthmani;
  };

  const renderVerseText = (verse: QuranVerse) => {
    const isVerseMasked =
      settings.hifzMode !== 'off' && !revealedKeys.has(verse.verseKey);

    if (isVerseMasked) {
      const rawText =
        settings.scriptType === 'imlaei'
          ? stripEndDigits(verse.textImlaei)
          : settings.scriptType === 'indopak'
            ? stripEndDigits(verse.textIndopak)
            : stripEndDigits(verse.textUthmani);
      const wordsArr = rawText.split(/\s+/).filter(Boolean);
      return (
        <>
          {wordsArr.map((w, idx) => {
            const hide =
              settings.hifzMode === 'hide-all' ||
              (settings.hifzMode === 'hide-ending' && idx >= 2);
            return (
              <span
                key={`${verse.verseKey}-mask-${idx}`}
                className="transition-all duration-200"
                style={
                  hide
                    ? {
                        filter: 'blur(6px)',
                        opacity: 0.3,
                      }
                    : undefined
                }
              >
                {w}{' '}
              </span>
            );
          })}
        </>
      );
    }

    const riwayahOverride =
      settings.riwayah !== 'hafs' ? riwayahTexts?.[verse.verseKey] : undefined;
    if (riwayahOverride) {
      return stripEndDigits(riwayahOverride);
    }

    if (settings.scriptType === 'tajweed' && verse.textTajweed) {
      const segments = parseTajweedMarkup(verse.textTajweed);
      return (
        <>
          {segments.map((seg, idx) => {
            const color = seg.rule
              ? getTajweedRuleColor(seg.rule, theme.isDark)
              : undefined;
            return (
              <span key={idx} style={color ? { color } : undefined}>
                {seg.text}
              </span>
            );
          })}
        </>
      );
    }

    const isVersePlaying = playingVerseKey === verse.verseKey;
    const shouldRenderWords =
      verse.words.length > 0 &&
      (settings.showWordMeaningsOnHover ||
        (settings.wordSyncEnabled && isVersePlaying));

    if (shouldRenderWords) {
      return (
        <>
          {verse.words
            .filter((w) => w.charTypeName !== 'end')
            .map((word) => {
              const isWordHovered =
                hoveredWord?.word.id === word.id &&
                hoveredWord?.word.verseKey === word.verseKey;
              const isWordSpoken =
                isVersePlaying &&
                settings.wordSyncEnabled &&
                activeWordPosition === word.position;
              return (
                <span
                  key={`${verse.verseKey}-${word.position}`}
                  onMouseEnter={() =>
                    settings.showWordMeaningsOnHover &&
                    setHoveredWord({ word, verse })
                  }
                  onMouseLeave={() =>
                    settings.showWordMeaningsOnHover && setHoveredWord(null)
                  }
                  onClick={(e) => {
                    if (settings.hifzMode === 'off' && onInspectWord && e.altKey) {
                      e.stopPropagation();
                      onInspectWord(word, verse);
                    }
                  }}
                  className="inline rounded px-[2px] transition-colors duration-150 cursor-pointer"
                  style={{
                    backgroundColor: isWordSpoken
                      ? theme.wordHighlight
                      : isWordHovered
                        ? theme.wordHighlight
                        : 'transparent',
                    textDecoration: isWordSpoken ? 'underline' : 'none',
                    textDecorationColor: theme.goldAccent,
                    textUnderlineOffset: '6px',
                  }}
                >
                  {renderWordText(word)}{' '}
                </span>
              );
            })}
        </>
      );
    }

    if (settings.scriptType === 'imlaei') return stripEndDigits(verse.textImlaei);
    if (settings.scriptType === 'indopak') return stripEndDigits(verse.textIndopak);
    return stripEndDigits(verse.textUthmani);
  };

  const surahSections = useMemo(() => {
    const sections: {
      surahId: number;
      showHeader: boolean;
      verses: QuranVerse[];
    }[] = [];

    for (const v of pageData.verses) {
      const last = sections[sections.length - 1];
      if (!last || last.surahId !== v.surahId) {
        sections.push({
          surahId: v.surahId,
          showHeader: v.verseNumber === 1,
          verses: [v],
        });
      } else {
        last.verses.push(v);
      }
    }
    return sections;
  }, [pageData.verses]);

  // Strict containment 15-line Madinah Mushaf layout
  const renderMadinahLines = () => {
    if (
      surahSections.length > 1 ||
      settings.scriptType === 'tajweed' ||
      settings.riwayah !== 'hafs'
    ) {
      return renderFlowingSections();
    }

    const banners: React.ReactNode[] = [];
    const linesMap = new Map<
      number,
      { word: QuranWord; verse: QuranVerse }[]
    >();

    for (const v of pageData.verses) {
      if (v.verseNumber === 1) {
        const surah = SURAHS.find((s) => s.id === v.surahId);
        if (surah) {
          banners.push(
            <SurahBanner
              key={`banner-${v.surahId}`}
              surah={surah}
              theme={theme}
              fontFamily={fontOption.fontFamily}
              showBismillah={surah.bismillahPre}
            />,
          );
        }
      }

      for (const w of v.words) {
        const ln = w.lineNumber || 1;
        if (!linesMap.has(ln)) linesMap.set(ln, []);
        linesMap.get(ln)!.push({ word: w, verse: v });
      }
    }

    const sortedLineNumbers = Array.from(linesMap.keys()).sort((a, b) => a - b);
    const isFatihah = pageData.pageNumber === 1;

    return (
      <div className="w-full max-w-full overflow-hidden space-y-1">
        {banners}
        <div
          className={`quran-weight-stroke w-full max-w-full flex flex-col ${
            isFatihah ? 'items-center text-center py-1' : 'items-stretch'
          }`}
          style={{
            fontFamily: fontOption.fontFamily,
            fontSize: `${computedFontSize}px`,
            lineHeight: computedLineHeight,
            ...weightVars,
          }}
        >
          {sortedLineNumbers.map((lineNo) => {
            const tokens = linesMap.get(lineNo) || [];
            const firstKey = tokens[0]?.verse.verseKey;
            return (
              <div
                key={`line-${lineNo}`}
                className={`quran-text-render w-full max-w-full break-words ${
                  isFatihah ? 'text-center' : 'text-justify'
                }`}
                style={{
                  textAlignLast: isFatihah ? 'center' : 'justify',
                }}
              >
                {tokens.map(({ word, verse }, idx) => {
                  const isActive =
                    activeVerseKey === verse.verseKey ||
                    playingVerseKey === verse.verseKey;
                  const isWordSpoken =
                    playingVerseKey === verse.verseKey &&
                    settings.wordSyncEnabled &&
                    activeWordPosition === word.position;
                  const isHovered =
                    hoveredWord?.word.id === word.id &&
                    hoveredWord?.word.verseKey === word.verseKey;

                  const attachKey =
                    idx === 0 || word.verseKey !== firstKey
                      ? verse.verseKey
                      : undefined;

                  if (word.charTypeName === 'end') {
                    const hasMutashabih =
                      settings.showMutashabihat &&
                      getMutashabihatForVerse(verse.verseKey).length > 0;
                    const isSajdah = Boolean(getSajdahForVerse(verse.verseKey));
                    return (
                      <React.Fragment key={`end-${verse.verseKey}-${idx}`}>
                        <button
                          type="button"
                          data-verse-key={attachKey}
                          onPointerDown={(e) => handleVersePointerDown(e, verse)}
                          onPointerMove={handleVersePointerMove}
                          onPointerUp={(e) => handleVersePointerUp(e, verse)}
                          onPointerCancel={clearHoldTimer}
                          onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                          onContextMenu={(e) => handleVerseContextMenu(e, verse)}
                          className="inline-flex items-center align-middle focus-visible:outline-2 rounded cursor-pointer"
                        >
                          <AyahRosette
                            verseNumber={verse.verseNumber}
                            theme={theme}
                            isActive={isActive}
                          />
                        </button>
                        {isSajdah && (
                          <SajdahMarkGlyph
                            theme={theme}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTajweedRules?.('sajdah');
                            }}
                          />
                        )}
                        {hasMutashabih && onOpenMutashabihat && (
                          <MutashabihMarkGlyph
                            theme={theme}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenMutashabihat(verse);
                            }}
                          />
                        )}
                      </React.Fragment>
                    );
                  }

                  const nonEndWords = verse.words.filter(
                    (w) => w.charTypeName !== 'end',
                  );
                  const isLastWordOfVerse =
                    word.position === nonEndWords.length &&
                    !verse.words.some((w) => w.charTypeName === 'end');

                  const isVerseMasked =
                    settings.hifzMode !== 'off' &&
                    !revealedKeys.has(verse.verseKey);
                  const isWordHidden =
                    isVerseMasked &&
                    (settings.hifzMode === 'hide-all' ||
                      (settings.hifzMode === 'hide-ending' && word.position >= 3));

                  return (
                    <React.Fragment
                      key={`w-${verse.verseKey}-${word.position}-${idx}`}
                    >
                      <span
                        data-verse-key={attachKey}
                        onPointerDown={(e) => handleVersePointerDown(e, verse)}
                        onPointerMove={handleVersePointerMove}
                        onPointerUp={(e) => handleVersePointerUp(e, verse)}
                        onPointerCancel={clearHoldTimer}
                        onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                        onContextMenu={(e) => handleVerseContextMenu(e, verse)}
                        onMouseEnter={() =>
                          settings.showWordMeaningsOnHover &&
                          setHoveredWord({ word, verse })
                        }
                        onMouseLeave={() =>
                          settings.showWordMeaningsOnHover && setHoveredWord(null)
                        }
                        className="cursor-pointer rounded-md px-[2px] transition-all duration-200 select-none sm:select-text"
                        style={{
                          filter: isWordHidden ? 'blur(6px)' : 'none',
                          opacity: isWordHidden ? 0.3 : 1,
                          backgroundColor: isWordSpoken
                            ? theme.wordHighlight
                            : isHovered
                              ? theme.wordHighlight
                              : isActive
                                ? theme.ayahHighlight
                                : 'transparent',
                          textDecoration: isWordSpoken ? 'underline' : 'none',
                          textDecorationColor: theme.goldAccent,
                          textUnderlineOffset: '6px',
                          textShadow: isActive
                            ? theme.isDark
                              ? '0 0 10px rgba(255, 240, 195, 0.34)'
                              : '0 0 8px rgba(197, 155, 56, 0.28)'
                            : 'none',
                        }}
                      >
                        {renderWordText(word)}
                      </span>{' '}
                      {isLastWordOfVerse && (
                        <>
                          <button
                            type="button"
                            onPointerDown={(e) => handleVersePointerDown(e, verse)}
                            onPointerMove={handleVersePointerMove}
                            onPointerUp={(e) => handleVersePointerUp(e, verse)}
                            onPointerCancel={clearHoldTimer}
                            onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                            onContextMenu={(e) => handleVerseContextMenu(e, verse)}
                            className="inline-flex items-center align-middle cursor-pointer"
                          >
                            <AyahRosette
                              verseNumber={verse.verseNumber}
                              theme={theme}
                              isActive={isActive}
                            />
                          </button>
                          {Boolean(getSajdahForVerse(verse.verseKey)) && (
                            <SajdahMarkGlyph
                              theme={theme}
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenTajweedRules?.('sajdah');
                              }}
                            />
                          )}
                          {settings.showMutashabihat &&
                            getMutashabihatForVerse(verse.verseKey).length > 0 &&
                            onOpenMutashabihat && (
                              <MutashabihMarkGlyph
                                theme={theme}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenMutashabihat(verse);
                                }}
                              />
                            )}
                        </>
                      )}
                    </React.Fragment>
                  );
                })}
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  const renderFlowingSections = () => {
    const isFatihah = pageData.pageNumber === 1;
    return (
      <div className="w-full max-w-full overflow-hidden space-y-2">
        {surahSections.map((sec, sIdx) => {
          const surah = SURAHS.find((s) => s.id === sec.surahId);
          return (
            <div key={`${sec.surahId}-${sIdx}`} className="w-full max-w-full">
              {sec.showHeader && surah && (
                <SurahBanner
                  surah={surah}
                  theme={theme}
                  fontFamily={fontOption.fontFamily}
                  showBismillah={surah.bismillahPre}
                />
              )}
              <div
                className={`quran-text-render quran-weight-stroke w-full max-w-full break-words ${
                  isFatihah ? 'text-center' : 'text-justify'
                }`}
                style={{
                  fontFamily: fontOption.fontFamily,
                  fontSize: `${computedFontSize}px`,
                  lineHeight: computedLineHeight,
                  textAlignLast: isFatihah ? 'center' : 'right',
                  ...weightVars,
                }}
              >
                {sec.verses.map((verse) => {
                  const isActive =
                    activeVerseKey === verse.verseKey ||
                    playingVerseKey === verse.verseKey;
                  const hasMutashabih =
                    settings.showMutashabihat &&
                    getMutashabihatForVerse(verse.verseKey).length > 0;
                  const isSajdah = Boolean(getSajdahForVerse(verse.verseKey));
                  return (
                    <React.Fragment key={verse.verseKey}>
                      <span
                        data-verse-key={verse.verseKey}
                        onPointerDown={(e) => handleVersePointerDown(e, verse)}
                        onPointerMove={handleVersePointerMove}
                        onPointerUp={(e) => handleVersePointerUp(e, verse)}
                        onPointerCancel={clearHoldTimer}
                        onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                        onContextMenu={(e) => handleVerseContextMenu(e, verse)}
                        className="cursor-pointer ayah-highlight-glow transition-all duration-300 select-none sm:select-text"
                        style={{
                          backgroundColor: isActive
                            ? theme.ayahHighlight
                            : 'transparent',
                          boxShadow: isActive ? theme.ayahGlow : 'none',
                          textShadow: isActive
                            ? theme.isDark
                              ? '0 0 10px rgba(255, 240, 195, 0.34)'
                              : '0 0 8px rgba(197, 155, 56, 0.28)'
                            : 'none',
                        }}
                      >
                        {renderVerseText(verse)}
                      </span>
                      <button
                        type="button"
                        onPointerDown={(e) => handleVersePointerDown(e, verse)}
                        onPointerMove={handleVersePointerMove}
                        onPointerUp={(e) => handleVersePointerUp(e, verse)}
                        onPointerCancel={clearHoldTimer}
                        onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                        onContextMenu={(e) => handleVerseContextMenu(e, verse)}
                        className="inline-flex items-center align-middle cursor-pointer"
                      >
                        <AyahRosette
                          verseNumber={verse.verseNumber}
                          theme={theme}
                          isActive={isActive}
                        />
                      </button>
                      {isSajdah && (
                        <SajdahMarkGlyph
                          theme={theme}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenTajweedRules?.('sajdah');
                          }}
                        />
                      )}
                      {hasMutashabih && onOpenMutashabihat && (
                        <MutashabihMarkGlyph
                          theme={theme}
                          onClick={(e) => {
                            e.stopPropagation();
                            onOpenMutashabihat(verse);
                          }}
                        />
                      )}{' '}
                    </React.Fragment>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const renderStudyCards = () => {
    return (
      <div
        className="w-full max-w-full overflow-hidden divide-y"
        style={{ borderColor: theme.surfaceBorder }}
      >
        {surahSections.map((sec, sIdx) => {
          const surah = SURAHS.find((s) => s.id === sec.surahId);
          return (
            <div
              key={`study-${sec.surahId}-${sIdx}`}
              className="py-2 first:pt-0 w-full max-w-full"
            >
              {sec.showHeader && surah && (
                <SurahBanner
                  surah={surah}
                  theme={theme}
                  fontFamily={fontOption.fontFamily}
                  showBismillah={surah.bismillahPre}
                />
              )}
              <div
                className="divide-y"
                style={{ borderColor: theme.surfaceBorder }}
              >
                {sec.verses.map((verse) => {
                  const isActive =
                    activeVerseKey === verse.verseKey ||
                    playingVerseKey === verse.verseKey;
                  const isBookmarked = bookmarkedKeys.has(verse.verseKey);

                  return (
                    <div
                      key={verse.verseKey}
                      data-verse-key={verse.verseKey}
                      onClick={() => toggleRevealVerse(verse.verseKey)}
                      onDoubleClick={(e) => handleVerseDoubleClick(e, verse)}
                      className="py-3.5 px-2.5 sm:px-3.5 rounded-lg cursor-pointer transition-all duration-200 w-full max-w-full overflow-hidden"
                      style={{
                        backgroundColor: isActive
                          ? theme.ayahHighlight
                          : 'transparent',
                        boxShadow: isActive ? theme.ayahGlow : 'none',
                        borderColor: theme.surfaceBorder,
                      }}
                    >
                      <div
                        className="quran-text-render quran-weight-stroke leading-loose text-right break-words"
                        style={{
                          fontFamily: fontOption.fontFamily,
                          fontSize: `${computedFontSize}px`,
                          lineHeight: computedLineHeight,
                          ...weightVars,
                        }}
                      >
                        {renderVerseText(verse)}
                        <AyahRosette
                          verseNumber={verse.verseNumber}
                          theme={theme}
                          isActive={isActive}
                        />
                        {Boolean(getSajdahForVerse(verse.verseKey)) && (
                          <SajdahMarkGlyph
                            theme={theme}
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTajweedRules?.('sajdah');
                            }}
                          />
                        )}
                      </div>

                      <div
                        className="mt-2.5 flex flex-wrap items-center justify-between gap-2 text-xs"
                        style={{ color: theme.mutedText }}
                      >
                        <span className="tabular-nums">
                          سورة {surah?.nameArabic} · آية{' '}
                          {toArabicIndicDigits(verse.verseNumber)}
                        </span>

                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onPlayVerse(verse);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                            style={{
                              borderColor: theme.surfaceBorder,
                              color:
                                playingVerseKey === verse.verseKey
                                  ? theme.accent
                                  : theme.uiText,
                            }}
                          >
                            <Volume2 className="w-3.5 h-3.5" />
                            <span>تلاوة</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onOpenTafsir(verse);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                            style={{
                              borderColor: theme.surfaceBorder,
                              color: theme.uiText,
                            }}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>التفسير</span>
                          </button>

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onToggleBookmark(verse);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                            style={{
                              borderColor: theme.surfaceBorder,
                              color: isBookmarked
                                ? theme.goldAccent
                                : theme.uiText,
                            }}
                          >
                            <Bookmark
                              className="w-3.5 h-3.5"
                              fill={isBookmarked ? 'currentColor' : 'none'}
                            />
                            <span>{isBookmarked ? 'محفوظة' : 'حفظ'}</span>
                          </button>

                          {onOpenStudio && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                onOpenStudio(verse);
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                              style={{
                                borderColor: theme.surfaceBorder,
                                color: theme.accent,
                              }}
                            >
                              <Film className="w-3.5 h-3.5" />
                              <span>فيديو</span>
                            </button>
                          )}

                          {onOpenMutashabihat &&
                            settings.showMutashabihat &&
                            getMutashabihatForVerse(verse.verseKey).length > 0 && (
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  onOpenMutashabihat(verse);
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                                style={{
                                  borderColor: theme.goldAccent,
                                  color: theme.accent,
                                }}
                              >
                                <GitCompare className="w-3.5 h-3.5" />
                                <span>متشابه</span>
                              </button>
                            )}

                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleCopyVerse(verse);
                            }}
                            className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border text-[11px] font-medium transition-colors cursor-pointer"
                            style={{
                              borderColor: theme.surfaceBorder,
                              color: theme.uiText,
                            }}
                          >
                            {copiedKey === verse.verseKey ? (
                              <Check className="w-3.5 h-3.5" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span>
                              {copiedKey === verse.verseKey ? 'تم' : 'نسخ'}
                            </span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const popoverSurah = popoverVerse
    ? SURAHS.find((s) => s.id === popoverVerse.surahId)
    : null;
  const isPopoverBookmarked = popoverVerse
    ? bookmarkedKeys.has(popoverVerse.verseKey)
    : false;

  const activeRiwayahLabel =
    settings.riwayah !== 'hafs'
      ? RIWAYAT_OPTIONS.find((r) => r.id === settings.riwayah)?.nameAr
      : null;

  return (
    <div
      ref={containerRef}
      className="relative w-full max-w-full h-full flex flex-col overflow-hidden"
      onClick={() => {
        if (popoverVerseKey) onDismissPopover();
      }}
    >
      <MushafPageFrame
        borderId={settings.borderId}
        theme={theme}
        pageNumber={pageData.pageNumber}
        surahName={primarySurah.nameArabic}
        juzName={juzInfo.nameAr}
        pureFocusMode={settings.pureFocusMode}
        pageZoom={settings.pageZoom}
        autoScrollSpeed={settings.autoScrollSpeed}
        bookSpineSide={bookSpineSide}
        showControlsInFrame={showControlsInFrame}
        hideFooterControls={hideFooterControls}
        onOpenSearch={onOpenSearch}
        onOpenJuz={onOpenJuz}
        onOpenMenu={onOpenMenu}
        onOpenStudio={
          onOpenStudio && pageData.verses[0]
            ? () => onOpenStudio(pageData.verses[0])
            : undefined
        }
        onPrevPage={onPrevPage}
        onNextPage={onNextPage}
        onToggleFocus={onToggleFocus}
        onCycleAutoScroll={onCycleAutoScroll}
        onZoomIn={onZoomIn}
        onZoomOut={onZoomOut}
        compact={compact}
      >
        {activeRiwayahLabel && (
          <div
            className="mb-2 px-3 py-1 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            <span>المعروض حالياً برواية: {activeRiwayahLabel}</span>
            {onResetRiwayah && (
              <button
                type="button"
                onClick={onResetRiwayah}
                className="px-2 py-0.5 rounded-lg border cursor-pointer"
                style={{ borderColor: theme.accent, backgroundColor: theme.pageBg }}
              >
                العودة لحفص
              </button>
            )}
          </div>
        )}

        {settings.hifzMode !== 'off' && (
          <div
            className="mb-2 px-3 py-1.5 rounded-xl border flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold"
            style={{
              backgroundColor: theme.ayahHighlight,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            <span className="inline-flex items-center gap-1.5">
              <EyeOff className="w-3.5 h-3.5 shrink-0" />
              <span>وضع التحفيظ · اضغط على الآية لكشفها</span>
            </span>
            <div className="flex items-center gap-1.5">
              {onOpenHifzKhatmah && (
                <button
                  type="button"
                  onClick={onOpenHifzKhatmah}
                  className="px-2 py-0.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: theme.accent, backgroundColor: theme.pageBg }}
                >
                  تخصيص
                </button>
              )}
              {onDisableHifz && (
                <button
                  type="button"
                  onClick={onDisableHifz}
                  className="px-2 py-0.5 rounded-lg cursor-pointer"
                  style={{ backgroundColor: theme.accent, color: theme.pageBg }}
                >
                  إنهاء
                </button>
              )}
            </div>
          </div>
        )}

        {settings.layoutStyle === 'study' || settings.viewMode === '2d-study'
          ? renderStudyCards()
          : settings.layoutStyle === 'lines'
            ? renderMadinahLines()
            : renderFlowingSections()}

        {!settings.pureFocusMode && (
          <TajweedLegendBar
            theme={theme}
            showTajweedColors={settings.scriptType === 'tajweed'}
            onOpenRules={onOpenTajweedRules}
          />
        )}

        {settings.showWordMeaningsOnHover && hoveredWord && (
          <div
            className="mt-2 px-3 py-1.5 rounded-lg border flex flex-wrap items-center justify-between gap-2 text-xs"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.surfaceBorder,
              color: theme.uiText,
            }}
          >
            <div className="flex items-center gap-2 min-w-0">
              <span
                className="text-base font-semibold"
                style={{ fontFamily: fontOption.fontFamily, color: theme.accent }}
              >
                {hoveredWord.word.textUthmani}
              </span>
              <span style={{ color: theme.mutedText }}>·</span>
              <span className="truncate" style={{ color: theme.mutedText }}>
                الإملائي:{' '}
                <strong style={{ color: theme.uiText }}>
                  {hoveredWord.word.textImlaei}
                </strong>
              </span>
            </div>
            {onInspectWord && (
              <button
                type="button"
                onClick={() => onInspectWord(hoveredWord.word, hoveredWord.verse)}
                className="px-2 py-0.5 rounded border text-[11px] font-bold cursor-pointer shrink-0"
                style={{ borderColor: theme.goldAccent, color: theme.accent }}
              >
                المعنى ومواضع الكلمة
              </button>
            )}
          </div>
        )}

      </MushafPageFrame>

      {/* Instant Visible Modal for Imlaei Script & Word-by-Word Breakdown */}
      {imlaeiVerse && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
          onClick={() => setImlaeiVerse(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[82vh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.uiText,
            }}
          >
            <div
              className="px-4 py-3 flex items-center justify-between gap-2 border-b shrink-0"
              style={{ borderColor: theme.surfaceBorder, backgroundColor: theme.pageBg }}
            >
              <h3 className="text-sm font-bold" style={{ color: theme.accent }}>
                الرسم الإملائي والكلمات · آية {toArabicIndicDigits(imlaeiVerse.verseNumber)}
              </h3>
              <button
                type="button"
                onClick={() => setImlaeiVerse(null)}
                aria-label="إغلاق"
                className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
                style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3">
              <div
                className="p-3 rounded-xl border"
                style={{ backgroundColor: theme.pageBg, borderColor: theme.surfaceBorder }}
              >
                <div className="text-[11px] font-bold mb-1" style={{ color: theme.mutedText }}>
                  النص بالرسم الإملائي الواضح:
                </div>
                <p className="text-base sm:text-lg leading-8 font-medium">
                  {stripEndDigits(imlaeiVerse.textImlaei)}
                </p>
              </div>

              {imlaeiVerse.words.filter((w) => w.charTypeName !== 'end').length > 0 && (
                <div>
                  <div className="text-xs font-bold mb-2" style={{ color: theme.accent }}>
                    تفصيل كلمات الآية (اضغط أي كلمة لغريبها ومواضعها):
                  </div>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                    {imlaeiVerse.words
                      .filter((w) => w.charTypeName !== 'end')
                      .map((w) => (
                        <button
                          key={`${imlaeiVerse.verseKey}-word-${w.position}`}
                          type="button"
                          onClick={() => {
                            if (onInspectWord) {
                              setImlaeiVerse(null);
                              onInspectWord(w, imlaeiVerse);
                            }
                          }}
                          className="p-2 rounded-xl border text-center cursor-pointer transition-transform hover:scale-[1.02]"
                          style={{
                            backgroundColor: theme.pageBg,
                            borderColor: theme.surfaceBorder,
                          }}
                        >
                          <div
                            className="text-base font-bold quran-text-render"
                            style={{ fontFamily: fontOption.fontFamily, color: theme.inkColor }}
                          >
                            {w.textUthmani}
                          </div>
                          <div
                            className="text-[11px] mt-0.5 pt-0.5 border-t"
                            style={{ borderColor: theme.surfaceBorder, color: theme.mutedText }}
                          >
                            {w.textImlaei}
                          </div>
                        </button>
                      ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Long-Press Floating Contextual Ayah Action Popover */}
      {popoverVerse && settings.viewMode !== '2d-study' && (
        <div
          onClick={(e) => e.stopPropagation()}
          className="fixed inset-x-0 bottom-24 z-40 flex justify-center px-4 pointer-events-none"
        >
          <div
            className="pointer-events-auto w-full max-w-[260px] rounded-2xl border-2 shadow-2xl overflow-hidden"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.accent,
              color: theme.uiText,
            }}
          >
            <div
              className="px-3.5 py-2 flex items-center justify-between text-xs font-bold border-b"
              style={{
                backgroundColor: theme.ayahHighlight,
                borderColor: theme.surfaceBorder,
                color: theme.accent,
              }}
            >
              <span>
                سورة {popoverSurah?.nameArabic} · آية{' '}
                {toArabicIndicDigits(popoverVerse.verseNumber)}
              </span>
              <button
                type="button"
                onClick={onDismissPopover}
                aria-label="إغلاق القائمة"
                className="p-0.5 rounded cursor-pointer"
                style={{ color: theme.mutedText }}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            <div
              className="divide-y text-xs sm:text-sm font-medium"
              style={{ borderColor: theme.surfaceBorder }}
            >
              <button
                type="button"
                onClick={() => {
                  onOpenTafsir(popoverVerse);
                  onDismissPopover();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
              >
                <span>تفسير</span>
                <BookOpen className="w-4 h-4" style={{ color: theme.accent }} />
              </button>

              <button
                type="button"
                onClick={() => {
                  setImlaeiVerse(popoverVerse);
                  onDismissPopover();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
              >
                <span>الرسم الإملائي وغريب الكلمات</span>
                <FileText className="w-4 h-4" style={{ color: theme.accent }} />
              </button>

              {onInspectWord && popoverVerse.words.filter((w) => w.charTypeName !== 'end').length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    const firstW = popoverVerse.words.find((w) => w.charTypeName !== 'end');
                    onDismissPopover();
                    if (firstW) onInspectWord(firstW, popoverVerse);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
                >
                  <span>مواضع وغريب الكلمة</span>
                  <Compass className="w-4 h-4" style={{ color: theme.goldAccent }} />
                </button>
              )}

              {onOpenMutashabihat &&
                getMutashabihatForVerse(popoverVerse.verseKey).length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onDismissPopover();
                      onOpenMutashabihat(popoverVerse);
                    }}
                    className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
                  >
                    <span>متشابهات الآية للحفاظ</span>
                    <GitCompare className="w-4 h-4" style={{ color: theme.goldAccent }} />
                  </button>
                )}

              {onOpenStudio && (
                <button
                  type="button"
                  onClick={() => {
                    onDismissPopover();
                    onOpenStudio(popoverVerse);
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
                >
                  <span>استوديو الزاهد (صورة / فيديو)</span>
                  <Film className="w-4 h-4" style={{ color: theme.accent }} />
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  onToggleBookmark(popoverVerse);
                  onDismissPopover();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
              >
                <span>
                  {isPopoverBookmarked ? 'إزالة العلامة المرجعية' : 'علامة مرجعية'}
                </span>
                <Bookmark
                  className="w-4 h-4"
                  style={{
                    color: isPopoverBookmarked ? theme.goldAccent : theme.accent,
                  }}
                  fill={isPopoverBookmarked ? 'currentColor' : 'none'}
                />
              </button>

              <button
                type="button"
                onClick={() => {
                  onPlayVerse(popoverVerse);
                  onDismissPopover();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
              >
                <span>الاستماع للآيات</span>
                <Play className="w-4 h-4" style={{ color: theme.accent }} />
              </button>

              <button
                type="button"
                onClick={() => {
                  handleCopyVerse(popoverVerse);
                  onDismissPopover();
                }}
                className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
              >
                <span>
                  {copiedKey === popoverVerse.verseKey
                    ? 'تم النسخ'
                    : 'مشاركة / نسخ'}
                </span>
                <Share2 className="w-4 h-4" style={{ color: theme.accent }} />
              </button>

              {onOpenHifzKhatmah && (
                <button
                  type="button"
                  onClick={() => {
                    onDismissPopover();
                    onOpenHifzKhatmah();
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
                >
                  <span>التحفيظ والورد اليومي</span>
                  <Award className="w-4 h-4" style={{ color: theme.goldAccent }} />
                </button>
              )}

              {onOpenMenu && (
                <button
                  type="button"
                  onClick={() => {
                    onDismissPopover();
                    onOpenMenu();
                  }}
                  className="w-full px-4 py-2.5 flex items-center justify-between hover:opacity-80 cursor-pointer"
                >
                  <span>الإعدادات والسمات</span>
                  <Settings className="w-4 h-4" style={{ color: theme.accent }} />
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
