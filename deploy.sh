#!/usr/bin/env bash
# Deploy the current working tree to Cloudflare Pages (hexforge).
# Fails loudly so an overnight run can tell whether it shipped.
set -euo pipefail
cd "$(dirname "$0")"

export PATH=/root/work/node-v22.23.5-linux-x64/bin:$PATH
TOKEN_FILE=/root/.hermes/secrets/cf-pages.txt
[ -f "$TOKEN_FILE" ] || { echo "missing $TOKEN_FILE" >&2; exit 2; }
export CLOUDFLARE_API_TOKEN="$(cat "$TOKEN_FILE")"
export CLOUDFLARE_ACCOUNT_ID=da80b938b98fa9a18730421d21400bd6

node --check game.js
npx --yes wrangler@4 pages deploy . --project-name=hexforge --branch=main --commit-dirty=true 2>&1 | tail -3
echo "deployed $(grep -o "BUILD = '[^']*'" game.js | head -1)"
