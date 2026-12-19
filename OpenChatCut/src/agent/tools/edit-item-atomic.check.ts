import assert from 'node:assert/strict';
import { makeDraft } from '../../editor/store';
import { execEditItemTool } from './edit-item-tools';
import type { AgentContext } from '../context';
import type { ProjectDoc } from '../../editor/types';

const doc: ProjectDoc = {
  version: 2, assets: [], mediaFolders: [], activeTimelineId: 'sequence',
  timelines: [{ id: 'sequence', name: 'Sequence', order: 0, fps: 30, width: 1920, height: 1080,
    selectedId: null, trackOrder: ['video'], tracks: { video: { kind: 'video' } },
    items: [{ id: 'clip', kind: 'video', track: 'video', name: 'Clip', startFrame: 0, durationInFrames: 60 }] }],
};
const draft = makeDraft(doc);
const ctx = { ...draft, templates: [], audio: [], getCreativeMode: () => null } satisfies AgentContext;
const run = async (args: Record<string, unknown>) => await execEditItemTool('edit_item', args, ctx) as Record<string, unknown>;
const update = (props: Record<string, unknown>) => ({ type: 'video', itemId: 'clip', ...props });
assert.equal((await run({ updates: [update({ fromFrame: 15 }), update({ durationInFrames: 20 })], validateOnly: true })).ok, true);
assert.equal(draft.getState().items[0].startFrame, 0);
assert.equal((await run({ updates: [update({ fromFrame: 15 }), { ...update({ fromFrame: 20 }), itemId: 'missing' }] })).ok, false);
assert.equal(draft.getState().items[0].startFrame, 0, 'late failure rolls back earlier edits');
assert.equal(draft.takeActions().length, 0);
assert.equal((await run({ updates: [update({ fromFrame: 15 }), update({ durationInFrames: 20 })] })).ok, true);
assert.equal(draft.getState().items[0].startFrame, 15);
assert.equal(draft.getState().items[0].durationInFrames, 20);
const actions = draft.takeActions();
assert.equal(actions.length, 1);
assert.equal(actions[0].type, 'batch');
const locked = makeDraft({ ...doc, timelines: [{ ...doc.timelines[0], tracks: { video: { kind: 'video', locked: true } } }] });
const lockedCtx = { ...ctx, ...locked };
assert.equal((await execEditItemTool('edit_item', { updates: [update({ fromFrame: 10 })] }, lockedCtx) as Record<string, unknown>).ok, false);
assert.equal(locked.getState().items[0].startFrame, 0);
console.log('atomic edit_item checks passed');

import { planSpeedProfile } from '../../editor/speedProfile';
import { collectUploadSrcs } from '../../persist/projectTransfer';
const speedDoc:ProjectDoc={...doc,timelines:[{...doc.timelines[0],items:[{...doc.timelines[0].items[0],src:'/media/uploads/original.mp4'},{id:'later',kind:'video',track:'video',startFrame:70,durationInFrames:10,name:'Later'}]}]};
const speedDraft=makeDraft(speedDoc);
const ramp=planSpeedProfile(speedDraft.getState(),'clip',[{frame:0,rate:2},{frame:20,rate:.5},{frame:40,rate:2}]);
assert.ok('actions' in ramp);
if('actions' in ramp){
  speedDraft.commands.batch(ramp.actions,'Speed profile');
  const clips=ramp.itemIds.map(id=>speedDraft.getState().items.find(it=>it.id===id)!);
  assert.deepEqual(clips.map(it=>it.startFrame),[0,10,50]);
  assert.deepEqual(clips.map(it=>it.durationInFrames),[10,40,10]);
  assert.deepEqual(clips.map(it=>it.srcInFrame??0),[0,20,40]);
  assert.equal(speedDraft.getState().items.find(it=>it.id==='later')?.startFrame,70);
}
assert.ok('error' in planSpeedProfile(speedDraft.getState(),'clip',[{frame:0,rate:1},{frame:100,rate:2}]));
speedDraft.commands.setItemStabilized('clip','/media/uploads/stabilized.mp4');
const stabilized=speedDraft.getState().items.find(it=>it.id==='clip')!;
assert.equal(stabilized.src,'/media/uploads/original.mp4');
assert.equal(stabilized.stabilizedSrc,'/media/uploads/stabilized.mp4');
assert.ok(collectUploadSrcs(speedDraft.getDoc()).includes('/media/uploads/stabilized.mp4'));
speedDraft.commands.setItemStabilized('clip',null);
assert.equal(speedDraft.getState().items.find(it=>it.id==='clip')?.stabilizedSrc,null);
console.log('stepped speed profile and stabilization persistence checks passed');
