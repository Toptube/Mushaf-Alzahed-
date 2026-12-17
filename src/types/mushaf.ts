export type ViewMode = '2d-single' | '3d-flip' | '2d-study';

export type LayoutStyle = 'lines' | 'flowing' | 'study';

export type ScriptType = 'uthmani' | 'imlaei' | 'indopak' | 'tajweed';

export type RiwayahId = 'hafs' | 'warsh' | 'qaloon' | 'shubah' | 'doori';

export type BorderStyleId =
  | 'royal-madinah'
  | 'islamic-girih'
  | 'andalusian-vine'
  | 'ottoman-floral'
  | 'mamluk-geometric'
  | 'mihrab-nabawi'
  | 'maghribi-knot'
  | 'minimal-focus';

export type ThemeId =
  | 'royal-zahid-olive'
  | 'madinah-emerald-original'
  | 'madinah-beige-classic'
  | 'shamrly-antique-parchment'
  | 'living-andalusian'
  | 'islamic-girih-lapis'
  | 'ottoman-ruby-turquoise'
  | 'tajweed-crisp-white'
  | 'calm-stone-eink'
  | 'makkah-kiswah-gold'
  | 'neo-islamic-glass'
  | 'night-zayti-amber'
  | 'rawda-nabawi-mihrab'
  | 'maghribi-qayrawan-cobalt'
  | 'abbasid-kufic-parchment'
  | 'makkah-haram-marble'
  | 'tahajjud-amoled-black'
  | 'custom-user-theme';

export type FontId =
  | 'kfgqpc-hafs'
  | 'amiri-quran'
  | 'scheherazade'
  | 'noto-naskh'
  | 'lateef'
  | 'harmattan'
  | 'mirza'
  | 'reem-kufi'
  | 'aref-ruqaa'
  | 'gulzar-indopak';

export type ThemeSurfaceStyle =
  | 'royal-tazheeb'
  | 'parchment'
  | 'girih'
  | 'glass'
  | 'classic'
  | 'mihrab-arch'
  | 'maghribi-qayrawan';

export interface CustomThemeConfig {
  isDark: boolean;
  canvasBg: string;
  pageBg: string;
  inkColor: string;
  accent: string;
  goldAccent: string;
}

export interface MushafTheme {
  id: ThemeId;
  nameAr: string;
  subtitleAr: string;
  designSummaryAr: string;
  isDark: boolean;
  surfaceStyle: ThemeSurfaceStyle;
  defaultBorderId: BorderStyleId;
  patternVariant: 'girih-star' | 'andalusian-vine' | 'lapis-lattice';
  canvasBg: string;
  surfaceBg: string;
  surfaceBorder: string;
  pageBg: string;
  pageInnerBg: string;
  inkColor: string;
  mutedText: string;
  accent: string;
  secondaryAccent: string;
  goldAccent: string;
  bannerBg: string;
  bannerBorder: string;
  ayahHighlight: string;
  ayahGlow: string;
  wordHighlight: string;
  uiText: string;
}

export interface QuranFontOption {
  id: FontId;
  nameAr: string;
  styleTag: string;
  fontFamily: string;
  sampleText: string;
  recommendedScript: ScriptType;
  lineHeightMultiplier: number;
}

export interface BorderOption {
  id: BorderStyleId;
  nameAr: string;
  originNote: string;
}

export interface ReciterOption {
  id: string;
  nameAr: string;
  styleAr: string;
  everyAyahFolder: string;
  compactFolder: string;
  islamicNetworkSlug: string;
  quranComRecitationId: number;
  bitrate: number;
  compactBitrate: number;
}

export interface SurahInfo {
  id: number;
  nameArabic: string;
  nameSimple: string;
  revelationPlace: 'makkah' | 'madinah';
  versesCount: number;
  startPage: number;
  endPage: number;
  bismillahPre: boolean;
}

export interface JuzInfo {
  juzNumber: number;
  nameAr: string;
  startPage: number;
  firstSurahId: number;
  firstVerseKey: string;
}

export interface QuranWord {
  id: number;
  position: number;
  charTypeName: 'word' | 'end' | 'pause';
  lineNumber: number;
  textUthmani: string;
  textImlaei: string;
  textIndopak: string;
  translationAr?: string;
  transliteration?: string;
  audioUrl?: string;
  verseKey: string;
}

export interface QuranVerse {
  id: number;
  verseKey: string;
  surahId: number;
  verseNumber: number;
  pageNumber: number;
  juzNumber: number;
  hizbNumber: number;
  textUthmani: string;
  textImlaei: string;
  textIndopak: string;
  textTajweed?: string;
  words: QuranWord[];
}

export interface MushafPageData {
  pageNumber: number;
  juzNumber: number;
  hizbNumber: number;
  verses: QuranVerse[];
  source: 'api' | 'fallback';
}

export interface BookmarkItem {
  id: string;
  verseKey: string;
  pageNumber: number;
  surahName: string;
  excerpt: string;
  note?: string;
  createdAt: number;
}

export interface SearchResultItem {
  verseKey: string;
  surahId: number;
  verseNumber: number;
  text: string;
  pageNumber?: number;
}

export type OfflineMode = 'online-only' | 'auto-played' | 'full-offline';

export type AudioQualityMode = 'compact' | 'standard';

export type DownloadScope = 'pages-only' | 'pages-and-audio';

export type HifzMaskMode = 'off' | 'hide-ending' | 'hide-all';

export interface AudioLoopRange {
  fromVerseKey: string;
  toVerseKey: string;
  repeatCount: number; // 0 means infinite loop
}

export interface OfflineConfig {
  mode: OfflineMode;
  maxStorageMb: number;
  audioQuality: AudioQualityMode;
  downloadScope: DownloadScope;
  selectedReciterId: string;
  enabledThemeIds: ThemeId[];
}

export interface KhatmahState {
  pagesRead: number[];
  lastPage: number;
  dailyGoalPages: number;
  todayDate: string;
  pagesReadToday: number;
  streakDays: number;
}

export interface MushafSettings {
  themeId: ThemeId;
  borderId: BorderStyleId;
  fontId: FontId;
  scriptType: ScriptType;
  riwayah: RiwayahId;
  viewMode: ViewMode;
  layoutStyle: LayoutStyle;
  fontSize: number;
  fontWeight: number;
  lineHeight: number;
  pageZoom: number;
  playbackRate: number;
  pageFlipSound: boolean;
  showWordMeaningsOnHover: boolean;
  wordSyncEnabled: boolean;
  showMutashabihat: boolean;
  autoScrollSpeed: number; // 0 = off, 1 = slow, 2 = medium, 3 = fast
  pureFocusMode: boolean;
  reciterId: string;
  hifzMode: HifzMaskMode;
  customTheme: CustomThemeConfig;
}
