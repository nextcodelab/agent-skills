import type { Plugin } from 'vite';
import { execFile } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { promisify } from 'node:util';
import { resolveUploadFile } from './media-dir.ts';

const exec = promisify(execFile);
const tools = resolve('../media-tools-skills/tools');
const ffmpeg = join(tools, 'ffmpeg/bin/ffmpeg.exe');
const ffprobe = join(tools, 'ffmpeg/bin/ffprobe.exe');
const whisper = join(tools, 'captioning/bin/whisper-bin-x64-b5454/Release/whisper-cli.exe');
const multilingualModel = join(tools, 'captioning/models/ggml-small.bin');
const englishModel = join(tools, 'captioning/models/ggml-small.en.bin');
const MAX_SECONDS = 300;
let localAsrQueue: Promise<void> = Promise.resolve();

async function runWhisperInQueue<T>(work: () => Promise<T>): Promise<T> {
  const previous = localAsrQueue;
  let release!: () => void;
  localAsrQueue = new Promise<void>((resolveQueue) => { release = resolveQueue; });
  await previous;
  try { return await work(); }
  finally { release(); }
}

function send(res: import('node:http').ServerResponse, status: number, data: unknown) {
  res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
  res.end(JSON.stringify(data));
}

function isLocalRequest(req: import('node:http').IncomingMessage): boolean {
  const host = req.headers.host ?? '';
  return /^127\.0\.0\.1:5199$|^localhost:5199$/.test(host)
    && ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '')
    && req.headers['x-editor-local'] === '1'
    && (!req.headers.origin || req.headers.origin === `http://${host}`)
    && (!req.headers['sec-fetch-site'] || req.headers['sec-fetch-site'] === 'same-origin');
}

function fileFor(src: string): string | null {
  let decoded = src;
  try { decoded = decodeURIComponent(src); } catch { return null; }
  const match = decoded.split('?')[0]?.match(/^\/media\/uploads\/([^/]+\.(?:mp4|webm|mov|mkv|m4v|avi|mp3|wav|m4a|aac|ogg|flac|opus))$/i);
  return match ? resolveUploadFile(match[1]) : null;
}

async function sourceDuration(file: string): Promise<number> {
  const { stdout } = await exec(ffprobe, ['-v', 'error', '-show_entries', 'format=duration', '-of', 'default=noprint_wrappers=1:nokey=1', file], { windowsHide: true, timeout: 30_000 });
  return Number(stdout.trim());
}

export function localTranscription(): Plugin {
  return {
    name: 'openchatcut-local-transcription',
    configureServer(server) {
      server.middlewares.use('/api/local-transcription', async (req, res) => {
        if (!isLocalRequest(req)) return send(res, 403, { error: 'Local editor requests only.' });
        const available = existsSync(ffmpeg) && existsSync(ffprobe) && existsSync(whisper) && existsSync(multilingualModel);
        if (req.method === 'GET') return send(res, 200, {
          available,
          engine: available ? 'whisper.cpp' : null,
          model: available ? 'small' : null,
          multilingual: available,
          maxSeconds: MAX_SECONDS,
          reason: available ? undefined : 'Portable FFmpeg or Whisper model is missing.',
        });
        if (req.method !== 'POST') return send(res, 405, { error: 'Use GET for status or POST to transcribe.' });

        const q = new URL(req.url ?? '/', `http://${req.headers.host}`).searchParams;
        const file = fileFor(q.get('src') ?? '');
        const from = Number(q.get('from') ?? 0);
        const language = q.get('language') ?? 'auto';
        if (!file) return send(res, 400, { error: 'Choose an imported local audio or video file.' });
        if (!available) return send(res, 503, { error: 'Local Whisper tools are not installed.' });
        if (!Number.isFinite(from) || from < 0 || !/^(auto|[a-z]{2,3})$/i.test(language)) return send(res, 400, { error: 'Invalid start time or language.' });

        await runWhisperInQueue(async () => {
          let dir = '';
          let stage = 'audio extraction';
          try {
          const requestedSeconds = Number(q.get('seconds') ?? 0);
          const seconds = requestedSeconds > 0 ? requestedSeconds : await sourceDuration(file) - from;
          if (!Number.isFinite(seconds) || seconds <= 0 || seconds > MAX_SECONDS || from > 24 * 60 * 60) {
            return send(res, 413, { error: `Local Whisper supports source ranges up to ${MAX_SECONDS} seconds.` });
          }
          const model = language.toLowerCase() === 'en' && existsSync(englishModel) ? englishModel : multilingualModel;
          dir = await mkdtemp(join(tmpdir(), 'openchatcut-asr-'));
          const wav = join(dir, 'audio.wav');
          const output = join(dir, 'words');
          await exec(ffmpeg, ['-nostdin', '-hide_banner', '-loglevel', 'error', '-y', '-ss', String(from), '-i', file, '-t', String(seconds), '-map', '0:a:0', '-vn', '-ar', '16000', '-ac', '1', '-c:a', 'pcm_s16le', wav], { windowsHide: true, timeout: 300_000, maxBuffer: 4 * 1024 * 1024 });
          stage = 'Whisper transcription';
          const lang = language.toLowerCase() === 'auto' ? 'auto' : language.toLowerCase();
          await exec(whisper, ['-m', model, '-f', wav, '-l', lang, '-t', '6', '-ml', '1', '-sow', '-oj', '-of', output, '-np'], { windowsHide: true, timeout: 1_800_000, maxBuffer: 4 * 1024 * 1024 });
          const data = JSON.parse(await readFile(`${output}.json`, 'utf8')) as { transcription?: Array<{ text?: string; offsets?: { from?: number; to?: number } }> };
          const words = (data.transcription ?? []).flatMap((segment) => {
            const text = String(segment.text ?? '').trim();
            const start = Number(segment.offsets?.from);
            const end = Number(segment.offsets?.to);
            if (!text || text === '-' || !Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= seconds * 1000) return [];
            return [{ text, start: Math.round(from * 1000 + start), end: Math.round(from * 1000 + Math.max(start + 1, end)), speaker: null }];
          });
            return send(res, 200, { provider: 'local-whisper', language: lang, words });
          } catch (error) {
            const detail = error instanceof Error ? error.message.slice(0, 240) : String(error).slice(0, 240);
            return send(res, 500, { error: `Local ${stage} failed: ${detail}` });
          } finally {
            if (dir) await rm(dir, { recursive: true, force: true }).catch(() => {});
          }
        });
      });
    },
  };
}
