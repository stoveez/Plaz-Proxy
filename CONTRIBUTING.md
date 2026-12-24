# Contributing to Plaz Proxy

Thanks for helping make **Plaz Proxy** more reliable for everyone!

## Principles
1. **Zero external runtime dependencies** — keep the files in `src/` pure Node.js (`>= 20`) built-in modules only.
2. **Zero secret leaks** — never commit API keys, personal paths, or private upstream domains. Run `npm run check:leaks` before pushing.
3. **Strict mode & model isolation** — retry only the selected mode, and move to another provider only if the user marked it as a backup and it lists the exact same model; keep the global/per-provider `blockedModels` + `allowedModels` and rewrite-target checks before any fetch so blocked models (like `gpt-6-luna`) can never leak upstream.
4. **Write-only API keys** — provider management responses, logs, and dashboard payloads must never include bearer tokens; editing with a blank key must preserve the stored key.
5. **Check answers, not only requests** — keep `modelGuard` checks on every response path, before text reaches the app.
6. **Safe updates** — the installer must keep existing providers, API keys, policy and ports. App connections must back up the original file and restore it on disconnect. Never run commands or paths taken from request data.
7. **Windows app** — keep logic in `src/launcher.mjs`, where it is tested. `windows/main.go` only handles the window and tray icon.

## Local verification
```bash
npm run check
```
This runs syntax validation, the secret leak guard, and the full mock-upstream test suite (`tests/`).

## Questions or ideas
Reach out on Discord: **`@plazisthechosen.`**.
