import type {TimelineState} from '../editor/types';

type Change = {id:string; name:string; action:string};
export function changedClips(before:TimelineState,after:TimelineState):Change[]{
  const old=new Map(before.items.map(i=>[i.id,i]));
  const changes:Change[]=[];
  for(const item of after.items){
    const prior=old.get(item.id);
    if(prior===item || (prior && JSON.stringify(prior)===JSON.stringify(item))) continue;
    const action=!prior?'Add':prior.track!==item.track||prior.startFrame!==item.startFrame?'Move':
      prior.durationInFrames!==item.durationInFrames?'Trim':'Edit';
    changes.push({id:item.id,name:item.name||item.kind,action});
  }
  return changes;
}
export function showEdits(before:TimelineState,after:TimelineState,demo=false){
  if(typeof document==='undefined'||document.hidden)return 0;
  const changes=demo?after.items.map(i=>({id:i.id,name:i.name||i.kind,action:'Preview'})):changedClips(before,after);
  const scroller=document.querySelector<HTMLElement>('[data-edit-viewport]');
  if(!changes.length||!scroller)return 0;
  const origin=document.querySelector('.studio-route')?.getBoundingClientRect();
  const sx=origin?origin.left+origin.width*.55:60,sy=origin?origin.top:100;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clips=new Map(Array.from(document.querySelectorAll<HTMLElement>('[data-edit-clip]'),el=>[el.dataset.editClip,el] as const));
  const firstTarget=changes.map(change=>clips.get(change.id)).find(Boolean);
  if(!demo&&firstTarget){
    const bounds=scroller.getBoundingClientRect(),rect=firstTarget.getBoundingClientRect();
    const left=bounds.left+Number(scroller.dataset.editViewport||0);
    if(rect.bottom<=bounds.top+32||rect.top>=bounds.bottom){
      scroller.scrollTop+=rect.top-bounds.top-scroller.clientHeight/2+rect.height/2;
    }
    if(rect.right<=left||rect.left>=bounds.right){
      scroller.scrollLeft+=rect.left-left-(bounds.right-left)/3;
    }
  }
  const viewport=scroller.getBoundingClientRect();
  let count=0;
  for(const change of changes){
    const el=clips.get(change.id);
    if(!el)continue;
    const rect=el.getBoundingClientRect();
    const left=Math.max(rect.left,viewport.left+Number(el.closest<HTMLElement>('[data-edit-viewport]')?.dataset.editViewport||0));
    const right=Math.min(rect.right,viewport.right),top=Math.max(rect.top,viewport.top+32),bottom=Math.min(rect.bottom,viewport.bottom);
    if(right<=left||bottom<=top)continue;
    const delay=count++*260;
    const duration=change.action==='Add'||change.action==='Move'?3400:1150;
    const x=Math.min(left+65,(left+right)/2),y=(top+bottom)/2;
    el.animate([{outline:'2px solid #5affdc',outlineOffset:'-2px',filter:'brightness(1.5)'},{outline:'2px solid transparent',outlineOffset:'-2px',filter:'brightness(1)'}],{duration:850,delay:reduced?0:delay+duration*.61});
    if(!reduced){
      const cursor=document.createElement('div');
      cursor.setAttribute('aria-hidden','true');
      cursor.style.cssText='position:fixed;left:0;top:0;z-index:10000;pointer-events:none;display:flex;gap:5px;align-items:flex-start;filter:drop-shadow(0 4px 6px #0008);transform-origin:0 0';
      const arrow=document.createElement('div');
      arrow.style.cssText='width:21px;height:25px;background:#60ffdc;clip-path:polygon(0 0,100% 53%,59% 60%,43% 100%)';
      const badge=document.createElement('div');
      badge.style.cssText='margin-top:12px;max-width:180px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;padding:7px 12px;border:1px solid #afffed;background:linear-gradient(110deg,#60ffdc,#78caff);border-radius:4px 14px 14px 14px;font:600 12px Segoe UI;color:#052532';
      badge.textContent='✦ '+change.action+' · '+change.name;
      cursor.append(arrow,badge);
      if(change.action==='Add'||change.action==='Move'){
        const ghost=document.createElement('div');
        ghost.style.cssText='position:absolute;left:10px;top:-41px;width:146px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;padding:8px 10px;border:1px solid #8fffe7;border-radius:5px;background:#144b49;color:#eaffff;font:600 12px Segoe UI;box-shadow:0 4px 12px #0009';
        ghost.textContent=change.name;
        cursor.append(ghost);
        ghost.animate([{opacity:1},{opacity:1,offset:.62},{opacity:0,offset:.74},{opacity:0}],{duration,delay,fill:'both'});
      }
      document.body.append(cursor);
      const pose=(a:number,b:number,angle:number,scale:number)=>`translate3d(${a}px,${b}px,0) rotate(${angle}deg) scale(${scale})`;
      const motion=cursor.animate([
        {transform:pose(sx,sy,0,.5),opacity:0,offset:0},
        {transform:pose(sx+20,sy-20,-5,1),opacity:1,offset:.12},
        {transform:pose((sx+x)/2,Math.min(sy,y)-62,-7,1.05),offset:.36},
        {transform:pose(x,y,0,1),offset:.61},
        {transform:pose(x,y,0,.84),offset:.66},
        {transform:pose(x,y,0,1),opacity:1,offset:.81},
        {transform:pose(x,y-12,0,.92),opacity:0}
      ],{duration,delay,fill:'both',easing:'linear'});
      motion.finished.then(()=>cursor.remove(),()=>cursor.remove());
    }
    if(count===4)break;
  }
  return count;
}
