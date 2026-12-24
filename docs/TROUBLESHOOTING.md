# Troubleshooting

**Start here:** open **Home**. The panel at the top says what is wrong, and **Fix everything** fixes most of what is listed below.

## `401 invalid_client_key`
Your app isn't sending the client key. Copy it from **Settings → Client key** into the app's API key field, or click **Connect** again.

## `422 model_swapped`
The provider answered with a different model than you asked for, so the answer was stopped. If it's the same model under another name, open **Blocked models** and click **Allow this model**.

## `502 web_page`
The provider answered with a web page instead of an API reply. Usually the base URL is wrong: click **Edit** on the provider and check it. Most end in `/v1`. It can also mean the provider is down for maintenance.

## `400 spending_limit`
You reached the limit you set. Open **Usage & requests** and choose **Allow more today**, or change the limit.

## `retry_limit_reached`
The provider kept failing for 10 minutes or 30 attempts. The message includes its last error. Raise `maxRetryDurationMs` and `maxRetryAttempts` in `config.json` to wait longer.

## The backup provider never takes over
It must have **Backup: on**, list the exact same model, and not block it. If it has no model list, add the model to its whitelist. Requests sent to `/m/<name>/v1` never use a backup.

## `403 origin_not_allowed`
A web page tried to use the proxy. If you trust it, add its origin to `allowedOrigins`, for example `"https://app.example.com"`.

## `HTTP 401 Unauthorized`
Plaz Proxy does **not** retry `401` responses because retrying an invalid, expired, or empty key would loop forever.
- Check your API key in `~/.codex/plaz-proxy/config.json`, or paste a new one in the **API keys** section.
- Common messages from OpenAI-compatible gateways:
  - *token expired* → create a token with a future or unlimited expiry.
  - *quota exhausted* → top up or swap in a funded key.
- Restart the proxy after manually editing `config.json` (changes saved from the dashboard apply to new requests without a restart).

## `HTTP 403 endpoint_disabled` / `INSUFFICIENT_BALANCE`
- Some gateways only support `/v1/responses` (not `/v1/chat/completions`). Make sure Codex uses `wire_api = "responses"`.
- `INSUFFICIENT_BALANCE` means your upstream account needs credits.

## Old Codex sessions still hitting an old provider (`503`)
Codex stores `model_provider` inside each session's rollout metadata. If an old session still points at a dead provider:
1. Repoint that `[model_providers.<old-name>]` block in `~/.codex/config.toml` to `http://127.0.0.1:8787/m/<working-mode>/v1`, **or**
2. Point the old mode in `config.json` at your healthy upstream so already-running sessions recover without restarting Codex.

## `HTTP 400 model_blocked` / `model_not_allowed`
Plaz Proxy blocks `gpt-6-luna` **by default on every provider** with zero fallback. It never rewrites or forwards a blocked request upstream.
- Check the error body's `error.rule`:
  - `blocked` — the requested model matched the global deny-list or a provider's `blockedModels`.
  - `not_whitelisted` — the provider has `allowedModels` configured and the requested model is not in it.
  - `missing_model` — a whitelist is configured but the JSON request omitted `model`.
  - `fallback_blocked` — the request lists a blocked model as a fallback.
  - `unreadable_body` — the request isn't readable JSON, so its model couldn't be checked.
  - `rewrite_to_blocked` — the provider's fixed `model` or a `modelAliases` target resolves to a blocked model; the request is rejected locally.
- Open the dashboard **Blocked models** panel or trace drawer to see the requested model, provider, rule, and attempted rewrite target.
- To manage approved models (for example whitelist `gpt-6.3-astra` only), click **Edit** on the provider card and fill **Model whitelist** (one model per line or comma separated), then Save.
- The global list is top-level `blockedModels` in `config.json` (default `["gpt-6-luna"]`). A whitelist entry never overrides a blocked rule; remove the model from the global/per-provider deny-list if you genuinely intend to allow it.

## Provider edits from the dashboard did not apply
- Provider controls are enabled only while the proxy is online in the dashboard header.
- Writes require the current `config.json` to be writable by your user; the proxy rewrites it atomically with saved providers and `defaultMode`.
- A blank API key field while editing keeps the saved key, unless you change the address to another host.
- The last remaining provider cannot be deleted. Each provider's **Edit** dialog has a **Delete provider** button; add new providers with **Add provider**.

## Windows startup and shortcuts
Open **Settings** to turn startup on or off and to recreate the shortcuts. If it says the launcher files are missing, run `Plaz-Proxy-Setup.exe` again.

## The app window doesn't open
Plaz Proxy uses Microsoft Edge or Chrome to show its window. If neither is installed, it opens in your default browser. You can also go to `http://127.0.0.1:8788`.

## Uninstalling
Use **Windows Settings → Apps → Plaz Proxy**. It disconnects your apps first, then asks whether to keep your providers and keys.

## `503` errors for one background model
If an upstream doesn't host a specific model (for example a mini/background model Codex invokes automatically), add a `modelAliases` entry on that mode in `config.json`:
```json
"modelAliases": {
  "unsupported-model": "supported-model"
}
```
Supported models continue to pass through untouched.

## Port already in use
A new install picks free ports by itself. To change them later, edit `port` and `dashboardPort` in `config.json`, restart Plaz Proxy, then click **Connect** again for each app.

## Dashboard shows `Proxy offline`
Right-click the tray icon and choose **Restart proxy**. On macOS and Linux, run `npm run stop`, then `npm start`.
