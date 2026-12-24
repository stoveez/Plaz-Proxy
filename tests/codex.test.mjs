// codex.test.mjs - tests/codex.test.mjs - checks that Codex gets every provider's models under the right names
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { json, provider, proxy, sleep, tmp } from './helpers.mjs';
import { createCodexModels, splitProvider } from '../src/codexmodels.mjs';
import { isUnreadableThinking, thinkingIds, withoutThinking } from '../src/turns.mjs';

const mode = (name, p, more = {}) => ({ name, baseUrl: p.url, bearerToken: `key-${name}-1234567890`, ...more });
const shown = (list) => Object.fromEntries(list.models.filter((m) => m.visibility === 'list').map((m) => [m.slug, m.display_name]));
const ask = (model, more = {}) => ({ model, input: [{ type: 'message', role: 'user', content: 'hi' }], ...more });
const NEEDED = ['slug', 'display_name', 'supported_reasoning_levels', 'shell_type', 'visibility', 'supported_in_api', 'priority', 'support_verbosity', 'truncation_policy', 'base_instructions', 'experimental_supported_tools'];
let homes = 0;
function computer(files = {}) {
  const home = path.join(tmp, `codex-pc${homes++}`);
  for (const [name, text] of Object.entries({ 'config.toml': 'model = "gpt-6-sol"\n', ...files })) {
    fs.mkdirSync(path.dirname(path.join(home, '.codex', name)), { recursive: true });
    fs.writeFileSync(path.join(home, '.codex', name), text);
  }
  return { env: { HOME: home, USERPROFILE: home, CODEX_HOME: '', XDG_CONFIG_HOME: '', XDG_DATA_HOME: '' }, toml: () => fs.readFileSync(path.join(home, '.codex', 'config.toml'), 'utf8'), catalog: path.join(home, '.codex', 'plaz-models.json'), list: () => JSON.parse(fs.readFileSync(path.join(home, '.codex', 'plaz-models.json'), 'utf8')), file: path.join(home, '.codex', 'config.toml') };
}

async function connected(modes, config = {}, files = {}) {
  const pc = computer(files);
  const p = await proxy(modes, config, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  return { p, pc };
}
async function until(check) {
  for (let i = 0; i < 90 && !check(); i++) await sleep(100);
  assert.ok(check(), String(check));
}

test('Codex sees every provider, with the names used in Plaz', async () => {
  const a = await provider(['gpt-6-sol', 'gpt-6.3-astra', 'gpt-6-luna', 'text-embedding-3-large']);
  const b = await provider(['gpt-6.3-astra', { id: 'claude-opus-5-6', display_name: 'Claude Opus 5.6', context_length: 180000 }, 'odd-model']);
  const { pc } = await connected([mode('One', a, { blockedModels: ['gpt-6-luna'] }), mode('Two Go', b, { modelNames: { 'odd-model': 'My Odd One' } })]);
  const list = pc.list();
  assert.deepEqual(shown(list), {
    'gpt-6.3-astra@One': 'GPT-6.3-Astra (One)',
    'gpt-6-sol@One': 'GPT-6-Sol (One)',
    'gpt-6.3-astra@Two Go': 'GPT-6.3-Astra (Two Go)',
    'claude-opus-5-6@Two Go': 'Claude Opus 5.6 (Two Go)',
    'odd-model@Two Go': 'My Odd One (Two Go)',
  });
  for (const m of list.models) for (const field of NEEDED) assert.ok(m[field] !== undefined && m[field] !== null, `${m.slug} has ${field}`);
  assert.deepEqual(list.models.map((m) => m.priority), list.models.map((_, i) => i + 1));
  assert.deepEqual(list.models.filter((m) => m.visibility === 'hide').map((m) => m.slug), ['gpt-6.3-astra', 'gpt-6-sol'], 'older chats still find their model');
  assert.equal(list.models.find((m) => m.slug === 'claude-opus-5-6@Two Go').context_window, 180000);
  assert.doesNotMatch(JSON.stringify(list), /key-One|key-Two|127\.0\.0\.1/);
});

test('picking a model of another provider sends it there, without a stand-in', async () => {
  const a = await provider(['gpt-6-sol']);
  const b = await provider(['gpt-6-sol', 'gpt-6-luna']);
  const { p } = await connected([mode('One', a, { backup: true }), mode('Two Go', b, { blockedModels: ['gpt-6-luna'], modelNames: { 'gpt-6-sol': 'Big' } })]);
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
  const { p } = await connected([mode('One', a), mode('Two', b)]);
  for (const model of ['claude-x@20250929', 'thing@Two']) {
    await p.send(ask(model), '/a/codex/v1/responses');
    assert.equal(a.hits.at(-1).body.model, model);
  }
  assert.equal(b.hits.length, 0);
});

test('the list follows changes in Plaz by itself', async () => {
  const a = await provider(['gpt-6-sol', 'odd']);
  const { p, pc } = await connected([mode('One', a)]);
  assert.equal(shown(pc.list()).odd, 'odd');
  await p.admin('providers', { name: 'One', modelNames: { odd: 'Even' } });
  await until(() => shown(pc.list()).odd === 'Even');
  await p.admin('settings', { blockedModels: ['odd'] });
  await until(() => !('odd' in shown(pc.list())));
  const { list } = (await p.admin('settings')).apps.codex;
  assert.equal(list.count, 1);
  assert.ok(Date.now() - Date.parse(list.at) < 60_000);
});

test('a provider without a list never leaves Codex with an empty one', async () => {
  const a = await provider([]);
  const one = await connected([mode('One', a, { blockedModels: ['gpt-6-luna'] })]);
  const slugs = Object.keys(shown(one.pc.list()));
  assert.ok(slugs.includes('gpt-6.3-astra') && !slugs.includes('gpt-6-luna') && !slugs.includes('codex-auto-review'));
  const two = await connected([mode('One', a, { model: 'gpt-6-sol' })]);
  assert.deepEqual(Object.keys(shown(two.pc.list())), ['gpt-6-sol']);
});

test('a long list is shared fairly between providers', () => {
  const modes = ['A', 'B', 'C'].map((name) => ({ name }));
  const lists = { A: 200, B: 200, C: 3 };
  const made = createCodexModels({ providers: () => modes, active: () => modes[0], usableModels: (m, ids) => ids, listOf: (m) => Array.from({ length: lists[m.name] }, (_, i) => ({ id: `x-${i}` })), labelFor: (m, id) => id, sizeOf: () => null, levelsOf: () => null, isBlocked: () => false }).list().models;
  const menu = made.filter((m) => m.visibility === 'list');
  assert.equal(menu.length, 100);
  assert.deepEqual(made.slice(0, 100), menu, 'hidden ones come last');
  const count = (end) => menu.filter((m) => m.slug.endsWith(end)).length;
  assert.deepEqual([menu.filter((m) => !m.slug.includes('@')).length, count('@A'), count('@B'), count('@C')], [0, 49, 48, 3]);
  assert.deepEqual(splitProvider('m@x@Big One', ['One', 'Big One']), { model: 'm@x', provider: 'Big One' });
  assert.equal(splitProvider('@One', ['One']), null);
});

test('connecting hands Codex the list as a file, and disconnecting cleans up', async () => {
  const a = await provider(['gpt-6-sol']);
  const { p, pc } = await connected([mode('One', a), mode('Two', a)]);
  const text = pc.toml();
  const top = text.slice(0, text.indexOf('['));
  assert.ok(top.includes(`model_catalog_json = ${JSON.stringify(pc.catalog)}`), 'the app only trusts a list in a file, named above all sections');
  assert.doesNotMatch(text, /model_catalog_url/, 'with an address alone the menu in the app stays empty');
  assert.match(text, /requires_openai_auth = false/);
  assert.match(text, /^model = "gpt-6-sol@One"$/m, 'the saved model is one that the menu shows');
  fs.writeFileSync(pc.file, text.replace('model = "gpt-6-sol@One"', 'model = "gpt-6-sol@Two"'));
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.match(pc.toml(), /model = "gpt-6-sol@Two"/);
  assert.equal(pc.toml().match(/model_catalog_json/g).length, 1);
  await p.admin('settings', { app: 'codex', action: 'disconnect' });
  assert.equal(pc.toml().trim(), 'model = "gpt-6-sol"');
  assert.equal(fs.existsSync(pc.catalog), false);
});

test('a list of your own comes back after disconnecting', async () => {
  const a = await provider(['gpt-6-sol']);
  const own = 'model = "gpt-6-sol"\nmodel_catalog_json = "mine.json"\n';
  const { p, pc } = await connected([mode('One', a)], {}, { 'config.toml': own });
  assert.doesNotMatch(pc.toml(), /mine\.json/);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  await p.admin('settings', { app: 'codex', action: 'disconnect' });
  assert.equal(pc.toml().trim(), own.trim());
});

test('the address that 3.1 wrote is replaced', async () => {
  const a = await provider(['gpt-6-sol']);
  const { p, pc } = await connected([mode('One', a)]);
  fs.writeFileSync(pc.file, pc.toml().replace(/^model_catalog_json.*\n/m, '').replace('wire_api', `model_catalog_url = "${p.base}/a/codex/v1/models"\nwire_api`));
  fs.rmSync(pc.catalog);
  await p.admin('settings', { app: 'all', action: 'sync' });
  assert.doesNotMatch(pc.toml(), /model_catalog_url/);
  assert.match(pc.toml(), /model_catalog_json/);
  assert.equal(pc.list().models.length, 1);
});

test('a ChatGPT login is kept in Codex and never leaves for a provider', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer({ 'auth.json': JSON.stringify({ tokens: { access_token: 'login-secret', refresh_token: 'refresh-secret' } }) });
  const p = await proxy([mode('One', a)], {}, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  assert.match(pc.toml(), /requires_openai_auth = true/);
  assert.doesNotMatch(pc.toml(), /login-secret|refresh-secret/);
  await fetch(`${p.base}/a/codex/v1/responses`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer login-secret', 'chatgpt-account-id': 'acc-secret' }, body: JSON.stringify(ask('gpt-6-sol')) });
  assert.equal(a.hits.length, 1);
  assert.doesNotMatch(JSON.stringify(a.hits), /login-secret|acc-secret/);
});

test('old Codex keeps its own list, because it cannot read this one', async () => {
  const a = await provider(['gpt-6-sol']);
  for (const [version, works] of [['0.159.3', false], ['0.98.0', false], ['0.160.1', true], ['0.181.0-alpha.16', true]]) {
    const { pc } = await connected([mode('One', a)], {}, { 'sessions/2026/10/01/rollout-1.jsonl': `{"type":"session_meta","payload":{"cli_version":"${version}"}}\n` });
    assert.equal(/model_catalog_json/.test(pc.toml()), works, version);
    assert.equal(fs.existsSync(pc.catalog), works, version);
  }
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
  const { pc } = await connected([mode('One', a)]);
  const sizes = Object.fromEntries(pc.list().models.map((m) => [m.slug, m.context_window]));
  assert.deepEqual(sizes, { 'gpt-6-sol': 100000, half: 131072, text: 65536, 'claude-opus-5-6': 200000 });
});

test('Plaz notices a Codex login by itself', async () => {
  const a = await provider(['gpt-6-sol']);
  const { pc } = await connected([mode('One', a)]);
  fs.writeFileSync(path.join(path.dirname(pc.file), 'auth.json'), JSON.stringify({ tokens: { access_token: 'x', refresh_token: 'y' } }));
  await until(() => /requires_openai_auth = true/.test(pc.toml()));
});

test('Codex can go back to its own list', async () => {
  const a = await provider(['gpt-6-sol']);
  const pc = computer();
  const p = await proxy([mode('One', a), mode('Two', a)], { syncApps: false }, pc.env);
  await p.admin('settings', { app: 'codex', action: 'connect' });
  fs.writeFileSync(pc.file, pc.toml().replace('model = "gpt-6-sol@One"', 'model = "gpt-6-sol@Two"'));
  assert.equal((await p.admin('settings', { codexModels: false })).codexModels, false);
  assert.doesNotMatch(pc.toml(), /model_catalog_json/);
  assert.equal(fs.existsSync(pc.catalog), false);
  assert.match(pc.toml(), /model = "gpt-6-sol"/);
  assert.equal((await p.admin('settings')).apps.codex.list, undefined);
  await p.admin('settings', { codexModels: true });
  assert.match(pc.toml(), /model_catalog_json/);
});

test('the saved model stays one that the menu shows', async () => {
  const a = await provider(['gpt-6-sol']);
  const b = await provider(['gpt-6.3-astra']);
  const saved = (pc) => /^model = "(.+)"$/m.exec(pc.toml())[1];
  const { p, pc } = await connected([mode('One', a), mode('Two', b)], {}, { 'config.toml': 'model = "gpt-6.3-astra"\n' });
  assert.equal(saved(pc), 'gpt-6.3-astra@Two', 'only the other provider has it');
  await p.admin('mode', { name: 'Two' });
  await p.admin('settings', { app: 'all', action: 'sync' });
  assert.equal(saved(pc), 'gpt-6.3-astra@Two');
  const r = await p.send(ask('gpt-6-sol@One'), '/m/Two/v1/responses');
  assert.equal(r.status, 200);
  assert.deepEqual([a.hits.length, b.hits.length], [1, 0], 'the name in the menu wins over the profile');
  const alone = await connected([mode('Two', b)], {}, { 'config.toml': 'model = "gpt-6.3-astra@Two"\n' });
  assert.equal(saved(alone.pc), 'gpt-6.3-astra');
  const unknown = await connected([mode('One', a), mode('Two', b)], {}, { 'config.toml': 'model = "my-own"\n' });
  assert.equal(saved(unknown.pc), 'my-own');
});

test('Persistent uses the highest effort the provider accepts', async () => {
  const a = await provider(['gpt-6.3-astra', 'gpt-5.5']);
  const b = await provider(['gpt-6.3-astra']);
  const effort = (body) => body.reasoning?.effort ?? body.reasoning_effort;
  b.answer = (q, s, body) => (['max', 'xhigh'].includes(effort(body)) ? json(s, 400, { error: { message: `Unsupported value: '${effort(body)}' for reasoning.effort`, type: 'invalid_request_error' } }) : json(s, 200, { id: 'r', model: body.model, status: 'completed', output: [] }));
  const p = await proxy([mode('One', a), mode('Two', b, { api: 'responses' })]);
  const persistent = { reasoning: { effort: 'disabled', context: 'all_turns' } };
  await p.send(ask('gpt-6.3-astra@One', persistent), '/a/codex/v1/responses');
  assert.deepEqual(a.hits[0].body.reasoning, { effort: 'max', context: 'all_turns' });
  assert.equal((await p.last()).effort, 'max (persistent)');
  await p.send(ask('gpt-5.5@One', persistent), '/a/codex/v1/responses');
  assert.equal(a.hits[1].body.reasoning.effort, 'xhigh', 'the highest this model knows');
  for (let i = 0; i < 2; i++) assert.equal((await p.send(ask('gpt-6.3-astra@Two', persistent), '/a/codex/v1/responses')).status, 200);
  assert.deepEqual(b.hits.map((h) => h.body.reasoning.effort), ['max', 'xhigh', 'high', 'high'], 'found once, then remembered');
  assert.equal((await p.last()).effort, 'high (persistent)');
  await p.send(ask('gpt-6.3-astra@One', persistent), '/a/opencode/v1/responses');
  assert.equal(a.hits[2].body.reasoning.effort, 'disabled', 'other apps may mean it');
  await p.send(ask('gpt-6.3-astra@One', { reasoning: { effort: 'low' } }), '/a/codex/v1/responses');
  assert.equal(a.hits[3].body.reasoning.effort, 'low');
});
