// environment.mjs - src/environment.mjs - finds PC-wide settings that make apps skip Plaz, and points command line tools to Plaz
import fs from 'node:fs';
import { execFile } from 'node:child_process';

export const TOOL_VARS = ['OPENAI_BASE_URL', 'OPENAI_API_BASE', 'OPENAI_API_KEY'];
const USER_KEY = 'HKCU\\Environment';
const PC_KEY = 'HKLM\\SYSTEM\\CurrentControlSet\\Control\\Session Manager\\Environment';
const WATCHED = {
  claude: ['ANTHROPIC_API_KEY', 'CLAUDE_CODE_USE_BEDROCK', 'CLAUDE_CODE_USE_VERTEX', 'CLAUDE_CODE_USE_FOUNDRY', 'CLAUDE_CODE_OAUTH_TOKEN'],
  gemini: ['GOOGLE_GEMINI_BASE_URL', 'GEMINI_API_KEY', 'GEMINI_MODEL', 'GOOGLE_GENAI_USE_VERTEXAI', 'GOOGLE_GENAI_USE_GCA'],
  opencode: ['OPENCODE_CONFIG', 'OPENCODE_CONFIG_CONTENT'],
};
const SWITCHES = /_USE_/;

function run(file, args, env = {}) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { encoding: 'utf8', windowsHide: true, timeout: 12_000, env: { ...process.env, ...env } }, (error, stdout) => (error ? reject(error) : resolve(stdout)));
  });
}

export function readRegistry(text) {
  const out = {};
  for (const line of String(text).split(/\r?\n/)) {
    const m = /^\s{2,}(\S+)\s+REG_(?:EXPAND_)?SZ\s{2,}(.*)$/.exec(line);
    if (m) out[m[1]] = m[2];
  }
  return out;
}

export function createEnvironment({ platform = process.platform, testFile = process.env.PLAZ_ENV_FILE } = {}) {
  const supported = !!testFile || platform === 'win32';
  let cache = null;

  async function read(fresh = false) {
    if (!fresh && cache && Date.now() - cache.at < 60_000) return cache;
    let user = {};
    let pc = {};
    if (testFile) ({ user = {}, pc = {} } = JSON.parse(fs.readFileSync(testFile, 'utf8')));
    else if (supported) [user, pc] = await Promise.all([USER_KEY, PC_KEY].map((key) => run('reg.exe', ['query', key]).then(readRegistry).catch(() => ({}))));
    else pc = { ...process.env };
    cache = { at: Date.now(), user, pc };
    return cache;
  }

  async function write(name, wanted) {
    const value = wanted ?? null;
    if (!supported) throw Object.assign(new Error('Plaz can only change these settings on Windows.'), { httpStatus: 409 });
    if (!/^[A-Z][A-Z0-9_]{2,60}$/.test(name)) throw new Error('unknown setting');
    if (testFile) {
      const saved = JSON.parse(fs.readFileSync(testFile, 'utf8'));
      saved.user = { ...saved.user };
      if (value == null) delete saved.user[name];
      else saved.user[name] = value;
      fs.writeFileSync(testFile, JSON.stringify(saved));
    } else {
      const command = "[Environment]::SetEnvironmentVariable($env:PLAZ_SET_NAME, $(if ($env:PLAZ_SET_ON -eq '1') { $env:PLAZ_SET_VALUE } else { $null }), 'User')";
      try {
        await run('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', command], { PLAZ_SET_NAME: name, PLAZ_SET_VALUE: value ?? '', PLAZ_SET_ON: value == null ? '0' : '1' });
      } catch {}
      const saved = async () => (await read(true)).user[name] ?? null;
      if ((await saved()) !== value) await run('reg.exe', value == null ? ['delete', USER_KEY, '/v', name, '/f'] : ['add', USER_KEY, '/v', name, '/t', 'REG_SZ', '/d', value, '/f']).catch(() => {});
      if ((await saved()) !== value) throw Object.assign(new Error(`Windows did not let Plaz change ${name}.`), { httpStatus: 500 });
    }
    cache = null;
  }

  async function conflicts(connected) {
    const { user, pc } = await read();
    const out = [];
    for (const [app, names] of Object.entries(WATCHED)) {
      if (!connected(app)) continue;
      for (const name of names) {
        const where = name in user ? 'user' : name in pc ? 'pc' : '';
        const value = user[name] ?? pc[name];
        if (!where || !value || (SWITCHES.test(name) && /^(0|false|no|off)$/i.test(value))) continue;
        out.push({ app, name, where, fixable: where === 'user' && supported });
      }
    }
    const all = { ...pc, ...user };
    const proxy = ['HTTP_PROXY', 'http_proxy', 'ALL_PROXY', 'all_proxy'].find((n) => all[n]);
    const direct = `${all.NO_PROXY || ''},${all.no_proxy || ''}`;
    if (proxy && !/(^|,)\s*(\*|127\.0\.0\.1|localhost)\s*(,|$)/.test(direct) && !process.env.PLAZ_IGNORE_PROXY_VARS) out.push({ app: '', name: 'NO_PROXY', because: proxy, where: 'user', fixable: supported, value: [all.NO_PROXY || all.no_proxy, '127.0.0.1', 'localhost'].filter(Boolean).join(',') });
    return out;
  }

  return { supported, read, write, conflicts };
}
