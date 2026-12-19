import {useEffect, useState} from 'react';

export const localToolGroups: Record<string, string> = {
  captioning: 'transcription', narration: 'voice', 'vocal-separation': 'voice',
  'animation-2d': 'animation', 'motion-graphics': 'animation', hyperframes: 'animation',
  browser: 'web', 'youtube-channel': 'web', 'youtube-downloader': 'web',
  'agent-edit': 'editing', ffmpeg: 'editing', mediainfo: 'editing', 'python-video': 'editing',
  'gl-transitions': 'editing', 'lyrics-video': 'editing', 'opusclip-local': 'editing',
  'upstream-editing': 'editing', 'media-lab': 'editing', video2x: 'editing',
  'brief2mp4-local': 'editing', 'upstream-blender-skills': 'animation',
  python: 'sandbox', graphify: 'sandbox', inventory: 'sandbox',
};

const names: Record<string, string> = {
  captioning: 'Whisper · Local', narration: 'Local Narration · Kokoro, Piper & Meta',
  ffmpeg: 'FFmpeg', mediainfo: 'MediaInfo', hyperframes: 'HyperFrames',
  'animation-2d': '2D Animation Toolkit', 'opusclip-local': 'Local Reels & Highlights',
};

export type LocalTool = {folder: string; name: string; group: string; path: string; description?: string};

export function useLocalTools() {
  const [tools, setTools] = useState<LocalTool[] | null>(null);
  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/local-library', {headers: {'x-editor-local': '1'}, signal: controller.signal})
      .then(res => { if (!res.ok) throw Error(); return res.json(); })
      .then((data: {entries: {type: string; file: string; description?: string}[]}) => {
        if (controller.signal.aborted) return;
        setTools(data.entries.filter(entry => entry.type === 'tool').map(entry => {
          const folder = entry.file.slice('tools/'.length);
          return {
            folder, name: names[folder] ?? folder.replaceAll('-', ' '),
            group: localToolGroups[folder] ?? 'editing',
            path: '../media-tools-skills/' + entry.file, description: entry.description,
          };
        }).sort((a, b) => a.name.localeCompare(b.name)));
      }).catch(() => {});
    return () => controller.abort();
  }, []);
  return tools;
}
