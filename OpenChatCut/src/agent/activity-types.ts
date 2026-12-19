export type ActivityPhase = 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' | 'timed-out' | 'interrupted';
export interface AgentActivity {
  id: string;
  command: string;
  source: 'mcp' | 'chat';
  projectId: string | null;
  phase: ActivityPhase;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  note?: string;
}
export const isActiveActivity = (entry: AgentActivity) => entry.phase === 'running' || entry.phase === 'queued';
export function resultFailed(result: unknown): boolean {
  return !!result && typeof result === 'object' &&
    (('error' in result && !!result.error) || ('ok' in result && result.ok === false));
}
