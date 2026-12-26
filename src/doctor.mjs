// doctor.mjs - src/doctor.mjs - repairs provider addresses, picks a model to test with and finds problems to fix
const LOCAL_HOST = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.|\[?::1\]?$)|\.local$/i;
const OFFLINE = /^(ENOTFOUND|EAI_AGAIN|ENETUNREACH|ENETDOWN|EADDRNOTAVAIL)$/;
const NOT_CHAT = /embed|whisper|tts|audio|image|dall-?e|moderation|rerank|realtime|transcribe|search|sora|video|guard|ocr|imagen|veo|speech|(^|[-_./])pro($|[-_.])/i;
const FINE_MS = 12 * 60 * 60_000;
const RECHECK_MS = 5 * 60_000;
const MAX_RECHECK_MS = 60 * 60_000;
const FAMILIES = [/^gpt-\d/, /^claude/, /^gemini/, /^deepseek/, /^grok/, /^qwen/, /^glm/, /^kimi/];

export const hasVersion = (url) => /\/v\d+\w*(\/|$)/i.test(url.replace(/^https?:\/\/[^/]*/i, ''));
export const apiBase = (mode) => (mode.exactPath || hasVersion(mode.baseUrl) ? mode.baseUrl : `${mode.baseUrl}/v1`);

export function suggestModel(models, { preferred = '', isBlocked = () => false, isCheaper = () => false } = {}) {
  const free = models.filter((m) => !isBlocked(m));
  if (preferred && free.includes(preferred)) return preferred;
  const short = (m) => m.toLowerCase().split('/').at(-1);
  const family = (m) => (FAMILIES.findIndex((re) => re.test(short(m))) + 1 || FAMILIES.length + 1);
  const version = (m) => Number(/\d+(?:[.-]\d{1,2}(?!\d))?/.exec(short(m))?.[0].replace('-', '.') || 0);
  const chat = free.filter((m) => !NOT_CHAT.test(m));
  const full = chat.filter((m) => !isCheaper(m));
  return (full.length ? full : chat.length ? chat : free).slice().sort((a, b) => family(a) - family(b) || version(b) - version(a) || a.length - b.length)[0] || '';
}

function candidatesFor(mode, sameOrigin) {
  const url = new URL(mode.baseUrl);
  const path = url.pathname.replace(/\/+$/, '');
  const root = path.replace(/\/v\d+\w*$/i, '');
  const paths = [[`${root}/v1`], [root, true], ['/v1'], ['/api/v1'], ['/openai/v1'], ['', true]];
  const google = /(^|\.)generativelanguage\.googleapis\.com$/.test(url.hostname);
  if (google) paths.unshift(['/v1beta/openai']);
  const at = (origin) => paths.map(([p, exactPath]) => ({ baseUrl: origin + p, ...(exactPath ? { exactPath: true } : {}) }));
  const out = at(url.origin);
  const bare = url.hostname.replace(/^www\./, '');
  if (!sameOrigin && !LOCAL_HOST.test(url.hostname) && /[a-z]/i.test(bare) && !/^api[.-]/.test(bare)) {
    out.push(...at(`https://api.${bare}`).filter((c) => /\/v1$/.test(c.baseUrl)).map((c) => ({ ...c, otherHost: true })));
  }
  return out;
}

export function createAddressFinder({ listModels }) {
  return async function findAddress(mode, { sameOrigin = false } = {}) {
    let given = mode;
    const url = new URL(mode.baseUrl);
    if (!sameOrigin && url.protocol === 'http:' && !LOCAL_HOST.test(url.hostname) && !url.port) {
      const safe = { ...mode, baseUrl: mode.baseUrl.replace(/^http:/i, 'https:') };
      const reply = await listModels(safe);
      if (reply.kind === 'list' || reply.kind === 'refused') return { mode: safe, reply, fixed: true };
      if (reply.kind !== 'down') given = safe;
    }
    const first = await listModels(given);
    if (first.kind === 'list') return { mode: given, reply: first, fixed: given !== mode };
    if (first.kind === 'down' && OFFLINE.test(first.code) && sameOrigin) return { mode, reply: first, fixed: false };
    const seen = new Set([apiBase(given)]);
    const tries = candidatesFor(given, sameOrigin).filter((c) => !seen.has(apiBase(c)) && seen.add(apiBase(c)));
    const replies = await Promise.all(tries.map(async ({ otherHost, ...address }) => {
      const { exactPath, ...rest } = given;
      const next = { ...rest, ...address };
      if (otherHost) {
        const open = await listModels({ ...next, bearerToken: '' });
        if (!['list', 'refused'].includes(open.kind)) return { mode: next, reply: open };
      }
      return { mode: next, reply: await listModels(next) };
    }));
    const better = replies.find((r) => r.reply.kind === 'list') || (first.kind === 'refused' ? null : replies.find((r) => r.reply.kind === 'refused'));
    return better ? { ...better, fixed: true } : { mode: given, reply: first, fixed: given !== mode };
  };
}

const fileName = (file) => file.split(/[\\/]/).at(-1);

export function replacedItem(id, name, r) {
  if (!r) return null;
  const mins = Math.round((Date.now() - r.last) / 60_000);
  const when = mins < 1 ? 'just now' : `${mins} min ago`;
  const copy = r.copy ? fileName(r.copy) : '';
  const often = r.times < 2 ? '' : `It happened ${r.times === 2 ? 'twice' : `${r.times} times`}${r.every ? `, about every ${r.every === 1 ? 'minute' : `${r.every} minutes`}` : ''}, last ${when}. `;
  const from = copy ? `What it puts back is an exact copy of ${copy}. ` : '';
  const effect = r.gone ? `${name} no longer goes through Plaz.` : r.broken ? 'Models can be missing or shown as unavailable.' : 'Plaz repairs them each time, but a model can turn unavailable for a moment.';
  return {
    id: `replaced:${id}`,
    state: 'warn',
    title: r.times < 2 ? `Another program changed ${name}’s settings` : `Another program keeps replacing ${name}’s settings`,
    detail: `${often}${from}${effect}`,
    also: { label: 'Leave it', run: `leave:${id}` },
    fix: copy ? { label: 'Set that copy aside', run: `aside:${id}`, say: `Rename ${copy} so it can’t be put back, and update ${name}` } : { label: 'Put them back', run: `putback:${id}`, say: `Put back ${name}’s settings for Plaz` },
  };
}

export function createDoctor({ findAddress, listModels, modes, active, keysOf, maskKey, apps, appsInfo, running, windows, startup, guard, wrongKeys, keyState = () => ({ state: 'ready' }), creditOf = async () => null, spending = () => null, confirmMs = 20_000, answered = () => false, conflicts = async () => [] }) {
  const known = new Map();
  const names = (list) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`);

  async function look(mode) {
    const first = await findAddress(mode, { sameOrigin: true });
    if (first.reply.kind !== 'down') return first;
    await new Promise((resolve) => setTimeout(resolve, 1200));
    return findAddress(mode, { sameOrigin: true });
  }

  const signOf = (mode) => JSON.stringify([mode.baseUrl, !!mode.exactPath, mode.rotateKeys !== false, ...keysOf(mode)]);
  const waitFor = (times) => (times === 0 ? confirmMs * 0.7 : Math.min(RECHECK_MS * 2 ** (times - 1), MAX_RECHECK_MS));

  async function ask(mode, light) {
    const id = signOf(mode);
    const before = known.get(mode.name);
    if (light && before?.id === id && Date.now() - before.at < (before.reply.kind === 'list' ? FINE_MS : waitFor(before.times))) return before;
    let found;
    if (light) {
      let reply = await listModels(mode);
      if (reply.kind === 'down') {
        await new Promise((resolve) => setTimeout(resolve, 1200));
        reply = await listModels(mode);
      }
      found = { mode, reply, fixed: false, replies: [reply] };
    } else {
      found = await look(mode);
      const { mode: better, reply } = found;
      const checked = ['down', 'busy'].includes(reply.kind) ? [reply] : await Promise.all(keysOf(mode).map((key, i) => (i ? listModels({ ...better, bearerToken: key }) : reply)));
      const open = reply.kind === 'list' && keysOf(mode).length > 0 && (await listModels({ ...better, bearerToken: '' })).kind === 'list';
      found = { ...found, replies: checked, open, full: true };
    }
    const bad = found.reply.kind !== 'list';
    const now = { ...found, id, at: Date.now(), times: bad && before?.id === id && before.reply.kind === found.reply.kind ? before.times + 1 : 0 };
    known.set(mode.name, now);
    return now;
  }

  async function checkProvider(mode, light) {
    const main = mode === active();
    const bad = main ? 'bad' : 'warn';
    const id = `provider:${mode.name}`;
    const { mode: better, reply, fixed, replies, open, full } = await ask(mode, light);
    const edit = { label: 'Edit provider', open: 'edit', provider: mode.name };
    if (reply.kind === 'down') {
      return { mode, offline: OFFLINE.test(reply.code), items: [{ id, state: bad, title: `${mode.name} can’t be reached`, detail: `${mode.baseUrl} did not answer (${reply.code}). It may be down, or the address may be wrong.`, fix: edit }] };
    }
    const items = [];
    if (fixed) items.push({ id: `address:${mode.name}`, state: bad, title: `${mode.name} has the wrong address`, detail: `It answers at ${better.baseUrl}, not ${mode.baseUrl}.`, fix: { label: 'Fix address', run: `address:${mode.name}`, say: `Correct the address of ${mode.name}` } });
    const keys = keysOf(mode);
    const refused = keys.filter((_, i) => replies[i]?.kind === 'refused');
    for (const key of refused) {
      items.push({ id: `key:${mode.name}:${maskKey(key)}`, state: refused.length === keys.length ? bad : 'warn', title: `${mode.name} refuses a key`, detail: `${maskKey(key)} was rejected. It may be expired, out of credit or mistyped.`, fix: { label: 'Replace key', open: 'key', provider: mode.name } });
    }
    const spent = keys.filter((key, i) => replies[i]?.kind !== 'refused' && keyState(mode, key).state === 'credit');
    const dead = new Set([...refused, ...spent]);
    const rotating = mode.rotateKeys !== false;
    const stuck = keys.length > 0 && (dead.size === keys.length || (!rotating && dead.has(keys[0])));
    for (const key of spent) {
      items.push({ id: `credit:${mode.name}:${maskKey(key)}`, state: stuck ? bad : 'warn', title: `${mode.name} has a key without credit`, detail: `${maskKey(key)} is out of credit.${stuck ? ' Top it up, or replace it.' : ' Plaz is using your next key.'}`, fix: { label: 'Open keys', open: 'key', provider: mode.name } });
    }
    if (stuck && dead.size < keys.length) {
      for (const item of items) if (/^(key|credit):/.test(item.id)) item.state = bad;
      items.at(-1).also = items.at(-1).fix;
      items.at(-1).fix = { label: 'Turn on auto rotate', run: `rotate:${mode.name}`, say: `Turn on auto rotate for ${mode.name}` };
    }
    const credit = await Promise.all(keys.map((key) => (dead.has(key) ? null : creditOf(mode, key, light))));
    if (!stuck && credit.some((c) => c?.low) && credit.every((c, i) => dead.has(keys[i]) || c?.low || !rotating)) {
      const at = credit.findIndex((c) => c?.low);
      if (rotating || at === 0) items.push({ id: `low:${mode.name}:${maskKey(keys[at])}`, state: 'warn', title: `${mode.name} is low on credit`, detail: `${maskKey(keys[at])} has ${credit[at].text} left. Top it up, or add a backup key.`, fix: { label: 'Open keys', open: 'key', provider: mode.name } });
    }
    if (!keys.length && reply.kind === 'refused') items.push({ id, state: bad, title: `${mode.name} needs a key`, detail: 'It does not answer without one.', fix: { label: 'Add key', open: 'key', provider: mode.name } });
    if (items.length) return { mode, broken: !fixed && (!keys.length || dead.size === keys.length), items };
    const test = { label: 'Send a test message', open: 'test', provider: mode.name };
    if (reply.kind === 'busy') return { mode, items: [{ id, state: 'warn', title: `${mode.name} is busy`, detail: `It answered with HTTP ${reply.status}. Plaz keeps trying for you, or you can switch provider.`, fix: test }] };
    if (reply.kind !== 'list' && answered(mode)) return { mode, works: true, items: [{ id, state: 'ok', title: `${mode.name} answers`, detail: 'It has no model list, but it answered your last message.', fix: test }] };
    if (reply.kind !== 'list') return { mode, items: [{ id, state: 'warn', title: `${mode.name} could not be fully checked`, detail: 'The address answers but has no model list. Send a test message to be sure.', fix: test }] };
    return { mode, works: true, items: [{ id, state: 'ok', title: `${mode.name} answers`, detail: `${reply.models.length.toLocaleString('en-US')} model${reply.models.length === 1 ? '' : 's'}.${open ? ' It lists them without a key, so only a test message can check the key.' : keys.length ? ` ${keys.length === 1 || !full ? 'The key works' : `All ${keys.length} keys work`}.` : ''}`, fix: test }] };
  }

  async function checkApps(light) {
    const items = [];
    const info = appsInfo();
    const open = await running.list();
    const stale = new Set(active() ? await apps.outOfDate() : []);
    const connected = Object.entries(info).filter(([, a]) => a.connected);
    const fine = [];
    const replaced = new Set();
    for (const [id, a] of Object.entries(info)) {
      const item = replacedItem(id, a.name, apps.replaced?.(id));
      if (!item) continue;
      items.push(item);
      replaced.add(id);
    }
    for (const [id, a] of connected) {
      if (replaced.has(id)) continue;
      const before = items.length;
      const o = open[id];
      if (a.noteOk === false) items.push({ id: `app:${id}`, state: 'bad', title: `${a.name} is not up to date`, detail: a.note, fix: { label: 'Try again', run: 'sync', say: `Update ${a.name}` } });
      else if (stale.has(id)) items.push({ id: `app:${id}`, state: 'bad', title: `${a.name} has old settings`, detail: 'Something changed since Plaz last updated it.', fix: { label: 'Update it', run: 'sync', say: `Update ${a.name}` } });
      else if (o?.stale) items.push({ id: `restart:${id}`, state: 'warn', title: `${a.name} needs a restart`, detail: o.needsRestart ? 'It was open before Plaz changed its settings.' : 'It was open before Plaz changed its settings. Close it and open it again.', ...(o.needsRestart ? { fix: { label: 'Restart it', open: 'restart', app: id, say: `Restart ${a.name}` } } : {}) });
      if (items.length === before) fine.push(a.name);
    }
    for (const c of await conflicts((id) => !!info[id]?.connected).catch(() => [])) {
      const title = c.app ? `${info[c.app].name} may skip Plaz` : 'Your apps may not reach Plaz';
      const detail = c.app ? `${c.name} is set on this PC and wins over what Plaz wrote.` : `${c.because} sends every request through another proxy, also the ones to Plaz.`;
      items.push({ id: `env:${c.name}`, state: 'warn', title, detail: `${detail}${c.fixable ? '' : ' It is set for the whole PC, so remove it in Windows under “Edit the system environment variables”.'}`, ...(c.fixable ? { fix: { label: c.app ? 'Remove it' : 'Fix it', run: `env:${c.name}`, say: c.app ? `Remove ${c.name} from this PC (Plaz keeps a copy)` : 'Let your apps reach Plaz directly' } } : {}) });
    }
    if (fine.length) items.push({ id: 'apps', state: 'ok', title: `${names(fine)} ${fine.length === 1 ? 'is' : 'are'} set up correctly`, detail: 'The address, key and models match Plaz.' });
    for (const [id, a] of Object.entries(info)) {
      if (a.installed && !a.connected && !a.unsupported && active() && !replaced.has(id)) items.push({ id: `connect:${id}`, state: 'tip', title: `${a.name} is on this PC but not connected`, detail: 'It still uses its own settings.', fix: id === 'desktop' ? { label: 'Connect', open: 'connect', app: id } : { label: 'Connect', run: `connect:${id}`, say: `Connect ${a.name}` } });
    }
    if (!connected.length && !items.length) items.push({ id: 'apps', state: 'tip', title: 'No apps are connected', detail: 'Open the Apps page to connect one, or to copy the address and key for another app.', fix: { label: 'Open Apps', open: 'page', page: 'apps' } });
    const wrong = wrongKeys();
    if (wrong) {
      const app = info[wrong.app];
      items.push({ id: 'client-key', state: 'warn', title: `${app?.name || 'An app'} sent the wrong key`, detail: `Plaz turned a request away ${Math.max(1, Math.round((Date.now() - wrong.at) / 60_000))} min ago. ${app?.connected ? 'Restart the app so it reads its new key.' : 'Copy the key for your apps from the Apps page into it.'}`, ...(app?.connected ? {} : { fix: { label: 'Open Apps', open: 'page', page: 'apps' } }) });
    }
    return items;
  }

  return Object.assign(async function diagnose({ light = false } = {}) {
    const items = [];
    const list = modes();
    if (!list.length) items.push({ id: 'provider', state: 'bad', title: 'There is no provider yet', detail: 'Add one so your apps have something to talk to.', fix: { label: 'Add a provider', open: 'setup' } });
    const [checked, appItems] = await Promise.all([Promise.all(list.map((mode) => checkProvider(mode, light))), checkApps(light)]);
    if (list.length && checked.every((c) => c.offline)) items.push({ id: 'internet', state: 'bad', title: 'This PC seems to be offline', detail: 'None of your providers’ addresses could be found. Check your internet connection, then run this again.' });
    else {
      const main = checked.find((c) => c.mode === active());
      const spare = checked.find((c) => c.works);
      if (main && spare && (main.broken || main.items[0]?.id === `provider:${main.mode.name}` && main.items[0].state === 'bad')) {
        const item = main.items[0];
        item.also = item.fix;
        item.fix = { label: `Use ${spare.mode.name}`, run: `use:${spare.mode.name}`, say: `Switch from ${main.mode.name} to ${spare.mode.name}` };
      }
      items.push(...checked.flatMap((c) => c.items));
    }
    items.push(...appItems);
    for (const l of spending()?.limits || []) {
      if (!l.reached) continue;
      const main = !l.provider || l.provider === active()?.name;
      const spare = l.provider && modes().some((m) => m.backup && m.name !== l.provider);
      const which = `Requests${l.scope === 'all' ? '' : ' for the models in this limit'}${l.provider ? ` to ${l.provider}` : ''}`;
      const name = `${l.reached} spending limit${l.provider ? ` for ${l.provider}` : ''}`;
      if (l.stopped) items.push({ id: `spending:${l.id}`, state: !main ? 'tip' : spare ? 'warn' : 'bad', title: `Your ${name} is reached`, detail: `${which} are stopped until you allow more.${spare && main ? ' Your backup provider is used if it has the same model.' : ''}`, fix: { label: 'Allow more today', run: `spending:${l.id}` } });
      else items.push({ id: `spending:${l.id}`, state: 'tip', title: `You are over your ${name}`, detail: l.allowed ? 'You allowed more for today.' : 'Requests keep going, because you chose to be warned only.', fix: { label: 'Open Usage', open: 'page', page: 'usage' } });
    }
    if (guard() === 'off') items.push({ id: 'guard', state: 'tip', title: 'Answers are not checked', detail: 'A provider could switch to a cheaper model without you noticing.', fix: { label: 'Turn on', run: 'guard', say: 'Check every answer for a cheaper model' } });
    if (windows && !startup()) items.push({ id: 'startup', state: 'tip', title: 'Plaz does not start with this PC', detail: 'Connected apps can’t answer until you open it.', fix: { label: 'Turn on', run: 'startup', say: 'Start Plaz with this PC' } });
    const rank = { bad: 0, warn: 1, tip: 2, ok: 3 };
    items.sort((a, b) => rank[a.state] - rank[b.state]);
    for (const item of items) item.area = areaOf(item.id);
    return { items, ...summarize(items), checkedAt: new Date().toISOString() };
  }, { forget: (name) => known.delete(name) });
}

const areaOf = (id) => (/^(provider|address|key|credit|low|internet)(:|$)/.test(id) ? 'provider' : id === 'guard' || id === 'startup' ? id : id.startsWith('spending:') ? 'spending' : 'app');

function summarize(items) {
  const count = (state) => items.filter((i) => i.state === state).length;
  const [bad, warn, tips] = [count('bad'), count('warn'), count('tip')];
  const problems = bad + warn;
  const empty = items.some((i) => i.id === 'provider');
  const state = empty ? 'setup' : bad ? 'bad' : warn ? 'warn' : 'ok';
  const things = (n) => (n === 1 ? '1 problem' : `${n} problems`);
  const title = empty ? 'Add a provider to start' : bad ? `${things(problems)} to fix` : warn ? `Working, but ${warn === 1 ? 'one thing needs' : `${warn} things need`} a look` : items.some((i) => i.id === 'apps' && i.state === 'tip') || !items.some((i) => i.id === 'apps') ? 'Plaz is ready' : 'Everything is set up and working';
  return { state, title, problems, tips };
}

export function createMonitor({ diagnose, onProblem = () => {}, everyMs = 10 * 60_000, confirmMs = 20_000, enabled = () => true }) {
  let last = null;
  let current = null;
  let queued = null;
  let queuedLight = true;
  let timer = null;
  let due = 0;
  const seen = new Map();

  function plan(ms) {
    if (!enabled()) return;
    const at = Date.now() + ms;
    if (timer && due <= at) return;
    clearTimeout(timer);
    due = at;
    timer = setTimeout(() => {
      timer = null;
      run(true).catch(() => {});
    }, ms);
    timer.unref?.();
  }

  function run(light = false) {
    if (current) {
      queuedLight &&= light;
      const start = () => {
        const next = queuedLight;
        queued = null;
        queuedLight = true;
        return run(next);
      };
      queued ||= current.then(start, start);
      return queued;
    }
    clearTimeout(timer);
    timer = null;
    current = diagnose({ light }).then((result) => {
      last = result;
      const bad = result.items.filter((i) => i.state === 'bad' && !['provider', 'internet'].includes(i.id));
      for (const id of seen.keys()) if (!bad.some((i) => i.id === id)) seen.delete(id);
      let fresh = false;
      for (const item of bad) {
        const times = (seen.get(item.id) || 0) + 1;
        seen.set(item.id, times);
        if (times === 1) fresh = true;
        if (times === 2) onProblem(item);
      }
      plan(fresh ? confirmMs : result.problems ? everyMs / 2 : everyMs);
      return result;
    }).finally(() => {
      current = null;
    });
    return current;
  }

  return {
    run,
    soon: (ms = 1500) => plan(ms),
    snapshot: () => (last ? { state: last.state, title: last.title, problems: last.problems, tips: last.tips, checkedAt: last.checkedAt, checking: !!current, items: last.items } : { state: 'checking', title: 'Checking your setup…', problems: 0, tips: 0, checkedAt: null, checking: true, items: [] }),
  };
}
