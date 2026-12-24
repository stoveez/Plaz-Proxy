// scores.mjs - src/scores.mjs - keeps count of how well each provider answers, for the scorecard and fastest-first sharing
import fs from 'node:fs';

const KEEP_DAYS = 400;
const RECENT = 10;
const RECENT_MS = 30 * 60_000;
const MIN_TRIES = 10;
const KINDS = ['ok', 'busy', 'refused', 'wrong', 'cut'];
const STEP = Math.log(1.2);

const localDay = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const bucketOf = (ms) => Math.max(0, Math.min(70, Math.round(Math.log(Math.max(1, ms) / 50) / STEP)));
const emptyRow = () => ({ ok: 0, busy: 0, refused: 0, wrong: 0, cut: 0, silent: 0, tokens: 0, cost: 0, out: 0, outMs: 0, first: {} });

function medianOf(buckets) {
  const list = Object.entries(buckets).map(([b, n]) => [Number(b), n]).sort((a, b) => a[0] - b[0]);
  const half = list.reduce((sum, [, n]) => sum + n, 0) / 2;
  let seen = 0;
  for (const [b, n] of list) if ((seen += n) >= half) return Math.round(50 * Math.exp(b * STEP));
  return null;
}

export class ScoreStore {
  constructor(file) {
    this.file = file;
    this.recent = new Map();
    this.data = { version: 1, days: {} };
    try {
      const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (saved?.version === 1 && saved.days && typeof saved.days === 'object') this.data = saved;
    } catch {}
  }

  note({ provider, model, kind, firstMs = null, totalMs = null, usage = null, cost = null, silent = false }) {
    if (!provider || !KINDS.includes(kind)) return;
    const day = (this.data.days[localDay()] ||= {});
    const row = ((day[provider] ||= {})[model || 'unknown'] ||= emptyRow());
    row[kind]++;
    if (kind === 'ok') {
      if (silent) row.silent++;
      if (firstMs != null) {
        const b = bucketOf(firstMs);
        row.first[b] = (row.first[b] || 0) + 1;
        const id = `${provider}\n${model}`;
        this.recent.set(id, [...(this.recent.get(id) || []), { at: Date.now(), ms: firstMs }].slice(-RECENT));
      }
      if (usage && firstMs != null && totalMs - firstMs > 200 && usage.output > 20) {
        row.out += usage.output;
        row.outMs += totalMs - firstMs;
      }
      if (usage && cost != null) {
        row.tokens += usage.input + usage.output;
        row.cost += cost;
      }
    }
    this.save();
  }

  speed(provider, model) {
    const list = (this.recent.get(`${provider}\n${model}`) || []).filter((s) => Date.now() - s.at < RECENT_MS).map((s) => s.ms).sort((a, b) => a - b);
    return list.length ? list[Math.floor((list.length - 1) / 2)] : null;
  }

  save() {
    if (this.timer) return;
    this.timer = setTimeout(() => this.flush(), 1500);
    this.timer.unref?.();
  }

  flush() {
    clearTimeout(this.timer);
    this.timer = null;
    for (const day of Object.keys(this.data.days).sort().slice(0, -KEEP_DAYS)) delete this.data.days[day];
    try {
      fs.writeFileSync(`${this.file}.tmp`, JSON.stringify(this.data), { mode: 0o600 });
      fs.renameSync(`${this.file}.tmp`, this.file);
    } catch {}
  }

  clear() {
    this.data.days = {};
    this.flush();
  }

  report(days, model = '') {
    const start = new Date();
    start.setDate(start.getDate() - (days - 1));
    const from = localDay(start);
    const byProvider = new Map();
    const models = new Map();
    for (const [day, providers] of Object.entries(this.data.days)) {
      if (day < from) continue;
      for (const [provider, list] of Object.entries(providers)) {
        for (const [name, r] of Object.entries(list)) {
          models.set(name, (models.get(name) || 0) + KINDS.reduce((sum, k) => sum + r[k], 0));
          if (model && name !== model) continue;
          const row = byProvider.get(provider) || emptyRow();
          for (const k of [...KINDS, 'silent', 'tokens', 'cost', 'out', 'outMs']) row[k] += r[k] || 0;
          for (const [b, n] of Object.entries(r.first || {})) row.first[b] = (row.first[b] || 0) + n;
          byProvider.set(provider, row);
        }
      }
    }
    const rows = [...byProvider].map(([provider, r]) => {
      const tries = KINDS.reduce((sum, k) => sum + r[k], 0);
      return {
        provider,
        tries,
        ok: r.ok,
        busy: r.busy,
        refused: r.refused,
        wrong: r.wrong,
        cut: r.cut,
        silent: r.silent,
        firstMs: medianOf(r.first),
        tokensPerSec: r.outMs ? Math.round((r.out / r.outMs) * 1000) : null,
        costPerMillion: r.tokens ? (r.cost / r.tokens) * 1e6 : null,
        enough: tries >= MIN_TRIES,
      };
    });
    const fastest = Math.min(...rows.filter((r) => r.enough && r.firstMs != null).map((r) => r.firstMs));
    for (const r of rows) {
      const slow = r.firstMs != null && Number.isFinite(fastest) ? Math.min(15, Math.max(0, r.firstMs / fastest - 1) * 5) : 0;
      r.score = r.enough ? Math.max(0, Math.round((100 * (r.ok - r.wrong)) / r.tries - slow)) : null;
    }
    rows.sort((a, b) => b.enough - a.enough || (b.score ?? 0) - (a.score ?? 0) || b.tries - a.tries);
    return { from, days, model, minTries: MIN_TRIES, rows, models: [...models].sort((a, b) => b[1] - a[1]).map(([name]) => name) };
  }
}
