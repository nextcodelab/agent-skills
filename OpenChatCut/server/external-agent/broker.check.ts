import { projectActivity,beginActivity,updateActivity } from './activity.ts';
import assert from 'node:assert/strict';
import {
  connectedProjectIds,
  isProjectConnected,
  invokeEditorTool,
  nextEditorCall,
  registerEditor,
  resolveProjectId,
  settleEditorCall,
} from './broker.ts';

const projectId = 'project-check';
const editorId = 'editor-check';
registerEditor(projectId, editorId, [{
  name: 'read_timeline',
  input_schema: { type: 'object', properties: {} },
}]);
assert.deepEqual(connectedProjectIds(), [projectId]);
assert.equal(resolveProjectId(undefined), projectId);

const resultPromise = invokeEditorTool(projectId, 'read_timeline', {});
const call = await nextEditorCall(projectId, editorId, new AbortController().signal);
assert.equal(call?.name, 'read_timeline');
assert.equal(isProjectConnected(projectId, Date.now() + 60_000), true, 'in-flight calls keep a busy editor connected');
assert.equal(settleEditorCall(call!.id, true, { fps: 30 }), true);
assert.equal(isProjectConnected(projectId, Date.now() + 60_000), false, 'settled calls no longer mask an offline editor');
assert.deepEqual(await resultPromise, { fps: 30 });
console.log('external-agent broker check passed');


const expired = invokeEditorTool(projectId, 'expired_edit', {}, 1000);
await assert.rejects(expired, /timed out before dispatch/);
const fresh = invokeEditorTool(projectId, 'fresh_edit', {});
const next = await nextEditorCall(projectId, editorId, new AbortController().signal);
assert.equal(next?.name, 'fresh_edit', 'expired commands must never be dispatched');
assert.equal(settleEditorCall(next!.id, true, { ok: true }), true);
await fresh;
const aborted = new AbortController();
aborted.abort();
const queued = invokeEditorTool(projectId, 'queued_edit', {});
assert.equal(await nextEditorCall(projectId, editorId, aborted.signal), null);
const queuedCall = await nextEditorCall(projectId, editorId, new AbortController().signal);
assert.equal(queuedCall?.name, 'queued_edit');
settleEditorCall(queuedCall!.id, true, {});
await queued;
console.log('timeout and aborted poll checks passed');

const entries=projectActivity(projectId);
assert.equal(entries.find(e=>e.command==='expired_edit')?.phase,'timed-out');
assert.equal(entries.find(e=>e.command==='fresh_edit')?.phase,'completed');
const rejected=invokeEditorTool(projectId,'failed_edit',{});
const rejectedCall=await nextEditorCall(projectId,editorId,new AbortController().signal);
settleEditorCall(rejectedCall!.id,false,'Invalid edit');
await assert.rejects(rejected);
assert.equal(projectActivity(projectId).find(e=>e.command==='failed_edit')?.phase,'failed');
const control=beginActivity('list_projects',null);
updateActivity(control,'completed');
assert.equal(projectActivity(projectId).find(e=>e.id===control)?.phase,'completed');
assert.equal(projectActivity('different-project').find(e=>e.command==='fresh_edit'),undefined);
assert.equal(projectActivity(projectId).find(e=>e.command==='fresh_edit')?.startedAt!==undefined,true);
console.log('activity lifecycle and project isolation checks passed');

const split = invokeEditorTool(projectId, 'split_item', { itemId: 'clip_id', atFrame: 0 });
const splitCall = await nextEditorCall(projectId, editorId, new AbortController().signal);
assert.equal(projectActivity(projectId).find(e=>e.id===splitCall?.id)?.note, 'Frame 0');
settleEditorCall(splitCall!.id, true, { ok: true }, 'Frame 0 · Opening shot');
assert.deepEqual(await split, { ok: true });
assert.equal(projectActivity(projectId).find(e=>e.id===splitCall?.id)?.note, 'Frame 0 · Opening shot');
const progress = invokeEditorTool(projectId, 'agent_progress', { message: 'Checking timing' });
const progressCall = await nextEditorCall(projectId, editorId, new AbortController().signal);
settleEditorCall(progressCall!.id, true, {}, 'Frame 0 · Timeline');
await progress;
assert.equal(projectActivity(projectId).find(e=>e.id===progressCall?.id)?.note, 'Checking timing');
console.log('external command frame, target and custom progress checks passed');
