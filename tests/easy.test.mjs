// tests/easy.test.mjs - address fixing, first test, problem finder, app restarts and backup ideas. Run: npm test
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { apiBase, createAddressFinder, createMonitor, suggestModel } from '../src/doctor.mjs';
import { rhythm } from '../src/keeper.mjs';
import { readProcessList } from '../src/running.mjs';
import { closers, data, json, provider, proxy, say, sleep, sse, tmp } from './helpers.mjs';

const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };

async function site(base, { key = 'good', open = false, page = true } = {}) {
  const p = { hits: [] };
  const server = http.createServer((q, s) => {
    p.hits.push({ url: q.url, key: q.headers.authorization || '' });
    const miss = () => {
      if (!page) return json(s, 404, { error: { message: 'Invalid URL' } });
      s.writeHead(200, { 'content-type': 'text/html' });
      s.end('<html>Home</html>');
    };
    if (!q.url.startsWith(`${base}/`)) return miss();
    if (!open && q.headers.authorization !== `Bearer ${key}`) return json(s, 401, { error: { message: 'bad key' } });
    if (q.url === `${base}/models`) return json(s, 200, { data: [{ id: 'm' }] });
    if (q.url === `${base}/chat/completions`) return sse(s, say('m', 'hello'), data('x'));
    return miss();
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => { server.close(); server.closeAllConnections(); });
  p.origin = `http://127.0.0.1:${server.address().port}`;
  return p;
}
function computer() {
  const home = fs.mkdtempSync(path.join(tmp, 'pc-'));
  const env = { HOME: home, USERPROFILE: home, CODEX_HOME: path.join(home, '.codex'), CLAUDE_CONFIG_DIR: path.join(home, '.claude'), XDG_CONFIG_HOME: path.join(home, '.config'), XDG_DATA_HOME: path.join(home, '.data'), DSH_HOME: path.join(home, '.dsh'), PATH: home };
  for (const k of Object.keys(process.env)) if (/_API_KEY$|_BASE_URL$|_AUTH_TOKEN$/.test(k)) env[k] = '';
  fs.mkdirSync(env.CODEX_HOME, { recursive: true });
  fs.writeFileSync(path.join(env.CODEX_HOME, 'config.toml'), 'model = "m"\n');
  return { home, env, codex: path.join(env.CODEX_HOME, 'config.toml') };
}
const byId = (r) => Object.fromEntries(r.items.map((i) => [i.id, i]));

test('a slightly wrong address is corrected, and the corrected one works', async () => {
  for (const [real, typed, exact] of [['/v1', '/v2', false], ['/api/v1', '', false], ['/openai/v1', '/dashboard', false], ['', '', true], ['/v1', '/api', false]]) {
    const a = await site(real);
    const p = await proxy([]);
    const t = await p.admin('providers/test', { baseUrl: a.origin + typed, bearerToken: 'good' });
    assert.equal(t.accepted, true, `${typed} -> ${real}`);
    assert.equal(t.baseUrl, a.origin + real);
    assert.equal(t.exactPath, exact);
    assert.equal(t.fixed, true);
    await p.admin('providers', { name: 'a', baseUrl: t.baseUrl, exactPath: t.exactPath, bearerToken: 'good', setActive: true });
    assert.match(await (await p.send({ ...chat, stream: true })).text(), /hello/, 'real requests reach it');
    assert.equal((await p.admin('providers/check', { name: 'a', baseUrl: t.baseUrl, model: 'm' })).healthy, true);
    await p.admin('providers', { name: 'a', backup: true });
    assert.equal(!!p.config().modes[0].exactPath, exact, 'kept when something else is edited');
  }
});

test('a right address with a wrong key is left alone, and a good one is asked only once', async () => {
  const a = await site('/v1');
  const p = await proxy([]);
  const bad = await p.admin('providers/test', { baseUrl: `${a.origin}/v1`, bearerToken: 'nope' });
  assert.deepEqual([bad.accepted, bad.fixed, bad.baseUrl], [false, false, `${a.origin}/v1`]);
  a.hits.length = 0;
  const good = await p.admin('providers/test', { baseUrl: `${a.origin}/v1`, bearerToken: 'good' });
  assert.equal(good.fixed, false);
  assert.equal(good.suggested, 'm');
  assert.deepEqual([...new Set(a.hits.map((h) => h.url))], ['/v1/models']);
});

test('a saved key is only ever tried on the provider it belongs to', async () => {
  const a = await site('/v1');
  const p = await proxy([{ name: 'a', baseUrl: `${a.origin}/v3`, bearerToken: 'good' }]);
  const { items } = await p.admin('doctor');
  assert.match(items.find((i) => i.id === 'address:a').detail, /\/v1, not/);
  assert.ok(a.hits.every((h) => ['Bearer good', ''].includes(h.key)));
});

test('the model suggested for the first test is a full chat model you may use', () => {
  const rules = { isBlocked: (m) => /luna/.test(m), isCheaper: (m) => /mini|flash/.test(m) };
  assert.equal(suggestModel(['text-embedding-3', 'gpt-6-mini', 'gpt-6-luna', 'gpt-6.2-astra', 'gpt-6.3-astra', 'gpt-image-2', 'claude-sonnet-5-6'], rules), 'gpt-6.3-astra');
  assert.equal(suggestModel(['claude-sonnet-5-6', 'gemini-3-flash'], rules), 'claude-sonnet-5-6');
  assert.equal(suggestModel(['gpt-6.3-astra', 'my-model'], { ...rules, preferred: 'my-model' }), 'my-model');
  assert.equal(suggestModel(['gpt-6-mini'], rules), 'gpt-6-mini');
  assert.equal(suggestModel(['gpt-6-luna'], rules), '');
  assert.equal(suggestModel([], rules), '');
});

test('the problem finder names each problem and its fixes work', async () => {
  const a = await site('/v1');
  const b = await site('/v1');
  const pc = computer();
  const p = await proxy([{ name: 'a', baseUrl: `${a.origin}/wrong`, bearerToken: 'good' }, { name: 'b', baseUrl: `${b.origin}/v1`, bearerToken: 'good', extraKeys: ['old-key-123456789'] }], { clientKey: 'plaz-test-client-key-000', syncApps: false }, pc.env);
  let found = byId(await p.admin('doctor'));
  assert.equal(found['address:a'].state, 'bad');
  assert.equal(found['address:a'].fix.say, 'Correct the address of a');
  assert.match(JSON.stringify(found), /b refuses a key/);
  assert.doesNotMatch(JSON.stringify(found), /old-key-123456789|test-client-key/);
  assert.equal(found['connect:codex'].state, 'tip');
  await p.admin('settings', { app: 'codex', action: 'connect' });
  fs.writeFileSync(pc.codex, fs.readFileSync(pc.codex, 'utf8').replace(/plaz-test-client-key-000/g, 'plaz-something-older-0'));
  await p.send(chat);
  const before = fs.readFileSync(pc.codex, 'utf8');
  found = byId(await p.admin('doctor'));
  assert.equal(fs.readFileSync(pc.codex, 'utf8'), before, 'looking changes nothing');
  assert.equal(found['app:codex'].title, 'Codex has old settings');
  assert.match(found['client-key'].title, /sent the wrong key/);
  await p.admin('doctor', { fix: 'address:a' });
  const after = await p.admin('doctor', { fix: 'sync' });
  found = byId(after);
  assert.equal(p.config().modes[0].baseUrl, `${a.origin}/v1`);
  assert.ok(!found['address:a'] && !found['app:codex']);
  assert.equal(found['provider:a'].state, 'ok');
  assert.match(fs.readFileSync(pc.codex, 'utf8'), /plaz-test-client-key-000/);
  assert.equal((await p.admin('doctor', { fix: 'address:a' })).status, 400);
  assert.equal((await p.admin('doctor', { fix: 'nonsense' })).status, 400);
});

test('the beat of a repeating program is recognized, and random edits are not', () => {
  const m = 60_000;
  assert.equal(rhythm([0, 2 * m, 4 * m + 900, 8 * m + 2100]), 2);
  assert.equal(rhythm([0, 5 * m, 10 * m]), 5);
  assert.equal(rhythm([0, 2 * m]), 0);
  assert.equal(rhythm([0, 70_000, 5 * m, 5 * m + 95_000]), 0);
  assert.equal(rhythm([0, 3000, 6000, 9000]), 0);
});

test('Plaz notices when another program keeps putting old app settings back', async () => {
  const a = await site('/v1');
  const pc = computer();
  const file = path.join(pc.env.XDG_CONFIG_HOME || path.join(pc.env.HOME, '.config'), 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{"theme":"x"}');
  const p = await proxy([{ name: 'a', baseUrl: `${a.origin}/v1`, bearerToken: 'good' }], {}, { ...pc.env, CHATFLOWAI_NOTICE_MS: '60', CHATFLOWAI_REPAIR_PAUSE_MS: '900' });
  const until = async (test, ms = 6000) => {
    for (const end = Date.now() + ms; Date.now() < end; await new Promise((r) => setTimeout(r, 40))) if (await test()) return true;
    return false;
  };
  const text = () => fs.readFileSync(file, 'utf8');
  const item = async (id = 'replaced:opencode') => byId(await p.admin('doctor'))[id];
  assert.equal((await p.admin('settings', { app: 'opencode', action: 'connect' })).status, 200);
  const right = text();
  const old = right.replace(/"m"/g, '"an-older-model"');
  assert.notEqual(old, right);

  fs.writeFileSync(file, right.replace('"theme": "x"', '"theme": "y"'));
  await new Promise((r) => setTimeout(r, 400));
  assert.match(text(), /"theme": "y"/, 'your own changes stay');
  assert.equal(await item(), undefined);
  fs.writeFileSync(file, right);
  await new Promise((r) => setTimeout(r, 300));

  const good = `${file}.good`;
  fs.writeFileSync(good, old);
  const stamp = new Date(Date.now() - 3_600_000);
  fs.utimesSync(good, stamp, stamp);
  const restore = () => { fs.copyFileSync(good, file); fs.utimesSync(file, stamp, stamp); };
  restore();
  assert.ok(await until(() => text() === right), 'repaired by itself');
  assert.equal(await item(), undefined, 'once is not worth a warning');
  restore();
  assert.ok(await until(item), 'twice is');
  let found = await item();
  assert.match(found.title, /keeps replacing OpenCode/);
  assert.match(found.detail, /twice.*exact copy of opencode\.json\.good/);
  assert.equal(found.state, 'warn');
  assert.ok(await until(() => text() === right), 'and it is still repaired');
  assert.equal((await p.admin('settings')).apps.opencode.replaced, true);

  assert.equal((await p.admin('doctor', { fix: 'aside:opencode' })).status, 200);
  assert.equal(fs.existsSync(good), false);
  assert.equal(fs.readFileSync(`${good}.not-used`, 'utf8'), old, 'the copy is kept under another name');
  assert.equal(text(), right);
  assert.equal(await item(), undefined);
  assert.equal((await p.admin('doctor', { fix: 'aside:opencode' })).status, 400);

  fs.writeFileSync(file, '{"theme":"x"}');
  assert.ok(await until(item));
  found = await item();
  assert.match(found.title, /changed OpenCode/);
  assert.match(found.detail, /no longer goes through Plaz/);
  await new Promise((r) => setTimeout(r, 1200));
  assert.equal(text(), '{"theme":"x"}', 'an app that was moved away is not taken back without asking');
  await p.admin('doctor', { fix: 'putback:opencode' });
  assert.match(text(), /\/a\/opencode\/v1/);
  assert.equal(await item(), undefined);

  fs.writeFileSync(file, '{"theme":"x"}');
  assert.ok(await until(item));
  await p.admin('doctor', { fix: 'leave:opencode' });
  assert.equal(await item(), undefined);
  await p.admin('settings', { app: 'opencode', action: 'connect' });
  await p.admin('settings', { app: 'opencode', action: 'disconnect' });
  await new Promise((r) => setTimeout(r, 300));
  assert.equal(await item(), undefined, 'disconnecting it yourself is fine');
});

test('no provider and no internet are said plainly', async () => {
  const empty = await proxy([], {}, computer().env);
  assert.equal((await empty.admin('doctor')).items[0].fix.open, 'setup');
  const p = await proxy([{ name: 'a', baseUrl: 'http://nowhere.invalid/v1', bearerToken: 'k' }], {}, computer().env);
  const r = await p.admin('doctor');
  assert.equal(r.items[0].id, 'internet');
  assert.ok(!byId(r)['provider:a']);
});

test('apps opened before a change are spotted, and only ones with a window can be restarted', async () => {
  const a = await provider(['m']);
  const pc = computer();
  const list = path.join(pc.home, 'list.json');
  const helper = path.join(pc.home, 'helper.mjs');
  fs.writeFileSync(helper, `import fs from 'node:fs';
const [action, app] = process.argv.slice(2);
const list = JSON.parse(fs.readFileSync(${JSON.stringify(list)}, 'utf8'));
if (action === '--running-apps') console.log(JSON.stringify(list));
else if (app === 'codex') fs.writeFileSync(${JSON.stringify(list)}, JSON.stringify(list.map((p) => ({ ...p, started: Date.now() + 1000 }))));
`);
  const open = (gui) => fs.writeFileSync(list, JSON.stringify([{ app: 'codex', gui, started: Date.now() - 60000 }, { app: 'opencode', gui: true, started: 1 }]));
  open(true);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], {}, { ...pc.env, PLAZ_RUNNING_HELPER: helper });
  assert.deepEqual((await p.admin('running')).open.codex, { gui: true, stale: false, needsRestart: false, canRestart: true }, 'apps that are not connected never need a restart');
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.deepEqual((await p.admin('running')).open.codex, { gui: true, stale: true, needsRestart: true, canRestart: true });
  assert.equal(byId(await p.admin('doctor'))['restart:codex'].fix.open, 'restart');
  const after = (await p.admin('running', { restart: 'codex' })).open.codex;
  assert.deepEqual([after.stale, after.canRestart], [false, true], 'it can be restarted at any time');
  await p.admin('providers', { name: 'second', baseUrl: a.url, bearerToken: 'k2' });
  await p.admin('settings', { app: 'all', action: 'sync' });
  assert.match(fs.readFileSync(pc.codex, 'utf8'), /plaz-second/);
  await new Promise((r) => setTimeout(r, 1100));
  open(true);
  fs.writeFileSync(list, JSON.stringify([{ app: 'codex', gui: true, started: Date.now() }]));
  await p.admin('providers', { name: 'third', baseUrl: a.url, bearerToken: 'k3' });
  await p.admin('settings', { app: 'all', action: 'sync' });
  assert.equal((await p.admin('running')).open.codex.stale, false, 'adding a provider needs no restart');
  await p.admin('settings', { clientKey: 'generate' });
  assert.equal((await p.admin('running')).open.codex.stale, true, 'a new key does');
  assert.equal((await p.admin('running', { restart: 'opencode' })).status, 409);
  assert.equal((await p.admin('running', { restart: '../x' })).status, 400);
  open(false);
  assert.equal((await p.admin('running', { restart: 'codex' })).status, 409);
  assert.equal(byId(await p.admin('doctor'))['restart:codex'].fix, undefined);
});

test('the process list from macOS and Linux is read correctly', () => {
  const now = 1_000_000_000_000;
  const ago = (s) => now - s * 1000;
  const text = '  12 05:10 codex\n  13 1-02:00:03 /Applications/Claude.app/Contents/MacOS/Claude\n  14 01:00:00 /usr/bin/claude\n  15 00:02 bash\nbroken\n';
  assert.deepEqual(readProcessList(text, now), [
    { app: 'codex', gui: false, started: ago(310) },
    { app: 'desktop', gui: true, started: ago(93603) },
    { app: 'claude', gui: false, started: ago(3600) },
  ]);
});

test('a second provider with the same model is suggested as the backup', async () => {
  const a = await provider(['gpt-6.3-astra', 'gpt-6-luna', 'only-a']);
  const b = await provider(['openai/gpt-6.3-astra', 'gpt-6-luna']);
  const c = await provider(['other']);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }, { name: 'b', baseUrl: b.url, bearerToken: 'k' }, { name: 'c', baseUrl: c.url, bearerToken: 'k' }]);
  assert.deepEqual((await p.admin('backup-idea?name=b')).idea, { backup: 'b', main: 'a', count: 1, example: 'gpt-6.3-astra' });
  assert.equal((await p.admin('backup-idea?name=c')).idea, null, 'nothing in common');
  assert.equal((await p.admin('backup-idea?name=a')).idea.backup, 'b', 'also when the new one became active');
  await p.admin('providers', { name: 'b', backup: true });
  assert.equal((await p.admin('backup-idea?name=b')).idea, null, 'already one');
  assert.equal((await p.admin('backup-idea?name=zzz')).idea, null);
});

test('another address on the same site is only used when it answers like an API', async () => {
  const seen = [];
  const finder = (answers) => createAddressFinder({ listModels: async (m) => {
    const url = apiBase(m);
    seen.push([url, m.bearerToken]);
    return answers[url] || { kind: 'other', status: 200 };
  } });
  const list = { kind: 'list', models: ['m'] };
  const find = (answers, baseUrl, options) => finder(answers)({ name: 'x', baseUrl, bearerToken: 'k' }, options).then((r) => r.mode.baseUrl);
  assert.equal(await find({ 'https://api.relay.example/v1': list }, 'https://www.relay.example'), 'https://api.relay.example/v1');
  assert.ok(seen.some(([url, key]) => url === 'https://api.relay.example/v1' && key === ''), 'asked without the key first');
  seen.length = 0;
  await find({}, 'https://relay.example/v1');
  assert.ok(!seen.some(([url, key]) => url.includes('api.relay') && key), 'the key never goes to an address that is not an API');
  seen.length = 0;
  await find({ 'https://api.relay.example/v1': list }, 'https://relay.example/v1', { sameOrigin: true });
  assert.ok(!seen.some(([url]) => url.includes('api.relay')), 'a saved key stays with its own address');
  seen.length = 0;
  assert.equal(await find({ 'https://relay.example/v1': list }, 'http://relay.example/v1'), 'https://relay.example/v1');
  assert.ok(!seen.some(([url]) => url.startsWith('http:')), 'the safe address is tried first');
});

const until = async (check) => {
  for (let i = 0; i < 100; i++) {
    const value = await check();
    if (value) return value;
    await sleep(60);
  }
  assert.fail('waited too long');
};
const setupOf = (p) => fetch(`${p.base}/__chatflowai/health`).then((r) => r.json()).then((j) => j.setup);

test('the status is kept up to date by itself and says plainly how things are', async () => {
  const a = await site('/v1');
  const pc = computer();
  const p = await proxy([{ name: 'a', baseUrl: `${a.origin}/v1`, bearerToken: 'good' }], {}, { ...pc.env, CHATFLOWAI_WATCH_MS: '600000' });
  assert.equal((await setupOf(p)).state, 'checking');
  await p.admin('settings', { app: 'codex', action: 'connect' });
  let s = await until(async () => ((await setupOf(p)).state === 'ok' ? setupOf(p) : null));
  assert.equal(s.title, 'Everything is set up and working');
  assert.equal(s.problems, 0);
  await p.admin('providers', { name: 'a', bearerToken: 'nope' });
  s = await until(async () => ((await setupOf(p)).state === 'bad' ? setupOf(p) : null));
  assert.equal(s.title, '1 problem to fix');
  assert.equal(s.items[0].area, 'provider');
  await p.admin('providers', { name: 'a', bearerToken: 'good' });
  await until(async () => (await setupOf(p)).state === 'ok');
  const empty = await proxy([], {}, computer().env);
  assert.equal((await empty.admin('doctor')).state, 'setup');
});

test('a broken provider can be swapped for a working one, and the rest set up, from the same place', async () => {
  const a = await site('/v1');
  const b = await site('/v1');
  const pc = computer();
  const p = await proxy([{ name: 'a', baseUrl: `${a.origin}/v1`, bearerToken: 'nope' }, { name: 'b', baseUrl: `${b.origin}/v1`, bearerToken: 'good' }], { modelGuard: 'off' }, pc.env);
  const first = await p.admin('doctor');
  const item = first.items.find((i) => i.fix?.run === 'use:b');
  assert.equal(item.fix.label, 'Use b');
  assert.equal(item.also.open, 'key', 'replacing the key is still offered');
  for (const run of first.items.map((i) => i.fix?.run).filter(Boolean)) assert.equal((await p.admin('doctor', { fix: run })).status, 200, run);
  const last = await p.admin('doctor');
  assert.equal(p.config().defaultMode, 'b');
  assert.equal(p.config().modelGuard, 'strict');
  assert.match(fs.readFileSync(pc.codex, 'utf8'), /Plaz Proxy/);
  assert.ok(last.items.every((i) => i.state !== 'bad'));
  assert.equal((await p.admin('doctor', { fix: 'connect:desktop' })).status, 400, 'Claude Desktop is only connected after asking');
  assert.equal((await p.admin('doctor', { fix: 'use:nobody' })).status, 400);
});

test('a new problem is announced once, after a second look', async () => {
  const told = [];
  let items = [];
  const m = createMonitor({ diagnose: async () => ({ items, state: 'x', problems: items.length }), onProblem: (i) => told.push(i.id), confirmMs: 20, everyMs: 40 });
  await m.run();
  items = [{ id: 'key:a', state: 'bad' }, { id: 'internet', state: 'bad' }, { id: 'app', state: 'warn' }];
  await m.run();
  assert.deepEqual(told, []);
  await sleep(200);
  assert.deepEqual(told, ['key:a']);
  items = [];
  await m.run();
  items = [{ id: 'key:a', state: 'bad' }];
  await m.run();
  await sleep(100);
  assert.deepEqual(told, ['key:a', 'key:a'], 'and again if it comes back');
});

test('a check asked for during another one sees what just changed', async () => {
  let value = 1;
  const m = createMonitor({ diagnose: async () => { const v = value; await sleep(40); return { items: [], value: v }; } });
  const first = m.run();
  value = 2;
  const second = await m.run();
  assert.equal((await first).value, 1);
  assert.equal(second.value, 2);
});

test('Claude Code is offered and connected with a provider that only has Chat Completions', async () => {
  const pc = computer();
  fs.mkdirSync(pc.env.CLAUDE_CONFIG_DIR, { recursive: true });
  fs.writeFileSync(path.join(pc.env.CLAUDE_CONFIG_DIR, 'settings.json'), '{}');
  const a = await provider(['m']);
  a.answer = (q, s) => json(s, q.url.endsWith('/messages') ? 404 : 200, { error: { message: 'Invalid URL' } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], {}, pc.env);
  const found = byId(await p.admin('doctor'));
  assert.ok(found['connect:codex'] && found['connect:claude']);
  assert.equal((await p.admin('doctor', { fix: 'connect:claude' })).status, 200);
  assert.equal(JSON.parse(fs.readFileSync(path.join(pc.env.CLAUDE_CONFIG_DIR, 'settings.json'), 'utf8')).env.ANTHROPIC_MODEL, 'm');
  assert.equal(a.hits.filter((h) => h.body.model).length, 0, 'connecting costs nothing');
});
