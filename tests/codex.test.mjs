// codex.test.mjs - tests/codex.test.mjs - checks that Codex gets every provider's models under the right names
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { json, provider, proxy, sleep, tmp } from './helpers.mjs';
import { createCodexModels, sizeLimitFor, splitProvider } from '../src/codexmodels.mjs';
import { isUnreadableThinking, thinkingIds, withoutThinking } from '../src/turns.mjs';

const mode = (name, p, more = {}) => ({ name, baseUrl: p.url, bearerToken: `key-${name}-1234567890`, ...more });
const catalog = async (p, route = '/a/codex/v1/models', version = '0.180.0') => {
  const r = await fetch(`${p.base}${route}?client_version=${version}`);
  return { etag: r.headers.get('etag'), status: r.status, ...(await r.json()) };
};
const shown = (list) => Object.fromEntries(list.models.map((m) => [m.slug, m.display_name]));
const ask = (model, more = {}) => ({ model, input: [{ type: 'message', role: 'user', content: 'hi' }], ...more });
const NEEDED = ['slug', 'display_name', 'supported_reasoning_levels', 'shell_type', 'visibility', 'supported_in_api', 'priority', 'support_verbosity', 'truncation_policy', 'base_instructions', 'experimental_supported_tools'];
let homes = 0;
function computer(files = {}) {
  const home = path.join(tmp, `codex-pc${homes++}`);
  for (const [name, text] of Object.entries({ 'config.toml': 'model = "gpt-6-sol"\n', ...files })) {
    fs.mkdirSync(path.dirname(path.join(home, '.codex', name)), { recursive: true });
    fs.writeFileSync(path.join(home, '.codex', name), text);
  }
  return { env: { HOME: home, USERPROFILE: home, CODEX_HOME: '', XDG_CONFIG_HOME: '', XDG_DATA_HOME: '' }, toml: () => fs.readFileSync(path.join(home, '.codex', 'config.toml'), 'utf8'), file: path.join(home, '.codex', 'config.toml') };
}

test('Codex sees every provider, with the names used in Plaz', async () => {
  const a = await provider(['gpt-6-sol', 'gpt-6.3-astra', 'gpt-6-luna', 'text-embedding-3-large']);
  const b = await provider(['gpt-6.3-astra', { id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', context_length: 180000 }, 'odd-model']);
  const p = await proxy([mode('One', a, { blockedModels: ['gpt-6-luna'] }), mode('Two Go', b, { modelNames: { 'odd-model': 'My Odd One' } })]);
  const list = await catalog(p);
  assert.deepEqual(shown(list), {
    'gpt-6.3-astra': 'GPT-6.3-Astra',
    'gpt-6-sol': 'GPT-6-Sol',
    'gpt-6.3-astra@One': 'GPT-6.3-Astra (One)',
    'gpt-6-sol@One': 'GPT-6-Sol (One)',
    'gpt-6.3-astra@Two Go': 'GPT-6.3-Astra (Two Go)',
    'claude-opus-5-6@Two Go': 'Claude Opus 5.6 (Two Go)',
    'odd-model@Two Go': 'My Odd One (Two Go)',
  });
  for (const m of list.models) for (const field of NEEDED) assert.ok(m[field] !== undefined && m[field] !== null, `${m.slug} has ${field}`);
  assert.deepEqual(list.models.map((m) => m.priority), list.models.map((_, i) => i + 1));
  assert.equal(list.models.find((m) => m.slug === 'claude-opus-5-6@Two Go').context_window, 180000);
  assert.doesNotMatch(JSON.stringify(list), /key-One|key-Two|127\.0\.0\.1/);
  const alone = await catalog(p, '/m/Two%20Go/v1/models');
  assert.deepEqual(Object.keys(shown(alone)), ['gpt-6.3-astra', 'claude-opus-5-6', 'odd-model'], 'a profile for one provider lists only that one');
  const plain = await (await fetch(`${p.base}/a/codex/v1/models`)).json();
  assert.equal(plain.models, undefined, 'other programs still get the usual list');
});

test('picking a model of another provider sends it there, without a stand-in', async () => {
  const a = await provider(['gpt-6-sol']);
  const b = await provider(['gpt-6-sol', 'gpt-6-luna']);
  const p = await proxy([mode('One', a, { backup: true }), mode('Two Go', b, { blockedModels: ['gpt-6-luna'], modelNames: { 'gpt-6-sol': 'Big' } })]);
  await catalog(p);
  const r = await p.send(ask('gpt-6-sol@Two Go'), '/a/codex/v1/responses');
  assert.equal(r.status, 200);
  assert.deepEqual([a.hits.length, b.hits.length, b.hits[0].body.model, b.hits[0].key], [0, 1, 'gpt-6-sol', 'key-Two Go-1234567890']);
  const last = await p.last();
  assert.deepEqual([last.mode, last.model], ['Two Go', 'gpt-6-sol']);
  await p.send(ask('Big@Two Go'), '/a/codex/v1/responses');
  assert.equal(b.hits[1].body.model, 'gpt-6-sol');
  await p.send({ model: 'gpt-6-sol@Two Go', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal(b.hits[2].body.model, 'gpt-6-sol', 'other apps can use it too');
  const blocked = await p.send(ask('gpt-6-luna@Two Go'), '/a/codex/v1/responses');
  assert.equal(blocked.status, 400);
  assert.match(await blocked.text(), /blocked/i);
  const gone = await p.send(ask('gpt-6-sol@Old'), '/a/codex/v1/responses');
  assert.equal(gone.status, 400);
  assert.match(await gone.text(), /no provider called/);
  b.answer = (q, s) => json(s, 401, { error: { message: 'bad key', type: 'invalid_request_error' } });
  assert.equal((await p.send(ask('gpt-6-sol@Two Go'), '/a/codex/v1/responses')).status, 401);
  assert.equal(a.hits.length, 0, 'the backup provider stays out of it');
});

test('a model name that really contains @ is left alone', async () => {
  const a = await provider(['claude-x@20250929', 'thing@Two']);
  const b = await provider(['thing']);
  const p = await proxy([mode('One', a), mode('Two', b)]);
  await catalog(p);
  for (const model of ['claude-x@20250929', 'thing@Two']) {
    await p.send(ask(model), '/a/codex/v1/responses');
    assert.equal(a.hits.at(-1).body.model, model);
  }
  assert.equal(b.hits.length, 0);
});

test('changes reach an open Codex with the next answer', async () => {
  const a = await provider(['gpt-6-sol', 'odd']);
  const p = await proxy([mode('One', a)]);
  const { etag } = await catalog(p);
  const tag = async () => (await p.send(ask('gpt-6-sol'), '/a/codex/v1/responses')).headers.get('x-models-etag');
  assert.equal(await tag(), etag);
  await p.admin('providers', { name: 'One', modelNames: { odd: 'Even' } });
  const after = await tag();
  assert.notEqual(after, etag);
  const next = await catalog(p);
  assert.equal(next.etag, after);
  assert.equal(shown(next).odd, 'Even');
});

test('a provider without a list never leaves Codex with an empty one', async () => {
  const a = await provider([]);
  const p = await proxy([mode('One', a, { blockedModels: ['gpt-6-luna'] })]);
  const slugs = Object.keys(shown(await catalog(p)));
  assert.ok(slugs.includes('gpt-6.3-astra') && !slugs.includes('gpt-6-luna') && !slugs.includes('codex-auto-review'));
  const q = await proxy([mode('One', a, { model: 'gpt-6-sol' })]);
  assert.deepEqual(Object.keys(shown(await catalog(q))), ['gpt-6-sol']);
});

test('a long list is shared fairly between providers', () => {
  const modes = ['A', 'B', 'C'].map((name) => ({ name }));
  const lists = { A: 200, B: 200, C: 3 };
  const made = createCodexModels({ providers: () => modes, active: () => modes[0], usableModels: (m, ids) => ids, listOf: (m) => Array.from({ length: lists[m.name] }, (_, i) => ({ id: `x-${i}` })), labelFor: (m, id) => id, sizeOf: () => null, levelsOf: () => null, isBlocked: () => false }).list(null, '0.180.0').body.models;
  assert.equal(made.length, 100);
  const count = (end) => made.filter((m) => m.slug.endsWith(end)).length;
  assert.deepEqual([made.filter((m) => !m.slug.includes('@')).length, count('@A'), count('@B'), count('@C')], [33, 32, 32, 3]);
  assert.deepEqual(splitProvider('m@x@Big One', ['One', 'Big One']), { model: 'm@x', provider: 'Big One' });
  assert.equal(splitProvider('@One', ['One']), null);
});

test('connecting tells Codex where the list is, and disconnecting cleans up', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer();
  const p = await proxy([mode('One', a), mode('Two', a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  const text = pc.toml();
  assert.match(text, new RegExp(`model_catalog_url = "${p.base}/a/codex/v1/models"`));
  assert.match(text, new RegExp(`model_catalog_url = "${p.base}/m/Two/v1/models"`));
  assert.match(text, /requires_openai_auth = false/);
  assert.match((await p.admin('settings')).apps.codex.tip, /sign in/i);
  fs.writeFileSync(pc.file, text.replace('model = "gpt-6-sol"', 'model = "gpt-6-sol@Two"'));
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.match(pc.toml(), /model = "gpt-6-sol@Two"/);
  await p.admin('settings', { app: 'codex', action: 'disconnect' });
  assert.equal(pc.toml().trim(), 'model = "gpt-6-sol"');
});

test('a ChatGPT login is kept in Codex and never leaves for a provider', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer({ 'auth.json': JSON.stringify({ tokens: { access_token: 'login-secret', refresh_token: 'refresh-secret' } }) });
  const p = await proxy([mode('One', a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.match(pc.toml(), /requires_openai_auth = true/);
  assert.doesNotMatch(pc.toml(), /login-secret|refresh-secret/);
  assert.equal((await p.admin('settings')).apps.codex.tip, undefined);
  await fetch(`${p.base}/a/codex/v1/responses`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer login-secret', 'chatgpt-account-id': 'acc-secret' }, body: JSON.stringify(ask('gpt-6-sol')) });
  assert.equal(a.hits.length, 1);
  assert.doesNotMatch(JSON.stringify(a.hits), /login-secret|acc-secret/);
});

test('Codex 0.160 keeps its own list, because it cannot load another one', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer({ 'sessions/2026/10/01/rollout-1.jsonl': '{"type":"session_meta","payload":{"cli_version":"0.160.1"}}\n' });
  const p = await proxy([mode('One', a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.doesNotMatch(pc.toml(), /model_catalog_url/);
});

test('thinking another provider encrypted is left out once and remembered', async () => {
  const a = await provider(['gpt-6-sol']);
  a.answer = (q, s, body) => (body.input.some((i) => i.encrypted_content === 'theirs') ? json(s, 400, { error: { message: 'The encrypted content thei... could not be verified. Reason: Encrypted content organization_id did not match the target organization.', type: 'invalid_request_error', code: 'invalid_encrypted_content' } }) : json(s, 200, { id: 'r', model: body.model, status: 'completed', output: [] }));
  const p = await proxy([mode('One', a)]);
  const input = [{ type: 'message', role: 'user', content: 'hi' }, { type: 'reasoning', id: 'rs_1', summary: [], encrypted_content: 'theirs' }, { type: 'function_call', id: 'fc_1', call_id: 'c', name: 'x', arguments: '{}' }, { type: 'function_call_output', call_id: 'c', output: 'ok' }];
  for (let i = 0; i < 2; i++) assert.equal((await p.send({ model: 'gpt-6-sol', input }, '/a/codex/v1/responses')).status, 200);
  assert.equal(a.hits.length, 3, 'only the first message needed a second try');
  assert.deepEqual(a.hits[2].body.input, [input[0], { type: 'function_call', call_id: 'c', name: 'x', arguments: '{}' }, input[3]]);
  await p.send({ model: 'gpt-6-sol', input: [...input, { type: 'reasoning', id: 'rs_2', summary: [], encrypted_content: 'ours' }] }, '/a/codex/v1/responses');
  assert.equal(a.hits[3].body.input.at(-1).encrypted_content, 'ours', 'its own thinking stays');
  assert.equal(isUnreadableThinking('Invalid value: reasoning.effort'), false);
  assert.equal(withoutThinking({ input }, new Set()), null);
  assert.equal(thinkingIds({ input }).length, 1);
});

test('odd sizes from a provider never spoil the list', async () => {
  const a = await provider([{ id: 'half', context_length: 131072.5 }, { id: 'text', context_length: '65536' }, { id: 'claude-opus-5-6', context_window: 'lots' }, { id: 'gpt-6-sol', max_input_tokens: 100000.9 }]);
  const p = await proxy([mode('One', a)]);
  const sizes = Object.fromEntries((await catalog(p)).models.map((m) => [m.slug, m.context_window]));
  assert.deepEqual(sizes, { 'gpt-6-sol': 100000, half: 131072, text: 65536, 'claude-opus-5-6': 200000 });
});

test('older Codex gets a list small enough to accept, with every provider in it', async () => {
  const a = await provider(['gpt-6.3-astra', 'gpt-6.2-sol', 'gpt-6-sol', 'gpt-6-astra', 'gpt-5.5', ...Array.from({ length: 30 }, (_, i) => `other-${i}`)]);
  const p = await proxy([mode('One', a), mode('Two', a), mode('Three', a)]);
  const now = await catalog(p);
  const old = await catalog(p, undefined, '0.165.0');
  assert.equal(now.models.length, 100);
  assert.ok(Buffer.byteLength(JSON.stringify(old)) < 1_000_000);
  assert.ok(old.models.length >= 40, `${old.models.length} models`);
  for (const end of ['@One', '@Two', '@Three']) assert.ok(old.models.some((m) => m.slug.endsWith(end)), end);
  for (const m of old.models) for (const field of NEEDED) assert.ok(m[field] != null, `${m.slug} has ${field}`);
  assert.equal(old.etag, now.etag, 'so an answer does not make it load the list again and again');
  assert.deepEqual([sizeLimitFor('0.166.0'), sizeLimitFor('0.181.0-alpha.16'), sizeLimitFor('1.2.0')], [Infinity, Infinity, Infinity]);
  assert.ok(sizeLimitFor('') < 1_000_000);
});

test('Plaz notices a Codex login by itself and shows when the list was loaded', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer();
  const p = await proxy([mode('One', a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.equal((await p.admin('settings')).apps.codex.list.count, 0);
  await catalog(p);
  const { list } = (await p.admin('settings')).apps.codex;
  assert.deepEqual([list.count, list.version], [1, '0.180.0']);
  fs.writeFileSync(path.join(path.dirname(pc.file), 'auth.json'), JSON.stringify({ tokens: { access_token: 'x', refresh_token: 'y' } }));
  for (let i = 0; i < 80 && !/requires_openai_auth = true/.test(pc.toml()); i++) await sleep(100);
  assert.match(pc.toml(), /requires_openai_auth = true/);
});

test('Codex can go back to its own list', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer();
  const p = await proxy([mode('One', a), mode('Two', a)], { syncApps: false }, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  fs.writeFileSync(pc.file, pc.toml().replace('model = "gpt-6-sol"', 'model = "gpt-6-sol@Two"'));
  assert.equal((await p.admin('settings', { codexModels: false })).codexModels, false);
  assert.doesNotMatch(pc.toml(), /model_catalog_url/);
  assert.match(pc.toml(), /model = "gpt-6-sol"/);
  assert.equal((await p.admin('settings')).apps.codex.list, undefined);
  await p.admin('settings', { codexModels: true });
  assert.match(pc.toml(), /model_catalog_url/);
});
