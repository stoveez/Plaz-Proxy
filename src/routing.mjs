// src/routing.mjs - picks the API key and provider for each request (key rotation and backup providers).
import crypto from 'node:crypto';

const RATE_LIMIT_REST_MS = 30_000;
const ACCOUNT_REST_MS = 10 * 60_000;
const CREDIT_REST_MS = 60 * 60_000;
const MAX_REST_MS = 60 * 60_000;
const PROVIDER_REST_MS = 60_000;
const MAX_PROVIDER_REST_MS = 15 * 60_000;
const MODEL_LIST_TTL_MS = 10 * 60_000;
const FAILED_LIST_TTL_MS = 60_000;

export function keysOf(mode) {
  return [mode.bearerToken, ...(mode.extraKeys || [])].filter(Boolean);
}

const OUT_OF_CREDIT = /insufficient[\s_-]*(?:user[\s_-]*|account[\s_-]*)?(?:credits?|balance|quota|funds)|(?:out of|no more|not enough|no remaining)\s+(?:credits?|balance|funds|quota)|credit(?:s| balance)? (?:is |are |has been |have been )?(?:too low|exhausted|depleted|used up)|balance (?:is )?(?:too low|not enough|insufficient|exhausted|negative)|余额不足|额度(?:不足|已用尽|已用完)|欠费/i;
const CREDIT_CODES = /^(insufficient_\w+|billing_\w+|exceeded_current_quota_error|usage_limit_reached|payment_required)$/i;

export function isOutOfCredit(status, err) {
  if (status === 402 || CREDIT_CODES.test(String(err?.code ?? '')) || CREDIT_CODES.test(String(err?.type ?? ''))) return true;
  return OUT_OF_CREDIT.test(String(err?.message ?? ''));
}

export function isAppRefused(err) {
  return /client[_ -]not[_ -]allowed/i.test(`${err?.code ?? ''} ${err?.type ?? ''} ${err?.message ?? ''}`);
}

const rotates = (mode) => mode.rotateKeys !== false;
const usableKeys = (mode) => (rotates(mode) ? keysOf(mode) : keysOf(mode).slice(0, 1));

export function keyId(mode, key) {
  return crypto.createHash('sha256').update(`${mode.baseUrl}\n${key}`).digest('hex').slice(0, 12);
}

export function createRouting({ getModes, isModelAllowed, baseModel, canonicalModel, listModels, rewriteModel, parseRetryAfter, backupAfterFailures, onEvent = () => {}, sharing = () => 'off', speedOf = () => null }) {
  const restingKeys = new Map();
  const restingProviders = new Map();
  const modelLists = new Map();
  const chats = new Map();
  const lastPick = new Map();
  let picks = 0;

  const restLeft = (map, id) => Math.max(0, (map.get(id)?.until || 0) - Date.now());

  async function modelsOf(mode) {
    const id = keyId(mode, mode.bearerToken || '');
    const cached = modelLists.get(id);
    if (cached && cached.until > Date.now()) return cached.models;
    const models = await listModels(mode).catch(() => null);
    modelLists.set(id, { models: models || [], until: Date.now() + (models ? MODEL_LIST_TTL_MS : FAILED_LIST_TTL_MS) });
    return models || [];
  }

  async function matchingModel(mode, wanted) {
    if (mode.model && baseModel(mode.model) !== baseModel(wanted)) return '';
    if (!isModelAllowed(mode, wanted)) return '';
    const names = mode.allowedModels?.length ? mode.allowedModels : await modelsOf(mode);
    return names.find((m) => m === wanted)
      || names.find((m) => canonicalModel(m) === canonicalModel(wanted))
      || names.find((m) => baseModel(m) === baseModel(wanted) && isModelAllowed(mode, m))
      || '';
  }

  function withoutReasoning(body) {
    try {
      const json = JSON.parse(body.toString('utf8'));
      if (!Array.isArray(json.input) || !json.input.some((item) => item?.type === 'reasoning')) return null;
      json.input = json.input.filter((item) => item?.type !== 'reasoning');
      return Buffer.from(JSON.stringify(json));
    } catch {
      return null;
    }
  }

  class Route {
    constructor({ mode, body, wanted, allowBackup, share = false, session = '', overLimit = () => null }) {
      this.overLimit = overLimit;
      this.stopped = overLimit(mode.name, wanted);
      this.primary = mode;
      this.primaryBody = body;
      this.wanted = wanted;
      this.allowBackup = allowBackup && !!wanted;
      this.primaryError = null;
      this.triedProviders = new Set();
      this.dropped = new Set();
      this.switches = [];
      this.share = share;
      this.chat = session ? `${session}\n${baseModel(wanted)}` : '';
      this.use(mode, body);
    }

    get onBackup() {
      return this.mode !== this.primary;
    }

    use(mode, body) {
      this.mode = mode;
      this.body = body;
      this.failures = 0;
      this.triedKeys = new Set();
      this.key = '';
    }

    async pickShared(how) {
      const others = await this.backups();
      if (!others.length) return;
      const free = [...(this.stopped ? [] : [{ mode: this.primary, model: '' }]), ...others].filter((p) => !restLeft(restingProviders, p.mode.name));
      if (!free.length) return;
      const before = this.chat ? chats.get(this.chat) : '';
      let target = how === 'requests' ? null : free.find((p) => p.mode.name === before);
      if (!target) {
        const oldest = (list) => list.slice().sort((a, b) => (lastPick.get(a.mode.name)?.order || 0) - (lastPick.get(b.mode.name)?.order || 0))[0];
        const speed = (p) => speedOf(p.mode.name, this.wanted);
        const untested = how === 'fastest' ? free.filter((p) => speed(p) == null && Date.now() - (lastPick.get(p.mode.name)?.at || 0) > 60_000) : [];
        target = how !== 'fastest' ? oldest(free) : untested.length ? oldest(untested) : free.slice().sort((a, b) => (speed(a) ?? Infinity) - (speed(b) ?? Infinity))[0];
        lastPick.set(target.mode.name, { order: ++picks, at: Date.now() });
      }
      this.remember(target.mode.name);
      const isPrimary = target.mode === this.primary;
      const foreign = how === 'requests' || (before ? before !== target.mode.name : !isPrimary);
      const body = (foreign && withoutReasoning(this.primaryBody)) || this.primaryBody;
      if (isPrimary) {
        this.body = body;
        return;
      }
      this.shared = true;
      this.use(target.mode, rewriteModel(body, target.model));
    }

    remember(name) {
      if (!this.chat) return;
      chats.delete(this.chat);
      chats.set(this.chat, name);
      if (chats.size > 3000) chats.delete(chats.keys().next().value);
    }

    async prepare() {
      this.how = this.share && this.allowBackup ? sharing() : 'off';
      if (this.how !== 'off') {
        await this.pickShared(this.how);
        if (this.shared) return this;
      }
      if (this.allowBackup && (this.stopped || restLeft(restingProviders, this.primary.name) > 0)) await this.switchProvider();
      return this;
    }

    credentials() {
      const keys = usableKeys(this.mode);
      const free = keys.filter((k) => !this.triedKeys.has(k) && !restLeft(restingKeys, keyId(this.mode, k)));
      this.key = free[0] || keys.slice().sort((a, b) => restLeft(restingKeys, keyId(this.mode, a)) - restLeft(restingKeys, keyId(this.mode, b)))[0] || '';
      return this.key ? { ...this.mode, bearerToken: this.key } : this.mode;
    }

    async backups() {
      if (!this.allowBackup) return [];
      if (!this.found) {
        let stateful = false;
        try {
          const json = JSON.parse(this.primaryBody.toString('utf8'));
          stateful = !!(json.previous_response_id || json.conversation);
        } catch {
          stateful = true;
        }
        const modes = stateful ? [] : getModes().filter((m) => m.backup && m.name !== this.primary.name);
        this.found = (await Promise.all(modes.map(async (mode) => ({ mode, model: await matchingModel(mode, this.wanted) })))).filter((b) => b.model);
      }
      return this.found.filter((b) => !this.dropped.has(b.mode.name) && !this.overLimit(b.mode.name, b.model));
    }

    async switchProvider() {
      const open = (await this.backups()).filter((b) => !this.triedProviders.has(b.mode.name));
      const target = open.find((b) => !restLeft(restingProviders, b.mode.name)) || open[0];
      if (!target) return false;
      const body = withoutReasoning(this.primaryBody) || this.primaryBody;
      this.switches.push(`${this.mode.name} → ${target.mode.name}`);
      if (!this.onBackup && !this.stopped) onEvent('backup', { from: this.mode.name, to: target.mode.name });
      this.use(target.mode, rewriteModel(body, target.model));
      return true;
    }

    switchKey(failure) {
      const keys = usableKeys(this.mode);
      if (!this.key || (keys.length < 2 && !failure.account)) return false;
      const reason = !failure.account ? 'busy' : failure.credit ? 'credit' : 'rejected';
      const wait = reason === 'credit' ? CREDIT_REST_MS : reason === 'rejected' ? ACCOUNT_REST_MS : parseRetryAfter(failure.retryAfter) || RATE_LIMIT_REST_MS;
      const id = keyId(this.mode, this.key);
      const known = restingKeys.get(id)?.reason === reason;
      restingKeys.set(id, { until: Date.now() + Math.min(wait, MAX_REST_MS), reason });
      this.triedKeys.add(this.key);
      const next = keys.some((k) => !this.triedKeys.has(k) && !restLeft(restingKeys, keyId(this.mode, k)));
      if (failure.account && !known) onEvent('key-rejected', { mode: this.mode, key: this.key, reason, next, waiting: keysOf(this.mode).length > keys.length });
      if (next) this.switches.push(`${this.mode.name}: next key`);
      return next;
    }

    async next(failure) {
      if (failure.code === 'invalid_encrypted_content' && !this.stripped && (usableKeys(this.mode).length > 1 || this.how !== 'off')) {
        const body = withoutReasoning(this.body);
        this.stripped = true;
        if (body) {
          this.body = body;
          return { action: 'now' };
        }
      }
      if (!failure.app && (failure.account || failure.status === 429) && this.switchKey(failure)) return { action: 'now' };
      if (!failure.retryable && !failure.account && !this.onBackup) return { action: 'relay' };
      if (failure.account && !this.onBackup) this.primaryError = failure;
      if (this.onBackup && !failure.retryable) this.dropped.add(this.mode.name);
      this.failures++;
      const patience = failure.account || failure.swap || this.onBackup ? 1 : backupAfterFailures();
      if (this.failures < patience) return { action: 'wait' };

      const backups = await this.backups();
      if ((backups.length || this.onBackup) && (failure.retryable || failure.account) && !failure.app) {
        const trips = (restingProviders.get(this.mode.name)?.trips || 0) + 1;
        restingProviders.set(this.mode.name, { trips, until: Date.now() + Math.min(PROVIDER_REST_MS * 3 ** (trips - 1), MAX_PROVIDER_REST_MS) });
      }
      this.triedProviders.add(this.mode.name);
      if (this.shared && !this.stopped && !restLeft(restingProviders, this.primary.name)) {
        this.shared = false;
        this.switches.push(`${this.mode.name} → ${this.primary.name}`);
        this.use(this.primary, withoutReasoning(this.primaryBody) || this.primaryBody);
        return { action: 'now' };
      }
      if (await this.switchProvider()) return { action: 'now' };

      this.triedProviders.clear();
      this.triedKeys.clear();
      if (this.stopped) {
        if (!backups.length) return { action: 'relay' };
        await this.switchProvider();
        return { action: 'wait' };
      }
      if (this.primaryError) {
        if (!backups.length) return { action: 'relay', error: this.primaryError };
        this.triedProviders.add(this.primary.name);
        await this.switchProvider();
        return { action: 'wait' };
      }
      if (this.onBackup) {
        this.switches.push(`${this.mode.name} → ${this.primary.name}`);
        this.use(this.primary, this.primaryBody);
      }
      return { action: 'wait' };
    }

    keyNumber() {
      const keys = keysOf(this.mode);
      return keys.length > 1 && this.key ? keys.indexOf(this.key) + 1 : 0;
    }

    succeeded() {
      if (this.key) restingKeys.delete(keyId(this.mode, this.key));
      restingProviders.delete(this.mode.name);
      if (this.how !== 'off') this.remember(this.mode.name);
    }
  }

  return {
    createRoute: (options) => new Route(options).prepare(),
    keyState(mode, key) {
      const id = keyId(mode, key);
      const left = restLeft(restingKeys, id);
      return left ? { state: restingKeys.get(id).reason, restingSec: Math.ceil(left / 1000) } : { state: 'ready', restingSec: 0 };
    },
    currentKey(mode) {
      const keys = usableKeys(mode);
      return keys.find((k) => !restLeft(restingKeys, keyId(mode, k))) || '';
    },
    providerRestSec: (name) => Math.ceil(restLeft(restingProviders, name) / 1000),
    clearKey: (mode, key) => restingKeys.delete(keyId(mode, key)),
    clearProvider: (name) => restingProviders.delete(name),
  };
}
