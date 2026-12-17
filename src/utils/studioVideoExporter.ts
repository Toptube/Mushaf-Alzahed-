import * as Mp4Muxer from 'mp4-muxer';
import * as WebMMuxer from 'webm-muxer';
import { toArabicIndicDigits } from '../data/quranFallback';
import { QuranVerse } from '../types/mushaf';

export interface DecodedVerseAudio {
  verse: QuranVerse;
  buffer: AudioBuffer;
}

export interface StudioVideoExportOptions {
  width: number;
  height: number;
  decodedBuffers: DecodedVerseAudio[];
  hasCustomVideo: boolean;
  canvas: HTMLCanvasElement;
  drawFrame: (activeIdx: number, progressPct: number, timeSec: number) => void;
  isCancelled: () => boolean;
  onProgress: (pct: number, text: string) => void;
  onFallbackRecorderCreated?: (recorder: MediaRecorder | null) => void;
}

export interface StudioVideoExportResult {
  blob: Blob;
  ext: 'mp4' | 'webm';
  durationSec: number;
}

interface TimelineSlot {
  idx: number;
  startOffset: number;
  endOffset: number;
}

const TARGET_SAMPLE_RATE = 48000;
const EXPORT_FPS = 24;

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => window.setTimeout(resolve, ms));
}

function getEvenExportDimensions(w: number, h: number): { encW: number; encH: number } {
  const maxDim = 1280;
  const scale = Math.min(1, maxDim / Math.max(w, h));
  let encW = Math.round(w * scale);
  let encH = Math.round(h * scale);
  encW = Math.max(320, encW - (encW % 2));
  encH = Math.max(320, encH - (encH % 2));
  return { encW, encH };
}

async function mergeAudioBuffersTo48kStereo(
  decodedBuffers: DecodedVerseAudio[],
): Promise<{
  mergedBuffer: AudioBuffer;
  timeline: TimelineSlot[];
  totalDuration: number;
}> {
  let cursor = 0;
  const timeline: TimelineSlot[] = decodedBuffers.map((item, idx) => {
    const startOffset = cursor;
    const endOffset = cursor + item.buffer.duration;
    cursor = endOffset;
    return { idx, startOffset, endOffset };
  });

  const totalDuration = Math.max(0.5, cursor);
  const totalSamples = Math.max(1, Math.ceil(totalDuration * TARGET_SAMPLE_RATE));

  const offlineCtx = new OfflineAudioContext(2, totalSamples, TARGET_SAMPLE_RATE);
  decodedBuffers.forEach((item, idx) => {
    const src = offlineCtx.createBufferSource();
    src.buffer = item.buffer;
    src.connect(offlineCtx.destination);
    src.start(timeline[idx].startOffset);
  });

  const mergedBuffer = await offlineCtx.startRendering();
  return { mergedBuffer, timeline, totalDuration };
}

interface SelectedWebCodecsPreset {
  container: 'mp4' | 'webm';
  videoCodec: string;
  muxerVideoCodec: 'avc' | 'V_VP9' | 'V_VP8';
  audioCodec: string;
  muxerAudioCodec: 'aac' | 'A_OPUS';
  mimeType: string;
}

async function selectSupportedWebCodecsPreset(
  encW: number,
  encH: number,
): Promise<SelectedWebCodecsPreset | null> {
  if (
    typeof VideoEncoder === 'undefined' ||
    typeof AudioEncoder === 'undefined' ||
    typeof VideoFrame === 'undefined' ||
    typeof AudioData === 'undefined'
  ) {
    return null;
  }

  const h264Candidates = [
    'avc1.420028',
    'avc1.4d0028',
    'avc1.42001f',
    'avc1.42E01E',
  ];

  // 1. Prefer MP4 (H.264 + AAC) — universal across phones, WhatsApp, Instagram, YouTube
  try {
    const aacSupport = await AudioEncoder.isConfigSupported({
      codec: 'mp4a.40.2',
      sampleRate: TARGET_SAMPLE_RATE,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    if (aacSupport.supported) {
      for (const vc of h264Candidates) {
        const vs = await VideoEncoder.isConfigSupported({
          codec: vc,
          width: encW,
          height: encH,
          bitrate: 2_600_000,
          framerate: EXPORT_FPS,
        });
        if (vs.supported) {
          return {
            container: 'mp4',
            videoCodec: vc,
            muxerVideoCodec: 'avc',
            audioCodec: 'mp4a.40.2',
            muxerAudioCodec: 'aac',
            mimeType: 'video/mp4',
          };
        }
      }
    }
  } catch {
    // try WebM below
  }

  // 2. Fallback to WebM (VP8 or VP9 + Opus) — guaranteed on Chromium Linux/Desktop
  try {
    const opusSupport = await AudioEncoder.isConfigSupported({
      codec: 'opus',
      sampleRate: TARGET_SAMPLE_RATE,
      numberOfChannels: 2,
      bitrate: 128_000,
    });
    if (opusSupport.supported) {
      for (const [vc, mc] of [
        ['vp8', 'V_VP8'],
        ['vp09.00.10.08', 'V_VP9'],
      ] as const) {
        const vs = await VideoEncoder.isConfigSupported({
          codec: vc,
          width: encW,
          height: encH,
          bitrate: 2_400_000,
          framerate: EXPORT_FPS,
        });
        if (vs.supported) {
          return {
            container: 'webm',
            videoCodec: vc,
            muxerVideoCodec: mc,
            audioCodec: 'opus',
            muxerAudioCodec: 'A_OPUS',
            mimeType: 'video/webm',
          };
        }
      }
    }
  } catch {
    // fall back to MediaRecorder
  }

  return null;
}

async function encodeWithWebCodecs(
  options: StudioVideoExportOptions,
  mergedBuffer: AudioBuffer,
  timeline: TimelineSlot[],
  totalDuration: number,
): Promise<StudioVideoExportResult | null> {
  const { encW, encH } = getEvenExportDimensions(options.width, options.height);
  const preset = await selectSupportedWebCodecsPreset(encW, encH);
  if (!preset) return null;

  const totalFrames = Math.max(1, Math.ceil(totalDuration * EXPORT_FPS));
  const exportCanvas = document.createElement('canvas');
  exportCanvas.width = encW;
  exportCanvas.height = encH;
  const exportCtx = exportCanvas.getContext('2d');
  if (!exportCtx) return null;

  let encoderError: Error | null = null;

  const mp4Target =
    preset.container === 'mp4' ? new Mp4Muxer.ArrayBufferTarget() : null;
  const mp4Muxer =
    preset.container === 'mp4' && mp4Target
      ? new Mp4Muxer.Muxer({
          target: mp4Target,
          video: {
            codec: 'avc',
            width: encW,
            height: encH,
            frameRate: EXPORT_FPS,
          },
          audio: {
            codec: 'aac',
            numberOfChannels: 2,
            sampleRate: TARGET_SAMPLE_RATE,
          },
          fastStart: 'in-memory',
        })
      : null;

  const webmTarget =
    preset.container === 'webm' ? new WebMMuxer.ArrayBufferTarget() : null;
  const webmMuxer =
    preset.container === 'webm' && webmTarget
      ? new WebMMuxer.Muxer({
          target: webmTarget,
          video: {
            codec: preset.muxerVideoCodec === 'V_VP9' ? 'V_VP9' : 'V_VP8',
            width: encW,
            height: encH,
            frameRate: EXPORT_FPS,
          },
          audio: {
            codec: 'A_OPUS',
            numberOfChannels: 2,
            sampleRate: TARGET_SAMPLE_RATE,
          },
        })
      : null;

  const videoEncoder = new VideoEncoder({
    output: (chunk, meta) => {
      if (mp4Muxer) mp4Muxer.addVideoChunk(chunk, meta);
      else if (webmMuxer) webmMuxer.addVideoChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error('VideoEncoder failed');
    },
  });

  const audioEncoder = new AudioEncoder({
    output: (chunk, meta) => {
      if (mp4Muxer) mp4Muxer.addAudioChunk(chunk, meta);
      else if (webmMuxer) webmMuxer.addAudioChunk(chunk, meta);
    },
    error: (err) => {
      encoderError = err instanceof Error ? err : new Error('AudioEncoder failed');
    },
  });

  videoEncoder.configure({
    codec: preset.videoCodec,
    width: encW,
    height: encH,
    bitrate: 2_600_000,
    framerate: EXPORT_FPS,
  });

  audioEncoder.configure({
    codec: preset.audioCodec,
    sampleRate: TARGET_SAMPLE_RATE,
    numberOfChannels: 2,
    bitrate: 128_000,
  });

  try {
    // 1. Encode full merged audio buffer cleanly in 4096-sample chunks
    const ch0 = mergedBuffer.getChannelData(0);
    const ch1 =
      mergedBuffer.numberOfChannels > 1
        ? mergedBuffer.getChannelData(1)
        : ch0;
    const chunkSamples = 4096;

    for (let offset = 0; offset < mergedBuffer.length; offset += chunkSamples) {
      if (options.isCancelled()) throw new Error('CANCELLED');
      if (encoderError) throw encoderError;

      const count = Math.min(chunkSamples, mergedBuffer.length - offset);
      const planar = new Float32Array(count * 2);
      planar.set(ch0.subarray(offset, offset + count), 0);
      planar.set(ch1.subarray(offset, offset + count), count);

      const audioData = new AudioData({
        format: 'f32-planar',
        sampleRate: TARGET_SAMPLE_RATE,
        numberOfChannels: 2,
        numberOfFrames: count,
        timestamp: Math.round((offset / TARGET_SAMPLE_RATE) * 1_000_000),
        data: planar,
      });

      audioEncoder.encode(audioData);
      audioData.close();

      while (audioEncoder.encodeQueueSize > 16) {
        await sleep(5);
      }
    }

    // 2. Render & encode every video frame with deterministic timestamps
    const frameDurationUs = Math.round(1_000_000 / EXPORT_FPS);

    for (let i = 0; i < totalFrames; i++) {
      if (options.isCancelled()) throw new Error('CANCELLED');
      if (encoderError) throw encoderError;

      const timeSec = Math.min(totalDuration, i / EXPORT_FPS);
      const pct = Math.min(1, timeSec / totalDuration);
      const slot =
        timeline.find(
          (t) => timeSec >= t.startOffset && timeSec < t.endOffset,
        ) || timeline[timeline.length - 1];

      options.drawFrame(slot?.idx ?? 0, pct, timeSec);
      exportCtx.clearRect(0, 0, encW, encH);
      exportCtx.drawImage(options.canvas, 0, 0, encW, encH);

      const frame = new VideoFrame(exportCanvas, {
        timestamp: Math.round((i / EXPORT_FPS) * 1_000_000),
        duration: frameDurationUs,
      });

      videoEncoder.encode(frame, { keyFrame: i % (EXPORT_FPS * 2) === 0 });
      frame.close();

      if (i % 4 === 0 || i === totalFrames - 1) {
        const displayPct = Math.min(99, Math.round(pct * 100));
        options.onProgress(
          displayPct,
          `${toArabicIndicDigits(displayPct)}٪`,
        );
        // Yield periodically so UI progress repaints smoothly
        await sleep(0);
      }

      while (videoEncoder.encodeQueueSize > 8) {
        if (options.isCancelled()) throw new Error('CANCELLED');
        await sleep(8);
      }
    }

    options.onProgress(99, 'جاري حفظ ملف الفيديو...');
    await Promise.all([videoEncoder.flush(), audioEncoder.flush()]);
    if (encoderError) throw encoderError;

    videoEncoder.close();
    audioEncoder.close();

    if (mp4Muxer && mp4Target) {
      mp4Muxer.finalize();
      return {
        blob: new Blob([mp4Target.buffer], { type: 'video/mp4' }),
        ext: 'mp4',
        durationSec: totalDuration,
      };
    }

    if (webmMuxer && webmTarget) {
      webmMuxer.finalize();
      return {
        blob: new Blob([webmTarget.buffer], { type: 'video/webm' }),
        ext: 'webm',
        durationSec: totalDuration,
      };
    }

    return null;
  } catch (err) {
    try {
      if (videoEncoder.state !== 'closed') videoEncoder.close();
    } catch {
      // ignore
    }
    try {
      if (audioEncoder.state !== 'closed') audioEncoder.close();
    } catch {
      // ignore
    }
    if (err instanceof Error && err.message === 'CANCELLED') {
      throw err;
    }
    return null;
  }
}

async function recordWithMediaRecorderFallback(
  options: StudioVideoExportOptions,
  mergedBuffer: AudioBuffer,
  timeline: TimelineSlot[],
  totalDuration: number,
): Promise<StudioVideoExportResult> {
  if (typeof MediaRecorder === 'undefined') {
    throw new Error('متصفحك لا يدعم تسجيل الفيديو؛ يمكنك حفظ الصورة.');
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext })
      .webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }

  const dest = audioCtx.createMediaStreamDestination();

  // Keepalive silent signal prevents browsers from ending the stream early
  const osc = audioCtx.createOscillator();
  const silentGain = audioCtx.createGain();
  silentGain.gain.value = 0.00001;
  osc.connect(silentGain);
  silentGain.connect(dest);
  osc.start();

  options.drawFrame(0, 0, 0);
  const canvasStream = options.canvas.captureStream(EXPORT_FPS);
  const combined = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...dest.stream.getAudioTracks(),
  ]);

  // Prefer VP8/VP9 WebM over Chromium's buggy MediaRecorder MP4 muxer
  const mimeCandidates = [
    'video/webm;codecs=vp8,opus',
    'video/webm;codecs=vp9,opus',
    'video/webm',
    'video/mp4;codecs=avc1,mp4a.40.2',
  ];
  const chosenMime =
    mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  const ext: 'mp4' | 'webm' = chosenMime.includes('mp4') ? 'mp4' : 'webm';

  const recorder = chosenMime
    ? new MediaRecorder(combined, {
        mimeType: chosenMime,
        videoBitsPerSecond: 3_000_000,
      })
    : new MediaRecorder(combined);
  options.onFallbackRecorderCreated?.(recorder);

  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (ev) => {
    if (ev.data.size > 0) chunks.push(ev.data);
  };

  const stoppedPromise = new Promise<void>((resolve) => {
    recorder.onstop = () => resolve();
  });

  // Start WITHOUT timeslice so container header & timestamps remain unbroken
  recorder.start();

  const src = audioCtx.createBufferSource();
  src.buffer = mergedBuffer;
  src.connect(dest);
  const startAudioTime = audioCtx.currentTime + 0.08;
  src.start(startAudioTime);

  try {
    await new Promise<void>((resolve) => {
      const renderLoop = () => {
        if (options.isCancelled()) {
          resolve();
          return;
        }
        const elapsed = audioCtx.currentTime - startAudioTime;
        if (elapsed >= totalDuration + 0.2) {
          options.drawFrame(timeline.length - 1, 1, totalDuration);
          resolve();
          return;
        }
        const clamped = Math.max(0, elapsed);
        const pct = Math.min(1, clamped / totalDuration);
        const activeSlot =
          timeline.find(
            (t) => clamped >= t.startOffset && clamped < t.endOffset,
          ) || timeline[timeline.length - 1];
        const displayPct = Math.min(99, Math.round(pct * 100));
        options.onProgress(displayPct, `${toArabicIndicDigits(displayPct)}٪`);
        options.drawFrame(activeSlot?.idx ?? 0, pct, clamped);
        requestAnimationFrame(renderLoop);
      };
      requestAnimationFrame(renderLoop);
    });
  } finally {
    try {
      osc.stop();
    } catch {
      // ignore
    }
    if (recorder.state !== 'inactive') {
      recorder.stop();
    }
    await stoppedPromise;
    options.onFallbackRecorderCreated?.(null);
    await audioCtx.close().catch(() => {});
  }

  if (options.isCancelled()) {
    throw new Error('CANCELLED');
  }

  const blob = new Blob(chunks, {
    type: chosenMime || (ext === 'mp4' ? 'video/mp4' : 'video/webm'),
  });
  return { blob, ext, durationSec: totalDuration };
}

export async function exportStudioVideo(
  options: StudioVideoExportOptions,
): Promise<StudioVideoExportResult> {
  options.onProgress(2, 'جاري دمج صوت التلاوة...');
  const { mergedBuffer, timeline, totalDuration } =
    await mergeAudioBuffersTo48kStereo(options.decodedBuffers);

  if (options.isCancelled()) {
    throw new Error('CANCELLED');
  }

  if (!options.hasCustomVideo) {
    const webCodecsResult = await encodeWithWebCodecs(
      options,
      mergedBuffer,
      timeline,
      totalDuration,
    );
    if (webCodecsResult) {
      return webCodecsResult;
    }
  }

  return recordWithMediaRecorderFallback(
    options,
    mergedBuffer,
    timeline,
    totalDuration,
  );
}
