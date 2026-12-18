import type { MediaAsset, TimelineItem, TimelineState } from '../editor/types';

type Material = {id:string; path?:string; name?:string; material_name?:string; content?:string};
type Range = {start:number; duration:number};
type Segment = {material_id:string; target_timerange:Range; source_timerange?:Range; speed?:number; volume?:number; reverse?:boolean};
type Draft = {name?:string; fps?:number; canvas_config?:{width:number;height:number};
  materials:{videos?:Material[]; audios?:Material[]; texts?:Material[]};
  tracks:{type:string;segments:Segment[]}[]};
const base = (s:string) => s.split(/[\\/]/).pop()!.toLowerCase();
function caption(content:string) {
  try { const v=JSON.parse(content); return typeof v==='string'?v:typeof v?.text==='string'?v.text:''; }
  catch { return content; }
}
export function parseCapCut(raw:string) {
  let d:Draft;
  try { d=JSON.parse(raw.replace(/^\uFEFF/,'')); }
  catch { throw Error('Unreadable or encrypted CapCut draft. Select a plain JSON timeline.'); }
  if(!Array.isArray(d?.tracks)||!d.materials) throw Error('Choose draft_content.json or draft_info.json with tracks and materials.');
  const fps=Number(d.fps??30), width=Number(d.canvas_config?.width??1920), height=Number(d.canvas_config?.height??1080);
  if(!(fps>=1&&fps<=240)||![width,height].every(n=>Number.isInteger(n)&&n>0&&n<=16384)) throw Error('Invalid canvas or frame rate.');
  const frame=(us:number)=>Math.round(us*fps/1e6);
  const materials=new Map([...d.materials.videos??[],...d.materials.audios??[],...d.materials.texts??[]].map(m=>[m.id,m]));
  const sources=new Map<string,string>();
  const clips:{item:TimelineItem;file?:string}[]=[];
  const tracks:NonNullable<TimelineState['tracks']>={};
  const visual:string[]=[], audio:string[]=[];
  let skipped=0;
  for(const [i,t] of d.tracks.entries()){
    const track='track_cc_'+i;
    for(const seg of t.segments??[]){
      const m=materials.get(seg.material_id), r=seg.target_timerange;
      if(!m||!['video','audio','text'].includes(t.type)||seg.reverse||!r||!Number.isFinite(r.start)||r.start<0||!Number.isFinite(r.duration)||r.duration<=0){skipped++;continue;}
      const startFrame=frame(r.start),durationInFrames=Math.max(1,frame(r.start+r.duration)-startFrame);
      const item:TimelineItem={id:crypto.randomUUID(),track,startFrame,durationInFrames,name:'',kind:'text'};
      if(t.type==='text'){
        const text=caption(m.content??'');
        if(!text){skipped++;continue;}
        item.name=text.slice(0,60);
        item.props={text,fontSize:84,color:'#ffffff',align:'center'};
        clips.push({item});
      }else{
        const path=m.path||m.material_name||m.name||'', file=base(path);
        if(!file){skipped++;continue;}
        if(sources.has(file)&&sources.get(file)!==path) throw Error('Ambiguous source filename in draft — '+file);
        sources.set(file,path);
        item.name=file;
        item.srcInFrame=frame(Math.max(0,seg.source_timerange?.start??0));
        if(!Number.isFinite(item.srcInFrame)) throw Error('Invalid source trim.');
        item.volume=Number.isFinite(seg.volume)?Math.max(0,Math.min(1,seg.volume!)):1;
        if(seg.speed && seg.speed>0 && seg.speed<=16) item.playbackRate=seg.speed;
        clips.push({item,file});
      }
      if(!tracks[track]){
        tracks[track]={kind:t.type==='audio'?'audio':'video'};
        if(t.type==='audio') audio.push(track); else visual.unshift(track);
      }
    }
  }
  if(!clips.length) throw Error('No supported clips in this timeline.');
  const files=[...sources.keys()];
  return {name:String(d.name||'CapCut import'),files,skipped,count:clips.length,
    async build(selected:File[],load:(f:File,fps:number)=>Promise<MediaAsset>):Promise<TimelineState>{
      const matches=new Map<string,File>();
      for(const f of selected){
        const key=base(f.name);
        if(!sources.has(key)) continue;
        if(matches.has(key)) throw Error('Choose only one copy of '+key);
        matches.set(key,f);
      }
      const missing=files.filter(k=>!matches.has(k));
      if(missing.length) throw Error('Missing media — '+missing.join(', '));
      const pool=new Map<string,MediaAsset>();
      const queue=files.slice();
      async function worker(){
        while(queue.length){
          const key=queue.shift()!;
          const a=await load(matches.get(key)!,fps);
          pool.set(key,{id:a.id,name:a.name,kind:a.kind,src:a.src,width:a.width,height:a.height,durationInFrames:a.durationInFrames});
        }
      }
      await Promise.all([worker(),worker()]);
      const items=clips.map(({item,file})=>{
        if(!file) return item;
        const a=pool.get(file)!;
        return {...item,kind:a.kind,src:a.src,width:a.width,height:a.height};
      });
      return {fps,width,height,items,tracks,trackOrder:[...visual,...audio],assets:[...pool.values()],selectedId:null};
    }};
}
