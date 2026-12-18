import assert from 'node:assert/strict';
import {parseCapCut} from './capcut';
async function test(){
  const clip=(material_id:string,start:number)=>({material_id,target_timerange:{start,duration:1500000},source_timerange:{start:500000,duration:1500000},volume:0.6});
  const draft=parseCapCut(JSON.stringify({fps:24,canvas_config:{width:1080,height:1920},
    materials:{videos:[{id:'a',path:'C:/clips/test.mp4'}],audios:[{id:'b',path:'song.wav'}],texts:[{id:'c',content:JSON.stringify({text:'Hello'})}]},
    tracks:[{type:'video',segments:[clip('a',0),clip('a',1500000)]},{type:'audio',segments:[clip('b',0)]},{type:'text',segments:[clip('c',0)]},{type:'effect',segments:[clip('z',0)]}]}));
  const files=[new File([],'Test.mp4'),new File([],'song.wav')];
  let loads=0;
  const load=async(f:File)=>({id:String(++loads),name:f.name,kind:f.name.endsWith('wav')?'audio' as const:'video' as const,src:'/media/uploads/'+f.name,durationInFrames:120});
  await assert.rejects(draft.build([],load),/Missing/);
  await assert.rejects(draft.build([...files,...files],load),/one copy/);
  assert.throws(()=>parseCapCut('unreadable'),/encrypted/);
  const s=await draft.build(files,load);
  assert.equal(loads,2);
  assert.equal(draft.skipped,1);
  assert.equal(s.width,1080);
  assert.equal(s.items.length,4);
  assert.equal(s.items[1].startFrame,36);
  assert.equal(s.items[0].durationInFrames,36);
  assert.equal(s.items[0].srcInFrame,12);
  assert.equal(s.items[2].volume,0.6);
  assert.equal(s.items[3].props?.text,'Hello');
  assert.equal(s.trackOrder?.[0],s.items[3].track);
  console.log('CapCut fixture passed');
}
void test();
