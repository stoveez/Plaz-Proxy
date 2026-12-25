// tests/names.test.mjs - custom model names and the fingerprint check. Run: npm test
import path from 'node:path';
import fs from 'node:fs';
import http from 'node:http';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { data, json, provider, proxy, say, sleep, sse, tmp } from './helpers.mjs';

const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };
const answer = (s, body) => (body.stream ? sse(s, say(body.model, 'fine')) : json(s, 200, { model: body.model, choices: [{ message: { content: 'fine' } }] }));

test('a model can have its own name in Plaz and in apps', async () => {
  const dir = fs.mkdtempSync(path.join(tmp, 'names-'));
  const file = path.join(dir, 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file));
  fs.writeFileSync(file, '{}');
  const read = () => JSON.parse(fs.readFileSync(file, 'utf8')).provider.plaz.models;
  const a = await provider(['gpt-6.3-astra', 'deepseek-v4.1-flash', 'gpt-6-luna']);
  a.answer = (q, s, body) => answer(s, body);
  const b = await provider(['other']);
  b.answer = (q, s, body) => answer(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }, { name: 'b', baseUrl: b.url, bearerToken: 'k2' }], { blockedModels: ['gpt-6-luna'] }, { XDG_CONFIG_HOME: dir });
  await p.admin('settings', { app: 'opencode', action: 'connect' });
  assert.equal(read()['gpt-6.3-astra'].name, 'gpt-6.3-astra');
  const names = { 'gpt-6.3-astra': 'GPT 6.3 Astra', 'deepseek-v4.1-flash': 'deepseek-v4.1-flash-1214', 'gpt-6-luna': 'Cheap one' };
  assert.equal((await p.admin('providers', { name: 'a', modelNames: names })).status, 200);
  for (let i = 0; i < 60 && read()['gpt-6.3-astra'].name !== 'GPT 6.3 Astra'; i++) await sleep(100);
  assert.deepEqual(Object.fromEntries(Object.entries(read()).map(([m, { variants, ...d }]) => [m, d])), { 'gpt-6.3-astra': { name: 'GPT 6.3 Astra' }, 'deepseek-v4.1-flash': { name: 'deepseek-v4.1-flash-1214' } }, 'the real id stays underneath');
  const list = (await (await fetch(`${p.base}/v1/models`)).json()).data.map((m) => m.id);
  assert.deepEqual(list, ['GPT 6.3 Astra', 'deepseek-v4.1-flash-1214']);
  for (const [asked, sent] of [['GPT 6.3 Astra', 'gpt-6.3-astra'], ['gpt 6.3  astra', 'gpt-6.3-astra'], ['deepseek-v4.1-flash-1214', 'deepseek-v4.1-flash'], ['gpt-6.3-astra', 'gpt-6.3-astra']]) {
    for (const stream of [false, true]) {
      const r = await p.send({ ...chat, model: asked, stream });
      assert.equal(r.status, 200, asked);
      assert.match(await r.text(), /fine/);
      assert.equal(a.hits.at(-1).body.model, sent, 'the provider gets the real name');
    }
  }
  const before = a.hits.length;
  assert.equal((await p.send({ ...chat, model: 'Cheap one' })).status, 400, 'a new name does not get past the blocker');
  assert.equal(a.hits.length, before);
  assert.equal((await p.admin('providers', { name: 'a', modelNames: { x: 'Same', y: 'same' } })).status, 400);
  assert.equal((await p.admin('providers', { name: 'a', modelNames: { 'gpt-6-luna': 'gpt-6.3-astra', 'gpt-6.3-astra': 'Z' } })).status, 400);
  assert.equal((await p.admin('undo')).changes[0].what, 'Changed model names of a');
  await p.admin('providers', { name: 'a', modelNames: {} });
  for (let i = 0; i < 60 && read()['gpt-6.3-astra'].name !== 'gpt-6.3-astra'; i++) await sleep(100);
  assert.deepEqual({ name: read()['gpt-6.3-astra'].name }, { name: 'gpt-6.3-astra' }, 'and goes back');
  assert.equal(p.config().modes[0].modelNames, undefined);
});

test('names follow when another provider is in use', async () => {
  const [a, b] = [await provider(['m']), await provider(['m'])];
  for (const x of [a, b]) x.answer = (q, s, body) => answer(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k', modelNames: { m: 'My model' } }, { name: 'b', baseUrl: b.url, bearerToken: 'k2' }], { defaultMode: 'b' });
  assert.equal((await p.send({ ...chat, model: 'My model' })).status, 200);
  assert.equal(b.hits.at(-1).body.model, 'm');
});

test('thinking turned off is left out when a provider refuses it', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => (body.reasoning?.effort === 'none' ? json(s, 400, { error: { message: "Unsupported value: 'none' is not supported for reasoning.effort" } }) : json(s, 200, { model: 'm', status: 'completed', output: [{ type: 'message', content: [{ type: 'output_text', text: 'ok' }] }] }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const ask = () => p.send({ model: 'm', input: 'title?', reasoning: { effort: 'none' } }, '/v1/responses');
  assert.equal((await ask()).status, 200);
  assert.equal((await ask()).status, 200);
  assert.deepEqual(a.hits.map((h) => h.body.reasoning?.effort), ['none', undefined, undefined], 'and it is remembered');
});

const numbers = (n, seed) => Array.from({ length: n }, (_, i) => ((i * 97 + seed * 31 + ((i * i) % 53)) % 355) + 1).join(', ');

test('a fingerprint check asks the provider itself and falls back to what it offers', async () => {
  const a = await provider(['m']);
  let turn = 0;
  a.answer = (q, s, body) => {
    if (!q.url.endsWith('/responses')) return json(s, 404, { error: { message: 'no such route' } });
    return sse(s, data({ type: 'response.output_text.delta', delta: numbers(340, ++turn) }), data({ type: 'response.completed', response: { model: 'm', status: 'completed', output: [] } }));
  };
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'secret-key-1234567' }], { clientKey: 'plaz-test-client-key-000000000000' }, { PLAZ_FINGERPRINT_SITE: 'http://127.0.0.1:9/data/' });
  const f = (body) => p.admin('fingerprint', body);
  const questions = (await f({ op: 'prompts' })).result;
  assert.equal(new Set(questions.map((q) => q.expected_count)).size, 3);
  for (const q of questions) assert.ok(q.expected_count >= 292 && q.expected_count <= 332 && q.prompt.length > 80);
  for (const bad of [{}, { samples: [] }, { model: 'm', samples: [{ index: 7, prompt: 'x', expected_count: 300 }] }, { samples: [{ ...questions[0], index: 0 }] }]) assert.equal((await f({ op: 'start', ...bad })).status, 400);
  const samples = questions.map((q, index) => ({ ...q, index }));
  assert.equal((await f({ op: 'start', model: 'm', samples })).status, 200);
  assert.equal((await f({ op: 'start', model: 'm', samples })).status, 400, 'one at a time');
  let s;
  for (let i = 0; i < 80; i++) { s = await f(); if (s.run.done) break; await sleep(100); }
  assert.equal(s.run.format, 'responses');
  for (const [i, x] of Object.entries(s.run.samples)) {
    assert.ok(['done', 'capped'].includes(x.state), `${x.state} ${x.error}`);
    assert.equal(x.count, questions[i].expected_count);
    assert.equal(x.picks.length, x.count);
    assert.ok(x.picks.every((n) => n >= 1 && n <= 355));
  }
  assert.ok(a.hits.every((h) => h.key === 'secret-key-1234567'));
  assert.equal((await p.last()).app, 'fp');
  assert.doesNotMatch(JSON.stringify(s), /secret-key|\/fp\//);
  const token = await fetch(`${p.base}/__chatflowai/fp/${'0'.repeat(32)}/m/a/v1/responses`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: '{"model":"m","input":"x"}' });
  assert.equal(token.status, 403, 'nothing else can use that way in');
  assert.deepEqual((await f({ op: 'count', outputs: [{ text: numbers(200, 1), expected_count: 300 }, { text: 'no', expected_count: 300 }] })).result.map((c) => c.count >= c.minimum), [true, false]);
});

test('without the library there is a clear message, and app-only providers are recognized', async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => json(s, 403, { error: { code: 'client_not_allowed', message: 'only codex' } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], {}, { PLAZ_FINGERPRINT_SITE: 'http://127.0.0.1:9/data/' });
  const f = (body) => p.admin('fingerprint', body);
  assert.deepEqual((await f({ op: 'past' })).result, []);
  await f({ op: 'refresh' });
  let s = await f();
  assert.equal(s.phase, 'failed');
  assert.match(s.error, /No connection/);
  assert.equal((await f({ op: 'analyze', outputs: [{ text: numbers(300, 1), expected_count: 300 }] })).status, 400);
  const samples = (await f({ op: 'prompts' })).result.map((q, index) => ({ ...q, index }));
  await f({ op: 'start', model: 'm', samples, parallel: false });
  for (let i = 0; i < 80; i++) { s = await f(); if (s.run.done) break; await sleep(100); }
  assert.equal(s.run.appOnly, true);
  assert.ok(Object.values(s.run.samples).every((x) => x.state === 'failed'));
});

const folder = process.env.PLAZ_FINGERPRINT_DATA;
test('with the real library: load, compare, update and keep working offline', { skip: !folder }, async () => {
  let up = true;
  const asked = [];
  const site = http.createServer((q, s) => {
    asked.push(q.url);
    try {
      if (!up) throw new Error('down');
      s.end(fs.readFileSync(path.join(folder, q.url.replace('/data/', ''))));
    } catch {
      s.statusCode = 503;
      s.end();
    }
  });
  await new Promise((r) => site.listen(0, '127.0.0.1', r));
  const a = await provider(['m']);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], {}, { PLAZ_FINGERPRINT_SITE: `http://127.0.0.1:${site.address().port}/data/` });
  const f = (body) => p.admin('fingerprint', body);
  await f({ op: 'refresh' });
  let s = await f();
  assert.equal(s.phase, 'ready');
  assert.ok(s.models > 50);
  const model = (await f({ op: 'models' })).result.find((m) => m.familyId === 'claude');
  const saved = (await f({ op: 'references', id: model.id })).result.items.slice(0, 3);
  const r = (await f({ op: 'analyze', outputs: saved.map((x) => ({ text: x.text, expected_count: x.expected })) })).result;
  assert.equal(r.results[0].id, model.id);
  assert.ok(r.results[0].p > 0.9);
  assert.equal(r.palette.length, 144);
  assert.equal(r.counts.length, 355);
  assert.equal(r.saved, '', 'only checks from the page are kept');
  const check = (about) => f({ op: 'analyze', about, outputs: saved.map((x) => ({ text: x.text, expected_count: x.expected })) });
  await check({ provider: 'a', model: model.id });
  await check({ provider: 'a', model: model.id });
  await check({ provider: 'a', model: 'gpt-4o', asked: 'gpt-4o' });
  let past = (await f({ op: 'past' })).result;
  assert.deepEqual(past.map((c) => [c.provider, c.model]), [['a', 'gpt-4o'], ['a', model.id]], 'the same answers are kept once');
  assert.ok(past[0].results.length <= 9 && past[0].results.some((x) => x.id === 'gpt-4o'));
  assert.doesNotMatch(JSON.stringify(past), /"text"|"prompt"/);
  past = (await f({ op: 'forget', id: past[0].id })).result;
  assert.equal(past.length, 1);
  assert.deepEqual((await f({ op: 'forget' })).result, []);
  const shuffled = (await f({ op: 'analyze', outputs: [1, 2, 3].map(() => ({ text: Array.from({ length: 300 }, (_, i) => i + 1).join(', '), expected_count: 300 })) })).result;
  assert.equal(shuffled.decision, 'not_model');
  asked.length = 0;
  await f({ op: 'refresh' });
  assert.deepEqual(asked, ['/data/manifest.json'], 'nothing is downloaded twice');
  up = false;
  await f({ op: 'refresh' });
  s = await f();
  assert.equal(s.phase, 'ready');
  assert.match(s.error, /Could not check/);
  site.close();
});
