import assert from 'node:assert/strict';
import { createServer, request, type RequestListener } from 'node:http';
import { once } from 'node:events';
import type { ViteDevServer } from 'vite';
import { agentPlan, parsePlan } from './agent-plan.ts';

const plan = { message: 'Propose split', calls: [{ name: 'split_item', args: '{"atFrame":10,"itemId":"demo"}' }], more: false };
assert.deepEqual(parsePlan('codex', JSON.stringify(plan)), plan);
assert.deepEqual(parsePlan('claude', JSON.stringify({ structured_output: plan, is_error: false })), plan);
assert.throws(() => parsePlan('claude', JSON.stringify({ structured_output: plan, is_error: true })));
for (const args of ['[]', '5', 'text', 'null']) {
  assert.throws(() => parsePlan('codex', JSON.stringify({ ...plan, calls: [{ name: 'move_item', args }] })));
}
assert.throws(() => parsePlan('codex', JSON.stringify({ ...plan, calls: Array(41).fill(plan.calls[0]) })));

const server = createServer();
const plugin = agentPlan();
const configure = plugin.configureServer;
assert.equal(typeof configure, 'function');
if (typeof configure === 'function') {
  await configure.call(plugin as never, {
    middlewares: { use(route: string, handler: RequestListener) {
      assert.equal(route, '/api/agent-plan');
      server.on('request', handler);
    } },
  } as unknown as ViteDevServer);
}
server.listen(0, '127.0.0.1');
await once(server, 'listening');
const address = server.address();
assert(address && typeof address === 'object');
const port = address.port;
function post(headers = {}, data = '{}'): Promise<number> {
  return new Promise((resolve, reject) => {
    const req = request({ hostname: '127.0.0.1', port, method: 'POST', path: '/api/agent-plan',
      headers: { host: '127.0.0.1:5199', 'x-editor-local': '1', ...headers } }, res => {
      res.resume();
      resolve(res.statusCode!);
    });
    req.on('error', reject);
    req.end(data);
  });
}
try {
  assert.equal(await post({ 'x-editor-local': '0' }), 403);
  assert.equal(await post({ host: 'not-local:5199' }), 403);
  assert.equal(await post({ origin: 'http://localhost:5199' }), 403);
  assert.equal(await post({ 'sec-fetch-site': 'cross-site' }), 403);
  assert.equal(await post({}, 'not JSON'), 400);
  assert.equal(await post({}, 'x'.repeat(524289)), 413);
  assert.equal(await post({}, '{"provider":"other","prompt":"hello"}'), 400);
  assert.equal(await post({}, '{"provider":"codex","prompt":"  "}'), 400);
} finally {
  server.close();
}
console.log('Agent plan formats and loopback endpoint checks passed.');
