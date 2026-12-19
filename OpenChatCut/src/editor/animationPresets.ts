import type { TimelineItem, KeyframeProp, Keyframe } from './types';
import type { AtomicAction } from './reduce';
import { KEYFRAME_PROPERTY_REGISTRY } from './keyframeRegistry';

export const ANIMATION_PRESETS = ['fade-in','fade-out','slide-in','slide-out','zoom-in','zoom-out','bounce-in','pulse','spin-in'] as const;
export type AnimationPreset = typeof ANIMATION_PRESETS[number];
export function animationPresetActions(item: TimelineItem, preset: AnimationPreset, durationFrames: number, replace=false): AtomicAction[] | null {
  if (!ANIMATION_PRESETS.includes(preset) || item.kind==='audio' || item.durationInFrames<2 || !Number.isSafeInteger(durationFrames) || durationFrames<2) return null;
  const end=Math.min(item.durationInFrames,durationFrames)-1;
  const tail=item.durationInFrames-1;
  const base=(prop:KeyframeProp)=>KEYFRAME_PROPERTY_REGISTRY[prop].getBaseValue(item);
  const clamp=(prop:KeyframeProp,value:number)=>{const [min,max]=KEYFRAME_PROPERTY_REGISTRY[prop].valueRange;return Math.max(min,Math.min(max,value));};
  let prop:KeyframeProp;
  let points: [number,number][];
  switch(preset){
    case 'fade-in': prop='opacity';points=[[0,0],[end,1]];break;
    case 'fade-out':prop='opacity';points=[[tail-end,1],[tail,0]];break;
    case 'slide-in':prop='x';points=[[0,base(prop)-35],[end,base(prop)]];break;
    case 'slide-out':prop='x';points=[[tail-end,base(prop)],[tail,base(prop)+35]];break;
    case 'zoom-in':prop='scale';points=[[0,base(prop)*.5],[end,base(prop)]];break;
    case 'zoom-out':prop='scale';points=[[tail-end,base(prop)],[tail,base(prop)*.5]];break;
    case 'bounce-in':prop='scale';points=[[0,base(prop)*.4],[Math.round(end*.65),base(prop)*1.16],[end,base(prop)]];break;
    case 'spin-in':prop='rotation';points=[[0,base(prop)-180],[end,base(prop)]];break;
    case 'pulse':prop='scale';points=[];{const period=Math.max(2,end);for(let i=0;i<=Math.min(500,Math.floor(tail/period));i++){points.push([i*period,base(prop)],[i*period+Math.round(period/2),base(prop)*1.1]);}} points=points.filter(p=>p[0]<tail);points.push([tail,base(prop)]);break;
  }
  if (!replace && item.keyframes?.[prop]?.length) return null;
  const unique=new Map<number,Keyframe>();
  for(const [frame,value] of points)unique.set(frame,{frame,value:clamp(prop,value),easing:'easeInOut'});
  return [{type:'clearKeyframes',id:item.id,prop},...[...unique.values()].sort((a,b)=>a.frame-b.frame).map((k):AtomicAction=>({type:'setKeyframe',id:item.id,prop,...k}))];
}
