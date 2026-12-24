// codexmodels.mjs - src/codexmodels.mjs - gives Codex one model list with every provider's models, under the names Plaz shows
import crypto from 'node:crypto';
import fs from 'node:fs';

export const NOT_CHAT = /embed|image|audio|realtime|transcribe|tts|whisper|dall|moderation|rerank|video|sora|veo|imagen|ocr|guard/i;
export const MOST_MODELS = 100;
const SMALL_LIST_BYTES = 900_000;
const DEFAULT_SIZE = 272_000;
const CLAUDE_SIZE = 200_000;
const LEVEL_TEXT = {
  none: 'Answers without thinking first',
  low: 'Fast answers with lighter thinking',
  medium: 'Balances speed and thinking for everyday work',
  high: 'More thinking for complex problems',
  xhigh: 'Extra thinking for complex problems',
  max: 'The most thinking for the hardest problems',
};

const tail = (id) => String(id).split('/').at(-1).toLowerCase();
const gptParts = (id) => {
  const match = /^gpt-(\d+)(?:[.-](\d{1,2})(?!\d))?(?:-([a-z-]+?))?(?:-\d{4}-?\d{2}-?\d{2})?$/.exec(tail(id));
  return match && { version: Number(match[1]) * 100 + Number(match[2] || 0), family: match[3] || '' };
};

let catalog = null;
function official() {
  if (catalog) return catalog;
  try {
    const { standard, models } = JSON.parse(fs.readFileSync(new URL('./codex-catalog.json', import.meta.url), 'utf8'));
    catalog = { standard, models: new Map([...models].sort((a, b) => a.priority - b.priority).map((m) => [m.slug, m])) };
  } catch {
    catalog = { standard: 'You are a coding agent running in the Codex CLI, a terminal-based coding assistant. Be precise, safe and helpful.', models: new Map() };
  }
  return catalog;
}

const exactOf = (id) => official().models.get(tail(id)) || null;

function nearestOf(id) {
  const parts = gptParts(id);
  if (!parts || parts.version < 502) return null;
  const known = [...official().models.values()].filter((m) => m.visibility === 'list').map((m) => ({ m, ...gptParts(m.slug) }));
  const newest = (list) => list.sort((a, b) => b.version - a.version)[0]?.m || null;
  return newest(known.filter((k) => k.family === parts.family && Math.floor(k.version / 100) === Math.floor(parts.version / 100)))
    || newest(known.filter((k) => k.family === (parts.version >= 600 ? 'sol' : '')));
}

export function splitProvider(model, names) {
  const text = String(model || '');
  const name = [...names].sort((a, b) => b.length - a.length).find((n) => text.length > n.length + 1 && text.endsWith(`@${n}`));
  return name ? { model: text.slice(0, -name.length - 1), provider: name } : null;
}

export function sizeLimitFor(version) {
  const [, major, minor] = /^(\d+)\.(\d+)/.exec(String(version || '')) || [];
  return Number(major) > 0 || Number(minor) >= 166 ? Infinity : SMALL_LIST_BYTES;
}

function fitTo(entries, limit) {
  if (limit === Infinity) return entries;
  const sizeOf = (entry) => Buffer.byteLength(JSON.stringify(entry)) + 200;
  const slim = entries.map(({ model_messages, ...entry }) => entry);
  const weights = slim.map(sizeOf);
  const kept = new Set();
  let used = 1000;
  for (const [i, weight] of weights.entries()) {
    if (used + weight > limit) continue;
    used += weight;
    kept.add(i);
  }
  return entries.flatMap((entry, i) => {
    if (!kept.has(i)) return [];
    const more = sizeOf(entry) - weights[i];
    if (used + more > limit) return [slim[i]];
    used += more;
    return [entry];
  });
}

export function createCodexModels({ providers, active, usableModels, listOf, labelFor, sizeOf, levelsOf, isBlocked, usedLately = () => false }) {
  const nameOf = (mode, id) => {
    const label = labelFor(mode, id);
    if (label && label !== id) return label;
    const known = exactOf(id);
    if (known) return known.display_name;
    const listed = listOf(mode)?.find((m) => m?.id === id);
    const theirs = [listed?.display_name, listed?.name].find((n) => typeof n === 'string' && n.trim() && n.length <= 80);
    return theirs?.trim() || id;
  };

  const rank = (mode, id) => {
    const known = exactOf(id);
    if (known) return known.priority;
    return usedLately(mode.name, id) ? 500 : 1000;
  };

  function modelsOf(mode) {
    const ids = mode.model ? [mode.model] : usableModels(mode, (listOf(mode) || []).map((m) => String(m?.id || '')).filter(Boolean)).filter((id) => !NOT_CHAT.test(tail(id)));
    return ids.map((id, at) => ({ id, at, rank: rank(mode, id) })).sort((a, b) => a.rank - b.rank || a.at - b.at).map((m) => m.id);
  }

  function plan(only = null, most = MOST_MODELS) {
    const main = only || active();
    if (!main) return [];
    const row = (mode, id, suffix) => ({
      slug: suffix ? `${id}@${mode.name}` : id,
      id,
      name: suffix ? `${nameOf(mode, id)} (${mode.name})` : nameOf(mode, id),
      about: suffix ? `Always uses ${mode.name}.` : only ? `Uses ${mode.name}.` : `Uses the provider picked in Plaz, now ${mode.name}.`,
      size: Math.floor(Number(sizeOf(mode, id)) || 0),
    });
    const several = !only && providers().length > 1;
    let own = modelsOf(main).map((id) => row(main, id));
    if (!own.length) own = [...official().models.values()].filter((m) => m.visibility === 'list' && !isBlocked(main, m.slug)).map((m) => row(main, m.slug));
    const groups = [own, ...(several ? providers().map((mode) => modelsOf(mode).map((id) => row(mode, id, true))) : [])];
    const taken = groups.map(() => 0);
    let left = most;
    for (let more = true; more && left > 0;) {
      more = false;
      groups.forEach((group, i) => {
        if (left > 0 && taken[i] < group.length) {
          taken[i]++;
          left--;
          more = true;
        }
      });
    }
    const seen = new Set();
    return groups.flatMap((group, i) => group.slice(0, taken[i])).filter((r) => !seen.has(r.slug) && seen.add(r.slug));
  }

  function entryOf(row, at) {
    const shown = { slug: row.slug, display_name: row.name, description: row.about, priority: at + 1, supported_in_api: true };
    const smaller = (known) => (row.size && row.size < known.context_window ? { context_window: row.size, max_context_window: row.size } : {});
    const exact = exactOf(row.id);
    if (exact) return { ...exact, ...smaller(exact), ...shown };
    const levels = (levelsOf(row.id) || []).map((effort) => ({ effort, description: LEVEL_TEXT[effort] }));
    const near = nearestOf(row.id);
    if (near) return { ...near, ...smaller(near), ...shown, ...(levels.length ? { supported_reasoning_levels: levels, default_reasoning_level: 'medium' } : {}) };
    const room = row.size || (/claude/i.test(row.id) ? CLAUDE_SIZE : DEFAULT_SIZE);
    return {
      ...shown,
      ...(levels.length ? { default_reasoning_level: 'medium' } : {}),
      supported_reasoning_levels: levels,
      shell_type: 'unified_exec',
      visibility: 'list',
      support_verbosity: false,
      truncation_policy: { mode: 'bytes', limit: 10_000 },
      context_window: room,
      max_context_window: room,
      base_instructions: official().standard,
      experimental_supported_tools: [],
    };
  }

  const tagOf = (rows) => `"plaz-${crypto.createHash('sha256').update(JSON.stringify(rows)).digest('hex').slice(0, 24)}"`;

  return {
    tag: (only) => tagOf(plan(only)),
    list(only, version = '') {
      const limit = sizeLimitFor(version);
      let rows = plan(only);
      let models = fitTo(rows.map(entryOf), limit);
      if (models.length < rows.length) {
        const tag = tagOf(rows);
        for (let most = models.length; models.length < rows.length && most > 0; most--) {
          rows = plan(only, most);
          models = fitTo(rows.map(entryOf), limit);
        }
        return { tag, body: { object: 'list', data: rows.map((r) => ({ id: r.slug, object: 'model', owned_by: 'plaz' })), models } };
      }
      return { tag: tagOf(rows), body: { object: 'list', data: rows.map((r) => ({ id: r.slug, object: 'model', owned_by: 'plaz' })), models } };
    },
  };
}
