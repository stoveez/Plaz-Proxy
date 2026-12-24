// modelnews.mjs - src/modelnews.mjs - notices models a provider added or took away, using lists Plaz loads anyway
import fs from 'node:fs';

const KEEP_NEWS = 60;
const GONE_AFTER_MS = 30 * 60_000;
const FORGET_MS = 60 * 24 * 60 * 60_000;

export function createModelNews({ file, isUsed = () => false, onNews = () => {}, now = Date.now }) {
  let data = { seen: {}, news: [] };
  try {
    const saved = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (saved?.seen && Array.isArray(saved.news)) data = saved;
  } catch {}
  let timer = null;
  const save = () => {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      try {
        fs.writeFileSync(`${file}.tmp`, JSON.stringify(data), { mode: 0o600 });
        fs.renameSync(`${file}.tmp`, file);
      } catch {}
    }, 1000);
    timer.unref?.();
  };

  function note(provider, address, ids) {
    const list = [...new Set(ids.filter(Boolean))].slice(0, 5000);
    if (!list.length) return null;
    const at = now();
    const before = data.seen[provider]?.address === address ? data.seen[provider].models : null;
    const models = {};
    const added = [];
    for (const id of list) {
      if (before && !before[id]) added.push(id);
      models[id] = { at };
    }
    const gone = [];
    for (const [id, was] of Object.entries(before || {})) {
      if (models[id] || at - was.at > FORGET_MS) continue;
      const missing = was.missing || at;
      models[id] = { at: was.at, missing, ...(was.told ? { told: true } : {}) };
      if (!was.told && at - missing >= GONE_AFTER_MS) {
        models[id].told = true;
        gone.push(id);
      }
    }
    data.seen[provider] = { address, models };
    save();
    if (!added.length && !gone.length) return null;
    const entry = { at: new Date(at).toISOString(), provider, added, gone, used: gone.filter((id) => isUsed(provider, id)) };
    data.news = [entry, ...data.news].slice(0, KEEP_NEWS);
    onNews(entry);
    return entry;
  }

  return {
    note,
    known: (provider, address) => (data.seen[provider]?.address === address ? Object.entries(data.seen[provider].models).filter(([, m]) => !m.missing).map(([id]) => ({ id })) : null),
    news: () => data.news,
    addedLately: (provider, days = 7) => new Set(data.news.filter((n) => n.provider === provider && now() - Date.parse(n.at) < days * 86_400_000).flatMap((n) => n.added)),
    forget(provider) {
      delete data.seen[provider];
      data.news = data.news.filter((n) => n.provider !== provider);
      save();
    },
  };
}
