import {timelineTrackIds,trackKind,type TimelineState} from '../editor/types';
import type {EditorCommands} from '../editor/store';

export function dropMedia(state:TimelineState,commands:EditorCommands,id:string,track:string,frame:number,ripple:boolean,notice:(s:string)=>void){
  const asset=state.assets?.find(a=>a.id===id);
  if(!asset||!Number.isFinite(frame)){notice('Media unavailable. Try dragging again.');return false;}
  if(state.tracks?.[track]?.locked){notice('Unlock this track before dropping media.');return false;}
  const kind=asset.kind==='audio'?'audio':'video';
  const compatible=timelineTrackIds(state).filter(t=>trackKind(state,t)===kind);
  const target=compatible.includes(track)?track:compatible.find(t=>!state.tracks?.[t]?.locked);
  if(!target&&compatible.length){notice('Unlock a '+kind+' track first.');return false;}
  commands.addMediaItem(asset,{track:target,startFrame:Math.max(0,Math.round(frame)),ripple});
  if(target!==track)notice('Placed on a '+kind+' track at frame '+frame);
  return true;
}
