// Notices when another program replaces the settings Plaz wrote for an app, repairs them and says who may be behind it.
import fs from 'node:fs';
import path from 'node:path';

const REPEAT_MS = 45 * 60_000;
const NOT_A_COPY = /\.(before-plaz(-cleanup)?|plaz-tmp|not-used)(-\d+)?$/;

function copyOf(file, text) {
  try {
    const dir = path.dirname(file);
    const base = path.basename(file);
    const twins = fs.readdirSync(dir).filter((name) => {
      if (name === base || !name.startsWith(base) || NOT_A_COPY.test(name)) return false;
      const full = path.join(dir, name);
      const st = fs.lstatSync(full);
      return st.isFile() && st.size === Buffer.byteLength(text) && fs.readFileSync(full, 'utf8') === text;
    });
    return twins.length ? path.join(dir, twins.sort((a, b) => a.length - b.length)[0]) : '';
  } catch {
    return '';
  }
}

export function rhythm(times) {
  if (times.length < 3) return 0;
  const gaps = times.slice(1).map((t, i) => t - times[i]).sort((a, b) => a - b);
  const shortest = gaps[0];
  const beat = shortest >= 45_000 ? Math.round(shortest / 60_000) * 60_000 : 0;
  if (!beat || beat > 60 * 60_000) return 0;
  const steady = gaps.every((g) => Math.abs(g / beat - Math.round(g / beat)) * beat <= Math.max(8000, beat * 0.08));
  return steady ? beat / 60_000 : 0;
}

export function createKeeper({ filesOf, read, ownedText, connected, wrong, repair, autoRepair, onRepeat = () => {}, log = () => {}, pauseMs = 60_000, now = Date.now }) {
  const known = new Map();

  const signOf = (id) => filesOf(id).filter(Boolean).map((file) => {
    try {
      const st = fs.statSync(file);
      return `${file}:${st.mtimeMs}:${st.ctimeMs}:${st.size}`;
    } catch {
      return `${file}:-`;
    }
  }).join('|');
  const look = (id) => ({ sign: signOf(id), owned: ownedText(id), on: connected(id) });

  function remember(id) {
    const before = known.get(id);
    try {
      known.set(id, { events: [], repairedAt: 0, ...before, ...look(id), gone: false, broken: false, left: false, waiting: '' });
    } catch {}
  }

  const forget = (id) => known.delete(id);

  const due = () => [...known.keys()].filter((id) => {
    const k = known.get(id);
    const sign = signOf(id);
    if (sign === k.sign && !k.waiting) return false;
    if (sign !== k.glimpse) {
      k.glimpse = sign;
      return false;
    }
    return !k.waiting || sign !== k.waiting || now() - k.repairedAt >= pauseMs;
  });

  async function settle(id) {
    const k = known.get(id);
    if (!k) return;
    let seen;
    try {
      seen = look(id);
    } catch {
      return;
    }
    if ((seen.sign === k.sign && !k.waiting) || seen.sign !== k.glimpse) return;
    if (seen.on && (seen.owned === k.owned || !(await wrong(id)))) {
      Object.assign(k, seen, { gone: false, broken: false, waiting: '' });
      return;
    }
    if (k.waiting !== seen.sign) {
      const file = filesOf(id).filter(Boolean)[0];
      const copy = copyOf(file, read(file));
      k.events = [...k.events.filter((e) => now() - e.at < 24 * 60 * 60_000), { at: now(), copy }].slice(-60);
      log({ event: 'app_settings_replaced', app: id, times: k.events.length, ...(copy ? { copy: path.basename(copy) } : {}) });
    }
    if (!seen.on) {
      Object.assign(k, seen, { gone: true, broken: true, waiting: '' });
    } else if (k.left || !autoRepair()) {
      Object.assign(k, seen, { broken: true, waiting: '' });
    } else if (now() - k.repairedAt < pauseMs) {
      Object.assign(k, { broken: true, waiting: seen.sign });
      return;
    } else {
      k.repairedAt = now();
      if (await repair(id)) remember(id);
      else Object.assign(k, seen, { broken: true, waiting: '' });
    }
    if (state(id)) onRepeat(id);
  }

  function state(id) {
    const k = known.get(id);
    if (!k || k.left || !k.events.length) return null;
    const last = k.events.at(-1);
    if (!k.gone && (k.events.length < 2 || (!k.broken && now() - last.at > REPEAT_MS))) return null;
    const recent = k.events.filter((e) => now() - e.at < 3 * 60 * 60_000);
    const copy = [...k.events].reverse().find((e) => e.copy && fs.existsSync(e.copy))?.copy || '';
    return { times: Math.max(1, recent.length), last: last.at, every: rhythm(recent.map((e) => e.at)), copy, gone: k.gone, broken: k.broken };
  }

  function setAside(id) {
    const { copy } = state(id) || {};
    if (!copy) return '';
    let target = `${copy}.not-used`;
    for (let n = 2; fs.existsSync(target); n++) target = `${copy}.not-used-${n}`;
    fs.renameSync(copy, target);
    log({ event: 'old_copy_set_aside', app: id, file: path.basename(copy) });
    return target;
  }

  function clear(id) {
    const k = known.get(id);
    if (k) Object.assign(k, { events: [], repairedAt: 0 });
  }

  function leave(id) {
    const k = known.get(id);
    if (k) Object.assign(k, { left: true, events: [] });
  }

  return { remember, forget, due, settle, state, setAside, clear, leave };
}
