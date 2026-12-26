#!/usr/bin/env node
/**
 * scripts/build-exe.mjs - builds dist/Plaz-Proxy-Setup.exe. Run: npm run build:exe
 * Needs Go 1.21+ and NSIS 3 (makensis) on PATH. Works on Windows, macOS and Linux.
 */
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const NODE_VERSION = '22.24.0';
const NODE_SHA256 = 'f691be7921d1e32d13307f3ed4ef16958d2ea36b69586c5a51043cbd220ca825';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const build = path.join(root, 'build');
const stage = path.join(build, 'stage');
const dist = path.join(root, 'dist');
const cache = path.join(build, `node-${NODE_VERSION}`);
const windows = process.platform === 'win32';

const sha256 = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
function run(cmd, args, options = {}) {
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...options });
  if (r.error?.code === 'ENOENT') throw new Error(`${cmd} was not found. Install Go (go.dev) and NSIS (nsis.sourceforge.io), then try again.`);
  if (r.error || r.status !== 0) throw new Error(`${cmd} failed`);
}

fs.rmSync(stage, { recursive: true, force: true });
for (const dir of [stage, dist, cache]) fs.mkdirSync(dir, { recursive: true });

const node = path.join(cache, 'package', 'bin', 'node.exe');
if (!fs.existsSync(node)) {
  run('npm', ['pack', `node-win-x64@${NODE_VERSION}`, '--silent'], { cwd: cache, shell: windows });
  run('tar', ['-xzf', `node-win-x64-${NODE_VERSION}.tgz`], { cwd: cache });
}
if (sha256(node) !== NODE_SHA256) throw new Error('The downloaded node.exe does not match the expected checksum.');

run('go', ['build', '-trimpath', '-ldflags', '-s -w -H windowsgui', '-o', path.join(stage, 'PlazProxy.exe'), '.'], {
  cwd: path.join(root, 'windows'),
  env: { ...process.env, GOOS: 'windows', GOARCH: 'amd64', CGO_ENABLED: '0' },
});

for (const [from, to] of [
  [node, 'node.exe'],
  ['windows/NODE-LICENSE.txt', 'NODE-LICENSE.txt'],
  ['windows/plaz.ico', 'plaz.ico'],
  ['windows/plaz-ok.ico', 'plaz-ok.ico'],
  ['windows/plaz-warn.ico', 'plaz-warn.ico'],
  ['windows/plaz-bad.ico', 'plaz-bad.ico'],
  ['windows/plaz-off.ico', 'plaz-off.ico'],
  ['src/server.mjs', 'server.mjs'],
  ['src/dashboard.mjs', 'dashboard.mjs'],
  ['src/launcher.mjs', 'launcher.mjs'],
  ['src/routing.mjs', 'routing.mjs'],
  ['src/usage.mjs', 'usage.mjs'],
  ['src/scores.mjs', 'scores.mjs'],
  ['src/history.mjs', 'history.mjs'],
  ['src/turns.mjs', 'turns.mjs'],
  ['src/alerts.mjs', 'alerts.mjs'],
  ['src/apps.mjs', 'apps.mjs'],
  ['src/doctor.mjs', 'doctor.mjs'],
  ['src/balance.mjs', 'balance.mjs'],
  ['src/undo.mjs', 'undo.mjs'],
  ['src/spending.mjs', 'spending.mjs'],
  ['src/bridge.mjs', 'bridge.mjs'],
  ['src/codexmodels.mjs', 'codexmodels.mjs'],
  ['src/codex-catalog.json', 'codex-catalog.json'],
  ['windows/CODEX-LICENSE.txt', 'CODEX-LICENSE.txt'],
  ['src/traffic.mjs', 'traffic.mjs'],
  ['src/secrets.mjs', 'secrets.mjs'],
  ['src/environment.mjs', 'environment.mjs'],
  ['src/modelnews.mjs', 'modelnews.mjs'],
  ['src/pastuse.mjs', 'pastuse.mjs'],
  ['src/fingerprint.mjs', 'fingerprint.mjs'],
  ['src/fingerprint-worker.mjs', 'fingerprint-worker.mjs'],
  ['src/fingerprint-engine.mjs', 'fingerprint-engine.mjs'],
  ['src/prompt-font.otf', 'prompt-font.otf'],
  ['windows/FINGERPRINT-LICENSES.txt', 'FINGERPRINT-LICENSES.txt'],
  ['src/running.mjs', 'running.mjs'],
  ['src/discover.mjs', 'discover.mjs'],
  ['src/transfer.mjs', 'transfer.mjs'],
  ['src/translate.mjs', 'translate.mjs'],
  ['src/endings.mjs', 'endings.mjs'],
  ['src/keeper.mjs', 'keeper.mjs'],
  ['src/updater.mjs', 'updater.mjs'],
  ['public/dashboard.html', 'dashboard.html'],
  ['LICENSE', 'LICENSE.txt'],
  ['CHANGELOG.md', 'CHANGELOG.md'],
]) fs.copyFileSync(path.resolve(root, from), path.join(stage, to));

const channel = path.join(root, 'windows', 'update-channel.json');
if (fs.existsSync(channel)) fs.copyFileSync(channel, path.join(stage, 'update-channel.json'));

const sizeKb = Math.round(fs.readdirSync(stage).reduce((sum, f) => sum + fs.statSync(path.join(stage, f)).size, 0) / 1024);
const out = path.join(dist, 'Plaz-Proxy-Setup.exe');
run('makensis', ['-V2', '-WX', ...(fs.existsSync(channel) ? ['-DHAS_CHANNEL'] : []), `-DVERSION=${version}`, `-DSTAGE=${stage}`, `-DOUTFILE=${out}`, `-DSIZE_KB=${sizeKb}`, path.join(root, 'windows', 'installer.nsi')]);
fs.writeFileSync(path.join(dist, 'SHA256SUMS.txt'), `${sha256(out)}  Plaz-Proxy-Setup.exe\n`);
console.log(`Built ${out} (${(fs.statSync(out).size / 1048576).toFixed(1)} MB)`);
