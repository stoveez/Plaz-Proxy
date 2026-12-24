// bridge.test.mjs - tests/bridge.test.mjs - checks that every app can use every kind of provider
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { data, json, provider, proxy, sleep, sse, tmp } from './helpers.mjs';
import { chatToMessages, convertRequest, formatOf, geminiToChat, guessTokens, messagesToChat, orderFor, readGeminiPath } from '../src/bridge.mjs';
import { createToolNames } from '../src/translate.mjs';

const mode = (name, p, more = {}) => ({ name, baseUrl: p.url, bearerToken: `key-${name}-1234567890`, ...more });
const missing = (s) => json(s, 404, { error: { message: 'Invalid URL', type: 'invalid_request_error' } });
const events = (text) => text.split('\n\n').map((e) => /^data: (.*)$/m.exec(e)?.[1]).filter((d) => d && d !== '[DONE]').map((d) => JSON.parse(d));
const tool = { type: 'function', function: { name: 'look', description: 'Look', parameters: { type: 'object', properties: { at: { type: 'string' } } } } };
const claudeStream = (model, blocks, stop = 'end_turn') => [
  data({ type: 'message_start', message: { id: 'msg_1', model, usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 1 } } }),
  ...blocks.flatMap((b, index) => [
    data({ type: 'content_block_start', index, content_block: b.start }),
    ...b.deltas.map((delta) => data({ type: 'content_block_delta', index, delta })),
    data({ type: 'content_block_stop', index }),
  ]),
  data({ type: 'message_delta', delta: { stop_reason: stop }, usage: { output_tokens: 7 } }),
  data({ type: 'message_stop' }),
];
const words = (text) => ({ start: { type: 'text', text: '' }, deltas: [{ type: 'text_delta', text }] });

test('the order of formats follows what is known about a provider', () => {
  assert.deepEqual(orderFor('chat'), ['chat', 'responses', 'messages']);
  assert.deepEqual(orderFor('gemini'), ['chat', 'responses', 'messages']);
  assert.deepEqual(orderFor('messages', { support: { messages: false, chat: true } }), ['chat', 'responses', 'messages']);
  assert.deepEqual(orderFor('responses', { fixed: 'messages' }), ['messages']);
  assert.equal(formatOf('/v1/messages?beta=true'), 'messages');
  assert.deepEqual(readGeminiPath('/v1beta/models/gpt-6-sol:streamGenerateContent?alt=sse'), { model: 'gpt-6-sol', action: 'streamGenerateContent', url: '/v1/gemini' });
  assert.equal(readGeminiPath('/v1/models/x'), null);
});

test('a chat app works with a provider that only has Claude Messages', async () => {
  const a = await provider(['claude-opus-5-6']);
  a.answer = (q, s, body) => {
    if (!q.url.endsWith('/messages')) return missing(s);
    if (!body.stream) return json(s, 200, { id: 'msg_1', type: 'message', role: 'assistant', model: body.model, content: [{ type: 'text', text: 'hello' }], stop_reason: 'end_turn', usage: { input_tokens: 10, cache_read_input_tokens: 90, output_tokens: 7 } });
    return sse(s, ...claudeStream(body.model, [words('hel'), { start: { type: 'tool_use', id: 'toolu_1', name: 'look', input: {} }, deltas: [{ type: 'input_json_delta', partial_json: '{"at":' }, { type: 'input_json_delta', partial_json: '"x"}' }] }], 'tool_use'));
  };
  const p = await proxy([mode('a', a)]);
  const ask = { model: 'claude-opus-5-6', messages: [{ role: 'system', content: 'be kind' }, { role: 'user', content: 'hi' }], tools: [tool] };
  const whole = await (await p.send(ask)).json();
  assert.equal(whole.choices[0].message.content, 'hello');
  assert.deepEqual([whole.usage.prompt_tokens, whole.usage.prompt_tokens_details.cached_tokens], [100, 90]);
  const sent = a.hits.at(-1);
  assert.equal(sent.headers['anthropic-version'], '2023-06-01');
  assert.equal(sent.body.system[0].text, 'be kind');
  assert.equal(sent.body.tools[0].input_schema.type, 'object');
  assert.ok(sent.body.max_tokens > 0);
  const text = await (await p.send({ ...ask, stream: true })).text();
  const got = events(text);
  assert.equal(got.map((e) => e.choices?.[0]?.delta?.tool_calls?.[0]?.function?.arguments || '').join(''), '{"at":"x"}');
  assert.equal(got.find((e) => e.choices?.[0]?.finish_reason).choices[0].finish_reason, 'tool_calls');
  assert.match(text, /\[DONE\]/);
  assert.deepEqual(a.hits.map((h) => h.url.replace('/v1', '')), ['/chat/completions', '/responses', '/messages', '/messages'], 'it remembers what works');
  const last = await p.last();
  assert.deepEqual([last.translated, last.usage.input, last.usage.cached, last.servedModel], ['messages', 100, 90, 'claude-opus-5-6']);
});

test('Claude Code works with a provider that only has Chat Completions, thinking and tools included', async () => {
  const a = await provider(['gpt-6-sol']);
  a.answer = (q, s, body) => {
    if (!q.url.endsWith('/chat/completions')) return missing(s);
    if (body.messages.at(-1).role === 'tool') return sse(s, data({ model: body.model, choices: [{ index: 0, delta: { content: 'done' }, finish_reason: 'stop' }], usage: { prompt_tokens: 50, completion_tokens: 5 } }), 'data: [DONE]\n\n');
    const c = (delta, finish_reason = null) => data({ model: body.model, choices: [{ index: 0, delta, finish_reason }] });
    return sse(s, c({ reasoning_content: 'hmm' }), c({ tool_calls: [{ index: 0, id: 'call_1', function: { name: 'look', arguments: '{"at"' } }] }), c({ tool_calls: [{ index: 1, id: 'call_2', function: { name: 'look', arguments: '{"at":"b"}' } }] }), c({ tool_calls: [{ index: 0, function: { arguments: ':"a"}' } }] }), c({}, 'tool_calls'), 'data: [DONE]\n\n');
  };
  const p = await proxy([mode('a', a)]);
  const ask = { model: 'gpt-6-sol', max_tokens: 1000, stream: true, system: [{ type: 'text', text: 'x-anthropic-billing-header: cc=1' }, { type: 'text', text: 'rules' }], tools: [{ name: 'look', input_schema: { type: 'object' } }], messages: [{ role: 'user', content: 'go' }], thinking: { type: 'adaptive' }, output_config: { effort: 'max' } };
  const got = events(await (await p.send(ask, '/v1/messages')).text());
  const starts = got.filter((e) => e.type === 'content_block_start');
  assert.deepEqual(starts.map((e) => [e.index, e.content_block.type, e.content_block.id]), [[0, 'thinking', undefined], [1, 'tool_use', 'call_1'], [2, 'tool_use', 'call_2']]);
  assert.deepEqual(got.filter((e) => e.type === 'content_block_stop').map((e) => e.index), [0, 1, 2]);
  const input = (index) => got.filter((e) => e.index === index && e.delta?.partial_json).map((e) => e.delta.partial_json).join('');
  assert.deepEqual([input(1), input(2)], ['{"at":"a"}', '{"at":"b"}'], 'calls that arrive mixed up are put in order');
  assert.equal(got.find((e) => e.type === 'message_delta').delta.stop_reason, 'tool_use');
  assert.deepEqual(a.hits.at(-1).body.messages[0], { role: 'system', content: 'rules' });
  assert.equal(a.hits.at(-1).body.reasoning_effort, 'max');
  const signature = got.find((e) => e.delta?.type === 'signature_delta').delta.signature;
  const next = { ...ask, messages: [...ask.messages, { role: 'assistant', content: [{ type: 'thinking', thinking: 'hmm', signature }, { type: 'tool_use', id: 'call_1', name: 'look', input: { at: 'a' } }, { type: 'tool_use', id: 'call_2', name: 'look', input: { at: 'b' } }] }, { role: 'user', content: [{ type: 'tool_result', tool_use_id: 'call_2', content: 'B' }, { type: 'tool_result', tool_use_id: 'call_1', content: [{ type: 'text', text: 'A' }], is_error: true }] }] };
  const reply = events(await (await p.send(next, '/v1/messages')).text());
  assert.equal(reply.map((e) => e.delta?.text || '').join(''), 'done');
  const sent = a.hits.at(-1).body.messages;
  assert.equal(sent[2].reasoning_content, 'hmm');
  assert.deepEqual(sent.slice(3).map((m) => [m.tool_call_id, m.content]), [['call_1', 'Error: A'], ['call_2', 'B']]);
  const count = await (await p.send({ ...ask, stream: undefined }, '/v1/messages/count_tokens')).json();
  assert.ok(count.input_tokens > 5);
});

test('signed thinking and encrypted reasoning survive the trip through other apps', async () => {
  const claude = await provider(['claude-opus-5-6']);
  claude.answer = (q, s, body) => (q.url.endsWith('/messages') ? sse(s, ...claudeStream(body.model, [{ start: { type: 'thinking', thinking: '' }, deltas: [{ type: 'thinking_delta', thinking: 'deep' }, { type: 'signature_delta', signature: 'SIG' }] }, { start: { type: 'tool_use', id: 'toolu_9', name: 'look', input: {} }, deltas: [] }], 'tool_use')) : missing(s));
  const p = await proxy([mode('c', claude)]);
  const ask = { model: 'claude-opus-5-6', stream: true, input: [{ role: 'user', content: 'go' }], reasoning: { effort: 'high' }, tools: [{ type: 'function', name: 'look', parameters: { type: 'object' } }] };
  const got = events(await (await p.send(ask, '/v1/responses')).text());
  const { output } = got.find((e) => e.type === 'response.completed').response;
  assert.deepEqual(output.map((o) => o.type), ['reasoning', 'function_call']);
  await (await p.send({ ...ask, input: [...ask.input, ...output, { type: 'function_call_output', call_id: 'toolu_9', output: 'ok' }] }, '/v1/responses')).text();
  const { messages, thinking, output_config, temperature } = claude.hits.at(-1).body;
  assert.deepEqual(messages[1].content[0], { type: 'thinking', thinking: 'deep', signature: 'SIG' });
  assert.deepEqual([thinking.type, output_config.effort, temperature], ['adaptive', 'high', undefined]);

  const gpt = await provider(['gpt-6-sol']);
  gpt.answer = (q, s, body) => (q.url.endsWith('/responses') ? sse(s, data({ type: 'response.created', response: { model: body.model } }), data({ type: 'response.output_item.done', output_index: 0, item: { id: 'rs_1', type: 'reasoning', summary: [{ type: 'summary_text', text: 'why' }], encrypted_content: 'ENC' } }), data({ type: 'response.output_item.done', output_index: 1, item: { id: 'fc_1', type: 'function_call', call_id: 'call_1', name: 'look', arguments: '{}' } }), data({ type: 'response.completed', response: { model: body.model, status: 'completed', output: [], usage: { input_tokens: 5, output_tokens: 2 } } })) : missing(s));
  const g = await proxy([mode('g', gpt)]);
  const chat = { contents: [{ role: 'user', parts: [{ text: 'go' }] }], tools: [{ functionDeclarations: [{ name: 'look', parameters: { type: 'OBJECT', properties: { at: { type: 'STRING', nullable: true } } } }] }] };
  const to = '/v1beta/models/gpt-6-sol:streamGenerateContent?alt=sse';
  const parts = events(await (await g.send(chat, to)).text()).flatMap((e) => e.candidates[0].content.parts);
  const call = parts.find((x) => x.functionCall);
  assert.equal(call.functionCall.id, 'call_1');
  await (await g.send({ ...chat, contents: [...chat.contents, { role: 'model', parts: [call] }, { role: 'user', parts: [{ functionResponse: { id: 'call_1', name: 'look', response: { output: 'seen' } } }] }] }, to)).text();
  const sent = gpt.hits.at(-1).body;
  assert.deepEqual(sent.input.map((i) => i.type), ['message', 'reasoning', 'function_call', 'function_call_output']);
  assert.equal(sent.input[1].encrypted_content, 'ENC');
  assert.equal(sent.input[3].output, 'seen');
  assert.deepEqual(sent.tools[0].parameters.properties.at.type, ['string', 'null']);
  assert.equal(sent.store, false);
});

test('Gemini apps get answers, errors and waiting signs in the shape they can read', async () => {
  const a = await provider(['gpt-6-sol']);
  let turn = 0;
  a.answer = async (q, s, body) => {
    if (!q.url.endsWith('/chat/completions')) return missing(s);
    if (body.messages.at(-1).content === 'fail') return json(s, 400, { error: { message: 'too long', code: 'context_length_exceeded' } });
    if (!turn++) return json(s, 503, { error: { message: 'busy' } });
    return body.stream ? sse(s, ': hello\n\n', data({ model: body.model, choices: [{ index: 0, delta: { content: 'hi' }, finish_reason: null }] }), data({ model: body.model, choices: [{ index: 0, delta: {}, finish_reason: 'length' }], usage: { prompt_tokens: 9, completion_tokens: 3 } }), 'data: [DONE]\n\n') : json(s, 200, { model: body.model, choices: [{ message: { content: 'hi' }, finish_reason: 'stop' }], usage: { prompt_tokens: 9, completion_tokens: 3 } });
  };
  const p = await proxy([mode('a', a, { blockedModels: ['gpt-6-luna'] })], { earlyHeadersGraceMs: 10 });
  const say = (text) => ({ systemInstruction: { parts: [{ text: 'rules' }] }, contents: [{ role: 'user', parts: [{ text }] }], generationConfig: { maxOutputTokens: 50, thinkingConfig: { thinkingLevel: 'HIGH' } } });
  const text = await (await p.send(say('hi'), '/v1beta/models/gpt-6-sol:streamGenerateContent?alt=sse')).text();
  assert.doesNotMatch(text, /^:/m, 'no comment lines, which Google’s own library cannot read');
  assert.equal(events(text).at(-1).candidates[0].finishReason, 'MAX_TOKENS');
  assert.equal(events(text).at(-1).usageMetadata.totalTokenCount, 12);
  assert.equal(a.hits.at(-1).body.reasoning_effort, 'high');
  const whole = await (await p.send(say('hi'), '/v1beta/models/gpt-6-sol:generateContent')).json();
  assert.equal(whole.candidates[0].content.parts[0].text, 'hi');
  const bad = await p.send(say('fail'), '/v1beta/models/gpt-6-sol:generateContent');
  assert.deepEqual([bad.status, await bad.json()], [400, { error: { code: 400, message: 'too long', status: 'INVALID_ARGUMENT' } }]);
  const blocked = await p.send(say('hi'), '/v1beta/models/gpt-6-luna:generateContent');
  assert.equal(blocked.status, 400);
  assert.match((await blocked.json()).error.message, /gpt-6-luna/);
  const counted = await (await p.send(say('hello there'), '/v1beta/models/gpt-6-sol:countTokens')).json();
  assert.ok(counted.totalTokens > 0);
});

test('a provider that refuses a field gets the request again without it, once', async () => {
  const a = await provider(['claude-opus-5-6']);
  a.answer = (q, s, body) => {
    if (!q.url.endsWith('/messages')) return missing(s);
    if (body.max_tokens > 8000) return json(s, 400, { type: 'error', error: { type: 'invalid_request_error', message: `max_tokens: ${body.max_tokens} > 8000, which is the maximum allowed number of output tokens` } });
    if ('temperature' in body) return json(s, 400, { type: 'error', error: { type: 'invalid_request_error', message: '`temperature` is deprecated for this model.' } });
    return json(s, 200, { type: 'message', model: body.model, content: [{ type: 'text', text: 'ok' }], stop_reason: 'end_turn', usage: {} });
  };
  const p = await proxy([mode('a', a, { api: 'messages' })]);
  const ask = { model: 'claude-opus-5-6', temperature: 0.5, messages: [{ role: 'user', content: 'x' }] };
  assert.equal((await (await p.send(ask)).json()).choices[0].message.content, 'ok');
  assert.equal(a.hits.length, 3);
  assert.deepEqual([a.hits.at(-1).body.max_tokens, a.hits.at(-1).body.temperature], [8000, undefined]);
  await p.send(ask);
  assert.equal(a.hits.length, 4, 'it is remembered');
});

test('an app that wants the answer in one piece gets it, also from a provider that only streams', async () => {
  const a = await provider(['m']);
  a.answer = (q, s, body) => {
    if (!q.url.endsWith('/responses')) return missing(s);
    if (!body.stream) return json(s, 400, { error: { message: 'Stream must be set to true' } });
    if (body.input.at(-1).content?.[0]?.text === 'break') return sse(s, data({ type: 'response.created', response: { model: 'm' } }), data({ type: 'response.failed', response: { error: { code: 'invalid_prompt', message: 'no' } } }));
    return sse(s, data({ type: 'response.created', response: { model: 'm' } }), data({ type: 'response.output_text.delta', item_id: 'a', delta: 'hel' }), data({ type: 'response.output_text.delta', item_id: 'a', delta: 'lo' }), data({ type: 'response.output_item.done', output_index: 1, item: { type: 'function_call', id: 'fc_1', call_id: 'c1', name: 'look', arguments: '{"at":"x"}' } }), data({ type: 'response.completed', response: { model: 'm', status: 'completed', usage: { input_tokens: 4, output_tokens: 2 } } }));
  };
  const p = await proxy([mode('a', a)]);
  const ask = (content) => ({ model: 'm', messages: [{ role: 'user', content }], tools: [tool] });
  for (let i = 0; i < 2; i++) {
    const r = await p.send(ask('go'));
    assert.match(r.headers.get('content-type'), /json/);
    const { choices, usage } = await r.json();
    assert.deepEqual([choices[0].message.content, choices[0].message.tool_calls[0].function.arguments, choices[0].finish_reason, usage.prompt_tokens], ['hello', '{"at":"x"}', 'tool_calls', 4]);
  }
  assert.deepEqual(a.hits.map((h) => h.url.split('/').at(-1)), ['completions', 'responses', 'responses', 'responses'], 'and Plaz remembers that it streams');
  const claude = await (await p.send({ model: 'm', max_tokens: 50, messages: [{ role: 'user', content: 'go' }] }, '/v1/messages')).json();
  assert.deepEqual([claude.content.map((c) => c.type), claude.stop_reason], [['text', 'tool_use'], 'tool_use']);
  assert.deepEqual([(await p.last()).servedModel, (await p.last()).usage.input], ['m', 4]);
  const broken = await p.send(ask('break'));
  assert.ok(broken.status >= 400);
  assert.match(await broken.text(), /no/);
});

test('a provider without any of the formats answers with its first error and is not asked over and over', async () => {
  const a = await provider(['m']);
  a.answer = (q, s) => json(s, 404, { error: { message: `no ${q.url}` } });
  const p = await proxy([mode('a', a)]);
  const ask = { model: 'm', messages: [{ role: 'user', content: 'x' }] };
  const r = await p.send(ask);
  assert.deepEqual([r.status, (await r.json()).error.message], [404, 'no /v1/chat/completions']);
  assert.equal(a.hits.length, 3);
  await p.send(ask);
  assert.equal(a.hits.length, 4, 'only the normal format for the next ten minutes');
  assert.equal(p.config().routes, undefined);
});

test('requests are put into a shape strict providers accept', () => {
  const chat = messagesToChat({ model: 'm', messages: [{ role: 'user', content: [{ type: 'tool_result', tool_use_id: 'lost', content: 'x' }] }, { role: 'assistant', content: [{ type: 'tool_use', id: 'a', name: 'f', input: {} }] }, { role: 'user', content: [{ type: 'image', source: { type: 'base64', media_type: 'image/png', data: 'AA' } }] }] });
  assert.deepEqual(chat.messages.map((m) => m.role), ['user', 'assistant', 'tool', 'user'], 'every call has an answer and every answer a call');
  assert.equal(chat.messages[3].content[0].image_url.url, 'data:image/png;base64,AA');
  const claude = chatToMessages({ model: 'claude-sonnet-4-5', reasoning_effort: 'high', temperature: 1.4, messages: [{ role: 'assistant', content: 'earlier' }, { role: 'user', content: 'a' }, { role: 'user', content: 'b' }, { role: 'assistant', content: null, tool_calls: [{ id: 'call|1', function: { name: 'f', arguments: 'not json' } }] }, { role: 'tool', tool_call_id: 'call|1', content: '' }, { role: 'user', content: 'c' }] });
  assert.deepEqual(claude.messages.map((m) => m.role), ['user', 'assistant', 'user', 'assistant', 'user']);
  assert.equal(claude.messages[3].content[0].id, claude.messages[4].content[0].tool_use_id);
  assert.deepEqual(claude.messages[3].content[0].input, { input: 'not json' });
  assert.ok(claude.tools.length && claude.tool_choice.type === 'none');
  assert.ok(JSON.stringify(claude).split('cache_control').length - 1 <= 4);
  const names = createToolNames();
  const g = geminiToChat({ model: 'm', contents: [{ role: 'model', parts: [{ functionCall: { name: 'a.b', args: { x: 1 } } }, { functionCall: { name: 'a.b', args: { x: 2 } } }] }, { role: 'user', parts: [{ functionResponse: { name: 'a.b', response: { output: '1' } } }, { functionResponse: { name: 'a.b', response: { output: '2' } } }] }] }, names);
  assert.deepEqual(g.messages.map((m) => m.content), [null, '1', '2']);
  assert.match(g.messages[0].tool_calls[0].function.name, /^[\w-]+$/);
  assert.throws(() => convertRequest({ from: 'responses', to: 'messages', json: { model: 'm', previous_response_id: 'x', input: 'y' } }));
  assert.ok(guessTokens({ messages: [{ content: 'a'.repeat(370) }] }) > 90);
});

test('a blocked helper model can be replaced by the model in use, only when switched on', async () => {
  const a = await provider(['gpt-6-sol', 'gpt-6-luna']);
  const p = await proxy([mode('a', a, { blockedModels: ['gpt-6-luna'] })]);
  const ask = (model) => p.send({ model, messages: [{ role: 'user', content: 'x' }] }, '/a/codex/v1/chat/completions');
  assert.equal((await ask('gpt-6-luna')).status, 400);
  assert.equal(a.hits.length, 0);
  assert.equal((await p.admin('settings', { helperModels: true })).status, 200);
  assert.equal((await ask('gpt-6-sol')).status, 200);
  assert.equal((await ask('gpt-6-luna')).status, 200);
  assert.equal(a.hits.at(-1).body.model, 'gpt-6-sol');
  const last = await p.last();
  assert.deepEqual([last.model, last.upstreamModel, last.standIn], ['gpt-6-luna', 'gpt-6-sol', true]);
  assert.ok(a.hits.every((h) => h.body.model === 'gpt-6-sol'), 'the blocked model is never sent');
});

test('Gemini CLI and Claude Code are connected with a model the provider has, and put back afterwards', async () => {
  const [gpt, claude] = [await provider(['gpt-6-sol', 'gpt-6-mini', 'text-embedding-9']), await provider(['claude-opus-5-6'])];
  const home = fs.mkdtempSync(path.join(tmp, 'gem-'));
  const at = (...f) => path.join(home, ...f);
  fs.mkdirSync(at('.gemini'));
  fs.mkdirSync(at('.claude'));
  fs.writeFileSync(at('.gemini', '.env'), 'MINE=1\nGEMINI_API_KEY=own\n');
  fs.writeFileSync(at('.gemini', 'settings.json'), JSON.stringify({ ui: { theme: 'x' }, security: { auth: { selectedType: 'oauth-personal' } } }));
  fs.writeFileSync(at('.claude', 'settings.json'), JSON.stringify({ env: { ANTHROPIC_MODEL: 'opus' } }));
  const p = await proxy([mode('gpt', gpt), mode('claude', claude)], {}, { HOME: home, USERPROFILE: home, XDG_CONFIG_HOME: '', CLAUDE_CONFIG_DIR: '', GEMINI_CLI_HOME: '' });
  const env = () => fs.readFileSync(at('.gemini', '.env'), 'utf8');
  const vars = () => JSON.parse(fs.readFileSync(at('.claude', 'settings.json'), 'utf8')).env;
  for (const app of ['gemini', 'claude']) assert.equal((await p.admin('settings', { app, action: 'connect' })).status, 200);
  assert.match(env(), /^MINE=1\nGEMINI_API_KEY=own\n# >>> Plaz/);
  assert.match(env(), /GEMINI_MODEL=gpt-6-sol/);
  assert.equal(JSON.parse(fs.readFileSync(at('.gemini', 'settings.json'), 'utf8')).security.auth.selectedType, 'gemini-api-key');
  assert.deepEqual([vars().ANTHROPIC_MODEL, vars().ANTHROPIC_DEFAULT_HAIKU_MODEL], ['gpt-6-sol', 'gpt-6-sol']);
  const moved = await p.admin('mode', { name: 'claude' });
  assert.equal(moved.status, 200, JSON.stringify(moved));
  for (let i = 0; i < 40 && vars().ANTHROPIC_DEFAULT_HAIKU_MODEL; i++) await sleep(100);
  assert.deepEqual([vars().ANTHROPIC_MODEL, vars().ANTHROPIC_DEFAULT_HAIKU_MODEL], ['opus', undefined], 'Claude Code picks its own models again');
  assert.match(env(), /GEMINI_MODEL=claude-opus-5-6/);
  const helper = await p.send({ contents: [{ role: 'user', parts: [{ text: 'title' }] }] }, '/a/gemini/v1beta/models/gemini-3-flash:generateContent');
  assert.equal(helper.status, 200);
  assert.equal(claude.hits.at(-1).body.model, 'claude-opus-5-6', 'its built-in helper models are replaced');
  for (const app of ['gemini', 'claude']) assert.equal((await p.admin('settings', { app, action: 'disconnect' })).status, 200);
  assert.equal(env(), 'MINE=1\nGEMINI_API_KEY=own\n');
  assert.deepEqual(JSON.parse(fs.readFileSync(at('.gemini', 'settings.json'), 'utf8')), { ui: { theme: 'x' }, security: { auth: { selectedType: 'oauth-personal' } } });
  assert.deepEqual(vars(), { ANTHROPIC_MODEL: 'opus' });
});
