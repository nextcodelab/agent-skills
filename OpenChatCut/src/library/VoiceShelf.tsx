import {useEffect, useRef, useState} from 'react';

const models = [
  ['kokoro-1.0', 'Kokoro 1.0'],
  ['kokoro-1.1', 'Kokoro 1.1'],
  ['piper-libritts', 'Piper LibriTTS'],
  ['piper-ljspeech', 'Piper LJ Speech'],
  ['meta-tagalog', 'Meta Tagalog'],
];
type Voice = {voice: string; name: string; language: string; gender: string | null};
const headers = {'x-editor-local': '1'};
const endpoint = (model: string) => '/api/local-library?voices=1&model=' + encodeURIComponent(model);

export function VoiceShelf({refresh}: {refresh: number}) {
  const [model, setModel] = useState(models[0][0]);
  const [voices, setVoices] = useState<Voice[]>([]);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(40);
  const [active, setActive] = useState('');
  const [status, setStatus] = useState('');
  const playback = useRef<{request: AbortController; audio?: HTMLAudioElement; url?: string} | null>(null);

  useEffect(() => {
    const request = new AbortController();
    setVoices([]);
    setActive('');
    setLimit(40);
    setStatus('Loading local voices…');
    fetch(endpoint(model), {headers, signal: request.signal})
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then((list: Voice[]) => { if (!request.signal.aborted) { setVoices(list); setStatus(''); } })
      .catch(() => { if (!request.signal.aborted) setStatus('Could not load voices. Check the portable narration tools.'); });
    return () => {
      request.abort();
      releasePreview();
    };
  }, [model, refresh]);

  function releasePreview() {
    const current = playback.current;
    playback.current = null;
    current?.request.abort();
    current?.audio?.pause();
    if (current?.url) URL.revokeObjectURL(current.url);
  }

  async function play(voice: Voice) {
    releasePreview();
    if (active === voice.voice) {
      setActive('');
      setStatus('');
      return;
    }
    const current: NonNullable<typeof playback.current> = {request: new AbortController()};
    playback.current = current;
    setActive(voice.voice);
    setStatus('Preparing ' + voice.name + '…');
    try {
      const res = await fetch(endpoint(model) + '&voice=' + encodeURIComponent(voice.voice), {headers, signal: current.request.signal});
      if (!res.ok) throw Error(res.status === 429 ? 'The local model is busy. Try again in a moment.' : 'Could not play this voice. Check that its model and narration runtime are installed.');
      const sample = await res.blob();
      if (playback.current !== current) return;
      current.url = URL.createObjectURL(sample);
      const audio = new Audio(current.url);
      current.audio = audio;
      audio.onended = () => {
        if (playback.current !== current) return;
        releasePreview();
        setActive('');
        setStatus('');
      };
      await audio.play();
      if (playback.current === current) setStatus('Playing ' + voice.name);
    } catch (error) {
      if (playback.current !== current) return;
      releasePreview();
      setActive('');
      setStatus(error instanceof Error && error.message ? error.message : 'Could not play the preview.');
    }
  }

  const rows = voices.filter(voice =>
    [voice.name, voice.voice, voice.language, voice.gender].join(' ').toLowerCase().includes(search.trim().toLowerCase()));
  return <>
    <div className="ls-bar">
      <select aria-label="Local voice model" value={model} onChange={event => setModel(event.target.value)}>
        {models.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <input type="search" aria-label="Search voices" placeholder="Search voices…" value={search}
        onChange={event => { setSearch(event.target.value); setLimit(40); }}/>
    </div>
    <div role="status">{status || rows.length + ' voices · Select a voice to play'}</div>
    <div className="ls-list">
      {rows.slice(0, limit).map(voice => <div className="ls-item" key={voice.voice}>
        <button type="button" className="ls-row" aria-pressed={active === voice.voice} onClick={() => void play(voice)}>
          <b aria-hidden="true">{active === voice.voice ? '■' : '▶'}</b>
          <span><strong>{voice.name}</strong><small>{[voice.language, voice.gender, voice.voice].filter(Boolean).join(' · ')}</small></span>
        </button>
      </div>)}
      {rows.length > limit && <button onClick={() => setLimit(value => value + 40)}>Show more · {rows.length - limit} remaining</button>}
    </div>
  </>;
}
