import { useSyncExternalStore } from 'react';
import { isActiveActivity, type AgentActivity, type ActivityPhase } from './activity-types';

const LIMIT = 200;
const snapshots = new Map<string, AgentActivity[]>();
const listeners = new Set<() => void>();
const storageKey = (project: string) => 'cc.agent-activity.v1.' + project;

function get(project: string): AgentActivity[] {
  const cached = snapshots.get(project);
  if (cached) return cached;
  let rows: AgentActivity[] = [];
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(storageKey(project)) ?? '[]');
    if (Array.isArray(raw)) rows = raw.filter((row): row is AgentActivity => !!row && typeof row.id === 'string' && typeof row.command === 'string' && typeof row.createdAt === 'number').map(row =>
      isActiveActivity(row) ? { ...row, phase: 'interrupted', finishedAt: Date.now(), note: 'Editor reloaded; final result unknown' } : row);
  } catch { /* optional local history */ }
  snapshots.set(project, rows);
  return rows;
}
function set(project: string, rows: AgentActivity[]) {
  const active = rows.filter(isActiveActivity);
  const ended = rows.filter(row => !isActiveActivity(row)).sort((a,b) => (b.finishedAt ?? b.createdAt) - (a.finishedAt ?? a.createdAt));
  const next = [...active, ...ended.slice(0, LIMIT)].sort((a,b) => b.createdAt - a.createdAt);
  snapshots.set(project, next);
  try { localStorage.setItem(storageKey(project), JSON.stringify(next)); } catch { /* private mode or quota */ }
  listeners.forEach(fn => fn());
}
function subscribe(fn: () => void) { listeners.add(fn); return () => { listeners.delete(fn); }; }
export function useAgentActivity(project: string) {
  return useSyncExternalStore(subscribe, () => get(project), () => get(project));
}
export function mergeMcpActivity(project: string, incoming: AgentActivity[]) {
  const combined = new Map(get(project).map(row => [row.id, row]));
  let changed = false;
  const liveIds = new Set(incoming.map(row => row.id));
  for (const [id,row] of combined) if (row.source==='mcp' && isActiveActivity(row) && !liveIds.has(id)) {
    combined.set(id,{...row,phase:'interrupted',finishedAt:Date.now(),note:'Connection restarted; final result unknown'});changed=true;
  }
  for (const row of incoming) {
    const old = combined.get(row.id);
    if (JSON.stringify(old) !== JSON.stringify(row)) { combined.set(row.id, row); changed = true; }
  }
  if (changed) set(project, [...combined.values()]);
}
export function startChatActivity(project: string, command: string): string {
  const id = crypto.randomUUID(), now = Date.now();
  set(project, [{ id, projectId: project, command, source: 'chat', phase: 'running', createdAt: now, startedAt: now }, ...get(project)]);
  return id;
}
export function endChatActivity(project: string, id: string, phase: Exclude<ActivityPhase,'queued'|'running'>, note?: string) {
  set(project, get(project).map(row => row.id === id && isActiveActivity(row) ? { ...row, phase, finishedAt: Date.now(), note } : row));
}
export function updateChatActivity(project:string, id:string, note:string) {
  set(project, get(project).map(row => row.id === id && isActiveActivity(row) ? {...row,note} : row));
}
