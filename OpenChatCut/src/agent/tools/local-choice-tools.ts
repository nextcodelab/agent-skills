import type Anthropic from '@anthropic-ai/sdk';
import {animationStyles} from '../../editor/animationStarters';
import {ANIMATION_PRESETS} from '../../editor/animationPresets';

const models = ['kokoro-1.0', 'kokoro-1.1', 'piper-libritts', 'piper-ljspeech', 'meta-tagalog'] as const;

export const localChoiceTool: Anthropic.Tool = {
  name: 'list_local_choices',
  description: 'Discover the same offline voice choices shown in Local → Voices, or the animation styles shown in Projects and built-in clip animation presets. Use the returned model and voice IDs to select cast members for local narration.',
  input_schema: {
    type: 'object',
    properties: {
      category: {type: 'string', enum: ['voices', 'animation']},
      model: {type: 'string', enum: [...models], description: 'Omit to list the voice models.'},
      query: {type: 'string', description: 'Filter voices by name, ID, language or gender.'},
      offset: {type: 'integer', description: 'Start at this index in the filtered voice list.'},
    },
    required: ['category'],
  },
};

export async function listLocalChoices(args: Record<string, unknown>) {
  if (args.category === 'animation') {
    return {styles: animationStyles, clipPresets: ANIMATION_PRESETS, applyPresetWith: 'apply_clip_animation'};
  }
  if (args.category !== 'voices') return {error: 'Choose voices or animation.'};
  if (args.model === undefined) return {models};
  const model = models.find(value => value === args.model);
  if (!model) return {error: 'Choose a model from list_local_choices.'};
  const response = await fetch('/api/local-library?voices=1&model=' + encodeURIComponent(model), {
    headers: {'x-editor-local': '1'},
  });
  if (!response.ok) return {error: 'Could not load the local voice catalog. Check the portable narration toolkit.'};
  const voices = await response.json() as {voice: string; name: string; language: string; locale: string; gender: string | null}[];
  const query = typeof args.query === 'string' ? args.query.trim().toLowerCase() : '';
  const results = voices.filter(voice =>
    [voice.name, voice.voice, voice.language, voice.locale, voice.gender].join(' ').toLowerCase().includes(query));
  const offset = typeof args.offset === 'number' && Number.isSafeInteger(args.offset) ? Math.max(0, args.offset) : 0;
  const end = offset + 40;
  return {
    model, total: results.length, voices: results.slice(offset, end),
    nextOffset: end < results.length ? end : null,
    narrationTool: '../media-tools-skills/tools/narration/narrate.py',
  };
}
