import React, { useEffect, useState } from 'react';
import {
  Award,
  Check,
  ChevronLeft,
  ChevronRight,
  Film,
  Pause,
  Play,
  Repeat,
  Settings,
  Share2,
  SkipBack,
  SkipForward,
  Type,
  X,
} from 'lucide-react';
import { SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import { RECITERS } from '../data/themes';
import { fetchAyahTafsir, TafsirSourceId } from '../services/quranApi';
import { AudioLoopRange, MushafTheme, QuranVerse } from '../types/mushaf';

interface TafsirBottomSheetProps {
  open: boolean;
  verse: QuranVerse | null;
  theme: MushafTheme;
  onClose: () => void;
}

export const TafsirBottomSheet: React.FC<TafsirBottomSheetProps> = ({
  open,
  verse,
  theme,
  onClose,
}) => {
  const [tafsirEdition, setTafsirEdition] =
    useState<TafsirSourceId>('ar.muyassar');
  const [tafsirText, setTafsirText] = useState<string>('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [textSizeIdx, setTextSizeIdx] = useState<number>(1);

  const textSizes = ['text-sm leading-7', 'text-base leading-8', 'text-lg leading-9'];

  useEffect(() => {
    if (!open || !verse) return;
    let cancelled = false;
    setLoading(true);
    fetchAyahTafsir(verse.verseKey, tafsirEdition).then((text) => {
      if (!cancelled) {
        setTafsirText(text);
        setLoading(false);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [open, verse, tafsirEdition]);

  if (!open || !verse) return null;

  const surah = SURAHS.find((s) => s.id === verse.surahId);

  const handleShare = () => {
    const body = `﴿${verse.textUthmani}﴾ [سورة ${surah?.nameArabic || ''}: ${verse.verseNumber}]\n\nالتفسير: ${tafsirText}`;
    if (navigator.share) {
      navigator.share({ text: body }).catch(() => {
        navigator.clipboard?.writeText(body);
      });
    } else {
      navigator.clipboard?.writeText(body);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/45"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-2xl max-h-[82vh] flex flex-col rounded-t-3xl border-t-2 shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.goldAccent,
          color: theme.uiText,
        }}
      >
        <div className="pt-2 pb-1 flex justify-center">
          <span
            className="w-10 h-1 rounded-full opacity-40"
            style={{ backgroundColor: theme.mutedText }}
          />
        </div>

        <div
          className="px-4 py-2 flex items-center justify-between border-b"
          style={{ borderColor: theme.surfaceBorder }}
        >
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق التفسير"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
              color: theme.uiText,
            }}
          >
            <X className="w-4 h-4" />
          </button>

          <div className="text-center">
            <h3 className="text-sm font-bold" style={{ color: theme.accent }}>
              تفسير · سورة {surah?.nameArabic} ({toArabicIndicDigits(verse.verseNumber)})
            </h3>
          </div>

          <button
            type="button"
            onClick={() => setTextSizeIdx((i) => (i + 1) % textSizes.length)}
            title="تغيير حجم خط التفسير"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
              color: theme.accent,
            }}
          >
            <Type className="w-3.5 h-3.5" />
          </button>
        </div>

        <div
          className="px-3 py-2 flex flex-wrap items-center justify-center gap-1.5 border-b"
          style={{ borderColor: theme.surfaceBorder, backgroundColor: theme.pageBg }}
        >
          {(
            [
              { id: 'ar.muyassar', label: 'الميسر' },
              { id: 'ar.jalalayn', label: 'الجلالين' },
              { id: 'ar.baghawi', label: 'البغوي' },
              { id: 'ar.qurtubi', label: 'أسباب النزول والقرطبي' },
              { id: 'ar.waseet', label: 'الوسيط' },
            ] as { id: TafsirSourceId; label: string }[]
          ).map((ed) => {
            const active = tafsirEdition === ed.id;
            return (
              <button
                key={ed.id}
                type="button"
                onClick={() => setTafsirEdition(ed.id)}
                className="px-2.5 py-1 rounded-full text-[11px] sm:text-xs font-bold border inline-flex items-center justify-center gap-1 cursor-pointer transition-colors"
                style={{
                  backgroundColor: active ? theme.accent : theme.surfaceBg,
                  color: active ? theme.pageBg : theme.uiText,
                  borderColor: active ? theme.accent : theme.surfaceBorder,
                }}
              >
                {active && <Check className="w-3 h-3" />}
                <span>{ed.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-3 space-y-3">
          <div
            className="p-3 rounded-xl border text-right"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
            }}
          >
            <p
              className="text-lg sm:text-xl quran-text-render leading-relaxed"
              style={{
                fontFamily: 'var(--font-quran-kfgqpc)',
                color: theme.inkColor,
              }}
            >
              {verse.textUthmani.replace(/[\s\u06DD\u0660-\u0669\u06F0-\u06F90-9۝]+$/g, '')}{' '}
              <span
                className="text-xs font-bold px-1.5 py-0.5 rounded-full border align-middle"
                style={{
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                  fontFamily: 'var(--font-quran-amiri)',
                }}
              >
                {toArabicIndicDigits(verse.verseNumber)}
              </span>
            </p>
          </div>

          <div className="flex items-center justify-start">
            <button
              type="button"
              onClick={handleShare}
              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full border text-xs font-bold cursor-pointer"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.accent,
                color: theme.accent,
              }}
            >
              {copied ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Share2 className="w-3.5 h-3.5" />
              )}
              <span>{copied ? 'تم النسخ' : 'مشاركة التفسير'}</span>
            </button>
          </div>

          <div
            className={`p-3.5 rounded-2xl border ${textSizes[textSizeIdx]}`}
            style={{
              backgroundColor: theme.ayahHighlight,
              borderColor: theme.surfaceBorder,
              color: theme.uiText,
            }}
          >
            {loading ? (
              <span style={{ color: theme.mutedText }}>جاري تحميل التفسير...</span>
            ) : (
              tafsirText
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface MiniAudioBarProps {
  open: boolean;
  theme: MushafTheme;
  isPlaying: boolean;
  reciterId: string;
  playbackRate: number;
  repeatVerse: boolean;
  audioLoop?: AudioLoopRange | null;
  onClearLoop?: () => void;
  onOpenHifzKhatmah?: () => void;
  onOpenStudio?: () => void;
  onChangeReciter: (id: string) => void;
  onCycleSpeed: () => void;
  onToggleRepeat: () => void;
  onTogglePlay: () => void;
  onNextAyah: () => void;
  onPrevAyah: () => void;
  onNextPage: () => void;
  onPrevPage: () => void;
  onOpenAudioSettings: () => void;
  onClose: () => void;
}

export const MiniAudioBar: React.FC<MiniAudioBarProps> = ({
  open,
  theme,
  isPlaying,
  reciterId,
  playbackRate,
  repeatVerse,
  audioLoop,
  onClearLoop,
  onOpenHifzKhatmah,
  onOpenStudio,
  onChangeReciter,
  onCycleSpeed,
  onToggleRepeat,
  onTogglePlay,
  onNextAyah,
  onPrevAyah,
  onNextPage,
  onPrevPage,
  onOpenAudioSettings,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div className="w-full shrink-0 px-2 pb-1.5 pt-0.5 flex justify-center">
      <div
        className="w-full max-w-[760px] rounded-2xl border px-3 py-1.5 shadow-lg"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.goldAccent,
          color: theme.uiText,
        }}
      >
        {audioLoop && (
          <div
            className="mb-1 px-2.5 py-0.5 rounded-lg border flex items-center justify-between gap-2 text-[10px] font-bold"
            style={{
              backgroundColor: theme.ayahHighlight,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            <span className="truncate">
              تكرار المقطع: {audioLoop.fromVerseKey} ← {audioLoop.toVerseKey} (
              {audioLoop.repeatCount === 0
                ? 'مفتوح ∞'
                : `${toArabicIndicDigits(audioLoop.repeatCount)}×`}
              )
            </span>
            {onClearLoop && (
              <button
                type="button"
                onClick={onClearLoop}
                aria-label="إيقاف تكرار المقطع"
                className="cursor-pointer shrink-0"
              >
                <X className="w-3 h-3" />
              </button>
            )}
          </div>
        )}

        {/* Ultra-compact Row 1: Close | Reciter Select | Hifz + Settings */}
        <div className="flex items-center justify-between gap-1.5">
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق مشغل التلاوة"
            className="w-6 h-6 rounded-full border flex items-center justify-center shrink-0 cursor-pointer"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
              color: theme.uiText,
            }}
          >
            <X className="w-3.5 h-3.5" />
          </button>

          <select
            value={reciterId}
            onChange={(e) => onChangeReciter(e.target.value)}
            className="flex-1 max-w-[220px] h-7 px-2.5 rounded-full border text-[11px] font-bold text-center cursor-pointer truncate"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.accent,
              color: theme.uiText,
            }}
          >
            {RECITERS.map((r) => (
              <option key={r.id} value={r.id}>
                {r.nameAr}
              </option>
            ))}
          </select>

          <div className="flex items-center gap-1 shrink-0">
            {onOpenStudio && (
              <button
                type="button"
                onClick={onOpenStudio}
                title="استوديو الزاهد"
                className="w-6 h-6 rounded-full border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.accent,
                }}
              >
                <Film className="w-3.5 h-3.5" />
              </button>
            )}
            {onOpenHifzKhatmah && (
              <button
                type="button"
                onClick={onOpenHifzKhatmah}
                title="التحفيظ وتكرار المقطع والختمة"
                className="w-6 h-6 rounded-full border flex items-center justify-center cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.goldAccent,
                }}
              >
                <Award className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onOpenAudioSettings}
              title="الإعدادات والسمات والقراء"
              className="w-6 h-6 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.accent,
              }}
            >
              <Settings className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Ultra-compact Row 2: Speed | Page Prev · Ayah Prev · Play/Pause · Ayah Next · Page Next | Repeat */}
        <div className="flex items-center justify-between gap-1.5 mt-1.5 px-0.5">
          <button
            type="button"
            onClick={onCycleSpeed}
            title="سرعة التلاوة"
            className="px-2 py-0.5 rounded-full border text-[10px] font-bold tabular-nums cursor-pointer shrink-0"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            {playbackRate}x
          </button>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onPrevPage}
              title="الصفحة السابقة"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.goldAccent,
                color: theme.accent,
              }}
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onPrevAyah}
              title="الآية السابقة"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.uiText,
              }}
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onTogglePlay}
              className="w-8 h-8 rounded-full flex items-center justify-center shadow-sm cursor-pointer transition-transform hover:scale-105"
              style={{
                backgroundColor: theme.accent,
                color: theme.pageBg,
              }}
            >
              {isPlaying ? (
                <Pause className="w-4 h-4" />
              ) : (
                <Play className="w-4 h-4" />
              )}
            </button>

            <button
              type="button"
              onClick={onNextAyah}
              title="الآية التالية"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
                color: theme.uiText,
              }}
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={onNextPage}
              title="الصفحة التالية"
              className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer transition-transform hover:scale-105"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.goldAccent,
                color: theme.accent,
              }}
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            type="button"
            onClick={onToggleRepeat}
            title={repeatVerse ? 'إيقاف التكرار' : 'تكرار الآية'}
            className="w-7 h-7 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
            style={{
              backgroundColor: repeatVerse ? theme.accent : theme.pageBg,
              borderColor: repeatVerse ? theme.accent : theme.surfaceBorder,
              color: repeatVerse ? theme.pageBg : theme.mutedText,
            }}
          >
            <Repeat className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
