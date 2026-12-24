// secrets.mjs - src/secrets.mjs - swaps keys and passwords for stand-ins before a request leaves the PC and puts them back in the reply
import { createHmac, randomBytes } from 'node:crypto';

const START = 'XSECRET_';
const SHAPE = /XSECRET_[0-9A-F]{12}_X/g;
const LENGTH = 22;
const SKIP = new Set(['model', 'id', 'call_id', 'tool_call_id', 'tool_use_id', 'item_id', 'type', 'role', 'name', 'status', 'encrypted_content', 'signature', 'thoughtSignature', 'thought_signature', 'file_data', 'image_url', 'prompt_cache_key', 'previous_response_id', 'cache_control', 'metadata', 'client_metadata', 'tools', 'functionDeclarations', 'mimeType', 'media_type', 'detail', 'effort']);
const KINDS = [
  ['private key', /-----BEGIN (?:[A-Z]+ )*PRIVATE KEY-----[\s\S]{40,8000}?-----END (?:[A-Z]+ )*PRIVATE KEY-----/g],
  ['API key', /\b(?:sk|rk|pk)[-_](?:ant-|or-|proj-|live[-_]|test[-_]|svcacct-)?[A-Za-z0-9_-]{16,250}/g],
  ['GitHub token', /\b(?:gh[pousr]_[A-Za-z0-9]{30,255}|github_pat_[A-Za-z0-9_]{40,255})/g],
  ['token', /\b(?:glpat-[\w-]{20,}|xox[abprs]-[\w-]{10,}|npm_[A-Za-z0-9]{36}|hf_[A-Za-z0-9]{30,}|gsk_[A-Za-z0-9]{40,}|xai-[A-Za-z0-9]{40,}|pypi-[\w-]{50,}|dop_v1_[a-f0-9]{64}|SG\.[\w-]{16,}\.[\w-]{16,}|\d{8,10}:AA[\w-]{33})/g],
  ['cloud key', /\b(?:(?:AKIA|ASIA)[A-Z0-9]{16}|AIza[\w-]{35}|ya29\.[\w-]{20,})/g],
  ['Discord token', /\b[MNO][A-Za-z\d_-]{23,27}\.[A-Za-z\d_-]{6}\.[A-Za-z\d_-]{27,45}\b/g],
  ['Roblox cookie', /_\|WARNING:-DO-NOT-SHARE-THIS[^|]*\|_[A-F0-9]{100,}/g],
  ['login token', /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/g],
  ['password in an address', /(?<=\b[a-z][a-z0-9+.-]{2,20}:\/\/[^\s:/@]{1,80}:)[^\s:/@$<{]{4,200}(?=@[^\s/@]+)/gi],
  ['password', /(?<=^[ \t]*(?:export[ \t]+|set[ \t]+)?[A-Z][A-Z0-9_]*(?:PASSWORD|PASSWD|SECRET|TOKEN|API_?KEY|PRIVATE_?KEY|ACCESS_?KEY)[A-Z0-9_]*[ \t]*=[ \t]*["']?)[^\s"'$<{(#]{8,400}/gm],
];
const COMMON = /^(?:your|my|xxx+|\*+|\.\.\.|changeme|change[-_]me|example|placeholder|password|undefined|null|none|true|false|process\.env|os\.environ)/i;

export function cleanWords(raw) {
  const words = (Array.isArray(raw) ? raw : String(raw ?? '').split(/\r?\n/)).map((w) => String(w ?? '').trim()).filter((w) => w.length >= 4 && w.length <= 300);
  return [...new Set(words)].slice(0, 100);
}

export function createSecrets({ settings, ownKeys = () => [], makeSalt = () => randomBytes(32) }) {
  let salt = null;
  const known = new Map();

  function standIn(secret) {
    const token = `${START}${createHmac('sha256', salt ||= makeSalt()).update(secret).digest('hex').slice(0, 12).toUpperCase()}_X`;
    known.delete(token);
    known.set(token, secret);
    if (known.size > 5000) known.delete(known.keys().next().value);
    return token;
  }

  function hideText(text, exact, found) {
    let out = text;
    const swap = (kind, sure = false) => (value) => {
      if (value.startsWith(START) || (!sure && COMMON.test(value))) return value;
      found.set(value, kind);
      return standIn(value);
    };
    for (const [word, kind] of exact) if (out.includes(word)) out = out.split(word).join(swap(kind, true)(word));
    if (settings().patterns !== false) for (const [kind, shape] of KINDS) out = out.replace(shape, swap(kind));
    return out;
  }

  function hide(json) {
    const { words = [] } = settings();
    const exact = [...ownKeys().filter((k) => k.length >= 12).map((k) => [k, 'key saved in Plaz']), ...words.map((w) => [w, 'your word'])].sort((a, b) => b[0].length - a[0].length);
    const found = new Map();
    const signed = [...known].map(([token, secret]) => [secret, token]).sort((a, b) => b[0].length - a[0].length);
    const walk = (value, key = '') => {
      if (typeof value === 'string') {
        if (value.length < 4 || /^(data:[\w/+.-]+;base64,|[A-Za-z0-9+/_=-]{1000})/.test(value)) return value;
        if (key === 'arguments') {
          try {
            const parsed = JSON.parse(value);
            const size = found.size;
            const swapped = JSON.stringify(walk(parsed));
            return swapped.includes(START) || found.size > size ? swapped : value;
          } catch {}
        }
        return hideText(value, exact, found);
      }
      if (Array.isArray(value)) return value.map((v) => walk(v, key));
      if (!value || typeof value !== 'object') return value;
      if (value.type === 'thinking' && value.signature) return { ...value, thinking: signed.reduce((text, [secret, token]) => (text.includes(secret) ? text.split(secret).join(token) : text), String(value.thinking || '')) };
      return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, SKIP.has(k) ? v : walk(v, k)]));
    };
    const out = {};
    for (const [key, value] of Object.entries(json)) out[key] = SKIP.has(key) ? value : walk(value, key);
    const kinds = {};
    for (const kind of found.values()) kinds[kind] = (kinds[kind] || 0) + 1;
    return { json: out, count: found.size, kinds };
  }

  const inJson = (text) => JSON.stringify(text).slice(1, -1);
  const restore = (text, escape = 0) => text.replace(SHAPE, (token) => {
    if (!known.has(token)) return token;
    let secret = known.get(token);
    for (let i = 0; i < escape; i++) secret = inJson(secret);
    return secret;
  });
  const ARGS = new Set(['arguments', 'partial_json', 'delta_args']);

  function restoreValue(value, key = '') {
    if (typeof value === 'string') return value.includes(START) ? restore(value, ARGS.has(key) ? 1 : 0) : value;
    if (Array.isArray(value)) return value.map((v) => restoreValue(v, key));
    if (!value || typeof value !== 'object') return value;
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, restoreValue(v, k)]));
  }

  const tail = (text) => {
    if (/XSECRET_[0-9A-F]{12}_X$/.test(text)) return '';
    for (let i = Math.max(0, text.length - LENGTH + 1); i < text.length; i++) {
      const part = text.slice(i);
      const fits = part.length <= START.length ? START.startsWith(part) : part.startsWith(START) && /^[0-9A-F]{0,12}_?$/.test(part.slice(START.length));
      if (fits) return part;
    }
    return '';
  };

  function slots(json) {
    const out = [];
    const add = (holder, key, id) => {
      if (typeof holder?.[key] === 'string') out.push({ holder, key, id: `${id}:${key}`, args: ARGS.has(key) });
    };
    if (typeof json?.type === 'string' && typeof json.delta === 'string' && /\.delta$/.test(json.type)) {
      const args = /arguments/.test(json.type);
      out.push({ holder: json, key: 'delta', id: `${json.type}:${json.item_id ?? ''}:${json.output_index ?? ''}:${json.content_index ?? json.summary_index ?? ''}`, args });
    }
    if (json?.type === 'content_block_delta') for (const key of ['text', 'thinking', 'partial_json']) add(json.delta, key, `block${json.index}`);
    for (const c of Array.isArray(json?.choices) ? json.choices : []) {
      for (const key of ['content', 'reasoning_content', 'reasoning', 'refusal']) add(c?.delta, key, `choice${c.index}`);
      for (const t of Array.isArray(c?.delta?.tool_calls) ? c.delta.tool_calls : []) add(t?.function, 'arguments', `call${c.index}.${t.index}`);
    }
    for (const c of Array.isArray(json?.candidates) ? json.candidates : []) for (const p of Array.isArray(c?.content?.parts) ? c.content.parts : []) add(p, 'text', `part${p?.thought ? 't' : ''}`);
    return out;
  }

  function streamRestorer() {
    let buffer = '';
    const held = new Map();
    const write = (event, json) => event.replace(/^data:.*(?:\r?\ndata:.*)*/m, () => `data: ${JSON.stringify(json)}`);
    const flush = (keep = new Set()) => {
      let out = '';
      for (const [id, h] of held) {
        if (keep.has(id)) continue;
        held.delete(id);
        const json = structuredClone(h.json);
        for (const s of slots(json)) s.holder[s.key] = s.id === id ? h.text : '';
        out += `${write(h.event, json)}\n\n`;
      }
      return out;
    };
    function one(event) {
      const data = /^data:(.*(?:\r?\ndata:.*)*)/m.exec(event)?.[1].replace(/\r?\ndata:/g, '\n').trim();
      let json = null;
      if (data && data !== '[DONE]') {
        try {
          json = JSON.parse(data);
        } catch {}
      }
      if (!json) return data === '[DONE]' ? `${flush()}${event}\n\n` : `${event}\n\n`;
      const found = slots(json);
      if (!found.length) {
        const text = data.includes(START) ? write(event, restoreValue(json)) : event;
        return `${flush()}${text}\n\n`;
      }
      const before = flush(new Set(found.map((s) => s.id)));
      const sample = structuredClone(json);
      let changed = false;
      for (const s of found) {
        const waiting = held.get(s.id);
        const text = (waiting?.text || '') + s.holder[s.key];
        held.delete(s.id);
        const rest = tail(text);
        if (rest) held.set(s.id, { text: rest, json: sample, event });
        const now = restore(rest ? text.slice(0, -rest.length) : text, s.args ? 1 : 0);
        if (now !== s.holder[s.key]) {
          s.holder[s.key] = now;
          changed = true;
        }
      }
      return `${before}${changed ? write(event, json) : event}\n\n`;
    }
    return {
      push(text) {
        buffer += text;
        let out = '';
        for (let m; (m = /\r?\n\r?\n/.exec(buffer)); ) {
          const event = buffer.slice(0, m.index);
          buffer = buffer.slice(m.index + m[0].length);
          out += event ? one(event) : '\n\n';
        }
        return out;
      },
      end() {
        const rest = buffer;
        buffer = '';
        return (rest.trim() ? one(rest) : rest) + flush();
      },
    };
  }

  return { hide, restoreValue, streamRestorer, isOn: () => settings().on === true };
}
