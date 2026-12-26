import {showEdits} from './editMotion';
import type { PlayerRef } from '@remotion/player';
import type { TimelineItem,ItemKeyframes } from '../editor/types';
import { selectedIdsOf } from '../editor/types';
type PreviewRef = {current: PlayerRef|null};
const restartTool = {
  name:'restart_editor',
  description:'Save the open project and restart OpenChatCut Desktop into it. Only on explicit user request. Call last, then reconnect and verify openchatcut_status. Session-only inbox and undo history may reset.',
  input_schema:{type:'object',properties:{projectId:{type:'string',description:'Must match the active editor project ID.'}},required:['projectId']},
};
const progressTool={name:'agent_progress',description:'Record a custom status message in the editor activity history. The command lifecycle is tracked independently.',input_schema:{type:'object',properties:{message:{type:'string'},phase:{type:'string',enum:['working','done','error']}},required:['message','phase']}};
function progress(args:Record<string,unknown>){
  const {message,phase}=args;
  if(typeof message!=='string'||message.length>100||!['working','done','error'].includes(String(phase)))throw Error('Invalid status');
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
const capturePreviewTool={
  name:'capture_preview_frame',
  description:'Inspect one displayed desktop timeline frame. For timing-only edits use read_timeline and skip images. Pass frame to pause and seek, and knownPreviewId from a frame you already saw to get a text-only response if unchanged. Captures the live preview without opening the source or rendering a video.',
  input_schema:{
    type:'object',
    properties:{
      frame:{type:'integer',minimum:0,description:'Exact zero-based timeline frame. Omit to inspect the current frame while paused.'},
      knownPreviewId:{type:'string',description:'ID of a preview image you already received. An unchanged view returns metadata only.'},
    },
  },
};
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
import { mergeMcpActivity } from './activity-store';
import { externalActivityFeed, externalTarget } from './externalActivity';
import { resultFailed, type AgentActivity } from './activity-types';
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

async function globalSendResult(id: string, ok: boolean, value: unknown, note?: string): Promise<void> {
  const response = await fetch('/api/external-agent/result', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id, ok, value, note }),
  });
  if (!response.ok && response.status !== 404) throw Error('Unable to deliver command result');
}

type PreviewCapture = Awaited<ReturnType<NonNullable<Window['openChatCutDesktop']>['capturePreviewFrame']>>;
const previewSnapshots = new WeakMap<PreviewRef,{
  doc: ReturnType<AgentContext['getDoc']>;
  frame: number;
  sizeKey: string;
  id: string;
  capture: PreviewCapture;
}>();

async function executeExternalCall(
  call: ExternalCall,
  ctx: AgentContext,
  projectId: string, player: PreviewRef,
  sendResult: typeof globalSendResult = globalSendResult,
): Promise<void> {
  if(call.name==='register_local_video'){
    try {
      const {fileId,name,durationInFrames,width,height}=call.arguments;
      if(typeof fileId!=='string'||!/^[a-f0-9-]{36}$/i.test(fileId)||typeof name!=='string'||
        !Number.isSafeInteger(durationInFrames)||Number(durationInFrames)<1||
        !Number.isSafeInteger(width)||Number(width)<1||!Number.isSafeInteger(height)||Number(height)<1) throw Error('Invalid video metadata');
      const src='/media/uploads/'+fileId+'.mp4';
      const existing=ctx.getDoc().assets.find(a=>a.src===src);
      if(existing) return sendResult(call.id,true,{assetId:existing.id});
      const id=crypto.randomUUID();
      ctx.commands.addAsset({id,name,kind:'video',src,durationInFrames:Number(durationInFrames),width:Number(width),height:Number(height)});
      await nextPaint();
      await saveProject(projectId,ctx.getDoc(),{strict:true});
      return sendResult(call.id,true,{assetId:id});
    } catch(error){return sendResult(call.id,false,String(error));}
  }
  if (call.name !== restartTool.name && call.name !== progressTool.name && call.name !== transcriptTool.name && call.name !== previewTool.name && call.name !== capturePreviewTool.name && call.name !== layersTool.name && call.name !== titleTool.name && !TOOL_SCHEMAS.some((tool) => tool.name === call.name)) {
    await sendResult(call.id, false, `unknown OpenChatCut tool ${call.name}`);
    return;
  }
  try {
    if(call.name===restartTool.name){
      const restart=window.openChatCutDesktop?.restart;
      if(!restart) throw Error('Restart is available in OpenChatCut Desktop only');
      if(call.arguments.projectId!==projectId || !/^[a-f0-9-]{36}$/i.test(projectId)) throw Error('Verify the open project ID before restarting');
      player.current?.pause();
      const doc=ctx.getDoc();
      await saveProject(projectId,doc,{strict:true});
      if(ctx.getDoc()!==doc) throw Error('Project changed while saving. Check the latest state first.');
      await sendResult(call.id,true,{status:'restart requested',projectId});
      await restart(projectId);
      return;
    }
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
      const p=player.current;
      if(!stage||!p||!desktop?.capturePreviewFrame) throw Error('Open the desktop editor preview to capture its visible frame');
      const requested=call.arguments.frame;
      if(requested!==undefined){
        const state=ctx.getState();
        const duration=Math.max(state.fps,...state.items.map(item=>item.startFrame+item.durationInFrames));
        if(typeof requested!=='number'||!Number.isInteger(requested)||requested<0||requested>=duration) throw Error('Frame outside timeline');
        p.pause();
        if(p.getCurrentFrame()!==requested){
          p.seekTo(requested);
          await nextPaint();
          await nextPaint();
        }
      }
      if(p.isPlaying()) throw Error('Pause playback or pass an exact frame before capturing');
      const frame=p.getCurrentFrame();
      if(requested!==undefined&&requested!==frame) throw Error('The preview has not reached the requested frame');
      const doc=ctx.getDoc();
      const bounds=stage.getBoundingClientRect();
      const sizeKey=[bounds.x,bounds.y,bounds.width,bounds.height].join(':');
      const prior=previewSnapshots.get(player);
      const valid=prior?.doc===doc&&prior.frame===frame&&prior.sizeKey===sizeKey;
      const metadata={frame,timelineId:doc.activeTimelineId,projectId};
      if(valid&&call.arguments.knownPreviewId===prior.id){
        return sendResult(call.id,true,{...metadata,previewId:prior.id,unchanged:true});
      }
      const capture=valid ? prior.capture : await desktop.capturePreviewFrame({
        x:bounds.left,y:bounds.top,width:bounds.width,height:bounds.height,
      });
      if(p.isPlaying()||frame!==p.getCurrentFrame()||doc!==ctx.getDoc()){
        throw Error('The preview changed during capture. Pause and try the requested frame again.');
      }
      const previewId=valid ? prior.id : crypto.randomUUID();
      previewSnapshots.set(player,{doc,frame,sizeKey,id:previewId,capture});
      return sendResult(call.id,true,{...metadata,previewId,reused:valid,
        mimeType:capture.mimeType,width:capture.width,height:capture.height,
        __images:[{base64:capture.base64,mimeType:capture.mimeType,frame}]});
    }
    const before=ctx.getState();
    const beforeDoc=ctx.getDoc();
    const timelineId=beforeDoc.activeTimelineId;
    const result = call.name===transcriptTool.name ? attachCaptions(ctx,call.arguments) : call.name===layersTool.name ? addLayers(ctx,call.arguments) : call.name === titleTool.name ? overlay(ctx,call.arguments) : await executeTool(call.name, call.arguments, ctx);
    if (resultFailed(result)) throw Error(result && typeof result === 'object' && 'error' in result ? String(result.error) : 'The editor rejected this command');
    if(call.name==='read_timeline') return sendResult(call.id,true,result);
    await nextPaint();
    const afterDoc=ctx.getDoc();
    if (afterDoc !== beforeDoc) {
      if (timelineId===afterDoc.activeTimelineId) {
        const after=ctx.getState();
        requestAnimationFrame(()=>showEdits(before,after));
      }
      try { await saveProject(projectId, afterDoc, {strict:true}); }
      catch { throw Error('Edit may be applied in memory but project saving failed; inspect before retrying'); }
    }
    await sendResult(call.id, true, result);
  } catch (error) {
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
    const feed = externalActivityFeed(projectId, rows => {
      if (!controller.signal.aborted) mergeMcpActivity(projectId, rows);
    });
    const dispatch = async (call: ExternalCall, localResult?: typeof globalSendResult) => {
      const ctx = ctxRef.current;
      const note = externalTarget(call.name, call.arguments ?? {}, ctx.getState(), player.current?.getCurrentFrame() ?? 0);
      const finish = feed.start(call.id, call.name, note, !!localResult);
      let completed = false;
      try {
        await executeExternalCall(call, ctx, projectId, player, async (id, ok, value) => {
          await (localResult ?? globalSendResult)(id, ok, value, note);
          completed = true;
          finish(ok);
        });
      } finally {
        if (!completed) finish(false);
      }
    };
    const run = async () => {
      while (!controller.signal.aborted) {
        try {
          const registered = await fetch('/api/external-agent/register', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ projectId, editorId, tools: [restartTool,progressTool,transcriptTool,previewTool,capturePreviewTool,layersTool,titleTool,...TOOL_SCHEMAS] }),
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
            const call=await response.json() as ExternalCall;
            if(controller.signal.aborted) return;
            await dispatch(call);
          }
        } catch {
          if (!controller.signal.aborted) await retryDelay();
        }
      }
    };
    const monitor = async () => {
      while (!controller.signal.aborted) {
        try {
          const r = await fetch('/api/external-agent/activity?projectId='+encodeURIComponent(projectId)+'&editorId='+encodeURIComponent(editorId), { signal: controller.signal });
          if (r.ok) {
            const data = await r.json() as { entries: AgentActivity[] };
            if (!controller.signal.aborted) feed.receive(data.entries);
          }
        } catch { /* retry on next interval */ }
        await new Promise<void>(resolve => setTimeout(resolve, 600));
      }
    };
    const local = async () => {
      const desktop=window.openChatCutDesktop;
      if(!desktop?.localPoll || !desktop.localResult) return;
      while(!controller.signal.aborted){
        try {
          const call=await desktop.localPoll!(projectId);
          if (call && controller.signal.aborted) {
            await desktop.localResult!(projectId, call.id, false, 'Editor switched before this command started');
            return;
          }
          if(call){
            // Restart and preview captures require their normal desktop lifecycle.
            await dispatch(call,
              (_id,ok,value)=>desktop.localResult!(projectId,call.id,ok,value));
          }
        } catch { /* retry polling */ }
        await new Promise<void>(resolve=>setTimeout(resolve,500));
      }
    };
    void local();
    void run();
    void monitor();
    return () => { delete document.documentElement.dataset.editorId; controller.abort(); };
  }, [projectId, player]);
}



