<div align="center">

<img src="docs/hero-banner.svg" alt="Plaz Proxy — Local API retry proxy and dashboard" width="100%" />

<p>
  <a href="https://github.com/stoveez/Plaz-Proxy/releases/latest"><img alt="Download the latest version" src="https://img.shields.io/badge/download-latest-1299F3?style=for-the-badge" /></a>
  <img alt="Node.js" src="https://img.shields.io/badge/Node.js-%E2%89%A520-4cc9f0?style=for-the-badge&logo=nodedotjs&logoColor=white" />
  <img alt="Dependencies" src="https://img.shields.io/badge/runtime%20deps-0-3ddc97?style=for-the-badge" />
  <img alt="License" src="https://img.shields.io/badge/license-MIT-a78bfa?style=for-the-badge" />
  <img alt="Discord" src="https://img.shields.io/badge/Discord-%40plazisthechosen.-5865F2?style=for-the-badge&logo=discord&logoColor=white" />
</p>

**Plaz Proxy v3.3.0**  
Keeps AI apps working when a provider is overloaded, and stops providers from quietly giving you a cheaper model.

> **[Download Plaz-Proxy-Setup.exe](https://github.com/stoveez/Plaz-Proxy/releases/latest)**

[Install](#install) · [Connect your apps](#connect-your-apps) · [Model guard](#model-guard) · [Settings](#settings-file) · [Troubleshooting](docs/TROUBLESHOOTING.md)

</div>

---

## Install

### Windows

1. Run **`Plaz-Proxy-Setup.exe`** and click **Install**. Nothing else is needed.
2. Plaz Proxy opens. Paste the message your provider sent you. Plaz finds the address and keys in it. Then click **Connect**.
3. Plaz sends one tiny message to check that it really works. This uses a few tokens.
4. Click **Connect** to set up the AI apps on your PC, or copy the two values shown into any other app.

**Is it working?** Look at the top of **Home**, or at the dot on the icon near the clock. Green means everything works. If not, **Fix everything** repairs what it can and tells you what is left. Plaz checks this by asking your providers for their model list, which costs nothing. Set `"watchProblems": false` in `config.json` to turn it off.

Already use another tool? The first time it opens, Plaz looks for providers saved in Codex, OpenCode, Exo Switch and Claude Code, and offers to use them. To start Plaz with your PC, turn on **Start when this PC turns on** in Settings.

It needs 64-bit Windows 10 or 11, and no administrator rights. Its icon stays near the clock while it runs. Right-click the icon to switch provider, restart or quit.

**Updating?** Run the new `Plaz-Proxy-Setup.exe`. It keeps your providers, keys and settings, including from Abdo Proxy, its old name. Those installs stay in their `abdo-proxy` folder.

**Windows says "unknown publisher"?** The installer isn't code-signed. Compare its SHA-256 with `SHA256SUMS.txt` first (`certutil -hashfile Plaz-Proxy-Setup.exe SHA256`). If it matches, choose **More info**, then **Run anyway**.

### macOS and Linux

Install [Node.js](https://nodejs.org) 20 or later, then run this from the source folder:

```bash
./scripts/install.sh
```

It opens the same setup page in your browser. To run from the source folder without installing, use `npm start` and `npm run stop`.

## Connect your apps

Open **Apps**. Plaz checks which apps are on your PC. Connect one, or choose **Connect everything**.

| App | Good to know |
| --- | --- |
| Codex | Lists the models of all your providers. See [Codex and your models](#codex-and-your-models) |
| OpenCode | |
| Claude Code (terminal) | With a provider that has no Claude models, Plaz sets it to your main model |
| Claude Desktop | Only shows Claude models, so your provider needs some |
| Gemini CLI | A project folder with its own `.env` file uses that one instead |
| DeepSeek Harness 0.3 or newer | |
| Command line tools (Windows) | Sets `OPENAI_BASE_URL` and `OPENAI_API_KEY` for programs like aider and Python scripts |
| Any OpenAI-compatible app or SDK | Paste the base URL and API key from the Apps page |

### Codex and your models

Codex normally shows its own list of models. While it is connected, it gets the list from Plaz instead:

- With more than one provider, every model shows its provider, like `GPT-6.3-Astra (My Provider)`. It always uses that provider, and another one never steps in for it. Switching provider in Plaz doesn't change it, so you pick the provider in Codex's menu.
- With one provider, you just see `GPT-6.3-Astra`.
- Chats that already use a model without a provider name keep working. They use the provider picked in Plaz.
- Names you gave under **Model names** are used. Blocked models are left out. Codex shows up to 100 models, shared fairly between your providers.

The **Persistent** effort uses the highest level your provider accepts: max, xhigh or high. Codex sends the word "disabled" for it, which Plaz replaces.

To keep Codex's own list, turn off **Show my models in Codex** on the **Apps** page.

Restart Codex after connecting, and after changes to your providers, names or blocked models. The **Restart** button on its card does that at once, and stops what Codex is working on. Plaz keeps the list up to date in `plaz-models.json`, next to Codex's own settings, and removes it when you disconnect. The Codex card on the **Apps** page says how many models are in it. This needs Codex 0.160 or newer.

### Any app with any provider

Providers understand one or more of these formats: Chat Completions, Responses and Claude Messages. Plaz sends each request in the app's own format when it can, and translates it when it can't, in both directions, with tools, images and thinking. It learns what a provider understands from its answers and remembers it. To decide yourself, pick a **Request type** on the provider's card.

Some things have no counterpart in another format and are left out, for example hosted web search. Requests that continue a chat stored at the provider (`previous_response_id`) can't be translated.

Antigravity is detected, but Google's app has no setting for your own provider, so it can't be connected.

Connecting backs up the app's settings first (`<file>.before-plaz`), and **Disconnect** restores them. Restart the app after either one. On Windows, Plaz can restart Codex, OpenCode and Claude Desktop for you. Close and reopen apps that run in a terminal yourself.

**Apps stay in sync.** Switching provider or key in Plaz reaches every connected app at once, because they all go through Plaz. When you add, change or remove a provider, a key or a blocked model, their provider and model lists are updated too. If a connected Codex or OpenCode also has the old key saved directly, it is replaced there as well.

**Another program replacing them.** If something else puts old settings back, Plaz notices within seconds and repairs them. If it keeps happening, Home says so, with how often and which copy it comes from, such as `opencode.json.good`. **Set that copy aside** renames that file, so it can't be put back. Nothing is deleted. An app that no longer goes through Plaz at all is only put back when you say so. Your own changes to other settings are left alone.

**Claude Desktop** switches from your Claude account to your own provider while it is connected. Your account comes back when you disconnect.

Apps that run in the cloud can't reach a proxy on your computer.

```python
from openai import OpenAI

client = OpenAI(base_url="http://127.0.0.1:8787/v1", api_key="YOUR_CLIENT_KEY")
```

## Model guard

Some providers switch you to a cheaper model when they are busy. Plaz Proxy checks both sides:

- **Requests:** blocked models are refused, including dated, prefixed and `:free` variants, fallback lists, and compressed requests.
- **Answers:** if the provider reports a different model than the one you asked for, the answer is stopped. Plaz looks at the answer itself and at the headers around it, including the note LiteLLM adds when it used its own fallback. Streaming requests are retried twice first, in case the right model comes back.
- **No name:** some providers don't say which model answered. **Stop answers without a model name** stops those too. It is off by default, because a provider that never says it would stop working.

Dated names and similar variants of the same model are accepted. If your provider uses its own name for the right model, click **Allow this model** on the **Model blocker** page.

The **Usage & requests** page shows the model you asked for next to the model that answered. A mismatch is marked in red.

**Limit:** the guard relies on what the provider reports. It can't catch a provider that swaps the model and lies about the name. The **Fingerprint** page can help you find those.

Block whole families with `*`, for example `*-luna*`. All of this is on the **Model blocker** page.

**Background requests:** some apps ask for a cheaper model for small jobs, like naming a chat. If you blocked that model, the job fails. **Let background requests use my model** sends it to the model you're working with instead. It is off by default, because it costs more and also applies when you pick a blocked model yourself.

## Models

The **Models** page lists everything your providers offer, sorted by maker. Pick models to test them with one short message each, or to block them everywhere. Plaz tells you when a provider adds a model or stops listing one you use, by comparing the lists it loads anyway. **Look for new models in the background** asks for the lists every 6 hours, and is off by default.

## Hide keys and passwords

Turn on **Settings → Hide keys and passwords from providers** and Plaz swaps API keys, tokens, passwords in `NAME=value` lines and addresses, private keys and your own words for stand-ins like `XSECRET_3F9A2C81D0E4_X` before a message leaves your PC. When the model uses a stand-in in its answer or in a command, the real value is put back, so your files stay correct. Images, model names and tool descriptions are not searched, and a secret with an unusual shape can be missed.

## API keys

The **API keys** section lists each provider with a masked key. Paste a new key to replace one: it is checked with the provider, then swapped in. A rejected key never overwrites a working one unless you choose **Save anyway**.

On the **Providers** page, choose **Add backup keys** and paste one key or several at once. A provider can have up to 20. With **Auto rotate** on, the main key is used until it runs out of credit, is refused or is too busy. Then the next one takes over straight away, and the first is tried again later (after an hour if it was out of credit, or at once with **Try it now**). With Auto rotate off, only the main key is used. Check that your provider allows this; some limit you by account, so extra keys from the same account won't help.

### Credit left

If a provider shares how much credit is left, it is shown next to each key and checked every few minutes. That covers OpenRouter, DeepSeek, Moonshot, SiliconFlow and most resellers that run New API or One API. Others show **Credit not shared**. Plaz warns you when a key drops below the amount you set there (1 unless you change it, 0 turns it off). Your key is only ever sent to its own provider.

### Other addresses and extra headers

Under **Edit → More options**, add up to 5 other addresses of the same provider. When the main one can't be reached, the next one is used for 5 minutes, then the main one is tried again. **Test the speed of each address** shows which is fastest. You can also add a header your provider asks for. Header values are treated like keys: they are saved on your PC and not shown again.

## Backup provider

Turn on **Backup** for a provider and it takes over when the active one fails three times, runs out of credit, or keeps answering with the wrong model. It is only used if it lists the exact same model, never a similar or cheaper one. The active provider is tried again after a minute or more.

Backups are off by default. `/m/<name>/v1` addresses always use that provider only. Chats that depend on history stored at one provider are not moved.

## Long chats

Some providers refuse a chat once it holds about 100 replies and tool calls. When that happens, Plaz sends the older ones again as labeled user messages, word for word, and keeps the newest as they are. It remembers the provider's limit, so later requests fit the first time. A session that has used up its number of requests continues under a new session ID.

Encrypted reasoning from older turns can't be sent this way and is left out. The model may also be less sure who said what in the older part. Turn this off in **Settings → Keep long chats working**. The approach comes from [TurnSafe Proxy](https://github.com/Lucifer-121-cmd/turnsafe--proxy) by Lucifer-121-cmd (MIT license).

## Appearance

Choose from 14 gradient themes, or make your own with the color wheel. Surfaces can be liquid glass or brushed steel.

## Share with a friend

**Settings → Make a setup code** gives a text with your providers' addresses and settings, without your keys or headers. Your friend enters it under **Use a setup code** and adds their own keys.

## Move to another PC

**Settings → Save my setup** puts your providers, keys, blocked models, prices and theme in one file, locked with a password. Open it on the other PC from the first setup screen or Settings. A forgotten password can't be recovered.

## Notifications

Plaz shows a Windows notification when a key stops working, a backup takes over, a wrong model is blocked or a request fails for good. The same event is not repeated within 10 minutes. Turn them off in Settings.

## Share the load

**Providers → Share the load** splits work between the active provider and every provider with **Backup** on. Only providers that list the exact same model take part.

- **Take turns by chat:** each new chat goes to the next provider and stays there, so providers can still reuse cached prompts.
- **Fastest first:** new chats go to whichever has been answering quickest. Each one is tested again after 30 minutes without use.
- **Take turns every request:** the most even split. It costs more, because switching mid-chat loses the cached prompt and any encrypted reasoning.

If a provider fails, the other one answers straight away.

## A different provider for each app

On the **Apps** page, pick a provider next to a connected app. **Same as Home** follows the active provider. An app with its own provider is left out of load sharing, but a backup still steps in if it fails.

## Scorecard

Ranks your providers from your own requests: correct answers, wrong models, failures, speed and price. The score starts at the share of tries that got a correct answer. Wrong-model answers count twice, and slower providers lose up to 15 points. It starts counting from version 2.5.0, and a provider needs 10 tries to be ranked.

## Find and save requests

Search the requests on **Usage & requests** by model, error, app or request ID, and choose a period. **Save as spreadsheet** exports the matching rows as a CSV file, including your provider's own request ID when it sends one. That helps when asking for a refund. The file has no keys and no messages.

Plaz keeps the current log and four older ones. A log is set aside once it passes 8 MB.

## Usage and cost

**Usage and cost** adds up tokens per model from what your providers report. Costs are estimates: they use the price your provider lists if it has one, or the price you enter. Everything stays on this computer.

For streamed Chat Completions, Plaz Proxy asks the provider to include token counts and hides that extra event from the app. Set `trackUsage` to `false` to stop this.

### Prices for one provider

If you have more than one provider, **Set price** asks whether the price is for that provider only or for every provider. A provider's own price always wins.

### Prices that change at set times

Some providers charge more or less at certain hours. In **Set price**, turn on **Different price at set times**, enter those prices, and add the hours and days. Each request is counted at the price for the time it finished, and both are added together. Usage from before version 2.11 has no time saved, so it counts at the normal price. Public holidays aren't known to Plaz.

### Spending limits

On the **Usage & requests** page, **Add a limit** for each provider: an amount per day, per month or both. Leave both empty to only track it. Each limit shows what every model used today and this month. Under **Models** you can count only the ones you pick, or leave some out. You can also add one limit for all providers together.

Choose whether Plaz only warns you or stops requests. When it stops a provider, your other providers keep working. If you turned on a backup provider or sharing, requests move to one that has the same model and isn't over its own limit. Otherwise apps get a clear message, and **Allow more today** lets requests through until midnight.

Limits use the prices you set, so models without a price aren't counted, and requests already being answered can go slightly over. Removing a provider removes its limit. A limit from an older version becomes one for all providers.

## Playground

A small chat for trying a model. Under each answer you see which model your provider says replied, which provider and key were used, the time, the tokens and the cost. Pick a provider, model and thinking level, or ask the way Codex or Claude Code would. The chat isn't saved, but your provider charges for it like any other request.

## Fingerprint

Your provider reports the name of the model that answers, and it can lie. The **Fingerprint** page asks the model for about 300 “random” numbers, three times. Every model has habits when it does that, so the numbers show which one is behind it. The page draws them as a fingerprint, with one dash for each number from 1 to 355, and tells you if it is the model you asked for. It keeps your last 60 checks, because some providers only swap the model now and then.

- **Paste answers** works with any app or chat website: send each question in a new chat and paste the answer back. **Automatic** sends the questions to your provider for you, which doesn't work with providers that only answer Codex or OpenCode.
- The result is strong evidence, not proof. A model that isn't in the library still gets a closest match.
- The check comes from [Dubias](https://github.com/Ikaleio/dubias) (MIT), the project behind lm.ikale.io. Plaz downloads the library from that site (about 8 MB, once) and looks for new models whenever you open the page. Only the library is downloaded from there; your keys and answers are not sent.
- If the project ever changes how the check itself works, that part needs a Plaz update.

## Model names

Each provider has a **Request type**: **Automatic** finds out what works, or pick **Chat Completions** or **Responses** yourself. OpenCode only offers thinking up to high with Chat Completions, so Plaz adds the levels that each GPT model takes, up to max. Apps that send Responses, like Codex, are translated when you pick Chat Completions. It doesn't work the other way: an app that can only send Chat Completions keeps doing so.

On the **Providers** page, **Model names** lets you call each model what you like, for example `GPT-6.3 Astra` instead of `gpt-6.3-astra`. OpenCode shows the new name, and other apps see it in the model list and can ask for it. Your provider always gets the real name, which also keeps working. Codex shows the new names too. Claude Code shows its own names.

## Undo changes

**Settings** lists your last 30 changes. **Go back to before this** restores your settings from before that change, including everything changed after it, and updates your connected apps. The old settings, with their keys, are kept in `backups` next to `config.json` on your PC. **Delete history** removes them.

## Health check

Click **Check models** while adding a provider, or **Check health** on a saved one. Search its models, pick one, and Plaz Proxy sends up to three very short messages. It shows whether the model works, how fast it replies, which model really answered, and which apps it works with.

## What it does with errors

| Problem | What happens |
| --- | --- |
| `429`, `5xx`, timeouts, dropped connections | Retried with growing waits, up to 30 attempts or 10 minutes. After giving up, the next tries within 2 minutes stop after 4 |
| No credit or bad key | Next key or backup if you have one, otherwise returned immediately |
| Prompt too long, bad request | Returned immediately; retrying wouldn't help |
| Stream drops before any text | Retried without you noticing |
| Stream drops partway through | The app gets an error, so a cut-off answer never looks complete |
| Slow non-streaming answer | Waits up to 15 minutes and never sends it twice |

It adds a few milliseconds to healthy requests. It improves reliability, not speed.

## Settings file

Most people only need the app. Everything is stored in `config.json` in `%USERPROFILE%\.codex\plaz-proxy` (or `~/.codex/plaz-proxy`). Restart the proxy after editing it by hand.

| Setting | Default | Meaning |
| --- | --- | --- |
| `clientKey` | generated | Key your apps must send. Remove it to accept any key |
| `blockedModels` | `["gpt-6-luna"]` | Blocked for every provider; `*` matches anything |
| `modelGuard` | `"strict"` | `strict`, `blocked-only` or `off` |
| `maxModelSwapRetries` | `2` | Retries after a wrong model, streaming only |
| `maxRetryAttempts` | `30` | `0` means no limit |
| `maxRetryDurationMs` | `600000` | `0` means no limit |
| `nonStreamTimeoutMs` | `900000` | Longest wait for a non-streaming answer |
| `headerTimeoutMs` | `180000` | Longest wait for a stream to start, per attempt |
| `backupAfterFailures` | `3` | Failures before a backup takes over |
| `trackUsage` | `true` | Count tokens and cost |
| `syncApps` | `true` | Keep connected apps up to date |
| `finishGraceMs` | `2500` | How long to wait for a provider that finished its answer but didn't close it |
| `answerStallMs` | `300000` | Give up on an answer that goes silent halfway for this long |
| `codexModels` | `true` | Give Codex the models of all your providers. `false` keeps Codex's own list |
| `alerts` | `true` | Desktop notifications |
| `spending` | none | `daily` and `monthly` in US dollars, `action` is `warn` or `stop` |
| `lowCredit` | `1` | Warn when a key has less credit left; `0` turns it off |
| `sharing` | `"off"` | `off`, `chats`, `fastest` or `requests` |
| `appProviders` | `{}` | Provider for one app, such as `{"codex": "name"}` |
| `fixTurnLimits` | `true` | Keep long chats working on providers with turn limits |
| `translateResponses` (per provider) | auto | `always` uses Chat Completions, `never` uses Responses. Same as **Request type** on the provider's card |
| `checkForUpdates` | `true` | Look for updates once a day |
| `permanentErrorCodes` | built in | Error codes that are never retried |
| `allowedOrigins` | `[]` | Websites allowed to call the proxy |
| `port`, `dashboardPort` | `8787`, `8788` | Local ports |

Each entry in `modes` is one provider:

| Setting | Meaning |
| --- | --- |
| `name`, `baseUrl`, `bearerToken` | Name, address and API key |
| `model` | Send every request to this model |
| `modelAliases` | Replace one model name with another |
| `allowedModels` | Allow only these models |
| `blockedModels` | Extra blocked models |
| `allowedServedModels` | Other names accepted for a model, added by **Allow this model** |

| `extraKeys` | More API keys for this provider |
| `backup` | `true` lets this provider take over for the active one |

Use one specific provider with `http://127.0.0.1:8787/m/<name>/v1`.

## Development

```bash
npm run check       # syntax, leak check and all tests
npm run build:exe   # dist/Plaz-Proxy-Setup.exe (needs Go 1.21+ and NSIS 3)
```

### Publishing updates

Installed copies look for a new version once a day at the [GitHub releases](https://github.com/stoveez/Plaz-Proxy/releases) named in `windows/update-channel.json`. They only install a newer `Plaz-Proxy-Setup.exe` whose SHA-256 matches the one GitHub shows for it. Anyone who can publish releases there can update every installed copy, so protect that account with two-step sign-in.

To publish a version, raise it in `package.json`, `src/server.mjs`, `public/dashboard.html` and `tests/proxy.test.mjs`, describe it in `CHANGELOG.md`, and push a tag:

```bash
git tag v3.3.0 && git push origin v3.3.0
```

`.github/workflows/release.yml` then builds the installer and creates the release. You can also publish a release with a new tag on the GitHub website, without a file: the installer is built and added within a few minutes. To host updates on your own website instead, signed with your own key, use `npm run release -- https://your-site.example/plaz/`.

`npm run check:leaks` finds API keys. To make it also find private names, list them one per line in `~/.plaz-leak-words`, which stays outside the project.

See [SECURITY.md](SECURITY.md) and [CONTRIBUTING.md](CONTRIBUTING.md). Discord: **`@plazisthechosen.`** Original author: Abdelrhman. [MIT](LICENSE) licensed. The Windows installer includes [Node.js](windows/NODE-LICENSE.txt).
