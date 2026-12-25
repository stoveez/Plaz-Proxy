// fingerprint.mjs - src/fingerprint.mjs - starts the fingerprint worker when it is needed and stops it when it is not
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { Worker } from 'node:worker_threads';

const IDLE_MS = 10 * 60_000;
export const FINGERPRINT_SITE = 'https://lm.ikale.io/data/';
const MIRRORS = ['https://cdn.jsdelivr.net/npm/lmfpd-data@latest/', 'https://cdn.jsdmirror.com/npm/lmfpd-data@latest/'];
const FORMATS = { chat: ['openai'], responses: ['responses'], messages: ['anthropic'] };
const KEEP = 60;
const TIERS = ['default', 'flex', 'fast', 'ultrafast'];

const plain = (name) => String(name || '').toLowerCase().split('/').at(-1).replace(/[^a-z0-9]+/g, '-');

export function createFingerprint({ dir, fontFile, baseUrlFor, responsesOnly, log = () => {} }) {
  let worker = null;
  let status = { phase: 'idle', fresh: [] };
  let run = null;
  let calls = 0;
  let idle = null;
  let token = '';
  let appOnly = false;
  const waiting = new Map();

  function rest() {
    clearTimeout(idle);
    idle = setTimeout(() => (run && !run.done ? rest() : stopWorker()), IDLE_MS);
    idle.unref?.();
  }

  function stopWorker() {
    const old = worker;
    worker = null;
    token = '';
    status = { ...status, phase: 'idle' };
    for (const w of waiting.values()) w.reject(new Error('The fingerprint check was closed. Try again.'));
    waiting.clear();
    old?.terminate();
  }

  function open() {
    if (worker) return worker;
    const own = new Worker(new URL('./fingerprint-worker.mjs', import.meta.url), {
      workerData: { dir, fontFile, site: process.env.PLAZ_FINGERPRINT_SITE || FINGERPRINT_SITE, mirrors: process.env.PLAZ_FINGERPRINT_SITE ? [] : MIRRORS },
      resourceLimits: { maxOldGenerationSizeMb: 1024 },
    });
    worker = own;
    own.unref();
    own.on('message', (m) => {
      if (worker !== own) return;
      status = m.status;
      run = m.run || run;
      if (run?.done) token = '';
      if (m.call === undefined) return;
      const w = waiting.get(m.call);
      waiting.delete(m.call);
      if (m.error) w?.reject(new Error(m.error));
      else w?.resolve(m.result);
    });
    own.on('error', (e) => {
      log({ event: 'fingerprint_failed', reason: String(e?.message || e).slice(0, 200) });
      if (worker !== own) return;
      if (run && !run.done) run = { ...run, done: true };
      stopWorker();
      status = { ...status, phase: 'failed', error: 'The fingerprint check stopped by accident. Try again.' };
    });
    return own;
  }

  function ask(op, args) {
    const target = open();
    rest();
    const call = ++calls;
    return new Promise((resolve, reject) => {
      waiting.set(call, { resolve, reject });
      target.postMessage({ call, op, args });
    });
  }

  const pastFile = path.join(dir, 'checks.json');
  let past = null;

  function readPast() {
    if (past) return past;
    try {
      const list = JSON.parse(fs.readFileSync(pastFile, 'utf8'));
      past = Array.isArray(list) ? list.filter((c) => c?.id && Array.isArray(c.results) && Array.isArray(c.counts)) : [];
    } catch {
      past = [];
    }
    return past;
  }

  function writePast() {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(`${pastFile}.tmp`, JSON.stringify(past));
      fs.renameSync(`${pastFile}.tmp`, pastFile);
    } catch (e) {
      log({ event: 'fingerprint_failed', reason: `could not save the list of checks: ${String(e?.message || e).slice(0, 160)}` });
    }
  }

  function remember(result, about) {
    if (!result?.results?.length) return '';
    const text = (value) => String(value || '').trim().slice(0, 200);
    const entry = { id: crypto.randomBytes(5).toString('hex'), at: Date.now(), provider: text(about.provider), model: text(about.model), auto: about.auto === true, ...result, results: result.results.slice(0, 8) };
    const asked = plain(entry.model);
    const own = result.results.find((r) => about.asked && r.id === about.asked) || asked && result.results.find((r) => [r.id, r.name].some((n) => plain(n) === asked));
    if (own && !entry.results.includes(own)) entry.results.push(own);
    const list = readPast();
    const same = list.findIndex((c) => c.model === entry.model && c.provider === entry.provider && c.counts.join() === entry.counts.join());
    if (same >= 0) entry.id = list.splice(same, 1)[0].id;
    list.unshift(entry);
    list.length = Math.min(list.length, KEEP);
    writePast();
    return entry.id;
  }

  function cleanSamples(list) {
    if (!Array.isArray(list) || !list.length || list.length > 3) throw new Error('Choose one to three samples.');
    return list.map((s) => {
      const index = Number(s?.index);
      const expected = Number(s?.expected_count);
      const prompt = String(s?.prompt || '');
      if (![0, 1, 2].includes(index) || !(expected >= 80 && expected <= 355) || !prompt || prompt.length > 4000) throw new Error('A sample is not valid.');
      return { index, expected_count: expected, prompt, id: String(s.id || '') };
    });
  }

  return {
    allows: (value) => !!token && value.length === token.length && crypto.timingSafeEqual(Buffer.from(value), Buffer.from(token)),
    noteAppOnly: () => { appOnly = true; },
    snapshot: () => ({ ...status, run: run ? { ...run, appOnly } : null }),
    ask,
    past: () => readPast(),
    forget(id) {
      past = id ? readPast().filter((c) => c.id !== id) : [];
      writePast();
      return past;
    },
    async analyze(body) {
      const result = await ask('analyze', { outputs: body.outputs });
      return { ...result, saved: body.about ? remember(result, body.about) : '' };
    },
    async start(body, mode) {
      if (run && !run.done) throw new Error('A check is already running.');
      const samples = cleanSamples(body.samples);
      const model = String(body.model || '').trim();
      if (!model || model.length > 200) throw new Error('Pick a model first.');
      token = crypto.randomBytes(16).toString('hex');
      appOnly = false;
      const id = crypto.randomBytes(4).toString('hex');
      const formats = FORMATS[body.api] || (responsesOnly(mode) ? ['responses', 'openai', 'anthropic'] : ['openai', 'responses', 'anthropic']);
      run = { id, done: false, format: formats[0], probe: null, samples: Object.fromEntries(samples.map((s) => [s.index, { state: 'pending', text: '', count: 0 }])) };
      try {
        await ask('start', { id, model, samples, formats, baseUrl: baseUrlFor(token, mode), effort: String(body.effort || '').slice(0, 20), tier: TIERS.includes(body.tier) ? body.tier : 'default', stream: body.stream !== false, parallel: body.parallel !== false, relaxed: body.relaxed !== false, image: body.image === true, probe: body.probe === true });
      } catch (e) {
        run = null;
        token = '';
        throw e;
      }
      return id;
    },
  };
}
