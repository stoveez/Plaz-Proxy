// tests/turns.test.mjs - long chats on providers with turn and session limits. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { countTurns, foldTurns } from '../src/turns.mjs';
import { data, json, provider, proxy, say, sse } from './helpers.mjs';

const responses = (n) => Array.from({ length: n }, (_, i) => [
  { type: 'message', role: 'user', content: [{ type: 'input_text', text: `ask ${i}` }] },
  { type: 'reasoning', summary: [], encrypted_content: 'secret' },
  { type: 'function_call', call_id: `c${i}`, name: 'shell', arguments: `{"n":${i}}` },
  { type: 'function_call_output', call_id: `c${i}`, output: `result ${i}` },
  { type: 'message', role: 'assistant', content: [{ type: 'output_text', text: `answer ${i}` }] },
]).flat();
const claude = (n) => Array.from({ length: n }, (_, i) => [
  { role: 'user', content: i ? [{ type: 'tool_result', tool_use_id: `t${i - 1}`, content: `result ${i - 1}` }] : 'go' },
  { role: 'assistant', content: [{ type: 'text', text: `step ${i}` }, { type: 'tool_use', id: `t${i}`, name: 'Bash', input: { n: i } }] },
]).flat();

function pairsAreWhole(list) {
  const calls = new Set();
  for (const item of list) {
    if (item.type === 'function_call') calls.add(item.call_id);
    if (item.type === 'function_call_output') assert.ok(calls.delete(item.call_id), 'every output follows its call');
    for (const b of Array.isArray(item.content) ? item.content : []) {
      if (b.type === 'tool_use') calls.add(b.id);
      if (b.type === 'tool_result') assert.ok(calls.delete(b.tool_use_id));
    }
  }
}

test('old turns are relabelled, nothing is lost, and tool pairs stay whole', () => {
  for (const [body, words] of [[{ instructions: 'x', input: responses(100) }, ['ask 0', 'answer 0', 'result 0', '{\\"n\\":0}']], [{ system: 'x', messages: claude(100) }, ['step 0', 'result 0', '{\\"n\\":0}']]]) {
    const { json: out, folded } = foldTurns(body, 80);
    assert.ok(countTurns(out) <= 80 && countTurns(out) >= 40, `${countTurns(out)} turns left`);
    assert.equal(countTurns(out) + folded, countTurns(body));
    const text = JSON.stringify(out);
    for (const word of words) assert.ok(text.includes(word), word);
    for (let i = 0; i < 99; i++) assert.ok(text.includes(`result ${i}`));
    pairsAreWhole(out.input || out.messages);
  }
  assert.equal(foldTurns({ input: responses(10) }, 80), null);
  assert.equal(foldTurns({ input: 'hi' }, 0), null);
});

test('the folded part stays the same from one request to the next, so caching keeps working', () => {
  const head = (n) => JSON.stringify(foldTurns({ input: responses(n) }, 80).json.input.slice(0, 60));
  assert.equal(head(61), head(62));
  const few = foldTurns({ input: responses(100) }, 0).json;
  assert.ok(countTurns(few) >= 4 && countTurns(few) <= 6);
});

const limited = (limit, how) => async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => {
    const turns = countTurns(body);
    if (turns < limit) return body.stream ? sse(s, say('m', 'ok'), 'data: [DONE]\n\n') : json(s, 200, { model: 'm', output: [] });
    const error = { code: 'session_turn_limit_exceeded', message: `This conversation has reached ${limit} model turns.` };
    if (how === 'sse') return sse(s, `event: error\n${data({ type: 'error', error })}`);
    json(s, 400, { error });
  };
  return a;
};

for (const how of ['http', 'sse']) {
  test(`a chat past the provider's turn limit goes through (${how} error)`, async () => {
    const a = await limited(100, how)();
    const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
    const send = (n) => p.send({ model: 'm', stream: true, messages: claude(n) }, '/v1/chat/completions');
    const r = await send(70);
    assert.equal(r.status, 200);
    assert.match(await r.text(), /ok/);
    assert.equal(a.hits.length, 2);
    assert.ok((await p.last()).foldedTurns > 0);
    await (await send(71)).text();
    assert.equal(a.hits.length, 3, 'the limit is remembered, so the next request is right first time');
  });
}

test('a stricter limit than reported is folded further, and the fix can be switched off', async () => {
  const a = await limited(30, 'http')();
  const strict = a.answer;
  a.answer = (q, s, body) => (countTurns(body) < 30 ? strict(q, s, body) : json(s, 400, { error: { code: 'session_turn_limit_exceeded', message: 'limit' } }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  assert.equal((await p.send({ model: 'm', input: responses(100) }, '/v1/responses')).status, 200);
  assert.ok(a.hits.length <= 5);
  await p.admin('settings', { fixTurnLimits: false });
  assert.equal((await p.send({ model: 'm', input: responses(100) }, '/v1/responses')).status, 400);
});

test('a session that ran out of requests continues under a new session id', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => (body.prompt_cache_key === 'chat-1' ? json(s, 400, { error: { code: 'session_request_limit_exceeded', message: 'This session has reached the limit of 100 requests.' } }) : json(s, 200, { model: 'm', output: [] }));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const send = (key) => p.send({ model: 'm', input: 'hi', prompt_cache_key: key }, '/v1/responses');
  assert.equal((await send('chat-1')).status, 200);
  assert.equal((await send('chat-1')).status, 200);
  const keys = a.hits.map((h) => h.body.prompt_cache_key);
  assert.equal(keys.length, 3);
  assert.equal(keys[1], keys[2], 'the new id is kept for the rest of the chat');
  assert.equal((await send('chat-2')).status, 200);
  assert.equal(a.hits.at(-1).body.prompt_cache_key, 'chat-2');
});
