import {mkdir,writeFile,readFile,rename,unlink} from 'node:fs/promises';
import {join} from 'node:path';
import {homedir} from 'node:os';
import {randomUUID} from 'node:crypto';
const [project,name,json='{}']=process.argv.slice(2);
if(!/^[a-f0-9-]{36}$/i.test(project??'')||!/^[a-z_]+$/.test(name??'')) {
 console.error('Usage: node local-editor.mjs PROJECT_UUID TOOL_NAME JSON_ARGUMENTS'); process.exit(1);
}
const args=JSON.parse(json.startsWith('base64:') ? Buffer.from(json.slice(7),'base64').toString('utf8') : json);
if(!args||typeof args!=='object'||Array.isArray(args)) throw Error('Arguments must be an object');
const id=randomUUID(), dir=join(homedir(),'.openchatcut','local-commands',project);
await mkdir(dir,{recursive:true});
const base=join(dir,id);
await writeFile(base+'.tmp',JSON.stringify({id,name,arguments:args}),{flag:'wx'});
await rename(base+'.tmp',base+'.request.json');
for(let n=0;n<120;n++){
 try{
  const result=JSON.parse(await readFile(base+'.result.json','utf8'));
  console.log(JSON.stringify(result)); process.exit(result.ok?0:1);
 }catch(e){if(e.code!=='ENOENT') throw e;}
 await new Promise(r=>setTimeout(r,500));
}
// Remove only requests that have not been claimed.
await unlink(base+'.request.json').catch(()=>{});
console.error('No response within 60 seconds. If claimed, inspect '+base+'.result.json before retrying.');
process.exit(2);
