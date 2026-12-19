import {showEdits} from './editMotion';
import type { PlayerRef } from '@remotion/player';
import type { TimelineItem,ItemKeyframes } from '../editor/types';
import { selectedIdsOf } from '../editor/types';
type PreviewRef = {current: PlayerRef|null};
const progressTool={name:'agent_progress',description:'Show a temporary animated editing status in the desktop UI only. Finish with done or error.',input_schema:{type:'object',properties:{message:{type:'string'},phase:{type:'string',enum:['working','done','error']}},required:['message','phase']}};
function progress(args:Record<string,unknown>){
  const {message,phase}=args;
  if(typeof message!=='string'||message.length>100||!['working','done','error'].includes(String(phase)))throw Error('Invalid status');
  document.getElementById('cc-edit-progress')?.remove();
  const node=document.createElement('div');
  node.id='cc-edit-progress';
  node.style.cssText='position:absolute;inset:0;background:#151c22;color:#daf5f1;overflow:hidden;white-space:nowrap;text-overflow:ellipsis';
  node.textContent=String(message);
  const line=document.createElement('div');
  line.style.cssText='position:absolute;bottom:0;left:0;width:100%;height:2px;background:'+(phase==='error'?'#ff8369':'#55e7ca');
  node.append(line);
  document.getElementById('cc-status-host')?.append(node);
  if(phase==='working'&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    line.style.width='38%';
    line.animate([{transform:'translateX(-100%)'},{transform:'translateX(265%)'}],{duration:1200,iterations:Infinity,easing:'ease-in-out'});
  }
  // Keep active work visible until the operation actually finishes. Do not let
  // an old completion timer remove a newer operation's status.
  if(phase!=='working')setTimeout(()=>{if(node.isConnected)node.remove();},4000);
}
const transcriptTool={name:'attach_local_captions',description:'Attach local transcript words [startMs,endMs,text] to one clip and enable editable word highlights. Requires empty transcript and captions.',input_schema:{type:'object',properties:{timelineId:{type:'string'},clipId:{type:'string'},words:{type:'array',items:{type:'array'}}},required:['timelineId','clipId','words']}};
function attachCaptions(ctx:AgentContext,args:Record<string,unknown>){
  const s=ctx.getState();
  const clip=s.items.find(i=>i.id===args.clipId);
  if(ctx.getDoc().activeTimelineId!==args.timelineId||!clip||!['video','audio'].includes(clip.kind)||s.tracks?.[clip.track]?.locked||clip.transcript?.length||s.captions)throw Error('Check active clip, lock, transcript and captions');
  if(!Array.isArray(args.words)||!args.words.length||args.words.length>50000)throw Error('Invalid words');
  let last=0;
  const transcript=args.words.map(([start,end,text])=>{
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<last||end<=start||typeof text!=='string'||!text.trim()||text.length>160)throw Error('Invalid word or timing');
    last=start;
    return {start,end,text};
  });
  ctx.commands.applyState({...s,items:s.items.map(i=>i===clip?{...i,transcript}:i),
    captions:{enabled:true,template:'tiktok',pacing:'phrase',sourceItemId:clip.id,
      styleOverride:{fontFamily:'Segoe UI',fontSize:.057,fontWeight:900,wordsPerPage:4,highlightBackground:'#FFCD38',highlightColor:'#121722',color:'#FFFFFF',strokeWidth:1.5,strokeColor:'#151822',textShadow:'0 3px 6px #0009'}}});
  return {clipId:clip.id,words:transcript.length};
}
const previewTool={name:'live_preview',description:'Demo agent cursor motion without editing (demo), inspect, play or pause the active sequence at a timeline frame.',input_schema:{type:'object',properties:{action:{type:'string',enum:['status','play','pause','demo']},frame:{type:'integer'}},required:['action']}};
const capturePreviewTool={name:'capture_preview_frame',description:'Return an image of the frame already visible in the connected desktop editor preview. Does not seek, extract a source frame, or save a file. Use this to visually inspect the current playhead frame.',input_schema:{type:'object',properties:{}}};
const layersTool={name:'add_title_layers',description:'Set captionTrack=true for sequential animated captions on one editable lane. Add editable text or solid layers together, front first. Curves map x,y,scale,opacity,rotation to arrays of local [frame,value] pairs.',input_schema:{type:'object',properties:{timelineId:{type:'string'},requestId:{type:'string'},captionTrack:{type:'boolean'},layers:{type:'array',items:{type:'object',properties:{text:{type:'string'},color:{type:'string'},size:{type:'number'},start:{type:'integer'},duration:{type:'integer'},curves:{type:'object'}},required:['color','start','duration']}}},required:['timelineId','requestId','layers']}};
function addLayers(ctx:AgentContext,args:Record<string,unknown>){
  const {timelineId,requestId,layers}=args;
  const state=ctx.getState();
  if(timelineId!==ctx.getDoc().activeTimelineId || typeof requestId!=='string'||!/^[a-z0-9-]{1,64}$/i.test(requestId)||!Array.isArray(layers)||!layers.length||layers.length>(args.captionTrack===true?128:32)) throw Error('Invalid sequence or layers');
  const tracks={...state.tracks};
  const added=layers.map(({text,color,size=100,start,duration,curves={}},n):TimelineItem=>{
    const id='layer_'+requestId+'_'+n,track='track_'+id;
    if(state.items.some(i=>i.id===id)||tracks[track]||!Number.isInteger(start)||start<0||!Number.isInteger(duration)||duration<1||start+duration>state.fps*3600||typeof color!=='string'||!/^#[0-9a-f]{6}$/i.test(color)||!Number.isFinite(size)||size<1||size>1200||(text!==undefined&&(typeof text!=='string'||!text.trim()||text.length>256))) throw Error('Invalid or duplicate layer');
    const keyframes:ItemKeyframes={};
    for(const [prop,points] of Object.entries(curves)){
      if(!['x','y','scale','rotation','opacity'].includes(prop)||!Array.isArray(points)||points.length>256) throw Error('Invalid curve');
      let last=-1;
      keyframes[prop as keyof ItemKeyframes]=points.map(([frame,value])=>{
        if(!Number.isInteger(frame)||frame<=last||frame>=duration||!Number.isFinite(value)||Math.abs(value)>3600) throw Error('Invalid keyframe');
        last=frame;
        return {frame,value,easing:'easeInOut' as const};
      });
    }
    tracks[track]={kind:'video'};
    return {id,track,kind:text?'text':'solid',name:text||color,startFrame:start,durationInFrames:duration,width:1920,height:1080,keyframes,props:text?{text,color,fontSize:size,fontWeight:800,align:'center'}:{color}};
  });
  if(args.captionTrack===true){
    const lane=added[0].track;
    let end=0;
    for(const item of added){
      if(item.kind!=='text'||item.startFrame<end)throw Error('Expected ordered, non-overlapping text captions');
      end=item.startFrame+item.durationInFrames;
      if(item.track!==lane)delete tracks[item.track];
      item.track=lane;
    }
    tracks[lane]={kind:'video',name:'Animated captions'};
  }
  ctx.commands.applyState({...state,tracks,trackOrder:[...new Set(added.map(i=>i.track)),...timelineTrackIds(state)],items:[...state.items,...added]});
  return added.map(i=>i.id);
}
import { timelineTrackIds } from '../editor/types';
const titleTool = {
  name: 'overlay_clip_text', description: 'Add editable text on a new layer for exactly one clip. Use a unique requestId.',
  input_schema:{type:'object',properties:{clipId:{type:'string'},text:{type:'string'},requestId:{type:'string'}},required:['clipId','text','requestId']}
};
function overlay(ctx:AgentContext,args:Record<string,unknown>){
  const state=ctx.getState();
  const clip=state.items.find(i=>i.id===args.clipId);
  const {text,requestId}=args;
  if(!clip || typeof text!=='string'||!text.trim()||text.length>250||typeof requestId!=='string'||!/^[a-z0-9-]{1,64}$/i.test(requestId)) throw Error('Invalid clip, text or request ID');
  const id='title_'+requestId,track='track_'+id;
  if(state.items.some(i=>i.id===id)) return {id,existing:true};
  ctx.commands.applyState({...state,trackOrder:[track,...timelineTrackIds(state)],tracks:{...state.tracks,[track]:{kind:'video'}},
    items:[...state.items,{id,track,kind:'text',name:text,startFrame:clip.startFrame,durationInFrames:clip.durationInFrames,width:1920,height:1080,
    props:{text,fontSize:140,color:'#ffdc45',fontWeight:800,align:'center'}}]});
  return {id,track};
}
import { useEffect, useRef } from 'react';
import type { AgentContext } from './context';
import { executeTool, TOOL_SCHEMAS } from './tools';
import { saveProject } from '../persist/projectStore';

interface ExternalCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

const nextPaint = () => new Promise<void>((resolve) => {
  // Background tabs suspend animation frames. Keep the MCP queue moving.
  const timer = window.setTimeout(resolve, 300);
  requestAnimationFrame(() => { window.clearTimeout(timer); resolve(); });
});
const retryDelay = () => new Promise<void>((resolve) => setTimeout(resolve, 1_000));

async function sendResult(id: string, ok: boolean, value: unknown): Promise<void> {
  await fetch('/api/external-agent/result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ok, value }),
  });
}

async function executeExternalCall(
  call: ExternalCall,
  ctx: AgentContext,
  projectId: string, player: PreviewRef,
): Promise<void> {
  if (call.name !== progressTool.name && call.name !== transcriptTool.name && call.name !== previewTool.name && call.name !== capturePreviewTool.name && call.name !== layersTool.name && call.name !== titleTool.name && !TOOL_SCHEMAS.some((tool) => tool.name === call.name)) {
    await sendResult(call.id, false, `unknown OpenChatCut tool ${call.name}`);
    return;
  }
  try {
    if(call.name===progressTool.name){progress(call.arguments);return sendResult(call.id,true,{shown:true});}
    if(call.name===previewTool.name){
      const p=player.current, {action,frame}=call.arguments, state=ctx.getState();
      if(action==='demo') return sendResult(call.id,true,{visibleTargets:showEdits(state,state,true)});
      if(!p && action!=='status') throw Error('Player unavailable');
      const duration=Math.max(state.fps,...state.items.map(i=>i.startFrame+i.durationInFrames));
      if(p && (action==='play'||action==='pause')){
        if(frame!==undefined){
          if(typeof frame!=='number'||!Number.isInteger(frame)||frame<0||frame>=duration) throw Error('Frame outside timeline');
          p.seekTo(frame);
        }
        if(action==='play') p.play(); else p.pause();
      }
      await sendResult(call.id,true,{timeline:ctx.getDoc().activeTimelineId,selected:selectedIdsOf(state),duration,frame:p?.getCurrentFrame()??0,playing:p?.isPlaying()??false});
      return;
    }
    if(call.name===capturePreviewTool.name){
      const stage=document.querySelector('.cc-preview-stage');
      const desktop=window.openChatCutDesktop;
      if(!stage||!desktop?.capturePreviewFrame) throw Error('Open the desktop editor preview to capture its visible frame');
      const bounds=stage.getBoundingClientRect();
      const capture=await desktop.capturePreviewFrame({x:bounds.left,y:bounds.top,width:bounds.width,height:bounds.height});
      const frame=player.current?.getCurrentFrame()??0;
      return sendResult(call.id,true,{frame,mimeType:capture.mimeType,width:capture.width,height:capture.height,__images:[{base64:capture.base64,mimeType:capture.mimeType,frame}]});
    }
    // Every mutating MCP command reports its real lifecycle in the footer.
    // Read-only calls do not claim to edit the project.
    const readOnly = new Set(['read_timeline','get_project','get_item','list_items','list_assets','list_tracks','inspect_item','get_timeline','get_media_info']);
    const autoStatus = !readOnly.has(call.name);
    const actionLabel: Record<string,string> = {
      split_item:'Splitting clip',edit_item:'Editing clip',add_title_layers:'Adding animated titles',
      overlay_clip_text:'Applying text overlay',attach_local_captions:'Adding captions',
      edit_captions:'Editing captions',add_media_item:'Adding media',add_transition:'Applying transition',
      add_effect:'Applying effect',set_item_keyframe:'Applying animation',animate_clip:'Applying animation',
      set_clip_transform:'Transforming clip',add_text_clip:'Adding editable text',
    };
    if(autoStatus)progress({message:(actionLabel[call.name]??call.name.replace(/_/g,' '))+'…',phase:'working'});
    const before=ctx.getState();
    const timelineId=ctx.getDoc().activeTimelineId;
    const result = call.name===transcriptTool.name ? attachCaptions(ctx,call.arguments) : call.name===layersTool.name ? addLayers(ctx,call.arguments) : call.name === titleTool.name ? overlay(ctx,call.arguments) : await executeTool(call.name, call.arguments, ctx);
    if(result && typeof result === 'object' && ('error' in result && result.error || 'ok' in result && result.ok === false)) {
      throw Error('error' in result ? String(result.error) : 'The editor rejected this command');
    }
    if(call.name==='read_timeline') return sendResult(call.id,true,result);
    await nextPaint();
    if(timelineId===ctx.getDoc().activeTimelineId){
      const after=ctx.getState();
      requestAnimationFrame(()=>showEdits(before,after));
    }
    await saveProject(projectId, ctx.getDoc());
    if(autoStatus)progress({message:(actionLabel[call.name]??call.name.replace(/_/g,' '))+' complete',phase:'done'});
    await sendResult(call.id, true, result);
  } catch (error) {
    if(document.getElementById('cc-edit-progress'))progress({message:call.name.replace(/_/g,' ')+' failed. Check agent chat.',phase:'error'});
    await sendResult(call.id, false, error instanceof Error ? error.message : String(error));
  }
}

export function useExternalAgentBridge(ctx: AgentContext, projectId: string, player: PreviewRef): void {
  const ctxRef = useRef(ctx);
  ctxRef.current = ctx;
  useEffect(() => {
    const controller = new AbortController();
    const editorId = crypto.randomUUID();
    document.documentElement.dataset.editorId=editorId;
    const run = async () => {
      while (!controller.signal.aborted) {
        try {
          const registered = await fetch('/api/external-agent/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectId, editorId, tools: [progressTool,transcriptTool,previewTool,capturePreviewTool,layersTool,titleTool,...TOOL_SCHEMAS] }),
            signal: controller.signal,
          });
          if (!registered.ok) throw new Error(`registration failed: HTTP ${registered.status}`);
          while (!controller.signal.aborted) {
            const response = await fetch(
              `/api/external-agent/poll?projectId=${encodeURIComponent(projectId)}&editorId=${encodeURIComponent(editorId)}`,
              { signal: controller.signal },
            );
            if (response.status === 204) continue;
            if (!response.ok) throw new Error(`poll failed: HTTP ${response.status}`);
            await executeExternalCall(await response.json() as ExternalCall, ctxRef.current, projectId, player);
          }
        } catch {
          if (!controller.signal.aborted) await retryDelay();
        }
      }
    };
    void run();
    return () => { delete document.documentElement.dataset.editorId; controller.abort(); document.getElementById('cc-edit-progress')?.remove(); };
  }, [projectId]);
}



