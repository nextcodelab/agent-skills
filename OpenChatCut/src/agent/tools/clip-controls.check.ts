import assert from 'node:assert/strict';
import { executeClipTool } from './clip-controls.ts';
import type { AgentContext } from '../context';
import type { TimelineItem } from '../../editor/types';

const clip: TimelineItem = { id: 'clip', name: 'Clip', kind: 'video', track: 'v', startFrame: 60, durationInFrames: 30 };
let locked = false;
const calls: unknown[] = [];
const ctx = {
  getState: () => ({ fps:30, items: [clip], tracks: { v: { kind: 'video', locked } }, trackOrder: ['v'] }),
  commands: {
    batch: (actions: unknown) => calls.push(actions),
    setItemFilters: (...args: unknown[]) => calls.push(args),
    setItemEffects: (...args: unknown[]) => calls.push(args),
    setItemSpeed: (...args: unknown[]) => calls.push(args),
    setItemTransform: (...args: unknown[]) => calls.push(args),
    addTextClip: (args: unknown) => { calls.push(args); return 'new-text'; },
  },
} as unknown as AgentContext;
const run = (name: string, args: Record<string, unknown>) => executeClipTool(name, args, ctx) as Record<string, unknown>;
assert.equal(run('animate_clip', { itemId: 'clip', curves: { scale: [{ frame: 0, value: 1 }, { frame: 29, value: 2 }] } }).ok, true);
assert.equal(calls.length, 1, 'animation is one batch');
assert.deepEqual((calls[0] as { type: string }[]).map(a => a.type), ['clearKeyframes', 'setKeyframe', 'setKeyframe']);
assert.ok(run('animate_clip', { itemId: 'clip', curves: { scale: [{ frame: 0, value: 1 }], x: [{ frame: 30, value: 1 }] } }).error);
assert.equal(calls.length, 1, 'invalid later property must not partially mutate');
assert.ok(run('set_clip_transform', { itemId: 'cli', scale: 2 }).error, 'prefix IDs are rejected');
assert.ok(run('set_clip_transform', { itemId: 'clip', scale: Infinity }).error);
locked = true;
assert.ok(run('set_clip_transform', { itemId: 'clip', scale: 2 }).error);
assert.ok(run('add_text_clip', { text: 'Title', startFrame: 0, durationInFrames: 30, track: 'v' }).error);
locked = false;
assert.equal(run('add_text_clip', { text: 'Title', startFrame: 0, durationInFrames: 30, entrance: 'slide' }).itemId, 'new-text');
assert.equal(calls.length, 2);
console.log('clip control checks passed');

assert.equal(run('set_clip_appearance',{itemId:'clip',appearance:{crop:{left:15,right:10},mask:{shape:'ellipse'},blendMode:'screen',flipX:true}}).ok,true);
assert.ok(run('set_clip_appearance',{itemId:'clip',appearance:{crop:{left:70,right:40}}}).error);
assert.ok(run('set_clip_appearance',{itemId:'clip',appearance:{opacity:2}}).error);
assert.equal(run('apply_clip_animation',{itemId:'clip',preset:'pulse',durationFrames:6}).ok,true);
assert.equal(run('set_chroma_key',{itemId:'clip',enabled:true,color:'#00ff00'}).ok,true);
assert.ok(run('set_chroma_key',{itemId:'clip',enabled:true,similarity:2}).error);
assert.equal(run('set_clip_speed',{itemId:'clip',rate:2}).durationInFrames,15);
assert.ok(run('set_clip_speed',{itemId:'clip',rate:0}).error);
assert.equal(run('set_clip_audio',{itemId:'clip',volume:.5,fadeInSeconds:.1}).ok,true);
assert.equal(run('add_sticker',{sticker:'heart',startFrame:0,durationInFrames:30}).itemId,'new-text');
assert.ok(run('add_sticker',{sticker:'unknown',startFrame:0,durationInFrames:30}).error);
console.log('appearance, animation, chroma and audio command checks passed');

import { choosePreviewItem, previewHitSize, gestureMetrics, gestureTransform, previewSelectable } from '../../editor/previewSelection.ts';
import type { TimelineState } from '../../editor/types';
const textClip:TimelineItem={id:'text-top',name:'Text',kind:'text',track:'top',startFrame:10,durationInFrames:30};
const backClip:TimelineItem={id:'video-back',name:'Video',kind:'video',track:'back',startFrame:0,durationInFrames:80,width:1080,height:1920};
const audioClip:TimelineItem={id:'audio',name:'Audio',kind:'audio',track:'audio',startFrame:0,durationInFrames:80};
const previewState:TimelineState={width:1920,height:1080,fps:30,items:[textClip,backClip,audioClip],selectedId:null,trackOrder:['top','back','audio'],tracks:{top:{kind:'video'},back:{kind:'video'},audio:{kind:'audio'}}};
assert.equal(choosePreviewItem(previewState,20,['text-top','video-back'])?.id,'text-top','frontmost active visible layer wins');
assert.equal(choosePreviewItem(previewState,40,['text-top','video-back'])?.id,'video-back','inactive layer excluded');
assert.equal(choosePreviewItem({...previewState,tracks:{...previewState.tracks,top:{kind:'video',hidden:true}}},20,['text-top','video-back'])?.id,'video-back','hidden layer excluded');
assert.equal(choosePreviewItem({...previewState,tracks:{...previewState.tracks,top:{kind:'video',locked:true}}},20,['text-top','video-back'])?.id,'text-top','locked layer is inspectable');
assert.equal(previewSelectable(previewState,audioClip,20),false);
assert.equal(choosePreviewItem(previewState,20,[]),undefined);
assert.deepEqual(previewHitSize(backClip,1920,1080,'contain'),{width:607.5,height:1080});
assert.deepEqual(previewHitSize(backClip,1920,1080,'cover'),{width:1920,height:3413.333333333333});
const transform={x:0,y:0,scale:1,rotation:0};
const base=gestureMetrics(new Map([[1,{x:50,y:50}],[2,{x:150,y:50}]]),transform);
const pinched=gestureMetrics(new Map([[1,{x:100,y:-50}],[2,{x:100,y:150}]]),transform);
const twisted=gestureTransform(base,pinched,400,200);
assert.equal(twisted.scale,2);assert.equal(twisted.rotation,90);assert.equal(twisted.x,0);assert.equal(twisted.y,0);
const dragged=gestureTransform(gestureMetrics(new Map([[1,{x:0,y:0}]]),transform),gestureMetrics(new Map([[1,{x:40,y:20}]]),transform),400,200);
assert.deepEqual(dragged,{x:10,y:10,scale:1,rotation:0});
console.log('preview selection, fit and touch gesture checks passed');
