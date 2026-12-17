import { MUSHAF_THEMES } from '../data/themes';
import {
  AudioQualityMode,
  MushafPageData,
  OfflineConfig,
  ThemeId,
} from '../types/mushaf';

const DB_NAME = 'zahid_mushaf_offline_v1';
const DB_VERSION = 1;
const AUDIO_CACHE_NAME = 'zahid-mushaf-audio-v1';
const OFFLINE_CONFIG_KEY = 'zahid_mushaf_offline_config_v1';

const ALL_THEME_IDS = Object.keys(MUSHAF_THEMES) as ThemeId[];

export const DEFAULT_OFFLINE_CONFIG: OfflineConfig = {
  mode: 'auto-played',
  maxStorageMb: 150,
  audioQuality: 'compact',
  downloadScope: 'pages-and-audio',
  selectedReciterId: 'husary',
  enabledThemeIds: ALL_THEME_IDS,
};

export function loadOfflineConfig(): OfflineConfig {
  try {
    const raw = localStorage.getItem(OFFLINE_CONFIG_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      const validThemes = Array.isArray(parsed.enabledThemeIds)
        ? parsed.enabledThemeIds.filter((id: ThemeId) => Boolean(MUSHAF_THEMES[id]))
        : ALL_THEME_IDS;
      const upgradedThemes =
        validThemes.length === 12
          ? Array.from(new Set([...validThemes, ...ALL_THEME_IDS]))
          : validThemes;
      return {
        ...DEFAULT_OFFLINE_CONFIG,
        ...parsed,
        enabledThemeIds:
          upgradedThemes.length > 0 ? upgradedThemes : ALL_THEME_IDS,
      };
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_OFFLINE_CONFIG;
}

export function saveOfflineConfig(config: OfflineConfig): void {
  try {
    localStorage.setItem(OFFLINE_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore
  }
}

interface StoredPageRecord {
  pageNumber: number;
  data: MushafPageData;
  bytes: number;
  lastAccessed: number;
}

interface StoredTafsirRecord {
  cacheKey: string;
  text: string;
  bytes: number;
  lastAccessed: number;
}

interface StoredAudioMetaRecord {
  urlKey: string;
  verseKey: string;
  reciterId: string;
  quality: AudioQualityMode;
  bytes: number;
  lastAccessed: number;
}

let dbPromise: Promise<IDBDatabase> | null = null;

function openOfflineDB(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB not supported'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains('pages')) {
        db.createObjectStore('pages', { keyPath: 'pageNumber' });
      }
      if (!db.objectStoreNames.contains('tafsir')) {
        db.createObjectStore('tafsir', { keyPath: 'cacheKey' });
      }
      if (!db.objectStoreNames.contains('audioMeta')) {
        db.createObjectStore('audioMeta', { keyPath: 'urlKey' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  return dbPromise;
}

async function idbGet<T>(storeName: string, key: IDBValidKey): Promise<T | null> {
  try {
    const db = await openOfflineDB();
    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const store = tx.objectStore(storeName);
      const req = store.get(key);
      req.onsuccess = () => resolve((req.result as T) || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(value);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  try {
    const db = await openOfflineDB();
    return await new Promise<T[]>((resolve) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve((req.result as T[]) || []);
      req.onerror = () => resolve([]);
    });
  } catch {
    return [];
  }
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

async function idbClear(storeName: string): Promise<void> {
  try {
    const db = await openOfflineDB();
    await new Promise<void>((resolve) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore
  }
}

export async function getCachedPage(
  pageNumber: number,
): Promise<MushafPageData | null> {
  const rec = await idbGet<StoredPageRecord>('pages', pageNumber);
  if (!rec) return null;
  idbPut<StoredPageRecord>('pages', { ...rec, lastAccessed: Date.now() }).catch(
    () => {},
  );
  return rec.data;
}

export async function saveCachedPage(
  pageNumber: number,
  data: MushafPageData,
): Promise<void> {
  const cfg = loadOfflineConfig();
  if (cfg.mode === 'online-only') return;
  const bytes = new Blob([JSON.stringify(data)]).size;
  await enforceStorageQuota(bytes, cfg.maxStorageMb);
  await idbPut<StoredPageRecord>('pages', {
    pageNumber,
    data,
    bytes,
    lastAccessed: Date.now(),
  });
}

export async function getCachedTafsir(cacheKey: string): Promise<string | null> {
  const rec = await idbGet<StoredTafsirRecord>('tafsir', cacheKey);
  return rec?.text || null;
}

export async function saveCachedTafsir(
  cacheKey: string,
  text: string,
): Promise<void> {
  const cfg = loadOfflineConfig();
  if (cfg.mode === 'online-only') return;
  const bytes = new Blob([text]).size;
  await idbPut<StoredTafsirRecord>('tafsir', {
    cacheKey,
    text,
    bytes,
    lastAccessed: Date.now(),
  });
}

export async function getCachedAudioBlobUrl(
  url: string,
): Promise<string | null> {
  try {
    if (typeof caches === 'undefined') return null;
    const cache = await caches.open(AUDIO_CACHE_NAME);
    const match = await cache.match(url);
    if (!match) return null;
    const blob = await match.blob();
    if (!blob || blob.size === 0) return null;

    // Bump LRU access timestamp asynchronously
    idbGet<StoredAudioMetaRecord>('audioMeta', url)
      .then((meta) => {
        if (meta) {
          idbPut('audioMeta', { ...meta, lastAccessed: Date.now() });
        }
      })
      .catch(() => {});

    return URL.createObjectURL(blob);
  } catch {
    return null;
  }
}

export async function cacheAudioUrlIfAllowed(
  url: string,
  meta: {
    verseKey: string;
    reciterId: string;
    quality: AudioQualityMode;
  },
  forceEvenIfDownloadedMode = false,
): Promise<boolean> {
  try {
    const cfg = loadOfflineConfig();
    if (cfg.mode === 'online-only' && !forceEvenIfDownloadedMode) return false;
    if (typeof caches === 'undefined') return false;

    const cache = await caches.open(AUDIO_CACHE_NAME);
    const existing = await cache.match(url);
    if (existing) {
      const prevMeta = await idbGet<StoredAudioMetaRecord>('audioMeta', url);
      if (prevMeta) {
        await idbPut('audioMeta', { ...prevMeta, lastAccessed: Date.now() });
      }
      return true;
    }

    const res = await fetch(url);
    if (!res.ok) return false;
    const blob = await res.blob();
    if (!blob || blob.size < 256) return false;

    await enforceStorageQuota(blob.size, cfg.maxStorageMb);

    await cache.put(
      url,
      new Response(blob, {
        headers: {
          'Content-Type': blob.type || 'audio/mpeg',
        },
      }),
    );

    await idbPut<StoredAudioMetaRecord>('audioMeta', {
      urlKey: url,
      verseKey: meta.verseKey,
      reciterId: meta.reciterId,
      quality: meta.quality,
      bytes: blob.size,
      lastAccessed: Date.now(),
    });
    return true;
  } catch {
    return false;
  }
}

async function enforceStorageQuota(
  incomingBytes: number,
  maxStorageMb: number,
): Promise<void> {
  const maxBytes = maxStorageMb * 1024 * 1024;
  if (maxBytes <= 0) return;

  const [audioEntries, pageEntries] = await Promise.all([
    idbGetAll<StoredAudioMetaRecord>('audioMeta'),
    idbGetAll<StoredPageRecord>('pages'),
  ]);

  let total =
    audioEntries.reduce((sum, a) => sum + (a.bytes || 0), 0) +
    pageEntries.reduce((sum, p) => sum + (p.bytes || 0), 0);

  if (total + incomingBytes <= maxBytes) return;

  // First evict oldest audio files (largest footprint)
  const sortedAudio = [...audioEntries].sort(
    (a, b) => (a.lastAccessed || 0) - (b.lastAccessed || 0),
  );
  const cache =
    typeof caches !== 'undefined'
      ? await caches.open(AUDIO_CACHE_NAME).catch(() => null)
      : null;

  for (const item of sortedAudio) {
    if (total + incomingBytes <= maxBytes) break;
    if (cache) await cache.delete(item.urlKey).catch(() => {});
    await idbDelete('audioMeta', item.urlKey);
    total -= item.bytes || 0;
  }

  // If still over quota, evict oldest pages
  if (total + incomingBytes > maxBytes) {
    const sortedPages = [...pageEntries].sort(
      (a, b) => (a.lastAccessed || 0) - (b.lastAccessed || 0),
    );
    for (const p of sortedPages) {
      if (total + incomingBytes <= maxBytes) break;
      await idbDelete('pages', p.pageNumber);
      total -= p.bytes || 0;
    }
  }
}

export interface OfflineStats {
  pagesCount: number;
  audioCount: number;
  tafsirCount: number;
  pageBytes: number;
  audioBytes: number;
  totalBytes: number;
  downloadedPageNumbers: number[];
}

export async function getOfflineStats(): Promise<OfflineStats> {
  const [pages, audios, tafsirs] = await Promise.all([
    idbGetAll<StoredPageRecord>('pages'),
    idbGetAll<StoredAudioMetaRecord>('audioMeta'),
    idbGetAll<StoredTafsirRecord>('tafsir'),
  ]);

  const pageBytes = pages.reduce((acc, p) => acc + (p.bytes || 0), 0);
  const audioBytes = audios.reduce((acc, a) => acc + (a.bytes || 0), 0);
  const tafsirBytes = tafsirs.reduce((acc, t) => acc + (t.bytes || 0), 0);

  return {
    pagesCount: pages.length,
    audioCount: audios.length,
    tafsirCount: tafsirs.length,
    pageBytes,
    audioBytes,
    totalBytes: pageBytes + audioBytes + tafsirBytes,
    downloadedPageNumbers: pages.map((p) => p.pageNumber),
  };
}

export async function clearOfflineCache(
  target: 'all' | 'audio' | 'pages',
): Promise<void> {
  if (target === 'all' || target === 'audio') {
    await idbClear('audioMeta');
    if (typeof caches !== 'undefined') {
      await caches.delete(AUDIO_CACHE_NAME).catch(() => {});
    }
  }
  if (target === 'all' || target === 'pages') {
    await idbClear('pages');
    await idbClear('tafsir');
  }
}
