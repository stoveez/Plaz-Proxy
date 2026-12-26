#!/usr/bin/env node
/**
 * scripts/release.mjs - builds a signed release for your own website. For GitHub releases, push a tag like v3.2.1 instead.
 * First time:  npm run release -- https://your-site.example/plaz/
 * After that:  npm run release
 * Upload dist/Plaz-Proxy-Setup.exe and dist/latest.json to that address, keeping their names.
 * The signing key is kept in ~/.plaz-release-key.pem. Back it up and never share it.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const { version } = JSON.parse(fs.readFileSync(path.join(root, 'package.json'), 'utf8'));
const channelFile = path.join(root, 'windows', 'update-channel.json');
const keyFile = process.env.PLAZ_RELEASE_KEY || path.join(os.homedir(), '.plaz-release-key.pem');
const saved = fs.existsSync(channelFile) ? JSON.parse(fs.readFileSync(channelFile, 'utf8')) : null;

function stop(message) {
  console.error(message);
  process.exit(1);
}

const address = process.argv[2] ? process.argv[2].replace(/\/*$/, '/') : saved?.url?.replace(/latest\.json$/, '');
if (!address && saved?.repo) stop(`Installed copies update from https://github.com/${saved.repo}/releases. To publish this version, push the tag v${version}, or upload dist/Plaz-Proxy-Setup.exe to a new release with that tag.`);
if (!address || !/^https:\/\/[^/]+\//.test(address)) stop('Give the https:// address where you will upload releases, for example:\n  npm run release -- https://your-site.example/plaz/');

if (!fs.existsSync(keyFile)) {
  if (saved?.publicKey) stop(`The signing key ${keyFile} is missing. Restore your backup. A new key would stop installed copies from updating.`);
  const { privateKey } = crypto.generateKeyPairSync('ed25519');
  fs.writeFileSync(keyFile, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600, flag: 'wx' });
  console.log(`Created your signing key: ${keyFile}\nBack it up. Without it, you can't publish updates.`);
}
const privateKey = crypto.createPrivateKey(fs.readFileSync(keyFile));
const publicKey = crypto.createPublicKey(privateKey).export({ type: 'spki', format: 'pem' });
if (saved?.publicKey && saved.publicKey !== publicKey) stop('This signing key is not the one installed copies trust. Restore the original key.');
fs.writeFileSync(channelFile, JSON.stringify({ url: `${address}latest.json`, publicKey }, null, 2) + '\n');

if (!process.env.PLAZ_SKIP_BUILD && spawnSync(process.execPath, [path.join(root, 'scripts', 'build-exe.mjs')], { stdio: 'inherit' }).status !== 0) stop('The build failed.');

const installer = fs.readFileSync(path.join(root, 'dist', 'Plaz-Proxy-Setup.exe'));
const changelog = fs.readFileSync(path.join(root, 'CHANGELOG.md'), 'utf8');
const notes = changelog.split(/^## /m).find((part) => part.startsWith(`v${version}`))?.split('\n').slice(1).join('\n').replace(/\*\*/g, '').trim() || '';
const payload = Buffer.from(JSON.stringify({
  app: 'plaz-proxy',
  version,
  url: `${address}Plaz-Proxy-Setup.exe`,
  sha256: crypto.createHash('sha256').update(installer).digest('hex'),
  size: installer.length,
  notes: notes.slice(0, 2000),
}));
fs.writeFileSync(path.join(root, 'dist', 'latest.json'), JSON.stringify({ payload: payload.toString('base64'), signature: crypto.sign(null, payload, privateKey).toString('base64') }, null, 2) + '\n');
console.log(`\nRelease ${version} is ready. Upload these two files to ${address}\n  dist/Plaz-Proxy-Setup.exe\n  dist/latest.json`);
