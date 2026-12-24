// balance.mjs - src/balance.mjs - asks providers how much credit each key has left
const NOT_SHARED = /(^|\.)(openai\.com|anthropic\.com|googleapis\.com|groq\.com|x\.ai|mistral\.ai)$/;
const UNLIMITED = 99_000_000;
const FRESH_MS = 5 * 60_000;
const NOT_SHARED_MS = 24 * 60 * 60_000;
const FAILED_MS = 10 * 60_000;

const number = (value) => (value == null || value === '' || !Number.isFinite(Number(value)) ? null : Number(value));

async function ask(url, key) {
  const res = await fetch(url, { headers: { accept: 'application/json', authorization: `Bearer ${key}` }, signal: AbortSignal.timeout(6000), redirect: 'manual' });
  const json = await res.json().catch(() => null);
  if (res.status === 429 || res.status >= 500) throw new Error(`HTTP ${res.status}`);
  return res.ok && json && !json.error ? json : null;
}

export async function readBalance(mode, key, base) {
  const { origin, hostname } = new URL(mode.baseUrl);
  if (NOT_SHARED.test(hostname)) return null;
  if (/(^|\.)openrouter\.ai$/.test(hostname)) {
    const data = (await ask(`${origin}/api/v1/key`, key))?.data;
    if (!data) return null;
    const left = number(data.limit_remaining);
    return left == null ? { left: null, unlimited: true, unit: 'USD' } : { left, unlimited: false, unit: 'USD' };
  }
  if (/(^|\.)deepseek\.com$/.test(hostname)) {
    const list = (await ask(`${origin}/user/balance`, key))?.balance_infos;
    if (!Array.isArray(list) || !list.length) return null;
    const best = list.slice().sort((a, b) => (number(b.total_balance) || 0) - (number(a.total_balance) || 0))[0];
    const left = number(best.total_balance);
    return left == null ? null : { left, unlimited: false, unit: String(best.currency || '') };
  }
  if (/(^|\.)moonshot\.(cn|ai)$/.test(hostname)) {
    const left = number((await ask(`${origin}/v1/users/me/balance`, key))?.data?.available_balance);
    return left == null ? null : { left, unlimited: false, unit: hostname.endsWith('.cn') ? 'CNY' : 'USD' };
  }
  if (/(^|\.)siliconflow\.(cn|com)$/.test(hostname)) {
    const left = number((await ask(`${origin}/v1/user/info`, key))?.data?.totalBalance);
    return left == null ? null : { left, unlimited: false, unit: hostname.endsWith('.cn') ? 'CNY' : 'USD' };
  }
  for (const root of [...new Set([base, origin])]) {
    const plan = await ask(`${root}/dashboard/billing/subscription`, key);
    const limit = number(plan?.hard_limit_usd);
    if (limit == null) continue;
    if (limit >= UNLIMITED) return { left: null, unlimited: true, unit: '' };
    const day = (offset) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);
    const used = number((await ask(`${root}/dashboard/billing/usage?start_date=${day(-99)}&end_date=${day(1)}`, key))?.total_usage);
    if (used == null) return null;
    return { left: Math.round((limit - used / 100) * 1e4) / 1e4, unlimited: false, unit: '' };
  }
  return null;
}

export function showAmount(b) {
  const text = Number(b.left).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  return b.unit === 'USD' ? `$${text}` : b.unit === 'CNY' ? `¥${text}` : text;
}

export function createBalances({ modes, keysOf, keyId, baseOf, lowAt, onLow = () => {} }) {
  const known = new Map();
  const busy = new Map();

  const isLow = (b) => !!b && b.left != null && lowAt() > 0 && b.left < lowAt();

  async function check(mode, key) {
    const id = keyId(mode, key);
    if (busy.has(id)) return busy.get(id);
    const job = (async () => {
      const before = known.get(id);
      let next;
      try {
        const found = await readBalance(mode, key, baseOf(mode));
        next = found ? { ...found, shared: true, at: Date.now() } : { shared: false, at: Date.now() };
      } catch {
        next = { ...(before || { shared: null }), triedAt: Date.now(), at: before?.at || 0 };
      }
      next.told = isLow(next) && !!before?.told;
      if (isLow(next) && !next.told) {
        next.told = true;
        onLow(mode, key, next);
      }
      known.set(id, next);
      if (known.size > 500) known.delete(known.keys().next().value);
    })().finally(() => busy.delete(id));
    busy.set(id, job);
    return job;
  }

  function isDue(b, maxAge) {
    if (!b) return true;
    if (b.triedAt && Date.now() - b.triedAt < FAILED_MS) return false;
    return Date.now() - b.at > (b.shared === false ? NOT_SHARED_MS : maxAge);
  }

  async function refresh({ maxAge = FRESH_MS, only = '', force = false } = {}) {
    const jobs = [];
    for (const mode of modes()) {
      if (only && mode.name !== only) continue;
      for (const key of keysOf(mode)) if (force || isDue(known.get(keyId(mode, key)), maxAge)) jobs.push(check(mode, key));
    }
    await Promise.all(jobs);
  }

  return {
    refresh,
    checkedAt: (mode, key) => known.get(keyId(mode, key))?.at || known.get(keyId(mode, key))?.triedAt || 0,
    get(mode, key) {
      const b = known.get(keyId(mode, key));
      if (!b || b.shared == null) return null;
      return b.shared ? { shared: true, left: b.left, unlimited: b.unlimited, unit: b.unit, low: isLow(b), at: b.at } : { shared: false, at: b.at };
    },
  };
}
