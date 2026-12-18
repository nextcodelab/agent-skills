import {useEffect,useRef,useState} from 'react';
import type {AgentContext} from '../agent/context';
import type {TranscriptWord} from '../transcript/types';
import {buildReels,moments,reelSources,type Moment} from './reels';
import './local-library.css';

// Reuse the last four analyses while switching tabs in this editor.
const analyses=new WeakMap<AgentContext,Map<string,TranscriptWord[]>>();
const clock=(f:number,fps:number)=>Math.floor(f/fps/60)+':'+(f/fps%60).toFixed(2).padStart(5,'0');
type Props={visible:boolean;ctx:AgentContext;zone:()=>{inFrame:number|null;outFrame:number|null}|undefined;pause:()=>void};
export function ReelsPanel({ctx,zone,pause,visible}:Props){
  const state=ctx.getState();
  const videos=reelSources(ctx.getDoc());
  const [id,setId]=useState(state.selectedId??'');
  useEffect(()=>{if(videos.some(i=>i.id===state.selectedId))setId(state.selectedId!);},[state.selectedId]);
  const clip=videos.find(i=>i.id===id)??videos[0];
  if(!clip)return <section className="local-shelf"><strong>Reels</strong><p>Reels lists videos that are in both My Media and this sequence. Import a video and drag it onto the timeline to get started.</p></section>;
  return <section className="local-shelf" style={{overflowY:'auto'}}>
    <div className="ls-bar"><strong>Reels</strong><small>Local · FFmpeg + Whisper</small></div>
    <select aria-label="Source video" value={clip.id} onChange={e=>setId(e.target.value)} style={{width:'100%'}}>
      {videos.map(v=><option key={v.id} value={v.id}>{v.name} · {clock(v.startFrame,state.fps)}</option>)}
    </select>
    <ReelWork visible={visible} key={[ctx.getDoc().activeTimelineId,clip.id,clip.startFrame,clip.durationInFrames,clip.srcInFrame,clip.playbackRate,clip.src,state.fps].join(':')} ctx={ctx} zone={zone} pause={pause} clipId={clip.id}/>
  </section>;
}
function ReelWork({ctx,zone,pause,clipId,visible}:Props&{clipId:string}){
  const {fps,items}=ctx.getState();
  const clip=items.find(i=>i.id===clipId)!;
  const [seconds,setSeconds]=useState(30),[count,setCount]=useState(3);
  const [cc,setCC]=useState(true),[vertical,setVertical]=useState(true);
  const [language,setLanguage]=useState('en');
  const [rows,setRows]=useState<Moment[]>([]);
  const [busy,setBusy]=useState(false),[note,setNote]=useState('');
  const [preview,setPreview]=useState<Moment>();
  const video=useRef<HTMLVideoElement>(null);
  useEffect(()=>{if(!visible){video.current?.pause();setPreview(undefined);}},[visible]);
  const controller=useRef<AbortController|null>(null);
  const key=JSON.stringify([clip.src,clip.srcInFrame,clip.durationInFrames,clip.playbackRate,fps,language]);
  const cache=useRef<TranscriptWord[]>(analyses.get(ctx)?.get(key)??[]);
  const rate=clip.playbackRate??1;
  const time=(f:number)=>((clip.srcInFrame??0)+(f-clip.startFrame)*rate)/fps;
  useEffect(()=>()=>controller.current?.abort(),[]);
  useEffect(()=>{
    const el=video.current;
    if(!preview||!el)return;
    pause();
    el.currentTime=time(preview.start);
    el.playbackRate=rate;
    void el.play().catch(()=>setNote('Press play to preview.'));
  },[preview]);
  async function analyze(){
    const ctrl=new AbortController();
    controller.current=ctrl;
    const manual=rows.filter(r=>r.reason==="Marked range");setBusy(true);setRows(manual);setPreview(undefined);
    try{
      let words=clip.transcript?.length?clip.transcript:cache.current;
      if(!words.length){
        const duration=clip.durationInFrames*rate/fps;
        words=[];
        for(let offset=0;offset<duration;offset+=300){
          setNote('Transcribing locally · Part '+(1+offset/300)+' of '+Math.ceil(duration/300));
          const params=new URLSearchParams({src:clip.src!,from:String(time(clip.startFrame)+offset),seconds:String(Math.min(300,duration-offset)),language});
          const response=await fetch('/api/local-reels?'+params,{method:'POST',headers:{'x-editor-local':'1'},signal:ctrl.signal});
          const result=await response.json();
          if(!response.ok)throw Error(result.error||'Local transcription unavailable.');
          words.push(...result.words);
        }
        cache.current=words;
        if(words.length){
          const store=analyses.get(ctx)??new Map<string,TranscriptWord[]>();
          if(store.size>=4)store.delete(Array.from(store.keys())[0]);
          store.set(key,words);
          analyses.set(ctx,store);
        }
      }
      const found=moments(clip,words,fps,seconds,count);
      setRows([...manual,...found.filter(f=>!manual.some(m=>m.start===f.start&&m.end===f.end))]);
      setNote(found.length?'Ranked locally by wording, pauses and speech density.':'No speech moments found. Try an I/O range.');
    }catch(e){setNote(ctrl.signal.aborted?'Analysis canceled.':String(e));}
    finally{setBusy(false);}
  }
  function marked(){
    const z=zone(),start=z?.inFrame,end=z?.outFrame;
    if(start==null||end==null||start>=end||start<clip.startFrame||end>clip.startFrame+clip.durationInFrames){
      setNote('Mark I and O inside this video in playback order.');return;
    }
    if(rows.some(r=>r.start===start&&r.end===end))return;
    setRows([...rows,{start,end,title:'Selection '+clock(start,fps),reason:'Marked range'}]);
    setNote('Range added. Preview before creating.');
  }
  function create(list:Moment[]){
    try{
      const doc=ctx.getDoc();
      const next=buildReels(doc,clip,clip.transcript?.length?clip.transcript:cache.current,list,vertical,cc);
      pause();video.current?.pause();
      ctx.commands.applyDoc(next);
    }catch(e){setNote(String(e));}
  }
  const timed=!!(clip.transcript?.length||cache.current.length);
  return <>
    <div className="ls-bar">
      <select aria-label="Maximum length" disabled={busy} value={seconds} onChange={e=>{setSeconds(+e.target.value);setRows([]);setPreview(undefined);setNote("");}}>
        {[15,30,45,60,90].map(n=><option value={n} key={n}>Up to {n}s</option>)}
      </select>
      <select aria-label="Maximum reels" disabled={busy} value={count} onChange={e=>{setCount(+e.target.value);setRows([]);setPreview(undefined);setNote("");}}>
        {[1,3,5,10].map(n=><option key={n} value={n}>{n} reel{n===1?'':'s'}</option>)}
      </select>
      {!clip.transcript?.length&&<select aria-label="Speech language" value={language} disabled={busy} onChange={e=>{setLanguage(e.target.value);cache.current=[];setRows([]);setPreview(undefined);setNote("");}}>
        <option value="en">English</option><option value="auto">Auto language</option>
      </select>}
    </div>
    <div className="ls-bar">
      <button aria-pressed={vertical} onClick={()=>setVertical(true)}>9:16 center crop</button>
      <button aria-pressed={!vertical} onClick={()=>setVertical(false)}>Original canvas</button>
      <button aria-pressed={cc} onClick={()=>setCC(!cc)}>CC {cc?'on':'off'}</button>
    </div>
    <div className="ls-bar">
      {busy?<button onClick={()=>controller.current?.abort()}>Cancel analysis</button>:<button aria-pressed="true" onClick={analyze}>✦ Find best moments</button>}
      <button disabled={busy} onClick={marked}>+ I/O range</button>
    </div>
    <small role="status">{note||(timed?'Uses existing word timings.':'Analyze speech for captions or mark a range with I and O.')}</small>
    <small>Creates new sequences from this video and its audio only. {cc&&!timed?'Manual ranges need analysis first for captions.':''}</small>
    {preview&&<div style={{textAlign:'center'}}><video ref={video} src={clip.src} controls playsInline preload="metadata"
      style={{display:'block',height:180,maxWidth:'100%',aspectRatio:vertical?'9/16':ctx.getState().width+'/'+ctx.getState().height,objectFit:vertical?'cover':'contain',margin:'auto',background:'#000'}}
      onTimeUpdate={e=>{if(e.currentTarget.currentTime>=time(preview.end))e.currentTarget.pause();}}/>
      <button onClick={()=>setPreview(undefined)}>Close preview</button></div>}
    {rows.length>1&&<div className="ls-bar"><button aria-pressed="true" onClick={()=>create(rows)}>Create all · {rows.length}</button></div>}
    {rows.map(r=><div className="ls-preview" key={r.start+'-'+r.end}>
      <strong>{r.title}</strong><small>{clock(r.start,fps)} – {clock(r.end,fps)} · {r.reason}</small>
      <div className="ls-bar"><button onClick={()=>setPreview({...r})}>▶ Preview</button>
        <button aria-pressed="true" onClick={()=>create([r])}>Create reel</button>
        <button aria-label="Remove suggestion" onClick={()=>{setRows(rows.filter(x=>x!==r));if(preview?.start===r.start)setPreview(undefined);}}>×</button>
      </div>
    </div>)}
  </>;
}
