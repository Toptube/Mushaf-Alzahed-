import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  Download,
  Film,
  Image as ImageIcon,
  Loader2,
  Palette,
  Search,
  Share2,
  Square,
  Upload,
  Video,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import {
  STUDIO_PHOTO_BACKGROUNDS,
  STUDIO_PLATFORM_SIZES,
  STUDIO_VIDEO_SCENES,
  StudioAspectId,
} from '../data/studioAssets';
import { QURAN_FONTS, RECITERS } from '../data/themes';
import { getCachedAudioBlobUrl } from '../services/offlineStorage';
import { fetchVersesRange, getAyahAudioUrl } from '../services/quranApi';
import { FontId, MushafTheme, QuranVerse } from '../types/mushaf';
import { renderRichStudioScene } from '../utils/studioSceneRenderer';
import {
  DecodedVerseAudio,
  exportStudioVideo,
} from '../utils/studioVideoExporter';

interface VerseStudioModalProps {
  open: boolean;
  initialVerse: QuranVerse | null;
  currentSurahId: number;
  theme: MushafTheme;
  fontId: FontId;
  reciterId: string;
  onClose: () => void;
}

type StudioKind = 'photo' | 'video';
type PhotoStyleKind = 'gallery' | 'classic';
type VideoBgKind = 'scenes' | 'animated-photo';

interface ClassicPalette {
  id: string;
  label: string;
  bg1: string;
  bg2: string;
  cardBg: string;
  text: string;
  gold: string;
  accent: string;
}

function normalizeArabicSearch(text: string): string {
  return text
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآٱ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .trim()
    .toLowerCase();
}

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

function drawCoverImage(
  ctx: CanvasRenderingContext2D,
  source: HTMLImageElement | HTMLVideoElement,
  srcW: number,
  srcH: number,
  W: number,
  H: number,
  kenBurnsTimeSec?: number,
) {
  if (!srcW || !srcH) return;
  const zoom =
    kenBurnsTimeSec !== undefined
      ? 1.04 + 0.06 * Math.sin(kenBurnsTimeSec * 0.35)
      : 1;
  const baseScale = Math.max(W / srcW, H / srcH) * zoom;
  const dw = srcW * baseScale;
  const dh = srcH * baseScale;
  const panX =
    kenBurnsTimeSec !== undefined
      ? Math.sin(kenBurnsTimeSec * 0.27) * Math.min(28, (dw - W) * 0.4)
      : 0;
  const panY =
    kenBurnsTimeSec !== undefined
      ? Math.cos(kenBurnsTimeSec * 0.22) * Math.min(20, (dh - H) * 0.4)
      : 0;
  const dx = (W - dw) / 2 + panX;
  const dy = (H - dh) / 2 + panY;
  ctx.drawImage(source, dx, dy, dw, dh);
}

function drawSoftMotesOverlay(
  ctx: CanvasRenderingContext2D,
  goldColor: string,
  W: number,
  H: number,
  t: number,
) {
  ctx.save();
  for (let i = 0; i < 18; i++) {
    const px = (((i * 197 + Math.sin(t * 0.9 + i) * 32) % W) + W) % W;
    const py = H - ((i * 113 + t * (22 + (i % 4) * 7)) % (H + 40)) + 20;
    ctx.fillStyle = i % 2 === 0 ? goldColor : '#FFFDF5';
    ctx.globalAlpha = 0.25 + 0.25 * Math.sin(t * 1.8 + i);
    ctx.beginPath();
    ctx.arc(px, py, 2 + (i % 3) * 1.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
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
  const [studioKind, setStudioKind] = useState<StudioKind>('photo');
  const [photoStyleKind, setPhotoStyleKind] =
    useState<PhotoStyleKind>('gallery');
  const [videoBgKind, setVideoBgKind] = useState<VideoBgKind>('scenes');

  const [surahId, setSurahId] = useState<number>(
    initialVerse?.surahId || currentSurahId || 1,
  );
  const [fromVerse, setFromVerse] = useState<number>(
    initialVerse?.verseNumber || 1,
  );
  const [toVerse, setToVerse] = useState<number>(
    initialVerse?.verseNumber || 1,
  );
  const [surahDropdownOpen, setSurahDropdownOpen] = useState(false);
  const [surahQuery, setSurahQuery] = useState('');

  const [studioReciterId, setStudioReciterId] = useState<string>(reciterId);
  const [aspect, setAspect] = useState<StudioAspectId>('9:16');

  const [selectedPhotoId, setSelectedPhotoId] = useState<string>(
    STUDIO_PHOTO_BACKGROUNDS[0].id,
  );
  const [selectedVideoId, setSelectedVideoId] = useState<string>(
    STUDIO_VIDEO_SCENES[0].id,
  );
  const [paletteId, setPaletteId] = useState<string>('current');
  const [textScale, setTextScale] = useState<number>(1);

  const [customPhotoUrl, setCustomPhotoUrl] = useState<string | null>(null);
  const [customVideoUrl, setCustomVideoUrl] = useState<string | null>(null);
  const [brokenThumbs, setBrokenThumbs] = useState<Record<string, boolean>>({});
  const [photoLoadedVersion, setPhotoLoadedVersion] = useState(0);

  const [verses, setVerses] = useState<QuranVerse[]>([]);
  const [loadingVerses, setLoadingVerses] = useState(false);

  const [generatingVideo, setGeneratingVideo] = useState(false);
  const [videoProgressText, setVideoProgressText] = useState<string>('');
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [videoExt, setVideoExt] = useState<'mp4' | 'webm'>('webm');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const loadedPhotoRef = useRef<HTMLImageElement | null>(null);
  const customVideoElRef = useRef<HTMLVideoElement | null>(null);
  const previewRafRef = useRef<number>(0);
  const cancelRecordingRef = useRef<boolean>(false);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);

  const surahInfo = useMemo(
    () => SURAHS.find((s) => s.id === surahId) || SURAHS[0],
    [surahId],
  );

  const filteredSurahs = useMemo(() => {
    const q = normalizeArabicSearch(surahQuery);
    if (!q) return SURAHS;
    return SURAHS.filter((s) => {
      const name = normalizeArabicSearch(s.nameArabic);
      return (
        name.includes(q) ||
        String(s.id) === q ||
        toArabicIndicDigits(s.id).includes(q)
      );
    });
  }, [surahQuery]);

  const classicPalettes: ClassicPalette[] = useMemo(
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

  const activePhotoPreset = useMemo(
    () =>
      STUDIO_PHOTO_BACKGROUNDS.find((p) => p.id === selectedPhotoId) ||
      STUDIO_PHOTO_BACKGROUNDS[0],
    [selectedPhotoId],
  );

  const activeVideoPreset = useMemo(
    () =>
      STUDIO_VIDEO_SCENES.find((v) => v.id === selectedVideoId) ||
      STUDIO_VIDEO_SCENES[0],
    [selectedVideoId],
  );

  const activeClassic =
    classicPalettes.find((p) => p.id === paletteId) || classicPalettes[0];

  useEffect(() => {
    if (!open) return;
    setSurahId(initialVerse?.surahId || currentSurahId || 1);
    setFromVerse(initialVerse?.verseNumber || 1);
    setToVerse(initialVerse?.verseNumber || 1);
    setStudioReciterId(reciterId);
    setSurahDropdownOpen(false);
    setSurahQuery('');
    setErrorMsg(null);
  }, [open, initialVerse, currentSurahId, reciterId]);

  useEffect(() => {
    return () => {
      if (videoUrl) URL.revokeObjectURL(videoUrl);
    };
  }, [videoUrl]);

  useEffect(() => {
    return () => {
      if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    };
  }, [customPhotoUrl]);

  useEffect(() => {
    return () => {
      if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    };
  }, [customVideoUrl]);

  const needsPhotoAsset =
    open &&
    ((studioKind === 'photo' && photoStyleKind === 'gallery') ||
      (studioKind === 'video' &&
        videoBgKind === 'animated-photo' &&
        !customVideoUrl));

  useEffect(() => {
    if (!needsPhotoAsset) return;
    loadedPhotoRef.current = null;
    const src = customPhotoUrl || activePhotoPreset.imageUrl;
    const img = new Image();
    if (!src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => {
      loadedPhotoRef.current = img;
      setPhotoLoadedVersion((v) => v + 1);
    };
    img.onerror = () => {
      loadedPhotoRef.current = null;
      setPhotoLoadedVersion((v) => v + 1);
    };
    img.src = src;
  }, [needsPhotoAsset, customPhotoUrl, activePhotoPreset.imageUrl]);

  useEffect(() => {
    if (!open || studioKind !== 'video' || !customVideoUrl) {
      if (customVideoElRef.current) {
        customVideoElRef.current.pause();
        customVideoElRef.current = null;
      }
      return;
    }
    const vid = document.createElement('video');
    vid.src = customVideoUrl;
    vid.muted = true;
    vid.loop = true;
    vid.playsInline = true;
    vid.play().catch(() => {});
    customVideoElRef.current = vid;
    return () => {
      vid.pause();
      vid.src = '';
      customVideoElRef.current = null;
    };
  }, [open, studioKind, customVideoUrl]);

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

  const aspectConfig =
    STUDIO_PLATFORM_SIZES.find((a) => a.id === aspect) ||
    STUDIO_PLATFORM_SIZES[0];

  const drawCanvasFrame = useCallback(
    (activeIdx: number, progressPct: number, animTimeSec = 1.4) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const W = aspectConfig.w;
      const H = aspectConfig.h;
      if (canvas.width !== W || canvas.height !== H) {
        canvas.width = W;
        canvas.height = H;
      }
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const isClassic = studioKind === 'photo' && photoStyleKind === 'classic';
      const isAnimatedPhotoVideo =
        studioKind === 'video' &&
        videoBgKind === 'animated-photo' &&
        !customVideoUrl;

      const goldColor =
        studioKind === 'video'
          ? isAnimatedPhotoVideo
            ? activePhotoPreset.goldColor
            : activeVideoPreset.goldColor
          : isClassic
            ? activeClassic.gold
            : activePhotoPreset.goldColor;
      const accentColor =
        studioKind === 'video'
          ? isAnimatedPhotoVideo
            ? activePhotoPreset.accentColor
            : activeVideoPreset.accentColor
          : isClassic
            ? activeClassic.accent
            : activePhotoPreset.accentColor;
      const textColor =
        studioKind === 'video'
          ? isAnimatedPhotoVideo
            ? activePhotoPreset.textColor
            : activeVideoPreset.textColor
          : isClassic
            ? activeClassic.text
            : activePhotoPreset.textColor;

      if (studioKind === 'photo' && photoStyleKind === 'gallery') {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, activePhotoPreset.fallbackGrad[0]);
        grad.addColorStop(1, activePhotoPreset.fallbackGrad[1]);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);

        const img = loadedPhotoRef.current;
        if (img && img.complete && img.naturalWidth > 0) {
          drawCoverImage(ctx, img, img.naturalWidth, img.naturalHeight, W, H);
        }
        ctx.fillStyle = activePhotoPreset.scrimRgba;
        ctx.fillRect(0, 0, W, H);
      } else if (studioKind === 'video') {
        const vid = customVideoElRef.current;
        if (customVideoUrl && vid && vid.readyState >= 2) {
          drawCoverImage(ctx, vid, vid.videoWidth, vid.videoHeight, W, H);
          ctx.fillStyle = 'rgba(6, 12, 18, 0.52)';
          ctx.fillRect(0, 0, W, H);
        } else if (isAnimatedPhotoVideo) {
          const grad = ctx.createLinearGradient(0, 0, W, H);
          grad.addColorStop(0, activePhotoPreset.fallbackGrad[0]);
          grad.addColorStop(1, activePhotoPreset.fallbackGrad[1]);
          ctx.fillStyle = grad;
          ctx.fillRect(0, 0, W, H);

          const img = loadedPhotoRef.current;
          if (img && img.complete && img.naturalWidth > 0) {
            drawCoverImage(
              ctx,
              img,
              img.naturalWidth,
              img.naturalHeight,
              W,
              H,
              animTimeSec,
            );
          }
          ctx.fillStyle = activePhotoPreset.scrimRgba;
          ctx.fillRect(0, 0, W, H);
          drawSoftMotesOverlay(ctx, goldColor, W, H, animTimeSec);
        } else {
          renderRichStudioScene(
            ctx,
            activeVideoPreset.sceneKind,
            activeVideoPreset.grad,
            activeVideoPreset.particleColor,
            activeVideoPreset.goldColor,
            W,
            H,
            animTimeSec,
          );
        }
      } else {
        const grad = ctx.createLinearGradient(0, 0, W, H);
        grad.addColorStop(0, activeClassic.bg1);
        grad.addColorStop(1, activeClassic.bg2);
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, W, H);
      }

      const pad = Math.round(Math.min(W, H) * 0.048);
      const cardX = pad;
      const cardY = pad;
      const cardW = W - pad * 2;
      const cardH = H - pad * 2;

      ctx.save();
      ctx.fillStyle = isClassic ? activeClassic.cardBg : 'rgba(6, 12, 16, 0.28)';
      ctx.beginPath();
      ctx.roundRect(cardX, cardY, cardW, cardH, 32);
      ctx.fill();
      ctx.lineWidth = 4;
      ctx.strokeStyle = goldColor;
      ctx.stroke();

      ctx.lineWidth = 1.6;
      ctx.globalAlpha = 0.72;
      ctx.strokeStyle = goldColor;
      ctx.beginPath();
      ctx.roundRect(cardX + 14, cardY + 14, cardW - 28, cardH - 28, 24);
      ctx.stroke();
      ctx.restore();

      const isWideCompact = aspect === '2:1';
      const headerH = isWideCompact ? 54 : Math.round(H * 0.072);
      const headerY = cardY + (isWideCompact ? 22 : 34);
      ctx.save();
      ctx.fillStyle = accentColor;
      ctx.globalAlpha = 0.92;
      ctx.beginPath();
      ctx.roundRect(cardX + 56, headerY, cardW - 112, headerH, 20);
      ctx.fill();
      ctx.globalAlpha = 1;
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = goldColor;
      ctx.stroke();

      ctx.fillStyle = '#FAF4E4';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `bold ${Math.round(headerH * 0.46)}px "Amiri", serif`;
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

      const footerZoneH = isWideCompact ? 96 : 142;
      const contentTop = headerY + headerH + (isWideCompact ? 22 : 36);
      const contentBottom = cardY + cardH - footerZoneH;
      const availH = Math.max(120, contentBottom - contentTop);
      const maxTextW = cardW - 110;

      const joinedText = verses
        .map(
          (v) =>
            `${v.textUthmani.replace(/[\s\u06DD\u0660-\u0669\u06F0-\u06F90-9۝]+$/g, '')} ﴿${toArabicIndicDigits(v.verseNumber)}﴾`,
        )
        .join('  ');

      const displayString =
        joinedText || 'بِسْمِ ٱللَّهِ ٱلرَّحْمَـٰنِ ٱلرَّحِيمِ ﴿١﴾';

      let baseFontSize = isWideCompact ? 38 : aspect === '16:9' ? 54 : 58;
      if (verses.length >= 4) baseFontSize = Math.round(baseFontSize * 0.78);
      if (verses.length >= 6) baseFontSize = Math.round(baseFontSize * 0.85);

      let fontSize = Math.round(baseFontSize * textScale);

      ctx.direction = 'rtl';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      let wrappedLines: string[] = [];
      let lineHeight = Math.round(fontSize * 1.85);

      while (fontSize >= 20) {
        ctx.font = `600 ${fontSize}px "Amiri Quran", "Amiri", ${resolvedFontFamily}`;
        wrappedLines = wrapRtlLines(ctx, displayString, maxTextW);
        lineHeight = Math.round(fontSize * 1.82);
        if (wrappedLines.length * lineHeight <= availH) break;
        fontSize -= 2;
      }

      const totalBlockH = wrappedLines.length * lineHeight;
      let startY =
        contentTop + Math.max(10, (availH - totalBlockH) / 2) + lineHeight / 2;

      if (activeIdx >= 0 && verses[activeIdx]) {
        ctx.save();
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.1;
        ctx.beginPath();
        ctx.roundRect(cardX + 42, contentTop, cardW - 84, availH, 20);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.fillStyle = textColor;
      ctx.shadowColor = isClassic ? 'transparent' : 'rgba(0,0,0,0.65)';
      ctx.shadowBlur = isClassic ? 0 : 12;
      ctx.font = `600 ${fontSize}px "Amiri Quran", "Amiri", ${resolvedFontFamily}`;
      for (const line of wrappedLines) {
        ctx.fillText(line, W / 2, startY);
        startY += lineHeight;
      }
      ctx.restore();

      const reciterObj =
        RECITERS.find((r) => r.id === studioReciterId) || RECITERS[0];
      const reciterY = cardY + cardH - (isWideCompact ? 62 : 90);
      const permanentFooterY = cardY + cardH - (isWideCompact ? 32 : 44);

      if (progressPct >= 0) {
        const barW = cardW - 140;
        const barX = cardX + 70;
        const barY = reciterY - 26;
        ctx.save();
        ctx.fillStyle = goldColor;
        ctx.globalAlpha = 0.25;
        ctx.beginPath();
        ctx.roundRect(barX, barY, barW, 7, 4);
        ctx.fill();
        ctx.globalAlpha = 1;
        ctx.fillStyle = goldColor;
        ctx.beginPath();
        ctx.roundRect(barX, barY, Math.max(12, barW * progressPct), 7, 4);
        ctx.fill();
        ctx.restore();
      }

      ctx.save();
      ctx.textAlign = 'center';
      if (studioKind === 'video') {
        ctx.fillStyle = '#F7E7B4';
        ctx.font = `bold ${isWideCompact ? 20 : 25}px "Amiri", sans-serif`;
        ctx.fillText(`بصوت القارئ: ${reciterObj.nameAr}`, W / 2, reciterY);
      }

      ctx.fillStyle = goldColor;
      ctx.fillRect(
        cardX + 90,
        permanentFooterY - (isWideCompact ? 18 : 22),
        cardW - 180,
        1.5,
      );

      ctx.fillStyle = isClassic ? textColor : '#FFFFFF';
      ctx.font = `bold ${isWideCompact ? 21 : 27}px "Amiri", sans-serif`;
      ctx.fillText(
        'موسوعة الزاهد الإسلامية الشاملة - مصحف الزاهد الميسر',
        W / 2,
        permanentFooterY + (isWideCompact ? 4 : 6),
      );
      ctx.restore();
    },
    [
      activeClassic,
      activePhotoPreset,
      activeVideoPreset,
      aspect,
      aspectConfig,
      customVideoUrl,
      fromVerse,
      photoStyleKind,
      resolvedFontFamily,
      studioKind,
      studioReciterId,
      surahInfo.nameArabic,
      textScale,
      toVerse,
      verses,
      videoBgKind,
    ],
  );

  useEffect(() => {
    if (!open || generatingVideo) return;
    cancelAnimationFrame(previewRafRef.current);

    if (studioKind === 'video') {
      const start = performance.now();
      const loop = (now: number) => {
        drawCanvasFrame(-1, -1, (now - start) / 1000);
        previewRafRef.current = requestAnimationFrame(loop);
      };
      previewRafRef.current = requestAnimationFrame(loop);
      return () => cancelAnimationFrame(previewRafRef.current);
    }

    drawCanvasFrame(-1, -1, 1.4);
  }, [open, generatingVideo, studioKind, drawCanvasFrame, photoLoadedVersion]);

  const handleUploadCustomPhoto = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customPhotoUrl) URL.revokeObjectURL(customPhotoUrl);
    setCustomPhotoUrl(URL.createObjectURL(file));
    setStudioKind('photo');
    setPhotoStyleKind('gallery');
    e.target.value = '';
  };

  const handleUploadCustomVideo = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (customVideoUrl) URL.revokeObjectURL(customVideoUrl);
    setCustomVideoUrl(URL.createObjectURL(file));
    setStudioKind('video');
    e.target.value = '';
  };

  const exportSafePngBlob = (): Promise<Blob | null> => {
    const canvas = canvasRef.current;
    if (!canvas) return Promise.resolve(null);
    return new Promise((resolve) => {
      try {
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        loadedPhotoRef.current = null;
        drawCanvasFrame(-1, -1, 1.4);
        canvas.toBlob((blob) => resolve(blob), 'image/png');
      }
    });
  };

  const handleDownloadImage = async () => {
    drawCanvasFrame(-1, -1, 1.4);
    const blob = await exportSafePngBlob();
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zahid-studio-${surahId}-${fromVerse}-${toVerse}.png`;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleShareImage = async () => {
    drawCanvasFrame(-1, -1, 1.4);
    const blob = await exportSafePngBlob();
    if (!blob) return;
    const file = new File(
      [blob],
      `zahid-studio-${surahId}-${fromVerse}.png`,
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
    cancelAnimationFrame(previewRafRef.current);

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
      setVideoUrl(null);
    }

    cancelRecordingRef.current = false;
    setGeneratingVideo(true);
    setVideoProgressText('جاري تجهيز صوت القارئ...');

    let decodeCtx: AudioContext | null = null;
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      decodeCtx = new AudioCtx();
      audioCtxRef.current = decodeCtx;

      const decodedBuffers: DecodedVerseAudio[] = [];

      for (let i = 0; i < verses.length; i++) {
        if (cancelRecordingRef.current) return;
        const v = verses[i];
        setVideoProgressText(
          `تجهيز الآية ${toArabicIndicDigits(v.verseNumber)}...`,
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
        const audioBuf = await decodeCtx.decodeAudioData(arrBuf);
        if (cachedBlobUrl) URL.revokeObjectURL(cachedBlobUrl);
        decodedBuffers.push({ verse: v, buffer: audioBuf });
      }

      await decodeCtx.close().catch(() => {});
      decodeCtx = null;
      audioCtxRef.current = null;

      if (cancelRecordingRef.current) return;

      const canvas = canvasRef.current;
      if (!canvas) throw new Error('Canvas not mounted');

      drawCanvasFrame(0, 0, 0);
      try {
        canvas.getContext('2d')?.getImageData(0, 0, 1, 1);
      } catch {
        loadedPhotoRef.current = null;
        drawCanvasFrame(0, 0, 0);
      }

      const result = await exportStudioVideo({
        width: aspectConfig.w,
        height: aspectConfig.h,
        decodedBuffers,
        hasCustomVideo: Boolean(customVideoUrl && customVideoElRef.current),
        canvas,
        drawFrame: drawCanvasFrame,
        isCancelled: () => cancelRecordingRef.current,
        onProgress: (_pct, text) => setVideoProgressText(text),
        onFallbackRecorderCreated: (rec) => {
          recorderRef.current = rec;
        },
      });

      if (cancelRecordingRef.current) return;

      const objectUrl = URL.createObjectURL(result.blob);
      setVideoExt(result.ext);
      setVideoUrl(objectUrl);

      // Auto-download immediately in one click when ready
      const a = document.createElement('a');
      a.href = objectUrl;
      a.download = `zahid-studio-${surahId}-${fromVerse}-${toVerse}.${result.ext}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      if (err instanceof Error && err.message === 'CANCELLED') {
        return;
      }
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'تعذر إنشاء الفيديو، يمكنك حفظ الصورة أو إعادة المحاولة.',
      );
    } finally {
      if (decodeCtx) {
        decodeCtx.close().catch(() => {});
      }
      recorderRef.current = null;
      audioCtxRef.current = null;
      setGeneratingVideo(false);
    }
  };

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-1.5 sm:p-4 bg-black/65"
      onClick={() => {
        if (!generatingVideo) onClose();
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-3xl h-[94dvh] max-h-[94dvh] flex flex-col rounded-2xl border-2 shadow-2xl overflow-hidden"
        style={{
          backgroundColor: theme.surfaceBg,
          borderColor: theme.goldAccent,
          color: theme.uiText,
        }}
      >
        {/* Top Compact Header with Immediate Image / Video Mode Switcher */}
        <div
          className="px-3 py-2 border-b flex items-center justify-between gap-2 shrink-0"
          style={{
            borderColor: theme.surfaceBorder,
            backgroundColor: theme.pageBg,
          }}
        >
          <div className="flex items-center gap-2 min-w-0">
            <Film
              className="w-4 h-4 shrink-0"
              style={{ color: theme.goldAccent }}
            />
            <h3
              className="text-sm sm:text-base font-bold truncate"
              style={{ color: theme.accent }}
            >
              استوديو الزاهد
            </h3>
          </div>

          {/* Primary Top Switcher: صورة | فيديو */}
          <div
            className="flex items-center p-0.5 rounded-xl border gap-0.5"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
            }}
          >
            <button
              type="button"
              disabled={generatingVideo}
              onClick={() => setStudioKind('photo')}
              className="px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  studioKind === 'photo' ? theme.accent : 'transparent',
                color: studioKind === 'photo' ? theme.pageBg : theme.uiText,
              }}
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>صورة</span>
            </button>
            <button
              type="button"
              disabled={generatingVideo}
              onClick={() => setStudioKind('video')}
              className="px-3 py-1 rounded-lg text-xs font-bold inline-flex items-center gap-1 cursor-pointer transition-colors"
              style={{
                backgroundColor:
                  studioKind === 'video' ? theme.accent : 'transparent',
                color: studioKind === 'video' ? theme.pageBg : theme.uiText,
              }}
            >
              <Video className="w-3.5 h-3.5" />
              <span>فيديو</span>
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              if (generatingVideo) stopRecordingEarly();
              onClose();
            }}
            aria-label="إغلاق"
            className="w-8 h-8 rounded-full border flex items-center justify-center cursor-pointer shrink-0"
            style={{ borderColor: theme.surfaceBorder, color: theme.uiText }}
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* FIXED TOP LIVE PREVIEW (Always pinned & visible while scrolling controls below!) */}
        <div
          className="shrink-0 h-[34dvh] sm:h-[38dvh] min-h-[210px] w-full px-3 py-2 border-b flex items-center justify-center relative overflow-hidden"
          style={{
            backgroundColor: theme.canvasBg,
            borderColor: theme.surfaceBorder,
          }}
        >
          {loadingVerses ? (
            <div
              className="flex flex-col items-center gap-2 text-xs"
              style={{ color: theme.mutedText }}
            >
              <Loader2
                className="w-6 h-6 animate-spin"
                style={{ color: theme.accent }}
              />
              <span>جاري تجهيز الآيات...</span>
            </div>
          ) : (
            <canvas
              ref={canvasRef}
              className="max-w-full max-h-full w-auto h-auto rounded-xl shadow-lg object-contain"
            />
          )}
        </div>

        {/* SCROLLABLE CONTROLS BELOW PREVIEW */}
        <div className="flex-1 min-h-0 overflow-y-auto p-3 sm:p-4 space-y-3 text-xs">
          {/* SINGLE-ROW: Searchable Surah + من + إلى */}
          <div className="relative">
            <div className="flex items-center gap-1.5 w-full">
              {/* Searchable Surah Trigger */}
              <button
                type="button"
                disabled={generatingVideo}
                onClick={() => setSurahDropdownOpen((v) => !v)}
                className="flex-1 min-w-0 h-9 px-2.5 rounded-xl border font-bold flex items-center justify-between gap-1.5 cursor-pointer"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: surahDropdownOpen
                    ? theme.goldAccent
                    : theme.surfaceBorder,
                  color: theme.uiText,
                }}
              >
                <span className="inline-flex items-center gap-1.5 min-w-0">
                  <Search
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: theme.accent }}
                  />
                  <span className="truncate">
                    سورة {surahInfo.nameArabic}
                  </span>
                </span>
                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
              </button>

              {/* From Ayah */}
              <div
                className="h-9 px-2 rounded-xl border flex items-center gap-1 shrink-0"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                }}
              >
                <span
                  className="text-[11px] font-bold"
                  style={{ color: theme.mutedText }}
                >
                  من
                </span>
                <input
                  type="number"
                  min={1}
                  max={surahInfo.versesCount}
                  disabled={generatingVideo}
                  value={fromVerse}
                  onChange={(e) =>
                    setFromVerse(Math.max(1, Number(e.target.value)))
                  }
                  className="w-11 text-center font-bold tabular-nums bg-transparent outline-none"
                />
              </div>

              {/* To Ayah */}
              <div
                className="h-9 px-2 rounded-xl border flex items-center gap-1 shrink-0"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.surfaceBorder,
                }}
              >
                <span
                  className="text-[11px] font-bold"
                  style={{ color: theme.mutedText }}
                >
                  إلى
                </span>
                <input
                  type="number"
                  min={fromVerse}
                  max={Math.min(surahInfo.versesCount, fromVerse + 7)}
                  disabled={generatingVideo}
                  value={toVerse}
                  onChange={(e) =>
                    setToVerse(Math.max(fromVerse, Number(e.target.value)))
                  }
                  className="w-11 text-center font-bold tabular-nums bg-transparent outline-none"
                />
              </div>
            </div>

            {/* Searchable Surah Popover List */}
            {surahDropdownOpen && (
              <div
                className="mt-1.5 rounded-xl border-2 shadow-xl overflow-hidden"
                style={{
                  backgroundColor: theme.pageBg,
                  borderColor: theme.goldAccent,
                }}
              >
                <div
                  className="p-2 border-b flex items-center gap-2"
                  style={{ borderColor: theme.surfaceBorder }}
                >
                  <Search
                    className="w-3.5 h-3.5 shrink-0"
                    style={{ color: theme.accent }}
                  />
                  <input
                    type="text"
                    value={surahQuery}
                    onChange={(e) => setSurahQuery(e.target.value)}
                    placeholder="ابحث عن السورة بالاسم أو الرقم..."
                    autoFocus
                    className="flex-1 bg-transparent outline-none text-xs font-medium"
                  />
                  {surahQuery && (
                    <button
                      type="button"
                      onClick={() => setSurahQuery('')}
                      className="cursor-pointer opacity-70"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
                <div className="max-h-44 overflow-y-auto divide-y" style={{ borderColor: theme.surfaceBorder }}>
                  {filteredSurahs.map((s) => {
                    const active = s.id === surahId;
                    return (
                      <button
                        key={s.id}
                        type="button"
                        onClick={() => {
                          setSurahId(s.id);
                          setFromVerse(1);
                          setToVerse(Math.min(3, s.versesCount));
                          setSurahDropdownOpen(false);
                          setSurahQuery('');
                        }}
                        className="w-full px-3 py-2 text-right flex items-center justify-between cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? theme.ayahHighlight
                            : 'transparent',
                          color: active ? theme.accent : theme.uiText,
                        }}
                      >
                        <span className="font-bold">
                          {toArabicIndicDigits(s.id)}. سورة {s.nameArabic}
                        </span>
                        <span
                          className="text-[10px]"
                          style={{ color: theme.mutedText }}
                        >
                          {toArabicIndicDigits(s.versesCount)} آية
                        </span>
                      </button>
                    );
                  })}
                  {filteredSurahs.length === 0 && (
                    <div
                      className="p-3 text-center text-xs"
                      style={{ color: theme.mutedText }}
                    >
                      لا توجد سورة مطابقة
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Font Size Zoom + Aspect Ratio */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {/* Font Zoom */}
            <div
              className="p-2 rounded-xl border flex items-center gap-2"
              style={{
                backgroundColor: theme.pageBg,
                borderColor: theme.surfaceBorder,
              }}
            >
              <span
                className="font-bold text-[11px] shrink-0"
                style={{ color: theme.accent }}
              >
                حجم الخط
              </span>
              <button
                type="button"
                disabled={generatingVideo}
                onClick={() =>
                  setTextScale((s) =>
                    Math.max(0.6, Number((s - 0.1).toFixed(2))),
                  )
                }
                className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
                style={{ borderColor: theme.surfaceBorder }}
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={0.6}
                max={1.5}
                step={0.05}
                disabled={generatingVideo}
                value={textScale}
                onChange={(e) => setTextScale(Number(e.target.value))}
                className="flex-1 min-w-0 accent-[#3B5226] cursor-pointer"
              />
              <button
                type="button"
                disabled={generatingVideo}
                onClick={() =>
                  setTextScale((s) =>
                    Math.min(1.5, Number((s + 0.1).toFixed(2))),
                  )
                }
                className="w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer shrink-0"
                style={{ borderColor: theme.surfaceBorder }}
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Standard Ratios + Platform Labels */}
            <div className="grid grid-cols-5 gap-1">
              {STUDIO_PLATFORM_SIZES.map((sz) => {
                const active = aspect === sz.id;
                return (
                  <button
                    key={sz.id}
                    type="button"
                    disabled={generatingVideo}
                    onClick={() => setAspect(sz.id)}
                    title={`${sz.ratioLabel} - ${sz.platformAr}`}
                    className="h-full min-h-[40px] px-1 py-1 rounded-xl border flex flex-col items-center justify-center leading-tight cursor-pointer"
                    style={{
                      backgroundColor: active ? theme.accent : theme.pageBg,
                      color: active ? theme.pageBg : theme.uiText,
                      borderColor: active ? theme.accent : theme.surfaceBorder,
                    }}
                  >
                    <span className="font-bold text-[11px] sm:text-xs">
                      {sz.ratioLabel}
                    </span>
                    <span
                      className="text-[9px] font-semibold truncate max-w-full"
                      style={{
                        opacity: active ? 0.92 : 0.72,
                      }}
                    >
                      {sz.platformAr}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* PHOTO GALLERY SECTION (Shown when Photo is selected at top) */}
          {studioKind === 'photo' && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setPhotoStyleKind('gallery')}
                    className="px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor:
                        photoStyleKind === 'gallery'
                          ? theme.accent
                          : theme.pageBg,
                      color:
                        photoStyleKind === 'gallery'
                          ? theme.pageBg
                          : theme.uiText,
                      borderColor:
                        photoStyleKind === 'gallery'
                          ? theme.accent
                          : theme.surfaceBorder,
                    }}
                  >
                    <ImageIcon className="w-3.5 h-3.5" />
                    <span>صور</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setPhotoStyleKind('classic')}
                    className="px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                    style={{
                      backgroundColor:
                        photoStyleKind === 'classic'
                          ? theme.accent
                          : theme.pageBg,
                      color:
                        photoStyleKind === 'classic'
                          ? theme.pageBg
                          : theme.uiText,
                      borderColor:
                        photoStyleKind === 'classic'
                          ? theme.accent
                          : theme.surfaceBorder,
                    }}
                  >
                    <Palette className="w-3.5 h-3.5" />
                    <span>ألوان المصحف</span>
                  </button>
                </div>

                <label
                  className="px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: customPhotoUrl
                      ? theme.goldAccent
                      : theme.surfaceBorder,
                    color: theme.accent,
                  }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>تحميل من الجهاز</span>
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleUploadCustomPhoto}
                    className="hidden"
                  />
                </label>
              </div>

              {photoStyleKind === 'gallery' ? (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {STUDIO_PHOTO_BACKGROUNDS.map((photo) => {
                    const active =
                      !customPhotoUrl && selectedPhotoId === photo.id;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        onClick={() => {
                          if (customPhotoUrl) {
                            URL.revokeObjectURL(customPhotoUrl);
                            setCustomPhotoUrl(null);
                          }
                          setSelectedPhotoId(photo.id);
                        }}
                        className="group relative h-16 sm:h-20 rounded-xl border-2 overflow-hidden text-right cursor-pointer transition-transform hover:scale-[1.02]"
                        style={{
                          background: `linear-gradient(135deg, ${photo.fallbackGrad[0]}, ${photo.fallbackGrad[1]})`,
                          borderColor: active
                            ? theme.goldAccent
                            : theme.surfaceBorder,
                          boxShadow: active
                            ? `0 0 0 2px ${theme.accent}`
                            : 'none',
                        }}
                      >
                        {!brokenThumbs[photo.id] && (
                          <img
                            src={photo.imageUrl}
                            alt={photo.nameAr}
                            loading="lazy"
                            crossOrigin="anonymous"
                            onError={() =>
                              setBrokenThumbs((prev) => ({
                                ...prev,
                                [photo.id]: true,
                              }))
                            }
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                        <span className="relative z-10 h-full w-full p-1.5 flex items-end text-[10px] font-bold text-white leading-tight line-clamp-2">
                          {photo.nameAr}
                        </span>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-2">
                  {classicPalettes.map((p) => {
                    const active = paletteId === p.id;
                    return (
                      <button
                        key={p.id}
                        type="button"
                        onClick={() => setPaletteId(p.id)}
                        className="px-3 py-2.5 rounded-xl border font-bold text-[11px] flex items-center gap-2 cursor-pointer"
                        style={{
                          backgroundColor: active
                            ? theme.ayahHighlight
                            : theme.pageBg,
                          borderColor: active
                            ? theme.accent
                            : theme.surfaceBorder,
                        }}
                      >
                        <span
                          className="w-5 h-5 rounded-full border shrink-0"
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
              )}
            </div>
          )}

          {/* VIDEO GALLERY SECTION (Shown when Video is selected at top) */}
          {studioKind === 'video' && (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <select
                  value={studioReciterId}
                  disabled={generatingVideo}
                  onChange={(e) => setStudioReciterId(e.target.value)}
                  className="flex-1 min-w-[160px] h-8 px-2.5 rounded-xl border font-bold text-[11px]"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: theme.surfaceBorder,
                    color: theme.uiText,
                  }}
                >
                  {RECITERS.map((r) => (
                    <option key={r.id} value={r.id}>
                      القارئ: {r.nameAr}
                    </option>
                  ))}
                </select>

                <label
                  className="h-8 px-2.5 rounded-xl border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer shrink-0"
                  style={{
                    backgroundColor: theme.pageBg,
                    borderColor: customVideoUrl
                      ? theme.goldAccent
                      : theme.surfaceBorder,
                    color: theme.accent,
                  }}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>فيديو من الجهاز</span>
                  <input
                    type="file"
                    accept="video/*"
                    disabled={generatingVideo}
                    onChange={handleUploadCustomVideo}
                    className="hidden"
                  />
                </label>
              </div>

              {/* Video Background Type Switcher: مشاهد حية | صور متحركة */}
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={generatingVideo}
                  onClick={() => {
                    if (customVideoUrl) {
                      URL.revokeObjectURL(customVideoUrl);
                      setCustomVideoUrl(null);
                    }
                    setVideoBgKind('scenes');
                  }}
                  className="px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor:
                      !customVideoUrl && videoBgKind === 'scenes'
                        ? theme.accent
                        : theme.pageBg,
                    color:
                      !customVideoUrl && videoBgKind === 'scenes'
                        ? theme.pageBg
                        : theme.uiText,
                    borderColor:
                      !customVideoUrl && videoBgKind === 'scenes'
                        ? theme.accent
                        : theme.surfaceBorder,
                  }}
                >
                  <Video className="w-3.5 h-3.5" />
                  <span>مشاهد حية</span>
                </button>
                <button
                  type="button"
                  disabled={generatingVideo}
                  onClick={() => {
                    if (customVideoUrl) {
                      URL.revokeObjectURL(customVideoUrl);
                      setCustomVideoUrl(null);
                    }
                    setVideoBgKind('animated-photo');
                  }}
                  className="px-2.5 py-1 rounded-lg border font-bold text-[11px] inline-flex items-center gap-1 cursor-pointer"
                  style={{
                    backgroundColor:
                      !customVideoUrl && videoBgKind === 'animated-photo'
                        ? theme.accent
                        : theme.pageBg,
                    color:
                      !customVideoUrl && videoBgKind === 'animated-photo'
                        ? theme.pageBg
                        : theme.uiText,
                    borderColor:
                      !customVideoUrl && videoBgKind === 'animated-photo'
                        ? theme.accent
                        : theme.surfaceBorder,
                  }}
                >
                  <ImageIcon className="w-3.5 h-3.5" />
                  <span>صور متحركة</span>
                </button>
              </div>

              {videoBgKind === 'scenes' ? (
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {STUDIO_VIDEO_SCENES.map((scene) => {
                    const active =
                      !customVideoUrl && selectedVideoId === scene.id;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        disabled={generatingVideo}
                        onClick={() => {
                          if (customVideoUrl) {
                            URL.revokeObjectURL(customVideoUrl);
                            setCustomVideoUrl(null);
                          }
                          setSelectedVideoId(scene.id);
                        }}
                        className="group relative h-16 sm:h-20 rounded-xl border-2 overflow-hidden text-right cursor-pointer transition-transform hover:scale-[1.02]"
                        style={{
                          background: `linear-gradient(160deg, ${scene.grad[0]}, ${scene.grad[1]} 55%, ${scene.grad[2]})`,
                          borderColor: active
                            ? theme.goldAccent
                            : theme.surfaceBorder,
                          boxShadow: active
                            ? `0 0 0 2px ${theme.accent}`
                            : 'none',
                        }}
                      >
                        <div
                          className="absolute -top-4 -left-4 w-16 h-16 rounded-full opacity-35 blur-md"
                          style={{ backgroundColor: scene.particleColor }}
                        />
                        <div
                          className="absolute bottom-0 inset-x-0 h-5 opacity-45"
                          style={{ backgroundColor: scene.accentColor }}
                        />
                        <div className="relative z-10 h-full w-full p-2 flex flex-col justify-between text-right">
                          <span
                            className="self-start px-1.5 py-0.5 rounded text-[9px] font-bold"
                            style={{
                              backgroundColor: 'rgba(0,0,0,0.42)',
                              color: scene.goldColor,
                            }}
                          >
                            {scene.categoryAr}
                          </span>
                          <span className="text-[11px] font-bold text-white leading-tight truncate drop-shadow">
                            {scene.nameAr}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              ) : (
                <div className="grid grid-cols-3 sm:grid-cols-4 gap-2">
                  {STUDIO_PHOTO_BACKGROUNDS.map((photo) => {
                    const active =
                      !customVideoUrl && selectedPhotoId === photo.id;
                    return (
                      <button
                        key={photo.id}
                        type="button"
                        disabled={generatingVideo}
                        onClick={() => {
                          if (customVideoUrl) {
                            URL.revokeObjectURL(customVideoUrl);
                            setCustomVideoUrl(null);
                          }
                          if (customPhotoUrl) {
                            URL.revokeObjectURL(customPhotoUrl);
                            setCustomPhotoUrl(null);
                          }
                          setSelectedPhotoId(photo.id);
                        }}
                        className="group relative h-16 sm:h-20 rounded-xl border-2 overflow-hidden text-right cursor-pointer transition-transform hover:scale-[1.02]"
                        style={{
                          background: `linear-gradient(135deg, ${photo.fallbackGrad[0]}, ${photo.fallbackGrad[1]})`,
                          borderColor: active
                            ? theme.goldAccent
                            : theme.surfaceBorder,
                          boxShadow: active
                            ? `0 0 0 2px ${theme.accent}`
                            : 'none',
                        }}
                      >
                        {!brokenThumbs[photo.id] && (
                          <img
                            src={photo.imageUrl}
                            alt={photo.nameAr}
                            loading="lazy"
                            crossOrigin="anonymous"
                            onError={() =>
                              setBrokenThumbs((prev) => ({
                                ...prev,
                                [photo.id]: true,
                              }))
                            }
                            className="absolute inset-0 w-full h-full object-cover"
                          />
                        )}
                        <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/20 to-transparent" />
                        <span className="relative z-10 h-full w-full p-1.5 flex items-end text-[10px] font-bold text-white leading-tight line-clamp-2">
                          {photo.nameAr}
                        </span>
                      </button>
                    );
                  })}
                </div>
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
            </div>
          )}
        </div>

        {/* STICKY BOTTOM EXPORT BAR */}
        <div
          className="px-3 py-2.5 border-t shrink-0 space-y-2"
          style={{
            borderColor: theme.surfaceBorder,
            backgroundColor: theme.pageBg,
          }}
        >
          {studioKind === 'video' && videoUrl && (
            <div
              className="p-2 rounded-xl border flex items-center justify-between gap-2 text-xs"
              style={{
                backgroundColor: theme.surfaceBg,
                borderColor: theme.goldAccent,
              }}
            >
              <video
                src={videoUrl}
                controls
                className="w-20 h-14 rounded-lg bg-black object-cover shrink-0"
              />
              <span className="font-bold truncate" style={{ color: theme.accent }}>
                تم إنشاء وتحميل الفيديو ({videoExt.toUpperCase()})
              </span>
              <a
                href={videoUrl}
                download={`zahid-studio-${surahId}-${fromVerse}-${toVerse}.${videoExt}`}
                className="px-3 py-1.5 rounded-lg font-bold inline-flex items-center gap-1 shrink-0"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.pageBg,
                }}
              >
                <Download className="w-3.5 h-3.5" />
                <span>تنزيل مرة أخرى</span>
              </a>
            </div>
          )}
          {studioKind === 'photo' ? (
            <div className="grid grid-cols-2 gap-2 text-xs">
              <button
                type="button"
                disabled={loadingVerses}
                onClick={handleDownloadImage}
                className="py-2.5 px-3 rounded-xl font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50 shadow-sm"
                style={{
                  backgroundColor: theme.accent,
                  color: theme.pageBg,
                }}
              >
                <Download className="w-4 h-4" />
                <span>حفظ الصورة</span>
              </button>
              <button
                type="button"
                disabled={loadingVerses}
                onClick={handleShareImage}
                className="py-2.5 px-3 rounded-xl border font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{
                  backgroundColor: theme.surfaceBg,
                  borderColor: theme.goldAccent,
                  color: theme.accent,
                }}
              >
                <Share2 className="w-4 h-4" />
                <span>مشاركة</span>
              </button>
            </div>
          ) : !generatingVideo ? (
            <button
              type="button"
              disabled={loadingVerses || verses.length === 0}
              onClick={handleGenerateVideo}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 shadow-md"
              style={{
                backgroundColor: theme.accent,
                color: theme.pageBg,
              }}
            >
              <Film className="w-4 h-4" />
              <span>تحميل الفيديو بصوت القارئ</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={stopRecordingEarly}
              className="w-full py-2.5 px-4 rounded-xl font-bold text-xs sm:text-sm inline-flex items-center justify-center gap-2 cursor-pointer border-2"
              style={{
                backgroundColor: '#7F1D1D',
                borderColor: theme.goldAccent,
                color: '#FEF2F2',
              }}
            >
              <Square className="w-4 h-4 fill-current" />
              <span>إيقاف التجهيز ({videoProgressText})</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
