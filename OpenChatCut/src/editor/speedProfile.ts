import type { AtomicAction } from './reduce';
import type { TimelineState } from './types';
export interface SpeedSegment { frame:number; rate:number }
/** Non-destructive piecewise-constant speed profile, materialized as editable
 * clips. First split in original timeline coordinates, then retime sequentially
 * using the existing ripple speed action. No source media is rewritten. */
export function planSpeedProfile(state:TimelineState,id:string,segments:SpeedSegment[]):{actions:AtomicAction[];itemIds:string[]}|{error:string}{
  const item=state.items.find(i=>i.id===id);
  if(!item||!['video','audio'].includes(item.kind)||state.tracks?.[item.track]?.locked)return {error:'Unlocked video/audio clip required'};
  if(item.transcript?.length||item.zoom||item.keyframes && Object.keys(item.keyframes).length)return {error:'Apply speed profiles before transcription, zoom or keyframe animation'};
  if(state.transitions?.some(t=>t.incomingItemId===id||t.outgoingItemId===id))return {error:'Remove transitions at this clip before applying a speed profile'};
  if(state.items.some(i=>i.id!==id&&i.track===item.track&&i.startFrame<item.startFrame+item.durationInFrames&&i.startFrame+i.durationInFrames>item.startFrame))return {error:'Resolve overlapping clips on the same track first'};
  if(!Array.isArray(segments)||segments.length<2||segments.length>32||segments[0]?.frame!==0)return {error:'Provide 2–32 segments starting at local frame 0'};
  let last=-1;
  for(const segment of segments){
    if(!segment||!Number.isSafeInteger(segment.frame)||segment.frame<=last||segment.frame>=item.durationInFrames||typeof segment.rate!=='number'||!Number.isFinite(segment.rate)||segment.rate<.1||segment.rate>8)return {error:'Segment frames must be sorted and within the clip; rates 0.1–8'};
    last=segment.frame;
  }
  const actions:AtomicAction[]=[],itemIds=[id];
  for(const segment of segments.slice(1)){
    const next='item_'+crypto.randomUUID();
    actions.push({type:'split',id:itemIds[itemIds.length-1],atFrame:item.startFrame+segment.frame,newId:next});
    itemIds.push(next);
  }
  for(let index=0;index<segments.length;index++)actions.push({type:'setSpeed',id:itemIds[index],rate:segments[index].rate});
  return {actions,itemIds};
}
