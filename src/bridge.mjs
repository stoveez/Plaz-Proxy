// bridge.mjs - src/bridge.mjs - lets any app use any provider by converting between Chat Completions, Responses, Claude Messages and Gemini
import { TranslateError, createReplyTranslator, createToolNames, newId, packCarry, replayChat, toChatRequest, trimChat, unpackCarry } from './translate.mjs';

const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
const list = (v) => (Array.isArray(v) ? v : []);
const NO_OUTPUT = '(no output was recorded for this call)';
const EMPTY_SCHEMA = { type: 'object', properties: {} };
const GEMINI_PATH = '/v1/gemini';

export const FORMATS = ['chat', 'responses', 'messages'];
export const FORMAT_NAMES = { chat: 'Chat Completions', responses: 'Responses', messages: 'Claude Messages', gemini: 'Gemini' };
const ENDPOINTS = { chat: '/chat/completions', responses: '/responses', messages: '/messages' };
const FALLBACKS = { responses: ['chat', 'messages'], chat: ['responses', 'messages'], messages: ['chat', 'responses'], gemini: ['chat', 'responses', 'messages'] };

export function formatOf(url) {
  const path = String(url || '').split('?')[0];
  if (path === GEMINI_PATH) return 'gemini';
  return FORMATS.find((f) => path.endsWith(ENDPOINTS[f])) || '';
}

export function endpointUrl(url, format) {
  const [path, query] = String(url).split('?');
  const base = path === GEMINI_PATH ? '/v1' : path.slice(0, -ENDPOINTS[formatOf(path)].length);
  return `${base}${ENDPOINTS[format]}${query && path !== GEMINI_PATH ? `?${query}` : ''}`;
}

export function readGeminiPath(url) {
  const match = /^(?:\/v1)?\/v1(?:beta\d*|alpha)?\/(?:models|tunedModels)\/([^/:?]+):(generateContent|streamGenerateContent|countTokens)(?:\?(.*))?$/.exec(String(url || ''));
  if (!match) return null;
  let model = match[1];
  try {
    model = decodeURIComponent(model);
  } catch {}
  return { model, action: match[2], url: GEMINI_PATH };
}

export function orderFor(client, { fixed = '', support = {}, failed = new Set() } = {}) {
  if (fixed) return failed.has(fixed) ? [] : [fixed];
  const all = [...(client === 'gemini' ? [] : [client]), ...FALLBACKS[client]].filter((f) => !failed.has(f));
  return [...all.filter((f) => support[f] !== false), ...all.filter((f) => support[f] === false)];
}

const textOf = (content) => (typeof content === 'string' ? content : list(content).filter((p) => typeof p?.text === 'string').map((p) => p.text).join('\n'));
const join = (texts, media) => (media.length ? [...(texts.length ? [{ type: 'text', text: texts.join('\n') }] : []), ...media] : texts.join('\n'));

function parseArgs(text) {
  try {
    const value = JSON.parse(text || '{}');
    return isObject(value) ? value : { input: value };
  } catch {
    return text ? { input: String(text) } : {};
  }
}

function settleCalls(messages) {
  const out = [];
  for (let i = 0; i < messages.length; i++) {
    const m = messages[i];
    if (m.role === 'tool') {
      out.push({ role: 'user', content: `Output from an earlier tool call:\n${textOf(m.content)}` });
      continue;
    }
    out.push(m);
    if (m.role !== 'assistant' || !m.tool_calls?.length) continue;
    const answers = new Map();
    const late = [];
    while (messages[i + 1]?.role === 'tool') {
      const answer = messages[++i];
      if (m.tool_calls.some((c) => c.id === answer.tool_call_id) && !answers.has(answer.tool_call_id)) answers.set(answer.tool_call_id, answer);
      else late.push(answer);
    }
    for (const call of m.tool_calls) out.push(answers.get(call.id) || { role: 'tool', tool_call_id: call.id, content: NO_OUTPUT });
    for (const answer of late) out.push({ role: 'user', content: `Output from an earlier tool call:\n${textOf(answer.content)}` });
  }
  return out;
}

const effortFromBudget = (budget) => (!(budget > 0) ? '' : budget < 4000 ? 'low' : budget < 16_000 ? 'medium' : 'high');

// ---------- Claude Messages request -> Chat Completions ----------
function claudeMedia(block) {
  const source = block?.source || {};
  if (block?.type === 'image') {
    const url = source.type === 'base64' ? `data:${source.media_type || 'image/png'};base64,${source.data}` : source.url;
    return url ? { type: 'image_url', image_url: { url } } : null;
  }
  if (block?.type === 'document' && source.type === 'base64') return { type: 'file', file: { filename: block.title || 'document.pdf', file_data: `data:${source.media_type || 'application/pdf'};base64,${source.data}` } };
  return null;
}

function claudeParts(content) {
  const texts = [];
  const media = [];
  for (const block of typeof content === 'string' ? [{ type: 'text', text: content }] : list(content)) {
    if (typeof block?.text === 'string') texts.push(block.text);
    else if (block?.type === 'document' && block.source?.type === 'text') texts.push(String(block.source.data ?? ''));
    else if (block?.type === 'document' && block.source?.type === 'content') texts.push(textOf(block.source.content));
    else if (block?.type === 'document' && block.source?.type === 'url') texts.push(`Document: ${block.source.url}`);
    else if (block?.type === 'search_result') texts.push([block.title, block.source, textOf(block.content)].filter(Boolean).join('\n'));
    else if (block?.type === 'tool_reference') texts.push(`This tool is now available: ${block.tool_name}`);
    else {
      const found = claudeMedia(block);
      if (found) media.push(found);
    }
  }
  return { texts, media };
}

export function messagesToChat(json) {
  const messages = [];
  const system = typeof json.system === 'string' ? json.system : list(json.system).filter((b) => typeof b?.text === 'string' && !/^x-anthropic-billing-header:/i.test(b.text)).map((b) => b.text).join('\n\n');
  if (system) messages.push({ role: 'system', content: system });
  for (const m of list(json.messages)) {
    if (!isObject(m)) continue;
    if (m.role === 'system') {
      const text = claudeParts(m.content).texts.join('\n');
      if (text) messages.push({ role: 'system', content: text });
      continue;
    }
    const blocks = typeof m.content === 'string' ? [{ type: 'text', text: m.content }] : list(m.content);
    if (m.role === 'assistant') {
      const out = { role: 'assistant', content: null };
      const texts = [];
      const calls = [];
      for (const block of blocks) {
        if (block?.type === 'text' && block.text) texts.push(block.text);
        else if (block?.type === 'tool_use') calls.push({ id: block.id, type: 'function', function: { name: block.name, arguments: JSON.stringify(block.input ?? {}) } });
        else if (block?.type === 'thinking') carry(out, unpackCarry(block.signature, json.model), block.thinking);
      }
      if (texts.length) out.content = texts.join('\n');
      if (calls.length) out.tool_calls = calls;
      if (out.content || calls.length) messages.push(out);
      continue;
    }
    const media = [];
    const rest = [];
    for (const block of blocks) {
      if (block?.type !== 'tool_result') {
        rest.push(block);
        continue;
      }
      const parts = claudeParts(block.content);
      const text = parts.texts.join('\n') || (parts.media.length ? 'The result is in the next message.' : '(empty)');
      messages.push({ role: 'tool', tool_call_id: block.tool_use_id, content: block.is_error && !/error/i.test(text.slice(0, 80)) ? `Error: ${text}` : text });
      media.push(...parts.media);
    }
    const parts = claudeParts(rest);
    if (media.length) parts.media.unshift({ type: 'text', text: 'Attached tool output:' }, ...media);
    if (parts.texts.length || parts.media.length) messages.push({ role: 'user', content: join(parts.texts, parts.media) });
  }
  const body = { model: json.model, messages: settleCalls(messages), stream: json.stream === true };
  const tools = list(json.tools).filter((t) => t?.name && isObject(t.input_schema)).map((t) => ({ type: 'function', function: { name: t.name, description: String(t.description || ''), parameters: t.input_schema } }));
  if (tools.length) {
    body.tools = tools;
    const choice = json.tool_choice;
    if (choice?.type === 'any') body.tool_choice = 'required';
    else if (choice?.type === 'none') body.tool_choice = 'none';
    else if (choice?.type === 'tool' && choice.name) body.tool_choice = { type: 'function', function: { name: choice.name } };
    if (choice?.disable_parallel_tool_use) body.parallel_tool_calls = false;
  }
  for (const key of ['temperature', 'top_p']) if (typeof json[key] === 'number') body[key] = json[key];
  if (json.max_tokens) body.max_tokens = json.max_tokens;
  if (list(json.stop_sequences).length) body.stop = json.stop_sequences.slice(0, 4);
  const effort = json.output_config?.effort || (json.thinking?.type === 'enabled' ? effortFromBudget(json.thinking.budget_tokens) : '');
  if (effort) body.reasoning_effort = effort;
  const format = json.output_config?.format || json.output_format;
  if (format?.type === 'json_schema' && isObject(format.schema)) body.response_format = { type: 'json_schema', json_schema: { name: 'reply', schema: format.schema } };
  return body;
}

function carry(message, saved, thinking) {
  if (!saved) return;
  const text = saved.t || thinking;
  if (text) message.reasoning_content = (message.reasoning_content || '') + text;
  if (saved.b) message.thinking_blocks = [...(message.thinking_blocks || []), ...saved.b];
  if (saved.r) message.reasoning_items = [...(message.reasoning_items || []), ...saved.r];
}

// ---------- Gemini request -> Chat Completions ----------
function plainSchema(value) {
  if (Array.isArray(value)) return value.map(plainSchema);
  if (!isObject(value)) return value;
  const out = {};
  for (const [key, v] of Object.entries(value)) {
    if (key === 'type' && typeof v === 'string') out.type = v.toLowerCase();
    else if (key === 'properties' && isObject(v)) out.properties = Object.fromEntries(Object.entries(v).map(([name, s]) => [name, plainSchema(s)]));
    else if (['enum', 'required', 'default', 'example', 'const'].includes(key)) out[key] = v;
    else if (key === 'nullable' || key === 'propertyOrdering') continue;
    else if (/^(min|max)(Length|Items|Properties)$/.test(key) && typeof v === 'string') out[key] = Number(v);
    else out[key] = plainSchema(v);
  }
  if (value.nullable === true && typeof out.type === 'string') out.type = [out.type, 'null'];
  return out;
}

const geminiMedia = (part) => {
  const data = part?.inlineData || part?.inline_data;
  if (!data?.data) return null;
  const mime = data.mimeType || data.mime_type || 'application/octet-stream';
  const url = `data:${mime};base64,${data.data}`;
  if (/^image\//.test(mime)) return { type: 'image_url', image_url: { url } };
  if (/^audio\/(wav|x-wav|mp3|mpeg)$/.test(mime)) return { type: 'input_audio', input_audio: { data: data.data, format: /wav/.test(mime) ? 'wav' : 'mp3' } };
  return { type: 'file', file: { filename: data.displayName || 'file', file_data: url } };
};

function geminiOutput(response) {
  if (typeof response === 'string') return response;
  if (!isObject(response)) return JSON.stringify(response ?? null);
  const keys = Object.keys(response);
  if (keys.length === 1 && typeof response.output === 'string') return response.output || '(empty)';
  if (keys.length === 1 && typeof response.error === 'string') return `Error: ${response.error}`;
  return JSON.stringify(response);
}

export function geminiToChat(json, names) {
  const messages = [];
  const instruction = json.systemInstruction || json.system_instruction;
  const system = typeof instruction === 'string' ? instruction : textOf(instruction?.parts);
  if (system) messages.push({ role: 'system', content: system });
  const waiting = [];
  let made = 0;
  for (const turn of list(json.contents)) {
    const parts = list(turn?.parts);
    if (turn?.role === 'model') {
      const out = { role: 'assistant', content: null };
      const texts = [];
      const calls = [];
      for (const part of parts) {
        const saved = unpackCarry(part?.thoughtSignature || part?.thought_signature, json.model);
        if (saved) carry(out, saved, '');
        if (part?.thought) continue;
        if (typeof part?.text === 'string' && part.text) texts.push(part.text);
        const call = part?.functionCall || part?.function_call;
        if (call?.name) {
          const id = call.id || `call_${++made}`;
          calls.push({ id, type: 'function', function: { name: names.add(null, call.name), arguments: JSON.stringify(call.args ?? {}) } });
          waiting.push({ id, name: call.name });
        }
      }
      if (texts.length) out.content = texts.join('');
      if (calls.length) out.tool_calls = calls;
      if (out.content || calls.length) messages.push(out);
      continue;
    }
    const texts = [];
    const media = [];
    const late = [];
    for (const part of parts) {
      const answer = part?.functionResponse || part?.function_response;
      if (answer) {
        let at = waiting.findIndex((w) => answer.id && w.id === answer.id);
        if (at < 0) at = waiting.findIndex((w) => w.name === answer.name);
        const id = at < 0 ? '' : waiting.splice(at, 1)[0].id;
        const text = geminiOutput(answer.response);
        if (id) messages.push({ role: 'tool', tool_call_id: id, content: text });
        else texts.push(`Output from ${answer.name || 'an earlier tool call'}:\n${text}`);
        for (const extra of list(answer.parts)) {
          const found = geminiMedia(extra);
          if (found) late.push(found);
        }
      } else if (typeof part?.text === 'string') texts.push(part.text);
      else {
        const found = geminiMedia(part);
        if (found) media.push(found);
      }
    }
    if (late.length) media.unshift({ type: 'text', text: 'Attached tool output:' }, ...late);
    if (texts.length || media.length) messages.push({ role: 'user', content: join(texts, media) });
  }
  const body = { model: json.model, messages: settleCalls(messages), stream: json.stream === true };
  const tools = list(json.tools).flatMap((t) => list(t?.functionDeclarations || t?.function_declarations)).filter((f) => f?.name).map((f) => ({ type: 'function', function: { name: names.add(null, f.name), description: String(f.description || ''), parameters: isObject(f.parametersJsonSchema) ? f.parametersJsonSchema : isObject(f.parameters) ? plainSchema(f.parameters) : EMPTY_SCHEMA } }));
  const picking = json.toolConfig?.functionCallingConfig || json.tool_config?.function_calling_config;
  if (tools.length) {
    const allowed = list(picking?.allowedFunctionNames);
    body.tools = allowed.length ? tools.filter((t) => allowed.some((name) => names.add(null, name) === t.function.name)) : tools;
    if (picking?.mode === 'ANY') body.tool_choice = allowed.length === 1 ? { type: 'function', function: { name: names.add(null, allowed[0]) } } : 'required';
    if (picking?.mode === 'NONE') body.tool_choice = 'none';
  }
  const config = json.generationConfig || json.generation_config || {};
  if (typeof config.temperature === 'number') body.temperature = config.temperature;
  if (typeof config.topP === 'number') body.top_p = config.topP;
  if (config.maxOutputTokens) body.max_tokens = config.maxOutputTokens;
  if (list(config.stopSequences).length) body.stop = config.stopSequences.slice(0, 4);
  const level = String(config.thinkingConfig?.thinkingLevel || '').toLowerCase();
  const effort = ['minimal', 'low', 'medium', 'high', 'xhigh', 'max'].includes(level) ? level : effortFromBudget(config.thinkingConfig?.thinkingBudget);
  if (effort) body.reasoning_effort = effort;
  if (config.responseMimeType === 'application/json') {
    const schema = isObject(config.responseJsonSchema) ? config.responseJsonSchema : isObject(config.responseSchema) ? plainSchema(config.responseSchema) : null;
    body.response_format = schema ? { type: 'json_schema', json_schema: { name: 'reply', schema } } : { type: 'json_object' };
  }
  return body;
}

// ---------- Chat Completions request -> Claude Messages ----------
function claudeModel(model) {
  const id = String(model).split('/').at(-1);
  const found = /(opus|sonnet|haiku|fable|mythos)[-_. ]?(\d+)(?:[-.](\d{1,2})(?!\d))?/i.exec(id);
  const old = found ? null : /claude[-_ ]?(\d+)(?:[-.](\d{1,2})(?!\d))?/i.exec(id);
  if (!found && !old) return { version: 0 };
  return { version: Number((found ? found[2] : old[1])) * 100 + Number((found ? found[3] : old[2]) || 0) };
}

const BUDGETS = { minimal: 1024, low: 4096, medium: 10_000, high: 20_000, xhigh: 32_000, max: 32_000 };

function claudeContent(content) {
  const out = [];
  for (const part of typeof content === 'string' ? [{ type: 'text', text: content }] : list(content)) {
    if (typeof part?.text === 'string') {
      if (part.text.trim()) out.push({ type: 'text', text: part.text });
    } else if (part?.type === 'image_url') {
      const url = String(typeof part.image_url === 'string' ? part.image_url : part.image_url?.url || '');
      const data = /^data:([^;,]+)[^,]*;base64,(.+)$/s.exec(url);
      if (data) out.push({ type: 'image', source: { type: 'base64', media_type: data[1], data: data[2] } });
      else if (/^https?:/.test(url)) out.push({ type: 'image', source: { type: 'url', url } });
    } else if (part?.type === 'file') {
      const data = /^data:([^;,]+)[^,]*;base64,(.+)$/s.exec(String(part.file?.file_data || ''));
      if (data && data[1] === 'application/pdf') out.push({ type: 'document', source: { type: 'base64', media_type: data[1], data: data[2] } });
      else if (data && /^text\//.test(data[1])) out.push({ type: 'text', text: `${part.file.filename || 'file'}:\n${Buffer.from(data[2], 'base64').toString('utf8')}` });
    }
  }
  return out;
}

const formatRule = (format) => (format ? `Reply with JSON only, with no other text.${format.json_schema?.schema ? ` It must match this JSON schema:\n${JSON.stringify(format.json_schema.schema)}` : ''}` : '');

export function chatToMessages(chat, { without = new Set() } = {}) {
  const messages = [];
  const system = [];
  const add = (role, blocks) => {
    if (!blocks.length) return;
    if (messages.at(-1)?.role === role) messages.at(-1).content.push(...blocks);
    else messages.push({ role, content: [...blocks] });
  };
  const all = settleCalls(list(chat.messages).filter(isObject).map((m) => (m.role === 'developer' ? { ...m, role: 'system' } : m)));
  const lastUser = all.findLastIndex((m) => m.role === 'user');
  let bareTurn = false;
  all.forEach((m, i) => {
    if (m.role === 'system') {
      const text = textOf(m.content);
      if (!text) return;
      if (!messages.length) system.push(text);
      else add('user', [{ type: 'text', text: `Instructions from the app:\n${text}` }]);
      return;
    }
    if (m.role === 'tool') {
      const content = claudeContent(m.content);
      add('user', [{ type: 'tool_result', tool_use_id: m.tool_call_id, content: content.length ? content : '(empty)' }]);
      return;
    }
    if (m.role === 'assistant') {
      const blocks = without.has('thinking_blocks') ? [] : list(m.thinking_blocks).map((b) => ({ ...b }));
      if (i > lastUser && m.tool_calls?.length && !blocks.length) bareTurn = true;
      blocks.push(...claudeContent(m.content));
      for (const call of list(m.tool_calls)) blocks.push({ type: 'tool_use', id: String(call.id || newId('toolu')).replace(/[^a-zA-Z0-9_-]/g, '_'), name: call.function?.name, input: parseArgs(call.function?.arguments) });
      add('assistant', blocks);
      return;
    }
    add('user', claudeContent(m.content));
  });
  for (const m of messages) {
    if (m.role !== 'user') continue;
    for (const b of m.content) if (b.type === 'tool_result') b.tool_use_id = String(b.tool_use_id).replace(/[^a-zA-Z0-9_-]/g, '_');
    m.content.sort((a, b) => (b.type === 'tool_result') - (a.type === 'tool_result'));
  }
  if (messages[0]?.role !== 'user') messages.unshift({ role: 'user', content: [{ type: 'text', text: '(start of the conversation)' }] });
  if (messages.at(-1).role === 'assistant') {
    const last = messages.at(-1).content.at(-1);
    if (last.type === 'text') last.text = last.text.trimEnd() || '.';
  }
  const rule = formatRule(chat.response_format);
  if (rule) system.push(rule);

  const { version } = claudeModel(chat.model);
  const cap = Number([...without].find((w) => w.startsWith('max_tokens='))?.slice(11)) || Infinity;
  const body = {
    model: chat.model,
    max_tokens: Math.min(cap, Number(chat.max_tokens || chat.max_completion_tokens) || (version && version < 305 ? 4096 : version && version < 307 ? 8192 : 32_000)),
    ...(system.length ? { system: [{ type: 'text', text: system.join('\n\n') }] } : {}),
    messages,
    stream: chat.stream === true,
  };
  let forced = false;
  if (list(chat.tools).length) {
    body.tools = chat.tools.filter((t) => t?.function?.name).map((t) => ({ name: t.function.name, ...(t.function.description ? { description: t.function.description } : {}), input_schema: { ...(isObject(t.function.parameters) ? t.function.parameters : EMPTY_SCHEMA), type: 'object' } }));
    const choice = chat.tool_choice;
    if (!without.has('tool_choice')) {
      if (choice === 'none') body.tool_choice = { type: 'none' };
      else if (choice === 'required') body.tool_choice = { type: 'any' };
      else if (choice?.function?.name) body.tool_choice = { type: 'tool', name: choice.function.name };
      forced = ['any', 'tool'].includes(body.tool_choice?.type);
      if (chat.parallel_tool_calls === false && body.tool_choice?.type !== 'none') body.tool_choice = { ...(body.tool_choice || { type: 'auto' }), disable_parallel_tool_use: true };
    }
  } else if (messages.some((m) => m.content.some((b) => b.type === 'tool_use'))) {
    body.tools = [...new Set(messages.flatMap((m) => m.content.filter((b) => b.type === 'tool_use').map((b) => b.name)))].map((name) => ({ name, input_schema: EMPTY_SCHEMA }));
    body.tool_choice = { type: 'none' };
  }
  const effort = chat.reasoning_effort;
  if (effort && effort !== 'none' && version >= 307 && !forced && !without.has('thinking')) {
    if (version >= 406) {
      body.thinking = { type: 'adaptive', display: 'summarized' };
      if (!without.has('effort')) body.output_config = { effort: effort === 'minimal' ? 'low' : effort === 'xhigh' && version === 406 ? 'high' : effort };
    } else if (!bareTurn) {
      const budget = Math.min(BUDGETS[effort] || BUDGETS.medium, body.max_tokens - 1024);
      if (budget >= 1024) body.thinking = { type: 'enabled', budget_tokens: budget };
    }
  }
  if (!body.thinking) {
    if (typeof chat.temperature === 'number' && !without.has('temperature')) body.temperature = Math.min(1, chat.temperature);
    if (typeof chat.top_p === 'number' && !without.has('top_p') && body.temperature === undefined) body.top_p = chat.top_p;
  }
  const stop = typeof chat.stop === 'string' ? [chat.stop] : list(chat.stop);
  if (stop.length && !without.has('stop_sequences')) body.stop_sequences = stop.filter((s) => String(s).trim());
  if (!without.has('cache_control')) {
    const mark = (block) => {
      if (block) block.cache_control = { type: 'ephemeral' };
    };
    mark(body.system?.at(-1));
    mark(body.tools?.at(-1));
    for (const m of messages.filter((x) => x.role === 'user').slice(-2)) mark(m.content.at(-1));
  }
  return body;
}

function dropFromMessages(text, body, without) {
  const message = String(text || '');
  const cap = /max_tokens\D{0,20}\d+\s*(?:>|exceeds|is greater than|must be (?:<=|less than))\D{0,60}?(\d{3,})/i.exec(message) || /(?:at most|maximum(?: allowed)?(?: number)?(?: of)?(?: output)?(?: tokens)?(?: is)?|up to)\D{0,20}(\d{4,})/i.exec(/max_tokens|output tokens/i.test(message) ? message : '');
  if (cap && Number(cap[1]) < body.max_tokens) return `max_tokens=${Number(cap[1])}`;
  const sent = {
    thinking_blocks: body.messages.some((m) => m.content.some((b) => /thinking/.test(b.type))) && /signature|thinking.{0,40}(block|cannot be modified)/i.test(message),
    effort: body.output_config && /output_config|effort/i.test(message),
    thinking: body.thinking && /thinking|budget_tokens|adaptive/i.test(message),
    cache_control: /cache_control/i.test(message),
    tool_choice: body.tool_choice && /tool_choice|disable_parallel/i.test(message),
    temperature: 'temperature' in body && /temperature/i.test(message),
    top_p: 'top_p' in body && /top_p/i.test(message),
    stop_sequences: body.stop_sequences && /stop_sequences/i.test(message),
  };
  return Object.keys(sent).find((k) => sent[k] && !without.has(k)) || null;
}

// ---------- Chat Completions request -> Responses ----------
const LEVELS = ['none', 'minimal', 'low', 'medium', 'high'];

export function chatToResponses(chat, { without = new Set() } = {}) {
  const lead = [];
  const input = [];
  const content = (value, kind) => (typeof value === 'string' ? [{ type: kind, text: value }] : list(value).flatMap((part) => {
    if (typeof part?.text === 'string') return [{ type: kind, text: part.text }];
    if (part?.type === 'image_url') {
      const image = isObject(part.image_url) ? part.image_url : { url: part.image_url };
      return image.url ? [{ type: 'input_image', image_url: image.url, ...(image.detail ? { detail: image.detail } : {}) }] : [];
    }
    if (part?.type === 'file' && part.file) return [{ type: 'input_file', ...(part.file.filename ? { filename: part.file.filename } : {}), ...(part.file.file_data ? { file_data: part.file.file_data } : { file_id: part.file.file_id }) }];
    return [];
  }));
  const phased = /(^|\/)gpt-(5[.-][3-9](?!\d)|[6-9]|\d\d)/i.test(String(chat.model));
  for (const m of settleCalls(list(chat.messages).filter(isObject))) {
    if (m.role === 'system' || m.role === 'developer') {
      const text = textOf(m.content);
      if (!text) continue;
      if (!input.length) lead.push(text);
      else input.push({ type: 'message', role: 'developer', content: [{ type: 'input_text', text }] });
    } else if (m.role === 'tool') {
      input.push({ type: 'function_call_output', call_id: m.tool_call_id, output: textOf(m.content) || '(empty)' });
    } else if (m.role === 'assistant') {
      if (!without.has('reasoning_items')) for (const item of list(m.reasoning_items)) input.push({ type: 'reasoning', summary: list(item.summary), encrypted_content: item.encrypted_content });
      const text = textOf(m.content);
      const phase = phased && !without.has('phase') ? { phase: list(m.tool_calls).length ? 'commentary' : 'final_answer' } : {};
      if (text) input.push({ type: 'message', role: 'assistant', content: [{ type: 'output_text', text }], ...phase });
      for (const call of list(m.tool_calls)) input.push({ type: 'function_call', call_id: call.id, name: call.function?.name, arguments: call.function?.arguments || '{}' });
    } else {
      const parts = content(m.content, 'input_text');
      if (parts.length) input.push({ type: 'message', role: 'user', content: parts });
    }
  }
  const reasons = /(^|\/)(gpt-([5-9]|\d\d)|o\d)/i.test(String(chat.model));
  const body = { model: chat.model, instructions: lead.join('\n\n') || 'You are a helpful assistant.', input, stream: chat.stream === true, store: false };
  if (list(chat.tools).length) {
    body.tools = chat.tools.filter((t) => t?.function?.name).map((t) => ({ type: 'function', name: t.function.name, description: t.function.description || '', parameters: isObject(t.function.parameters) ? t.function.parameters : EMPTY_SCHEMA, strict: t.function.strict === true && !without.has('strict') }));
    if (!without.has('tool_choice')) {
      if (typeof chat.tool_choice === 'string') body.tool_choice = chat.tool_choice;
      else if (chat.tool_choice?.function?.name) body.tool_choice = { type: 'function', name: chat.tool_choice.function.name };
    }
    if (typeof chat.parallel_tool_calls === 'boolean' && !without.has('parallel_tool_calls')) body.parallel_tool_calls = chat.parallel_tool_calls;
  }
  const limit = chat.max_tokens || chat.max_completion_tokens;
  if (limit && !without.has('max_output_tokens')) body.max_output_tokens = Math.max(16, limit);
  if (!reasons) for (const key of ['temperature', 'top_p']) if (typeof chat[key] === 'number' && !without.has(key)) body[key] = chat[key];
  if (!without.has('reasoning') && (chat.reasoning_effort || reasons)) {
    const effort = chat.reasoning_effort && !without.has('effort') ? (without.has('high_effort') && !LEVELS.includes(chat.reasoning_effort) ? 'high' : chat.reasoning_effort) : '';
    body.reasoning = { ...(effort ? { effort } : {}), ...(without.has('summary') ? {} : { summary: 'auto' }) };
    if (!without.has('include')) body.include = ['reasoning.encrypted_content'];
  }
  const format = chat.response_format;
  if (format && !without.has('text')) body.text = { format: format.type === 'json_schema' ? { type: 'json_schema', name: format.json_schema?.name || 'reply', schema: format.json_schema?.schema || {}, ...(format.json_schema?.strict != null ? { strict: format.json_schema.strict } : {}) } : { type: format.type } };
  else if (format) body.instructions += `\n\n${formatRule(format)}`;
  if (chat.prompt_cache_key && !without.has('prompt_cache_key')) body.prompt_cache_key = chat.prompt_cache_key;
  return body;
}

function dropFromResponses(text, body, without) {
  const message = String(text || '');
  const sent = {
    phase: body.input.some((i) => i.phase) && /\bphase\b/i.test(message),
    reasoning_items: body.input.some((i) => i.type === 'reasoning') && /encrypted_content|reasoning.{0,30}item|input\[\d+\].{0,20}reasoning/i.test(message),
    max_output_tokens: body.max_output_tokens && /max_output_tokens/i.test(message),
    include: body.include && /\binclude\b|encrypted_content/i.test(message),
    summary: body.reasoning?.summary && /summary/i.test(message),
    effort: body.reasoning?.effort && /effort/i.test(message),
    reasoning: body.reasoning && /\breasoning\b/i.test(message),
    prompt_cache_key: body.prompt_cache_key && /prompt_cache_key/i.test(message),
    parallel_tool_calls: 'parallel_tool_calls' in body && /parallel_tool_calls/i.test(message),
    tool_choice: body.tool_choice && /tool_choice/i.test(message),
    temperature: 'temperature' in body && /temperature/i.test(message),
    top_p: 'top_p' in body && /top_p/i.test(message),
    text: body.text && /text\.format|json_schema|response_format/i.test(message),
    strict: body.tools?.some((t) => t.strict) && /\bstrict\b/i.test(message),
  };
  const field = Object.keys(sent).find((k) => sent[k] && !without.has(k));
  if (field === 'effort' && !LEVELS.includes(body.reasoning.effort) && !without.has('high_effort')) return 'high_effort';
  return field || null;
}

// ---------- provider answers -> Chat Completions ----------
function sseReader(onEvent) {
  let buffer = '';
  const read = (raw) => {
    if (raw.startsWith(':')) return onEvent(null);
    const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n').trim();
    if (!data) return undefined;
    if (data === '[DONE]') return onEvent('[DONE]');
    let json;
    try {
      json = JSON.parse(data);
    } catch {
      return undefined;
    }
    return onEvent(json);
  };
  return {
    push(text) {
      buffer += text;
      for (let m; (m = /\r?\n\r?\n/.exec(buffer)); ) {
        const raw = buffer.slice(0, m.index);
        buffer = buffer.slice(m.index + m[0].length);
        read(raw);
      }
    },
    end() {
      if (buffer.trim()) read(buffer);
      buffer = '';
    },
  };
}

function chunkWriter() {
  const id = newId('chatcmpl');
  const created = Math.floor(Date.now() / 1000);
  let model = null;
  let out = '';
  const line = (body) => {
    out += `data: ${JSON.stringify({ id, object: 'chat.completion.chunk', created, model, ...body })}\n\n`;
  };
  return {
    setModel(name) {
      if (typeof name === 'string' && name) model = name;
    },
    start: () => line({ choices: [{ index: 0, delta: { role: 'assistant', content: '' }, finish_reason: null }] }),
    delta: (delta) => line({ choices: [{ index: 0, delta, finish_reason: null }] }),
    finish(reason, usage) {
      line({ choices: [{ index: 0, delta: {}, finish_reason: reason }] });
      if (usage) line({ choices: [], usage });
      out += 'data: [DONE]\n\n';
    },
    error(error) {
      out += `data: ${JSON.stringify({ error })}\n\n`;
    },
    wait() {
      out += ': waiting\n\n';
    },
    take() {
      const text = out;
      out = '';
      return text;
    },
  };
}

const CLAUDE_STOPS = { end_turn: 'stop', stop_sequence: 'stop', pause_turn: 'stop', max_tokens: 'length', model_context_window_exceeded: 'length', tool_use: 'tool_calls', refusal: 'content_filter' };

function claudeUsage(usage) {
  if (!isObject(usage)) return null;
  const cached = Number(usage.cache_read_input_tokens) || 0;
  const input = (Number(usage.input_tokens) || 0) + cached + (Number(usage.cache_creation_input_tokens) || 0);
  const output = Number(usage.output_tokens) || 0;
  return { prompt_tokens: input, completion_tokens: output, total_tokens: input + output, prompt_tokens_details: { cached_tokens: cached } };
}

const errorInfo = (error, fallback) => {
  const e = isObject(error) ? error : { message: String(error || fallback) };
  return { ...e, message: e.message || fallback, type: e.type || 'upstream_error', code: e.code ?? e.type ?? 'upstream_error' };
};

function messagesSource() {
  const w = chunkWriter();
  const blocks = new Map();
  let calls = 0;
  let usage = null;
  let stop = null;
  let ended = false;
  const reader = sseReader((e) => {
    if (e === null) return w.wait();
    if (ended || !isObject(e)) return undefined;
    if (e.type === 'ping') return w.wait();
    if (e.type === 'error') {
      ended = true;
      return w.error(errorInfo(e.error, 'The provider reported an error'));
    }
    if (e.type === 'message_start') {
      w.setModel(e.message?.model);
      usage = { ...(e.message?.usage || {}) };
      return w.start();
    }
    if (e.type === 'content_block_start') {
      const block = { ...(e.content_block || {}), index: null };
      blocks.set(e.index, block);
      if (block.type === 'tool_use') {
        block.index = calls++;
        block.args = '';
        w.delta({ tool_calls: [{ index: block.index, id: block.id, type: 'function', function: { name: block.name, arguments: '' } }] });
      } else if (block.type === 'text' && block.text) w.delta({ content: block.text });
      else if (block.type === 'thinking' && block.thinking) w.delta({ reasoning_content: block.thinking });
      return undefined;
    }
    const block = blocks.get(e.index);
    if (e.type === 'content_block_delta' && block) {
      const d = e.delta || {};
      if (d.type === 'text_delta' && d.text) w.delta({ content: d.text });
      else if (d.type === 'thinking_delta' && d.thinking) {
        block.thinking = (block.thinking || '') + d.thinking;
        w.delta({ reasoning_content: d.thinking });
      } else if (d.type === 'signature_delta') block.signature = (block.signature || '') + (d.signature || '');
      else if (d.type === 'input_json_delta' && d.partial_json && block.type === 'tool_use') {
        block.args += d.partial_json;
        w.delta({ tool_calls: [{ index: block.index, function: { arguments: d.partial_json } }] });
      }
      return undefined;
    }
    if (e.type === 'content_block_stop' && block) {
      if (block.type === 'thinking' && block.signature) w.delta({ thinking_blocks: [{ type: 'thinking', thinking: block.thinking || '', signature: block.signature }] });
      if (block.type === 'redacted_thinking' && block.data) w.delta({ thinking_blocks: [{ type: 'redacted_thinking', data: block.data }] });
      if (block.type === 'tool_use' && !block.args) w.delta({ tool_calls: [{ index: block.index, function: { arguments: JSON.stringify(block.input ?? {}) } }] });
      return undefined;
    }
    if (e.type === 'message_delta') {
      if (e.delta?.stop_reason) stop = e.delta.stop_reason;
      if (isObject(e.usage)) usage = { ...usage, ...Object.fromEntries(Object.entries(e.usage).filter(([, v]) => v != null)) };
      return undefined;
    }
    if (e.type === 'message_stop') {
      ended = true;
      return w.finish(CLAUDE_STOPS[stop] || 'stop', claudeUsage(usage));
    }
    return undefined;
  });
  return {
    push: (text) => (reader.push(text), w.take()),
    end: () => (reader.end(), w.take()),
    reply(json) {
      if (!Array.isArray(json?.content)) return null;
      const message = { role: 'assistant', content: json.content.filter((b) => b?.type === 'text').map((b) => b.text).join('') || null };
      const thinking = json.content.filter((b) => b?.type === 'thinking').map((b) => b.thinking || '').join('');
      const kept = json.content.filter((b) => (b?.type === 'thinking' && b.signature) || b?.type === 'redacted_thinking');
      const used = json.content.filter((b) => b?.type === 'tool_use');
      if (thinking) message.reasoning_content = thinking;
      if (kept.length) message.thinking_blocks = kept;
      if (used.length) message.tool_calls = used.map((b) => ({ id: b.id, type: 'function', function: { name: b.name, arguments: JSON.stringify(b.input ?? {}) } }));
      return { id: json.id || newId('chatcmpl'), object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: json.model, choices: [{ index: 0, message, finish_reason: CLAUDE_STOPS[json.stop_reason] || 'stop' }], usage: claudeUsage(json.usage) };
    },
  };
}

function responsesUsage(usage) {
  if (!isObject(usage)) return null;
  const input = Number(usage.input_tokens) || 0;
  const output = Number(usage.output_tokens) || 0;
  return { prompt_tokens: input, completion_tokens: output, total_tokens: Number(usage.total_tokens) || input + output, prompt_tokens_details: { cached_tokens: Number(usage.input_tokens_details?.cached_tokens) || 0 }, completion_tokens_details: { reasoning_tokens: Number(usage.output_tokens_details?.reasoning_tokens) || 0 } };
}

const keptReasoning = (item) => ({ summary: list(item.summary), encrypted_content: item.encrypted_content });
const cutReason = (response, calls) => (response?.incomplete_details?.reason === 'content_filter' ? 'content_filter' : response?.status === 'incomplete' ? 'length' : calls ? 'tool_calls' : 'stop');

function responsesSource() {
  const w = chunkWriter();
  const calls = new Map();
  const spoken = new Set();
  let parts = 0;
  let started = false;
  let ended = false;
  const start = (response) => {
    if (response?.model) w.setModel(response.model);
    if (started) return;
    started = true;
    w.start();
  };
  const callOf = (item, at) => {
    const key = item?.id || at;
    if (!calls.has(key)) {
      const call = { index: calls.size, args: '' };
      calls.set(key, call);
      if (item?.id && at != null) calls.set(`at:${at}`, call);
      call.index = [...new Set(calls.values())].indexOf(call);
      w.delta({ tool_calls: [{ index: call.index, id: item.call_id || item.id || newId('call'), type: 'function', function: { name: item.name, arguments: '' } }] });
    }
    return calls.get(key);
  };
  const addArgs = (call, text) => {
    if (!text) return;
    call.args += text;
    w.delta({ tool_calls: [{ index: call.index, function: { arguments: text } }] });
  };
  const finishItem = (item, at) => {
    if (item?.type === 'function_call') {
      const call = callOf(item, at);
      if (!call.args) addArgs(call, item.arguments || '{}');
    } else if (item?.type === 'reasoning') {
      const text = list(item.summary).map((s) => s?.text || '').join('\n\n');
      if (text && !spoken.has(item.id)) w.delta({ reasoning_content: text });
      if (item.encrypted_content) w.delta({ reasoning_items: [keptReasoning(item)] });
    } else if (item?.type === 'message' && !spoken.has(item.id)) {
      const text = list(item.content).map((c) => c?.text ?? c?.refusal ?? '').join('');
      if (text) {
        spoken.add(item.id);
        w.delta({ content: text });
      }
    }
  };
  const reader = sseReader((e) => {
    if (e === null) return w.wait();
    if (ended || !isObject(e)) return undefined;
    const type = e.type || '';
    if (type === 'error' || type === 'response.failed') {
      ended = true;
      return w.error(errorInfo(e.error || e.response?.error || e, 'The provider reported an error'));
    }
    if (type === 'response.created' || type === 'response.in_progress') return start(e.response);
    if (/\.keepalive$|^keepalive$/.test(type)) return w.wait();
    if (!started) start(e.response);
    if (type === 'response.output_item.added' && e.item?.type === 'function_call') return void callOf(e.item, e.output_index);
    if (type === 'response.output_text.delta' || type === 'response.refusal.delta') {
      spoken.add(e.item_id);
      return e.delta ? w.delta({ content: e.delta }) : undefined;
    }
    if (type === 'response.reasoning_summary_part.added') {
      if (parts++ && e.summary_index) w.delta({ reasoning_content: '\n\n' });
      return undefined;
    }
    if (type === 'response.reasoning_summary_text.delta' || type === 'response.reasoning_text.delta') {
      spoken.add(e.item_id);
      return e.delta ? w.delta({ reasoning_content: e.delta }) : undefined;
    }
    if (type === 'response.function_call_arguments.delta') {
      const call = calls.get(e.item_id) || calls.get(`at:${e.output_index}`);
      return call ? addArgs(call, e.delta) : undefined;
    }
    if (type === 'response.output_item.done') return finishItem(e.item, e.output_index);
    if (type === 'response.completed' || type === 'response.incomplete' || type === 'response.done') {
      start(e.response);
      if (!calls.size && !spoken.size) for (const [at, item] of list(e.response?.output).entries()) finishItem(item, at);
      ended = true;
      return w.finish(cutReason(e.response, calls.size > 0), responsesUsage(e.response?.usage));
    }
    return undefined;
  });
  return {
    push: (text) => (reader.push(text), w.take()),
    end: () => (reader.end(), w.take()),
    reply(json) {
      if (!Array.isArray(json?.output)) return null;
      const of = (type) => json.output.filter((i) => i?.type === type);
      const message = { role: 'assistant', content: of('message').flatMap((m) => list(m.content)).map((c) => c?.text ?? c?.refusal ?? '').join('') || null };
      const thinking = of('reasoning').flatMap((r) => list(r.summary)).map((s) => s?.text || '').filter(Boolean).join('\n\n');
      const kept = of('reasoning').filter((r) => r.encrypted_content).map(keptReasoning);
      const used = of('function_call');
      if (thinking) message.reasoning_content = thinking;
      if (kept.length) message.reasoning_items = kept;
      if (used.length) message.tool_calls = used.map((c) => ({ id: c.call_id || c.id, type: 'function', function: { name: c.name, arguments: c.arguments || '{}' } }));
      return { id: json.id || newId('chatcmpl'), object: 'chat.completion', created: Math.floor(Date.now() / 1000), model: json.model, choices: [{ index: 0, message, finish_reason: cutReason(json, used.length > 0) }], usage: responsesUsage(json.usage) };
    },
  };
}

const chatSource = () => ({ push: (text) => text, end: () => '', reply: (json) => (Array.isArray(json?.choices) ? json : null) });

// ---------- Chat Completions answers -> the app ----------
function chatSink() {
  let model = '';
  let out = '';
  let done = false;
  const clean = ({ thinking_blocks, reasoning_items, ...rest }) => rest;
  const reader = sseReader((e) => {
    if (e === null) out += ': waiting\n\n';
    else if (e === '[DONE]') {
      done = true;
      out += 'data: [DONE]\n\n';
    } else {
      if (typeof e.model === 'string' && e.model) model = e.model;
      const choices = list(e.choices).map((c) => (c.delta ? { ...c, delta: clean(c.delta) } : c));
      if (choices.length && choices.every((c) => c.delta && !Object.keys(c.delta).length && c.finish_reason == null)) return;
      out += `data: ${JSON.stringify(e.choices ? { ...e, choices } : e)}\n\n`;
    }
  });
  const take = () => {
    const text = out;
    out = '';
    return text;
  };
  return {
    model: () => model,
    push: (text) => (done ? '' : (reader.push(text), take())),
    end: () => (reader.end(), take()),
    reply(json) {
      const response = { ...json, choices: json.choices.map((c) => ({ ...c, message: clean(c.message || {}) })) };
      return { events: replayChat(response), response };
    },
  };
}

function gathering(handlers) {
  let model = '';
  let done = false;
  let finish = null;
  let usage = null;
  const calls = new Map();
  const chunk = (e) => {
    if (e.error) {
      done = true;
      return handlers.error(errorInfo(e.error, 'The provider reported an error'));
    }
    if (typeof e.model === 'string' && e.model && e.model !== model) {
      model = e.model;
      handlers.model(model);
    }
    if (isObject(e.usage)) usage = e.usage;
    const choice = list(e.choices).find((c) => !c?.index);
    if (!choice) return undefined;
    const d = choice.delta || choice.message || {};
    const thought = d.reasoning_content ?? d.reasoning;
    if (typeof thought === 'string' && thought) handlers.thinking(thought);
    if (d.thinking_blocks || d.reasoning_items) handlers.keep({ b: d.thinking_blocks, r: d.reasoning_items });
    const text = typeof d.content === 'string' ? d.content : textOf(d.content);
    if (text) handlers.text(text);
    if (typeof d.refusal === 'string' && d.refusal) handlers.text(d.refusal);
    list(d.tool_calls).forEach((part, at) => {
      const key = part?.index ?? (part?.id && ![...calls.values()].some((c) => c.id === part.id) ? `id:${part.id}` : [...calls.keys()].at(-1) ?? at);
      if (!calls.has(key)) calls.set(key, { id: part.id || newId('call'), name: '', args: '', at: calls.size });
      const call = calls.get(key);
      const args = part.function?.arguments;
      const more = typeof args === 'string' ? args : isObject(args) ? JSON.stringify(args) : '';
      if (part.function?.name && !call.name) call.name = part.function.name;
      call.args += more;
      if (call.name) handlers.call(call, more);
    });
    if (choice.finish_reason) finish = choice.finish_reason;
    if (finish === 'error') {
      done = true;
      return handlers.error(errorInfo(choice.error, 'The provider stopped with an error'));
    }
    return undefined;
  };
  const complete = () => {
    if (done) return;
    done = true;
    const made = [...calls.values()].filter((c) => c.name);
    handlers.done(made.length && finish === 'stop' ? 'tool_calls' : finish || 'stop', usage, made);
  };
  const reader = sseReader((e) => {
    if (done) return undefined;
    if (e === null) return handlers.wait();
    if (e === '[DONE]') return finish || calls.size || handlers.started() ? complete() : undefined;
    return isObject(e) ? chunk(e) : undefined;
  });
  return {
    model: () => model,
    push: (text) => (reader.push(text), handlers.take()),
    end() {
      reader.end();
      if (finish) complete();
      return handlers.take();
    },
    reply(json) {
      chunk({ ...json, choices: json.choices.map((c, index) => ({ index, ...c, message: { ...c.message, tool_calls: list(c.message?.tool_calls).map((t, i) => ({ index: i, ...t })) } })) });
      complete();
      return { events: handlers.take(), response: handlers.whole() };
    },
  };
}

const CLAUDE_REASONS = { stop: 'end_turn', length: 'max_tokens', tool_calls: 'tool_use', function_call: 'tool_use', content_filter: 'refusal' };

function messagesSink({ model }) {
  const message = { id: newId('msg'), type: 'message', role: 'assistant', model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 0, output_tokens: 0 } };
  let out = '';
  let started = false;
  let open = null;
  let kept = null;
  let lead = null;
  let late = '';
  let failed = false;
  const emit = (type, body) => {
    out += `event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`;
  };
  const start = () => {
    if (started) return;
    started = true;
    emit('message_start', { message: { ...message, content: [] } });
  };
  const close = () => {
    if (!open) return;
    const { block, index } = open;
    open = null;
    if (block.type === 'thinking') {
      block.signature = packCarry(model, kept || { t: block.thinking });
      kept = null;
      emit('content_block_delta', { index, delta: { type: 'signature_delta', signature: block.signature } });
    }
    emit('content_block_stop', { index });
  };
  const begin = (block, shown) => {
    start();
    close();
    message.content.push(block);
    open = { block, index: message.content.length - 1 };
    emit('content_block_start', { index: open.index, content_block: shown });
  };
  const tool = (call) => {
    const block = { type: 'tool_use', id: call.id, name: call.name, input: {} };
    begin(block, { ...block });
    lead = call;
    lead.block = block;
  };
  return gathering({
    started: () => started,
    model(name) {
      message.model = name;
      start();
    },
    wait() {
      out += started ? 'event: ping\ndata: {"type":"ping"}\n\n' : ': waiting\n\n';
    },
    thinking(text) {
      if (lead) return;
      if (open?.block.type !== 'thinking') begin({ type: 'thinking', thinking: '' }, { type: 'thinking', thinking: '', signature: '' });
      open.block.thinking += text;
      emit('content_block_delta', { index: open.index, delta: { type: 'thinking_delta', thinking: text } });
    },
    keep({ b, r }) {
      if (lead) return;
      if (open?.block.type !== 'thinking') begin({ type: 'thinking', thinking: '' }, { type: 'thinking', thinking: '', signature: '' });
      kept ||= {};
      if (b) kept.b = [...(kept.b || []), ...b];
      if (r) kept.r = [...(kept.r || []), ...r];
    },
    text(text) {
      if (lead) {
        late += text;
        return;
      }
      if (open?.block.type !== 'text') begin({ type: 'text', text: '' }, { type: 'text', text: '' });
      open.block.text += text;
      emit('content_block_delta', { index: open.index, delta: { type: 'text_delta', text } });
    },
    call(call, more) {
      if (!lead) {
        tool(call);
        more = call.args;
      }
      if (call === lead) {
        if (more) emit('content_block_delta', { index: open.index, delta: { type: 'input_json_delta', partial_json: more } });
      } else out += 'event: ping\ndata: {"type":"ping"}\n\n';
    },
    done(finish, usage, calls) {
      start();
      for (const call of calls) {
        if (call !== lead) {
          tool(call);
          emit('content_block_delta', { index: open.index, delta: { type: 'input_json_delta', partial_json: call.args || '{}' } });
        }
        call.block.input = parseArgs(call.args);
      }
      close();
      if (late) {
        begin({ type: 'text', text: late }, { type: 'text', text: '' });
        emit('content_block_delta', { index: open.index, delta: { type: 'text_delta', text: late } });
        close();
      }
      const cached = Number(usage?.prompt_tokens_details?.cached_tokens ?? usage?.prompt_cache_hit_tokens) || 0;
      message.usage = { input_tokens: Math.max(0, (Number(usage?.prompt_tokens) || 0) - cached), cache_creation_input_tokens: 0, cache_read_input_tokens: cached, output_tokens: Number(usage?.completion_tokens) || 0 };
      message.stop_reason = CLAUDE_REASONS[finish] || 'end_turn';
      emit('message_delta', { delta: { stop_reason: message.stop_reason, stop_sequence: null }, usage: message.usage });
      emit('message_stop', {});
    },
    error(error) {
      failed = true;
      emit('error', { error: { ...error, type: /rate|too_many/i.test(`${error.code} ${error.type}`) ? 'rate_limit_error' : /overload/i.test(`${error.code} ${error.type}`) ? 'overloaded_error' : 'api_error' } });
    },
    whole: () => (failed ? null : message),
    take() {
      const text = out;
      out = '';
      return text;
    },
  });
}

const GEMINI_REASONS = { stop: 'STOP', tool_calls: 'STOP', function_call: 'STOP', length: 'MAX_TOKENS', content_filter: 'SAFETY' };

function geminiSink({ model, names }) {
  const responseId = newId('resp');
  const whole = { candidates: [{ content: { role: 'model', parts: [] }, index: 0 }], modelVersion: model, responseId };
  let out = '';
  let started = false;
  let thought = '';
  let kept = null;
  let failed = false;
  const emit = (parts, extra = {}, top = {}) => {
    started = true;
    out += `data: ${JSON.stringify({ candidates: [{ content: { role: 'model', parts }, index: 0, ...extra }], ...top, modelVersion: whole.modelVersion, responseId })}\n\n`;
  };
  const add = (part) => {
    const parts = whole.candidates[0].content.parts;
    const last = parts.at(-1);
    if (typeof part.text === 'string' && typeof last?.text === 'string' && !!last.thought === !!part.thought && !last.thoughtSignature) last.text += part.text;
    else parts.push({ ...part });
  };
  return gathering({
    started: () => started,
    model(name) {
      whole.modelVersion = name;
    },
    wait() {
      out += ': waiting\n\n';
    },
    thinking(text) {
      thought += text;
      add({ text, thought: true });
      emit([{ text, thought: true }]);
    },
    keep({ b, r }) {
      kept ||= {};
      if (b) kept.b = [...(kept.b || []), ...b];
      if (r) kept.r = [...(kept.r || []), ...r];
    },
    text(text) {
      add({ text });
      emit([{ text }]);
    },
    call() {
      out += ': waiting\n\n';
    },
    done(finish, usage, calls) {
      const parts = calls.map((c) => ({ functionCall: { id: c.id, name: names.get(c.name).name, args: parseArgs(c.args) } }));
      if (kept || thought) {
        const signature = packCarry(model, kept ? { ...kept, ...(thought ? { t: thought } : {}) } : { t: thought });
        if (parts.length) parts[0].thoughtSignature = signature;
        else parts.push({ text: '', thoughtSignature: signature });
      }
      for (const part of parts) add(part);
      const cached = Number(usage?.prompt_tokens_details?.cached_tokens ?? usage?.prompt_cache_hit_tokens) || 0;
      const thoughts = Number(usage?.completion_tokens_details?.reasoning_tokens) || 0;
      const usageMetadata = usage ? { promptTokenCount: Number(usage.prompt_tokens) || 0, candidatesTokenCount: Math.max(0, (Number(usage.completion_tokens) || 0) - thoughts), totalTokenCount: Number(usage.total_tokens) || (Number(usage.prompt_tokens) || 0) + (Number(usage.completion_tokens) || 0), ...(cached ? { cachedContentTokenCount: cached } : {}), ...(thoughts ? { thoughtsTokenCount: thoughts } : {}) } : null;
      const finishReason = GEMINI_REASONS[finish] || 'STOP';
      whole.candidates[0].finishReason = finishReason;
      if (usageMetadata) whole.usageMetadata = usageMetadata;
      emit(parts.length ? parts : [{ text: '' }], { finishReason }, usageMetadata ? { usageMetadata } : {});
    },
    error(error) {
      failed = true;
      out += `data: ${JSON.stringify({ error: { code: 500, message: error.message, status: 'INTERNAL', type: error.type } })}\n\n`;
    },
    whole: () => (failed ? null : whole),
    take() {
      const text = out;
      out = '';
      return text;
    },
  });
}

const SOURCES = { chat: chatSource, messages: messagesSource, responses: responsesSource };

function wholeFromChunks(text) {
  const whole = { object: 'chat.completion', model: null, choices: [{ index: 0, message: { role: 'assistant', content: null }, finish_reason: null }], usage: null };
  const [choice] = whole.choices;
  const { message } = choice;
  const calls = new Map();
  let error = null;
  const reader = sseReader((e) => {
    if (!isObject(e)) return;
    if (e.error) error = e.error;
    if (e.model) whole.model = e.model;
    if (e.usage) whole.usage = e.usage;
    const part = list(e.choices).find((c) => !c?.index);
    if (part?.finish_reason) choice.finish_reason = part.finish_reason;
    const d = part?.delta || {};
    if (d.content) message.content = (message.content || '') + d.content;
    const thought = d.reasoning_content ?? d.reasoning;
    if (typeof thought === 'string' && thought) message.reasoning_content = (message.reasoning_content || '') + thought;
    for (const key of ['thinking_blocks', 'reasoning_items']) if (d[key]) message[key] = [...(message[key] || []), ...d[key]];
    for (const t of list(d.tool_calls)) {
      const key = t.index ?? calls.size;
      if (!calls.has(key)) calls.set(key, { id: t.id || newId('call'), type: 'function', function: { name: '', arguments: '' } });
      const call = calls.get(key);
      call.function.name ||= t.function?.name || '';
      call.function.arguments += t.function?.arguments || '';
    }
  });
  reader.push(text);
  reader.end();
  if (calls.size) message.tool_calls = [...calls.values()];
  if (error) return { error };
  return choice.finish_reason ? whole : null;
}

function toHub(from, json) {
  const names = createToolNames();
  if (from === 'responses') {
    const { body, names: known } = toChatRequest(json, { hub: true });
    return { chat: body, names: known };
  }
  if (from === 'messages') return { chat: messagesToChat(json), names };
  if (from === 'gemini') return { chat: geminiToChat(json, names), names };
  if (json.previous_response_id) throw new TranslateError('This request continues a stored reply, which this provider cannot look up.');
  return { chat: structuredClone(json), names };
}

export function convertRequest({ from, to, json, without = new Set(), includeUsage = true, session = '' }) {
  const { chat, names } = toHub(from, json);
  if (session && !chat.prompt_cache_key) chat.prompt_cache_key = session;
  let body;
  if (to === 'messages') body = chatToMessages(chat, { without });
  else if (to === 'responses') body = chatToResponses(chat, { without });
  else {
    delete chat.prompt_cache_key;
    for (const m of chat.messages) {
      delete m.thinking_blocks;
      delete m.reasoning_items;
    }
    body = trimChat(chat, { without, includeUsage });
  }
  if (without.has('whole_reply')) body.stream = true;
  return {
    body,
    translator() {
      const sink = from === 'responses' ? createReplyTranslator({ names, model: json.model }) : from === 'messages' ? messagesSink({ model: json.model }) : from === 'gemini' ? geminiSink({ model: json.model, names }) : chatSink();
      const source = SOURCES[to]();
      return {
        model: () => sink.model(),
        push: (text) => sink.push(source.push(text)),
        end: () => sink.push(source.end()) + sink.end(),
        collect(text) {
          const whole = wholeFromChunks(source.push(text) + source.end());
          return !whole || whole.error ? { error: whole?.error || { message: 'The provider stopped before it was done.', code: 'incomplete_reply' } } : sink.reply(whole);
        },
        reply(reply) {
          const whole = source.reply(reply);
          return whole ? sink.reply(whole) : { events: '', response: null };
        },
      };
    },
  };
}

export function fieldRefused({ to, text, body, without }) {
  if (!body.stream && !without.has('whole_reply') && /\bstream\b.{0,40}(must|required|only|true)|(must|only|requires?).{0,30}\bstream(ing)?\b/i.test(String(text || ''))) return 'whole_reply';
  if (to === 'messages') return dropFromMessages(text, body, without);
  if (to === 'responses') return dropFromResponses(text, body, without);
  return null;
}

export function stripCarriedThinking(json) {
  let changed = false;
  for (const m of list(json?.messages)) {
    if (m?.role !== 'assistant' || !Array.isArray(m.content)) continue;
    const kept = m.content.filter((b) => !(b?.type === 'thinking' && String(b.signature || '').startsWith('plaz:')));
    if (kept.length === m.content.length) continue;
    changed = true;
    m.content = kept.length ? kept : [{ type: 'text', text: '.' }];
  }
  return changed;
}

export function guessTokens(json) {
  let letters = 0;
  let media = 0;
  const walk = (value) => {
    if (typeof value === 'string') {
      if (value.length > 4000 && /^(data:[^,]+,)?[A-Za-z0-9+/=]+$/.test(value.slice(0, 4000))) media++;
      else for (let i = 0; i < value.length; i++) letters += value.charCodeAt(i) > 0x2e80 ? 3 : 1;
    } else if (Array.isArray(value)) value.forEach(walk);
    else if (isObject(value)) {
      for (const [key, v] of Object.entries(value)) {
        letters += key.length;
        walk(v);
      }
    }
  };
  walk({ system: json?.system ?? json?.systemInstruction, messages: json?.messages ?? json?.contents, tools: json?.tools });
  return Math.max(1, Math.round(letters / 3.7) + media * 1500);
}
