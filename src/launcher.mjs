// src/launcher.mjs - starts, stops and opens Plaz Proxy (used by PlazProxy.exe and npm start).
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

for (const [name, value] of Object.entries(process.env)) {
  if (name.startsWith('ABDO_')) process.env[`PLAZ_${name.slice(5)}`] ??= value;
}

const HERE = path.dirname(fileURLToPath(import.meta.url));
const FROM_SOURCE = path.basename(HERE) === 'src' && fs.existsSync(path.join(HERE, '..', 'package.json'));
const BASE = FROM_SOURCE ? path.join(HERE, '..') : HERE;
const CONFIG = process.env.PLAZ_PROXY_CONFIG || [path.join(HERE, 'config.json'), path.join(BASE, 'config.json')].find((p) => fs.existsSync(p)) || path.join(BASE, 'config.json');
const ERROR_LOG = path.join(path.dirname(CONFIG), 'startup-error.log');
const OLD_LAUNCHERS = ['start-hidden.vbs', 'start-dashboard-hidden.vbs', 'start-abdo-proxy.vbs'];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function readConfig() {
  try {
    const cfg = JSON.parse(fs.readFileSync(CONFIG, 'utf8').replace(/^\uFEFF/, ''));
    return cfg && typeof cfg === 'object' && !Array.isArray(cfg) ? cfg : {};
  } catch {
    return {};
  }
}

function writeConfig(cfg, flag = 'w') {
  fs.mkdirSync(path.dirname(CONFIG), { recursive: true });
  if (flag === 'wx') {
    fs.writeFileSync(CONFIG, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600, flag });
    return;
  }
  fs.writeFileSync(`${CONFIG}.tmp`, JSON.stringify(cfg, null, 2) + '\n', { mode: 0o600 });
  fs.renameSync(`${CONFIG}.tmp`, CONFIG);
}

function validPort(value, fallback) {
  const n = Number(value);
  return Number.isInteger(n) && n > 0 && n <= 65535 ? n : fallback;
}

function ports() {
  const cfg = readConfig();
  return {
    proxy: validPort(process.env.CHATFLOWAI_PROXY_PORT || cfg.port, 8787),
    dashboard: validPort(process.env.CHATFLOWAI_DASHBOARD_PORT || cfg.dashboardPort, 8788),
  };
}

async function health(port, route, name) {
  try {
    const res = await fetch(`http://127.0.0.1:${port}${route}`, { signal: AbortSignal.timeout(1500) });
    const json = await res.json();
    return json?.name === name ? json : null;
  } catch {
    return null;
  }
}
const proxyHealth = (port) => health(port, '/__chatflowai/health', 'chatflowai-proxy');
const dashboardHealth = (port) => health(port, '/__dashboard/health', 'chatflowai-proxy-dashboard');

function isFree(port) {
  return new Promise((resolve) => {
    const s = http.createServer();
    s.once('error', () => resolve(false));
    s.listen(port, '127.0.0.1', () => s.close(() => resolve(true)));
  });
}

async function createFirstConfig() {
  let port = ports().proxy;
  if (!process.env.CHATFLOWAI_PROXY_PORT) {
    for (let i = 0; i < 50 && !((await isFree(port)) && (await isFree(port + 1))); i++) port += 10;
  }
  writeConfig({
    host: '127.0.0.1',
    port,
    dashboardPort: ports().dashboard === 8788 ? port + 1 : ports().dashboard,
    setupPending: true,
    clientKey: `plaz-${crypto.randomBytes(24).toString('hex')}`,
    blockedModels: ['gpt-6-luna', '*-luna*'],
    modes: [],
    logFile: 'proxy.log',
  }, 'wx');
}

function launch(script, env) {
  const err = fs.openSync(ERROR_LOG, 'w');
  const child = spawn(process.execPath, [path.join(HERE, script)], {
    cwd: HERE,
    env: { ...process.env, ...env },
    detached: true,
    windowsHide: true,
    stdio: ['ignore', 'ignore', err],
  });
  fs.closeSync(err);
  let exited = false;
  child.on('exit', () => { exited = true; });
  child.on('error', () => { exited = true; });
  child.unref();
  return () => exited;
}

async function ensure(script, port, check, env, label) {
  if (await check(port)) return;
  if (!(await isFree(port))) {
    throw new Error(`Another program is using port ${port}, which the ${label} needs. Close it, or change the port in ${CONFIG}.`);
  }
  const hasExited = launch(script, env);
  for (let i = 0; i < 75; i++) {
    if (await check(port)) return;
    if (hasExited()) break;
    await sleep(200);
  }
  const detail = fs.readFileSync(ERROR_LOG, 'utf8').split('\n').map((l) => /^(?:Error: |chatflowai-)(.+)/.exec(l.trim())?.[1]).find(Boolean);
  throw new Error(`The ${label} could not start. ${detail || `Details are in ${ERROR_LOG}.`}`);
}

async function start() {
  if (!fs.existsSync(CONFIG)) await createFirstConfig();
  const p = ports();
  const url = `http://127.0.0.1:${p.dashboard}/`;
  await ensure('server.mjs', p.proxy, proxyHealth, {
    PLAZ_PROXY_CONFIG: CONFIG,
    CHATFLOWAI_DASHBOARD_PORT: String(p.dashboard),
  }, 'proxy');
  await ensure('dashboard.mjs', p.dashboard, dashboardHealth, {
    CHATFLOWAI_DASHBOARD_PORT: String(p.dashboard),
    CHATFLOWAI_PROXY_URL: `http://127.0.0.1:${p.proxy}`,
    CHATFLOWAI_PROXY_LOG: path.resolve(HERE, String(process.env.CHATFLOWAI_PROXY_LOG || readConfig().logFile || 'proxy.log')),
  }, 'dashboard');
  try { fs.unlinkSync(ERROR_LOG); } catch {}
  return url;
}

function pidOnPort(port) {
  if (process.platform !== 'win32') return 0;
  const out = String(spawnSync('netstat.exe', ['-ano', '-p', 'TCP'], { encoding: 'utf8', windowsHide: true, timeout: 10000 }).stdout || '');
  for (const line of out.split(/\r?\n/)) {
    const m = /^\s*TCP\s+127\.0\.0\.1:(\d+)\s+\S+:0\s+\S+\s+(\d+)\s*$/i.exec(line);
    if (m && Number(m[1]) === port) return Number(m[2]);
  }
  return 0;
}

async function ended(pid, port, check) {
  for (const signal of ['SIGTERM', 'SIGKILL']) {
    try { process.kill(pid, signal); } catch {}
    for (let i = 0; i < 30; i++) {
      if (!(await check(port))) return true;
      await sleep(150);
    }
  }
  return false;
}

async function stop() {
  const p = ports();
  for (const [port, check] of [[p.dashboard, dashboardHealth], [p.proxy, proxyHealth]]) {
    const info = await check(port);
    if (!info) continue;
    const pid = Number(info.pid) || pidOnPort(port);
    if (!(pid > 0) || pid === process.pid) throw new Error(`Could not find the running Plaz Proxy process on port ${port}. Restart the computer, then try again.`);
    if (!(await ended(pid, port, check))) throw new Error(`Plaz Proxy on port ${port} did not stop.`);
  }
}

function migrate() {
  const old = path.join(HERE, 'start-dashboard-hidden.vbs');
  if (fs.existsSync(CONFIG) && fs.existsSync(old)) {
    const port = validPort(/CHATFLOWAI_DASHBOARD_PORT"\)\s*=\s*"(\d+)"/.exec(fs.readFileSync(old, 'latin1'))?.[1], 8788);
    const cfg = readConfig();
    if (port !== 8788 && Object.keys(cfg).length && !cfg.dashboardPort) writeConfig({ ...cfg, dashboardPort: port });
  }
  for (const name of OLD_LAUNCHERS) fs.rmSync(path.join(HERE, name), { force: true });
}

async function disconnectApps() {
  if (!fs.existsSync(CONFIG)) return;
  await start();
  const headers = { 'content-type': 'application/json' };
  for (const app of ['codex', 'claude', 'opencode', 'desktop', 'gemini', 'harness', 'tools']) {
    await fetch(`http://127.0.0.1:${ports().proxy}/__chatflowai/settings`, { method: 'POST', headers, body: JSON.stringify({ app, action: 'disconnect' }), signal: AbortSignal.timeout(10000) }).catch(() => {});
  }
}

function openInBrowser(url) {
  if (process.env.PLAZ_PROXY_NO_BROWSER) return;
  const [cmd, args] = process.platform === 'win32' ? ['rundll32.exe', ['url.dll,FileProtocolHandler', url]] : process.platform === 'darwin' ? ['open', [url]] : ['xdg-open', [url]];
  const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
  child.on('error', () => {});
  child.unref();
}

const action = process.argv[2] || '--open';
try {
  if (action === '--stop') await stop();
  else if (action === '--migrate') migrate();
  else if (action === '--disconnect-apps') await disconnectApps();
  else if (action === '--start') process.stdout.write(await start());
  else if (action === '--open') {
    const url = await start();
    openInBrowser(url);
    console.log(`Plaz Proxy is running: ${url}\nStop it with: npm run stop`);
  } else throw new Error(`Unknown option ${action}. Use --open, --start, --stop or --migrate.`);
  setTimeout(() => process.exit(0), 100);
} catch (e) {
  process.stdout.write(String(e?.message || e));
  process.exit(1);
}
