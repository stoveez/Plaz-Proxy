// turns.mjs - src/turns.mjs - keeps long chats working on providers that limit turns or requests per session
// The idea of relabelling old turns as user messages comes from TurnSafe Proxy by Lucifer-121-cmd (MIT license).
import { createHash } from 'node:crypto';

const NOTE = '[Earlier part of this conversation, kept word for word. The provider limits how many replies can be sent back, so old replies are shown as user messages.]';
const SESSION_HEADERS = ['session_id', 'session-id', 'conversation_id', 'conversation-id', 'x-session-id', 'thread-id', 'x-claude-code-session-id'];
const MIN_KEPT = 4;

export const isTurnLimit = (text) => /session[_ ]turn[_ ]limit|reached\D{0,40}\d+\D{0,12}(model )?turns|(model|conversation|session) turns?\b.{0,24}(limit|exceed)|(limit|maximum) of \d+ (model )?turns|已回复\s*\d+\s*轮|已满\s*\d+\s*轮/i.test(String(text || ''));
export const isSessionLimit = (text) => /session[_ ]request[_ ]limit|session has reached\D{0,40}\d+ requests/i.test(String(text || ''));
export function reportedLimit(text) {
  const found = /(\d+)\D{0,12}(?:model )?turns/i.exec(text) || /(?:已回复|已满)\s*(\d+)\s*轮/.exec(text);
  const limit = Number(found?.[1]);
  return limit >= 5 && limit <= 100_000 ? limit : 100;
}

const listOf = (json) => (Array.isArray(json?.input) ? 'input' : Array.isArray(json?.messages) ? 'messages' : '');
const blocksOf = (item) => (Array.isArray(item?.content) ? item.content.filter((b) => b && typeof b === 'object') : []);
const isCall = (item) => /^(function|custom_tool|local_shell)_call$/.test(item?.type || '');
const isOutput = (item) => /^(function|custom_tool|local_shell)_call_output$/.test(item?.type || '') || item?.role === 'tool' || blocksOf(item).some((b) => b.type === 'tool_result');

function callIds(item) {
  if (isCall(item)) return [item.call_id || item.id];
  if (item?.role !== 'assistant') return [];
  return [...(item.tool_calls || []).map((c) => c?.id), ...blocksOf(item).filter((b) => b.type === 'tool_use').map((b) => b.id)].filter(Boolean);
}
function outputIds(item) {
  if (item?.role === 'tool') return [item.tool_call_id];
  if (item?.call_id && isOutput(item)) return [item.call_id];
  return blocksOf(item).filter((b) => b.type === 'tool_result').map((b) => b.tool_use_id);
}
function cost(item) {
  if (isCall(item)) return 1;
  if (item?.role !== 'assistant') return 0;
  const text = typeof item.content === 'string' ? item.content : blocksOf(item).some((b) => b.type !== 'tool_use' && b.type !== 'thinking');
  return callIds(item).length + (text ? 1 : 0) || 1;
}

const textOf = (value) => (typeof value === 'string' ? value : value == null ? '' : JSON.stringify(value));

function readParts(content) {
  if (typeof content === 'string') return { text: content, media: [] };
  const text = [];
  const media = [];
  for (const part of Array.isArray(content) ? content : content == null ? [] : [content]) {
    if (typeof part === 'string') text.push(part);
    else if (typeof part?.text === 'string') text.push(part.text);
    else if (typeof part?.refusal === 'string') text.push(part.refusal);
    else if (/^(input_image|image_url|image|input_file|document|file)$/.test(part?.type || '')) media.push(part);
    else if (part?.type === 'thinking' || part?.type === 'redacted_thinking' || part?.type === 'encrypted_content') continue;
    else if (part) text.push(JSON.stringify(part));
  }
  return { text: text.join('\n'), media };
}

function relabel(item, field) {
  const parts = [];
  const media = [];
  const add = (label, content) => {
    const read = readParts(content);
    if (read.text || !read.media.length) parts.push(`[${label}]\n${read.text}`);
    media.push(...read.media);
  };
  if (item.type === 'reasoning') {
    const summary = (item.summary || []).map((s) => s?.text).filter(Boolean).join('\n');
    if (!summary) return null;
    add('earlier reasoning summary', summary);
  } else if (isCall(item)) {
    add(`earlier tool call: ${item.name || 'local_shell'}`, textOf(item.arguments ?? item.input ?? item.action));
  } else if (item.role === 'tool' || item.call_id) {
    add('earlier tool output', item.role === 'tool' ? item.content : item.output);
  } else if (item.role === 'assistant') {
    const blocks = Array.isArray(item.content) ? item.content : [];
    const plain = Array.isArray(item.content) ? blocks.filter((b) => b?.type !== 'tool_use') : item.content;
    if (plain?.length) {
      const read = readParts(plain);
      if (read.text || read.media.length) add('earlier assistant reply', plain);
    }
    for (const b of blocks.filter((x) => x?.type === 'tool_use')) add(`earlier tool call: ${b.name}`, textOf(b.input));
    for (const c of item.tool_calls || []) add(`earlier tool call: ${c?.function?.name}`, textOf(c?.function?.arguments));
  } else {
    for (const b of item.content) {
      if (b?.type === 'tool_result') add('earlier tool output', b.content);
      else if (typeof b?.text === 'string') parts.push(b.text);
      else if (b) media.push(b);
    }
  }
  if (!parts.length && !media.length) return null;
  const text = parts.join('\n\n');
  if (field === 'input') return { type: 'message', role: 'user', content: [...(text ? [{ type: 'input_text', text }] : []), ...media] };
  return { role: 'user', content: media.length ? [...(text ? [{ type: 'text', text }] : []), ...media] : text };
}

export function countTurns(json) {
  const field = listOf(json);
  return field ? json[field].reduce((n, item) => n + cost(item), 0) : 0;
}

export const isUnreadableThinking = (text) => /invalid_encrypted_content|encrypted[_ ]content[^]{0,400}(could not|cannot|can't|not) be (verified|decrypted|parsed|read)|(verify|decrypt)[^]{0,60}encrypted[_ ]content/i.test(String(text || ''));

const thinkingId = (item) => (item?.type === 'reasoning' && typeof item.encrypted_content === 'string' && item.encrypted_content ? createHash('sha256').update(item.encrypted_content).digest('base64url').slice(0, 16) : '');

export const thinkingIds = (json) => (Array.isArray(json?.input) ? json.input.map(thinkingId).filter(Boolean) : []);

export function withoutThinking(json, unreadable) {
  if (!Array.isArray(json?.input) || !unreadable?.size) return null;
  const input = [];
  let dropped = 0;
  for (const item of json.input) {
    if (unreadable.has(thinkingId(item))) {
      dropped++;
      continue;
    }
    if (dropped && item && typeof item === 'object' && 'id' in item && ['message', 'function_call', 'custom_tool_call'].includes(item.type)) {
      const { id, ...rest } = item;
      input.push(rest);
    } else input.push(item);
  }
  return dropped ? { json: { ...json, input }, dropped } : null;
}

export function foldTurns(json, most) {
  const field = listOf(json);
  if (!field) return null;
  const list = json[field];
  const total = countTurns(json);
  const allowed = Math.max(MIN_KEPT, most);
  if (total <= allowed) return null;
  const step = Math.max(1, Math.floor(allowed / 2));
  const target = Math.min(total - MIN_KEPT, Math.ceil((total - allowed) / step) * step);
  if (target <= 0) return null;

  const answered = new Set(list.flatMap(outputIds));
  const open = new Set();
  let folded = 0;
  let cut = 0;
  let cutFolded = 0;
  for (let i = 0; i < list.length; i++) {
    const item = list[i];
    const previous = list[i - 1];
    if (i && !open.size && !isOutput(item) && previous?.type !== 'reasoning' && folded > cutFolded && total - folded >= MIN_KEPT) {
      cut = i;
      cutFolded = folded;
      if (folded >= target) break;
    }
    folded += cost(item);
    for (const id of callIds(item)) if (answered.has(id)) open.add(id);
    for (const id of outputIds(item)) open.delete(id);
  }
  if (!cut) return null;

  const head = [];
  let noted = false;
  for (const item of list.slice(0, cut)) {
    const convert = item?.type === 'reasoning' || isCall(item) || isOutput(item) || item?.role === 'assistant';
    if (!convert) {
      head.push(item);
      continue;
    }
    const message = relabel(item, field);
    if (!message) continue;
    if (!noted) {
      noted = true;
      head.push(field === 'input' ? { type: 'message', role: 'user', content: [{ type: 'input_text', text: NOTE }] } : { role: 'user', content: NOTE });
    }
    head.push(message);
  }
  return { json: { ...json, [field]: [...head, ...list.slice(cut)] }, folded: cutFolded };
}

export function sessionOf(json, headers) {
  if (typeof json?.prompt_cache_key === 'string' && json.prompt_cache_key) return json.prompt_cache_key;
  for (const name of SESSION_HEADERS) if (headers[name]) return String(headers[name]);
  if (typeof json?.metadata?.user_id === 'string') return json.metadata.user_id;
  return '';
}

export function newSessionId(session, round) {
  const h = createHash('sha256').update(`${session}\n${round}`).digest('hex');
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-4${h.slice(13, 16)}-a${h.slice(17, 20)}-${h.slice(20, 32)}`;
}

export function renewSession(json, headers, session, round, canAdd) {
  const next = newSessionId(session, round);
  const outHeaders = { ...headers };
  for (const name of SESSION_HEADERS) if (outHeaders[name]) outHeaders[name] = next;
  delete outHeaders['x-codex-turn-state'];
  const outJson = { ...json };
  if (outJson.prompt_cache_key || canAdd) outJson.prompt_cache_key = next;
  if (typeof outJson.metadata?.user_id === 'string') {
    const user = outJson.metadata.user_id;
    const renewed = user.replace(/(session_|"session_id"\s*:\s*")[0-9a-f-]{8,64}/i, `$1${next}`);
    outJson.metadata = { ...outJson.metadata, user_id: renewed === user ? next : renewed };
  }
  return { json: outJson, headers: outHeaders };
}
