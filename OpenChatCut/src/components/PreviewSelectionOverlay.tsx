import { useEffect, useRef, useState, type RefObject } from 'react';
import type { PlayerRef } from '@remotion/player';
import type { ClipTransform, TimelineItem, TimelineState } from '../editor/types';
import { choosePreviewItem, previewSelectable, gestureMetrics as metrics, gestureTransform, type PreviewTransform as Transform, type PreviewPoint as Point } from '../editor/previewSelection';
import { sampleKeyframes } from '../editor/keyframes';
import { useT } from '../i18n/locale';

type Gesture = {id:string;frame:number;initial:Transform;draft:Transform;baseline:ReturnType<typeof metrics>;pointers:Map<number,Point>;moved:boolean};
type Bounds={left:number;top:number;width:number;height:number};
const props=['x','y','scale','rotation'] as const;
const patchFor=(g:Gesture):ClipTransform=>{
  const patch:ClipTransform={};
  for(const prop of props)if(Math.abs(g.draft[prop]-g.initial[prop])>.00001)patch[prop]=g.draft[prop];
  return patch;
};
function visible(node:HTMLElement,root:HTMLElement){
  for(let n:HTMLElement|null=node;n&&n!==root;n=n.parentElement){
    const style=getComputedStyle(n);
    if(style.display==='none'||style.visibility==='hidden'||Number(style.opacity)===0)return false;
  }
  return true;
}
function hitNodes(root:HTMLElement){
  return Array.from(root.querySelectorAll<HTMLElement>('[data-preview-hit]')).filter(n=>visible(n,root));
}

export function PreviewSelectionOverlay({state,playerRef,onSelect,onCommit,onDraft,onEditText}:{
  state:TimelineState;playerRef:RefObject<PlayerRef|null>;
  onSelect:(id:string|null)=>void;
  onCommit?:(id:string,patch:ClipTransform,localFrame:number)=>void;
  onDraft:(draft:{id:string;patch:ClipTransform}|null)=>void;
  onEditText?:(id:string)=>void;
}){
  const t=useT(),rootRef=useRef<HTMLDivElement>(null);
  const gesture=useRef<Gesture|null>(null);
  const lastTap=useRef<{id:string;at:number;x:number;y:number;pointerType:string}|null>(null);
  const [bounds,setBounds]=useState<Bounds|null>(null);
  const [live,setLive]=useState<Transform|null>(null);
  const stateRef=useRef(state);stateRef.current=state;
  const frameNow=()=>Math.round(playerRef.current?.getCurrentFrame()??0);
  const selected=state.items.find(i=>i.id===state.selectedId);

  // Follow rendered clip geometry (including keyframes) without seeking the player.
  useEffect(()=>{
    const el=rootRef.current,player=playerRef.current;
    if(!el)return;
    let raf=0;
    const update=()=>{
      cancelAnimationFrame(raf);
      raf=requestAnimationFrame(()=>{
        const s=stateRef.current,id=s.selectedId,frame=Math.round(player?.getCurrentFrame()??0),root=el.parentElement;
        const item=s.items.find(i=>i.id===id);
        const node=root&&item&&previewSelectable(s,item,frame)?hitNodes(root).find(n=>n.dataset.previewHit===id):undefined;
        if(!node){setBounds(null);return;}
        const outer=el.getBoundingClientRect(),r=node.getBoundingClientRect();
        const left=Math.max(0,r.left-outer.left),top=Math.max(0,r.top-outer.top);
        const width=Math.min(outer.width,r.right-outer.left)-left,height=Math.min(outer.height,r.bottom-outer.top)-top;
        const next=width>0&&height>0?{left,top,width,height}:null;
        setBounds(old=>JSON.stringify(old)===JSON.stringify(next)?old:next);
      });
    };
    const observer=new ResizeObserver(update);
    observer.observe(el);player?.addEventListener('frameupdate',update);update();
    return()=>{observer.disconnect();player?.removeEventListener('frameupdate',update);cancelAnimationFrame(raf);};
  },[state,playerRef,live]);
  useEffect(()=>()=>onDraft(null),[onDraft]);
  useEffect(()=>{if(gesture.current&&gesture.current.id!==state.selectedId){gesture.current=null;setLive(null);onDraft(null);}},[state.selectedId,onDraft]);

  function hit(e:React.PointerEvent):TimelineItem|undefined{
    const root=rootRef.current?.parentElement;
    if(!root)return;
    const ids=document.elementsFromPoint(e.clientX,e.clientY)
      .filter((n):n is HTMLElement=>n instanceof HTMLElement&&root.contains(n)&&!!n.dataset.previewHit&&visible(n,root))
      .map(n=>n.dataset.previewHit!);
    return choosePreviewItem(stateRef.current,frameNow(),ids);
  }
  function cancel(){
    gesture.current=null;setLive(null);onDraft(null);lastTap.current=null;
  }
  const active=(g:Gesture)=>{
    const s=stateRef.current,item=s.items.find(i=>i.id===g.id);
    return item&&s.selectedId===g.id&&!s.tracks?.[item.track]?.locked&&previewSelectable(s,item,frameNow())&&frameNow()-item.startFrame===g.frame;
  };
  return <div ref={rootRef} className="cc-preview-selection" aria-label={t('Select, move, pinch or rotate a visible clip')}
    onPointerDown={e=>{
      if(e.button!==0||e.pointerType==='mouse'&&!e.isPrimary)return;
      if(gesture.current){
        const g=gesture.current;if(g.pointers.size>=2||!active(g))return;
        e.preventDefault();e.currentTarget.setPointerCapture(e.pointerId);
        g.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});g.moved=true;g.baseline=metrics(g.pointers,g.draft);lastTap.current=null;return;
      }
      const item=hit(e);onSelect(item?.id??null);
      if(!item||stateRef.current.tracks?.[item.track]?.locked||!onCommit)return;
      e.preventDefault();playerRef.current?.pause();
      const localFrame=frameNow()-item.startFrame;
      const base={x:item.transform?.x??0,y:item.transform?.y??0,scale:item.transform?.scale??1,rotation:item.transform?.rotation??0};
      for(const prop of props){const list=item.keyframes?.[prop];if(list?.length)base[prop]=sampleKeyframes(list,localFrame);}
      const pointers=new Map([[e.pointerId,{x:e.clientX,y:e.clientY}]]);
      gesture.current={id:item.id,frame:localFrame,initial:base,draft:{...base},pointers,baseline:metrics(pointers,base),moved:false};
      e.currentTarget.setPointerCapture(e.pointerId);
    }}
    onPointerMove={e=>{
      const g=gesture.current;if(!g?.pointers.has(e.pointerId))return;
      if(!active(g)){cancel();return;}
      g.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      const m=metrics(g.pointers,g.draft),b=g.baseline,rect=e.currentTarget.getBoundingClientRect();
      if(!rect.width||!rect.height)return;
      if(!g.moved&&Math.hypot(m.x-b.x,m.y-b.y)<3)return;
      g.moved=true;
      g.draft=gestureTransform(b,m,rect.width,rect.height);
      setLive(g.draft);onDraft({id:g.id,patch:patchFor(g)});
    }}
    onPointerUp={e=>{
      const g=gesture.current;if(!g?.pointers.has(e.pointerId))return;
      g.pointers.delete(e.pointerId);
      if(g.pointers.size){g.baseline=metrics(g.pointers,g.draft);return;}
      if(active(g)){
        const patch=patchFor(g);
        if(g.moved&&Object.keys(patch).length){onCommit?.(g.id,patch,g.frame);lastTap.current=null;}
        else if(!g.moved){
          const item=stateRef.current.items.find(i=>i.id===g.id),now=Date.now(),last=lastTap.current;
          if(item?.kind==='text'&&last?.id===g.id&&last.pointerType===e.pointerType&&now-last.at<400&&Math.hypot(e.clientX-last.x,e.clientY-last.y)<24){
            onEditText?.(g.id);lastTap.current=null;
          }else lastTap.current={id:g.id,at:now,x:e.clientX,y:e.clientY,pointerType:e.pointerType};
        }
      }
      gesture.current=null;setLive(null);onDraft(null);
    }}
    onPointerCancel={cancel}
    onLostPointerCapture={e=>{if(gesture.current?.pointers.has(e.pointerId))cancel();}}>
    {bounds&&selected&&<div className={'cc-preview-selection-box'+(state.tracks?.[selected.track]?.locked?' locked':'')} style={bounds} aria-hidden="true"/>}
    {live&&<span className="cc-preview-transform-readout">{Math.round(live.scale*100)}% · {Math.round(live.rotation)}°</span>}
  </div>;
}
