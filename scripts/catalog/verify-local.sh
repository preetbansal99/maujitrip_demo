#!/bin/bash
# Run from the project root after a fresh npm run build; never targets a remote database.
set -euo pipefail
node scripts/catalog/prepare.mjs --from-pin >/dev/null
QA=$(mktemp -d /tmp/mauji-catalog.XXXXXX)
echo "Temporary test state: $QA"
export CATALOG_TOKEN=""
export XDG_CONFIG_HOME="$QA/config" WRANGLER_SEND_METRICS=false
mkdir -p "$XDG_CONFIG_HOME"
wr="node --import ./scripts/sites-env.mjs ./node_modules/wrangler/bin/wrangler.js"
for f in drizzle/*.sql; do
  $wr d1 execute DB --local --config dist/server/wrangler.json --persist-to "$QA/db" --file "$f" >"$QA/migrate.log" 2>&1 || { cat "$QA/migrate.log"; exit 1; }
done
if [ "${MODE:-operator}" = "local" ]; then
  for i in 1 2; do $wr d1 execute DB --local --config dist/server/wrangler.json --persist-to "$QA/db" --file work/catalog.sql >"$QA/import.log" 2>&1 || { cat "$QA/import.log"; exit 1; }; done
  extra=()
else
  export CATALOG_TOKEN=$(node -p "require('node:crypto').randomBytes(32).toString('hex')")
  extra=(--var "CATALOG_IMPORT_TOKEN:${CATALOG_TOKEN}")
fi
$wr dev --local --config dist/server/wrangler.json --persist-to "$QA/db" --port 4681 --ip 127.0.0.1 --inspector-port 0 "${extra[@]}" >"$QA/server.log" 2>&1 & pid=$!
trap 'kill $pid 2>/dev/null || true' EXIT
for i in $(seq 1 35); do
  curl --noproxy '*' -fsS --max-time 1 http://127.0.0.1:4681/api/account >/dev/null 2>&1 && break
  if ! kill -0 "$pid" 2>/dev/null; then tail -15 "$QA/server.log" | sed 's/CATALOG_IMPORT_TOKEN.*/[redacted]/'; exit 1; fi; sleep 0.4
done
node scripts/catalog/verify-worker.mjs
