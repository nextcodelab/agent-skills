import { randomUUID } from 'node:crypto';
import type { AgentActivity, ActivityPhase } from '../../src/agent/activity-types.ts';

const entries = new Map<string, AgentActivity>();
const LIMIT = 500;
function prune() {
  for (const [id, entry] of entries) {
    if (entries.size <= LIMIT) break;
    if (entry.finishedAt !== undefined) entries.delete(id);
  }
}
export function beginActivity(command: string, projectId: string | null, phase: 'queued' | 'running' = 'running', id = randomUUID()): string {
  const now = Date.now();
  entries.set(id, { id, command, source: 'mcp', projectId, phase, createdAt: now, ...(phase === 'running' ? { startedAt: now } : {}) });
  prune();
  return id;
}
export function updateActivity(id: string, phase: Exclude<ActivityPhase, 'queued'>, note?: string) {
  const entry = entries.get(id);
  if (!entry || entry.finishedAt !== undefined) return;
  const now = Date.now();
  entries.set(id, { ...entry, phase, ...(phase === 'running' ? { startedAt: now } : { finishedAt: now }), ...(note ? { note } : {}) });
  prune();
}
export function projectActivity(projectId: string): AgentActivity[] {
  return [...entries.values()].filter(entry => entry.projectId === projectId || entry.projectId === null).map(entry => ({ ...entry }));
}
