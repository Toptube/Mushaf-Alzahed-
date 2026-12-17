import React, { useEffect, useRef, useState } from 'react';
import {
  Check,
  Download,
  HardDrive,
  Palette,
  Smartphone,
  Trash2,
  Volume2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { JUZ_LIST, SURAHS, toArabicIndicDigits } from '../data/quranFallback';
import { MUSHAF_THEMES, RECITERS } from '../data/themes';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import {
  clearOfflineCache,
  getOfflineStats,
  OfflineStats,
} from '../services/offlineStorage';
import {
  downloadPagesBatch,
  OfflineBatchProgress,
} from '../services/quranApi';
import {
  AudioQualityMode,
  DownloadScope,
  MushafTheme,
  OfflineConfig,
  OfflineMode,
  ThemeId,
} from '../types/mushaf';

interface OfflineManagerSectionProps {
  theme: MushafTheme;
  currentPage: number;
  offlineConfig: OfflineConfig;
  onUpdateOfflineConfig: (next: OfflineConfig) => void;
  onOpenHifzKhatmah: () => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} ك.ب`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} م.ب`;
}

export const OfflineManagerSection: React.FC<OfflineManagerSectionProps> = ({
  theme,
  currentPage,
  offlineConfig,
  onUpdateOfflineConfig,
  onOpenHifzKhatmah,
}) => {
  const isOnline = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  const [stats, setStats] = useState<OfflineStats>({
    pagesCount: 0,
    audioCount: 0,
    tafsirCount: 0,
    pageBytes: 0,
    audioBytes: 0,
    totalBytes: 0,
    downloadedPageNumbers: [],
  });
  const [selectedJuz, setSelectedJuz] = useState<number>(30);
  const [downloading, setDownloading] = useState(false);
  const [progress, setProgress] = useState<OfflineBatchProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const refreshStats = () => {
    getOfflineStats().then(setStats).catch(() => {});
  };

  useEffect(() => {
    refreshStats();
  }, []);

  const updateCfg = (partial: Partial<OfflineConfig>) => {
    const next = { ...offlineConfig, ...partial };
    onUpdateOfflineConfig(next);
  };

  const toggleThemeEnabled = (id: ThemeId) => {
    const exists = offlineConfig.enabledThemeIds.includes(id);
    if (exists && offlineConfig.enabledThemeIds.length <= 1) return;
    const next = exists
      ? offlineConfig.enabledThemeIds.filter((t) => t !== id)
      : [...offlineConfig.enabledThemeIds, id];
    updateCfg({ enabledThemeIds: next });
  };

  const startDownloadRange = async (pageNumbers: number[], title: string) => {
    if (downloading) return;
    setStatusMessage(null);
    const controller = new AbortController();
    abortRef.current = controller;
    setDownloading(true);
    try {
      const result = await downloadPagesBatch(
        pageNumbers,
        {
          scope: offlineConfig.downloadScope,
          reciterId: offlineConfig.selectedReciterId,
          audioQuality: offlineConfig.audioQuality,
        },
        (p) => setProgress(p),
        controller.signal,
      );
      refreshStats();
      setStatusMessage(
        result.cancelled
          ? 'تم إيقاف التحميل، وحُفظ ما تم تنزيله.'
          : `تم حفظ ${title} بنجاح للعمل دون إنترنت.`,
      );
    } catch {
      setStatusMessage('تعذر إكمال التحميل؛ تأكد من الاتصال بالشبكة.');
    } finally {
      setDownloading(false);
      abortRef.current = null;
    }
  };

  const handleDownloadCurrentSurah = () => {
    const surah =
      SURAHS.find((s) => currentPage >= s.startPage && currentPage <= s.endPage) ||
      SURAHS[0];
    const pages: number[] = [];
    for (let p = surah.startPage; p <= surah.endPage; p++) pages.push(p);
    startDownloadRange(pages, `سورة ${surah.nameArabic}`);
  };

  const handleDownloadJuz = (juzNum: number) => {
    const idx = JUZ_LIST.findIndex((j) => j.juzNumber === juzNum);
    if (idx < 0) return;
    const start = JUZ_LIST[idx].startPage;
    const end =
      idx + 1 < JUZ_LIST.length ? JUZ_LIST[idx + 1].startPage - 1 : 604;
    const pages: number[] = [];
    for (let p = start; p <= Math.max(start, end); p++) pages.push(p);
    startDownloadRange(pages, JUZ_LIST[idx].nameAr);
  };

  const handleDownloadFullText = () => {
    const pages = Array.from({ length: 604 }, (_, i) => i + 1);
    startDownloadRange(pages, 'المصحف الشريف كاملاً');
  };

  const maxBytes = offlineConfig.maxStorageMb * 1024 * 1024;
  const usedPct = Math.min(100, Math.round((stats.totalBytes / maxBytes) * 100));

  return (
    <div className="space-y-4">
      {/* PWA Install + Online/Offline Status */}
      <section
        className="p-3 rounded-xl border space-y-2.5"
        style={{ backgroundColor: theme.pageBg, borderColor: theme.surfaceBorder }}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold flex items-center gap-1.5" style={{ color: theme.accent }}>
            {isOnline ? <Wifi className="w-3.5 h-3.5" /> : <WifiOff className="w-3.5 h-3.5" />}
            <span>{isOnline ? 'متصل بالإنترنت' : 'وضع عدم الاتصال (أوفلاين)'}</span>
          </span>
          <button
            type="button"
            onClick={onOpenHifzKhatmah}
            className="px-2.5 py-1 rounded-lg border text-[11px] font-bold cursor-pointer"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.goldAccent,
              color: theme.accent,
            }}
          >
            التحفيظ والختمة
          </button>
        </div>

        {!isInstalled && (isInstallable || isIOS) && (
          <button
            type="button"
            onClick={() => {
              if (isInstallable) install();
              else if (isIOS) setShowIOSGuide((s) => !s);
            }}
            className="w-full py-2 rounded-xl text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
            style={{ backgroundColor: theme.accent, color: theme.pageBg }}
          >
            <Smartphone className="w-4 h-4" />
            <span>تثبيت مصحف الزاهد كتطبيق أوفلاين</span>
          </button>
        )}

        {showIOSGuide && (
          <div
            className="p-2.5 rounded-lg border text-[11px] leading-5"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.goldAccent }}
          >
            لتثبيت التطبيق على الآيفون: اضغط زر <strong>المشاركة</strong> في سفاري ثم اختر{' '}
            <strong>إضافة إلى الشاشة الرئيسية</strong>.
          </div>
        )}
      </section>

      {/* Simple Storage Mode Switch (Online-only vs Auto-Save Played vs Offline) */}
      <section>
        <h3
          className="text-xs font-bold mb-2 flex items-center gap-1.5"
          style={{ color: theme.accent }}
        >
          <HardDrive className="w-3.5 h-3.5" />
          <span>نظام حفظ الصفحات والصوتيات</span>
        </h3>
        <div className="space-y-1.5">
          {(
            [
              {
                id: 'online-only',
                title: 'أونلاين فقط (توفير المساحة)',
                desc: 'لا يحفظ أي صفحة أو صوت بالهاتف؛ مثالي للمساحات الصغيرة',
              },
              {
                id: 'auto-played',
                title: 'حفظ تلقائي لكل ما يُقرأ ويُسمع',
                desc: 'أي صفحة تتصفحها أو آية تستمع لها تُحفظ تلقائياً للعمل أوفلاين',
              },
              {
                id: 'full-offline',
                title: 'الوضع الكامل أوفلاين',
                desc: 'تخزين وحفظ دائم ضمن الحد الأقصى للمساحة أدناه',
              },
            ] as { id: OfflineMode; title: string; desc: string }[]
          ).map((m) => {
            const active = offlineConfig.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => updateCfg({ mode: m.id })}
                className="w-full text-right p-2.5 rounded-xl border transition-colors cursor-pointer flex items-center justify-between gap-2"
                style={{
                  backgroundColor: active ? theme.ayahHighlight : theme.pageBg,
                  borderColor: active ? theme.accent : theme.surfaceBorder,
                }}
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold">{m.title}</div>
                  <div className="text-[10px] mt-0.5" style={{ color: theme.mutedText }}>
                    {m.desc}
                  </div>
                </div>
                {active && (
                  <Check className="w-4 h-4 shrink-0" style={{ color: theme.accent }} />
                )}
              </button>
            );
          })}
        </div>
      </section>

      {/* Storage Quota + Live Usage */}
      <section
        className="p-3 rounded-xl border space-y-2.5"
        style={{ backgroundColor: theme.pageBg, borderColor: theme.surfaceBorder }}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold">تحديد أقصى مساحة للتخزين</span>
          <span className="font-bold tabular-nums" style={{ color: theme.accent }}>
            {formatBytes(stats.totalBytes)} / {toArabicIndicDigits(offlineConfig.maxStorageMb)} م.ب
          </span>
        </div>

        <div
          className="w-full h-2 rounded-full overflow-hidden"
          style={{ backgroundColor: theme.surfaceBorder }}
        >
          <div
            className="h-full rounded-full transition-all"
            style={{ width: `${usedPct}%`, backgroundColor: theme.accent }}
          />
        </div>

        <div className="flex items-center justify-between text-[10px] tabular-nums" style={{ color: theme.mutedText }}>
          <span>الصفحات المحفوظة: {toArabicIndicDigits(stats.pagesCount)} / ٦٠٤</span>
          <span>المقاطع الصوتية: {toArabicIndicDigits(stats.audioCount)}</span>
        </div>

        <div className="grid grid-cols-5 gap-1">
          {[50, 150, 350, 750, 1500].map((mb) => {
            const active = offlineConfig.maxStorageMb === mb;
            return (
              <button
                key={mb}
                type="button"
                onClick={() => updateCfg({ maxStorageMb: mb })}
                className="py-1 rounded-lg border text-[10px] font-bold tabular-nums cursor-pointer"
                style={{
                  backgroundColor: active ? theme.accent : theme.surfaceBg,
                  color: active ? theme.pageBg : theme.uiText,
                  borderColor: active ? theme.accent : theme.surfaceBorder,
                }}
              >
                {mb >= 1000 ? '1.5 ج' : `${mb} م`}
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-2 gap-1.5 pt-1">
          <button
            type="button"
            onClick={async () => {
              await clearOfflineCache('audio');
              refreshStats();
              setStatusMessage('تم مسح الصوتيات المحفوظة.');
            }}
            className="py-1.5 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            style={{ borderColor: theme.surfaceBorder, color: theme.mutedText }}
          >
            <Trash2 className="w-3 h-3" />
            <span>مسح الصوتيات</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await clearOfflineCache('all');
              refreshStats();
              setStatusMessage('تم مسح جميع الملفات المحفوظة.');
            }}
            className="py-1.5 px-2 rounded-lg border text-[11px] font-bold inline-flex items-center justify-center gap-1 cursor-pointer"
            style={{ borderColor: theme.surfaceBorder, color: theme.secondaryAccent }}
          >
            <Trash2 className="w-3 h-3" />
            <span>تفريغ المساحة</span>
          </button>
        </div>
      </section>

      {/* Download Options (Scope, Compressed Audio, Reciter, Batch Targets) */}
      <section
        className="p-3 rounded-xl border space-y-2.5"
        style={{ backgroundColor: theme.pageBg, borderColor: theme.surfaceBorder }}
      >
        <div className="text-xs font-bold flex items-center gap-1.5" style={{ color: theme.accent }}>
          <Download className="w-3.5 h-3.5" />
          <span>تنزيل السور والأجزاء للعمل أوفلاين</span>
        </div>

        {/* Scope: Pages Only vs Pages + Audio */}
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              { id: 'pages-only', label: 'الصفحات فقط (خفيف)' },
              { id: 'pages-and-audio', label: 'الصفحات + الصوت' },
            ] as { id: DownloadScope; label: string }[]
          ).map((sc) => {
            const active = offlineConfig.downloadScope === sc.id;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => updateCfg({ downloadScope: sc.id })}
                className="py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer"
                style={{
                  backgroundColor: active ? theme.accent : theme.surfaceBg,
                  color: active ? theme.pageBg : theme.uiText,
                  borderColor: active ? theme.accent : theme.surfaceBorder,
                }}
              >
                {sc.label}
              </button>
            );
          })}
        </div>

        {/* Compressed vs Standard Audio Quality */}
        <div>
          <div className="text-[11px] font-semibold mb-1 flex items-center gap-1">
            <Volume2 className="w-3 h-3" style={{ color: theme.accent }} />
            <span>جودة وضغط الصوت:</span>
          </div>
          <div className="grid grid-cols-2 gap-1.5">
            {(
              [
                { id: 'compact', label: 'مضغوط (٦٤ ك/ث · توفير ٦٠٪)' },
                { id: 'standard', label: 'قياسي (١٢٨ ك/ث)' },
              ] as { id: AudioQualityMode; label: string }[]
            ).map((q) => {
              const active = offlineConfig.audioQuality === q.id;
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => updateCfg({ audioQuality: q.id })}
                  className="py-1.5 px-2 rounded-lg border text-[10px] font-bold cursor-pointer"
                  style={{
                    backgroundColor: active ? theme.accent : theme.surfaceBg,
                    color: active ? theme.pageBg : theme.uiText,
                    borderColor: active ? theme.accent : theme.surfaceBorder,
                  }}
                >
                  {q.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Reciter Picker for Offline Downloads */}
        {offlineConfig.downloadScope === 'pages-and-audio' && (
          <select
            value={offlineConfig.selectedReciterId}
            onChange={(e) => updateCfg({ selectedReciterId: e.target.value })}
            className="w-full px-2.5 py-1.5 rounded-lg border text-xs font-bold"
            style={{
              backgroundColor: theme.surfaceBg,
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
        )}

        {/* Batch Buttons */}
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadCurrentSurah}
            className="py-2 px-2 rounded-xl border text-[11px] font-bold cursor-pointer disabled:opacity-50"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.accent,
              color: theme.accent,
            }}
          >
            تحميل السورة الحالية
          </button>
          <button
            type="button"
            disabled={downloading}
            onClick={handleDownloadFullText}
            className="py-2 px-2 rounded-xl text-[11px] font-bold cursor-pointer disabled:opacity-50"
            style={{ backgroundColor: theme.accent, color: theme.pageBg }}
          >
            تحميل المصحف كاملاً
          </button>
        </div>

        {/* Download Specific Juz */}
        <div className="flex items-center gap-1.5">
          <select
            value={selectedJuz}
            onChange={(e) => setSelectedJuz(Number(e.target.value))}
            className="flex-1 px-2.5 py-1.5 rounded-lg border text-xs font-bold"
            style={{
              backgroundColor: theme.surfaceBg,
              borderColor: theme.surfaceBorder,
              color: theme.uiText,
            }}
          >
            {JUZ_LIST.map((j) => (
              <option key={j.juzNumber} value={j.juzNumber}>
                {j.nameAr}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={downloading}
            onClick={() => handleDownloadJuz(selectedJuz)}
            className="px-3 py-1.5 rounded-lg text-xs font-bold cursor-pointer disabled:opacity-50 shrink-0"
            style={{ backgroundColor: theme.accent, color: theme.pageBg }}
          >
            تحميل الجزء
          </button>
        </div>

        {/* Progress Bar */}
        {downloading && progress && (
          <div
            className="p-2.5 rounded-lg border space-y-1.5 text-[11px]"
            style={{ backgroundColor: theme.surfaceBg, borderColor: theme.goldAccent }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="truncate font-bold">{progress.currentLabel}</span>
              <button
                type="button"
                onClick={() => abortRef.current?.abort()}
                className="p-0.5 rounded border cursor-pointer shrink-0"
                title="إيقاف مؤقت"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
            <div
              className="w-full h-1.5 rounded-full overflow-hidden"
              style={{ backgroundColor: theme.surfaceBorder }}
            >
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.round(
                    (progress.completedPages / Math.max(1, progress.totalPages)) * 100,
                  )}%`,
                  backgroundColor: theme.accent,
                }}
              />
            </div>
          </div>
        )}

        {statusMessage && (
          <div className="text-[11px] font-bold" style={{ color: theme.accent }}>
            {statusMessage}
          </div>
        )}
      </section>

      {/* Theme Selection / Pinning Count */}
      <section
        className="p-3 rounded-xl border space-y-2"
        style={{ backgroundColor: theme.pageBg, borderColor: theme.surfaceBorder }}
      >
        <div className="flex items-center justify-between text-xs">
          <span className="font-bold flex items-center gap-1.5" style={{ color: theme.accent }}>
            <Palette className="w-3.5 h-3.5" />
            <span>
              السمات المختارة ({toArabicIndicDigits(offlineConfig.enabledThemeIds.length)} /{' '}
              {toArabicIndicDigits(Object.keys(MUSHAF_THEMES).length)})
            </span>
          </span>
          <button
            type="button"
            onClick={() =>
              updateCfg({ enabledThemeIds: Object.keys(MUSHAF_THEMES) as ThemeId[] })
            }
            className="text-[10px] font-bold underline cursor-pointer"
            style={{ color: theme.mutedText }}
          >
            تفعيل الكل
          </button>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {Object.values(MUSHAF_THEMES).map((t) => {
            const enabled = offlineConfig.enabledThemeIds.includes(t.id);
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => toggleThemeEnabled(t.id)}
                className="px-2 py-1 rounded-lg border text-[10px] font-bold inline-flex items-center gap-1 cursor-pointer"
                style={{
                  backgroundColor: enabled ? theme.ayahHighlight : theme.surfaceBg,
                  borderColor: enabled ? theme.accent : theme.surfaceBorder,
                  color: enabled ? theme.uiText : theme.mutedText,
                }}
              >
                <span
                  className="w-2.5 h-2.5 rounded-full border shrink-0"
                  style={{ backgroundColor: t.bannerBg, borderColor: t.goldAccent }}
                />
                <span>{t.nameAr.split('(')[0].trim()}</span>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
};
