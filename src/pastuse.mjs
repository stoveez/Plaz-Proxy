// pastuse.mjs - src/pastuse.mjs - adds up tokens from the logs Codex, Claude Code and Gemini CLI keep on this PC, without changing them
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const TIME_LIMIT_MS = 60_000;
const count = (v) => (Number(v) > 0 ? Math.round(Number(v)) : 0);
const localDay = (at) => {
  const d = new Date(at);
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

function filesIn(dir, since, depth = 6) {
  const out = [];
  let entries = [];
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const e of entries) {
    const file = path.join(dir, e.name);
    if (e.isDirectory()) {
      if (depth > 0) out.push(...filesIn(file, since, depth - 1));
    } else if (/\.jsonl?$/.test(e.name)) {
      try {
        const { mtimeMs, size } = fs.statSync(file);
        if (mtimeMs >= since) out.push({ file, mtimeMs, size });
      } catch {}
    }
  }
  return out;
}

async function* linesOf(file) {
  const lines = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
  for await (const line of lines) yield line;
}

const parse = (line) => {
  try {
    return JSON.parse(line);
  } catch {
    return null;
  }
};

const READERS = {
  async codex(file, add) {
    let model = '';
    let plaz = false;
    let before = '';
    for await (const line of linesOf(file)) {
      if (!/"(session_meta|turn_context|token_count)"/.test(line.slice(0, 400))) continue;
      const row = parse(line);
      const p = row?.payload;
      if (!p) continue;
      if (row.type === 'session_meta') plaz = /^(plaz|abdo)(-|$)/.test(p.model_provider || '');
      else if (row.type === 'turn_context') model = p.model || model;
      else if (p.type === 'token_count' && p.info?.last_token_usage) {
        const total = JSON.stringify(p.info.total_token_usage);
        if (total === before) continue;
        before = total;
        const u = p.info.last_token_usage;
        add(`${row.timestamp}|${total}`, { at: row.timestamp, model: plaz ? model.replace(/@[^@/]+$/, '') : model, plaz, input: count(u.input_tokens), cached: count(u.cached_input_tokens), output: count(u.output_tokens) });
      }
    }
  },
  async claude(file, add) {
    for await (const line of linesOf(file)) {
      if (!line.includes('"usage"') || !line.includes('"assistant"')) continue;
      const row = parse(line);
      const u = row?.type === 'assistant' && row.message?.usage;
      if (!u || row.message.model === '<synthetic>') continue;
      const cached = count(u.cache_read_input_tokens);
      add(`${row.message.id}|${row.requestId || row.requestRef || ''}|${row.message.id === 'msg_1' ? row.sessionId : ''}`, { at: row.timestamp, model: row.message.model, plaz: null, input: count(u.input_tokens) + cached + count(u.cache_creation_input_tokens), cached, output: count(u.output_tokens) });
    }
  },
  async gemini(file, add) {
    const use = (m) => {
      if (m?.type === 'gemini' && m.tokens) add(m.id, { at: m.timestamp, model: m.model || '', plaz: null, input: count(m.tokens.input), cached: count(m.tokens.cached), output: count(m.tokens.output) + count(m.tokens.thoughts) });
    };
    if (file.endsWith('.jsonl')) {
      for await (const line of linesOf(file)) if (line.includes('"tokens"')) use(parse(line));
    } else for (const m of parse(fs.readFileSync(file, 'utf8'))?.messages || []) use(m);
  },
};

export async function readPast({ codexDir, claudeDir, geminiDir, days = 30, timeLimit = TIME_LIMIT_MS }) {
  const start = Date.now();
  const first = new Date();
  first.setHours(0, 0, 0, 0);
  first.setDate(first.getDate() - (Math.min(366, Math.max(1, days)) - 1));
  const from = first.getTime();
  const sources = { codex: [path.join(codexDir, 'sessions'), path.join(codexDir, 'archived_sessions')], claude: [path.join(claudeDir, 'projects')], gemini: [path.join(geminiDir, 'tmp')] };
  const rows = new Map();
  let files = 0;
  let partial = false;
  for (const [app, dirs] of Object.entries(sources)) {
    const seen = new Map();
    const found = dirs.flatMap((dir) => filesIn(dir, from)).filter((f) => app !== 'gemini' || /[\\/]chats[\\/]/.test(f.file)).sort((a, b) => b.mtimeMs - a.mtimeMs);
    for (const { file } of found) {
      if (Date.now() - start > timeLimit) {
        partial = true;
        break;
      }
      files++;
      try {
        await READERS[app](file, (id, use) => seen.set(id, use));
      } catch {}
    }
    for (const use of seen.values()) {
      const at = Date.parse(use.at);
      if (!(at >= from) || !(use.input + use.output)) continue;
      const day = localDay(at);
      const id = `${day}\n${app}\n${use.model}\n${use.plaz}`;
      const row = rows.get(id) || { day, app, model: use.model || 'unknown', plaz: use.plaz, requests: 0, input: 0, cached: 0, output: 0 };
      row.requests++;
      row.input += use.input;
      row.cached += Math.min(use.cached, use.input);
      row.output += use.output;
      rows.set(id, row);
    }
  }
  return { from: localDay(from), files, partial, rows: [...rows.values()].sort((a, b) => b.day.localeCompare(a.day) || b.input - a.input) };
}

export function readPastAside(options) {
  return new Promise((resolve, reject) => {
    const worker = new Worker(new URL(import.meta.url), { workerData: { pastuse: options }, resourceLimits: { maxOldGenerationSizeMb: 512 } });
    worker.once('message', (m) => {
      if (m.error) reject(new Error(m.error));
      else resolve(m.result);
      worker.terminate();
    });
    worker.once('error', reject);
    worker.once('exit', () => reject(new Error('Reading the logs stopped early.')));
    worker.unref();
  });
}

if (!isMainThread && workerData?.pastuse) {
  readPast(workerData.pastuse).then((result) => parentPort.postMessage({ result }), (e) => parentPort.postMessage({ error: String(e?.message || e) }));
}
