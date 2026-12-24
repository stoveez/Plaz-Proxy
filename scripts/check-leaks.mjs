#!/usr/bin/env node
/**
 * scripts/check-leaks.mjs - secret and personal-data guard for Plaz Proxy.
 * Private words are read from a file OUTSIDE the project (one per line):
 * ~/.plaz-leak-words, or the path in PLAZ_LEAK_WORDS.
 */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(process.argv[2] || path.join(path.dirname(fileURLToPath(import.meta.url)), '..'));
const wordsPath = process.env.PLAZ_LEAK_WORDS || path.join(os.homedir(), '.plaz-leak-words');
const SKIP_DIRS = new Set(['.git', 'node_modules']);
const BINARY_EXTS = new Set(['.png', '.jpg', '.jpeg', '.ico', '.gif', '.webp', '.woff2', '.zip']);

const FORBIDDEN = [
  { name: 'API key (sk-...)', re: /\bsk-(?=[A-Za-z0-9_-]*\d)[A-Za-z0-9_-]{16,}/ },
  { name: 'API key (Google)', re: /\bAIza[A-Za-z0-9_-]{30,}/ },
  { name: 'API key (Groq / xAI)', re: /\b(?:gsk_|xai-)[A-Za-z0-9]{20,}/ },
  { name: 'GitHub token', re: /\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})/ },
  { name: 'Plaz Proxy client key', re: /\b(?:plaz|abdo)-[0-9a-f]{48}\b/ },
];

const privateWords = fs.existsSync(wordsPath)
  ? fs.readFileSync(wordsPath, 'utf8').split(/\r?\n/).map((w) => w.trim().toLowerCase()).filter((w) => w && !w.startsWith('#'))
  : [];

const hits = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      walk(full);
      continue;
    }
    if (!entry.isFile() || BINARY_EXTS.has(path.extname(entry.name).toLowerCase())) continue;
    fs.readFileSync(full, 'utf8').split('\n').forEach((line, i) => {
      const where = `${path.relative(root, full)}:${i + 1}`;
      for (const { name, re } of FORBIDDEN) {
        const m = re.exec(line);
        if (m) hits.push(`${where}: ${name} starting "${m[0].slice(0, 7)}"`);
      }
      const lower = line.toLowerCase();
      privateWords.forEach((word, n) => {
        if (lower.includes(word)) hits.push(`${where}: private word #${n + 1} from your list`);
      });
    });
  }
}

walk(root);
if (hits.length) {
  console.error('LEAK CHECK FAILED:');
  for (const h of hits) console.error('  - ' + h);
  process.exit(1);
}
console.log(`Leak check PASSED: no API keys found; ${privateWords.length} private word(s) checked.`);
if (!privateWords.length) console.log(`To also check private names, list them one per line in ${wordsPath}`);
