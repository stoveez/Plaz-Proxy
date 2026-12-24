#!/usr/bin/env bash
# scripts/publish-release.sh - attaches the setup file to the release of this tag, or makes the release. Run by GitHub.
set -euo pipefail

if files=$(gh release view "$GITHUB_REF_NAME" --json assets --jq '.assets[].name'); then
  if echo "$files" | grep -qi '^Plaz-Proxy-Setup.*[.]exe$'; then
    echo "The release already has its setup file."
    exit 0
  fi
  gh release upload "$GITHUB_REF_NAME" dist/SHA256SUMS.txt dist/Plaz-Proxy-Setup.exe
  exit 0
fi
node -e "const fs=require('fs');const v=require('./package.json').version;const part=fs.readFileSync('CHANGELOG.md','utf8').split(/^## /m).find((p)=>p.startsWith('v'+v))||'';fs.writeFileSync('notes.md',part.split('\n').slice(1).join('\n').trim())"
gh release create "$GITHUB_REF_NAME" dist/Plaz-Proxy-Setup.exe dist/SHA256SUMS.txt --title "Plaz Proxy $GITHUB_REF_NAME" --notes-file notes.md
