import type Anthropic from '@anthropic-ai/sdk';
import type { AgentContext } from '../context';
import type { AtomicAction } from '../../editor/reduce';

type Args=Record<string,unknown>;
const itemId={type:'string'};
const action={type:'string',enum:['apply','clear']};
const region={type:'object',properties:{x:{type:'number'},y:{type:'number'},width:{type:'number'},height:{type:'number'}},required:['x','y','width','height']};
export const ADVANCED_SCHEMAS:Anthropic.Tool[]=[
  {name:'remove_background',description:'Apply or clear local AI subject segmentation (rembg U2-Net) on uploaded still image/video. Video max 300 source frames; requires Python rembg[cpu]. Keeps original audio; alpha proxy. Not compatible with GL effects or stabilization.',input_schema:{type:'object',properties:{itemId,action},required:['itemId','action']}},
  {name:'set_continuous_speed_curve',description:'Render a non-destructive continuous variable speed curve for an uploaded video. Knots use normalized source time 0..1, rates 0.1..8, linear interpolation. Same-track ripple; pitch-preserving audio approximated in short intervals. Clear restores an unmodified rendered clip.',input_schema:{type:'object',properties:{itemId,action,knots:{type:'array',items:{type:'object',properties:{position:{type:'number'},rate:{type:'number'}},required:['position','rate']}}},required:['itemId','action']}},
  {name:'track_motion',description:'Track a textured region on an untransformed, normal-speed video, applying x/y motion keyframes to a separate visual overlay with the exact same timeline span. Region x/y/width/height normalized to source image. Stops on low confidence; partial results require allowPartial. Existing position keyframes require replace=true.',input_schema:{type:'object',properties:{itemId,targetItemId:itemId,region,stride:{type:'integer'},confidence:{type:'number'},allowPartial:{type:'boolean'},replace:{type:'boolean'}},required:['itemId','targetItemId','region']}},
];
export const ADVANCED_NAMES=new Set(ADVANCED_SCHEMAS.map(s=>s.name));
async function processMedia(p:Args){
  const response=await fetch('/api/advanced-edit',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(p)});
  const value=await response.json();
  if(!response.ok||!value.ok)throw Error(value.error??'Media processing failed');
  return value;
}
export async function executeAdvanced(name:string,args:Args,ctx:AgentContext):Promise<unknown>{
  try{
    const state=ctx.getState(),timeline=ctx.getDoc().activeTimelineId,item=state.items.find(i=>i.id===args.itemId);
    if(!item||!item.src||state.tracks?.[item.track]?.locked)return {error:'Select an unlocked uploaded clip'};
    const verify=(id:string,original:unknown)=>{
      const s=ctx.getState(),live=s.items.find(i=>i.id===id);
      if(ctx.getDoc().activeTimelineId!==timeline||!live||JSON.stringify(live)!==JSON.stringify(original)||s.tracks?.[live.track]?.locked||s.fps!==state.fps||s.width!==state.width||s.height!==state.height||s.fit!==state.fit)throw Error('Timeline or clip changed during processing; result not attached');
    };
    const common={src:item.src,fps:state.fps,start:item.srcInFrame??0,frames:item.durationInFrames};
    if(name==='remove_background'){
      if(!['image','video'].includes(item.kind))return {error:'Image or video required'};
      if(args.action==='clear'){ctx.commands.batch([{type:'setCutout',id:item.id,src:null}],'Restore background');return {ok:true,itemId:item.id};}
      if(args.action!=='apply'||item.stabilizedSrc||item.effects?.length||item.transcript?.length)return {error:'Remove stabilization, WebGL effects or transcript edits before background removal'};
      const result=await processMedia({...common,mode:'background',kind:item.kind});verify(item.id,item);
      ctx.commands.batch([{type:'setCutout',id:item.id,src:result.path}],'Remove background');
      return {ok:true,itemId:item.id,cutoutSrc:result.path};
    }
    if(name==='set_continuous_speed_curve'){
      if(item.kind!=='video'||item.cutoutSrc||item.stabilizedSrc||item.denoisedSrc||item.transcript?.length||item.zoom||item.fadeInFrames||item.fadeOutFrames||Object.keys(item.keyframes??{}).length)return {error:'Use an unanimated video without fades, transcript or visual/audio proxies'};
      const checkNeighbors=()=>{const s=ctx.getState();if(s.transitions?.some(t=>t.incomingItemId===item.id||t.outgoingItemId===item.id)||s.items.some(i=>i.id!==item.id&&i.track===item.track&&i.startFrame<item.startFrame+item.durationInFrames&&i.startFrame+i.durationInFrames>item.startFrame))throw Error('Remove transitions and resolve same-track overlap first');};
      checkNeighbors();
      if(args.action==='clear'){
        const c=item.speedCurve;if(!c||item.srcInFrame||item.durationInFrames!==c.renderedDuration||(item.playbackRate??1)!==1)return {error:'Restore requires the full untrimmed curve clip at 1×; otherwise undo or reinsert original'};
        ctx.commands.batch([{type:'setSpeedCurve',id:item.id,src:c.originalSrc,duration:c.originalDuration,sourceStart:c.originalStart,rate:c.originalRate,curve:undefined}],'Restore original speed');
        return {ok:true,itemId:item.id};
      }
      if(args.action!=='apply'||item.speedCurve)return {error:'Clear the existing curve before applying another'};
      const knots=args.knots as {position:number;rate:number}[];
      const originalRate=item.playbackRate??1;
      const result=await processMedia({...common,frames:Math.round(item.durationInFrames*originalRate),mode:'speed',knots});verify(item.id,item);checkNeighbors();
      ctx.commands.batch([{type:'setSpeedCurve',id:item.id,src:result.path,duration:result.durationInFrames,sourceStart:0,rate:1,curve:{originalSrc:item.src,originalStart:common.start,originalDuration:item.durationInFrames,originalRate,renderedDuration:result.durationInFrames,knots}}],'Apply continuous speed curve');
      return {ok:true,itemId:item.id,durationInFrames:result.durationInFrames,src:result.path};
    }
    if(name==='track_motion'){
      const target=state.items.find(i=>i.id===args.targetItemId);
      if(item.kind!=='video'||item.cutoutSrc||item.stabilizedSrc||item.speedCurve||item.transcript?.length||item.zoom||item.effects?.length||item.filters?.flipX||item.filters?.flipY||Object.keys(item.transform??{}).length||Object.keys(item.keyframes??{}).length||(item.playbackRate??1)!==1)return {error:'Tracking requires an untransformed normal-speed video'};
      if(!target||target.id===item.id||target.track===item.track||target.kind==='audio'||state.tracks?.[target.track]?.locked||target.startFrame!==item.startFrame||target.durationInFrames!==item.durationInFrames)return {error:'Choose an unlocked visual overlay on another track with the same start and duration'};
      if((target.keyframes?.x?.length||target.keyframes?.y?.length)&&args.replace!==true)return {error:'Existing position keyframes; set replace=true to overwrite'};
      const result=await processMedia({...common,mode:'track',region:args.region,stride:args.stride??Math.max(1,Math.ceil(common.frames/300)),confidence:args.confidence??.65});
      verify(item.id,item);verify(target.id,target);
      if(!result.complete&&args.allowPartial!==true)return {error:'Tracking lost confidence; no changes applied',points:result.points};
      if(result.points.length<2)return {error:'Insufficient reliable tracking points'};
      const scale=state.fit==='cover'?Math.max(state.width/result.width,state.height/result.height):Math.min(state.width/result.width,state.height/result.height);
      const origin=result.points[0],actions:AtomicAction[]=[{type:'clearKeyframes',id:target.id,prop:'x'},{type:'clearKeyframes',id:target.id,prop:'y'}];
      for(const p of result.points){
        actions.push({type:'setKeyframe',id:target.id,prop:'x',frame:p.frame,value:(target.transform?.x??0)+(p.x-origin.x)*result.width*scale/state.width*100,easing:'linear'},{type:'setKeyframe',id:target.id,prop:'y',frame:p.frame,value:(target.transform?.y??0)+(p.y-origin.y)*result.height*scale/state.height*100,easing:'linear'});
      }
      ctx.commands.batch(actions,'Apply motion tracking');
      return {ok:true,itemId:item.id,targetItemId:target.id,complete:result.complete,points:result.points};
    }
    return {error:'Unknown advanced command'};
  }catch(e){return {error:e instanceof Error?e.message:String(e)};}
}
