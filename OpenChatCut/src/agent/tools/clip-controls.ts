import type Anthropic from '@anthropic-ai/sdk';
import type { AgentContext } from '../context';
import type { AtomicAction } from '../../editor/reduce';
import type { ClipTransform, KeyframeProp, KeyframeEasing } from '../../editor/types';
import { resolveTrackId } from '../../editor/types';
import { KEYFRAME_PROPERTY_REGISTRY } from '../../editor/keyframeRegistry';

const number = { type: 'number' };
const string = { type: 'string' };
const itemId = { ...string, description: 'Exact clip ID from read_timeline or split_item.' };
const props = ['x', 'y', 'scale', 'rotation', 'opacity'] as const;
const easings = ['linear', 'easeIn', 'easeOut', 'easeInOut'] as const;
export const CLIP_TOOL_SCHEMAS: Anthropic.Tool[] = [
  { name: 'set_clip_transform', description: 'Set static position (canvas percent), scale (1 = 100%), rotation (degrees). Existing animation curves are preserved; use animate_clip for animated properties.',
    input_schema: { type: 'object', properties: { itemId, x: number, y: number, scale: number, rotation: number }, required: ['itemId'] } },
  { name: 'animate_clip', description: 'Apply or replace one or more keyframe curves on one visual clip as a single undoable edit. Frame numbers are LOCAL to the clip (0 = start). Use split_item first to animate a particular segment.',
    input_schema: { type: 'object', properties: { itemId, replace: { type: 'boolean', description: 'Replace supplied properties only (default true); false merges keyframes.' },
      curves: { type: 'object', properties: Object.fromEntries(props.map(prop => [prop, { type: 'array', items: { type: 'object', properties: { frame: { type: 'integer' }, value: number, easing: { type: 'string', enum: [...easings] } }, required: ['frame', 'value'] } }])) } }, required: ['itemId', 'curves'] } },
  { name: 'add_text_clip', description: 'Create editable text on a dedicated overlay lane (or explicitly specified video track), select it, and return its ID. Start and duration are absolute timeline frames.',
    input_schema: { type: 'object', properties: { text: string, startFrame: { type: 'integer' }, durationInFrames: { type: 'integer' }, track: string,
      fontSize: number, color: string, fontWeight: number, fontFamily: string, strokeWidth: number, strokeColor: string, shadow: { type: 'boolean' }, entrance: { type: 'string', enum: ['none', 'fade', 'slide', 'zoom', 'typewriter'] }, exit: { type: 'string', enum: ['none', 'fade', 'slide', 'zoom'] }, align: { type: 'string', enum: ['left', 'center', 'right'] } },
      required: ['text', 'startFrame', 'durationInFrames'] } },
];

const fail = (error: string) => ({ error });
const integer = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v);
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v);
function inRange(prop: KeyframeProp, value: unknown): value is number {
  const [min, max] = KEYFRAME_PROPERTY_REGISTRY[prop].valueRange;
  return typeof value === 'number' && Number.isFinite(value) && value >= min && value <= max;
}

export function executeClipTool(name: string, args: Record<string, unknown>, ctx: AgentContext): unknown {
  if (!CLIP_TOOL_SCHEMAS.some(tool => tool.name === name)) return undefined;
  const state = ctx.getState();
  if (name === 'add_text_clip') {
    const { text, startFrame, durationInFrames, fontSize, color, fontWeight, align, fontFamily, strokeWidth, strokeColor, shadow, entrance, exit } = args;
    if (typeof text !== 'string' || !text.trim() || text.length > 10000 || !integer(startFrame) || startFrame < 0 ||
        !integer(durationInFrames) || durationInFrames < 1 || !Number.isSafeInteger(startFrame + durationInFrames)) return fail('Invalid text or timeline frame range');
    if (fontSize !== undefined && (typeof fontSize !== 'number' || !Number.isFinite(fontSize) || fontSize < 1 || fontSize > 1200)) return fail('fontSize must be 1–1200');
    if (color !== undefined && (typeof color !== 'string' || !/^#[0-9a-f]{6}$/i.test(color))) return fail('color must be a six-digit hex color');
    if (fontWeight !== undefined && (typeof fontWeight !== 'number' || !Number.isFinite(fontWeight) || fontWeight < 100 || fontWeight > 900)) return fail('fontWeight must be 100–900');
    if (align !== undefined && !['left', 'center', 'right'].includes(String(align))) return fail('Invalid alignment');
    if (fontFamily !== undefined && (typeof fontFamily !== 'string' || !fontFamily.trim() || fontFamily.length > 120)) return fail('Invalid font family');
    if (strokeWidth !== undefined && (typeof strokeWidth !== 'number' || !Number.isFinite(strokeWidth) || strokeWidth < 0 || strokeWidth > 20)) return fail('Invalid outline width');
    if (strokeColor !== undefined && (typeof strokeColor !== 'string' || !/^#[0-9a-f]{6}$/i.test(strokeColor))) return fail('Invalid outline color');
    if (shadow !== undefined && typeof shadow !== 'boolean') return fail('shadow must be boolean');
    if (entrance !== undefined && !['none', 'fade', 'slide', 'zoom', 'typewriter'].includes(String(entrance))) return fail('Invalid entrance animation');
    if (exit !== undefined && !['none', 'fade', 'slide', 'zoom'].includes(String(exit))) return fail('Invalid exit animation');
    const track = args.track === undefined ? undefined : resolveTrackId(state, args.track, 'video');
    if (args.track !== undefined && (!track || state.tracks?.[track]?.locked)) return fail('Target video track is missing or locked');
    const style = Object.fromEntries(Object.entries({ text, fontSize, color, fontWeight, align, fontFamily, strokeWidth, strokeColor, shadow, entrance, exit }).filter(([, value]) => value !== undefined));
    const id = ctx.commands.addTextClip({ track: track ?? undefined, startFrame, durationInFrames, props: style });
    return { ok: true, itemId: id, startFrame, durationInFrames };
  }
  const item = state.items.find(it => it.id === args.itemId);
  if (!item || item.kind === 'audio' || state.tracks?.[item.track]?.locked) return fail('Visual clip is missing or its track is locked');
  if (name === 'set_clip_transform') {
    const patch: ClipTransform = {};
    for (const prop of ['x', 'y', 'scale', 'rotation'] as const) {
      if (args[prop] === undefined) continue;
      const value = args[prop];
      if (!inRange(prop, value)) return fail('Invalid ' + prop + ' value');
      if (item.keyframes?.[prop]?.length) return fail(prop + ' is animated; use animate_clip instead');
      patch[prop] = value;
    }
    if (!Object.keys(patch).length) return fail('Supply at least one transform property');
    ctx.commands.setItemTransform(item.id, patch);
    return { ok: true, itemId: item.id, transform: { ...item.transform, ...patch } };
  }
  if (!object(args.curves) || !Object.keys(args.curves).length) return fail('Supply one or more animation curves');
  if (args.replace !== undefined && typeof args.replace !== 'boolean') return fail('replace must be boolean');
  const actions: AtomicAction[] = [];
  for (const [key, points] of Object.entries(args.curves)) {
    if (!props.includes(key as KeyframeProp) || !Array.isArray(points) || !points.length || points.length > 1000) return fail('Invalid curve: ' + key);
    const prop = key as KeyframeProp;
    if (args.replace !== false) actions.push({ type: 'clearKeyframes', id: item.id, prop });
    let last = -1;
    for (const point of points) {
      if (!object(point) || !integer(point.frame) || point.frame <= last || point.frame >= item.durationInFrames ||
          !inRange(prop, point.value) || (point.easing !== undefined && !easings.includes(point.easing as typeof easings[number]))) {
        return fail('Invalid ' + prop + ' keyframe: frames must be sorted, unique, and within the clip; values must be in range');
      }
      last = point.frame;
      actions.push({ type: 'setKeyframe', id: item.id, prop, frame: point.frame, value: point.value, easing: (point.easing ?? 'easeInOut') as KeyframeEasing });
    }
  }
  ctx.commands.batch(actions, 'Animate clip');
  return { ok: true, itemId: item.id, properties: Object.keys(args.curves), durationInFrames: item.durationInFrames };
}
