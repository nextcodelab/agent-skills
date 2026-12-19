import type { Plugin } from 'vite';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, stat, unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { isSafeUploadName, resolveUploadFile, uploadDir } from '../media-dir.ts';

export function stabilizeVideo(input:string, output:string, strength:'light'|'medium'|'strong'):Promise<void>{
  const radius={light:16,medium:32,strong:48}[strength];
  return new Promise((resolve,reject)=>{
    const proc=spawn('ffmpeg',['-nostdin','-hide_banner','-loglevel','error','-y','-i',input,'-map','0:v:0','-an','-vf',`deshake=rx=${radius}:ry=${radius}:edge=mirror,pad=ceil(iw/2)*2:ceil(ih/2)*2`,'-c:v','libx264','-preset','fast','-crf','19','-pix_fmt','yuv420p','-movflags','+faststart',output],{stdio:['ignore','ignore','pipe']});
    let stderr='';
    const timer=setTimeout(()=>{proc.kill('SIGKILL');reject(new Error('Stabilization timed out; try a shorter source'));},150_000);
    proc.stderr?.on('data',chunk=>{stderr=(stderr+String(chunk)).slice(-2000);});
    proc.on('error',error=>{clearTimeout(timer);reject(error);});
    proc.on('close',code=>{clearTimeout(timer);if(code===0)resolve();else reject(new Error('FFmpeg stabilization failed: '+stderr.slice(-500)));});
  });
}
export function stabilizeVideoPlugin():Plugin {
  return {name:'openchatcut-stabilize-video',configureServer(server){
    server.middlewares.use('/api/stabilize-video',async(req,res)=>{
      const json=(status:number,value:unknown)=>{res.statusCode=status;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
      if(req.method!=='POST'){json(405,{error:'Use POST'});return;}
      let temporary:string|undefined;
      try{
        let raw='';for await(const chunk of req){raw+=String(chunk);if(raw.length>8192){json(413,{error:'Request too large'});return;}}
        const body=JSON.parse(raw) as {src?:string;strength?:'light'|'medium'|'strong'};
        const name=typeof body.src==='string'?decodeURIComponent(body.src).match(/^\/media\/uploads\/([^/]+)$/)?.[1]:undefined;
        const strength=body.strength??'medium';
        if(!name||!isSafeUploadName(name)||!['light','medium','strong'].includes(strength)){json(400,{error:'Invalid upload source or strength'});return;}
        const input=resolveUploadFile(name);
        if(!input){json(404,{error:'Source not found'});return;}
        const dir=uploadDir();await mkdir(dir,{recursive:true});
        const outName='stabilized-'+randomUUID()+'.mp4';
        const final=join(dir,outName);temporary=join(dir,'.'+outName);
        await stabilizeVideo(input,temporary,strength);
        if(!(await stat(temporary)).size)throw Error('Empty stabilization output');
        await rename(temporary,final);temporary=undefined;
        json(200,{ok:true,path:'/media/uploads/'+outName,strength,engine:'ffmpeg-deshake'});
      }catch(error){json(500,{error:error instanceof Error?error.message:String(error)});}
      finally{if(temporary)await unlink(temporary).catch(()=>{});}
    });
  }};
}
