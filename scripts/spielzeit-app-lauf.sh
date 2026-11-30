#!/bin/bash
# Dev-Server auf einer SPIELSTAND-KOPIE starten, die Bildfolge in der echten App aufnehmen, Server beenden (docs/design/lange-disziplinen-kuerzen-30-11.md).
# Aufruf: flock /tmp/oly-aufnahme.lock scripts/spielzeit-app-lauf.sh <sqlite-kopie> <saveId> <disziplin> <ausgabeOrdner> [port]
# Hoechstens EIN Dev-Server; der Server laeuft nur, solange die Aufnahme laeuft.
set -u
SQLITE=$1; SAVE=$2; DISC=$3; OUT=$4; PORT=${5:-3291}
cd "$(dirname "$0")/.."
OLY_APP_SQLITE_PATH=$SQLITE OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1 NODE_OPTIONS=--max-old-space-size=6144 OLY_ARENA_NODE_TIMEOUT_MS=400000 \
  PORT=$PORT npx tsx server.ts > /tmp/spielzeit-server.log 2>&1 &
SERVER=$!
trap 'kill $SERVER 2>/dev/null; pkill -P $SERVER 2>/dev/null' EXIT
for i in $(seq 1 120); do
  if curl -s -o /dev/null "http://localhost:$PORT/api/health"; then break; fi
  sleep 3
done
SZ_SAVE=$SAVE SZ_DISC=$DISC SZ_PORT=$PORT SZ_TEAM=${SZ_TEAM:-A-A} node scripts/spielzeit-app-aufnahmen.mjs "$OUT"
