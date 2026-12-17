import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Heart, Layers, Sparkles, X } from 'lucide-react';
import { IndexSearchModal } from './components/IndexSearchModal';
import { MushafFlipBook3D } from './components/MushafFlipBook3D';
import { MushafPage2D } from './components/MushafPage2D';
import { MiniAudioBar, TafsirBottomSheet } from './components/TafsirAudioBar';
import { ThemeLabDrawer } from './components/ThemeLabDrawer';
import {
  FALLBACK_PAGES,
  SURAHS,
  toArabicIndicDigits,
} from './data/quranFallback';
import { BORDER_OPTIONS, DEFAULT_MUSHAF_SETTINGS, MUSHAF_THEMES } from './data/themes';
import {
  fetchMushafPage,
  getAyahAudioUrl,
  getNextAyahCoordinates,
  getPreviousAyahCoordinates,
  prefetchAdjacentPages,
  resolveVersePage,
} from './services/quranApi';
import {
  BookmarkItem,
  BorderStyleId,
  MushafPageData,
  MushafSettings,
  QuranVerse,
  ThemeId,
  ViewMode,
} from './types/mushaf';
import { playPageFlipSound } from './utils/pageSound';

const SETTINGS_STORAGE_KEY = 'zahid_mushaf_settings_v3';
const PAGE_STORAGE_KEY = 'zahid_mushaf_page_v1';
const BOOKMARKS_STORAGE_KEY = 'zahid_mushaf_bookmarks_v1';

function loadStoredSettings(): MushafSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const themeId: ThemeId = MUSHAF_THEMES[parsed.themeId as ThemeId]
        ? parsed.themeId
        : DEFAULT_MUSHAF_SETTINGS.themeId;
      const validModes: ViewMode[] = ['2d-single', '3d-flip', '2d-study'];
      const viewMode: ViewMode = validModes.includes(parsed.viewMode)
        ? parsed.viewMode
        : DEFAULT_MUSHAF_SETTINGS.viewMode;
      const borderId: BorderStyleId = BORDER_OPTIONS.some(
        (b) => b.id === parsed.borderId,
      )
        ? parsed.borderId
        : DEFAULT_MUSHAF_SETTINGS.borderId;
      const fontWeight =
        typeof parsed.fontWeight === 'number' &&
        parsed.fontWeight >= 400 &&
        parsed.fontWeight <= 800
          ? parsed.fontWeight
          : DEFAULT_MUSHAF_SETTINGS.fontWeight;
      return {
        ...DEFAULT_MUSHAF_SETTINGS,
        ...parsed,
        themeId,
        viewMode,
        borderId,
        fontWeight,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_MUSHAF_SETTINGS;
}

function loadStoredPage(): number {
  try {
    const raw = localStorage.getItem(PAGE_STORAGE_KEY);
    const parsed = Number(raw);
    if (!Number.isNaN(parsed) && parsed >= 1 && parsed <= 604) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return 1;
}

function loadStoredBookmarks(): BookmarkItem[] {
  try {
    const raw = localStorage.getItem(BOOKMARKS_STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // ignore
  }
  return [];
}

function buildFallbackVerse(
  surahId: number,
  verseNumber: number,
  pageNumber: number,
): QuranVerse {
  const verseKey = `${surahId}:${verseNumber}`;
  return {
    id: surahId * 1000 + verseNumber,
    verseKey,
    surahId,
    verseNumber,
    pageNumber,
    juzNumber: 1,
    hizbNumber: 1,
    textUthmani: '',
    textImlaei: '',
    textIndopak: '',
    words: [],
  };
}

export default function App() {
  const [settings, setSettings] = useState<MushafSettings>(loadStoredSettings);
  const [currentPage, setCurrentPage] = useState<number>(loadStoredPage);
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(loadStoredBookmarks);

  const [primaryPageData, setPrimaryPageData] = useState<MushafPageData | null>(
    () => FALLBACK_PAGES[loadStoredPage()] || null,
  );
  const [partnerPageData, setPartnerPageData] = useState<MushafPageData | null>(
    null,
  );
  const [loadingPage, setLoadingPage] = useState<boolean>(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const [selectedVerse, setSelectedVerse] = useState<QuranVerse | null>(null);
  const [popoverVerseKey, setPopoverVerseKey] = useState<string | null>(null);
  const [tafsirOpen, setTafsirOpen] = useState<boolean>(false);

  const [playingVerse, setPlayingVerse] = useState<QuranVerse | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [audioBarOpen, setAudioBarOpen] = useState<boolean>(false);
  const [repeatVerse, setRepeatVerse] = useState<boolean>(false);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerInitialTab, setDrawerInitialTab] = useState<
    'appearance' | 'fonts' | 'audio'
  >('appearance');
  const [indexOpen, setIndexOpen] = useState(false);
  const [indexInitialTab, setIndexInitialTab] = useState<
    'surahs' | 'juz' | 'search' | 'bookmarks'
  >('surahs');
  const [aboutOpen, setAboutOpen] = useState(false);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const triedBackupCdnRef = useRef<boolean>(false);
  const loadedReciterRef = useRef<string>(settings.reciterId);

  const theme =
    MUSHAF_THEMES[settings.themeId] || MUSHAF_THEMES['royal-zahid-olive'];

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme.isDark);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings, theme]);

  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = settings.playbackRate || 1;
    }
  }, [settings.playbackRate, playingVerse]);

  useEffect(() => {
    try {
      localStorage.setItem(PAGE_STORAGE_KEY, String(currentPage));
    } catch {
      // ignore
    }
  }, [currentPage]);

  useEffect(() => {
    try {
      localStorage.setItem(BOOKMARKS_STORAGE_KEY, JSON.stringify(bookmarks));
    } catch {
      // ignore
    }
  }, [bookmarks]);

  const updateSettings = useCallback((partial: Partial<MushafSettings>) => {
    setSettings((prev) => ({ ...prev, ...partial }));
  }, []);

  const adjustZoom = useCallback((delta: number) => {
    setSettings((prev) => {
      const next = Math.max(
        0.75,
        Math.min(1.75, Number((prev.pageZoom + delta).toFixed(2))),
      );
      return { ...prev, pageZoom: next };
    });
  }, []);

  const isFlipSpread = settings.viewMode === '3d-flip';
  const rightSpreadPageNum = useMemo(() => {
    if (!isFlipSpread) return currentPage;
    return currentPage % 2 === 1 ? currentPage : Math.max(1, currentPage - 1);
  }, [currentPage, isFlipSpread]);

  const leftSpreadPageNum = useMemo(() => {
    if (!isFlipSpread) return null;
    const candidate = rightSpreadPageNum + 1;
    return candidate <= 604 ? candidate : null;
  }, [rightSpreadPageNum, isFlipSpread]);

  useEffect(() => {
    let cancelled = false;
    setLoadingPage(true);
    setPageError(null);

    const targetPrimary = isFlipSpread ? rightSpreadPageNum : currentPage;

    Promise.all([
      fetchMushafPage(targetPrimary),
      leftSpreadPageNum ? fetchMushafPage(leftSpreadPageNum) : Promise.resolve(null),
    ])
      .then(([p1, p2]) => {
        if (cancelled) return;
        setPrimaryPageData(p1);
        setPartnerPageData(p2);
        setLoadingPage(false);
        prefetchAdjacentPages(targetPrimary);
      })
      .catch((err) => {
        if (cancelled) return;
        setPageError(
          err instanceof Error
            ? err.message
            : 'تعذر تحميل الصفحة، تأكد من الاتصال بالإنترنت.',
        );
        setLoadingPage(false);
      });

    return () => {
      cancelled = true;
    };
  }, [currentPage, isFlipSpread, rightSpreadPageNum, leftSpreadPageNum]);

  const goToPage = useCallback((page: number, highlightVerseKey?: string) => {
    const safe = Math.max(1, Math.min(604, page));
    setCurrentPage(safe);
    setPopoverVerseKey(null);
    if (highlightVerseKey) {
      fetchMushafPage(safe)
        .then((pData) => {
          const found = pData.verses.find(
            (v) => v.verseKey === highlightVerseKey,
          );
          if (found) setSelectedVerse(found);
        })
        .catch(() => {});
    }
  }, []);

  const handleNextPage = useCallback(() => {
    const step = isFlipSpread ? 2 : 1;
    setPopoverVerseKey(null);
    if (settings.viewMode !== '3d-flip' && settings.pageFlipSound) {
      playPageFlipSound();
    }
    setCurrentPage((p) => Math.min(604, p + step));
  }, [isFlipSpread, settings.viewMode, settings.pageFlipSound]);

  const handlePrevPage = useCallback(() => {
    const step = isFlipSpread ? 2 : 1;
    setPopoverVerseKey(null);
    if (settings.viewMode !== '3d-flip' && settings.pageFlipSound) {
      playPageFlipSound();
    }
    setCurrentPage((p) => Math.max(1, p - step));
  }, [isFlipSpread, settings.viewMode, settings.pageFlipSound]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement ||
        e.target instanceof HTMLSelectElement
      ) {
        return;
      }
      if (e.key === 'ArrowLeft') {
        handleNextPage();
      } else if (e.key === 'ArrowRight') {
        handlePrevPage();
      } else if (e.key === 'Escape') {
        if (popoverVerseKey) setPopoverVerseKey(null);
        else if (tafsirOpen) setTafsirOpen(false);
        else if (settings.pureFocusMode) updateSettings({ pureFocusMode: false });
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    handleNextPage,
    handlePrevPage,
    popoverVerseKey,
    tafsirOpen,
    settings.pureFocusMode,
    updateSettings,
  ]);

  const bookmarkedKeys = useMemo(
    () => new Set(bookmarks.map((b) => b.verseKey)),
    [bookmarks],
  );

  const toggleBookmark = useCallback(
    (verse: QuranVerse) => {
      setBookmarks((prev) => {
        const exists = prev.find((b) => b.verseKey === verse.verseKey);
        if (exists) {
          return prev.filter((b) => b.verseKey !== verse.verseKey);
        }
        const surah = SURAHS.find((s) => s.id === verse.surahId);
        const newItem: BookmarkItem = {
          id: `${verse.verseKey}-${Date.now()}`,
          verseKey: verse.verseKey,
          pageNumber: verse.pageNumber || currentPage,
          surahName: surah?.nameArabic || '',
          excerpt: verse.textUthmani,
          createdAt: Date.now(),
        };
        return [newItem, ...prev];
      });
    },
    [currentPage],
  );

  const removeBookmark = useCallback((id: string) => {
    setBookmarks((prev) => prev.filter((b) => b.id !== id));
  }, []);

  const allVisibleVerses = useMemo(() => {
    const list: QuranVerse[] = [];
    if (primaryPageData) list.push(...primaryPageData.verses);
    if (isFlipSpread && partnerPageData) list.push(...partnerPageData.verses);
    return list;
  }, [primaryPageData, partnerPageData, isFlipSpread]);

  // Keep playingVerse enriched with full verse object once new page data arrives
  useEffect(() => {
    if (!playingVerse) return;
    const matched = allVisibleVerses.find(
      (v) => v.verseKey === playingVerse.verseKey,
    );
    if (matched && !playingVerse.textUthmani) {
      setPlayingVerse(matched);
      setSelectedVerse(matched);
    }
  }, [allVisibleVerses, playingVerse]);

  const preloadNextAyahAudio = useCallback(
    (surahId: number, verseNumber: number, reciterId: string) => {
      const next = getNextAyahCoordinates(surahId, verseNumber);
      if (!next) return;
      if (!preloadAudioRef.current) {
        preloadAudioRef.current = new Audio();
        preloadAudioRef.current.preload = 'auto';
      }
      preloadAudioRef.current.src = getAyahAudioUrl(
        next.surahId,
        next.verseNumber,
        reciterId,
        false,
      );
    },
    [],
  );

  const startPlayingVerse = useCallback(
    (verse: QuranVerse, reciterOverride?: string) => {
      const activeReciter = reciterOverride || settings.reciterId;
      triedBackupCdnRef.current = false;
      loadedReciterRef.current = activeReciter;
      setPlayingVerse(verse);
      setSelectedVerse(verse);
      setAudioBarOpen(true);
      setIsPlaying(true);

      const audio = audioRef.current;
      if (audio) {
        audio.src = getAyahAudioUrl(
          verse.surahId,
          verse.verseNumber,
          activeReciter,
          false,
        );
        audio.load();
        audio.playbackRate = settings.playbackRate || 1;
        audio.play().catch(() => setIsPlaying(false));
      }

      preloadNextAyahAudio(verse.surahId, verse.verseNumber, activeReciter);
    },
    [settings.reciterId, settings.playbackRate, preloadNextAyahAudio],
  );

  // Immediately reload audio whenever reciter changes (whether from Settings Drawer OR MiniAudioBar)
  useEffect(() => {
    if (loadedReciterRef.current === settings.reciterId) return;
    loadedReciterRef.current = settings.reciterId;
    triedBackupCdnRef.current = false;

    const audio = audioRef.current;
    if (!audio || !playingVerse) return;

    const newUrl = getAyahAudioUrl(
      playingVerse.surahId,
      playingVerse.verseNumber,
      settings.reciterId,
      false,
    );
    audio.src = newUrl;
    audio.load();
    audio.playbackRate = settings.playbackRate || 1;

    if (isPlaying || audioBarOpen) {
      setIsPlaying(true);
      audio.play().catch(() => setIsPlaying(false));
    }
    preloadNextAyahAudio(
      playingVerse.surahId,
      playingVerse.verseNumber,
      settings.reciterId,
    );
  }, [
    settings.reciterId,
    settings.playbackRate,
    playingVerse,
    isPlaying,
    audioBarOpen,
    preloadNextAyahAudio,
  ]);

  const handleTogglePlay = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;

    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
      return;
    }

    const target = playingVerse || selectedVerse || allVisibleVerses[0];
    if (target) {
      const expectedSrc = getAyahAudioUrl(
        target.surahId,
        target.verseNumber,
        settings.reciterId,
        triedBackupCdnRef.current,
      );
      if (
        audio.src === expectedSrc &&
        playingVerse &&
        playingVerse.verseKey === target.verseKey
      ) {
        audio.playbackRate = settings.playbackRate || 1;
        audio.play().catch(() => setIsPlaying(false));
        setIsPlaying(true);
      } else {
        startPlayingVerse(target);
      }
    }
  }, [
    isPlaying,
    playingVerse,
    selectedVerse,
    allVisibleVerses,
    settings.reciterId,
    settings.playbackRate,
    startPlayingVerse,
  ]);

  const handleNextAyah = useCallback(() => {
    const active = playingVerse || allVisibleVerses[0];
    if (!active) {
      setIsPlaying(false);
      return;
    }

    if (repeatVerse && playingVerse) {
      startPlayingVerse(playingVerse);
      return;
    }

    const currentIdx = allVisibleVerses.findIndex(
      (v) => v.verseKey === active.verseKey,
    );

    // Next Ayah is already visible on current page/spread
    if (currentIdx >= 0 && currentIdx + 1 < allVisibleVerses.length) {
      const nextVerse = allVisibleVerses[currentIdx + 1];
      if (!isFlipSpread && nextVerse.pageNumber && nextVerse.pageNumber !== currentPage) {
        setCurrentPage(nextVerse.pageNumber);
      }
      startPlayingVerse(nextVerse);
      return;
    }

    // Reached end of visible page: advance synchronously to next Ayah AND turn the page!
    const nextCoords = getNextAyahCoordinates(active.surahId, active.verseNumber);
    if (!nextCoords) {
      setIsPlaying(false);
      return;
    }

    const targetPageNum = isFlipSpread
      ? Math.min(604, rightSpreadPageNum + 2)
      : Math.min(604, currentPage + 1);

    if (targetPageNum !== currentPage && settings.pageFlipSound) {
      playPageFlipSound();
    }

    const placeholder = buildFallbackVerse(
      nextCoords.surahId,
      nextCoords.verseNumber,
      targetPageNum,
    );
    startPlayingVerse(placeholder);
    setCurrentPage(targetPageNum);

    // Verify exact Mushaf page in case of Surah boundaries
    fetchMushafPage(targetPageNum)
      .then((pData) => {
        const match = pData.verses.find(
          (v) => v.verseKey === nextCoords.verseKey,
        );
        if (match) {
          setPlayingVerse(match);
          setSelectedVerse(match);
        } else {
          resolveVersePage(nextCoords.verseKey)
            .then((resolvedPage) => {
              if (resolvedPage !== targetPageNum) {
                setCurrentPage(resolvedPage);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [
    repeatVerse,
    playingVerse,
    allVisibleVerses,
    currentPage,
    isFlipSpread,
    rightSpreadPageNum,
    settings.pageFlipSound,
    startPlayingVerse,
  ]);

  const handlePrevAyah = useCallback(() => {
    const active = playingVerse || allVisibleVerses[0];
    if (!active) return;

    const currentIdx = allVisibleVerses.findIndex(
      (v) => v.verseKey === active.verseKey,
    );
    if (currentIdx > 0) {
      startPlayingVerse(allVisibleVerses[currentIdx - 1]);
      return;
    }

    const prevCoords = getPreviousAyahCoordinates(active.surahId, active.verseNumber);
    if (!prevCoords) return;

    const targetPageNum = Math.max(1, currentPage - (isFlipSpread ? 2 : 1));
    const placeholder = buildFallbackVerse(
      prevCoords.surahId,
      prevCoords.verseNumber,
      targetPageNum,
    );
    startPlayingVerse(placeholder);
    setCurrentPage(targetPageNum);

    fetchMushafPage(targetPageNum)
      .then((pData) => {
        const match = pData.verses.find(
          (v) => v.verseKey === prevCoords.verseKey,
        );
        if (match) {
          setPlayingVerse(match);
          setSelectedVerse(match);
        } else {
          resolveVersePage(prevCoords.verseKey)
            .then((resolvedPage) => {
              if (resolvedPage !== targetPageNum) {
                setCurrentPage(resolvedPage);
              }
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
  }, [
    playingVerse,
    allVisibleVerses,
    currentPage,
    isFlipSpread,
    startPlayingVerse,
  ]);

  const handleAudioError = useCallback(() => {
    const audio = audioRef.current;
    if (audio && playingVerse && !triedBackupCdnRef.current) {
      triedBackupCdnRef.current = true;
      audio.src = getAyahAudioUrl(
        playingVerse.surahId,
        playingVerse.verseNumber,
        settings.reciterId,
        true,
      );
      audio.load();
      audio.playbackRate = settings.playbackRate || 1;
      audio.play().catch(() => setIsPlaying(false));
      return;
    }
    setIsPlaying(false);
  }, [playingVerse, settings.reciterId, settings.playbackRate]);

  const handleChangeReciter = (reciterId: string) => {
    updateSettings({ reciterId });
  };

  const handleCycleSpeed = () => {
    const speeds = [0.75, 1, 1.25, 1.5];
    const idx = speeds.indexOf(settings.playbackRate);
    const next = speeds[(idx + 1) % speeds.length];
    updateSettings({ playbackRate: next });
  };

  const handleSelectVerse = useCallback((verse: QuranVerse) => {
    setSelectedVerse(verse);
    setPopoverVerseKey((prev) =>
      prev === verse.verseKey ? null : verse.verseKey,
    );
  }, []);

  const handleOpenTafsir = useCallback((verse: QuranVerse) => {
    setSelectedVerse(verse);
    setTafsirOpen(true);
  }, []);

  const handleOpenSearch = useCallback(() => {
    setIndexInitialTab('surahs');
    setIndexOpen(true);
  }, []);

  const handleOpenJuz = useCallback(() => {
    setIndexInitialTab('juz');
    setIndexOpen(true);
  }, []);

  const handleOpenMenu = useCallback(() => {
    setDrawerInitialTab('appearance');
    setDrawerOpen(true);
  }, []);

  const singlePageMaxWidth = Math.round(760 * Math.max(0.85, settings.pageZoom));

  return (
    <div
      className="h-[100dvh] w-full max-w-full overflow-hidden flex flex-col transition-colors duration-300"
      style={{
        backgroundColor: theme.canvasBg,
        color: theme.uiText,
      }}
    >
      {/* Hidden Real Audio Element with Primary + Backup CDN Failover */}
      <audio
        ref={audioRef}
        onEnded={handleNextAyah}
        onError={handleAudioError}
      />

      {/* Fit-to-Viewport Mushaf Canvas Stage */}
      <main
        className={`flex-1 min-h-0 w-full max-w-full mx-auto flex flex-col justify-center ${
          settings.pageZoom >= 1.2 ? 'p-1 sm:p-1.5' : 'p-1.5 sm:p-3'
        }`}
      >
        {pageError && (
          <div
            className="max-w-xl mx-auto mb-2 px-3 py-2 rounded-xl border text-xs flex items-center justify-between gap-3 shrink-0"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.uiText,
            }}
          >
            <span>{pageError}</span>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => p)}
              className="px-3 py-1 rounded-full text-xs font-bold cursor-pointer shrink-0"
              style={{ backgroundColor: theme.accent, color: theme.pageBg }}
            >
              إعادة المحاولة
            </button>
          </div>
        )}

        {loadingPage && !primaryPageData ? (
          <div
            className="max-w-[760px] w-full h-full mx-auto rounded-2xl border flex flex-col items-center justify-center gap-3"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
              color: theme.mutedText,
            }}
          >
            <Sparkles className="w-6 h-6" style={{ color: theme.goldAccent }} />
            <p className="text-sm font-medium">
              جاري تحميل صفحة {toArabicIndicDigits(currentPage)}...
            </p>
          </div>
        ) : settings.viewMode === '3d-flip' ? (
          <MushafFlipBook3D
            rightPageData={primaryPageData}
            leftPageData={partnerPageData}
            rightPageNumber={rightSpreadPageNum}
            leftPageNumber={leftSpreadPageNum}
            theme={theme}
            settings={settings}
            activeVerseKey={selectedVerse?.verseKey || null}
            playingVerseKey={playingVerse?.verseKey || null}
            popoverVerseKey={popoverVerseKey}
            bookmarkedKeys={bookmarkedKeys}
            hideFooterControls={audioBarOpen}
            onSelectVerse={handleSelectVerse}
            onDismissPopover={() => setPopoverVerseKey(null)}
            onOpenTafsir={handleOpenTafsir}
            onPlayVerse={(v) => startPlayingVerse(v)}
            onToggleBookmark={toggleBookmark}
            onNextSpread={handleNextPage}
            onPrevSpread={handlePrevPage}
            onOpenSearch={handleOpenSearch}
            onOpenJuz={handleOpenJuz}
            onOpenMenu={handleOpenMenu}
            onToggleFocus={() =>
              updateSettings({ pureFocusMode: !settings.pureFocusMode })
            }
            onZoomIn={() => adjustZoom(0.1)}
            onZoomOut={() => adjustZoom(-0.1)}
          />
        ) : (
          <div
            className="mx-auto transition-all duration-200 w-full h-full min-h-0"
            style={{ maxWidth: `min(100%, ${singlePageMaxWidth}px)` }}
          >
            {primaryPageData && (
              <MushafPage2D
                pageData={primaryPageData}
                theme={theme}
                settings={settings}
                activeVerseKey={selectedVerse?.verseKey || null}
                playingVerseKey={playingVerse?.verseKey || null}
                popoverVerseKey={popoverVerseKey}
                bookmarkedKeys={bookmarkedKeys}
                hideFooterControls={audioBarOpen}
                onSelectVerse={handleSelectVerse}
                onDismissPopover={() => setPopoverVerseKey(null)}
                onOpenTafsir={handleOpenTafsir}
                onPlayVerse={(v) => startPlayingVerse(v)}
                onToggleBookmark={toggleBookmark}
                onOpenSearch={handleOpenSearch}
                onOpenJuz={handleOpenJuz}
                onOpenMenu={handleOpenMenu}
                onPrevPage={handlePrevPage}
                onNextPage={handleNextPage}
                onToggleFocus={() =>
                  updateSettings({ pureFocusMode: !settings.pureFocusMode })
                }
                onZoomIn={() => adjustZoom(0.1)}
                onZoomOut={() => adjustZoom(-0.1)}
              />
            )}
          </div>
        )}
      </main>

      {/* Docked Compact Audio Player */}
      <MiniAudioBar
        open={audioBarOpen}
        theme={theme}
        isPlaying={isPlaying}
        reciterId={settings.reciterId}
        playbackRate={settings.playbackRate}
        repeatVerse={repeatVerse}
        onChangeReciter={handleChangeReciter}
        onCycleSpeed={handleCycleSpeed}
        onToggleRepeat={() => setRepeatVerse((r) => !r)}
        onTogglePlay={handleTogglePlay}
        onNextAyah={handleNextAyah}
        onPrevAyah={handlePrevAyah}
        onNextPage={handleNextPage}
        onPrevPage={handlePrevPage}
        onOpenAudioSettings={() => {
          setDrawerInitialTab('appearance');
          setDrawerOpen(true);
        }}
        onClose={() => {
          if (audioRef.current) audioRef.current.pause();
          setIsPlaying(false);
          setAudioBarOpen(false);
        }}
      />

      {/* Contextual Tafsir Bottom Sheet */}
      <TafsirBottomSheet
        open={tafsirOpen}
        verse={selectedVerse}
        theme={theme}
        onClose={() => setTafsirOpen(false)}
      />

      {/* Tabbed Settings & Theme Lab Drawer */}
      <ThemeLabDrawer
        open={drawerOpen}
        initialTab={drawerInitialTab}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        theme={theme}
        onUpdate={updateSettings}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {/* Surah, Juz, Search & Bookmarks Modal */}
      <IndexSearchModal
        open={indexOpen}
        onClose={() => setIndexOpen(false)}
        initialTab={indexInitialTab}
        theme={theme}
        currentPage={currentPage}
        bookmarks={bookmarks}
        onNavigatePage={goToPage}
        onRemoveBookmark={removeBookmark}
      />

      {/* Respectful About & Dedication Modal */}
      {aboutOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/55"
          onClick={() => setAboutOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg rounded-2xl border p-6 shadow-2xl"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.uiText,
            }}
          >
            <div
              className="flex items-center justify-between pb-3 mb-4 border-b"
              style={{ borderColor: theme.surfaceBorder }}
            >
              <h2 className="text-lg font-bold" style={{ color: theme.accent }}>
                مصحف الزاهد الميسر
              </h2>
              <button
                type="button"
                onClick={() => setAboutOpen(false)}
                className="p-1.5 rounded-full border cursor-pointer"
                style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="space-y-3 text-sm leading-7">
              <p>
                واجهة قرآنية مجانية بالكامل لوجه الله تعالى ضمن{' '}
                <strong>موسوعة الزاهد</strong>، تمنح القارئ تجربة مصحف حقيقي
                بخط مجمع الملك فهد وزخارف تذهيبية متكاملة.
              </p>

              <div
                className="p-3.5 rounded-xl border space-y-1.5 text-xs"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                }}
              >
                <div
                  className="font-bold flex items-center gap-1.5"
                  style={{ color: theme.accent }}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>المزايا المتوفرة مجاناً للجميع:</span>
                </div>
                <p>• ضغطة مطوّلة على أي آية للتفسير والرسم الإملائي والحفظ.</p>
                <p>• نقرتان على أي آية لبدء التلاوة المباشرة منها وتتبعها تلقائياً.</p>
                <p>• ١٢ سمة تغيّر هيكل الصحيفة، ٦ زخارف، ١٠ خطوط بتحكم السُمك، و٨ قراء.</p>
              </div>

              <div
                className="p-3.5 rounded-xl border text-xs leading-6"
                style={{
                  backgroundColor: theme.bannerBg,
                  borderColor: theme.goldAccent,
                  color: '#FAF4E4',
                }}
              >
                <div className="font-bold flex items-center gap-1.5 mb-1">
                  <Heart className="w-3.5 h-3.5" style={{ color: theme.goldAccent }} />
                  <span>إهداء وصدقة جارية</span>
                </div>
                <p>
                  رحمةٌ ونورٌ على روح الوالد <strong>مصطفى بسيوني</strong> رحمه الله
                  وغفر له، وذخرٌ وبركةٌ لأولاده، نسأل الله أن ينفع به في الدارين.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
