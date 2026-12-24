// traffic.mjs - src/traffic.mjs - paces requests after a "too many requests", picks a working address and counts what happens each minute
const MINUTE = 60_000;
const KEEP_MINUTES = 60;
const MAX_WAIT_MS = 30_000;
const PROBE_MS = 4000;
const DOWN_MS = 5 * MINUTE;

export function createTraffic({ onEvent = () => {}, now = Date.now } = {}) {
  const gates = new Map();
  const down = new Map();
  const minutes = [];
  const counted = { requests: 0, tokens: 0 };

  const nap = (ms, signal) => new Promise((resolve) => {
    if (signal?.aborted) return resolve();
    const done = () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', done);
      resolve();
    };
    const timer = setTimeout(done, ms);
    signal?.addEventListener('abort', done, { once: true });
    return undefined;
  });

  async function turn(id, signal) {
    const start = now();
    while (!signal?.aborted && now() - start < MAX_WAIT_MS) {
      const gate = gates.get(id);
      if (!gate) break;
      const left = gate.until - now();
      if (left <= 0 && now() - gate.probing > PROBE_MS) {
        gate.probing = now();
        break;
      }
      await nap(Math.min(Math.max(left, 100), 400), signal);
    }
    return now() - start;
  }

  function busy(id, waitMs) {
    gates.set(id, { until: now() + Math.min(MAX_WAIT_MS, waitMs), probing: -Infinity });
    if (gates.size > 500) gates.delete(gates.keys().next().value);
  }

  const addressesOf = (mode) => [mode.baseUrl, ...(mode.mirrors || [])];

  function addressFor(mode) {
    const all = addressesOf(mode);
    if (all.length < 2) return mode.baseUrl;
    return all.find((url) => (down.get(url) || 0) <= now()) || all.slice().sort((a, b) => down.get(a) - down.get(b))[0];
  }

  function addressFailed(mode, url) {
    if (addressesOf(mode).length < 2) return false;
    const fresh = (down.get(url) || 0) <= now();
    down.set(url, now() + DOWN_MS);
    const next = addressFor(mode);
    if (next === url || (down.get(next) || 0) > now()) return false;
    if (fresh) onEvent('address', { mode: mode.name, from: url, to: next });
    return true;
  }

  function current() {
    const at = Math.floor(now() / MINUTE);
    while (minutes.length && minutes[0].at <= at - KEEP_MINUTES) minutes.shift();
    if (minutes.at(-1)?.at !== at) minutes.push({ at, requests: 0, tokens: 0 });
    return minutes.at(-1);
  }

  return {
    turn,
    busy,
    free: (id) => gates.delete(id),
    waiting: (id) => Math.max(0, (gates.get(id)?.until || 0) - now()),
    addressFor,
    addressFailed,
    addressWorked: (url) => down.delete(url),
    forgetAddresses: (mode) => addressesOf(mode).forEach((url) => down.delete(url)),
    isDown: (url) => (down.get(url) || 0) > now(),
    started() {
      current().requests++;
    },
    finished(tokens) {
      if (tokens > 0) current().tokens += tokens;
    },
    minutes() {
      const at = Math.floor(now() / MINUTE);
      current();
      const byMinute = new Map(minutes.map((m) => [m.at, m]));
      const rows = Array.from({ length: KEEP_MINUTES }, (_, i) => byMinute.get(at - KEEP_MINUTES + 1 + i) || { requests: 0, tokens: 0 }).map(({ requests, tokens }) => ({ requests, tokens }));
      const lately = rows.slice(-2);
      const part = (now() % MINUTE) / MINUTE;
      const rate = (key) => Math.round(lately[1][key] + lately[0][key] * (1 - part));
      return { rows, now: { requests: rate('requests'), tokens: rate('tokens') }, most: { requests: Math.max(...rows.map((r) => r.requests)), tokens: Math.max(...rows.map((r) => r.tokens)) } };
    },
  };
}

export async function measureAddress(url, ask, { rounds = 3, timeoutMs = 6000 } = {}) {
  const times = [];
  let status = 0;
  let error = '';
  for (let i = 0; i < rounds; i++) {
    const start = performance.now();
    try {
      const res = await ask(url, AbortSignal.timeout(timeoutMs));
      await res.arrayBuffer();
      status = res.status;
      times.push(performance.now() - start);
    } catch (e) {
      error = e?.cause?.code || (e?.name === 'TimeoutError' ? 'no answer in time' : e?.name) || 'network error';
      break;
    }
  }
  const steady = times.length > 1 ? times.slice(1) : times;
  const ok = !!times.length && !error && status < 500;
  return { url, ok, status, ms: ok ? Math.round(steady.slice().sort((a, b) => a - b)[Math.floor((steady.length - 1) / 2)]) : null, error: ok ? '' : error || `HTTP ${status}` };
}
