// fingerprint-worker.mjs - src/fingerprint-worker.mjs - downloads the reference library and runs fingerprint checks away from the proxy
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import crypto from 'node:crypto';
import { parentPort, workerData } from 'node:worker_threads';
import * as engine from './fingerprint-engine.mjs';

const { dir, site, mirrors, fontFile } = workerData;
const FILES = ['bank_index.json', 'shared_detector.bin', 'tokenizer_bank.json', 'fingerprint_palette.json'];
const CHECK_MS = 10 * 60_000;
const NEW_MS = 7 * 86_400_000;
const PINNED = new Set(['gpt', 'claude', 'deepseek', 'gemini', 'glm']);
const NOT_OFFERED = /(停用|关闭|禁用|不支持|不允许|does not|doesn['’]t|no longer|disabled|not (allowed|supported|enabled)).*\/v1\/|\/v1\/.*(停用|关闭|禁用|不支持|不允许|disabled|not (allowed|supported|enabled))/i;

const status = { phase: 'idle', loaded: 0, total: 0, builtAt: '', models: 0, checkedAt: 0, error: '', outdated: false, limited: false, fresh: [] };
let lib = null;
let busy = null;
let run = null;
let font = null;
let references = null;

const digest = (bytes) => crypto.createHash('sha256').update(bytes).digest('hex');
const unpack = (bytes) => (zlib.zstdDecompressSync ? zlib.zstdDecompressSync(bytes, { maxOutputLength: 400_000_000 }) : engine.decompress(bytes));
const readJson = (bytes) => JSON.parse(new TextDecoder().decode(bytes));
const file = (name) => path.join(dir, name);
const tell = () => parentPort.postMessage({ status, run: run && view(run) });
const problem = (e) => (e?.cause?.code || e?.name === 'TimeoutError' || e?.message === 'fetch failed' ? 'No connection to the library.' : e?.message || String(e));

async function get(url, ms, onBytes) {
  const res = await fetch(url, { signal: AbortSignal.timeout(ms), headers: { 'user-agent': 'PlazProxy' } });
  if (!res.ok) throw new Error(`The library answered with HTTP ${res.status}.`);
  const parts = [];
  for await (const part of res.body) {
    parts.push(part);
    onBytes?.(part.length);
  }
  return Buffer.concat(parts);
}

function assemble(raw) {
  const bank = readJson(unpack(raw['bank_index.json']));
  const detector = engine.decodeDetector(unpack(raw['shared_detector.bin']));
  if (!Array.isArray(bank.models) || !engine.supportsSharedDetector(bank, detector)) throw Object.assign(new Error('The library changed its format.'), { format: true });
  const next = { bank, detector, tokenizer: null, palette: null };
  try {
    next.tokenizer = readJson(unpack(raw['tokenizer_bank.json']));
    engine.assertTokenizerBank(next.tokenizer);
  } catch {
    next.tokenizer = null;
  }
  try {
    next.palette = readJson(unpack(raw['fingerprint_palette.json']));
    if (next.palette.schema !== 'fingerprint-palette-v1') next.palette = null;
  } catch {}
  return next;
}

function use(next, limited) {
  lib = next;
  references = null;
  const since = Date.now() - NEW_MS;
  const fresh = next.bank.models.map((m) => ({ id: m.id, name: m.display_name, family: m.family, at: Date.parse(m.added_at || '') })).filter((m) => m.at >= since);
  fresh.sort((a, b) => PINNED.has(b.family) - PINNED.has(a.family) || b.at - a.at);
  Object.assign(status, { phase: 'ready', builtAt: next.bank.built_at, models: next.bank.models.length, limited, fresh: fresh.slice(0, 5), error: '' });
}

function readCache() {
  try {
    const state = JSON.parse(fs.readFileSync(file('library.json'), 'utf8'));
    const raw = Object.fromEntries(FILES.map((name) => [name, fs.existsSync(file(`${name}.zst`)) ? fs.readFileSync(file(`${name}.zst`)) : Buffer.alloc(0)]));
    if (digest(raw['shared_detector.bin']).slice(0, 16) !== state.files['shared_detector.bin']) return null;
    return { state, next: assemble(raw) };
  } catch {
    return null;
  }
}

function writeCache(raw, state) {
  fs.mkdirSync(dir, { recursive: true });
  for (const [name, bytes] of Object.entries(raw)) {
    fs.writeFileSync(file(`${name}.tmp`), bytes);
    fs.renameSync(file(`${name}.tmp`), file(`${name}.zst`));
  }
  fs.writeFileSync(file('library.json.tmp'), JSON.stringify(state));
  fs.renameSync(file('library.json.tmp'), file('library.json'));
}

async function download(base, manifest, names, known) {
  const wanted = names.filter((name) => manifest[name]?.parts?.length);
  const idOf = (name) => manifest[name].parts[0].slice(name.length + 1).split('.')[0];
  const missing = wanted.filter((name) => known[name]?.id !== idOf(name));
  status.total = missing.reduce((n, name) => n + (Number(manifest[name].bytes) || 0), 0);
  status.loaded = 0;
  if (missing.length) status.phase = lib ? 'updating' : 'downloading';
  let told = 0;
  const raw = Object.fromEntries(Object.entries(known).map(([name, k]) => [name, k.bytes]));
  for (const name of missing) {
    const parts = await Promise.all(manifest[name].parts.map((part) => {
      if (!/^[\w.-]+$/.test(part)) throw new Error('The library list is damaged.');
      return get(`${base}chunks/${part}`, 180_000, (n) => {
        status.loaded += n;
        if (Date.now() - told > 200) {
          told = Date.now();
          tell();
        }
      });
    }));
    raw[name] = Buffer.concat(parts);
    if (digest(raw[name]).slice(0, 16) !== idOf(name)) throw new Error('A library file did not arrive intact.');
  }
  return { raw, files: Object.fromEntries(wanted.map((name) => [name, idOf(name)])), changed: missing.length > 0 };
}

async function fromSite(state) {
  const base = site.replace(/\/*$/, '/');
  const manifest = readJson(await get(`${base}manifest.json`, 12_000));
  if (!manifest['bank_index.json'] || !manifest['shared_detector.bin']) throw Object.assign(new Error('The library changed its format.'), { format: true });
  const known = Object.fromEntries(FILES.filter((name) => state?.files?.[name] && fs.existsSync(file(`${name}.zst`))).map((name) => [name, { id: state.files[name], bytes: fs.readFileSync(file(`${name}.zst`)) }]));
  const got = await download(base, manifest, FILES, known);
  if (!got.changed && lib && !status.limited) return { ...state, files: got.files };
  const next = assemble(got.raw);
  const saved = { files: got.files, limited: false };
  writeCache(got.raw, { ...saved, checkedAt: Date.now() });
  use(next, false);
  return saved;
}

async function fromMirror(base) {
  const bundle = readJson(await get(`${base}bundle.json`, 12_000));
  if (bundle.schema !== 'lmfpd-data-v1' || bundle.detector_schema !== 'shared-detector-v2') throw Object.assign(new Error('The library changed its format.'), { format: true });
  const got = await download(base, bundle.files, ['shared_detector.bin'], {});
  const bank = zlib.zstdCompressSync ? zlib.zstdCompressSync(Buffer.from(JSON.stringify({ built_at: bundle.built_at, models: bundle.models }))) : null;
  const detector = engine.decodeDetector(unpack(got.raw['shared_detector.bin']));
  const next = { bank: { built_at: bundle.built_at, models: bundle.models }, detector, tokenizer: null, palette: null };
  if (!engine.supportsSharedDetector(next.bank, detector)) throw Object.assign(new Error('The library changed its format.'), { format: true });
  const saved = { files: got.files, limited: true };
  if (bank) writeCache({ 'bank_index.json': bank, 'shared_detector.bin': got.raw['shared_detector.bin'] }, { ...saved, checkedAt: Date.now() });
  use(next, true);
  return saved;
}

let saved = null;
async function update(force) {
  if (!lib && status.phase === 'idle') {
    const cached = readCache();
    if (cached) {
      saved = cached.state;
      status.checkedAt = cached.state.checkedAt || 0;
      use(cached.next, !!cached.state.limited);
      tell();
    }
  }
  if (lib && !force && Date.now() - status.checkedAt < CHECK_MS) return;
  if (!lib) status.phase = 'checking';
  status.error = '';
  tell();
  const failures = [];
  try {
    saved = await fromSite(saved);
  } catch (e) {
    failures.push(e);
    if (!lib) {
      for (const base of mirrors) {
        try {
          saved = await fromMirror(base);
          break;
        } catch (error) {
          failures.push(error);
        }
      }
    }
  }
  status.outdated = failures.some((e) => e.format);
  if (lib) status.phase = 'ready';
  if (!failures.length || (lib && saved && !status.checkedAt)) {
    status.checkedAt = Date.now();
    try {
      fs.writeFileSync(file('library.json'), JSON.stringify({ ...saved, checkedAt: status.checkedAt }));
    } catch {}
  }
  if (failures.length) status.error = status.outdated ? 'The library changed how it works. Update Plaz Proxy to get its newest models.' : lib ? `Could not check for new models. ${problem(failures[0])}` : problem(failures[0]);
  if (!lib) status.phase = 'failed';
}

function refresh(force) {
  busy ||= update(force).catch((e) => {
    status.phase = lib ? 'ready' : 'failed';
    status.error = problem(e);
  }).finally(() => {
    busy = null;
    tell();
  });
  return busy;
}

const picksOf = (text, expected) => engine.requestedNumbers(engine.parseNumbers(String(text || '')), expected).filter((n) => n >= 1 && n <= 355);
const counted = (text, expected) => ({ count: engine.requestedNumbers(engine.parseNumbers(String(text || '')), expected).length, minimum: engine.minimumNumbers(expected), picks: picksOf(text, expected) });

function analyze(outputs) {
  if (!lib) throw new Error('The library is still loading. Try again in a moment.');
  const clean = outputs.slice(0, 3).map((o) => ({ text: String(o.text || ''), expected_count: Number(o.expected_count) || 300 }));
  const a = engine.analyzeSharedOutputs(clean, lib.bank, lib.detector, { allowPartial: true });
  const abnormal = engine.anomalousSamples(clean.map((o, i) => (a.diagnostics[i]?.accepted ? o.text : '')));
  const counts = Array(355).fill(0);
  clean.forEach((o, i) => a.diagnostics[i]?.accepted && picksOf(o.text, o.expected_count).forEach((n) => counts[n - 1]++));
  let palette = null;
  try {
    const answers = clean.filter((_, i) => a.diagnostics[i].accepted).map((o) => engine.requestedNumbers(engine.parseNumbers(o.text), o.expected_count));
    if (lib.palette && answers.length && a.results.length) palette = engine.paletteCells(engine.paletteCoordinates(answers, lib.palette), lib.palette);
  } catch {}
  return {
    decision: a.decision || 'scored',
    used: a.used_outputs,
    calibrated: a.probability_status === 'reference_calibrated',
    results: a.results.map((r) => ({ id: r.model, name: r.display_name, family: r.family_name, p: r.probability })),
    abnormal,
    counts,
    palette,
    builtAt: lib.bank.built_at,
  };
}

const view = (r) => ({
  id: r.id,
  done: r.done,
  format: r.format,
  samples: Object.fromEntries(Object.entries(r.samples).map(([i, s]) => {
    const text = r.live[i];
    if (text && r.drawn[i]?.text !== text) r.drawn[i] = { text, picks: picksOf(text, r.expected[i]) };
    return [i, { ...s, picks: r.drawn[i]?.picks || [] }];
  })),
  probe: r.probe,
});

function probeView(p) {
  const nameOf = (id) => lib.tokenizer.classes.find((c) => c.id === id);
  const v = p.verdict;
  const top = v && nameOf(v.top.id);
  const claim = v?.claim;
  return {
    requests: p.steps.length,
    error: p.error && p.error.code !== 'aborted' ? p.error.message : '',
    drift: p.baselineDrift,
    kind: v?.kind || '',
    name: top ? top.series : '',
    lab: top ? top.lab_name : '',
    confidence: v?.confidence ?? null,
    claim: claim ? { status: claim.status, expected: claim.expected.map((id) => nameOf(id)?.series || id), vendor: claim.vendor } : null,
    estimated: !!(claim?.status === 'inconsistent' && v.kind === 'exact' && ['o200k', 'cl100k'].includes(v.top.id)),
  };
}

function start(job) {
  if (run && !run.done) throw new Error('A check is already running.');
  if (job.image && !font) {
    const bytes = fs.readFileSync(fontFile);
    font = engine.promptRenderer(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.length));
  }
  const current = { id: job.id, done: false, format: job.formats[0], probe: null, samples: {}, live: {}, drawn: {}, expected: {}, stops: new Map(), stopAll: new AbortController() };
  run = current;
  for (const s of job.samples) current.expected[s.index] = s.expected_count;
  for (const s of job.samples) current.samples[s.index] = { state: 'pending', text: '', count: 0, error: '', ms: null, firstMs: null, model: '', tps: null };
  const tried = new Set();
  let nextTell = 0;

  const one = async (s) => {
    const stop = new AbortController();
    current.stops.set(s.index, stop);
    const signal = AbortSignal.any([stop.signal, current.stopAll.signal]);
    for (;;) {
      const format = current.format;
      const began = Date.now();
      const result = await engine.requestSample({
        config: { baseUrl: job.baseUrl, apiKey: 'plaz', model: job.model, effort: job.effort, format, serviceTier: job.tier, stream: job.stream },
        strict: !job.relaxed,
        timeoutMs: 180_000,
        renderPrompt: job.image ? font : undefined,
      }, { id: s.id, prompt: s.prompt, expected_count: s.expected_count }, signal, (now) => {
        if (current.format !== format) return;
        current.live[s.index] = now.rawText;
        current.samples[s.index] = { ...current.samples[s.index], state: now.state === 'streaming' ? 'streaming' : 'requesting', count: now.count, text: now.rawText.slice(-240), error: '' };
        if (Date.now() > nextTell) {
          nextTell = Date.now() + 150;
          tell();
        }
      });
      const missing = result.state === 'failed' && (/^HTTP (404|405|501)\b/.test(result.error || '') && !/model/i.test(result.error) || NOT_OFFERED.test(result.error || ''));
      if (missing && !signal.aborted) {
        tried.add(format);
        const next = current.format !== format ? current.format : job.formats.find((f) => !tried.has(f));
        if (next) {
          current.format = next;
          continue;
        }
      }
      const ok = result.state === 'complete' || result.state === 'truncated';
      current.live[s.index] = ok ? result.text : result.rawText;
      current.samples[s.index] = {
        state: ok ? (result.state === 'truncated' ? 'capped' : 'done') : result.state === 'cancelled' ? 'stopped' : 'failed',
        text: ok ? result.text : result.rawText,
        count: result.count,
        error: ok ? '' : result.error || '',
        ms: Date.now() - began,
        firstMs: result.throughput?.ttftMs ? Math.round(result.throughput.ttftMs) : null,
        model: result.responseModel || '',
        tps: result.throughput?.tokensPerSecond ? Math.round(result.throughput.tokensPerSecond) : null,
      };
      tell();
      return;
    }
  };

  const samples = (async () => {
    if (job.parallel) await Promise.all(job.samples.map(one));
    else for (const s of job.samples) await one(s);
  })();
  samples.catch(() => {}).then(async () => {
    if (job.probe && lib?.tokenizer && !current.stopAll.signal.aborted) {
      const config = { baseUrl: job.baseUrl, apiKey: 'plaz', model: job.model, effort: job.effort, format: current.format, serviceTier: job.tier, stream: job.stream };
      current.probe = { state: 'running', requests: 0 };
      tell();
      const p = await engine.probeTokenizer(config, lib.tokenizer, {
        url: engine.requestEndpoint(config),
        transport: engine.directTransport,
        signal: current.stopAll.signal,
        concurrency: job.parallel ? 4 : 1,
        onUpdate: (now) => {
          current.probe = { state: 'running', ...probeView(now) };
          tell();
        },
      });
      current.probe = { state: p.error?.code === 'aborted' ? 'stopped' : 'done', ...probeView(p) };
    }
  }).catch((e) => {
    current.probe = { state: 'done', requests: 0, error: problem(e), kind: '' };
  }).finally(() => {
    current.done = true;
    tell();
  });
}

const publicModel = (m) => ({ id: m.id, name: m.display_name, family: m.family_name, familyId: m.family, samples: m.response_count, numbers: m.valid_number_count ?? null, efforts: m.reference_efforts || [], sources: Object.keys(m.sources || {}), added: m.added_at || '', updated: m.updated_at || '', palette: m.palette || null, nearest: m.nearest_models || [] });

async function loadReferences() {
  if (references) return references;
  const base = site.replace(/\/*$/, '/');
  const manifest = readJson(await get(`${base}manifest.json`, 12_000));
  const bytes = Buffer.concat(await Promise.all(manifest['unified_reference.jsonl'].parts.map((part) => get(`${base}chunks/${part}`, 120_000))));
  references = new Map();
  for (const line of new TextDecoder().decode(unpack(bytes)).split('\n')) {
    if (!line) continue;
    const batch = JSON.parse(line);
    const list = references.get(batch.model.id) || [];
    for (const s of batch.samples) list.push({ prompt: s.prompt || '', text: s.text || '', expected: s.expected_count || 0, at: s.finished_at || s.started_at || batch.created_at || '', effort: s.reasoning_effort ?? batch.request?.reasoning_effort ?? null });
    references.set(batch.model.id, list);
  }
  return references;
}

const ops = {
  open: () => void refresh(false),
  refresh: () => refresh(true),
  prompts: ({ count = 3, kept = [] }) => engine.generateChallenges(count, kept),
  count: ({ outputs }) => outputs.slice(0, 3).map((o) => counted(o.text, Number(o.expected_count) || 300)),
  analyze: async ({ outputs }) => {
    if (!lib && busy) await busy;
    return analyze(outputs);
  },
  models: () => (lib ? lib.bank.models.map(publicModel) : []),
  references: async ({ id, offset = 0 }) => {
    const list = (await loadReferences()).get(id) || [];
    return { total: list.length, items: list.slice(offset, offset + 5) };
  },
  start,
  stop: ({ indexes }) => {
    if (!run) return;
    if (indexes) for (const i of indexes) run.stops.get(i)?.abort();
    else run.stopAll.abort();
  },
};

parentPort.on('message', async ({ call, op, args }) => {
  try {
    parentPort.postMessage({ call, result: await ops[op](args || {}), status, run: run && view(run) });
  } catch (e) {
    parentPort.postMessage({ call, error: problem(e), status, run: run && view(run) });
  }
});
