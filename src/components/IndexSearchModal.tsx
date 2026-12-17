import React, { useEffect, useMemo, useState } from 'react';
import { Bookmark, BookOpen, Layers, Search, Trash2, X } from 'lucide-react';
import {
  JUZ_LIST,
  SURAHS,
  toArabicIndicDigits,
} from '../data/quranFallback';
import { resolveVersePage, searchQuranText } from '../services/quranApi';
import {
  BookmarkItem,
  MushafTheme,
  SearchResultItem,
} from '../types/mushaf';

interface IndexSearchModalProps {
  open: boolean;
  onClose: () => void;
  initialTab?: 'surahs' | 'juz' | 'search' | 'bookmarks';
  theme: MushafTheme;
  currentPage: number;
  bookmarks: BookmarkItem[];
  onNavigatePage: (page: number, highlightVerseKey?: string) => void;
  onRemoveBookmark: (id: string) => void;
}

export const IndexSearchModal: React.FC<IndexSearchModalProps> = ({
  open,
  onClose,
  initialTab = 'surahs',
  theme,
  currentPage,
  bookmarks,
  onNavigatePage,
  onRemoveBookmark,
}) => {
  const [tab, setTab] = useState<'surahs' | 'juz' | 'search' | 'bookmarks'>(
    initialTab,
  );
  const [surahFilter, setSurahFilter] = useState('');
  const [pageInput, setPageInput] = useState(String(currentPage));

  useEffect(() => {
    if (open) {
      setTab(initialTab);
      setPageInput(String(currentPage));
    }
  }, [open, initialTab, currentPage]);

  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState<SearchResultItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchAttempted, setSearchAttempted] = useState(false);

  const filteredSurahs = useMemo(() => {
    const q = surahFilter.trim();
    if (!q) return SURAHS;
    return SURAHS.filter(
      (s) =>
        s.nameArabic.includes(q) ||
        s.nameSimple.toLowerCase().includes(q.toLowerCase()) ||
        String(s.id) === q,
    );
  }, [surahFilter]);

  if (!open) return null;

  const handleSearchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    setSearching(true);
    setSearchAttempted(true);
    const results = await searchQuranText(searchQuery);
    setSearchResults(results);
    setSearching(false);
  };

  const handleResultClick = async (item: SearchResultItem) => {
    const page = item.pageNumber || (await resolveVersePage(item.verseKey));
    onNavigatePage(page, item.verseKey);
    onClose();
  };

  const handlePageJump = (e: React.FormEvent) => {
    e.preventDefault();
    const num = Number(pageInput);
    if (!Number.isNaN(num) && num >= 1 && num <= 604) {
      onNavigatePage(num);
      onClose();
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88dvh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.goldAccent,
          color: theme.uiText,
        }}
      >
        {/* Clean Compact Header */}
        <div
          className="px-3.5 sm:px-5 py-3 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.surfaceBorder }}
        >
          <h2
            className="text-sm sm:text-base font-bold truncate"
            style={{ color: theme.accent }}
          >
            فهرس المصحف
          </h2>

          <form onSubmit={handlePageJump} className="flex items-center gap-1.5 shrink-0">
            <input
              type="number"
              min={1}
              max={604}
              value={pageInput}
              onChange={(e) => setPageInput(e.target.value)}
              aria-label="رقم الصفحة"
              className="w-14 sm:w-16 px-2 py-1 rounded-lg border text-xs text-center tabular-nums"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.uiText,
              }}
            />
            <button
              type="submit"
              className="px-2.5 py-1 rounded-lg text-[11px] sm:text-xs font-bold cursor-pointer"
              style={{ backgroundColor: theme.accent, color: theme.pageBg }}
            >
              اذهب
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الفهرس"
              className="p-1.5 rounded-lg border cursor-pointer"
              style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
            >
              <X className="w-4 h-4" />
            </button>
          </form>
        </div>

        {/* Fixed 4-Button Grid (No Horizontal Scrollbar / No Cut-Off) */}
        <div
          className="px-3 sm:px-5 py-2 border-b grid grid-cols-4 gap-1.5 shrink-0"
          style={{ borderColor: theme.surfaceBorder, backgroundColor: theme.pageBg }}
        >
          {(
            [
              { id: 'surahs', label: 'السور', icon: BookOpen },
              { id: 'juz', label: 'الأجزاء', icon: Layers },
              { id: 'search', label: 'البحث', icon: Search },
              {
                id: 'bookmarks',
                label: `العلامات (${toArabicIndicDigits(bookmarks.length)})`,
                icon: Bookmark,
              },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="inline-flex items-center justify-center gap-1 px-1.5 py-1.5 rounded-xl text-[11px] sm:text-xs font-bold transition-colors cursor-pointer border"
                style={{
                  backgroundColor: active ? theme.accent : theme.surfaceBg,
                  color: active ? theme.pageBg : theme.uiText,
                  borderColor: active ? theme.accent : theme.surfaceBorder,
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0 hidden sm:inline" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Content Body */}
        <div className="flex-1 overflow-y-auto p-3.5 sm:p-5">
          {tab === 'surahs' && (
            <div>
              <input
                type="text"
                value={surahFilter}
                onChange={(e) => setSurahFilter(e.target.value)}
                placeholder="ابحث باسم السورة أو رقمها..."
                className="w-full px-3 py-2 rounded-xl border text-xs sm:text-sm mb-3"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.uiText,
                }}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
                {filteredSurahs.map((s) => {
                  const isCurrent =
                    currentPage >= s.startPage && currentPage <= s.endPage;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => {
                        onNavigatePage(s.startPage);
                        onClose();
                      }}
                      className="text-right p-2.5 sm:p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2"
                      style={{
                        backgroundColor: isCurrent
                          ? theme.ayahHighlight
                          : theme.pageBg,
                        borderColor: isCurrent
                          ? theme.accent
                          : theme.surfaceBorder,
                      }}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span
                            className="text-xs font-bold tabular-nums"
                            style={{ color: theme.accent }}
                          >
                            {toArabicIndicDigits(s.id)}.
                          </span>
                          <span className="font-bold text-xs sm:text-sm truncate">
                            سورة {s.nameArabic}
                          </span>
                        </div>
                        <div
                          className="text-[11px] mt-0.5 tabular-nums"
                          style={{ color: theme.mutedText }}
                        >
                          {s.revelationPlace === 'makkah' ? 'مكية' : 'مدنية'} ·{' '}
                          {toArabicIndicDigits(s.versesCount)} آية
                        </div>
                      </div>
                      <span
                        className="text-xs font-semibold tabular-nums shrink-0"
                        style={{ color: theme.goldAccent }}
                      >
                        ص {toArabicIndicDigits(s.startPage)}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {tab === 'juz' && (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2">
              {JUZ_LIST.map((j) => {
                const surah = SURAHS.find((s) => s.id === j.firstSurahId);
                return (
                  <button
                    key={j.juzNumber}
                    type="button"
                    onClick={() => {
                      onNavigatePage(j.startPage);
                      onClose();
                    }}
                    className="text-right p-3 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: theme.pageBg,
                      borderColor: theme.surfaceBorder,
                    }}
                  >
                    <div className="min-w-0">
                      <div
                        className="font-bold text-xs sm:text-sm truncate"
                        style={{ color: theme.accent }}
                      >
                        {j.nameAr}
                      </div>
                      <div
                        className="text-[11px] mt-0.5 truncate"
                        style={{ color: theme.mutedText }}
                      >
                        سورة {surah?.nameArabic} ({j.firstVerseKey})
                      </div>
                    </div>
                    <span
                      className="text-xs font-semibold tabular-nums shrink-0"
                      style={{ color: theme.goldAccent }}
                    >
                      ص {toArabicIndicDigits(j.startPage)}
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {tab === 'search' && (
            <div>
              <form onSubmit={handleSearchSubmit} className="flex gap-2 mb-3">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="اكتب كلمة أو عبارة قرآنية..."
                  className="flex-1 px-3 py-2 rounded-xl border text-xs sm:text-sm"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.uiText,
                  }}
                />
                <button
                  type="submit"
                  disabled={searching}
                  className="px-4 py-2 rounded-xl text-xs sm:text-sm font-bold cursor-pointer shrink-0"
                  style={{ backgroundColor: theme.accent, color: theme.pageBg }}
                >
                  {searching ? 'بحث...' : 'بحث'}
                </button>
              </form>

              {searchResults.length > 0 ? (
                <div className="space-y-2">
                  {searchResults.map((r) => {
                    const surah = SURAHS.find((s) => s.id === r.surahId);
                    return (
                      <button
                        key={r.verseKey}
                        type="button"
                        onClick={() => handleResultClick(r)}
                        className="w-full text-right p-3 rounded-xl border transition-colors cursor-pointer"
                        style={{
                          backgroundColor: theme.pageBg,
                          borderColor: theme.surfaceBorder,
                        }}
                      >
                        <div
                          className="text-xs font-bold mb-1 tabular-nums"
                          style={{ color: theme.accent }}
                        >
                          سورة {surah?.nameArabic} · آية{' '}
                          {toArabicIndicDigits(r.verseNumber)}
                        </div>
                        <p className="text-sm leading-relaxed font-serif">
                          {r.text}
                        </p>
                      </button>
                    );
                  })}
                </div>
              ) : searchAttempted && !searching ? (
                <p
                  className="text-xs sm:text-sm text-center py-8"
                  style={{ color: theme.mutedText }}
                >
                  لم يتم العثور على نتائج مطابقة، جرّب البحث دون تشكيل.
                </p>
              ) : (
                <p
                  className="text-xs sm:text-sm text-center py-8"
                  style={{ color: theme.mutedText }}
                >
                  ابحث في آيات القرآن الكريم للانتقال المباشر إلى موضعها.
                </p>
              )}
            </div>
          )}

          {tab === 'bookmarks' && (
            <div>
              {bookmarks.length === 0 ? (
                <p
                  className="text-xs sm:text-sm text-center py-10"
                  style={{ color: theme.mutedText }}
                >
                  لا توجد علامات مرجعية محفوظة بعد. اضغط مطوّلاً على أي آية لحفظها.
                </p>
              ) : (
                <div className="space-y-2">
                  {bookmarks.map((bm) => (
                    <div
                      key={bm.id}
                      className="p-3 rounded-xl border flex items-start justify-between gap-2.5"
                      style={{
                        backgroundColor: theme.pageBg,
                        borderColor: theme.surfaceBorder,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => {
                          onNavigatePage(bm.pageNumber, bm.verseKey);
                          onClose();
                        }}
                        className="text-right flex-1 min-w-0 cursor-pointer"
                      >
                        <div
                          className="text-xs font-bold tabular-nums mb-0.5"
                          style={{ color: theme.accent }}
                        >
                          سورة {bm.surahName} · آية {bm.verseKey.split(':')[1]} · ص{' '}
                          {toArabicIndicDigits(bm.pageNumber)}
                        </div>
                        <p className="text-xs sm:text-sm line-clamp-2">
                          {bm.excerpt}
                        </p>
                      </button>
                      <button
                        type="button"
                        onClick={() => onRemoveBookmark(bm.id)}
                        aria-label="حذف العلامة"
                        className="p-1.5 rounded-lg border shrink-0 cursor-pointer"
                        style={{
                          borderColor: theme.surfaceBorder,
                          color: theme.mutedText,
                        }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
