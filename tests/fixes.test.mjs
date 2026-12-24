// tests/fixes.test.mjs - one test for each bug fixed in 2.5.1. Run: npm test
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitToml } from '../src/apps.mjs';
import { nameFromUrl } from '../src/discover.mjs';
import { closers, data, json, provider, proxy, root, say, sleep, sse, tmp } from './helpers.mjs';

const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };
const stream = { ...chat, stream: true };
const only = (p, extra = {}) => ({ name: 'a', baseUrl: p.url, bearerToken: 'ka', ...extra });
const swapPath = (p, to) => p.url.replace(/\/v1$/, to);
function computer() {
  const home = fs.mkdtempSync(path.join(tmp, 'pc-'));
  const env = { HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex'), CLAUDE_CONFIG_DIR: path.join(home, '.claude'), XDG_CONFIG_HOME: path.join(home, '.config'), XDG_DATA_HOME: path.join(home, '.data'), DSH_HOME: path.join(home, '.dsh'), PATH: home };
  for (const k of Object.keys(process.env)) if (/_API_KEY$|_BASE_URL$|_AUTH_TOKEN$/.test(k)) env[k] = '';
  return { env, codex: path.join(home, '.codex', 'config.toml'), open: path.join(home, '.config', 'opencode', 'opencode.json') };
}
const put = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text);
};

test('syncing Codex keeps trusted folders and every other section after the Plaz one', async () => {
  const a = await provider(['m']);
  const pc = computer();
  put(pc.codex, 'model = "m"\n\n[features]\nx = true\n');
  const p = await proxy([only(a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  const mine = '\n[projects."C:\\\\Users\\\\me\\\\my code"]\ntrust_level = "trusted"\n\n[projects."/home/me/a:b"]\ntrust_level = "trusted"\n\n[[hooks.x]]\ncommand = """\n[model_providers.plaz]\nnot a section\n"""\nargs = [\n  ["b"],\n]\n';
  fs.appendFileSync(pc.codex, mine);
  await p.admin('settings', { clientKey: 'generate' });
  const saved = fs.readFileSync(pc.codex, 'utf8');
  assert.ok(saved.includes(mine.trim()), 'nothing of the user is lost');
  assert.equal(saved.match(/base_url = /g).length, 1);
  await p.admin('settings', { app: 'codex', action: 'disconnect' });
  assert.ok(fs.readFileSync(pc.codex, 'utf8').includes(mine.trim()));
  assert.equal(splitToml('[a.b]\n[c]\n').body.length, 3);
});

test('addresses that are not a plain /v1 reach the same place in the check and in use', async () => {
  const a = await provider(['m']);
  for (const [base, want] of [['/v1beta/openai', '/v1beta/openai'], ['/api/paas/v4', '/api/paas/v4'], ['', '/v1'], ['/openai', '/openai/v1']]) {
    a.hits.length = 0;
    const p = await proxy([{ name: 'a', baseUrl: swapPath(a, base), bearerToken: 'ka' }]);
    await p.send(chat);
    await p.send(chat, '/chat/completions');
    assert.deepEqual(a.hits.map((h) => h.url), [`${want}/chat/completions`, `${want}/chat/completions`]);
    await p.admin('providers/check', { name: 'a', baseUrl: swapPath(a, base), model: 'm' });
    assert.ok(a.hits.some((h, i) => i > 1 && h.url === `${want}/chat/completions`), 'the check uses the same address');
  }
});

test('a pasted full address is saved as the base address', async () => {
  const a = await provider(['m']);
  const p = await proxy([only(a)]);
  await p.admin('providers', { name: 'b', baseUrl: `${a.url}/chat/completions?x=1`, bearerToken: 'kb' });
  assert.equal(p.config().modes[1].baseUrl, a.url);
});

test('the Plaz client key is never passed on to a provider without a key', async () => {
  const a = await provider(['m']);
  const key = 'plaz-test-client-key-000';
  const p = await proxy([{ name: 'local', baseUrl: a.url }], { clientKey: key });
  await fetch(`${p.base}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${key}` }, body: JSON.stringify(chat) });
  await fetch(`${p.base}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer own-key' }, body: JSON.stringify(chat) });
  assert.deepEqual(a.hits.map((h) => h.headers.authorization), [undefined, 'Bearer own-key']);
});

test('a key out of credit inside a stream moves to the next key, then to the backup', async () => {
  const a = await provider(['m']);
  const b = await provider(['m']);
  const broke = (q, s) => sse(s, data({ error: { code: 'insufficient_quota', message: 'no credit' } }));
  a.answer = (q, s, body, hit) => (hit.key === 'k2' ? sse(s, say('m', 'fine')) : broke(q, s));
  b.answer = (q, s) => sse(s, say('m', 'backup'));
  const p = await proxy([only(a, { extraKeys: ['k2'] }), { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  assert.match(await (await p.send(stream)).text(), /fine/);
  a.answer = broke;
  assert.match(await (await p.send(stream)).text(), /backup/);
  const alone = await proxy([only(a)]);
  assert.match(await (await alone.send(stream)).text(), /insufficient_quota/, 'with nothing else to try the app sees the real reason');
  assert.equal((await alone.last()).attempts, 1);
});

test('an error hidden in a normal reply counts as an error', async () => {
  const a = await provider(['m']);
  let n = 0;
  a.answer = (q, s) => (n++ ? json(s, 200, { model: 'm', choices: [{ message: { content: 'ok' } }] }) : json(s, 200, { error: { code: 429, message: 'Rate limit' } }));
  const p = await proxy([only(a)]);
  const r = await p.send(chat);
  assert.equal(r.status, 200);
  assert.ok((await r.json()).choices);
  assert.equal(n, 2);
  a.answer = (q, s) => json(s, 200, { error: { code: 'context_length_exceeded', message: 'too long' } });
  for (const body of [chat, stream]) {
    const bad = await p.send(body);
    assert.equal(bad.status, 400);
    assert.equal((await bad.json()).error.message, 'too long');
    assert.equal((await p.last()).outcome, 'upstream_error_relayed');
  }
});

test('a web page instead of an answer is reported, not passed on as success', async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => { s.writeHead(200, { 'content-type': 'text/html' }); s.end('<html>Welcome</html>'); };
  const p = await proxy([only(a)], { maxRetryAttempts: 3 });
  for (const [body, route] of [[chat, '/v1/chat/completions'], [stream, '/v1/chat/completions'], [{ model: 'm', input: 'hi', stream: true }, '/v1/responses'], [{ model: 'm', input: 'hi' }, '/v1/responses']]) {
    const r = await p.send(body, route);
    const text = await r.text();
    assert.equal(r.status, 502, route);
    assert.match(text, /web page/);
    assert.doesNotMatch(text, /Welcome/);
    assert.equal((await p.last()).outcome, 'upstream_error_relayed');
  }
  const b = await provider(['m']);
  b.answer = (q, s, body) => (body.stream ? sse(s, say('m', 'backup')) : json(s, 200, { model: 'm', choices: [{ message: { content: 'backup' } }] }));
  const two = await proxy([only(a), { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  for (const body of [chat, stream]) assert.match(await (await two.send(body)).text(), /backup/);
});

test('a provider that ignores streaming and answers late still reaches the app', async () => {
  const a = await provider(['m']);
  const replies = {
    '/v1/chat/completions': { model: 'm', choices: [{ index: 0, message: { role: 'assistant', content: 'hello', tool_calls: [{ id: 't', type: 'function', function: { name: 'f', arguments: '{}' } }] }, finish_reason: 'tool_calls' }], usage: { prompt_tokens: 3, completion_tokens: 4 } },
    '/v1/responses': { id: 'r', object: 'response', model: 'm', status: 'completed', output: [{ type: 'message', id: 'x', role: 'assistant', content: [{ type: 'output_text', text: 'hello' }] }], usage: { input_tokens: 3, output_tokens: 4 } },
    '/v1/messages': { id: 'c', type: 'message', role: 'assistant', model: 'm', content: [{ type: 'text', text: 'hello' }, { type: 'tool_use', id: 't', name: 'f', input: { a: 1 } }], stop_reason: 'tool_use', usage: { input_tokens: 3, output_tokens: 4 } },
  };
  a.answer = (q, s) => setTimeout(() => json(s, 200, replies[q.url]), 250);
  const p = await proxy([only(a)], { earlyHeadersGraceMs: 60 });
  const read = async (route, body) => {
    const text = await (await p.send({ model: 'm', stream: true, ...body }, route)).text();
    assert.equal((await p.last()).outcome, 'ok', route);
    assert.equal((await p.last()).usage.output, 4);
    return text;
  };
  const c = await read('/v1/chat/completions', { messages: [] });
  assert.match(c, /"content":"hello"/);
  assert.match(c, /"tool_calls":\[\{"index":0,"id":"t"/);
  assert.match(c, /\[DONE\]/);
  const r = await read('/v1/responses', { input: 'hi' });
  assert.match(r, /response\.output_item\.done[\s\S]*hello[\s\S]*response\.completed/);
  const m = await read('/v1/messages', { messages: [] });
  assert.match(m, /message_start[\s\S]*text_delta[\s\S]*input_json_delta[\s\S]*message_stop/);
});

test('settings saved by Notepad (with a byte-order mark) still open and save', async () => {
  const a = await provider(['m']);
  const p0 = await proxy([only(a)]);
  const text = fs.readFileSync(p0.configPath, 'utf8');
  const file = path.join(tmp, 'bom.json');
  const port = 20000 + Math.floor(Math.random() * 20000);
  fs.writeFileSync(file, `\uFEFF${JSON.stringify({ ...JSON.parse(text), port })}`);
  const child = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], { env: { ...process.env, PLAZ_PROXY_CONFIG: file }, stdio: 'ignore' });
  closers.push(() => child.kill('SIGKILL'));
  let up = null;
  for (let i = 0; i < 60 && !up; i++) {
    await sleep(50);
    up = await fetch(`http://127.0.0.1:${port}/__chatflowai/health`).catch(() => null);
  }
  assert.ok(up, 'it starts');
  const r = await fetch(`http://127.0.0.1:${port}/__chatflowai/settings`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"alerts":false}' });
  assert.equal(r.status, 200);
  assert.equal(JSON.parse(fs.readFileSync(file, 'utf8')).alerts, false);
});

test('a damaged setup file is refused without changing anything', async () => {
  const { lockSetup } = await import('../src/transfer.mjs');
  const a = await provider(['m']);
  const p = await proxy([only(a)]);
  const before = fs.readFileSync(p.configPath, 'utf8');
  for (const providers of [[null], [{ name: 'x', baseUrl: 'https://x.example.net/v1', bearerToken: 'kx' }, 5], [{ name: 'x', baseUrl: 'nope' }]]) {
    const r = await p.admin('transfer', { action: 'import', password: 'password1', file: await lockSetup({ providers, active: 'x', blockedModels: ['zz'] }, 'password1') });
    assert.equal(r.status, 400, r.error);
    assert.doesNotMatch(r.error, /Cannot read|undefined/);
  }
  assert.equal(fs.readFileSync(p.configPath, 'utf8'), before);
  assert.deepEqual((await p.admin('settings')).blockedModels, ['gpt-6-luna']);
});

test('a request the provider refuses does not put a healthy backup to rest', async () => {
  const a = await provider(['m']);
  const b = await provider(['m']);
  const p = await proxy([only(a), { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }], { sharing: 'requests' });
  await p.send(chat);
  const bad = (q, s) => json(s, 400, { error: { message: 'bad request' } });
  a.answer = bad;
  b.answer = bad;
  assert.equal((await p.send(chat)).status, 400);
  assert.deepEqual((await p.admin('mode')).modes.map((m) => m.restingSec), [0, 0]);
});

test('the limit that worked for a long chat is remembered', async () => {
  const a = await provider(['m']);
  const turns = (body) => body.messages.filter((m) => m.role === 'assistant').length;
  a.answer = (q, s, body) => (turns(body) > 30 ? json(s, 400, { error: { code: 'session_turn_limit', message: 'The session has reached 100 model turns' } }) : json(s, 200, { model: 'm', choices: [{ message: { content: 'ok' } }] }));
  const p = await proxy([only(a)]);
  const messages = Array.from({ length: 150 }, (_, i) => [{ role: 'user', content: `q${i}` }, { role: 'assistant', content: `a${i}` }]).flat().concat({ role: 'user', content: 'now' });
  assert.equal((await p.send({ model: 'm', messages })).status, 200);
  const used = a.hits.length;
  assert.equal((await p.send({ model: 'm', messages })).status, 200);
  assert.equal(a.hits.length, used + 1, 'the next message goes through the first time');
});

test('no internet on this computer does not count against a provider', async () => {
  const p = await proxy([{ name: 'a', baseUrl: 'http://nowhere.invalid/v1', bearerToken: 'ka' }], { maxRetryAttempts: 3 });
  await p.send(chat);
  assert.equal((await p.admin('scores')).rows.length, 0);
});

test('only this computer can change providers', async (t) => {
  const lan = Object.values(os.networkInterfaces()).flat().find((n) => n.family === 'IPv4' && !n.internal)?.address;
  if (!lan) return void t.skip('no network address here');
  const a = await provider(['m']);
  const p = await proxy([only(a), { name: 'b', baseUrl: a.url, bearerToken: 'kb' }], { host: '0.0.0.0' });
  const base = p.base.replace('127.0.0.1', lan);
  const headers = { 'content-type': 'application/json' };
  const ask = (route, method, body) => fetch(`${base}/__chatflowai/${route}`, { method, headers, body: body && JSON.stringify(body) }).then((r) => r.status);
  assert.equal(await ask('mode', 'POST', { name: 'b' }), 403);
  assert.equal(await ask('providers', 'POST', { name: 'c', baseUrl: 'https://x.example.net/v1' }), 403);
  assert.equal(await ask('providers/b', 'DELETE'), 403);
  assert.equal(await ask('providers', 'GET'), 200);
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [path.join(root, 'src', 'dashboard.mjs')], { env: { ...process.env, CHATFLOWAI_DASHBOARD_HOST: '0.0.0.0', CHATFLOWAI_DASHBOARD_PORT: String(port), CHATFLOWAI_PROXY_URL: p.base, CHATFLOWAI_PROXY_LOG: p.config().logFile }, stdio: 'ignore' });
  closers.push(() => child.kill('SIGKILL'));
  for (let i = 0; i < 60; i++) {
    if (await fetch(`http://127.0.0.1:${port}/__dashboard/health`).catch(() => null)) break;
    await sleep(50);
  }
  const click = (host, route, method, body) => fetch(`http://${host}:${port}/api/${route}`, { method, headers, body: body && JSON.stringify(body) }).then((r) => r.status);
  assert.equal(await click(lan, 'activate', 'POST', { name: 'b' }), 403);
  assert.equal(await click(lan, 'providers/b', 'DELETE'), 403);
  assert.equal(await click('127.0.0.1', 'activate', 'POST', { name: 'b' }), 200);
});

test('the log is split while Plaz keeps running, and the window keeps its list', async () => {
  const a = await provider(['m']);
  const p = await proxy([only(a)], {}, { CHATFLOWAI_LOG_MAX_BYTES: '4000' });
  const log = p.config().logFile;
  const port = 20000 + Math.floor(Math.random() * 20000);
  const child = spawn(process.execPath, [path.join(root, 'src', 'dashboard.mjs')], { env: { ...process.env, CHATFLOWAI_DASHBOARD_PORT: String(port), CHATFLOWAI_PROXY_URL: p.base, CHATFLOWAI_PROXY_LOG: log }, stdio: 'ignore' });
  closers.push(() => child.kill('SIGKILL'));
  const seen = () => fetch(`http://127.0.0.1:${port}/api/data`).then((r) => r.json());
  for (let i = 0; i < 60; i++) {
    if (await seen().catch(() => null)) break;
    await sleep(50);
  }
  for (let i = 0; i < 12; i++) {
    await p.send(chat);
    if (i % 4 === 3) await seen();
  }
  assert.ok(fs.existsSync(`${log}.1`), 'an old part was set aside');
  assert.ok(fs.statSync(log).size < 6000);
  assert.equal((await seen()).summary.total, 12);
  const rows = await fetch(`http://127.0.0.1:${port}/api/history?limit=50`).then((r) => r.json());
  assert.equal(rows.total, 12);
});

test('names from addresses and keys kept in files are read correctly', async () => {
  assert.equal(nameFromUrl('https://api.relay.co.uk/v1'), 'relay');
  assert.equal(nameFromUrl('https://api.relay.example/v1'), 'relay');
  const pc = computer();
  put(pc.open, JSON.stringify({ provider: { r: { name: 'R', options: { baseURL: 'https://r.example.net/v1', apiKey: '{file:~/.secrets/my-key-12}' } } } }));
  const p = await proxy([], {}, pc.env);
  assert.deepEqual((await p.admin('discover')).found, []);
});

test('a stream error from the provider never crashes or hangs Plaz', async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => {
    s.writeHead(200, { 'content-type': 'text/event-stream' });
    s.write(data({ model: 'm', choices: [{ index: 0, delta: { content: 'half' } }] }));
    setTimeout(() => s.destroy(), 30);
  };
  const p = await proxy([only(a)]);
  const text = await (await p.send(stream)).text();
  assert.match(text, /half[\s\S]*upstream_stream_interrupted/);
  const bad = http.request(`${p.base}/__chatflowai/settings`, { method: 'POST', headers: { 'content-type': 'application/json', 'content-length': 50 } });
  bad.on('error', () => {});
  bad.write('{');
  await sleep(50);
  bad.destroy();
  await sleep(100);
  assert.equal((await fetch(`${p.base}/__chatflowai/health`)).status, 200);
});

test('one stray web page does not switch a provider to translated mode for good', async () => {
  const a = await provider(['m']);
  let page = true;
  a.answer = (q, s, body) => {
    if (q.url.endsWith('/chat/completions')) return sse(s, say('m', 'ok'));
    if (!page) return json(s, 200, { id: 'r', object: 'response', model: 'm', status: 'completed', output: [] });
    s.writeHead(200, { 'content-type': 'text/html' });
    s.end('<html></html>');
  };
  const p = await proxy([only(a)]);
  const ask = async () => {
    a.hits.length = 0;
    await (await p.send({ model: 'm', input: 'hi', stream: true }, '/v1/responses')).text();
    return a.hits.map((h) => h.url.slice(4));
  };
  assert.deepEqual(await ask(), ['responses', 'chat/completions']);
  page = false;
  assert.deepEqual(await ask(), ['responses']);
  page = true;
  await ask();
  await ask();
  assert.deepEqual(await ask(), ['chat/completions'], 'a provider that keeps doing it is remembered');
});
