# Changelog

## v3.3.0 — Notices when another program undoes your app settings
- **Plaz repairs app settings that another program replaced**, within seconds. Before, a model could turn "unavailable" in OpenCode while Plaz still said everything was fine.
- **If it keeps happening, Home tells you**, with how often it happens and which old copy it comes from, for example `opencode.json.good`.
- **Set that copy aside** renames the old copy so it can't be put back. Nothing is deleted.
- If a program takes an app away from Plaz completely, Plaz asks before putting it back.

## v3.2.1 — Answers that end properly
- **OpenCode no longer stops after an answer** because of the way a provider ends it. Some send the whole answer but never close it, so the app waits forever without an error. Plaz now closes it after 2.5 seconds.
- **Broken endings are repaired** for apps that use Chat Completions: a missing or unusual finish reason, a tool call without an id, or a finish that comes too early. OpenCode 2 gives up on those.
- An answer that goes silent halfway for 5 minutes now counts as dropped, so the app can try again.
- When Plaz turns Chat Completions into Responses for a GPT model, it now marks which messages were only progress notes. OpenAI's models can stop too early without that.

## v3.2.0 — A new Fingerprint page
- **A real fingerprint.** Every number the model writes becomes a dash in a print that fills in while it answers. Its colors come from the library, so similar models look alike and a swapped one stands out.
- **A clear verdict:** "It's really gpt-6.3-astra", "This isn't gpt-6.3-astra", or "Not sure yet", with how well the answers fit the model you asked for and the one they fit best. This works for pasted answers too.
- **Earlier checks** are kept on your PC, sorted by model and provider, because some providers only swap the model now and then. Select one to open it again.
- **Copy picture** puts the result on your clipboard, ready to paste into a chat.
- The page now shows one step at a time. The result appears by itself once the third answer is pasted.
- If a provider only answers coding apps, one button takes you to pasting answers instead.

## v3.1.7 — Catches more fallbacks
- **The model blocker checks more places.** It used to miss a swap when only the headers around an answer admitted it, when the provider sent a normal answer as plain text or as a stream nobody asked for, or when a second header named another model.
- **LiteLLM fallbacks are caught.** Many providers run on it. It reports when its own fallback model answered, even if the answer still carries the name you asked for. Plaz now asks again, and stops the answer if it happens again.
- **More cheaper names are recognized**, for example gpt-6-terra when you asked for gpt-6, or a small size of the same model.
- **New switch under Model blocker: Stop answers without a model name.** Off by default. Some providers never say which model answered, and those stop working with it on.

## v3.1.6 — Smoother and quicker animations
- **Animations no longer stutter.** Plaz blurred the background behind every card and redrew parts of Home for each frame, all the time. That is gone, and all movement now runs on the graphics card.
- **They are also shorter.** Pages change and dropdowns open in roughly half the time.
- The Appearance page opens faster, because its color wheel is drawn at once.
- Pop-ups no longer blur the whole window behind them. It gets darker instead.

## v3.1.5 — Updates show up right away
- **Check now** notices a new version as soon as it is published. While its setup file is still being made, Plaz says so and offers the update by itself when it is ready. Before, it said you had the latest version.
- **Animations have their own switch** under **Appearance**. If Windows has "Animation effects" turned off, Plaz asks once if you want them anyway. Before, everything just snapped.
- Dropdowns and page changes move much more visibly: pages slide out and in, and menus unfold with a small bounce.
- New releases on GitHub get their setup file sooner, because the one that was already built and tested is used.

## v3.1.4 — Restart button and a livelier look
- **Restart** on the **Apps** page closes an open app at once and opens it again, without asking first. It shows for apps with their own window: Codex, OpenCode and Claude Desktop.
- Plaz now recognizes the Codex app. It runs under the name ChatGPT, so Plaz couldn't see it and couldn't restart it. A Codex in a terminal is left alone.
- **Right now** on Home has a new look: a glowing core, gradient cards and light that travels along the lines while requests are running. It shows which model is being asked, and follows your theme.
- **Dropdowns** have a new arrow, a gradient menu and open and close smoothly.
- **Changing pages** is animated. The highlight in the menu glides to the new page and the page slides in.
- With "Animation effects" turned off in Windows, all of this stays still.

## v3.1.3 — Clearer model menu in Codex
- With more than one provider, Codex's menu only shows models with their provider's name. The extra entry without a name is gone, and so you pick the provider in Codex. Restart Codex once after this update.
- Your saved model in Codex moves to the provider that is in use in Plaz. Older chats keep working.
- **Install update no longer says "Installing…" forever.** The update did work, but the open window never noticed. Now the window opens again in the new version by itself.
- If an update can't finish, Plaz says so and opens again in the version you had.
- **Persistent in Codex now uses the highest effort your provider accepts.** Codex sends the word "disabled" for it, which other providers can read as thinking turned off. Plaz tries max, then xhigh, then high, and remembers what works. **Requests** shows it as "max (persistent)".

## v3.1.2 — Your models in the Codex app
- **The model menu in the Codex app is no longer empty.** The app ignores a list it gets from an address, so Plaz now gives it a file. Restart Codex once after this update.
- After you change providers, names or blocked models, restart Codex to see the new list.
- If you had a model list of your own in Codex, it comes back when you disconnect.

## v3.1.1 — No more empty model menu in Codex
- One model with an unusual size no longer makes Codex throw away the whole list and show only "Custom".
- Codex 0.161 to 0.165 refuse lists over 1 MB, so they now get a smaller one.
- Plaz notices by itself when you sign in to Codex or sign out. Before, you had to press **Sync now**.
- The Codex card on the **Apps** page says when Codex last loaded your models, and how many.
- **Show my models in Codex** on the **Apps** page can be turned off to go back to Codex's own list.

## v3.1.0 — All your models in Codex
- **Codex lists the models of all your providers**, under the names you see in Plaz, instead of its own built-in list. `GPT-6.3-Astra` follows the provider picked in Plaz. `GPT-6.3-Astra (My Provider)` always uses that one. Restart Codex once after this update. Needs Codex 0.161 or newer.
- New names, new models and blocked models reach an open Codex with your next message.
- **Switching provider in the middle of a Codex chat** no longer fails with "encrypted content could not be verified". Only the thinking that the new provider can't read is left out.
- Your ChatGPT account number is never passed on to other providers.

## v3.0.0 — Any app with any provider
- **Every app works with every provider.** Plaz translates between Chat Completions, Responses, Claude Messages and Gemini, tools and thinking included. Claude Code works with GPT providers, Codex with Claude providers, and so on. Plaz finds out by itself what a provider understands and remembers it.
- **Gemini CLI** can be connected on the Apps page. **Command line tools** points programs like aider and Python scripts to Plaz (Windows).
- **Models** page: everything your providers offer, sorted by maker. Test or block several at once, and see what was added or removed lately.
- **Right now** on Home shows which app is talking to which provider, with requests and tokens a minute.
- **Over time** on Usage & requests: cost, tokens, requests and speed for each hour or day, for one provider or model if you like. **How full your chats are** shows when a chat is about to run out of room.
- **From your apps' own records** adds up the tokens Codex, Claude Code and Gemini CLI counted themselves, also from before you had Plaz.
- **Hide keys and passwords from providers** (Settings, off by default) swaps secrets for stand-ins before a message leaves your PC and puts them back in the answer, so files and commands keep working.
- After "too many requests", other requests to that key wait their turn instead of running into the same wall.
- **Other addresses** and **extra headers** for a provider, under Edit, More options. Plaz moves to the next address when the main one can't be reached, and can test which is fastest.
- **Let background requests use my model** (Model blocker, off by default) for apps that quietly ask for a cheaper model you blocked.
- **Fix everything** also finds PC settings that make an app skip Plaz, removes them and can put them back.
- **Setup codes** share your providers without your keys. **What's new** shows these notes. Ctrl+B makes the menu narrow.
- Updates come from [GitHub releases](https://github.com/stoveez/Plaz-Proxy/releases), checked against GitHub's checksum before installing.

## v2.14.1 — Thinking levels in OpenCode
- With Chat Completions, OpenCode only offered thinking up to **high**, and older versions offered none. Plaz now adds the levels each GPT model takes, like **xhigh** and **max**. Levels you set yourself are left alone.
- OpenCode no longer sends thinking **none** to models that always think, like gpt-6.3-astra, when it names a new chat. Some providers answered that with an error 400.
- When a provider doesn't take xhigh or max and Plaz sends high instead, the request now says so.

## v2.14.0 — Choose the request type
- Each provider has a **Request type**: Automatic, Chat Completions or Responses. OpenCode is changed to match, and Codex is translated when you pick Chat Completions.
- **Stop** a running request on the Usage & requests page, or **Stop all**. Your app gets told, and Plaz doesn't let it send the same request again right away.

## v2.13.0 — Far fewer requests
- **Background checks:** Plaz asks each provider for its model list once and then leaves it alone, unless something goes wrong or you change it. It used to ask every few minutes, for every key. **Find problems** still checks everything.
- **Busy providers:** at most 30 tries in 10 minutes instead of 120, with longer waits, and longer still after "too many requests". If an app asks again right after Plaz gave up, it gets 4 tries.
- **Credit** is only looked up for providers you use, at most once an hour in the background.
- **OpenCode** goes back to Chat Completions when you switch away from a provider that needs Responses. It used to stay on Responses.
- When a provider answers 403 to Responses, Plaz tries Chat Completions once, and remembers it if that works.
- The provider's own reason for refusing a request now shows in the request's details.
- **Tidy names** writes GPT-6 Sol and GLM-5.3, with the dash. Names tidied before are updated when you press it again.
- **Playground:** a Copy button under each answer.

## v2.12.0 — A spending limit for each provider
- Set a separate limit for every provider, and one for all providers together if you like. Each shows what every model used today and this month.
- Count only the models you pick, or leave some out. Leave the amounts empty to only track a provider.
- When a provider reaches its limit, the others keep working. Backups and sharing skip providers that are over their own limit.
- The limit you had becomes the one for all providers.
- **Set price** can be for one provider only, so the same model can cost something different at each one.

## v2.11.0 — Prices at set times, and a limit for the models you pick
- **Set price** has a second set of prices for certain hours and days. Plaz uses the right one for each request and adds both into one total, on the Usage page, in the Playground and for your spending limit.
- Pick the times in your own time, UTC or China time. Plaz shows what they are in your time, and which price applies right now.
- DeepSeek models can be filled in with DeepSeek's own prices and busy hours in one click.
- **Spending limit:** choose which models it applies to: all models, all except some, or only the ones you pick. Models outside the limit are never counted or stopped.
- **Fingerprint:** **Paste answers** comes first now, and no longer asks which model it should be. It just shows which model it looks like.
- **Model blocker:** clearer words for the difference between **Exact model only** and **Blocked models only**.

## v2.10.3 — Clearer price window
- **Set price** now says plainly that it wants the price per 1 million tokens, not the tokens you used, and shows what your usage would cost before you save.
- It explains what's wrong if you enter a token count like 449.11K.

## v2.10.2 — Each provider once
- OpenCode and DeepSeek Harness list every provider once, under its own name. The one in use no longer shows up a second time as “Plaz Proxy (provider in use)”.
- After switching providers, OpenCode's default model no longer keeps a thinking level that the new provider doesn't have.

## v2.10.0 — Fingerprint, model names, and one page for usage and requests
- **Fingerprint:** finds out which model is really answering, even if your provider lies about the name. It uses the same open source check and library as [lm.ikale.io](https://lm.ikale.io), and gets that site's new models by itself. Check automatically, or paste answers from any app or chat website. Browse the whole library too.
- **Model names:** call a provider's models what you like, one by one or all at once with **Tidy up all names**. The new names show up in Plaz, OpenCode, DeepSeek Harness and any app that asks Plaz for its models. Your provider still gets the real name, and the blocker still works on it.
- **Usage & requests** are now one page: totals, prices and your spending limit at the top, and every request below.
- If a provider refuses requests with thinking turned off, which OpenCode sends to name your chats, Plaz sends them again without that setting.

## v2.9.4 — No more duplicates in OpenCode
- If a provider was already in OpenCode before you added it to Plaz, Plaz now takes over that entry instead of adding a second one. Its model names, limits and thinking levels are kept.
- Removing a provider from Plaz also removes the entry it had in OpenCode before, and OpenCode's default model moves to a provider that still exists.
- Disconnect puts your own entries back, except for providers you removed. An entry with a different key than Plaz has is left alone.
- **Find on this PC** also sees providers saved in OpenCode's newer format.

## v2.9.3 — Provider names in your apps
- OpenCode and DeepSeek Harness list models under your provider's name, like `My Provider (Plaz)`. With several providers, **Plaz Proxy (provider in use)** follows whichever one is active in Plaz.

## v2.9.2 — Providers that only answer Codex
- Some providers only answer real coding apps. The test now says so and names the app to use, instead of "Not working".
- A provider that turned off one kind of request, or doesn't allow an app, no longer makes Plaz think your key is bad. Other apps can still use a backup provider.
- **OpenCode** now works with providers that only offer the Responses API. Plaz notices and updates OpenCode's settings.
- The Playground explains when a provider can't be used there.
- Greyed-out switches look right again.

## v2.9.1 — New Discord contact
- The Discord name in the app is now `@plazisthechosen.`

## v2.9.0 — Playground, credit left, spending limit and undo
- **Playground:** a small chat page for testing. Every answer shows which model really replied, how fast it was, how many tokens it used and what it cost. It takes the same path as your apps, so the blocker, retries and backup keys all apply.
- **Credit left** next to each key, for providers that share it, with a warning before a key runs out. Choose the amount on the Providers page.
- **Spending limit** per day and per month on the Usage page. Plaz warns you, or stops requests until you allow more. Only models with a price are counted.
- **Undo changes:** Settings lists your last 30 changes to providers, keys and settings, and puts everything back to before any of them. Removing a key or provider shows an Undo button right away.

## v2.8.0 — Backup keys and auto rotate
- Each provider has a main key and backup keys, with an **Auto rotate** switch. It is on unless you turn it off, as before.
- Paste several backup keys at once. Each one is checked, and bad ones are pointed out.
- See which key is in use, which are ready to take over, and which are out of credit. Make any key the main one, or try a topped-up key again right away.
- More ways of saying "no credit" are recognized, including ones that used to look like a busy provider and were retried for minutes.
- The notification says whether Plaz moved to the next key. **Fix everything** can turn auto rotate on when the main key is empty and a backup key works.
- **Security fix:** since 2.4.0, a refused key was written in full to `proxy.log` on your PC. Keys are no longer written there, and existing logs are cleaned when 2.8.0 starts. If you shared a `proxy.log` file, replace the keys that were refused.

## v2.7.0 — See at a glance if everything works
- Home opens with one clear answer: everything works, something needs a look, or what is wrong. Plaz checks by itself when it starts, after every change, when a request fails and every few minutes.
- **Fix everything** lists what it will do, asks once, then does it: corrects addresses, updates and connects apps, restarts ones that need it, turns checks on, or switches to a provider that works. What only you can do, like a new key, stays on the list.
- The icon near the clock has a green, orange or red dot, says what is going on when you point at it, and turns grey when Plaz isn't running.
- A notification when something breaks, once per problem.
- Suggestions can be hidden.

## v2.6.0 — Easier setup
- Setup ends with a real test: a tiny message to the model you choose, with a clear answer. It catches a wrong model too.
- The first time you open Plaz, it looks for providers already saved on your PC and offers to use them.
- A slightly wrong address is corrected by itself, including providers that don't use `/v1`. A saved key is only ever tried on its own provider.
- **Fix problems** on the Home page checks your providers, keys and apps, with a button next to each problem.
- Plaz sees which connected apps need a restart and can restart Codex, OpenCode and Claude Desktop for you on Windows. It asks first. Apps in a terminal are left alone.
- When you add a provider that has the same models, Plaz offers to make it the backup.

## v2.5.1 — Bug fixes
**Apps**
- Syncing Codex no longer removes trusted folders and other settings that Codex saved after the Plaz section.
- One stray web page from a provider no longer switches it to translated mode for good.

**Providers and routing**
- Addresses that don't end in `/v1`, such as Google's, now work in use as well as in the health check. A pasted full address is saved as the base address.
- A key that runs out of credit in the middle of a stream moves on to the next key or the backup.
- Errors and web pages sent with a success code are treated as failures. A backup can take over.
- A slow provider that ignores streaming no longer loses its answer.
- A bad request no longer puts a healthy backup to rest.
- The turn limit that worked for a long chat is remembered.
- The Plaz client key is never sent to a provider that has no key of its own.
- Losing your internet connection no longer lowers provider scores.
- Only this computer can switch, add or delete providers, even if Plaz is opened to the network.

**The window**
- Buttons, menus and open details are no longer redrawn every second while you use them.
- A replaced key is no longer shown as rejected because of the old one.
- **Answered** no longer lists wrong-model answers. Colors you didn't save no longer stick.

**Running**
- The log is split while Plaz runs, and the request list survives it.
- Settings edited in Notepad open correctly. Damaged setup files are refused without changing anything.
- Checking Windows startup no longer pauses requests in progress.

## v2.5.0 — Share the load, scorecard and search
- Share requests between providers: by chat, fastest first, or every request. Always the exact same model.
- Give an app its own provider. Each request shows which app sent it.
- Scorecard that ranks providers by correct answers, wrong models, failures, speed and price.
- Switch provider by right-clicking the icon near the clock.
- Search saved requests and export them as a spreadsheet, with the provider's own request ID.
- The Requests page lists only providers that were actually contacted.

## v2.4.0 — Sync, themes and easy setup
**New**
- A sidebar with one page per feature, and a new requests table that shows the model you asked for next to the one that answered.
- Apps page: finds the AI apps on your PC, connects them all with one click and keeps them in sync. Adds Claude Desktop and DeepSeek Harness.
- Paste a provider's whole message, or import providers saved in Codex, OpenCode, Exo Switch and Claude Code.
- Codex works with providers that only offer Chat Completions.
- Long chats keep working on providers that stop at about 100 turns. Based on TurnSafe Proxy (MIT).
- 14 gradient themes, a color wheel for your own, and liquid glass or brushed steel surfaces.
- Windows notifications, and a password-protected file for moving to another PC.
- Edit the list of blocked models in the app.

## v2.3.0 — Now called Plaz Proxy
- Abdo Proxy is renamed Plaz Proxy. Installing it over Abdo Proxy keeps your providers, keys, usage, settings and connected apps, and removes the old app.
- Existing client keys and older Codex chats keep working.
- Settings that started with `ABDO_` now start with `PLAZ_`. The old names still work.

## v2.2.0 — More keys, backups, costs and updates
- Several keys per provider. A busy, rejected or empty key is skipped at once.
- Optional backup provider that takes over only with the exact same model.
- Tokens and estimated cost per model.
- Signed updates that install from inside the app.
- Live requests show the reasoning effort.

## v2.1.0 — Desktop app, model guard and safer retries
**New**
- `Abdo-Proxy-Setup.exe`: a desktop app with its own window, tray icon and bundled runtime. It replaces the PowerShell scripts and updates installs made with them.
- First-run setup, one-click connection for Codex, Claude Code and OpenCode, and an API keys section.
- Health check: search a provider's models and test one before or after saving.
- Model guard: answers from a different or blocked model are stopped, not only requests for one.
- Claude-style requests (`/v1/messages`) get early retries and the right key header.

**Security**
- Requests from other websites are refused, and new installs require a client key.
- Changing a provider's address to another host needs its API key again.
- Compressed requests, name variants, fallback lists and repeated `model` fields can no longer get around the model block.
- The leak checker no longer contains the private names it looks for, and it finds newer key formats.

**Fixed**
- Retries stop after 120 attempts or 10 minutes. Errors such as no credit are not retried.
- Slow non-streaming answers are not cancelled at 3 minutes or sent twice.
- Answers cut off partway end with an error instead of looking complete.
- Large JSON replies are no longer cut at 1 MB, and a stalled app no longer fills memory.
- Pressing Stop counts as cancelled. Cancelled and blocked requests no longer lower the success rate.

**Changed**
- Non-JSON request bodies are refused when a model block applies, except file uploads.
- `npm start` now runs the proxy and dashboard together.

## v2.0.3 — Connect your agent
- Use Chat Completions or Responses with any client that supports a custom OpenAI base URL.
- Stream text and tool calls as they arrive, with automatic retries before output begins.
- Copy the local base URL from the dashboard and choose whether to configure Codex during setup.

## v2.0.0 — Fail-Closed Model Policy, UTF-8 Fix & Liquid Glass UI
- **Closed every routing-policy gap from external security review (`src/server.mjs`):**
  - **F1:** `policyForModel` now validates **both** requested and final post-rewrite (`mode.model` / `modelAliases`) models against `allowedModels` (`rewrite_not_whitelisted`) as well as `blockedModels`.
  - **F2:** Restricted modes (`allowedModels`) fail closed (`400`, rule `missing_model`) for any `POST` body whose string `model` cannot be read — missing field, non-string value, non-JSON, or compressed (`gzip`/`zstd`).
  - **F3 / F4:** Strict config validation — `allowedModels: []` or non-array `allowedModels`/`blockedModels` in `config.json` fails startup cleanly instead of running unrestricted.
  - **F5 / F6:** Missing default config, malformed `config.json` (never logs raw JSON snippets), missing `ABDO_PROXY_CONFIG` (without env modes), and unknown `defaultMode` now fail closed at startup; `persistRuntimeConfig()` refuses to overwrite corrupt `config.json`.
  - **F17:** Startup event and `/__chatflowai/health` report `configSource` (`file:...` or `env:...`).
- **Fixed installer & updater (`scripts/build-installer.mjs`, `.ps1`):**
  - **F8:** `install-abdo-proxy.ps1` now preserves existing `allowedModels`/`blockedModels` on same-name provider re-runs and fails closed on corrupt `config.json`.
  - **F14:** Added optional `-AllowedModels` and `-BlockedModels` CLI parameters.
  - **F16:** Restart health check verifies the responding process PID changed.
  - **F18 (mojibake fix):** Generated `.ps1` scripts are now saved with **UTF-8 BOM** so Windows PowerShell 5.1 never corrupts `·`, `—`, or quotes into `Â·` / `â€”` when writing `dashboard.html`.
- **Dark Liquid Glass UI & Logo (`public/dashboard.html`, `src/dashboard.mjs`, `docs/hero-banner.svg`):**
  - Styled in dark-mode Apple Liquid Glass (`#0A0A0F` Deep Obsidian base, subtle refractive blue/indigo/teal/green gradient mesh, `backdrop-filter: blur(20px) saturate(180%)` translucent panels, specular top highlights, floating pill glass nav bar that compresses on scroll, pill segmented controls, `@supports` fallbacks, reduced-motion support, and mobile blur throttling).
  - Matching dark `#0A0A0F` Liquid Glass squircle favicon with `#007AFF` → `#5856D6` relay glyph and updated hero banner.
  - Unified horizontal KPI ledger bar and compact table layout that fits cleanly at `1280px` without unnecessary overflow.
  - Preserved all v1.3.0 features (provider CRUD, active switching, model policy editor, blocked-models log, Windows startup toggle, shortcut management, trace drawer, and `@abdelrhman0536` Discord copy badge).

## v1.3.0 — Installer / Updater Split & Windows Startup Settings
- **Two standalone Windows PowerShell scripts** generated from the same zero-secret sources:
  - `install-abdo-proxy.ps1` for fresh installs and `-AddProvider`.
  - `update-abdo-proxy.ps1` for machines already running an older Abdo Proxy installation.
- **Safe in-place updates:** the updater validates the existing `config.json`, backs up the old runtime/config under `<InstallDir>\backups\update-<timestamp>` (with private ACL on the backup config), stops old processes, preserves all providers, API keys, active provider, model policy, custom tuning, ports, and existing startup preference, refreshes Codex provider blocks/profiles, restarts, and opens the dashboard.
- **Abdo Proxy shortcuts:** both scripts create/repair `Abdo Proxy.lnk` on the Desktop and in the Start Menu; the shortcut starts the hidden proxy + dashboard if needed and opens the dashboard.
- **Startup choice at install:** fresh interactive installs ask whether Abdo Proxy should start automatically when Windows starts; `-Startup` / `-NoStartup` skip the prompt. Updates keep the existing choice unless overridden with these switches.
- **Dashboard → Settings:** a new Settings modal shows Windows startup status with an immediate on/off toggle and shortcut status with **Create / Recreate shortcuts** actions. Non-Windows platforms show the controls as unavailable.
- **Settings APIs:** `GET/POST /__chatflowai/settings` (local-only, fixed Run values, JSON validation) and same-origin dashboard forwarding at `GET/POST /api/settings`. No API keys are exposed or logged.
- Expanded the deterministic suite to 19 tests (including isolated Windows startup registry/shortcut integration tests with temp paths).
- `update-abdo-proxy.ps1` and `install-abdo-proxy.ps1` both remain full source ZIP companions on MediaFire.

## v1.2.0 — Provider Management & Blocked-Model Log
- Moved full source code downloads off GitHub to MediaFire: https://www.mediafire.com/folder/ihe0bizps8xvq/Abdo_Proxy_Source_Code
- Removed broken GitHub badge/issue references from the docs.
- Installer summary now prints the MediaFire link for the source code.
- **Global default `gpt-6-luna` guard:** top-level `blockedModels` defaults to `["gpt-6-luna"]` and applies to every provider; per-provider `blockedModels` adds to it. Matching is case-insensitive, trims whitespace, and accepts provider prefixes such as `openai/gpt-6-luna`.
- **No fallback leakage:** the policy checks both the requested model and the actual model that would be sent upstream (fixed `model` override or `modelAliases` target) before any fetch. Blocked requests return HTTP `400` (`model_blocked`) and never leak out as `gpt-6.3-astra`; unsafe rewrite targets are rejected with rule `rewrite_to_blocked`.
- **Blocked-model audit log:** explicit `model_blocked` JSONL events plus `policyRule`, `policyCode`, `blockedBy`, and `blockReason` on request summaries. The dashboard now shows a Blocked count, Blocked filter tab, live **Blocked models** panel, and policy details in the trace drawer.
- **Dashboard provider management:** add, edit, and delete multiple providers; choose which one is active for new `/v1` requests (`Set active`); and manage each provider's Base URL, API key, fixed model, model aliases, whitelist (`allowedModels`, e.g. `gpt-6.3-astra`), and extra blocked models. Changes persist to `config.json`.
- **Key safety:** saved API keys are never returned by any API or written to logs; editing a provider with a blank API key preserves its existing token. Deleting the last remaining provider is refused, and deleting the active provider promotes the first remaining provider. Both local servers reject non-loopback `Host` headers to block DNS rebinding.
- **Runtime APIs:** `GET/POST /__chatflowai/providers`, `DELETE /__chatflowai/providers/<name>`, persisted `POST /__chatflowai/mode`, and same-origin dashboard forwarding at `/api/providers`, `/api/providers/<name>`, and `/api/activate`.
- Updated Windows PowerShell and macOS/Linux installers plus `config.example.json` to seed the global `blockedModels: ["gpt-6-luna"]` guard.
- Expanded the deterministic suite to 18 tests covering global luna blocking (case/provider-prefix, missing model, unsafe fixed rewrite), blocked logging/outcomes, provider CRUD and active switching, whitelist edits, token preservation/non-leakage, `config.json` persistence, and dashboard API forwarding.

## v1.1.0 — Strict Model Lock (No Fallback)
- **Added `blockedModels` and `allowedModels`** per-mode policy in `src/server.mjs`.
  - Requests for a blocked model (e.g. `gpt-6-luna`) fail fast locally with `HTTP 400` (`code: "model_blocked"`), never hit upstream, and **never fall back or alias** to another model.
  - Requests outside `allowedModels` fail fast locally with `HTTP 400` (`code: "model_not_allowed"`).
  - Policy is evaluated **before** any rewrite or upstream call and exposed safely in `/__chatflowai/health` and `/__chatflowai/mode`.
- Updated `config.example.json` to demonstrate strict `blockedModels` / `allowedModels` with no silent fallback.
- Added deterministic test covering `blockedModels`, `allowedModels`, zero upstream hits, and exact passthrough (16/16 tests passing).
- Regenerated standalone Windows installer (`install-abdo-proxy.ps1`).

## v1.0.0 — Initial Public Release
- **Core retry proxy (`src/server.mjs`)**: zero-dependency Node.js (`>= 20`) OpenAI Responses API proxy with jittered exponential backoff (`0.5 s → 5 s`), `Retry-After` honoring, SSE prelude buffering, early `200 SSE` headers, and `5 s` comment heartbeats.
- **Retry coverage**: `408`, `425`, `429`, `500`, `502`, `503`, `504`, `520–529`, transient error codes (`gateway_queue_full`, `overloaded`, `rate_limit_exceeded`, etc.), network errors, header timeouts, and pre-content stream drops.
- **Strict multi-mode routing**: `/v1/*` routes to default mode; `/m/<mode>/v1/*` routes explicitly per Codex profile with isolated keys and zero silent cross-provider failover.
- **Per-mode `modelAliases`**: remap specific unavailable background models without overwriting supported models.
- **Live browser dashboard (`src/dashboard.mjs`, `public/dashboard.html`)**: real-time read-only monitor with mode cards & click-to-filter, active retry queue, live retry feed, traffic & latency SVG charts, trace drawer, and Discord badge/watermark (`@abdelrhman0536`).
- **One-click installers**: zero-secret Windows PowerShell installer (`install-abdo-proxy.ps1`) and macOS/Linux installer (`scripts/install.sh`).
- **Diagnostics & CI**: streaming latency probe (`scripts/probe.mjs`), 15-test mock-upstream suite (`tests/proxy.test.mjs`), automated leak guard (`scripts/check-leaks.mjs`), and GitHub Actions CI.
