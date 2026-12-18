import type {TimelineItem,TimelineState} from '../editor/types';

export function pinClip(item:TimelineItem, clicked:number, fps:number, trackLabel:string) {
  const {id,track,name,startFrame,durationInFrames,srcInFrame=0,playbackRate=1}=item;
  const frame=Math.min(startFrame+durationInFrames-1,Math.max(startFrame,Math.round(clicked)));
  const localFrame=frame-startFrame;
  return {id,name,track,trackLabel,startFrame,durationInFrames,frame,localFrame,fps,srcInFrame,playbackRate,
    sourceFrame:item.kind==='video'||item.kind==='audio'?srcInFrame+Math.round(localFrame*playbackRate):undefined};
}
export type EditPin=ReturnType<typeof pinClip>&{timelineId:string};
export function validPin(pin:EditPin,state:TimelineState,timelineId:string){
  const item=state.items.find(i=>i.id===pin.id);
  return !!item && pin.timelineId===timelineId && state.fps===pin.fps && item.track===pin.track &&
    !state.tracks?.[item.track]?.locked && item.startFrame===pin.startFrame &&
    item.durationInFrames===pin.durationInFrames && (item.srcInFrame??0)===pin.srcInFrame &&
    (item.playbackRate??1)===pin.playbackRate;
}
