import type Anthropic from '@anthropic-ai/sdk';
import type { AgentContext } from '../context';
import type { AtomicAction } from '../../editor/reduce';
import type { ClipTransform, KeyframeProp, KeyframeEasing } from '../../editor/types';
import { resolveTrackId } from '../../editor/types';
import { planSpeedProfile, type SpeedSegment } from '../../editor/speedProfile';
import { chromaKeyEffects, type ChromaSettings } from '../../editor/chromaKey';
import { validateAppearance, BLEND_MODES, COLOR_RANGES } from '../../editor/appearance';
import { ANIMATION_PRESETS, animationPresetActions, type AnimationPreset } from '../../editor/animationPresets';
import { STICKERS, stickerProps, type StickerName } from '../../editor/stickers';
import { KEYFRAME_PROPERTY_REGISTRY } from '../../editor/keyframeRegistry';

const number = { type: 'number' };
const string = { type: 'string' };
const itemId = { ...string, description: 'Exact clip ID from read_timeline or split_item.' };
const props = ['x', 'y', 'scale', 'rotation', 'opacity'] as const;
const easings = ['linear', 'easeIn', 'easeOut', 'easeInOut'] as const;
export const CLIP_TOOL_SCHEMAS: Anthropic.Tool[] = [
  {name:'set_clip_speed_profile',description:'Apply a stepped speed ramp by splitting the original clip into 2–32 editable segments and retiming them as one undoable action. Frame offsets are local to the original clip before retiming, starting at 0. Returns all resulting clip IDs. Not a continuous interpolated curve.',
    input_schema:{type:'object',properties:{itemId,segments:{type:'array',items:{type:'object',properties:{frame:{type:'integer'},rate:number},required:['frame','rate']}}},required:['itemId','segments']}},

  {name:'set_chroma_key',description:'Remove a uniform colored background (green screen) from a video/image clip via chroma key. This is not automatic AI subject segmentation.',
    input_schema:{type:'object',properties:{itemId,enabled:{type:'boolean'},color:string,similarity:number,smoothness:number,spill:number},required:['itemId','enabled']}},

  { name: 'set_clip_appearance', description: 'Set non-destructive canvas crop margins (percent), mask, blend mode, opacity, mirror/flip, and color correction on a single visual clip. null clears crop or mask. Rectangle masks use feather:0 and invert:false.',
    input_schema: { type: 'object', properties: { itemId, appearance: { type:'object', properties: {
      ...Object.fromEntries(Object.keys(COLOR_RANGES).map(key=>[key,number])), blendMode:{type:'string',enum:BLEND_MODES},flipX:{type:'boolean'},flipY:{type:'boolean'},
      crop:{type:['object','null'],properties:{top:number,right:number,bottom:number,left:number}},
      mask:{type:['object','null'],properties:{shape:{type:'string',enum:['ellipse','rectangle']},x:number,y:number,width:number,height:number,feather:number,invert:{type:'boolean'}}},
    } } }, required:['itemId','appearance'] } },
  { name:'apply_clip_animation', description:'Apply a built-in animation to one visual clip, as editable keyframes. Duration in clip-local frames. Existing affected curves are protected unless replace:true.',
    input_schema:{type:'object',properties:{itemId,preset:{type:'string',enum:[...ANIMATION_PRESETS]},durationFrames:{type:'integer'},replace:{type:'boolean'}},required:['itemId','preset']} },
  { name:'add_sticker',description:'Add a built-in editable symbol sticker as an overlay on its own text lane. For custom graphic assets, import them and use edit_item.',
    input_schema:{type:'object',properties:{sticker:{type:'string',enum:Object.keys(STICKERS)},startFrame:{type:'integer'},durationInFrames:{type:'integer'},color:string,fontSize:number},required:['sticker','startFrame','durationInFrames']} },
  { name:'set_clip_speed',description:'Set constant playback speed of one video or untranscribed audio clip (0.1–8). Preserves source span and ripples subsequent clips on the same track.',
    input_schema:{type:'object',properties:{itemId,rate:number},required:['itemId','rate']} },
  { name:'set_clip_audio',description:'Set video/audio clip volume (0–2) and clip fades in seconds in one undoable batch. Video fades affect picture and audio; audio clip fades affect sound.',
    input_schema:{type:'object',properties:{itemId,volume:number,fadeInSeconds:number,fadeOutSeconds:number},required:['itemId']} },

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
  if (name === 'add_sticker') {
    const sticker=args.sticker;
    if(typeof sticker!=='string'||!Object.hasOwn(STICKERS,sticker))return fail('Unknown sticker');
    return executeClipTool('add_text_clip',{...stickerProps(sticker as StickerName),startFrame:args.startFrame,durationInFrames:args.durationInFrames,...(args.color===undefined?{}:{color:args.color}),...(args.fontSize===undefined?{}:{fontSize:args.fontSize})},ctx);
  }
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
  if (!item || state.tracks?.[item.track]?.locked) return fail('Clip is missing or its track is locked');
  if(name==='set_clip_speed_profile'){
    const plan=planSpeedProfile(state,item.id,args.segments as SpeedSegment[]);if('error' in plan)return plan;
    ctx.commands.batch(plan.actions,'Apply stepped speed profile');return {ok:true,itemIds:plan.itemIds};
  }
  if(name==='set_clip_speed'){
    if((item.kind!=='video'&&item.kind!=='audio')||(item.kind==='audio'&&item.transcript?.length))return fail('Speed requires video or untranscribed audio');
    const rate=args.rate;
    if(typeof rate!=='number'||!Number.isFinite(rate)||rate<.1||rate>8)return fail('Rate must be 0.1–8');
    ctx.commands.setItemSpeed(item.id,rate);
    return {ok:true,itemId:item.id,rate,durationInFrames:Math.max(1,Math.round(item.durationInFrames*(item.playbackRate??1)/rate))};
  }
  if(name==='set_clip_audio'){
    if(item.kind!=='video'&&item.kind!=='audio')return fail('Clip does not contain audio');
    const actions:AtomicAction[]=[];
    const volume=args.volume;
    if(volume!==undefined){if(typeof volume!=='number'||!Number.isFinite(volume)||volume<0||volume>2)return fail('Volume must be 0–2');actions.push({type:'setVolume',id:item.id,volume});}
    const fade:{fadeInFrames?:number;fadeOutFrames?:number}={};
    for(const [key,target] of [['fadeInSeconds','fadeInFrames'],['fadeOutSeconds','fadeOutFrames']] as const){const v=args[key];if(v!==undefined){if(typeof v!=='number'||!Number.isFinite(v)||v<0||v>item.durationInFrames/state.fps)return fail('Fade must fit the clip');fade[target]=Math.round(v*state.fps);}}
    if(Object.keys(fade).length)actions.push({type:'setFade',id:item.id,...fade});
    if(!actions.length)return fail('Supply volume or fades');
    ctx.commands.batch(actions,'Adjust clip audio');
    return {ok:true,itemId:item.id};
  }
  if(item.kind==='audio')return fail('Visual clip required');
  if(name==='set_chroma_key'){
    const effects=chromaKeyEffects(item,args as unknown as ChromaSettings);
    if(!effects)return fail('Invalid chroma-key settings or clip type');
    ctx.commands.setItemEffects(item.id,effects);
    return {ok:true,itemId:item.id,enabled:args.enabled};
  }
  if(name==='set_clip_appearance'){
    const result=validateAppearance(args.appearance);if('error' in result)return result;
    ctx.commands.setItemFilters(item.id,result.patch);
    return {ok:true,itemId:item.id,appearance:{...item.filters,...result.patch}};
  }
  if(name==='apply_clip_animation'){
    if(args.replace!==undefined&&typeof args.replace!=='boolean')return fail('replace must be boolean');
    const actions=animationPresetActions(item,args.preset as AnimationPreset,(args.durationFrames??Math.max(2,Math.round(state.fps*.5))) as number,args.replace===true);
    if(!actions)return fail('Invalid preset or duration, or existing animation curve (use replace:true to overwrite)');
    ctx.commands.batch(actions,'Apply animation preset');
    return {ok:true,itemId:item.id,preset:args.preset};
  }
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
