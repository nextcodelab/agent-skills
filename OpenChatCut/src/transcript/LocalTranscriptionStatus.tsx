import { useEffect, useState } from 'react';

type LocalStatus = { available: boolean; engine?: string | null; model?: string | null; multilingual?: boolean; reason?: string };

export function useLocalTranscriptionStatus() {
  const [status, setStatus] = useState<LocalStatus | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/local-transcription', { headers: { 'x-editor-local': '1' }, signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<LocalStatus> : Promise.reject(new Error(`HTTP ${response.status}`)))
      .then(setStatus)
      .catch(() => { if (!controller.signal.aborted) setStatus({ available: false, reason: 'Local transcription service is unavailable.' }); });
    return () => controller.abort();
  }, []);

  return status;
}

export function LocalTranscriptionStatus() {
  const status = useLocalTranscriptionStatus();
  const ready = status?.available === true;
  const label = status === null
    ? 'Whisper · Checking…'
    : ready
      ? 'Whisper · Local · Multilingual'
      : 'Local Whisper unavailable';
  return (
    <span title={ready ? 'Offline transcription is ready. Uploaded audio/video stays on this computer.' : status?.reason ?? 'Checking the local transcription tools.'}
      aria-label={label}
      style={{ display: 'inline-flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap', color: ready ? '#b7c6d0' : '#d6b77a' }}>
      <span aria-hidden="true" style={{ width: 7, height: 7, borderRadius: 99, background: ready ? '#62e3ca' : '#d6a84d' }} />
      {label}
    </span>
  );
}
