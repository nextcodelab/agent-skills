const fs=require('node:fs/promises');
const path=require('node:path');
const os=require('node:os');
exports.registerLocalCommands=({ipcMain}, origin)=>{
 const dir=path.join(os.homedir(),'.openchatcut','local-commands');
 const valid=id=>typeof id==='string'&&/^[a-f0-9-]{36}$/i.test(id);
 const check=(event,id)=>{
  if(!valid(id)||!event.senderFrame) throw Error('Invalid editor');
  const u=new URL(event.senderFrame.url);
  if(u.origin!==origin||u.hash!=='#/editor/'+id) throw Error('Wrong project');
 };
 ipcMain.handle('openchatcut:local-poll',async(event,id)=>{
  check(event,id);
  const folder=path.join(dir,id);
  await fs.mkdir(folder,{recursive:true});
  const files=(await fs.readdir(folder)).filter(n=>/^[a-f0-9-]{36}\.request\.json$/i.test(n)).sort();
  for(const file of files){
   const src=path.join(folder,file), active=src+'.running';
   try{await fs.rename(src,active)}catch{continue}
   try{return JSON.parse(await fs.readFile(active,'utf8'))}
   catch{await fs.writeFile(active.replace('.request.json.running','.result.json'),JSON.stringify({ok:false,value:'Invalid JSON'})); await fs.unlink(active).catch(()=>{});}
  }
  return null;
 });
 ipcMain.handle('openchatcut:local-result',async(event,id,requestId,ok,value)=>{
  check(event,id);
  if(!valid(requestId)) throw Error('Invalid request ID');
  const active=path.join(dir,id,requestId+'.request.json.running');
  await fs.access(active);
  await fs.writeFile(path.join(dir,id,requestId+'.result.json'),JSON.stringify({ok,value}));
  await fs.unlink(active);
 });
};
