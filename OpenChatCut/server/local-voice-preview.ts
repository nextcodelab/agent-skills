import {execFile} from 'node:child_process';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import path from 'node:path';
import {promisify} from 'node:util';

const exec = promisify(execFile);
const models = ['kokoro-1.0', 'kokoro-1.1', 'piper-libritts', 'piper-ljspeech', 'meta-tagalog'] as const;
type Voice = { voice: string; name: string; language: string; locale: string; gender: string | null };
const phrases: Record<string, string> = {
  en: 'Every story starts with a small moment. Let’s see where this one goes.',
  tl: 'Ang bawat kuwento ay nagsisimula sa isang maliit na sandali.',
  zh: '每个故事都从一个小小的瞬间开始。',
  es: 'Toda historia comienza con un pequeño momento.',
  fr: 'Chaque histoire commence par un petit moment.',
  hi: 'हर कहानी एक छोटे से पल से शुरू होती है।',
  it: 'Ogni storia comincia con un piccolo momento.',
  ja: 'どんな物語も、小さな瞬間から始まります。',
  pt: 'Toda história começa com um pequeno momento.',
};

export function localVoicePreviews(root: string) {
  const python = path.join(root, 'tools/python/3.12.10-embed-amd64/python.exe');
  const script = path.join(root, 'tools/narration/narrate.py');
  const run = (args: string[]) => exec(python, ['-B', '-X', 'utf8', script, ...args], {
    windowsHide: true, timeout: 45_000, maxBuffer: 2 * 1024 * 1024,
  });
  const catalogs = new Map<string, Promise<Voice[]>>();
  const samples = new Map<string, Promise<Buffer>>();
  let generating = 0;

  function catalog(model: string) {
    let result = catalogs.get(model);
    if (!result) {
      result = run(['--model', model, '--list-voices', '--json'])
        .then(({stdout}) => JSON.parse(stdout) as Voice[])
        .catch(error => { catalogs.delete(model); throw error; });
      catalogs.set(model, result);
    }
    return result;
  }

  async function preview(model: string, voice: Voice) {
    const key = model + '/' + voice.voice;
    const cached = samples.get(key);
    if (cached) return cached;
    if (generating >= 2) return null;
    generating++;
    const sample = (async () => {
      const folder = await mkdtemp(path.join(tmpdir(), 'openchatcut-voice-'));
      try {
        const out = path.join(folder, 'preview.wav');
        const text = phrases[voice.locale.split('-')[0]] ?? phrases.en;
        await run(['--model', model, '--voice', voice.voice, '--text', text, '--output', out]);
        return await readFile(out);
      } finally {
        await rm(folder, {recursive: true, force: true});
      }
    })().catch(error => { samples.delete(key); throw error; })
      .finally(() => { generating--; });
    samples.set(key, sample);
    if (samples.size > 24) {
      const oldest = samples.keys().next().value;
      if (oldest) samples.delete(oldest);
    }
    return sample;
  }

  return { models, catalog, preview };
}
