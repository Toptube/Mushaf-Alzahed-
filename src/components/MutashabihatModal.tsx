import React, { useMemo, useState } from 'react';
import { ArrowLeft, BookOpen, GitCompare, Search, X } from 'lucide-react';
import { SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import {
  getMutashabihatForVerse,
  MUTASHABIHAT_GROUPS,
} from '../data/mutashabihat';
import { MushafTheme, QuranVerse } from '../types/mushaf';

interface MutashabihatModalProps {
  open: boolean;
  verse: QuranVerse | null;
  theme: MushafTheme;
  onClose: () => void;
  onNavigatePage: (pageNumber: number, verseKey?: string) => void;
}

export const MutashabihatModal: React.FC<MutashabihatModalProps> = ({
  open,
  verse,
  theme,
  onClose,
  onNavigatePage,
}) => {
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(!verse);

  React.useEffect(() => {
    if (open) {
      setShowAll(!verse || getMutashabihatForVerse(verse.verseKey).length === 0);
      setQuery('');
    }
  }, [open, verse]);

  const verseGroups = useMemo(
    () => (verse ? getMutashabihatForVerse(verse.verseKey) : []),
    [verse],
  );

  const displayedGroups = useMemo(() => {
    const base =
      !showAll && verseGroups.length > 0 ? verseGroups : MUTASHABIHAT_GROUPS;
    const q = query.trim();
    if (!q) return base;
    return base.filter(
      (g) =>
        g.title.includes(q) ||
        g.keyPhrase.includes(q) ||
        g.matches.some(
          (m) =>
            m.surahName.includes(q) ||
            m.snippet.includes(q) ||
            m.differenceNote.includes(q),
        ),
    );
  }, [showAll, verseGroups, query]);

  if (!open) return null;

  const currentSurah = verse
    ? SURAHS.find((s) => s.id === verse.surahId)
    : null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[86vh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.goldAccent,
          color: theme.uiText,
        }}
      >
        {/* Header */}
        <div
          className="px-4 py-3 border-b flex items-center justify-between gap-2 shrink-0"
          style={{ borderColor: theme.surfaceBorder, backgroundColor: theme.pageBg }}
        >
          <div className="min-w-0">
            <h3
              className="text-sm sm:text-base font-bold flex items-center gap-1.5 truncate"
              style={{ color: theme.accent }}
            >
              <GitCompare className="w-4 h-4 shrink-0" />
              <span>مساعد المتشابهات للحفاظ</span>
            </h3>
            {verse && (
              <p className="text-[11px] truncate" style={{ color: theme.mutedText }}>
                سورة {currentSurah?.nameArabic} · آية{' '}
                {toArabicIndicDigits(verse.verseNumber)}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
            style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Filter / Search Bar */}
        <div
          className="px-4 py-2.5 border-b flex flex-wrap items-center gap-2 shrink-0"
          style={{ borderColor: theme.surfaceBorder }}
        >
          <div className="relative flex-1 min-w-[180px]">
            <Search
              className="w-3.5 h-3.5 absolute right-3 top-1/2 -translate-y-1/2"
              style={{ color: theme.mutedText }}
            />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث في المتشابهات أو باسم السورة..."
              className="w-full pr-8 pl-3 py-1.5 rounded-xl border text-xs"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.uiText,
              }}
            />
          </div>

          {verseGroups.length > 0 && (
            <button
              type="button"
              onClick={() => setShowAll((s) => !s)}
              className="px-3 py-1.5 rounded-xl border text-xs font-bold cursor-pointer shrink-0"
              style={{
                backgroundColor: showAll ? theme.accent : theme.pageBg,
                color: showAll ? theme.pageBg : theme.accent,
                borderColor: theme.accent,
              }}
            >
              {showAll ? 'متشابهات هذه الآية فقط' : 'عرض جميع المتشابهات'}
            </button>
          )}
        </div>

        {/* Mutashabihat Groups */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {displayedGroups.length === 0 ? (
            <div
              className="p-6 rounded-xl border text-center text-xs"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.mutedText,
              }}
            >
              لا توجد متشابهات مطابقة للبحث الحالي.
            </div>
          ) : (
            displayedGroups.map((group) => (
              <div
                key={group.id}
                className="rounded-2xl border overflow-hidden"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                }}
              >
                <div
                  className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
                  style={{
                    backgroundColor: theme.ayahHighlight,
                    borderColor: theme.surfaceBorder,
                  }}
                >
                  <span
                    className="text-xs sm:text-sm font-bold"
                    style={{ color: theme.accent }}
                  >
                    {group.title}
                  </span>
                  <span
                    className="text-[10px] font-bold px-2 py-0.5 rounded-lg border shrink-0"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.surfaceBorder,
                      color: theme.mutedText,
                    }}
                  >
                    {toArabicIndicDigits(group.matches.length)} مواضع
                  </span>
                </div>

                <div
                  className="divide-y"
                  style={{ borderColor: theme.surfaceBorder }}
                >
                  {group.matches.map((m) => {
                    const isCurrent = verse?.verseKey === m.verseKey;
                    const ayahNo = Number(m.verseKey.split(':')[1] || 1);
                    return (
                      <div
                        key={m.verseKey}
                        className="p-3 space-y-1.5"
                        style={{
                          backgroundColor: isCurrent
                            ? theme.ayahHighlight
                            : 'transparent',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="text-xs font-bold inline-flex items-center gap-1.5"
                            style={{ color: theme.accent }}
                          >
                            <BookOpen className="w-3.5 h-3.5" />
                            <span>
                              سورة {m.surahName} · آية{' '}
                              {toArabicIndicDigits(ayahNo)}
                            </span>
                            {isCurrent && (
                              <span
                                className="text-[10px] px-1.5 py-0.5 rounded border"
                                style={{
                                  borderColor: theme.goldAccent,
                                  color: theme.uiText,
                                }}
                              >
                                الآية الحالية
                              </span>
                            )}
                          </span>

                          <button
                            type="button"
                            onClick={() => {
                              onNavigatePage(m.pageNumber, m.verseKey);
                              onClose();
                            }}
                            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer shrink-0"
                            style={{
                              backgroundColor: theme.surfaceBg,
                              borderColor: theme.goldAccent,
                              color: theme.accent,
                            }}
                          >
                            <span>ص {toArabicIndicDigits(m.pageNumber)}</span>
                            <ArrowLeft className="w-3 h-3" />
                          </button>
                        </div>

                        <p
                          className="text-base sm:text-lg leading-loose quran-text-render"
                          style={{
                            fontFamily: 'var(--font-quran-kfgqpc)',
                            color: theme.inkColor,
                          }}
                        >
                          {m.snippet}
                        </p>

                        <p
                          className="text-[11px] sm:text-xs font-medium px-2.5 py-1 rounded-lg border"
                          style={{
                            backgroundColor: theme.surfaceBg,
                            borderColor: theme.surfaceBorder,
                            color: theme.mutedText,
                          }}
                        >
                          <strong style={{ color: theme.accent }}>
                            الضابط للحفظ:
                          </strong>{' '}
                          {m.differenceNote}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
