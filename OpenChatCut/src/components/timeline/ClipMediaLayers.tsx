import type { TimelineItem } from '../../editor/types';
import {useEffect,useRef} from "react";
import { peaksPath, useClipPreview } from '../../media/clipPreview';

// 片段内的媒体预览层:视频轨显示缩略帧条与片段自身音轨的音波。
// 数据来自 /api/waveform、/api/filmstrip(见 src/media/clipPreview.ts);几何按
// srcIn/playbackRate/px 映射,所以裁剪、变速、时间线缩放后帧与波都对得上位置。
// 层在标签之下(z-index 0),不拦指针,拖拽/裁剪手感不变。

export function ClipMediaLayers({ item, px, fps, height }: {
  item: TimelineItem;
  px: number;
  /** 片段内容区高度(px),音波路径按它算振幅 */
  height: number;
  fps: number;
}) {
  const preview = useClipPreview(item.src, item.kind);
  if (!preview || height <= 0) return null;

  const srcInFrame = item.srcInFrame ?? 0;
  const playbackRate = item.playbackRate ?? 1;
  const widthPx = Math.max(1, item.durationInFrames * px);
  const isVideo = item.kind === 'video';
  const strip = isVideo && preview.durationMs ? preview.stripUrl : null;
  const hasWave = preview.peaks.length > 0;
  const audioBand=height<=100 ? 20+(height-64)*8/36 : 28+(height-100)/5;
  const waveH = strip && hasWave ? Math.round(audioBand) : height;
  const stripRatio = hasWave ? 1-waveH/height : 1;
  const d = hasWave
    ? peaksPath(preview, { widthPx, height: waveH, fps, srcInFrame, durationInFrames: item.durationInFrames, playbackRate })
    : '';

  return (
    <>
      {strip && (
        <Filmstrip key={item.startFrame} src={item.src!} url={strip} fps={fps} cell={preview.cellWidth || 0} sourceFrames={preview.durationMs*fps/1000}
          start={srcInFrame} rate={playbackRate} px={px} ratio={stripRatio} />
      )}
      {d && (
        <svg
          aria-hidden
          className={`cc-clip-wave${isVideo ? ' on-video' : ''}`}
          viewBox={`0 0 ${widthPx.toFixed(1)} ${waveH.toFixed(1)}`}
          preserveAspectRatio="none"
          style={{
            position: 'absolute', left: 0, right: 0, bottom: 0, height: strip ? `${(1 - stripRatio) * 100}%` : '100%',
            zIndex: 0, pointerEvents: 'none', overflow: 'hidden',
          }}
        >
          <path d={d} />
        </svg>
      )}
    </>
  );
}

// Only allocate pixels for the viewport, even for hour-long clips at maximum zoom.
// Refine the coarse contact sheet only where the user is looking.
const samples=new Map<string,HTMLCanvasElement>();
function Filmstrip({src,url,fps,cell,sourceFrames,start,rate,px,ratio}:{
  src:string;url:string;fps:number;cell:number;sourceFrames:number;start:number;rate:number;px:number;ratio:number;
}) {
  const ref=useRef<HTMLDivElement>(null);
  useEffect(()=>{
    const host=ref.current!;
    const viewport=host.closest('[data-edit-viewport]');
    const canvas=host.querySelector('canvas')!;
    const image=new Image();
    let video:HTMLVideoElement|undefined;
    let timer=0;
    let revision=0;
    function release(){
      if(!video)return;
      video.onseeked=null;
      video.onerror=null;
      video.removeAttribute('src');
      video.load();
      video=undefined;
    }
    function draw(){
      const version=++revision;
      clearTimeout(timer);
      if(!image.naturalWidth || !sourceFrames || px<=0) return;
      const box=host.getBoundingClientRect();
      const bounds=viewport?.getBoundingClientRect();
      const left=Math.max(0,Math.floor((bounds?.left??0)-box.left)-128);
      const right=Math.min(box.width,(bounds?.right??window.innerWidth)-box.left+128);
      if(right<=left || box.height<=0){canvas.width=0;release();return;}
      const scale=Math.min(3,window.devicePixelRatio||1);
      const width=Math.ceil(right-left);
      canvas.style.left=left+'px';
      canvas.style.width=width+'px';
      canvas.width=Math.ceil(width*scale);
      canvas.height=Math.ceil(box.height*scale);
      const ctx=canvas.getContext('2d');
      if(!ctx)return;
      ctx.imageSmoothingQuality='high';
      const count=cell ? Math.round(image.naturalWidth/cell) : Math.max(8,Math.min(32,Math.round(sourceFrames/fps/8)));
      const sourceWidth=image.naturalWidth/count;
      const tile=Math.max(1,Math.round(canvas.height*sourceWidth/image.naturalHeight));
      const offset=Math.round(left*scale);
      const missing:{x:number;frame:number;key:string}[]=[];
      for(let x=-(offset%tile);x<canvas.width;x+=tile){
        const center=Math.min(box.width,(offset+x+tile/2)/scale);
        const frame=start+center*(rate>0?rate:1)/px;
        const index=Math.max(0,Math.min(count-1,Math.floor(frame*count/sourceFrames)));
        const target=Math.min(Math.max(0,Math.floor(sourceFrames)-1),Math.max(0,Math.round(frame)));
        const key=src+'#'+fps+':'+target;
        const sample=samples.get(key);
        if(sample) ctx.drawImage(sample,x,0,tile,canvas.height);
        else {
          ctx.drawImage(image,index*sourceWidth,0,sourceWidth,image.naturalHeight,x,0,tile,canvas.height);
          missing.push({x,frame:target,key});
        }
      }
      // Do not decode during a wheel gesture. Seek serially and release the
      // decoder when the visible tiles have been filled.
      timer=window.setTimeout(()=>{
        if(version!==revision)return;
        release();
        if(!missing.length)return;
        const decoder=document.createElement('video');
        video=decoder;
        decoder.muted=true;
        decoder.preload='metadata';
        decoder.onerror=release;
        const next=()=>{
          if(version!==revision||video!==decoder)return;
          const job=missing.shift();
          if(!job){release();return;}
          decoder.onseeked=()=>{
            if(version!==revision||video!==decoder)return;
            const sample=document.createElement('canvas');
            sample.height=144;
            sample.width=Math.max(1,Math.round(144*sourceWidth/image.naturalHeight));
            const pen=sample.getContext('2d');
            if(!pen || !decoder.videoWidth){release();return;}
            pen.imageSmoothingQuality='high';
            pen.drawImage(decoder,0,0,sample.width,sample.height);
            samples.set(job.key,sample);
            if(samples.size>160)samples.delete(samples.keys().next().value!);
            ctx.drawImage(sample,job.x,0,tile,canvas.height);
            next();
          };
          decoder.currentTime=Math.min(job.frame/fps,Math.max(0,decoder.duration-0.04));
        };
        decoder.onloadedmetadata=next;
        decoder.src=src;
      },180);
    }
    image.onload=draw;
    image.src=url;
    const observer=new ResizeObserver(draw);
    observer.observe(host);
    if(viewport)observer.observe(viewport);
    viewport?.addEventListener('scroll',draw);
    return ()=>{
      revision++;clearTimeout(timer);release();
      image.onload=null;
      observer.disconnect();
      viewport?.removeEventListener('scroll',draw);
    };
  },[src,url,fps,cell,sourceFrames,start,rate,px]);
  return <div ref={ref} aria-hidden style={{position:'absolute',inset:'0 0 auto',height:ratio*100+'%',overflow:'hidden',pointerEvents:'none'}}>
    <canvas style={{position:'absolute',top:0,height:'100%'}}/>
  </div>;
}
