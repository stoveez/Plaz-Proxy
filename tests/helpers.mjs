// tests/helpers.mjs - shared fake provider and proxy runner for the tests
import http from 'node:http';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { after } from 'node:test';

process.env.CHATFLOWAI_WATCH_MS ??= '0';
export const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
export const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plaz-features-'));
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const closers = [];
after(async () => {
  for (const close of closers) close();
  await sleep(150);
  fs.rmSync(tmp, { recursive: true, force: true });
});

export const json = (res, status, obj, headers = {}) => {
  res.writeHead(status, { 'content-type': 'application/json', ...headers });
  res.end(JSON.stringify(obj));
};
export const data = (obj) => `data: ${JSON.stringify(obj)}\n\n`;
export const sse = (res, ...events) => {
  res.writeHead(200, { 'content-type': 'text/event-stream' });
  res.end(events.join(''));
};
export const say = (model, text) => data({ model, choices: [{ index: 0, delta: { content: text }, finish_reason: 'stop' }] });

export async function provider(models = []) {
  const p = { hits: [], models, answer: (q, s, body) => json(s, 200, { model: body.model, ok: true }) };
  const server = http.createServer((q, s) => {
    const chunks = [];
    q.on('data', (c) => chunks.push(c));
    q.on('end', () => {
      if (q.method === 'GET' && q.url.endsWith('/models')) return json(s, 200, { data: p.models.map((m) => (typeof m === 'string' ? { id: m } : m)) });
      const body = JSON.parse(Buffer.concat(chunks).toString() || '{}');
      const hit = { key: String(q.headers.authorization || '').replace('Bearer ', ''), url: q.url, body, headers: q.headers };
      p.hits.push(hit);
      p.answer(q, s, body, hit);
    });
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  closers.push(() => { server.close(); server.closeAllConnections(); });
  p.url = `http://127.0.0.1:${server.address().port}/v1`;
  return p;
}

function freePort() {
  return new Promise((resolve) => {
    const s = http.createServer().listen(0, '127.0.0.1', () => {
      const { port } = s.address();
      s.close(() => resolve(port));
    });
  });
}

export async function proxy(modes, extra = {}, env = {}) {
  const port = await freePort();
  const configPath = path.join(tmp, `c${port}.json`);
  fs.writeFileSync(configPath, JSON.stringify({ port, logFile: path.join(tmp, `p${port}.log`), backoffInitialMs: 50, backoffMaxMs: 60, earlyHeadersGraceMs: 2000, ...(modes.length ? { defaultMode: modes[0].name } : { setupPending: true }), modes, ...extra }));
  const child = spawn(process.execPath, [path.join(root, 'src', 'server.mjs')], { env: { ...process.env, PLAZ_PROXY_CONFIG: configPath, ...env }, stdio: 'ignore' });
  closers.push(() => child.kill('SIGKILL'));
  const base = `http://127.0.0.1:${port}`;
  for (let i = 0; i < 100; i++) {
    try { if ((await fetch(`${base}/__chatflowai/health`)).ok) break; } catch {}
    await sleep(40);
  }
  const headers = { 'content-type': 'application/json' };
  const post = (route, body) => fetch(`${base}${route}`, { method: 'POST', headers, body: JSON.stringify(body), signal: AbortSignal.timeout(9000) });
  return {
    base,
    configPath,
    send: (body, route = '/v1/chat/completions') => post(route, body),
    admin: async (route, body) => {
      const r = body === undefined ? await fetch(`${base}/__chatflowai/${route}`) : await post(`/__chatflowai/${route}`, body);
      return { status: r.status, ...(await r.json()) };
    },
    last: async () => { await sleep(60); return (await (await fetch(`${base}/__chatflowai/health`)).json()).last; },
    config: () => JSON.parse(fs.readFileSync(configPath, 'utf8')),
  };
}
