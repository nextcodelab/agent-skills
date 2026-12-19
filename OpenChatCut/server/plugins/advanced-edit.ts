import type { Plugin } from 'vite';
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, rename, stat, unlink } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { isSafeUploadName, resolveUploadFile, uploadDir } from '../media-dir.ts';

type Mode = 'background'|'speed'|'track';
const finite=(v:unknown,min:number,max:number):v is number=>typeof v==='number'&&Number.isFinite(v)&&v>=min&&v<=max;
export function validateAdvanced(p:Record<string,any>):boolean {
  if(!finite(p.fps,1,120))return false;
  if(p.mode==='background')return ['video','image'].includes(p.kind);
  if(!Number.isSafeInteger(p.start)||p.start<0||!Number.isSafeInteger(p.frames)||p.frames<1||p.frames>p.fps*120)return false;
  if(p.mode==='speed')return Array.isArray(p.knots)&&p.knots.length>=2&&p.knots.length<=16&&p.knots[0]?.position===0&&p.knots.at(-1)?.position===1&&p.knots.every((k:any,i:number)=>k&&finite(k.position,0,1)&&finite(k.rate,.1,8)&&(!i||k.position>p.knots[i-1].position));
  if(p.mode==='track'){const r=p.region;return !!r&&finite(r.x,0,1)&&finite(r.y,0,1)&&finite(r.width,.01,1)&&finite(r.height,.01,1)&&r.x+r.width<=1&&r.y+r.height<=1&&Number.isSafeInteger(p.stride)&&p.stride>=1&&p.stride<=120&&p.frames/p.stride<=300&&finite(p.confidence,.1,1);}
  return false;
}
export function advancedWorker(mode:Mode,input:string,output:string,p:Record<string,unknown>):Promise<Record<string,unknown>>{
  const packaged=join((process as NodeJS.Process & {resourcesPath?:string}).resourcesPath??'', 'advanced-edit.py');
  const worker=existsSync(packaged)?packaged:join(process.cwd(),'server/workers/advanced-edit.py');
  return new Promise((resolve,reject)=>{
    const child=spawn(process.env.OPENCHATCUT_PYTHON||'python',[worker,mode,input,output,JSON.stringify(p)],{stdio:['ignore','pipe','pipe'],windowsHide:true});
    let stdout='',stderr='';
    const timer=setTimeout(()=>{child.kill();reject(Error('Processing timed out. Try a shorter source.'));},145000);
    child.stdout.on('data',b=>{stdout+=String(b);if(stdout.length>2e6)child.kill();});
    child.stderr.on('data',b=>{stderr=(stderr+String(b)).slice(-3000);});
    child.on('error',e=>{clearTimeout(timer);reject(Error('Python worker unavailable: '+e.message));});
    child.on('close',code=>{clearTimeout(timer);if(code!==0){reject(Error('Media processing failed: '+stderr.slice(-650)));return;}try{resolve(JSON.parse(stdout.trim().split('\n').at(-1)!));}catch{reject(Error('Invalid worker response'));}});
  });
}
export function advancedEditPlugin():Plugin{
  let running=false;
  return {name:'openchatcut-advanced-edit',configureServer(server){server.middlewares.use('/api/advanced-edit',async(req,res)=>{
    const json=(code:number,value:unknown)=>{res.statusCode=code;res.setHeader('Content-Type','application/json');res.end(JSON.stringify(value));};
    if(req.method!=='POST'){json(405,{error:'Use POST'});return;}
    let temporary:string|undefined, acquired=false;
    try{
      let raw='';for await(const chunk of req){raw+=String(chunk);if(raw.length>16384){json(413,{error:'Request too large'});return;}}
      const p=JSON.parse(raw);if(!p||!validateAdvanced(p)){json(400,{error:'Invalid processing parameters'});return;}
      const name=typeof p.src==='string'?decodeURIComponent(p.src).match(/^\/media\/uploads\/([^/]+)$/)?.[1]:undefined;
      const input=name&&isSafeUploadName(name)?resolveUploadFile(name):null;
      if(!input){json(404,{error:'Upload source not found'});return;}
      if(running){json(409,{error:'Another advanced media job is running'});return;}
      running=acquired=true;
      const dir=uploadDir();await mkdir(dir,{recursive:true});
      const ext=p.mode==='speed'?'mp4':p.kind==='image'?'png':'webm';
      const outName=p.mode+'-'+randomUUID()+'.'+ext;
      if(p.mode!=='track')temporary=join(dir,'.'+outName);
      const result=await advancedWorker(p.mode,input,temporary??'',p);
      if(temporary){if(!(await stat(temporary)).size)throw Error('Empty worker output');await rename(temporary,join(dir,outName));temporary=undefined;}
      json(200,{...result,...(p.mode==='track'?{}:{path:'/media/uploads/'+outName}),ok:true});
    }catch(e){json(500,{error:e instanceof Error?e.message:String(e)});}
    finally{if(temporary)await unlink(temporary).catch(()=>{});if(acquired)running=false;}
  });}};
}
