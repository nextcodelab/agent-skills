import assert from 'node:assert/strict';
import {buildReels,moments,reelSources} from './reels';
import {historyReduce} from '../editor/reduce';
import type {TimelineItem,ProjectDoc} from '../editor/types';
import {mediaWindowWords} from '../transcript/edit';
const clip:TimelineItem={id:'source',kind:'video',track:'v',src:'/media/uploads/demo.mp4',name:'Fixture',startFrame:120,srcInFrame:240,durationInFrames:24*90};
const doc:ProjectDoc={version:2,assets:[],mediaFolders:[],activeTimelineId:'main',timelines:[{id:'main',name:'Original',order:0,items:[clip],fps:24,width:1920,height:1080,selectedId:clip.id}]};
const words=Array.from({length:250},(_,i)=>({start:i*500,end:i*500+440,text:i%10===0?'Why':i%10===9?'now?':'sample'}));
const snapshot=JSON.stringify(doc);
const ranges=moments(clip,words,24,15,3);
assert.equal(ranges.length,3);
for(const [index,r] of ranges.entries()){
  assert.ok(r.start>=120&&r.end<=2280&&r.end-r.start<=360);
  if(index)assert.ok(ranges[index-1].end<=r.start);
}
const result=buildReels(doc,clip,words,ranges,true,true);
assert.equal(JSON.stringify(doc),snapshot);
assert.equal(result.timelines.length,4);
assert.equal(new Set(result.timelines.map(t=>t.id)).size,4);
for(const t of result.timelines.slice(1)){
  assert.equal(t.width,1080);assert.equal(t.height,1920);
  const item=t.items[0];
  assert.equal(t.captions?.sourceItemId,item.id);
  const local=mediaWindowWords(item.transcript!,24,item);
  assert.ok(local.length&&local[0].start<50);
}
const h=historyReduce({past:[],present:doc,future:[]},{type:'tl.setDoc',doc:result});
assert.deepEqual(historyReduce(h,{type:'undo'}).present,doc);
const manual=buildReels(doc,clip,[],[{start:168,end:240,title:'Manual',reason:'test'}],false,false).timelines[1];
assert.equal(manual.items[0].srcInFrame,288);
assert.equal(manual.items[0].durationInFrames,72);
assert.equal(manual.captions,null);
assert.throws(()=>buildReels(doc,clip,[],[{start:0,end:600,title:'Bad',reason:'test'}],false,false));
console.log('Reels tests passed: timing, bounds, captions, crop, source preservation, batch undo.');

const pooled:ProjectDoc={...doc,assets:[{id:'pool',kind:'video',name:clip.name,src:clip.src!,durationInFrames:2400}]};
assert.equal(reelSources(pooled).length,1);
const removed=historyReduce({past:[],present:pooled,future:[]},{type:'pool.removeAsset',id:'pool'});
assert.equal(reelSources(removed.present).length,0);
assert.equal(removed.present.timelines[0].items.length,1);
assert.equal(reelSources(historyReduce(removed,{type:'undo'}).present).length,1);
assert.equal(reelSources({...pooled,assets:[{...pooled.assets[0],src:'/media/uploads/different.mp4'}]}).length,0);
console.log('Reels source removal, undo, and same-name file checks passed.');
