// more.test.mjs - tests/more.test.mjs - hiding secrets, pacing, extra addresses and headers, usage charts, app logs, setup codes and updates from GitHub
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { data, json, provider, proxy, sleep, sse, tmp } from './helpers.mjs';
import { createSecrets } from '../src/secrets.mjs';
import { createTraffic } from '../src/traffic.mjs';
import { createModelNews } from '../src/modelnews.mjs';
import { createEnvironment, readRegistry } from '../src/environment.mjs';
import { readPast } from '../src/pastuse.mjs';
import { readRelease } from '../src/updater.mjs';
import { UsageStore } from '../src/usage.mjs';

const mode = (name, p, more = {}) => ({ name, baseUrl: p.url, bearerToken: `key-${name}-1234567890`, ...more });
const say = (content, more = {}) => ({ model: 'm', messages: [{ role: 'user', content }], ...more });
const events = (text) => text.split('\n\n').map((e) => /^data: (.*)$/m.exec(e)?.[1]).filter((d) => d && d !== '[DONE]').map((d) => JSON.parse(d));
const SK = ['sk', 'proj', 'Ab12Cd34Ef56Gh78Ij90Kl12'].join('-');
const JWT = ['eyJhbGciOiJIUzI1NiJ9', 'eyJzdWIiOiIxMjM0NTY3ODkwIn0', 'dozjgNryP4J3jVmNHl0w5N'].join('.');

test('secrets are swapped for stand-ins and come back in replies, even cut into pieces', () => {
  const s = createSecrets({ settings: () => ({ on: true, words: ['Project Falcon'] }), ownKeys: () => ['my-own-provider-key'] });
  const pem = `-----BEGIN PRIVATE KEY-----\n${'A'.repeat(64)}\n-----END PRIVATE KEY-----`;
  const body = { model: SK, tools: [{ name: SK }], messages: [{ role: 'user', content: `use ${SK} and ${JWT}\nDB_PASSWORD=hunter2hunter2\npostgres://bob:s3cretpw@db/x Project Falcon my-own-provider-key ${pem}` }, { role: 'assistant', tool_calls: [{ id: SK, function: { name: 'f', arguments: JSON.stringify({ key: SK, pem }) } }] }] };
  const { json: out, count, kinds } = s.hide(body);
  const text = JSON.stringify(out.messages);
  for (const secret of ['hunter2', 's3cretpw', 'Falcon', 'my-own-provider', 'PRIVATE KEY', JWT]) assert.ok(!text.includes(secret), secret);
  assert.deepEqual([out.model, out.tools[0].name, out.messages[1].tool_calls[0].id], [SK, SK, SK], 'names and ids are left alone');
  assert.equal(count, 7);
  assert.equal(kinds['your word'], 1);
  assert.deepEqual(s.restoreValue(out), body);
  assert.deepEqual(s.hide(body).json, out, 'the same secret always gets the same stand-in, so caching keeps working');
  const token = /XSECRET_[0-9A-F]{12}_X/.exec(out.messages[0].content)[0];
  for (const size of [1, 3, 7, 50]) {
    const r = s.streamRestorer();
    const pieces = (value, make) => value.match(new RegExp(`[\\s\\S]{1,${size}}`, 'g')).map((v) => data(make(v))).join('');
    const stream = pieces(`key ${token} X end X`, (content) => ({ choices: [{ index: 0, delta: { content } }] })) + pieces(JSON.stringify({ k: token }), (a) => ({ choices: [{ index: 0, delta: { tool_calls: [{ index: 0, function: { arguments: a } }] } }] })) + data({ choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] }) + 'data: [DONE]\n\n';
    let got = '';
    for (const part of stream.match(/[\s\S]{1,11}/g)) got += r.push(part);
    got += r.end();
    const all = events(got);
    assert.equal(all.map((e) => e.choices[0].delta.content || '').join(''), `key ${SK} X end X`);
    assert.equal(all.map((e) => e.choices[0].delta.tool_calls?.[0].function.arguments || '').join(''), JSON.stringify({ k: SK }));
    assert.equal(all.at(-1).choices[0].finish_reason, 'stop', 'nothing arrives after the end');
    assert.match(got, /\[DONE\]\n\n$/);
  }
  const fresh = createSecrets({ settings: () => ({ on: true }) });
  const plain = { messages: [{ role: 'user', content: 'const API_KEY = process.env.API_KEY; password = getPassword(); sk-learn is a library; task-management-system-overview' }] };
  assert.equal(fresh.hide(plain).count, 0, 'ordinary code is not touched');
  const signed = { messages: [{ role: 'assistant', content: [{ type: 'thinking', thinking: `made up ${SK}`, signature: 'S' }] }] };
  assert.deepEqual(fresh.hide(signed).json, signed, 'signed thinking is not changed');
});

test('hiding secrets works through the proxy and is off by default', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => {
    const said = body.messages[0].content.split(' ').at(-1);
    return body.stream ? sse(s, data({ model: 'm', choices: [{ index: 0, delta: { content: `it is ${said.slice(0, 9)}` } }] }), data({ model: 'm', choices: [{ index: 0, delta: { content: said.slice(9) }, finish_reason: 'stop' }] }), 'data: [DONE]\n\n') : json(s, 200, { model: 'm', choices: [{ message: { content: `it is ${said}` }, finish_reason: 'stop' }] });
  };
  const p = await proxy([mode('a', a)]);
  await p.send(say(`key ${SK}`));
  assert.match(a.hits[0].body.messages[0].content, new RegExp(SK));
  assert.equal((await p.admin('settings', { hideSecrets: { on: true, words: ['ab', 'secret plan'] } })).status, 200);
  assert.deepEqual((await p.admin('settings')).hideSecrets, { on: true, patterns: true, words: ['secret plan'] });
  for (const stream of [false, true]) {
    const text = await (await p.send(say(`key ${SK}`, { stream }))).text();
    assert.doesNotMatch(JSON.stringify(a.hits.at(-1).body), /Ab12Cd34/);
    const reply = stream ? events(text).map((e) => e.choices[0].delta.content || '').join('') : JSON.parse(text).choices[0].message.content;
    assert.equal(reply, `it is ${SK}`);
  }
  assert.deepEqual((await p.last()).hidden, { count: 1, kinds: { 'API key': 1 } });
  assert.doesNotMatch(fs.readFileSync(p.config().logFile, 'utf8'), /Ab12Cd34/);
});

test('requests wait their turn after a provider says it is too busy', async () => {
  const t = createTraffic();
  assert.ok(await t.turn('x') < 50);
  t.busy('x', 300);
  const start = Date.now();
  const order = [];
  const one = async (n) => { await t.turn('x'); order.push([n, Date.now() - start]); await sleep(50); t.free('x'); };
  await Promise.all([1, 2, 3].map(one));
  assert.ok(order[0][1] >= 290, 'nobody asks before the wait is over');
  assert.ok(order[1][1] >= order[0][1] + 40, 'one request tries first, the others follow when it works');
  const stop = new AbortController();
  t.busy('y', 20_000);
  setTimeout(() => stop.abort(), 50);
  assert.ok(await t.turn('y', stop.signal) < 1000, 'stopping ends the wait');

  const a = await provider(['m']);
  let busyUntil = 0;
  let early = 0;
  a.answer = (q, s, body) => {
    if (!busyUntil) busyUntil = Date.now() + 900;
    if (Date.now() < busyUntil) {
      if (a.hits.length > 1) early++;
      return json(s, 429, { error: { message: 'slow down' } }, { 'retry-after': '1' });
    }
    return json(s, 200, { model: body.model, choices: [{ message: { content: 'ok' }, finish_reason: 'stop' }] });
  };
  const p = await proxy([mode('a', a)]);
  const first = p.send(say('1'));
  await sleep(200);
  const rest = [2, 3, 4].map((n) => p.send(say(String(n))));
  for (const r of await Promise.all([first, ...rest])) assert.equal(r.status, 200);
  assert.equal(early, 0, 'the others did not run into the same wall');
});

test('another address of the same provider takes over when the main one is gone', async () => {
  const a = await provider(['m']);
  const dead = 'http://127.0.0.1:59999/v1';
  const p = await proxy([{ ...mode('a', a), baseUrl: dead, mirrors: [a.url], headers: { 'x-group': 'gold', host: 'evil' } }]);
  for (const stream of [false, false]) assert.equal((await p.send(say('x', { stream }))).status, 200);
  assert.equal(a.hits.length, 2);
  assert.deepEqual([a.hits[0].headers['x-group'], a.hits[0].key], ['gold', 'key-a-1234567890']);
  assert.notEqual(a.hits[0].headers.host, 'evil');
  const info = (await p.admin('providers')).modes[0];
  assert.deepEqual([info.mirrors, info.addressNow, info.headers], [[a.url], a.url, ['x-group']]);
  assert.doesNotMatch(JSON.stringify(info), /gold/, 'header values are not shown');
  const speed = await p.admin('more', { op: 'speed', provider: 'a' });
  assert.equal(speed.fastest, a.url);
  assert.deepEqual(speed.results.map((r) => r.ok), [false, true]);
  assert.equal((await p.admin('providers', { name: 'a', mainAddress: a.url })).status, 200);
  assert.deepEqual([p.config().modes[0].baseUrl, p.config().modes[0].mirrors, p.config().modes[0].bearerToken], [a.url, [dead], 'key-a-1234567890']);
  assert.equal((await p.admin('providers', { name: 'a', mainAddress: 'https://else.example/v1' })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', mirrors: ['ftp://x'] })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', setHeader: { name: 'Host', value: 'x' } })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', setHeader: { name: 'X-Team', value: 'blue' }, mirrors: [] })).status, 200);
  assert.deepEqual(p.config().modes[0].headers, { 'x-group': 'gold', 'x-team': 'blue' });
  await p.admin('providers', { name: 'a', removeHeader: 'x-group' });
  assert.deepEqual(p.config().modes[0].headers, { 'x-team': 'blue' });
  assert.equal(p.config().modes[0].mirrors, undefined);
});

test('usage can be drawn per hour and per day, for one provider or model', async () => {
  const file = path.join(tmp, 'chart-usage.json');
  const store = new UsageStore(file, () => ({ price: { input: 1, cached: 0.1, output: 2 } }));
  store.record({ provider: 'a', model: 'x', usage: { input: 1e6, cached: 5e5, output: 1e6, cost: null }, firstMs: 800 });
  store.record({ provider: 'b', model: 'y', usage: { input: 10, cached: 0, output: 10, cost: 1 }, firstMs: 400 });
  const day = store.chart({ days: 7 });
  assert.equal(day.length, 7);
  assert.deepEqual([day.at(-1).requests, Math.round(day.at(-1).cost * 100), day.at(-1).firstMs / day.at(-1).timed], [2, 355, 600]);
  assert.equal(store.chart({ days: 7, provider: 'b' }).at(-1).cost, 1);
  assert.equal(store.chart({ hours: 24, model: 'x' }).at(-1).input, 1e6);
  assert.equal(store.report(7).rows.find((r) => r.provider === 'a').timed, 1);
  assert.equal(store.usedLately('a', 'x'), true);

  const a = await provider(['m']);
  a.models = [{ id: 'm', context_length: 1000 }, { id: 'n', owned_by: 'maker' }];
  a.answer = (q, s, body) => json(s, 200, { model: body.model, choices: [{ message: { content: 'x' }, finish_reason: 'stop' }], usage: { prompt_tokens: 700, completion_tokens: 50 } });
  const p = await proxy([mode('a', a)]);
  const list = await p.admin('more', { op: 'models' });
  assert.deepEqual(list.providers[0].models.map((m) => [m.id, m.size, m.owner]), [['m', 1000, ''], ['n', null, 'maker']]);
  for (let i = 0; i < 2; i++) await p.send(say('hi'));
  await sleep(50);
  const live = await p.admin('more', { op: 'live' });
  assert.equal(live.rows.length, 60);
  assert.deepEqual([live.now.requests, live.now.tokens, live.running.length], [2, 1500, 0]);
  assert.deepEqual([live.chats.length, live.chats[0].tokens, live.chats[0].size, live.chats[0].messages], [1, 750, 1000, 2]);
  assert.equal((await p.admin('more', { op: 'chart', days: 3 })).points.at(-1).requests, 2);
  for (const op of ['nope', 'constructor', '__proto__']) assert.equal((await p.admin('more', { op })).status, 400);
});

test('new and removed models are noticed without false alarms', () => {
  let now = 1e12;
  const told = [];
  const n = createModelNews({ file: path.join(tmp, 'news.json'), isUsed: (p, m) => m === 'b', onNews: (e) => told.push(e), now: () => now });
  assert.equal(n.note('x', 'url', ['a', 'b']), null, 'the first list is not news');
  n.note('x', 'url', ['a', 'b', 'c']);
  assert.deepEqual(told.at(-1).added, ['c']);
  assert.equal(n.note('x', 'url', ['a', 'c']), null, 'missing once is not gone');
  assert.equal(n.note('x', 'url', ['a', 'b', 'c']), null, 'and coming back is not new');
  n.note('x', 'url', ['a', 'c']);
  now += 40 * 60_000;
  n.note('x', 'url', ['a', 'c']);
  assert.deepEqual([told.at(-1).gone, told.at(-1).used], [['b'], ['b']]);
  assert.equal(n.note('x', 'url', ['a', 'c']), null, 'told once');
  assert.equal(n.note('x', 'other key', ['q']), null, 'another key or address starts over');
  assert.deepEqual([...n.addedLately('x')], ['c']);
});

test('tokens are read from the logs of Codex, Claude Code and Gemini CLI, once each', async () => {
  const home = fs.mkdtempSync(path.join(tmp, 'past-'));
  const write = (file, rows) => {
    fs.mkdirSync(path.dirname(path.join(home, file)), { recursive: true });
    fs.writeFileSync(path.join(home, file), rows.map((r) => (typeof r === 'string' ? r : JSON.stringify(r))).join('\n') + '\n');
  };
  const at = new Date().toISOString();
  const tokens = (total, last) => ({ timestamp: at, type: 'event_msg', payload: { type: 'token_count', info: { total_token_usage: { input_tokens: total }, last_token_usage: { input_tokens: last, cached_input_tokens: 10, output_tokens: 5 } } } });
  const codex = [{ timestamp: at, type: 'session_meta', payload: { model_provider: 'plaz' } }, { timestamp: at, type: 'turn_context', payload: { model: 'gpt-6-sol' } }, tokens(100, 100), tokens(100, 100), 'broken {', tokens(150, 50)];
  write('codex/sessions/2026/a.jsonl', codex);
  write('codex/sessions/2026/copy.jsonl', codex);
  const claude = { type: 'assistant', timestamp: at, requestId: 'r1', message: { id: 'm1', model: 'claude-opus-5-6', usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 7 } } };
  write('claude/projects/p/a.jsonl', [claude, claude, { ...claude, timestamp: '2020-01-01T00:00:00Z', requestId: 'old', message: { ...claude.message, id: 'm0' } }]);
  write('gemini/tmp/p/chats/s.jsonl', [{ id: 'g1', type: 'gemini', timestamp: at, model: 'gemini-3-pro', tokens: { input: 20, output: 3, thoughts: 4, cached: 0 } }]);
  const r = await readPast({ codexDir: path.join(home, 'codex'), claudeDir: path.join(home, 'claude'), geminiDir: path.join(home, 'gemini'), days: 7 });
  const rows = Object.fromEntries(r.rows.map((x) => [x.app, [x.model, x.requests, x.input, x.cached, x.output, x.plaz]]));
  assert.deepEqual(rows, { codex: ['gpt-6-sol', 2, 150, 20, 10, true], claude: ['claude-opus-5-6', 1, 100, 90, 7, null], gemini: ['gemini-3-pro', 1, 20, 0, 7, null] });
  const a = await provider(['m']);
  const p = await proxy([mode('a', a)], {}, { CODEX_HOME: path.join(home, 'codex'), CLAUDE_CONFIG_DIR: path.join(home, 'claude'), GEMINI_CLI_HOME: home });
  assert.equal((await p.admin('more', { op: 'past', days: 7 })).rows.length, 2);
});

test('settings of this PC that skip Plaz are found, removed and can be put back', async () => {
  assert.deepEqual(readRegistry('\r\nHKEY_CURRENT_USER\\Environment\r\n    Path    REG_EXPAND_SZ    C:\\x;y z\r\n    GEMINI_API_KEY    REG_SZ    abc\r\n'), { Path: 'C:\\x;y z', GEMINI_API_KEY: 'abc' });
  const envFile = path.join(tmp, 'pc-env.json');
  const env = () => JSON.parse(fs.readFileSync(envFile, 'utf8')).user;
  fs.writeFileSync(envFile, JSON.stringify({ user: { ANTHROPIC_API_KEY: 'old-key', CLAUDE_CODE_USE_BEDROCK: '0', HTTP_PROXY: 'http://corp:1', OPENAI_API_KEY: 'mine' } }));
  assert.deepEqual((await createEnvironment({ testFile: envFile }).conflicts((app) => app === 'gemini')).map((c) => c.name), ['NO_PROXY'], 'apps that are not connected do not matter');
  const home = fs.mkdtempSync(path.join(tmp, 'env-'));
  fs.mkdirSync(path.join(home, '.claude'));
  const a = await provider(['claude-opus-5-6']);
  const p = await proxy([mode('a', a)], {}, { HOME: home, USERPROFILE: home, CLAUDE_CONFIG_DIR: '', PLAZ_ENV_FILE: envFile });
  await p.admin('settings', { app: 'claude', action: 'connect' });
  const found = async () => (await p.admin('doctor')).items.filter((i) => i.id.startsWith('env:')).map((i) => i.id).sort();
  assert.deepEqual(await found(), ['env:ANTHROPIC_API_KEY', 'env:NO_PROXY']);
  for (const id of await found()) assert.equal((await p.admin('doctor', { fix: id })).status, 200);
  assert.deepEqual([env().ANTHROPIC_API_KEY, env().NO_PROXY], [undefined, '127.0.0.1,localhost']);
  assert.deepEqual(await found(), []);
  assert.deepEqual((await p.admin('settings')).removedVars, ['ANTHROPIC_API_KEY', 'NO_PROXY']);
  for (const name of ['ANTHROPIC_API_KEY', 'NO_PROXY']) assert.equal((await p.admin('more', { op: 'restoreVar', name })).status, 200);
  assert.deepEqual([env().ANTHROPIC_API_KEY, env().NO_PROXY], ['old-key', undefined]);

  assert.equal((await p.admin('settings', { app: 'tools', action: 'connect' })).status, 200);
  assert.deepEqual([env().OPENAI_BASE_URL, env().OPENAI_API_KEY], [`${p.base}/a/tools/v1`, 'local-plaz']);
  await p.admin('settings', { clientKey: 'generate' });
  assert.match(env().OPENAI_API_KEY, /^plaz-/, 'a new local key is written too');
  await p.admin('settings', { app: 'tools', action: 'disconnect' });
  assert.deepEqual([env().OPENAI_BASE_URL, env().OPENAI_API_KEY], [undefined, 'mine']);
});

test('a setup code carries providers without their keys', async () => {
  const a = await provider(['m']);
  const p = await proxy([mode('one', a, { api: 'chat', blockedModels: ['bad-model'], headers: { 'x-secret': 'hush' } }), mode('two', a, { baseUrl: `${a.url}x` })]);
  const { code } = await p.admin('more', { op: 'shareOut', providers: ['one'] });
  assert.match(code, /^PLAZ1-[\w-]+$/);
  const q = await proxy([mode('mine', a, { baseUrl: 'https://mine.example/v1' })]);
  const look = await q.admin('more', { op: 'shareIn', code: `  ${code.slice(0, 20)}\n${code.slice(20)} ` });
  assert.deepEqual(look.providers, [{ name: 'one', baseUrl: a.url, known: null, blocked: 1, api: 'chat', backup: false }]);
  assert.equal(q.config().modes.length, 1, 'looking changes nothing');
  assert.deepEqual((await q.admin('more', { op: 'shareIn', code, save: true })).added, ['one']);
  const saved = q.config().modes[1];
  assert.deepEqual([saved.name, saved.api, saved.blockedModels, saved.bearerToken, saved.headers], ['one', 'chat', ['bad-model'], undefined, undefined]);
  assert.equal((await q.admin('more', { op: 'shareIn', code, save: true })).status, 400, 'twice adds nothing');
  for (const bad of ['', 'PLAZ1-xx', 'hello']) assert.equal((await q.admin('more', { op: 'shareIn', code: bad })).status, 400);
});

test('updates from GitHub need a newer version, a checksum and the right repository', () => {
  const repo = 'someone/plaz';
  const release = (more = {}, asset = {}) => ({ tag_name: 'v9.0.0', body: 'Notes', assets: [{ name: 'notes.txt' }, { name: 'Plaz-Proxy-Setup-9.0.0.exe', size: 1000, digest: `sha256:${'a'.repeat(64)}`, browser_download_url: `https://github.com/${repo}/releases/download/v9.0.0/Plaz-Proxy-Setup-9.0.0.exe`, ...asset }], ...more });
  const good = readRelease(release(), repo);
  assert.deepEqual([good.version, good.size, good.notes], ['9.0.0', 1000, 'Notes']);
  assert.ok(good.hosts.test('release-assets.githubusercontent.com') && !good.hosts.test('evil-github.com'));
  for (const bad of [release({ tag_name: 'latest' }), release({ draft: true }), release({ prerelease: true }), release({ assets: [] }), release({}, { digest: null }), release({}, { size: 0 }), release({}, { browser_download_url: 'https://evil.example/x.exe' }), release({}, { browser_download_url: 'https://github.com/other/repo/releases/download/v9/Plaz-Proxy-Setup.exe' }), null]) assert.equal(readRelease(bad, repo), null);
});
