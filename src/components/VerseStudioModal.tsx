import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Share2,
  Square,
  X,
} from 'lucide-react';
import { SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import { QURAN_FONTS, RECITERS } from '../data/themes';
import {
  fetchVersesRange,
  getAyahAudioUrl,
} from '../services/quranApi';
import { getCachedAudioBlobUrl } from '../services/offlineStorage';
import { FontId, MushafTheme, QuranVerse } from '../types/mushaf';

interface VerseStudioModalProps {
  open: boolean;
  initialVerse: QuranVerse | null;
  currentSurahId: number;
  theme: MushafTheme;
  fontId: FontId;
  reciterId: string;
  onClose: () => void;
}

type CardAspect = '9:16' | '1:1' | '16:9';

interface CardPalette {
  id: string;
  label: string;
  bg1: string;
  bg2: string;
  cardBg: string;
  text: string;
  gold: string;
  accent: string;
}

const ASPECT_DIMENSIONS: Record<CardAspect, { w: number; h: number; label: string }> = {
  '9:16': { w: 1080, h: 1920, label: 'ستوري / ريلز (٩:١٦)' },
  '1:1': { w: 1080, h: 1080, label: 'مربع أنيق (١:١)' },
  '16:9': { w: 1920, h: 1080, label: 'شاشة أفقية (١٦:٩)' },
};

function wrapRtlLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.trim().split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export const VerseStudioModal: React.FC<VerseStudioModalProps> = ({
  open,
  initialVerse,
  currentSurahId,
  theme,
  fontId,
  reciterId,
  onClose,
}) => {
  const [surahId, setSurahId] = useState<number>(
    initialVerse?.surahId || currentSurahId || 1,
  );
  const [fromVerse, setFromVerse] = useState<number>(
    initialVerse?.verseNumber || 1,
  );
  const [toVerse, setToVerse] = useState<number>(
    initialVerse?.verseNumber || 1,
  );
  const [studioReciterId, setStudioReciterId] = useState<string>(reciterId);
  const [aspect, setAspect] = useState<CardAspect>('9:16');
  const [paletteId, setPaletteId] = useState<string>('current');
  const [verses, setVerses] = useState<QuranVerse[]>([]);
  const [loadingVerses, setLoadingVerses] = useState(false);

  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgressText, setVideoProgressText] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoExt, setVideoExt] = useState<'mp4' | 'webm'>('webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cancelRecordingRef = useRef<boolean>(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const surahInfo = useMemo(
    () => SURAHS.find((s) => s.id === surahId) || SURAHS[0],
    [surahId],
  );

  const palettes: CardPalette[] = useMemo(
    () => [
      {
        id: 'current',
        label: 'ثيم المصحف الحالي',
        bg1: theme.canvasBg,
        bg2: theme.bannerBg,
        cardBg: theme.pageBg,
        text: theme.inkColor,
        gold: theme.goldAccent,
        accent: theme.accent,
      },
      {
        id: 'royal-night',
        label: 'ليل مذهب فاخر',
        bg1: '#070E0A',
        bg2: '#12291C',
        cardBg: '#0B1710',
        text: '#F7F1E2',
        gold: '#E3B94E',
        accent: '#34A867',
      },
      {
        id: 'rawda-gold',
        label: 'الروضة النبوية',
        bg1: '#0D432B',
        bg2: '#166140',
        cardBg: '#FFFDF7',
        text: '#0C1A12',
        gold: '#C89E36',
        accent: '#115E3C',
      },
      {
        id: 'qayrawan-blue',
        label: 'القيروان الأزرق',
        bg1: '#102752',
        bg2: '#1B3F7D',
        cardBg: '#FBF7EB',
        text: '#101829',
        gold: '#D2A13A',
        accent: '#163E7A',
      },
    ],
    [theme],
  );

  const activePalette =
    palettes.find((p) => p.id === paletteId) || palettes[0];

  useEffect(() => {
    if (!open) return;
    setSurahId(initialVerse?.surahId || currentSurahId || 1);
    setFromVerse(initialVerse?.verseNumber || 1);
    setToVerse(initialVerse?.verseNumber || 1);
    setStudioReciterId(reciterId);
    setErrorMsg(null);
  }, [open, initialVerse, currentSurahId, reciterId]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  // Keep verse bounds valid (max 8 verses per studio card/video for legibility & performance)
  useEffect(() => {
    if (!open) return;
    const clampedFrom = Math.max(1, Math.min(surahInfo.versesCount, fromVerse));
    const maxTo = Math.min(surahInfo.versesCount, clampedFrom + 7);
    const clampedTo = Math.max(clampedFrom, Math.min(maxTo, toVerse));
    if (clampedFrom !== fromVerse) setFromVerse(clampedFrom);
    if (clampedTo !== toVerse) setToVerse(clampedTo);

    let cancelled = false;
    setLoadingVerses(true);
    fetchVersesRange(surahId, clampedFrom, clampedTo)
      .then((list) => {
        if (!cancelled) {
          setVerses(list);
          setLoadingVerses(false);
        }
      })
      .catch(() => {
        if (!cancelled) setLoadingVerses(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, surahId, fromVerse, toVerse, surahInfo.versesCount]);

  const resolvedFontFamily = useMemo(() => {
    const f = QURAN_FONTS.find((q) => q.id === fontId) || QURAN_FONTS[0];
    return f.fontFamily.replace(/var\([^)]+\)/g, 'Amiri Quran, Amiri, serif');
  }, [fontId]);

  const drawCanvasFrame = useCallback(
    (activeIdx: number, progressPct: number) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dims = ASPECT_DIMENSIONS[aspect];
      if (canvas.width !== dims.w || canvas.height !== dims.h) {
        canvas.width = dims.w;
        canvas.height = dims.h;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const W = dims.w;
      const H = dims.h;
      const pal = activePalette;

      // Backdrop Gradient
      const grad = ctx.createLinearGradient(0, 0, W, H);
      grad.addColorStop(0, pal.bg1);
      grad.addColorStop(1, pal.bg2);
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, W, H);

      // Subtle Islamic Geometric Border Lattice
      ctx.save();
      ctx.strokeStyle = pal.gold;
      ctx.globalAlpha = 0.16;
      ctx.lineWidth = 2;
      const step = 96;
      for (let x = 0; x < W; x += step) {
        for (let y = 0; y < H; y += step) {
          ctx.beginPath();
          ctx.moveTo(x + step / 2, y + 10);
          ctx.lineTo(x + step - 10, y + step / 2);
          ctx.lineTo(x + step / 2, y + step - 10);
          ctx.lineTo(x + 10, y + step / 2);
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();

      // Inner Illuminated Card
      const pad = Math.round(Math.min(W, H) * 0.065);
      const cardX = pad;
      const cardY = pad;
      const cardW = W - pad * 2;
      const cardH = H - pad * 2;

      ctx.save();
      ctx.fillStyle = pal.cardBg;
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 36);
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = pal.gold;
      ctx.stroke();

      // Double inner gold hairline
      ctx.lineWidth = 2;
      ctx.strokeStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(cardX + 16, cardY + 16, cardW - 32, cardH - 32, 26);
      ctx.stroke();
      ctx.restore();

      // Top Surah Cartouche
      const headerH = Math.round(H * 0.085);
      const headerY = cardY + 42;
      ctx.save();
      ctx.fillStyle = pal.accent;
      ctx.beginPath();
      ctx.roundRect(cardX + 64, headerY, cardW - 128, headerH, 24);
      ctx.fill();
      ctx.lineWidth = 3;
      ctx.strokeStyle = pal.gold;
      ctx.stroke();

      ctx.fillStyle = '#FAF4E4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(headerH * 0.48)}px "Amiri", serif`;
      const rangeLabel =
        fromVerse === toVerse
          ? `الآية ${toArabicIndicDigits(fromVerse)}`
          : `الآيات ${toArabicIndicDigits(fromVerse)} – ${toArabicIndicDigits(toVerse)}`;
      ctx.fillText(
        `سُورَةُ ${surahInfo.nameArabic}  ·  ${rangeLabel}`,
        W / 2,
        headerY + headerH / 2,
      );
      ctx.restore();

      // Main Quran Verses Rendering
      const contentTop = headerY + headerH + 46;
      const footerH = 120;
      const contentBottom = cardY + cardH - footerH;
      const availH = contentBottom - contentTop;
      const maxTextW = cardW - 120;

      const joinedText = verses
        .map(
          (v) =>
            `${v.textUthmani} ﴿${toArabicIndicDigits(v.verseNumber)}﴾`,
        )
        .join('  ');

      const displayString =
        joinedText || 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ﴿١﴾';

      // Auto-fit font size so multi-verse cards always stay comfortably inside frame
      let fontSize = aspect === '16:9' ? 54 : 58;
      if (verses.length >= 4) fontSize = 44;
      if (verses.length >= 6) fontSize = 38;

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let wrappedLines: string[] = [];
      let lineHeight = Math.round(fontSize * 1.9);

      while (fontSize >= 24) {
        ctx.font = `600 ${fontSize}px "Amiri Quran", "Amiri", ${resolvedFontFamily}`;
        wrappedLines = wrapRtlLines(ctx, displayString, maxTextW);
        lineHeight = Math.round(fontSize * 1.85);
        if (wrappedLines.length * lineHeight <= availH) break;
        fontSize -= 3;
      }

      const totalBlockH = wrappedLines.length * lineHeight;
      let startY = contentTop + Math.max(20, (availH - totalBlockH) / 2) + lineHeight / 2;

      // Active Verse Spotlight Pill if recording video
      if (activeIdx >= 0 && verses[activeIdx]) {
        ctx.save();
        ctx.fillStyle = pal.gold;
        ctx.globalAlpha = 0.14;
        ctx.beginPath();
        ctx.roundRect(cardX + 46, contentTop, cardW - 92, availH, 22);
        ctx.fill();
        ctx.restore();
      }

      ctx.fillStyle = pal.text;
      ctx.font = `600 ${fontSize}px "Amiri Quran", "Amiri", ${resolvedFontFamily}`;
      for (const line of wrappedLines) {
        ctx.fillText(line, W / 2, startY);
        startY += lineHeight;
      }

      // Active Video Progress Bar + Reciter Tag + Watermark Footer
      const reciterObj =
        RECITERS.find((r) => r.id === studioReciterId) || RECITERS[0];
      const footerY = cardY + cardH - 58;

      if (progressPct >= 0) {
        const barW = cardW - 140;
        const barX = cardX + 70;
        const barY = footerY - 36;
        ctx.save();
        ctx.fillStyle = pal.gold;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 8, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = pal.accent;
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(12, barW * progressPct), 8, 4);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = pal.accent;
      ctx.textAlign = 'center';
      ctx.font = `bold 28px "Amiri", sans-serif`;
      ctx.fillText(
        `بصوت القارئ: ${reciterObj.nameAr}   ·   مصحف الزاهد الميسر`,
        W / 2,
        footerY,
      );
      ctx.restore();
    },
    [
      activePalette,
      aspect,
      fromVerse,
      resolvedFontFamily,
      studioReciterId,
      surahInfo.nameArabic,
      toVerse,
      verses,
    ],
  );

  useEffect(() => {
    if (!open || generatingVideo) return;
    drawCanvasFrame(-1, -1);
  }, [open, generatingVideo, drawCanvasFrame]);

  const handleDownloadImage = () => {
    drawCanvasFrame(-1, -1);
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `zahid-mushaf-${surahId}-${fromVerse}-${toVerse}.png`;
      a.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    }, 'image/png');
  };

  const handleShareImage = () => {
    drawCanvasFrame(-1, -1);
    const canvas = canvasRef.current;
    if (!canvas) return;
    canvas.toBlob(async (blob) => {
      if (!blob) return;
      const file = new File(
        [blob],
        `zahid-mushaf-${surahId}-${fromVerse}.png`,
        { type: 'image/png' },
      );
      if (navigator.share && navigator.canShare?.({ files: [file] })) {
        await navigator
          .share({
            files: [file],
            title: `سورة ${surahInfo.nameArabic}`,
          })
          .catch(() => {});
      } else {
        handleDownloadImage();
      }
    }, 'image/png');
  };

  const stopRecordingEarly = () => {
    cancelRecordingRef.current = true;
    try {
      recorderRef.current?.stop();
    } catch {
      // ignore
    }
    try {
      audioCtxRef.current?.close();
    } catch {
      // ignore
    }
    setGeneratingVideo(false);
  };

  const handleGenerateVideo = async () => {
    if (generatingVideo || verses.length === 0) return;
    setErrorMsg(null);
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    if (typeof MediaRecorder === 'undefined') {
      setErrorMsg('متصفحك لا يدعم تسجيل الفيديو؛ يمكنك تصدير بطاقة صورة PNG.');
      return;
    }

    cancelRecordingRef.current = false;
    setGeneratingVideo(true);
    setVideoProgressText('جاري تجهيز صوت القارئ للآيات...');

    try {
      const AudioCtx =
        window.AudioContext || (window as any).webkitAudioContext;
      const audioCtx = new AudioCtx();
      audioCtxRef.current = audioCtx;
      if (audioCtx.state === 'suspended') {
        await audioCtx.resume();
      }

      const decodedBuffers: { verse: QuranVerse; buffer: AudioBuffer }[] = [];

      for (let i = 0; i < verses.length; i++) {
        if (cancelRecordingRef.current) return;
        const v = verses[i];
        setVideoProgressText(
          `جاري تحميل صوت الآية ${toArabicIndicDigits(v.verseNumber)} (${toArabicIndicDigits(i + 1)}/${toArabicIndicDigits(verses.length)})...`,
        );

        const primaryUrl = getAyahAudioUrl(
          v.surahId,
          v.verseNumber,
          studioReciterId,
          false,
          'standard',
        );
        const cachedBlobUrl = await getCachedAudioBlobUrl(primaryUrl);
        const fetchTarget = cachedBlobUrl || primaryUrl;

        const res = await fetch(fetchTarget);
        if (!res.ok) throw new Error('تعذر جلب ملف التلاوة.');
        const arrBuf = await res.arrayBuffer();
        const audioBuf = await audioCtx.decodeAudioData(arrBuf);
        if (cachedBlobUrl) URL.revokeObjectURL(cachedBlobUrl);
        decodedBuffers.push({ verse: v, buffer: audioBuf });
      }

      if (cancelRecordingRef.current) return;

      const dest = audioCtx.createMediaStreamDestination();
      const canvas = canvasRef.current;
      if (!canvas) throw new Error('Canvas not mounted');

      drawCanvasFrame(0, 0);
      const canvasStream = canvas.captureStream(30);
      const combined = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...dest.stream.getAudioTracks(),
      ]);

      const mimeCandidates = [
        'video/mp4;codecs=avc1,mp4a.40.2',
        'video/webm;codecs=vp9,opus',
        'video/webm;codecs=vp8,opus',
        'video/webm',
      ];
      const chosenMime =
        mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
      setVideoExt(chosenMime.includes('mp4') ? 'mp4' : 'webm');

      const recorder = chosenMime
        ? new MediaRecorder(combined, {
            mimeType: chosenMime,
            videoBitsPerSecond: 3_500_000,
          })
        : new MediaRecorder(combined);
      recorderRef.current = recorder;

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const totalDuration = decodedBuffers.reduce(
        (sum, b) => sum + b.buffer.duration,
        0,
      );

      // Build timeline intervals
      const timeline: {
        idx: number;
        startOffset: number;
        endOffset: number;
      }[] = [];
      let cursor = 0;
      decodedBuffers.forEach((item, idx) => {
        timeline.push({
          idx,
          startOffset: cursor,
          endOffset: cursor + item.buffer.duration,
        });
        cursor += item.buffer.duration;
      });

      const finishedPromise = new Promise<void>((resolve) => {
        recorder.onstop = () => {
          if (!cancelRecordingRef.current && chunks.length > 0) {
            const outBlob = new Blob(chunks, {
              type: chosenMime || 'video/webm',
            });
            setVideoUrl(URL.createObjectURL(outBlob));
          }
          resolve();
        };
      });

      recorder.start(200);
      const baseStartTime = audioCtx.currentTime + 0.08;

      decodedBuffers.forEach((item, idx) => {
        const src = audioCtx.createBufferSource();
        src.buffer = item.buffer;
        src.connect(dest);
        src.start(baseStartTime + timeline[idx].startOffset);
      });

      await new Promise<void>((resolve) => {
        const renderLoop = () => {
          if (cancelRecordingRef.current) {
            resolve();
            return;
          }
          const elapsed = audioCtx.currentTime - baseStartTime;
          if (elapsed >= totalDuration + 0.15) {
            drawCanvasFrame(decodedBuffers.length - 1, 1);
            resolve();
            return;
          }
          const clamped = Math.max(0, elapsed);
          const pct = Math.min(1, clamped / Math.max(0.1, totalDuration));
          const activeSlot =
            timeline.find((t) => clamped >= t.startOffset && clamped < t.endOffset) ||
            timeline[timeline.length - 1];
          setVideoProgressText(
            `جاري تسجيل الفيديو: ${Math.round(pct * 100)}٪`,
          );
          drawCanvasFrame(activeSlot?.idx ?? 0, pct);
          requestAnimationFrame(renderLoop);
        };
        requestAnimationFrame(renderLoop);
      });

      if (recorder.state !== 'inactive') {
        recorder.stop();
      }
      await finishedPromise;
      await audioCtx.close().catch(() => {});
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر إنشاء الفيديو، يمكنك تصدير الصورة أو إعادة المحاولة.',
      );
    } finally {
      setGeneratingVideo(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4 bg-black/65"
      onClick={() => {
        if (!generatingVideo) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-4xl max-h-[92vh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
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
              <Film className="w-4 h-4 shrink-0" />
              <span>استوديو البطاقات المصورة والفيديو بصوت القارئ</span>
            </h3>
            <p className="text-[11px]" style={{ color: theme.mutedText }}>
              صمّم بطاقة أو فيديو تلاوة قصير جاهز للمشاركة
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              if (generatingVideo) stopRecordingEarly();
              onClose();
            }}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer"
            style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Controls Column */}
          <div className="space-y-3 text-xs">
            <div>
              <label className="block font-bold mb-1" style={{ color: theme.accent }}>
                السورة ونطاق الآيات (بحد أقصى ٨ آيات)
              </label>
              <select
                value={surahId}
                disabled={generatingVideo}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  setSurahId(id);
                  setFromVerse(1);
                  setToVerse(Math.min(3, SURAHS.find((s) => s.id === id)?.versesCount || 1));
                }}
                className="w-full px-3 py-2 rounded-xl border font-bold"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.uiText,
                }}
              >
                {SURAHS.map((s) => (
                  <option key={s.id} value={s.id}>
                    {toArabicIndicDigits(s.id)}. سورة {s.nameArabic}
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block font-semibold mb-1">من الآية</label>
                <input
                  type="number"
                  min={1}
                  max={surahInfo.versesCount}
                  disabled={generatingVideo}
                  value={fromVerse}
                  onChange={(e) => setFromVerse(Math.max(1, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-xl border font-bold tabular-nums"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.uiText,
                  }}
                />
              </div>
              <div>
                <label className="block font-semibold mb-1">إلى الآية</label>
                <input
                  type="number"
                  min={fromVerse}
                  max={Math.min(surahInfo.versesCount, fromVerse + 7)}
                  disabled={generatingVideo}
                  value={toVerse}
                  onChange={(e) => setToVerse(Math.max(fromVerse, Number(e.target.value)))}
                  className="w-full px-3 py-1.5 rounded-xl border font-bold tabular-nums"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.uiText,
                  }}
                />
              </div>
            </div>

            <div>
              <label className="block font-bold mb-1" style={{ color: theme.accent }}>
                صوت القارئ في الفيديو
              </label>
              <select
                value={studioReciterId}
                disabled={generatingVideo}
                onChange={(e) => setStudioReciterId(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border font-bold"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                  color: theme.uiText,
                }}
              >
                {RECITERS.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.nameAr} ({r.styleAr})
                  </option>
                ))}
              </select>
            </div>

            {/* Aspect Ratio Selector */}
            <div>
              <label className="block font-bold mb-1" style={{ color: theme.accent }}>
                مقاس البطاقة والفيديو
              </label>
              <div className="grid grid-cols-3 gap-1.5">
                {(Object.keys(ASPECT_DIMENSIONS) as CardAspect[]).map((asp) => {
                  const active = aspect === asp;
                  return (
                    <button
                      key={asp}
                      type="button"
                      disabled={generatingVideo}
                      onClick={() => setAspect(asp)}
                      className="py-2 px-1.5 rounded-xl border font-bold text-[11px] cursor-pointer"
                      style={{
                        backgroundColor: active ? theme.accent : theme.pageBg,
                        color: active ? theme.pageBg : theme.uiText,
                        borderColor: active ? theme.accent : theme.surfaceBorder,
                      }}
                    >
                      {asp}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Card Style Selector */}
            <div>
              <label className="block font-bold mb-1" style={{ color: theme.accent }}>
                تصميم الخلفية والتذهيب
              </label>
              <div className="grid grid-cols-2 gap-1.5">
                {palettes.map((p) => {
                  const active = paletteId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={generatingVideo}
                      onClick={() => setPaletteId(p.id)}
                      className="px-2.5 py-2 rounded-xl border font-bold text-[11px] flex items-center gap-2 cursor-pointer"
                      style={{
                        backgroundColor: active ? theme.ayahHighlight : theme.pageBg,
                        borderColor: active ? theme.accent : theme.surfaceBorder,
                      }}
                    >
                      <span
                        className="w-4 h-4 rounded-full border shrink-0"
                        style={{
                          background: `linear-gradient(135deg, ${p.bg1}, ${p.bg2})`,
                          borderColor: p.gold,
                        }}
                      />
                      <span className="truncate">{p.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Action Buttons */}
            <div className="pt-2 space-y-2">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  disabled={loadingVerses || generatingVideo}
                  onClick={handleDownloadImage}
                  className="py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.goldAccent,
                    color: theme.accent,
                  }}
                >
                  <ImageIcon className="w-4 h-4" />
                  <span>حفظ صورة PNG</span>
                </button>

                <button
                  type="button"
                  disabled={loadingVerses || generatingVideo}
                  onClick={handleShareImage}
                  className="py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.uiText,
                  }}
                >
                  <Share2 className="w-4 h-4" />
                  <span>مشاركة الصورة</span>
                </button>
              </div>

              {!generatingVideo ? (
                <button
                  type="button"
                  disabled={loadingVerses || verses.length === 0}
                  onClick={handleGenerateVideo}
                  className="w-full py-3 px-4 rounded-xl font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-md"
                  style={{
                    backgroundColor: theme.accent,
                    color: theme.pageBg,
                  }}
                >
                  <Film className="w-4 h-4" />
                  <span>إنشاء وتحميل فيديو التلاوة بصوت القارئ</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={stopRecordingEarly}
                  className="w-full py-3 px-4 rounded-xl font-bold inline-flex items-center justify-center gap-2 cursor-pointer border-2"
                  style={{
                    backgroundColor: '#7F1D1D',
                    borderColor: theme.goldAccent,
                    color: '#FEF2F2',
                  }}
                >
                  <Square className="w-4 h-4 fill-current" />
                  <span>إيقاف تسجيل الفيديو ({videoProgressText})</span>
                </button>
              )}

              {errorMsg && (
                <div
                  className="p-2.5 rounded-xl border text-[11px] font-semibold"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: '#DC2626',
                    color: '#DC2626',
                  }}
                >
                  {errorMsg}
                </div>
              )}

              {videoUrl && (
                <div
                  className="p-3 rounded-xl border space-y-2"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.goldAccent,
                  }}
                >
                  <div className="font-bold flex items-center justify-between">
                    <span style={{ color: theme.accent }}>
                      فيديو التلاوة جاهز للتحميل:
                    </span>
                    <a
                      href={videoUrl}
                      download={`zahid-mushaf-${surahId}-${fromVerse}-${toVerse}.${videoExt}`}
                      className="px-3 py-1 rounded-lg font-bold inline-flex items-center gap-1"
                      style={{
                        backgroundColor: theme.accent,
                        color: theme.pageBg,
                      }}
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>تنزيل الفيديو</span>
                    </a>
                  </div>
                  <video
                    src={videoUrl}
                    controls
                    className="w-full max-h-48 rounded-lg bg-black"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Live Canvas Preview Column */}
          <div
            className="rounded-2xl border p-3 flex flex-col items-center justify-center min-h-[300px]"
            style={{
              backgroundColor: theme.pageBg,
              borderColor: theme.surfaceBorder,
            }}
          >
            {loadingVerses ? (
              <div className="flex flex-col items-center gap-2 text-xs" style={{ color: theme.mutedText }}>
                <Loader2 className="w-6 h-6 animate-spin" style={{ color: theme.accent }} />
                <span>جاري تجهيز الآيات...</span>
              </div>
            ) : (
              <canvas
                ref={canvasRef}
                className="max-w-full max-h-[58vh] rounded-xl shadow-lg object-contain"
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
