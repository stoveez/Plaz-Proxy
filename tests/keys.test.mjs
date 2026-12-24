// tests/keys.test.mjs - backup keys and auto rotate. Run: npm test
import path from 'node:path';
import fs from 'node:fs';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isOutOfCredit } from '../src/routing.mjs';
import { data, json, provider, proxy, say, sse } from './helpers.mjs';

const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };
const good = (s, body) => (body.stream ? sse(s, say('m', 'fine')) : json(s, 200, { model: 'm', choices: [{ message: { content: 'fine' } }] }));
async function setup(options = {}, extra = {}) {
  const a = await provider(['m']);
  const empty = new Set(['key-one-111111111']);
  a.say = (q, s) => json(s, 402, { error: { message: 'Payment required' } });
  a.answer = (q, s, body, hit) => (empty.has(hit.key) ? a.say(q, s, body) : good(s, body));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'key-one-111111111', extraKeys: ['key-two-222222222', 'key-three-3333333'], ...options }], extra, { PLAZ_ALERTS_TO_FILE: '1' });
  const keys = async () => (await p.admin('keys')).providers[0].keys;
  return { a, p, empty, keys, used: () => a.hits.filter((h) => h.url.endsWith('/chat/completions')).map((h) => h.key.split('-')[1]) };
}

test('every way providers say "no credit" moves on to the next key at once', async () => {
  const ways = [
    [402, { message: 'Payment required' }],
    [403, { code: 'insufficient_user_quota', message: 'quota' }],
    [429, { code: 'insufficient_quota', message: 'You exceeded your current quota' }],
    [400, { type: 'invalid_request_error', message: 'Your credit balance is too low to access the API.' }],
    [500, { message: '用户额度不足, 剩余额度: 0' }],
    [429, { message: 'Insufficient balance' }],
    [200, { message: 'insufficient credits' }],
  ];
  for (const [status, error] of ways) {
    for (const stream of [false, true]) {
      const { a, p, used, keys } = await setup({}, { backoffInitialMs: 3000, backoffMaxMs: 3000 });
      a.say = (q, s) => (stream && status === 200 ? sse(s, data({ error })) : json(s, status, { error }));
      const t0 = Date.now();
      assert.match(await (await p.send({ ...chat, stream })).text(), /fine/, `${status} ${error.message}`);
      assert.ok(Date.now() - t0 < 1500, 'no waiting');
      assert.deepEqual(used(), ['one', 'two']);
      assert.deepEqual((await keys()).map((k) => [k.state, k.current]), [['credit', false], ['ready', true], ['ready', false]]);
      await p.send(chat);
      assert.deepEqual(used(), ['one', 'two', 'two'], 'the empty key is not asked again');
    }
  }
});

test('ordinary errors are not mistaken for missing credit', () => {
  for (const message of ['Rate limit reached for requests', 'You exceeded your current quota, please check your plan and billing details', 'insufficient capacity', 'The server is overloaded', 'credit card field missing in tool schema']) assert.equal(isOutOfCredit(429, { message }), false, message);
});

test('auto rotate can be turned off and on for each provider', async () => {
  const { p, used, keys, empty } = await setup();
  assert.equal((await p.admin('keys')).providers[0].rotate, true, 'on unless turned off');
  await p.admin('providers', { name: 'a', rotateKeys: false });
  assert.equal(p.config().modes[0].rotateKeys, false);
  assert.equal((await p.send(chat)).status, 402);
  assert.equal((await p.send(chat)).status, 402);
  assert.deepEqual(used(), ['one', 'one'], 'backup keys stay untouched');
  const found = await p.admin('doctor');
  const item = found.items.find((i) => i.fix?.run === 'rotate:a');
  assert.equal(item.state, 'bad');
  await p.admin('doctor', { fix: 'rotate:a' });
  assert.equal(p.config().modes[0].rotateKeys, undefined);
  assert.equal((await p.send(chat)).status, 200);
  assert.deepEqual(used(), ['one', 'one', 'two']);
  empty.add('key-two-222222222').add('key-three-3333333');
  assert.equal((await p.send(chat)).status, 402, 'with every key empty the app hears the real reason');
  assert.ok((await keys()).every((k) => k.state === 'credit'));
  assert.equal((await p.admin('doctor')).state, 'bad');
});

test('keys can be reordered, topped up and tried again', async () => {
  const { p, used, keys, empty } = await setup();
  await p.send(chat);
  const [one, two, three] = await keys();
  await p.admin('providers', { name: 'a', firstKey: three.id });
  assert.deepEqual((await keys()).map((k) => [k.maskedKey.slice(-4), k.state]), [['3333', 'ready'], ['1111', 'credit'], ['2222', 'ready']], 'what is known about the others is kept');
  await p.send(chat);
  assert.equal(used().at(-1), 'three');
  await p.admin('providers', { name: 'a', firstKey: one.id });
  empty.clear();
  await p.send(chat);
  assert.notEqual(used().at(-1), 'one', 'still resting');
  await p.admin('providers', { name: 'a', wakeKey: one.id });
  await p.send(chat);
  assert.equal(used().at(-1), 'one');
  assert.equal((await p.admin('providers', { name: 'a', firstKey: 'nope' })).status, 400);
  await p.admin('providers', { name: 'a', removeKey: two.id });
  assert.equal((await keys()).length, 2);
});

test('the notification says what happened and names no key', async () => {
  const { p } = await setup();
  await p.send(chat);
  await p.send(chat);
  const lines = fs.readFileSync(p.config().logFile.replace(/\.log$/, '-alerts.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.equal(lines.length, 1);
  assert.equal(lines[0].title, 'API key out of credit');
  assert.match(lines[0].text, /moved to your next key/);
  assert.doesNotMatch(lines[0].text, /key-one-111111111/);
  assert.ok(path.isAbsolute(p.config().logFile));
});

test('no key is ever written to the log, and old logs are cleaned', async () => {
  const { a, p } = await setup();
  a.say = (q, s) => json(s, 401, { error: { message: 'Incorrect API key provided: key-one-111111111' } });
  await p.send(chat);
  await p.send({ ...chat, stream: true });
  const log = fs.readFileSync(p.config().logFile, 'utf8');
  assert.match(log, /"kind":"key-rejected"/);
  assert.doesNotMatch(log, /key-one-111111111|key-two-222222222/);

  const old = path.join(path.dirname(p.config().logFile), `old-${Date.now()}.log`);
  const line = (key) => `{"ts":"2026-12-01T00:00:00.000Z","event":"alert","kind":"key-rejected","subject":"a ${key}"}\n`;
  fs.writeFileSync(old, line(`${'sk-'}long-gone-key-1234567`) + '{"event":"request","id":"x"}\n');
  fs.writeFileSync(`${old}.2`, line(`${'sk-'}another-old-key-7654321`));
  await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'key-one-111111111' }], { logFile: old });
  assert.doesNotMatch(fs.readFileSync(old, 'utf8') + fs.readFileSync(`${old}.2`, 'utf8'), /sk-long|sk-another/);
  assert.match(fs.readFileSync(old, 'utf8'), /"id":"x"/, 'everything else is kept');
});
