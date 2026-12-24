# Security

## How your keys are protected
- Plaz Proxy listens only on `127.0.0.1` unless you change `host`.
- Provider keys are stored in `config.json`, in your user folder. They are not encrypted, so any program running as you can read them. On macOS and Linux the file is readable only by you.
- The app shows keys masked. They are never written to logs.
- A provider's address can't be moved to another host without entering its key again.
- Apps must send the `clientKey`. New installs have one. Older installs can turn it on under **Settings → Client key**.
- Requests from websites are refused unless their origin is in `allowedOrigins`. Requests with a foreign `Host` header are refused too.
- Keys, connected apps and the model guard can only be managed from the same computer.
- Updates install only if they are newer, signed with the release key, and match the signed file hash.
- Usage and prices are stored only on this computer.
- Connecting an app writes the client key, never your provider key, into that app's settings.

## Limits
- Anyone who can run programs as you can use the proxy and read its files.
- If you set `host` to `0.0.0.0`, other devices can reach the proxy and change providers. Don't do this on a network you don't trust.
- The Windows installer is not code-signed. Check it against `SHA256SUMS.txt`.

## Reporting a problem
Contact **`@plazisthechosen.`** on Discord before sharing details publicly.
