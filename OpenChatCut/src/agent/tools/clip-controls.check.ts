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
