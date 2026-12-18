import {activeTimeline,type ProjectDoc,type Timeline,type TimelineItem} from '../editor/types';
import {mediaWindowWords} from '../transcript/edit';
import type {TranscriptWord} from '../transcript/types';

export function reelSources(doc:ProjectDoc){
  const sources=new Set(doc.assets.filter(a=>a.kind==='video'&&a.src).map(a=>a.src));
  return activeTimeline(doc).items.filter(i=>i.kind==='video'&&!!i.src&&sources.has(i.src));
}

export type Moment={start:number;end:number;title:string;reason:string};
export function moments(clip:TimelineItem,words:TranscriptWord[],fps:number,seconds:number,count:number){
  const visible=mediaWindowWords(words,fps,clip);
  const max=seconds*1000;
  const candidates:(Moment&{score:number})[]=[];
  const endSentence=/[.!?。！？]["”']?$/;
  let next=0;
  for(let i=0;i<visible.length;i++){
    const first=visible[i],prior=visible[i-1];
    const clean=!prior||endSentence.test(prior.text)||first.start-prior.end>500;
    if(!clean&&first.start<next)continue;
    next=first.start+max/3;
    let last=i,stop=-1;
    for(let j=i;j<visible.length&&visible[j].end-first.start<=max;j++){
      if(j>i&&visible[j].start-visible[j-1].end>2200)break;
      last=j;
      if(endSentence.test(visible[j].text)&&visible[j].end-first.start>=max*.45)stop=j;
    }
    if(stop>=0)last=stop;
    const span=visible[last].end-first.start;
    if(span<=0||span>max||span<Math.min(3000,max*.35)&&visible.length>last+1)continue;
    const line=visible.slice(i,last+1).map(w=>w.text).join(' ');
    const hook=/\b(why|how|wait|imagine|secret|never|what if|actually|really|first time|nobody|biggest)\b/i.test(line.slice(0,80));
    const reaction=/[!?！？，]|\b(laughs?|wow|crazy|amazing|finally|no way|unbelievable)\b/i.test(line);
    const score=Number(clean)*2+Number(hook)*2+Number(reaction)*1.5+Number(stop>=0)*2+Math.min(1,span/max)+Math.min(1,line.length*60/span);
    const start=Math.max(clip.startFrame,Math.round(first.start*fps/1000));
    const end=Math.min(clip.startFrame+clip.durationInFrames,start+Math.round(seconds*fps),Math.ceil(visible[last].end*fps/1000));
    if(end>start)candidates.push({start,end,title:line.split(/\s+/).slice(0,8).join(' ').slice(0,80),score,
      reason:hook?'Opening hook':reaction?'Reaction or question':stop>=0?'Complete thought':'Continuous speech'});
  }
  const result:Moment[]=[];
  for(const c of candidates.sort((a,b)=>b.score-a.score)){
    if(result.every(m=>m.end<=c.start||m.start>=c.end))result.push(c);
    if(result.length>=count)break;
  }
  return result.sort((a,b)=>a.start-b.start);
}

export function buildReels(doc:ProjectDoc,source:TimelineItem,words:TranscriptWord[],ranges:Moment[],vertical:boolean,cc:boolean){
  const original=activeTimeline(doc);
  if(!ranges.length||!original.items.includes(source)||source.kind!=='video'||!source.src)throw Error('Select a source video again.');
  const fps=original.fps,rate=source.playbackRate??1;
  let order=Math.max(...doc.timelines.map(t=>t.order));
  const created=ranges.map(({start,end,title}):Timeline=>{
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<source.startFrame||end>source.startFrame+source.durationInFrames||end<=start)throw Error('Range outside source clip.');
    const id=crypto.randomUUID(),track='track_'+id;
    const srcInFrame=(source.srcInFrame??0)+Math.round((start-source.startFrame)*rate);
    const durationInFrames=end-start;
    const transcript=words.filter(w=>w.end*fps/1000>srcInFrame&&w.start*fps/1000<srcInFrame+durationInFrames*rate);
    const item:TimelineItem={id:'item_'+id,track,kind:'video',name:source.name,src:source.src,width:source.width,height:source.height,
      startFrame:0,durationInFrames,srcInFrame,volume:source.volume,playbackRate:rate,transcript};
    return {id:'tl_'+id,name:'Reel · '+title.slice(0,42),order:++order,fps,width:vertical?1080:original.width,height:vertical?1920:original.height,
      fit:vertical?'cover':original.fit,trackOrder:[track],tracks:{[track]:{kind:'video'}},items:[item],selectedId:item.id,
      captions:cc&&transcript.length?{enabled:true,sourceItemId:item.id,template:'tiktok',pacing:'phrase',styleOverride:{wordsPerPage:3,fontFamily:'Segoe UI',fontWeight:900}}:null};
  });
  return {...doc,timelines:[...doc.timelines,...created],activeTimelineId:created[0].id};
}
