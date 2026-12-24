// src/usage.mjs - records tokens per day, provider and model, and works out their cost.
import fs from 'node:fs';

const KEEP_DAYS = 400;
const KEEP_HOURS = 72;
const PRICE_FIELDS = ['input', 'cached', 'output'];
const count = (value) => (Number.isFinite(Number(value)) && Number(value) > 0 ? Math.round(Number(value)) : 0);

const fromGemini = (u) => u && typeof u === 'object' && { prompt_tokens: u.promptTokenCount, completion_tokens: (Number(u.candidatesTokenCount) || 0) + (Number(u.thoughtsTokenCount) || 0), prompt_tokens_details: { cached_tokens: u.cachedContentTokenCount } };

export function readUsage(json) {
  const raw = json?.usage || json?.response?.usage || json?.message?.usage || fromGemini(json?.usageMetadata);
  if (!raw || typeof raw !== 'object') return null;
  const claude = raw.cache_read_input_tokens != null || raw.cache_creation_input_tokens != null || /^message/.test(json?.type || '');
  const cached = count(raw.cache_read_input_tokens ?? raw.input_tokens_details?.cached_tokens ?? raw.prompt_tokens_details?.cached_tokens);
  const input = count(raw.prompt_tokens ?? raw.input_tokens) + (claude ? cached + count(raw.cache_creation_input_tokens) : 0);
  const output = count(raw.completion_tokens ?? raw.output_tokens);
  const cost = typeof raw.cost === 'number' && raw.cost >= 0 ? raw.cost : null;
  return input || output ? { input, cached: Math.min(cached, input), output, cost } : null;
}

export function mergeUsage(a, b) {
  if (!a || !b) return a || b;
  return { input: Math.max(a.input, b.input), cached: Math.max(a.cached, b.cached), output: Math.max(a.output, b.output), cost: b.cost ?? a.cost };
}

export function readListedPrice(entry) {
  const p = entry?.pricing;
  if (!p || typeof p !== 'object') return null;
  const perMillion = (value) => (value == null || value === '' || !(Number(value) >= 0) ? null : Number(value) * 1e6);
  const input = perMillion(p.prompt);
  const output = perMillion(p.completion);
  if (input == null || output == null) return null;
  return { input, cached: perMillion(p.input_cache_read) ?? input, output };
}

const SLOT_MS = 30 * 60_000;
const clocks = new Map();

function clockOf(zone) {
  if (!clocks.has(zone)) clocks.set(zone, new Intl.DateTimeFormat('en-US', { timeZone: zone, weekday: 'short', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }));
  return clocks.get(zone);
}

export function timeIn(zone, at) {
  const parts = Object.fromEntries(clockOf(zone).formatToParts(at).map((p) => [p.type, p.value]));
  return { day: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(parts.weekday), minute: Number(parts.hour) * 60 + Number(parts.minute) };
}

const minutesOf = (text) => {
  const m = /^([01]\d|2[0-3]):(00|30)$/.exec(String(text ?? ''));
  return m ? Number(m[1]) * 60 + Number(m[2]) : null;
};

export function isOtherPrice(price, at) {
  if (!price?.other) return false;
  const { day, minute } = timeIn(price.other.zone, at);
  return price.other.times.some((t) => {
    const [from, to] = [minutesOf(t.from), minutesOf(t.to)];
    if (to > from) return t.days.includes(day) && minute >= from && minute < to;
    return (t.days.includes(day) && minute >= from) || (t.days.includes((day + 6) % 7) && minute < to);
  });
}

function cleanOther(raw) {
  const price = cleanPrice({ input: raw.input, cached: raw.cached, output: raw.output });
  const zone = String(raw.zone || 'UTC');
  try {
    clockOf(zone);
  } catch {
    return null;
  }
  const times = (Array.isArray(raw.times) ? raw.times : []).slice(0, 12).map((t) => ({ from: String(t?.from ?? ''), to: String(t?.to ?? ''), days: [...new Set((Array.isArray(t?.days) ? t.days : []).map(Number))].filter((d) => Number.isInteger(d) && d >= 0 && d <= 6).sort() }));
  if (!price || !times.length || times.some((t) => minutesOf(t.from) == null || minutesOf(t.to) == null || !t.days.length)) return null;
  return { ...price, zone, times };
}

export function cleanPrice(raw) {
  const out = {};
  for (const field of PRICE_FIELDS) {
    const value = raw?.[field] === '' || raw?.[field] == null ? null : Number(raw[field]);
    if (value != null && (!Number.isFinite(value) || value < 0 || value > 1e6)) return null;
    out[field] = value;
  }
  if (out.input == null || out.output == null) return null;
  out.cached ??= out.input;
  if (raw.other) {
    out.other = cleanOther(raw.other);
    if (!out.other) return null;
  }
  return out;
}

export function cleanPrices(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).map(([m, p]) => [m, cleanPrice(p)]).filter(([, p]) => p));
}

export function cleanProviderPrices(raw) {
  return Object.fromEntries(Object.entries(raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {}).map(([name, table]) => [name, cleanPrices(table)]).filter(([, table]) => Object.keys(table).length));
}

export function costOf(tokens, price) {
  return ((tokens.input - tokens.cached) * price.input + tokens.cached * price.cached + tokens.output * price.output) / 1e6;
}

function openCost(row, price) {
  if (!price.other || !row.slots) return { cost: costOf(row.open, price), other: 0 };
  const rest = { ...row.open };
  let other = 0;
  for (const [slot, [input, cached, output]] of Object.entries(row.slots)) {
    if (!isOtherPrice(price, Number(slot) * SLOT_MS)) continue;
    rest.input -= input;
    rest.cached -= cached;
    rest.output -= output;
    other += costOf({ input, cached, output }, price.other);
  }
  return { cost: costOf(rest, price) + other, other };
}

export function localDay(date = new Date()) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export class UsageStore {
  constructor(file, priceFor) {
    this.file = file;
    this.priceFor = priceFor;
    this.timer = null;
    this.data = { version: 1, days: {}, listedPrices: {} };
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (saved?.version === 1 && saved.days && typeof saved.days === 'object') this.data = { listedPrices: {}, ...saved };
    } catch (e) {
      if (e.code !== 'ENOENT') {
        try { fs.renameSync(file, `${file}.unreadable`); } catch {}
      }
    }
  }

  record({ provider, model, usage, firstMs = null }) {
    const day = (this.data.days[localDay()] ||= {});
    const row = ((day[provider] ||= {})[model || 'unknown'] ||= { requests: 0, unreported: 0, input: 0, cached: 0, output: 0, cost: 0, open: { input: 0, cached: 0, output: 0 } });
    row.requests++;
    if (firstMs > 0) {
      row.firstMs = (row.firstMs || 0) + Math.round(firstMs);
      row.timed = (row.timed || 0) + 1;
    }
    this.recordHour(provider, model || 'unknown', usage);
    if (!usage) row.unreported++;
    else {
      for (const field of PRICE_FIELDS) row[field] += usage[field];
      if (usage.cost != null) row.cost += usage.cost;
      else {
        for (const field of PRICE_FIELDS) row.open[field] += usage[field];
        const slot = ((row.slots ||= {})[Math.floor(Date.now() / SLOT_MS)] ||= [0, 0, 0]);
        PRICE_FIELDS.forEach((field, i) => { slot[i] += usage[field]; });
      }
    }
    this.save();
  }

  recordHour(provider, model, usage) {
    const hours = (this.data.hours ||= {});
    const now = Math.floor(Date.now() / 3_600_000);
    for (const hour of Object.keys(hours)) if (Number(hour) < now - KEEP_HOURS) delete hours[hour];
    const row = (((hours[now] ||= {})[provider] ||= {})[model] ||= [0, 0, 0, 0, 0]);
    row[0]++;
    if (!usage) return;
    row[1] += usage.input;
    row[2] += usage.cached;
    row[3] += usage.output;
    row[4] += this.costFor(provider, model, usage) || 0;
  }

  usedLately(provider, model, days = 14) {
    const start = new Date();
    start.setDate(start.getDate() - days);
    const from = localDay(start);
    return Object.entries(this.data.days).some(([day, providers]) => day >= from && providers[provider]?.[model]);
  }

  chart({ days = 30, hours = 0, provider = '', model = '' } = {}) {
    const wanted = (p, m) => (!provider || p === provider) && (!model || m === model);
    const blank = (at) => ({ at, requests: 0, input: 0, cached: 0, output: 0, cost: 0, unpriced: false, firstMs: 0, timed: 0 });
    if (hours) {
      const now = Math.floor(Date.now() / 3_600_000);
      return Array.from({ length: Math.min(KEEP_HOURS, hours) }, (_, i) => now - Math.min(KEEP_HOURS, hours) + 1 + i).map((hour) => {
        const out = blank(new Date(hour * 3_600_000).toISOString());
        for (const [p, models] of Object.entries(this.data.hours?.[hour] || {})) for (const [m, r] of Object.entries(models)) if (wanted(p, m)) ['requests', 'input', 'cached', 'output', 'cost'].forEach((key, i) => { out[key] += r[i]; });
        return out;
      });
    }
    const start = new Date();
    start.setHours(12, 0, 0, 0);
    start.setDate(start.getDate() - (days - 1));
    const costs = new Map();
    for (const c of this.costs(localDay(start))) {
      if (!wanted(c.provider, c.model)) continue;
      const sum = costs.get(c.day) || { cost: 0, unpriced: false };
      sum.cost += c.cost;
      sum.unpriced ||= c.unpriced;
      costs.set(c.day, sum);
    }
    return Array.from({ length: days }, () => {
      const day = localDay(start);
      start.setDate(start.getDate() + 1);
      const out = { ...blank(day), ...costs.get(day) };
      for (const [p, models] of Object.entries(this.data.days[day] || {})) for (const [m, r] of Object.entries(models)) if (wanted(p, m)) for (const key of ['requests', 'input', 'cached', 'output', 'firstMs', 'timed']) out[key] += r[key] || 0;
      return out;
    });
  }

  costFor(provider, model, usage) {
    if (usage.cost != null) return usage.cost;
    const found = this.priceFor(provider, model, this.data.listedPrices[provider]?.prices);
    return found ? costOf(usage, isOtherPrice(found.price, Date.now()) ? found.price.other : found.price) : null;
  }

  setListedPrices(provider, prices) {
    this.data.listedPrices[provider] = { at: Date.now(), prices };
    this.save();
  }

  listedAt(provider) {
    return this.data.listedPrices[provider]?.at || 0;
  }

  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 1500);
    this.timer.unref?.();
  }

  flush() {
    if (this.timer) clearTimeout(this.timer);
    this.timer = null;
    const old = Object.keys(this.data.days).sort().slice(0, -KEEP_DAYS);
    for (const day of old) delete this.data.days[day];
    try {
      fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data), { mode: 0o600 });
      fs.renameSync(`${this.file}.tmp`, this.file);
    } catch {}
  }

  clear() {
    this.data.days = {};
    this.data.hours = {};
    this.flush();
  }

  costs(from) {
    const rows = [];
    for (const [day, providers] of Object.entries(this.data.days)) {
      if (day < from) continue;
      for (const [provider, models] of Object.entries(providers)) {
        for (const [model, r] of Object.entries(models)) {
          const needsPrice = r.open.input + r.open.output > 0;
          const found = needsPrice ? this.priceFor(provider, model, this.data.listedPrices[provider]?.prices) : null;
          rows.push({ day, provider, model, cost: r.cost + (found ? openCost(r, found.price).cost : 0), unpriced: needsPrice && !found });
        }
      }
    }
    return rows;
  }

  report(days) {
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));
    const from = localDay(start);
    const rows = new Map();
    for (const [day, providers] of Object.entries(this.data.days)) {
      if (day < from) continue;
      for (const [provider, models] of Object.entries(providers)) {
        for (const [model, r] of Object.entries(models)) {
          const id = JSON.stringify([provider, model]);
          const row = rows.get(id) || { provider, model, requests: 0, unreported: 0, input: 0, cached: 0, output: 0, cost: 0, firstMs: 0, timed: 0, open: { input: 0, cached: 0, output: 0 }, slots: {} };
          for (const field of ['requests', 'unreported', 'input', 'cached', 'output', 'cost']) row[field] += r[field];
          for (const field of ['firstMs', 'timed']) row[field] += r[field] || 0;
          for (const field of PRICE_FIELDS) row.open[field] += r.open[field];
          Object.assign(row.slots, r.slots);
          rows.set(id, row);
        }
      }
    }
    const total = { requests: 0, unreported: 0, input: 0, cached: 0, output: 0, cost: 0, unpriced: 0 };
    const list = [...rows.values()].map(({ open, slots, ...row }) => {
      const found = this.priceFor(row.provider, row.model, this.data.listedPrices[row.provider]?.prices);
      const needsPrice = open.input + open.output > 0;
      const priced = needsPrice && found ? openCost({ open, slots }, found.price) : null;
      const cost = needsPrice ? (priced ? row.cost + priced.cost : null) : row.cost;
      for (const field of ['requests', 'unreported', 'input', 'cached', 'output']) total[field] += row[field];
      if (cost == null) total.unpriced++;
      else total.cost += cost;
      return { ...row, cost, otherCost: priced?.other || 0, price: found?.price || null, priceOnlyHere: !!found?.only, priceSource: found?.source || (row.cost && !needsPrice ? 'provider' : null) };
    });
    list.sort((a, b) => (b.cost ?? -1) - (a.cost ?? -1) || b.input + b.output - a.input - a.output);
    return { from, days, total, rows: list };
  }
}
