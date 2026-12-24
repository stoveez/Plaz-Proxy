// alerts.mjs - src/alerts.mjs - desktop notifications, shown by the tray app on Windows
import fs from 'node:fs';
import { spawn } from 'node:child_process';

const REPEAT_MS = 10 * 60_000;
const BURST_MS = 60_000;
const BURST_MAX = 4;
const MAX_BYTES = 64 * 1024;

export function createAlerts({ file, enabled, log }) {
  const last = new Map();
  let recent = [];
  try {
    fs.rmSync(file, { force: true });
  } catch {}

  function show(title, text) {
    if (process.platform === 'win32' || process.env.PLAZ_ALERTS_TO_FILE) {
      const line = JSON.stringify({ title: title.slice(0, 60), text: text.slice(0, 240) }) + '\n';
      const size = fs.existsSync(file) ? fs.statSync(file).size : 0;
      if (size > MAX_BYTES) fs.writeFileSync(file, line, { mode: 0o600 });
      else fs.appendFileSync(file, line, { mode: 0o600 });
      return;
    }
    const [cmd, args] = process.platform === 'darwin'
      ? ['osascript', ['-e', 'on run argv', '-e', 'display notification (item 2 of argv) with title (item 1 of argv)', '-e', 'end run', title, text]]
      : ['notify-send', ['--app-name=Plaz Proxy', '--', title, text]];
    const child = spawn(cmd, args, { detached: true, stdio: 'ignore' });
    child.on('error', () => {});
    child.unref();
  }

  function send(kind, subject, title, text, { always = false } = {}) {
    if (!always && !enabled()) return false;
    const now = Date.now();
    const id = `${kind}\n${subject}`;
    recent = recent.filter((t) => now - t < BURST_MS);
    if (!always && (now - (last.get(id) || -Infinity) < REPEAT_MS || recent.length >= BURST_MAX)) return false;
    last.set(id, now);
    recent.push(now);
    try {
      show(title, text);
      log({ event: 'alert', kind, subject: String(subject).slice(0, 120) });
      return true;
    } catch {
      return false;
    }
  }

  return { send };
}
