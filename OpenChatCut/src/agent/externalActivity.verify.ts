import assert from 'node:assert/strict';
import { externalActivityFeed, externalTarget } from './externalActivity';
import type { AgentActivity } from './activity-types';
import type { TimelineState } from '../editor/types';

const state = { items: [{id: 'abc123', name: 'Opening shot', startFrame: 20}] } as TimelineState;
assert.equal(externalTarget('split_item', { itemId: 'abc', atFrame: 40 }, state, 8), 'Frame 40 · Opening shot');
assert.equal(externalTarget('remove_item', { itemId: 'abc123' }, state, 8), 'Frame 20 · Opening shot');
assert.equal(externalTarget('capture_preview_frame', { frame: 0 }, state, 8), 'Frame 0 · Preview');
assert.equal(externalTarget('edit_item', { updates: [{itemId:'abc', fromFrame: 60}, {}] }, state, 8), 'Frame 60 · Opening shot +1');
assert.equal(externalTarget('read_timeline', {}, state, 8), 'Frame 8 · Timeline');

let rows: AgentActivity[] = [];
const feed = externalActivityFeed('project', current => { rows = current; });
const finish = feed.start('mcp', 'move_item', 'Frame 24 · Opening shot', false);
assert.equal(rows[0].phase, 'running');
const old = rows[0];
finish(true);
feed.receive([old]);
assert.equal(rows[0].phase, 'completed');
assert.equal(rows[0].note, 'Frame 24 · Opening shot');
const local = feed.start('local', 'remove_item', 'Frame 6 · Title', true);
feed.receive([{ ...old, phase: 'completed' }]);
assert.equal(rows.find(r=>r.id==='local')?.phase, 'running');
local(false);
assert.equal(rows.find(r=>r.id==='local')?.phase, 'failed');
assert.equal(rows.find(r=>r.id==='local')?.note, 'Frame 6 · Title');
console.log('Immediate MCP and local command activity checks passed');
