import { FALLBACK_PAGES, SURAHS } from '../data/quranFallback';
import { RECITERS, RIWAYAT_OPTIONS } from '../data/themes';
import {
  AudioQualityMode,
  DownloadScope,
  MushafPageData,
  QuranVerse,
  QuranWord,
  RiwayahId,
  SearchResultItem,
} from '../types/mushaf';
import {
  cacheAudioUrlIfAllowed,
  getCachedPage,
  getCachedTafsir,
  saveCachedPage,
  saveCachedTafsir,
} from './offlineStorage';

const pageCache = new Map<number, MushafPageData>();
const tafsirCache = new Map<string, string>();

const QURAN_COM_BASE = 'https://api.quran.com/api/v4';
const ALQURAN_CLOUD_BASE = 'https://api.alquran.cloud/v1';

/**
 * Strips any trailing end-of-ayah glyph (۝) or verse digits returned by APIs
 * so our ornate AyahRosette medallion never renders a duplicate number.
 */
function stripTrailingVerseNumber(text: string): string {
  if (!text) return '';
  return text
    .replace(/<(?:span|tajweed)\s+class=["']?end["']?[^>]*>[\s\S]*?<\/(?:span|tajweed)>/gi, '')
    .replace(/[\s\u06DD\u0660-\u0669\u06F0-\u06F90-9۝]+$/g, '')
    .trim();
}

interface QuranComWordRaw {
  id: number;
  position: number;
  char_type_name?: string;
  line_number?: number;
  text_uthmani?: string;
  text_imlaei?: string;
  text_indopak?: string;
  audio_url?: string;
  translation?: { text?: string };
  transliteration?: { text?: string };
}

interface QuranComVerseRaw {
  id: number;
  verse_key: string;
  page_number?: number;
  juz_number?: number;
  hizb_number?: number;
  text_uthmani?: string;
  text_imlaei?: string;
  text_indopak?: string;
  text_uthmani_tajweed?: string;
  words?: QuranComWordRaw[];
}

export async function fetchMushafPage(pageNumber: number): Promise<MushafPageData> {
  const safePage = Math.max(1, Math.min(604, Math.round(pageNumber)));
  if (pageCache.has(safePage)) {
    return pageCache.get(safePage)!;
  }

  // Check IndexedDB offline storage before hitting network
  const offlineHit = await getCachedPage(safePage);
  if (offlineHit && offlineHit.verses?.length > 0) {
    pageCache.set(safePage, offlineHit);
    return offlineHit;
  }

  try {
    const url = `${QURAN_COM_BASE}/verses/by_page/${safePage}?language=ar&words=true&word_fields=text_uthmani,text_imlaei,text_indopak,line_number,audio_url&fields=text_uthmani,text_imlaei,text_indopak,text_uthmani_tajweed,page_number,juz_number,hizb_number&per_page=50`;
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`Quran.com API error ${response.status}`);
    }
    const json = await response.json();
    const rawVerses: QuranComVerseRaw[] = json.verses || [];
    if (rawVerses.length === 0) {
      throw new Error('Empty verses returned');
    }

    const verses: QuranVerse[] = rawVerses.map((v) => {
      const [surahStr, ayahStr] = v.verse_key.split(':');
      const surahId = Number(surahStr);
      const verseNumber = Number(ayahStr);
      const words: QuranWord[] = (v.words || []).map((w) => ({
        id: w.id,
        position: w.position,
        charTypeName:
          w.char_type_name === 'end'
            ? 'end'
            : w.char_type_name === 'pause'
              ? 'pause'
              : 'word',
        lineNumber: w.line_number || 1,
        textUthmani: w.text_uthmani || '',
        textImlaei: w.text_imlaei || w.text_uthmani || '',
        textIndopak: w.text_indopak || w.text_uthmani || '',
        translationAr: w.translation?.text,
        transliteration: w.transliteration?.text,
        audioUrl: w.audio_url
          ? `https://audio.qurancdn.com/${w.audio_url}`
          : undefined,
        verseKey: v.verse_key,
      }));

      return {
        id: v.id,
        verseKey: v.verse_key,
        surahId,
        verseNumber,
        pageNumber: v.page_number || safePage,
        juzNumber: v.juz_number || 1,
        hizbNumber: v.hizb_number || 1,
        textUthmani: stripTrailingVerseNumber(v.text_uthmani || ''),
        textImlaei: stripTrailingVerseNumber(v.text_imlaei || v.text_uthmani || ''),
        textIndopak: stripTrailingVerseNumber(v.text_indopak || v.text_uthmani || ''),
        textTajweed: v.text_uthmani_tajweed
          ? v.text_uthmani_tajweed.replace(
              /<(?:span|tajweed)\s+class=["']?end["']?[^>]*>[\s\S]*?<\/(?:span|tajweed)>/gi,
              '',
            )
          : undefined,
        words,
      };
    });

    const pageData: MushafPageData = {
      pageNumber: safePage,
      juzNumber: verses[0]?.juzNumber || 1,
      hizbNumber: verses[0]?.hizbNumber || 1,
      verses,
      source: 'api',
    };
    pageCache.set(safePage, pageData);
    saveCachedPage(safePage, pageData).catch(() => {});
    return pageData;
  } catch {
    // Fallback to AlQuran Cloud API if Quran.com fails
    try {
      const res = await fetch(`${ALQURAN_CLOUD_BASE}/page/${safePage}/quran-uthmani`);
      if (!res.ok) throw new Error('AlQuran Cloud failed');
      const data = await res.json();
      const ayahs = data?.data?.ayahs || [];
      if (ayahs.length > 0) {
        const verses: QuranVerse[] = ayahs.map((a: any, idx: number) => {
          const surahId = a.surah?.number || 1;
          const verseNumber = a.numberInSurah || 1;
          const verseKey = `${surahId}:${verseNumber}`;
          const text = stripTrailingVerseNumber(a.text || '');
          const parts = text ? text.split(/\s+/) : [];
          return {
            id: a.number || idx + 1,
            verseKey,
            surahId,
            verseNumber,
            pageNumber: safePage,
            juzNumber: a.juz || 1,
            hizbNumber: Math.ceil((a.hizbQuarter || 1) / 4),
            textUthmani: text,
            textImlaei: text,
            textIndopak: text,
            words: parts.map((w: string, wIdx: number) => ({
              id: wIdx + 1,
              position: wIdx + 1,
              charTypeName: 'word' as const,
              lineNumber: Math.min(15, 1 + Math.floor((idx * 3 + wIdx / 7))),
              textUthmani: w,
              textImlaei: w,
              textIndopak: w,
              verseKey,
            })),
          };
        });
        const pageData: MushafPageData = {
          pageNumber: safePage,
          juzNumber: verses[0]?.juzNumber || 1,
          hizbNumber: verses[0]?.hizbNumber || 1,
          verses,
          source: 'api',
        };
        pageCache.set(safePage, pageData);
        saveCachedPage(safePage, pageData).catch(() => {});
        return pageData;
      }
    } catch {
      // ignore and fall through to built-in fallback
    }

    if (FALLBACK_PAGES[safePage]) {
      return FALLBACK_PAGES[safePage];
    }
    throw new Error('تعذر تحميل الصفحة حالياً، يرجى التحقق من الاتصال بالإنترنت.');
  }
}

export function prefetchAdjacentPages(pageNumber: number): void {
  const targets = [pageNumber + 1, pageNumber - 1].filter(
    (p) => p >= 1 && p <= 604 && !pageCache.has(p),
  );
  targets.forEach((p) => {
    fetchMushafPage(p).catch(() => {});
  });
}

export type TafsirSourceId =
  | 'ar.muyassar'
  | 'ar.jalalayn'
  | 'ar.baghawi'
  | 'ar.qurtubi'
  | 'ar.waseet';

export async function fetchAyahTafsir(
  verseKey: string,
  edition: TafsirSourceId = 'ar.muyassar',
): Promise<string> {
  const cacheKey = `${edition}:${verseKey}`;
  if (tafsirCache.has(cacheKey)) {
    return tafsirCache.get(cacheKey)!;
  }

  const offlineHit = await getCachedTafsir(cacheKey);
  if (offlineHit) {
    tafsirCache.set(cacheKey, offlineHit);
    return offlineHit;
  }

  try {
    const res = await fetch(`${ALQURAN_CLOUD_BASE}/ayah/${verseKey}/${edition}`);
    if (res.ok) {
      const json = await res.json();
      const text = json?.data?.text;
      if (text) {
        tafsirCache.set(cacheKey, text);
        saveCachedTafsir(cacheKey, text).catch(() => {});
        return text;
      }
    }
  } catch {
    // fallback below
  }

  // Try Quran.com tafsir Muyassar (id 16)
  try {
    const res = await fetch(`${QURAN_COM_BASE}/tafsirs/16/by_ayah/${verseKey}`);
    if (res.ok) {
      const json = await res.json();
      const rawText: string = json?.tafsir?.text || '';
      const clean = rawText.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      if (clean) {
        tafsirCache.set(cacheKey, clean);
        saveCachedTafsir(cacheKey, clean).catch(() => {});
        return clean;
      }
    }
  } catch {
    // ignore
  }

  return 'التفسير غير متاح حالياً دون اتصال؛ تصفح الآية بالرسم العثماني أو حمّل الصفحات من مدير العمل دون إنترنت.';
}

export async function searchQuranText(query: string): Promise<SearchResultItem[]> {
  const clean = query.trim();
  if (!clean) return [];

  try {
    const res = await fetch(
      `${ALQURAN_CLOUD_BASE}/search/${encodeURIComponent(clean)}/all/quran-simple-clean`,
    );
    if (res.ok) {
      const json = await res.json();
      const matches = json?.data?.matches || [];
      return matches.slice(0, 30).map((m: any) => ({
        verseKey: `${m.surah?.number}:${m.numberInSurah}`,
        surahId: m.surah?.number || 1,
        verseNumber: m.numberInSurah || 1,
        text: m.text || '',
      }));
    }
  } catch {
    // fallback to Quran.com search
  }

  try {
    const res = await fetch(
      `${QURAN_COM_BASE}/search?q=${encodeURIComponent(clean)}&size=25&language=ar`,
    );
    if (res.ok) {
      const json = await res.json();
      const results = json?.search?.results || [];
      return results.map((r: any) => {
        const [s, a] = String(r.verse_key || '1:1').split(':');
        return {
          verseKey: r.verse_key,
          surahId: Number(s) || 1,
          verseNumber: Number(a) || 1,
          text: String(r.text || '').replace(/<[^>]+>/g, ''),
        };
      });
    }
  } catch {
    // ignore
  }

  return [];
}

export async function resolveVersePage(verseKey: string): Promise<number> {
  try {
    const res = await fetch(`${ALQURAN_CLOUD_BASE}/ayah/${verseKey}/quran-uthmani`);
    if (res.ok) {
      const json = await res.json();
      if (json?.data?.page) return Number(json.data.page);
    }
  } catch {
    // ignore
  }
  return 1;
}

export function getGlobalAyahNumber(surahId: number, verseNumber: number): number {
  let sum = 0;
  for (const s of SURAHS) {
    if (s.id < surahId) {
      sum += s.versesCount;
    } else {
      break;
    }
  }
  return sum + verseNumber;
}

export function getNextAyahCoordinates(
  surahId: number,
  verseNumber: number,
): { surahId: number; verseNumber: number; verseKey: string } | null {
  const surah = SURAHS.find((s) => s.id === surahId);
  if (!surah) return null;
  if (verseNumber < surah.versesCount) {
    const nextV = verseNumber + 1;
    return { surahId, verseNumber: nextV, verseKey: `${surahId}:${nextV}` };
  }
  const nextSurah = SURAHS.find((s) => s.id === surahId + 1);
  if (!nextSurah) return null;
  return { surahId: nextSurah.id, verseNumber: 1, verseKey: `${nextSurah.id}:1` };
}

export function getPreviousAyahCoordinates(
  surahId: number,
  verseNumber: number,
): { surahId: number; verseNumber: number; verseKey: string } | null {
  if (verseNumber > 1) {
    const prevV = verseNumber - 1;
    return { surahId, verseNumber: prevV, verseKey: `${surahId}:${prevV}` };
  }
  const prevSurah = SURAHS.find((s) => s.id === surahId - 1);
  if (!prevSurah) return null;
  return {
    surahId: prevSurah.id,
    verseNumber: prevSurah.versesCount,
    verseKey: `${prevSurah.id}:${prevSurah.versesCount}`,
  };
}

export function getAyahAudioUrl(
  surahId: number,
  verseNumber: number,
  reciterId: string,
  useBackupCdn = false,
  quality: AudioQualityMode = 'standard',
): string {
  const reciter = RECITERS.find((r) => r.id === reciterId) || RECITERS[0];
  if (useBackupCdn) {
    const globalId = getGlobalAyahNumber(surahId, verseNumber);
    const br = quality === 'compact' ? reciter.compactBitrate : reciter.bitrate;
    return `https://cdn.islamic.network/quran/audio/${br}/${reciter.islamicNetworkSlug}/${globalId}.mp3`;
  }
  const s = String(surahId).padStart(3, '0');
  const a = String(verseNumber).padStart(3, '0');
  const folder =
    quality === 'compact' ? reciter.compactFolder : reciter.everyAyahFolder;
  return `https://everyayah.com/data/${folder}/${s}${a}.mp3`;
}

export interface OfflineBatchProgress {
  completedPages: number;
  totalPages: number;
  completedAudios: number;
  totalAudios: number;
  currentLabel: string;
}

export async function downloadPagesBatch(
  pageNumbers: number[],
  options: {
    scope: DownloadScope;
    reciterId: string;
    audioQuality: AudioQualityMode;
  },
  onProgress: (p: OfflineBatchProgress) => void,
  signal?: AbortSignal,
): Promise<{ ok: boolean; cancelled: boolean }> {
  const totalPages = pageNumbers.length;
  let completedPages = 0;
  let completedAudios = 0;
  let totalAudios = 0;

  for (const pNum of pageNumbers) {
    if (signal?.aborted) {
      return { ok: false, cancelled: true };
    }
    onProgress({
      completedPages,
      totalPages,
      completedAudios,
      totalAudios,
      currentLabel: `جاري حفظ صفحة ${pNum}...`,
    });

    const pageData = await fetchMushafPage(pNum);
    await saveCachedPage(pNum, pageData);
    completedPages += 1;

    if (options.scope === 'pages-and-audio') {
      totalAudios += pageData.verses.length;
      for (const verse of pageData.verses) {
        if (signal?.aborted) {
          return { ok: false, cancelled: true };
        }
        const primaryUrl = getAyahAudioUrl(
          verse.surahId,
          verse.verseNumber,
          options.reciterId,
          false,
          options.audioQuality,
        );
        let saved = await cacheAudioUrlIfAllowed(
          primaryUrl,
          {
            verseKey: verse.verseKey,
            reciterId: options.reciterId,
            quality: options.audioQuality,
          },
          true,
        );
        if (!saved) {
          const backupUrl = getAyahAudioUrl(
            verse.surahId,
            verse.verseNumber,
            options.reciterId,
            true,
            options.audioQuality,
          );
          saved = await cacheAudioUrlIfAllowed(
            backupUrl,
            {
              verseKey: verse.verseKey,
              reciterId: options.reciterId,
              quality: options.audioQuality,
            },
            true,
          );
        }
        completedAudios += 1;
        onProgress({
          completedPages,
          totalPages,
          completedAudios,
          totalAudios,
          currentLabel: `صفحة ${pNum} · آية ${verse.verseNumber}`,
        });
      }
    } else {
      onProgress({
        completedPages,
        totalPages,
        completedAudios,
        totalAudios,
        currentLabel: `تم حفظ صفحة ${pNum}`,
      });
    }
  }

  return { ok: true, cancelled: false };
}

const riwayahCache = new Map<string, Record<string, string>>();

export async function fetchSurahRiwayah(
  surahId: number,
  riwayah: RiwayahId,
): Promise<Record<string, string>> {
  if (riwayah === 'hafs') return {};
  const option = RIWAYAT_OPTIONS.find((r) => r.id === riwayah);
  if (!option?.editionSlug) return {};

  const cacheKey = `riwayah:${riwayah}:${surahId}`;
  if (riwayahCache.has(cacheKey)) {
    return riwayahCache.get(cacheKey)!;
  }

  const offlineRaw = await getCachedTafsir(cacheKey);
  if (offlineRaw) {
    try {
      const parsed = JSON.parse(offlineRaw) as Record<string, string>;
      riwayahCache.set(cacheKey, parsed);
      return parsed;
    } catch {
      // ignore corrupted entry
    }
  }

  try {
    const url = `https://cdn.jsdelivr.net/gh/fawazahmed0/quran-api@1/editions/${option.editionSlug}/${surahId}.min.json`;
    const res = await fetch(url);
    if (!res.ok) return {};
    const json = await res.json();
    const rows: { chapter: number; verse: number; text: string }[] =
      json?.chapter || [];
    const map: Record<string, string> = {};
    for (const row of rows) {
      map[`${row.chapter}:${row.verse}`] = stripTrailingVerseNumber(
        row.text || '',
      );
    }
    riwayahCache.set(cacheKey, map);
    saveCachedTafsir(cacheKey, JSON.stringify(map)).catch(() => {});
    return map;
  } catch {
    return {};
  }
}

export interface WordTimingSegment {
  pos: number;
  fromMs: number;
  toMs: number;
}

export interface VerseWordTimingData {
  totalMs: number;
  segments: WordTimingSegment[];
}

const wordSegmentsCache = new Map<string, Record<string, VerseWordTimingData>>();

export async function fetchChapterWordSegments(
  reciterId: string,
  surahId: number,
): Promise<Record<string, VerseWordTimingData>> {
  const reciter = RECITERS.find((r) => r.id === reciterId) || RECITERS[0];
  const recId = reciter.quranComRecitationId;
  const cacheKey = `${recId}:${surahId}`;
  if (wordSegmentsCache.has(cacheKey)) {
    return wordSegmentsCache.get(cacheKey)!;
  }

  try {
    const url = `${QURAN_COM_BASE}/chapter_recitations/${recId}/${surahId}?segments=true`;
    const res = await fetch(url);
    if (!res.ok) return {};
    const json = await res.json();
    const timestamps = json?.audio_file?.timestamps || [];
    const map: Record<string, VerseWordTimingData> = {};

    for (const item of timestamps) {
      const key = String(item.verse_key || '');
      if (!key) continue;
      const base = Number(item.timestamp_from) || 0;
      const end = Number(item.timestamp_to) || base;
      const totalMs = Math.max(1, end - base);
      const rawSegments: number[][] = Array.isArray(item.segments)
        ? item.segments
        : [];
      const segments: WordTimingSegment[] = rawSegments
        .filter((s) => Array.isArray(s) && s.length >= 3)
        .map((s) => ({
          pos: Number(s[0]),
          fromMs: Math.max(0, Number(s[1]) - base),
          toMs: Math.max(0, Number(s[2]) - base),
        }));
      if (segments.length > 0) {
        map[key] = { totalMs, segments };
      }
    }
    wordSegmentsCache.set(cacheKey, map);
    return map;
  } catch {
    return {};
  }
}

export async function fetchVersesRange(
  surahId: number,
  fromVerse: number,
  toVerse: number,
): Promise<QuranVerse[]> {
  const start = Math.max(1, Math.min(fromVerse, toVerse));
  const end = Math.max(start, Math.max(fromVerse, toVerse));

  try {
    const res = await fetch(`${ALQURAN_CLOUD_BASE}/surah/${surahId}/quran-uthmani`);
    if (res.ok) {
      const json = await res.json();
      const ayahs = json?.data?.ayahs || [];
      const sliced = ayahs.filter(
        (a: any) => a.numberInSurah >= start && a.numberInSurah <= end,
      );
      if (sliced.length > 0) {
        return sliced.map((a: any, idx: number) => {
          const verseNumber = Number(a.numberInSurah);
          const verseKey = `${surahId}:${verseNumber}`;
          const text = stripTrailingVerseNumber(a.text || '');
          const parts = text ? text.split(/\s+/) : [];
          return {
            id: a.number || idx + 1,
            verseKey,
            surahId,
            verseNumber,
            pageNumber: a.page || 1,
            juzNumber: a.juz || 1,
            hizbNumber: Math.ceil((a.hizbQuarter || 1) / 4),
            textUthmani: text,
            textImlaei: text,
            textIndopak: text,
            words: parts.map((w: string, wIdx: number) => ({
              id: wIdx + 1,
              position: wIdx + 1,
              charTypeName: 'word' as const,
              lineNumber: 1,
              textUthmani: w,
              textImlaei: w,
              textIndopak: w,
              verseKey,
            })),
          };
        });
      }
    }
  } catch {
    // fallback to page-by-page fetch
  }

  const surah = SURAHS.find((s) => s.id === surahId);
  if (!surah) return [];
  const results: QuranVerse[] = [];
  for (let p = surah.startPage; p <= surah.endPage; p++) {
    try {
      const page = await fetchMushafPage(p);
      for (const v of page.verses) {
        if (
          v.surahId === surahId &&
          v.verseNumber >= start &&
          v.verseNumber <= end
        ) {
          results.push(v);
        }
      }
    } catch {
      // continue
    }
  }
  return results;
}

