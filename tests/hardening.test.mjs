// tests/hardening.test.mjs - v2.1.0 retry-limit, security and bug-fix tests. Run: npm test
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
process.env.CHATFLOWAI_WATCH_MS ??= '0';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaz-hardening-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const KEY = 'mock-provider-key';
const CLIENT_KEY = 'mock-client-key-0123456789';
const json = (res, status, obj, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(obj));
};
const sse = (res) => res.writeHead(200, { 'content-type': 'text/event-stream' });
const data = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
const delta = (content, finish = null) => data({ choices: [{ index: 0, delta: { content }, finish_reason: finish }] });

let hits = [];
let handler;
let upstream;
let upstreamUrl;
const children = [];

before(async () => {
  upstream = http.createServer((req, res) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      hits.push({ url: req.url, headers: req.headers, body: Buffer.concat(chunks).toString('utf8') });
      handler(req, res);
    });
  });
  await new Promise((r) => upstream.listen(0, '127.0.0.1', r));
  upstreamUrl = `http://127.0.0.1:${upstream.address().port}/v1`;
});
beforeEach(() => { hits = []; });
after(async () => {
  for (const c of children) c.kill('SIGKILL');
  upstream.close();
  upstream.closeAllConnections();
  await sleep(100);
  fs.rmSync(tmp, { recursive: true, force: true });
});

function freePort() {
  return new Promise((resolve) => {
    const s = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

async function launch(script, env, url) {
  const child = spawn(process.execPath, [path.join(root, 'src', script)], { env: { ...process.env, ...env }, stdio: 'ignore', windowsHide: true });
  children.push(child);
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(url)).ok) return child; } catch {}
    await sleep(50);
  }
  throw new Error(`${script} did not start`);
}

async function proxy(extra = {}, mode = {}) {
  const port = await freePort();
  const configPath = path.join(tmp, `config-${port}.json`);
  const logFile = path.join(tmp, `proxy-${port}.log`);
  fs.writeFileSync(configPath, JSON.stringify({
    port, defaultMode: 'p', logFile, backoffInitialMs: 50, backoffMaxMs: 60, earlyHeadersGraceMs: 400,
    modes: [{ name: 'p', baseUrl: upstreamUrl, bearerToken: KEY, ...mode }], ...extra,
  }));
  const base = `http://127.0.0.1:${port}`;
  const child = await launch('server.mjs', { PLAZ_PROXY_CONFIG: configPath }, `${base}/__chatflowai/health`);
  return {
    base, child, logFile, configPath,
    config: () => JSON.parse(fs.readFileSync(configPath, 'utf8')),
    health: async () => (await fetch(`${base}/__chatflowai/health`)).json(),
    last: async () => { await sleep(60); return (await (await fetch(`${base}/__chatflowai/health`)).json()).last; },
    send: (body, headers = {}, opts = {}) => fetch(`${base}${opts.path || '/v1/chat/completions'}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...headers },
      body: typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body),
      signal: opts.signal || AbortSignal.timeout(8000),
    }),
    admin: (route, body) => fetch(`${base}/__chatflowai/${route}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }),
  };
}

test('retries stop at the attempt limit and return the last provider error', async () => {
  const p = await proxy({ maxRetryAttempts: 3 });
  handler = (q, s) => json(s, 503, { error: { code: 'service_unavailable', message: 'busy' } }, { 'retry-after': '0' });
  for (const stream of [false, true]) {
    hits = [];
    const r = await p.send({ model: 'm', stream });
    assert.equal(r.status, stream ? 200 : 503);
    assert.match(await r.text(), stream ? /retry_limit_reached/ : /service_unavailable/);
    assert.equal(hits.length, 3);
    assert.equal((await p.last()).outcome, 'retry_limit_reached');
  }
});

test('retries stop at the time limit, with an SSE error once the stream is open', async () => {
  const p = await proxy({ maxRetryAttempts: 0, maxRetryDurationMs: 700, earlyHeadersGraceMs: 50 });
  handler = (q, s) => json(s, 502, { error: { message: 'bad gateway' } });
  const t0 = Date.now();
  const r = await p.send({ model: 'm', stream: true });
  const text = await r.text();
  assert.equal(r.status, 200);
  assert.match(text, /event: error\ndata: .*retry_limit_reached/);
  assert.ok(Date.now() - t0 < 3000);
});

test('an unreachable provider ends in a clear 502 after the limit', async () => {
  const p = await proxy({ maxRetryAttempts: 2 }, { baseUrl: `http://127.0.0.1:${await freePort()}/v1` });
  const r = await p.send({ model: 'm' });
  assert.equal(r.status, 502);
  assert.equal((await r.json()).error.code, 'retry_limit_reached');
});

test('permanent errors are never retried', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 429, { error: { code: 'insufficient_quota', type: 'insufficient_quota', message: 'quota' } });
  for (const stream of [false, true]) {
    hits = [];
    const r = await p.send({ model: 'm', stream });
    assert.equal(r.status, 429);
    await r.text();
    assert.equal(hits.length, 1);
  }
  handler = (q, s) => { sse(s); s.end(data({ error: { code: 'context_length_exceeded', message: 'Too long, shorten it and try again.' } })); };
  hits = [];
  assert.match(await (await p.send({ model: 'm', stream: true })).text(), /context_length_exceeded/);
  assert.equal(hits.length, 1);
});

test('a rate limit with a permanent-looking type is still retried', async () => {
  const p = await proxy();
  handler = (q, s) => (hits.length === 1
    ? json(s, 429, { error: { code: 'rate_limit_exceeded', type: 'permission_error', message: 'slow down' } })
    : json(s, 200, { ok: true }));
  assert.equal((await p.send({ model: 'm' })).status, 200);
  assert.equal(hits.length, 2);
});

test('slow non-streaming replies ignore headerTimeoutMs, and a real timeout is not resent', async () => {
  const p = await proxy({ headerTimeoutMs: 300, nonStreamTimeoutMs: 1200 });
  handler = (q, s) => setTimeout(() => json(s, 200, { ok: true }), 700);
  assert.equal((await p.send({ model: 'm' })).status, 200);
  assert.equal(hits.length, 1);
  hits = [];
  handler = () => {};
  const r = await p.send({ model: 'm' });
  assert.equal(r.status, 504);
  assert.equal((await r.json()).error.code, 'upstream_timeout');
  await sleep(200);
  assert.equal(hits.length, 1);
});

test('a dropped answer ends with an error event; a finished one does not', async () => {
  const p = await proxy();
  handler = (q, s) => { sse(s); s.write(delta('half')); s.write('data: {"choi'); setTimeout(() => s.destroy(), 80); };
  let text = await (await p.send({ model: 'm', stream: true })).text();
  assert.match(text, /half/);
  assert.match(text, /upstream_stream_interrupted/);
  assert.equal(text.includes('{"choi\n'), false);
  assert.equal((await p.last()).outcome, 'mid_stream_drop');

  handler = (q, s) => { sse(s); s.write(delta('half')); setTimeout(() => s.end(), 50); };
  assert.match(await (await p.send({ model: 'm', stream: true })).text(), /upstream_stream_interrupted/);

  handler = (q, s) => { sse(s); s.write(delta('all')); s.end(delta('', 'stop')); };
  text = await (await p.send({ model: 'm', stream: true })).text();
  assert.equal(text, `${delta('all')}${delta('', 'stop')}data: [DONE]\n\n`);
  assert.equal((await p.last()).outcome, 'ok');

  handler = (q, s) => { sse(s); s.write(delta('all')); s.end('data: [DONE]'); };
  text = await (await p.send({ model: 'm', stream: true })).text();
  assert.equal(text, `${delta('all')}${data({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] })}data: [DONE]\n\n`);
  assert.equal((await p.last()).outcome, 'ok');
});

test('split chunks, CRLF separators and multi-byte text pass through unchanged', async () => {
  const p = await proxy();
  const wire = Buffer.from((delta('héllo 🌍') + delta('two') + delta('', 'stop') + 'data: [DONE]\n\n').replace(/\n/g, '\r\n'));
  handler = async (q, s) => {
    sse(s);
    for (let i = 0; i < wire.length; i += 7) { s.write(wire.subarray(i, i + 7)); await sleep(1); }
    s.end();
  };
  assert.equal(await (await p.send({ model: 'm', stream: true })).text(), wire.toString('utf8'));
});

test('a tool call finishing is not mistaken for the end of the answer', async () => {
  const p = await proxy();
  handler = (q, s) => {
    sse(s);
    s.write(data({ type: 'response.output_text.delta', delta: 'a' }));
    s.write(data({ type: 'response.web_search_call.completed' }));
    setTimeout(() => s.end(), 50);
  };
  assert.match(await (await p.send({ model: 'm', stream: true }, {}, { path: '/v1/responses' })).text(), /upstream_stream_interrupted/);
  assert.equal((await p.last()).outcome, 'mid_stream_drop_no_terminal');
});

test('pressing Stop is recorded as a cancellation, not an error', async () => {
  const p = await proxy();
  handler = (q, s) => {
    sse(s);
    const timer = setInterval(() => s.write(delta('x')), 30);
    s.on('close', () => clearInterval(timer));
  };
  const ac = new AbortController();
  const r = await p.send({ model: 'm', stream: true }, {}, { signal: ac.signal });
  await r.body.getReader().read();
  ac.abort();
  await sleep(300);
  assert.equal((await p.last()).outcome, 'client_disconnected');
  assert.equal((await p.health()).counters.errors, 0);
});

test('large JSON replies to streaming requests are not cut off', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 200, { text: 'a'.repeat(3_000_000) });
  assert.equal((await (await p.send({ model: 'm', stream: true })).json()).text.length, 3_000_000);
});

test('a client that stops reading slows the provider instead of filling memory', async () => {
  const p = await proxy();
  let sent = 0;
  const line = delta('x'.repeat(65536));
  handler = (q, s) => {
    sse(s);
    let n = 0;
    const pump = () => {
      while (n < 2000 && !s.destroyed) {
        n++;
        sent += line.length;
        if (!s.write(line)) return s.once('drain', pump);
      }
    };
    pump();
  };
  const req = http.request(`${p.base}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json' } }, (res) => res.pause());
  req.on('error', () => {});
  req.end(JSON.stringify({ model: 'm', stream: true }));
  await sleep(1500);
  req.destroy();
  assert.ok(sent > 0 && sent < 40e6, `provider sent ${sent} bytes`);
});

test('requests from other websites are refused by both servers', async () => {
  const p = await proxy({ allowedOrigins: ['https://trusted.example'] });
  handler = (q, s) => json(s, 200, { ok: true });
  for (const origin of ['https://evil.example', 'null', 'http://localhost.evil.example']) {
    const r = await p.send({ model: 'm' }, { origin });
    assert.equal(r.status, 403, origin);
  }
  assert.equal((await fetch(`${p.base}/v1/models`, { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
  assert.equal(hits.length, 0);
  for (const origin of ['http://localhost:3000', 'https://trusted.example', 'vscode-webview://abc']) {
    assert.equal((await p.send({ model: 'm' }, { origin })).status, 200, origin);
  }
  assert.equal((await p.send({ model: 'm' })).status, 200);

  const port = await freePort();
  const dash = `http://127.0.0.1:${port}`;
  await launch('dashboard.mjs', { CHATFLOWAI_DASHBOARD_PORT: String(port), CHATFLOWAI_PROXY_URL: p.base, CHATFLOWAI_PROXY_LOG: p.logFile }, `${dash}/__dashboard/health`);
  assert.equal((await fetch(`${dash}/api/data`, { headers: { origin: 'https://evil.example' } })).status, 403);
  assert.equal((await fetch(`${dash}/api/data`, { headers: { origin: dash } })).status, 200);
});

test('the client key is enforced, never forwarded, and can be replaced or turned off', async () => {
  const p = await proxy({ clientKey: CLIENT_KEY });
  handler = (q, s) => json(s, 200, { ok: true });
  assert.equal((await p.send({ model: 'm' })).status, 401);
  assert.equal((await p.send({ model: 'm' }, { authorization: 'Bearer wrong' })).status, 401);
  assert.equal(hits.length, 0);
  assert.equal((await p.send({ model: 'm' }, { authorization: `Bearer ${CLIENT_KEY}` })).status, 200);
  assert.equal((await p.send({ model: 'm' }, { 'x-api-key': CLIENT_KEY })).status, 200);
  for (const h of hits) {
    assert.equal(h.headers.authorization, `Bearer ${KEY}`);
    assert.equal(JSON.stringify(h.headers).includes(CLIENT_KEY), false);
  }
  const health = JSON.stringify(await p.health()) + (await (await fetch(`${p.base}/__chatflowai/settings`)).text());
  assert.equal(health.includes(CLIENT_KEY), false);

  const { clientKey: newClientKey } = await (await p.admin('settings', { clientKey: 'generate' })).json();
  assert.equal((await (await p.admin('settings', { clientKey: 'show' })).json()).clientKey, newClientKey);
  assert.match(newClientKey, /^plaz-[0-9a-f]{48}$/);
  assert.equal(p.config().clientKey, newClientKey);
  assert.equal((await p.send({ model: 'm' }, { authorization: `Bearer ${CLIENT_KEY}` })).status, 401);
  assert.equal((await p.send({ model: 'm' }, { authorization: `Bearer ${newClientKey}` })).status, 200);
  assert.equal(fs.readFileSync(p.logFile, 'utf8').includes(newClientKey), false);

  assert.equal((await p.admin('settings', { clientKey: 'my-own' })).status, 400);
  assert.equal((await p.admin('settings', { clientKey: 'off' })).status, 200);
  assert.equal('clientKey' in p.config(), false);
  assert.equal((await p.send({ model: 'm' })).status, 200);
});

test('a provider without a saved key still receives the key sent by the app', async () => {
  const p = await proxy({ clientKey: CLIENT_KEY }, { bearerToken: undefined });
  handler = (q, s) => json(s, 200, { ok: true });
  assert.equal((await p.send({ model: 'm' }, { authorization: 'Bearer my-real-key' })).status, 200);
  assert.equal(hits[0].headers.authorization, 'Bearer my-real-key');
});

test('moving a provider to another host needs the API key again', async () => {
  const p = await proxy();
  const other = `http://127.0.0.1:${await freePort()}/v1`;
  const r = await p.admin('providers', { name: 'p', baseUrl: other });
  assert.equal(r.status, 400);
  assert.match((await r.json()).error, /Enter the API key again/);
  assert.equal(p.config().modes[0].baseUrl, upstreamUrl);
  assert.equal((await p.admin('providers', { name: 'p', baseUrl: upstreamUrl.replace('/v1', '/v2') })).status, 200);
  assert.equal(p.config().modes[0].bearerToken, KEY);
  assert.equal((await p.admin('providers', { name: 'p', baseUrl: other, bearerToken: 'new' })).status, 200);
  assert.equal(p.config().modes[0].bearerToken, 'new');
});

test('compressed and unreadable bodies cannot get around the model block', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 200, { ok: true });
  const pack = { gzip: zlib.gzipSync, br: zlib.brotliCompressSync, deflate: zlib.deflateSync };
  for (const [encoding, compress] of Object.entries(pack)) {
    const r = await p.send(compress(JSON.stringify({ model: 'gpt-6-luna' })), { 'content-encoding': encoding });
    assert.equal(r.status, 400, encoding);
    assert.equal((await r.json()).error.code, 'model_blocked');
  }
  for (const [body, headers] of [
    ['not gzip', { 'content-encoding': 'gzip' }],
    [zlib.gzipSync('{}'), { 'content-encoding': 'made-up' }],
    ['\uFEFF{"model":"gpt-6-luna"}', {}],
  ]) {
    const r = await p.send(body, headers);
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error.rule, 'unreadable_body');
  }
  assert.equal(hits.length, 0);
  assert.equal((await p.send(zlib.gzipSync('{"model":"fine"}'), { 'content-encoding': 'gzip' })).status, 200);
  assert.equal(hits[0].body, '{"model":"fine"}');
  assert.equal(hits[0].headers['content-encoding'], undefined);
  assert.equal((await p.send('--x\r\nfile\r\n--x--', { 'content-type': 'multipart/form-data; boundary=x' })).status, 200);
});

test('a small compressed body that expands past the size limit is refused', async () => {
  const p = await proxy({ maxBodyBytes: 100_000 });
  assert.equal((await p.send(zlib.gzipSync('a'.repeat(5_000_000)), { 'content-encoding': 'gzip' })).status, 413);
});

test('dashboard sorts active retries by age and rates only provider answers', async () => {
  const port = await freePort();
  const log = path.join(tmp, 'dash.log');
  const now = Date.now();
  const line = (id, ago, event, extra) => JSON.stringify({ ts: new Date(now - ago).toISOString(), id, event, attempt: 1, mode: 'p', status: 429, ...extra });
  fs.writeFileSync(log, [
    line('new', 5000, 'retry'), line('old', 60000, 'retry'), line('mid', 30000, 'retry'),
    line('1', 9000, 'request', { outcome: 'ok' }), line('2', 9000, 'request', { outcome: 'client_disconnected' }), line('3', 9000, 'request', { outcome: 'model_blocked' }),
  ].join('\n') + '\n');
  const dash = `http://127.0.0.1:${port}`;
  await launch('dashboard.mjs', { CHATFLOWAI_DASHBOARD_PORT: String(port), CHATFLOWAI_PROXY_URL: 'http://127.0.0.1:9', CHATFLOWAI_PROXY_LOG: log }, `${dash}/__dashboard/health`);
  const d = await (await fetch(`${dash}/api/data`)).json();
  assert.deepEqual(d.active.map((a) => a.id), ['old', 'mid', 'new']);
  assert.equal(d.summary.successRatePct, 100);
});

test('leak check finds modern keys and private words without printing them', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'leak-'));
  const words = path.join(tmp, 'words.txt');
  fs.writeFileSync(words, 'secretname\n');
  const run = (text) => {
    fs.writeFileSync(path.join(dir, 'a.txt'), text);
    return spawnSync(process.execPath, [path.join(root, 'scripts', 'check-leaks.mjs'), dir], { encoding: 'utf8', env: { ...process.env, PLAZ_LEAK_WORDS: words } });
  };
  assert.equal(run('sk-your-key and task-list').status, 0);
  for (const prefix of ['sk-', 'sk-proj-', 'sk-ant-api03-', 'sk-or-v1-']) {
    assert.equal(run(`key: ${prefix}${'a1B2'.repeat(8)}`).status, 1, prefix);
  }
  const r = run('owner SecretName');
  assert.equal(r.status, 1);
  assert.equal(/secretname/i.test(r.stdout + r.stderr), false);
});

const chunk = (model, content, finish = null) => data({ model, choices: [{ index: 0, delta: { content }, finish_reason: finish }] });

test('an answer from a cheaper model is stopped before any of it is shown', async () => {
  const p = await proxy({ maxModelSwapRetries: 1 });
  for (const served of ['gpt-6-luna', 'gpt-6.3-astra-mini', 'gpt-6.1-sol']) {
    handler = (q, s) => { sse(s); s.write(chunk(served, '')); s.end(chunk(served, 'cheap answer', 'stop')); };
    hits = [];
    const text = await (await p.send({ model: 'gpt-6.3-astra', stream: true })).text();
    assert.equal(text.includes('cheap answer'), false, served);
    assert.match(text, /model_swapped/);
    assert.equal(hits.length, 2, 'one retry in case the provider recovers');
    assert.equal((await p.last()).outcome, 'model_swapped');
    assert.equal((await p.last()).servedModel, served);

    handler = (q, s) => json(s, 200, { model: served, choices: [{ message: { content: 'cheap answer' } }] });
    hits = [];
    const r = await p.send({ model: 'gpt-6.3-astra' });
    assert.equal(r.status, 422);
    assert.equal((await r.json()).error.served_model, served);
    assert.equal(hits.length, 1);
  }
  assert.equal((await p.health()).counters.errors, 0);
});

test('a provider that recovers after one swap gives a clean answer', async () => {
  const p = await proxy();
  handler = (q, s) => {
    const served = hits.length === 1 ? 'gpt-6-luna' : 'gpt-6.3-astra';
    sse(s);
    s.write(data({ type: 'response.created', response: { model: served } }));
    s.write(data({ type: 'response.output_text.delta', delta: served }));
    s.end(data({ type: 'response.completed', response: { model: served } }));
  };
  const text = await (await p.send({ model: 'gpt-6.3-astra', stream: true }, {}, { path: '/v1/responses' })).text();
  assert.equal(text.includes('luna'), false);
  assert.match(text, /response.completed/);
  assert.equal((await p.last()).outcome, 'ok');
});

test('a swap in the middle of an answer cuts it off', async () => {
  const p = await proxy();
  handler = (q, s) => { sse(s); s.write(chunk('gpt-6.3-astra', 'good ')); setTimeout(() => s.end(chunk('gpt-6-luna', 'cheap', 'stop')), 60); };
  const text = await (await p.send({ model: 'gpt-6.3-astra', stream: true })).text();
  assert.match(text, /good /);
  assert.equal(text.includes('cheap"'), false);
  assert.match(text, /model_swapped/);
});

test('the model reported in a response header is checked too', async () => {
  const p = await proxy({ maxModelSwapRetries: 0 });
  handler = (q, s) => { s.writeHead(200, { 'content-type': 'text/event-stream', 'openai-model': 'gpt-6-luna' }); s.end(delta('cheap', 'stop')); };
  assert.match(await (await p.send({ model: 'gpt-6.3-astra', stream: true })).text(), /model_swapped/);
});

test('a finished answer always ends properly for the app', async () => {
  const p = await proxy({ finishGraceMs: 200 });
  const part = (d, f = null) => data({ id: 'c', model: 'big', choices: [{ index: 0, delta: d, finish_reason: f }] });
  const call = (extra = {}) => part({ content: 'Looking. ' }) + part({ tool_calls: [{ index: 0, id: 'call_1', type: 'function', function: { name: 'shell', arguments: '' }, ...extra }] }) + part({ tool_calls: [{ index: 0, function: { arguments: '{"command":"ls"}' } }] });
  const used = data({ id: 'c', model: 'big', choices: [], usage: { prompt_tokens: 3, completion_tokens: 2, total_tokens: 5 } });
  const done = 'data: [DONE]\n\n';
  const read = async () => {
    const text = await (await p.send({ model: 'big', stream: true }, {}, { path: '/v1/chat/completions' })).text();
    const events = text.split('\n\n').filter((e) => e.startsWith('data: {')).map((e) => JSON.parse(e.slice(6)));
    const calls = events.flatMap((e) => e.choices?.[0]?.delta?.tool_calls || []);
    return { text, reasons: events.map((e) => e.choices?.[0]?.finish_reason).filter((r) => r != null), ids: calls.map((c) => c.id).filter(Boolean), last: text.trimEnd().endsWith('[DONE]'), events };
  };
  const cases = {
    'kept open after the finish': [call() + part({}, 'tool_calls'), true],
    'kept open after the usage': [call() + part({}, 'tool_calls') + used, true],
    'kept open after the end': [call() + part({}, 'tool_calls') + used + done, true],
    'no finish reason': [call() + done],
    'empty finish reason': [call() + part({}, '') + used + done],
    'stop after a tool call': [call() + part({}, 'stop') + used + done],
    'two finish reasons': [call() + part({}, 'tool_calls') + part({}, 'stop') + used + done],
    'another word for it': [call() + part({}, 'tool_use') + used + done],
    'no id': [call({ id: undefined }) + part({}, 'tool_calls') + done],
    'finished too early': [part({ content: 'Hm. ' }, 'stop') + call() + part({}, 'tool_calls') + used + done],
    'no end marker': [call() + part({}, 'tool_calls')],
  };
  for (const [name, [body, open]] of Object.entries(cases)) {
    handler = (q, s) => { sse(s); if (open) s.write(body); else s.end(body); };
    const r = await read();
    assert.deepEqual(r.reasons, ['tool_calls'], name);
    assert.equal(r.ids.length, 1, name);
    assert.equal(r.last, true, name);
    assert.match(r.text, /Looking/, name);
    assert.equal((await p.last()).outcome, 'ok', name);
  }
  handler = (q, s) => { sse(s); s.end(part({ content: 'Hm. ' }, 'stop') + call() + part({}, 'tool_calls') + done); };
  assert.equal((await read()).text.match(/Hm\. /g).length, 1);
  handler = (q, s) => { sse(s); s.write(part({ content: 'Hello' }, 'stop')); };
  assert.deepEqual((await read()).reasons, ['stop']);
  const usual = call() + part({}, 'tool_calls') + used + done;
  handler = (q, s) => { sse(s); s.end(usual); };
  assert.equal((await read()).text.includes(call() + part({}, 'tool_calls')), true, 'a normal answer is left alone');
  handler = (q, s) => { sse(s); s.end(call()); };
  assert.match((await read()).text, /connection dropped/);
});

test('an answer that goes silent halfway is not waited for forever', async () => {
  const p = await proxy({ finishGraceMs: 200, answerStallMs: 700 });
  handler = (q, s) => { sse(s); s.write(chunk('big', 'Half an ans')); };
  const text = await (await p.send({ model: 'big', stream: true })).text();
  assert.match(text, /Half an ans[\s\S]*connection dropped/);
  assert.match((await p.last()).outcome, /mid_stream_drop/);
  handler = (q, s) => { sse(s); s.write(chunk('big', 'slow ')); setTimeout(() => s.write(chunk('big', 'but ')), 450); setTimeout(() => s.end(chunk('big', 'fine', 'stop') + 'data: [DONE]\n\n'), 900); };
  assert.match(await (await p.send({ model: 'big', stream: true })).text(), /slow[\s\S]*but[\s\S]*fine/);
  assert.equal((await p.last()).outcome, 'ok');
});

test('answers that are not streamed get a usable ending too', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 200, { model: 'big', choices: [{ index: 0, finish_reason: 'stop', message: { role: 'assistant', content: null, tool_calls: [{ type: 'function', function: { name: 'shell', arguments: '{}' } }] } }] });
  const [choice] = (await (await p.send({ model: 'big' }, {}, { path: '/v1/chat/completions' })).json()).choices;
  assert.equal(choice.finish_reason, 'tool_calls');
  assert.match(choice.message.tool_calls[0].id, /^call_/);
});

test('every place where a provider admits a swap is checked', async () => {
  const p = await proxy({ maxModelSwapRetries: 0 });
  const A = 'gpt-6.3-astra';
  const answer = (served) => JSON.stringify({ model: served, choices: [{ message: { content: 'cheap' } }] });
  const plain = (served, headers) => (q, s) => { s.writeHead(200, headers); s.end(answer(served)); };
  const streamed = (headers) => (q, s) => { s.writeHead(200, { 'content-type': 'text/event-stream', ...headers }); s.end(chunk(A, 'cheap', 'stop')); };
  const cases = [
    [true, streamed({ 'x-litellm-attempted-fallbacks': '1' }), 'served_fallback'],
    [false, plain(A, { 'content-type': 'application/json', 'x-litellm-attempted-fallbacks': '2' }), 'served_fallback'],
    [false, plain(A, { 'content-type': 'application/json', 'openai-model': 'gpt-6.1-mini' }), 'served_mismatch'],
    [true, streamed({ 'openai-model': A, 'x-upstream-model': 'gpt-6.1-mini' }), 'served_mismatch'],
    [false, plain('gpt-6.1-mini', { 'content-type': 'text/plain' }), 'served_mismatch'],
    [false, plain('gpt-6.1-mini', {}), 'served_mismatch'],
    [false, (q, s) => { sse(s); s.end(chunk('gpt-6.1-mini', 'cheap', 'stop')); }, 'served_mismatch'],
    [true, (q, s) => {
      sse(s);
      s.write(data({ type: 'response.created', response: { model: A, headers: { 'OpenAI-Model': 'gpt-6.1-mini' } } }));
      s.write(data({ type: 'response.output_text.delta', delta: 'cheap' }));
      s.end(data({ type: 'response.completed', response: { model: A } }));
    }, 'served_mismatch', '/v1/responses'],
  ];
  for (const [i, [stream, h, rule, path]] of cases.entries()) {
    handler = h;
    const text = await (await p.send({ model: A, stream }, {}, path ? { path } : {})).text();
    assert.match(text, /model_swapped/, `case ${i}`);
    assert.equal(text.includes('cheap"'), false, `case ${i}`);
    assert.deepEqual([(await p.last()).outcome, (await p.last()).policyRule], ['model_swapped', rule], `case ${i}`);
  }
  for (const headers of [{ 'x-litellm-attempted-fallbacks': '0' }, { 'openai-model': A }]) {
    handler = streamed(headers);
    assert.match(await (await p.send({ model: A, stream: true })).text(), /cheap/);
  }
  handler = streamed({ 'x-litellm-attempted-fallbacks': '1' });
  assert.equal((await p.admin('providers', { name: 'p', allowServed: { requested: A, served: 'unnamed fallback model' } })).status, 200);
  assert.match(await (await p.send({ model: A, stream: true })).text(), /cheap/, 'a trusted fallback can be allowed');
});

test('a provider that falls back once is asked again', async () => {
  const p = await proxy();
  handler = (q, s) => {
    const first = hits.length === 1;
    s.writeHead(200, { 'content-type': 'text/event-stream', ...(first ? { 'x-litellm-attempted-fallbacks': '1' } : {}) });
    s.end(chunk('gpt-6.3-astra', first ? 'cheap' : 'real', 'stop'));
  };
  const text = await (await p.send({ model: 'gpt-6.3-astra', stream: true })).text();
  assert.equal(text.includes('cheap'), false);
  assert.match(text, /real/);
  assert.equal((await p.last()).servedModel, 'gpt-6.3-astra');
});

test('answers without a model name can be stopped too', async () => {
  const p = await proxy({ maxModelSwapRetries: 0 });
  const both = async () => {
    handler = (q, s) => { sse(s); s.end(delta('hello', 'stop')); };
    const stream = await (await p.send({ model: 'big', stream: true })).text();
    handler = (q, s) => json(s, 200, { choices: [{ message: { content: 'hello' } }] });
    return [stream, await (await p.send({ model: 'big' })).text()];
  };
  for (const text of await both()) assert.match(text, /hello/);
  assert.equal((await p.admin('settings', { namedOnly: true })).status, 200);
  assert.equal(p.config().namedOnly, true);
  for (const text of await both()) {
    assert.match(text, /did not say which model answered/);
    assert.equal(text.includes('hello'), false);
  }
  handler = (q, s) => { sse(s); s.end(chunk('big', 'hello', 'stop')); };
  assert.match(await (await p.send({ model: 'big', stream: true })).text(), /hello/);
});

test('other names for the same model are accepted', async () => {
  const p = await proxy();
  for (const [asked, served] of [
    ['gpt-6.3-astra', 'gpt-6.3-astra-2026-11-05'],
    ['openai/gpt-6.3-astra', 'gpt-6.3-astra'],
    ['gpt-6.3-astra', 'openai/GPT-6.3-Astra:free'],
    ['gpt-6.3-astra-high', 'gpt-6.3-astra'],
    ['gpt-6.3', 'gpt-6.3-astra'],
    ['claude-sonnet-4.5', 'claude-sonnet-4-5-20250929'],
    ['claude-sonnet-latest', 'claude-sonnet-5-6'],
    ['gpt-4o-mini', 'gpt-4o-mini-2024-07-18'],
    ['qwen3:235b', 'qwen3-235b'],
    ['deepseek-r1', 'deepseek-r1:671b'],
    ['claude-opus-5-6', 'claude-opus-5-6@20260901'],
    ['GPT 6.3 Astra', 'gpt-6.3-astra (high)'],
    ['gpt-6.3-astra-max', 'gpt-6.3-astra'],
    ['deepseek-v4', 'deepseek-v4-fp8'],
    ['gpt-6', 'gpt-6-sol'],
  ]) {
    handler = (q, s) => json(s, 200, { model: served });
    assert.equal((await p.send({ model: asked })).status, 200, `${asked} -> ${served}`);
  }
  for (const [asked, served] of [['gpt-6.3', 'gpt-6.3-flash'], ['gpt-4o', 'gpt-4o-mini-2024-07-18'], ['claude-opus-5-5', 'claude-haiku-5-5'], ['gpt-6.3-astra', 'gpt-6.2-astra'], ['gpt-6', 'gpt-6-terra'], ['qwen3:235b', 'qwen3:4b'], ['gpt-6.3-astra', 'gpt-6.3-astra (gpt-6-luna)'], ['gpt-6.3-astra', 'gpt-6.3-astra:mini'], ['gpt-5.1-codex-max', 'gpt-5.1-codex'], ['qwen3-max', 'qwen3'], ['gpt-6.3-astra', 'gpt-6.3-astra-spark']]) {
    handler = (q, s) => json(s, 200, { model: served });
    assert.equal((await p.send({ model: asked })).status, 422, `${asked} -> ${served}`);
  }
});

test('an allowed name is remembered, and the guard level can be changed', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 200, { model: 'house-name-7' });
  assert.equal((await p.send({ model: 'big-model' })).status, 422);
  assert.equal((await p.admin('providers', { name: 'p', allowServed: { requested: 'big-model', served: 'house-name-7' } })).status, 200);
  assert.equal((await p.send({ model: 'big-model' })).status, 200);
  assert.deepEqual(p.config().modes[0].allowedServedModels, { 'big-model': ['house-name-7'] });
  assert.equal((await p.send({ model: 'other' })).status, 422);
  assert.equal((await p.admin('settings', { modelGuard: 'blocked-only' })).status, 200);
  assert.equal((await p.send({ model: 'other' })).status, 200);
  handler = (q, s) => json(s, 200, { model: 'gpt-6-luna' });
  assert.equal((await p.send({ model: 'other' })).status, 422);
  assert.equal(p.config().modelGuard, 'blocked-only');
});

test('blocked models cannot be requested through variants, fallback lists or repeated keys', async () => {
  const p = await proxy({ blockedModels: ['gpt-6-luna', '*-nova*'] });
  handler = (q, s) => json(s, 200, { ok: true });
  for (const model of ['gpt-6-luna-2026-10-01', 'openai/gpt-6-luna:free', 'gpt-6-luna-preview', 'gpt-6-luna-pro', 'x/some-nova-2']) {
    assert.equal((await p.send({ model })).status, 400, model);
  }
  for (const body of [{ model: 'fine', models: ['fine', 'gpt-6-luna'] }, { model: 'fine', fallbacks: [{ model: 'gpt-6-luna' }] }]) {
    const r = await p.send(body);
    assert.equal(r.status, 400);
    assert.equal((await r.json()).error.rule, 'fallback_blocked');
  }
  assert.equal(hits.length, 0);
  assert.equal((await p.send('{"model":"gpt-6-luna","model":"fine"}')).status, 200);
  assert.equal(hits[0].body, '{"model":"fine"}');
  assert.equal((await p.send({ model: 'gpt-6-lunar' })).status, 200);
});

test('blocked models are hidden from the model list', async () => {
  const p = await proxy();
  handler = (q, s) => json(s, 200, { object: 'list', data: [{ id: 'gpt-6.3-astra' }, { id: 'gpt-6-luna' }] });
  const list = await (await fetch(`${p.base}/v1/models`)).json();
  assert.deepEqual(list.data.map((m) => m.id), ['gpt-6.3-astra']);
});

test('Claude-style requests get the right key header, early retries and a model check', async () => {
  const p = await proxy({ clientKey: CLIENT_KEY });
  const event = (type, extra = {}) => `event: ${type}\ndata: ${JSON.stringify({ type, ...extra })}\n\n`;
  const start = (model) => event('message_start', { message: { model } }) + event('content_block_start', { index: 0, content_block: { type: 'text', text: '' } });
  handler = (q, s) => {
    sse(s);
    if (hits.length === 1) return s.end(start('claude-opus-5-5') + event('error', { error: { type: 'overloaded_error', message: 'Overloaded' } }));
    s.end(start('claude-opus-5-5') + event('content_block_delta', { delta: { type: 'text_delta', text: 'hi' } }) + event('message_stop'));
  };
  const send = () => p.send({ model: 'claude-opus-5-5', stream: true }, { 'x-api-key': CLIENT_KEY }, { path: '/v1/messages' });
  const text = await (await send()).text();
  assert.equal(text.match(/event: message_start/g).length, 1);
  assert.match(text, /message_stop/);
  assert.equal(text.includes('interrupted'), false);
  assert.equal(hits.length, 2);
  assert.equal(hits[1].headers['x-api-key'], KEY);
  assert.equal(hits[1].headers.authorization, `Bearer ${KEY}`);
  handler = (q, s) => { sse(s); s.end(start('claude-haiku-5-5') + event('content_block_delta', { delta: { text: 'cheap' } })); };
  assert.match(await (await send()).text(), /model_swapped/);
});

test('connecting an app keeps its other settings, and disconnecting restores them', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'apps-'));
  const files = { codex: path.join(dir, 'codex', 'config.toml'), claude: path.join(dir, 'claude', 'settings.json'), opencode: path.join(dir, 'xdg', 'opencode', 'opencode.json') };
  for (const f of Object.values(files)) fs.mkdirSync(path.dirname(f), { recursive: true });
  const before = {
    codex: 'model = "gpt-6.3-astra"\r\nmodel_provider = "mine"\r\n\r\n[model_providers.mine]\r\nname = "Mine"\r\n',
    claude: JSON.stringify({ model: 'opus', env: { A: '1' } }, null, 2) + '\n',
    opencode: JSON.stringify({ $schema: 'https://opencode.ai/config.json', provider: { mine: { name: 'Mine' } } }, null, 2) + '\n',
  };
  for (const [app, text] of Object.entries(before)) fs.writeFileSync(files[app], text);
  Object.assign(process.env, { CODEX_HOME: path.dirname(files.codex), CLAUDE_CONFIG_DIR: path.dirname(files.claude), XDG_CONFIG_HOME: path.join(dir, 'xdg') });
  try {
    const p = await proxy({ clientKey: CLIENT_KEY });
    handler = (q, s) => json(s, q.headers.authorization ? 200 : 401, { data: [{ id: 'gpt-6.3-astra' }, { id: 'gpt-6-luna' }] });
    const act = async (app, action) => (await p.admin('settings', { app, action })).json();
    for (const app of Object.keys(files)) {
      assert.equal((await act(app, 'connect')).apps[app].connected, true, app);
      assert.equal((await act(app, 'connect')).ok, true);
      assert.ok(fs.readFileSync(files[app], 'utf8').includes(CLIENT_KEY));
      assert.equal(fs.readFileSync(`${files[app]}.before-plaz`, 'utf8'), before[app]);
    }
    assert.deepEqual(Object.keys(JSON.parse(fs.readFileSync(files.opencode, 'utf8')).provider.plaz.models), ['gpt-6.3-astra']);
    const { clientKey } = await (await p.admin('settings', { clientKey: 'generate' })).json();
    for (const f of Object.values(files)) assert.ok(fs.readFileSync(f, 'utf8').includes(clientKey));
    for (const app of Object.keys(files)) {
      assert.equal((await act(app, 'disconnect')).apps[app].connected, false, app);
      assert.equal(fs.readFileSync(files[app], 'utf8'), before[app], app);
    }
    for (const f of Object.values(files)) fs.rmSync(f);
    for (const app of Object.keys(files)) await act(app, 'disconnect');
    for (const f of Object.values(files)) assert.equal(fs.existsSync(f), false, 'disconnecting never creates a config');
    fs.writeFileSync(files.claude, '{ // a comment\n}');
    assert.equal((await p.admin('settings', { app: 'claude', action: 'connect' })).status, 409);
    assert.equal(fs.readFileSync(files.claude, 'utf8'), '{ // a comment\n}');
  } finally {
    for (const k of ['CODEX_HOME', 'CLAUDE_CONFIG_DIR', 'XDG_CONFIG_HOME']) delete process.env[k];
  }
});

test('the key list is masked, and a key can be replaced on its own', async () => {
  const secret = ['sk', 'or', 'v1', 'mock', 'secret', 'value', '9bea'].join('-');
  const p = await proxy({}, { bearerToken: secret, allowedModels: ['m'] });
  const text = await (await fetch(`${p.base}/__chatflowai/keys`)).text();
  assert.equal(text.includes(secret), false);
  const [row] = JSON.parse(text).providers;
  assert.equal(row.keys[0].maskedKey, 'sk-or-••••9bea');
  assert.equal(row.keys[0].service, 'OpenRouter');
  assert.equal((await p.admin('providers', { name: 'p', bearerToken: 'replacement-key' })).status, 200);
  assert.deepEqual(p.config().modes[0], { name: 'p', baseUrl: upstreamUrl, bearerToken: 'replacement-key', allowedModels: ['m'] });
});

test('key checks report good, bad and uncheckable keys', async () => {
  const p = await proxy();
  const check = async (bearerToken) => (await p.admin('providers/test', { baseUrl: upstreamUrl, bearerToken })).json();
  handler = (q, s) => (q.headers.authorization === 'Bearer good' ? json(s, 200, { data: [{ id: 'a' }] }) : json(s, 401, {}));
  assert.equal((await check('good')).accepted, true);
  assert.equal((await check('bad')).accepted, false);
  handler = (q, s) => json(s, 200, { data: [{ id: 'a' }] });
  assert.equal((await check('anything')).accepted, null);
  handler = (q, s) => json(s, 404, {});
  assert.equal((await check('good')).accepted, null);
});

test('the health check reports which APIs work, wrong models and errors', async () => {
  const p = await proxy();
  const check = async (body) => (await p.admin('providers/check', { name: 'p', baseUrl: upstreamUrl, ...body })).json();
  const states = (r) => Object.fromEntries(r.apis.map((a) => [a.api, a.state]));
  handler = (q, s) => {
    if (q.url.endsWith('/messages')) return json(s, 404, { error: { message: 'no such route' } });
    sse(s);
    if (q.url.endsWith('/responses')) return s.end(data({ type: 'response.created', response: { model: 'big-1' } }) + data({ type: 'response.output_text.delta', delta: 'OK' }) + data({ type: 'response.completed' }));
    s.end(chunk('big-1', 'OK', 'stop'));
  };
  let r = await check({ model: 'big-1' });
  assert.equal(r.healthy, true);
  assert.equal(r.servedModel, 'big-1');
  assert.deepEqual(states(r), { chat: 'ok', responses: 'ok', messages: 'ok' });
  assert.deepEqual(r.apis.map((a) => !!a.translated), [false, false, true], 'Claude Messages goes through another format');
  assert.equal(hits.length, 3);
  assert.ok(hits.every((h) => h.headers.authorization === `Bearer ${KEY}`));

  handler = (q, s) => { sse(s); s.end(chunk('big-1-mini', 'OK', 'stop')); };
  r = await check({ model: 'big-1' });
  assert.equal(r.healthy, false);
  assert.match(r.message, /Wrong model.*big-1-mini/);

  handler = (q, s) => json(s, 429, { error: { message: 'slow down' } });
  assert.match((await check({ model: 'big-1' })).message, /HTTP 429\): slow down/);
  handler = (q, s) => { sse(s); s.end(data({ error: { message: 'model overloaded' } })); };
  assert.match((await check({ model: 'big-1' })).message, /model overloaded/);
  handler = (q, s) => { sse(s); s.end(); };
  assert.equal((await check({ model: 'big-1' })).healthy, false);

  hits = [];
  assert.equal((await check({ model: 'gpt-6-luna' })).state, 'blocked');
  assert.equal(hits.length, 0);
  assert.equal((await p.admin('providers/check', { name: 'p', baseUrl: 'https://other.example/v1', model: 'x' })).status, 400);
  assert.equal((await check({ model: ' ' })).ok, false);
});

test('apps connected as Abdo Proxy keep working after the rename', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'rename-'));
  const codex = path.join(dir, 'config.toml');
  const openCode = path.join(dir, 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(openCode));
  fs.writeFileSync(codex, 'model_provider = "abdo"\n\n[model_providers.abdo]\nname = "Abdo Proxy"\nexperimental_bearer_token = "old"\n');
  fs.writeFileSync(openCode, JSON.stringify({ model: 'abdo/m', provider: { abdo: { name: 'Abdo Proxy' } } }));
  Object.assign(process.env, { CODEX_HOME: dir, XDG_CONFIG_HOME: dir });
  try {
    const p = await proxy({ clientKey: CLIENT_KEY, appPrevious: { codex: 'openai' } });
    handler = (q, s) => json(s, 200, { data: [{ id: 'm' }] });
    const apps = async () => (await (await fetch(`${p.base}/__chatflowai/settings`)).json()).apps;
    assert.equal((await apps()).codex.connected, true);
    assert.equal((await apps()).opencode.connected, true);
    const { clientKey } = await (await p.admin('settings', { clientKey: 'generate' })).json();
    const toml = fs.readFileSync(codex, 'utf8');
    assert.match(toml, /^model_provider = "plaz"/);
    assert.match(toml, /\[model_providers\.plaz\]/);
    assert.match(toml, /\[model_providers\.abdo\]/, 'old chats still find their provider');
    assert.equal(toml.split(clientKey).length, 3);
    assert.equal(JSON.parse(fs.readFileSync(openCode, 'utf8')).provider.abdo.options.apiKey, clientKey);
    for (const app of ['codex', 'opencode']) await p.admin('settings', { app, action: 'disconnect' });
    assert.equal(fs.readFileSync(codex, 'utf8'), 'model_provider = "openai"\n');
    assert.equal(JSON.parse(fs.readFileSync(openCode, 'utf8')).provider, undefined);
    fs.writeFileSync(codex, 'model_provider = "abdo"\n\n[model_providers.abdo]\nname = "My own"\n');
    assert.equal((await apps()).codex.connected, false, 'a provider the user named abdo is not ours');
  } finally {
    delete process.env.CODEX_HOME;
    delete process.env.XDG_CONFIG_HOME;
  }
});

const launcher = (file, args, env) => spawnSync(file === 'bash' ? 'bash' : process.execPath, args, { encoding: 'utf8', timeout: 40000, env: { ...process.env, PLAZ_PROXY_NO_BROWSER: '1', ...env } });

test('the launcher sets up a first run, reports setup state, and stops cleanly', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'launch-'));
  const env = { PLAZ_PROXY_CONFIG: path.join(dir, 'config.json') };
  const script = path.join(root, 'src', 'launcher.mjs');
  const r = launcher('node', [script, '--start'], env);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  const cfg = JSON.parse(fs.readFileSync(env.PLAZ_PROXY_CONFIG, 'utf8'));
  const base = `http://127.0.0.1:${cfg.port}`;
  try {
    assert.match(cfg.clientKey, /^plaz-[0-9a-f]{48}$/);
    assert.equal((await (await fetch(`${base}/__chatflowai/health`)).json()).setupNeeded, true);
    assert.equal((await fetch(`${base}/v1/models`)).status, 503);
    assert.equal(launcher('node', [script, '--start'], env).stdout, r.stdout);
    const saved = await fetch(`${base}/__chatflowai/providers`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name: 'one', baseUrl: upstreamUrl, bearerToken: KEY }) });
    assert.equal(saved.status, 200);
    assert.equal('setupPending' in JSON.parse(fs.readFileSync(env.PLAZ_PROXY_CONFIG, 'utf8')), false);
  } finally {
    assert.equal(launcher('node', [script, '--stop'], env).status, 0);
  }
  await assert.rejects(fetch(`${base}/__chatflowai/health`));
});

test('the launcher explains a broken config instead of replacing it', () => {
  const file = path.join(fs.mkdtempSync(path.join(tmp, 'broken-')), 'config.json');
  fs.writeFileSync(file, '{"modes":[,]}');
  const r = launcher('node', [path.join(root, 'src', 'launcher.mjs'), '--start'], { PLAZ_PROXY_CONFIG: file });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /could not start\. invalid config file/);
  assert.equal(fs.readFileSync(file, 'utf8'), '{"modes":[,]}');
});

test('updating from the old scripts keeps the config and dashboard port', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'old-'));
  fs.copyFileSync(path.join(root, 'src', 'launcher.mjs'), path.join(dir, 'launcher.mjs'));
  const old = { port: 9787, defaultMode: 'a', modes: [{ name: 'a', baseUrl: 'https://a.example/v1', bearerToken: 'k', allowedModels: ['x'] }] };
  fs.writeFileSync(path.join(dir, 'config.json'), JSON.stringify(old));
  fs.writeFileSync(path.join(dir, 'start-dashboard-hidden.vbs'), 'sh.Environment("Process")("CHATFLOWAI_DASHBOARD_PORT") = "9799"\r\n');
  assert.equal(launcher('node', [path.join(dir, 'launcher.mjs'), '--migrate'], {}).status, 0);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), { ...old, dashboardPort: 9799 });
  assert.equal(fs.existsSync(path.join(dir, 'start-dashboard-hidden.vbs')), false);
});

test('install.sh installs, and running it again leaves settings alone', { skip: process.platform === 'win32' }, () => {
  const dir = path.join(tmp, 'install');
  const run = () => launcher('bash', [path.join(root, 'scripts', 'install.sh')], { PLAZ_PROXY_DIR: dir });
  try {
    let r = run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    const config = fs.readFileSync(path.join(dir, 'config.json'), 'utf8');
    assert.equal(fs.statSync(path.join(dir, 'config.json')).mode & 0o777, 0o600);
    r = run();
    assert.equal(r.status, 0, r.stdout + r.stderr);
    assert.equal(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'), config);
  } finally {
    launcher('node', [path.join(dir, 'launcher.mjs'), '--stop'], {});
  }
});
