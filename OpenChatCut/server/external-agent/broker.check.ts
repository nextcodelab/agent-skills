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
