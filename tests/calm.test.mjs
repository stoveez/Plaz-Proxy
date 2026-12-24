// tests/calm.test.mjs - no needless requests, and the right API for each provider. Run: npm test
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { closers, json, proxy, sleep, sse, data, tmp } from './helpers.mjs';

async function counted({ list = true, chat, responses } = {}) {
  const p = { hits: [], list, chat, responses };
  const server = http.createServer((q, s) => {
    let raw = '';
    q.on('data', (c) => (raw += c));
    q.on('end', () => {
      const route = `${q.method} ${q.url.split('?')[0].replace(/^\/v1/, '')}`;
      p.hits.push(route);
      const body = raw ? JSON.parse(raw) : {};
      if (route === 'GET /models') return p.list && !q.headers.authorization ? json(s, 401, { error: { message: 'no key' } }) : p.list ? json(s, 200, { data: [{ id: 'm' }] }) : json(s, 404, { error: { message: 'nope' } });
      if (route === 'POST /chat/completions' && p.chat) return p.chat(s, body);
      if (route === 'POST /responses' && p.responses) return p.responses(s, body);
      return json(s, 404, { error: { message: 'nope' } });
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => { server.close(); server.closeAllConnections(); });
  p.url = `http://127.0.0.1:${server.address().port}/v1`;
  p.count = (route) => p.hits.filter((h) => h === route).length;
  return p;
}
const chatOk = (s, body) => (body.stream ? sse(s, data({ model: 'm', choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: 'stop' }] }), 'data: [DONE]\n\n') : json(s, 200, { model: 'm', choices: [{ message: { role: 'assistant', content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 1, completion_tokens: 1 } }));
const refuse = (message) => (s) => json(s, 403, { error: { message } });
const ask = { model: 'm', input: [{ role: 'user', content: 'hi' }] };
const mode = (name, p, more) => ({ name, baseUrl: p.url, bearerToken: `sk-${name}-123456789`, ...more });

test('a quiet Plaz asks each provider once, not every time it looks', async () => {
  const [a, b] = [await counted(), await counted({ list: false })];
  await proxy([mode('a', a, { extraKeys: ['sk-two-123456789'] }), mode('b', b)], {}, { CHATFLOWAI_WATCH_MS: '300', CHATFLOWAI_WATCH_CONFIRM_MS: '300' });
  for (let i = 0; i < 60 && !a.hits.length; i++) await sleep(200);
  await sleep(4000);
  assert.deepEqual(a.hits, ['GET /models']);
  assert.ok(b.hits.length <= 3 && b.hits.every((h) => h === 'GET /models'), b.hits.join());
});

test('looking for problems by hand still checks every key', async () => {
  const a = await counted();
  const p = await proxy([mode('a', a, { extraKeys: ['sk-two-123456789'] })]);
  assert.match((await p.admin('doctor')).items.find((i) => i.id === 'provider:a').detail, /All 2 keys work/);
  assert.equal(a.count('GET /models'), 3);
});

test('a busy provider is not flooded', async () => {
  const a = await counted({ chat: (s) => json(s, 429, { error: { message: 'Too many requests', code: 'rate_limit_exceeded' } }) });
  const p = await proxy([mode('a', a)], { maxRetryAttempts: 8 });
  const chat = { model: 'm', messages: [{ role: 'user', content: 'hi' }] };
  assert.equal((await p.send(chat)).status, 429);
  assert.equal(a.count('POST /chat/completions'), 8);
  assert.equal((await p.send(chat)).status, 429);
  assert.equal(a.count('POST /chat/completions'), 12, 'an app that asks again right away gets fewer tries');
});

test('a provider that refuses Responses is asked through Chat Completions', async () => {
  for (const stream of [false, true]) {
    const a = await counted({ responses: refuse('Forbidden'), chat: chatOk });
    const p = await proxy([mode('a', a)]);
    for (let i = 0; i < 2; i++) {
      const r = await p.send({ ...ask, stream }, '/a/opencode/v1/responses');
      const text = await r.text();
      assert.equal(r.status, 200, text);
      assert.match(text, /hi/);
    }
    assert.deepEqual([a.count('POST /responses'), a.count('POST /chat/completions')], [1, 2], 'it remembers');
    assert.deepEqual(Object.values(p.config().routes)[0], { chat: true, responses: false });
  }
});

test('when neither works, the first answer is what the app gets', async () => {
  for (const chat of [refuse('chat says no'), (s) => json(s, 503, { error: { message: 'busy' } }), (s) => json(s, 400, { error: { message: 'bad' } })]) {
    for (const stream of [false, true]) {
      const a = await counted({ responses: refuse('This group cannot use it'), chat });
      const p = await proxy([mode('a', a)]);
      for (let i = 0; i < 2; i++) {
        const r = await p.send({ ...ask, stream }, '/a/opencode/v1/responses');
        assert.equal(r.status, 403);
        assert.match(await r.text(), /This group cannot use it/);
      }
      assert.deepEqual([a.count('POST /responses'), a.count('POST /chat/completions')], [2, 1]);
      assert.match((await p.last()).error, /This group cannot use it/, 'the reason is shown in Plaz');
      assert.equal(p.config().routes, undefined);
    }
  }
});

test('a refused key or a coding-app rule is never sent twice', async () => {
  const page = (s) => { s.writeHead(403, { 'content-type': 'text/plain' }); s.end('<html>blocked</html>'); };
  for (const message of ['Your API key is disabled', 'client_not_allowed', 'web page']) {
    const a = await counted({ responses: message === 'web page' ? page : refuse(message), chat: chatOk });
    const p = await proxy([mode('a', a)]);
    assert.equal((await p.send(ask, '/v1/responses')).status, 403);
    assert.equal(a.count('POST /chat/completions'), 0, message);
  }
});

test('OpenCode goes back to Chat Completions after leaving a provider that needs Responses', async () => {
  const [x, y] = [await counted({ chat: refuse('This service does not support /v1/chat/completions'), responses: (s) => json(s, 200, { model: 'm', output: [] }) }), await counted({ chat: chatOk })];
  const home = fs.mkdtempSync(path.join(tmp, 'oc-'));
  const file = path.join(home, '.config', 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{}');
  const p = await proxy([mode('needs', x), mode('normal', y)], {}, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: '', OPENCODE_CONFIG: '' });
  const kinds = () => Object.fromEntries(Object.values(JSON.parse(fs.readFileSync(file, 'utf8')).provider || {}).map((e) => [e.name, e.npm]));
  const until = async (want) => { for (let i = 0; i < 40 && JSON.stringify(kinds()) !== JSON.stringify(want); i++) await sleep(100); assert.deepEqual(kinds(), want); };
  assert.equal((await p.admin('settings', { app: 'opencode', action: 'connect' })).status, 200);
  await p.send({ model: 'm', messages: [{ role: 'user', content: 'hi' }] }, '/a/opencode/v1/chat/completions');
  await until({ 'needs (Plaz)': '@ai-sdk/openai', 'normal (Plaz)': '@ai-sdk/openai-compatible' });
  await p.admin('mode', { name: 'normal' });
  await until({ 'normal (Plaz)': '@ai-sdk/openai-compatible', 'needs (Plaz)': '@ai-sdk/openai' });
  await p.admin('mode', { name: 'needs' });
  await until({ 'needs (Plaz)': '@ai-sdk/openai', 'normal (Plaz)': '@ai-sdk/openai-compatible' });
});

test('the request type can be picked for each provider', async () => {
  const x = await counted({ chat: chatOk, responses: (s, body) => (body.stream ? sse(s, data({ type: 'response.completed', response: { model: 'm', output: [] } })) : json(s, 200, { model: 'm', output: [] })) });
  const home = fs.mkdtempSync(path.join(tmp, 'oc-'));
  const file = path.join(home, '.config', 'opencode', 'opencode.json');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, '{}');
  const p = await proxy([mode('x', x)], {}, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: '', OPENCODE_CONFIG: '' });
  const npm = () => JSON.parse(fs.readFileSync(file, 'utf8')).provider?.plaz?.npm;
  const until = async (want) => { for (let i = 0; i < 40 && npm() !== want; i++) await sleep(100); assert.equal(npm(), want); };
  const used = async () => { const before = x.hits.length; assert.equal((await p.send(ask, '/v1/responses')).status, 200); return x.hits.slice(before).filter((h) => h.startsWith('POST')).join(); };
  const shown = async () => { const m = (await p.admin('providers')).modes[0]; return [m.api, m.apiNow]; };
  await p.admin('settings', { app: 'opencode', action: 'connect' });
  await until('@ai-sdk/openai-compatible');
  assert.deepEqual([await used(), await shown()], ['POST /responses', ['auto', null]]);
  assert.equal((await p.admin('providers', { name: 'x', api: 'chat' })).status, 200);
  assert.deepEqual([await used(), await shown()], ['POST /chat/completions', ['chat', 'chat']]);
  await p.admin('providers', { name: 'x', api: 'responses' });
  await until('@ai-sdk/openai');
  assert.deepEqual([await used(), await shown()], ['POST /responses', ['responses', 'responses']]);
  await p.admin('providers', { name: 'x', api: 'chat' });
  await until('@ai-sdk/openai-compatible');
  assert.equal((await p.admin('providers', { name: 'x', api: 'nope' })).status, 400);
  await p.admin('providers', { name: 'x', rotateKeys: true });
  assert.deepEqual(await shown(), ['chat', 'chat'], 'other changes keep it');
  await p.admin('providers', { name: 'x', api: 'auto' });
  assert.deepEqual([await used(), await shown(), p.config().modes[0].api], ['POST /responses', ['auto', null], undefined]);
});

test('a running request can be stopped, and the app cannot send it again right away', async () => {
  let closed = 0;
  const busy = (s) => json(s, 503, { error: { message: 'busy' } });
  const slow = (s) => { s.writeHead(200, { 'content-type': 'text/event-stream' }); s.write(data({ model: 'm', choices: [{ index: 0, delta: { content: 'half' } }] })); s.on('close', () => closed++); };
  const silent = (s) => { s.on('close', () => closed++); };
  for (const [name, answer, stream, early] of [['busy', busy, false], ['busy', busy, true], ['busy', busy, true, true], ['slow', slow, true], ['silent', silent, false], ['silent', silent, true]]) {
    for (const route of ['/v1/chat/completions', ...(name === 'slow' ? [] : ['/v1/responses'])]) {
      const a = await counted({ chat: answer, responses: answer });
      const p = await proxy([mode('a', a)], { backoffInitialMs: 200, backoffMaxMs: 300, earlyHeadersGraceMs: early ? 50 : 5000 });
      const body = { model: 'm', stream, ...(route.endsWith('responses') ? { input: 'hi' } : { messages: [{ role: 'user', content: 'hi' }] }) };
      const reply = p.send(body, route).then(async (r) => [r.status, await r.text()]);
      let live = [];
      for (let i = 0; i < 40 && !live.length; i++) { await sleep(50); live = (await p.admin('health')).running; }
      await sleep(500);
      const before = closed;
      assert.equal((await p.admin('requests/stop', { id: live[0].id })).stopped, 1);
      const [status, text] = await reply;
      const label = [name, stream, route].join(' ');
      assert.match(text, /You stopped this request/, label);
      if (!stream) assert.equal(status, 400, label);
      if (route.endsWith('responses') && status === 200) assert.match(text, /response\.failed/, label);
      assert.equal((await p.last()).outcome, 'stopped_by_you', label);
      await sleep(100);
      if (name !== 'busy') assert.equal(closed, before + 1, `${label}: the provider connection is closed`);
      const sent = a.hits.length;
      const again = await p.send(body, route);
      assert.equal(again.status, 400, label);
      assert.match(await again.text(), /You stopped this request/);
      await sleep(400);
      assert.equal(a.hits.length, sent, `${label}: nothing more is sent`);
      assert.equal((await p.admin('requests/stop', { id: live[0].id })).stopped, 0);
      assert.equal((await p.admin('health')).running.length, 0);
    }
  }
});

test('stopping one request leaves the others alone, and all can be stopped at once', async () => {
  const a = await counted({ chat: (s, body) => { if (body.messages[0].content === 'fast') return chatOk(s, body); } });
  const p = await proxy([mode('a', a)]);
  const say = (content) => p.send({ model: 'm', messages: [{ role: 'user', content }] }).then((r) => r.status);
  const list = [say('one'), say('two'), say('three')];
  for (let i = 0; i < 40 && (await p.admin('health')).running.length < 3; i++) await sleep(50);
  const [first] = (await p.admin('health')).running;
  await p.admin('requests/stop', { id: first.id });
  await sleep(100);
  assert.equal((await p.admin('health')).running.length, 2);
  assert.equal(await say('fast'), 200);
  assert.equal((await p.admin('requests/stop', { all: true })).stopped, 2);
  assert.deepEqual(await Promise.all(list), [400, 400, 400]);
  assert.equal((await p.admin('requests/stop', { id: 'nope' })).stopped, 0);
});

test('OpenCode keeps every thinking level with Chat Completions', async () => {
  for (const section of ['provider', 'providers']) {
    const home = fs.mkdtempSync(path.join(tmp, 'oc-'));
    const file = path.join(home, '.config', 'opencode', 'opencode.json');
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const custom = section === 'provider' ? { quick: { reasoningEffort: 'low' } } : [{ id: 'quick', settings: { reasoningEffort: 'low' } }];
    fs.writeFileSync(file, JSON.stringify({ [section]: { plaz: { name: 'x (Plaz)', models: { 'gpt-6-sol': { name: 'gpt-6-sol', variants: custom } } } } }));
    const x = await counted({ chat: chatOk });
    const ids = ['codex/gpt-6.3-astra', 'gpt-6-sol', 'gpt-6-luna-mini', 'gpt-5.4-pro', 'gpt-5.3-codex', 'gpt-4o', 'gpt-image-2', 'claude-opus-5.6'];
    const p = await proxy([mode('x', x, { allowedModels: ids })], { blockedModels: [] }, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: '', OPENCODE_CONFIG: '' });
    const read = () => JSON.parse(fs.readFileSync(file, 'utf8'));
    const models = () => read()[section].plaz.models;
    const names = (m) => (Array.isArray(models()[m].variants) ? models()[m].variants.map((v) => v.id) : Object.keys(models()[m].variants || {})).join();
    const until = async (ready) => { for (let i = 0; i < 40 && !ready(); i++) await sleep(100); assert.ok(ready(), JSON.stringify(read())); };
    await p.admin('settings', { app: 'opencode', action: 'connect' });
    await until(() => models()['codex/gpt-6.3-astra']);
    assert.equal(names('codex/gpt-6.3-astra'), 'low,medium,high,xhigh,max', 'astra always thinks');
    assert.equal(names('gpt-6-sol'), 'quick', 'levels set by hand stay');
    assert.deepEqual([names('gpt-6-luna-mini'), names('gpt-5.4-pro'), names('gpt-5.3-codex')], ['none,low,medium,high,xhigh,max', 'medium,high,xhigh', 'none,low,medium,high,xhigh']);
    assert.deepEqual([names('gpt-4o'), names('gpt-image-2'), names('claude-opus-5.6')], ['', '', '']);
    const level = section === 'provider' ? models()['codex/gpt-6.3-astra'].variants.xhigh : models()['codex/gpt-6.3-astra'].variants[3].settings;
    assert.deepEqual(level, { reasoningEffort: 'xhigh' });
    fs.writeFileSync(file, JSON.stringify({ ...read(), model: { providerID: 'plaz', model: 'codex/gpt-6.3-astra', variant: 'xhigh' } }));
    await p.admin('providers', { name: 'x', api: 'responses' });
    await until(() => JSON.stringify(models()['codex/gpt-6.3-astra']).includes('reasoningSummary'));
    assert.deepEqual([names('codex/gpt-6.3-astra'), names('gpt-6-sol'), read().model.variant], ['low,medium,high,xhigh,max', 'quick', 'xhigh']);
    await p.admin('providers', { name: 'x', api: 'chat' });
    await until(() => !JSON.stringify(models()['codex/gpt-6.3-astra']).includes('reasoningSummary'));
    assert.equal(read().model.variant, 'xhigh');
  }
});

test('the request says so when a high level had to be lowered', async () => {
  const x = await counted({ chat: (s, body) => (body.reasoning_effort === 'xhigh' ? json(s, 400, { error: { message: "Invalid value for reasoning_effort: 'xhigh'" } }) : chatOk(s, body)) });
  const p = await proxy([mode('x', x, { translateResponses: 'always' })]);
  assert.equal((await p.send({ ...ask, reasoning: { effort: 'xhigh' } }, '/v1/responses')).status, 200);
  assert.equal((await p.last()).effort, 'high (xhigh not supported)');
});
