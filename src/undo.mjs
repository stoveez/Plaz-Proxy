// undo.mjs - src/undo.mjs - keeps the settings from before each change so they can be put back
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const KEEP = 30;
const JOIN_MS = 10 * 60_000;
const IGNORED = ['clientKey', 'appPrevious', 'setupPending', 'host', 'port', 'dashboardPort', 'logFile', 'routes'];
const NAMED = {
  modelGuard: 'Changed how answers are checked',
  blockedModels: 'Changed the blocked models',
  sharing: 'Changed how the load is shared',
  appProviders: 'Changed the provider of an app',
  appearance: 'Changed the theme',
  prices: 'Changed a price',
  providerPrices: 'Changed a price',
  spending: 'Changed the spending limits',
  lowCredit: 'Changed the low credit warning',
  syncApps: 'Changed app sync',
  codexModels: 'Changed which models Codex lists',
  alerts: 'Changed notifications',
  fixTurnLimits: 'Changed the long chat setting',
  hideSecrets: 'Changed what is hidden from providers',
  namedOnly: 'Changed what happens to answers without a model name',
  helperModels: 'Changed how blocked background requests are handled',
};
const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
const keysIn = (m) => [m?.bearerToken, ...(m?.extraKeys || [])].filter(Boolean);

export function describeChange(before, after) {
  const old = new Map((before.modes || []).map((m) => [m.name, m]));
  const now = new Map((after.modes || []).map((m) => [m.name, m]));
  const added = [...now.keys()].filter((n) => !old.has(n));
  const removed = [...old.keys()].filter((n) => !now.has(n));
  if (removed.length) return { kind: 'remove', what: `Removed ${removed.join(', ')}` };
  if (added.length) return { kind: 'add', what: `Added ${added.join(', ')}` };
  for (const [name, m] of now) {
    const was = old.get(name);
    if (same(was, m)) continue;
    const [a, b] = [keysIn(was), keysIn(m)];
    if (!same(a.slice().sort(), b.slice().sort())) return { kind: 'keys', what: b.length < a.length ? `Removed a key from ${name}` : b.length > a.length ? `Added a key to ${name}` : `Replaced a key of ${name}` };
    if (!same(a, b)) return { kind: 'order', what: `Changed the main key of ${name}` };
    if (was.baseUrl !== m.baseUrl) return { kind: 'edit', what: `Changed the address of ${name}` };
    if (!!was.backup !== !!m.backup) return { kind: 'edit', what: `Turned backup ${m.backup ? 'on' : 'off'} for ${name}` };
    if (was.rotateKeys !== m.rotateKeys) return { kind: 'edit', what: `Turned auto rotate ${m.rotateKeys === false ? 'off' : 'on'} for ${name}` };
    if ((was.api || was.translateResponses) !== (m.api || m.translateResponses)) return { kind: 'edit', what: `Changed how Plaz talks to ${name}` };
    if (!same(was.modelNames, m.modelNames)) return { kind: 'edit', what: `Changed model names of ${name}` };
    return { kind: 'edit', what: `Edited ${name}` };
  }
  if (!same(before.defaultMode, after.defaultMode)) return { kind: 'switch', what: `Switched to ${after.defaultMode}` };
  const field = Object.keys(NAMED).find((k) => !same(before[k], after[k]) && !(k === 'blockedModels' && before[k] === undefined));
  const plainLimits = (s) => (s?.limits || []).map((l) => ({ ...l, allowDay: 0 }));
  if (field === 'spending' && before.spending?.limits && same(plainLimits(before.spending), plainLimits(after.spending))) return { kind: field, what: 'Allowed more spending for a day' };
  if (field) return { kind: field, what: NAMED[field] };
  const other = [...new Set([...Object.keys(before), ...Object.keys(after)])].find((k) => !IGNORED.includes(k) && k !== 'modes' && !same(before[k], after[k]));
  return other ? { kind: 'other', what: 'Changed a setting' } : null;
}

export function createUndo({ configPath }) {
  const file = path.join(path.dirname(configPath), 'backups', `${path.basename(configPath, '.json')}.undo.json`);
  let list = [];
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (Array.isArray(saved)) list = saved.filter((e) => e?.id && e.config && typeof e.config === 'object');
  } catch {}

  function write() {
    try {
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(`${file}.tmp`, JSON.stringify(list), { mode: 0o600 });
      fs.renameSync(`${file}.tmp`, file);
    } catch {}
  }

  return {
    save(before, after, title = '') {
      const change = describeChange(before, after);
      if (!change) return;
      const last = list.at(-1);
      if (!title && last && ['switch', 'appearance'].includes(change.kind) && last.kind === change.kind && Date.now() - last.at < JOIN_MS) {
        last.what = change.what;
        last.at = Date.now();
      } else list.push({ id: crypto.randomBytes(5).toString('hex'), at: Date.now(), kind: title ? 'back' : change.kind, what: title || change.what, config: before });
      list = list.slice(-KEEP);
      write();
    },
    list: () => list.map(({ id, at, what }) => ({ id, at, what })).reverse(),
    get: (id) => list.find((e) => e.id === id) || null,
    clear() {
      list = [];
      fs.rmSync(file, { force: true });
    },
  };
}

export function settingsBefore(entry, now) {
  const next = { ...entry.config };
  for (const key of IGNORED) {
    if (now[key] === undefined) delete next[key];
    else next[key] = now[key];
  }
  if (next.modes?.length) delete next.setupPending;
  else next.setupPending = true;
  return next;
}
