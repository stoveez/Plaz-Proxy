// translate.mjs - src/translate.mjs - lets Responses API apps (Codex) use providers that only offer Chat Completions
import { createHash, randomBytes } from 'node:crypto';

const REASONING_TAG = 'plaz:';
const NO_OUTPUT = '(no output was recorded for this call)';
export const newId = (prefix) => `${prefix}_${randomBytes(12).toString('hex')}`;
const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

export class TranslateError extends Error {}

export function isResponsesPath(url) {
  return /\/responses$/.test(String(url).split('?')[0]);
}

export function chatUrl(url) {
  const [path, query] = String(url).split('?');
  return path.replace(/\/responses$/, '/chat/completions') + (query ? `?${query}` : '');
}

export function isRouteMissing(status, text) {
  const body = String(text || '');
  const aboutModel = /\bmodels?\b[\s\S]{0,120}(not found|not exist|unavailable|no access)|(no such|unknown|invalid) model|model_not_found|no available channel/i.test(body);
  if ([404, 405, 501].includes(status)) return !aboutModel;
  if (status < 400) return false;
  return /invalid url|unknown (url|endpoint|route)|(endpoint|route|path) (is )?not (found|supported)|convert_request_failed|responses?( api)? (is )?(not|un)[ -]?(supported|implemented|available)|not implemented/i.test(body) && !aboutModel;
}

const ROUTES = String.raw`\/v1\/(chat\/completions|responses|messages)\b`;
const ROUTE_OFF = new RegExp(String.raw`(已停用|已关闭|已禁用|已下线|不支持|不允许|未开放)[^\n/，。,.]{0,12}${ROUTES}|${ROUTES}[^\n/，。,.]{0,12}(已停用|已关闭|已禁用|已下线|不支持|不允许|未开放)|(does not|doesn['’]t|no longer) (allows?|supports?|offers?) ${ROUTES}|${ROUTES}( api| endpoint| interface)? (is|has been) (disabled|turned off|not (allowed|supported|enabled|available)|no longer)`, 'i');

export function isRouteOff(status, text) {
  const plain = String(text || '').replace(/\\u([0-9a-f]{4})/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16))).replaceAll('\\/', '/');
  return status >= 400 && ROUTE_OFF.test(plain);
}

export function hasTaggedReasoning(buf) {
  return buf.includes(`"${REASONING_TAG}`);
}

export function stripTaggedReasoning(buf) {
  if (!hasTaggedReasoning(buf)) return buf;
  try {
    const json = JSON.parse(buf.toString('utf8'));
    if (!Array.isArray(json.input)) return buf;
    json.input = json.input.filter((item) => !(item?.type === 'reasoning' && String(item.encrypted_content || '').startsWith(REASONING_TAG)));
    return Buffer.from(JSON.stringify(json));
  } catch {
    return buf;
  }
}

export const packCarry = (model, kept) => REASONING_TAG + Buffer.from(JSON.stringify({ m: model, ...kept })).toString('base64');

export function unpackCarry(value, model) {
  if (typeof value !== 'string' || !value.startsWith(REASONING_TAG)) return null;
  try {
    const { m, t, b, r } = JSON.parse(Buffer.from(value.slice(REASONING_TAG.length), 'base64').toString('utf8'));
    if (m !== model) return null;
    return { t: typeof t === 'string' ? t : '', ...(Array.isArray(b) ? { b } : {}), ...(Array.isArray(r) ? { r } : {}) };
  } catch {
    return null;
  }
}

export function createToolNames() {
  const byFlat = new Map();
  const byKey = new Map();
  return {
    add(namespace, name, kind = 'function') {
      const ns = namespace && namespace !== 'functions' ? String(namespace) : '';
      const key = `${ns}\n${name}`;
      const known = byKey.get(key);
      if (known) {
        if (kind !== 'function') byFlat.get(known).kind = kind;
        return known;
      }
      const joined = ns ? `${ns}${/__$/.test(ns) || /^__/.test(name) ? '' : '__'}${name}` : String(name);
      let flat = joined.replace(/[^a-zA-Z0-9_-]/g, '_') || 'tool';
      if (flat.length > 64 || byFlat.has(flat)) {
        flat = `${flat.slice(0, 55)}_${createHash('sha256').update(key).digest('hex').slice(0, 8)}`;
      }
      byFlat.set(flat, { namespace: ns || null, name: String(name), kind });
      byKey.set(key, flat);
      return flat;
    },
    get: (flat) => byFlat.get(flat) || { namespace: null, name: flat, kind: 'function' },
  };
}

const EMPTY_SCHEMA = { type: 'object', properties: {} };
const LOCAL_SHELL_SCHEMA = {
  type: 'object',
  properties: {
    command: { type: 'array', items: { type: 'string' }, description: 'The command and its arguments' },
    working_directory: { type: 'string' },
    timeout_ms: { type: 'number' },
  },
  required: ['command'],
};

function convertTools(list, names) {
  const out = new Map();
  const add = (namespace, name, description, parameters, kind, strict) => {
    if (!name) return;
    const flat = names.add(namespace, name, kind);
    const fn = { name: flat, description: String(description || ''), parameters: isObject(parameters) ? parameters : EMPTY_SCHEMA };
    if (strict === true) fn.strict = true;
    out.set(flat, { type: 'function', function: fn });
  };
  const walk = (tools, namespace) => {
    for (const tool of Array.isArray(tools) ? tools : []) {
      if (!isObject(tool)) continue;
      if (tool.type === 'function') {
        const fn = isObject(tool.function) ? tool.function : tool;
        add(namespace, fn.name, fn.description, fn.parameters, 'function', fn.strict);
      } else if (tool.type === 'namespace') {
        walk(tool.tools, tool.name);
      } else if (tool.type === 'custom') {
        const grammar = tool.format?.definition ? `\n\nThe input must follow this ${tool.format.syntax || ''} grammar:\n${tool.format.definition}` : '';
        add(namespace, tool.name, `${tool.description || ''}\n\nPut the complete raw text in "input".${grammar}`.trim(), {
          type: 'object',
          properties: { input: { type: 'string', description: 'The complete raw input for this tool' } },
          required: ['input'],
        }, 'custom');
      } else if (tool.type === 'local_shell') {
        add(null, 'local_shell', 'Runs a command on the local computer and returns its output.', LOCAL_SHELL_SCHEMA, 'local_shell');
      } else if (tool.type === 'tool_search' && tool.execution === 'client') {
        add(null, 'tool_search', tool.description, tool.parameters, 'tool_search');
      }
    }
  };
  walk(list, null);
  return out;
}

function convertContent(content) {
  if (typeof content === 'string') return { text: content, media: [] };
  const texts = [];
  const media = [];
  for (const part of Array.isArray(content) ? content : []) {
    if (typeof part === 'string') texts.push(part);
    else if (typeof part?.text === 'string') texts.push(part.text);
    else if (typeof part?.refusal === 'string') texts.push(part.refusal);
    else if (part?.type === 'input_image') {
      const url = typeof part.image_url === 'string' ? part.image_url : part.image_url?.url;
      const detail = ['low', 'high', 'auto'].includes(part.detail) ? { detail: part.detail } : {};
      if (url) media.push({ type: 'image_url', image_url: { url, ...detail } });
    } else if (part?.type === 'input_file' && part.file_data) {
      media.push({ type: 'file', file: { filename: part.filename || 'file', file_data: part.file_data } });
    } else if (part?.type === 'input_audio' && part.input_audio) {
      media.push({ type: 'input_audio', input_audio: part.input_audio });
    }
  }
  return { text: texts.join('\n'), media };
}

const joinContent = ({ text, media }) => (media.length ? [...(text ? [{ type: 'text', text }] : []), ...media] : text);

function toolLists(json) {
  const lists = [json.tools];
  for (const item of Array.isArray(json.input) ? json.input : []) {
    if (item?.type === 'additional_tools' || item?.type === 'tool_search_output') lists.push(item.tools);
  }
  return lists.filter(Array.isArray).flat();
}

function callFromItem(item, names) {
  const id = item.call_id || item.id;
  const make = (name, args) => ({ id, type: 'function', function: { name, arguments: args } });
  if (item.type === 'function_call') {
    return make(names.add(item.namespace, item.name), typeof item.arguments === 'string' && item.arguments ? item.arguments : '{}');
  }
  if (item.type === 'custom_tool_call') return make(names.add(item.namespace, item.name, 'custom'), JSON.stringify({ input: String(item.input ?? '') }));
  if (item.type === 'local_shell_call') {
    const { type, ...action } = item.action || {};
    return make(names.add(null, 'local_shell', 'local_shell'), JSON.stringify(action));
  }
  if (item.type === 'tool_search_call' && item.execution === 'client') {
    return make(names.add(null, 'tool_search', 'tool_search'), JSON.stringify(item.arguments ?? {}));
  }
  return null;
}

function outputFromItem(item) {
  if (item.type === 'function_call_output' || item.type === 'custom_tool_call_output' || item.type === 'local_shell_call_output') {
    if (isObject(item.output)) return { text: typeof item.output.content === 'string' ? item.output.content : JSON.stringify(item.output), media: [] };
    return convertContent(item.output);
  }
  if (item.type === 'tool_search_output' && item.execution !== 'server') {
    const found = (item.tools || []).flatMap((t) => (t?.type === 'namespace' ? (t.tools || []).map((x) => `${t.name}: ${x.name}`) : [t?.name])).filter(Boolean);
    return { text: found.length ? `These tools are now available: ${found.join(', ')}` : 'No matching tools were found.', media: [] };
  }
  return null;
}

function buildMessages(json, names, model) {
  const items = typeof json.input === 'string' ? [{ type: 'message', role: 'user', content: json.input }] : Array.isArray(json.input) ? json.input : [];
  const system = [];
  if (typeof json.instructions === 'string' && json.instructions) system.push(json.instructions);
  const callIds = new Set();
  const outputs = new Map();
  for (const item of items) {
    if (!isObject(item)) continue;
    if (item.type === 'item_reference') throw new TranslateError('This request refers to an earlier reply by id, which this provider cannot look up.');
    if (/_call$/.test(item.type || '') && (item.call_id || item.id)) callIds.add(item.call_id || item.id);
    const output = outputFromItem(item);
    if (output && item.call_id) outputs.set(item.call_id, [...(outputs.get(item.call_id) || []), output]);
  }

  const messages = [];
  let turn = null;
  let thinking = '';
  let kept = { b: [], r: [] };
  const flush = () => {
    if (!turn) return;
    const { calls, text, reasoning, blocks, items: kept } = turn;
    turn = null;
    if (!calls.length && !text) return;
    const message = { role: 'assistant', content: text || null };
    if (reasoning) message.reasoning_content = reasoning;
    if (blocks.length) message.thinking_blocks = blocks;
    if (kept.length) message.reasoning_items = kept;
    if (calls.length) message.tool_calls = calls;
    messages.push(message);
    const media = [];
    for (const call of calls) {
      const output = outputs.get(call.id)?.shift();
      messages.push({ role: 'tool', tool_call_id: call.id, content: output ? output.text || (output.media.length ? 'The result is in the next message.' : '(empty)') : NO_OUTPUT });
      if (output) media.push(...output.media);
    }
    if (media.length) messages.push({ role: 'user', content: [{ type: 'text', text: 'Attached tool output:' }, ...media] });
  };
  const openTurn = () => {
    if (turn?.closed) flush();
    turn ||= { calls: [], text: '', reasoning: '', blocks: [], items: [], closed: false };
    if (thinking) {
      turn.reasoning += thinking;
      thinking = '';
    }
    turn.blocks.push(...kept.b);
    turn.items.push(...kept.r);
    kept = { b: [], r: [] };
    return turn;
  };

  for (const item of items) {
    if (!isObject(item)) continue;
    const type = item.type || (item.role ? 'message' : '');
    if (type === 'reasoning') {
      if (turn?.calls.length || turn?.text) flush();
      const saved = unpackCarry(item.encrypted_content, model);
      if (saved) {
        thinking += saved.t;
        kept.b.push(...(saved.b || []));
        kept.r.push(...(saved.r || []));
      }
      continue;
    }
    const call = callFromItem(item, names);
    if (call) {
      openTurn().calls.push(call);
      continue;
    }
    const output = outputFromItem(item);
    if (output) {
      if (item.call_id && callIds.has(item.call_id)) {
        if (turn) turn.closed = true;
      } else {
        flush();
        messages.push({ role: 'user', content: joinContent({ text: `Output from ${item.name || 'an earlier tool call'}:\n${output.text}`, media: output.media }) });
      }
      continue;
    }
    if (type === 'agent_message') {
      flush();
      const content = convertContent(item.content);
      messages.push({ role: 'user', content: joinContent({ text: `Message from ${item.author || 'another agent'}:\n${content.text}`, media: content.media }) });
      continue;
    }
    if (type !== 'message') continue;
    const content = convertContent(item.content);
    if (item.role === 'assistant') {
      if (turn?.calls.length) flush();
      const open = openTurn();
      open.text += (open.text && content.text ? '\n' : '') + content.text;
      continue;
    }
    flush();
    thinking = '';
    kept = { b: [], r: [] };
    if (item.role === 'system' || item.role === 'developer') {
      if (!messages.length) system.push(content.text);
      else messages.push({ role: 'system', content: content.text });
      continue;
    }
    if (content.text || content.media.length) messages.push({ role: 'user', content: joinContent(content) });
  }
  flush();
  const lead = system.filter(Boolean).join('\n\n');
  return lead ? [{ role: 'system', content: lead }, ...messages] : messages;
}

function convertToolChoice(choice, names) {
  if (choice === 'none' || choice === 'required') return choice;
  if (!isObject(choice)) return undefined;
  if (choice.type === 'allowed_tools') return choice.mode === 'required' ? 'required' : undefined;
  if (choice.name && ['function', 'custom'].includes(choice.type)) {
    return { type: 'function', function: { name: names.add(choice.namespace, choice.name) } };
  }
  return undefined;
}

export function toChatRequest(json, { without = new Set(), includeUsage = true, hub = false } = {}) {
  if (json.previous_response_id) {
    throw new TranslateError('This app asked the provider to continue a stored reply (previous_response_id). This provider only offers Chat Completions, which does not store replies.');
  }
  const names = createToolNames();
  const tools = convertTools(toolLists(json), names);
  const body = { model: json.model, messages: buildMessages(json, names, json.model), stream: json.stream === true };
  if (tools.size) {
    body.tools = [...tools.values()];
    const choice = convertToolChoice(json.tool_choice, names);
    if (choice) body.tool_choice = choice;
    if (json.parallel_tool_calls === false) body.parallel_tool_calls = false;
  }
  for (const key of ['temperature', 'top_p']) {
    if (typeof json[key] === 'number') body[key] = json[key];
  }
  if (json.max_output_tokens) body.max_tokens = json.max_output_tokens;
  if (json.reasoning?.effort) body.reasoning_effort = json.reasoning.effort;
  const format = json.text?.format;
  if (format?.type === 'json_schema' || format?.type === 'json_object') {
    body.response_format = format.type === 'json_object'
      ? { type: 'json_object' }
      : { type: 'json_schema', json_schema: { name: format.name || 'reply', schema: format.schema, ...(format.strict != null ? { strict: format.strict } : {}) } };
  }
  if (hub) {
    if (typeof json.prompt_cache_key === 'string') body.prompt_cache_key = json.prompt_cache_key;
    return { body, names };
  }
  for (const m of body.messages) {
    delete m.thinking_blocks;
    delete m.reasoning_items;
  }
  return { body: trimChat(body, { without, includeUsage }), names };
}

export function trimChat(body, { without = new Set(), includeUsage = true } = {}) {
  for (const key of ['tool_choice', 'parallel_tool_calls', 'temperature', 'top_p', 'reasoning_effort', 'stop']) if (without.has(key)) delete body[key];
  if (body.max_tokens && without.has('max_tokens')) {
    if (!without.has('max_completion_tokens')) body.max_completion_tokens = body.max_tokens;
    delete body.max_tokens;
  }
  if (without.has('high_effort') && body.reasoning_effort && !['none', 'minimal', 'low', 'medium', 'high'].includes(body.reasoning_effort)) body.reasoning_effort = 'high';
  if (body.response_format && without.has('response_format')) {
    const { schema } = body.response_format.json_schema || {};
    const rule = `Reply with JSON only, with no other text.${schema ? ` It must match this JSON schema:\n${JSON.stringify(schema)}` : ''}`;
    delete body.response_format;
    if (body.messages[0]?.role === 'system') body.messages[0].content += `\n\n${rule}`;
    else body.messages.unshift({ role: 'system', content: rule });
  }
  if (without.has('reasoning_content')) for (const m of body.messages) delete m.reasoning_content;
  if (without.has('strict')) for (const t of body.tools || []) delete t.function.strict;
  if (without.has('late_system')) {
    body.messages = body.messages.map((m, i) => (i && m.role === 'system' ? { role: 'user', content: `Instructions from the app:\n${m.content}` } : m));
  }
  if (body.stream && includeUsage) body.stream_options = { include_usage: true };
  return body;
}

export function fieldToDrop(text, body, without) {
  const message = String(text || '');
  const sent = {
    late_system: body.messages.some((m, i) => i && m.role === 'system') && /system (message|role)[^.]{0,60}(beginning|first|start)/i.test(message),
    reasoning_content: body.messages.some((m) => m.reasoning_content) && /reasoning_content/i.test(message),
    reasoning_effort: body.reasoning_effort && /reasoning[_. ]?effort/i.test(message),
    parallel_tool_calls: 'parallel_tool_calls' in body && /parallel_tool_calls/i.test(message),
    response_format: body.response_format && /response_format|json_schema/i.test(message),
    tool_choice: body.tool_choice && /tool_choice/i.test(message),
    max_tokens: body.max_tokens && /max_tokens/i.test(message),
    max_completion_tokens: body.max_completion_tokens && /max_completion_tokens/i.test(message),
    temperature: 'temperature' in body && /temperature/i.test(message),
    top_p: 'top_p' in body && /top_p/i.test(message),
    stop: body.stop && /\bstop\b/i.test(message),
    strict: body.tools?.some((t) => t.function.strict) && /\bstrict\b/i.test(message),
  };
  const field = Object.keys(sent).find((k) => sent[k]);
  if (!field) return null;
  if (field === 'reasoning_effort' && !['none', 'minimal', 'low', 'medium', 'high'].includes(body.reasoning_effort)) return 'high_effort';
  return without.has(field) ? null : field;
}

function convertUsage(usage) {
  if (!isObject(usage)) return null;
  const input = Number(usage.prompt_tokens) || 0;
  const output = Number(usage.completion_tokens) || 0;
  return {
    input_tokens: input,
    input_tokens_details: { cached_tokens: Number(usage.prompt_tokens_details?.cached_tokens ?? usage.prompt_cache_hit_tokens) || 0 },
    output_tokens: output,
    output_tokens_details: { reasoning_tokens: Number(usage.completion_tokens_details?.reasoning_tokens) || 0 },
    total_tokens: Number(usage.total_tokens) || input + output,
  };
}

function customInput(args) {
  try {
    const parsed = JSON.parse(args);
    if (typeof parsed === 'string') return parsed;
    if (typeof parsed?.input === 'string') return parsed.input;
    const texts = Object.values(parsed || {}).filter((v) => typeof v === 'string');
    return texts.length === 1 ? texts[0] : args;
  } catch {
    return args;
  }
}

export function createReplyTranslator({ names, model }) {
  const response = { id: newId('resp'), object: 'response', created_at: Math.floor(Date.now() / 1000), status: 'in_progress', model: null, output: [], usage: null };
  const calls = new Map();
  let sequence = 0;
  let nextIndex = 0;
  let started = false;
  let ended = false;
  let finish = null;
  let open = null;
  let buffer = '';
  let out = '';

  const emit = (type, data) => {
    out += `event: ${type}\ndata: ${JSON.stringify({ type, sequence_number: sequence++, ...data })}\n\n`;
  };
  const snapshot = () => ({ ...response, output: response.output.filter(Boolean) });
  const start = () => {
    if (started) return;
    started = true;
    emit('response.created', { response: snapshot() });
    emit('response.in_progress', { response: snapshot() });
  };
  const finishItem = (index, item) => {
    response.output[index] = item;
    emit('response.output_item.done', { output_index: index, item });
  };

  const closeOpen = () => {
    if (!open) return;
    const { kind, id, index, text, kept } = open;
    open = null;
    if (kind === 'reasoning') {
      emit('response.reasoning_summary_text.done', { item_id: id, output_index: index, summary_index: 0, text });
      emit('response.reasoning_summary_part.done', { item_id: id, output_index: index, summary_index: 0, part: { type: 'summary_text', text } });
      finishItem(index, { id, type: 'reasoning', summary: [{ type: 'summary_text', text }], encrypted_content: packCarry(model, { t: text, ...kept }) });
      return;
    }
    const part = { type: 'output_text', text, annotations: [] };
    emit('response.output_text.done', { item_id: id, output_index: index, content_index: 0, text });
    emit('response.content_part.done', { item_id: id, output_index: index, content_index: 0, part });
    finishItem(index, { id, type: 'message', role: 'assistant', status: 'completed', content: [part] });
  };
  const write = (kind, delta) => {
    if (open?.kind !== kind) {
      closeOpen();
      open = { kind, id: newId(kind === 'reasoning' ? 'rs' : 'msg'), index: nextIndex++, text: '' };
      const { id, index } = open;
      if (kind === 'reasoning') {
        emit('response.output_item.added', { output_index: index, item: { id, type: 'reasoning', summary: [], encrypted_content: null } });
        emit('response.reasoning_summary_part.added', { item_id: id, output_index: index, summary_index: 0, part: { type: 'summary_text', text: '' } });
      } else {
        emit('response.output_item.added', { output_index: index, item: { id, type: 'message', role: 'assistant', status: 'in_progress', content: [] } });
        emit('response.content_part.added', { item_id: id, output_index: index, content_index: 0, part: { type: 'output_text', text: '', annotations: [] } });
      }
    }
    open.text += delta;
    if (!delta) return;
    if (kind === 'reasoning') emit('response.reasoning_summary_text.delta', { item_id: open.id, output_index: open.index, summary_index: 0, delta });
    else emit('response.output_text.delta', { item_id: open.id, output_index: open.index, content_index: 0, delta });
  };

  const callItem = (call, done) => {
    const { target, id, callId, args } = call;
    const base = { id, call_id: callId, status: done ? 'completed' : 'in_progress' };
    const where = target.namespace ? { namespace: target.namespace } : {};
    if (target.kind === 'custom') return { ...base, type: 'custom_tool_call', name: target.name, ...where, input: done ? customInput(args) : '' };
    if (target.kind === 'function') return { ...base, type: 'function_call', name: target.name, ...where, arguments: done ? args.trim() || '{}' : '' };
    let parsed = {};
    try {
      parsed = JSON.parse(args);
    } catch {}
    if (target.kind === 'local_shell') return { ...base, type: 'local_shell_call', action: { type: 'exec', ...parsed, command: Array.isArray(parsed.command) ? parsed.command.map(String) : [] } };
    return { ...base, type: 'tool_search_call', execution: 'client', arguments: parsed };
  };
  const readCalls = (list) => {
    list.forEach((part, position) => {
      if (!isObject(part)) return;
      const key = part.index ?? (part.id && ![...calls.values()].some((c) => c.callId === part.id) ? `id:${part.id}` : [...calls.keys()].at(-1) ?? position);
      let call = calls.get(key);
      if (!call) {
        call = { callId: part.id || newId('call'), id: newId('fc'), args: '', target: null, index: -1 };
        calls.set(key, call);
      }
      const name = part.function?.name;
      const args = part.function?.arguments;
      const delta = typeof args === 'string' ? args : isObject(args) ? JSON.stringify(args) : '';
      if (!call.target && name) {
        closeOpen();
        call.target = names.get(name);
        call.index = nextIndex++;
        emit('response.output_item.added', { output_index: call.index, item: callItem(call, false) });
        if (call.args && call.target.kind === 'function') emit('response.function_call_arguments.delta', { item_id: call.id, output_index: call.index, delta: call.args });
      }
      call.args += delta;
      if (delta && call.target?.kind === 'function') emit('response.function_call_arguments.delta', { item_id: call.id, output_index: call.index, delta });
    });
  };
  const closeCalls = () => {
    for (const call of calls.values()) {
      if (!call.target) continue;
      const item = callItem(call, true);
      if (item.type === 'function_call') emit('response.function_call_arguments.done', { item_id: call.id, output_index: call.index, arguments: item.arguments });
      if (item.type === 'custom_tool_call') {
        emit('response.custom_tool_call_input.delta', { item_id: call.id, call_id: call.callId, output_index: call.index, delta: item.input });
        emit('response.custom_tool_call_input.done', { item_id: call.id, output_index: call.index, input: item.input });
      }
      finishItem(call.index, item);
    }
    calls.clear();
  };

  const fail = (error) => {
    if (ended) return;
    ended = true;
    const info = isObject(error) ? error : { message: String(error) };
    emit('error', { error: { ...info, message: info.message || 'The provider reported an error', code: info.code ?? info.type ?? 'upstream_error' } });
  };
  const complete = () => {
    if (ended) return;
    ended = true;
    start();
    closeOpen();
    closeCalls();
    const cut = finish === 'length' ? 'max_output_tokens' : finish === 'content_filter' ? 'content_filter' : null;
    response.status = cut ? 'incomplete' : 'completed';
    if (cut) response.incomplete_details = { reason: cut };
    emit(cut ? 'response.incomplete' : 'response.completed', { response: snapshot() });
  };

  const readChunk = (json) => {
    if (ended || !isObject(json)) return;
    if (json.error) return void fail(json.error);
    if (typeof json.model === 'string' && json.model && json.model !== response.model) {
      response.model = json.model;
      if (started) emit('response.in_progress', { response: snapshot() });
    }
    const usage = convertUsage(json.usage);
    if (usage) response.usage = usage;
    const choice = json.choices?.find((c) => !c?.index) ?? null;
    if (!choice && !usage) return;
    start();
    if (!choice) return;
    const delta = choice.delta || choice.message || {};
    const thought = delta.reasoning_content ?? delta.reasoning;
    if (typeof thought === 'string' && thought) write('reasoning', thought);
    if (delta.thinking_blocks || delta.reasoning_items) {
      if (open?.kind !== 'reasoning') write('reasoning', '');
      open.kept ||= {};
      if (delta.thinking_blocks) open.kept.b = [...(open.kept.b || []), ...delta.thinking_blocks];
      if (delta.reasoning_items) open.kept.r = [...(open.kept.r || []), ...delta.reasoning_items];
    }
    const text = typeof delta.content === 'string' ? delta.content : Array.isArray(delta.content) ? convertContent(delta.content).text : '';
    if (text) write('text', text);
    if (typeof delta.refusal === 'string' && delta.refusal) write('text', delta.refusal);
    if (Array.isArray(delta.tool_calls)) readCalls(delta.tool_calls);
    if (choice.finish_reason) finish = choice.finish_reason;
    if (finish === 'error') fail(choice.error || 'The provider stopped with an error');
  };
  const readEvent = (raw) => {
    const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trimStart()).join('\n').trim();
    if (!data) {
      if (raw.startsWith(':')) out += ': waiting\n\n';
      return;
    }
    if (data === '[DONE]') {
      if (finish || response.output.length || open || calls.size) complete();
      return;
    }
    try {
      readChunk(JSON.parse(data));
    } catch (e) {
      if (!(e instanceof SyntaxError)) throw e;
    }
  };
  const take = () => {
    const text = out;
    out = '';
    return text;
  };

  return {
    model: () => response.model || '',
    push(text) {
      buffer += text;
      for (let m; (m = /\r?\n\r?\n/.exec(buffer)); ) {
        const raw = buffer.slice(0, m.index);
        buffer = buffer.slice(m.index + m[0].length);
        readEvent(raw);
      }
      return take();
    },
    end() {
      if (buffer.trim()) readEvent(buffer);
      buffer = '';
      if (finish && !ended) complete();
      return take();
    },
    reply(json) {
      readChunk(json);
      if (!ended && Array.isArray(json?.choices) && json.choices.length) complete();
      return { events: take(), response: ended && response.status !== 'in_progress' ? snapshot() : null };
    },
  };
}

export function translatedReader(reader, translator) {
  const decoder = new TextDecoder('utf-8');
  const encoder = new TextEncoder();
  let done = false;
  return {
    async read() {
      while (!done) {
        const chunk = await reader.read();
        const text = chunk.done ? translator.push(decoder.decode()) + translator.end() : translator.push(decoder.decode(chunk.value, { stream: true }));
        done = chunk.done;
        if (text) return { value: encoder.encode(text), done: false };
      }
      return { value: undefined, done: true };
    },
    cancel: (reason) => reader.cancel(reason),
  };
}

export function textReader(text) {
  let sent = false;
  return {
    async read() {
      if (sent || !text) return { value: undefined, done: true };
      sent = true;
      return { value: new TextEncoder().encode(text), done: false };
    },
    async cancel() {},
  };
}

const event = (type, body) => `event: ${type}\ndata: ${JSON.stringify({ type, ...body })}\n\n`;

function replayMessages(reply) {
  const usage = reply.usage || {};
  const out = [event('message_start', { message: { ...reply, content: [], stop_reason: null, stop_sequence: null } })];
  reply.content.forEach((block, index) => {
    const isText = block?.type === 'text';
    const isTool = block?.type === 'tool_use';
    const isThinking = block?.type === 'thinking';
    out.push(event('content_block_start', { index, content_block: isText ? { ...block, text: '' } : isTool ? { ...block, input: {} } : isThinking ? { ...block, thinking: '', signature: '' } : block }));
    if (isText) out.push(event('content_block_delta', { index, delta: { type: 'text_delta', text: block.text || '' } }));
    if (isTool) out.push(event('content_block_delta', { index, delta: { type: 'input_json_delta', partial_json: JSON.stringify(block.input ?? {}) } }));
    if (isThinking) {
      out.push(event('content_block_delta', { index, delta: { type: 'thinking_delta', thinking: block.thinking || '' } }));
      if (block.signature) out.push(event('content_block_delta', { index, delta: { type: 'signature_delta', signature: block.signature } }));
    }
    out.push(event('content_block_stop', { index }));
  });
  out.push(event('message_delta', { delta: { stop_reason: reply.stop_reason ?? 'end_turn', stop_sequence: reply.stop_sequence ?? null }, usage }), event('message_stop', {}));
  return out.join('');
}

function replayResponse(reply) {
  const started = { ...reply, status: 'in_progress', output: [] };
  const out = [['response.created', { response: started }], ['response.in_progress', { response: started }]];
  reply.output.forEach((item, index) => {
    const parts = item?.type === 'message' && Array.isArray(item.content) ? item.content : [];
    out.push(['response.output_item.added', { output_index: index, item: parts.length ? { ...item, status: 'in_progress', content: [] } : item }]);
    parts.forEach((part, at) => {
      if (typeof part?.text !== 'string') return;
      const where = { item_id: item.id, output_index: index, content_index: at };
      out.push(['response.content_part.added', { ...where, part: { ...part, text: '' } }], ['response.output_text.delta', { ...where, delta: part.text }], ['response.output_text.done', { ...where, text: part.text }], ['response.content_part.done', { ...where, part }]);
    });
    out.push(['response.output_item.done', { output_index: index, item }]);
  });
  out.push([`response.${['incomplete', 'failed'].includes(reply.status) ? reply.status : 'completed'}`, { response: reply }]);
  return out.map(([type, body], sequence_number) => event(type, { sequence_number, ...body })).join('');
}

export function replayChat(reply) {
  const { choices, usage, ...rest } = reply;
  const base = { ...rest, object: 'chat.completion.chunk' };
  const line = (body) => `data: ${JSON.stringify({ ...base, ...body })}\n\n`;
  const deltas = choices.map((c, i) => {
    const { tool_calls: calls, ...message } = c?.message || {};
    return { index: c?.index ?? i, delta: { role: 'assistant', ...message, ...(Array.isArray(calls) ? { tool_calls: calls.map((call, index) => ({ index, ...call })) } : {}) }, finish_reason: null };
  });
  const ends = choices.map((c, i) => ({ index: c?.index ?? i, delta: {}, finish_reason: c?.finish_reason ?? 'stop' }));
  return `${line({ choices: deltas })}${line({ choices: ends, ...(usage ? { usage } : {}) })}data: [DONE]\n\n`;
}

export function replayAsStream(url, reply) {
  const path = String(url).split('?')[0];
  if (/\/chat\/completions$/.test(path) && Array.isArray(reply?.choices)) return replayChat(reply);
  if (/\/responses$/.test(path) && Array.isArray(reply?.output)) return replayResponse(reply);
  if (/\/messages$/.test(path) && Array.isArray(reply?.content)) return replayMessages(reply);
  return '';
}
