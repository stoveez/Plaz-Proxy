// history.mjs - src/history.mjs - searches saved requests and turns them into a spreadsheet file
import fs from 'node:fs';
import readline from 'node:readline';

export const OLD_LOGS = 4;
export const PROVIDER_ID_HEADERS = ['x-request-id', 'x-oneapi-request-id', 'request-id', 'x-new-api-request-id', 'cf-ray'];

export const isWrongModel = (r) => r.outcome === 'model_swapped' || r.mismatch === true;
const ANSWERED = new Set(['ok', 'non_stream_passthrough']);

const TESTS = {
  ok: (r) => ANSWERED.has(r.outcome) && !isWrongModel(r),
  wrong: isWrongModel,
  blocked: (r) => /^(model_(blocked|not_allowed|required)|spending_limit)$/.test(r.outcome || ''),
  retried: (r) => (r.retries || 0) > 0,
  failed: (r) => !ANSWERED.has(r.outcome) && !['client_disconnected', 'stopped_by_you'].includes(r.outcome),
};

const textOf = (r) => [r.id, r.upstreamId, r.app, r.mode, r.model, r.upstreamModel, r.servedModel, r.effort, r.outcome, r.error, r.blockReason, r.path, r.httpStatusToClient, ...(r.statuses || []), ...(r.switches || [])].filter((v) => v != null).join(' ').toLowerCase();

export async function searchHistory(logFile, { q = '', provider = '', result = '', since = 0, limit = 200 } = {}) {
  const words = String(q).toLowerCase().split(/\s+/).filter(Boolean).slice(0, 12);
  const test = TESTS[result] || (() => true);
  const found = new Map();
  for (const file of [...Array.from({ length: OLD_LOGS }, (_, i) => `${logFile}.${OLD_LOGS - i}`), logFile]) {
    let stat;
    try {
      stat = fs.statSync(file);
    } catch {
      continue;
    }
    if (since && stat.mtimeMs < since) continue;
    const lines = readline.createInterface({ input: fs.createReadStream(file, 'utf8'), crlfDelay: Infinity });
    for await (const line of lines) {
      if (!line.includes('"event":"request"')) continue;
      let r;
      try {
        r = JSON.parse(line);
      } catch {
        continue;
      }
      if (r.event !== 'request' || r.method !== 'POST') continue;
      if (since && Date.parse(r.ts) < since) continue;
      if (provider && r.mode !== provider) continue;
      if (!test(r)) continue;
      if (words.length) {
        const text = textOf(r);
        if (!words.every((w) => text.includes(w))) continue;
      }
      found.set(`${r.id}${r.ts}`, r);
    }
  }
  const rows = [...found.values()].sort((a, b) => Date.parse(b.ts) - Date.parse(a.ts));
  return { total: rows.length, rows: limit ? rows.slice(0, limit) : rows };
}

const localTime = (ts) => {
  const d = new Date(ts);
  const two = (n) => String(n).padStart(2, '0');
  return Number.isNaN(d.getTime()) ? '' : `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())} ${two(d.getHours())}:${two(d.getMinutes())}:${two(d.getSeconds())}`;
};
const seconds = (ms) => (ms == null ? '' : (ms / 1000).toFixed(2));

const COLUMNS = [
  ['Time (this PC)', (r) => localTime(r.ts)],
  ['Time (UTC)', (r) => r.ts],
  ['Provider', (r) => r.mode],
  ['Providers tried', (r) => (r.tried || [r.mode]).join(' > ')],
  ['App', (r) => r.app],
  ['Model asked for', (r) => r.model],
  ['Model sent', (r) => r.upstreamModel],
  ['Model that answered', (r) => r.servedModel],
  ['Wrong model', (r) => (isWrongModel(r) ? 'yes' : r.servedModel ? 'no' : '')],
  ['Reasoning', (r) => r.effort],
  ['Result', (r) => r.outcome],
  ['HTTP', (r) => r.httpStatusToClient],
  ['Attempts', (r) => r.attempts],
  ['Status trail', (r) => (r.statuses || []).join(' > ')],
  ['Input tokens', (r) => r.usage?.input],
  ['Cached tokens', (r) => r.usage?.cached],
  ['Output tokens', (r) => r.usage?.output],
  ['Estimated cost (USD)', (r) => (r.cost == null ? '' : Number(r.cost).toFixed(6))],
  ['First words (s)', (r) => seconds(r.firstContentMs)],
  ['Total (s)', (r) => seconds(r.totalMs)],
  ['Provider request ID', (r) => r.upstreamId],
  ['Plaz request ID', (r) => r.id],
  ['Details', (r) => r.blockReason || r.error],
];

function cell(value) {
  let text = value == null ? '' : String(value).replace(/[\r\n]+/g, ' ');
  if (/^[=+\-@\t]/.test(text) && !/^-?\d+(\.\d+)?$/.test(text)) text = `'${text}`;
  return /[",]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text;
}

export function toCsv(rows) {
  return `\uFEFF${[COLUMNS.map(([name]) => name), ...rows.map((r) => COLUMNS.map(([, read]) => cell(read(r))))].map((line) => line.join(',')).join('\r\n')}\r\n`;
}
