// apps.mjs - src/apps.mjs - connects Codex, OpenCode, Claude Code, Claude Desktop and Gemini CLI to Plaz and keeps them in sync
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { createKeeper } from './keeper.mjs';
import { spawnSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { NOT_CHAT, splitProvider } from './codexmodels.mjs';

const CODEX_PROVIDER = 'plaz';
const OLD_PROVIDER = 'abdo';
const CLAUDE_VARS = ['ANTHROPIC_BASE_URL', 'ANTHROPIC_AUTH_TOKEN', 'CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY'];
const CLAUDE_FAMILIES = ['OPUS', 'SONNET', 'HAIKU', 'FABLE'];
const CLAUDE_PICKS = ['ANTHROPIC_MODEL', ...CLAUDE_FAMILIES.map((f) => `ANTHROPIC_DEFAULT_${f}_MODEL`)];
const CLAUDE_SKILLS = CLAUDE_FAMILIES.map((f) => `ANTHROPIC_DEFAULT_${f}_MODEL_SUPPORTED_CAPABILITIES`);
const CLAUDE_MODEL = /(^|[/.])claude-(?:.*-)?(sonnet|opus|haiku|fable|mythos)\b/i;
const MODELS_TTL_MS = 10 * 60_000;

const OWN_LIST_ONLY = /^0\.(\d{1,2}|1[0-5]\d)\./;
const CATALOG_LINE = /^\s*model_catalog_json\s*=/;
const CATALOG_FILE = 'plaz-models.json';
export const APP_NAMES = { codex: 'Codex', opencode: 'OpenCode', claude: 'Claude Code', desktop: 'Claude Desktop', gemini: 'Gemini CLI', harness: 'DeepSeek Harness', tools: 'Command line tools' };
const BLOCK_START = '# >>> Plaz Proxy (managed, do not edit)';
const BLOCK_END = '# <<< Plaz Proxy';

const env = (name) => (process.env[name] || '').trim();
const home = () => env('USERPROFILE') && process.platform === 'win32' ? env('USERPROFILE') : os.homedir();
const exists = (file) => !!file && fs.existsSync(file);

export const appPaths = {
  codexDir: () => env('CODEX_HOME') || path.join(home(), '.codex'),
  codexConfig: () => path.join(appPaths.codexDir(), 'config.toml'),
  claudeDir: () => env('CLAUDE_CONFIG_DIR') || path.join(home(), '.claude'),
  claudeSettings: () => path.join(appPaths.claudeDir(), 'settings.json'),
  openCodeConfig: () => path.join(env('XDG_CONFIG_HOME') || path.join(home(), '.config'), 'opencode', 'opencode.json'),
  openCodeAuth: () => path.join(env('XDG_DATA_HOME') || path.join(home(), '.local', 'share'), 'opencode', 'auth.json'),
  geminiDir: () => path.join(env('GEMINI_CLI_HOME') || home(), '.gemini'),
  geminiEnv: () => path.join(appPaths.geminiDir(), '.env'),
  geminiSettings: () => path.join(appPaths.geminiDir(), 'settings.json'),
  harnessDir: () => env('DSH_HOME') || path.join(home(), '.dsh'),
  harnessPackages() {
    const roots = process.platform === 'win32'
      ? [path.join(env('APPDATA') || path.join(home(), 'AppData', 'Roaming'), 'npm', 'node_modules')]
      : ['/usr/local/lib/node_modules', '/usr/lib/node_modules', path.join(home(), '.npm-global', 'lib', 'node_modules')];
    const cache = path.join(process.platform === 'win32' ? path.join(env('LOCALAPPDATA') || path.join(home(), 'AppData', 'Local'), 'npm-cache') : path.join(home(), '.npm'), '_npx');
    if (exists(cache)) for (const name of fs.readdirSync(cache)) roots.push(path.join(cache, name, 'node_modules'));
    return roots.map((root) => path.join(root, '@deepseek-ai', 'dsh', 'package.json')).filter(exists);
  },
  antigravity() {
    const local = env('LOCALAPPDATA') || path.join(home(), 'AppData', 'Local');
    return [path.join(home(), '.antigravity'), path.join(home(), '.gemini', 'antigravity'), ...(process.platform === 'win32' ? [path.join(local, 'Programs', 'Antigravity'), path.join(local, 'antigravity')] : ['/Applications/Antigravity.app'])];
  },
  desktopDirs() {
    if (process.platform === 'win32') {
      const roaming = env('APPDATA') || path.join(home(), 'AppData', 'Roaming');
      const local = env('LOCALAPPDATA') || path.join(home(), 'AppData', 'Local');
      return { normal: path.join(roaming, 'Claude'), gateway: path.join(local, 'Claude-3p'), programs: [path.join(local, 'AnthropicClaude'), path.join(local, 'Packages')] };
    }
    if (process.platform === 'darwin') {
      const support = path.join(home(), 'Library', 'Application Support');
      return { normal: path.join(support, 'Claude'), gateway: path.join(support, 'Claude-3p'), programs: ['/Applications/Claude.app'] };
    }
    const config = env('XDG_CONFIG_HOME') || path.join(home(), '.config');
    return { normal: path.join(config, 'Claude'), gateway: path.join(config, 'Claude-3p'), programs: [] };
  },
};

export const REPAIR_PAUSE_MS = Number(process.env.CHATFLOWAI_REPAIR_PAUSE_MS) || 60_000;

export function appError(message, httpStatus = 409) {
  return Object.assign(new Error(message), { httpStatus });
}

export function readAppFile(file) {
  try {
    return fs.readFileSync(file, 'utf8');
  } catch (e) {
    if (e.code === 'ENOENT' || e.code === 'ENOTDIR') return '';
    throw appError(`Could not read ${file} (${e.code || e.name}).`, 500);
  }
}

export function readJsonAppFile(file) {
  const text = readAppFile(file);
  if (!text.trim()) return { text, json: {} };
  let json;
  try {
    json = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw appError(`${file} has comments or errors in it, so it was left alone. Add the base URL and client key there by hand.`);
  }
  if (!json || typeof json !== 'object' || Array.isArray(json)) throw appError(`${file} is not in the expected format, so it was left alone.`);
  return { text, json };
}

function writeAppFile(file, text, backup) {
  if (readAppFile(file) === text) return false;
  if (preview) {
    preview.changed = true;
    return true;
  }
  fs.mkdirSync(path.dirname(file), { recursive: true });
  if (backup) fs.writeFileSync(`${file}.before-plaz`, backup, { mode: 0o600 });
  const target = fs.existsSync(file) ? fs.realpathSync(file) : file;
  const tmp = `${target}.plaz-tmp`;
  fs.writeFileSync(tmp, text, { mode: 0o600 });
  fs.renameSync(tmp, target);
  return true;
}

let preview = null;

const toJson = (json) => JSON.stringify(json, null, 2) + '\n';

function sectionStarts(lines) {
  const starts = new Set();
  let quote = '';
  let depth = 0;
  lines.forEach((line, n) => {
    if (!quote && !depth && /^\s*\[/.test(line)) {
      starts.add(n);
      return;
    }
    for (let i = 0; i < line.length; i++) {
      if (quote) {
        if (quote[0] === '"' && line[i] === '\\') i++;
        else if (line.startsWith(quote, i)) {
          i += quote.length - 1;
          quote = '';
        }
      } else if (line.startsWith('"""', i) || line.startsWith("'''", i)) {
        quote = line.slice(i, i + 3);
        i += 2;
      } else if (line[i] === '"' || line[i] === "'") quote = line[i];
      else if (line[i] === '#') break;
      else if (line[i] === '[') depth++;
      else if (line[i] === ']') depth = Math.max(0, depth - 1);
    }
    if (quote.length === 1) quote = '';
  });
  return starts;
}

export function splitToml(text) {
  const lines = text.replace(/^\uFEFF/, '').split(/\r?\n/);
  const starts = sectionStarts(lines);
  const first = starts.size ? Math.min(...starts) : lines.length;
  const top = lines.slice(0, first);
  const blocks = [];
  for (let n = first; n < lines.length; n++) {
    const line = lines[n];
    if (starts.has(n)) {
      const id = /^\s*\[\s*model_providers\s*\.\s*(?:"([^"]*)"|'([^']*)'|([A-Za-z0-9_-]+))/.exec(line);
      blocks.push({ id: id ? id[1] ?? id[2] ?? id[3] : null, lines: [] });
    }
    blocks.at(-1).lines.push(line);
  }
  const named = (id) => blocks.some((b) => b.id === id && b.lines.some((l) => /^\s*name\s*=\s*"(?:Abdo Proxy|Plaz Proxy(?: \([^"]*\))?)"\s*$/.test(l)));
  const hadBlock = blocks.some((b) => b.id === CODEX_PROVIDER);
  const hadOldBlock = named(OLD_PROVIDER);
  const isOwn = (id) => id === CODEX_PROVIDER || (id === OLD_PROVIDER && hadOldBlock) || (!!id?.startsWith('plaz-') && named(id));
  const body = blocks.filter((b) => !isOwn(b.id)).flatMap((b) => b.lines);
  const own = new Set(blocks.map((b) => b.id).filter(isOwn));
  const at = top.findIndex((line) => /^\s*model_provider\s*=/.test(line));
  const provider = at < 0 ? null : (/=\s*["']([^"']*)["']/.exec(top[at])?.[1] ?? null);
  const ownText = blocks.filter((b) => isOwn(b.id)).flatMap((b) => b.lines).join('\n');
  return { top, body, at, provider, ownText, hadBlock, hadOldBlock, own, isOurs: own.has(provider) };
}

export function readCodexProviders(text) {
  const { body, top } = splitToml(text);
  const found = new Map();
  let id = null;
  for (const line of body) {
    const header = /^\s*\[\s*model_providers\s*\.\s*(?:"([^"]*)"|'([^']*)'|([A-Za-z0-9_-]+))\s*\]/.exec(line);
    if (header) {
      id = header[1] ?? header[2] ?? header[3];
      found.set(id, {});
    } else if (/^\s*\[/.test(line)) id = null;
    else if (id) {
      const pair = /^\s*([A-Za-z0-9_-]+)\s*=\s*(?:"((?:[^"\\]|\\.)*)"|'([^']*)')/.exec(line);
      if (pair) found.get(id)[pair[1]] = pair[3] ?? pair[2].replace(/\\(["\\])/g, '$1');
    }
  }
  const model = top.map((l) => /^\s*model\s*=\s*["']([^"']+)["']/.exec(l)?.[1]).find(Boolean) || '';
  return { providers: found, model };
}

function onPath(name) {
  const suffixes = process.platform === 'win32' ? ['.exe', '.cmd', '.bat', ''] : [''];
  return (process.env.PATH || '').split(path.delimiter).filter(Boolean).some((dir) => suffixes.some((s) => exists(path.join(dir, name + s))));
}

function desktopManaged() {
  if (process.platform === 'win32') {
    return ['HKLM', 'HKCU'].some((hive) => {
      const r = spawnSync('reg.exe', ['query', `${hive}\\SOFTWARE\\Policies\\Claude`], { encoding: 'utf8', windowsHide: true, timeout: 5000 });
      return !r.error && r.status === 0 && /\b(inference|bootstrap)\w*\s+REG_/i.test(r.stdout || '');
    });
  }
  if (process.platform === 'darwin') return exists('/Library/Managed Preferences/com.anthropic.claudefordesktop.plist') || exists(`/Library/Managed Preferences/${os.userInfo().username}/com.anthropic.claudefordesktop.plist`);
  return exists('/etc/claude-desktop/managed-settings.json');
}

function codexSignedIn() {
  try {
    const { tokens } = JSON.parse(readAppFile(path.join(appPaths.codexDir(), 'auth.json')));
    return !!(tokens?.access_token && tokens.refresh_token);
  } catch {
    return false;
  }
}

function codexVersion() {
  try {
    let dir = path.join(appPaths.codexDir(), 'sessions');
    for (let depth = 0; depth < 3; depth++) dir = path.join(dir, fs.readdirSync(dir).filter((n) => /^\d+$/.test(n)).sort().at(-1));
    const newest = fs.readdirSync(dir).filter((n) => n.endsWith('.jsonl')).sort().at(-1);
    const fd = fs.openSync(path.join(dir, newest), 'r');
    try {
      const start = Buffer.alloc(8192);
      const size = fs.readSync(fd, start, 0, start.length, 0);
      return /"cli_version"\s*:\s*"([^"]+)"/.exec(start.toString('utf8', 0, size))?.[1] || '';
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return '';
  }
}

export function createApps(deps) {
  const { port, clientKey, providers, active, usableModels, previous, log } = deps;
  const savePrevious = (value) => { if (!preview) deps.savePrevious(value); };
  const changed = new Map();
  let codexList = null;
  const localKey = () => clientKey() || 'local-plaz';
  const labelFor = (mode, model) => deps.labelFor?.(mode, model) || model;
  const origin = () => `http://127.0.0.1:${port()}`;
  const labelOf = (mode) => `${mode.name} (Plaz)`;
  const providerUrl = (mode) => `${origin()}/m/${encodeURIComponent(mode.name)}/v1`;
  const appUrl = (id) => `${origin()}/a/${id}`;
  const lists = new Map();
  const notes = new Map();

  async function modelsOf(mode, { fresh = false } = {}) {
    const key = `${mode.name}\n${mode.baseUrl}\n${mode.bearerToken || ''}`;
    const known = lists.get(key);
    if (!fresh && known && Date.now() - known.at < MODELS_TTL_MS) return usableModels(mode, known.ids);
    let ids = null;
    try {
      ids = await deps.listModels(mode);
    } catch {}
    if (ids?.length) lists.set(key, { at: Date.now(), ids });
    return usableModels(mode, ids?.length ? ids : known?.ids || []);
  }

  function mainModel(mode, ids) {
    if (ids.includes(mode.model)) return mode.model;
    const last = deps.lastModel?.(mode);
    if (ids.includes(last)) return last;
    const score = (id) => {
      const name = id.split('/').at(-1);
      if (NOT_CHAT.test(name)) return -1000;
      return (/mini|nano|lite|luna|flash|small|instant|haiku|air/i.test(name) ? -100 : 0) + Math.min(99, Number(/(\d+(?:\.\d+)?)/.exec(name)?.[1]) || 0);
    };
    return [...ids].sort((a, b) => score(b) - score(a))[0];
  }

  const codex = {
    connected: () => splitToml(readAppFile(appPaths.codexConfig())).isOurs,
    installed: () => ['config.toml', 'auth.json', 'sessions', 'history.jsonl', 'version.json'].some((f) => exists(path.join(appPaths.codexDir(), f))) || onPath('codex'),
    async write(connect) {
      const catalog = connect && !OWN_LIST_ONLY.test(codexVersion()) ? await deps.codexCatalog() : null;
      const file = appPaths.codexConfig();
      const text = readAppFile(file);
      const { top, body, at, provider, own, hadOldBlock, isOurs } = splitToml(text);
      const wasConnected = isOurs || provider === CODEX_PROVIDER;
      if (!connect && !wasConnected && !own.size) return false;
      const before = wasConnected ? previous('codex') : provider;
      const several = providers().length > 1 ? providers() : [];
      const extras = several.map((mode) => ({ id: `plaz-${mode.name}`, name: `Plaz Proxy (${mode.name})`, url: providerUrl(mode) }));
      const keep = wasConnected && extras.some((x) => x.id === provider) ? provider : CODEX_PROVIDER;
      const target = connect ? keep : before;
      if (connect || wasConnected) {
        const line = target ? `model_provider = ${JSON.stringify(target)}` : null;
        if (at >= 0) top.splice(at, 1, ...(line ? [line] : []));
        else if (line) top.unshift(line);
      }
      const names = providers().map((mode) => mode.name);
      const formerly = [...own].map((id) => /^plaz-(.+)$/.exec(id)?.[1]).filter(Boolean);
      const modelAt = top.findIndex((line) => /^\s*model\s*=/.test(line));
      const saved = /^(\s*model\s*=\s*)(["'])([^"']+)\2(.*)$/.exec(top[modelAt] || '');
      const picked = saved && splitProvider(saved[3], catalog ? formerly.filter((name) => !names.includes(name)) : [...new Set([...names, ...formerly])]);
      const visible = (catalog?.models || []).filter((m) => m.visibility === 'list').map((m) => m.slug);
      const wanted = picked?.model || saved?.[3];
      const inMenu = !wanted || !visible.length || visible.includes(wanted) ? wanted : [`${wanted}@${active('codex')?.name}`, ...names.map((name) => `${wanted}@${name}`), splitProvider(wanted, names)?.model].find((slug) => visible.includes(slug)) || wanted;
      if (saved && inMenu !== saved[3]) top[modelAt] = `${saved[1]}${JSON.stringify(inMenu)}${saved[4]}`;
      const entries = [{ id: CODEX_PROVIDER, name: 'Plaz Proxy', url: `${appUrl('codex')}/v1` }, ...(hadOldBlock ? [{ id: OLD_PROVIDER, name: 'Plaz Proxy', url: `${appUrl('codex')}/v1` }] : []), ...extras];
      const signedIn = connect && codexSignedIn();
      const catalogFile = path.join(appPaths.codexDir(), CATALOG_FILE);
      const catalogAt = top.findIndex((line) => CATALOG_LINE.test(line));
      const catalogLine = top[catalogAt] || '';
      const isOwnCatalog = catalogLine.includes(CATALOG_FILE);
      const theirs = isOwnCatalog ? previous('codexCatalog') || '' : catalogLine;
      if (catalogAt >= 0) top.splice(catalogAt, 1);
      if (catalog) top.splice(Math.max(0, top.findIndex((line) => /^\s*model_provider\s*=/.test(line))) + 1, 0, `model_catalog_json = ${JSON.stringify(catalogFile)}`);
      else if (theirs) {
        while (top.length && !top.at(-1).trim()) top.pop();
        top.push(theirs);
      }
      const block = connect
        ? entries.map(({ id, name, url }) => [
            `[model_providers.${/^[A-Za-z0-9_-]+$/.test(id) ? id : JSON.stringify(id)}]`,
            `name = ${JSON.stringify(name)}`,
            `base_url = ${JSON.stringify(url)}`,
            'wire_api = "responses"',
            `experimental_bearer_token = ${JSON.stringify(localKey())}`,
            `requires_openai_auth = ${signedIn}`,
            'supports_websockets = false',
            'request_max_retries = 2',
            'stream_max_retries = 2',
            'stream_idle_timeout_ms = 300000',
          ].join('\n')).join('\n\n')
        : '';
      const next = [top.join('\n').trim(), body.join('\n').trim(), block].filter(Boolean).join('\n\n') + '\n';
      if (connect && !wasConnected) savePrevious({ codex: before });
      if (catalog && !isOwnCatalog) savePrevious({ codexCatalog: theirs || null });
      const newList = !!catalog && writeAppFile(catalogFile, `${JSON.stringify({ models: catalog.models })}\n`);
      if (catalog && !preview) codexList = { tag: catalog.tag, count: visible.length, choose: providers().length > 1, at: fs.statSync(catalogFile).mtime.toISOString() };
      const restart = connect && wasConnected && [CATALOG_FILE, 'requires_openai_auth = true'].some((part) => text.includes(part) !== next.includes(part));
      const updated = writeAppFile(file, next.replace(/\n/g, text.includes('\r\n') ? '\r\n' : '\n'), wasConnected ? '' : text);
      if (!catalog && !preview) {
        codexList = null;
        fs.rmSync(catalogFile, { force: true });
      }
      return updated ? (restart ? 'restart' : true) : newList;
    },
  };

  const isClaudeConnected = (json) => [origin(), appUrl('claude')].includes(json.env?.ANTHROPIC_BASE_URL);
  const claude = {
    connected: () => isClaudeConnected(readJsonAppFile(appPaths.claudeSettings()).json),
    installed: () => ['settings.json', 'projects', 'history.jsonl', '.credentials.json'].some((f) => exists(path.join(appPaths.claudeDir(), f))) || onPath('claude'),
    async write(connect, options) {
      const file = appPaths.claudeSettings();
      const { text, json } = readJsonAppFile(file);
      const wasConnected = isClaudeConnected(json);
      if (!connect && !wasConnected) return false;
      const vars = { ...(json.env || {}) };
      const before = previous('claude') || {};
      if (connect) {
        const mode = active('claude');
        const ids = mode ? await modelsOf(mode, options) : [];
        const known = wasConnected ? before : {};
        const saved = { ...known, ...Object.fromEntries(CLAUDE_VARS.filter((k) => !(k in known)).map((k) => [k, vars[k] ?? null])) };
        if (ids.length && !ids.some((id) => CLAUDE_MODEL.test(id))) {
          const main = ids.includes(vars.ANTHROPIC_MODEL) ? vars.ANTHROPIC_MODEL : mainModel(mode, ids);
          for (const k of [...CLAUDE_PICKS, ...CLAUDE_SKILLS]) if (!(k in saved)) saved[k] = vars[k] ?? null;
          for (const k of CLAUDE_PICKS) if (!ids.includes(vars[k])) vars[k] = main;
          CLAUDE_SKILLS.forEach((k, i) => {
            if (levelsOf(vars[CLAUDE_PICKS[i + 1]])) vars[k] = 'effort,xhigh_effort,max_effort,thinking,adaptive_thinking';
            else delete vars[k];
          });
        } else if (ids.length) {
          for (const k of [...CLAUDE_PICKS, ...CLAUDE_SKILLS]) {
            if (!(k in saved)) continue;
            if (saved[k] != null) vars[k] = saved[k];
            else delete vars[k];
            delete saved[k];
          }
        }
        if (JSON.stringify(saved) !== JSON.stringify(previous('claude') || {})) savePrevious({ claude: saved });
        vars.ANTHROPIC_BASE_URL = appUrl('claude');
        vars.ANTHROPIC_AUTH_TOKEN = localKey();
        vars.CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY = '1';
      } else {
        for (const k of [...CLAUDE_VARS, ...[...CLAUDE_PICKS, ...CLAUDE_SKILLS].filter((name) => name in before)]) {
          if (before[k] != null) vars[k] = before[k];
          else if (k in before || k !== 'CLAUDE_CODE_ENABLE_GATEWAY_MODEL_DISCOVERY') delete vars[k];
        }
      }
      const next = { ...json, env: vars };
      if (!Object.keys(vars).length) delete next.env;
      return writeAppFile(file, toJson(next), wasConnected ? '' : text);
    },
  };

  const isOwnEntry = (id, entry) => id === 'plaz' || (id === 'abdo' && entry?.name === 'Abdo Proxy') || (id.startsWith('plaz-') && /^Plaz: | \(Plaz\)$/.test(entry?.name || ''));
  const isObject = (v) => !!v && typeof v === 'object' && !Array.isArray(v);
  const SHAPES = {
    provider: { settings: 'options', kind: 'npm', chat: '@ai-sdk/openai-compatible', responses: '@ai-sdk/openai', messages: '@ai-sdk/anthropic', model: (m) => ({ name: m }) },
    providers: { settings: 'settings', kind: 'package', chat: '@opencode/ai/providers/openai-compatible', responses: '@opencode/ai/providers/openai/responses', messages: '@opencode/ai/providers/anthropic', model: (m) => ({ name: m, modelID: m }) },
  };
  const LEVELS = ['none', 'low', 'medium', 'high', 'xhigh', 'max'];
  function levelsOf(model) {
    const match = /^gpt-(\d+)(?:[.-](\d{1,2})(?!\d))?(.*)$/i.exec(String(model).split('/').at(-1));
    if (!match || /image|audio|realtime|transcribe|tts|search|chat|embed/i.test(match[3])) return null;
    const version = Number(match[1]) * 100 + Number(match[2] || 0);
    const family = match[3].toLowerCase();
    if (version < 502) return null;
    if (/(^|-)pro(-|$)/.test(family)) return ['medium', 'high', 'xhigh'];
    if (version < 506) return LEVELS.slice(0, 5);
    const alwaysThinks = version >= 600 && (/astra|cyber/.test(family) || (/sol/.test(family) && version >= 601));
    return alwaysThinks ? LEVELS.slice(1) : LEVELS;
  }
  const levelSettings = (level, chat) => ({ reasoningEffort: level, ...(chat ? {} : { reasoningSummary: 'auto', include: ['reasoning.encrypted_content'] }) });
  const asVariants = (section, levels, chat) => (section === 'provider' ? Object.fromEntries(levels.map((v) => [v, levelSettings(v, chat)])) : levels.map((v) => ({ id: v, settings: levelSettings(v, chat) })));
  const withLevels = (section, model, definition, chat, claude = false) => {
    const levels = levelsOf(model);
    if (!levels) return definition;
    const { variants, ...plain } = definition;
    const ours = !variants || [true, false].some((kind) => JSON.stringify(variants) === JSON.stringify(asVariants(section, levels, kind)));
    if (ours && claude) return plain;
    return ours ? { ...plain, variants: asVariants(section, levels, chat) } : definition;
  };
  const sameUrl = (x, y) => String(x || '').replace(/\/+$/, '') === String(y || '').replace(/\/+$/, '');

  function linkedMode(section, id, entry, saved) {
    const settings = entry?.[SHAPES[section].settings] || {};
    const url = String(settings.baseURL || '');
    const own = new RegExp(`^http://(?:127\\.0\\.0\\.1|localhost):${port()}/m/([^/]+)/v1/?$`, 'i').exec(url);
    if (own) {
      let name = own[1];
      try {
        name = decodeURIComponent(name);
      } catch {}
      return { mode: name, baseUrl: '' };
    }
    const mode = url && providers().find((m) => sameUrl(m.baseUrl, url));
    if (!mode) return null;
    const ref = /^\{env:([^}]+)\}$/.exec(settings.apiKey || '');
    const key = ref ? env(ref[1]) : settings.apiKey || saved?.[id]?.key;
    return !key || /^\{/.test(key) || [mode.bearerToken, ...(mode.extraKeys || [])].includes(key) ? { mode: mode.name, baseUrl: mode.baseUrl } : null;
  }

  const refSlots = (json) => [[json, 'model', 'model'], [json, 'small_model', 'small_model'], ...['agent', 'command'].flatMap((group) => (isObject(json[group]) ? Object.keys(json[group]).filter((name) => isObject(json[group][name])).map((name) => [json[group][name], 'model', `${group}.${name}`]) : []))];
  const readRef = (ref) => {
    if (typeof ref === 'string' && ref.includes('/')) return { id: ref.slice(0, ref.indexOf('/')), model: ref.slice(ref.indexOf('/') + 1) };
    return isObject(ref) && ref.providerID ? { id: ref.providerID, model: ref.model ?? ref.modelID } : null;
  };
  const variantsOf = (definition) => (Array.isArray(definition?.variants) ? definition.variants.map((v) => v?.id) : Object.keys(definition?.variants || {}));
  const moveRef = (ref, id, definition) => {
    if (typeof ref === 'string') return `${id}/${readRef(ref).model}`;
    const next = { ...ref, providerID: id };
    if (next.variant && !variantsOf(definition).includes(next.variant)) delete next.variant;
    return next;
  };

  const opencode = {
    connected() {
      const { json } = readJsonAppFile(appPaths.openCodeConfig());
      return Object.keys(SHAPES).some((section) => isObject(json[section]) && Object.entries(json[section]).some(([id, entry]) => isOwnEntry(id, entry)));
    },
    installed: () => exists(path.dirname(appPaths.openCodeConfig())) || exists(path.dirname(appPaths.openCodeAuth())) || onPath('opencode'),
    async write(connect, options) {
      const file = appPaths.openCodeConfig();
      if (connect && !fs.existsSync(file) && fs.existsSync(`${file}c`)) {
        throw appError('OpenCode is set up with opencode.jsonc, which can hold comments, so it was left alone. Add the base URL and client key there by hand.');
      }
      const ownIn = (json) => Object.fromEntries(Object.keys(SHAPES).flatMap((section) => (isObject(json[section]) ? Object.entries(json[section]) : []).filter(([id, entry]) => isOwnEntry(id, entry)).map(([id, entry]) => [id, { section, entry }])));
      const own = ownIn(readJsonAppFile(file).json);
      const wasConnected = Object.keys(own).length > 0;
      if (!connect && !wasConnected) return false;
      const lists = new Map();
      if (connect) await Promise.all(providers().map(async (mode) => lists.set(mode.name, await modelsOf(mode, options))));

      const { text, json } = readJsonAppFile(file);
      const next = { $schema: 'https://opencode.ai/config.json', ...structuredClone(json) };
      const memory = previous('opencode');
      const taken = structuredClone(Array.isArray(memory?.entries) ? memory.entries : []);
      const refs = { ...(memory?.refs || {}) };
      const names = {};
      const modeOf = (item) => providers().find((m) => m.name === item.mode || (item.baseUrl && sameUrl(m.baseUrl, item.baseUrl)));
      let tookNew = false;

      let saved = {};
      try {
        saved = readJsonAppFile(appPaths.openCodeAuth()).json;
      } catch {}
      for (const section of Object.keys(SHAPES)) {
        if (!isObject(next[section])) continue;
        for (const [id, entry] of Object.entries(next[section])) {
          if (isOwnEntry(id, entry)) delete next[section][id];
          else {
            const link = connect ? linkedMode(section, id, entry, saved) : null;
            if (!link) continue;
            delete next[section][id];
            const at = taken.findIndex((t) => t.section === section && t.id === id);
            taken.splice(at < 0 ? taken.length : at, at < 0 ? 0 : 1, { section, id, entry, ...link });
            tookNew = true;
          }
        }
      }
      for (const item of taken) item.gone = connect ? !modeOf(item) : !!item.gone;

      const added = {};
      if (connect) {
        const several = providers().length > 1;
        const isBorrowed = (definition, mode) => taken.some((t) => modeOf(t) !== mode && Object.values(t.entry?.models || {}).some((d) => JSON.stringify(d) === JSON.stringify(definition)));
        const entry = (id, mode, name, baseURL) => {
          const template = taken.find((t) => !t.gone && modeOf(t) === mode);
          const section = template?.section || own[id]?.section || 'provider';
          const shape = SHAPES[section];
          const mine = own[id]?.section === section ? own[id].entry : null;
          let ids = lists.get(mode.name) || [];
          if (!ids.length) ids = usableModels(mode, Object.keys(template?.entry.models || mine?.models || {}));
          if (!ids.length) return;
          const before = Object.values(own).find((o) => o.section === section && o.entry.name === labelOf(mode))?.entry || (/ \(Plaz\)$/.test(mine?.name || '') ? null : mine);
          const kind = deps.speaks?.(mode) ? shape[deps.speaks(mode)] : template?.entry[shape.kind] || (before?.[shape.kind] === shape.responses ? shape.responses : shape.chat);
          const named = (m, definition) => {
            const label = labelFor(mode, m);
            if (label !== m) {
              names[id] = { ...(names[id] || {}), [m]: label };
              return { ...definition, name: label };
            }
            const wasNamed = memory?.names?.[id]?.[m];
            return wasNamed && definition.name === wasNamed ? { ...definition, name: template?.entry.models?.[m]?.name || m } : definition;
          };
          const reuse = (m) => (mine?.models?.[m] && !isBorrowed(mine.models[m], mode) ? mine.models[m] : null);
          added[id] = { section, entry: {
            ...(template?.entry || {}),
            [shape.kind]: kind,
            name,
            [shape.settings]: { ...(template?.entry[shape.settings] || {}), baseURL, apiKey: localKey() },
            models: Object.fromEntries(ids.map((m) => [m, withLevels(section, m, named(m, template?.entry.models?.[m] || reuse(m) || shape.model(m)), kind === shape.chat, kind === shape.messages)])),
          } };
        };
        const main = active('opencode');
        if (main) entry('plaz', main, labelOf(main), `${appUrl('opencode')}/v1`);
        if (own.abdo && added.plaz) added.abdo = { ...added.plaz, entry: { ...added.plaz.entry, name: 'Abdo Proxy' } };
        if (several) for (const mode of providers()) if (mode !== main) entry(`plaz-${mode.name}`, mode, labelOf(mode), providerUrl(mode));
        if (!Object.keys(added).length) {
          throw appError('The provider did not send a model list, which OpenCode needs. Add a model whitelist to the provider, then connect OpenCode again.');
        }
        for (const [id, item] of Object.entries(added)) next[item.section] = { ...(next[item.section] || {}), [id]: item.entry };

        for (const [holder, key, place] of refSlots(next)) {
          const ref = readRef(holder[key]);
          if (!ref) continue;
          if (added[ref.id]) {
            const { variant } = holder[key];
            const now = added[ref.id].entry.models[ref.model];
            if (variant && now && variantsOf(own[ref.id]?.entry.models?.[ref.model]).includes(variant) && !variantsOf(now).includes(variant)) delete holder[key].variant;
            continue;
          }
          const item = taken.find((t) => t.id === ref.id && !next.provider?.[ref.id] && !next.providers?.[ref.id]);
          if (!item && !own[ref.id]) continue;
          if (item && !(place in refs)) refs[place] = holder[key];
          const mode = item ? modeOf(item) : null;
          const target = [mode && `plaz-${mode.name}`, 'plaz'].find((id) => added[id]?.entry.models[ref.model]);
          if (target) holder[key] = moveRef(holder[key], target, added[target].entry.models[ref.model]);
          else delete holder[key];
        }
      } else {
        for (const item of taken) {
          if (item.gone || next[item.section]?.[item.id]) continue;
          next[item.section] = { ...(next[item.section] || {}), [item.id]: item.entry };
        }
        for (const [holder, key, place] of refSlots(next)) {
          const ref = readRef(holder[key]);
          const before = readRef(refs[place]);
          if (!ref || !own[ref.id]) continue;
          if (before && (next.provider?.[before.id] || next.providers?.[before.id])) holder[key] = refs[place];
          else delete holder[key];
        }
        for (const [place, value] of Object.entries(refs)) {
          const before = readRef(value);
          if (['model', 'small_model'].includes(place) && next[place] === undefined && before && (next.provider?.[before.id] || next.providers?.[before.id])) next[place] = value;
        }
      }
      for (const section of Object.keys(SHAPES)) if (isObject(next[section]) && !Object.keys(next[section]).length) delete next[section];

      const memoryNext = connect && (taken.length || Object.keys(refs).length || Object.keys(names).length) ? { entries: taken, refs, ...(Object.keys(names).length ? { names } : {}) } : null;
      if (JSON.stringify(memoryNext) !== JSON.stringify(memory ?? null)) savePrevious({ opencode: memoryNext });
      if (tookNew) {
        log({ event: 'app_entries_replaced', app: 'opencode', count: taken.length });
        if (wasConnected && !preview && text) fs.writeFileSync(`${file}.before-plaz-cleanup`, text, { mode: 0o600 });
      }
      return writeAppFile(file, toJson(next), wasConnected ? '' : text);
    },
  };

  const desktopFiles = () => {
    const { normal, gateway } = appPaths.desktopDirs();
    const library = path.join(gateway, 'configLibrary');
    return { library, meta: path.join(library, '_meta.json'), modes: { normal: path.join(normal, 'claude_desktop_config.json'), gateway: path.join(gateway, 'claude_desktop_config.json') } };
  };
  const desktopState = () => {
    const { meta, library } = desktopFiles();
    const { json } = readJsonAppFile(meta);
    const entry = (Array.isArray(json.entries) ? json.entries : []).find((e) => e?.name === 'Plaz Proxy' && /^[0-9a-f-]{36}$/i.test(e.id || ''));
    return { meta: json, entry, file: entry ? path.join(library, `${entry.id}.json`) : null, applied: !!entry && json.appliedId === entry.id };
  };
  const setDeploymentMode = (file, value) => {
    const { text, json } = readJsonAppFile(file);
    if ((json.deploymentMode ?? null) === value) return;
    const next = { ...json, deploymentMode: value };
    if (value == null) delete next.deploymentMode;
    writeAppFile(file, toJson(next), text);
  };
  const desktop = {
    connected: () => desktopState().applied,
    installed() {
      const { normal, gateway, programs } = appPaths.desktopDirs();
      if (exists(normal) || exists(gateway)) return true;
      return programs.some((dir) => (path.basename(dir) === 'Packages' ? exists(dir) && fs.readdirSync(dir).some((n) => /^Claude_/i.test(n)) : exists(dir)));
    },
    async write(connect, options = {}) {
      const { library, meta: metaFile, modes } = desktopFiles();
      const state = desktopState();
      if (!connect) {
        if (!state.entry) return false;
        const before = previous('desktop') || {};
        if (state.applied) for (const [which, file] of Object.entries(modes)) setDeploymentMode(file, before.modes?.[which] ?? null);
        const entries = state.meta.entries.filter((e) => e !== state.entry);
        const next = { ...state.meta, entries };
        if (state.applied) {
          if (before.appliedId && entries.some((e) => e.id === before.appliedId)) next.appliedId = before.appliedId;
          else delete next.appliedId;
        }
        writeAppFile(metaFile, toJson(next));
        fs.rmSync(state.file, { force: true });
        return true;
      }
      if (desktopManaged()) throw appError('Claude Desktop on this computer is managed by an organization, so Plaz left it alone.');
      const mode = active('desktop');
      const models = mode ? (await modelsOf(mode, options)).filter((id) => CLAUDE_MODEL.test(id)) : [];
      if (!models.length) {
        throw appError(`Claude Desktop only accepts Claude models, and ${mode ? `"${mode.name}"` : 'your provider'} does not list any.`);
      }
      const id = state.entry?.id || randomUUID();
      const file = path.join(library, `${id}.json`);
      if (!state.applied) {
        const deployment = Object.fromEntries(Object.entries(modes).map(([which, f]) => [which, readJsonAppFile(f).json.deploymentMode ?? null]));
        savePrevious({ desktop: { appliedId: state.meta.appliedId ?? null, modes: deployment } });
      }
      const current = readJsonAppFile(file).json;
      const known = new Map((Array.isArray(current.inferenceModels) ? current.inferenceModels : []).filter((m) => m?.name).map((m) => [m.name, m]));
      const changed = writeAppFile(file, toJson({
        ...current,
        inferenceProvider: 'gateway',
        inferenceGatewayBaseUrl: appUrl('desktop'),
        inferenceGatewayApiKey: localKey(),
        inferenceGatewayAuthScheme: 'bearer',
        inferenceModels: models.map((name) => known.get(name) || { name }),
      }));
      const { text } = readJsonAppFile(metaFile);
      const entries = (Array.isArray(state.meta.entries) ? state.meta.entries : []).filter((e) => e !== state.entry);
      writeAppFile(metaFile, toJson({ ...state.meta, appliedId: id, entries: [...entries, state.entry || { id, name: 'Plaz Proxy' }] }), state.entry ? '' : text);
      if (!state.applied) for (const file of Object.values(modes)) setDeploymentMode(file, '3p');
      return changed;
    },
  };

  const harnessVersion = () => appPaths.harnessPackages().flatMap((file) => {
    try {
      const [major, minor] = JSON.parse(fs.readFileSync(file, 'utf8')).version.split('.').map(Number);
      return [major * 1000 + minor];
    } catch {
      return [];
    }
  }).sort((a, b) => b - a)[0] ?? null;
  const harnessFiles = () => ({ patch: path.join(appPaths.harnessDir(), 'cordis.patch.yml'), vars: path.join(appPaths.harnessDir(), '.env') });
  const splitBlock = (text) => {
    const from = text.indexOf(BLOCK_START);
    const to = text.indexOf(BLOCK_END, from);
    if (from < 0 || to < 0) return { rest: text, block: '' };
    return { rest: text.slice(0, from) + text.slice(to + BLOCK_END.length).replace(/^\r?\n/, ''), block: text.slice(from, to) };
  };
  const harness = {
    connected: () => !!splitBlock(readAppFile(harnessFiles().patch)).block,
    installed: () => exists(appPaths.harnessDir()) || onPath('dsh') || appPaths.harnessPackages().length > 0,
    async write(connect, options) {
      const { patch, vars } = harnessFiles();
      const original = readAppFile(patch);
      const { rest, block } = splitBlock(original);
      const varsText = readAppFile(vars);
      const otherVars = varsText.replace(/^PLAZ_PROXY_KEY=.*(?:\r?\n|$)/gm, '');
      if (!connect) {
        if (!block) return false;
        if (rest.trim()) writeAppFile(patch, rest);
        else fs.rmSync(patch, { force: true });
        if (otherVars.trim()) writeAppFile(vars, otherVars);
        else fs.rmSync(vars, { force: true });
        return true;
      }
      if (!block) {
        const version = harnessVersion();
        if (version == null || version < 3) {
          throw appError(`${version == null ? 'Plaz could not tell which DeepSeek Harness version you have' : 'This DeepSeek Harness version is too old'}, and only 0.3 and newer can be connected automatically. In DeepSeek Harness, open Settings, Models, Add custom provider and enter ${origin()}/v1.`);
        }
        const lines = rest.split(/\r?\n/).filter((l) => l.trim() && !/^\s*#/.test(l));
        if (lines.some((l) => !/^\s|^-(\s|$)/.test(l)) || (lines.length && !/^-(\s|$)/.test(lines[0]))) throw appError(`${patch} is laid out in a way Plaz does not recognize, so it was left alone.`);
      }
      const rows = [];
      const add = async (mode, id, name, url) => {
        const models = await modelsOf(mode, options);
        if (!models.length) return;
        rows.push([
          `    - id: ${JSON.stringify(`llm-pi-ai-${id}`)}`,
          "      name: '@deepseek-ai/dsh-llm-pi-ai/provider'",
          '      config:',
          `        provider: ${JSON.stringify(id)}`,
          `        displayName: ${JSON.stringify(name)}`,
          '        apiKeyEnv: PLAZ_PROXY_KEY',
          '        api: openai-completions',
          `        baseURL: ${JSON.stringify(url)}`,
          '        models:',
          ...models.map((m) => `          - id: ${JSON.stringify(labelFor(mode, m))}`),
        ].join('\n'));
      };
      if (active('harness')) await add(active('harness'), 'plaz', labelOf(active('harness')), `${appUrl('harness')}/v1`);
      if (providers().length > 1) {
        for (const mode of providers()) if (mode !== active('harness')) await add(mode, `plaz-${mode.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/-+$/, '')}`, labelOf(mode), providerUrl(mode));
      }
      if (!rows.length) throw appError('The provider did not send a model list, which DeepSeek Harness needs. Add a model whitelist to the provider, then connect again.');
      const seen = new Set();
      const unique = rows.filter((row) => !seen.has(row.split('\n', 1)[0]) && seen.add(row.split('\n', 1)[0]));
      const base = rest.trim() ? `${rest.trimEnd()}\n` : '';
      const changed = writeAppFile(patch, `${base}${BLOCK_START}\n- insert:\n${unique.join('\n')}\n${BLOCK_END}\n`, block ? '' : original);
      writeAppFile(vars, `${otherVars.trim() ? `${otherVars.trimEnd()}\n` : ''}PLAZ_PROXY_KEY=${localKey()}\n`, block ? '' : varsText);
      return changed;
    },
  };

  const gemini = {
    connected: () => !!splitBlock(readAppFile(appPaths.geminiEnv())).block,
    installed: () => ['settings.json', 'oauth_creds.json', 'installation_id', 'google_accounts.json'].some((f) => exists(path.join(appPaths.geminiDir(), f))) || onPath('gemini'),
    async write(connect, options) {
      const [vars, settings] = [appPaths.geminiEnv(), appPaths.geminiSettings()];
      const original = readAppFile(vars);
      const { rest, block } = splitBlock(original);
      const before = previous('gemini');
      const signIn = (type) => {
        const { text, json } = readJsonAppFile(settings);
        if ((json.security?.auth?.selectedType ?? null) === type) return;
        const auth = { ...(json.security?.auth || {}), selectedType: type };
        if (type == null) delete auth.selectedType;
        const security = { ...(json.security || {}), auth };
        if (!Object.keys(auth).length) delete security.auth;
        const next = { ...json, security };
        if (!Object.keys(security).length) delete next.security;
        writeAppFile(settings, toJson(next), block ? '' : text);
      };
      if (!connect) {
        if (!block) return false;
        signIn(before?.signIn ?? null);
        if (rest.trim()) writeAppFile(vars, rest);
        else fs.rmSync(vars, { force: true });
        savePrevious({ gemini: null });
        return true;
      }
      const mode = active('gemini');
      const ids = await modelsOf(mode, options);
      const using = /^GEMINI_MODEL=(.+)$/m.exec(block)?.[1];
      const model = ids.includes(mode.model) ? mode.model : ids.includes(using) ? using : ids.length ? ids.filter((id) => /^gemini-.*pro/i.test(id)).sort().at(-1) || mainModel(mode, ids) : mode.model || '';
      if (!model) throw appError('The provider did not send a model list, which Gemini CLI needs. Add a model whitelist to the provider, then connect again.');
      if (/[\s"'`$#]/.test(model)) throw appError(`Gemini CLI cannot use the model name "${model}".`);
      if (!block) {
        const type = readJsonAppFile(settings).json.security?.auth?.selectedType ?? null;
        savePrevious({ gemini: { signIn: type } });
      }
      signIn('gemini-api-key');
      const base = rest.trim() ? `${rest.trimEnd()}\n` : '';
      return writeAppFile(vars, `${base}${BLOCK_START}\nGOOGLE_GEMINI_BASE_URL=${appUrl('gemini')}\nGEMINI_API_KEY=${localKey()}\nGEMINI_MODEL=${model}\n${BLOCK_END}\n`, block ? '' : original);
    },
  };

  const tools = {
    connected: () => !!previous('tools')?.vars,
    installed: () => false,
    async write(connect) {
      const env = deps.environment;
      if (!env?.supported) throw appError('This only works on Windows. Set OPENAI_BASE_URL and OPENAI_API_KEY yourself with the address and key below.');
      const saved = previous('tools')?.vars;
      if (!connect) {
        if (!saved) return false;
        const { user } = await env.read(true);
        for (const [name, value] of Object.entries(saved)) if (user[name]?.startsWith(appUrl('tools')) || user[name] === localKey()) await env.write(name, value);
        savePrevious({ tools: null });
        return true;
      }
      const wanted = { OPENAI_BASE_URL: `${appUrl('tools')}/v1`, OPENAI_API_BASE: `${appUrl('tools')}/v1`, OPENAI_API_KEY: localKey() };
      const { user } = await env.read(!preview);
      const wrong = Object.keys(wanted).filter((name) => user[name] !== wanted[name]);
      if (preview) {
        preview.changed ||= wrong.length > 0;
        return wrong.length > 0;
      }
      if (!saved) savePrevious({ tools: { vars: Object.fromEntries(Object.keys(wanted).map((name) => [name, user[name] ?? null])) } });
      for (const name of wrong) await env.write(name, wanted[name]);
      return wrong.length > 0;
    },
  };

  const apps = { codex, opencode, claude, desktop, gemini, harness, tools };
  const check = (test) => {
    try {
      return !!test();
    } catch {
      return false;
    }
  };

  function info() {
    const list = Object.fromEntries(Object.entries(apps).map(([id, app]) => [id, {
      name: APP_NAMES[id],
      connected: check(app.connected),
      installed: check(app.installed),
      ...(id === 'codex' && codexList && check(app.connected) ? { list: { count: codexList.count, at: codexList.at, choose: codexList.choose } } : {}),
      ...(keeper.state(id) ? { replaced: true } : {}),
      ...(notes.get(id) ? { note: notes.get(id).text, noteOk: notes.get(id).ok, syncedAt: notes.get(id).at } : {}),
    }]));
    if (!deps.environment?.supported && !list.tools.connected) list.tools.unsupported = 'Only Windows lets Plaz set this for you. On this computer, set OPENAI_BASE_URL and OPENAI_API_KEY yourself with the address and key on this page.';
    list.antigravity = {
      name: 'Antigravity',
      connected: false,
      installed: check(() => appPaths.antigravity().some(exists)),
      unsupported: 'Google does not let you add your own provider in the Antigravity app, so there is nothing to sync.',
    };
    return list;
  }

  const settingsFiles = {
    codex: () => [appPaths.codexConfig()],
    opencode: () => [appPaths.openCodeConfig()],
    claude: () => [appPaths.claudeSettings()],
    desktop: () => [desktopState().file],
    gemini: () => [appPaths.geminiEnv()],
    harness: () => Object.values(harnessFiles()),
    tools: () => [],
  };
  const reachesPlaz = (id) => {
    const text = settingsFiles[id]().filter(Boolean).map(readAppFile).join('\n');
    return text.includes(localKey()) && text.includes(appUrl(id));
  };

  const ownedText = (id) => {
    if (id === 'codex') {
      const { ownText, provider } = splitToml(readAppFile(appPaths.codexConfig()));
      return `${provider}\n${ownText}`;
    }
    if (id === 'opencode') {
      const { json } = readJsonAppFile(appPaths.openCodeConfig());
      return JSON.stringify(Object.keys(SHAPES).map((section) => Object.entries(isObject(json[section]) ? json[section] : {}).filter(([key, entry]) => isOwnEntry(key, entry))));
    }
    return String(reachesPlaz(id));
  };
  const differs = async (id) => {
    preview = { changed: false };
    try {
      await apps[id].write(true);
      return preview.changed;
    } catch {
      return false;
    } finally {
      preview = null;
    }
  };
  const keeper = createKeeper({
    filesOf: (id) => settingsFiles[id](),
    read: readAppFile,
    ownedText,
    connected: (id) => check(apps[id].connected),
    wrong: differs,
    autoRepair: () => deps.autoSync() && !!active(),
    async repair(id) {
      try {
        await apps[id].write(true);
        changed.set(id, Date.now());
        log({ event: 'app_synced', app: id, by: 'repair' });
        return true;
      } catch (e) {
        notes.set(id, { ok: false, at: new Date().toISOString(), text: String(e?.message || e) });
        return false;
      }
    },
    onRepeat: (id) => deps.onReplaced?.(id),
    pauseMs: REPAIR_PAUSE_MS,
    log,
  });

  let queue = Promise.resolve();
  const inOrder = (job) => {
    const result = queue.then(job);
    queue = result.catch(() => {});
    return result;
  };

  function set(id, connect) {
    return inOrder(async () => {
      if (connect && !active()) throw appError('Add a provider first, then connect your apps.');
      if (await apps[id].write(connect)) changed.set(id, Date.now());
      notes.delete(id);
      if (connect && id !== 'tools') keeper.remember(id);
      else keeper.forget(id);
    });
  }

  async function connectAll(skip = []) {
    const results = [];
    for (const [id, app] of Object.entries(apps)) {
      if (skip.includes(id) || id === 'tools') continue;
      if (!check(app.installed)) {
        results.push({ app: id, name: APP_NAMES[id], state: 'missing' });
        continue;
      }
      if (check(app.connected)) {
        results.push({ app: id, name: APP_NAMES[id], state: 'already' });
        continue;
      }
      try {
        await set(id, true);
        results.push({ app: id, name: APP_NAMES[id], state: 'connected' });
      } catch (e) {
        results.push({ app: id, name: APP_NAMES[id], state: 'skipped', message: String(e?.message || e) });
      }
    }
    return results;
  }

  function syncNow(options = {}) {
    return inOrder(async () => {
      const results = {};
      for (const [id, app] of Object.entries(apps)) {
        if (!check(app.connected)) continue;
        try {
          if (!active()) throw appError('Waiting for a provider.');
          const reached = reachesPlaz(id);
          const updated = await app.write(true, options);
          notes.set(id, { ok: true, at: new Date().toISOString(), text: '' });
          if (id !== 'tools') keeper.remember(id);
          results[id] = updated ? 'updated' : 'same';
          if (updated) {
            if (!reached || updated === 'restart') changed.set(id, Date.now());
            log({ event: 'app_synced', app: id });
          }
        } catch (e) {
          notes.set(id, { ok: false, at: new Date().toISOString(), text: String(e?.message || e) });
          results[id] = String(e?.message || e);
        }
      }
      return results;
    });
  }

  function outOfDate() {
    return inOrder(async () => {
      const old = [];
      for (const [id, app] of Object.entries(apps)) {
        if (check(app.connected) && (await differs(id))) old.push(id);
      }
      return old;
    });
  }

  function replaceKey(oldKey, newKey) {
    if (!oldKey || oldKey.length < 12 || oldKey === newKey) return Promise.resolve([]);
    return inOrder(() => {
      const done = [];
      const targets = [['codex', appPaths.codexConfig()], ['codex', path.join(appPaths.codexDir(), 'auth.json')], ['opencode', appPaths.openCodeConfig()], ['opencode', appPaths.openCodeAuth()]];
      for (const [id, file] of targets) {
        if (!check(apps[id].connected)) continue;
        try {
          const text = readAppFile(file);
          const quoted = JSON.stringify(oldKey);
          if (!text.includes(quoted)) continue;
          writeAppFile(file, text.split(quoted).join(JSON.stringify(newKey)));
          keeper.remember(id);
          done.push(id);
          log({ event: 'app_key_replaced', app: id });
        } catch {}
      }
      return [...new Set(done)];
    });
  }

  function noticeCodex() {
    if (!check(apps.codex.connected)) return;
    const saved = /^requires_openai_auth = (true|false)$/m.exec(splitToml(readAppFile(appPaths.codexConfig())).ownText)?.[1];
    if ((saved && saved !== String(codexSignedIn())) || (codexList && deps.codexTag() !== codexList.tag)) syncSoon();
  }

  function noticeReplaced() {
    const ids = keeper.due();
    return ids.length ? inOrder(async () => {
      for (const id of ids) await keeper.settle(id);
    }) : null;
  }

  function putBack(id, aside) {
    return inOrder(async () => {
      if (aside && !keeper.setAside(id)) throw appError('That copy is no longer there. Check again.');
      await apps[id].write(true);
      changed.set(id, Date.now());
      notes.delete(id);
      keeper.clear(id);
      keeper.remember(id);
    });
  }

  let timer = null;
  function syncSoon() {
    if (!deps.autoSync()) return;
    clearTimeout(timer);
    timer = setTimeout(() => syncNow().catch(() => {}), 250);
    timer.unref?.();
  }

  return { ids: Object.keys(apps), isConnected: (id) => !!apps[id] && check(apps[id].connected), changedAt: (id) => changed.get(id) || 0, outOfDate, mainModel, levelsOf, geminiModel: () => /^GEMINI_MODEL=(.+)$/m.exec(splitBlock(readAppFile(appPaths.geminiEnv())).block)?.[1] || '', info, set, connectAll, syncNow, syncSoon, noticeCodex, noticeReplaced, replaced: (id) => keeper.state(id), putBack, leaveReplaced: (id) => keeper.leave(id), replaceKey };
}
