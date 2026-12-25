#!/bin/bash
set -eu
export DATABASE_URL="postgresql:///piko_game_test?host=/tmp"
export APP_ORIGIN="http://127.0.0.1:3179"
fixture=$(mktemp -d)
export PIKO_CONTENT="$fixture/demo.json"
node -e "const data=require('./content/example.json');data.senderName='Test runner'; require('fs').writeFileSync(process.env.PIKO_CONTENT,JSON.stringify(data))"
node scripts/owner.mjs migrate
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3179 > "$fixture/test.log" 2>&1 &
server=$!
trap 'kill "$server" 2>/dev/null || true; rm -f "$fixture/demo.json" "$fixture/test.log"; rmdir "$fixture"' EXIT
for i in {1..30}; do if curl -sf "$APP_ORIGIN" >/dev/null; then break; fi; sleep 1; done
node tests/api.mjs
kill "$server"
wait "$server" 2>/dev/null || true
export PIKO_PUBLIC=1
node node_modules/next/dist/bin/next start -H 127.0.0.1 -p 3179 > "$fixture/test.log" 2>&1 &
server=$!
for i in {1..30}; do if curl -sf "$APP_ORIGIN" >/dev/null; then break; fi; sleep 1; done
node tests/open.mjs
