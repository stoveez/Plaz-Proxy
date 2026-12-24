// tests/extras.test.mjs - playground, credit left, spending limits and undo. Run: npm test
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBalance, showAmount } from '../src/balance.mjs';
import { isRouteOff } from '../src/translate.mjs';
import { describeChange } from '../src/undo.mjs';
import { data, json, provider, proxy, say, sleep, sse, tmp, closers } from './helpers.mjs';

const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };
const usage = { prompt_tokens: 1_000_000, completion_tokens: 0 };
const paid = (s, body) => (body.stream ? sse(s, say('m', 'fine'), data({ model: 'm', choices: [], usage }), 'data: [DONE]\n\n') : json(s, 200, { model: 'm', choices: [{ message: { content: 'fine' } }], usage }));
const alertsOf = () => fs.readdirSync(tmp).filter((f) => f.endsWith('.log')).map((f) => fs.readFileSync(path.join(tmp, f), 'utf8')).join('\n');

async function billing(reply) {
  const seen = [];
  const server = http.createServer((q, s) => {
    seen.push({ url: q.url, key: String(q.headers.authorization || '').replace('Bearer ', '') });
    const out = reply(q.url, seen.at(-1).key);
    if (out) json(s, out.status || 200, out.body ?? out);
    else json(s, 404, { error: { message: 'no such route' } });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => { server.close(); server.closeAllConnections(); });
  return { seen, url: `http://127.0.0.1:${server.address().port}` };
}

test('credit is read from the billing pages most resellers share', async () => {
  const b = await billing((url) => (url.startsWith('/v1/dashboard/billing/subscription') ? { hard_limit_usd: 20 } : url.startsWith('/v1/dashboard/billing/usage') ? { total_usage: 1250 } : null));
  const mode = { baseUrl: `${b.url}/v1` };
  assert.deepEqual(await readBalance(mode, 'k', `${b.url}/v1`), { left: 7.5, unlimited: false, unit: '' });
  assert.ok(b.seen.every((h) => h.key === 'k'));
  const rootOnly = await billing((url) => (url.startsWith('/dashboard/billing/subscription') ? { hard_limit_usd: 100000000 } : null));
  assert.equal((await readBalance({ baseUrl: `${rootOnly.url}/v1` }, 'k', `${rootOnly.url}/v1`)).unlimited, true);
  const none = await billing(() => null);
  assert.equal(await readBalance({ baseUrl: `${none.url}/v1` }, 'k', `${none.url}/v1`), null);
  const hidden = await billing(() => ({ error: { message: 'bad token' } }));
  assert.equal(await readBalance({ baseUrl: `${hidden.url}/v1` }, 'k', `${hidden.url}/v1`), null);
  assert.equal(await readBalance({ baseUrl: 'https://api.openai.com/v1' }, 'k', 'https://api.openai.com/v1'), null, 'never asked where it is not shared');
  assert.deepEqual([{ left: 1234.5, unit: 'USD' }, { left: 3, unit: 'CNY' }, { left: 2.004, unit: '' }].map(showAmount), ['$1,234.50', '¥3.00', '2.00']);
});

test('credit shows next to each key and a low one is announced once', async () => {
  const left = { 'key-one-111111111': 0.4, 'key-two-222222222': 9 };
  const b = await billing((url, key) => {
    if (url.includes('/subscription')) return { hard_limit_usd: left[key] + 1 };
    if (url.includes('/usage')) return { total_usage: 100 };
    return url.endsWith('/models') ? { data: [{ id: 'm' }] } : null;
  });
  const p = await proxy([{ name: 'a', baseUrl: `${b.url}/v1`, bearerToken: 'key-one-111111111', extraKeys: ['key-two-222222222'] }], {}, { PLAZ_ALERTS_TO_FILE: '1' });
  assert.equal((await p.admin('keys')).providers[0].keys[0].credit, null, 'nothing is asked before it is needed');
  let keys = (await p.admin('credit')).providers[0].keys;
  assert.deepEqual(keys.map((k) => [k.credit.left, k.credit.low]), [[0.4, true], [9, false]]);
  const asked = b.seen.length;
  await p.admin('credit');
  assert.equal(b.seen.length, asked, 'a fresh answer is kept');
  await p.admin('credit', { name: 'a' });
  assert.ok(b.seen.length > asked, 'check again asks');
  assert.equal((alertsOf().match(/"low-credit"/g) || []).length <= 2, true);
  let found = await p.admin('doctor');
  assert.equal(found.items.some((i) => i.id.startsWith('low:')), false, 'the next key still has plenty');
  left['key-two-222222222'] = 0.2;
  await p.admin('credit', { name: 'a' });
  found = await p.admin('doctor');
  const item = found.items.find((i) => i.id.startsWith('low:'));
  assert.equal(item.state, 'warn');
  assert.doesNotMatch(JSON.stringify(found), /key-one-111111111|key-two-222222222/);
  assert.equal((await p.admin('settings', { lowCredit: 0.1 })).status, 200);
  assert.equal((await p.admin('keys')).providers[0].keys[0].credit.low, false);
  assert.equal((await p.admin('settings', { lowCredit: -1 })).status, 400);
  assert.equal(p.config().lowCredit, 0.1);
  assert.doesNotMatch(alertsOf(), /key-one-111111111|key-two-222222222/);
});

test('a provider that does not share credit simply says so', async () => {
  const b = await billing((url) => (url.endsWith('/models') ? { data: [] } : null));
  const p = await proxy([{ name: 'a', baseUrl: `${b.url}/v1`, bearerToken: 'key-one-111111111' }]);
  assert.equal((await p.admin('credit')).providers[0].keys[0].credit.shared, false);
  assert.equal((await p.admin('doctor')).items.some((i) => i.id.startsWith('low:')), false);
});

test('a spending limit warns or stops, and more can be allowed', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], { prices: { m: { input: 2, output: 0 } } }, { PLAZ_ALERTS_TO_FILE: '1' });
  for (const bad of [{ daily: -1 }, { daily: 'lots' }, { monthly: 0 }, null, []]) assert.equal((await p.admin('settings', { spending: bad })).status, 400, JSON.stringify(bad));
  assert.equal((await p.admin('settings', { spending: { daily: 3, monthly: 100, action: 'warn' } })).status, 200);
  for (let i = 0; i < 3; i++) assert.equal((await p.send(chat)).status, 200, 'a warning never stops anything');
  let info = await p.admin('settings');
  assert.deepEqual([info.spending.today, info.spending.month, info.spending.limits[0].reached, info.spending.limits[0].stopped], [6, 6, 'daily', false]);
  await p.admin('settings', { spending: { daily: 3, monthly: null, action: 'stop' } });
  const sent = a.hits.length;
  for (const [route, body] of [['/v1/chat/completions', chat], ['/v1/chat/completions', { ...chat, stream: true }], ['/v1/responses', { model: 'm', input: 'hi' }]]) {
    const r = await p.send(body, route);
    assert.equal(r.status, 400);
    const e = (await r.json()).error;
    assert.equal(e.code, 'spending_limit');
    assert.match(e.message, /daily spending limit of \$3\.00/);
  }
  assert.equal(a.hits.length, sent, 'nothing reached the provider');
  assert.equal((await p.last()).outcome, 'spending_limit');
  const item = (await p.admin('doctor')).items.find((i) => i.id === 'spending:main');
  assert.deepEqual([item.state, item.fix.run], ['bad', 'spending:main']);
  await p.admin('doctor', { fix: 'spending:main' });
  assert.equal((await p.send(chat)).status, 200, 'allowed for today');
  info = await p.admin('settings');
  assert.deepEqual([info.spending.limits[0].allowed, info.spending.limits[0].stopped], [true, false]);
  await p.admin('settings', { spending: { daily: null, monthly: 5, action: 'stop' } });
  assert.match((await (await p.send(chat)).json()).error.message, /monthly/);
  await p.admin('settings', { spending: { daily: null, monthly: null, action: 'stop' } });
  assert.equal((await p.send(chat)).status, 200);
});

test('the playground needs no app key, keeps its own id and works per provider', async () => {
  const [a, b] = [await provider(['m']), await provider(['m'])];
  a.answer = (q, s, body) => paid(s, body);
  b.answer = (q, s, body) => (body.stream ? sse(s, say('cheap-mini', 'hello')) : json(s, 200, { model: 'cheap-mini', choices: [{ message: { content: 'x' } }] }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k1' }, { name: 'b', baseUrl: b.url, bearerToken: 'k2' }], { clientKey: 'plaz-test-client-key-000000000000', prices: { m: { input: 2, output: 0 } } });
  assert.equal((await p.send(chat)).status, 401, 'other apps still need the key');
  let r = await p.send({ ...chat, stream: true }, '/__chatflowai/try/0a1b2c3d/v1/chat/completions');
  assert.equal(r.status, 200);
  assert.match(await r.text(), /fine/);
  let last = await p.last();
  assert.deepEqual([last.id, last.app, last.mode, last.servedModel, last.costUsd ?? last.cost], ['0a1b2c3d', 'try', 'a', 'm', last.costUsd ?? last.cost]);
  r = await p.send({ ...chat, stream: true }, '/__chatflowai/try/0a1b2c3e/m/b/v1/chat/completions');
  assert.doesNotMatch(await r.text(), /hello/, 'the blocker works here too');
  last = await p.last();
  assert.deepEqual([last.id, last.mode, last.outcome], ['0a1b2c3e', 'b', 'model_swapped']);
  assert.notEqual((await p.send(chat, '/__chatflowai/try/nothex00/v1/chat/completions')).status, 200);
  assert.notEqual((await p.send(chat, '/__chatflowai/try/0a1b2c3f/v1/models')).status, 200);
  r = await fetch(`${p.base}/__chatflowai/try/0a1b2c3f/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'text/plain' }, body: JSON.stringify(chat) });
  assert.equal(r.status, 403, 'a web page cannot send this without asking first');
  r = await fetch(`${p.base}/__chatflowai/try/0a1b2c3f/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', origin: 'https://example.com' }, body: JSON.stringify(chat) });
  assert.equal(r.status, 403);
});

test('changes can be undone, and undone again', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'key-one-111111111', extraKeys: ['key-two-222222222'] }, { name: 'b', baseUrl: a.url, bearerToken: 'key-three-3333333' }]);
  assert.deepEqual((await p.admin('undo')).changes, []);
  const before = p.config();
  const two = (await p.admin('keys')).providers[0].keys[1].id;
  await p.admin('providers', { name: 'a', removeKey: two });
  await p.admin('providers/delete', { name: 'b' }).catch(() => {});
  if (p.config().modes.length === 2) await fetch(`${p.base}/__chatflowai/providers/b`, { method: 'DELETE' });
  await p.admin('settings', { modelGuard: 'off' });
  let { changes } = await p.admin('undo');
  assert.deepEqual(changes.map((c) => c.what), ['Changed how answers are checked', 'Removed b', 'Removed a key from a']);
  assert.doesNotMatch(JSON.stringify(changes), /key-one|key-two|key-three/, 'no keys are shown');
  const back = await p.admin('undo', { id: changes[2].id });
  assert.equal(back.status, 200);
  assert.deepEqual(p.config().modes, before.modes, 'both the key and the provider are back');
  assert.equal(p.config().modelGuard, before.modelGuard);
  assert.equal((await p.admin('keys')).providers.length, 2);
  assert.equal((await p.send(chat, '/m/b/v1/chat/completions')).status, 200, 'and work straight away');
  assert.match(back.changes[0].what, /^Went back to before “Removed a key from a”$/);
  await p.admin('undo', { id: back.changes[0].id });
  assert.equal(p.config().modes.length, 1, 'going back can be undone too');
  assert.equal((await p.admin('undo', { id: 'nope' })).status, 400);
  const file = path.join(tmp, 'backups', `${path.basename(p.configPath, '.json')}.undo.json`);
  assert.equal(fs.statSync(file).mode & 0o777, 0o600);
  assert.deepEqual((await p.admin('undo', { clear: true })).changes, []);
  assert.equal(fs.existsSync(file), false);
});

test('what an app had before Plaz is never rolled back', async () => {
  const a = await provider(['m']);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  await p.admin('settings', { modelGuard: 'off' });
  const { changes } = await p.admin('undo');
  const c = p.config();
  fs.writeFileSync(p.configPath, JSON.stringify({ ...c, appPrevious: { codex: { kept: true } } }));
  await p.admin('undo', { id: changes[0].id });
  assert.deepEqual(p.config().appPrevious, { codex: { kept: true } });
  assert.equal(p.config().port, c.port);
  await p.admin('settings', { clientKey: 'generate' });
  const key = p.config().clientKey;
  assert.ok(key);
  const list = (await p.admin('undo')).changes;
  await p.admin('undo', { id: list[0].id });
  assert.equal(p.config().clientKey, key, 'connected apps keep working');
});

test('a provider that only answers Codex is not called broken, and its key stays good', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => {
    if (q.url.endsWith('/chat/completions')) return json(s, 400, { error: { message: '本站已停用 /v1/chat/completions 接口，请改用 /v1/responses（Responses API），例如 Codex CLI 或在客户端里把接口类型选为 Responses。' } });
    if (q.url.endsWith('/messages')) return json(s, 403, { error: { type: 'permission_error', message: 'This group does not allow /v1/messages dispatch' } });
    if (!/^codex/.test(q.headers['user-agent'] || '')) return json(s, 403, { error: { code: 'client_not_allowed', message: 'Only Codex may use this' } });
    return sse(s, data({ type: 'response.created', response: { model: 'm' } }), data({ type: 'response.output_text.delta', delta: 'hello' }), data({ type: 'response.completed', response: { model: 'm', output: [] } }));
  };
  const b = await provider(['m']);
  b.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'key-one-111111111', extraKeys: ['key-two-222222222'] }, { name: 'b', baseUrl: b.url, bearerToken: 'k' }], {}, { PLAZ_ALERTS_TO_FILE: '1' });
  const r = await p.admin('providers/check', { name: 'a', baseUrl: a.url, model: 'm' });
  assert.deepEqual([r.healthy, r.state, r.apps], [false, 'app-only', ['Codex', 'OpenCode']]);
  assert.deepEqual(r.apis.map((x) => x.state), ['unsupported', 'app-only', 'unsupported']);
  assert.doesNotMatch(r.message, /not working|reject/i);
  const input = { model: 'm', stream: true, input: [{ role: 'user', content: 'hi' }] };
  a.hits.length = 0;
  for (const [route, body, status] of [['/v1/responses', input, 403], ['/v1/messages', { ...chat, max_tokens: 9 }, 403], ['/v1/chat/completions', chat, 403], ['/v1/chat/completions', { ...chat, stream: true }, 403]]) {
    const answer = await p.send(body, route);
    assert.equal(answer.status, status);
    assert.match(await answer.text(), /Only Codex may use this|dispatch/, 'the reason that matters is shown');
  }
  assert.deepEqual(new Set(a.hits.map((h) => h.key)), new Set(['key-one-111111111']), 'the second key is not used up on it');
  assert.ok((await p.admin('keys')).providers[0].keys.every((k) => k.state === 'ready'));
  assert.ok((await p.admin('doctor')).items.every((i) => i.state !== 'bad'));
  const codex = await fetch(`${p.base}/v1/responses`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'codex_cli_rs/0.99' }, body: JSON.stringify(input) });
  assert.match(await codex.text(), /hello/, 'the real app gets through');
  await p.admin('providers', { name: 'b', backup: true });
  assert.match(await (await p.send(chat)).text(), /fine/, 'a backup still helps the other apps');
  assert.equal((await p.send(input, '/v1/responses')).status, 200);
  assert.equal((await fetch(`${p.base}/v1/responses`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'codex_cli_rs/0.99' }, body: JSON.stringify(input) })).status, 200);
  assert.equal((await p.last()).mode, 'a', 'and Codex stays on the main provider');
});

test('OpenCode is switched to the Responses API when a provider only offers that', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'oc-'));
  const file = path.join(dir, 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, JSON.stringify({ model: 'mine/x', providers: { mine: { keep: true } } }));
  const a = await provider(['m', 'n']);
  a.answer = (q, s, body) => (q.url.endsWith('/chat/completions') ? json(s, 400, { error: { message: '本站已停用 /v1/chat/completions 接口，请改用 /v1/responses' } }) : sse(s, data({ type: 'response.created', response: { model: 'm' } }), data({ type: 'response.output_text.delta', delta: 'hello' }), data({ type: 'response.completed', response: { model: 'm', output: [] } })));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], {}, { XDG_CONFIG_HOME: dir });
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  await p.admin('settings', { app: 'opencode', action: 'connect' });
  assert.equal(read().provider.plaz.npm, '@ai-sdk/openai-compatible');
  assert.deepEqual(Object.keys(read().provider.plaz.models), ['m', 'n'], 'exactly what the provider lists');
  const labels = () => Object.fromEntries(Object.entries(read().provider).map(([id, x]) => [id, x.name]));
  assert.deepEqual(labels(), { plaz: 'a (Plaz)' });
  await p.admin('providers', { name: 'b', baseUrl: a.url, bearerToken: 'k2' });
  for (let i = 0; i < 60 && !read().provider['plaz-b']; i++) await sleep(100);
  assert.deepEqual(labels(), { plaz: 'a (Plaz)', 'plaz-b': 'b (Plaz)' }, 'each provider once');
  await p.admin('providers', { name: 'b', setActive: true });
  for (let i = 0; i < 60 && read().provider.plaz.name !== 'b (Plaz)'; i++) await sleep(100);
  assert.deepEqual(labels(), { plaz: 'b (Plaz)', 'plaz-a': 'a (Plaz)' }, 'and the main one follows a switch');
  await p.admin('providers', { name: 'a', setActive: true });
  for (let i = 0; i < 60 && read().provider.plaz.name !== 'a (Plaz)'; i++) await sleep(100);
  await fetch(`${p.base}/__chatflowai/providers/b`, { method: 'DELETE' });
  for (let i = 0; i < 60 && read().provider['plaz-b']; i++) await sleep(100);
  assert.deepEqual(labels(), { plaz: 'a (Plaz)' }, 'nothing is left behind');
  assert.match(await (await p.send(chat)).text(), /hello/, 'it works right away, translated');
  for (let i = 0; i < 60 && read().provider.plaz.npm !== '@ai-sdk/openai'; i++) await sleep(100);
  assert.equal(read().provider.plaz.npm, '@ai-sdk/openai');
  assert.deepEqual([read().model, read().providers], ['mine/x', { mine: { keep: true } }], 'your own settings stay');
  assert.match(await (await p.send({ model: 'm', stream: true, input: 'hi' }, '/a/opencode/v1/responses')).text(), /hello/);
  await p.admin('settings', { app: 'opencode', action: 'connect' });
  assert.equal(read().provider.plaz.npm, '@ai-sdk/openai', 'and stays that way');
});

async function openCode(config, modes) {
  const dir = fs.mkdtempSync(path.join(tmp, 'dup-'));
  const file = path.join(dir, 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file));
  const p = await proxy(modes, {}, { XDG_CONFIG_HOME: dir });
  fs.writeFileSync(file, JSON.stringify(config(p)));
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
  const until = async (ok) => { for (let i = 0; i < 80 && !ok(read()); i++) await sleep(100); };
  return { p, file, read, until, set: (action) => p.admin('settings', { app: 'opencode', action }) };
}

test('a provider that OpenCode already had is taken over, not doubled', async () => {
  const [a, b] = [await provider(['m', 'n']), await provider(['m'])];
  const rich = { name: 'Big M', modelID: 'm', limit: { context: 400000, output: 32768 }, variants: [{ id: 'low' }, { id: 'max' }] };
  const mine = { name: 'My A', package: '@opencode/ai/providers/openai/responses', settings: { baseURL: `${a.url}/`, apiKey: 'key-one-111111111', timeout: 600000 }, models: { m: rich } };
  const other = { name: 'Other', settings: { baseURL: 'https://other.example/v1', apiKey: 'zzz' }, models: { z: {} } };
  const second = { name: 'Second account', settings: { baseURL: b.url, apiKey: 'a-different-key-9' }, models: { m: {} } };
  const start = { model: { providerID: 'aa', model: 'm', variant: 'max' }, small_model: 'other/z', agent: { build: { model: 'aa/m' }, plan: { x: 1 } }, providers: { aa: mine, other, second } };
  const t = await openCode(() => start, [{ name: 'a', baseUrl: a.url, bearerToken: 'key-one-111111111' }, { name: 'b', baseUrl: b.url, bearerToken: 'key-two-222222222' }]);
  await t.set('connect');
  let c = t.read();
  assert.deepEqual(Object.keys(c.providers).sort(), ['other', 'plaz', 'second'], 'taken over, others left alone');
  assert.deepEqual(Object.keys(c.provider), ['plaz-b']);
  assert.deepEqual(c.providers.plaz.models, { m: rich, n: { name: 'n', modelID: 'n' } });
  assert.equal(c.providers.plaz.settings.timeout, 600000);
  assert.match(c.providers.plaz.settings.baseURL, /\/a\/opencode\/v1$/);
  assert.doesNotMatch(JSON.stringify(c), /key-one-111111111/);
  assert.deepEqual([c.model, c.small_model, c.agent], [{ providerID: 'plaz', model: 'm', variant: 'max' }, 'other/z', { build: { model: 'plaz/m' }, plan: { x: 1 } }]);
  const again = fs.readFileSync(t.file, 'utf8');
  await t.p.admin('settings', { app: 'all', action: 'sync' });
  assert.equal(fs.readFileSync(t.file, 'utf8'), again, 'nothing changes the second time');
  await t.set('disconnect');
  c = t.read();
  assert.deepEqual([c.model, c.small_model, c.agent, c.providers, c.provider], [start.model, start.small_model, start.agent, { other, second, aa: mine }, undefined], 'everything is back');
  assert.equal(t.p.config().appPrevious.opencode, null);

  await t.set('connect');
  await fetch(`${t.p.base}/__chatflowai/providers/a`, { method: 'DELETE' });
  await t.until((x) => x.providers.plaz?.name === 'b (Plaz)' && !x.provider);
  c = t.read();
  assert.deepEqual([Object.keys(c.providers), c.provider], [['other', 'second', 'plaz'], undefined], 'both copies are gone');
  assert.deepEqual(c.providers.plaz.models, { m: { name: 'm', modelID: 'm' } }, 'without details that belonged to the removed one');
  assert.deepEqual([c.model, c.agent.build.model], [{ providerID: 'plaz', model: 'm' }, 'plaz/m'], 'the default model still works');
  await t.set('disconnect');
  assert.deepEqual(Object.keys(t.read().providers), ['other', 'second'], 'a removed provider does not come back');
  assert.equal(t.read().model, undefined);
});

test('a leftover that points at a provider Plaz no longer has is cleaned up', async () => {
  const b = await provider(['m']);
  const t = await openCode((p) => ({ model: { providerID: 'oldone', model: 'm', variant: 'max' }, providers: { kept: { name: 'Kept', settings: { baseURL: 'https://x.example/v1' }, models: {} }, oldone: { name: 'Gone API', settings: { baseURL: `${p.base}/m/gone-one/v1`, apiKey: 'plaz-whatever-key' }, models: { m: { name: 'M (Gone)', modelID: 'm' } } } }, provider: { plaz: { npm: '@ai-sdk/openai', name: 'Plaz Proxy', options: {}, models: { m: { name: 'm' } } } } }), [{ name: 'Relay', baseUrl: b.url, bearerToken: 'k' }]);
  await t.p.admin('settings', { app: 'all', action: 'sync' });
  await t.until((x) => !x.providers.oldone);
  const c = t.read();
  assert.deepEqual([Object.keys(c.providers), c.model], [['kept'], { providerID: 'plaz', model: 'm' }]);
  assert.deepEqual([c.provider.plaz.name, c.provider.plaz.npm, c.provider.plaz.models], ['Relay (Plaz)', '@ai-sdk/openai', { m: { name: 'm' } }]);
});

test('only a route that is really turned off counts as turned off', () => {
  const off = ['本站已停用 /v1/chat/completions 接口，请改用 /v1/responses', '/v1/messages is disabled', 'This group does not allow /v1/messages dispatch', '\\u672c\\u7ad9\\u5df2\\u505c\\u7528 \\/v1\\/chat\\/completions'];
  const on = ['Invalid API key for /v1/responses', 'model m is not supported', 'Use /v1/responses for this model', 'The tool is disabled'];
  for (const text of off) assert.equal(isRouteOff(400, text), true, text);
  for (const text of on) assert.equal(isRouteOff(400, text), false, text);
  assert.equal(isRouteOff(200, off[0]), false);
});

test('changes are described in plain words', () => {
  const m = { name: 'a', baseUrl: 'x', bearerToken: '1' };
  const d = (x, y) => describeChange(x, y)?.what;
  assert.equal(d({ modes: [m] }, { modes: [m, { ...m, name: 'b' }] }), 'Added b');
  assert.equal(d({ modes: [m] }, { modes: [{ ...m, extraKeys: ['2'] }] }), 'Added a key to a');
  assert.equal(d({ modes: [{ ...m, extraKeys: ['2'] }] }, { modes: [{ ...m, bearerToken: '2', extraKeys: ['1'] }] }), 'Changed the main key of a');
  assert.equal(d({ modes: [m] }, { modes: [{ ...m, bearerToken: '9' }] }), 'Replaced a key of a');
  assert.equal(d({ modes: [m], defaultMode: 'a' }, { modes: [m], defaultMode: 'b' }), 'Switched to b');
  assert.equal(d({ modes: [m] }, { modes: [m], appPrevious: { x: 1 } }), undefined, 'nothing to undo');
});
