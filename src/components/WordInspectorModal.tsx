import React, { useEffect, useState } from 'react';
import { ArrowLeft, BookOpen, Compass, Sparkles, X } from 'lucide-react';
import { SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import {
  fetchAyahTafsir,
  resolveVersePage,
  searchQuranText,
} from '../services/quranApi';
import {
  MushafTheme,
  QuranVerse,
  QuranWord,
  SearchResultItem,
} from '../types/mushaf';

interface WordInspectorModalProps {
  open: boolean;
  word: QuranWord | null;
  verse: QuranVerse | null;
  theme: MushafTheme;
  onClose: () => void;
  onNavigatePage: (pageNumber: number, verseKey?: string) => void;
}

function normalizeArabicForSearch(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .trim();
}

export const WordInspectorModal: React.FC<WordInspectorModalProps> = ({
  open,
  word,
  verse,
  theme,
  onClose,
  onNavigatePage,
}) => {
  const [waseetText, setWaseetText] = useState<string>('');
  const [muyassarText, setMuyassarText] = useState<string>('');
  const [loadingTafsir, setLoadingTafsir] = useState(false);

  const [occurrences, setOccurrences] = useState<SearchResultItem[]>([]);
  const [loadingOccurrences, setLoadingOccurrences] = useState(false);
  const [jumpingKey, setJumpingKey] = useState<string | null>(null);

  useEffect(() => {
    if (!open || !verse) return;
    let cancelled = false;
    setLoadingTafsir(true);
    Promise.all([
      fetchAyahTafsir(verse.verseKey, 'ar.waseet'),
      fetchAyahTafsir(verse.verseKey, 'ar.muyassar'),
    ]).then(([waseet, muyassar]) => {
      if (cancelled) return;
      setWaseetText(waseet);
      setMuyassarText(muyassar);
      setLoadingTafsir(false);
    });
    return () => {
      cancelled = true;
    };
  }, [open, verse]);

  useEffect(() => {
    if (!open || !word) return;
    let cancelled = false;
    const rawWord = word.textImlaei || word.textUthmani;
    const query = normalizeArabicForSearch(rawWord);
    if (query.length < 2) {
      setOccurrences([]);
      return;
    }
    setLoadingOccurrences(true);
    searchQuranText(query)
      .then((res) => {
        if (!cancelled) {
          setOccurrences(res);
          setLoadingOccurrences(false);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setOccurrences([]);
          setLoadingOccurrences(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, word]);

  if (!open || !word || !verse) return null;

  const surah = SURAHS.find((s) => s.id === verse.surahId);
  const cleanRoot = normalizeArabicForSearch(word.textImlaei || word.textUthmani);

  const handleJump = async (item: SearchResultItem) => {
    setJumpingKey(item.verseKey);
    const page = item.pageNumber || (await resolveVersePage(item.verseKey));
    setJumpingKey(null);
    onNavigatePage(page, item.verseKey);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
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
              <Sparkles className="w-4 h-4 shrink-0" />
              <span>غريب الكلمة وبيانها ومواضعها</span>
            </h3>
            <p className="text-[11px]" style={{ color: theme.mutedText }}>
              سورة {surah?.nameArabic} · آية {toArabicIndicDigits(verse.verseNumber)}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {/* Word Card */}
          <div
            className="p-4 rounded-2xl border text-center space-y-1.5"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.goldAccent,
            }}
          >
            <div
              className="text-3xl sm:text-4xl font-bold quran-text-render"
              style={{
                fontFamily: 'var(--font-quran-kfgqpc)',
                color: theme.inkColor,
              }}
            >
              {word.textUthmani}
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 text-xs pt-1">
              <span
                className="px-2.5 py-0.5 rounded-lg border"
                style={{
                  backgroundColor: theme.surfaceBg,
                  borderColor: theme.surfaceBorder,
                }}
              >
                الرسم الإملائي: <strong>{word.textImlaei}</strong>
              </span>
              {cleanRoot && (
                <span
                  className="px-2.5 py-0.5 rounded-lg border"
                  style={{
                    backgroundColor: theme.surfaceBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.accent,
                  }}
                >
                  المادة المجردة: <strong>{cleanRoot}</strong>
                </span>
              )}
            </div>
          </div>

          {/* Meaning & Lexical Tafsir (Waseet + Muyassar) */}
          <section className="space-y-2">
            <h4
              className="text-xs font-bold flex items-center gap-1.5"
              style={{ color: theme.accent }}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>المعنى اللغوي وسياق الآية (الوسيط والميسر)</span>
            </h4>
            <div
              className="p-3 rounded-xl border text-xs sm:text-sm leading-7 space-y-2"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
              }}
            >
              {loadingTafsir ? (
                <span style={{ color: theme.mutedText }}>
                  جاري جلب البيان والتفسير...
                </span>
              ) : (
                <>
                  <p>{waseetText}</p>
                  {muyassarText && muyassarText !== waseetText && (
                    <p
                      className="pt-2 border-t text-xs leading-6"
                      style={{
                        borderColor: theme.surfaceBorder,
                        color: theme.mutedText,
                      }}
                    >
                      <strong style={{ color: theme.accent }}>الميسر: </strong>
                      {muyassarText}
                    </p>
                  )}
                </>
              )}
            </div>
          </section>

          {/* Quran-wide Occurrences of the Word */}
          <section className="space-y-2">
            <div className="flex items-center justify-between text-xs">
              <h4
                className="font-bold flex items-center gap-1.5"
                style={{ color: theme.accent }}
              >
                <Compass className="w-3.5 h-3.5" />
                <span>مواضع ورود «{word.textImlaei}» في القرآن الكريم</span>
              </h4>
              {!loadingOccurrences && (
                <span style={{ color: theme.mutedText }}>
                  {toArabicIndicDigits(occurrences.length)} موضع
                </span>
              )}
            </div>

            {loadingOccurrences ? (
              <div
                className="p-3 rounded-xl border text-xs text-center"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.mutedText,
                }}
              >
                جاري البحث عن مواضع الكلمة في المصحف...
              </div>
            ) : occurrences.length === 0 ? (
              <div
                className="p-3 rounded-xl border text-xs text-center"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.mutedText,
                }}
              >
                لم يتم العثور على نتائج إضافية لهذه الكلمة أو لا يوجد اتصال.
              </div>
            ) : (
              <div className="space-y-1.5 max-h-56 overflow-y-auto pr-0.5">
                {occurrences.map((item) => {
                  const sInfo = SURAHS.find((s) => s.id === item.surahId);
                  return (
                    <button
                      key={item.verseKey}
                      type="button"
                      onClick={() => handleJump(item)}
                      disabled={jumpingKey === item.verseKey}
                      className="w-full text-right p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-90"
                      style={{
                        backgroundColor: theme.pageBg,
                        borderColor: theme.surfaceBorder,
                      }}
                    >
                      <div className="min-w-0">
                        <div
                          className="text-[11px] font-bold"
                          style={{ color: theme.accent }}
                        >
                          سورة {sInfo?.nameArabic || item.surahId} · آية{' '}
                          {toArabicIndicDigits(item.verseNumber)}
                        </div>
                        <div className="text-xs leading-6 line-clamp-2 mt-0.5">
                          {item.text}
                        </div>
                      </div>
                      <ArrowLeft
                        className="w-3.5 h-3.5 shrink-0"
                        style={{ color: theme.mutedText }}
                      />
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
};
