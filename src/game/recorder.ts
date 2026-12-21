/**
 * Safe MediaRecorder wrapper that captures the WebGL canvas stream muxed
 * with Web Audio game audio (BGM + SFX + engine) into a downloadable highlight video.
 */

export interface RecordedHighlightClip {
  url: string;
  mimeType: string;
  extension: string;
  sizeBytes: number;
  durationSec: number;
}

export interface RecorderStartOptions {
  canvas: HTMLCanvasElement;
  audioStream?: MediaStream | null;
  fps?: number;
  videoBitsPerSecond?: number;
  audioBitsPerSecond?: number;
}

function pickSupportedMimeType(): { mimeType: string; extension: string } {
  const candidates: Array<{ mimeType: string; extension: string }> = [
    { mimeType: 'video/webm;codecs=vp9,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp8,opus', extension: 'webm' },
    { mimeType: 'video/webm;codecs=vp9', extension: 'webm' },
    { mimeType: 'video/webm', extension: 'webm' },
    { mimeType: 'video/mp4', extension: 'mp4' },
  ];
  if (typeof MediaRecorder === 'undefined' || typeof MediaRecorder.isTypeSupported !== 'function') {
    return { mimeType: '', extension: 'webm' };
  }
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) return c;
  }
  return { mimeType: '', extension: 'webm' };
}

export function isRecordingSupported(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    typeof HTMLCanvasElement !== 'undefined' &&
    typeof HTMLCanvasElement.prototype.captureStream === 'function'
  );
}

export class RaceVideoRecorder {
  private recorder: MediaRecorder | null = null;
  private chunks: BlobPart[] = [];
  private combinedStream: MediaStream | null = null;
  private videoStream: MediaStream | null = null;
  private startedAtMs = 0;
  private selectedMime = { mimeType: 'video/webm', extension: 'webm' };
  private stopPromise: Promise<RecordedHighlightClip> | null = null;

  get isRecording(): boolean {
    return this.recorder !== null && this.recorder.state === 'recording';
  }

  get elapsedSec(): number {
    if (!this.isRecording) return 0;
    return Math.max(0, (performance.now() - this.startedAtMs) / 1000);
  }

  start(opts: RecorderStartOptions): void {
    if (this.isRecording) return;
    if (!isRecordingSupported()) {
      throw new Error('お使いのブラウザは動画録画機能に対応していません。');
    }

    const fps = opts.fps ?? 30;
    const videoStream = opts.canvas.captureStream(fps);
    this.videoStream = videoStream;

    const tracks: MediaStreamTrack[] = [...videoStream.getVideoTracks()];
    if (opts.audioStream) {
      for (const t of opts.audioStream.getAudioTracks()) {
        if (t.readyState === 'live') {
          tracks.push(t);
        }
      }
    }

    const combined = new MediaStream(tracks);
    this.combinedStream = combined;
    this.chunks = [];
    this.selectedMime = pickSupportedMimeType();

    const recorderOpts: MediaRecorderOptions = {
      videoBitsPerSecond: opts.videoBitsPerSecond ?? 2_400_000,
      audioBitsPerSecond: opts.audioBitsPerSecond ?? 128_000,
    };
    if (this.selectedMime.mimeType) {
      recorderOpts.mimeType = this.selectedMime.mimeType;
    }

    let recorder: MediaRecorder;
    try {
      recorder = new MediaRecorder(combined, recorderOpts);
    } catch {
      // Fallback without explicit codec/bitrate options for stricter browsers
      recorder = new MediaRecorder(combined);
      this.selectedMime = {
        mimeType: recorder.mimeType || 'video/webm',
        extension: (recorder.mimeType || '').includes('mp4') ? 'mp4' : 'webm',
      };
    }

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) {
        this.chunks.push(ev.data);
      }
    };

    recorder.onerror = () => {
      this.cleanupStreams();
    };

    this.recorder = recorder;
    this.startedAtMs = performance.now();
    // Use 500ms timeslice for steady memory and reliable flush on stop
    recorder.start(500);
  }

  stop(): Promise<RecordedHighlightClip> {
    if (this.stopPromise) return this.stopPromise;
    const rec = this.recorder;
    if (!rec || rec.state === 'inactive') {
      this.cleanupStreams();
      return Promise.reject(new Error('録画データがありません。'));
    }

    this.stopPromise = new Promise<RecordedHighlightClip>((resolve, reject) => {
      const durationSec = Math.max(0.1, (performance.now() - this.startedAtMs) / 1000);
      const handleStop = () => {
        try {
          const mimeType = this.selectedMime.mimeType || rec.mimeType || 'video/webm';
          const blob = new Blob(this.chunks, { type: mimeType });
          this.chunks = [];
          this.recorder = null;
          this.cleanupStreams();
          this.stopPromise = null;
          if (blob.size < 1024) {
            reject(new Error('録画された映像が空でした。もう一度お試しください。'));
            return;
          }
          const url = URL.createObjectURL(blob);
          resolve({
            url,
            mimeType,
            extension: mimeType.includes('mp4') ? 'mp4' : 'webm',
            sizeBytes: blob.size,
            durationSec,
          });
        } catch (err) {
          this.chunks = [];
          this.recorder = null;
          this.cleanupStreams();
          this.stopPromise = null;
          reject(
            err instanceof Error
              ? err
              : new Error('動画ファイルの生成に失敗しました（容量不足の可能性があります）。')
          );
        }
      };

      rec.addEventListener('stop', handleStop, { once: true });
      try {
        rec.requestData?.();
        rec.stop();
      } catch {
        handleStop();
      }
    });

    return this.stopPromise;
  }

  private cleanupStreams() {
    if (this.videoStream) {
      for (const t of this.videoStream.getTracks()) {
        try {
          t.stop();
        } catch {
          // ignore
        }
      }
      this.videoStream = null;
    }
    this.combinedStream = null;
  }

  dispose() {
    try {
      if (this.recorder && this.recorder.state !== 'inactive') {
        this.recorder.stop();
      }
    } catch {
      // ignore
    }
    this.recorder = null;
    this.chunks = [];
    this.cleanupStreams();
    this.stopPromise = null;
  }
}

export function downloadHighlightClip(clip: RecordedHighlightClip, courseId: string): void {
  const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const a = document.createElement('a');
  a.href = clip.url;
  a.download = `geokart-${courseId}-${stamp}.${clip.extension}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
}
