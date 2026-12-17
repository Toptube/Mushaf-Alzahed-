import React, { useState } from 'react';
import { ArrowLeft, BookOpen, BookmarkCheck, PauseCircle, X } from 'lucide-react';
import { toArabicIndicDigits } from '../data/quranFallback';
import {
  SAJDAH_VERSES,
  TAJWEED_RULES_GUIDE,
  WAQF_MARKS,
} from '../data/tajweedAndSajdah';
import { MushafTheme } from '../types/mushaf';

interface TajweedRulesModalProps {
  open: boolean;
  initialTab?: 'tajweed' | 'waqf' | 'sajdah';
  theme: MushafTheme;
  onClose: () => void;
  onNavigatePage: (pageNumber: number, verseKey?: string) => void;
}

export const TajweedRulesModal: React.FC<TajweedRulesModalProps> = ({
  open,
  initialTab = 'tajweed',
  theme,
  onClose,
  onNavigatePage,
}) => {
  const [tab, setTab] = useState<'tajweed' | 'waqf' | 'sajdah'>(initialTab);

  React.useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/55"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[88vh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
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
              <BookOpen className="w-4 h-4 shrink-0" />
              <span>أحكام التلاوة والتجويد والوقفات</span>
            </h3>
            <p className="text-[11px] truncate" style={{ color: theme.mutedText }}>
              دليل مصحف الزاهد الميسر لأحكام التجويد وعلامات الوقف وسجدات التلاوة
            </p>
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

        {/* Tab Bar */}
        <div
          className="px-3 py-2 border-b grid grid-cols-3 gap-1.5 shrink-0"
          style={{ borderColor: theme.surfaceBorder, backgroundColor: theme.pageBg }}
        >
          {(
            [
              { id: 'tajweed', label: 'أحكام التجويد', icon: BookOpen },
              { id: 'waqf', label: 'علامات الوقف', icon: PauseCircle },
              { id: 'sajdah', label: 'السجدات والرموز', icon: BookmarkCheck },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className="py-1.5 px-2 rounded-xl text-[11px] sm:text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? theme.accent : theme.surfaceBg,
                  color: active ? theme.pageBg : theme.uiText,
                }}
              >
                <Icon className="w-3.5 h-3.5 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {tab === 'tajweed' &&
            TAJWEED_RULES_GUIDE.map((sec) => {
              const badgeColor = theme.isDark ? sec.colorDark : sec.colorLight;
              return (
                <section
                  key={sec.id}
                  className="rounded-2xl border overflow-hidden"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                  }}
                >
                  <div
                    className="px-3.5 py-2 border-b flex items-center justify-between gap-2"
                    style={{
                      backgroundColor: theme.ayahHighlight,
                      borderColor: theme.surfaceBorder,
                    }}
                  >
                    <h4 className="text-xs sm:text-sm font-bold flex items-center gap-2">
                      <span
                        className="w-3 h-3 rounded-sm inline-block shrink-0"
                        style={{ backgroundColor: badgeColor }}
                      />
                      <span style={{ color: theme.accent }}>{sec.title}</span>
                    </h4>
                  </div>

                  <div
                    className="divide-y"
                    style={{ borderColor: theme.surfaceBorder }}
                  >
                    {sec.items.map((rule) => (
                      <div key={rule.name} className="p-3 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs sm:text-sm font-bold" style={{ color: badgeColor }}>
                            {rule.name}
                          </span>
                          <span
                            className="text-[11px] font-bold px-2 py-0.5 rounded-lg border"
                            style={{
                              backgroundColor: theme.surfaceBg,
                              borderColor: theme.surfaceBorder,
                              color: theme.accent,
                            }}
                          >
                            الحروف: {rule.letters}
                          </span>
                        </div>
                        <p className="text-xs leading-6" style={{ color: theme.uiText }}>
                          {rule.description}
                        </p>
                        <p
                          className="text-sm sm:text-base font-medium quran-text-render"
                          style={{
                            fontFamily: 'var(--font-quran-amiri)',
                            color: theme.inkColor,
                          }}
                        >
                          {rule.example}
                        </p>
                      </div>
                    ))}
                  </div>
                </section>
              );
            })}

          {tab === 'waqf' && (
            <div className="space-y-2.5">
              {WAQF_MARKS.map((w) => (
                <div
                  key={w.name}
                  className="p-3 rounded-2xl border space-y-1.5"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.goldAccent,
                  }}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="w-10 h-10 rounded-xl border-2 flex items-center justify-center text-lg font-bold shrink-0"
                      style={{
                        backgroundColor: theme.ayahHighlight,
                        borderColor: theme.goldAccent,
                        color: theme.accent,
                        fontFamily: 'var(--font-quran-amiri)',
                      }}
                    >
                      {w.symbol}
                    </span>
                    <div className="min-w-0">
                      <div className="text-xs sm:text-sm font-bold" style={{ color: theme.accent }}>
                        {w.name}
                      </div>
                      <p className="text-xs leading-6">{w.ruling}</p>
                    </div>
                  </div>
                  <div
                    className="px-3 py-1.5 rounded-xl border text-sm sm:text-base quran-text-render"
                    style={{
                      backgroundColor: theme.surfaceBg,
                      borderColor: theme.surfaceBorder,
                      fontFamily: 'var(--font-quran-amiri)',
                    }}
                  >
                    {w.example}
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'sajdah' && (
            <div className="space-y-3">
              {/* Visual Key for Quranic Marginal Symbols */}
              <div
                className="p-3 rounded-2xl border space-y-2"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                }}
              >
                <div className="text-xs font-bold" style={{ color: theme.accent }}>
                  دليل الرموز والزخارف في هامش المصحف:
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div
                    className="p-2.5 rounded-xl border flex items-center gap-2.5"
                    style={{ backgroundColor: theme.surfaceBg, borderColor: theme.surfaceBorder }}
                  >
                    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none">
                      <path
                        d="M7 28 V14 Q16 3 25 14 V28 Z"
                        fill={theme.ayahHighlight}
                        stroke={theme.goldAccent}
                        strokeWidth="1.8"
                      />
                      <circle cx="16" cy="17" r="2.6" fill={theme.accent} />
                      <path d="M5 28 H27" stroke={theme.accent} strokeWidth="2" />
                    </svg>
                    <div>
                      <div className="font-bold">علامة سجدة التلاوة ۩</div>
                      <div className="text-[11px]" style={{ color: theme.mutedText }}>
                        تشير إلى موضع سجدة التلاوة في الآية.
                      </div>
                    </div>
                  </div>

                  <div
                    className="p-2.5 rounded-xl border flex items-center gap-2.5"
                    style={{ backgroundColor: theme.surfaceBg, borderColor: theme.surfaceBorder }}
                  >
                    <svg viewBox="0 0 32 32" className="w-7 h-7 shrink-0" fill="none">
                      <polygon
                        points="11,5 17,16 11,27 5,16"
                        fill={theme.ayahHighlight}
                        stroke={theme.goldAccent}
                        strokeWidth="1.7"
                      />
                      <polygon
                        points="21,5 27,16 21,27 15,16"
                        fill={theme.ayahHighlight}
                        stroke={theme.accent}
                        strokeWidth="1.7"
                      />
                    </svg>
                    <div>
                      <div className="font-bold">رمز متشابهات الحفاظ</div>
                      <div className="text-[11px]" style={{ color: theme.mutedText }}>
                        اضغط عليه لمقارنة الآيات المتشابهة في السور.
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* All 15 Sajdah Verses List */}
              <div className="space-y-1.5">
                <div className="text-xs font-bold" style={{ color: theme.accent }}>
                  مواضع سجدات التلاوة في القرآن الكريم ({toArabicIndicDigits(SAJDAH_VERSES.length)} موضعاً):
                </div>
                {SAJDAH_VERSES.map((s) => (
                  <button
                    key={s.verseKey}
                    type="button"
                    onClick={() => {
                      onNavigatePage(s.pageNumber, s.verseKey);
                      onClose();
                    }}
                    className="w-full text-right p-2.5 rounded-xl border flex items-center justify-between gap-2 cursor-pointer transition-colors hover:opacity-90"
                    style={{
                      backgroundColor: theme.pageBg,
                      borderColor: theme.surfaceBorder,
                    }}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-bold">
                        <span style={{ color: theme.accent }}>
                          سورة {s.surahName} · آية {toArabicIndicDigits(s.verseNumber)}
                        </span>
                        <span
                          className="text-[10px] px-1.5 py-0.5 rounded border"
                          style={{
                            borderColor: theme.goldAccent,
                            color: theme.mutedText,
                          }}
                        >
                          {s.typeAr}
                        </span>
                      </div>
                      <div
                        className="text-sm mt-0.5 truncate quran-text-render"
                        style={{ fontFamily: 'var(--font-quran-amiri)' }}
                      >
                        {s.excerpt}
                      </div>
                    </div>
                    <span
                      className="px-2 py-1 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1 shrink-0"
                      style={{
                        backgroundColor: theme.surfaceBg,
                        borderColor: theme.goldAccent,
                        color: theme.accent,
                      }}
                    >
                      <span>ص {toArabicIndicDigits(s.pageNumber)}</span>
                      <ArrowLeft className="w-3 h-3" />
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
