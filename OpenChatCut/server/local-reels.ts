import type {Plugin} from 'vite';
import {mkdtemp,readFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {resolveUploadFile} from './media-dir.ts';

const run=promisify(execFile);
const tools=resolve('../media-tools-skills/tools');
export function localReels():Plugin{
  let busy=false;
  return {name:'local-reels',configureServer(server){
    server.middlewares.use('/api/local-reels',async(req,res)=>{
      function send(code:number,data:unknown){
        if(res.destroyed)return;
        res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store'});
        res.end(JSON.stringify(data));
      }
      const host=req.headers.host??'';
      if(req.method!=='POST'||!/^127\.0\.0\.1:5199$|^localhost:5199$/.test(host)||
        !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||
        req.headers['x-editor-local']!=='1'||(req.headers.origin&&req.headers.origin!=='http://'+host)||
        (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin'))return send(403,{});
      const q=new URL(req.url??'/','http://'+host).searchParams;
      const match=q.get('src')?.match(/^\/media\/uploads\/([^/]+\.(?:mp4|webm|mov|mkv|m4v|avi))$/i);
      const file=match&&resolveUploadFile(match[1]);
      const from=Number(q.get('from')),seconds=Number(q.get('seconds'));
      if(!file||!Number.isFinite(from)||from<0||!(seconds>0&&seconds<=300))return send(400,{error:'Choose an imported local video with audio.'});
      if(busy)return send(409,{error:'Another local transcription is running. Try again shortly.'});
      busy=true;
      const ctrl=new AbortController();
      res.once('close',()=>ctrl.abort());
      const options={windowsHide:true,signal:ctrl.signal,timeout:1800000,maxBuffer:4194304};
      let dir='';
      let stage='audio extraction';
      try{
        dir=await mkdtemp(join(tmpdir(),'occ-reels-'));
        const wav=join(dir,'chunk.wav'),out=join(dir,'words');
        await run(join(tools,'ffmpeg/bin/ffmpeg.exe'),['-nostdin','-loglevel','error','-protocol_whitelist','file,pipe','-ss',String(from),'-i',file,'-t',String(seconds),'-map','0:a:0','-vn','-ar','16000','-ac','1','-c:a','pcm_s16le',wav],options);
        stage='Whisper transcription';
        const en=q.get('language')==='en';
        await run(join(tools,'captioning/bin/whisper-bin-x64-b5454/Release/whisper-cli.exe'),['-m',join(tools,'captioning/models',en?'ggml-small.en.bin':'ggml-small.bin'),'-f',wav,'-l',en?'en':'auto','-t','6','-ml','1','-sow','-oj','-of',out,'-np'],options);
        const data=JSON.parse(await readFile(out+'.json','utf8'));
        const words=[];
        for(const seg of data.transcription){
          const text=String(seg.text).trim();
          const start=Number(seg.offsets.from),end=Number(seg.offsets.to);
          if(!text||text==='-'||!Number.isFinite(start)||!Number.isFinite(end)||start<0||start>=seconds*1000)continue;
          words.push({text,start:Math.round(from*1000+start),end:Math.round(from*1000+Math.max(start+1,end))});
        }
        send(200,{words});
      }catch{send(500,{error:'Local '+stage+' failed. Check the audio track and portable tools.'});}
      finally{busy=false;if(dir)await rm(dir,{recursive:true,force:true}).catch(()=>{});}
    });
  }};
}
