// discover.mjs - src/discover.mjs - finds providers already saved in other apps and reads pasted provider messages
import path from 'node:path';
import os from 'node:os';
import { createHash } from 'node:crypto';
import { appPaths, readAppFile, readCodexProviders } from './apps.mjs';

const KNOWN = {
  openai: ['OpenAI', 'https://api.openai.com/v1', ['OPENAI_API_KEY']],
  anthropic: ['Anthropic', 'https://api.anthropic.com/v1', ['ANTHROPIC_API_KEY', 'ANTHROPIC_AUTH_TOKEN']],
  openrouter: ['OpenRouter', 'https://openrouter.ai/api/v1', ['OPENROUTER_API_KEY']],
  groq: ['Groq', 'https://api.groq.com/openai/v1', ['GROQ_API_KEY']],
  xai: ['xAI', 'https://api.x.ai/v1', ['XAI_API_KEY']],
  deepseek: ['DeepSeek', 'https://api.deepseek.com/v1', ['DEEPSEEK_API_KEY']],
  mistral: ['Mistral', 'https://api.mistral.ai/v1', ['MISTRAL_API_KEY']],
  google: ['Google', 'https://generativelanguage.googleapis.com/v1beta/openai', ['GEMINI_API_KEY', 'GOOGLE_API_KEY']],
};
const KEY_PREFIXES = [[/^sk-or-/, 'openrouter'], [/^sk-ant-/, 'anthropic'], [/^sk-(proj|svcacct|admin)-/, 'openai'], [/^gsk_/, 'groq'], [/^xai-/, 'xai'], [/^AIza/, 'google']];
const PLACEHOLDER = /your|replace|example|placeholder|xxxx|\*{3}|\.{3}|…|<|>|_here\b|local-plaz|local-abdo/i;

const clean = (v) => String(v ?? '').trim();
const isKey = (v) => /^\S{12,4096}$/.test(clean(v)) && !PLACEHOLDER.test(v) && new Set(clean(v)).size >= 6;
const json = (file) => {
  try {
    return JSON.parse(readAppFile(file).replace(/^\uFEFF/, '') || '{}') || {};
  } catch {
    return {};
  }
};

function cleanUrl(value) {
  try {
    const url = new URL(clean(value));
    if (!/^https?:$/.test(url.protocol) || url.username || url.password) return '';
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '');
  } catch {
    return '';
  }
}

const withV1 = (url) => (url && !/\/v\d+\w*(\/|$)/.test(new URL(url).pathname) ? `${url}/v1` : url);

export function nameFromUrl(url, fallback = 'provider') {
  let host = '';
  try {
    host = new URL(url).hostname;
  } catch {}
  const known = Object.values(KNOWN).find(([, base]) => new URL(base).hostname === host);
  if (known) return known[0];
  if (/^[\d.]+$|^\[|^localhost$/.test(host)) return 'local';
  const labels = host.replace(/\.(?:(?:co|com|net|org|gov|edu|ac)\.[a-z]{2}|[^.]+)$/, '').split('.');
  const name = labels.filter((p) => !/^(www|api|gateway|proxy|openai|v1)$/.test(p)).at(-1) || labels.at(-1) || fallback;
  return toName(name);
}

export const toName = (value) => clean(value).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^[^A-Za-z0-9]+|-+$/g, '').slice(0, 40) || 'provider';

export function findProviders({ isOwnUrl, existing, previousClaude }) {
  const found = [];
  const add = (source, name, baseUrl, keys, fromMessages = false) => {
    let url = cleanUrl(baseUrl);
    if (!url || isOwnUrl(url)) return;
    if (fromMessages) url = withV1(url);
    const list = [...new Set((Array.isArray(keys) ? keys : [keys]).map(clean).filter(isKey))];
    if (!list.length) return;
    found.push({ source, name: toName(name || nameFromUrl(url)), baseUrl: url, keys: list });
  };
  const envKey = (name) => (name ? process.env[name] : '');

  const { providers } = readCodexProviders(readAppFile(appPaths.codexConfig()));
  for (const [id, p] of providers) add('Codex', p.name || id, p.base_url, p.experimental_bearer_token || envKey(p.env_key));
  const codexKey = json(path.join(appPaths.codexDir(), 'auth.json')).OPENAI_API_KEY;
  add('Codex', 'OpenAI', KNOWN.openai[1], codexKey);

  const open = json(appPaths.openCodeConfig());
  const auth = json(appPaths.openCodeAuth());
  const ids = new Set([...Object.keys(open.provider || {}), ...Object.keys(open.providers || {}), ...Object.keys(auth)]);
  for (const id of ids) {
    const newer = open.providers?.[id];
    const entry = open.provider?.[id] || (newer ? { name: newer.name, options: newer.settings } : {});
    const ref = /^\{env:([^}]+)\}$/.exec(entry.options?.apiKey || '');
    const key = ref ? envKey(ref[1]) : /^\{/.test(entry.options?.apiKey || '') ? '' : entry.options?.apiKey;
    const saved = auth[id]?.type === 'api' ? auth[id].key : '';
    add('OpenCode', entry.name || KNOWN[id]?.[0] || id, entry.options?.baseURL || KNOWN[id]?.[1], [key, saved]);
  }

  const exo = json(path.join(process.env.USERPROFILE || os.homedir(), 'ExoProxy', 'proxy_config.json'));
  for (const [id, p] of Object.entries(exo.providers || {})) add('Exo Switch', p?.name || id, p?.base_url, [...(p?.keys || []), envKey(p?.env_key)]);

  for (const [source, vars] of [['Claude Code', json(appPaths.claudeSettings()).env || {}], ['Claude Code', previousClaude || {}]]) {
    add(source, '', vars.ANTHROPIC_BASE_URL || KNOWN.anthropic[1], [vars.ANTHROPIC_AUTH_TOKEN, vars.ANTHROPIC_API_KEY], true);
  }

  for (const [id, [name, base, vars]] of Object.entries(KNOWN)) {
    const own = id === 'openai' ? process.env.OPENAI_BASE_URL : id === 'anthropic' ? process.env.ANTHROPIC_BASE_URL : '';
    add('Computer settings', own ? '' : name, own || base, vars.map(envKey), id === 'anthropic');
  }

  const merged = new Map();
  for (const item of found) {
    const saved = existing.find((m) => m.baseUrl === item.baseUrl);
    const known = saved ? saved.keys : [];
    const fresh = item.keys.filter((k) => !known.includes(k));
    if (!fresh.length) continue;
    const old = merged.get(item.baseUrl);
    if (old) {
      old.keys = [...new Set([...old.keys, ...fresh])];
      if (!old.sources.includes(item.source)) old.sources.push(item.source);
    } else merged.set(item.baseUrl, { name: item.name, baseUrl: item.baseUrl, keys: fresh, sources: [item.source], addsTo: saved?.name || null });
  }
  return [...merged.values()].map((m) => ({ ...m, id: createHash('sha256').update(`${m.baseUrl}\n${m.keys.join('\n')}`).digest('hex').slice(0, 16) }));
}

const URL_PATTERN = /https?:\/\/[^\s"'`<>()[\]{},;|，。；、]+/gi;
const BARE_URL = /(?<![\w@/.-])((?:[a-z0-9-]+\.)+[a-z]{2,}(?::\d+)?\/(?:[\w./-]*\/)?v\d\w*)(?![\w-])/gi;

function scoreUrl(raw, before) {
  const url = cleanUrl(raw.replace(/[.:!?*]+$/, ''));
  if (!url) return null;
  const { hostname, pathname } = new URL(url);
  let score = 0;
  if (/\/v\d+\w*(\/|$)/.test(pathname)) score += 5;
  if (/^api[.-]|\.api\./.test(hostname)) score += 3;
  if (/(base[ _-]?url|end ?point|api[ _-]?(url|address|host)|address)\W{0,12}$/i.test(before)) score += 5;
  if (/discord|t\.me|telegram|github|youtube|youtu\.be|twitter|^x\.com|docs?\.|notion|google\.com|reddit/i.test(hostname)) score -= 10;
  if (/\/(docs?|login|register|signup|pricing|dashboard|console|invite|keys?|tokens?|help|status|terms)\b/i.test(pathname)) score -= 6;
  if (/(docs?|website|site|dashboard|sign ?up|register|support|invite|discord|status)\W{0,12}$/i.test(before)) score -= 5;
  return { url: url.replace(/\/(chat\/completions|completions|responses|messages|models|embeddings)$/i, ''), score };
}

export function parsePasted(input) {
  const text = clean(input).replace(/[\u200B-\u200D\u2060\uFEFF]/g, '').slice(0, 60_000);
  const urls = [];
  for (const pattern of [URL_PATTERN, BARE_URL]) {
    for (const m of text.matchAll(pattern)) {
      const raw = pattern === BARE_URL ? `https://${m[1]}` : m[0];
      const scored = scoreUrl(raw, text.slice(Math.max(0, m.index - 40), m.index));
      if (scored) urls.push(scored);
    }
  }
  const best = urls.filter((u) => u.score > -5).sort((a, b) => b.score - a.score)[0];

  const rest = text.replace(URL_PATTERN, ' ');
  const keys = [];
  const take = (value) => {
    const key = clean(value).replace(/^["'`]+|["'`.,;:]+$/g, '');
    if (isKey(key) && !keys.includes(key) && !keys.some((k) => k.includes(key))) keys.push(key);
  };
  for (const m of rest.matchAll(/(?<![\w-])((?:sk|pk|ak|rk|cr|fk|gsk|xai|key|api|nvapi|pplx|hf|r8|tok|plz)[-_][A-Za-z0-9_\-.]{12,}|AIza[\w-]{30,})/g)) take(m[1]);
  for (const m of rest.matchAll(/(?:api[ _-]?keys?|\bkeys?|token|secret|bearer|authorization)(?:[ \t]*\d{1,2}(?!\w))?["'`*]*\s*(?:[:=：]|\bis\b|\n)?\s*["'`*]*(?:bearer\s+)?([A-Za-z0-9_\-./+=]{16,})/gi)) {
    if (/\d/.test(m[1]) && /[A-Za-z]/.test(m[1])) take(m[1]);
  }
  for (const line of rest.split(/\r?\n/)) {
    const value = line.replace(/^\s*(?:[-*•]|\d{1,2}[.)])\s*/, '').trim();
    if (/^[A-Za-z0-9_-]{28,}$/.test(value) && /\d/.test(value) && /[A-Za-z]/.test(value)) take(value);
  }

  const service = KEY_PREFIXES.find(([re]) => keys.some((k) => re.test(k)))?.[1];
  let baseUrl = best?.url || (service ? KNOWN[service][1] : '');
  const guessed = !!baseUrl && baseUrl !== withV1(baseUrl);
  baseUrl = withV1(baseUrl);
  return { baseUrl, keys: keys.slice(0, 20), name: baseUrl ? nameFromUrl(baseUrl) : '', guessedPath: guessed };
}
