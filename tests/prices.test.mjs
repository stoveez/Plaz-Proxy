// tests/prices.test.mjs - prices that change at set times. Run: npm test
import path from 'node:path';
import fs from 'node:fs';
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { UsageStore, cleanPrice, isOtherPrice } from '../src/usage.mjs';
import { json, provider, proxy, tmp } from './helpers.mjs';

const busy = { input: 0.3, cached: 0.006, output: 1.2, zone: 'UTC', times: [{ from: '01:00', to: '04:00', days: [1, 2, 3, 4, 5] }, { from: '06:00', to: '10:00', days: [1, 2, 3, 4, 5] }] };
const deepseek = { input: 0.15, cached: 0.003, output: 0.6, other: busy };

test('the times decide which price applies', () => {
  const at = (iso) => isOtherPrice(cleanPrice(deepseek), Date.parse(iso));
  assert.deepEqual(['2026-12-22T00:59Z', '2026-12-22T01:00Z', '2026-12-22T03:59Z', '2026-12-22T04:00Z', '2026-12-22T06:30Z', '2026-12-22T10:00Z', '2026-12-26T02:00Z', '2026-12-27T07:00Z'].map(at), [false, true, true, false, true, false, false, false]);
  const night = cleanPrice({ input: 1, output: 1, other: { input: 2, output: 2, zone: 'America/Chicago', times: [{ from: '22:00', to: '06:00', days: [5] }] } });
  const n = (iso) => isOtherPrice(night, Date.parse(iso));
  assert.deepEqual([n('2026-12-25T23:00-06:00'), n('2026-12-26T05:30-06:00'), n('2026-12-26T06:00-06:00'), n('2026-12-26T23:00-06:00'), n('2026-12-25T05:00-06:00')], [true, true, false, false, false], 'a night that ends the next morning');
  assert.equal(isOtherPrice(night, Date.parse('2026-07-03T22:30-05:00')), true, 'summer time is followed');
  const always = cleanPrice({ input: 1, output: 1, other: { input: 2, output: 2, zone: 'UTC', times: [{ from: '00:00', to: '00:00', days: [6] }] } });
  assert.deepEqual([isOtherPrice(always, Date.parse('2026-12-26T00:00Z')), isOtherPrice(always, Date.parse('2026-12-26T23:30Z')), isOtherPrice(always, Date.parse('2026-12-27T00:00Z'))], [true, true, false], 'a whole day');
});

test('unclear prices and times are refused', () => {
  for (const other of [{}, { ...busy, times: [] }, { ...busy, zone: 'Moon/Base' }, { ...busy, output: '' }, { ...busy, times: [{ from: '01:15', to: '02:00', days: [1] }] }, { ...busy, times: [{ from: '01:00', to: '02:00', days: [] }] }, { ...busy, times: [{ from: '25:00', to: '02:00', days: [1] }] }]) assert.equal(cleanPrice({ ...deepseek, other }), null, JSON.stringify(other));
  assert.equal(cleanPrice({ input: 1, output: 2 }).other, undefined);
  assert.equal(cleanPrice({ ...deepseek, other: { ...busy, cached: '' } }).other.cached, 0.3);
});

test('both prices are counted together, also for usage from before the price was set', () => {
  mock.timers.enable({ apis: ['Date'] });
  try {
    let price = null;
    const file = path.join(tmp, 'usage-prices.json');
    const store = new UsageStore(file, () => (price ? { price, source: 'you' } : null));
    const use = { input: 1_000_000, cached: 500_000, output: 1_000_000, cost: null };
    const [normal, high] = [0.075 + 0.0015 + 0.6, 0.15 + 0.003 + 1.2];
    mock.timers.setTime(Date.parse('2026-12-22T00:40Z'));
    store.record({ provider: 'd', model: 'f', usage: use });
    mock.timers.setTime(Date.parse('2026-12-22T01:10Z'));
    store.record({ provider: 'd', model: 'f', usage: use });
    store.record({ provider: 'd', model: 'f', usage: use });
    assert.equal(store.report(30).rows[0].cost, null);
    price = cleanPrice(deepseek);
    const near = (a, b) => assert.ok(Math.abs(a - b) < 1e-9, `${a} is not ${b}`);
    let row = store.report(30).rows[0];
    near(row.cost, normal + 2 * high);
    near(row.otherCost, 2 * high);
    near(store.costs('2026-01-01').reduce((n, x) => n + x.cost, 0), normal + 2 * high);
    near(store.costFor('d', 'f', use), high);
    mock.timers.setTime(Date.parse('2026-12-22T05:00Z'));
    near(store.costFor('d', 'f', use), normal);
    store.flush();
    const again = new UsageStore(file, () => ({ price, source: 'you' }));
    near(again.report(30).total.cost, normal + 2 * high);
    const old = JSON.parse(fs.readFileSync(file, 'utf8'));
    for (const day of Object.values(old.days)) delete day.d.f.slots;
    fs.writeFileSync(file, JSON.stringify(old));
    near(new UsageStore(file, () => ({ price, source: 'you' })).report(30).total.cost, 3 * normal);
    price = cleanPrice({ input: 0.15, cached: 0.003, output: 0.6 });
    near(store.report(30).rows[0].cost, 3 * normal);
  } finally {
    mock.timers.reset();
  }
});

test('the price window saves both and the spending limit uses them', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => json(s, 200, { model: 'm', choices: [{ message: { content: 'x' } }], usage: { prompt_tokens: 1_000_000, completion_tokens: 0 } });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const all = [{ from: '00:00', to: '00:00', days: [0, 1, 2, 3, 4, 5, 6] }];
  assert.equal((await p.admin('usage', { model: 'm', price: { input: 1, output: 1, other: { input: 5, output: 5, zone: 'UTC', times: [] } } })).status, 400);
  const saved = await p.admin('usage', { model: 'm', price: { input: '1', cached: '', output: '1', other: { input: '5', cached: '', output: '5', zone: 'UTC', times: all } } });
  assert.equal(saved.status, 200);
  assert.deepEqual(p.config().prices.m, { input: 1, cached: 1, output: 1, other: { input: 5, cached: 5, output: 5, zone: 'UTC', times: all } });
  await p.send({ model: 'm', messages: [{ role: 'user', content: 'hi' }] });
  assert.equal((await p.last()).cost, 5);
  const report = await p.admin('usage');
  assert.deepEqual([report.rows[0].cost, report.rows[0].otherCost], [5, 5]);
  assert.equal((await p.admin('settings')).spending.today, 5);
});

const paid = (s, body) => json(s, 200, { model: body.model, choices: [{ message: { content: 'x' } }], usage: { prompt_tokens: 1_000_000, completion_tokens: 0 } });
const prices = { big: { input: 4, output: 0 }, small: { input: 1, output: 0 } };
const say = (model, more) => ({ model, messages: [{ role: 'user', content: 'hi' }], ...more });

test('each provider has its own limit and shows what every model used', async () => {
  const [a, b] = [await provider(['big', 'small', 'free']), await provider(['big'])];
  for (const x of [a, b]) x.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'one', baseUrl: a.url, bearerToken: 'k' }, { name: 'two', baseUrl: b.url, bearerToken: 'k' }], { prices });
  const save = (limits) => p.admin('settings', { spending: { limits } });
  const ask = async (model, to = 'one') => (await p.send(say(model), `/m/${to}/v1/chat/completions`)).status;
  const limits = async () => (await p.admin('settings')).spending.limits;
  for (const [model, to] of [['big'], ['small'], ['small'], ['free'], ['big', 'two']]) assert.equal(await ask(model, to), 200);
  for (const bad of [[{ provider: 'gone', daily: 1 }], [{ provider: 5 }], [{ daily: 'x' }], [{ scope: 'only', models: [] }], [{ id: 'a' }, { id: 'a' }], 'x']) assert.equal((await save(bad)).status, 400, JSON.stringify(bad));
  assert.equal((await save([{ id: 'x1', provider: 'one', daily: 6, action: 'stop' }, { id: 'x2', provider: 'two' }, { id: 'x3', provider: '', monthly: 50 }])).status, 200);
  let l = await limits();
  assert.deepEqual(l.map((x) => [x.provider, x.today, x.month, x.reached, x.unpriced]), [['one', 6, 6, 'daily', 1], ['two', 4, 4, '', 0], ['', 10, 10, '', 1]]);
  assert.deepEqual(l[0].used.map((m) => [m.model, m.today, m.month, m.unpriced]), [['big', 4, 4, false], ['small', 2, 2, false], ['free', 0, 0, true]]);
  assert.deepEqual([await ask('big'), await ask('big', 'two')], [400, 200], 'only the provider over its limit is stopped');
  const r = await p.send(say('big'), '/m/one/v1/chat/completions');
  assert.match((await r.json()).error.message, /daily spending limit of \$6\.00 for one .*Other providers still work/);
  const item = (await p.admin('doctor')).items.find((i) => i.id === 'spending:x1');
  assert.deepEqual([item.state, item.area], ['bad', 'spending']);
  await p.admin('doctor', { fix: 'spending:x1' });
  assert.equal(await ask('small'), 200, 'allowed for today');
  await save([{ id: 'x1', provider: 'one', daily: 6, action: 'stop' }, { id: 'x2', provider: 'two', daily: 1, action: 'stop' }]);
  assert.deepEqual([await ask('small'), await ask('big', 'two')], [200, 400], 'changing one limit does not undo what you allowed for another');
  assert.equal((await p.admin('doctor')).items.find((i) => i.id === 'spending:x2').state, 'tip', 'a provider that is not in use is not a problem');
  assert.equal((await p.admin('doctor', { fix: 'spending:nope' })).status, 400);
  const gone = await fetch(`${p.base}/__chatflowai/providers/two`, { method: 'DELETE' });
  assert.equal(gone.status, 200);
  assert.deepEqual(p.config().spending.limits.map((x) => x.id), ['x1'], 'removing a provider removes its limit');
});

test('a limit can count only some models, or leave some out', async () => {
  const a = await provider(['big', 'small', 'free']);
  a.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], { prices });
  const save = (l) => p.admin('settings', { spending: { limits: [{ id: 'l', provider: 'a', action: 'stop', ...l }] } });
  const ask = async (model) => (await p.send(say(model))).status;
  for (const model of ['big', 'small']) assert.equal(await ask(model), 200);
  await save({ daily: 1, scope: 'except', models: ['big'] });
  const l = (await p.admin('settings')).spending.limits[0];
  assert.deepEqual([l.today, l.used.map((m) => m.model), l.scope, l.models], [1, ['small'], 'except', ['big']]);
  assert.deepEqual([await ask('big'), await ask('Big-2026-12-01'), await ask('small'), await ask('free')], [200, 200, 400, 400], 'a left out model keeps working, also with a date in its name');
  const sent = a.hits.length;
  assert.equal((await p.send(say('big', { models: ['big', 'small'] }))).status, 400, 'a left out model cannot fall back to a stopped one');
  assert.equal(a.hits.length, sent);
  await save({ daily: 4, scope: 'only', models: ['big'] });
  assert.deepEqual([await ask('big'), await ask('small'), await ask('free')], [400, 200, 200]);
});

test('a provider over its limit is skipped by backups and sharing', async () => {
  const [a, b, c] = [await provider(['big']), await provider(['big']), await provider(['big'])];
  for (const x of [a, b, c]) x.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }, { name: 'b', baseUrl: b.url, bearerToken: 'k', backup: true }, { name: 'c', baseUrl: c.url, bearerToken: 'k', backup: true }], { prices });
  const save = (limits) => p.admin('settings', { spending: { limits: limits.map((l) => ({ id: l.provider, action: 'stop', ...l })) } });
  const ask = async (more) => (await p.send(say('big', more))).status;
  const hits = () => [a, b, c].map((x) => x.hits.filter((h) => h.body?.messages?.[0]?.content === 'hi' && !h.body.max_tokens).length);
  assert.equal(await ask(), 200);
  await save([{ provider: 'a', daily: 1 }]);
  assert.equal(await ask(), 200);
  assert.deepEqual(hits(), [1, 1, 0], 'the backup takes over');
  assert.equal((await p.admin('doctor')).items.find((i) => i.id === 'spending:a').state, 'warn');
  await save([{ provider: 'a', daily: 1 }, { provider: 'b', daily: 1 }]);
  assert.equal(await ask(), 200);
  assert.deepEqual(hits(), [1, 1, 1], 'a backup over its limit is skipped too');
  assert.equal(await ask({ stream: false }), 200);
  let busy = 2;
  c.answer = (q, s, body) => (busy-- > 0 ? json(s, 503, { error: { message: 'overloaded' } }) : paid(s, body));
  assert.equal(await ask(), 200, 'a busy backup is tried again');
  assert.deepEqual(hits().slice(0, 2), [1, 1], 'never goes back to a provider over its limit');
  c.answer = (q, s) => json(s, 400, { error: { message: 'bad request', type: 'invalid_request_error' } });
  assert.equal(await ask(), 400);
  assert.deepEqual(hits().slice(0, 2), [1, 1]);
  c.answer = (q, s, body) => paid(s, body);
  await p.admin('settings', { sharing: 'requests' });
  for (let i = 0; i < 4; i++) assert.equal(await ask(), 200);
  assert.deepEqual(hits().slice(0, 2), [1, 1], 'sharing skips them as well');
  await save(['a', 'b', 'c'].map((name) => ({ provider: name, daily: 1 })));
  assert.equal(await ask(), 400);
  assert.equal((await p.last()).outcome, 'spending_limit');
});

test('a limit saved by an older version becomes one for all providers', async () => {
  const a = await provider(['big']);
  a.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], { prices, spending: { daily: 3, monthly: null, action: 'stop', scope: 'only', models: ['big'] } });
  assert.deepEqual([(await p.send(say('big'))).status, (await p.send(say('big'))).status], [200, 400]);
  const [l] = (await p.admin('settings')).spending.limits;
  assert.deepEqual([l.id, l.provider, l.daily, l.scope, l.models], ['main', '', 3, 'only', ['big']]);
});

test('the same model can have another price at each provider', async () => {
  const [a, b] = [await provider(['big']), await provider(['big'])];
  for (const x of [a, b]) x.answer = (q, s, body) => paid(s, body);
  const p = await proxy([{ name: 'one', baseUrl: a.url, bearerToken: 'k' }, { name: 'two', baseUrl: b.url, bearerToken: 'k' }], { prices: { big: { input: 4, output: 0 } } });
  for (const to of ['one', 'two']) assert.equal((await p.send(say('big'), `/m/${to}/v1/chat/completions`)).status, 200);
  const rows = (r) => Object.fromEntries(r.rows.map((x) => [x.provider, [x.cost, x.priceOnlyHere]]));
  const set = (price, provider) => p.admin('usage', { model: 'big', price, ...(provider ? { provider } : {}) });
  assert.deepEqual(rows(await set({ input: 1, output: 0 }, 'two')), { one: [4, false], two: [1, true] });
  await p.admin('settings', { spending: { limits: [{ id: 'o', provider: 'one' }, { id: 't', provider: 'two' }] } });
  assert.deepEqual((await p.admin('settings')).spending.limits.map((l) => l.today), [4, 1]);
  assert.deepEqual(rows(await set(null, 'two')), { one: [4, false], two: [4, false] }, 'removing it goes back to the shared price');
  await set({ input: 1, output: 0 }, 'two');
  assert.deepEqual(rows(await set({ input: 2, output: 0 })), { one: [2, false], two: [2, false] }, 'a price for every provider replaces the others');
  assert.deepEqual(p.config().providerPrices, {});
  await set({ input: 3, output: 0 }, 'one');
  assert.deepEqual(p.config().providerPrices.one.big.input, 3);
  assert.deepEqual(rows(await set(null)), { one: [null, false], two: [null, false] });
});
