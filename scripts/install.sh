#!/usr/bin/env bash
# scripts/install.sh - installs or updates Plaz Proxy on macOS and Linux, then opens it.
set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TARGET="${PLAZ_PROXY_DIR:-$HOME/.codex/plaz-proxy}"
OLD="$HOME/.codex/abdo-proxy"
if [ -z "${PLAZ_PROXY_DIR:-}" ] && [ ! -f "$TARGET/config.json" ] && [ -f "$OLD/config.json" ]; then TARGET="$OLD"; fi

if ! command -v node >/dev/null 2>&1 || [ "$(node -p "process.versions.node.split('.')[0]")" -lt 20 ]; then
  echo "Plaz Proxy needs Node.js 20 or later. Get it from https://nodejs.org, then run this again."
  exit 1
fi

mkdir -p "$TARGET"
cp "$SOURCE/src/launcher.mjs" "$TARGET/launcher.mjs"
node "$TARGET/launcher.mjs" --stop
cp "$SOURCE"/src/*.mjs "$SOURCE/src/prompt-font.otf" "$SOURCE/windows/FINGERPRINT-LICENSES.txt" "$SOURCE/src/codex-catalog.json" "$SOURCE/windows/CODEX-LICENSE.txt" "$SOURCE/public/dashboard.html" "$TARGET/"
if [ -f "$SOURCE/windows/update-channel.json" ]; then cp "$SOURCE/windows/update-channel.json" "$TARGET/"; fi

echo "Installed in $TARGET. Your providers and keys were not changed."
echo "Open it again with: node \"$TARGET/launcher.mjs\""
echo "Stop it with:       node \"$TARGET/launcher.mjs\" --stop"
node "$TARGET/launcher.mjs"
