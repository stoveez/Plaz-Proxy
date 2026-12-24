// tests/features.test.mjs - v2.2.0 tests: several keys, backup providers, usage and cost, updates, effort. Run: npm test
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createUpdater, pendingRelease } from '../src/updater.mjs';
import { closers, json, proxy, provider, root, say, sleep, sse, data, tmp } from './helpers.mjs';
process.env.CHATFLOWAI_WATCH_MS ??= '0';

test('a rate-limited key is swapped for the next one at once, then rested', async () => {
  const a = await provider();
  a.answer = (q, s, body, hit) => (hit.key === 'k1' ? json(s, 429, { error: { code: 'rate_limit_exceeded', message: 'slow' } }, { 'retry-after': '30' }) : json(s, 200, { model: body.model }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k1', extraKeys: ['k2', 'k3'] }], { backoffInitialMs: 3000, backoffMaxMs: 3000 });
  const t0 = Date.now();
  assert.equal((await p.send({ model: 'm' })).status, 200);
  assert.ok(Date.now() - t0 < 1500, 'no waiting before the next key');
  assert.equal((await p.send({ model: 'm' })).status, 200);
  assert.deepEqual(a.hits.map((h) => h.key), ['k1', 'k2', 'k2']);
  const [row] = (await p.admin('keys')).providers;
  assert.deepEqual(row.keys.map((k) => k.state), ['busy', 'ready', 'ready']);
  assert.ok(row.keys[0].restingSec > 20);
});

test('rejected and out-of-credit keys move on; when all fail the error is returned', async () => {
  const a = await provider();
  const errors = { k1: [401, 'invalid_api_key'], k2: [429, 'insufficient_quota'] };
  a.answer = (q, s, body, hit) => (errors[hit.key] ? json(s, errors[hit.key][0], { error: { code: errors[hit.key][1], message: 'no' } }) : sse(s, say(body.model, 'hi')));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k1', extraKeys: ['k2', 'k3'] }]);
  assert.match(await (await p.send({ model: 'm', stream: true })).text(), /hi/);
  assert.deepEqual(a.hits.map((h) => h.key), ['k1', 'k2', 'k3']);
  errors.k3 = [401, 'invalid_api_key'];
  const r = await p.send({ model: 'm' });
  assert.equal(r.status, 401);
  assert.equal((await r.json()).error.code, 'invalid_api_key');
});

test('a bad request never burns through the other keys or the backup', async () => {
  const a = await provider();
  const b = await provider(['m']);
  a.answer = (q, s) => json(s, 400, { error: { code: 'context_length_exceeded', message: 'too long' } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k1', extraKeys: ['k2'] }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  assert.equal((await p.send({ model: 'm' })).status, 400);
  assert.equal(a.hits.length, 1);
  assert.equal(b.hits.length, 0);
});

test('keys can be added, replaced and removed, and never follow a provider to a new host', async () => {
  const a = await provider();
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'key-one' }]);
  const ids = async () => (await p.admin('keys')).providers[0].keys.map((k) => k.id);
  assert.equal((await p.admin('providers', { name: 'a', addKey: 'key-two' })).status, 200);
  assert.equal((await p.admin('providers', { name: 'a', addKey: 'key-two' })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', replaceKey: { id: (await ids())[1], key: 'key-three' } })).status, 200);
  assert.deepEqual([p.config().modes[0].bearerToken, p.config().modes[0].extraKeys], ['key-one', ['key-three']]);
  assert.equal((await p.admin('providers', { name: 'a', removeKey: (await ids())[0] })).status, 200);
  assert.equal(p.config().modes[0].bearerToken, 'key-three');
  assert.equal(p.config().modes[0].extraKeys, undefined);
  assert.equal((await p.admin('providers', { name: 'a', removeKey: (await ids())[0] })).status, 400);
  await p.admin('providers', { name: 'a', addKey: 'key-four' });
  assert.equal((await p.admin('providers', { name: 'a', baseUrl: 'https://other.example/v1' })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', baseUrl: 'https://other.example/v1', bearerToken: 'fresh' })).status, 200);
  assert.equal(JSON.stringify(p.config()).includes('key-four'), false);
});

test('the backup takes over only with the exact same model', async () => {
  const a = await provider();
  const cheap = await provider(['gpt-6.3-astra-mini', 'gpt-6.2-astra', 'gpt-6-luna']);
  const same = await provider(['openai/gpt-6.3-astra', 'gpt-6.3-astra-mini']);
  a.answer = (q, s) => json(s, 503, { error: { code: 'service_unavailable', message: 'busy' } });
  const modes = [{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'cheap', baseUrl: cheap.url, bearerToken: 'kc', backup: true }, { name: 'same', baseUrl: same.url, bearerToken: 'ks', backup: true }];
  const p = await proxy(modes);
  assert.equal((await p.send({ model: 'gpt-6.3-astra' })).status, 200);
  assert.equal(a.hits.length, 3, 'the main provider gets three tries first');
  assert.equal(cheap.hits.length, 0);
  assert.equal(same.hits[0].body.model, 'openai/gpt-6.3-astra');
  assert.equal(same.hits[0].key, 'ks');
  assert.deepEqual((await p.last()).switches, ['a → same']);

  assert.equal((await p.send({ model: 'gpt-6.3-astra' })).status, 200);
  assert.equal(a.hits.length, 3, 'a resting provider is skipped');

  const only = await proxy(modes.slice(0, 2), { maxRetryAttempts: 4 });
  assert.equal((await only.send({ model: 'gpt-6.3-astra' })).status, 503);
  assert.equal(cheap.hits.length, 0);
});

test('without a backup switched on, providers never answer for each other', async () => {
  const a = await provider();
  const b = await provider(['m']);
  a.answer = (q, s) => json(s, 429, { error: { code: 'insufficient_quota', message: 'no credit' } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb' }]);
  assert.equal((await p.send({ model: 'm' })).status, 429);
  assert.equal((await p.admin('providers', { name: 'b', backup: true })).status, 200);
  assert.equal((await p.send({ model: 'm' }, '/m/a/v1/chat/completions')).status, 429, 'an explicit provider is always respected');
  assert.equal(b.hits.length, 0);
  assert.equal((await p.send({ model: 'm' })).status, 200);
  assert.equal(a.hits.length, 3, 'no credit moves on after one try');
  assert.equal(p.config().modes[1].backup, true);
});

test('a failing backup hands back to the main provider', async () => {
  const a = await provider();
  const b = await provider(['m']);
  a.answer = (q, s, body) => (a.hits.length <= 3 ? json(s, 502, {}) : json(s, 200, { model: body.model, from: 'a' }));
  b.answer = (q, s) => json(s, 404, { error: { message: 'no such route' } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  const r = await p.send({ model: 'm' });
  assert.equal((await r.json()).from, 'a');
  assert.equal(b.hits.length, 3, 'each format is tried once');
});

test('a dead main provider and a broken backup end with the main error, not a loop', async () => {
  const a = await provider();
  const b = await provider(['m']);
  a.answer = (q, s) => json(s, 402, { error: { code: 'insufficient_balance', message: 'top up' } });
  b.answer = (q, s) => json(s, 404, {});
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  for (const stream of [false, true]) assert.match(await (await p.send({ model: 'm', stream })).text(), /insufficient_balance/);
  assert.ok(a.hits.length + b.hits.length <= 6);
});

test('a provider that keeps swapping models loses the request to the backup', async () => {
  const a = await provider();
  const b = await provider(['big']);
  a.answer = (q, s, body) => (body.stream ? sse(s, say('big-mini', 'cheap')) : json(s, 200, { model: 'big-mini' }));
  b.answer = (q, s, body) => (body.stream ? sse(s, say('big', 'real')) : json(s, 200, { model: 'big', from: 'b' }));
  const modes = [{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }];
  const text = await (await (await proxy(modes, { maxModelSwapRetries: 1 })).send({ model: 'big', stream: true })).text();
  assert.match(text, /real/);
  assert.equal(text.includes('cheap'), false);
  assert.equal((await (await (await proxy(modes)).send({ model: 'big' })).json()).from, 'b');
});

test('account-bound history is not sent to a backup', async () => {
  const a = await provider();
  const b = await provider(['m']);
  a.answer = (q, s) => json(s, 403, { error: { message: 'no' } });
  b.answer = (q, s) => sse(s, data({ type: 'response.output_text.delta', delta: 'x' }), data({ type: 'response.completed', response: { model: 'm' } }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }]);
  const input = [{ type: 'reasoning', encrypted_content: 'zzz' }, { role: 'user', content: 'hi' }];
  assert.equal((await p.send({ model: 'm', stream: true, previous_response_id: 'r1', input }, '/v1/responses')).status, 403);
  assert.equal(b.hits.length, 0);
  assert.match(await (await p.send({ model: 'm', stream: true, input }, '/v1/responses')).text(), /completed/);
  assert.deepEqual(b.hits[0].body.input, [{ role: 'user', content: 'hi' }]);
});

test('tokens and cost are counted for every API style', async () => {
  const a = await provider([{ id: 'listed', pricing: { prompt: '0.000002', completion: '0.00001', input_cache_read: '0.0000002' } }]);
  a.answer = (q, s, body) => {
    if (q.url.endsWith('/responses')) return sse(s, data({ type: 'response.output_text.delta', delta: 'x' }), data({ type: 'response.completed', response: { model: body.model, usage: { input_tokens: 1000, input_tokens_details: { cached_tokens: 400 }, output_tokens: 100 } } }));
    if (q.url.endsWith('/messages')) return sse(s, data({ type: 'message_start', message: { model: body.model, usage: { input_tokens: 100, cache_read_input_tokens: 900, output_tokens: 1 } } }), data({ type: 'content_block_delta', delta: { text: 'x' } }), data({ type: 'message_delta', usage: { output_tokens: 50 } }), data({ type: 'message_stop' }));
    if (!body.stream) return json(s, 200, { model: body.model, usage: { prompt_tokens: 10, completion_tokens: 5, cost: 0.25 } });
    assert.equal(body.stream_options.include_usage, true);
    return sse(s, say(body.model, 'hi'), data({ model: body.model, choices: [], usage: { prompt_tokens: 2000, completion_tokens: 300 } }), 'data: [DONE]\n\n');
  };
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const text = await (await p.send({ model: 'mine', stream: true })).text();
  assert.equal(text, `${say('mine', 'hi')}data: [DONE]\n\n`, 'the added usage event is hidden from an app that did not ask for it');
  assert.match(await (await p.send({ model: 'mine', stream: true, stream_options: { include_usage: true } })).text(), /"prompt_tokens":2000/);
  await (await p.send({ model: 'listed', stream: true }, '/v1/responses')).text();
  await (await p.send({ model: 'claude', stream: true, max_tokens: 9 }, '/v1/messages')).text();
  await (await p.send({ model: 'billed' })).text();
  await sleep(80);
  let u = await p.admin('usage?days=1');
  const row = (m) => u.rows.find((r) => r.model === m);
  assert.deepEqual([row('mine').input, row('mine').output, row('mine').requests, row('mine').cost], [4000, 600, 2, null]);
  assert.deepEqual([row('claude').input, row('claude').cached, row('claude').output], [1000, 900, 50]);
  assert.equal(row('billed').cost, 0.25);
  assert.ok(Math.abs(row('listed').cost - (600 * 2 + 400 * 0.2 + 100 * 10) / 1e6) < 1e-12);
  assert.equal(u.total.unpriced, 2);
  u = await p.admin('usage?days=1', { model: 'mine', price: { input: 1, output: 2 } });
  assert.ok(Math.abs(row('mine').cost - (4000 * 1 + 600 * 2) / 1e6) < 1e-12);
  assert.equal(p.config().prices.mine.cached, 1);
  assert.equal((await p.admin('usage', { model: 'mine', price: { input: -1, output: 2 } })).status, 400);
  assert.equal((await p.admin('usage', { clear: true })).rows.length, 0);
});

test('a provider that refuses the usage option is asked again without it', async () => {
  const a = await provider();
  a.answer = (q, s, body) => (body.stream_options ? json(s, 400, { error: { message: 'Unknown field: stream_options' } }) : sse(s, say(body.model, 'hi')));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  assert.match(await (await p.send({ model: 'm', stream: true })).text(), /hi/);
  assert.match(await (await p.send({ model: 'm', stream: true })).text(), /hi/);
  assert.equal(a.hits.length, 3);
  await sleep(60);
  assert.equal((await p.admin('usage?days=1')).rows[0].unreported, 2);
});

test('requests record the reasoning effort for each API style', async () => {
  const a = await provider();
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  for (const [body, route, effort] of [
    [{ reasoning_effort: 'high' }, '/v1/chat/completions', 'high'],
    [{ reasoning: { effort: 'xhigh' } }, '/v1/responses', 'xhigh'],
    [{ output_config: { effort: 'low' } }, '/v1/messages', 'low'],
    [{ thinking: { type: 'enabled', budget_tokens: 4096 } }, '/v1/messages', '4096 tokens'],
    [{}, '/v1/chat/completions', undefined],
  ]) {
    await (await p.send({ model: 'm', ...body }, route)).text();
    assert.equal((await p.last()).effort, effort);
  }
});

test('updates must be newer, signed by the release key and unmodified', async () => {
  const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
  const installer = crypto.randomBytes(5000);
  let manifest;
  const sign = (m, key = privateKey) => {
    const payload = Buffer.from(JSON.stringify(m));
    return { payload: payload.toString('base64'), signature: crypto.sign(null, payload, key).toString('base64') };
  };
  const server = http.createServer((q, s) => (q.url === '/latest.json' ? json(s, 200, manifest) : s.end(installer)));
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => server.close());
  const base = `http://127.0.0.1:${server.address().port}`;
  const channelFile = path.join(tmp, 'channel.json');
  fs.writeFileSync(channelFile, JSON.stringify({ url: `${base}/latest.json`, publicKey: publicKey.export({ type: 'spki', format: 'pem' }) }));
  const make = () => createUpdater({ version: '2.2.0', channelFile, canInstall: () => true, log: () => {} });
  const good = { app: 'plaz-proxy', version: '2.3.0', url: `${base}/setup.exe`, sha256: crypto.createHash('sha256').update(installer).digest('hex'), size: installer.length, notes: 'New' };

  manifest = sign(good);
  assert.equal((await make().check()).available.version, '2.3.0');
  assert.deepEqual(fs.readFileSync(await make().download(good)), installer);
  for (const version of ['2.2.0', '2.1.9']) {
    manifest = sign({ ...good, version });
    assert.equal((await make().check()).available, null);
    await assert.rejects(make().install(), /latest version/);
  }
  manifest = sign(good, crypto.generateKeyPairSync('ed25519').privateKey);
  assert.match((await make().check()).error, /not signed by/);
  manifest = { ...sign(good), payload: Buffer.from(JSON.stringify({ ...good, sha256: '0'.repeat(64) })).toString('base64') };
  assert.match((await make().check()).error, /not signed by/);
  manifest = sign({ ...good, url: 'http://elsewhere.example/x.exe' });
  assert.match((await make().check()).error, /not valid/);
  await assert.rejects(make().download({ ...good, sha256: '0'.repeat(64) }), /damaged or was changed/);
  await assert.rejects(make().download({ ...good, size: 100 }), /damaged or was changed/);
  assert.equal(createUpdater({ version: '2.2.0', channelFile: '', canInstall: () => true, log: () => {} }).info().configured, false);
});

test('a release without its setup file yet is announced and picked up by itself', async () => {
  const release = { tag_name: 'v2.3.0', published_at: new Date().toISOString(), assets: [] };
  let asked = 0;
  const server = http.createServer((q, s) => {
    asked++;
    json(s, 200, release);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => server.close());
  const channelFile = path.join(tmp, 'channel-repo.json');
  fs.writeFileSync(channelFile, JSON.stringify({ repo: 'someone/thing' }));
  process.env.PLAZ_UPDATE_API = `http://127.0.0.1:${server.address().port}/latest`;
  const updater = createUpdater({ version: '2.2.0', channelFile, canInstall: () => true, log: () => {}, pendingEvery: 60 });
  delete process.env.PLAZ_UPDATE_API;
  let info = await updater.check();
  assert.deepEqual([info.pending, info.available, info.error], ['2.3.0', null, '']);
  await assert.rejects(updater.install(), /almost ready/);
  release.assets.push({ name: 'Plaz-Proxy-Setup.exe', size: 5, digest: `sha256:${'a'.repeat(64)}`, browser_download_url: 'https://github.com/someone/thing/releases/download/v2.3.0/Plaz-Proxy-Setup.exe' });
  for (let i = 0; i < 40 && !updater.info().available; i++) await new Promise((r) => setTimeout(r, 25));
  info = updater.info();
  assert.deepEqual([info.pending, info.available.version], [null, '2.3.0']);
  const before = asked;
  await new Promise((r) => setTimeout(r, 200));
  assert.equal(asked, before, 'it stops asking once the file is there');
  assert.equal(pendingRelease({ ...release, assets: [], published_at: '2020-01-01T00:00:00Z' }), '', 'an old release without a setup file is not on its way');
  assert.equal(pendingRelease({ ...release, assets: [], draft: true }), '');
});

test('an update that stops early says so instead of installing forever', { skip: process.platform === 'win32' }, async () => {
  const run = async (script) => {
    const setup = Buffer.from(`#!/bin/sh\n${script}\n`);
    const { publicKey, privateKey } = crypto.generateKeyPairSync('ed25519');
    let address = '';
    const server = http.createServer((q, s) => {
      if (q.url !== '/m.json') return s.end(setup);
      const payload = Buffer.from(JSON.stringify({ app: 'plaz-proxy', version: '9.0.0', url: `${address}/setup.exe`, sha256: crypto.createHash('sha256').update(setup).digest('hex'), size: setup.length }));
      json(s, 200, { payload: payload.toString('base64'), signature: crypto.sign(null, payload, privateKey).toString('base64') });
    });
    await new Promise((r) => server.listen(0, '127.0.0.1', r));
    closers.push(() => server.close());
    address = `http://127.0.0.1:${server.address().port}`;
    const channelFile = path.join(tmp, `channel-${server.address().port}.json`);
    fs.writeFileSync(channelFile, JSON.stringify({ url: `${address}/m.json`, publicKey: publicKey.export({ type: 'spki', format: 'pem' }) }));
    const updater = createUpdater({ version: '2.2.0', channelFile, canInstall: () => true, log: () => {} });
    await updater.install();
    await new Promise((r) => setTimeout(r, 700));
    return updater.info();
  };
  const stopped = await run('exit 2');
  assert.equal(stopped.installing, false);
  assert.match(stopped.error, /did not finish/);
  const busy = await run('sleep 2');
  assert.deepEqual([busy.installing, busy.error], [true, '']);
});

test('the release script signs releases with one lasting key', () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'rel-'));
  for (const d of ['scripts', 'windows', 'dist']) fs.mkdirSync(path.join(dir, d));
  for (const f of ['package.json', 'CHANGELOG.md', 'scripts/release.mjs']) fs.copyFileSync(path.join(root, f), path.join(dir, f));
  fs.writeFileSync(path.join(dir, 'dist', 'Plaz-Proxy-Setup.exe'), 'pretend installer');
  const env = { ...process.env, PLAZ_SKIP_BUILD: '1', PLAZ_RELEASE_KEY: path.join(dir, 'key.pem') };
  const run = (...args) => spawnSync(process.execPath, [path.join(dir, 'scripts', 'release.mjs'), ...args], { encoding: 'utf8', env });
  assert.equal(run().status, 1);
  assert.equal(run('http://insecure.example/').status, 1);
  assert.equal(run('https://releases.example/plaz').status, 0);
  const channel = JSON.parse(fs.readFileSync(path.join(dir, 'windows', 'update-channel.json'), 'utf8'));
  const latest = JSON.parse(fs.readFileSync(path.join(dir, 'dist', 'latest.json'), 'utf8'));
  assert.equal(channel.url, 'https://releases.example/plaz/latest.json');
  assert.equal(crypto.verify(null, Buffer.from(latest.payload, 'base64'), channel.publicKey, Buffer.from(latest.signature, 'base64')), true);
  assert.equal(run().status, 0);
  fs.rmSync(env.PLAZ_RELEASE_KEY);
  assert.match(run().stderr, /Restore your backup/);
});
