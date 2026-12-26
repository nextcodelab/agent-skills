import { beginActivity, updateActivity } from './activity.ts';

export interface ExternalToolSchema {
  name: string;
  description?: string;
  input_schema: {
    type: 'object';
    properties?: Record<string, unknown>;
    required?: string[];
    [key: string]: unknown;
  };
}

interface EditorRegistration {
  editorId: string;
  lastSeen: number;
  tools: ExternalToolSchema[];
}

interface QueuedCall {
  id: string;
  projectId: string;
  name: string;
  arguments: Record<string, unknown>;
  dispatched: boolean;
  resolve: (value: unknown) => void;
  reject: (error: Error) => void;
  timer: ReturnType<typeof setTimeout>;
}

export interface ExternalEditorCall {
  id: string;
  name: string;
  arguments: Record<string, unknown>;
}

const ONLINE_MS = 35_000;
const DEFAULT_TIMEOUT_MS = 180_000;
const MAX_TIMEOUT_MS = 600_000;
const editors = new Map<string, EditorRegistration>();
const queues = new Map<string, QueuedCall[]>();
const pending = new Map<string, QueuedCall>();
const waiters = new Map<string, () => void>();
// ponytail: one local user's selected project. Use MCP-session scoped targets if this
// endpoint becomes a multi-user hosted service.
let targetProjectId: string | null = null;

export function registerEditor(
  projectId: string,
  editorId: string,
  tools: ExternalToolSchema[],
): void {
  editors.set(projectId, { editorId, lastSeen: Date.now(), tools });
  waiters.get(projectId)?.();
}

export function touchEditor(projectId: string, editorId: string): boolean {
  const editor = editors.get(projectId);
  if (!editor || editor.editorId !== editorId) return false;
  editor.lastSeen = Date.now();
  return true;
}

export function connectedProjectIds(): string[] {
  const now = Date.now();
  return [...editors.entries()]
    .filter(([projectId]) => isProjectConnected(projectId, now))
    .map(([projectId]) => projectId);
}

export function isProjectConnected(projectId: string, now = Date.now()): boolean {
  const editor = editors.get(projectId);
  if (!editor) return false;
  if (now - editor.lastSeen < ONLINE_MS) return true;
  return [...pending.values()].some((call) => call.projectId === projectId && call.dispatched);
}

export function editorStatuses(): Array<{
  projectId: string;
  editorId: string;
  connected: boolean;
  toolCount: number;
}> {
  const now = Date.now();
  return [...editors.entries()].map(([projectId, editor]) => ({
    projectId,
    editorId: editor.editorId,
    connected: isProjectConnected(projectId, now),
    toolCount: editor.tools.length,
  }));
}

export function registeredTools(): ExternalToolSchema[] {
  const online = [...editors.entries()].filter(([id]) => isProjectConnected(id));
  return online.sort((a, b) => b[1].lastSeen - a[1].lastSeen)[0]?.[1].tools ?? [];
}

export function setTargetProject(projectId: string): void {
  targetProjectId = projectId;
}

export function resolveProjectId(requested?: unknown): string {
  if (typeof requested === 'string' && requested.trim()) return requested.trim();
  if (targetProjectId) return targetProjectId;
  const connected = connectedProjectIds();
  if (connected.length === 1) return connected[0];
  if (connected.length === 0) {
    throw new Error('No OpenChatCut editor is connected. Open the target project in OpenChatCut first.');
  }
  throw new Error('Multiple OpenChatCut projects are open; pass editorProjectId or call target_project.');
}

export function invokeEditorTool(
  projectId: string,
  name: string,
  args: Record<string, unknown>,
  timeoutMs = DEFAULT_TIMEOUT_MS,
): Promise<unknown> {
  const activityId = beginActivity(name, projectId, 'queued');
  if (!connectedProjectIds().includes(projectId)) {
    updateActivity(activityId, 'failed', 'Editor not connected');
    throw new Error(`Project ${projectId} is not open in a connected OpenChatCut editor.`);
  }
  return new Promise((resolve, reject) => {
    const call: QueuedCall = {
      id: activityId,
      projectId,
      name,
      arguments: args,
      dispatched: false,
      resolve,
      reject,
      timer: setTimeout(() => {
        pending.delete(call.id);
        updateActivity(call.id, 'timed-out', call.dispatched ? 'Dispatched; inspect timeline before retrying' : 'Expired before execution');
        const queue = queues.get(projectId);
        if (queue) queues.set(projectId, queue.filter((entry) => entry.id !== call.id));
        reject(new Error(call.dispatched
          ? `OpenChatCut tool ${name} timed out after dispatch; inspect the timeline before retrying`
          : `OpenChatCut tool ${name} timed out before dispatch; no edit was executed`));
      }, Math.min(MAX_TIMEOUT_MS, Math.max(1_000, timeoutMs))),
    };
    const queue = queues.get(projectId) ?? [];
    queue.push(call);
    queues.set(projectId, queue);
    pending.set(call.id, call);
    waiters.get(projectId)?.();
  });
}

export async function nextEditorCall(
  projectId: string,
  editorId: string,
  signal: AbortSignal,
): Promise<ExternalEditorCall | null> {
  if (signal.aborted || !touchEditor(projectId, editorId)) return null;
  const take = () => {
    const queue = queues.get(projectId);
    while (queue?.length) {
      const call = queue.shift()!;
      if (pending.has(call.id)) return call;
    }
    return undefined;
  };
  let call = take();
  if (!call) {
    await new Promise<void>((resolve) => {
      const done = () => {
        clearTimeout(timer);
        signal.removeEventListener("abort", done);
        if (waiters.get(projectId) === done) waiters.delete(projectId);
        resolve();
      };
      waiters.get(projectId)?.();
      waiters.set(projectId, done);
      const timer = setTimeout(done, 25_000);
      signal.addEventListener('abort', done, { once: true });
      if (signal.aborted) done();
    });
    if (signal.aborted || !touchEditor(projectId, editorId)) return null;
    call = take();
  }
  if (!call) return null;
  call.dispatched = true;
  const frame = call.arguments.atFrame ?? call.arguments.frame ?? call.arguments.startFrame;
  updateActivity(call.id, 'running', Number.isSafeInteger(frame) ? 'Frame ' + frame : undefined);
  return { id: call.id, name: call.name, arguments: call.arguments };
}

export function settleEditorCall(
  id: string,
  ok: boolean,
  value: unknown,
  target?: unknown,
): boolean {
  const call = pending.get(id);
  if (!call) return false;
  pending.delete(id);
  clearTimeout(call.timer);
  const note = call.name === 'agent_progress' && typeof call.arguments.message === 'string'
    ? call.arguments.message.slice(0, 100)
    : typeof target === 'string' ? target.replace(/\s+/g, ' ').trim().slice(0, 100) : undefined;
  updateActivity(id, ok ? 'completed' : 'failed', ok ? note : [note, 'Command rejected or failed; see agent response'].filter(Boolean).join(' · '));
  if (ok) call.resolve(value);
  else call.reject(new Error(typeof value === 'string' ? value : JSON.stringify(value)));
  return true;
}

