#!/usr/bin/env node
/**
 * Plaz Proxy for OpenAI-compatible agents, applications and SDKs.
 *
 * Sits on 127.0.0.1 and forwards Responses and Chat Completions traffic to a selected
 * upstream "mode" (e.g. primary, backup). Each mode has its own baseUrl,
 * bearerToken and model. /v1/* requests use the default mode (configured in
 * config.json); an explicit mode can be selected per request via
 * /m/<mode>/v1/*. When a mode defines "model", the outgoing request's model
 * field is rewritten to it, so Codex only ever talks to the local proxy while
 * every upstream gets its own model name.
 *
 * When the selected upstream is overloaded (HTTP 429 gateway_queue_full, 5xx,
 * timeouts, dropped connections) it keeps retrying with jittered exponential
 * backoff. Non-retryable responses (400/401/403/404/422, e.g. quota exhausted
 * or endpoint disabled) are relayed straight back; modes never silently
 * answer for each other.
 *
 * Key behaviours:
 *  - Streams (POST .../responses with "stream": true):
 *      * immediately relays a healthy upstream SSE stream (no buffering);
 *      * if upstream is busy, sends HTTP 200 SSE headers early and writes SSE
 *        comment heartbeats every few seconds so Codex stays connected while
 *        the upstream is retried (until the retry limits are reached or the
 *        client disconnects);
 *      * holds back only prelude events (response.created, *.added, etc.) so a
 *        failed/dropped attempt that produced no content yet can be retried
 *        without Codex ever seeing it;
 *      * once real content starts (first delta / done / terminal event) complete
 *        events are passed through live and unmodified; if the upstream drops
 *        before a terminal event, an SSE error event is appended.
 *  - Non-streaming requests are retried the same way, then relayed buffered. A
 *    POST that exceeds nonStreamTimeoutMs gets 504 and is never sent again.
 *  - Non-retryable 4xx responses from the last remaining upstream are passed
 *    through untouched (or, if the 200 SSE stream was already opened, reported
 *    as an SSE error event).
 *
 * Zero external dependencies (Node >= 20, uses built-in fetch/undici).
 */
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { execFile, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createRouting, isAppRefused, isOutOfCredit, keyId, keysOf } from './routing.mjs';
import { createAlerts } from './alerts.mjs';
import { APP_NAMES, appPaths, createApps, readAppFile, readCodexProviders } from './apps.mjs';
import { apiBase, createAddressFinder, createDoctor, createMonitor, replacedItem, suggestModel } from './doctor.mjs';
import { createRunning } from './running.mjs';
import { findProviders, parsePasted, toName } from './discover.mjs';
import { TransferError, lockSetup, unlockSetup } from './transfer.mjs';
import { TranslateError, fieldToDrop, hasTaggedReasoning, isResponsesPath, isRouteMissing, isRouteOff, replayAsStream, stripTaggedReasoning, textReader, translatedReader } from './translate.mjs';
import { chatTidier, settledReader, tidyChatReply } from './endings.mjs';
import { FORMATS, FORMAT_NAMES, convertRequest, endpointUrl, fieldRefused, formatOf, guessTokens, orderFor, readGeminiPath, stripCarriedThinking } from './bridge.mjs';
import { OLD_LOGS, PROVIDER_ID_HEADERS } from './history.mjs';
import { ScoreStore } from './scores.mjs';
import { foldTurns, isSessionLimit, isTurnLimit, isUnreadableThinking, renewSession, reportedLimit, sessionOf, thinkingIds, withoutThinking } from './turns.mjs';
import { createBalances, showAmount } from './balance.mjs';
import { cleanSpending, createSpending } from './spending.mjs';
import { createUndo, settingsBefore } from './undo.mjs';
import { createTraffic, measureAddress } from './traffic.mjs';
import { cleanWords, createSecrets } from './secrets.mjs';
import { createEnvironment } from './environment.mjs';
import { createModelNews } from './modelnews.mjs';
import { createCodexModels, splitProvider } from './codexmodels.mjs';
import { readPastAside } from './pastuse.mjs';
import { createFingerprint } from './fingerprint.mjs';
import { UsageStore, cleanPrice, cleanPrices, cleanProviderPrices, localDay, mergeUsage, readListedPrice, readUsage } from './usage.mjs';
import { createUpdater } from './updater.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

for (const [name, value] of Object.entries(process.env)) {
  if (name.startsWith('ABDO_')) process.env[`PLAZ_${name.slice(5)}`] ??= value;
}

const VERSION = '3.3.0';

const DEFAULTS = {
  host: '127.0.0.1',
  port: 8787,
  upstream: 'https://api.example.com/v1',
  // Global model deny-list applied to EVERY provider/mode. Per-mode entries are
  // added on top of this list; set to [] in config.json to disable globally.
  blockedModels: ['gpt-6-luna'],
  // Max time to wait for upstream response headers for one attempt.
  headerTimeoutMs: 180000,
  // Once upstream sent SSE headers but before any real content arrives, max
  // silence (no bytes at all) before the attempt is abandoned and retried.
  precommitStallTimeoutMs: 120000,
  finishGraceMs: 2500,
  answerStallMs: 300000,
  // How often SSE comment heartbeats are written to Codex while waiting.
  heartbeatIntervalMs: 5000,
  // If no upstream headers have arrived after this long, open the 200 SSE
  // stream to Codex early (with heartbeats) so client-side timeouts can't fire.
  earlyHeadersGraceMs: 3000,
  // Retry backoff: exponential from initial to max, with +/- jitter.
  backoffInitialMs: 500,
  backoffMaxMs: 20000,
  backoffJitter: 0.25,
  // Cap on Retry-After we are willing to honour (ms).
  retryAfterMaxMs: 60000,
  maxRetryAttempts: 30,
  maxRetryDurationMs: 600000,
  nonStreamTimeoutMs: 900000,
  allowedOrigins: [],
  modelGuard: 'strict',
  maxModelSwapRetries: 2,
  backupAfterFailures: 3,
  trackUsage: true,
  checkForUpdates: true,
  syncApps: true,
  alerts: true,
  fixTurnLimits: true,
  helperModels: false,
  namedOnly: false,
  hideSecrets: { on: false, patterns: true, words: [] },
  modelNews: true,
  codexModels: true,
  watchModels: false,
  watchProblems: true,
  spending: null,
  lowCredit: 1,
  sharing: 'off',
  appProviders: {},
  maxBodyBytes: 64 * 1024 * 1024,
  logFile: 'proxy.log',
  retryHttpStatuses: [408, 425, 429, 500, 502, 503, 504, 520, 521, 522, 523, 524, 529],
  retryErrorCodes: [
    'gateway_queue_full',
    'server_is_overloaded',
    'overloaded',
    'overloaded_error',
    'rate_limit_exceeded',
    'rate_limit_error',
    'server_error',
    'internal_error',
    'service_unavailable',
    'temporarily_unavailable',
    'too_many_requests',
    'capacity_exceeded',
  ],
  permanentErrorCodes: [
    'insufficient_quota',
    'insufficient_user_quota',
    'insufficient_balance',
    'billing_hard_limit_reached',
    'billing_not_active',
    'usage_limit_reached',
    'usage_not_included',
    'account_deactivated',
    'invalid_api_key',
    'authentication_error',
    'permission_error',
    'context_length_exceeded',
    'invalid_prompt',
    'content_policy_violation',
  ],
};
const MODEL_GUARDS = ['strict', 'blocked-only', 'off'];
const PERMANENT_STREAM_CODES = new Set(['invalid_request_error', 'model_not_found', 'not_found_error']);

/**
 * Canonical form used ONLY for policy comparisons (blocked/allowed matching).
 * Matching is case-insensitive, ignores surrounding whitespace and accepts a
 * provider-prefixed name such as "openai/gpt-6-luna" for the rule "gpt-6-luna".
 * The model string sent upstream is never rewritten by this helper.
 */
function canonicalModel(value) {
  let s = String(value ?? '').trim();
  if (!s) return '';
  const slash = s.lastIndexOf('/');
  if (slash >= 0 && slash < s.length - 1) s = s.slice(slash + 1);
  return s.trim().toLowerCase();
}

function baseModel(value) {
  let s = canonicalModel(value).replace(/[:@][a-z0-9._-]+$/, '').replace(/[._\s]+/g, '-');
  for (let before = ''; before !== s; ) {
    before = s;
    s = s.replace(/-(latest|preview|exp|experimental|beta|stable|\d{4}-\d{2}-\d{2}|\d{8}|\d{2}-\d{2}|0\d{3}|1[0-2]\d{2})$/, '');
  }
  return s;
}

function findBlockedRule(list, model) {
  const key = baseModel(model);
  if (!key) return null;
  const full = canonicalModel(model);
  for (const rule of list || []) {
    if (rule.includes('*')) {
      const pattern = canonicalModel(rule).split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*');
      if (new RegExp(`^${pattern}$`).test(full) || new RegExp(`^${pattern}$`).test(key)) return rule;
      continue;
    }
    const want = baseModel(rule);
    if (want && (key === want || key.startsWith(`${want}-`))) return rule;
  }
  return null;
}

const CHEAPER_WORDS = /^(mini|nano|micro|lite|light|flash|small|tiny|haiku|luna|terra|spark|flashlite|instant|fast|turbo|air|distill|distilled|\d+b)$/;
const EFFORT_WORDS = /^(minimal|low|medium|high|xhigh|max|thinking|reasoning|online|fast)$/;

const FAMILY_WORDS = /^(gpt|claude|gemini|gemma|deepseek|llama|kimi|glm|grok|mistral|minimax|qwen\d*)$/;
const wordsOf = (value) => canonicalModel(value).split(/[^a-z0-9]+/).filter(Boolean);

function isSameModel(requested, served) {
  const want = baseModel(requested);
  const got = baseModel(served);
  if (!want || !got) return true;
  const asked = wordsOf(requested);
  const sized = asked.some((word) => /^\d+b$/.test(word)) || want !== got;
  const extra = wordsOf(served).filter((word) => !asked.includes(word) && (sized || !/^\d+b$/.test(word)));
  if (want === got || got.startsWith(`${want}-`)) return !extra.some((word) => CHEAPER_WORDS.test(word) || FAMILY_WORDS.test(word));
  if (!want.startsWith(`${got}-`)) return false;
  const missing = want.slice(got.length + 1).split('-');
  if (missing.includes('max') && /qwen|codex/.test(got)) return false;
  return missing.every((word) => EFFORT_WORDS.test(word));
}

function servedModelOf(json) {
  for (const value of [json?.model, json?.response?.model, json?.message?.model]) {
    if (typeof value === 'string' && value.trim()) return value.trim();
  }
  return '';
}

const MODEL_HEADERS = ['openai-model', 'x-openai-model', 'x-served-model', 'x-upstream-model', 'x-model'];
const OWN_FALLBACK = 'unnamed fallback model';

function servedNamesOf(json) {
  const names = [servedModelOf(json)];
  for (const headers of [json?.headers, json?.response?.headers]) {
    if (!headers || typeof headers !== 'object') continue;
    for (const [key, value] of Object.entries(headers)) if (/^(x-)?openai-model$/i.test(key)) names.push(String([value].flat()[0] ?? '').trim());
  }
  return names.filter(Boolean);
}

const headerNamesOf = (headers) => MODEL_HEADERS.map((h) => (headers.get(h) || '').trim()).filter(Boolean);
const fellBack = (headers) => Number(headers.get('x-litellm-attempted-fallbacks')) > 0;
const tellingName = (requested, names) => names.find((name) => !isSameModel(requested, name)) || names[0] || '';

function streamedNames(text) {
  return text.split(/\r?\n\r?\n/).flatMap((raw) => servedNamesOf(parseSseEvent(raw).json));
}

function normalizeAllowedServed(raw) {
  const out = {};
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const [requested, served] of Object.entries(raw)) {
    const list = normalizeModelList(served);
    if (requested.trim() && list.length) out[requested.trim()] = list;
  }
  return out;
}

/** Accept an array or a comma/newline separated string; trims and dedupes. */
function normalizeModelList(raw) {
  const arr = Array.isArray(raw) ? raw : typeof raw === 'string' ? raw.split(/[\n,]+/) : [];
  const out = [];
  const seen = new Set();
  for (const item of arr) {
    const value = String(item ?? '').trim();
    const key = canonicalModel(value);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(value);
  }
  return out;
}

const nameKey = (value) => String(value ?? '').trim().replace(/\s+/g, ' ').toLowerCase();

function cleanModelNames(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out = {};
  for (const [id, label] of Object.entries(raw).slice(0, 3000)) {
    const name = String(label ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 80);
    if (id.trim() && name && name !== id.trim()) out[id.trim()] = name;
  }
  return out;
}

function usableModelsOf(mode, listed) {
  const blocked = effectiveBlockedModels(mode);
  return [...new Set([mode.model, ...(mode.allowedModels || listed)].filter(Boolean))].filter((id) => !findBlockedRule(blocked, id)).slice(0, 3000);
}

const modelLabel = (mode, id) => mode?.modelNames?.[id] || id;

function namedModel(mode, name) {
  const names = mode?.modelNames;
  if (!names || !name || Object.hasOwn(names, name)) return '';
  const key = nameKey(name);
  return Object.keys(names).find((id) => nameKey(names[id]) === key) || '';
}

/** Accept an object or "from = to" lines (one per line) for modelAliases. */
function normalizeAliases(raw) {
  let src = raw;
  if (typeof raw === 'string') {
    const map = {};
    for (const line of raw.split(/\r?\n/)) {
      const m = /^\s*([^=]+?)\s*=\s*(\S.*?)\s*$/.exec(line);
      if (m) map[m[1].trim()] = m[2].trim();
    }
    src = map;
  }
  if (!src || typeof src !== 'object' || Array.isArray(src)) return {};
  const out = {};
  for (const [k, v] of Object.entries(src)) {
    const from = String(k ?? '').trim();
    const to = String(v ?? '').trim();
    if (from && to) out[from] = to;
  }
  return out;
}

function findModelRule(list, model) {
  const key = canonicalModel(model);
  if (!key) return null;
  for (const rule of list || []) {
    if (canonicalModel(rule) === key) return rule;
  }
  return null;
}

const FIXED_HEADERS = /^(host|connection|content-length|content-type|content-encoding|transfer-encoding|accept|accept-encoding|expect|te|trailer|upgrade|user-agent|originator|cookie|x-app|proxy-.*|sec-.*)$/i;

function cleanMirrors(raw, baseUrl) {
  const urls = (Array.isArray(raw) ? raw : []).map((u) => String(u ?? '').trim().replace(/\/+$/, '')).filter((u) => {
    try {
      const url = new URL(u);
      return /^https?:$/.test(url.protocol) && !url.username && !url.password;
    } catch {
      return false;
    }
  });
  return [...new Set(urls)].filter((u) => u !== baseUrl).slice(0, 5);
}

function cleanHeaders(raw) {
  const out = {};
  for (const [name, value] of Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {})) {
    const text = String(value ?? '').trim();
    if (/^[A-Za-z0-9-]{1,60}$/.test(name) && !FIXED_HEADERS.test(name) && text && text.length <= 2000 && /^[\x20-\x7e]+$/.test(text)) out[name.toLowerCase()] = text;
  }
  return Object.fromEntries(Object.entries(out).slice(0, 20));
}

function normalizeKeys(raw, first) {
  const keys = (Array.isArray(raw) ? raw : []).map((k) => String(k ?? '').trim()).filter(Boolean);
  return [...new Set(keys)].filter((k) => k !== first).slice(0, 19);
}

function toUpstreamEntry(raw, fallbackName, { strictLists = false } = {}) {
  if (!raw || typeof raw !== 'object') throw new Error(`invalid upstream entry (${fallbackName})`);
  const name = String(raw.name || fallbackName || '').trim();
  const baseUrl = String(raw.baseUrl || raw.url || '').trim().replace(/\/+$/, '');
  if (!name) throw new Error(`upstream entry ${fallbackName} needs a name`);
  if (!baseUrl) throw new Error(`upstream "${name}" needs a baseUrl`);
  const out = { name, baseUrl };
  // Optional per-mode credential. When omitted, the client's Authorization
  // header is forwarded unchanged (legacy single-upstream behaviour).
  if (raw.bearerToken) out.bearerToken = String(raw.bearerToken).trim();
  const extraKeys = normalizeKeys(raw.extraKeys, out.bearerToken);
  if (extraKeys.length) {
    if (!out.bearerToken) out.bearerToken = extraKeys.shift();
    if (extraKeys.length) out.extraKeys = extraKeys;
  }
  if (raw.backup === true) out.backup = true;
  if (raw.exactPath === true) out.exactPath = true;
  if (raw.rotateKeys === false) out.rotateKeys = false;
  const api = FORMATS.includes(raw.api) ? raw.api : { always: 'chat', never: 'responses' }[raw.translateResponses];
  if (api) out.api = api;
  const mirrors = cleanMirrors(raw.mirrors, baseUrl);
  if (mirrors.length) out.mirrors = mirrors;
  const headers = cleanHeaders(raw.headers);
  if (Object.keys(headers).length) out.headers = headers;
  // Optional per-mode model: the outgoing request body's "model" field is
  // rewritten to this value so each upstream receives its own model name.
  if (typeof raw.model === 'string' && raw.model.trim()) out.model = raw.model.trim();
  // Optional per-mode modelAliases: map specific unsupported model names to a
  // working model on that upstream without overwriting supported models.
  const aliases = normalizeAliases(raw.modelAliases);
  if (Object.keys(aliases).length) out.modelAliases = aliases;
  const names = cleanModelNames(raw.modelNames);
  if (Object.keys(names).length) out.modelNames = names;
  const allowedServed = normalizeAllowedServed(raw.allowedServedModels);
  if (Object.keys(allowedServed).length) out.allowedServedModels = allowedServed;
  // Optional strict model policy (no silent fallback):
  // - blockedModels: reject these requested/final models locally with HTTP 400.
  // - allowedModels: allow ONLY these requested/final models; reject all others.
  // Matching is case-insensitive and also matches provider-prefixed names.
  for (const key of ['blockedModels', 'allowedModels']) {
    if (raw[key] == null) continue;
    if (strictLists && !Array.isArray(raw[key])) {
      throw new Error(`mode "${name}": ${key} must be an array of model names`);
    }
    const list = normalizeModelList(raw[key]);
    if (list.length) {
      out[key] = list;
    } else if (key === 'allowedModels') {
      throw new Error(`mode "${name}": allowedModels is empty; remove it to allow all models`);
    }
  }
  return out;
}

const readConfigFile = (file) => JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));

function loadConfig() {
  let fileCfg = {};
  const env = process.env;
  // An explicit PLAZ_PROXY_CONFIG path is authoritative: if it exists we parse
  // it strictly (never fail open); if it does not exist yet AND env modes are
  // NOT provided, fail closed unless it's explicitly intended for creation.
  const explicitCfgPath = env.PLAZ_PROXY_CONFIG;
  const cfgCandidates = [path.join(__dirname, 'config.json'), path.join(__dirname, '..', 'config.json')];
  const cfgPath = explicitCfgPath || cfgCandidates.find((p) => fs.existsSync(p)) || cfgCandidates[0];
  let fileExists = false;
  try {
    fileExists = fs.existsSync(cfgPath);
  } catch {
    fileExists = false;
  }
  const hasEnvModes = !!(env.CHATFLOWAI_MODES || env.CHATFLOWAI_UPSTREAMS || env.CHATFLOWAI_UPSTREAM);
  if (explicitCfgPath && !fileExists && !hasEnvModes) {
    throw new Error(`PLAZ_PROXY_CONFIG points to a missing file: ${explicitCfgPath}`);
  }
  if (fileExists) {
    try {
      fileCfg = readConfigFile(cfgPath);
    } catch (e) {
      // Never include raw JSON contents/snippets (which could contain API keys).
      throw new Error(`invalid config file ${cfgPath} (${e.code || e.name || 'parse_error'})`);
    }
    if (!fileCfg || typeof fileCfg !== 'object' || Array.isArray(fileCfg)) {
      throw new Error(`invalid config file ${cfgPath}: top-level JSON value must be an object`);
    }
  }
  if (!fileExists && !hasEnvModes) {
    throw new Error(`no configuration found (looked for ${cfgCandidates.join(', ')}; or set CHATFLOWAI_MODES)`);
  }
  const cfg = { ...DEFAULTS, ...fileCfg };
  cfg.configPath = cfgPath;
  if (env.CHATFLOWAI_GLOBAL_BLOCKED_MODELS !== undefined) {
    cfg.blockedModels = env.CHATFLOWAI_GLOBAL_BLOCKED_MODELS;
  } else if (fileCfg.blockedModels != null && !Array.isArray(fileCfg.blockedModels)) {
    throw new Error('top-level blockedModels must be an array of model names');
  }
  cfg.globalBlockedModels = normalizeModelList(cfg.blockedModels);
  if (env.CHATFLOWAI_PROXY_HOST) cfg.host = env.CHATFLOWAI_PROXY_HOST;
  if (env.CHATFLOWAI_PROXY_PORT) cfg.port = Number(env.CHATFLOWAI_PROXY_PORT);
  if (env.CHATFLOWAI_PROXY_LOG) cfg.logFile = env.CHATFLOWAI_PROXY_LOG;
  // Optional tuning overrides (useful for tests).
  if (env.CHATFLOWAI_HEARTBEAT_MS) cfg.heartbeatIntervalMs = Number(env.CHATFLOWAI_HEARTBEAT_MS);
  if (env.CHATFLOWAI_EARLY_GRACE_MS) cfg.earlyHeadersGraceMs = Number(env.CHATFLOWAI_EARLY_GRACE_MS);
  if (env.CHATFLOWAI_BACKOFF_INITIAL_MS) cfg.backoffInitialMs = Number(env.CHATFLOWAI_BACKOFF_INITIAL_MS);
  if (env.CHATFLOWAI_BACKOFF_MAX_MS) cfg.backoffMaxMs = Number(env.CHATFLOWAI_BACKOFF_MAX_MS);
  if (env.CHATFLOWAI_HEADER_TIMEOUT_MS) cfg.headerTimeoutMs = Number(env.CHATFLOWAI_HEADER_TIMEOUT_MS);
  if (env.CHATFLOWAI_STALL_TIMEOUT_MS) cfg.precommitStallTimeoutMs = Number(env.CHATFLOWAI_STALL_TIMEOUT_MS);
  if (env.CHATFLOWAI_MAX_RETRY_ATTEMPTS) cfg.maxRetryAttempts = Number(env.CHATFLOWAI_MAX_RETRY_ATTEMPTS);
  if (env.CHATFLOWAI_MAX_RETRY_DURATION_MS) cfg.maxRetryDurationMs = Number(env.CHATFLOWAI_MAX_RETRY_DURATION_MS);
  if (env.CHATFLOWAI_NON_STREAM_TIMEOUT_MS) cfg.nonStreamTimeoutMs = Number(env.CHATFLOWAI_NON_STREAM_TIMEOUT_MS);
  for (const key of ['maxRetryAttempts', 'maxRetryDurationMs', 'nonStreamTimeoutMs']) {
    if (typeof cfg[key] !== 'number' || !Number.isFinite(cfg[key]) || cfg[key] < 0) {
      throw new Error(`${key} must be a number, 0 or higher (0 means no limit)`);
    }
  }
  if (!MODEL_GUARDS.includes(cfg.modelGuard)) throw new Error(`modelGuard must be one of: ${MODEL_GUARDS.join(', ')}`);
  if (!Number.isInteger(cfg.maxModelSwapRetries) || cfg.maxModelSwapRetries < 0) throw new Error('maxModelSwapRetries must be a whole number, 0 or higher');
  if (!Number.isInteger(cfg.backupAfterFailures) || cfg.backupAfterFailures < 1) throw new Error('backupAfterFailures must be a whole number, 1 or higher');
  cfg.spending = cleanSpending(cfg.spending);
  if (typeof cfg.lowCredit !== 'number' || !(cfg.lowCredit >= 0)) cfg.lowCredit = 1;
  cfg.prices = cleanPrices(cfg.prices);
  cfg.providerPrices = cleanProviderPrices(cfg.providerPrices);
  if (!Array.isArray(cfg.permanentErrorCodes)) throw new Error('permanentErrorCodes must be an array of error codes');
  if (!Array.isArray(cfg.allowedOrigins)) throw new Error('allowedOrigins must be an array of origins');
  cfg.allowedOriginSet = new Set(cfg.allowedOrigins.map((o) => String(o).trim().toLowerCase().replace(/\/+$/, '')).filter(Boolean));
  if (cfg.clientKey != null && (typeof cfg.clientKey !== 'string' || !/^[\x21-\x7e]{16,200}$/.test(cfg.clientKey))) {
    throw new Error('clientKey must be 16-200 characters without spaces; remove it to accept any client key');
  }
  if (!Number.isInteger(cfg.port) || cfg.port <= 0 || cfg.port > 65535) {
    throw new Error(`invalid port: ${cfg.port}`);
  }
  cfg.logPath = path.isAbsolute(cfg.logFile) ? cfg.logFile : path.join(__dirname, cfg.logFile);

  // Modes (upstreams). Precedence:
  // CHATFLOWAI_MODES / CHATFLOWAI_UPSTREAMS (JSON array) >
  // CHATFLOWAI_UPSTREAM (single URL) > config.json "modes" / "upstreams" >
  // legacy "upstream".
  const envModes = env.CHATFLOWAI_MODES || env.CHATFLOWAI_UPSTREAMS;
  const setupPending = fileCfg.setupPending === true && Array.isArray(fileCfg.modes) && !fileCfg.modes.length;
  const fileModes = Array.isArray(fileCfg.modes) && fileCfg.modes.length ? fileCfg.modes : fileCfg.upstreams;
  let list;
  let configSource = '';
  if (envModes) {
    let parsed;
    try {
      parsed = JSON.parse(envModes);
    } catch (e) {
      throw new Error(`invalid CHATFLOWAI_MODES JSON (${e.name || 'parse_error'})`);
    }
    if (!Array.isArray(parsed) || !parsed.length) throw new Error('CHATFLOWAI_MODES must be a non-empty JSON array');
    list = parsed.map((u, i) => toUpstreamEntry(u, `env${i + 1}`, { strictLists: true }));
    configSource = env.CHATFLOWAI_MODES ? 'env:CHATFLOWAI_MODES' : 'env:CHATFLOWAI_UPSTREAMS';
  } else if (env.CHATFLOWAI_UPSTREAM) {
    list = [toUpstreamEntry({ name: 'env', baseUrl: env.CHATFLOWAI_UPSTREAM }, 'env', { strictLists: true })];
    configSource = 'env:CHATFLOWAI_UPSTREAM';
  } else if (Array.isArray(fileModes) && fileModes.length) {
    list = fileModes.map((u, i) => toUpstreamEntry(u, `mode${i + 1}`, { strictLists: true }));
    configSource = `file:${cfgPath}`;
  } else if (fileCfg.upstream) {
    list = [toUpstreamEntry({ name: 'default', baseUrl: cfg.upstream }, 'default', { strictLists: true })];
    configSource = `file:${cfgPath}:legacy-upstream`;
  } else if (setupPending) {
    list = [];
    configSource = `file:${cfgPath}`;
  } else {
    throw new Error(`config file ${cfgPath} defines no modes/upstreams`);
  }
  const names = new Set();
  for (const u of list) {
    if (names.has(u.name)) throw new Error(`duplicate mode name "${u.name}"`);
    names.add(u.name);
  }
  cfg.configSource = configSource;
  cfg.upstreams = list;
  const wanted = String(env.CHATFLOWAI_DEFAULT_MODE || env.CHATFLOWAI_ACTIVE_UPSTREAM || cfg.defaultMode || cfg.activeUpstream || '').trim();
  if (wanted && list.length && !names.has(wanted)) {
    throw new Error(`default mode "${wanted}" not found (modes: ${[...names].join(', ')})`);
  }
  const firstActive = list.length ? wanted || list[0].name : '';
  cfg.activeUpstream = firstActive;
  cfg.upstream = list.find((u) => u.name === firstActive)?.baseUrl || '';
  cfg.retryStatusSet = new Set(cfg.retryHttpStatuses.map(Number));
  cfg.retryCodes = new Set(cfg.retryErrorCodes.map((s) => String(s).toLowerCase()));
  cfg.permanentCodes = new Set(cfg.permanentErrorCodes.map((s) => String(s).toLowerCase()));
  return cfg;
}

const cfg = loadConfig();

// Default mode for /v1/* requests; switchable at runtime for NEW requests via
// POST /__chatflowai/mode {"name":"..."} (in-flight requests keep the mode
// they started with). /m/<mode>/v1/* requests always use that explicit mode.
let defaultModeName = cfg.activeUpstream;

function getMode(name) {
  return cfg.upstreams.find((u) => u.name === name) || null;
}

// ---------------------------------------------------------------------------
// Windows startup + shortcut settings (HKCU Run, Desktop, Start Menu)
// ---------------------------------------------------------------------------
const IS_WINDOWS = process.platform === 'win32';
const STARTUP_REG_KEY = process.env.PLAZ_PROXY_STARTUP_REG_KEY || 'HKCU\\Software\\Microsoft\\Windows\\CurrentVersion\\Run';
const STARTUP_VALUE_SERVER = process.env.PLAZ_PROXY_STARTUP_VALUE_SERVER || 'PlazProxyServer';
const STARTUP_VALUE_DASHBOARD = process.env.PLAZ_PROXY_STARTUP_VALUE_DASHBOARD || 'PlazProxyDashboard';
const SHORTCUT_NAME = 'Plaz Proxy.lnk';
const knownFolderCache = new Map();
const STARTUP_CHECK_MS = 60_000;
let startupSeen = null;

function settingsError(message, status = 500) {
  const err = new Error(message);
  err.httpStatus = status;
  return err;
}

function runReg(args) {
  try {
    return spawnSync('reg.exe', args, { encoding: 'utf8', windowsHide: true, timeout: 10000 });
  } catch (e) {
    return { error: e, status: null, stdout: '', stderr: '' };
  }
}

function regValueExists(name) {
  const r = runReg(['query', STARTUP_REG_KEY, '/v', name]);
  return !r.error && r.status === 0;
}

function regSetValue(name, value) {
  const r = runReg(['add', STARTUP_REG_KEY, '/v', name, '/t', 'REG_SZ', '/d', value, '/f']);
  if (r.error || r.status !== 0) throw settingsError('Could not update the Windows startup registry entry.', 500);
}

function regDeleteValue(name) {
  if (!regValueExists(name)) return;
  const r = runReg(['delete', STARTUP_REG_KEY, '/v', name, '/f']);
  if (r.error || r.status !== 0) throw settingsError('Could not remove the Windows startup registry entry.', 500);
}

function windowsKnownFolder(name) {
  const override = name === 'Desktop' ? process.env.PLAZ_PROXY_DESKTOP_DIR : name === 'Programs' ? process.env.PLAZ_PROXY_STARTMENU_DIR : '';
  if (override) return override;
  if (knownFolderCache.has(name)) return knownFolderCache.get(name);
  const home = process.env.USERPROFILE || os.homedir();
  if (name === 'Desktop') return path.join(home, 'Desktop');
  return path.join(process.env.APPDATA || path.join(home, 'AppData', 'Roaming'), 'Microsoft', 'Windows', 'Start Menu', 'Programs');
}

const knownFoldersReady = !IS_WINDOWS ? Promise.resolve() : new Promise((resolve) => {
  const script = "[Console]::OutputEncoding=[Text.Encoding]::UTF8; 'Desktop','Programs' | ForEach-Object { $_ + '=' + [Environment]::GetFolderPath($_) }";
  execFile('powershell.exe', ['-NoLogo', '-NoProfile', '-NonInteractive', '-Command', script], { encoding: 'utf8', windowsHide: true, timeout: 20000 }, (error, stdout) => {
    for (const line of String(error ? '' : stdout).split(/\r?\n/)) {
      const found = /^\W*(Desktop|Programs)=(.+)$/.exec(line.trim());
      if (found && path.isAbsolute(found[2])) knownFolderCache.set(found[1], found[2]);
    }
    resolve();
  });
});

function launcherPaths() {
  const app = path.join(__dirname, 'PlazProxy.exe');
  if (fs.existsSync(app)) return { app, all: app, server: app, dashboard: app };
  return {
    all: path.join(__dirname, 'start-plaz-proxy.vbs'),
    server: path.join(__dirname, 'start-hidden.vbs'),
    dashboard: path.join(__dirname, 'start-dashboard-hidden.vbs'),
  };
}

function recheckStartup() {
  const seen = startupSeen;
  if (seen) seen.at = Date.now();
  const ask = (name) => new Promise((resolve) => {
    execFile('reg.exe', ['query', STARTUP_REG_KEY, '/v', name], { windowsHide: true, timeout: 10000 }, (error) => resolve(!error));
  });
  Promise.all([ask(STARTUP_VALUE_SERVER), ask(STARTUP_VALUE_DASHBOARD)]).then(([server, dashboard]) => {
    if (startupSeen === seen) startupSeen = { at: Date.now(), server, dashboard };
  });
}
if (IS_WINDOWS) recheckStartup();

function getStartupInfo() {
  if (!IS_WINDOWS) return { supported: false, enabled: false, partial: false, launchersReady: false };
  const launchers = launcherPaths();
  const launchersReady = fs.existsSync(launchers.server) && fs.existsSync(launchers.dashboard);
  if (!startupSeen) startupSeen = { at: Date.now(), server: regValueExists(STARTUP_VALUE_SERVER), dashboard: regValueExists(STARTUP_VALUE_DASHBOARD) };
  else if (Date.now() - startupSeen.at > STARTUP_CHECK_MS) recheckStartup();
  const { server: serverEntry, dashboard: dashboardEntry } = startupSeen;
  return {
    supported: true,
    enabled: serverEntry && (!!launchers.app || dashboardEntry),
    partial: !launchers.app && serverEntry !== dashboardEntry,
    launchersReady,
    entries: { server: serverEntry, dashboard: dashboardEntry },
  };
}

function getShortcutInfo() {
  if (!IS_WINDOWS) {
    return { supported: false, launchersReady: false, desktop: { exists: false }, startMenu: { exists: false } };
  }
  const launchers = launcherPaths();
  const desktopDir = windowsKnownFolder('Desktop');
  const programsDir = windowsKnownFolder('Programs');
  return {
    supported: true,
    launchersReady: fs.existsSync(launchers.all),
    desktop: { exists: !!desktopDir && fs.existsSync(path.join(desktopDir, SHORTCUT_NAME)) },
    startMenu: { exists: !!programsDir && fs.existsSync(path.join(programsDir, SHORTCUT_NAME)) },
  };
}

function getPlatformSettingsInfo() {
  return {
    platform: process.platform,
    windows: IS_WINDOWS,
    startup: getStartupInfo(),
    shortcuts: getShortcutInfo(),
    clientKeyRequired: !!cfg.clientKey,
    modelGuard: cfg.modelGuard,
    apps: Object.fromEntries(Object.entries(apps.info()).map(([id, a]) => [id, { ...a, provider: pinnedMode(id)?.name || null }])),
    sharing: SHARING.includes(cfg.sharing) ? cfg.sharing : 'off',
    spending: spending.status(),
    lowCredit: cfg.lowCredit,
    syncApps: cfg.syncApps !== false,
    alerts: cfg.alerts !== false,
    fixTurnLimits: cfg.fixTurnLimits !== false,
    helperModels: cfg.helperModels === true,
    namedOnly: cfg.namedOnly === true,
    modelNews: cfg.modelNews !== false,
    codexModels: cfg.codexModels !== false,
    watchModels: cfg.watchModels === true,
    removedVars: Object.keys(cfg.envBefore || {}),
    hideSecrets: { on: cfg.hideSecrets?.on === true, patterns: cfg.hideSecrets?.patterns !== false, words: cfg.hideSecrets?.words || [] },
    blockedModels: [...(cfg.globalBlockedModels || [])],
    appearance: cleanAppearance(savedConfig().appearance),
  };
}

function savedConfig() {
  try {
    return readConfigFile(cfg.configPath) || {};
  } catch {
    return {};
  }
}

function cleanBaseUrl(value) {
  const raw = String(value ?? '').trim();
  try {
    const url = new URL(raw);
    return `${url.origin}${url.pathname}`.replace(/\/+$/, '').replace(/\/(chat\/completions|completions|responses|messages|models|embeddings)$/i, '');
  } catch {
    return raw.replace(/\/+$/, '');
  }
}

const readRoutes = (value) => {
  if (value === 'chat') return { chat: true, responses: false };
  if (value === 'responses') return { responses: true, chat: false };
  const known = Object.fromEntries(FORMATS.filter((f) => typeof value?.[f] === 'boolean').map((f) => [f, value[f]]));
  return Object.keys(known).length ? known : null;
};
const routes = new Map(Object.entries(cfg.routes || {}).map(([base, value]) => [base, readRoutes(value)]).filter(([, known]) => known));
const supportOf = (mode) => routes.get(apiBase(mode)) || {};

function learnRoutes(mode, found) {
  const base = apiBase(mode);
  const before = supportOf(mode);
  const next = { ...before, ...found };
  if (FORMATS.every((f) => before[f] === next[f])) return;
  const useful = Object.values(next).includes(false);
  if (!useful && !routes.has(base)) return;
  routes.delete(base);
  if (useful) routes.set(base, next);
  logEvent({ event: 'formats_learned', mode: mode.name || '', works: FORMATS.filter((f) => next[f]).join(', '), missing: FORMATS.filter((f) => next[f] === false).join(', ') });
  saveRoutes();
}

function saveRoutes() {
  try {
    persistRuntimeConfig({ routes: Object.fromEntries([...routes].slice(-200)) });
  } catch (e) {
    logEvent({ event: 'route_not_saved', error: String(e?.message || e).slice(0, 120) });
  }
  apps.syncSoon();
}

const speaksOf = (mode) => {
  if (mode.api) return mode.api;
  const known = supportOf(mode);
  if (known.chat !== false) return known.responses === false ? 'chat' : '';
  return known.responses !== false ? 'responses' : 'messages';
};

const lastModels = new Map();
const traffic = createTraffic({
  onEvent(event, { mode, from, to }) {
    logEvent({ event: 'address_switched', mode, from: urlOrigin(from), to: urlOrigin(to) });
    alerts.send('address', mode, `${mode} moved to another address`, `${new URL(from).host} did not answer, so Plaz is using ${new URL(to).host}.`);
  },
});
const saltFile = `${cfg.logPath.replace(/\.log$/i, '')}-hide.key`;
function hideSalt() {
  try {
    const saved = Buffer.from(fs.readFileSync(saltFile, 'utf8'), 'base64');
    if (saved.length === 32) return saved;
  } catch {}
  const made = crypto.randomBytes(32);
  try {
    fs.writeFileSync(saltFile, made.toString('base64'), { mode: 0o600 });
  } catch {}
  return made;
}
const environment = createEnvironment();
const modelNews = createModelNews({
  file: `${cfg.logPath.replace(/\.log$/i, '')}-models.json`,
  isUsed: (provider, model) => usageStore.usedLately(provider, model) || getMode(provider)?.model === model,
  onNews({ provider, added, gone, used }) {
    logEvent({ event: 'models_changed', mode: provider, added: added.length, gone: gone.length });
    if (cfg.modelNews === false) return;
    const names = (list) => `${list.slice(0, 3).join(', ')}${list.length > 3 ? ` and ${list.length - 3} more` : ''}`;
    if (used.length) alerts.send('models-gone', provider, `${provider} no longer lists ${used.length === 1 ? used[0] : `${used.length} models you use`}`, `Requests for ${names(used)} may fail.`);
    if (added.length) alerts.send('models-new', provider, `New at ${provider}`, names(added));
  },
});
const secrets = createSecrets({ settings: () => cfg.hideSecrets || {}, ownKeys: () => cfg.upstreams.flatMap(keysOf), makeSalt: hideSalt });
const apps = createApps({
  port: () => cfg.port,
  clientKey: () => cfg.clientKey,
  providers: () => cfg.upstreams,
  active: (app) => pinnedMode(app) || defaultMode(),
  lastModel: (mode) => lastModels.get(mode.name),
  listModels: async (mode) => (await fetchModelList(mode, 60_000))?.map((m) => String(m?.id || '')).filter(Boolean),
  usableModels: usableModelsOf,
  speaks: speaksOf,
  labelFor: modelLabel,
  codexCatalog: () => (cfg.codexModels === false ? null : codexCatalog()),
  codexTag: () => (cfg.codexModels === false ? '' : codexModels.tag()),
  previous: (app) => savedConfig().appPrevious?.[app] ?? null,
  savePrevious: (appPrevious) => persistRuntimeConfig({ appPrevious }),
  environment,
  autoSync: () => cfg.syncApps !== false,
  onReplaced: (id) => appReplaced(id),
  log: (event) => logEvent(event),
});

const alerts = createAlerts({
  file: cfg.logPath.replace(/\.log$/i, '') + '-alerts.jsonl',
  enabled: () => cfg.alerts !== false,
  log: (event) => logEvent(event),
});

function publicDiscovery() {
  return discoverProviders().map(({ keys, ...rest }) => ({ ...rest, keys: keys.map(maskKey) }));
}

function discoverProviders() {
  return findProviders({
    isOwnUrl: (url) => {
      const { hostname, port } = new URL(url);
      return /^(127\.\d+\.\d+\.\d+|localhost|\[::1\])$/.test(hostname) && Number(port) === cfg.port;
    },
    existing: cfg.upstreams.map((m) => ({ name: m.name, baseUrl: m.baseUrl, keys: keysOf(m) })),
    previousClaude: savedConfig().appPrevious?.claude,
  });
}

function mergeProviders(incoming) {
  const list = cfg.upstreams.map((m) => ({ ...m }));
  const result = { added: [], updated: [] };
  for (const item of incoming) {
    const { bearerToken, extraKeys, ...settings } = item;
    const keys = keysOf(item);
    const at = list.findIndex((m) => m.baseUrl === cleanBaseUrl(item.baseUrl));
    if (at >= 0) {
      const merged = [...new Set([...keysOf(list[at]), ...keys])].slice(0, 20);
      if (merged.length === keysOf(list[at]).length) continue;
      list[at] = { ...list[at], bearerToken: merged[0], extraKeys: merged.slice(1) };
      if (!list[at].extraKeys.length) delete list[at].extraKeys;
      result.updated.push(list[at].name);
      continue;
    }
    const base = toName(item.name);
    let name = base;
    for (let n = 2; list.some((m) => m.name.toLowerCase() === name.toLowerCase()); n++) name = `${base.slice(0, 36)}-${n}`;
    const mode = buildModeFromApi({ ...settings, name, bearerToken: keys[0] || undefined }, null);
    if (keys.length > 1) mode.extraKeys = keys.slice(1, 20);
    const served = normalizeAllowedServed(item.allowedServedModels);
    if (Object.keys(served).length) mode.allowedServedModels = served;
    list.push(mode);
    result.added.push(name);
  }
  if (!result.added.length && !result.updated.length) return result;
  const before = [cfg.upstreams, defaultModeName, cfg.upstream];
  cfg.upstreams = list;
  if (!getMode(defaultModeName)) defaultModeName = list[0].name;
  cfg.upstream = defaultMode().baseUrl;
  try {
    persistRuntimeConfig();
  } catch (e) {
    [cfg.upstreams, defaultModeName, cfg.upstream] = before;
    throw e;
  }
  for (const name of result.added) logEvent({ event: 'provider_added', name, by: 'import' });
  for (const name of result.updated) logEvent({ event: 'provider_updated', name, by: 'import' });
  apps.syncSoon();
  return result;
}

function exportSetup() {
  return {
    version: VERSION,
    providers: cfg.upstreams.map(modeToDisk),
    active: defaultModeName,
    blockedModels: cfg.globalBlockedModels || [],
    modelGuard: cfg.modelGuard,
    prices: cfg.prices || {},
    providerPrices: cfg.providerPrices || {},
    appearance: savedConfig().appearance || null,
  };
}

function importSetup(setup) {
  if (!Array.isArray(setup?.providers)) throw new TransferError('This setup file has no providers in it.');
  if (setup.providers.some((p) => !p || typeof p !== 'object' || Array.isArray(p))) throw new TransferError('This setup file is damaged.');
  const wasEmpty = !cfg.upstreams.length;
  const blocked = normalizeModelList([...(cfg.globalBlockedModels || []), ...(Array.isArray(setup.blockedModels) ? setup.blockedModels : [])]);
  const previousBlocked = cfg.globalBlockedModels;
  cfg.globalBlockedModels = blocked;
  let result;
  try {
    result = mergeProviders(setup.providers.slice(0, 200));
  } catch (e) {
    cfg.globalBlockedModels = previousBlocked;
    throw e;
  }
  const activeUrl = cleanBaseUrl(setup.providers.find((p) => p.name === setup.active)?.baseUrl);
  const wanted = cfg.upstreams.find((m) => m.baseUrl === activeUrl);
  if (wasEmpty && wanted) {
    defaultModeName = wanted.name;
    cfg.upstream = wanted.baseUrl;
  }
  if (wasEmpty && MODEL_GUARDS.includes(setup.modelGuard)) cfg.modelGuard = setup.modelGuard;
  const prices = { ...cfg.prices };
  for (const [model, price] of Object.entries(setup.prices || {})) {
    const cleaned = cleanPrice(price);
    if (cleaned && !prices[model]) prices[model] = cleaned;
  }
  cfg.prices = prices;
  if (wasEmpty) cfg.providerPrices = cleanProviderPrices(setup.providerPrices);
  const appearance = wasEmpty ? cleanAppearance(setup.appearance) : null;
  persistRuntimeConfig({ prices, ...(wasEmpty ? { providerPrices: cfg.providerPrices } : {}), modelGuard: cfg.modelGuard, blockedModels: blocked, ...(appearance ? { appearance } : {}) });
  apps.syncSoon();
  return result;
}

const COLOR = /^#[0-9a-f]{6}$/i;

function cleanAppearance(value) {
  if (!value || typeof value !== 'object') return null;
  const theme = String(value.theme || '');
  if (!/^[a-z0-9-]{1,30}$/.test(theme)) return null;
  const out = { theme, finish: value.finish === 'steel' ? 'steel' : 'glass' };
  const colors = value.custom?.colors;
  if (Array.isArray(colors) && colors.length === 3 && colors.every((c) => COLOR.test(c)) && COLOR.test(value.custom.accent || '')) {
    const depth = Number(value.custom.depth);
    out.custom = { colors: colors.map((c) => c.toLowerCase()), accent: value.custom.accent.toLowerCase(), depth: Number.isFinite(depth) ? Math.min(100, Math.max(0, Math.round(depth))) : 70 };
  }
  if (['on', 'off'].includes(value.motion)) out.motion = value.motion;
  return out;
}

const HEALTH_APIS = [
  { id: 'chat', path: '/chat/completions', body: (model) => ({ model, messages: [{ role: 'user', content: 'Reply with OK.' }], stream: true }) },
  { id: 'responses', path: '/responses', body: (model) => ({ model, input: [{ role: 'user', content: 'Reply with OK.' }], stream: true, store: false }) },
  { id: 'messages', path: '/messages', body: (model) => ({ model, messages: [{ role: 'user', content: 'Reply with OK.' }], max_tokens: 64, stream: true }) },
];

function describeHealthError(status, error) {
  const detail = String(error?.message || error || '').replace(/\s+/g, ' ').slice(0, 200);
  if (isAppRefused(error)) return 'It only answers the real app, so Plaz can’t send it a test.';
  if (status === 401 || status === 403) return `Key rejected (HTTP ${status})${detail ? `: ${detail}` : ''}`;
  if (status === 429) return `Busy or out of quota (HTTP 429)${detail ? `: ${detail}` : ''}`;
  return `${status ? `HTTP ${status}` : 'Failed'}${detail ? `: ${detail}` : ''}`;
}

async function checkApi(api, mode, model, signal) {
  const started = nowMs();
  const fail = (state, message) => ({ api: api.id, state, message });
  try {
    const res = await fetch(`${apiBase(mode)}${api.path}`, {
      method: 'POST',
      headers: {
        'content-type': 'application/json',
        accept: 'text/event-stream, application/json',
        ...credentialHeaders(mode.baseUrl, mode.bearerToken, api.id === 'messages'),
        ...mode.headers,
        ...(api.id === 'messages' ? { 'anthropic-version': '2023-06-01' } : {}),
      },
      body: JSON.stringify(api.body(model)),
      signal,
      redirect: 'manual',
    });
    const isStream = /text\/event-stream/i.test(res.headers.get('content-type') || '');
    if (!res.ok || !isStream) {
      const text = await drainSmall(res);
      const parsed = parseErrorBody(text);
      if (!res.ok) {
        const missing = isRouteMissing(res.status, text) || isRouteOff(res.status, text);
        if (isAppRefused(parsed.error)) return fail('app-only', describeHealthError(res.status, parsed.error));
        return fail(missing ? 'unsupported' : 'error', describeHealthError(res.status, parsed.message.startsWith('<') ? '' : { message: parsed.message, code: parsed.code }));
      }
      let reply = null;
      try {
        reply = JSON.parse(text);
      } catch {}
      if (!reply || reply.error) return fail(reply ? (isAppRefused(reply.error) ? 'app-only' : 'error') : 'unsupported', reply ? describeHealthError(0, reply.error) : 'No readable answer.');
      return { api: api.id, state: 'ok', ms: Math.round(nowMs() - started), servedModel: tellingName(model, [...servedNamesOf(reply), ...headerNamesOf(res.headers), ...(fellBack(res.headers) ? [OWN_FALLBACK] : [])]) || null };
    }
    const names = headerNamesOf(res.headers);
    let firstMs = 0;
    let answered = false;
    const scanner = new SseScanner();
    const decoder = new TextDecoder();
    for await (const part of res.body) {
      for (const raw of scanner.push(decoder.decode(part, { stream: true }))) {
        const ev = parseSseEvent(raw);
        for (const name of servedNamesOf(ev.json)) if (!names.includes(name)) names.push(name);
        const failure = failureEventInfo(ev);
        if (failure) return fail(isAppRefused(failure.error) ? 'app-only' : 'error', describeHealthError(0, failure.error));
        if (!isPreludeEvent(ev.type, ev.json)) {
          firstMs ||= Math.round(nowMs() - started);
          if (ev.type !== '[DONE]') answered = true;
        }
      }
    }
    if (!answered) return fail('error', 'The provider closed the connection without answering.');
    return { api: api.id, state: 'ok', ms: firstMs, servedModel: tellingName(model, fellBack(res.headers) ? [...names, OWN_FALLBACK] : names) || null };
  } catch (e) {
    if (signal.aborted) return fail('error', 'No answer within 45 seconds.');
    return fail('error', `Could not connect (${e?.cause?.code || e?.name || 'network error'}).`);
  }
}

async function quickCheck(mode, model) {
  const blocked = findBlockedRule(effectiveBlockedModels(mode), model);
  if (blocked) return { model, state: 'blocked', message: `On your blocked list (${blocked}).` };
  const known = supportOf(mode);
  const order = mode.api ? [mode.api] : orderFor(/claude/i.test(model) && known.messages ? 'messages' : 'chat', { support: known });
  let result = null;
  for (const id of order) {
    result = await checkApi(HEALTH_APIS.find((a) => a.id === id), mode, model, AbortSignal.timeout(45_000));
    if (result.state !== 'unsupported') break;
  }
  const swap = result.state === 'ok' ? checkServedModel(mode, model, result.servedModel) : null;
  if (swap) return { model, state: 'swapped', message: `Answered with ${swap.served} instead.` };
  if (result.state === 'ok') return { model, state: 'ok', ms: result.ms, message: '' };
  return { model, state: result.state === 'app-only' ? 'app-only' : 'error', message: result.message };
}

async function checkModelHealth(mode, model) {
  const blocked = findBlockedRule(effectiveBlockedModels(mode), model);
  if (blocked) return { healthy: false, state: 'blocked', model, message: `"${model}" is on your blocked list (${blocked}), so it was not tested.`, apis: [] };
  const signal = AbortSignal.timeout(45000);
  const apis = await Promise.all(HEALTH_APIS.map((api) => checkApi(api, mode, model, signal)));
  for (const result of apis) {
    const swap = result.state === 'ok' ? checkServedModel(mode, model, result.servedModel) : null;
    if (swap) Object.assign(result, { state: 'swapped', message: `Answered with "${swap.served}" instead.` });
  }
  const chat = apis.find((a) => a.api === 'chat');
  const responses = apis.find((a) => a.api === 'responses');
  const lives = apis.filter((a) => ['ok', 'app-only'].includes(a.state)).map((a) => a.api);
  if (lives.length) learnRoutes(mode, Object.fromEntries(apis.filter((a) => a.state === 'unsupported' || lives.includes(a.api)).map((a) => [a.api, lives.includes(a.api)])));
  for (const a of apis) {
    const through = mode.api || orderFor(a.api, { support: Object.fromEntries(FORMATS.map((f) => [f, lives.includes(f)])) })[0];
    const source = apis.find((x) => x.api === through && x.state === 'ok' && !x.translated);
    if (through === a.api || !source || (a.state !== 'unsupported' && !mode.api)) continue;
    Object.assign(a, { state: 'ok', translated: true, ms: source.ms, servedModel: source.servedModel, message: `Plaz translates this through ${FORMAT_NAMES[through]}.` });
  }
  const working = apis.filter((a) => a.state === 'ok');
  if (working.length) {
    const fastest = Math.min(...working.map((a) => a.ms));
    return { healthy: true, state: 'ok', model, ms: fastest, servedModel: working.find((a) => a.servedModel)?.servedModel || null, message: `Healthy. First reply in ${(fastest / 1000).toFixed(1)}s.`, apis };
  }
  const swapped = apis.find((a) => a.state === 'swapped');
  if (swapped) return { healthy: false, state: 'swapped', model, servedModel: swapped.servedModel, message: `Wrong model. The provider answered with "${swapped.servedModel}" instead.`, apis };
  const appOnly = apis.filter((a) => a.state === 'app-only').flatMap((a) => ({ chat: ['OpenCode'], responses: chat.state === 'unsupported' ? ['Codex', 'OpenCode'] : ['Codex'], messages: ['Claude Code'] })[a.api]);
  if (appOnly.length) return { healthy: false, state: 'app-only', model, apps: appOnly, message: `This provider only answers real coding apps, so Plaz can’t test it from here. That isn’t a fault. Connect ${appOnly.join(' or ')} and send a message there.`, apis };
  const worst = apis.find((a) => a.state === 'error') || apis[0];
  return { healthy: false, state: 'error', model, message: `Not working. ${worst.message}`, apis };
}

function isLoopbackSocket(req) {
  return /^(::1|(::ffff:)?127\.)/.test(req.socket.remoteAddress || '');
}

const KEY_SERVICES = [
  [/^sk-or-/, 'OpenRouter'],
  [/^sk-ant-/, 'Anthropic'],
  [/^sk-(proj|svcacct|admin)-/, 'OpenAI'],
  [/^gsk_/, 'Groq'],
  [/^xai-/, 'xAI'],
  [/^AIza/, 'Google'],
];

function maskKey(key) {
  if (!key) return '';
  return key.length < 16 ? '••••••••' : `${key.slice(0, 6)}••••${key.slice(-4)}`;
}

function keyInfo(mode) {
  const keys = keysOf(mode);
  return {
    name: mode.name,
    host: urlOrigin(mode.baseUrl).replace(/^https?:\/\//, ''),
    baseUrl: mode.baseUrl,
    active: mode.name === defaultMode()?.name,
    rotate: mode.rotateKeys !== false,
    keys: keys.map((key) => ({
      id: keyId(mode, key),
      current: key === routing.currentKey(mode),
      maskedKey: maskKey(key),
      service: KEY_SERVICES.find(([re]) => re.test(key))?.[1] || null,
      ...routing.keyState(mode, key),
      credit: balances.get(mode, key),
    })),
  };
}

function onRouteEvent(kind, detail) {
  if (kind === 'key-rejected') {
    const what = detail.reason === 'credit' ? 'has no credit left' : 'was refused';
    const then = detail.next ? 'Plaz moved to your next key.' : detail.waiting ? 'You have a backup key, but auto rotate is off.' : detail.reason === 'credit' ? 'Top it up, or add a backup key.' : 'Replace it, or add a backup key.';
    alerts.send(kind, `${detail.mode.name} key ${keyId(detail.mode, detail.key)}`, detail.reason === 'credit' ? 'API key out of credit' : 'API key stopped working', `${detail.mode.name}: ${maskKey(detail.key)} ${what}. ${then}`);
    logEvent({ event: 'key_rested', mode: detail.mode.name, reason: detail.reason, rotated: !!detail.next });
    monitor.soon();
  }
  if (kind === 'backup') alerts.send(kind, `${detail.from} ${detail.to}`, 'Backup provider in use', `${detail.from} is not answering, so ${detail.to} took over with the same model.`);
}

const SHARING = ['off', 'chats', 'requests', 'fastest'];
const scores = new ScoreStore(cfg.logPath.replace(/\.log$/i, '') + '-scores.json');

function scoreRetry(e) {
  if (/^network error (ENOTFOUND|EAI_AGAIN|ENETUNREACH|ENETDOWN|EADDRNOTAVAIL)/.test(e.reason || '')) return;
  const kind = e.code === 'model_swapped' ? 'wrong' : [401, 402, 403].includes(e.status) ? 'refused' : 'busy';
  scores.note({ provider: e.mode, model: canonicalModel(e.model), kind });
}

function scoreRequest(stats) {
  if (stats.app === 'fp' && stats.appOnly) fingerprint.noteAppOnly();
  if (stats.method !== 'POST' || !stats.usageExpected || !stats.attempts || stats.appRefused) return;
  const status = stats.httpStatusToClient;
  const kind = stats.mismatch ? 'wrong'
    : { ok: 'ok', non_stream_passthrough: 'ok', upstream_failed_event: 'cut', mid_stream_drop: 'cut', mid_stream_drop_no_terminal: 'cut', model_swapped: 'wrong', upstream_timeout: 'busy' }[stats.outcome]
    || (stats.outcome !== 'upstream_error_relayed' ? null : [401, 402, 403].includes(status) ? 'refused' : status >= 500 || status === 429 ? 'busy' : null);
  if (!kind) return;
  const waited = stats.tAttempt - stats.t0;
  scores.note({
    provider: stats.mode,
    model: canonicalModel(stats.upstreamModel || stats.model),
    kind,
    firstMs: stats.tFirstContent != null ? Math.max(1, stats.tFirstContent - waited) : null,
    totalMs: nowMs() - stats.tAttempt,
    usage: stats.usage,
    cost: stats.cost ?? null,
    silent: !stats.servedModel,
  });
}

const APP_AGENTS = [[/codex/i, 'codex'], [/claude-cli/i, 'claude'], [/opencode/i, 'opencode']];

function appOf(req) {
  const match = /^\/a\/([a-z]+)(\/[^?]*)?(\?.*)?$/.exec(req.url || '');
  if (match) return { id: apps.ids.includes(match[1]) ? match[1] : '', url: `${match[2] || '/'}${match[3] || ''}` };
  const agent = String(req.headers['user-agent'] || '');
  return { id: APP_AGENTS.find(([re]) => re.test(agent))?.[1] || '', url: req.url || '/' };
}

const pinnedMode = (app) => (app && cfg.appProviders?.[app] ? getMode(cfg.appProviders[app]) : null);

const routing = createRouting({
  sharing: () => (SHARING.includes(cfg.sharing) ? cfg.sharing : 'off'),
  speedOf: (provider, model) => scores.speed(provider, canonicalModel(model)),
  onEvent: onRouteEvent,
  getModes: () => cfg.upstreams,
  isModelAllowed: (mode, model) => policyForModel(mode, model, model).allowed,
  baseModel,
  canonicalModel,
  listModels: async (mode) => (await fetchModelList(mode))?.map((m) => String(m?.id || '')).filter(Boolean),
  rewriteModel: (body, model) => rewriteBodyModel(body, model)?.buf || body,
  parseRetryAfter,
  backupAfterFailures: () => cfg.backupAfterFailures,
});

const freshLists = new Map();
const LIST_MS = 10 * 60_000;
const CODEX_WAIT_MS = 3000;
const listId = (mode) => `${apiBase(mode)}\n${mode.bearerToken || ''}`;

function keepList(mode, list) {
  freshLists.set(listId(mode), { at: Date.now(), list });
  if (freshLists.size > 200) freshLists.delete(freshLists.keys().next().value);
  if (cfg.upstreams.some((m) => m.name === mode.name && m.baseUrl === mode.baseUrl && m.bearerToken === mode.bearerToken)) modelNews.note(mode.name, `${mode.baseUrl}\n${keyId(mode, mode.bearerToken || '')}`, list.map((m) => String(m?.id || '')));
  return list;
}

const askingLists = new Map();
const listedBy = (mode, id) => !!freshLists.get(listId(mode))?.list.some((m) => m?.id === id);

const codexModels = createCodexModels({
  providers: () => cfg.upstreams,
  active: () => pinnedMode('codex') || defaultMode(),
  usableModels: usableModelsOf,
  listOf: (mode) => freshLists.get(listId(mode))?.list || modelNews.known(mode.name, `${mode.baseUrl}\n${keyId(mode, mode.bearerToken || '')}`),
  labelFor: modelLabel,
  sizeOf: contextSizeOf,
  levelsOf: apps.levelsOf,
  isBlocked: (mode, id) => !!findBlockedRule(effectiveBlockedModels(mode), id),
  usedLately: (provider, id) => usageStore.usedLately(provider, id),
});

async function codexCatalog() {
  await Promise.race([Promise.all(cfg.upstreams.map((mode) => fetchModelList(mode).catch(() => null))), new Promise((r) => setTimeout(r, CODEX_WAIT_MS))]);
  return codexModels.list();
}

async function fetchModelList(mode, maxAge = LIST_MS) {
  const id = listId(mode);
  const known = freshLists.get(id);
  if (known && Date.now() - known.at < maxAge) return known.list;
  if (!askingLists.has(id)) askingLists.set(id, askModelList(mode).then((list) => (list ? keepList(mode, list) : null)).finally(() => askingLists.delete(id)));
  return askingLists.get(id);
}

async function askModelList(mode) {
  const res = await fetch(`${apiBase({ ...mode, baseUrl: traffic.addressFor(mode) })}/models`, {
    headers: {
      accept: 'application/json',
      ...credentialHeaders(mode.baseUrl, mode.bearerToken),
      ...mode.headers,
      ...(urlOrigin(mode.baseUrl) === 'https://api.anthropic.com' ? { 'anthropic-version': '2023-06-01' } : {}),
    },
    signal: AbortSignal.timeout(4500),
    redirect: 'manual',
  });
  if (!res.ok) return null;
  const list = (await res.json())?.data;
  return Array.isArray(list) ? list : null;
}

const usageStore = new UsageStore(cfg.logPath.replace(/\.log$/i, '') + '-usage.json', (provider, model, listed) => {
  const find = (table) => Object.entries(table || {}).find(([m]) => canonicalModel(m) === canonicalModel(model))?.[1] || Object.entries(table || {}).find(([m]) => baseModel(m) === baseModel(model))?.[1];
  const here = find(cfg.providerPrices?.[provider]);
  if (here) return { price: here, source: 'you', only: true };
  const own = find(cfg.prices);
  if (own) return { price: own, source: 'you' };
  const theirs = find(listed);
  return theirs ? { price: theirs, source: 'provider' } : null;
});

function recordUsage(stats) {
  if (!cfg.trackUsage || stats.method !== 'POST' || !stats.usageExpected || (stats.outcome !== 'ok' && !stats.usage)) return;
  const provider = stats.mode;
  const model = stats.servedModel || stats.upstreamModel || stats.model;
  usageStore.record({ provider, model, usage: stats.usage || null, firstMs: stats.outcome === 'ok' && stats.attempts === 1 ? stats.tFirstContent : null });
  if (stats.usage) stats.cost = usageStore.costFor(provider, model, stats.usage);
}

async function usageReport(days) {
  const report = usageStore.report(days);
  const names = [...new Set(report.rows.filter((r) => r.cost == null).map((r) => r.provider))];
  const stale = names.map(getMode).filter((m) => m && Date.now() - usageStore.listedAt(m.name) > 24 * 60 * 60_000);
  if (!stale.length) return report;
  await Promise.all(stale.map(async (mode) => {
    const list = await fetchModelList(mode).catch(() => null);
    const prices = Object.fromEntries((list || []).map((m) => [String(m?.id || ''), readListedPrice(m)]).filter(([id, p]) => id && p));
    usageStore.setListedPrices(mode.name, prices);
  }));
  return usageStore.report(days);
}

const updater = createUpdater({
  version: VERSION,
  channelFile: [path.join(__dirname, 'update-channel.json'), path.join(__dirname, '..', 'windows', 'update-channel.json')].find((p) => fs.existsSync(p)) || '',
  canInstall: () => IS_WINDOWS && fs.existsSync(path.join(__dirname, 'PlazProxy.exe')),
  log: (event) => logEvent(event),
});

const REQUEST_ERROR_CODES = new Set(['context_length_exceeded', 'invalid_prompt', 'content_policy_violation']);

function isAccountFailure(status, err) {
  const code = String(err?.code ?? '').toLowerCase();
  const type = String(err?.type ?? '').toLowerCase();
  if (REQUEST_ERROR_CODES.has(code) || REQUEST_ERROR_CODES.has(type)) return false;
  return status === 401 || status === 402 || status === 403 || isPermanentError(err) || isOutOfCredit(status, err);
}

const refusesApp = (status, err) => isAppRefused(err) || isRouteOff(status || 400, err?.message);

async function readModels(mode) {
  let res;
  try {
    res = await fetch(`${apiBase(mode)}/models`, {
      headers: {
        accept: 'application/json',
        ...credentialHeaders(mode.baseUrl, mode.bearerToken),
        ...mode.headers,
        ...(urlOrigin(mode.baseUrl) === 'https://api.anthropic.com' ? { 'anthropic-version': '2023-06-01' } : {}),
      },
      signal: AbortSignal.timeout(4500),
      redirect: 'manual',
    });
  } catch (e) {
    return { kind: 'down', code: e?.cause?.code || e?.name || 'network error' };
  }
  const text = await res.text().catch(() => '');
  let json = null;
  try {
    json = JSON.parse(text);
  } catch {}
  if (res.ok && Array.isArray(json?.data)) keepList(mode, json.data);
  if (res.ok && Array.isArray(json?.data)) return { kind: 'list', status: res.status, models: json.data.map((m) => String(m?.id || '')).filter(Boolean) };
  const page = isWebPage(res);
  if (isAppRefused(json?.error ?? json)) return { kind: 'other', status: res.status };
  if ((res.status === 401 || res.status === 403) && !page) return { kind: 'refused', status: res.status };
  if (res.status === 429 || (res.status >= 500 && res.status !== 501 && !page)) return { kind: 'busy', status: res.status };
  return { kind: 'other', status: res.status };
}

const findAddress = createAddressFinder({ listModels: readModels });

function preferredModel() {
  try {
    return readCodexProviders(readAppFile(appPaths.codexConfig())).model;
  } catch {
    return '';
  }
}

async function testProvider(given, { sameOrigin = false } = {}) {
  const { mode, reply, fixed } = await findAddress(given, { sameOrigin });
  const address = { baseUrl: mode.baseUrl, exactPath: !!mode.exactPath, fixed };
  if (reply.kind === 'down') return { ...address, reachable: false, accepted: false, message: `Could not reach that address (${reply.code}). Check the URL and your connection.` };
  if (reply.kind === 'refused') return { ...address, reachable: true, accepted: false, message: given.bearerToken ? 'The provider rejected this API key.' : 'This provider needs an API key.' };
  if (reply.kind !== 'list') return { ...address, reachable: true, accepted: null, message: `The address answered (HTTP ${reply.status}) but has no model list, so the key could not be checked. Make sure the URL ends in /v1.` };
  const found = { ...address, reachable: true, ...pickFrom(given, reply.models) };
  if (given.bearerToken && (await readModels({ ...mode, bearerToken: '' })).kind === 'list') {
    return { ...found, accepted: null, message: `Found ${reply.models.length} models. This provider lists them without a key, so the key itself can only be checked by sending a message.` };
  }
  return { ...found, accepted: true, message: `Connected. ${reply.models.length} model${reply.models.length === 1 ? '' : 's'} available.` };
}

function pickFrom(given, ids) {
  const blocked = effectiveBlockedModels(given);
  const models = ids.slice(0, 3000);
  return { models, suggested: suggestModel(models, { preferred: preferredModel(), isBlocked: (m) => !!findBlockedRule(blocked, m), isCheaper: (m) => canonicalModel(m).split(/[-_:.\s]+/).some((w) => CHEAPER_WORDS.test(w)) }) };
}

const openApps = createRunning({ dir: __dirname, changedAt: (id) => apps.changedAt(id), connected: (id) => apps.isConnected(id) });
let wrongKey = null;

const lastAnswer = new Map();

const diagnose = createDoctor({
  findAddress,
  listModels: readModels,
  modes: () => cfg.upstreams,
  active: () => defaultMode(),
  keysOf,
  maskKey,
  apps,
  appsInfo: () => apps.info(),
  running: openApps,
  keyState: (mode, key) => routing.keyState(mode, key),
  confirmMs: Number(process.env.CHATFLOWAI_WATCH_CONFIRM_MS) || undefined,
  conflicts: (connected) => environment.conflicts(connected),
  answered: (mode) => Date.now() - (lastAnswer.get(mode.name) || 0) < 24 * 60 * 60_000,
  async creditOf(mode, key, light) {
    const used = (lastAnswer.get(mode.name) || 0) > balances.checkedAt(mode, key);
    if (!light || used) await balances.refresh({ only: mode.name, maxAge: light ? 60 * 60_000 : 20 * 60_000 });
    const b = balances.get(mode, key);
    return b?.shared && b.left != null ? { low: b.low, text: showAmount(b) } : null;
  },
  spending: () => spending.status(),
  windows: IS_WINDOWS,
  startup: () => getStartupInfo().enabled,
  guard: () => cfg.modelGuard,
  wrongKeys: () => (wrongKey && Date.now() - wrongKey.at < 30 * 60_000 ? wrongKey : null),
});

const balances = createBalances({
  modes: () => cfg.upstreams,
  keysOf,
  keyId,
  baseOf: apiBase,
  lowAt: () => cfg.lowCredit,
  onLow: (mode, key, b) => alerts.send('low-credit', `${mode.name} key ${keyId(mode, key)}`, 'Credit is running low', `${mode.name}: ${maskKey(key)} has ${showAmount(b)} left.${keysOf(mode).length > 1 && mode.rotateKeys !== false ? ' Plaz moves to your next key when it runs out.' : ' Top it up, or add a backup key.'}`),
});

const spending = createSpending({
  settings: () => cfg.spending,
  costs: (from) => usageStore.costs(from),
  plain: baseModel,
  alert: (id, title, text) => alerts.send('spending', id, title, text),
});

const fingerprint = createFingerprint({
  dir: path.join(path.dirname(cfg.configPath), 'fingerprint'),
  fontFile: path.join(__dirname, 'prompt-font.otf'),
  baseUrlFor: (token, mode) => `http://127.0.0.1:${cfg.port}/__chatflowai/fp/${token}/m/${encodeURIComponent(mode.name)}/v1`,
  responsesOnly: (mode) => speaksOf(mode) === 'responses',
  log: (event) => logEvent(event),
});

const monitor = createMonitor({
  diagnose,
  enabled: () => cfg.watchProblems !== false && process.env.CHATFLOWAI_WATCH_MS !== '0',
  everyMs: Number(process.env.CHATFLOWAI_WATCH_MS) || undefined,
  confirmMs: Number(process.env.CHATFLOWAI_WATCH_CONFIRM_MS) || undefined,
  onProblem: (item) => !item.id.startsWith('credit:') && alerts.send('problem', item.id, item.title, `${item.detail} Open Plaz to fix it.`),
});
monitor.soon(4000);

function appReplaced(id) {
  const item = replacedItem(id, APP_NAMES[id], apps.replaced(id));
  if (item) alerts.send('replaced', id, item.title, `${item.detail} Open Plaz to fix it.`);
  monitor.soon(300);
}

async function useProvider(name) {
  const target = getMode(name);
  if (!target) throw providerValidationError('That provider is no longer there.');
  const before = [defaultModeName, cfg.upstream];
  defaultModeName = target.name;
  cfg.upstream = target.baseUrl;
  try {
    persistRuntimeConfig();
  } catch (e) {
    [defaultModeName, cfg.upstream] = before;
    throw e;
  }
  if (before[0] !== target.name) logEvent({ event: 'mode_switch', from: before[0], to: target.name, by: 'problem-fixer' });
  apps.syncSoon();
}

function replaceProvider(mode, next) {
  const before = cfg.upstreams;
  cfg.upstreams = before.map((u) => (u.name === mode.name ? next : u));
  try {
    persistRuntimeConfig();
  } catch (e) {
    cfg.upstreams = before;
    throw e;
  }
  if (defaultModeName === next.name) cfg.upstream = next.baseUrl;
  routing.clearProvider(next.name);
  apps.syncSoon();
}

const SHARE_START = 'PLAZ1-';
const needMode = (name) => {
  const mode = getMode(String(name || ''));
  if (!mode) throw providerValidationError('That provider is not saved.');
  return mode;
};

const MORE = {
  live() {
    const going = [...running.values()].filter((r) => r.usageExpected);
    const info = apps.info();
    return {
      ...traffic.minutes(),
      running: going.map((r) => ({ id: r.id, app: r.app || '', mode: r.mode, model: r.upstreamModel || r.model })),
      apps: Object.entries(info).filter(([, a]) => a.connected).map(([id, a]) => ({ id, name: a.name, provider: (pinnedMode(id) || defaultMode())?.name || '' })),
      providers: cfg.upstreams.map((u) => ({ name: u.name, main: u === defaultMode(), backup: !!u.backup, resting: routing.providerRestSec(u.name), waiting: Math.ceil(traffic.waiting(keyId(u, routing.currentKey(u) || u.bearerToken || '')) / 1000), moved: traffic.addressFor(u) !== u.baseUrl })),
      chats: [...chatMeters.values()].reverse().slice(0, 12).map((c) => ({ ...c, size: contextSizeOf(getMode(c.mode), c.model) })),
    };
  },
  check: ({ provider, model }) => {
    const id = String(model || '').trim();
    if (!id || id.length > 200) throw providerValidationError('Pick a model first.');
    return quickCheck(needMode(provider), id);
  },
  chart: ({ days, hours, provider, model }) => ({ points: usageStore.chart({ days: Math.min(400, Math.max(1, Number(days) || 30)), hours: Math.min(72, Math.max(0, Number(hours) || 0)), provider: String(provider || ''), model: String(model || '') }) }),
  async models({ provider, fresh }) {
    const wanted = provider ? [needMode(provider)] : cfg.upstreams;
    return {
      providers: await Promise.all(wanted.map(async (u) => {
        const listed = await fetchModelList(u, fresh === true ? 0 : undefined).catch(() => null);
        const lately = modelNews.addedLately(u.name);
        const blocked = effectiveBlockedModels(u);
        return {
          name: u.name,
          ok: !!listed,
          models: (listed || []).filter((m) => m?.id).slice(0, 5000).map((m) => {
            const id = String(m.id);
            return { id, label: modelLabel(u, id) === id ? null : modelLabel(u, id), owner: typeof m.owned_by === 'string' ? m.owned_by.slice(0, 60) : '', size: contextSizeOf(u, id), isNew: lately.has(id), blocked: !!findBlockedRule(blocked, id), allowed: !u.allowedModels?.length || !!findModelRule(u.allowedModels, id), used: usageStore.usedLately(u.name, id) };
          }),
        };
      })),
      news: modelNews.news().slice(0, 30),
    };
  },
  async speed({ provider }) {
    const mode = needMode(provider);
    traffic.forgetAddresses(mode);
    const results = [];
    for (const url of [mode.baseUrl, ...(mode.mirrors || [])]) {
      results.push(await measureAddress(url, (address, signal) => fetch(`${apiBase({ ...mode, baseUrl: address })}/models`, { headers: { accept: 'application/json', ...credentialHeaders(address, mode.bearerToken), ...mode.headers }, signal, redirect: 'manual' })));
    }
    return { results, fastest: results.filter((r) => r.ok).sort((a, b) => a.ms - b.ms)[0]?.url || null };
  },
  past: async ({ days }) => readPastAside({ codexDir: appPaths.codexDir(), claudeDir: appPaths.claudeDir(), geminiDir: appPaths.geminiDir(), days: Math.min(366, Math.max(1, Number(days) || 30)) }),
  async restoreVar({ name }) {
    const envBefore = { ...cfg.envBefore };
    if (!Object.hasOwn(envBefore, name)) throw providerValidationError('Plaz has no copy of that setting.');
    await environment.write(name, envBefore[name]);
    delete envBefore[name];
    persistRuntimeConfig({ envBefore });
    cfg.envBefore = envBefore;
    return { removedVars: Object.keys(envBefore) };
  },
  shareOut({ providers }) {
    const picked = cfg.upstreams.filter((u) => !Array.isArray(providers) || providers.includes(u.name));
    if (!picked.length) throw providerValidationError('Pick at least one provider.');
    const setup = { modes: picked.map((u) => Object.fromEntries(Object.entries(modeToDisk(u)).filter(([key]) => !['bearerToken', 'extraKeys', 'headers', 'allowedServedModels'].includes(key)))), blockedModels: cfg.globalBlockedModels || [] };
    return { code: SHARE_START + zlib.deflateRawSync(JSON.stringify(setup)).toString('base64url'), providers: picked.map((u) => u.name) };
  },
  shareIn({ code, save }) {
    let setup = null;
    try {
      const packed = String(code || '').replace(/\s+/g, '');
      if (packed.startsWith(SHARE_START)) setup = JSON.parse(zlib.inflateRawSync(Buffer.from(packed.slice(SHARE_START.length), 'base64url'), { maxOutputLength: 1024 * 1024 }).toString('utf8'));
    } catch {}
    if (!Array.isArray(setup?.modes) || !setup.modes.length || setup.modes.length > 50) throw providerValidationError('This is not a Plaz setup code. Copy all of it, from PLAZ1 to the end.');
    const found = setup.modes.map((raw, i) => {
      const { bearerToken, extraKeys, headers, allowedServedModels, ...plain } = toUpstreamEntry(raw, `provider${i + 1}`);
      buildModeFromApi({ name: plain.name, baseUrl: plain.baseUrl }, null);
      return { ...plain, known: cfg.upstreams.find((u) => u.baseUrl === cleanBaseUrl(plain.baseUrl))?.name || null };
    });
    if (save !== true) return { providers: found.map(({ name, baseUrl, known, blockedModels, api, backup }) => ({ name, baseUrl, known, blocked: blockedModels?.length || 0, api: api || 'auto', backup: !!backup })) };
    const { added } = mergeProviders(found.filter((f) => !f.known).map(({ known, ...mode }) => mode));
    if (!added.length) throw providerValidationError('You already have every provider in this code.');
    logEvent({ event: 'setup_code_used', added: added.length });
    return { added, ...publicModeInfo() };
  },
};

async function fixProblem(id) {
  const limitId = /^spending:([a-z0-9]+)$/.exec(id)?.[1];
  if (limitId) {
    if (!cfg.spending?.limits.some((l) => l.id === limitId)) throw providerValidationError('That limit is no longer there.');
    const next = { limits: cfg.spending.limits.map((l) => (l.id === limitId ? { ...l, allowDay: localDay() } : l)) };
    persistRuntimeConfig({ spending: next });
    cfg.spending = next;
    return;
  }
  if (id === 'guard') {
    persistRuntimeConfig({ modelGuard: 'strict' });
    cfg.modelGuard = 'strict';
    return;
  }
  const other = /^use:(.+)$/.exec(id)?.[1];
  if (other) return useProvider(other);
  const app = /^connect:([a-z]+)$/.exec(id)?.[1];
  if (app && apps.ids.includes(app) && app !== 'desktop') {
    return apps.set(app, true);
  }
  const setting = /^env:([A-Z][A-Z0-9_]+)$/.exec(id)?.[1];
  if (setting) {
    const found = (await environment.conflicts((name) => apps.isConnected(name))).find((c) => c.name === setting && c.fixable);
    if (!found) throw providerValidationError('That is already solved.');
    const { user } = await environment.read(true);
    const envBefore = { ...cfg.envBefore, [setting]: user[setting] ?? null };
    persistRuntimeConfig({ envBefore });
    cfg.envBefore = envBefore;
    await environment.write(setting, found.value ?? null);
    logEvent({ event: 'pc_setting_changed', name: setting });
    return;
  }
  const [, what, replacedApp] = /^(putback|aside|leave):([a-z]+)$/.exec(id) || [];
  if (what) {
    if (!apps.replaced(replacedApp)) throw providerValidationError('That is already solved.');
    if (what === 'leave') return apps.leaveReplaced(replacedApp);
    return apps.putBack(replacedApp, what === 'aside');
  }
  if (id === 'sync') {
    const results = await apps.syncNow({ fresh: true });
    const problem = Object.values(results).find((state) => !['updated', 'same'].includes(state));
    if (problem) throw providerValidationError(problem);
    return;
  }
  if (id === 'startup') {
    setStartupEnabled(true);
    return;
  }
  const turning = /^rotate:(.+)$/.exec(id)?.[1];
  if (turning) {
    const mode = getMode(turning);
    if (!mode) throw providerValidationError('That provider is no longer there.');
    return replaceProvider(mode, buildModeFromApi({ rotateKeys: true }, mode));
  }
  const at = /^address:(.+)$/.exec(id)?.[1];
  const mode = at ? getMode(at) : null;
  if (!mode) throw providerValidationError('That is already fixed. Check again.');
  const { mode: better, fixed } = await findAddress(mode, { sameOrigin: true });
  if (!fixed) throw providerValidationError('A working address was not found. Edit the provider and check it.');
  const next = buildModeFromApi({ baseUrl: better.baseUrl, exactPath: !!better.exactPath }, mode);
  replaceProvider(mode, next);
}

async function backupIdea(name) {
  const main = defaultMode();
  const added = getMode(name);
  if (!main || !added) return null;
  const others = (added === main ? cfg.upstreams.filter((m) => m !== main) : [added]).filter((m) => !m.backup && m.baseUrl !== main.baseUrl).slice(0, 8);
  if (!others.length) return null;
  const usable = async (mode) => {
    const listed = mode.allowedModels?.length ? mode.allowedModels : (await readModels(mode)).models || [];
    return listed.filter((m) => policyForModel(mode, m, m).allowed && (!mode.model || baseModel(mode.model) === baseModel(m)));
  };
  const mine = await usable(main);
  const ideas = await Promise.all(others.map(async (mode) => {
    const theirs = new Set((await usable(mode)).map(baseModel));
    return { backup: mode.name, main: main.name, shared: mine.filter((m) => theirs.has(baseModel(m))) };
  }));
  const best = ideas.sort((a, b) => b.shared.length - a.shared.length)[0];
  if (!best.shared.length) return null;
  const top = suggestModel(best.shared, { preferred: preferredModel() });
  return { backup: best.backup, main: best.main, count: best.shared.length, example: top };
}

function setStartupEnabled(enabled) {
  if (!IS_WINDOWS) throw settingsError('Windows startup settings are only available on Windows.', 400);
  startupSeen = null;
  const launchers = launcherPaths();
  if (enabled) {
    if (!fs.existsSync(launchers.server) || !fs.existsSync(launchers.dashboard)) {
      throw settingsError('Launcher files start-hidden.vbs / start-dashboard-hidden.vbs were not found next to server.mjs. Run Plaz-Proxy-Setup.exe again.', 400);
    }
    if (launchers.app) {
      regSetValue(STARTUP_VALUE_SERVER, `"${launchers.app}" --background`);
      regDeleteValue(STARTUP_VALUE_DASHBOARD);
      return;
    }
    regSetValue(STARTUP_VALUE_SERVER, `wscript.exe "${launchers.server}"`);
    regSetValue(STARTUP_VALUE_DASHBOARD, `wscript.exe "${launchers.dashboard}"`);
  } else {
    regDeleteValue(STARTUP_VALUE_SERVER);
    regDeleteValue(STARTUP_VALUE_DASHBOARD);
  }
}

function createShortcutFiles() {
  if (!IS_WINDOWS) throw settingsError('Windows shortcuts can only be created on Windows.', 400);
  const launchers = launcherPaths();
  if (!fs.existsSync(launchers.all)) {
    throw settingsError('Launcher file start-plaz-proxy.vbs was not found next to server.mjs. Run Plaz-Proxy-Setup.exe again.', 400);
  }
  const desktopLink = path.join(windowsKnownFolder('Desktop'), SHORTCUT_NAME);
  const startMenuLink = path.join(windowsKnownFolder('Programs'), SHORTCUT_NAME);
  const psScript = [
    "$ErrorActionPreference = 'Stop'",
    '$ws = New-Object -ComObject WScript.Shell',
    'function New-PlazLink([string]$linkPath) {',
    '  $dir = Split-Path -Parent $linkPath',
    '  if (-not (Test-Path -LiteralPath $dir)) { New-Item -ItemType Directory -Path $dir -Force | Out-Null }',
    '  $sc = $ws.CreateShortcut($linkPath)',
    "  if ($env:PLAZ_LINK_LAUNCHER -like '*.exe') {",
    '    $sc.TargetPath = $env:PLAZ_LINK_LAUNCHER',
    "    $icon = Join-Path $env:PLAZ_LINK_WORKDIR 'plaz.ico'",
    '    if (Test-Path -LiteralPath $icon) { $sc.IconLocation = $icon }',
    '  } else {',
    "    $sc.TargetPath = Join-Path $env:SystemRoot 'System32\\wscript.exe'",
    "    $sc.Arguments = '\"' + $env:PLAZ_LINK_LAUNCHER + '\"'",
    '  }',
    '  $sc.WorkingDirectory = $env:PLAZ_LINK_WORKDIR',
    "  $sc.Description = 'Plaz Proxy - Local API Retry Proxy & Live Dashboard (Discord: @plazisthechosen.)'",
    '  $sc.Save()',
    '}',
    'New-PlazLink $env:PLAZ_LINK_DESKTOP',
    'New-PlazLink $env:PLAZ_LINK_STARTMENU',
  ].join('\n');
  const encoded = Buffer.from(psScript, 'utf16le').toString('base64');
  const r = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded],
    {
      env: {
        ...process.env,
        PLAZ_LINK_DESKTOP: desktopLink,
        PLAZ_LINK_STARTMENU: startMenuLink,
        PLAZ_LINK_LAUNCHER: launchers.all,
        PLAZ_LINK_WORKDIR: __dirname,
      },
      encoding: 'utf8',
      windowsHide: true,
      timeout: 20000,
    },
  );
  if (r.error || r.status !== 0) {
    throw settingsError('Could not create the Desktop / Start Menu shortcuts. Check that PowerShell and Windows Script Host are available.', 500);
  }
}

// DNS-rebinding guard: only accept requests addressed to loopback or the
// configured listen host. If deliberately bound to all interfaces (0.0.0.0 / ::),
// any Host is accepted because the operator chose network exposure.
function requestHostname(req) {
  const raw = String(req.headers.host || '').trim();
  if (!raw || /[@/?#\\\s]/.test(raw)) return '';
  try {
    return new URL('http://' + raw).hostname.toLowerCase().replace(/^\[|\]$/g, '');
  } catch {
    return '';
  }
}

function isAllowedRequestHost(req) {
  const bound = String(cfg.host || '127.0.0.1').toLowerCase().replace(/^\[|\]$/g, '');
  if (bound === '0.0.0.0' || bound === '::') return true;
  const host = requestHostname(req);
  return !!host && (host === bound || host === '127.0.0.1' || host === 'localhost' || host === '::1');
}

function isAllowedRequestOrigin(req) {
  const origin = String(req.headers.origin || '').trim().toLowerCase();
  if (!origin) {
    const site = String(req.headers['sec-fetch-site'] || '').toLowerCase();
    return site !== 'cross-site' || String(req.headers['sec-fetch-mode'] || '').toLowerCase() === 'navigate';
  }
  if (cfg.allowedOriginSet.has(origin)) return true;
  if (origin === 'null') return false;
  let parsed;
  try {
    parsed = new URL(origin);
  } catch {
    return false;
  }
  if (!/^https?:$/.test(parsed.protocol)) return true;
  const host = parsed.hostname.replace(/^\[|\]$/g, '');
  if (host === '127.0.0.1' || host === 'localhost' || host === '::1') return true;
  return parsed.host === String(req.headers.host || '').trim().toLowerCase();
}

function matchesClientKey(value) {
  if (!cfg.clientKey || !value) return false;
  const digest = (text) => crypto.createHash('sha256').update(String(text)).digest();
  return crypto.timingSafeEqual(digest(value), digest(cfg.clientKey));
}

function hasValidClientKey(req) {
  const bearer = /^Bearer\s+(.+)$/i.exec(String(req.headers.authorization || '').trim());
  const query = /[?&]key=([^&]+)/.exec(req.url || '')?.[1];
  return [bearer?.[1].trim(), req.headers['x-api-key'], req.headers['api-key'], req.headers['x-goog-api-key'], query && decodeURIComponent(query)].some(matchesClientKey);
}

async function standInFor(mode, model, app) {
  if (['fp', 'try'].includes(app)) return '';
  const blocked = effectiveBlockedModels(mode);
  const usable = (id) => !!id && !findBlockedRule(blocked, id) && (!mode.allowedModels?.length || !!findModelRule(mode.allowedModels, id));
  const helper = cfg.helperModels === true && !!findBlockedRule(blocked, model);
  const built = app === 'gemini' && /^gemini-/i.test(model);
  if (!helper && !built) return '';
  const listed = ((await fetchModelList(mode)) || []).map((m) => String(m?.id || '')).filter(Boolean);
  if (built && !helper && (!listed.length || listed.includes(model))) return '';
  const last = [mode.model, lastModels.get(`${mode.name}\n${app || ''}`), app === 'gemini' && apps.geminiModel()].find(usable);
  return last || apps.mainModel(mode, (mode.allowedModels || listed).filter(usable)) || '';
}

function defaultMode() {
  return getMode(defaultModeName) || cfg.upstreams[0] || null;
}

// Effective deny-list for a provider = global deny-list + provider's own list.
function effectiveBlockedModels(mode) {
  return normalizeModelList([...(cfg.globalBlockedModels || []), ...(mode?.blockedModels || [])]);
}

/**
 * Strict model policy. `requestedModel` is what Codex asked for and
 * `upstreamModel` is the model that would actually be sent (after optional
 * fixed-model / alias rewrite). Both are checked so a rewrite can never smuggle
 * a blocked model upstream. Returns {allowed:true} or a rejection descriptor.
 */
function policyForModel(mode, requestedModel, upstreamModel, { hasBody = false, hasJsonBody = false, unreadable = false } = {}) {
  const blocked = effectiveBlockedModels(mode);
  if (unreadable && !mode.allowedModels?.length && (blocked.length || mode.model || mode.modelAliases)) {
    return { allowed: false, code: 'model_required', outcome: 'model_required', rule: 'unreadable_body', matched: null };
  }
  const reqKey = canonicalModel(requestedModel);
  const upKey = canonicalModel(upstreamModel);
  if (!reqKey) {
    // Fail closed on restricted modes whenever a POST request carries any body
    // whose string "model" cannot be read (missing, non-string, or non-JSON).
    if ((hasBody || hasJsonBody) && mode.allowedModels?.length) {
      return { allowed: false, code: 'model_not_allowed', outcome: 'model_not_allowed', rule: 'missing_model', matched: null };
    }
  } else {
    const hit = findBlockedRule(blocked, requestedModel);
    if (hit) return { allowed: false, code: 'model_blocked', outcome: 'model_blocked', rule: 'blocked', matched: hit };
    if (mode.allowedModels?.length && !findModelRule(mode.allowedModels, requestedModel)) {
      return { allowed: false, code: 'model_not_allowed', outcome: 'model_not_allowed', rule: 'not_whitelisted', matched: null };
    }
  }
  if (upKey && upKey !== reqKey) {
    const hit = findBlockedRule(blocked, upstreamModel);
    if (hit) return { allowed: false, code: 'model_blocked', outcome: 'model_blocked', rule: 'rewrite_to_blocked', matched: hit };
    if (mode.allowedModels?.length && !findModelRule(mode.allowedModels, upstreamModel)) {
      return { allowed: false, code: 'model_not_allowed', outcome: 'model_not_allowed', rule: 'rewrite_not_whitelisted', matched: null };
    }
  }
  return { allowed: true };
}

function modelBlockedMessage(mode, requestedModel, upstreamModel, decision) {
  const allowed = mode.allowedModels?.length ? ` Allowed models: ${mode.allowedModels.join(', ')}.` : '';
  if (decision.rule === 'not_whitelisted') {
    return `Model "${requestedModel}" is not on the whitelist for provider "${mode.name}".${allowed} No fallback or rewrite was sent upstream.`;
  }
  if (decision.rule === 'rewrite_not_whitelisted') {
    return `Provider "${mode.name}" would rewrite "${requestedModel || '(no model)'}" to unlisted model "${upstreamModel}".${allowed} Request rejected locally; nothing was sent upstream.`;
  }
  if (decision.rule === 'missing_model') {
    return `Provider "${mode.name}" requires a readable JSON request with a string "model" field because a model whitelist is configured.${allowed} No fallback or rewrite was sent upstream.`;
  }
  if (decision.rule === 'fallback_blocked') {
    return `The request lists "${decision.matched}" as a fallback model, which provider "${mode.name}" does not allow. Remove it from the fallback list. Nothing was sent upstream.`;
  }
  if (decision.rule === 'unreadable_body') {
    return `The request body could not be read as JSON, so provider "${mode.name}" could not check its model. Request rejected locally; nothing was sent upstream.`;
  }
  if (decision.rule === 'rewrite_to_blocked') {
    return `Provider "${mode.name}" would rewrite "${requestedModel || '(no model)'}" to blocked model "${upstreamModel}" (rule: ${decision.matched}). Request rejected locally; nothing was sent upstream.`;
  }
  return `Model "${requestedModel}" is blocked on provider "${mode.name}" (rule: ${decision.matched}).${allowed} No fallback or rewrite was sent upstream.`;
}

function checkServedModel(mode, requested, served) {
  if (cfg.modelGuard === 'off' || !served) return null;
  const hit = findBlockedRule(effectiveBlockedModels(mode), served);
  if (hit) return { rule: 'served_blocked', served, matched: hit };
  if (cfg.modelGuard !== 'strict' || !requested || isSameModel(requested, served)) return null;
  const allowed = Object.entries(mode.allowedServedModels || {}).some(([from, list]) => baseModel(from) === baseModel(requested) && list.some((m) => baseModel(m) === baseModel(served)));
  return allowed ? null : { rule: 'served_mismatch', served, matched: null };
}

function checkProof(mode, requested, headers, stats) {
  if (cfg.modelGuard === 'strict' && fellBack(headers)) {
    const swap = checkServedModel(mode, requested || 'any', OWN_FALLBACK);
    if (swap) return { ...swap, rule: 'served_fallback' };
  }
  if (cfg.modelGuard !== 'off' && cfg.namedOnly && !stats.servedModel && stats.usageExpected && stats.app !== 'fp') return { rule: 'served_unnamed', served: '', matched: null };
  return null;
}

const swapReason = (swap, wanted) => swap.rule === 'served_unnamed' ? 'provider did not say which model answered'
  : swap.rule === 'served_fallback' ? 'provider said it used its own fallback model'
  : `provider answered with ${swap.served} instead of ${wanted || 'the requested model'}`;

function isMismatch(stats) {
  const wanted = stats.upstreamModel || stats.model;
  if (!stats.servedModel || !wanted || isSameModel(wanted, stats.servedModel)) return false;
  const allowed = getMode(stats.mode)?.allowedServedModels || {};
  return !Object.entries(allowed).some(([from, list]) => baseModel(from) === baseModel(wanted) && list.some((m) => baseModel(m) === baseModel(stats.servedModel)));
}

function recordModelSwap(stats, mode, swap) {
  const wanted = stats.upstreamModel || stats.model;
  if (swap.served) stats.servedModel = swap.served;
  const message = swap.rule === 'served_unnamed'
    ? `Provider "${mode.name}" did not say which model answered. The answer was stopped, because "Stop answers without a model name" is on under Model blocker in the Plaz Proxy app.`
    : swap.rule === 'served_fallback'
    ? `Provider "${mode.name}" reported that "${wanted}" failed and its own fallback model answered. The answer was stopped. If you trust that fallback, allow it from Model blocker in the Plaz Proxy app.`
    : swap.rule === 'served_blocked'
    ? `Provider "${mode.name}" answered with blocked model "${swap.served}"${wanted ? ` instead of "${wanted}"` : ''}. The answer was stopped.`
    : `Provider "${mode.name}" answered with "${swap.served}" instead of "${wanted}". The answer was stopped. If these are the same model, allow it from Blocked models in the Plaz Proxy app.`;
  stats.outcome = 'model_swapped';
  stats.policyRule = swap.rule;
  stats.policyCode = 'model_swapped';
  stats.blockedBy = swap.matched || undefined;
  stats.blockReason = message;
  logEvent({ id: stats.id, event: 'model_blocked', mode: mode.name, model: stats.model || '', requestedUpstream: wanted, upstreamModel: swap.served, rule: swap.rule, matched: swap.matched || undefined, code: 'model_swapped', path: stats.path, message });
  alerts.send('wrong-model', `${mode.name} ${swap.served}`, 'Wrong model blocked', swap.served ? `${mode.name} answered with ${swap.served}${wanted ? ` instead of ${wanted}` : ''}. Plaz stopped it.` : `${mode.name} didn't say which model answered. Plaz stopped it.`);
  return { type: 'invalid_request_error', code: 'model_swapped', message, requested_model: wanted || null, served_model: swap.served || null };
}

function filterModelList(mode, body, app) {
  try {
    const parsed = JSON.parse(body.toString('utf8'));
    if (!Array.isArray(parsed?.data)) return body;
    const blocked = effectiveBlockedModels(mode);
    const kept = parsed.data.filter((m) => !findBlockedRule(blocked, m?.id));
    if (kept.length === parsed.data.length && !mode.modelNames) return body;
    const named = kept.map((m) => {
      const label = modelLabel(mode, m?.id);
      if (label === m?.id) return m;
      return ['claude', 'desktop'].includes(app) ? { ...m, display_name: label } : { ...m, id: label, ...('display_name' in m ? { display_name: label } : {}), ...('name' in m ? { name: label } : {}) };
    });
    return Buffer.from(JSON.stringify({ ...parsed, data: named }));
  } catch {
    return body;
  }
}

function resolveAlias(aliases, model) {
  if (!aliases) return '';
  const key = canonicalModel(model);
  if (!key) return '';
  for (const [from, to] of Object.entries(aliases)) {
    if (canonicalModel(from) === key) return to;
  }
  return '';
}

// Public mode info (names, URLs, models, non-secret policy only; bearer tokens
// are NEVER exposed). Logged-in/dashboard clients only learn whether a token
// exists via hasToken.
function publicModeInfo() {
  const active = defaultMode();
  const modes = cfg.upstreams.map((u) => ({
    name: u.name,
    baseUrl: u.baseUrl,
    model: u.model || null,
    allowedModels: u.allowedModels?.length ? u.allowedModels : null,
    blockedModels: effectiveBlockedModels(u),
    ownBlockedModels: u.blockedModels?.length ? u.blockedModels : [],
    modelAliases: u.modelAliases && Object.keys(u.modelAliases).length ? { ...u.modelAliases } : null,
    allowedServedModels: u.allowedServedModels || null,
    modelNames: u.modelNames || null,
    hasToken: !!u.bearerToken,
    keyCount: keysOf(u).length,
    backup: !!u.backup,
    exactPath: !!u.exactPath,
    rotateKeys: u.rotateKeys !== false,
    api: u.api || 'auto',
    apiNow: speaksOf(u) || null,
    formats: supportOf(u),
    mirrors: u.mirrors || [],
    addressNow: traffic.addressFor(u) === u.baseUrl ? null : traffic.addressFor(u),
    headers: Object.keys(u.headers || {}),
    restingSec: routing.providerRestSec(u.name),
    active: u.name === active?.name,
  }));
  return {
    version: VERSION,
    mode: active?.name || null,
    model: active?.model || null,
    activeUpstream: active?.name || null,
    upstream: active?.baseUrl || null,
    setupNeeded: !cfg.upstreams.length,
    configSource: cfg.configSource || null,
    globalBlockedModels: [...(cfg.globalBlockedModels || [])],
    sharing: SHARING.includes(cfg.sharing) ? cfg.sharing : 'off',
    appProviders: Object.fromEntries(Object.entries(cfg.appProviders || {}).filter(([, name]) => getMode(name))),
    modelGuard: cfg.modelGuard,
    modes,
    upstreams: modes, // legacy alias
  };
}

// ---------------------------------------------------------------------------
// Runtime provider management (dashboard/API) + config.json persistence
// ---------------------------------------------------------------------------
function providerValidationError(message) {
  const err = new Error(message);
  err.httpStatus = 400;
  return err;
}

function modeToDisk(u) {
  const out = { name: u.name, baseUrl: u.baseUrl };
  if (u.bearerToken) out.bearerToken = u.bearerToken;
  if (u.extraKeys?.length) out.extraKeys = [...u.extraKeys];
  if (u.backup) out.backup = true;
  if (u.exactPath) out.exactPath = true;
  if (u.rotateKeys === false) out.rotateKeys = false;
  if (u.api) out.api = u.api;
  if (u.mirrors?.length) out.mirrors = [...u.mirrors];
  if (u.headers && Object.keys(u.headers).length) out.headers = { ...u.headers };
  if (u.model) out.model = u.model;
  if (u.modelAliases && Object.keys(u.modelAliases).length) out.modelAliases = { ...u.modelAliases };
  if (u.modelNames && Object.keys(u.modelNames).length) out.modelNames = { ...u.modelNames };
  if (u.blockedModels?.length) out.blockedModels = [...u.blockedModels];
  if (u.allowedModels?.length) out.allowedModels = [...u.allowedModels];
  if (u.allowedServedModels) out.allowedServedModels = u.allowedServedModels;
  return out;
}

function urlOrigin(value) {
  try {
    return new URL(value).origin;
  } catch {
    return '';
  }
}

function buildModeFromApi(raw, existing) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw providerValidationError('JSON object body required');
  const has = (key) => Object.prototype.hasOwnProperty.call(raw, key);
  const name = String(raw.name ?? existing?.name ?? '').trim();
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]{0,39}$/.test(name)) {
    throw providerValidationError('Provider name must be 1-40 letters, numbers, dots, hyphens or underscores (starting with a letter or number)');
  }
  const rawBase = String(raw.baseUrl ?? existing?.baseUrl ?? '').trim();
  let parsed;
  try {
    parsed = new URL(rawBase);
  } catch {
    throw providerValidationError('Base URL must be a valid http:// or https:// URL');
  }
  if (!/^https?:$/.test(parsed.protocol) || parsed.username || parsed.password) {
    throw providerValidationError('Base URL must use http:// or https:// and must not contain credentials');
  }
  const next = { name, baseUrl: cleanBaseUrl(rawBase) };
  let mirrors = existing?.mirrors || [];
  if (has('mirrors')) {
    if (!Array.isArray(raw.mirrors) || raw.mirrors.length > 5) throw providerValidationError('A provider can have up to 5 extra addresses.');
    for (const u of raw.mirrors) if (!cleanMirrors([u], '').length) throw providerValidationError(`“${String(u).slice(0, 80)}” is not a valid address. It should start with https://`);
    mirrors = raw.mirrors.map((u) => cleanBaseUrl(String(u).trim()));
  }
  if (has('mainAddress')) {
    if (!existing || ![existing.baseUrl, ...mirrors].includes(raw.mainAddress)) throw providerValidationError('That address is not saved for this provider.');
    mirrors = [existing.baseUrl, ...mirrors];
    next.baseUrl = raw.mainAddress;
    parsed = new URL(next.baseUrl);
  }
  mirrors = cleanMirrors(mirrors, next.baseUrl);
  if (mirrors.length) next.mirrors = mirrors;

  let token = existing?.bearerToken || '';
  if (raw.clearBearerToken === true) token = '';
  const tokenInput = has('bearerToken') ? raw.bearerToken : raw.apiKey;
  const newToken = typeof tokenInput === 'string' ? tokenInput.trim() : '';
  if (newToken) token = newToken;
  if (token && !newToken && !has('mainAddress') && urlOrigin(existing.baseUrl) !== parsed.origin) {
    throw providerValidationError('This changes where the saved API key would be sent. Enter the API key again to use the new address.');
  }
  let keys = [token, ...(existing && (has('mainAddress') || urlOrigin(existing.baseUrl) === parsed.origin) && token ? existing.extraKeys || [] : [])].filter(Boolean);
  const cleanKey = (value) => {
    const key = String(value ?? '').trim();
    if (!key || /\s/.test(key) || key.length > 4096) throw providerValidationError('Enter an API key without spaces.');
    return key;
  };
  const indexOfKey = (id) => {
    const at = keys.findIndex((k) => keyId(existing || next, k) === id);
    if (at < 0) throw providerValidationError('That key is no longer saved. Refresh and try again.');
    return at;
  };
  if (raw.addKey !== undefined) {
    if (keys.length >= 20) throw providerValidationError('A provider can have up to 20 keys.');
    const key = cleanKey(raw.addKey);
    if (keys.includes(key)) throw providerValidationError('This provider already has that key.');
    keys.push(key);
  }
  if (raw.firstKey !== undefined) {
    const [key] = keys.splice(indexOfKey(raw.firstKey), 1);
    keys.unshift(key);
  }
  if (raw.replaceKey !== undefined) keys[indexOfKey(raw.replaceKey?.id)] = cleanKey(raw.replaceKey?.key);
  if (raw.removeKey !== undefined) {
    const at = indexOfKey(raw.removeKey);
    if (keys.length === 1) throw providerValidationError('This is the only key. Replace it, or delete the provider.');
    keys.splice(at, 1);
  }
  keys = [...new Set(keys)];
  if (keys.length) next.bearerToken = keys[0];
  if (keys.length > 1) next.extraKeys = keys.slice(1);
  if (has('backup') ? raw.backup === true : existing?.backup) next.backup = true;
  if (has('rotateKeys') ? raw.rotateKeys === false : existing?.rotateKeys === false) next.rotateKeys = false;
  if (has('exactPath') ? raw.exactPath === true : existing?.exactPath && existing.baseUrl === next.baseUrl) next.exactPath = true;
  if (has('api') && raw.api !== 'auto' && !FORMATS.includes(raw.api)) throw providerValidationError('Choose Automatic, Chat Completions, Responses or Claude Messages.');
  const api = has('api') ? raw.api : existing?.api;
  if (FORMATS.includes(api)) next.api = api;
  const headers = { ...(urlOrigin(existing?.baseUrl) === parsed.origin || has('mainAddress') ? existing?.headers : {}) };
  if (has('setHeader')) {
    const named = String(raw.setHeader?.name || '').trim();
    const clean = cleanHeaders({ [named]: raw.setHeader?.value });
    if (FIXED_HEADERS.test(named)) throw providerValidationError(`Plaz sets “${named}” itself, so it can’t be changed here.`);
    if (!Object.keys(clean).length) throw providerValidationError('Enter a header name with letters, numbers and dashes, and a value.');
    Object.assign(headers, clean);
  }
  if (has('removeHeader')) delete headers[String(raw.removeHeader).toLowerCase()];
  if (Object.keys(headers).length) next.headers = headers;

  const model = has('model') ? String(raw.model ?? '').trim() : existing?.model || '';
  if (model) next.model = model;

  const aliases = normalizeAliases(has('modelAliases') ? raw.modelAliases : existing?.modelAliases);
  if (Object.keys(aliases).length) next.modelAliases = aliases;

  const names = cleanModelNames(has('modelNames') ? raw.modelNames : existing?.modelNames);
  const used = new Map();
  for (const [id, label] of has('modelNames') ? Object.entries(names) : []) {
    const key = nameKey(label);
    if (used.has(key)) throw providerValidationError(`“${label}” is used for both ${used.get(key)} and ${id}. Give each model its own name.`);
    used.set(key, id);
    const other = Object.keys(names).find((o) => o !== id && nameKey(o) === key);
    if (other) throw providerValidationError(`“${label}” is already the real name of another model.`);
  }
  if (Object.keys(names).length) next.modelNames = names;

  const blocked = normalizeModelList(has('blockedModels') ? raw.blockedModels : existing?.blockedModels);
  if (blocked.length) next.blockedModels = blocked;

  const allowed = normalizeModelList(has('allowedModels') ? raw.allowedModels : existing?.allowedModels);
  if (allowed.length) next.allowedModels = allowed;

  const served = normalizeAllowedServed(existing?.allowedServedModels);
  if (raw.allowServed && typeof raw.allowServed === 'object') {
    const from = String(raw.allowServed.requested || '').trim();
    const to = String(raw.allowServed.served || '').trim();
    if (!from || !to) throw providerValidationError('allowServed needs "requested" and "served" model names');
    served[from] = normalizeModelList([...(served[from] || []), to]);
  }
  if (Object.keys(served).length) next.allowedServedModels = served;

  const effectiveBlocked = normalizeModelList([...(cfg.globalBlockedModels || []), ...(next.blockedModels || [])]);
  for (const m of next.allowedModels || []) {
    const hit = findBlockedRule(effectiveBlocked, m);
    if (hit) throw providerValidationError(`Model "${m}" cannot be whitelisted because it is also blocked (rule: ${hit})`);
  }
  if (next.model) {
    const hit = findBlockedRule(effectiveBlocked, next.model);
    if (hit) throw providerValidationError(`Fixed model "${next.model}" is blocked (rule: ${hit})`);
  }
  for (const [from, to] of Object.entries(next.modelAliases || {})) {
    const hit = findBlockedRule(effectiveBlocked, to);
    if (hit) throw providerValidationError(`Alias "${from}" targets blocked model "${to}" (rule: ${hit})`);
  }
  return next;
}

const undo = createUndo({ configPath: cfg.configPath });

async function goBack(id) {
  const entry = undo.get(id);
  if (!entry) throw providerValidationError('That change is no longer in the list.');
  const now = readConfigFile(cfg.configPath);
  const next = settingsBefore(entry, now);
  const list = (next.modes || []).map((u, i) => toUpstreamEntry(u, `mode${i + 1}`, { strictLists: true }));
  writeConfigFile(cfg.configPath, next);
  undo.save(now, next, `Went back to before “${entry.what.replace(/^Went back to before /, '').replace(/[“”]/g, '')}”`);
  cfg.upstreams = list;
  defaultModeName = list.some((m) => m.name === next.defaultMode) ? next.defaultMode : list[0]?.name || '';
  cfg.upstream = getMode(defaultModeName)?.baseUrl || '';
  cfg.globalBlockedModels = normalizeModelList(next.blockedModels ?? DEFAULTS.blockedModels);
  cfg.modelGuard = MODEL_GUARDS.includes(next.modelGuard) ? next.modelGuard : DEFAULTS.modelGuard;
  cfg.prices = cleanPrices(next.prices);
  cfg.providerPrices = cleanProviderPrices(next.providerPrices);
  for (const key of ['syncApps', 'alerts', 'fixTurnLimits', 'helperModels', 'namedOnly', 'hideSecrets', 'modelNews', 'codexModels', 'watchModels', 'sharing', 'appProviders']) cfg[key] = next[key] ?? DEFAULTS[key];
  cfg.spending = cleanSpending(next.spending);
  cfg.lowCredit = typeof next.lowCredit === 'number' ? next.lowCredit : DEFAULTS.lowCredit;
  for (const mode of list) {
    routing.clearProvider(mode.name);
    for (const key of keysOf(mode)) routing.clearKey(mode, key);
  }
  logEvent({ event: 'settings_restored', what: entry.what.slice(0, 120) });
  if (cfg.syncApps !== false) await apps.syncNow();
  monitor.soon();
}

/** Persist current runtime providers + defaultMode into config.json. */
function persistRuntimeConfig({ clientKey, appPrevious, modelGuard, prices, providerPrices, blockedModels, ...plain } = {}) {
  const filePath = cfg.configPath;
  if (!filePath) throw new Error('no config path available');
  let raw = {};
  try {
    raw = readConfigFile(filePath);
  } catch (e) {
    // Never log e.message here: JSON.parse errors can include a snippet of the
    // input, which may contain API keys. Fail closed on corrupt existing files.
    if (e.code !== 'ENOENT') {
      throw new Error(`refusing to overwrite unreadable or corrupt config.json (${e.code || e.name || 'parse_error'})`);
    }
  }
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) raw = {};
  const next = { ...raw };
  if (clientKey) next.clientKey = clientKey;
  if (clientKey === null) delete next.clientKey;
  if (appPrevious) next.appPrevious = { ...(next.appPrevious || {}), ...appPrevious };
  if (modelGuard) next.modelGuard = modelGuard;
  if (prices) next.prices = prices;
  if (providerPrices) next.providerPrices = providerPrices;
  if (blockedModels) next.blockedModels = blockedModels;
  for (const key of ['syncApps', 'alerts', 'fixTurnLimits', 'helperModels', 'namedOnly', 'hideSecrets', 'modelNews', 'codexModels', 'watchModels', 'envBefore', 'appearance', 'sharing', 'appProviders', 'spending', 'lowCredit', 'routes']) if (plain[key] !== undefined) next[key] = plain[key];
  if (next.host === undefined) next.host = cfg.host;
  if (next.port === undefined) next.port = cfg.port;
  if (next.blockedModels === undefined && process.env.CHATFLOWAI_GLOBAL_BLOCKED_MODELS === undefined) {
    next.blockedModels = [...(cfg.globalBlockedModels || [])];
  }
  next.defaultMode = defaultModeName;
  next.modes = cfg.upstreams.map(modeToDisk);
  if (next.modes.length) delete next.setupPending;
  delete next.upstreams;
  delete next.upstream;
  delete next.activeUpstream;
  writeConfigFile(filePath, next);
  if (Object.keys(raw).length) undo.save(raw, next);
}

function writeConfigFile(filePath, next) {
  const dir = path.dirname(filePath);
  fs.mkdirSync(dir, { recursive: true });
  // Write a private sibling temp file then replace config.json so a crash or
  // disk error never leaves a half-written config.
  const tmpPath = path.join(dir, `.${path.basename(filePath)}.${process.pid}.tmp`);
  try {
    fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2) + '\n', { encoding: 'utf8', mode: 0o600 });
    try {
      fs.chmodSync(tmpPath, 0o600);
    } catch {}
    fs.renameSync(tmpPath, filePath);
  } catch (e) {
    try {
      if (fs.existsSync(tmpPath)) fs.unlinkSync(tmpPath);
    } catch {}
    throw e;
  }
  try {
    fs.chmodSync(filePath, 0o600);
  } catch {}
}

// ---------------------------------------------------------------------------
// Logging
// ---------------------------------------------------------------------------
const LOG_MAX_BYTES = Number(process.env.CHATFLOWAI_LOG_MAX_BYTES) || 8 * 1024 * 1024;
let logSize = 0;
const OLD_KEY_LINE = /("event":"alert","kind":"key-rejected","subject":"[^" ]* )(?!removed"|key [0-9a-f]{12}")[^"]*"/g;

function withoutKeys(text) {
  let out = text;
  for (const key of [cfg.clientKey, ...cfg.upstreams.flatMap(keysOf)]) {
    if (key?.length >= 8 && out.includes(key)) out = out.replaceAll(key, maskKey(key));
  }
  return out;
}

function cleanOldLogs() {
  for (const file of [cfg.logPath, ...Array.from({ length: OLD_LOGS }, (_, i) => `${cfg.logPath}.${i + 1}`)]) {
    try {
      const text = fs.readFileSync(file, 'utf8');
      const clean = withoutKeys(text.replace(OLD_KEY_LINE, '$1removed"'));
      if (clean === text) continue;
      fs.writeFileSync(`${file}.tmp`, clean, { mode: 0o600 });
      fs.renameSync(`${file}.tmp`, file);
    } catch {}
  }
}
cleanOldLogs();

try {
  logSize = fs.statSync(cfg.logPath).size;
} catch {}

function splitLog() {
  if (logSize < LOG_MAX_BYTES) return;
  logSize = 0;
  try {
    for (let n = OLD_LOGS - 1; n > 0; n--) if (fs.existsSync(`${cfg.logPath}.${n}`)) fs.renameSync(`${cfg.logPath}.${n}`, `${cfg.logPath}.${n + 1}`);
    fs.renameSync(cfg.logPath, `${cfg.logPath}.1`);
  } catch {}
}

function logEvent(obj) {
  if (obj.event === 'retry') scoreRetry(obj);
  try {
    splitLog();
    const line = withoutKeys(JSON.stringify({ ts: new Date().toISOString(), ...obj })) + '\n';
    fs.appendFileSync(cfg.logPath, line);
    logSize += Buffer.byteLength(line);
  } catch {
    /* logging must never take the proxy down */
  }
}

// ---------------------------------------------------------------------------
// Small utilities
// ---------------------------------------------------------------------------
const nowMs = () => Number(process.hrtime.bigint()) / 1e6;
const sleep = (ms, signal) =>
  new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    function onAbort() {
      clearTimeout(timer);
      resolve();
    }
    signal?.addEventListener('abort', onAbort, { once: true });
  });

function linkAbort(parent, child) {
  if (!parent) return () => {};
  if (parent.aborted) {
    child.abort(parent.reason);
    return () => {};
  }
  const onAbort = () => child.abort(parent.reason);
  parent.addEventListener('abort', onAbort, { once: true });
  return () => parent.removeEventListener('abort', onAbort);
}

function parseRetryAfter(value) {
  if (!value) return null;
  const v = String(value).trim();
  if (/^\d+(\.\d+)?$/.test(v)) return Math.round(Number(v) * 1000);
  const d = Date.parse(v);
  if (!Number.isNaN(d)) return Math.max(0, d - Date.now());
  return null;
}

function backoffDelay(retryNumber, retryAfterHeader, limited = false) {
  const ra = parseRetryAfter(retryAfterHeader);
  if (ra != null && ra > 0) return Math.min(ra, cfg.retryAfterMaxMs);
  const exp = Math.min(cfg.backoffMaxMs, cfg.backoffInitialMs * (limited ? 4 : 1) * 2 ** Math.max(0, retryNumber - 1));
  const jitter = 1 + (Math.random() * 2 - 1) * cfg.backoffJitter;
  return Math.max(50, Math.round(exp * jitter));
}

function isRetryableStatus(status) {
  return (status >= 500 && status !== 501 && status !== 505) || cfg.retryStatusSet.has(status);
}

/**
 * Inspect an error object / error body text and decide whether it describes a
 * transient overload condition worth retrying.
 */
function classifyError(err, fallbackText = '') {
  const code = String(err?.code ?? '').toLowerCase();
  const type = String(err?.type ?? '').toLowerCase();
  if (isOutOfCredit(0, err)) return { retryable: false, detail: code || type || 'out_of_credit' };
  if (isPermanentError(err) || PERMANENT_STREAM_CODES.has(code) || (PERMANENT_STREAM_CODES.has(type) && !cfg.retryCodes.has(code))) {
    return { retryable: false, detail: code || type };
  }
  const msg = String(err?.message ?? fallbackText ?? '').toLowerCase();
  const hay = `${code} ${type} ${msg}`;
  const hit = [...cfg.retryCodes].some((c) => hay.includes(c));
  if (hit) return { retryable: true, detail: code || type || 'transient' };
  if (/overload|rate.?limit|too many|queue.?full|temporar|try again|timed? ?out|capacity|unavailable|internal error|server error|bad gateway/.test(hay)) {
    return { retryable: true, detail: code || type || 'transient' };
  }
  if (code || type) return { retryable: false, detail: code || type };
  return { retryable: true, detail: 'unknown-error' }; // bare error event: assume transient
}

/**
 * Strict code-based check for non-2xx HTTP error bodies: only retry when the
 * gateway's error code/type is a known transient one. Free-text matching is
 * deliberately NOT used here, so a 404/400 body that happens to say
 * "try again" or "not found" can never trap the proxy in a retry loop.
 */
function isRetryableErrorCode(err) {
  const code = String(err?.code ?? '').toLowerCase();
  const type = String(err?.type ?? '').toLowerCase();
  return (!!code && cfg.retryCodes.has(code)) || (!!type && cfg.retryCodes.has(type));
}

function isPermanentError(err) {
  const code = String(err?.code ?? '').toLowerCase();
  const type = String(err?.type ?? '').toLowerCase();
  return cfg.permanentCodes.has(code) || (cfg.permanentCodes.has(type) && !cfg.retryCodes.has(code));
}

const gaveUp = new Map();
const GAVE_UP_MS = 2 * 60_000;
const TRIES_AFTER_GIVING_UP = 4;
const giveUpId = (stats) => `${stats.mode}\n${stats.upstreamModel || stats.model}`;

function noteGiveUp(stats) {
  gaveUp.set(giveUpId(stats), Date.now());
  if (gaveUp.size > 500) gaveUp.delete(gaveUp.keys().next().value);
}

function retryLimitReached(stats, delayMs) {
  if (stats.attempts >= TRIES_AFTER_GIVING_UP && Date.now() - (gaveUp.get(giveUpId(stats)) || 0) < GAVE_UP_MS) return `${stats.attempts} attempts`;
  if (cfg.maxRetryAttempts > 0 && stats.attempts >= cfg.maxRetryAttempts) return `${stats.attempts} attempts`;
  const elapsed = nowMs() - stats.t0;
  if (cfg.maxRetryDurationMs > 0 && elapsed + delayMs > cfg.maxRetryDurationMs) return `${Math.round(elapsed / 1000)}s`;
  return '';
}

function parseErrorBody(text) {
  try {
    const j = JSON.parse(text);
    const err = j?.error ?? j;
    return { error: err, code: String(err?.code ?? ''), type: String(err?.type ?? ''), message: String(err?.message ?? '') };
  } catch {
    return { error: null, code: '', type: '', message: String(text || '').slice(0, 300) };
  }
}

function summarizeErrorText(status, text) {
  const p = parseErrorBody(text);
  return `${status}${p.code ? `:${p.code}` : ''}`;
}

// ---------------------------------------------------------------------------
// Request / response header handling
// ---------------------------------------------------------------------------
const SKIP_REQUEST_HEADERS = new Set([
  'host',
  'connection',
  'keep-alive',
  'proxy-authenticate',
  'proxy-authorization',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
  'content-length',
  'accept-encoding',
  'expect',
]);

function isMessagesPath(url) {
  return /\/messages(\/count_tokens)?$/.test(String(url || '').split('?')[0]);
}

function credentialHeaders(baseUrl, token, messagesApi = false) {
  if (!token) return {};
  if (/^https:\/\/api\.anthropic\.com$/.test(urlOrigin(baseUrl))) return { 'x-api-key': token };
  return { authorization: `Bearer ${token}`, ...(messagesApi ? { 'x-api-key': token } : {}) };
}

function buildUpstreamHeaders(req, bodyLen, upstream, bridge = null) {
  const out = {};
  for (const [k, v] of Object.entries(req.headers)) {
    if (SKIP_REQUEST_HEADERS.has(k.toLowerCase())) continue;
    out[k] = Array.isArray(v) ? v.join(', ') : v;
  }
  for (const k of ['x-api-key', 'api-key', 'x-goog-api-key']) if (matchesClientKey(out[k])) delete out[k];
  const bearer = /^Bearer\s+(.+)$/i.exec(String(out.authorization || '').trim())?.[1].trim();
  if (bearer && (matchesClientKey(bearer) || /^local-(plaz|abdo)$/.test(bearer))) delete out.authorization;
  if (!/(^|\.)(openai|chatgpt)\.com$/.test(new URL(upstream?.baseUrl || 'http://x').hostname)) delete out['chatgpt-account-id'];
  if (upstream?.bearerToken) {
    // Upstream-specific key: Codex only needs a placeholder bearer token to
    // talk to this local proxy; the real credential is injected per upstream.
    for (const k of Object.keys(out)) if (/^(authorization|x-api-key|api-key|x-goog-api-key)$/i.test(k)) delete out[k];
    Object.assign(out, credentialHeaders(upstream.baseUrl, upstream.bearerToken, bridge ? bridge.to === 'messages' : isMessagesPath(req.url)));
  }
  if (bridge) {
    for (const k of Object.keys(out)) if ((bridge.to === 'messages' ? /^(openai-|x-openai-|x-codex-|chatgpt-|originator$|session_id$|x-goog-)/i : /^(anthropic-|x-goog-)/i).test(k)) delete out[k];
    if (bridge.to === 'messages') out['anthropic-version'] = '2023-06-01';
    out['content-type'] = 'application/json';
    if (bridge.from === 'gemini') out.accept = bridge.body.stream ? 'text/event-stream' : 'application/json';
  }
  if (bodyLen > 0 && !out['content-type'] && !out['Content-Type']) out['content-type'] = 'application/json';
  for (const [name, value] of Object.entries(upstream?.headers || {})) {
    for (const k of Object.keys(out)) if (k.toLowerCase() === name) delete out[k];
    out[name] = value;
  }
  return out;
}

function buildTargetUrl(reqUrl, upstream) {
  const qIdx = reqUrl.indexOf('?');
  let p = qIdx >= 0 ? reqUrl.slice(0, qIdx) : reqUrl;
  const q = qIdx >= 0 ? reqUrl.slice(qIdx) : '';
  if (/^\/v1(\/|$)/.test(p)) p = p.slice(3) || '/';
  const base = /^\/v\d/.test(p) ? upstream.baseUrl : apiBase(upstream);
  return `${base}${p.startsWith('/') ? '' : '/'}${p}${q}`;
}

/**
 * Rewrite the top-level "model" field of a JSON request body to the mode's
 * configured model. Returns {buf, model} on success, or null when the body is
 * not JSON / carries no string model (body is then forwarded unchanged).
 */
function rewriteBodyModel(bodyBuf, model) {
  let j;
  try {
    j = JSON.parse(bodyBuf.toString('utf8'));
  } catch {
    return null;
  }
  if (!j || typeof j !== 'object' || Array.isArray(j) || typeof j.model !== 'string') return null;
  if (j.model === model) return { buf: bodyBuf, model };
  j.model = model;
  return { buf: Buffer.from(JSON.stringify(j)), model };
}

const DECODERS = {
  gzip: promisify(zlib.gunzip),
  'x-gzip': promisify(zlib.gunzip),
  deflate: promisify(zlib.inflate),
  br: promisify(zlib.brotliDecompress),
  ...(zlib.zstdDecompress ? { zstd: promisify(zlib.zstdDecompress) } : {}),
};

async function decodeRequestBody(buf, encoding, maxBytes) {
  const decode = DECODERS[encoding];
  if (!decode) return null;
  try {
    return await decode(buf, { maxOutputLength: maxBytes });
  } catch (e) {
    if (e?.code === 'ERR_BUFFER_TOO_LARGE') {
      const err = new Error('request body too large');
      err.code = 'BODY_TOO_LARGE';
      throw err;
    }
    return null;
  }
}

const SSE_HEADERS_BASE = {
  'Content-Type': 'text/event-stream; charset=utf-8',
  'Cache-Control': 'no-cache, no-transform',
  Connection: 'keep-alive',
  'X-Accel-Buffering': 'no',
};

function sendJson(res, status, obj) {
  if (res.headersSent) {
    res.end();
    return;
  }
  const body = Buffer.from(JSON.stringify(obj));
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Content-Length': body.length });
  res.end(body);
}

async function readRequestBody(req, maxBytes) {
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > maxBytes) {
      const err = new Error('request body too large');
      err.code = 'BODY_TOO_LARGE';
      throw err;
    }
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}

// ---------------------------------------------------------------------------
// SSE parsing (incremental, works on decoded text)
// ---------------------------------------------------------------------------
const SSE_SEP = /\r?\n\r?\n/;

/**
 * Accumulates decoded text and yields complete raw SSE event blocks
 * (including their trailing blank line).
 */
class SseScanner {
  constructor(initial = '') {
    this.buf = initial;
    this.scanFrom = 0;
  }
  /** @returns {string[]} complete raw event blocks */
  push(text) {
    this.buf += text;
    const events = [];
    const sep = new RegExp(SSE_SEP.source, 'g');
    sep.lastIndex = this.scanFrom;
    let start = 0;
    for (let m = sep.exec(this.buf); m; m = sep.exec(this.buf)) {
      events.push(this.buf.slice(start, sep.lastIndex));
      start = sep.lastIndex;
    }
    if (start) this.buf = this.buf.slice(start);
    this.scanFrom = Math.max(0, this.buf.length - 3);
    return events;
  }
}

function parseSseEvent(raw) {
  let type = '';
  const dataLines = [];
  for (const line of raw.split(/\r?\n/)) {
    if (line.startsWith(':')) continue;
    if (line.startsWith('event:')) type = line.slice(6).trim();
    else if (line.startsWith('data:')) dataLines.push(line.slice(5).replace(/^ /, ''));
  }
  const dataText = dataLines.join('\n');
  let json = null;
  if (dataText && dataText !== '[DONE]') {
    try {
      json = JSON.parse(dataText);
    } catch {
      /* non-JSON data line */
    }
  }
  if (!type && json && typeof json.type === 'string') type = json.type;
  if (dataText.trim() === '[DONE]') type = '[DONE]';
  // Chat Completions normally uses data-only SSE. Never buffer text, tool
  // calls, reasoning, or unknown payloads waiting for a Responses event name.
  if (!type || type === 'message') {
    if (json?.error) type = 'error';
    else if (Array.isArray(json?.choices)) {
      const roleOnly = json.choices.length > 0 && json.choices.every(choice => {
        const delta = choice?.delta;
        return choice?.finish_reason == null && delta && typeof delta === 'object' &&
          Object.entries(delta).every(([key, value]) =>
            key === 'role' || value == null || (key === 'content' && value === ''));
      });
      type = roleOnly ? 'chat.role' : 'chat.completion.chunk';
    } else if (dataText) type = 'data';
    else type = '';
  }
  return { type, json, dataText };
}

/**
 * Pure prelude events carry no generated content yet. Everything else
 * (deltas, *.done, completed/incomplete/failed/error) is a commit point.
 */
function isPreludeEvent(type, json) {
  if (!type) return true; // comment / keepalive / empty
  if (
    type === 'chat.role' ||
    type === 'response.created' ||
    type === 'response.in_progress' ||
    type === 'response.queued' ||
    type === 'response.metadata' ||
    type === 'message_start' ||
    type === 'ping'
  ) {
    return true;
  }
  if (type === 'content_block_start') return !/tool_use/.test(json?.content_block?.type || '');
  if (type.startsWith('response.') && type.endsWith('.added')) return true;
  return false;
}

const TERMINAL_TYPES = new Set([
  'response.completed',
  'response.incomplete',
  'response.failed',
  'response.cancelled',
  'error',
  '[DONE]',
  'message_stop',
  'image_generation.completed',
  'image_edit.completed',
  'speech.audio.done',
  'transcript.text.done',
]);

function isTerminalEvent(type) {
  return TERMINAL_TYPES.has(type);
}

function hasFinishReason(json) {
  return [json?.choices, json?.candidates].some((all) => Array.isArray(all) && all.some((choice) => (choice?.finish_reason ?? choice?.finishReason) != null));
}

function expectsTerminalEvent(url) {
  return /\/(chat\/completions|completions|responses|messages|gemini)$/.test(String(url || '').split('?')[0]);
}

/** For terminal failure events arriving before any content, decide retry vs relay. */
function failureEventInfo(ev) {
  if (ev.type !== 'error' && ev.type !== 'response.failed') return null;
  const j = ev.json || {};
  const err = j.error && typeof j.error === 'object' ? j.error : j.response?.error || { message: j.message, code: j.code, type: j.type };
  const c = classifyError(err, ev.dataText);
  return { retryable: c.retryable, detail: c.detail || ev.type, error: err };
}

// ---------------------------------------------------------------------------
// Upstream attempt helpers
// ---------------------------------------------------------------------------
class AttemptError extends Error {
  constructor(message, { retryable = true, status = 0, text = '', code = '' } = {}) {
    super(message);
    this.retryable = retryable;
    this.status = status;
    this.text = text;
    this.code = code;
  }
}

async function drainSmall(upstreamRes, limit = 1024 * 1024) {
  try {
    const buf = await upstreamRes.arrayBuffer();
    return Buffer.from(buf.slice(0, limit)).toString('utf8').slice(0, limit);
  } catch {
    return '';
  }
}

let longRequestDispatcher;
function getLongRequestDispatcher() {
  if (longRequestDispatcher === undefined) {
    longRequestDispatcher = null;
    try {
      void globalThis.Response;
      const Agent = globalThis[Symbol.for('undici.globalDispatcher.1')]?.constructor;
      const limit = cfg.nonStreamTimeoutMs > 0 ? cfg.nonStreamTimeoutMs + 5000 : 0;
      if (Agent) longRequestDispatcher = new Agent({ headersTimeout: limit, bodyTimeout: limit });
    } catch {}
  }
  return longRequestDispatcher || undefined;
}

function makeRequestAbort(ctx) {
  const ac = new AbortController();
  const unlink = linkAbort(ctx.clientAbort.signal, ac);
  return { ac, unlink };
}

function normalizeRequestBody(bodyBuf) {
  const text = bodyBuf.toString('utf8');
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { buf: bodyBuf, fallbacks: [] };
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return { buf: bodyBuf, fallbacks: [] };
  const names = (list) => (Array.isArray(list) ? list.map((m) => (typeof m === 'string' ? m : m?.model)).filter((m) => typeof m === 'string' && m.trim()) : []);
  const fallbacks = [...names(parsed.models), ...names(parsed.fallbacks), ...names(parsed.fallback_models)];
  const repeated = (text.match(/"(?:m|\\u006d)(?:o|\\u006f)(?:d|\\u0064)(?:e|\\u0065)(?:l|\\u006c)"\s*:/gi) || []).length > 1;
  return { buf: repeated ? Buffer.from(JSON.stringify(parsed)) : bodyBuf, fallbacks };
}

function readEffort(json) {
  const value = json?.reasoning_effort ?? json?.reasoning?.effort ?? json?.output_config?.effort ?? json?.generationConfig?.thinkingConfig?.thinkingLevel?.toLowerCase?.();
  if (typeof value === 'string' && value.trim()) return value.trim().slice(0, 24);
  const budget = json?.thinking?.budget_tokens ?? json?.reasoning?.max_tokens ?? json?.generationConfig?.thinkingConfig?.thinkingBudget;
  if (Number.isFinite(budget) && budget > 0) return `${budget} tokens`;
  if (json?.thinking?.type === 'adaptive') return 'adaptive';
  return '';
}

function parseStreamFlag(method, pathname, bodyBuf) {
  if (method !== 'POST' || !bodyBuf?.length) return { isStreaming: false, model: '', isJson: false };
  try {
    const j = JSON.parse(bodyBuf.toString('utf8'));
    const isJson = !!j && typeof j === 'object' && !Array.isArray(j);
    return { isStreaming: j?.stream === true, model: isJson && typeof j.model === 'string' ? j.model : '', isJson, effort: isJson ? readEffort(j) : '' };
  } catch {
    return { isStreaming: false, model: '', isJson: false };
  }
}

function sendRetryLimitResponse(req, res, failure, message) {
  if (!failure.text) {
    sendJson(res, failure.status || 502, { error: { type: 'upstream_error', code: 'retry_limit_reached', message } });
    return;
  }
  const headers = { 'Content-Type': failure.contentType || 'application/json', 'X-ChatFlowAI-Proxy': 'chatflowai-retry-proxy' };
  if (failure.retryAfter) headers['retry-after'] = failure.retryAfter;
  try {
    const wrapped = wrapsErrors(req);
    if (wrapped) headers['Content-Type'] = 'application/json';
    res.writeHead(failure.status, headers);
    res.end(wrapped ? appErrorText(req, failure.status, failure.text) : failure.text);
  } catch {}
}

const noUsageOption = new Set();

function askForUsage(url, source, mode) {
  const plain = { source, body: source, added: false };
  if (!cfg.trackUsage || noUsageOption.has(mode.name) || !/\/chat\/completions$/.test(String(url).split('?')[0])) return plain;
  try {
    const json = JSON.parse(source.toString('utf8'));
    if (json.stream_options !== undefined) return plain;
    return { source, body: Buffer.from(JSON.stringify({ ...json, stream_options: { include_usage: true } })), added: true };
  } catch {
    return plain;
  }
}

const formatWorked = new Set();
const formatGuesses = new Map();
const noFormat = new Map();
const pageProviders = new Set();

function pickFormat(ctx, up, client) {
  if (ctx.stats.app === 'fp') return client;
  const failed = ctx.failedFormats?.get(up.baseUrl);
  return orderFor(client, { fixed: up.api, support: supportOf(up), failed })[0] || up.api || (client === 'gemini' ? 'chat' : client);
}

function rememberFormat(ctx, req, up, sent) {
  const client = formatOf(req.url);
  if (req.method !== 'POST' || !client) return;
  const used = sent.bridge?.to || client;
  formatWorked.add(`${apiBase(up)}\n${used}`);
  if (used === client) pageProviders.delete(up.baseUrl);
  if (up.api) return;
  const failed = [...(ctx.failedFormats?.get(up.baseUrl) || [])];
  if (failed.length && ctx.firstFailure?.get(up.baseUrl)?.page && !pageProviders.has(up.baseUrl)) {
    pageProviders.add(up.baseUrl);
    return;
  }
  learnRoutes(up, { [used]: true, ...Object.fromEntries(failed.map((f) => [f, false])) });
}
const droppedFields = new Map();

const turnLimits = new Map();
const sessionRounds = new Map();

const foldTarget = (limit, depth) => (depth >= 3 ? 0 : Math.floor((limit * 0.8) / 2 ** depth));

function rememberTurnLimit(ctx, up) {
  if (!ctx.foldDepth || !turnLimits.has(up.baseUrl)) return;
  turnLimits.set(up.baseUrl, Math.max(5, Math.ceil(foldTarget(turnLimits.get(up.baseUrl), ctx.foldDepth) / 0.8)));
  ctx.foldDepth = 0;
}

function shapeHistory(ctx, req, up, source) {
  const limit = turnLimits.get(up.baseUrl);
  if (cfg.fixTurnLimits === false || req.method !== 'POST' || (!limit && !sessionRounds.size) || !/\/(responses|chat\/completions|messages)$/.test(String(req.url).split('?')[0])) return { source };
  let json;
  try {
    json = JSON.parse(source.toString('utf8'));
  } catch {
    return { source };
  }
  let headers = null;
  let changed = false;
  if (limit) {
    const depth = ctx.foldDepth || 0;
    const folded = foldTurns(json, foldTarget(limit, depth));
    if (folded) {
      json = folded.json;
      ctx.stats.foldedTurns = folded.folded;
      changed = true;
    }
  }
  const session = sessionOf(json, req.headers);
  const round = sessionRounds.get(`${up.baseUrl}\n${session}`);
  if (round) {
    const renewed = renewSession(json, {}, session, round, isResponsesPath(req.url));
    json = renewed.json;
    headers = (original) => renewSession({}, original, session, round, false).headers;
    changed = true;
  }
  return changed ? { source: Buffer.from(JSON.stringify(json)), headers } : { source };
}

function adaptHistory(ctx, req, up, sent, text) {
  if (cfg.fixTurnLimits === false || req.method !== 'POST') return false;
  if (isTurnLimit(text)) {
    const known = turnLimits.has(up.baseUrl);
    ctx.foldDepth = known ? (ctx.foldDepth ?? 0) + (ctx.foldTried ? 1 : 0) : 0;
    if (ctx.foldDepth > 3) return false;
    ctx.foldTried = true;
    if (!known) turnLimits.set(up.baseUrl, reportedLimit(text));
    const before = ctx.stats.foldedTurns || 0;
    shapeHistory(ctx, req, up, ctx.route.body);
    if ((ctx.stats.foldedTurns || 0) <= before && known) {
      ctx.foldDepth++;
      shapeHistory(ctx, req, up, ctx.route.body);
    }
    if ((ctx.stats.foldedTurns || 0) <= before) return false;
    logEvent({ id: ctx.stats.id, event: 'history_folded', mode: up.name, model: ctx.stats.upstreamModel, turns: ctx.stats.foldedTurns, reason: `provider allows ${turnLimits.get(up.baseUrl)} turns` });
    return true;
  }
  if (isSessionLimit(text) && (ctx.sessionRenewals || 0) < 2) {
    let json = null;
    try {
      json = JSON.parse(ctx.route.body.toString('utf8'));
    } catch {
      return false;
    }
    const id = `${up.baseUrl}\n${sessionOf(json, req.headers)}`;
    ctx.sessionRenewals = (ctx.sessionRenewals || 0) + 1;
    const round = (sessionRounds.get(id) || 0) + 1;
    sessionRounds.delete(id);
    sessionRounds.set(id, round);
    if (sessionRounds.size > 500) sessionRounds.delete(sessionRounds.keys().next().value);
    logEvent({ id: ctx.stats.id, event: 'session_renewed', mode: up.name, model: ctx.stats.upstreamModel, reason: 'provider limits requests per session' });
    return true;
  }
  return false;
}

const unreadable = new Map();

function dropUnreadable(req, up, source) {
  const known = unreadable.get(up.baseUrl);
  if (!known || formatOf(req.url) !== 'responses') return source;
  try {
    const shorter = withoutThinking(JSON.parse(source.toString('utf8')), known);
    return shorter ? Buffer.from(JSON.stringify(shorter.json)) : source;
  } catch {
    return source;
  }
}

function forgetUnreadable(ctx, req, up, sent, failure) {
  if (failure.status !== 400 || sent.bridge || formatOf(req.url) !== 'responses' || !isUnreadableThinking(failure.text)) return false;
  let ids = [];
  try {
    ids = thinkingIds(JSON.parse(sent.body.toString('utf8')));
  } catch {}
  if (!ids.length) return false;
  const known = unreadable.get(up.baseUrl) || new Set();
  for (const id of ids) known.add(id);
  while (known.size > 20_000) known.delete(known.values().next().value);
  unreadable.set(up.baseUrl, known);
  logEvent({ id: ctx.stats.id, event: 'thinking_dropped', mode: up.name, model: ctx.stats.upstreamModel, count: ids.length, reason: 'provider cannot read thinking from another provider' });
  return true;
}

const noEffortNone = new Set();
const effortId = (ctx, up) => `${up.baseUrl}\n${ctx.stats.upstreamModel || ctx.stats.model}`;

const TOP_EFFORTS = ['max', 'xhigh', 'high'];
const refusedEfforts = new Map();
const isPersistent = (ctx, req) => req.method === 'POST' && !!(ctx.stats.app === 'codex' || req.headers['x-codex-window-id']) && ctx.stats.askedEffort === 'disabled';

function topEffort(ctx, up) {
  const refused = refusedEfforts.get(effortId(ctx, up)) || new Set();
  const known = apps.levelsOf(ctx.stats.upstreamModel || ctx.stats.model);
  const levels = TOP_EFFORTS.filter((level) => !known || known.includes(level));
  return levels.find((level) => !refused.has(level)) || levels.at(-1);
}

function raisePersistent(ctx, req, up, source) {
  if (!isPersistent(ctx, req)) return source;
  try {
    const json = JSON.parse(source.toString('utf8'));
    if (readEffort(json) !== 'disabled') return source;
    const effort = topEffort(ctx, up);
    if (json.reasoning_effort) json.reasoning_effort = effort;
    else json.reasoning.effort = effort;
    ctx.stats.effort = `${effort} (persistent)`;
    return Buffer.from(JSON.stringify(json));
  } catch {
    return source;
  }
}

function lowerPersistent(ctx, req, up, failure) {
  if (!isPersistent(ctx, req) || ![400, 422].includes(failure.status) || !/effort|reasoning/i.test(failure.text)) return false;
  const effort = topEffort(ctx, up);
  const refused = refusedEfforts.get(effortId(ctx, up)) || new Set();
  if (refused.has(effort)) return false;
  refused.add(effort);
  refusedEfforts.set(effortId(ctx, up), refused);
  const next = topEffort(ctx, up);
  if (next === effort) return false;
  logEvent({ id: ctx.stats.id, event: 'effort_lowered', mode: up.name, model: ctx.stats.upstreamModel, from: effort, to: next, reason: 'provider does not accept this effort' });
  return true;
}

function dropEffortNone(ctx, req, up, source) {
  if (req.method !== 'POST' || !noEffortNone.has(effortId(ctx, up))) return source;
  try {
    const json = JSON.parse(source.toString('utf8'));
    if (readEffort(json) !== 'none') return source;
    delete json.reasoning_effort;
    if (json.reasoning) delete json.reasoning.effort;
    if (json.output_config) delete json.output_config.effort;
    ctx.stats.effort = 'none (not supported)';
    return Buffer.from(JSON.stringify(json));
  } catch {
    return source;
  }
}

function prepareAttempt(ctx, req, up, original) {
  const shaped = shapeHistory(ctx, req, up, dropUnreadable(req, up, raisePersistent(ctx, req, up, dropEffortNone(ctx, req, up, original))));
  return { ...prepareRoute(ctx, req, up, shaped.source), source: original, headers: shaped.headers };
}

function prepareRoute(ctx, req, up, source) {
  const client = req.method === 'POST' ? formatOf(req.url) : '';
  if (!client) return { url: req.url, provider: up.baseUrl, body: source, added: false };
  const to = pickFormat(ctx, up, client);
  const native = () => {
    ctx.stats.translated = undefined;
    if (client === 'chat') return { url: req.url, provider: up.baseUrl, ...(ctx.stats.stream ? askForUsage(req.url, source, up) : { body: source, added: false }) };
    return { url: req.url, provider: up.baseUrl, source, body: client === 'responses' ? stripTaggedReasoning(source) : withoutCarried(source), added: false };
  };
  if (to === client) return native();
  let json;
  try {
    json = JSON.parse(source.toString('utf8'));
  } catch {
    return native();
  }
  const key = `${to}\n${up.baseUrl}\n${json.model}`;
  const without = droppedFields.get(key) || new Set();
  const session = to === 'responses' ? sessionOf(json, req.headers) : '';
  const made = convertRequest({ from: client, to, json, without, includeUsage: !noUsageOption.has(up.name), session: session && crypto.createHash('sha256').update(session).digest('hex').slice(0, 32) });
  ctx.stats.translated = to;
  const effort = String(ctx.stats.effort || '').replace(/ \(.*/, '');
  if (effort && ['reasoning_effort', 'effort', 'thinking', 'reasoning'].some((f) => without.has(f))) ctx.stats.effort = `${effort} (not supported)`;
  if (without.has('high_effort') && ['xhigh', 'max'].includes(effort)) ctx.stats.effort = `high (${effort} not supported)`;
  return {
    url: endpointUrl(req.url.split('?')[0], to),
    provider: up.baseUrl,
    source,
    body: Buffer.from(JSON.stringify(made.body)),
    added: client === 'chat' && !json.stream_options?.include_usage,
    bridge: { from: client, to, body: made.body, translator: made.translator, key, without },
  };
}

function withoutCarried(source) {
  if (!hasTaggedReasoning(source)) return source;
  try {
    const json = JSON.parse(source.toString('utf8'));
    return stripCarriedThinking(json) ? Buffer.from(JSON.stringify(json)) : source;
  } catch {
    return source;
  }
}

function fitsFormat(source, from, to) {
  try {
    convertRequest({ from, to, json: JSON.parse(source.toString('utf8')) });
    return true;
  } catch {
    return false;
  }
}

function worthGuessing(up, client, failure) {
  const id = `${apiBase(up)}\n${client}`;
  if (failure.status !== 403 || failure.app || failure.credit || /^\s*</.test(failure.text || '')) return false;
  if (FORMATS.some((f) => formatWorked.has(`${apiBase(up)}\n${f}`)) || Date.now() - (formatGuesses.get(id) || 0) < 10 * 60_000) return false;
  return !/(invalid|incorrect|expired|disabled|revoked|banned|suspended)[^.]{0,30}(key|token|account|user)|(key|token|account|user)[^.]{0,30}(invalid|incorrect|expired|disabled|revoked|banned|suspended)/i.test(failure.text || '');
}

function dropRefusedField(ctx, up, bridge, failure) {
  if (![400, 422].includes(failure.status)) return false;
  if (bridge.to === 'chat' && bridge.body.stream_options && !noUsageOption.has(up.name) && /stream_options|include_usage/i.test(failure.text)) {
    noUsageOption.add(up.name);
    return true;
  }
  const field = (bridge.to === 'chat' && fieldToDrop(failure.text, bridge.body, bridge.without)) || fieldRefused({ to: bridge.to, text: failure.text, body: bridge.body, without: bridge.without });
  if (!field) return false;
  const kept = [...bridge.without].filter((f) => !(field.startsWith('max_tokens=') && f.startsWith('max_tokens=')));
  droppedFields.set(bridge.key, new Set([...kept, field]));
  logEvent({ id: ctx.stats.id, event: 'translate', mode: up.name, model: ctx.stats.upstreamModel, reason: `provider does not accept ${field}, sent without it` });
  return true;
}

function adaptAttempt(ctx, req, up, sent, failure) {
  if ([400, 422].includes(failure.status) && ctx.stats.effort === 'none' && !noEffortNone.has(effortId(ctx, up)) && /effort|reasoning/i.test(failure.text)) {
    noEffortNone.add(effortId(ctx, up));
    logEvent({ id: ctx.stats.id, event: 'effort_dropped', mode: up.name, model: ctx.stats.upstreamModel, reason: 'provider does not accept thinking turned off' });
    return true;
  }
  if (lowerPersistent(ctx, req, up, failure)) return true;
  if (req.method === 'POST' && forgetUnreadable(ctx, req, up, sent, failure)) return true;
  if (failure.status >= 400 && failure.status < 500 && adaptHistory(ctx, req, up, sent, failure.text)) return true;
  const client = req.method === 'POST' ? formatOf(req.url) : '';
  if (!client || ctx.stats.app === 'fp') return false;
  if (sent.bridge && dropRefusedField(ctx, up, sent.bridge, failure)) return true;
  const base = up.baseUrl;
  ctx.failedFormats ||= new Map();
  ctx.firstFailure ||= new Map();
  const failed = ctx.failedFormats.get(base) || new Set();
  const first = ctx.firstFailure.get(base);
  const used = sent.bridge?.to || client;
  const gone = isRouteMissing(failure.status, failure.text) || isRouteOff(failure.status, failure.text);
  const dead = `${apiBase(up)}\n${client}`;
  if (gone && !first && Date.now() - (noFormat.get(dead) || 0) < 10 * 60_000) return false;
  const guess = !gone && !first && !up.api && !ctx.guessed?.has(base) && worthGuessing(up, client, failure);
  const settle = () => {
    if (gone) noFormat.set(dead, Date.now());
    if (!first) return false;
    ctx.failedFormats.delete(base);
    ctx.firstFailure.delete(base);
    (ctx.guessed ||= new Set()).add(base);
    const { guess: _, format, ...original } = first;
    Object.assign(failure, original, { settled: true });
    if (format === client) ctx.stats.translated = undefined;
    return false;
  };
  if (!gone && !guess) return first?.guess ? settle() : false;
  if (up.api) return false;
  if (first?.guess && !gone) return settle();
  const order = orderFor(client, { support: supportOf(up), failed: new Set([...failed, used]) });
  const next = guess ? order.find((f) => f !== 'messages') : order[0];
  if (!next || (next !== client && !fitsFormat(sent.source || sent.body, client, next)) || ctx.guessed?.has(base)) return settle();
  if (guess) formatGuesses.set(`${apiBase(up)}\n${client}`, Date.now());
  failed.add(used);
  ctx.failedFormats.set(base, failed);
  if (!first) ctx.firstFailure.set(base, { ...failure, guess, format: used });
  logEvent({ id: ctx.stats.id, event: 'translate', mode: up.name, model: ctx.stats.upstreamModel, reason: `provider ${guess ? 'refused' : 'has no'} ${FORMAT_NAMES[used]}, using ${FORMAT_NAMES[next]}` });
  return true;
}

const refuse = (req, res, error) => sendJson(res, 400, wrapsErrors(req) ? JSON.parse(appErrorText(req, 400, JSON.stringify({ error }))) : { error });
const wrapsErrors = (req) => ['messages', 'gemini'].includes(formatOf(req.url));

function appErrorText(req, status, text) {
  const { error, message, code, type } = parseErrorBody(text);
  if (formatOf(req.url) === 'gemini') return JSON.stringify({ error: { code: status, message: message || `The provider answered with HTTP ${status}.`, status: status === 429 ? 'RESOURCE_EXHAUSTED' : status === 401 ? 'UNAUTHENTICATED' : status === 403 ? 'PERMISSION_DENIED' : status >= 500 ? 'UNAVAILABLE' : 'INVALID_ARGUMENT' } });
  const kind = type === 'error' || !type || !/_error$/.test(type) ? (status === 429 ? 'rate_limit_error' : status === 401 ? 'authentication_error' : status === 403 ? 'permission_error' : status === 404 ? 'not_found_error' : status >= 500 ? 'api_error' : 'invalid_request_error') : type;
  return JSON.stringify({ type: 'error', error: { ...(error && typeof error === 'object' ? error : {}), type: kind, ...(code ? { code } : {}), message: message || `The provider answered with HTTP ${status}.` } });
}

function relayedError(req, sent, relay) {
  if (!wrapsErrors(req) || !(sent?.bridge || formatOf(req.url) === 'gemini')) return { text: relay.text, contentType: relay.contentType || 'application/json' };
  return { text: appErrorText(req, relay.status, relay.text), contentType: 'application/json' };
}

function sendTranslateError(stats, res, e) {
  stats.outcome = 'bad_request';
  stats.httpStatusToClient = 400;
  stats.error = e.message;
  const error = { type: 'invalid_request_error', code: 'not_supported_by_provider', message: e.message };
  if (!res.headersSent) sendJson(res, 400, { error });
  else {
    try {
      res.end(`event: error\ndata: ${JSON.stringify({ type: 'error', error })}\n\n`);
    } catch {}
  }
}

const chatMeters = new Map();

function noteChat(id, stats) {
  if (!id || !stats.usage?.input || stats.outcome !== 'ok') return;
  const messages = (chatMeters.get(id)?.messages || 0) + 1;
  chatMeters.delete(id);
  chatMeters.set(id, { at: new Date().toISOString(), app: stats.app || '', mode: stats.mode, model: stats.upstreamModel, tokens: stats.usage.input + stats.usage.output, messages });
  if (chatMeters.size > 60) chatMeters.delete(chatMeters.keys().next().value);
}

function contextSizeOf(mode, model) {
  const entry = mode && freshLists.get(listId(mode))?.list.find((m) => m?.id === model);
  const size = [entry?.context_length, entry?.context_window, entry?.max_context_length, entry?.max_context_window_tokens, entry?.max_input_tokens, entry?.top_provider?.context_length].map(Number).find((n) => n >= 1000 && n <= 20_000_000);
  return size || null;
}

function chatOf(req, body) {
  try {
    const json = JSON.parse(body.toString('utf8'));
    const session = sessionOf(json, req.headers);
    if (session) return session;
    const first = (Array.isArray(json.input) ? json.input : json.messages || []).find((m) => m?.role === 'user');
    return first ? crypto.createHash('sha256').update(JSON.stringify([json.model, first.content])).digest('hex') : '';
  } catch {
    return '';
  }
}

function accountStatus(err) {
  return /auth|api_key|permission|deactivated/i.test(`${err?.code ?? ''} ${err?.type ?? ''}`) ? 401 : 402;
}

function hiddenFailure(reply) {
  const raw = reply?.error;
  if (!raw || (typeof raw !== 'object' && typeof raw !== 'string') || ['choices', 'output', 'content', 'data'].some((k) => reply[k] != null)) return null;
  const err = typeof raw === 'string' ? { message: raw } : raw;
  const given = Number(err.code) || Number(err.status);
  const guess = classifyError(err);
  const status = given >= 400 && given < 600 ? given
    : isAccountFailure(0, err) ? accountStatus(err)
    : !guess.retryable || guess.detail === 'unknown-error' ? 400
    : /rate.?limit|too.?many/i.test(`${guess.detail} ${err.message ?? ''}`) ? 429 : 503;
  return { status, text: JSON.stringify({ error: err }), contentType: 'application/json' };
}

async function planAfter(route, failure, final) {
  if (!final) return route.next({ ...failure, retryable: false });
  const plan = await route.next({ ...failure, retryable: true, swap: true });
  return plan.action === 'now' ? plan : { action: 'relay' };
}

function webPageFailure(up) {
  const message = `${up.name} answered with a web page instead of an API reply. Check its base URL in Plaz Proxy; it usually ends in /v1.`;
  return { status: 502, final: true, contentType: 'application/json', text: JSON.stringify({ error: { type: 'upstream_error', code: 'web_page', message } }) };
}

const isWebPage = (res) => /text\/html/i.test(res.headers.get('content-type') || '');

// ---------------------------------------------------------------------------
// Streaming proxy (SSE)
// ---------------------------------------------------------------------------
const CUT_OFF = new Set([520, 521, 522, 523, 524, 525, 526, 530]);

function restoredBody(buf) {
  try {
    return Buffer.from(JSON.stringify(secrets.restoreValue(JSON.parse(buf.toString('utf8')))));
  } catch {
    return buf;
  }
}

function endStream(ctx, res) {
  const rest = ctx.restorer?.end();
  if (rest) res.write(rest);
  res.end();
}

async function relayStreaming(ctx, req, res) {
  const { stats, clientAbort, route } = ctx;
  let up = route.mode;
  let withUsage = null;
  let clientHeadSent = false;
  let committed = false;
  let finished = false;
  let lastFailure = 'starting';
  let heartbeatTimer = null;
  let graceTimer = null;
  let attempt = 0;
  let terminalSeen = false;
  let terminalType = '';
  let bytesToClient = 0;
  let streamError = null;
  let swap = null;
  let swapRetries = 0;
  let attemptUsage = null;
  let bridgeModel = null;
  const wantedModel = stats.upstreamModel;

  function inspectModel(json) {
    const usage = readUsage(json);
    if (usage) attemptUsage = mergeUsage(attemptUsage, usage);
    return inspectNames(bridgeModel ? [bridgeModel(), ...servedNamesOf(json).slice(1)] : servedNamesOf(json));
  }

  function inspectNames(names) {
    for (const served of names) {
      if (!served || served === stats.servedModel) continue;
      stats.servedModel = served;
      swap = checkServedModel(up, wantedModel, served);
      if (swap) return true;
    }
    return false;
  }

  function endWithSwap() {
    const error = recordModelSwap(stats, up, swap);
    if (clientHeadSent || res.headersSent) {
      stats.httpStatusToClient = 200;
      endWithSseError(error);
    } else {
      stats.httpStatusToClient = 422;
      sendJson(res, 422, { error });
    }
    finished = true;
    cleanup();
  }

  const method = req.method || 'POST';

  function clientGone() {
    return clientAbort.signal.aborted || res.destroyed;
  }

  function writeClient(s) {
    if (finished || clientGone()) return;
    if (ctx.restorer) s = ctx.restorer.push(s);
    if (formatOf(req.url) === 'gemini') s = s.replace(/^:[^\n]*\n\n/gm, '\n').replace(/^data: (\{"error":.*\})\n\n/gm, '$1\n');
    bytesToClient += Buffer.byteLength(s);
    try {
      res.write(s);
    } catch {
      /* handled by close event */
    }
  }

  function startHeartbeat() {
    if (heartbeatTimer) return;
    heartbeatTimer = setInterval(() => {
      if (finished || committed || clientGone()) return;
      const elapsed = ((nowMs() - stats.t0) / 1000).toFixed(1);
      writeClient(`: chatflowai-proxy waiting for upstream (attempt ${attempt}, elapsed ${elapsed}s)\n\n`);
    }, cfg.heartbeatIntervalMs);
    heartbeatTimer.unref?.();
  }

  function stopHeartbeat() {
    if (heartbeatTimer) {
      clearInterval(heartbeatTimer);
      heartbeatTimer = null;
    }
  }

  function openSseHeaders(upstreamRes) {
    if (clientHeadSent || res.headersSent) {
      clientHeadSent = true;
      return;
    }
    const headers = { ...SSE_HEADERS_BASE, 'X-ChatFlowAI-Proxy': 'chatflowai-retry-proxy' };
    const turnState = upstreamRes?.headers?.get('x-codex-turn-state');
    if (turnState) headers['x-codex-turn-state'] = turnState;
    try {
      res.writeHead(200, headers);
      res.flushHeaders?.();
      res.socket?.setNoDelay?.(true);
    } catch {
      /* client gone */
    }
    clientHeadSent = true;
    stats.tHeaders = nowMs() - stats.t0;
  }

  function enterEarlySse(reason) {
    if (clientHeadSent || committed) return;
    lastFailure = reason || lastFailure;
    openSseHeaders(null);
    writeClient(`: chatflowai-proxy queued: upstream is busy, retrying automatically (attempt ${attempt})\n\n`);
    startHeartbeat();
  }

  function waitForDrain() {
    if (!res.writableNeedDrain || clientGone()) return Promise.resolve();
    return new Promise((resolve) => {
      const done = () => {
        res.off('drain', done);
        res.off('close', done);
        resolve();
      };
      res.on('drain', done);
      res.on('close', done);
    });
  }

  function endWithSseError(error) {
    if (formatOf(req.url) === 'gemini') writeClient(`data: ${JSON.stringify({ error: { code: error.status || 502, message: error.message, status: 'UNAVAILABLE' } })}\n\n`);
    else writeClient(`event: error\ndata: ${JSON.stringify({ type: 'error', error: { type: 'upstream_error', ...error } })}\n\n`);
    try {
      endStream(ctx, res);
    } catch {}
  }

  async function waitForRetry(failure = {}, plan = null) {
    plan ||= await route.next({ retryable: true, ...failure });
    const delay = plan.action === 'now' ? 0 : backoffDelay(stats.retries + 1, failure.retryAfter, failure.status === 429);
    if (delay && failure.status === 429 && !failure.account) traffic.busy(ctx.gate, delay);
    const limit = retryLimitReached(stats, delay);
    if (!limit && plan.action !== 'relay') {
      enterEarlySse(lastFailure);
      if (delay) await sleep(delay, clientAbort.signal);
      stats.retries++;
      return true;
    }
    if (plan.error) failure = plan.error;
    const message = limit ? `Gave up after ${limit}. Last error: ${lastFailure}` : `No provider could answer. Last error: ${lastFailure}`;
    logEvent({ id: stats.id, event: 'retry_limit', mode: up.name, attempts: stats.attempts, reason: message.slice(0, 240) });
    stats.outcome = 'retry_limit_reached';
    if (limit) noteGiveUp(stats);
    stats.error = message.slice(0, 240);
    if (clientHeadSent || res.headersSent) {
      stats.httpStatusToClient = 200;
      endWithSseError({ code: 'retry_limit_reached', message, status: failure.status || 502 });
    } else {
      stats.httpStatusToClient = failure.status || 502;
      sendRetryLimitResponse(req, res, failure, message);
    }
    finished = true;
    cleanup();
    return false;
  }

  async function refused({ status, text, contentType, retryAfter = null, final = false }) {
    const parsed = parseErrorBody(text);
    const code = parsed.code || parsed.type || '';
    const app = refusesApp(status, parsed.error);
    const account = app || isAccountFailure(status, parsed.error);
    const failure = { status, text, code: parsed.code, account, app, credit: account && isOutOfCredit(status, parsed.error), retryAfter, contentType };
    if (adaptAttempt(ctx, req, up, withUsage, failure)) {
      withUsage = null;
      return true;
    }
    if (failure.settled) ({ status, text } = failure);
    stats.statuses.push(summarizeErrorText(status, text));

    if (!final && !failure.settled && !failure.credit && !isPermanentError(parsed.error) && (isRetryableStatus(status) || isRetryableErrorCode(parsed.error))) {
      lastFailure = summarizeErrorText(status, text) + (parsed.message ? ` "${parsed.message.slice(0, 80)}"` : '');
      logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, status, code, reason: parsed.message.slice(0, 120), ms: Math.round(nowMs() - stats.tAttempt) });
      if (!(await waitForRetry(failure))) return false;
      return true;
    }

    if (status === 400 && withUsage.added && /stream_options|include_usage/i.test(text)) {
      noUsageOption.add(up.name);
      withUsage = null;
      return true;
    }
    const plan = await planAfter(route, failure, final);
    if (plan.action !== 'relay') {
      lastFailure = summarizeErrorText(status, text);
      logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: wantedModel || stats.model, status, code, reason: parsed.message.slice(0, 120), ms: Math.round(nowMs() - stats.tAttempt) });
      if (!(await waitForRetry(failure, plan))) return false;
      return true;
    }
    const relay = plan.error || failure;
    const said = relayedError(req, withUsage, relay);
    stats.appRefused = relay.app || undefined;
    const relayed = parseErrorBody(relay.text);
    stats.appOnly = isAppRefused(relayed.error);
    stats.error = relayed.message.slice(0, 240) || undefined;
    if (!clientHeadSent && !res.headersSent) {
      const outHeaders = { 'Content-Type': said.contentType };
      if (relay.retryAfter) outHeaders['retry-after'] = relay.retryAfter;
      try {
        res.writeHead(relay.status, outHeaders);
        res.end(said.text);
      } catch {}
    } else {
      endWithSseError({
        code: relayed.code || relayed.type || `http_${relay.status}`,
        message: relayed.message || `upstream returned HTTP ${relay.status}`,
        status: relay.status,
      });
    }
    stats.outcome = status >= 400 ? 'upstream_error_relayed' : 'unexpected_status';
    stats.httpStatusToClient = relay.status;
    finished = true;
    cleanup();
    return false;
  }

  // If upstream is slow to answer the very first attempt, still open the
  // client SSE stream early so Codex cannot hit a first-byte timeout.
  if (cfg.earlyHeadersGraceMs > 0) {
    graceTimer = setTimeout(() => {
      graceTimer = null;
      if (!committed && !clientHeadSent && !finished) enterEarlySse('awaiting upstream response');
    }, cfg.earlyHeadersGraceMs);
    graceTimer.unref?.();
  }

  function cleanup() {
    stopHeartbeat();
    if (graceTimer) {
      clearTimeout(graceTimer);
      graceTimer = null;
    }
  }

  // Make sure cleanup happens if the client goes away.
  const onClose = () => {
    if (!res.writableEnded) {
      finished = true;
      cleanup();
    }
  };
  res.on('close', onClose);

  try {
    while (!clientGone()) {
      attempt++;
      stats.attempts = attempt;
      up = route.mode;
      stats.mode = up.name;
      stats.upstream = up.name;
      attemptUsage = null;
      if (withUsage?.source !== route.body || withUsage.provider !== up.baseUrl) withUsage = prepareAttempt(ctx, req, up, route.body);
      const sentBody = withUsage.body;
      const address = traffic.addressFor(up);
      const target = buildTargetUrl(withUsage.url, { ...up, baseUrl: address });
      const credentials = route.credentials();
      const gate = ctx.gate = keyId(up, credentials.bearerToken || '');
      if (await traffic.turn(gate, clientAbort.signal) > 1000) stats.paced = true;
      if (clientGone()) break;
      let upstreamHeaders = buildUpstreamHeaders(req, sentBody.length, credentials, withUsage.bridge);
      if (withUsage.headers) upstreamHeaders = withUsage.headers(upstreamHeaders);
      if (route.onBackup) delete upstreamHeaders['x-codex-turn-state'];
      const tAttempt = nowMs();
      stats.tAttempt = tAttempt;
      if (stats.tried.at(-1) !== up.name) stats.tried.push(up.name);
      const { ac, unlink } = makeRequestAbort(ctx);
      const headerTimer = setTimeout(() => {
        ac.abort(new Error(`header timeout after ${cfg.headerTimeoutMs}ms`));
      }, cfg.headerTimeoutMs);
      headerTimer.unref?.();

      let upstreamRes;
      try {
        upstreamRes = await fetch(target, {
          method,
          headers: upstreamHeaders,
          body: sentBody.length ? sentBody : undefined,
          signal: ac.signal,
          redirect: 'manual',
        });
      } catch (e) {
        clearTimeout(headerTimer);
        unlink();
        if (clientGone()) break;
        const code = e?.cause?.code || e?.code || e?.name || 'fetch_error';
        const msg = e?.cause?.message || e?.message || String(e);
        lastFailure = `network error ${code}`;
        stats.statuses.push(`ERR:${code}`);
        traffic.free(gate);
        if (traffic.addressFailed(up, address)) continue;
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, reason: lastFailure, detail: msg.slice(0, 160), ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry())) return;
        continue;
      }
      clearTimeout(headerTimer);

      const status = upstreamRes.status;
      if (upstreamRes.status !== 429) traffic.free(gate);
      if (CUT_OFF.has(status) && traffic.addressFailed(up, address)) {
        stats.statuses.push(String(status));
        await upstreamRes.body?.cancel().catch(() => {});
        unlink();
        continue;
      }
      if (!CUT_OFF.has(status)) traffic.addressWorked(address);
      if (stats.headerMs == null) stats.headerMs = nowMs() - stats.t0;
      stats.upstreamId = PROVIDER_ID_HEADERS.map((h) => upstreamRes.headers.get(h)).find(Boolean)?.slice(0, 120);
      stats.lastAttemptHeaderMs = nowMs() - tAttempt;

      if (status < 200 || status >= 300) {
        const text = await drainSmall(upstreamRes);
        unlink();
        if (clientGone()) break;
        if (!(await refused({ status, text, contentType: upstreamRes.headers.get('content-type'), retryAfter: upstreamRes.headers.get('retry-after') }))) return;
        continue;
      }

      // ---- 2xx upstream response ----------------------------------------
      const contentType = upstreamRes.headers.get('content-type') || '';
      if (isWebPage(upstreamRes) && adaptAttempt(ctx, req, up, withUsage, { status: 404, text: '', page: true })) {
        await upstreamRes.body?.cancel().catch(() => {});
        unlink();
        withUsage = null;
        continue;
      }
      const translator = withUsage.bridge?.translator() || null;
      bridgeModel = translator?.model || null;
      const isSse = /text\/event-stream/i.test(contentType) && !!upstreamRes.body;
      if (!isSse && !translator) {
        // Upstream answered 2xx but not SSE (unexpected for stream:true).
        let body;
        try {
          body = Buffer.from(await upstreamRes.arrayBuffer());
        } catch (e) {
          unlink();
          if (clientGone()) break;
          lastFailure = `body read error ${e?.cause?.code || e?.code || e?.name || 'error'}`;
          stats.statuses.push('ERR:body_read');
          logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, reason: lastFailure, ms: Math.round(nowMs() - tAttempt) });
          if (!(await waitForRetry())) return;
          continue;
        }
        unlink();
        let reply = null;
        try {
          reply = JSON.parse(body.toString('utf8'));
        } catch {}
        const problem = isWebPage(upstreamRes) ? webPageFailure(up) : hiddenFailure(reply);
        if (problem) {
          if (!(await refused(problem))) return;
          continue;
        }
        if (inspectModel(reply)) {
          endWithSwap();
          return;
        }
        stats.usage = attemptUsage;
        route.succeeded();
        rememberTurnLimit(ctx, up);
        if (!clientHeadSent) {
          try {
            res.writeHead(status, {
              'Content-Type': contentType || 'application/json',
              'X-ChatFlowAI-Proxy': 'chatflowai-retry-proxy',
            });
            res.end(ctx.restorer ? restoredBody(body) : body);
          } catch {}
          stats.outcome = 'non_stream_passthrough';
          stats.httpStatusToClient = status;
          stats.bytesToClient = body.length;
        } else {
          const events = replayAsStream(req.url, reply);
          stats.httpStatusToClient = 200;
          if (events) {
            stats.tFirstContent = nowMs() - stats.t0;
            writeClient(events);
            stats.bytesToClient = bytesToClient;
            stats.outcome = 'ok';
            try {
              endStream(ctx, res);
            } catch {}
          } else {
            endWithSseError({ code: 'non_stream_response', message: `upstream returned non-SSE response (${contentType || 'no content-type'})` });
            stats.outcome = 'upstream_failed_event';
          }
        }
        finished = true;
        cleanup();
        return;
      }

      // Read the SSE stream. Until commit, buffer decoded text in `preBuf`
      // and scan events; after commit, relay everything live.
      let reader;
      const settled = () => settledReader(upstreamRes.body.getReader(), { afterFinish: cfg.finishGraceMs, limit: () => (committed ? cfg.answerStallMs : 0) });
      if (!translator) reader = formatOf(req.url) === 'chat' ? translatedReader(settled(), chatTidier()) : settled();
      else if (isSse) reader = translatedReader(settled(), translator);
      else {
        const text = await upstreamRes.text().catch(() => '');
        let reply = null;
        try {
          reply = JSON.parse(text);
        } catch {}
        const problem = isWebPage(upstreamRes) ? webPageFailure(up) : hiddenFailure(reply);
        if (problem) {
          unlink();
          if (clientGone()) break;
          if (!(await refused(problem))) return;
          continue;
        }
        reader = textReader(translator.reply(reply).events);
      }
      inspectNames(headerNamesOf(upstreamRes.headers));
      const decoder = new TextDecoder('utf-8');
      let preBuf = '';
      let scanPos = 0;
      let tailScanner = null;
      let retryThisAttempt = null; // {reason, retryAfter?}
      let stallTimer = null;

      const armStall = () => {
        if (stallTimer) clearTimeout(stallTimer);
        if (committed) return;
        stallTimer = setTimeout(() => {
          try {
            ac.abort(new Error('pre-commit stall timeout'));
          } catch {}
        }, cfg.precommitStallTimeoutMs);
        stallTimer.unref?.();
      };
      armStall();

      const noteEvent = (evRaw) => {
        const ev = parseSseEvent(evRaw);
        if (inspectModel(ev.json)) return false;
        if (withUsage.added && Array.isArray(ev.json?.choices) && !ev.json.choices.length && ev.json.usage) return 'skip';
        if (isTerminalEvent(ev.type)) {
          terminalSeen = true;
          if (terminalType !== 'error' && terminalType !== 'response.failed') terminalType = ev.type;
        } else if (!terminalSeen && hasFinishReason(ev.json)) {
          terminalSeen = true;
          terminalType = 'finish_reason';
        }
        return true;
      };
      const acceptEvents = (events) => {
        const kept = [];
        for (const evRaw of events) {
          const verdict = noteEvent(evRaw);
          if (!verdict) break;
          if (verdict !== 'skip') kept.push(evRaw);
        }
        return kept.join('');
      };

      const commit = (commitEventStart, commitEventType) => {
        if (committed) return;
        committed = true;
        stats.tFirstContent = nowMs() - stats.t0;
        stats.commitEvent = commitEventType;
        stats.statuses.push(String(status));
        stopHeartbeat();
        if (stallTimer) {
          clearTimeout(stallTimer);
          stallTimer = null;
        }
        openSseHeaders(upstreamRes);
        // Seed the tail scanner with everything from the commit event onward
        // so terminal events inside the same chunk are still detected.
        tailScanner = new SseScanner(preBuf.slice(commitEventStart));
        writeClient(preBuf.slice(0, commitEventStart) + acceptEvents(tailScanner.push('')));
        preBuf = '';
        scanPos = 0;
      };

      try {
        while (!swap) {
          const { value, done } = await reader.read();
          if (done) break;
          const text = decoder.decode(value, { stream: true });
          if (!text) continue;

          if (committed) {
            const readyEvents = tailScanner.push(text);
            if (readyEvents.length) {
              writeClient(acceptEvents(readyEvents));
              if (swap) break;
              await waitForDrain();
            }
            continue;
          }

          // pre-commit
          armStall();
          preBuf += text;
          for (;;) {
            SSE_SEP.lastIndex = 0;
            const m = SSE_SEP.exec(preBuf.slice(scanPos));
            if (!m) break;
            const evStart = scanPos;
            const evEnd = scanPos + m.index + m[0].length;
            const evRaw = preBuf.slice(evStart, evEnd);
            scanPos = evEnd;
            const ev = parseSseEvent(evRaw);
            if (inspectModel(ev.json)) break;

            if ((ev.type === 'error' || ev.type === 'response.failed') && adaptHistory(ctx, req, up, withUsage, ev.dataText)) {
              retryThisAttempt = { resend: true };
              break;
            }
            if (ev.type === 'error' || ev.type === 'response.failed') {
              const info = failureEventInfo(ev);
              const reason = `sse ${ev.type} ${info.detail}`;
              if (info.retryable) {
                const crowded = /rate.?limit|too.?many/i.test(info.detail);
                retryThisAttempt = { reason, code: info.detail, failure: crowded ? { status: 429, code: info.detail, text: JSON.stringify({ error: info.error }), contentType: 'application/json' } : {} };
                break;
              }
              const app = refusesApp(0, info.error);
              const account = app || isAccountFailure(0, info.error);
              if (account || route.onBackup) {
                const failure = { status: app ? 403 : account ? accountStatus(info.error) : 400, account, app, credit: account && isOutOfCredit(0, info.error), code: info.detail, text: JSON.stringify({ error: info.error }), contentType: 'application/json' };
                const plan = await route.next({ ...failure, retryable: false });
                if (plan.action !== 'relay') {
                  retryThisAttempt = { reason, code: info.detail, failure, plan };
                  break;
                }
              }
            }
            if (!isPreludeEvent(ev.type, ev.json)) {
              if ((swap = checkProof(up, wantedModel, upstreamRes.headers, stats))) break;
              commit(evStart, ev.type);
              break;
            }
          }
          if (retryThisAttempt || swap) break;
          if (committed) await waitForDrain();
        }
      } catch (e) {
        if (!committed) {
          if (clientGone()) {
            retryThisAttempt = null;
          } else {
            const code = e?.cause?.code || e?.code || e?.name || 'stream_error';
            retryThisAttempt = { reason: `stream error pre-commit ${code}`, detail: String(e?.message || e).slice(0, 160) };
          }
        } else {
          // Committed stream broke mid-way: cannot retry without duplicating
          // content, so end the client stream and record it.
          streamError = e;
        }
      } finally {
        if (stallTimer) clearTimeout(stallTimer);
      }

      if (swap) {
        await reader.cancel().catch(() => {});
        ac.abort();
        unlink();
        if (clientGone()) break;
        stats.statuses.push(`${status}:model_swapped`);
        const caught = swap;
        let plan = null;
        if (!committed && swapRetries >= cfg.maxModelSwapRetries) plan = await route.next({ retryable: true, swap: true });
        if (committed || (plan && plan.action !== 'now')) {
          swap = caught;
          endWithSwap();
          return;
        }
        swapRetries = plan ? 0 : swapRetries + 1;
        plan ||= { action: 'wait' };
        lastFailure = swapReason(swap, wantedModel);
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: wantedModel || stats.model, status, code: 'model_swapped', reason: lastFailure, ms: Math.round(nowMs() - tAttempt) });
        swap = null;
        stats.servedModel = undefined;
        if (!(await waitForRetry({}, plan))) return;
        continue;
      }

      if (retryThisAttempt) {
        try {
          await reader.cancel();
        } catch {}
        try {
          ac.abort();
        } catch {}
        unlink();
        if (clientGone()) break;
        if (retryThisAttempt.resend) {
          withUsage = null;
          continue;
        }
        // If upstream sent only prelude events and the stream ended (done)
        // or stalled/failed, nothing was shown to Codex: retry cleanly.
        lastFailure = retryThisAttempt.reason;
        stats.statuses.push(`${status}:${retryThisAttempt.code || 'retry'}`);
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, status: retryThisAttempt.failure?.status || status, reason: lastFailure, detail: retryThisAttempt.detail, ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry(retryThisAttempt.failure, retryThisAttempt.plan))) return;
        continue;
      }

      unlink();

      if (!committed) {
        // Upstream closed the SSE stream without ever sending a non-prelude
        // event (only response.created / response.in_progress etc., or nothing).
        try {
          await reader.cancel();
        } catch {}
        if (clientGone()) break;
        lastFailure = 'premature EOF before any content';
        stats.statuses.push(`${status}:empty_stream`);
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, status, reason: lastFailure, ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry())) return;
        continue;
      }

      const leftover = tailScanner.buf;
      if (leftover.trim() && !clientGone()) {
        const ev = parseSseEvent(leftover);
        if (ev.json || ev.type === '[DONE]') {
          if (noteEvent(leftover) === true) writeClient(`${leftover.replace(/[\r\n]+$/, '')}\n\n`);
        }
      }

      if (swap && !clientGone()) {
        endWithSwap();
        return;
      }

      if (clientGone() && !terminalSeen) {
        stats.bytesToClient = bytesToClient;
        stats.usage = attemptUsage;
        break;
      }

      stats.usage = attemptUsage;
      if (terminalSeen && terminalType !== 'error' && terminalType !== 'response.failed') {
        route.succeeded();
        rememberTurnLimit(ctx, up);
        rememberFormat(ctx, req, up, withUsage);
      }

      // Committed stream reached EOF.
      if (terminalSeen) {
        stats.outcome = terminalType === 'response.failed' || terminalType === 'error' ? 'upstream_failed_event' : 'ok';
        stats.terminal = terminalType;
      } else {
        stats.outcome = streamError ? 'mid_stream_drop' : 'mid_stream_drop_no_terminal';
        if (streamError) stats.error = String(streamError?.message || streamError).slice(0, 200);
        if (streamError || expectsTerminalEvent(req.url)) {
          endWithSseError({
            code: 'upstream_stream_interrupted',
            message: 'The provider connection dropped before the response finished. The output above is incomplete.',
            status: 502,
          });
        }
      }
      stats.httpStatusToClient = 200;
      stats.bytesToClient = bytesToClient;
      try {
        endStream(ctx, res);
      } catch {}
      finished = true;
      cleanup();
      return;
    }
    // client gone
    stats.outcome = stats.outcome || 'client_disconnected';
  } catch (e) {
    if (e instanceof TranslateError) {
      sendTranslateError(stats, res, e);
      return;
    }
    stats.outcome = 'proxy_error';
    stats.error = String(e?.stack || e).slice(0, 500);
    if (!res.headersSent && !res.destroyed) {
      sendJson(res, 502, { error: { message: 'chatflowai proxy error', type: 'proxy_error' } });
    } else {
      try {
        endStream(ctx, res);
      } catch {}
    }
  } finally {
    finished = true;
    cleanup();
    res.off('close', onClose);
  }
}

// ---------------------------------------------------------------------------
// Buffered proxy (non-streaming requests, /models, etc.)
// ---------------------------------------------------------------------------
async function relayBuffered(ctx, req, res) {
  const { stats, clientAbort, route } = ctx;
  let up = route.mode;
  const method = req.method || 'GET';
  let lastErrorText = '';
  const resendable = method === 'GET' || method === 'HEAD';
  const headerTimeoutMs = resendable ? cfg.headerTimeoutMs : cfg.nonStreamTimeoutMs;
  const dispatcher = resendable ? undefined : getLongRequestDispatcher();

  async function waitForRetry(failure = {}, plan = null) {
    plan ||= await route.next({ retryable: true, ...failure });
    const delay = plan.action === 'now' ? 0 : backoffDelay(stats.retries + 1, failure.retryAfter, failure.status === 429);
    if (delay && failure.status === 429 && !failure.account) traffic.busy(ctx.gate, delay);
    const limit = retryLimitReached(stats, delay);
    if (!limit && plan.action !== 'relay') {
      if (delay) await sleep(delay, clientAbort.signal);
      stats.retries++;
      return true;
    }
    if (plan.error) failure = plan.error;
    const message = limit ? `Gave up after ${limit}. Last error: ${lastErrorText}` : `No provider could answer. Last error: ${lastErrorText}`;
    logEvent({ id: stats.id, event: 'retry_limit', mode: up.name, attempts: stats.attempts, reason: message.slice(0, 240) });
    stats.outcome = 'retry_limit_reached';
    if (limit) noteGiveUp(stats);
    stats.error = message.slice(0, 240);
    stats.httpStatusToClient = failure.status || 502;
    sendRetryLimitResponse(req, res, failure, message);
    return false;
  }

  function sendTimeout(startedAt) {
    const seconds = Math.round((nowMs() - startedAt) / 1000);
    const message = `The provider did not finish within ${seconds}s. The request was not sent again, to avoid paying twice. Use streaming, or raise nonStreamTimeoutMs in config.json.`;
    stats.outcome = 'upstream_timeout';
    stats.error = message;
    stats.httpStatusToClient = 504;
    stats.statuses.push('ERR:timeout');
    sendJson(res, 504, { error: { type: 'upstream_error', code: 'upstream_timeout', message } });
  }

  const isUndiciTimeout = (e) => /^UND_ERR_(HEADERS|BODY)_TIMEOUT$/.test(e?.cause?.code || e?.code || '');

  try {
    while (!clientAbort.signal.aborted) {
      stats.attempts++;
      up = route.mode;
      stats.mode = up.name;
      stats.upstream = up.name;
      const sent = prepareAttempt(ctx, req, up, route.body);
      const bodyBuf = sent.body;
      const address = traffic.addressFor(up);
      const target = buildTargetUrl(sent.url, { ...up, baseUrl: address });
      const credentials = route.credentials();
      const gate = ctx.gate = keyId(up, credentials.bearerToken || '');
      if (method === 'POST' && await traffic.turn(gate, clientAbort.signal) > 1000) stats.paced = true;
      if (clientAbort.signal.aborted) break;
      let upstreamHeaders = buildUpstreamHeaders(req, bodyBuf.length, credentials, sent.bridge);
      if (sent.headers) upstreamHeaders = sent.headers(upstreamHeaders);
      if (route.onBackup) delete upstreamHeaders['x-codex-turn-state'];
      const attempt = stats.attempts;
      const tAttempt = nowMs();
      stats.tAttempt = tAttempt;
      if (stats.tried.at(-1) !== up.name) stats.tried.push(up.name);
      const { ac, unlink } = makeRequestAbort(ctx);
      let timedOut = false;
      const headerTimer = headerTimeoutMs > 0
        ? setTimeout(() => {
            timedOut = true;
            ac.abort(new Error(`header timeout after ${headerTimeoutMs}ms`));
          }, headerTimeoutMs)
        : null;
      headerTimer?.unref?.();

      let upstreamRes;
      try {
        upstreamRes = await fetch(target, {
          method,
          headers: upstreamHeaders,
          body: bodyBuf.length ? bodyBuf : undefined,
          signal: ac.signal,
          redirect: 'manual',
          dispatcher,
        });
      } catch (e) {
        clearTimeout(headerTimer);
        unlink();
        if (clientAbort.signal.aborted) break;
        if (!resendable && (timedOut || isUndiciTimeout(e))) {
          sendTimeout(tAttempt);
          return;
        }
        const code = e?.cause?.code || e?.code || e?.name || 'fetch_error';
        lastErrorText = `network error ${code}`;
        stats.statuses.push(`ERR:${code}`);
        traffic.free(gate);
        if (/^(ECONNREFUSED|ENOTFOUND|EAI_AGAIN|EHOSTUNREACH|ENETUNREACH|UND_ERR_CONNECT_TIMEOUT|CERT_\w+|ERR_TLS\w+)$/.test(code) && traffic.addressFailed(up, address)) continue;
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, reason: lastErrorText, ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry())) return;
        continue;
      }
      clearTimeout(headerTimer);
      if (upstreamRes.status !== 429) traffic.free(gate);
      if (stats.headerMs == null) stats.headerMs = nowMs() - stats.t0;
      stats.upstreamId = PROVIDER_ID_HEADERS.map((h) => upstreamRes.headers.get(h)).find(Boolean)?.slice(0, 120);
      stats.lastAttemptHeaderMs = nowMs() - tAttempt;

      let problem = null;
      let collected = null;
      let servedBy = '';
      if (upstreamRes.status >= 200 && upstreamRes.status < 300) {
        let buf;
        try {
          buf = Buffer.from(await upstreamRes.arrayBuffer());
        } catch (e) {
          unlink();
          if (clientAbort.signal.aborted) break;
          if (!resendable && isUndiciTimeout(e)) {
            sendTimeout(tAttempt);
            return;
          }
          lastErrorText = `body read error ${e?.code || e?.name || 'error'}`;
          stats.statuses.push('ERR:body_read');
          logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, reason: lastErrorText, ms: Math.round(nowMs() - tAttempt) });
          if (!(await waitForRetry())) return;
          continue;
        }
        unlink();
        if (isWebPage(upstreamRes) && adaptAttempt(ctx, req, up, sent, { status: 404, text: '', page: true })) continue;
        if (sent.bridge && /text\/event-stream/i.test(upstreamRes.headers.get('content-type') || '')) {
          const translator = sent.bridge.translator();
          const { response, error } = translator.collect(buf.toString('utf8'));
          const kind = error ? parseErrorBody(JSON.stringify({ error })) : null;
          if (error) problem = { status: isRetryableErrorCode(kind.error) ? 503 : 502, text: JSON.stringify({ error }), contentType: 'application/json' };
          else {
            collected = response;
            servedBy = translator.model();
          }
        }
        if (method === 'POST' && stats.usageExpected && !collected && !problem) {
          let reply = null;
          try {
            reply = JSON.parse(buf.toString('utf8'));
          } catch {}
          problem = isWebPage(upstreamRes) ? webPageFailure(up) : hiddenFailure(reply);
        }
        if (!problem) {
          if (method === 'GET' && /\/models$/.test(String(req.url).split('?')[0])) buf = filterModelList(up, buf, stats.app);
          if (method === 'POST' && (collected || stats.usageExpected || /json/i.test(upstreamRes.headers.get('content-type') || ''))) {
            let reply = collected;
            let names = [];
            try {
              reply ||= JSON.parse(buf.toString('utf8'));
              names = servedNamesOf(reply);
            } catch {
              names = streamedNames(buf.toString('utf8'));
            }
            names = [servedBy || names[0], ...names.slice(1), ...headerNamesOf(upstreamRes.headers)].filter(Boolean);
            stats.servedModel = names[0];
            const swap = names.map((name) => checkServedModel(up, stats.upstreamModel, name)).find(Boolean) || checkProof(up, stats.upstreamModel, upstreamRes.headers, stats);
            if (swap) {
              stats.statuses.push(`${upstreamRes.status}:model_swapped`);
              const plan = await route.next({ retryable: true, swap: true });
              if (plan.action === 'now') {
                lastErrorText = swapReason(swap, stats.upstreamModel);
                logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel, status: upstreamRes.status, code: 'model_swapped', reason: lastErrorText, ms: Math.round(nowMs() - tAttempt) });
                stats.servedModel = undefined;
                if (!(await waitForRetry({}, plan))) return;
                continue;
              }
              stats.httpStatusToClient = 422;
              sendJson(res, 422, { error: recordModelSwap(stats, up, swap) });
              return;
            }
            stats.usage = readUsage(reply);
            if (!collected && !sent.bridge && formatOf(req.url) === 'chat' && tidyChatReply(reply)) buf = Buffer.from(JSON.stringify(reply));
            const translated = collected || (sent.bridge && reply ? sent.bridge.translator().reply(reply).response : null);
            if (translated) buf = Buffer.from(JSON.stringify(translated));
            if (translated || (!sent.bridge && reply)) rememberFormat(ctx, req, up, sent);
          }
          route.succeeded();
          rememberTurnLimit(ctx, up);
          const outHeaders = {
            'Content-Type': collected ? 'application/json' : upstreamRes.headers.get('content-type') || 'application/json',
            'X-ChatFlowAI-Proxy': 'chatflowai-retry-proxy',
          };
          for (const h of ['x-request-id', 'x-codex-turn-state', 'retry-after']) {
            const v = upstreamRes.headers.get(h);
            if (v) outHeaders[h] = v;
          }
          try {
            res.writeHead(upstreamRes.status, outHeaders);
            res.end(ctx.restorer && /json/i.test(outHeaders['Content-Type']) ? restoredBody(buf) : buf);
          } catch {}
          stats.outcome = 'ok';
          stats.httpStatusToClient = upstreamRes.status;
          stats.bytesToClient = buf.length;
          return;
        }
      }

      const text = problem ? problem.text : await drainSmall(upstreamRes);
      const status = problem?.status || upstreamRes.status;
      unlink();
      if (clientAbort.signal.aborted) break;
      const parsed = parseErrorBody(text);
      const failure = { status, text, code: parsed.code, app: refusesApp(status, parsed.error), account: refusesApp(status, parsed.error) || isAccountFailure(status, parsed.error), credit: isOutOfCredit(status, parsed.error), retryAfter: upstreamRes.headers.get('retry-after'), contentType: problem?.contentType || upstreamRes.headers.get('content-type') };
      if (adaptAttempt(ctx, req, up, sent, failure)) continue;
      if (!problem?.final && !failure.settled && !failure.credit && !isPermanentError(parsed.error) && (isRetryableStatus(status) || isRetryableErrorCode(parsed.error))) {
        lastErrorText = summarizeErrorText(status, text);
        stats.statuses.push(lastErrorText);
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, status, reason: lastErrorText, ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry(failure))) return;
        continue;
      }

      const plan = await planAfter(route, failure, problem?.final);
      if (plan.action !== 'relay') {
        lastErrorText = summarizeErrorText(status, text);
        stats.statuses.push(lastErrorText);
        logEvent({ id: stats.id, event: 'retry', attempt, mode: up.name, model: stats.upstreamModel || stats.model, status, reason: lastErrorText, ms: Math.round(nowMs() - tAttempt) });
        if (!(await waitForRetry(failure, plan))) return;
        continue;
      }
      const relay = plan.error || failure;
      const said = relayedError(req, sent, relay);
      stats.appRefused = relay.app || undefined;
      stats.appOnly = isAppRefused(parseErrorBody(relay.text).error);
      stats.error = parseErrorBody(relay.text).message.slice(0, 240) || undefined;
      try {
        res.writeHead(relay.status, {
          'Content-Type': said.contentType,
          'X-ChatFlowAI-Proxy': 'chatflowai-retry-proxy',
        });
        res.end(said.text);
      } catch {}
      stats.outcome = 'upstream_error_relayed';
      stats.httpStatusToClient = relay.status;
      return;
    }
    stats.outcome = stats.outcome || 'client_disconnected';
  } catch (e) {
    if (e instanceof TranslateError) {
      sendTranslateError(stats, res, e);
      return;
    }
    stats.outcome = 'proxy_error';
    stats.error = String(e?.stack || e).slice(0, 500);
    sendJson(res, 502, { error: { message: 'chatflowai proxy error', type: 'proxy_error' } });
  }
}

// ---------------------------------------------------------------------------
// Server
// ---------------------------------------------------------------------------
const counters = {
  startedAt: new Date().toISOString(),
  requests: 0,
  ok: 0,
  retriedRequests: 0,
  retriesTotal: 0,
  errors: 0,
};
let lastSummary = null;
const running = new Map();
const stoppers = new Map();
const stoppedBodies = new Map();
const STOP_AGAIN_MS = 10_000;
const STOPPED_TEXT = 'You stopped this request in Plaz Proxy.';

function rememberStop(stats) {
  if (!stats.bodyId) return;
  stoppedBodies.set(stats.bodyId, { until: Date.now() + STOP_AGAIN_MS, left: 3 });
  if (stoppedBodies.size > 200) stoppedBodies.delete(stoppedBodies.keys().next().value);
}

function wasStopped(id) {
  const stop = stoppedBodies.get(id);
  if (!stop) return false;
  if (stop.until < Date.now() || stop.left <= 0) {
    stoppedBodies.delete(id);
    return false;
  }
  stop.left--;
  return true;
}

function sendStopped(stats, res) {
  if (!res.headersSent) {
    stats.httpStatusToClient = 400;
    sendJson(res, 400, { error: { type: 'invalid_request_error', code: 'stopped_by_user', message: STOPPED_TEXT } });
    return;
  }
  stats.httpStatusToClient = 200;
  try {
    if (stats.stream) {
      if (isResponsesPath(stats.path)) res.write(`event: response.failed\ndata: ${JSON.stringify({ type: 'response.failed', response: { status: 'failed', error: { code: 'invalid_prompt', message: STOPPED_TEXT } } })}\n\n`);
      else if (stats.app === 'gemini' || /GenerateContent/i.test(stats.path)) res.write(`data: ${JSON.stringify({ error: { code: 400, message: STOPPED_TEXT, status: 'CANCELLED' } })}\n\n`);
      else res.write(`event: error\ndata: ${JSON.stringify({ type: 'error', error: { type: 'invalid_request_error', code: 'stopped_by_user', message: STOPPED_TEXT } })}\n\n`);
    }
    res.end();
  } catch {}
}

function compactSummary(stats) {
  return {
    id: stats.id,
    ts: new Date().toISOString(),
    method: stats.method,
    path: stats.path,
    model: stats.model || undefined,
    upstreamModel: stats.upstreamModel || undefined,
    effort: stats.effort,
    translated: stats.translated,
    app: stats.app,
    keyNo: stats.route?.keyNumber() || undefined,
    tried: stats.tried.length > 1 ? stats.tried.slice(-12) : undefined,
    upstreamId: stats.upstreamId,
    mismatch: stats.mismatch,
    foldedTurns: stats.foldedTurns,
    standIn: stats.standIn,
    hidden: stats.hidden,
    paced: stats.paced,
    servedModel: stats.servedModel || undefined,
    switches: stats.route?.switches.length ? stats.route.switches.slice(-10) : undefined,
    cost: stats.cost ?? undefined,
    usage: stats.usage ? { input: stats.usage.input, cached: stats.usage.cached, output: stats.usage.output } : undefined,
    mode: stats.mode || undefined,
    upstream: stats.upstream || undefined,
    stream: stats.stream,
    outcome: stats.outcome || 'unknown',
    attempts: stats.attempts,
    retries: stats.retries,
    statuses: stats.statuses,
    httpStatusToClient: stats.httpStatusToClient,
    headerMs: stats.headerMs != null ? Math.round(stats.headerMs) : undefined,
    lastAttemptHeaderMs: stats.lastAttemptHeaderMs != null ? Math.round(stats.lastAttemptHeaderMs) : undefined,
    clientHeadersMs: stats.tHeaders != null ? Math.round(stats.tHeaders) : undefined,
    commitEvent: stats.commitEvent,
    firstContentMs: stats.tFirstContent != null ? Math.round(stats.tFirstContent) : undefined,
    totalMs: Math.round(nowMs() - stats.t0),
    bytesToClient: stats.bytesToClient,
    terminal: stats.terminal,
    error: stats.error,
    policyRule: stats.policyRule,
    policyCode: stats.policyCode,
    blockedBy: stats.blockedBy,
    blockReason: stats.blockReason,
  };
}

const server = http.createServer((req, res) => {
  handleRequest(req, res).catch((e) => {
    logEvent({ event: 'internal_error', path: String(req.url || '').split('?')[0].slice(0, 200), error: String(e?.stack || e).slice(0, 500) });
    try {
      if (!res.headersSent) sendJson(res, 500, { ok: false, error: 'Plaz Proxy hit a problem with this request. Try again.' });
      else res.end();
    } catch {}
  });
});

async function handleRequest(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  if (/^\/__chatflowai\/(settings|modes?|upstreams?|providers|running|discover|transfer|usage)(\/|$)/.test(urlPath) && !['GET', 'HEAD', 'OPTIONS'].includes(req.method) && !/\/(test|check)$/.test(urlPath)) res.once('finish', () => monitor.soon());
  if (!isAllowedRequestHost(req)) {
    sendJson(res, 403, { error: { type: 'invalid_request_error', message: 'forbidden Host header; open the proxy via 127.0.0.1 or localhost' } });
    return;
  }

  if (!isAllowedRequestOrigin(req)) {
    logEvent({ event: 'origin_rejected', origin: String(req.headers.origin || '').slice(0, 200), path: urlPath.slice(0, 200) });
    sendJson(res, 403, { error: { type: 'invalid_request_error', code: 'origin_not_allowed', message: 'Requests from this website are not allowed. Add its origin to allowedOrigins in config.json if you trust it.' } });
    return;
  }

  // Local-only endpoints: never forwarded upstream.
  if (req.method === 'GET' && urlPath === '/favicon.ico') {
    res.writeHead(204, { 'Cache-Control': 'public, max-age=86400' });
    res.end();
    return;
  }
  if (req.method === 'GET' && urlPath === '/') {
    const info = publicModeInfo();
    sendJson(res, 200, {
      ok: true,
      name: 'chatflowai-proxy',
      ...info,
      health: '/__chatflowai/health',
      modeControl: '/__chatflowai/mode',
      dashboard: `http://127.0.0.1:${process.env.CHATFLOWAI_DASHBOARD_PORT || 8788}`,
      baseUrl: `http://127.0.0.1:${cfg.port}/v1`,
      hint: `Use http://127.0.0.1:${cfg.port}/v1 or /m/<mode>/v1 in an OpenAI-compatible client. Choose Responses or Chat Completions to match your provider.`,
    });
    return;
  }

  if (urlPath === '/__chatflowai/health' || urlPath === '/__chatflowai/status') {
    sendJson(res, 200, {
      ok: true,
      name: 'chatflowai-proxy',
      ...publicModeInfo(),
      port: cfg.port,
      pid: process.pid,
      uptimeSec: Math.round(process.uptime()),
      counters,
      last: lastSummary,
      ...(isLoopbackSocket(req) ? { setup: monitor.snapshot(), spending: spending.status() } : {}),
      running: [...running.values()].filter((r) => r.usageExpected).slice(-40).map((r) => ({ id: r.id, startedMs: r.startedMs, method: r.method, path: r.path, mode: r.mode, model: r.model, upstreamModel: r.upstreamModel, servedModel: r.servedModel, effort: r.effort, stream: r.stream, attempts: r.attempts, retries: r.retries, statuses: r.statuses.slice(-20), switches: r.route?.switches.slice(-10) || [], firstContentMs: r.tFirstContent != null ? Math.round(r.tFirstContent) : null, translated: r.translated, foldedTurns: r.foldedTurns, app: r.app, tried: r.tried.slice(-12) })),
    });
    return;
  }

  // Local-only Windows settings used by the dashboard Settings panel:
  // GET  /__chatflowai/settings             -> startup + shortcut status
  // POST /__chatflowai/settings             -> {"startup":true|false} and/or {"createShortcuts":true}
  //                                            or {"clientKey":"show"|"generate"|"off"}
  //                                            or {"app":"codex"|"claude"|"opencode","action":"connect"|"disconnect"}
  //                                            or {"modelGuard":"strict"|"blocked-only"|"off"}
  if (urlPath === '/__chatflowai/settings') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      sendJson(res, 200, { ok: true, ...getPlatformSettingsInfo() });
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'GET, POST', 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'method not allowed' }));
      return;
    }
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) {
      sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
      return;
    }
    let body;
    try {
      body = await readRequestBody(req, 64 * 1024);
    } catch (e) {
      sendJson(res, e.code === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: 'could not read request body' });
      return;
    }
    let parsed;
    try {
      parsed = JSON.parse(body.toString('utf8'));
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid JSON body' });
      return;
    }
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      sendJson(res, 400, { ok: false, error: 'JSON object body required' });
      return;
    }
    const hasOwn = (key) => Object.prototype.hasOwnProperty.call(parsed, key);
    const hasStartup = hasOwn('startup');
    const hasShortcuts = hasOwn('createShortcuts');
    if ((hasOwn('clientKey') || hasOwn('app') || hasOwn('modelGuard') || hasOwn('syncApps') || hasOwn('alerts') || hasOwn('fixTurnLimits') || hasOwn('helperModels') || hasOwn('namedOnly') || hasOwn('hideSecrets') || hasOwn('modelNews') || hasOwn('codexModels') || hasOwn('watchModels') || hasOwn('blockedModels') || hasOwn('sharing') || hasOwn('testAlert') || hasOwn('appearance') || hasOwn('spending') || hasOwn('lowCredit')) && !isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this setting can only be changed on the computer running Plaz Proxy' });
      return;
    }
    if (hasOwn('modelGuard')) {
      if (!MODEL_GUARDS.includes(parsed.modelGuard)) {
        sendJson(res, 400, { ok: false, error: `modelGuard must be one of: ${MODEL_GUARDS.join(', ')}` });
        return;
      }
      try {
        persistRuntimeConfig({ modelGuard: parsed.modelGuard });
      } catch (e) {
        sendJson(res, 500, { ok: false, error: 'could not save the model guard: ' + String(e?.message || e) });
        return;
      }
      cfg.modelGuard = parsed.modelGuard;
      logEvent({ event: 'settings_updated', modelGuard: cfg.modelGuard, by: 'local-api' });
      sendJson(res, 200, { ok: true, changed: { modelGuard: true }, ...getPlatformSettingsInfo() });
      return;
    }
    const plain = {};
    for (const key of ['syncApps', 'alerts', 'fixTurnLimits', 'helperModels', 'namedOnly', 'modelNews', 'codexModels', 'watchModels']) if (typeof parsed[key] === 'boolean') plain[key] = parsed[key];
    if (parsed.hideSecrets && typeof parsed.hideSecrets === 'object') {
      const h = { ...cfg.hideSecrets, ...parsed.hideSecrets };
      plain.hideSecrets = { on: h.on === true, patterns: h.patterns !== false, words: cleanWords(h.words) };
    }
    if (hasOwn('sharing')) {
      if (!SHARING.includes(parsed.sharing)) {
        sendJson(res, 400, { ok: false, error: `sharing must be one of: ${SHARING.join(', ')}` });
        return;
      }
      plain.sharing = parsed.sharing;
    }
    if (hasOwn('blockedModels')) {
      if (!Array.isArray(parsed.blockedModels) || parsed.blockedModels.length > 200 || parsed.blockedModels.some((m) => typeof m !== 'string' || m.length > 200)) {
        sendJson(res, 400, { ok: false, error: 'blockedModels must be a list of model names' });
        return;
      }
      plain.blockedModels = normalizeModelList(parsed.blockedModels);
    }
    if (hasOwn('spending')) {
      plain.spending = cleanSpending(parsed.spending);
      if (!plain.spending) {
        sendJson(res, 400, { ok: false, error: 'Enter amounts above 0, or leave a box empty for no limit.' });
        return;
      }
      const asked = Array.isArray(parsed.spending.limits) ? parsed.spending.limits : [parsed.spending];
      if (asked.some((l) => ['except', 'only'].includes(l.scope) && !l.models?.length)) {
        sendJson(res, 400, { ok: false, error: 'Pick at least one model, or choose “All models”.' });
        return;
      }
      if (plain.spending.limits.some((l) => l.provider && !getMode(l.provider))) {
        sendJson(res, 400, { ok: false, error: 'That provider is no longer in Plaz.' });
        return;
      }
      const settled = ({ allowDay, ...l }) => JSON.stringify(l);
      plain.spending.limits = plain.spending.limits.map((l) => cfg.spending?.limits.find((old) => settled(old) === settled(l)) || l);
    }
    if (hasOwn('lowCredit')) {
      const low = Number(parsed.lowCredit);
      if (!Number.isFinite(low) || low < 0 || low > 1e6) {
        sendJson(res, 400, { ok: false, error: 'Enter an amount, 0 or higher.' });
        return;
      }
      plain.lowCredit = low;
    }
    if (hasOwn('appearance')) {
      plain.appearance = cleanAppearance(parsed.appearance);
      if (!plain.appearance) {
        sendJson(res, 400, { ok: false, error: 'That theme is not valid.' });
        return;
      }
    }
    if (Object.keys(plain).length || parsed.testAlert === true) {
      try {
        if (Object.keys(plain).length) persistRuntimeConfig(plain);
      } catch (e) {
        sendJson(res, 500, { ok: false, error: 'could not save the setting: ' + String(e?.message || e) });
        return;
      }
      if ('syncApps' in plain) cfg.syncApps = plain.syncApps;
      if ('alerts' in plain) cfg.alerts = plain.alerts;
      if (plain.sharing) cfg.sharing = plain.sharing;
      if (plain.spending) cfg.spending = plain.spending;
      if ('lowCredit' in plain) cfg.lowCredit = plain.lowCredit;
      if (plain.blockedModels) {
        cfg.globalBlockedModels = plain.blockedModels;
        apps.syncSoon();
      }
      if ('fixTurnLimits' in plain) cfg.fixTurnLimits = plain.fixTurnLimits;
      if ('helperModels' in plain) cfg.helperModels = plain.helperModels;
      for (const key of ['hideSecrets', 'namedOnly', 'modelNews', 'codexModels', 'watchModels']) if (key in plain) cfg[key] = plain[key];
      if (plain.syncApps) apps.syncSoon();
      if ('codexModels' in plain && apps.isConnected('codex')) await apps.set('codex', true);
      if (parsed.testAlert === true) alerts.send('test', '', 'Plaz Proxy', 'Notifications are working.', { always: true });
      sendJson(res, 200, { ok: true, changed: plain, ...getPlatformSettingsInfo() });
      return;
    }
    if (hasOwn('app') && hasOwn('provider')) {
      const name = parsed.provider === null ? null : String(parsed.provider);
      if (!apps.ids.includes(parsed.app) || (name !== null && !getMode(name))) {
        sendJson(res, 400, { ok: false, error: 'That app or provider is not known.' });
        return;
      }
      const appProviders = Object.fromEntries(Object.entries({ ...cfg.appProviders, [parsed.app]: name }).filter(([, v]) => v && getMode(v)));
      try {
        persistRuntimeConfig({ appProviders });
      } catch (e) {
        sendJson(res, 500, { ok: false, error: 'could not save the setting: ' + String(e?.message || e) });
        return;
      }
      cfg.appProviders = appProviders;
      logEvent({ event: 'settings_updated', app: parsed.app, provider: name, by: 'local-api' });
      const synced = cfg.syncApps !== false ? await apps.syncNow() : {};
      const problem = synced[parsed.app];
      sendJson(res, 200, { ok: true, changed: { app: parsed.app }, ...(problem && !['updated', 'same'].includes(problem) ? { warning: problem } : {}), ...getPlatformSettingsInfo() });
      return;
    }
    if (hasOwn('app')) {
      const all = parsed.app === 'all';
      if (!(all ? ['connect', 'sync'] : ['connect', 'disconnect']).includes(parsed.action) || (!all && !apps.ids.includes(parsed.app))) {
        sendJson(res, 400, { ok: false, error: 'send app ("codex", "opencode", "claude", "desktop", "gemini", "harness" or "all") and action ("connect", "disconnect" or "sync")' });
        return;
      }
      let results;
      try {
        if (!all) await apps.set(parsed.app, parsed.action === 'connect');
        else results = parsed.action === 'connect' ? await apps.connectAll(Array.isArray(parsed.skip) ? parsed.skip : []) : await apps.syncNow({ fresh: true });
      } catch (e) {
        logEvent({ event: 'settings_update_failed', action: `app-${parsed.app}`, error: String(e?.message || e).slice(0, 200) });
        sendJson(res, e.httpStatus || 500, { ok: false, error: String(e?.message || e) });
        return;
      }
      logEvent({ event: 'settings_updated', app: parsed.app, action: parsed.action, by: 'local-api' });
      sendJson(res, 200, { ok: true, changed: { app: parsed.app }, ...(results ? { results } : {}), ...getPlatformSettingsInfo() });
      return;
    }
    if (hasOwn('clientKey')) {
      if (!['show', 'generate', 'off'].includes(parsed.clientKey)) {
        sendJson(res, 400, { ok: false, error: 'clientKey must be "show", "generate" or "off"' });
        return;
      }
      if (parsed.clientKey === 'show') {
        sendJson(res, 200, { ok: true, clientKey: cfg.clientKey || null, ...getPlatformSettingsInfo() });
        return;
      }
      if (hasStartup || hasShortcuts) {
        sendJson(res, 400, { ok: false, error: 'send clientKey on its own' });
        return;
      }
      const nextKey = parsed.clientKey === 'generate' ? `plaz-${crypto.randomBytes(24).toString('hex')}` : null;
      try {
        persistRuntimeConfig({ clientKey: nextKey });
      } catch (e) {
        logEvent({ event: 'settings_update_failed', action: 'client-key', error: String(e?.message || e).slice(0, 200) });
        sendJson(res, 500, { ok: false, error: 'could not save the client key: ' + String(e?.message || e) });
        return;
      }
      cfg.clientKey = nextKey;
      const synced = await apps.syncNow();
      const appErrors = Object.entries(synced).filter(([, state]) => !['updated', 'same'].includes(state)).map(([app, message]) => `${app}: ${message}`);
      logEvent({ event: 'settings_updated', clientKeyRequired: !!nextKey, by: 'local-api' });
      sendJson(res, 200, { ok: true, changed: { clientKey: true }, clientKey: nextKey, ...(appErrors.length ? { appErrors } : {}), ...getPlatformSettingsInfo() });
      return;
    }
    if (hasStartup && typeof parsed.startup !== 'boolean') {
      sendJson(res, 400, { ok: false, error: 'startup must be true or false' });
      return;
    }
    if (hasShortcuts && typeof parsed.createShortcuts !== 'boolean') {
      sendJson(res, 400, { ok: false, error: 'createShortcuts must be true or false' });
      return;
    }
    const createShortcuts = parsed.createShortcuts === true;
    if (!hasStartup && !createShortcuts) {
      sendJson(res, 400, { ok: false, error: 'nothing to update: send {"startup":true|false} and/or {"createShortcuts":true}' });
      return;
    }
    try {
      if (hasStartup) setStartupEnabled(parsed.startup);
      if (createShortcuts) {
        await knownFoldersReady;
        createShortcutFiles();
      }
    } catch (e) {
      logEvent({
        event: 'settings_update_failed',
        action: hasStartup && createShortcuts ? 'startup+shortcuts' : hasStartup ? 'startup' : 'shortcuts',
        error: String(e?.message || e).slice(0, 200),
      });
      sendJson(res, e.httpStatus || 500, { ok: false, error: String(e?.message || 'could not update Windows settings') });
      return;
    }
    logEvent({
      event: 'settings_updated',
      startup: hasStartup ? parsed.startup : undefined,
      shortcutsCreated: createShortcuts || undefined,
      by: 'local-api',
    });
    sendJson(res, 200, {
      ok: true,
      changed: {
        ...(hasStartup ? { startup: parsed.startup } : {}),
        ...(createShortcuts ? { shortcuts: true } : {}),
      },
      ...getPlatformSettingsInfo(),
    });
    return;
  }

  // Local-only mode control:
  // GET  /__chatflowai/mode                 -> {ok, mode, model, modes:[...]}
  // POST /__chatflowai/mode {"name":"..."}  -> switch default mode for NEW /v1/* requests
  // (/__chatflowai/upstream and /__chatflowai/modes are aliases)
  if (/^\/__chatflowai\/(modes?|upstreams?|providers)(\/|$)/.test(urlPath) && !['GET', 'HEAD'].includes(req.method) && !isLoopbackSocket(req)) {
    sendJson(res, 403, { ok: false, error: 'providers can only be changed on the computer running Plaz Proxy' });
    return;
  }

  if (urlPath === '/__chatflowai/mode' || urlPath === '/__chatflowai/modes' || urlPath === '/__chatflowai/upstream' || urlPath === '/__chatflowai/upstreams') {
    if (req.method === 'GET' || req.method === 'HEAD') {
      sendJson(res, 200, { ok: true, ...publicModeInfo() });
      return;
    }
    if (req.method !== 'POST') {
      res.writeHead(405, { Allow: 'GET, POST', 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'method not allowed' }));
      return;
    }
    const ct = String(req.headers['content-type'] || '').toLowerCase();
    if (!ct.includes('application/json')) {
      sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
      return;
    }
    let body;
    try {
      body = await readRequestBody(req, 4096);
    } catch (e) {
      sendJson(res, e.code === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: 'could not read request body' });
      return;
    }
    let name = '';
    try {
      name = String(JSON.parse(body.toString('utf8'))?.name || '');
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid JSON body' });
      return;
    }
    const target = getMode(name);
    if (!target) {
      sendJson(res, 400, { ok: false, error: 'unknown mode', modes: cfg.upstreams.map((u) => u.name) });
      return;
    }
    const from = defaultModeName;
    const prevDefault = defaultModeName;
    const prevUpstream = cfg.upstream;
    defaultModeName = target.name;
    cfg.upstream = target.baseUrl;
    try {
      persistRuntimeConfig();
    } catch (e) {
      defaultModeName = prevDefault;
      cfg.upstream = prevUpstream;
      logEvent({ event: 'mode_switch_failed', from, to: target.name, error: String(e?.message || e).slice(0, 200) });
      sendJson(res, 500, { ok: false, error: 'could not persist active provider: ' + String(e?.message || e) });
      return;
    }
    if (from !== target.name) logEvent({ event: 'mode_switch', from, to: target.name, by: 'local-api' });
    apps.syncSoon();
    sendJson(res, 200, { ok: true, ...publicModeInfo() });
    return;
  }

  if (urlPath === '/__chatflowai/requests/stop') {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this is only available on the computer running Plaz Proxy' });
      return;
    }
    if (req.method !== 'POST' || !String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
      sendJson(res, 405, { ok: false, error: 'send a POST with JSON' });
      return;
    }
    let ids = [];
    try {
      const body = JSON.parse((await readRequestBody(req, 64 * 1024)).toString('utf8'));
      ids = body?.all === true ? [...running.values()].filter((r) => r.usageExpected).map((r) => r.id) : [String(body?.id || '')];
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid JSON body' });
      return;
    }
    const stopped = ids.filter((id) => stoppers.get(id)?.()).length;
    sendJson(res, 200, { ok: true, stopped });
    return;
  }
  if (urlPath === '/__chatflowai/keys') {
    if (req.method !== 'GET') {
      sendJson(res, 405, { ok: false, error: 'method not allowed' });
      return;
    }
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'keys can only be viewed on the computer running Plaz Proxy' });
      return;
    }
    sendJson(res, 200, { ok: true, providers: cfg.upstreams.map(keyInfo) });
    return;
  }

  if (urlPath === '/__chatflowai/usage' || urlPath === '/__chatflowai/update') {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this is only available on the computer running Plaz Proxy' });
      return;
    }
    const isUsage = urlPath.endsWith('usage');
    const days = Math.min(400, Math.max(1, Number(new URL(req.url, 'http://localhost').searchParams.get('days')) || 30));
    if (req.method === 'GET') {
      sendJson(res, 200, isUsage ? { ok: true, tracking: cfg.trackUsage, ...(await usageReport(days)) } : { ok: true, ...updater.info() });
      return;
    }
    if (req.method !== 'POST' || !String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
      sendJson(res, req.method === 'POST' ? 415 : 405, { ok: false, error: 'send a JSON POST request' });
      return;
    }
    let body;
    try {
      body = JSON.parse((await readRequestBody(req, urlPath.endsWith('/fingerprint') ? 2 * 1024 * 1024 : 4096)).toString('utf8'));
    } catch {
      sendJson(res, 400, { ok: false, error: 'invalid JSON body' });
      return;
    }
    try {
      if (!isUsage) {
        const action = body?.action === 'install' ? updater.install : body?.action === 'check' ? updater.check : null;
        if (!action) throw providerValidationError('action must be "check" or "install"');
        sendJson(res, 200, { ok: true, ...(await action()) });
        return;
      }
      if (body?.clear === true) usageStore.clear();
      else {
        const model = typeof body?.model === 'string' ? body.model.trim() : '';
        const price = body?.price === null ? null : cleanPrice(body?.price);
        if (!model || (body?.price !== null && !price)) throw providerValidationError(body?.price?.other ? 'Check the prices and times. Each time needs a start, an end and at least one day.' : 'Enter an input and output price, each 0 or higher.');
        const provider = typeof body?.provider === 'string' ? body.provider.trim() : '';
        const same = (m) => canonicalModel(m) === canonicalModel(model);
        const without = (table) => Object.fromEntries(Object.entries(table || {}).filter(([m]) => !same(m)));
        const onlyHere = !!provider && (!!price || Object.keys(cfg.providerPrices?.[provider] || {}).some(same));
        const prices = onlyHere ? cfg.prices : { ...without(cfg.prices), ...(price ? { [model]: price } : {}) };
        const providerPrices = cleanProviderPrices(onlyHere
          ? { ...cfg.providerPrices, [provider]: { ...without(cfg.providerPrices?.[provider]), ...(price ? { [model]: price } : {}) } }
          : Object.fromEntries(Object.entries(cfg.providerPrices || {}).map(([name, table]) => [name, without(table)])));
        persistRuntimeConfig({ prices, providerPrices });
        cfg.prices = prices;
        cfg.providerPrices = providerPrices;
      }
      sendJson(res, 200, { ok: true, tracking: cfg.trackUsage, ...(await usageReport(days)) });
    } catch (e) {
      sendJson(res, e.httpStatus || 500, { ok: false, error: String(e?.message || e) });
    }
    return;
  }

  if (urlPath === '/__chatflowai/scores') {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this can only be used on the computer running Plaz Proxy' });
      return;
    }
    if (req.method === 'POST') scores.clear();
    const query = new URL(req.url, 'http://localhost').searchParams;
    sendJson(res, 200, { ok: true, ...scores.report(Math.min(366, Math.max(1, Number(query.get('days')) || 30)), String(query.get('model') || '')) });
    return;
  }

  if (['/__chatflowai/doctor', '/__chatflowai/running', '/__chatflowai/backup-idea', '/__chatflowai/credit', '/__chatflowai/undo', '/__chatflowai/fingerprint'].includes(urlPath)) {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this can only be used on the computer running Plaz Proxy' });
      return;
    }
    try {
      let body = null;
      if (req.method === 'POST') {
        if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) throw providerValidationError('Content-Type must be application/json');
        try {
          body = JSON.parse((await readRequestBody(req, urlPath.endsWith('/fingerprint') ? 2 * 1024 * 1024 : 4096)).toString('utf8'));
        } catch {
          throw providerValidationError('could not read the request');
        }
      }
      if (urlPath.endsWith('/backup-idea')) {
        sendJson(res, 200, { ok: true, idea: await backupIdea(new URL(req.url, 'http://localhost').searchParams.get('name') || '') });
        return;
      }
      if (urlPath.endsWith('/credit')) {
        await balances.refresh(body ? { force: true, only: String(body.name || '') } : {});
        sendJson(res, 200, { ok: true, providers: cfg.upstreams.map(keyInfo) });
        return;
      }
      if (urlPath.endsWith('/fingerprint')) {
        if (!body) {
          sendJson(res, 200, { ok: true, ...fingerprint.snapshot() });
          return;
        }
        let result = null;
        try {
          if (body.op === 'start') {
            const mode = body.name ? getMode(String(body.name)) : defaultMode();
            if (!mode) throw new Error('Add a provider first.');
            result = await fingerprint.start(body, mode);
          } else if (body.op === 'past') result = fingerprint.past();
          else if (body.op === 'forget') result = fingerprint.forget(String(body.id || ''));
          else if (body.op === 'analyze') result = await fingerprint.analyze(body);
          else if (['open', 'refresh', 'prompts', 'count', 'models', 'references', 'stop'].includes(body.op)) result = await fingerprint.ask(body.op, body);
          else throw new Error('Unknown fingerprint step.');
        } catch (e) {
          throw providerValidationError(e.message);
        }
        sendJson(res, 200, { ok: true, result, ...fingerprint.snapshot() });
        return;
      }
      if (urlPath.endsWith('/undo')) {
        if (body?.clear === true) undo.clear();
        else if (body) await goBack(String(body.id || ''));
        sendJson(res, 200, { ok: true, changes: undo.list(), ...publicModeInfo() });
        return;
      }
      if (urlPath.endsWith('/running')) {
        if (body) {
          if (!apps.ids.includes(body.restart)) throw providerValidationError('That app is not known.');
          await openApps.restart(body.restart);
          logEvent({ event: 'app_restarted', app: body.restart, by: 'local-api' });
        }
        sendJson(res, 200, { ok: true, open: await openApps.list() });
        return;
      }
      if (body) {
        await fixProblem(String(body.fix || ''));
        logEvent({ event: 'problem_fixed', fix: String(body.fix).slice(0, 80), by: 'local-api' });
      }
      sendJson(res, 200, { ok: true, ...(await monitor.run()) });
    } catch (e) {
      sendJson(res, e.httpStatus || 500, { ok: false, error: String(e?.message || e) });
    }
    return;
  }

  if (urlPath === '/__chatflowai/more') {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this can only be used on the computer running Plaz Proxy' });
      return;
    }
    if (req.method !== 'POST' || !String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) {
      sendJson(res, 405, { ok: false, error: 'send a POST with JSON' });
      return;
    }
    try {
      let body;
      try {
        body = JSON.parse((await readRequestBody(req, 256 * 1024)).toString('utf8'));
      } catch {
        throw providerValidationError('could not read the request');
      }
      const run = Object.hasOwn(MORE, body?.op) ? MORE[body.op] : null;
      if (!run) throw providerValidationError('unknown op');
      sendJson(res, 200, { ok: true, ...(await run(body)) });
    } catch (e) {
      sendJson(res, e.httpStatus || 500, { ok: false, error: String(e?.message || e) });
    }
    return;
  }

  if (['/__chatflowai/discover', '/__chatflowai/paste', '/__chatflowai/transfer'].includes(urlPath)) {
    if (!isLoopbackSocket(req)) {
      sendJson(res, 403, { ok: false, error: 'this can only be used on the computer running Plaz Proxy' });
      return;
    }
    const isDiscover = urlPath.endsWith('/discover');
    if (req.method !== 'POST' && !(isDiscover && req.method === 'GET')) {
      res.writeHead(405, { Allow: 'POST', 'Content-Type': 'application/json; charset=utf-8' });
      res.end(JSON.stringify({ ok: false, error: 'method not allowed' }));
      return;
    }
    try {
      if (req.method === 'GET') {
        sendJson(res, 200, { ok: true, found: publicDiscovery() });
        return;
      }
      if (!String(req.headers['content-type'] || '').toLowerCase().includes('application/json')) throw providerValidationError('Content-Type must be application/json');
      let body;
      try {
        body = JSON.parse((await readRequestBody(req, 2 * 1024 * 1024)).toString('utf8'));
      } catch {
        throw providerValidationError('could not read the request');
      }
      if (isDiscover) {
        const ids = Array.isArray(body?.ids) ? body.ids : [];
        const chosen = discoverProviders().filter((p) => ids.includes(p.id));
        if (!chosen.length) throw providerValidationError('Those providers are no longer there. Search again.');
        const ready = await Promise.all(chosen.map(async (p) => {
          const { mode } = await findAddress({ baseUrl: p.baseUrl, bearerToken: p.keys[0] }, { sameOrigin: true });
          return { name: p.name, baseUrl: mode.baseUrl, ...(mode.exactPath ? { exactPath: true } : {}), bearerToken: p.keys[0], extraKeys: p.keys.slice(1) };
        }));
        const result = mergeProviders(ready);
        sendJson(res, 200, { ok: true, ...result, ...publicModeInfo() });
        return;
      }
      if (urlPath.endsWith('/paste')) {
        sendJson(res, 200, { ok: true, ...parsePasted(body?.text) });
        return;
      }
      if (body?.action === 'export') {
        if (!cfg.upstreams.length) throw providerValidationError('There is nothing to move yet. Add a provider first.');
        const file = await lockSetup(exportSetup(), body.password);
        logEvent({ event: 'setup_exported', providers: cfg.upstreams.length });
        sendJson(res, 200, { ok: true, file });
        return;
      }
      if (body?.action !== 'import') throw providerValidationError('action must be "export" or "import"');
      const result = importSetup(await unlockSetup(body.file, body.password));
      logEvent({ event: 'setup_imported', added: result.added.length, updated: result.updated.length });
      sendJson(res, 200, { ok: true, ...result, ...publicModeInfo() });
    } catch (e) {
      sendJson(res, e instanceof TransferError ? 400 : e.httpStatus || 500, { ok: false, error: String(e?.message || e) });
    }
    return;
  }

  // Local-only provider management API (used by the dashboard):
  // GET    /__chatflowai/providers          -> list providers (never tokens)
  // POST   /__chatflowai/providers          -> add or update a provider (+ whitelist/blocklist)
  // DELETE /__chatflowai/providers/<name>   -> remove a provider (not the last one)
  if (urlPath === '/__chatflowai/providers' || urlPath.startsWith('/__chatflowai/providers/')) {
    const sub = urlPath === '/__chatflowai/providers' ? '' : urlPath.slice('/__chatflowai/providers/'.length);
    if (req.method === 'GET' && !sub) {
      sendJson(res, 200, { ok: true, ...publicModeInfo() });
      return;
    }
    if (req.method === 'POST' && (!sub || sub === 'test' || sub === 'check')) {
      const ct = String(req.headers['content-type'] || '').toLowerCase();
      if (!ct.includes('application/json')) {
        sendJson(res, 415, { ok: false, error: 'Content-Type must be application/json' });
        return;
      }
      let body;
      try {
        body = await readRequestBody(req, 1024 * 1024);
      } catch (e) {
        sendJson(res, e.code === 'BODY_TOO_LARGE' ? 413 : 400, { ok: false, error: 'could not read request body' });
        return;
      }
      let parsed;
      try {
        parsed = JSON.parse(body.toString('utf8'));
      } catch {
        sendJson(res, 400, { ok: false, error: 'invalid JSON body' });
        return;
      }
      const candidateName = String(parsed?.name ?? '').trim();
      const existing = candidateName ? getMode(candidateName) : null;
      if (sub) {
        let candidate;
        try {
          candidate = buildModeFromApi({ name: candidateName || 'test', baseUrl: parsed?.baseUrl, bearerToken: parsed?.bearerToken, ...(parsed?.exactPath !== undefined ? { exactPath: parsed.exactPath === true } : {}) }, existing);
        } catch (e) {
          sendJson(res, 400, { ok: false, error: String(e?.message || e) });
          return;
        }
        if (sub === 'test') {
          const list = parsed?.listOnly === true ? await fetchModelList(candidate).catch(() => null) : null;
          if (list?.length) {
            sendJson(res, 200, { ok: true, reachable: true, accepted: null, ...pickFrom(candidate, list.map((m) => String(m?.id || '')).filter(Boolean)) });
            return;
          }
          sendJson(res, 200, { ok: true, ...(await testProvider(candidate, { sameOrigin: !!existing?.bearerToken && candidate.bearerToken === existing.bearerToken })) });
          return;
        }
        const model = typeof parsed?.model === 'string' ? parsed.model.trim() : '';
        if (!model || model.length > 200) {
          sendJson(res, 400, { ok: false, error: 'Choose a model to check.' });
          return;
        }
        const health = await checkModelHealth(candidate, model);
        logEvent({ event: 'health_check', mode: candidate.name, model, state: health.state, ms: health.ms });
        sendJson(res, 200, { ok: true, ...health });
        return;
      }
      let next;
      try {
        next = buildModeFromApi(parsed, existing);
      } catch (e) {
        if (e.httpStatus === 400) {
          sendJson(res, 400, { ok: false, error: e.message });
          return;
        }
        throw e;
      }
      const prevUpstreams = cfg.upstreams;
      const prevDefault = defaultModeName;
      const prevUpstream = cfg.upstream;
      if (parsed?.api === 'auto' && existing?.api) {
        for (const id of noFormat.keys()) if (id.startsWith(`${apiBase(next)}\n`)) noFormat.delete(id);
        for (const f of [...FORMATS, 'gemini']) formatGuesses.delete(`${apiBase(next)}\n${f}`);
        if (routes.delete(apiBase(next))) saveRoutes();
      }
      const idx = prevUpstreams.findIndex((u) => u.name === next.name);
      cfg.upstreams = idx >= 0 ? prevUpstreams.map((u, i) => (i === idx ? next : u)) : [...prevUpstreams, next];
      const makeActive = parsed?.setActive === true || !getMode(defaultModeName);
      if (makeActive) {
        defaultModeName = next.name;
        cfg.upstream = next.baseUrl;
      } else if (next.name === defaultModeName) {
        cfg.upstream = next.baseUrl;
      }
      try {
        persistRuntimeConfig();
      } catch (e) {
        cfg.upstreams = prevUpstreams;
        defaultModeName = prevDefault;
        cfg.upstream = prevUpstream;
        logEvent({ event: 'provider_save_failed', name: next.name, error: String(e?.message || e).slice(0, 200) });
        sendJson(res, 500, { ok: false, error: 'could not persist provider config: ' + String(e?.message || e) });
        return;
      }
      if (makeActive && prevDefault !== next.name) {
        logEvent({ event: 'mode_switch', from: prevDefault, to: next.name, by: 'provider-api' });
      }
      const kept = existing && existing.baseUrl === next.baseUrl && !(typeof parsed?.bearerToken === 'string' && parsed.bearerToken.trim()) ? keysOf(existing) : [];
      for (const key of keysOf(next)) if (!kept.includes(key) || (parsed?.wakeKey !== undefined && keyId(next, key) === parsed.wakeKey)) routing.clearKey(next, key);
      routing.clearProvider(next.name);
      logEvent({ event: existing ? 'provider_updated' : 'provider_added', name: next.name, active: defaultModeName === next.name });
      let keySyncedTo = [];
      if (existing && cfg.syncApps !== false) {
        const gone = keysOf(existing).filter((k) => !keysOf(next).includes(k));
        const fresh = keysOf(next).filter((k) => !keysOf(existing).includes(k));
        if (gone.length === 1 && fresh.length === 1 && existing.baseUrl === next.baseUrl) keySyncedTo = await apps.replaceKey(gone[0], fresh[0]);
      }
      apps.syncSoon();
      const info = publicModeInfo();
      sendJson(res, 200, { ok: true, created: !existing, keySyncedTo, provider: info.modes.find((m) => m.name === next.name) || null, ...info });
      return;
    }
    if (req.method === 'DELETE' && sub) {
      let providerName = '';
      try {
        providerName = decodeURIComponent(sub);
      } catch {
        providerName = '';
      }
      const existing = providerName ? getMode(providerName) : null;
      if (!existing) {
        sendJson(res, 404, { ok: false, error: 'unknown provider', modes: cfg.upstreams.map((u) => u.name) });
        return;
      }
      if (cfg.upstreams.length <= 1) {
        sendJson(res, 400, { ok: false, error: 'cannot delete the last remaining provider' });
        return;
      }
      const prevUpstreams = cfg.upstreams;
      const prevDefault = defaultModeName;
      const prevUpstream = cfg.upstream;
      const prevSpending = cfg.spending;
      cfg.upstreams = prevUpstreams.filter((u) => u.name !== providerName);
      const limits = cfg.spending?.limits.filter((l) => l.provider !== providerName);
      const fewer = !!limits && limits.length !== cfg.spending.limits.length;
      if (fewer) cfg.spending = { limits };
      if (defaultModeName === providerName) {
        defaultModeName = cfg.upstreams[0].name;
        cfg.upstream = cfg.upstreams[0].baseUrl;
      }
      try {
        persistRuntimeConfig(fewer ? { spending: cfg.spending } : undefined);
      } catch (e) {
        cfg.upstreams = prevUpstreams;
        cfg.spending = prevSpending;
        defaultModeName = prevDefault;
        cfg.upstream = prevUpstream;
        logEvent({ event: 'provider_delete_failed', name: providerName, error: String(e?.message || e).slice(0, 200) });
        sendJson(res, 500, { ok: false, error: 'could not persist provider config: ' + String(e?.message || e) });
        return;
      }
      if (prevDefault !== defaultModeName) {
        logEvent({ event: 'mode_switch', from: prevDefault, to: defaultModeName, by: 'provider-delete' });
      }
      logEvent({ event: 'provider_deleted', name: providerName });
      apps.syncSoon();
      sendJson(res, 200, { ok: true, removed: providerName, ...publicModeInfo() });
      return;
    }
    res.writeHead(405, { Allow: 'GET, POST, DELETE', 'Content-Type': 'application/json; charset=utf-8' });
    res.end(JSON.stringify({ ok: false, error: 'method not allowed' }));
    return;
  }

  const trying = /^\/__chatflowai\/try\/([0-9a-f]{8})(\/(?:m\/[^/]+\/)?v1\/(?:chat\/completions|responses|messages))$/.exec(urlPath);
  if (trying) {
    if (!isLoopbackSocket(req) || req.method !== 'POST' || !String(req.headers['content-type'] || '').toLowerCase().includes('application/json') || running.has(trying[1])) {
      sendJson(res, 403, { ok: false, error: 'the playground can only be used in the Plaz Proxy window' });
      return;
    }
    req.url = trying[2];
  }

  const checking = /^\/__chatflowai\/fp\/([0-9a-f]{32})(\/m\/[^/]+\/v1\/(?:chat\/completions|responses|messages))$/.exec(urlPath);
  if (checking) {
    if (!isLoopbackSocket(req) || req.method !== 'POST' || !fingerprint.allows(checking[1])) {
      sendJson(res, 403, { ok: false, error: 'no fingerprint check is running' });
      return;
    }
    req.url = checking[2];
  }

  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }

  // Resolve the proxy mode for this request:
  //   /m/<mode>/v1/... -> explicit mode (used by Codex provider profiles)
  //   anything else    -> default mode
  const app = trying ? { id: 'try', url: req.url } : checking ? { id: 'fp', url: req.url } : appOf(req);
  const pinned = pinnedMode(app.id);
  let requestMode = pinned || defaultMode();
  let routeUrl = app.url;
  req.url = routeUrl;
  const modeMatch = /^\/m\/([^/]+)(\/v1(?:\/.*)?)(\?.*)?$/.exec(routeUrl);
  if (modeMatch) {
    let modeName;
    try {
      modeName = decodeURIComponent(modeMatch[1]);
    } catch {
      modeName = modeMatch[1];
    }
    const found = getMode(modeName);
    if (!found) {
      sendJson(res, 404, {
        error: {
          message: `unknown proxy mode "${modeName}"`,
          type: 'invalid_request_error',
          available: cfg.upstreams.map((u) => u.name),
        },
      });
      return;
    }
    requestMode = found;
    routeUrl = modeMatch[2] + (modeMatch[3] || '');
    req.url = routeUrl;
  }
  const gemini = readGeminiPath(routeUrl);
  let chosen = false;

  if (!requestMode) {
    sendJson(res, 503, { error: { type: 'invalid_request_error', code: 'setup_needed', message: 'Plaz Proxy has no provider yet. Open the Plaz Proxy app and add one.' } });
    return;
  }

  const refusesKey = () => {
    if (!cfg.clientKey || !requestMode.bearerToken || trying || checking || hasValidClientKey(req)) return false;
    wrongKey = { at: Date.now(), app: app.id };
    logEvent({ event: 'client_key_rejected', path: urlPath.slice(0, 200), mode: requestMode.name });
    sendJson(res, 401, { error: { type: 'invalid_request_error', code: 'invalid_client_key', message: 'Wrong or missing Plaz Proxy client key. Use the clientKey value from config.json as the API key in your app, or copy it from Settings in the Plaz Proxy app.' } });
    return true;
  };
  if (refusesKey()) return;


  const stats = {
    id: trying?.[1] || crypto.randomBytes(4).toString('hex'),
    t0: nowMs(),
    startedMs: Date.now(),
    method: req.method,
    path: routeUrl.split('?')[0],
    app: app.id || undefined,
    mode: requestMode.name,
    upstream: requestMode.name,
    stream: false,
    model: '',
    upstreamModel: '',
    attempts: 0,
    retries: 0,
    statuses: [],
    tried: [],
    tHeaders: null,
    headerMs: null,
    tFirstContent: null,
    bytesToClient: 0,
    outcome: null,
  };
  running.set(stats.id, stats);
  stoppers.set(stats.id, () => {
    if (stats.stopped || res.writableEnded) return false;
    stats.stopped = true;
    rememberStop(stats);
    sendStopped(stats, res);
    clientAbort.abort();
    return true;
  });

  const clientAbort = new AbortController();
  const onResClose = () => {
    if (!res.writableEnded) clientAbort.abort();
  };
  res.on('close', onResClose);

  counters.requests++;

  try {
    let bodyBuf;
    try {
      bodyBuf = await readRequestBody(req, cfg.maxBodyBytes);
      const encoding = String(req.headers['content-encoding'] || '').trim().toLowerCase();
      if (encoding && bodyBuf.length) {
        const decoded = encoding === 'identity' ? bodyBuf : await decodeRequestBody(bodyBuf, encoding, cfg.maxBodyBytes);
        if (decoded) {
          bodyBuf = decoded;
          delete req.headers['content-encoding'];
        }
      }
    } catch (e) {
      if (e.code === 'BODY_TOO_LARGE') {
        sendJson(res, 413, { error: { message: 'request body too large for chatflowai-proxy', type: 'invalid_request_error' } });
      } else {
        sendJson(res, 400, { error: { message: 'failed to read request body', type: 'invalid_request_error' } });
      }
      stats.outcome = 'bad_request';
      return;
    }

    if (gemini && req.method === 'POST') {
      try {
        const json = JSON.parse(bodyBuf.toString('utf8') || '{}');
        if (gemini.action === 'countTokens') {
          stats.outcome = 'ok';
          sendJson(res, 200, { totalTokens: guessTokens(json.generateContentRequest || json) });
          return;
        }
        bodyBuf = Buffer.from(JSON.stringify({ ...json, model: gemini.model, stream: gemini.action === 'streamGenerateContent' }));
      } catch {
        sendJson(res, 400, { error: { code: 400, message: 'invalid JSON body', status: 'INVALID_ARGUMENT' } });
        stats.outcome = 'bad_request';
        return;
      }
      req.url = gemini.url;
      routeUrl = gemini.url;
    }
    if (/\/messages\/count_tokens(\?|$)/.test(routeUrl) && ['chat', 'responses'].includes(requestMode.api || (supportOf(requestMode).messages === false ? speaksOf(requestMode) || 'chat' : ''))) {
      let json = null;
      try {
        json = JSON.parse(bodyBuf.toString('utf8'));
      } catch {}
      stats.outcome = 'ok';
      sendJson(res, 200, { input_tokens: guessTokens(json) });
      return;
    }

    const normalized = req.method === 'POST' && bodyBuf.length ? normalizeRequestBody(bodyBuf) : { buf: bodyBuf, fallbacks: [] };
    bodyBuf = normalized.buf;
    if (stats.stopped) return;
    if (req.method === 'POST' && bodyBuf.length) stats.bodyId = crypto.createHash('sha256').update(`${stats.app || ''}\n${stats.path}\n`).update(bodyBuf).digest('hex');
    if (stats.bodyId && wasStopped(stats.bodyId)) {
      stats.stopped = true;
      sendStopped(stats, res);
      return;
    }
    const read = parseStreamFlag(req.method, routeUrl, bodyBuf);
    if (read.isJson && read.model.includes('@') && !listedBy(requestMode, read.model)) {
      const picked = splitProvider(read.model, cfg.upstreams.map((m) => m.name));
      const rewritten = picked && rewriteBodyModel(bodyBuf, picked.model);
      if (rewritten) {
        bodyBuf = rewritten.buf;
        read.model = picked.model;
        requestMode = getMode(picked.provider);
        chosen = true;
        stats.mode = requestMode.name;
        stats.upstream = requestMode.name;
        if (refusesKey()) {
          stats.outcome = 'bad_request';
          return;
        }
      } else if (app.id === 'codex' && freshLists.has(listId(requestMode)) && !/@(\d{8}|default|latest)$/.test(read.model)) {
        const gone = read.model.slice(read.model.lastIndexOf('@') + 1);
        const message = `Plaz has no provider called "${gone}" any more. Pick another model in Codex.`;
        stats.outcome = 'bad_request';
        stats.model = read.model;
        stats.blockReason = message;
        stats.httpStatusToClient = 400;
        refuse(req, res, { type: 'invalid_request_error', code: 'unknown_provider', message });
        return;
      }
    }
    const real = read.isJson ? namedModel(requestMode, read.model) || cfg.upstreams.map((m) => namedModel(m, read.model)).find(Boolean) : '';
    if (real) {
      const rewritten = rewriteBodyModel(bodyBuf, real);
      if (rewritten) {
        bodyBuf = rewritten.buf;
        read.model = real;
      }
    }
    const { isStreaming, model, isJson, effort } = read;
    stats.stream = isStreaming;
    stats.model = model;
    stats.effort = effort || undefined;
    stats.askedEffort = stats.effort;
    stats.mode = requestMode.name;
    stats.upstream = requestMode.name;

    // Resolve the model that WILL actually be sent upstream (optional fixed
    // override or alias rewrite). Build the rewritten body first so policy
    // checks exactly what a real upstream request would contain.
    const hasPostBody = req.method === 'POST' && bodyBuf.length > 0;
    const isCompressed = hasPostBody && !!req.headers['content-encoding'];
    const isUpload = /^(multipart\/|application\/octet-stream|application\/x-www-form-urlencoded|audio\/|image\/|video\/)/i.test(String(req.headers['content-type'] || '').trim());
    let wantedModel = model;
    const standIn = isJson && !isCompressed && model ? await standInFor(requestMode, model, stats.app) : '';
    const swappedBody = standIn ? rewriteBodyModel(bodyBuf, standIn) : null;
    if (swappedBody) {
      bodyBuf = swappedBody.buf;
      wantedModel = standIn;
      stats.standIn = true;
    }
    const effectiveInputModel = isCompressed ? '' : wantedModel;
    const aliasTarget = resolveAlias(requestMode.modelAliases, effectiveInputModel);
    const targetModel = requestMode.model || aliasTarget || '';
    let outBody = bodyBuf;
    let upstreamModel = effectiveInputModel;
    if (targetModel && bodyBuf.length && !isCompressed) {
      const rewritten = rewriteBodyModel(bodyBuf, targetModel);
      if (rewritten) {
        outBody = rewritten.buf;
        upstreamModel = rewritten.model;
      }
    }

    // Strict model policy (no silent fallback): check both what Codex asked
    // for AND what is about to be sent upstream (fixed model / alias target).
    // Rejections discard the rewritten body and send nothing upstream.
    let decision = policyForModel(requestMode, effectiveInputModel, upstreamModel, {
      hasBody: hasPostBody,
      hasJsonBody: isJson && !isCompressed,
      unreadable: hasPostBody && (isCompressed || (!isJson && !isUpload)),
    });
    for (const fallback of decision.allowed ? normalized.fallbacks : []) {
      const check = policyForModel(requestMode, fallback, fallback);
      if (check.allowed) continue;
      decision = { ...check, rule: 'fallback_blocked', matched: check.matched || fallback };
      break;
    }
    if (!decision.allowed) {
      stats.outcome = decision.outcome;
      stats.httpStatusToClient = 400;
      stats.policyRule = decision.rule;
      stats.policyCode = decision.code;
      stats.blockedBy = decision.matched || undefined;
      stats.statuses.push('400');
      const message = modelBlockedMessage(requestMode, model, upstreamModel, decision);
      stats.blockReason = message;
      logEvent({
        id: stats.id,
        event: 'model_blocked',
        mode: requestMode.name,
        model: model || '',
        upstreamModel: upstreamModel || targetModel || '',
        rule: decision.rule,
        matched: decision.matched || undefined,
        code: decision.code,
        path: stats.path,
        message,
      });
      refuse(req, res, { code: decision.code, type: 'invalid_request_error', message, rule: decision.rule, mode: requestMode.name, model: model || null });
      return;
    }
    stats.upstreamModel = upstreamModel;

    const requestPath = String(req.url).split('?')[0];
    stats.usageExpected = /\/(chat\/completions|completions|responses|messages|embeddings|gemini)$/.test(requestPath);
    const stoppedBy = stats.usageExpected ? spending.gate() : () => null;
    let restorer = null;
    if (secrets.isOn() && stats.usageExpected && isJson && !isCompressed && stats.app !== 'fp') {
      const hidden = secrets.hide(JSON.parse(outBody.toString('utf8')));
      if (hidden.count) {
        outBody = Buffer.from(JSON.stringify(hidden.json));
        stats.hidden = { count: hidden.count, kinds: hidden.kinds };
        restorer = secrets.streamRestorer();
      }
    }
    if (stats.usageExpected) traffic.started();
    if (stats.usageExpected && !['fp', 'try'].includes(stats.app)) stats.chat = chatOf(req, outBody);
    const route = await routing.createRoute({
      mode: requestMode,
      body: outBody,
      wanted: upstreamModel,
      allowBackup: !modeMatch && !chosen && stats.usageExpected && !isCompressed,
      share: !pinned && !chosen,
      session: ['off', 'requests'].includes(cfg.sharing || 'off') ? '' : stats.chat,
      overLimit: (provider, m) => stoppedBy(provider, [m, ...normalized.fallbacks]),
    });
    const limit = route.onBackup ? null : route.stopped;
    if (limit) {
      const message = spending.message(limit);
      stats.outcome = 'spending_limit';
      stats.httpStatusToClient = 400;
      stats.blockReason = message;
      stats.statuses.push('400');
      refuse(req, res, { type: 'invalid_request_error', code: 'spending_limit', message });
      return;
    }
    stats.route = route;
    if (stats.stopped) return;
    if (isStreaming) await relayStreaming({ stats, clientAbort, route, restorer }, req, res);
    else await relayBuffered({ stats, clientAbort, route, restorer }, req, res);
  } catch (e) {
    stats.outcome = 'unhandled_error';
    stats.error = String(e?.stack || e).slice(0, 500);
    if (!res.headersSent) sendJson(res, 500, { error: { message: 'chatflowai-proxy internal error', type: 'proxy_error' } });
    else {
      try {
        res.end();
      } catch {}
    }
  } finally {
    res.off('close', onResClose);
    running.delete(stats.id);
    stoppers.delete(stats.id);
    if (stats.stopped) {
      stats.outcome = 'stopped_by_you';
      stats.error = undefined;
    }
    if (wrongKey && wrongKey.app === app.id) wrongKey = null;
    const setup = monitor.snapshot();
    if (stats.outcome === 'ok' && stats.usageExpected && stats.method === 'POST') lastAnswer.set(stats.mode, Date.now());
    const recheck = () => {
      diagnose.forget(stats.mode);
      monitor.soon();
    };
    if (stats.outcome === 'retry_limit_reached' || (stats.outcome === 'upstream_error_relayed' && [401, 402, 403].includes(stats.httpStatusToClient))) {
      if (setup.state === 'ok' && Date.now() - Date.parse(setup.checkedAt) > 60_000) recheck();
    } else if (stats.outcome === 'ok' && setup.items.some((i) => i.state === 'bad' && i.area === 'provider' && i.id.split(':')[1] === stats.mode) && Date.now() - Date.parse(setup.checkedAt) > 30_000) recheck();
    if (stats.outcome === 'retry_limit_reached') alerts.send('failed', stats.mode, 'A request failed', `${stats.mode} did not answer after ${stats.attempts} attempt${stats.attempts === 1 ? '' : 's'}.`);
    stats.mismatch = isMismatch(stats) || undefined;
    recordUsage(stats);
    if (cfg.spending?.limits.length && stats.usage) {
      const before = monitor.snapshot().items.filter((i) => i.area === 'spending').map((i) => i.id.slice(9)).sort().join();
      if (spending.afterRequest().sort().join() !== before) monitor.soon();
    }
    scoreRequest(stats);
    if (stats.usage) traffic.finished(stats.usage.input + stats.usage.output);
    noteChat(stats.chat, stats);
    const summary = compactSummary(stats);
    if (['ok', 'non_stream_passthrough'].includes(summary.outcome) && stats.mode && !['fp', 'try'].includes(stats.app) && !stats.standIn && stats.upstreamModel) {
      lastModels.set(stats.mode, stats.upstreamModel);
      lastModels.set(`${stats.mode}\n${stats.app || ''}`, stats.upstreamModel);
    }
    lastSummary = summary;
    if (summary.outcome === 'ok' || summary.outcome === 'non_stream_passthrough') counters.ok++;
    else if (!['client_disconnected', 'model_blocked', 'model_not_allowed', 'model_required', 'model_swapped', 'spending_limit', 'stopped_by_you'].includes(summary.outcome)) counters.errors++;
    if (summary.retries > 0) counters.retriedRequests++;
    counters.retriesTotal += summary.retries || 0;
    logEvent({ event: 'request', ...summary });
  }
}

server.keepAliveTimeout = 75000;
server.headersTimeout = 80000;
server.requestTimeout = 0; // long-running streamed generations / retries

server.on('error', (e) => {
  logEvent({ event: 'server_error', code: e.code, message: e.message });
  console.error(`chatflowai-proxy: ${e.code || ''} ${e.message}`);
  process.exit(1);
});

server.listen(cfg.port, cfg.host, () => {
  const info = publicModeInfo();
  const modeList = info.modes.map((m) => `${m.name}${m.model ? ` (${m.model})` : ''}`).join(', ');
  const msg = `Plaz Proxy v${VERSION} (@plazisthechosen.) listening on http://${cfg.host}:${cfg.port} -> ${info.mode ? `mode ${info.mode} ${info.upstream}` : 'no provider yet'}${info.model ? ` [model ${info.model}]` : ''} (source: ${cfg.configSource || 'unknown'}; modes: ${modeList})`;
  console.log(msg);
  logEvent({ event: 'start', msg, pid: process.pid, port: cfg.port, configSource: cfg.configSource || null, mode: info.mode, upstream: info.upstream, model: info.model, modes: info.modes });
});

setTimeout(() => apps.syncSoon(), 1500).unref();
setInterval(() => apps.noticeCodex(), 5000).unref();
setInterval(() => apps.noticeReplaced(), Number(process.env.CHATFLOWAI_NOTICE_MS) || 2000).unref();

setInterval(() => {
  if (cfg.watchModels === true) for (const mode of cfg.upstreams) fetchModelList(mode, 6 * 60 * 60_000).catch(() => {});
}, 30 * 60_000).unref();

if (cfg.checkForUpdates && updater.info().configured) {
  setTimeout(updater.check, 20_000).unref();
  setInterval(updater.check, 24 * 60 * 60_000).unref();
}

function shutdown(sig) {
  usageStore.flush();
  scores.flush();
  logEvent({ event: 'stop', signal: sig });
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 2000).unref();
}
process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
