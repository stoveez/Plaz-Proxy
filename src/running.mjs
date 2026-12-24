// running.mjs - src/running.mjs - sees which connected apps are open and restarts them when asked
import fs from 'node:fs';
import path from 'node:path';
import { execFile } from 'node:child_process';

const COMMANDS = { codex: 'codex', claude: 'claude', opencode: 'opencode', Claude: 'desktop' };

function run(file, args, timeout) {
  return new Promise((resolve, reject) => {
    execFile(file, args, { encoding: 'utf8', windowsHide: true, timeout, maxBuffer: 8 * 1024 * 1024 }, (error, stdout) => (error ? reject(Object.assign(error, { output: String(stdout || '').trim() })) : resolve(stdout)));
  });
}

export function readProcessList(text, now = Date.now()) {
  const out = [];
  for (const line of text.split('\n')) {
    const m = /^\s*\d+\s+(?:(\d+)-)?(?:(\d+):)?(\d+):(\d+)\s+(.+?)\s*$/.exec(line);
    if (!m) continue;
    const app = COMMANDS[path.basename(m[5])];
    if (!app) continue;
    const seconds = (Number(m[1]) || 0) * 86_400 + (Number(m[2]) || 0) * 3600 + Number(m[3]) * 60 + Number(m[4]);
    out.push({ app, gui: app === 'desktop', started: now - seconds * 1000 });
  }
  return out;
}

export function createRunning({ dir, changedAt, connected }) {
  const exe = path.join(dir, 'PlazProxy.exe');
  const fake = process.env.PLAZ_RUNNING_HELPER;
  const helper = fake ? [process.execPath, [fake]] : process.platform === 'win32' && fs.existsSync(exe) ? [exe, []] : null;

  async function list() {
    let found = [];
    try {
      if (helper) found = JSON.parse(await run(helper[0], [...helper[1], '--running-apps'], 8000)) || [];
      else if (process.platform !== 'win32') found = readProcessList(await run('ps', ['-axo', 'pid=,etime=,comm='], 5000));
    } catch {
      return {};
    }
    const out = {};
    for (const p of found) {
      if (!p?.app) continue;
      const o = (out[p.app] ||= { gui: false, stale: false, needsRestart: false, canRestart: false });
      const old = connected(p.app) && Number(p.started) < changedAt(p.app);
      o.gui ||= !!p.gui;
      o.stale ||= old;
      o.canRestart ||= !!p.gui && !!helper;
      o.needsRestart ||= old && !!p.gui && !!helper;
    }
    return out;
  }

  async function restart(app) {
    const now = (await list())[app];
    if (!now) throw Object.assign(new Error('That app is not open.'), { httpStatus: 409 });
    if (!helper || !now.gui) throw Object.assign(new Error('Plaz can’t restart this one. Close it and open it again.'), { httpStatus: 409 });
    try {
      await run(helper[0], [...helper[1], '--restart-app', app], 45_000);
    } catch (e) {
      throw Object.assign(new Error(e.output || 'It could not be restarted. Close it and open it again.'), { httpStatus: 500 });
    }
  }

  return { list, restart };
}
