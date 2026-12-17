import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BookOpen, Heart, Layers, WifiOff, X } from 'lucide-react';
import { HifzKhatmahModal } from './components/HifzKhatmahModal';
import { IndexSearchModal } from './components/IndexSearchModal';
import { MushafFlipBook3D } from './components/MushafFlipBook3D';
import { MushafPage2D } from './components/MushafPage2D';
import { MutashabihatModal } from './components/MutashabihatModal';
import { MiniAudioBar, TafsirBottomSheet } from './components/TafsirAudioBar';
import { TajweedRulesModal } from './components/TajweedRulesModal';
import { ThemeLabDrawer } from './components/ThemeLabDrawer';
import { VerseStudioModal } from './components/VerseStudioModal';
import { WordInspectorModal } from './components/WordInspectorModal';
import {
  FALLBACK_PAGES,
  SURAHS,
  toArabicIndicDigits,
} from './data/quranFallback';
import {
  BORDER_OPTIONS,
  DEFAULT_MUSHAF_SETTINGS,
  MUSHAF_THEMES,
  resolveActiveTheme,
} from './data/themes';
import { useOnlineStatus } from './hooks/usePWAInstall';
import {
  cacheAudioUrlIfAllowed,
  getCachedAudioBlobUrl,
  loadOfflineConfig,
  saveOfflineConfig,
} from './services/offlineStorage';
import {
  fetchChapterWordSegments,
  fetchMushafPage,
  fetchSurahRiwayah,
  getAyahAudioUrl,
  getNextAyahCoordinates,
  getPreviousAyahCoordinates,
  prefetchAdjacentPages,
  resolveVersePage,
  VerseWordTimingData,
} from './services/quranApi';
import {
  AudioLoopRange,
  BookmarkItem,
  BorderStyleId,
  HifzMaskMode,
  KhatmahState,
  MushafPageData,
  MushafSettings,
  OfflineConfig,
  QuranVerse,
  QuranWord,
  RiwayahId,
  ThemeId,
  ViewMode,
} from './types/mushaf';
import { playPageFlipSound } from './utils/pageSound';

const SETTINGS_STORAGE_KEY = 'zahid_mushaf_settings_v3';
const PAGE_STORAGE_KEY = 'zahid_mushaf_page_v1';
const BOOKMARKS_STORAGE_KEY = 'zahid_mushaf_bookmarks_v1';
const KHATMAH_STORAGE_KEY = 'zahid_mushaf_khatmah_v1';

function getTodayDateStr(): string {
  return new Date().toISOString().slice(0, 10);
}

const DEFAULT_KHATMAH: KhatmahState = {
  pagesRead: [],
  lastPage: 1,
  dailyGoalPages: 20,
  todayDate: getTodayDateStr(),
  pagesReadToday: 0,
  streakDays: 0,
};

function loadStoredKhatmah(): KhatmahState {
  const today = getTodayDateStr();
  try {
    const raw = localStorage.getItem(KHATMAH_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const isNewDay = parsed.todayDate && parsed.todayDate !== today;
      return {
        ...DEFAULT_KHATMAH,
        ...parsed,
        pagesRead: Array.isArray(parsed.pagesRead) ? parsed.pagesRead : [],
        todayDate: today,
        pagesReadToday: isNewDay ? 0 : parsed.pagesReadToday || 0,
        streakDays:
          isNewDay && (parsed.pagesReadToday || 0) === 0
            ? 0
            : parsed.streakDays || 0,
      };
    }
  } catch {
    // ignore
  }
  return DEFAULT_KHATMAH;
}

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
      const validHifz: HifzMaskMode[] = ['off', 'hide-ending', 'hide-all'];
      const hifzMode: HifzMaskMode = validHifz.includes(parsed.hifzMode)
        ? parsed.hifzMode
        : DEFAULT_MUSHAF_SETTINGS.hifzMode;
      const validRiwayat: RiwayahId[] = ['hafs', 'warsh', 'qaloon', 'shubah', 'doori'];
      const riwayah: RiwayahId = validRiwayat.includes(parsed.riwayah)
        ? parsed.riwayah
        : DEFAULT_MUSHAF_SETTINGS.riwayah;
      return {
        ...DEFAULT_MUSHAF_SETTINGS,
        ...parsed,
        themeId,
        viewMode,
        borderId,
        fontWeight,
        hifzMode,
        riwayah,
        customTheme: parsed.customTheme
          ? { ...DEFAULT_MUSHAF_SETTINGS.customTheme, ...parsed.customTheme }
          : DEFAULT_MUSHAF_SETTINGS.customTheme,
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

export interface ZahidMushafExperienceProps {
  initialPage?: number;
  initialThemeId?: ThemeId;
  className?: string;
  embedded?: boolean;
}

export default function App({
  initialPage,
  initialThemeId,
  className = '',
  embedded = false,
}: ZahidMushafExperienceProps = {}) {
  const isEmbeddedContainer = useMemo(() => {
    if (embedded) return true;
    if (typeof window !== 'undefined') {
      return new URLSearchParams(window.location.search).get('embedded') === '1';
    }
    return false;
  }, [embedded]);
  const isOnline = useOnlineStatus();
  const [settings, setSettings] = useState<MushafSettings>(() => {
    const base = loadStoredSettings();
    if (initialThemeId && MUSHAF_THEMES[initialThemeId]) {
      return { ...base, themeId: initialThemeId };
    }
    return base;
  });
  const [offlineConfig, setOfflineConfig] = useState<OfflineConfig>(loadOfflineConfig);
  const [khatmah, setKhatmah] = useState<KhatmahState>(loadStoredKhatmah);
  const [currentPage, setCurrentPage] = useState<number>(() =>
    initialPage && initialPage >= 1 && initialPage <= 604
      ? initialPage
      : loadStoredPage(),
  );
  const [bookmarks, setBookmarks] = useState<BookmarkItem[]>(loadStoredBookmarks);

  const [isDesktopViewport, setIsDesktopViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth >= 1024 : true,
  );

  useEffect(() => {
    const onResize = () => setIsDesktopViewport(window.innerWidth >= 1024);
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const [primaryPageData, setPrimaryPageData] = useState<MushafPageData | null>(
    () => FALLBACK_PAGES[currentPage] || FALLBACK_PAGES[1] || null,
  );
  const [partnerPageData, setPartnerPageData] = useState<MushafPageData | null>(
    null,
  );
  const [riwayahTexts, setRiwayahTexts] = useState<Record<string, string>>({});
  const [loadingPage, setLoadingPage] = useState<boolean>(false);
  const [pageError, setPageError] = useState<string | null>(null);

  const [selectedVerse, setSelectedVerse] = useState<QuranVerse | null>(null);
  const [popoverVerseKey, setPopoverVerseKey] = useState<string | null>(null);
  const [tafsirOpen, setTafsirOpen] = useState<boolean>(false);

  const [playingVerse, setPlayingVerse] = useState<QuranVerse | null>(null);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [activeWordPosition, setActiveWordPosition] = useState<number | null>(null);
  const [audioBarOpen, setAudioBarOpen] = useState<boolean>(false);
  const [repeatVerse, setRepeatVerse] = useState<boolean>(false);
  const [audioLoop, setAudioLoop] = useState<AudioLoopRange | null>(null);

  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerInitialTab, setDrawerInitialTab] = useState<
    'appearance' | 'fonts' | 'audio' | 'offline'
  >('appearance');
  const [indexOpen, setIndexOpen] = useState(false);
  const [indexInitialTab, setIndexInitialTab] = useState<
    'surahs' | 'juz' | 'search' | 'bookmarks'
  >('surahs');
  const [hifzModalOpen, setHifzModalOpen] = useState(false);
  const [aboutOpen, setAboutOpen] = useState(false);

  const [mutashabihatVerse, setMutashabihatVerse] = useState<QuranVerse | null>(null);
  const [mutashabihatOpen, setMutashabihatOpen] = useState(false);
  const [inspectedTarget, setInspectedTarget] = useState<{
    word: QuranWord;
    verse: QuranVerse;
  } | null>(null);
  const [studioOpen, setStudioOpen] = useState(false);
  const [studioVerse, setStudioVerse] = useState<QuranVerse | null>(null);
  const [tajweedModalTab, setTajweedModalTab] = useState<
    'tajweed' | 'waqf' | 'sajdah' | null
  >(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const preloadAudioRef = useRef<HTMLAudioElement | null>(null);
  const triedBackupCdnRef = useRef<boolean>(false);
  const loadedReciterRef = useRef<string>(settings.reciterId);
  const activeObjectUrlRef = useRef<string | null>(null);
  const playSeqRef = useRef<number>(0);
  const loopIterationRef = useRef<number>(1);
  const wordTimingsMapRef = useRef<Record<string, VerseWordTimingData>>({});

  const theme = useMemo(() => resolveActiveTheme(settings), [settings]);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme.isDark);
    try {
      localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(settings));
    } catch {
      // ignore
    }
  }, [settings, theme]);

  // URL Deep Linking for Encyclopedia Embedding (?page=&surah=&ayah=&theme=)
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const params = new URLSearchParams(window.location.search);
    const tParam = params.get('theme') as ThemeId | null;
    if (tParam && MUSHAF_THEMES[tParam]) {
      setSettings((prev) => ({
        ...prev,
        themeId: tParam,
        borderId: MUSHAF_THEMES[tParam].defaultBorderId,
      }));
    }
    const pParam = Number(params.get('page'));
    if (!Number.isNaN(pParam) && pParam >= 1 && pParam <= 604) {
      setCurrentPage(pParam);
      return;
    }
    const sParam = Number(params.get('surah'));
    const aParam = Number(params.get('ayah') || 1);
    if (!Number.isNaN(sParam) && sParam >= 1 && sParam <= 114) {
      resolveVersePage(`${sParam}:${aParam}`).then((p) => {
        setCurrentPage(p);
      });
    }
  }, []);

  const handleUpdateOfflineConfig = useCallback((next: OfflineConfig) => {
    setOfflineConfig(next);
    saveOfflineConfig(next);
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(KHATMAH_STORAGE_KEY, JSON.stringify(khatmah));
    } catch {
      // ignore
    }
  }, [khatmah]);

  const markPageRead = useCallback((pageNum: number) => {
    const today = getTodayDateStr();
    setKhatmah((prev) => {
      const alreadyRead = prev.pagesRead.includes(pageNum);
      const isNewDay = prev.todayDate !== today;
      const baseTodayCount = isNewDay ? 0 : prev.pagesReadToday;
      const nextPagesReadToday = alreadyRead ? baseTodayCount : baseTodayCount + 1;
      const nextStreak =
        baseTodayCount === 0 && nextPagesReadToday > 0
          ? prev.streakDays + 1
          : prev.streakDays;

      return {
        ...prev,
        lastPage: pageNum,
        todayDate: today,
        pagesRead: alreadyRead ? prev.pagesRead : [...prev.pagesRead, pageNum],
        pagesReadToday: nextPagesReadToday,
        streakDays: nextStreak,
      };
    });
  }, []);

  // Automatically record reading progress after 8 seconds on a Mushaf page
  useEffect(() => {
    const timer = window.setTimeout(() => {
      markPageRead(currentPage);
    }, 8000);
    return () => window.clearTimeout(timer);
  }, [currentPage, markPageRead]);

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

  const isFlipSpread = settings.viewMode === '3d-flip' && isDesktopViewport;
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

  // Load authentic Riwayat text per Surah whenever non-Hafs riwayah is selected
  useEffect(() => {
    if (settings.riwayah === 'hafs') {
      setRiwayahTexts({});
      return;
    }
    const surahIds = Array.from(new Set(allVisibleVerses.map((v) => v.surahId)));
    if (surahIds.length === 0) return;

    let cancelled = false;
    Promise.all(
      surahIds.map((sId) => fetchSurahRiwayah(sId, settings.riwayah)),
    ).then((maps) => {
      if (cancelled) return;
      const merged: Record<string, string> = {};
      for (const m of maps) Object.assign(merged, m);
      setRiwayahTexts(merged);
    });
    return () => {
      cancelled = true;
    };
  }, [settings.riwayah, allVisibleVerses]);

  // Fetch & sync active word position during live recitation
  useEffect(() => {
    if (!playingVerse || !isPlaying || !settings.wordSyncEnabled) {
      setActiveWordPosition(null);
      return;
    }
    let cancelled = false;
    let rafId = 0;

    fetchChapterWordSegments(settings.reciterId, playingVerse.surahId).then(
      (map) => {
        if (!cancelled) {
          wordTimingsMapRef.current = { ...wordTimingsMapRef.current, ...map };
        }
      },
    );

    const tick = () => {
      if (cancelled) return;
      const audio = audioRef.current;
      if (audio && audio.duration > 0 && !audio.paused) {
        const audioCurrentMs = audio.currentTime * 1000;
        const audioDurationMs = audio.duration * 1000;
        const timing = wordTimingsMapRef.current[playingVerse.verseKey];

        if (timing && timing.segments.length > 0) {
          const scale = timing.totalMs / audioDurationMs;
          const mappedMs = audioCurrentMs * scale;
          const seg = timing.segments.find(
            (s) => mappedMs >= s.fromMs && mappedMs <= s.toMs,
          );
          if (seg) {
            setActiveWordPosition(seg.pos);
          }
        } else {
          const words = playingVerse.words.filter((w) => w.charTypeName !== 'end');
          if (words.length > 0) {
            const totalChars = words.reduce(
              (sum, w) => sum + Math.max(1, w.textImlaei.length),
              0,
            );
            const targetChar = (audio.currentTime / audio.duration) * totalChars;
            let acc = 0;
            for (const w of words) {
              acc += Math.max(1, w.textImlaei.length);
              if (targetChar <= acc) {
                setActiveWordPosition(w.position);
                break;
              }
            }
          }
        }
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
    };
  }, [playingVerse, isPlaying, settings.wordSyncEnabled, settings.reciterId]);

  const preloadNextAyahAudio = useCallback(
    (surahId: number, verseNumber: number, reciterId: string) => {
      const next = getNextAyahCoordinates(surahId, verseNumber);
      if (!next) return;
      const nextUrl = getAyahAudioUrl(
        next.surahId,
        next.verseNumber,
        reciterId,
        false,
        offlineConfig.audioQuality,
      );
      if (!preloadAudioRef.current) {
        preloadAudioRef.current = new Audio();
        preloadAudioRef.current.preload = 'auto';
      }
      preloadAudioRef.current.src = nextUrl;

      if (offlineConfig.mode !== 'online-only') {
        cacheAudioUrlIfAllowed(nextUrl, {
          verseKey: next.verseKey,
          reciterId,
          quality: offlineConfig.audioQuality,
        }).catch(() => {});
      }
    },
    [offlineConfig.audioQuality, offlineConfig.mode],
  );

  const loadAndPlayVerseAudio = useCallback(
    async (verse: QuranVerse, reciterId: string, useBackup: boolean) => {
      const seq = ++playSeqRef.current;
      const audio = audioRef.current;
      if (!audio) return;

      const quality = offlineConfig.audioQuality;
      const remoteUrl = getAyahAudioUrl(
        verse.surahId,
        verse.verseNumber,
        reciterId,
        useBackup,
        quality,
      );

      let blobUrl = await getCachedAudioBlobUrl(remoteUrl);
      if (!blobUrl && !useBackup) {
        const backupUrl = getAyahAudioUrl(
          verse.surahId,
          verse.verseNumber,
          reciterId,
          true,
          quality,
        );
        blobUrl = await getCachedAudioBlobUrl(backupUrl);
      }

      if (seq !== playSeqRef.current) {
        if (blobUrl) URL.revokeObjectURL(blobUrl);
        return;
      }

      if (activeObjectUrlRef.current) {
        URL.revokeObjectURL(activeObjectUrlRef.current);
        activeObjectUrlRef.current = null;
      }

      if (blobUrl) {
        activeObjectUrlRef.current = blobUrl;
        audio.src = blobUrl;
      } else {
        audio.src = remoteUrl;
        if (offlineConfig.mode !== 'online-only') {
          cacheAudioUrlIfAllowed(remoteUrl, {
            verseKey: verse.verseKey,
            reciterId,
            quality,
          }).catch(() => {});
        }
      }

      audio.load();
      audio.playbackRate = settings.playbackRate || 1;
      audio.play().catch(() => setIsPlaying(false));
    },
    [offlineConfig.audioQuality, offlineConfig.mode, settings.playbackRate],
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

      loadAndPlayVerseAudio(verse, activeReciter, false);
      preloadNextAyahAudio(verse.surahId, verse.verseNumber, activeReciter);
    },
    [settings.reciterId, loadAndPlayVerseAudio, preloadNextAyahAudio],
  );

  // Immediately reload audio whenever reciter or audio compression changes
  useEffect(() => {
    if (loadedReciterRef.current === settings.reciterId) return;
    loadedReciterRef.current = settings.reciterId;
    triedBackupCdnRef.current = false;

    if (!playingVerse) return;

    if (isPlaying || audioBarOpen) {
      setIsPlaying(true);
      loadAndPlayVerseAudio(playingVerse, settings.reciterId, false);
    }
    preloadNextAyahAudio(
      playingVerse.surahId,
      playingVerse.verseNumber,
      settings.reciterId,
    );
  }, [
    settings.reciterId,
    playingVerse,
    isPlaying,
    audioBarOpen,
    loadAndPlayVerseAudio,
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
      if (audio.src && playingVerse && playingVerse.verseKey === target.verseKey) {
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

    // Handle active Hifz Audio Loop Range
    if (audioLoop && active.verseKey === audioLoop.toVerseKey) {
      if (
        audioLoop.repeatCount === 0 ||
        loopIterationRef.current < audioLoop.repeatCount
      ) {
        loopIterationRef.current += 1;
        const [fromS, fromA] = audioLoop.fromVerseKey.split(':').map(Number);
        const targetVerse = buildFallbackVerse(fromS, fromA, currentPage);
        resolveVersePage(audioLoop.fromVerseKey)
          .then((p) => {
            setCurrentPage(p);
            startPlayingVerse({ ...targetVerse, pageNumber: p });
          })
          .catch(() => startPlayingVerse(targetVerse));
        return;
      }
      setAudioLoop(null);
      setIsPlaying(false);
      return;
    }

    const currentIdx = allVisibleVerses.findIndex(
      (v) => v.verseKey === active.verseKey,
    );

    // Next Ayah is already visible on current page/spread
    if (currentIdx >= 0 && currentIdx + 1 < allVisibleVerses.length) {
      const nextVerse = allVisibleVerses[currentIdx + 1];
      if (
        !isFlipSpread &&
        nextVerse.pageNumber &&
        nextVerse.pageNumber !== currentPage
      ) {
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
    audioLoop,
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
    if (playingVerse && !triedBackupCdnRef.current) {
      triedBackupCdnRef.current = true;
      loadAndPlayVerseAudio(playingVerse, settings.reciterId, true);
      return;
    }
    setIsPlaying(false);
  }, [playingVerse, settings.reciterId, loadAndPlayVerseAudio]);

  const handleStartAudioLoop = useCallback(
    (loop: AudioLoopRange | null) => {
      setAudioLoop(loop);
      loopIterationRef.current = 1;
      if (!loop) return;
      const [fromS, fromA] = loop.fromVerseKey.split(':').map(Number);
      const startPlaceholder = buildFallbackVerse(fromS, fromA, currentPage);
      resolveVersePage(loop.fromVerseKey)
        .then((p) => {
          setCurrentPage(p);
          startPlayingVerse({ ...startPlaceholder, pageNumber: p });
        })
        .catch(() => startPlayingVerse(startPlaceholder));
    },
    [currentPage, startPlayingVerse],
  );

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

  const handleCycleAutoScroll = useCallback(() => {
    setSettings((prev) => ({
      ...prev,
      autoScrollSpeed: ((prev.autoScrollSpeed || 0) + 1) % 4,
    }));
  }, []);

  const handleExportBackup = useCallback(() => {
    const payload = {
      app: 'zahid-mushaf',
      version: 1,
      exportedAt: new Date().toISOString(),
      currentPage,
      khatmah,
      bookmarks,
      settings,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zahid-mushaf-backup-${getTodayDateStr()}.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }, [currentPage, khatmah, bookmarks, settings]);

  const handleImportBackup = useCallback(
    async (file: File): Promise<{ ok: boolean; message: string }> => {
      try {
        const text = await file.text();
        const data = JSON.parse(text);
        if (!data || typeof data !== 'object' || data.app !== 'zahid-mushaf') {
          return {
            ok: false,
            message: 'الملف المحدد غير صالح كنسخة احتياطية لمصحف الزاهد.',
          };
        }
        if (data.khatmah && Array.isArray(data.khatmah.pagesRead)) {
          setKhatmah({
            ...DEFAULT_KHATMAH,
            ...data.khatmah,
            todayDate: getTodayDateStr(),
          });
        }
        if (Array.isArray(data.bookmarks)) {
          setBookmarks(data.bookmarks);
        }
        if (data.settings && typeof data.settings === 'object') {
          setSettings((prev) => ({
            ...prev,
            ...data.settings,
            themeId: MUSHAF_THEMES[data.settings.themeId as ThemeId]
              ? data.settings.themeId
              : prev.themeId,
          }));
        }
        if (
          typeof data.currentPage === 'number' &&
          data.currentPage >= 1 &&
          data.currentPage <= 604
        ) {
          setCurrentPage(data.currentPage);
        }
        return {
          ok: true,
          message: 'تمت استعادة الختمة والعلامات والإعدادات بنجاح.',
        };
      } catch {
        return {
          ok: false,
          message: 'تعذر قراءة الملف؛ يرجى اختيار ملف JSON صحيح.',
        };
      }
    },
    [],
  );

  const currentSurahId = primaryPageData?.verses[0]?.surahId || 1;
  const singlePageMaxWidth = Math.round(760 * Math.max(0.85, settings.pageZoom));

  return (
    <div
      className={`${isEmbeddedContainer ? 'h-full min-h-[540px]' : 'h-[100dvh]'} w-full max-w-full overflow-hidden flex flex-col transition-colors duration-300 ${className}`}
      style={{
        backgroundColor: theme.canvasBg,
        color: theme.uiText,
      }}
    >
      {/* Hidden Real Audio Element with Offline Cache & Backup CDN Failover */}
      <audio
        ref={audioRef}
        onEnded={handleNextAyah}
        onError={handleAudioError}
      />

      {/* Discreet Offline Indicator Pill when Network is Offline */}
      {!isOnline && (
        <div
          className="px-3 py-1 text-[11px] font-bold flex items-center justify-center gap-1.5 border-b shrink-0"
          style={{
            backgroundColor: theme.surfaceBg,
            borderColor: theme.goldAccent,
            color: theme.accent,
          }}
        >
          <WifiOff className="w-3.5 h-3.5 shrink-0" />
          <span>وضع عدم الاتصال (أوفلاين) · يتم العرض من الذاكرة المحفوظة</span>
        </div>
      )}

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
            <BookOpen className="w-6 h-6" style={{ color: theme.goldAccent }} />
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
            isDesktopSpread={isDesktopViewport}
            theme={theme}
            settings={settings}
            activeVerseKey={selectedVerse?.verseKey || null}
            playingVerseKey={playingVerse?.verseKey || null}
            activeWordPosition={activeWordPosition}
            popoverVerseKey={popoverVerseKey}
            bookmarkedKeys={bookmarkedKeys}
            riwayahTexts={riwayahTexts}
            hideFooterControls={audioBarOpen}
            onSelectVerse={handleSelectVerse}
            onDismissPopover={() => setPopoverVerseKey(null)}
            onOpenTafsir={handleOpenTafsir}
            onPlayVerse={(v) => startPlayingVerse(v)}
            onToggleBookmark={toggleBookmark}
            onInspectWord={(w, v) => setInspectedTarget({ word: w, verse: v })}
            onOpenMutashabihat={(v) => {
              setMutashabihatVerse(v);
              setMutashabihatOpen(true);
            }}
            onOpenStudio={(v) => {
              setStudioVerse(v);
              setStudioOpen(true);
            }}
            onOpenTajweedRules={(tab = 'tajweed') => setTajweedModalTab(tab)}
            onCycleAutoScroll={handleCycleAutoScroll}
            onResetRiwayah={() => updateSettings({ riwayah: 'hafs' })}
            onNextSpread={handleNextPage}
            onPrevSpread={handlePrevPage}
            onOpenSearch={handleOpenSearch}
            onOpenJuz={handleOpenJuz}
            onOpenMenu={handleOpenMenu}
            onOpenHifzKhatmah={() => setHifzModalOpen(true)}
            onDisableHifz={() => updateSettings({ hifzMode: 'off' })}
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
                activeWordPosition={activeWordPosition}
                popoverVerseKey={popoverVerseKey}
                bookmarkedKeys={bookmarkedKeys}
                riwayahTexts={riwayahTexts}
                hideFooterControls={audioBarOpen}
                onSelectVerse={handleSelectVerse}
                onDismissPopover={() => setPopoverVerseKey(null)}
                onOpenTafsir={handleOpenTafsir}
                onPlayVerse={(v) => startPlayingVerse(v)}
                onToggleBookmark={toggleBookmark}
                onInspectWord={(w, v) => setInspectedTarget({ word: w, verse: v })}
                onOpenMutashabihat={(v) => {
                  setMutashabihatVerse(v);
                  setMutashabihatOpen(true);
                }}
                onOpenStudio={(v) => {
                  setStudioVerse(v);
                  setStudioOpen(true);
                }}
                onOpenTajweedRules={(tab = 'tajweed') => setTajweedModalTab(tab)}
                onCycleAutoScroll={handleCycleAutoScroll}
                onResetRiwayah={() => updateSettings({ riwayah: 'hafs' })}
                onOpenSearch={handleOpenSearch}
                onOpenJuz={handleOpenJuz}
                onOpenMenu={handleOpenMenu}
                onOpenHifzKhatmah={() => setHifzModalOpen(true)}
                onDisableHifz={() => updateSettings({ hifzMode: 'off' })}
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
        audioLoop={audioLoop}
        onClearLoop={() => setAudioLoop(null)}
        onOpenHifzKhatmah={() => setHifzModalOpen(true)}
        onOpenStudio={() => {
          setStudioVerse(selectedVerse || allVisibleVerses[0] || null);
          setStudioOpen(true);
        }}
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

      {/* Tabbed Settings, Themes & Offline Manager Drawer */}
      <ThemeLabDrawer
        open={drawerOpen}
        initialTab={drawerInitialTab}
        onClose={() => setDrawerOpen(false)}
        settings={settings}
        theme={theme}
        currentPage={currentPage}
        offlineConfig={offlineConfig}
        onUpdate={updateSettings}
        onUpdateOfflineConfig={handleUpdateOfflineConfig}
        onOpenHifzKhatmah={() => setHifzModalOpen(true)}
        onOpenStudio={() => {
          setStudioVerse(selectedVerse || allVisibleVerses[0] || null);
          setStudioOpen(true);
        }}
        onOpenMutashabihat={() => {
          setMutashabihatVerse(selectedVerse || null);
          setMutashabihatOpen(true);
        }}
        onOpenTajweedRules={() => setTajweedModalTab('tajweed')}
        onOpenAbout={() => setAboutOpen(true)}
      />

      {/* Memorization (Hifz), Audio Range Loop & Daily Wird / Khatmah Modal */}
      <HifzKhatmahModal
        open={hifzModalOpen}
        onClose={() => setHifzModalOpen(false)}
        theme={theme}
        currentPage={currentPage}
        currentSurahId={currentSurahId}
        hifzMode={settings.hifzMode}
        onChangeHifzMode={(mode) => updateSettings({ hifzMode: mode })}
        audioLoop={audioLoop}
        onStartAudioLoop={handleStartAudioLoop}
        khatmah={khatmah}
        onMarkCurrentPageRead={() => markPageRead(currentPage)}
        onChangeDailyGoal={(pages) =>
          setKhatmah((prev) => ({ ...prev, dailyGoalPages: pages }))
        }
        onResetKhatmah={() =>
          setKhatmah({
            ...DEFAULT_KHATMAH,
            todayDate: getTodayDateStr(),
          })
        }
        onResumePage={(p) => goToPage(p)}
        onExportBackup={handleExportBackup}
        onImportBackup={handleImportBackup}
      />

      {/* Mutashabihat Assistant Modal */}
      <MutashabihatModal
        open={mutashabihatOpen}
        verse={mutashabihatVerse}
        theme={theme}
        onClose={() => setMutashabihatOpen(false)}
        onNavigatePage={goToPage}
      />

      {/* Word Gharib & Occurrences Inspector Modal */}
      <WordInspectorModal
        open={Boolean(inspectedTarget)}
        word={inspectedTarget?.word || null}
        verse={inspectedTarget?.verse || null}
        theme={theme}
        onClose={() => setInspectedTarget(null)}
        onNavigatePage={goToPage}
      />

      {/* Verse Card Image & Recitation Video Studio */}
      <VerseStudioModal
        open={studioOpen}
        initialVerse={studioVerse}
        currentSurahId={currentSurahId}
        theme={theme}
        fontId={settings.fontId}
        reciterId={settings.reciterId}
        onClose={() => setStudioOpen(false)}
      />

      {/* Tajweed, Waqf & Sajdah Rules Guide Modal */}
      <TajweedRulesModal
        open={Boolean(tajweedModalTab)}
        initialTab={tajweedModalTab || 'tajweed'}
        theme={theme}
        onClose={() => setTajweedModalTab(null)}
        onNavigatePage={goToPage}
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
                <p>• ضغطة مطوّلة على أي آية للتفسير والرسم الإملائي والغريب والمتشابهات.</p>
                <p>• نقرتان على أي آية لبدء التلاوة مع تظليل الكلمات لحظياً وتقليب الصفحات.</p>
                <p>
                  • {toArabicIndicDigits(Object.keys(MUSHAF_THEMES).length)} سمة معمارية وحرة،{' '}
                  {toArabicIndicDigits(BORDER_OPTIONS.length)} زخارف، ١٠ خطوط، ٥ روايات، واستوديو
                  فيديو.
                </p>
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
