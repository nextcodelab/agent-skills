import {localVoicePreviews} from './local-voice-preview.ts';
import {createReadStream} from 'node:fs';
import {readdir,readFile,realpath,stat} from 'node:fs/promises';
import path from 'node:path';
import type {Plugin} from 'vite';

const formats:Record<string,string>={'.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.gif':'image/gif','.jpg':'image/jpeg','.jpeg':'image/jpeg','.mp4':'video/mp4','.mov':'video/quicktime','.webm':'video/webm','.mp3':'audio/mpeg','.wav':'audio/wav','.m4a':'audio/mp4','.ogg':'audio/ogg','.flac':'audio/flac'};
type Entry={file:string;type:string;description?:string};
const root=path.resolve('../media-tools-skills');
async function skills(){
  const dir=path.join(root,'.agents','skills');
  const physical=await realpath(dir);
  const result=[];
  for(const child of await readdir(dir,{withFileTypes:true})){
    if(!child.isDirectory()||child.isSymbolicLink()||child.name.startsWith('.'))continue;
    const file=path.join(dir,child.name,'SKILL.md');
    try{
      const actual=await realpath(file);
      if(actual!==path.join(physical,child.name,'SKILL.md'))continue;
      const info=await stat(actual);
      if(!info.isFile()||info.size>1024*1024)continue;
      result.push({name:child.name,path:file,relative:path.relative(process.cwd(),file).split(path.sep).join('/'),content:await readFile(actual,'utf8')});
    }catch{continue;}
  }
  return result.sort((a,b)=>a.name.localeCompare(b.name));
}
async function catalog(){
  const entries:Entry[]=[];
  const dirs:string[]=[];
  async function scan(rel:string){
    for(const d of await readdir(path.join(root,rel),{withFileTypes:true})){
      if(d.isSymbolicLink()||d.name.startsWith('.')||d.name==='__pycache__')continue;
      const file=rel+'/'+d.name;
      if(d.isDirectory()){
        if(rel==='assets')dirs.push(d.name);
        await scan(file);
      }else if(d.isFile()){
        const ext=path.extname(file).toLowerCase();
        if(Object.hasOwn(formats,ext)||/^\.(json|ttf|otf|blend|txt|md|html|template|cube|srt|vtt|py|js|psd|aep|glb|obj|zip)$/.test(ext))
          entries.push({file,type:formats[ext]??''});
      }
    }
  }
  await scan('assets');
  const docs=(await readFile(path.join(root,'tools/README.md'),'utf8').catch(()=>'')).split(/\r?\n/);
  for(const d of await readdir(path.join(root,'tools'),{withFileTypes:true})){
    if(!d.isDirectory()||d.isSymbolicLink()||d.name.startsWith('.')||d.name==='temp')continue;
    const line=docs.find(l=>l.startsWith('- ')&&l.includes('\x60'+d.name+'/\x60'));
    entries.push({file:'tools/'+d.name,type:'tool',description:line?.split(' — ')[1]});
  }
  return {entries,dirs};
}
export function localLibrary():Plugin{
  return {name:'portable-library',configureServer(server){
    const voices=localVoicePreviews(root);
    let cache:ReturnType<typeof catalog>|undefined;
    server.middlewares.use('/api/local-library',async(req,res)=>{
      const host=req.headers.host??'';
      function fail(code:number){res.statusCode=code;res.end();}
      res.setHeader('Cache-Control','no-store');
      res.setHeader('X-Content-Type-Options','nosniff');
      res.setHeader('Cross-Origin-Resource-Policy','same-origin');
      res.setHeader('Content-Security-Policy',"default-src 'none'; style-src 'unsafe-inline'; sandbox");
      if(!/^(localhost|127\.0\.0\.1):5199$/.test(host)||!['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress??'')||
        (req.headers.origin&&req.headers.origin!=='http://'+host)||
        (req.headers['sec-fetch-site']&&req.headers['sec-fetch-site']!=='same-origin')||
        (req.headers['x-editor-local']!=='1'&&!(req.headers['sec-fetch-site']==='same-origin'&&['audio','video','image'].includes(String(req.headers['sec-fetch-dest'])))))return fail(403);
      if(req.method!=='GET')return fail(405);
      try{
        const query=new URL(req.url??'/','http://'+host).searchParams;
        if(query.has('voices')){
          if(req.headers['x-editor-local']!=='1')return fail(403);
          const model=voices.models.find(value=>value===query.get('model'));
          if(!model)return fail(400);
          const catalog=await voices.catalog(model);
          const id=query.get('voice');
          if(id===null){
            res.setHeader('Content-Type','application/json');
            res.end(JSON.stringify(catalog));
            return;
          }
          const voice=catalog.find(entry=>entry.voice===id);
          if(!voice)return fail(404);
          const sample=await voices.preview(model,voice);
          if(!sample)return fail(429);
          res.setHeader('Content-Type','audio/wav');
          res.end(sample);
          return;
        }
        if(query.has('skills')){
          if(req.headers['x-editor-local']!=='1')return fail(403);
          const list=await skills();
          res.setHeader('Content-Type','application/json');
          res.end(JSON.stringify(list));
          return;
        }
        if(!cache||query.has('refresh'))cache=catalog().catch(e=>{cache=undefined;throw e;});
        const data=await cache;
        const file=query.get('file');
        if(!file){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(data));return;}
        const entry=data.entries.find(e=>e.file===file);
        if(!entry?.type||entry.type==='tool')return fail(404);
        const full=await realpath(path.join(root,file));
        if(!full.startsWith((await realpath(path.join(root,'assets')))+path.sep))return fail(403);
        const {size}=await stat(full);
        if(!size)return fail(404);
        const range=req.headers.range;
        const match=range?.match(/^bytes=(\d+)-(\d*)$/);
        const start=Number(match?.[1]??0),end=Math.min(size-1,Number(match?.[2]||size-1));
        if(range&&(!match||start>end)){res.setHeader('Content-Range','bytes */'+size);return fail(416);}
        if(range){res.statusCode=206;res.setHeader('Content-Range','bytes '+start+'-'+end+'/'+size);}
        res.setHeader('Accept-Ranges','bytes');
        res.setHeader('Content-Type',entry.type);
        res.setHeader('Content-Length',end-start+1);
        const stream=createReadStream(full,{start,end});
        res.on('close',()=>stream.destroy());
        stream.on('error',()=>res.destroy());
        stream.pipe(res);
      }catch{fail(503);}
    });
  }};
}
