// src/updater.mjs - finds, verifies and installs Plaz Proxy updates, from GitHub releases or a signed update file.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawn } from 'node:child_process';

const MAX_MANIFEST = 64 * 1024;
const MAX_INSTALLER = 400 * 1024 * 1024;

export function compareVersions(a, b) {
  const parts = (v) => String(v).split('.').map(Number);
  const [x, y] = [parts(a), parts(b)];
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) - (y[i] || 0);
  return 0;
}

function isSafeUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === 'https:' || (url.protocol === 'http:' && url.hostname === '127.0.0.1');
  } catch {
    return false;
  }
}

export function readManifest(text, publicKey) {
  const envelope = JSON.parse(text);
  const payload = Buffer.from(String(envelope.payload || ''), 'base64');
  const signature = Buffer.from(String(envelope.signature || ''), 'base64');
  if (!crypto.verify(null, payload, crypto.createPublicKey(publicKey), signature)) throw new Error('The update is not signed by the Plaz Proxy release key, so it was ignored.');
  const m = JSON.parse(payload.toString('utf8'));
  if (m.app !== 'plaz-proxy' || !/^\d+\.\d+\.\d+$/.test(m.version) || !/^[0-9a-f]{64}$/.test(m.sha256) || !Number.isInteger(m.size) || m.size <= 0 || m.size > MAX_INSTALLER || !isSafeUrl(m.url)) {
    throw new Error('The update information is not valid.');
  }
  return { version: m.version, url: m.url, sha256: m.sha256, size: m.size, notes: String(m.notes || '').slice(0, 2000) };
}

const DOWNLOAD_HOSTS = /^(github\.com|objects\.githubusercontent\.com|release-assets\.githubusercontent\.com)$/;

export function readRelease(json, repo) {
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(String(json?.tag_name || ''))?.[1];
  if (!version || json.draft || json.prerelease) return null;
  const asset = (Array.isArray(json.assets) ? json.assets : []).find((a) => /^Plaz-Proxy-Setup[\w.-]*\.exe$/i.test(a?.name || ''));
  const sha256 = /^sha256:([0-9a-f]{64})$/.exec(String(asset?.digest || ''))?.[1];
  const prefix = `https://github.com/${repo}/releases/download/`.toLowerCase();
  if (!asset || !sha256 || !Number.isInteger(asset.size) || asset.size <= 0 || asset.size > MAX_INSTALLER || !String(asset.browser_download_url || '').toLowerCase().startsWith(prefix)) return null;
  return { version, url: asset.browser_download_url, sha256, size: asset.size, notes: String(json.body || '').slice(0, 2000), hosts: DOWNLOAD_HOSTS };
}

const PENDING_MS = 30 * 60_000;

export function pendingRelease(json, now = Date.now()) {
  const version = /^v?(\d+\.\d+\.\d+)$/.exec(String(json?.tag_name || ''))?.[1];
  const age = now - Date.parse(json?.published_at || '');
  const hasSetup = (Array.isArray(json?.assets) ? json.assets : []).some((a) => /\.exe$/i.test(a?.name || '') && a.state !== 'starter');
  return version && !json.draft && !json.prerelease && !hasSetup && age < PENDING_MS ? version : '';
}

export function createUpdater({ version, channelFile, canInstall, log, pendingEvery = 20_000 }) {
  let channel = null;
  try {
    const saved = JSON.parse(fs.readFileSync(channelFile, 'utf8'));
    if (isSafeUrl(saved.url) && saved.publicKey) channel = saved;
    else if (/^[A-Za-z0-9-]{1,39}\/[A-Za-z0-9._-]{1,100}$/.test(saved.repo || '')) channel = { repo: saved.repo, url: isSafeUrl(process.env.PLAZ_UPDATE_API) ? process.env.PLAZ_UPDATE_API : `https://api.github.com/repos/${saved.repo}/releases/latest` };
  } catch {}
  try {
    for (const name of fs.readdirSync(os.tmpdir())) {
      if (name.startsWith('plaz-update-')) fs.rmSync(path.join(os.tmpdir(), name), { recursive: true, force: true });
    }
  } catch {}
  const state = { available: null, checkedAt: null, error: '', installing: false, pending: '' };
  let again = null;

  const info = () => ({
    configured: !!channel,
    repo: channel?.repo || null,
    canInstall: canInstall(),
    current: version,
    available: state.available ? { version: state.available.version, notes: state.available.notes } : null,
    pending: state.pending || null,
    checkedAt: state.checkedAt,
    installing: state.installing,
    error: state.error,
  });

  async function check() {
    if (!channel) return info();
    clearTimeout(again);
    state.pending = '';
    try {
      const res = await fetch(channel.repo ? `${channel.url}?at=${Date.now()}` : channel.url, { signal: AbortSignal.timeout(15000), cache: 'no-store', headers: channel.repo ? { accept: 'application/vnd.github+json', 'user-agent': 'plaz-proxy' } : {} });
      if (channel.repo && res.status === 404) {
        Object.assign(state, { available: null, error: '', checkedAt: new Date().toISOString() });
        return info();
      }
      if (channel.repo && [403, 429].includes(res.status)) throw new Error('GitHub is not answering update checks right now. Try again in an hour.');
      if (!res.ok) throw new Error(`The update server answered with HTTP ${res.status}.`);
      const text = await res.text();
      if (text.length > (channel.repo ? 1024 * 1024 : MAX_MANIFEST)) throw new Error('The update information is not valid.');
      const json = channel.repo ? JSON.parse(text) : null;
      const manifest = json ? readRelease(json, channel.repo) : readManifest(text, channel.publicKey);
      const coming = json && !manifest ? pendingRelease(json) : '';
      if (coming && compareVersions(coming, version) > 0) {
        state.pending = coming;
        again = setTimeout(check, pendingEvery);
        again.unref?.();
      }
      state.available = manifest && compareVersions(manifest.version, version) > 0 ? manifest : null;
      state.error = '';
    } catch (e) {
      state.error = e?.cause?.code ? `Could not reach the update server (${e.cause.code}).` : String(e?.message || e);
    }
    state.checkedAt = new Date().toISOString();
    log({ event: 'update_check', available: state.available?.version, pending: state.pending || undefined, error: state.error || undefined });
    return info();
  }

  async function download(update) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'plaz-update-'));
    const file = path.join(dir, 'Plaz-Proxy-Setup.exe');
    try {
      const res = await fetch(update.url, { signal: AbortSignal.timeout(30 * 60_000) });
      if (update.hosts && !update.hosts.test(new URL(res.url).hostname)) throw new Error('The update came from an unexpected address, so it was not used.');
      if (!res.ok || !res.body) throw new Error(`The update could not be downloaded (HTTP ${res.status}).`);
      const hash = crypto.createHash('sha256');
      let size = 0;
      const out = fs.openSync(file, 'wx', 0o700);
      try {
        for await (const chunk of res.body) {
          size += chunk.length;
          if (size > update.size) break;
          hash.update(chunk);
          fs.writeSync(out, chunk);
        }
      } finally {
        fs.closeSync(out);
      }
      if (size !== update.size || hash.digest('hex') !== update.sha256) throw new Error('The downloaded update is damaged or was changed, so it was deleted. Try again later.');
      return file;
    } catch (e) {
      fs.rmSync(dir, { recursive: true, force: true });
      throw e;
    }
  }

  async function install() {
    if (state.installing) return info();
    if (!canInstall()) throw new Error('Updates can only be installed by the Windows app. Download the new version instead.');
    await check();
    if (state.error) throw new Error(state.error);
    if (state.pending) throw new Error(`Version ${state.pending} is almost ready. Its setup file is still being made. Try again in a minute.`);
    if (!state.available) throw new Error('You already have the latest version.');
    state.installing = true;
    try {
      const file = await download(state.available);
      log({ event: 'update_install', version: state.available.version });
      const failed = () => {
        if (!state.installing) return;
        state.installing = false;
        state.error = 'The update did not finish. Close other programs that may block it and try again, or run the setup file yourself.';
        log({ event: 'update_failed', version: state.available?.version });
      };
      await new Promise((resolve, reject) => {
        const child = spawn(file, ['/S', '/UPDATE'], { detached: true, stdio: 'ignore' });
        child.once('error', reject);
        child.once('spawn', resolve);
        child.once('exit', failed);
        child.unref();
      });
      setTimeout(failed, 5 * 60_000).unref();
      return info();
    } catch (e) {
      state.installing = false;
      throw e;
    }
  }

  return { info, check, install, download };
}
