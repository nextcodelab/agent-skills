import type { TranscriptResult } from './types';

export interface TranscribeOptions {
  /** ISO-639-1 or `auto`; auto detects speech with the installed multilingual model. */
  languageCode?: string | 'auto';
  /** Source-media range to transcribe locally, in milliseconds. */
  localRange?: { fromMs: number; durationMs: number; playbackRate?: number };
}

type LocalWhisperStatus = { available: boolean; maxSeconds?: number };
let localStatusCache: { expiresAt: number; value: LocalWhisperStatus } | null = null;

async function localWhisperStatus(): Promise<LocalWhisperStatus> {
  if (localStatusCache && localStatusCache.expiresAt > Date.now()) return localStatusCache.value;
  try {
    const response = await fetch('/api/local-transcription', { headers: { 'x-editor-local': '1' } });
    if (!response.ok) return { available: false };
    const value = await response.json() as LocalWhisperStatus;
    localStatusCache = { value, expiresAt: Date.now() + 30_000 };
    return value;
  } catch { return { available: false }; }
}

async function transcribeLocally(path: string, opts: TranscribeOptions): Promise<TranscriptResult> {
  const q = new URLSearchParams({ src: path, language: opts.languageCode ?? 'auto' });
  const range = opts.localRange;
  if (range) {
    const rate = range.playbackRate && range.playbackRate > 0 ? range.playbackRate : 1;
    q.set('from', String(range.fromMs / 1000));
    q.set('seconds', String((range.durationMs * rate) / 1000));
  }
  const response = await fetch(`/api/local-transcription?${q}`, { method: 'POST', headers: { 'x-editor-local': '1' } });
  const data = await response.json() as { words?: TranscriptResult['words']; error?: string };
  if (!response.ok) throw new Error(data.error ?? `Local Whisper failed: HTTP ${response.status}`);
  const words = data.words ?? [];
  return { text: words.map((word) => word.text).join(' '), words, utterances: [] };
}

/** Transcribe only on this computer; imported media is never sent to a provider API. */
export async function transcribePath(
  path: string,
  onWait?: () => void,
  opts: TranscribeOptions = {},
): Promise<TranscriptResult> {
  if (!path.startsWith('/media/uploads/')) {
    throw new Error('Local Whisper can transcribe imported files only. Import the audio or video into OpenChatCut first.');
  }
  const local = await localWhisperStatus();
  if (!local.available) throw new Error('Local Whisper is unavailable. Check the portable FFmpeg and Whisper tools; no file was uploaded.');
  const requestedSeconds = opts.localRange
    ? (opts.localRange.durationMs * (opts.localRange.playbackRate && opts.localRange.playbackRate > 0 ? opts.localRange.playbackRate : 1)) / 1000
    : 0;
  if (requestedSeconds > (local.maxSeconds ?? 300)) {
    throw new Error(`Local Whisper currently handles up to ${local.maxSeconds ?? 300} seconds per clip; no file was uploaded.`);
  }
  onWait?.();
  return transcribeLocally(path, opts);
}
