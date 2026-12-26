import type { Plugin } from 'vite';
import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { homedir, tmpdir } from 'node:os';
import { delimiter, isAbsolute, join } from 'node:path';
import { promisify } from 'node:util';

type Provider = 'codex' | 'claude';
const run = promisify(execFile);
const schema = JSON.stringify({
  type: 'object', additionalProperties: false, required: ['message', 'calls', 'more'],
  properties: {
    message: { type: 'string' },
    calls: { type: 'array', description: 'Up to 40 calls per round. Set more=true when more calls remain.', items: {
      type: 'object', additionalProperties: false, required: ['name', 'args'],
      properties: { name: { type: 'string' }, args: { type: 'string', description: 'JSON-encoded object of editor arguments' } },
    } },
    more: { type: 'boolean' },
  },
});

class PlanError extends Error {}

async function binary(provider: Provider, signal: AbortSignal) {
  const win = process.platform === 'win32';
  const dirs = [...(process.env.PATH ?? '').split(delimiter), join(homedir(), '.local', 'bin')];
  const candidates = dirs.filter(isAbsolute).map(dir => join(dir, provider + (win ? '.exe' : '')));
  if (!win && provider === 'codex') candidates.push('/Applications/Codex.app/Contents/Resources/codex');
  const override = process.env['FRAMEWEAVE_' + provider.toUpperCase() + '_PATH'];
  if (override && isAbsolute(override)) candidates.unshift(override);
  for (const path of candidates) {
    if ((await stat(path).catch(() => null))?.isFile()) return path;
  }
  // Desktop installs may only put the packaged executable on PATH inside Codex itself.
  if (win && provider === 'codex') {
    const ps = join(process.env.SystemRoot ?? 'C:/Windows', 'System32/WindowsPowerShell/v1.0/powershell.exe');
    const root = await run(ps, ['-NonInteractive', '-NoProfile', '-Command', '(Get-AppxPackage -Name OpenAI.Codex).InstallLocation'],
      { windowsHide: true, timeout: 8000, signal }).then(r => r.stdout.trim(), () => '');
    const path = join(root, 'app/resources/codex.exe');
    if (isAbsolute(root) && (await stat(path).catch(() => null))?.isFile()) return path;
  }
  throw new PlanError('Install the native ' + (provider === 'codex' ? 'Codex' : 'Claude Code') +
    ' CLI, sign in and restart the editor. You can also set FRAMEWEAVE_' + provider.toUpperCase() + '_PATH to its executable.');
}

export function parsePlan(provider: Provider, raw: string) {
  const parsed = JSON.parse(raw);
  const plan = provider === 'codex' ? parsed : parsed?.structured_output;
  if (parsed?.is_error || typeof plan?.message !== 'string' || typeof plan.more !== 'boolean' ||
      !Array.isArray(plan.calls) || plan.calls.length > 40 ||
      !plan.calls.every((call: unknown) => {
        if (!call || typeof call !== 'object' || !('name' in call) || !('args' in call) ||
            typeof call.name !== 'string' || typeof call.args !== 'string') return false;
        const args = JSON.parse(call.args);
        return args && typeof args === 'object' && !Array.isArray(args);
      })) throw new PlanError('The CLI returned an invalid edit plan. Please retry with a shorter request.');
  return { message: plan.message, calls: plan.calls, more: plan.more };
}

export async function planWithCli(provider: Provider, prompt: string, signal: AbortSignal) {
  const path = await binary(provider, signal);
  const cwd = await mkdtemp(join(tmpdir(), 'frameweave-'));
  try {
    const codex = provider === 'codex';
    if (codex) await writeFile(join(cwd, 'schema.json'), schema);
    const args = codex
      ? ['exec', '--ephemeral', '--ignore-user-config', '--sandbox', 'read-only', '--skip-git-repo-check',
        '--no-subagents', '--no-read-memories', '--disable', 'apps', '--disable', 'plugins',
        '--disable', 'shell_tool', '--disable', 'unified_exec', '--web-search', 'disabled',
        '--output-schema', 'schema.json', '--output-last-message', 'result.json', '-']
      : ['-p', '--output-format', 'json', '--json-schema', schema, '--no-session-persistence',
        '--tools', '', '--strict-mcp-config', '--disallowedTools', 'mcp__*', '--setting-sources', ''];
    const env = { ...process.env };
    for (const key of ['OPENAI_API_KEY', 'CODEX_API_KEY', 'ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDECODE']) delete env[key];
    signal.throwIfAborted();
    const job = run(path, args, { cwd, windowsHide: true, signal, env, maxBuffer: 2 ** 21 });
    // No user or project data on the command line. A CLI startup failure may close stdin early.
    job.child.stdin?.on('error', () => {}).end('You are an editor planner. Do not run commands or use tools. Return only the requested structured plan.\n' + prompt);
    const { stdout } = await job;
    return parsePlan(provider, codex ? await readFile(join(cwd, 'result.json'), 'utf8') : stdout);
  } finally {
    await rm(cwd, { force: true, recursive: true, maxRetries: 3 });
  }
}

export function agentPlan(): Plugin {
  let active = 0;
  return { name: 'local-agent-plan', configureServer(server) {
    server.middlewares.use('/api/agent-plan', async (req, res) => {
      function send(status: number, body: unknown) {
        if (res.destroyed) return;
        res.writeHead(status, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' });
        res.end(JSON.stringify(body));
      }
      const host = req.headers.host ?? '';
      if (!/^(127\.0\.0\.1|localhost):5199$/.test(host) ||
          !['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
          req.headers['x-editor-local'] !== '1' || (req.headers.origin && req.headers.origin !== 'http://' + host) ||
          (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) return send(403, { error: 'Local editor only.' });
      if (req.method !== 'POST') return send(405, { error: 'POST required.' });
      let body;
      try {
        let raw = '';
        req.setEncoding('utf8');
        for await (const chunk of req) {
          raw += chunk;
          if (raw.length > 524288) return send(413, { error: 'Project context is too large. Narrow the selection.' });
        }
        body = JSON.parse(raw);
      } catch { return send(400, { error: 'Invalid request.' }); }
      const { provider, prompt } = body ?? {};
      if ((provider !== 'codex' && provider !== 'claude') || typeof prompt !== 'string' || !prompt.trim())
        return send(400, { error: 'Choose Codex or Claude Code and enter a request.' });
      if (active >= 3) return send(429, { error: 'Three planners are already running. Wait for one to finish.' });
      if (res.destroyed) return;
      const controller = new AbortController();
      res.once('close', () => controller.abort());
      const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(180000)]);
      active++;
      try {
        send(200, await planWithCli(provider, prompt, signal));
      } catch (error) {
        // Raw process errors may contain prompt text or project metadata.
        if (signal.aborted) return send(504, { error: 'Planning timed out. Try a smaller edit.' });
        send(502, { error: error instanceof PlanError ? error.message :
          'Could not get a plan from ' + provider + '. Check CLI sign-in, version, quota and connection.' });
      } finally { active--; }
    });
  } };
}
