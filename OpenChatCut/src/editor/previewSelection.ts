import { isVisualItemKind, timelineTrackIds, trackKind, type TimelineItem, type TimelineState } from './types';

/** Match the rendered composition's media fit; unknown dimensions use the canvas. */
export function previewHitSize(item:TimelineItem, canvasW:number, canvasH:number, fit:TimelineState['fit']){
  if(item.kind==='solid'||!item.width||!item.height)return {width:canvasW,height:canvasH};
  const factor=fit==='cover'?Math.max(canvasW/item.width,canvasH/item.height):Math.min(canvasW/item.width,canvasH/item.height);
  return {width:item.width*factor,height:item.height*factor};
}

export function previewSelectable(state:TimelineState,item:TimelineItem,frame:number):boolean{
  return isVisualItemKind(item.kind)&&timelineTrackIds(state).includes(item.track)&&trackKind(state,item.track)==='video'&&!state.tracks?.[item.track]?.hidden&&frame>=item.startFrame&&frame<item.startFrame+item.durationInFrames;
}

/** IDs are in browser paint/hit order, frontmost first. Locked layers are still
 * selectable for inspection, but only unlocked layers may be transformed. */
export function choosePreviewItem(state:TimelineState,frame:number,ids:readonly string[]):TimelineItem|undefined{
  for(const id of ids){
    const item=state.items.find(i=>i.id===id);
    if(item&&previewSelectable(state,item,frame))return item;
  }
}

export type PreviewTransform=Required<import('./types').ClipTransform>;
export type PreviewPoint={x:number;y:number};
export function gestureMetrics(points:ReadonlyMap<number,PreviewPoint>,transform:PreviewTransform){
  const [a,b]=[...points.values()];
  return {x:b?(a.x+b.x)/2:a.x,y:b?(a.y+b.y)/2:a.y,distance:b?Math.hypot(b.x-a.x,b.y-a.y):0,angle:b?Math.atan2(b.y-a.y,b.x-a.x):0,transform:{...transform}};
}
export function gestureTransform(base:ReturnType<typeof gestureMetrics>,current:ReturnType<typeof gestureMetrics>,width:number,height:number):PreviewTransform{
  const t=base.transform;
  const clamp=(v:number,min:number,max:number)=>Math.max(min,Math.min(max,v));
  const pinching=base.distance>0&&current.distance>0;
  return {x:clamp(t.x+(current.x-base.x)/width*100,-400,400),y:clamp(t.y+(current.y-base.y)/height*100,-400,400),
    scale:clamp(t.scale*(pinching?current.distance/base.distance:1),.05,10),
    rotation:clamp(t.rotation+(pinching?Math.atan2(Math.sin(current.angle-base.angle),Math.cos(current.angle-base.angle))*180/Math.PI:0),-3600,3600)};
}
