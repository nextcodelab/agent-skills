import { isActiveActivity, type AgentActivity } from './activity-types';
import type { TimelineState } from '../editor/types';

type Args = Record<string, unknown>;
const clean = (value: unknown) => typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, 64) : '';

// Resolve against the pre-edit state: the target may disappear during a split or deletion.
export function externalTarget(name: string, args: Args, state: TimelineState, playhead: number) {
  if (name === 'agent_progress') return clean(args.message);
  const group = [args.updates, args.deletes, args.adds, args.layers].find(v => Array.isArray(v) && v.length);
  const first = Array.isArray(group) && group[0] && typeof group[0] === 'object' ? group[0] as Args : args;
  const id = clean(first.itemId ?? first.clipId ?? first.targetItemId ?? first.id);
  let clip = id ? state.items.find(item => item.id === id) : undefined;
  if (!clip && id) {
    const matches = state.items.filter(item => item.id.startsWith(id));
    if (matches.length === 1) clip = matches[0];
  }
  const frame = [first.atFrame, first.frame, first.startFrame, first.fromFrame, first.start, clip?.startFrame, playhead]
    .find(value => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0) ?? 0;
  const track = clean(first.trackId ?? first.track);
  const target = clean(clip?.name) || clean(first.text) || clean(first.templateName) || clean(first.name) ||
    (track && clean(state.tracks?.[track]?.name)) || (id ? 'Clip' :
      name.includes('preview') ? 'Preview' : name.includes('caption') ? 'Captions' : 'Timeline');
  const more = Array.isArray(group) && group.length > 1 ? ' +' + (group.length - 1) : '';
  return 'Frame ' + frame + ' · ' + target + more;
}

// Merge immediate editor-side events with the slower broker snapshots, by command ID.
// A stale poll must not turn a completed command back into a running command.
export function externalActivityFeed(projectId: string, publish: (rows: AgentActivity[]) => void) {
  let snapshot: AgentActivity[] = [];
  const immediate = new Map<string, AgentActivity>();
  function flush() {
    const rows = new Map(snapshot.map(row => [row.id, row]));
    for (const [id, entry] of immediate) rows.set(id, entry);
    publish([...rows.values()]);
  }
  return {
    receive(entries: AgentActivity[]) {
      snapshot = entries;
      for (const row of entries) if (!isActiveActivity(row)) immediate.delete(row.id);
      for (const [id, entry] of immediate) {
        if (entry.finishedAt !== undefined && !entries.some(row => row.id === id)) immediate.delete(id);
      }
      flush();
    },
    start(id: string, command: string, note: string, local: boolean) {
      const now = Date.now();
      const row: AgentActivity = { id, command: local ? 'Local CLI · ' + command : command, source: 'mcp',
        projectId, phase: 'running', createdAt: now, startedAt: now, note };
      immediate.set(id, row);
      flush();
      return (ok: boolean) => {
        if (!immediate.has(id)) return;
        immediate.set(id, { ...row, phase: ok ? 'completed' : 'failed', finishedAt: Date.now() });
        flush();
        // The activity store retains all finished local rows. Only the broker can refresh MCP rows.
        if (local) immediate.delete(id);
      };
    },
  };
}
