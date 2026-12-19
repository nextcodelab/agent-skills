import {getKey} from '../keystore.ts';
import {expandMediaDir} from '../media-dir.ts';
import { randomUUID } from 'node:crypto';
import { access, mkdir, open, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import type { Plugin } from 'vite';

export const DEFAULT_PROJECTS_DIR = join(homedir(), '.openchatcut');
let locations: ReturnType<typeof storeLocations> | undefined;

function storeLocations(root: string) {
  const store = join(root, 'project-store-v1');
  const legacy = join(root, 'project-store-v1.json');
  return {
    root, store, legacy, backup: legacy + '.migrated',
    ready: join(store, '.ready'),
    lock: join(root, 'project-store-v1.lock'),
    deleted: join(root, 'deleted-projects-v1.json'),
  };
}

function projectPaths() {
  return locations ??= storeLocations(expandMediaDir(getKey('PROJECTS_DIR')) ?? DEFAULT_PROJECTS_DIR);
}

export function activeProjectsDirectory(): string {
  return projectPaths().root;
}

const MAX_BODY_BYTES = 64 * 1024 * 1024;
const LOCK_STALE_MS = 10_000;
const LOCK_RETRIES = 200;
const PROJECT_SCOPED_KEY = /^(?:project|chat|creative-mode|thumb|proposal|versions|jobs):(.+)$/;
const PROJECT_DOCUMENT_KEY = /^project:(.+)$/;
const VALID_KEY = /^(?!__proto__$)(?!prototype$)(?!constructor$)[a-zA-Z0-9:_-]{1,200}$/;
const VALID_PROJECT_ID = /^[a-zA-Z0-9_-]{1,160}$/;

interface StoreFile {
  version: 1;
  entries: Record<string, unknown>;
}

interface ProjectMeta {
  id: string;
  updatedAt: number;
}

const isRecord = (value: unknown): value is Record<string, unknown> =>
  !!value && typeof value === 'object' && !Array.isArray(value);

function validEntries(value: unknown): value is Record<string, unknown> {
  if (!isRecord(value) || Object.keys(value).length > 20_000) return false;
  return Object.keys(value).every((key) => VALID_KEY.test(key));
}

function projectMetas(entries: Record<string, unknown>): Map<string, ProjectMeta> {
  const value = entries.projects;
  const metas = Array.isArray(value) ? value : [];
  return new Map(metas.flatMap((item) => {
    if (!isRecord(item) || typeof item.id !== 'string' || typeof item.updatedAt !== 'number') return [];
    return [[item.id, { id: item.id, updatedAt: item.updatedAt }]];
  }));
}

function itemIdentity(value: unknown): string {
  if (isRecord(value)) {
    for (const key of ['id', 'jobId', 'name']) {
      if (typeof value[key] === 'string') return `${key}:${value[key]}`;
    }
  }
  return `json:${JSON.stringify(value)}`;
}

function itemTime(value: unknown): number {
  if (!isRecord(value)) return 0;
  for (const key of ['updatedAt', 'createdAt']) {
    if (typeof value[key] === 'number') return value[key];
  }
  return 0;
}

function mergeArrays(base: unknown[], incoming: unknown[]): unknown[] {
  const merged = new Map<string, unknown>();
  for (const item of [...base, ...incoming]) {
    const identity = itemIdentity(item);
    const previous = merged.get(identity);
    if (previous === undefined || itemTime(item) >= itemTime(previous)) merged.set(identity, item);
  }
  return [...merged.values()];
}

function mergeProjectIndex(base: unknown, incoming: unknown): unknown[] {
  const left = Array.isArray(base) ? base : [];
  const right = Array.isArray(incoming) ? incoming : [];
  return mergeArrays(left, right).sort((a, b) => itemTime(b) - itemTime(a));
}

function withoutDeletedProjects(
  entries: Record<string, unknown>,
  deletedIds: ReadonlySet<string>,
): Record<string, unknown> {
  const result: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(entries)) {
    if (key === 'projects') {
      result[key] = (Array.isArray(value) ? value : []).filter(
        (item) => !isRecord(item) || typeof item.id !== 'string' || !deletedIds.has(item.id),
      );
      continue;
    }
    const projectId = PROJECT_SCOPED_KEY.exec(key)?.[1];
    if (!projectId || !deletedIds.has(projectId)) result[key] = value;
  }
  return result;
}

function shouldMergeArray(key: string, base: unknown, incoming: unknown): boolean {
  if (!Array.isArray(base) || !Array.isArray(incoming)) return false;
  return key === 'export:history'
    || key === 'design-styles:owned'
    || key === 'skills:custom'
    || key === 'templates:all'
    || key.startsWith('versions:')
    || key.startsWith('jobs:');
}

/** First-open migration merges every browser's unique projects without discarding either side. */
export function mergeProjectEntries(
  base: Record<string, unknown>,
  incoming: Record<string, unknown>,
  deletedIds: ReadonlySet<string> = new Set(),
): Record<string, unknown> {
  const safeBase = withoutDeletedProjects(base, deletedIds);
  const safeIncoming = withoutDeletedProjects(incoming, deletedIds);
  const result = { ...safeBase };
  const baseMetas = projectMetas(safeBase);
  const incomingMetas = projectMetas(safeIncoming);
  for (const [key, value] of Object.entries(safeIncoming)) {
    if (key === 'projects') {
      result[key] = mergeProjectIndex(safeBase[key], value);
      continue;
    }
    if (!(key in safeBase)) {
      result[key] = value;
      continue;
    }
    if (shouldMergeArray(key, safeBase[key], value)) {
      result[key] = mergeArrays(safeBase[key] as unknown[], value as unknown[]);
      continue;
    }
    const projectId = PROJECT_SCOPED_KEY.exec(key)?.[1];
    if (!projectId || (incomingMetas.get(projectId)?.updatedAt ?? 0) > (baseMetas.get(projectId)?.updatedAt ?? 0)) {
      result[key] = value;
    }
  }
  return result;
}

async function readLegacyStore(legacyPath = projectPaths().legacy): Promise<{ exists: boolean; store: StoreFile }> {
  try {
    const parsed: unknown = JSON.parse(await readFile(legacyPath, 'utf8'));
    if (!isRecord(parsed) || parsed.version !== 1 || !validEntries(parsed.entries)) {
      throw new Error('invalid legacy project store');
    }
    return { exists: true, store: { version: 1, entries: parsed.entries } };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return { exists: false, store: { version: 1, entries: {} } };
    }
    throw error;
  }
}

const entryPath = (key: string) => join(projectPaths().store, `${encodeURIComponent(key)}.json`);

async function writeStoredEntry(key: string, value: unknown): Promise<void> {
  const encoded = JSON.stringify(value);
  if (encoded === undefined) throw new Error('project store value is not JSON serializable');
  const target = entryPath(key);
  const temp = `${target}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temp, encoded, { encoding: 'utf8', mode: 0o600 });
  await rename(temp, target);
}

async function readDeletedProjects(file = projectPaths().deleted): Promise<Record<string, number>> {
  try {
    const parsed: unknown = JSON.parse(await readFile(file, 'utf8'));
    if (!isRecord(parsed)) throw new Error('invalid deleted project registry');
    const entries = Object.entries(parsed);
    if (!entries.every(([id, deletedAt]) => VALID_PROJECT_ID.test(id) && typeof deletedAt === 'number')) {
      throw new Error('invalid deleted project registry');
    }
    return Object.fromEntries(entries) as Record<string, number>;
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return {};
    throw error;
  }
}

async function writeDeletedProjects(projects: Record<string, number>): Promise<void> {
  const temp = `${projectPaths().deleted}.${process.pid}.${randomUUID()}.tmp`;
  await writeFile(temp, JSON.stringify(projects), { encoding: 'utf8', mode: 0o600 });
  await rename(temp, projectPaths().deleted);
}

async function writeEntries(entries: Record<string, unknown>): Promise<void> {
  await mkdir(projectPaths().store, { recursive: true, mode: 0o700 });
  const ordered = Object.entries(entries).sort(([left], [right]) => {
    if (left === 'projects') return 1;
    if (right === 'projects') return -1;
    return left.localeCompare(right);
  });
  for (const [key, value] of ordered) await writeStoredEntry(key, value);
}

async function readDirectoryEntries(directory = projectPaths().store): Promise<Record<string, unknown>> {
  const entries: Record<string, unknown> = {};
  for (const file of await readdir(directory)) {
    if (!file.endsWith('.json')) continue;
    const key = decodeURIComponent(file.slice(0, -'.json'.length));
    if (!VALID_KEY.test(key)) throw new Error('invalid project store entry filename');
    entries[key] = JSON.parse(await readFile(join(directory, file), 'utf8'));
  }
  return entries;
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

async function removeStaleLock(): Promise<void> {
  try {
    if (Date.now() - (await stat(projectPaths().lock)).mtimeMs > LOCK_STALE_MS) await rm(projectPaths().lock, { force: true });
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
  }
}

async function acquireLock(): Promise<() => Promise<void>> {
  await mkdir(projectPaths().root, { recursive: true, mode: 0o700 });
  for (let attempt = 0; attempt < LOCK_RETRIES; attempt += 1) {
    try {
      const handle = await open(projectPaths().lock, 'wx', 0o600);
      return async () => {
        await handle.close();
        await rm(projectPaths().lock, { force: true });
      };
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error;
      await removeStaleLock();
      await delay(10);
    }
  }
  throw new Error('project store is busy');
}

async function readyExists(): Promise<boolean> {
  try {
    await access(projectPaths().ready);
    return true;
  } catch {
    return false;
  }
}

async function migrateLegacyLocked(): Promise<void> {
  if (await readyExists()) return;
  const legacy = await readLegacyStore();
  await writeEntries(legacy.store.entries);
  await writeFile(projectPaths().ready, '1\n', { encoding: 'utf8', mode: 0o600 });
  if (!legacy.exists) return;
  await rm(projectPaths().backup, { force: true });
  await rename(projectPaths().legacy, projectPaths().backup);
}

function pendingMigration() {
  const source = expandMediaDir(getKey('PROJECTS_SOURCE_DIR'));
  const id = getKey('PROJECTS_MIGRATION_ID');
  if (!source || source === projectPaths().root || !/^[a-f0-9-]{36}$/i.test(id)) return null;
  return {source: storeLocations(source), marker: join(projectPaths().store, '.migration-' + id)};
}

async function needsMigration(marker: string): Promise<boolean> {
  try { await access(marker); return false; }
  catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
    return true;
  }
}

async function migrateSelectedFolderLocked(migration: NonNullable<ReturnType<typeof pendingMigration>>) {
  if (!await needsMigration(migration.marker)) return;
  const source = await readDirectoryEntries(migration.source.store).catch(async error => {
    if (error.code !== 'ENOENT') throw error;
    return (await readLegacyStore(migration.source.legacy)).store.entries;
  });
  const existing = await readDirectoryEntries();
  const deleted = await readDeletedProjects();
  for (const [id, timestamp] of Object.entries(await readDeletedProjects(migration.source.deleted))) {
    deleted[id] = Math.max(timestamp, deleted[id] ?? 0);
  }
  const merged = mergeProjectEntries(existing, source, new Set(Object.keys(deleted)));
  await writeEntries(merged);
  await writeDeletedProjects(deleted);
  await writeFile(migration.marker, '1', {mode: 0o600});
}

async function ensureStoreReady(): Promise<void> {
  const migration = pendingMigration();
  if (await readyExists() && (!migration || !await needsMigration(migration.marker))) return;
  const release = await acquireLock();
  try {
    await migrateLegacyLocked();
    if (migration) await migrateSelectedFolderLocked(migration);
  } finally {
    await release();
  }
}

export async function readStore(): Promise<StoreFile> {
  await ensureStoreReady();
  const deletedIds = new Set(Object.keys(await readDeletedProjects()));
  const entries = withoutDeletedProjects(await readDirectoryEntries(), deletedIds);
  if (!validEntries(entries)) throw new Error('invalid project store entries');
  return { version: 1, entries };
}

async function mergeStore(incoming: Record<string, unknown>): Promise<StoreFile> {
  await ensureStoreReady();
  const release = await acquireLock();
  try {
    const deletedIds = new Set(Object.keys(await readDeletedProjects()));
    const next: StoreFile = {
      version: 1,
      entries: mergeProjectEntries(await readDirectoryEntries(), incoming, deletedIds),
    };
    await writeEntries(next.entries);
    return next;
  } finally {
    await release();
  }
}

export async function setStoredEntry(key: string, value: unknown): Promise<void> {
  await ensureStoreReady();
  const release = await acquireLock();
  try {
    const deletedIds = new Set(Object.keys(await readDeletedProjects()));
    const projectId = PROJECT_SCOPED_KEY.exec(key)?.[1];
    if (projectId && deletedIds.has(projectId)) return;
    if (key === 'projects') {
      const current = await readEntryFile('projects');
      const safeCurrent = withoutDeletedProjects(
        { projects: current.found ? current.value : [] },
        deletedIds,
      ).projects;
      const safe = withoutDeletedProjects({ projects: value }, deletedIds).projects;
      const merged = mergeProjectIndex(safeCurrent, safe);
      const existing: unknown[] = [];
      for (const item of merged) {
        if (!isRecord(item) || typeof item.id !== 'string') continue;
        try {
          await access(entryPath(`project:${item.id}`));
          existing.push(item);
        } catch {
          // purgeProject deletes its document before updating the index.
        }
      }
      await writeStoredEntry(key, existing);
      return;
    }
    await writeStoredEntry(key, value);
  } finally {
    await release();
  }
}

async function purgeProjectLocked(id: string): Promise<void> {
  const deleted = await readDeletedProjects();
  await writeDeletedProjects({ ...deleted, [id]: Date.now() });
  for (const file of await readdir(projectPaths().store)) {
    if (!file.endsWith('.json')) continue;
    const key = decodeURIComponent(file.slice(0, -'.json'.length));
    if (PROJECT_SCOPED_KEY.exec(key)?.[1] === id) await rm(join(projectPaths().store, file), { force: true });
  }
  const current = await readEntryFile('projects');
  const projects = Array.isArray(current.value)
    ? current.value.filter((item) => !isRecord(item) || item.id !== id)
    : [];
  await writeStoredEntry('projects', projects);
}

async function deleteStoredEntry(key: string): Promise<void> {
  await ensureStoreReady();
  const release = await acquireLock();
  try {
    const projectId = PROJECT_DOCUMENT_KEY.exec(key)?.[1];
    if (projectId) {
      if (!VALID_PROJECT_ID.test(projectId)) throw new Error('invalid project id');
      await purgeProjectLocked(projectId);
    } else {
      await rm(entryPath(key), { force: true });
    }
  } finally {
    await release();
  }
}

async function readEntryFile(key: string): Promise<{ found: boolean; value?: unknown }> {
  try {
    return { found: true, value: JSON.parse(await readFile(entryPath(key), 'utf8')) };
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return { found: false };
    throw error;
  }
}

async function getStoredEntry(key: string): Promise<{ found: boolean; value?: unknown }> {
  await ensureStoreReady();
  const projectId = PROJECT_SCOPED_KEY.exec(key)?.[1];
  if (projectId && Object.hasOwn(await readDeletedProjects(), projectId)) return { found: false };
  return readEntryFile(key);
}

async function readBody(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  let total = 0;
  for await (const chunk of req) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    total += buffer.length;
    if (total > MAX_BODY_BYTES) throw new Error('request body too large');
    chunks.push(buffer);
  }
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
  } catch {
    throw new Error('invalid JSON body');
  }
  if (!isRecord(parsed)) throw new Error('body must be a JSON object');
  return parsed;
}

function sendJson(res: ServerResponse, status: number, body: unknown): void {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

async function handleRequest(req: IncomingMessage, res: ServerResponse): Promise<void> {
  if (req.method === 'GET' && (req.url === '/' || req.url === '')) {
    sendJson(res, 200, await readStore());
    return;
  }
  if (req.method === 'GET' && req.url?.startsWith('/entry?')) {
    const key = new URL(req.url, 'http://localhost').searchParams.get('key');
    if (!key || !VALID_KEY.test(key)) throw new Error('invalid entry key');
    sendJson(res, 200, await getStoredEntry(key));
    return;
  }
  if (req.method === 'POST' && req.url === '/merge') {
    const body = await readBody(req);
    if (!validEntries(body.entries)) throw new Error('invalid project store entries');
    const merged = await mergeStore(body.entries as Record<string, unknown>);
    const projects = merged.entries.projects;
    sendJson(res, 200, {
      version: 1,
      entries: projects === undefined ? {} : { projects },
    });
    return;
  }
  if (req.method === 'PUT' && req.url === '/entry') {
    const body = await readBody(req);
    if (typeof body.key !== 'string' || !VALID_KEY.test(body.key) || !('value' in body)) throw new Error('invalid entry');
    // ponytail: same-project concurrent editors are last-write-wins. Add revisions/Zero
    // only if real-time collaborative editing becomes a requirement.
    await setStoredEntry(body.key, body.value);
    sendJson(res, 200, { ok: true });
    return;
  }
  if (req.method === 'DELETE' && req.url?.startsWith('/entry?')) {
    const key = new URL(req.url, 'http://localhost').searchParams.get('key');
    if (!key || !VALID_KEY.test(key)) throw new Error('invalid entry key');
    await deleteStoredEntry(key);
    sendJson(res, 200, { ok: true });
    return;
  }
  sendJson(res, 405, { error: 'method not allowed' });
}

export function projectStorePlugin(): Plugin {
  return {
    name: 'openchatcut-project-store',
    configureServer(server) {
      server.middlewares.use('/api/project-store', async (req, res) => {
        try {
          await handleRequest(req, res);
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          server.config.logger.error(`[project-store] ${message}`);
          if (!res.headersSent) sendJson(res, 400, { error: message });
        }
      });
    },
  };
}
