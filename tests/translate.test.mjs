// tests/translate.test.mjs - Codex's Responses API translated to Chat Completions. Run: npm test
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createReplyTranslator, isRouteMissing, stripTaggedReasoning, toChatRequest } from '../src/translate.mjs';
import { data, json, provider, proxy, sse } from './helpers.mjs';

const user = (text) => ({ type: 'message', role: 'user', content: [{ type: 'input_text', text }] });
const events = (text) => text.split('\n\n').filter((b) => b.includes('data: {')).map((b) => JSON.parse(b.split('data: ')[1]));
const TOOLS = [
  { type: 'function', name: 'shell', description: 'run', strict: false, parameters: { type: 'object', properties: { cmd: { type: 'string' } } } },
  { type: 'custom', name: 'apply_patch', description: 'patch', format: { type: 'grammar', syntax: 'lark', definition: 'start: "x"' } },
  { type: 'namespace', name: 'mcp__files', description: '', tools: [{ type: 'function', name: 'read', description: 'r', parameters: { type: 'object', properties: {} } }] },
  { type: 'tool_search', execution: 'client', description: 'find', parameters: { type: 'object', properties: { query: { type: 'string' } } } },
  { type: 'web_search' },
];
const chunk = (delta, finish = null, extra = {}) => data({ model: 'm', choices: [{ index: 0, delta, finish_reason: finish }], ...extra });
const call = (index, id, name, args) => ({ tool_calls: [{ index, id, type: 'function', function: { name, arguments: args } }] });

async function chatOnly(answer) {
  const p = await provider(['m']);
  p.answer = (q, s, body) => (q.url.endsWith('/responses') ? json(s, 404, { error: { message: 'Invalid URL (POST /v1/responses)' } }) : answer(q, s, body));
  return p;
}

test('Codex works with a provider that only has Chat Completions', async () => {
  const a = await chatOnly((q, s) => sse(s,
    chunk({ reasoning_content: 'think' }), chunk({ content: 'Hel' }), chunk({ content: 'lo' }),
    chunk(call(0, 'c1', 'shell', '{"cmd":')), chunk({ tool_calls: [{ index: 0, function: { arguments: '"ls"}' } }] }),
    chunk(call(1, 'c2', 'apply_patch', '{"input":"*** Begin"}')), chunk(call(2, 'c3', 'mcp__files__read', '{}')), chunk(call(3, 'c4', 'tool_search', '{"query":"x"}')),
    chunk({}, 'tool_calls'), data({ model: 'm', choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, prompt_tokens_details: { cached_tokens: 4 } } }), 'data: [DONE]\n\n'));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const body = { model: 'm', stream: true, store: false, instructions: 'Be good', input: [user('hi')], tools: TOOLS, tool_choice: 'auto', parallel_tool_calls: false, reasoning: { effort: 'high' } };
  const r = await p.send(body, '/v1/responses');
  assert.equal(r.status, 200);
  const list = events(await r.text());
  const last = list.at(-1);
  assert.equal(last.type, 'response.completed');
  assert.deepEqual(last.response.output.map((o) => o.type), ['reasoning', 'message', 'function_call', 'custom_tool_call', 'function_call', 'tool_search_call']);
  const [, message, shell, patch, read, search] = last.response.output;
  assert.equal(message.content[0].text, 'Hello');
  assert.deepEqual([shell.call_id, shell.name, shell.arguments], ['c1', 'shell', '{"cmd":"ls"}']);
  assert.equal(patch.input, '*** Begin');
  assert.deepEqual([read.namespace, read.name], ['mcp__files', 'read']);
  assert.deepEqual([search.execution, search.arguments], ['client', { query: 'x' }]);
  assert.deepEqual(last.response.usage, { input_tokens: 10, input_tokens_details: { cached_tokens: 4 }, output_tokens: 5, output_tokens_details: { reasoning_tokens: 0 }, total_tokens: 15 });
  assert.equal(list.filter((e) => e.type === 'response.output_text.delta').map((e) => e.delta).join(''), 'Hello');
  const sent = a.hits.at(-1).body;
  assert.deepEqual(sent.messages, [{ role: 'system', content: 'Be good' }, { role: 'user', content: 'hi' }]);
  assert.deepEqual(sent.tools.map((t) => t.function.name), ['shell', 'apply_patch', 'mcp__files__read', 'tool_search']);
  assert.equal(sent.reasoning_effort, 'high');
  const summary = await p.last();
  assert.equal(summary.translated, 'chat');
  assert.deepEqual(summary.usage, { input: 10, cached: 4, output: 5 });
  await (await p.send(body, '/v1/responses')).text();
  assert.deepEqual(a.hits.map((h) => h.url.split('/').at(-1)), ['responses', 'completions', 'completions'], 'remembered after the first success');
});

test('tool calls and results are put in the order Chat Completions requires', () => {
  const reply = createReplyTranslator({ names: { get: () => null }, model: 'm' });
  reply.push(chunk({ reasoning_content: 'why' }));
  const reasoning = events(reply.push(chunk({ content: 'x' }))).find((e) => e.item?.type === 'reasoning').item;
  const { body } = toChatRequest({
    model: 'm', tools: TOOLS, input: [
      { type: 'message', role: 'developer', content: 'dev' }, user('go'), reasoning,
      { type: 'function_call', call_id: '1', name: 'shell', arguments: '{}' }, { type: 'function_call', call_id: '2', name: 'read', namespace: 'mcp__files', arguments: '{}' },
      user('meanwhile'),
      { type: 'function_call_output', call_id: '2', output: [{ type: 'input_text', text: 'two' }, { type: 'input_image', image_url: 'data:x' }] },
      { type: 'function_call_output', call_id: '1', output: 'one' },
      { type: 'custom_tool_call', call_id: '3', name: 'apply_patch', input: 'P' },
      { type: 'function_call_output', call_id: 'ghost', output: 'lost' },
    ],
  });
  assert.deepEqual(body.messages.map((m) => m.role), ['system', 'user', 'assistant', 'tool', 'tool', 'user', 'user', 'assistant', 'tool', 'user']);
  const [, , turn, one, two, image] = body.messages;
  assert.equal(turn.reasoning_content, 'why');
  assert.deepEqual(turn.tool_calls.map((c) => c.function.name), ['shell', 'mcp__files__read']);
  assert.deepEqual([one.content, two.content], ['one', 'two']);
  assert.equal(image.content[1].image_url.url, 'data:x');
  assert.match(body.messages[8].content, /no output/);
  assert.equal(JSON.parse(body.messages[7].tool_calls[0].function.arguments).input, 'P');
  const cleaned = JSON.parse(stripTaggedReasoning(Buffer.from(JSON.stringify({ input: [user('a'), reasoning] }))));
  assert.equal(cleaned.input.length, 1, 'our reasoning notes are never sent to a real Responses API');
});

test('settings the provider refuses are left out, and nothing else', async () => {
  const a = await chatOnly((q, s, body) => {
    if (body.reasoning_effort) return json(s, 400, { error: { message: 'Unsupported parameter: reasoning_effort' } });
    if ('parallel_tool_calls' in body) return json(s, 422, { error: { message: 'parallel_tool_calls: extra fields not permitted' } });
    sse(s, chunk({ content: 'ok' }, 'stop'), 'data: [DONE]\n\n');
  });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const r = await p.send({ model: 'm', stream: true, input: 'hi', tools: TOOLS, parallel_tool_calls: false, reasoning: { effort: 'xhigh' }, temperature: 1 }, '/v1/responses');
  assert.equal(events(await r.text()).at(-1).type, 'response.completed');
  const efforts = a.hits.slice(1).map((h) => h.body.reasoning_effort);
  assert.deepEqual(efforts, ['xhigh', 'high', undefined, undefined]);
  assert.equal(a.hits.at(-1).body.temperature, 1);
  assert.match((await p.last()).effort, /not supported/);
});

test('model blocking, retries and cut-off replies still apply when translating', async () => {
  let n = 0;
  const a = await chatOnly((q, s) => {
    n++;
    if (n === 1) return json(s, 503, { error: { message: 'busy' } });
    if (n === 2) return sse(s, chunk({ content: 'half' }));
    sse(s, data({ model: 'cheap', choices: [{ index: 0, delta: { content: 'x' } }] }));
  });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }], { maxModelSwapRetries: 0 });
  const cut = await (await p.send({ model: 'm', stream: true, input: 'hi' }, '/v1/responses')).text();
  assert.match(cut, /upstream_stream_interrupted/);
  assert.doesNotMatch(cut, /response\.completed/);
  const swapped = await p.send({ model: 'm', stream: true, input: 'hi' }, '/v1/responses');
  assert.equal(swapped.status, 422);
  assert.doesNotMatch(await swapped.text(), /"x"/);
});

test('non-streaming replies, unsupported requests and real errors', async () => {
  const a = await chatOnly((q, s, body) => (body.model === 'gone' ? json(s, 404, { error: { message: 'The model `gone-5.5` does not exist' } }) : json(s, 200, { model: 'm', choices: [{ index: 0, message: { role: 'assistant', content: 'hey' }, finish_reason: 'length' }], usage: { prompt_tokens: 1, completion_tokens: 2 } })));
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  const reply = await (await p.send({ model: 'm', input: 'hi' }, '/v1/responses')).json();
  assert.deepEqual([reply.status, reply.output[0].content[0].text, reply.incomplete_details.reason], ['incomplete', 'hey', 'max_output_tokens']);
  const refused = await p.send({ model: 'm', input: 'hi', previous_response_id: 'r' }, '/v1/responses');
  assert.equal(refused.status, 400);
  assert.match((await refused.json()).error.message, /previous_response_id/);
  const gone = await p.send({ model: 'gone', stream: true, input: 'hi' }, '/v1/responses');
  assert.equal(gone.status, 404);
  assert.match(await gone.text(), /does not exist/);
  assert.equal(isRouteMissing(404, '{"error":{"message":"The model `gpt-5.5` does not exist"}}'), false);
  assert.equal(isRouteMissing(500, 'not implemented (convert_request_failed)'), true);
  assert.equal(isRouteMissing(500, 'internal error'), false);
});

test('a provider with a real Responses API is left alone', async () => {
  const a = await provider();
  a.answer = (q, s) => json(s, 200, { model: 'm', object: 'response', output: [] });
  const p = await proxy([{ name: 'a', baseUrl: a.url, bearerToken: 'k' }]);
  await p.send({ model: 'm', input: 'hi' }, '/v1/responses');
  assert.deepEqual(a.hits.map((h) => h.url), ['/v1/responses']);
  assert.equal((await p.last()).translated, undefined);
});
