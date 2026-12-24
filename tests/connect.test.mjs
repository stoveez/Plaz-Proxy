// tests/connect.test.mjs - finding, pasting, syncing, moving and alerts. Run: npm test
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePasted } from '../src/discover.mjs';
import { json, provider, proxy, sleep, tmp } from './helpers.mjs';

const KEY = (n) => `sk-test${n}AbCdEf1234567890`;
const SK = 'sk-';
const read = (f) => fs.readFileSync(f, 'utf8');
const readJson = (f) => JSON.parse(read(f));
const until = async (check) => {
  for (let i = 0; i < 80; i++) {
    try { if (check()) return; } catch {}
    await sleep(50);
  }
  assert.ok(check());
};

function computer() {
  const home = fs.mkdtempSync(path.join(tmp, 'home-'));
  const at = (...p) => path.join(home, ...p);
  const write = (file, value) => {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, typeof value === 'string' ? value : JSON.stringify(value, null, 2) + '\n');
  };
  const env = { HOME: home, USERPROFILE: home, CODEX_HOME: at('.codex'), CLAUDE_CONFIG_DIR: at('.claude'), XDG_CONFIG_HOME: at('.config'), XDG_DATA_HOME: at('.data'), DSH_HOME: at('.dsh'), PATH: at('bin'), PLAZ_ALERTS_TO_FILE: '1' };
  for (const k of Object.keys(process.env)) if (/_API_KEY$|_BASE_URL$|_AUTH_TOKEN$/.test(k)) env[k] = '';
  return { home, at, write, env, files: { codex: at('.codex', 'config.toml'), open: at('.config', 'opencode', 'opencode.json'), claude: at('.claude', 'settings.json'), meta: at('.config', 'Claude-3p', 'configLibrary', '_meta.json'), desktop: at('.config', 'Claude', 'claude_desktop_config.json'), dsh: at('.dsh', 'cordis.patch.yml') } };
}

test('providers saved in other apps are found, masked and imported once', async () => {
  const a = await provider(['m']);
  const pc = computer();
  pc.write(pc.files.codex, `model = "m"\nmodel_provider = "relay"\n\n[model_providers.relay]\nname = "My Relay"\nbase_url = "${a.url}"\nexperimental_bearer_token = "${KEY(1)}"\n`);
  pc.write(pc.at('.codex', 'auth.json'), { OPENAI_API_KEY: null, tokens: { access_token: 'secret-login' } });
  pc.write(pc.files.open, { provider: { relay: { name: 'Relay', options: { baseURL: `${a.url}/`, apiKey: KEY(2) } } } });
  pc.write(pc.at('.data', 'opencode', 'auth.json'), { openrouter: { type: 'api', key: `${SK}or-v1-0123456789abcdef` }, anthropic: { type: 'oauth', access: 'nope' } });
  pc.write(pc.at('ExoProxy', 'proxy_config.json'), { providers: { x: { name: 'Exo One', base_url: 'https://exo.example.net/v1', keys: ['REPLACE_WITH_YOUR_API_KEY', KEY(3)] } } });
  const p = await proxy([], {}, pc.env);
  const { found } = await p.admin('discover');
  assert.doesNotMatch(JSON.stringify(found), /AbCdEf|secret-login|0123456789abcdef/);
  assert.deepEqual(found.map((f) => [f.name, f.keys.length, f.sources]), [['My-Relay', 2, ['Codex', 'OpenCode']], ['OpenRouter', 1, ['OpenCode']], ['Exo-One', 1, ['Exo Switch']]]);
  const done = await p.admin('discover', { ids: [found[0].id, found[2].id] });
  assert.deepEqual(done.added, ['My-Relay', 'Exo-One']);
  const [saved] = p.config().modes;
  assert.deepEqual([saved.bearerToken, ...saved.extraKeys], [KEY(1), KEY(2)]);
  assert.deepEqual((await p.admin('discover')).found.map((f) => f.name), ['OpenRouter'], 'imported ones are not offered again');
});

test('a pasted provider message gives the address and every key', () => {
  const r = parsePasted(`Thanks!\nBase URL: https://api.fast.example.net/v1/chat/completions\n1. ${SK}aaaa1111bbbb2222cccc\n2. ${SK}dddd3333eeee4444ffff\nDocs https://docs.fast.net/v1\nhttps://discord.gg/abc`);
  assert.equal(r.baseUrl, 'https://api.fast.example.net/v1');
  assert.equal(r.keys.length, 2);
  assert.deepEqual(parsePasted('api.quux.ai/v1 token 3fa85f64-5717-4562-b3fc-2c963f66afa6').keys, ['3fa85f64-5717-4562-b3fc-2c963f66afa6']);
  assert.deepEqual(parsePasted('Base URL: https://api.x.com/v1 key: YOUR_API_KEY_HERE_123').keys, []);
  assert.equal(parsePasted(`${SK}or-v1-0123456789abcdef`).baseUrl, 'https://openrouter.ai/api/v1');
  assert.equal(parsePasted('hello').baseUrl, '');
});

test('connect all links installed apps, and changes in Plaz follow by themselves', async () => {
  const a = await provider(['m', 'claude-sonnet-5-6', 'gpt-6-luna']);
  const b = await provider(['n']);
  const pc = computer();
  const originals = {
    codex: 'model_provider = "mine"\n\n[model_providers.mine]\nname = "Mine"\nbase_url = "https://mine.example/v1"\n',
    open: { $schema: 'https://opencode.ai/config.json', provider: { mine: { name: 'Mine', options: { apiKey: KEY(1) } } } },
    claude: { theme: 'dark' },
    meta: { appliedId: 'other', entries: [{ id: 'other', name: 'Work' }] },
    desktop: { mcpServers: { x: { command: 'y' } } },
  };
  for (const [k, v] of Object.entries(originals)) pc.write(pc.files[k], v);
  const before = Object.fromEntries(Object.keys(originals).map((k) => [k, read(pc.files[k])]));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: KEY(1) }], {}, pc.env);
  const all = await p.admin('settings', { app: 'all', action: 'connect' });
  assert.deepEqual(all.results.map((r) => [r.app, r.state]), [['codex', 'connected'], ['opencode', 'connected'], ['claude', 'connected'], ['desktop', 'connected'], ['gemini', 'missing'], ['harness', 'missing']]);
  assert.match(read(pc.files.codex), /model_provider = "plaz"/);
  assert.deepEqual(Object.keys(readJson(pc.files.open).provider), ['mine', 'plaz']);
  assert.deepEqual(Object.keys(readJson(pc.files.open).provider.plaz.models), ['m', 'claude-sonnet-5-6'], 'blocked models are not offered');
  const { appliedId, entries } = readJson(pc.files.meta);
  const profile = () => readJson(path.join(path.dirname(pc.files.meta), `${appliedId}.json`));
  assert.deepEqual(entries.map((e) => e.name), ['Work', 'Plaz Proxy']);
  assert.deepEqual(profile().inferenceModels, [{ name: 'claude-sonnet-5-6' }]);
  assert.equal(profile().inferenceGatewayBaseUrl, `${p.base}/a/desktop`);
  assert.deepEqual(readJson(pc.files.desktop), { ...originals.desktop, deploymentMode: '3p' });
  assert.doesNotMatch(JSON.stringify(profile()) + read(pc.files.codex), new RegExp(KEY(1)), 'apps get the local key, not the provider key');

  await p.admin('providers', { name: 'b.two', baseUrl: b.url, bearerToken: KEY(2) });
  await until(() => readJson(pc.files.open).provider['plaz-b.two']?.models.n);
  assert.match(read(pc.files.codex), /\[model_providers\."plaz-b\.two"\]\nname = "Plaz Proxy \(b\.two\)"/);
  const keys = await p.admin('keys');
  const swap = await p.admin('providers', { name: 'a', replaceKey: { id: keys.providers[0].keys[0].id, key: KEY(9) } });
  assert.deepEqual(swap.keySyncedTo, ['opencode']);
  assert.equal(readJson(pc.files.open).provider.mine.options.apiKey, KEY(9), 'the same key saved in the app is replaced too');

  await fetch(`${p.base}/__chatflowai/providers/b.two`, { method: 'DELETE' });
  await until(() => !readJson(pc.files.open).provider['plaz-b.two'] && !read(pc.files.codex).includes('b.two'));
  const made = await p.admin('settings', { clientKey: 'generate' });
  assert.equal(profile().inferenceGatewayApiKey, made.clientKey);
  assert.match(read(pc.files.codex), new RegExp(made.clientKey));

  await p.admin('settings', { syncApps: false });
  await p.admin('providers', { name: 'c', baseUrl: b.url, bearerToken: KEY(3) });
  await sleep(500);
  assert.equal(readJson(pc.files.open).provider['plaz-c'], undefined, 'sync can be switched off');

  for (const app of ['codex', 'opencode', 'claude', 'desktop']) assert.equal((await p.admin('settings', { app, action: 'disconnect' })).status, 200);
  for (const k of ['codex', 'claude', 'meta', 'desktop']) assert.equal(read(pc.files[k]).trim(), before[k].trim(), `${k} is put back`);
  assert.deepEqual(Object.keys(readJson(pc.files.open).provider), ['mine']);
  assert.equal(fs.readdirSync(path.dirname(pc.files.meta)).filter((f) => f === `${appliedId}.json`).length, 0);
});

test('apps a provider cannot serve are skipped with the reason', async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => json(s, q.url.endsWith('/messages') ? 404 : 200, { error: { message: 'Invalid URL' } });
  const pc = computer();
  pc.write(pc.files.claude, {});
  pc.write(pc.files.desktop, {});
  fs.mkdirSync(pc.at('.dsh'));
  fs.mkdirSync(pc.at('.antigravity'));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: KEY(1) }], {}, pc.env);
  const { results, apps } = await p.admin('settings', { app: 'all', action: 'connect' });
  const why = Object.fromEntries(results.map((r) => [r.app, r.message || r.state]));
  assert.equal(why.claude, 'connected');
  assert.match(why.desktop, /only accepts Claude models/);
  assert.match(why.harness, /could not tell which/);
  assert.equal(why.codex, 'missing');
  assert.equal(apps.antigravity.installed, true);
  assert.match(apps.antigravity.unsupported, /Google/);
  assert.equal(readJson(pc.files.claude).env.ANTHROPIC_MODEL, 'm', 'Claude Code gets a model the provider has');
  assert.equal(fs.existsSync(pc.files.meta), false);
});

test('DeepSeek Harness gets its own block and other entries are kept', async () => {
  const a = await provider(['m', 'n']);
  const pc = computer();
  const own = "- update:\n    id: x\n    config: { a: 1 }\n";
  pc.write(pc.files.dsh, own);
  pc.write(pc.at('.dsh', '.env'), 'OTHER=1\n');
  const pkg = pc.at('.npm', '_npx', 'abc', 'node_modules', '@deepseek-ai', 'dsh', 'package.json');
  pc.write(pkg, { version: '0.2.1-rc.5' });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: KEY(1) }], {}, pc.env);
  assert.match((await p.admin('settings', { app: 'harness', action: 'connect' })).error, /too old/);
  assert.equal(read(pc.files.dsh), own);
  pc.write(pkg, { version: '0.3.0-rc.4' });
  assert.equal((await p.admin('settings', { app: 'harness', action: 'connect' })).status, 200);
  assert.ok(read(pc.files.dsh).startsWith(own));
  assert.match(read(pc.files.dsh), /provider: "plaz"[\s\S]*baseURL: "http:\/\/127[^"]+\/v1"[\s\S]*- id: "n"/);
  assert.equal(read(pc.at('.dsh', '.env')), 'OTHER=1\nPLAZ_PROXY_KEY=local-plaz\n');
  await p.admin('settings', { app: 'harness', action: 'disconnect' });
  assert.equal(read(pc.files.dsh), own);
  assert.equal(read(pc.at('.dsh', '.env')), 'OTHER=1\n');
});

test('a setup file moves everything with a password, and merges', async () => {
  const pc = computer();
  const from = await proxy([{ name: 'a', baseUrl: 'https://one.example/v1', bearerToken: KEY(1), extraKeys: [KEY(2)], backup: true }, { name: 'b', baseUrl: 'https://two.example/v1', bearerToken: KEY(3) }], { defaultMode: 'b', blockedModels: ['bad*'], clientKey: 'plaz-secretclientkey', prices: { m: { input: 1, output: 2 } } }, pc.env);
  const auth = { method: 'POST', headers: { 'content-type': 'application/json' } };
  const call = async (p, body) => (await fetch(`${p.base}/__chatflowai/transfer`, { ...auth, body: JSON.stringify(body) })).json();
  assert.match((await call(from, { action: 'export', password: 'short' })).error, /at least 8/);
  const { file } = await call(from, { action: 'export', password: 'correct horse' });
  assert.doesNotMatch(file, /example|sk-test|secretclientkey/);
  const to = await proxy([], {}, computer().env);
  assert.match((await call(to, { action: 'import', password: 'wrong horse', file })).error, /Wrong password/);
  assert.deepEqual((await call(to, { action: 'import', password: 'correct horse', file })).added, ['a', 'b']);
  const saved = to.config();
  assert.equal(saved.defaultMode, 'b');
  assert.ok(saved.blockedModels.includes('bad*'));
  assert.equal(saved.clientKey, undefined, 'each computer keeps its own client key');
  assert.deepEqual([saved.modes[0].extraKeys, saved.modes[0].backup, saved.prices.m.output], [[KEY(2)], true, 2]);
  const other = await proxy([{ name: 'A', baseUrl: 'https://else.example/v1', bearerToken: KEY(5) }, { name: 'z', baseUrl: 'https://one.example/v1', bearerToken: KEY(6) }], {}, computer().env);
  const merged = await call(other, { action: 'import', password: 'correct horse', file });
  assert.deepEqual([merged.added, merged.updated, other.config().defaultMode], [['b'], ['z'], 'A']);
  assert.equal(other.config().modes[1].extraKeys.length, 2);
});

test('alerts are written once for the events that matter, never with a full key', async () => {
  const a = await provider(['m']);
  const b = await provider(['m']);
  a.answer = (q, s) => json(s, 402, { error: { code: 'insufficient_quota', message: 'no credit' } });
  b.answer = (q, s) => json(s, 200, { model: 'gpt-6-luna', choices: [] });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: KEY(1) }, { name: 'b', baseUrl: b.url, bearerToken: KEY(2), backup: true }], {}, computer().env);
  for (let i = 0; i < 2; i++) await p.send({ model: 'm' });
  const file = p.config().logFile.replace(/\.log$/, '-alerts.jsonl');
  const lines = read(file).trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(lines.map((l) => l.title), ['API key out of credit', 'Backup provider in use', 'Wrong model blocked']);
  assert.doesNotMatch(read(file) + read(p.config().logFile), /AbCdEf/);
  await p.admin('settings', { alerts: false });
  assert.equal((await p.admin('settings', { testAlert: true })).alerts, false);
  assert.match(read(file), /Notifications are working/);
});

test('themes are checked before they are saved', async () => {
  const p = await proxy([], {}, computer().env);
  const custom = { colors: ['#FF0000', '#00ff00', '#0000ff'], accent: '#ffffff', depth: 400 };
  assert.equal((await p.admin('settings', { appearance: { theme: 'custom', finish: 'steel', custom } })).status, 200);
  assert.deepEqual(p.config().appearance, { theme: 'custom', finish: 'steel', custom: { colors: ['#ff0000', '#00ff00', '#0000ff'], accent: '#ffffff', depth: 100 } });
  assert.equal((await p.admin('settings', { appearance: { theme: 'x;}body{' } })).status, 400);
});
