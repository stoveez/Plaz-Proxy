// tests/share.test.mjs - sharing the load, provider per app, scorecard, search and export. Run: npm test
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ScoreStore } from '../src/scores.mjs';
import { searchHistory, toCsv } from '../src/history.mjs';
import { json, provider, proxy, say, sleep, sse, tmp } from './helpers.mjs';

const chat = (key, extra = {}) => ({ model: 'm', prompt_cache_key: key, ...extra });
async function pair(options = {}, extra = {}) {
  const a = await provider(['m']);
  const b = await provider(['m']);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'ka' }, { name: 'b', baseUrl: b.url, bearerToken: 'kb', backup: true }], { ...options, ...extra });
  return { a, b, p, count: () => [a.hits.length, b.hits.length] };
}

test('off by default: only the active provider is used', async () => {
  const { p, count } = await pair();
  for (const k of ['1', '2', '3']) await p.send(chat(k));
  assert.deepEqual(count(), [3, 0]);
});

test('new chats take turns, and each chat stays with its provider', async () => {
  const { a, b, p, count } = await pair({ sharing: 'chats' });
  for (const k of ['1', '2', '3', '4', '1', '2', '1']) await p.send(chat(k));
  assert.deepEqual(count(), [4, 3]);
  assert.deepEqual([...new Set(a.hits.map((h) => h.body.prompt_cache_key))], ['1', '3']);
  assert.deepEqual([...new Set(b.hits.map((h) => h.body.prompt_cache_key))], ['2', '4']);
  assert.equal(b.hits[0].key, 'kb');
});

test('a chat that moves drops reasoning only its old provider can read, one that stays keeps it', async () => {
  const { a, b, p } = await pair({ sharing: 'chats' });
  const input = [{ type: 'message', role: 'user', content: 'hi' }, { type: 'reasoning', encrypted_content: 'x', summary: [] }];
  await p.send(chat('1', { input }), '/v1/responses');
  await p.send(chat('2', { input: [input[0]] }), '/v1/responses');
  await p.send(chat('2', { input }), '/v1/responses');
  assert.equal(b.hits[1].body.input.length, 2, 'same provider, reasoning kept');
  b.answer = (q, s) => json(s, 503, { error: { message: 'down' } });
  assert.equal((await p.send(chat('2', { input }), '/v1/responses')).status, 200);
  assert.equal(a.hits.at(-1).body.input.length, 1, 'moved, reasoning left out');
  const before = b.hits.length;
  await p.send(chat('2', { input }), '/v1/responses');
  assert.equal(b.hits.length, before, 'the chat now belongs to the provider that answered');
});

test('every request can take turns, and a failing provider hands over at once', async () => {
  const { b, p, count } = await pair({ sharing: 'requests' }, { backoffInitialMs: 3000, backoffMaxMs: 3000 });
  for (let i = 0; i < 4; i++) await p.send(chat('1'));
  assert.deepEqual(count(), [2, 2]);
  b.answer = (q, s) => json(s, 503, { error: { message: 'down' } });
  const t0 = Date.now();
  await p.send(chat('1'));
  assert.equal((await p.send(chat('1'))).status, 200);
  assert.ok(Date.now() - t0 < 1500, 'no waiting');
  const last = await p.last();
  assert.equal(last.mode, 'a');
  assert.deepEqual(last.tried, ['b', 'a'], 'the providers that were really contacted');
});

test('fastest tries each provider once, then prefers the quick one', async () => {
  const { a, b, p, count } = await pair({ sharing: 'fastest' });
  const answer = (wait) => async (q, s) => { await sleep(wait); sse(s, say('m', 'hi'), 'data: [DONE]\n\n'); };
  a.answer = answer(250);
  b.answer = answer(5);
  for (const k of ['1', '2', '3', '4', '5']) await (await p.send(chat(k, { stream: true }))).text();
  assert.deepEqual(count(), [1, 4]);
});

test('sharing never uses a provider without the exact model or without permission', async () => {
  const a = await provider(['m']);
  const b = await provider(['m-mini']);
  const c = await provider(['m']);
  const p = await proxy([{ name: 'a', baseUrl: a.url }, { name: 'b', baseUrl: b.url, backup: true }, { name: 'c', baseUrl: c.url }], { sharing: 'chats' });
  for (const k of ['1', '2', '3']) await p.send(chat(k));
  assert.deepEqual([a.hits.length, b.hits.length, c.hits.length], [3, 0, 0]);
});

test('an app can have its own provider, and requests say which app sent them', async () => {
  const { a, b, p } = await pair({ sharing: 'chats' });
  assert.equal((await p.admin('settings', { app: 'codex', provider: 'nope' })).status, 400);
  const saved = await p.admin('settings', { app: 'codex', provider: 'b' });
  assert.equal(saved.apps.codex.provider, 'b');
  for (const k of ['1', '2', '3']) await p.send(chat(k), '/a/codex/v1/chat/completions');
  assert.deepEqual([a.hits.length, b.hits.length], [0, 3], 'its own provider, not shared out');
  assert.equal(b.hits[0].url, '/v1/chat/completions');
  assert.equal((await p.last()).app, 'codex');
  await p.send(chat('9'), '/a/opencode/v1/chat/completions');
  assert.equal(a.hits.length, 1, 'other apps follow the active provider');
  await fetch(`${p.base}/v1/chat/completions`, { method: 'POST', headers: { 'content-type': 'application/json', 'user-agent': 'codex_cli_rs/1.0' }, body: JSON.stringify(chat('5')) });
  assert.equal(b.hits.length, 4, 'recognized before it is restarted');
  await fetch(`${p.base}/__chatflowai/providers/b`, { method: 'DELETE' });
  await p.send(chat('6'), '/a/codex/v1/chat/completions');
  assert.equal(a.hits.length, 2, 'a deleted provider falls back to the active one');
});

test('the scorecard ranks by correct answers and speed', async () => {
  const { a, b, p } = await pair({}, { maxModelSwapRetries: 0 });
  a.answer = (q, s) => sse(s, say('m', 'hi'), 'data: [DONE]\n\n');
  for (let i = 0; i < 10; i++) await (await p.send(chat('1', { stream: true }))).text();
  let n = 0;
  b.answer = (q, s) => (n++ % 2 ? json(s, 200, { model: 'cheap' }) : json(s, 200, { model: 'm' }));
  for (let i = 0; i < 10; i++) await p.send(chat('1'), '/m/b/v1/chat/completions');
  const { rows, models } = await p.admin('scores?days=7');
  assert.deepEqual(models, ['m']);
  assert.deepEqual(rows.map((r) => [r.provider, r.tries, r.ok, r.wrong]), [['a', 10, 10, 0], ['b', 10, 5, 5]]);
  assert.deepEqual(rows.map((r) => r.score), [100, 0]);
  assert.equal((await p.admin('scores?model=other')).rows.length, 0);
});

test('scores need enough requests and survive a restart', () => {
  const file = path.join(tmp, 'scores.json');
  const s = new ScoreStore(file);
  for (let i = 0; i < 10; i++) s.note({ provider: 'fast', model: 'm', kind: 'ok', firstMs: 500, totalMs: 1500, usage: { input: 10, cached: 0, output: 100 }, cost: 0.001 });
  for (let i = 0; i < 10; i++) s.note({ provider: 'slow', model: 'm', kind: 'ok', firstMs: 1500, silent: true });
  s.note({ provider: 'new', model: 'm', kind: 'ok', firstMs: 100 });
  s.flush();
  const { rows } = new ScoreStore(file).report(1);
  assert.deepEqual(rows.map((r) => r.provider), ['fast', 'slow', 'new']);
  assert.equal(rows[0].score, 100);
  assert.ok(rows[1].score < 100 && rows[1].score >= 85);
  assert.equal(rows[2].score, null);
  assert.equal(rows[0].tokensPerSec, 100);
  assert.ok(Math.abs(rows[0].costPerMillion - (0.001 / 110) * 1e6) < 1e-9);
  assert.equal(rows[1].silent, 10);
});

test('old requests can be searched and saved without breaking the spreadsheet', async () => {
  const log = path.join(tmp, 'h.log');
  const row = (id, extra) => JSON.stringify({ event: 'request', method: 'POST', id, ts: new Date().toISOString(), mode: 'a', model: 'm', outcome: 'ok', attempts: 1, ...extra });
  fs.writeFileSync(`${log}.2`, `${row('old', { ts: '2025-01-01T00:00:00Z' })}\n`);
  fs.writeFileSync(log, [row('1', { servedModel: 'cheap', mismatch: true, upstreamId: 'req-77' }), row('2', { mode: 'b', error: '=HYPERLINK("x"), bad' }), 'broken', JSON.stringify({ event: 'retry', id: '3' }), row('4', { outcome: 'retry_limit_reached', retries: 3 })].join('\n'));
  const ids = async (q) => (await searchHistory(log, q)).rows.map((r) => r.id).sort();
  assert.deepEqual(await ids({}), ['1', '2', '4', 'old']);
  assert.deepEqual(await ids({ since: Date.now() - 86_400_000 }), ['1', '2', '4']);
  assert.deepEqual(await ids({ q: 'cheap req-77' }), ['1']);
  assert.deepEqual(await ids({ result: 'wrong' }), ['1']);
  assert.deepEqual(await ids({ result: 'failed' }), ['4']);
  assert.deepEqual(await ids({ provider: 'b' }), ['2']);
  assert.equal((await searchHistory(log, { limit: 1 })).total, 4);
  const csv = toCsv((await searchHistory(log, { provider: 'b' })).rows).split('\r\n');
  assert.match(csv[1], /"'=HYPERLINK\(""x""\), bad"$/);
  assert.equal(csv[0].split(',').length, 23);
});

test("the provider's own request id is recorded for disputes", async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => json(s, 200, { model: 'm' }, { 'x-oneapi-request-id': 'abc123' });
  const p = await proxy([{ name: 'a', baseUrl: a.url }]);
  await p.send(chat('1'));
  assert.equal((await p.last()).upstreamId, 'abc123');
});
