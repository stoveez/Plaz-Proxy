// spending.mjs - src/spending.mjs - spending limits per provider: tracks, warns or stops when one is reached
import { localDay } from './usage.mjs';

const SCOPES = ['all', 'except', 'only'];
const MAX_LIMITS = 40;

function cleanLimit(raw, fallbackId) {
  const amount = (value) => {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) && n > 0 && n <= 1e6 ? Math.round(n * 100) / 100 : undefined;
  };
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const daily = amount(raw.daily);
  const monthly = amount(raw.monthly);
  const provider = raw.provider ?? '';
  if (daily === undefined || monthly === undefined || typeof provider !== 'string') return null;
  if (raw.models != null && (!Array.isArray(raw.models) || raw.models.length > 200 || raw.models.some((m) => typeof m !== 'string' || !m.trim() || m.length > 200))) return null;
  const models = [...new Set((raw.models || []).map((m) => m.trim()))];
  const scope = SCOPES.includes(raw.scope) && models.length ? raw.scope : 'all';
  return {
    id: /^[a-z0-9]{1,16}$/.test(raw.id || '') ? raw.id : fallbackId,
    provider,
    daily,
    monthly,
    action: raw.action === 'stop' ? 'stop' : 'warn',
    ...(scope === 'all' ? {} : { scope, models }),
    ...(/^\d{4}-\d{2}-\d{2}$/.test(raw.allowDay || '') ? { allowDay: raw.allowDay } : {}),
  };
}

export function cleanSpending(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (raw.limits === undefined) {
    const one = cleanLimit(raw, 'main');
    return one && { limits: one.daily == null && one.monthly == null ? [] : [one] };
  }
  if (!Array.isArray(raw.limits) || raw.limits.length > MAX_LIMITS) return null;
  const limits = raw.limits.map((l, i) => cleanLimit(l, `limit${i + 1}`));
  return limits.some((l) => !l) || new Set(limits.map((l) => l.id)).size !== limits.length ? null : { limits };
}

const dollars = (n) => `$${n.toFixed(2)}`;

export function createSpending({ settings, costs, alert = () => {}, plain = (m) => m }) {
  const told = new Set();

  function counter(limit) {
    const picked = new Set((limit.models || []).map(plain));
    return (provider, model) => (!limit.provider || limit.provider === provider) && (!limit.scope || limit.scope === 'all' || picked.has(plain(model)) === (limit.scope === 'only'));
  }

  function add(rows, today) {
    const out = { today: 0, month: 0, unpriced: 0, used: [] };
    const byModel = new Map();
    for (const r of rows) {
      const id = JSON.stringify([r.provider, r.model]);
      if (!byModel.has(id)) byModel.set(id, { provider: r.provider, model: r.model, today: 0, month: 0, unpriced: false });
      const m = byModel.get(id);
      m.month += r.cost;
      out.month += r.cost;
      if (r.day === today) {
        m.today += r.cost;
        out.today += r.cost;
      }
      if (r.unpriced) m.unpriced = true;
    }
    out.used = [...byModel.values()].sort((a, b) => b.month - a.month || a.model.localeCompare(b.model));
    out.unpriced = out.used.filter((m) => m.unpriced).length;
    return out;
  }

  function status() {
    const today = localDay();
    const rows = costs(`${today.slice(0, 8)}01`);
    const limits = (cleanSpending(settings())?.limits || []).map((l) => {
      const mine = counter(l);
      const spent = add(rows.filter((r) => mine(r.provider, r.model)), today);
      const reached = l.daily != null && spent.today >= l.daily ? 'daily' : l.monthly != null && spent.month >= l.monthly ? 'monthly' : '';
      const allowed = !!reached && l.allowDay === today;
      return { id: l.id, provider: l.provider, daily: l.daily, monthly: l.monthly, action: l.action, scope: l.scope || 'all', models: l.models || [], ...spent, reached, allowed, stopped: !!reached && l.action === 'stop' && !allowed };
    });
    const all = add(rows, today);
    return { today: all.today, month: all.month, limits };
  }

  function gate() {
    const stopped = cleanSpending(settings())?.limits.some((l) => l.action === 'stop') ? status().limits.filter((l) => l.stopped).map((limit) => ({ limit, mine: counter(limit) })) : [];
    return (provider, models) => stopped.find((s) => models.some((m) => s.mine(provider, m)))?.limit || null;
  }

  function message(l) {
    const amount = l.reached === 'daily' ? l.daily : l.monthly;
    const others = [l.provider ? 'other providers' : '', l.scope === 'all' ? '' : 'models outside the limit'].filter(Boolean).join(' and ');
    return `You reached your ${l.reached} spending limit of ${dollars(amount)}${l.provider ? ` for ${l.provider}` : ''} in Plaz Proxy, so this was not sent.${others ? ` ${others[0].toUpperCase()}${others.slice(1)} still work.` : ''} Open Usage in Plaz Proxy to allow more today or change the limit.`;
  }

  function afterRequest() {
    const { limits } = status();
    const today = localDay();
    for (const l of limits) {
      for (const [name, limit, cost, period] of [['daily', l.daily, l.today, today], ['monthly', l.monthly, l.month, today.slice(0, 7)]]) {
        if (limit == null) continue;
        const level = cost >= limit ? 'full' : cost >= limit * 0.8 ? 'near' : '';
        const id = [l.id, l.provider, l.scope, ...l.models, name, period, limit, level].join(' ');
        if (!level || told.has(id)) continue;
        told.add(id);
        const when = name === 'daily' ? 'today' : 'this month';
        const on = l.provider ? ` on ${l.provider}` : '';
        const which = [l.scope === 'all' ? '' : 'for the models in this limit', l.provider ? `to ${l.provider}` : ''].filter(Boolean).join(' ');
        if (level === 'full') alert(id, `Spending limit reached${l.provider ? `: ${l.provider}` : ''}`, `About ${dollars(cost)} spent${on} ${when}, and your limit is ${dollars(limit)}. ${l.stopped ? `Plaz stops requests${which ? ` ${which}` : ''} until you allow more.` : 'Requests keep going.'}`);
        else alert(id, `Close to your spending limit${l.provider ? `: ${l.provider}` : ''}`, `About ${dollars(cost)} of ${dollars(limit)} spent${on} ${when}.`);
      }
    }
    return limits.filter((l) => l.reached).map((l) => l.id);
  }

  return { status, gate, message, afterRequest };
}
