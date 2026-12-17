import React, { useCallback, useEffect, useRef, useState } from 'react';
import { BookOpen, ChevronLeft, ChevronRight } from 'lucide-react';
import { toArabicIndicDigits } from '../data/quranFallback';
import { fetchMushafPage } from '../services/quranApi';
import {
  MushafPageData,
  MushafSettings,
  MushafTheme,
  QuranVerse,
  QuranWord,
} from '../types/mushaf';
import { playPageFlipSound } from '../utils/pageSound';
import { MushafPage2D } from './MushafPage2D';

interface MushafFlipBook3DProps {
  rightPageData: MushafPageData | null;
  leftPageData: MushafPageData | null;
  rightPageNumber: number;
  leftPageNumber: number | null;
  isDesktopSpread: boolean;
  theme: MushafTheme;
  settings: MushafSettings;
  activeVerseKey: string | null;
  playingVerseKey: string | null;
  activeWordPosition?: number | null;
  popoverVerseKey: string | null;
  bookmarkedKeys: Set<string>;
  riwayahTexts?: Record<string, string>;
  hideFooterControls?: boolean;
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
  onNextSpread: () => void;
  onPrevSpread: () => void;
  onOpenSearch?: () => void;
  onOpenJuz?: () => void;
  onOpenMenu?: () => void;
  onOpenHifzKhatmah?: () => void;
  onDisableHifz?: () => void;
  onToggleFocus?: () => void;
  onZoomIn?: () => void;
  onZoomOut?: () => void;
}

interface FlipAnimState {
  active: boolean;
  direction: 'next' | 'prev';
  progress: number;
  isDragging: boolean;
  departingPage: MushafPageData | null;
  arrivingPage: MushafPageData | null;
  revealedPage: MushafPageData | null;
}

export const MushafFlipBook3D: React.FC<MushafFlipBook3DProps> = ({
  rightPageData,
  leftPageData,
  rightPageNumber,
  leftPageNumber,
  isDesktopSpread,
  theme,
  settings,
  activeVerseKey,
  playingVerseKey,
  activeWordPosition = null,
  popoverVerseKey,
  bookmarkedKeys,
  riwayahTexts,
  hideFooterControls = false,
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
  onNextSpread,
  onPrevSpread,
  onOpenSearch,
  onOpenJuz,
  onOpenMenu,
  onOpenHifzKhatmah,
  onDisableHifz,
  onToggleFocus,
  onZoomIn,
  onZoomOut,
}) => {
  const bookRef = useRef<HTMLDivElement | null>(null);
  const animFrameRef = useRef<number>(0);
  const [coverClosed, setCoverClosed] = useState(false);
  const [coverOpening, setCoverOpening] = useState(false);

  const [flip, setFlip] = useState<FlipAnimState>({
    active: false,
    direction: 'next',
    progress: 0,
    isDragging: false,
    departingPage: null,
    arrivingPage: null,
    revealedPage: null,
  });

  const dragMetaRef = useRef<{
    startX: number;
    direction: 'next' | 'prev';
    width: number;
    active: boolean;
  } | null>(null);

  useEffect(() => {
    return () => {
      cancelAnimationFrame(animFrameRef.current);
    };
  }, []);

  const animateFlipTo = useCallback(
    (
      direction: 'next' | 'prev',
      fromProgress: number,
      targetProgress: 0 | 1,
      departingPage: MushafPageData | null,
      arrivingPage: MushafPageData | null,
      revealedPage: MushafPageData | null,
      onComplete?: () => void,
    ) => {
      cancelAnimationFrame(animFrameRef.current);
      if (targetProgress === 1 && settings.pageFlipSound) {
        playPageFlipSound();
      }
      const startTime = performance.now();
      const duration = Math.max(240, Math.abs(targetProgress - fromProgress) * 520);

      const step = (now: number) => {
        const elapsed = now - startTime;
        const t = Math.min(1, elapsed / duration);
        const eased = 1 - Math.pow(1 - t, 3);
        const current = fromProgress + (targetProgress - fromProgress) * eased;

        setFlip({
          active: true,
          direction,
          progress: current,
          isDragging: false,
          departingPage,
          arrivingPage,
          revealedPage,
        });

        if (t < 1) {
          animFrameRef.current = requestAnimationFrame(step);
        } else {
          setFlip((prev) => ({ ...prev, active: false, progress: 0 }));
          onComplete?.();
        }
      };

      animFrameRef.current = requestAnimationFrame(step);
    },
    [settings.pageFlipSound],
  );

  const hasNext = isDesktopSpread
    ? Boolean(leftPageNumber && leftPageNumber < 604)
    : rightPageNumber < 604;

  const triggerNextTurn = useCallback(async () => {
    if (flip.active || !hasNext) return;

    if (!isDesktopSpread) {
      const nextNum = Math.min(604, rightPageNumber + 1);
      try {
        const nextData = await fetchMushafPage(nextNum);
        animateFlipTo(
          'next',
          0,
          1,
          rightPageData,
          nextData,
          nextData,
          onNextSpread,
        );
      } catch {
        onNextSpread();
      }
      return;
    }

    const nextRightNum = Math.min(604, rightPageNumber + 2);
    const nextLeftNum = nextRightNum + 1 <= 604 ? nextRightNum + 1 : null;

    let arrivingRight: MushafPageData | null = null;
    let revealedLeft: MushafPageData | null = null;
    try {
      [arrivingRight, revealedLeft] = await Promise.all([
        fetchMushafPage(nextRightNum),
        nextLeftNum ? fetchMushafPage(nextLeftNum) : Promise.resolve(null),
      ]);
    } catch {
      onNextSpread();
      return;
    }

    animateFlipTo(
      'next',
      0,
      1,
      leftPageData,
      arrivingRight,
      revealedLeft,
      onNextSpread,
    );
  }, [
    flip.active,
    hasNext,
    isDesktopSpread,
    rightPageNumber,
    rightPageData,
    leftPageData,
    animateFlipTo,
    onNextSpread,
  ]);

  const triggerPrevTurn = useCallback(async () => {
    if (flip.active || rightPageNumber <= 1) return;

    if (!isDesktopSpread) {
      const prevNum = Math.max(1, rightPageNumber - 1);
      try {
        const prevData = await fetchMushafPage(prevNum);
        animateFlipTo(
          'prev',
          0,
          1,
          rightPageData,
          prevData,
          prevData,
          onPrevSpread,
        );
      } catch {
        onPrevSpread();
      }
      return;
    }

    const prevRightNum = Math.max(1, rightPageNumber - 2);
    const prevLeftNum = prevRightNum + 1;

    let revealedRight: MushafPageData | null = null;
    let arrivingLeft: MushafPageData | null = null;
    try {
      [revealedRight, arrivingLeft] = await Promise.all([
        fetchMushafPage(prevRightNum),
        fetchMushafPage(prevLeftNum),
      ]);
    } catch {
      onPrevSpread();
      return;
    }

    animateFlipTo(
      'prev',
      0,
      1,
      rightPageData,
      arrivingLeft,
      revealedRight,
      onPrevSpread,
    );
  }, [
    flip.active,
    isDesktopSpread,
    rightPageNumber,
    rightPageData,
    animateFlipTo,
    onPrevSpread,
  ]);

  const startEdgeDrag = async (
    e: React.PointerEvent,
    direction: 'next' | 'prev',
  ) => {
    if (flip.active) return;
    if (direction === 'next' && !hasNext) return;
    if (direction === 'prev' && rightPageNumber <= 1) return;

    const bookEl = bookRef.current;
    if (!bookEl) return;
    const halfWidth = Math.max(
      200,
      isDesktopSpread ? bookEl.clientWidth / 2 : bookEl.clientWidth,
    );

    dragMetaRef.current = {
      startX: e.clientX,
      direction,
      width: halfWidth,
      active: true,
    };

    if (!isDesktopSpread) {
      const targetNum =
        direction === 'next'
          ? Math.min(604, rightPageNumber + 1)
          : Math.max(1, rightPageNumber - 1);
      const targetData = await fetchMushafPage(targetNum).catch(() => null);
      if (!dragMetaRef.current?.active) return;
      setFlip({
        active: true,
        direction,
        progress: 0.04,
        isDragging: true,
        departingPage: rightPageData,
        arrivingPage: targetData,
        revealedPage: targetData,
      });
      return;
    }

    if (direction === 'next') {
      const nextRightNum = Math.min(604, rightPageNumber + 2);
      const nextLeftNum = nextRightNum + 1 <= 604 ? nextRightNum + 1 : null;
      const [arrivingRight, revealedLeft] = await Promise.all([
        fetchMushafPage(nextRightNum).catch(() => null),
        nextLeftNum
          ? fetchMushafPage(nextLeftNum).catch(() => null)
          : Promise.resolve(null),
      ]);
      if (!dragMetaRef.current?.active) return;
      setFlip({
        active: true,
        direction: 'next',
        progress: 0.04,
        isDragging: true,
        departingPage: leftPageData,
        arrivingPage: arrivingRight,
        revealedPage: revealedLeft,
      });
    } else {
      const prevRightNum = Math.max(1, rightPageNumber - 2);
      const prevLeftNum = prevRightNum + 1;
      const [revealedRight, arrivingLeft] = await Promise.all([
        fetchMushafPage(prevRightNum).catch(() => null),
        fetchMushafPage(prevLeftNum).catch(() => null),
      ]);
      if (!dragMetaRef.current?.active) return;
      setFlip({
        active: true,
        direction: 'prev',
        progress: 0.04,
        isDragging: true,
        departingPage: rightPageData,
        arrivingPage: arrivingLeft,
        revealedPage: revealedRight,
      });
    }
  };

  useEffect(() => {
    const onPointerMove = (e: PointerEvent) => {
      const meta = dragMetaRef.current;
      if (!meta || !meta.active) return;
      const dx = e.clientX - meta.startX;
      const rawProgress =
        meta.direction === 'next' ? dx / meta.width : -dx / meta.width;
      const clamped = Math.max(0.02, Math.min(0.98, rawProgress));
      setFlip((prev) =>
        prev.isDragging ? { ...prev, progress: clamped } : prev,
      );
    };

    const onPointerUp = () => {
      const meta = dragMetaRef.current;
      if (!meta || !meta.active) return;
      dragMetaRef.current = null;

      setFlip((curr) => {
        if (!curr.active) return curr;
        const shouldComplete = curr.progress > 0.28;
        animateFlipTo(
          curr.direction,
          curr.progress,
          shouldComplete ? 1 : 0,
          curr.departingPage,
          curr.arrivingPage,
          curr.revealedPage,
          shouldComplete
            ? curr.direction === 'next'
              ? onNextSpread
              : onPrevSpread
            : undefined,
        );
        return { ...curr, isDragging: false };
      });
    };

    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
    };
  }, [animateFlipTo, onNextSpread, onPrevSpread]);

  const progressRatio = Math.max(0, Math.min(1, rightPageNumber / 604));
  const rightStackDepth = Math.round(4 + (1 - progressRatio) * 12);
  const leftStackDepth = Math.round(4 + progressRatio * 12);

  const leafRotationDeg =
    flip.direction === 'next' ? flip.progress * 180 : -flip.progress * 180;
  const curlIntensity = Math.sin(flip.progress * Math.PI);

  const displayedRightPage =
    flip.active &&
    ((isDesktopSpread && flip.direction === 'prev') || !isDesktopSpread) &&
    flip.revealedPage
      ? flip.revealedPage
      : rightPageData;

  const displayedLeftPage =
    flip.active && flip.direction === 'next' && flip.revealedPage
      ? flip.revealedPage
      : leftPageData;

  const spreadWidth = Math.round(1380 * Math.max(0.85, Math.min(1.2, settings.pageZoom)));

  return (
    <div className="w-full max-w-full h-full flex flex-col items-center justify-center min-h-0">
      {/* 3D Open Mushaf Binding Container */}
      <div
        ref={bookRef}
        className="relative w-full flex-1 min-h-0 mx-auto rounded-2xl p-1.5 sm:p-2.5 transition-all duration-300 flex flex-col"
        style={{
          maxWidth: `min(100%, ${spreadWidth}px)`,
          perspective: '2600px',
          background: theme.isDark
            ? 'linear-gradient(135deg, #1b2817 0%, #10190e 50%, #1b2817 100%)'
            : 'linear-gradient(135deg, #344724 0%, #233118 50%, #344724 100%)',
          boxShadow:
            '0 28px 70px -18px rgba(0,0,0,0.55), inset 0 0 0 1.5px rgba(201,167,78,0.45)',
        }}
      >
        {/* Gold Leather Binding Corners */}
        <div
          className="pointer-events-none absolute top-1.5 right-1.5 w-5 h-5 border-t-2 border-r-2 rounded-tr-lg"
          style={{ borderColor: theme.goldAccent }}
        />
        <div
          className="pointer-events-none absolute top-1.5 left-1.5 w-5 h-5 border-t-2 border-l-2 rounded-tl-lg"
          style={{ borderColor: theme.goldAccent }}
        />
        <div
          className="pointer-events-none absolute bottom-1.5 right-1.5 w-5 h-5 border-b-2 border-r-2 rounded-br-lg"
          style={{ borderColor: theme.goldAccent }}
        />
        <div
          className="pointer-events-none absolute bottom-1.5 left-1.5 w-5 h-5 border-b-2 border-l-2 rounded-bl-lg"
          style={{ borderColor: theme.goldAccent }}
        />

        {/* Stacked Paper Depth */}
        <div
          className="relative grid grid-cols-1 lg:grid-cols-2 rounded-xl overflow-visible flex-1 min-h-0 h-full"
          style={{
            transformStyle: 'preserve-3d',
            boxShadow: `-${leftStackDepth}px 4px 0 -2px ${
              theme.isDark ? '#2a3328' : '#dfd5c0'
            }, ${rightStackDepth}px 4px 0 -2px ${
              theme.isDark ? '#2a3328' : '#dfd5c0'
            }`,
          }}
        >
          {/* RIGHT PAGE SLOT (Odd Page in RTL) */}
          <div className="relative min-w-0 h-full min-h-0">
            {displayedRightPage && (
              <MushafPage2D
                pageData={displayedRightPage}
                theme={theme}
                settings={settings}
                activeVerseKey={activeVerseKey}
                playingVerseKey={playingVerseKey}
                activeWordPosition={activeWordPosition}
                popoverVerseKey={popoverVerseKey}
                bookmarkedKeys={bookmarkedKeys}
                riwayahTexts={riwayahTexts}
                bookSpineSide="right"
                hideFooterControls={hideFooterControls}
                onSelectVerse={onSelectVerse}
                onDismissPopover={onDismissPopover}
                onOpenTafsir={onOpenTafsir}
                onPlayVerse={onPlayVerse}
                onToggleBookmark={onToggleBookmark}
                onInspectWord={onInspectWord}
                onOpenMutashabihat={onOpenMutashabihat}
                onOpenStudio={onOpenStudio}
                onOpenTajweedRules={onOpenTajweedRules}
                onCycleAutoScroll={onCycleAutoScroll}
                onResetRiwayah={onResetRiwayah}
                onOpenSearch={onOpenSearch}
                onOpenJuz={onOpenJuz}
                onOpenMenu={onOpenMenu}
                onOpenHifzKhatmah={onOpenHifzKhatmah}
                onDisableHifz={onDisableHifz}
                onPrevPage={triggerPrevTurn}
                onNextPage={triggerNextTurn}
                onToggleFocus={onToggleFocus}
                onZoomIn={onZoomIn}
                onZoomOut={onZoomOut}
                compact
              />
            )}

            {rightPageNumber > 1 && (
              <button
                type="button"
                onPointerDown={(e) => startEdgeDrag(e, 'prev')}
                onClick={triggerPrevTurn}
                title="اسحب أو انقر للصفحة السابقة"
                className="flex absolute top-14 bottom-14 right-0 w-7 lg:w-9 z-30 items-center justify-center opacity-0 hover:opacity-100 transition-opacity cursor-w-resize"
                style={{
                  background:
                    'linear-gradient(to left, rgba(201,167,78,0.18), transparent)',
                }}
              >
                <ChevronRight
                  className="w-5 h-5"
                  style={{ color: theme.goldAccent }}
                />
              </button>
            )}

            {!isDesktopSpread && hasNext && (
              <button
                type="button"
                onPointerDown={(e) => startEdgeDrag(e, 'next')}
                onClick={triggerNextTurn}
                title="اسحب أو انقر للصفحة التالية"
                className="flex lg:hidden absolute top-14 bottom-14 left-0 w-7 z-30 items-center justify-center opacity-0 hover:opacity-100 transition-opacity cursor-e-resize"
                style={{
                  background:
                    'linear-gradient(to right, rgba(201,167,78,0.18), transparent)',
                }}
              >
                <ChevronLeft
                  className="w-5 h-5"
                  style={{ color: theme.goldAccent }}
                />
              </button>
            )}
          </div>

          {/* LEFT PAGE SLOT (Even Page in RTL - Desktop Only) */}
          <div className="relative min-w-0 h-full min-h-0 hidden lg:block">
            {displayedLeftPage ? (
              <MushafPage2D
                pageData={displayedLeftPage}
                theme={theme}
                settings={settings}
                activeVerseKey={activeVerseKey}
                playingVerseKey={playingVerseKey}
                activeWordPosition={activeWordPosition}
                popoverVerseKey={popoverVerseKey}
                bookmarkedKeys={bookmarkedKeys}
                riwayahTexts={riwayahTexts}
                bookSpineSide="left"
                hideFooterControls={hideFooterControls}
                onSelectVerse={onSelectVerse}
                onDismissPopover={onDismissPopover}
                onOpenTafsir={onOpenTafsir}
                onPlayVerse={onPlayVerse}
                onToggleBookmark={onToggleBookmark}
                onInspectWord={onInspectWord}
                onOpenMutashabihat={onOpenMutashabihat}
                onOpenStudio={onOpenStudio}
                onOpenTajweedRules={onOpenTajweedRules}
                onCycleAutoScroll={onCycleAutoScroll}
                onResetRiwayah={onResetRiwayah}
                onOpenSearch={onOpenSearch}
                onOpenJuz={onOpenJuz}
                onOpenMenu={onOpenMenu}
                onOpenHifzKhatmah={onOpenHifzKhatmah}
                onDisableHifz={onDisableHifz}
                onPrevPage={triggerPrevTurn}
                onNextPage={triggerNextTurn}
                onToggleFocus={onToggleFocus}
                onZoomIn={onZoomIn}
                onZoomOut={onZoomOut}
                compact
              />
            ) : (
              <div
                className="h-full rounded-xl border flex flex-col items-center justify-center p-8 text-center"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.mutedText,
                }}
              >
                <p className="text-lg font-bold" style={{ color: theme.accent }}>
                  تم بحمد الله
                </p>
                <p className="text-xs mt-2">خاتمة المصحف الشريف</p>
              </div>
            )}

            {leftPageNumber && leftPageNumber < 604 && (
              <button
                type="button"
                onPointerDown={(e) => startEdgeDrag(e, 'next')}
                onClick={triggerNextTurn}
                title="اسحب أو انقر للصفحة التالية"
                className="flex absolute top-12 bottom-12 left-0 w-9 z-30 items-center justify-center opacity-0 hover:opacity-100 transition-opacity cursor-e-resize"
                style={{
                  background:
                    'linear-gradient(to right, rgba(201,167,78,0.18), transparent)',
                }}
              >
                <ChevronLeft
                  className="w-5 h-5"
                  style={{ color: theme.goldAccent }}
                />
              </button>
            )}
          </div>

          {/* CENTRAL 3D SPINE CREASE */}
          <div
            className="hidden lg:block pointer-events-none absolute top-0 bottom-0 left-1/2 -translate-x-1/2 w-6 z-20"
            style={{
              background:
                'linear-gradient(to right, transparent, rgba(0,0,0,0.28) 50%, transparent)',
            }}
          />

          {/* ANIMATED 3D FLIPPING PAGE LEAF (Desktop Spread + Mobile Single Page) */}
          {flip.active && (
            <div
              className="pointer-events-none absolute top-0 bottom-0 z-40"
              style={{
                width: isDesktopSpread ? '50%' : '100%',
                right: isDesktopSpread
                  ? flip.direction === 'prev'
                    ? '0%'
                    : undefined
                  : '0%',
                left: isDesktopSpread
                  ? flip.direction === 'next'
                    ? '0%'
                    : undefined
                  : '0%',
                transformOrigin:
                  flip.direction === 'next' ? 'right center' : 'left center',
                transformStyle: 'preserve-3d',
                transform: `rotateY(${leafRotationDeg}deg)`,
              }}
            >
              <div
                className="absolute inset-0 overflow-hidden rounded-xl"
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  boxShadow: `0 12px 35px rgba(0,0,0,${0.25 + curlIntensity * 0.25})`,
                }}
              >
                {flip.departingPage && (
                  <MushafPage2D
                    pageData={flip.departingPage}
                    theme={theme}
                    settings={settings}
                    activeVerseKey={activeVerseKey}
                    playingVerseKey={playingVerseKey}
                    popoverVerseKey={null}
                    bookmarkedKeys={bookmarkedKeys}
                    bookSpineSide={flip.direction === 'next' ? 'left' : 'right'}
                    showControlsInFrame={false}
                    onSelectVerse={() => {}}
                    onDismissPopover={() => {}}
                    onOpenTafsir={() => {}}
                    onPlayVerse={() => {}}
                    onToggleBookmark={() => {}}
                    compact
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      flip.direction === 'next'
                        ? `linear-gradient(to left, rgba(0,0,0,${
                            curlIntensity * 0.26
                          }), rgba(255,255,255,${curlIntensity * 0.14}) 35%, transparent)`
                        : `linear-gradient(to right, rgba(0,0,0,${
                            curlIntensity * 0.26
                          }), rgba(255,255,255,${curlIntensity * 0.14}) 35%, transparent)`,
                  }}
                />
              </div>

              <div
                className="absolute inset-0 overflow-hidden rounded-xl"
                style={{
                  backfaceVisibility: 'hidden',
                  WebkitBackfaceVisibility: 'hidden',
                  transform: 'rotateY(180deg)',
                  boxShadow: `0 12px 35px rgba(0,0,0,${0.25 + curlIntensity * 0.25})`,
                }}
              >
                {flip.arrivingPage && (
                  <MushafPage2D
                    pageData={flip.arrivingPage}
                    theme={theme}
                    settings={settings}
                    activeVerseKey={activeVerseKey}
                    playingVerseKey={playingVerseKey}
                    popoverVerseKey={null}
                    bookmarkedKeys={bookmarkedKeys}
                    bookSpineSide={flip.direction === 'next' ? 'right' : 'left'}
                    showControlsInFrame={false}
                    onSelectVerse={() => {}}
                    onDismissPopover={() => {}}
                    onOpenTafsir={() => {}}
                    onPlayVerse={() => {}}
                    onToggleBookmark={() => {}}
                    compact
                  />
                )}
                <div
                  className="pointer-events-none absolute inset-0"
                  style={{
                    background:
                      flip.direction === 'next'
                        ? `linear-gradient(to right, rgba(0,0,0,${
                            curlIntensity * 0.24
                          }), rgba(255,255,255,${curlIntensity * 0.12}) 35%, transparent)`
                        : `linear-gradient(to left, rgba(0,0,0,${
                            curlIntensity * 0.24
                          }), rgba(255,255,255,${curlIntensity * 0.12}) 35%, transparent)`,
                  }}
                />
              </div>
            </div>
          )}
        </div>

        {/* Interactive 3D Embossed Gilded Leather Cover */}
        {(coverClosed || coverOpening) && (
          <div
            role="button"
            tabIndex={0}
            onClick={() => {
              if (coverOpening) return;
              if (settings.pageFlipSound) playPageFlipSound();
              setCoverOpening(true);
              window.setTimeout(() => {
                setCoverClosed(false);
                setCoverOpening(false);
              }, 620);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                if (settings.pageFlipSound) playPageFlipSound();
                setCoverOpening(true);
                window.setTimeout(() => {
                  setCoverClosed(false);
                  setCoverOpening(false);
                }, 620);
              }
            }}
            className="absolute inset-0 z-50 rounded-2xl border-2 flex flex-col items-center justify-center p-6 text-center cursor-pointer transition-transform duration-600 ease-in-out"
            style={{
              background: theme.isDark
                ? 'radial-gradient(circle at center, #1E3224 0%, #0E1B12 72%, #070E09 100%)'
                : 'radial-gradient(circle at center, #2B4527 0%, #192C16 72%, #101D0E 100%)',
              borderColor: theme.goldAccent,
              transformOrigin: 'left center',
              transform: coverOpening ? 'rotateY(-165deg)' : 'rotateY(0deg)',
              backfaceVisibility: 'hidden',
              boxShadow:
                '0 25px 65px rgba(0,0,0,0.75), inset 0 0 0 10px rgba(201,167,78,0.18)',
            }}
          >
            <div
              className="w-full max-w-md h-full max-h-[440px] rounded-2xl border-2 p-6 flex flex-col items-center justify-between"
              style={{
                borderColor: theme.goldAccent,
                boxShadow: 'inset 0 0 0 2px rgba(229, 195, 102, 0.35)',
              }}
            >
              <div className="text-xs font-bold tracking-wider" style={{ color: '#F3DF98' }}>
                بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ
              </div>

              <div
                className="w-40 h-40 sm:w-48 sm:h-48 rounded-full border-2 flex flex-col items-center justify-center p-4 shadow-xl"
                style={{
                  borderColor: '#E5C366',
                  background:
                    'radial-gradient(circle, rgba(201,167,78,0.22) 0%, rgba(18,32,16,0.92) 72%)',
                }}
              >
                <span
                  className="text-xl sm:text-2xl font-bold"
                  style={{
                    fontFamily: 'var(--font-quran-amiri)',
                    color: '#FAF0CA',
                  }}
                >
                  الْقُرْآنُ الْكَرِيمُ
                </span>
                <span className="text-xs mt-1.5 font-semibold" style={{ color: '#DFC16D' }}>
                  مصحف الزاهد الميسر
                </span>
              </div>

              <div
                className="px-4 py-2 rounded-full border text-xs font-bold"
                style={{
                  borderColor: '#E5C366',
                  backgroundColor: 'rgba(201,167,78,0.18)',
                  color: '#FAF0CA',
                }}
              >
                اضغط لفتح المصحف الشريف
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Discrete Under-Book Spread Quick Flip Bar (hidden during audio bar playback) */}
      {!settings.pureFocusMode && !hideFooterControls && (
        <div className="mt-2.5 flex flex-wrap items-center justify-center gap-2.5 text-xs">
          <button
            type="button"
            onClick={triggerPrevTurn}
            disabled={rightPageNumber <= 1 || flip.active}
            className="px-3.5 py-1.5 rounded-full border font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.uiText,
            }}
          >
            <ChevronRight className="w-4 h-4" />
            <span>السابقة</span>
          </button>

          <span
            className="px-2 py-1 font-semibold tabular-nums"
            style={{ color: theme.accent }}
          >
            {isDesktopSpread && leftPageNumber
              ? `${toArabicIndicDigits(rightPageNumber)} – ${toArabicIndicDigits(leftPageNumber)} / ٦٠٤`
              : `${toArabicIndicDigits(rightPageNumber)} / ٦٠٤`}
          </span>

          <button
            type="button"
            onClick={triggerNextTurn}
            disabled={!hasNext || flip.active}
            className="px-3.5 py-1.5 rounded-full border font-semibold inline-flex items-center gap-1 disabled:opacity-40 cursor-pointer"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.uiText,
            }}
          >
            <span>التالية</span>
            <ChevronLeft className="w-4 h-4" />
          </button>

          <button
            type="button"
            onClick={() => {
              if (settings.pageFlipSound) playPageFlipSound();
              setCoverOpening(false);
              setCoverClosed(true);
            }}
            className="px-3 py-1.5 rounded-full border font-semibold inline-flex items-center gap-1 cursor-pointer"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>غلاف المصحف</span>
          </button>
        </div>
      )}
    </div>
  );
};
