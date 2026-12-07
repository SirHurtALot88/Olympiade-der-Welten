#!/usr/bin/env bash
# Prod-Server auf der Spielstand-KOPIE starten, Aufnahme machen, Server beenden. Aufruf nur unter dem Aufnahme-Lock:
#   flock -w 1800 /tmp/oly-aufnahme.lock timeout 1800 bash docs/design/figur-jolia-eclair-07-12/app-aufnahme.sh <kopie.sqlite> <ausgabeOrdner>
set -u
KOPIE="$1"; OUT="$2"; PORT=3219
SAVE=new-game-1795114260527-nzr0z9
OLY_APP_SQLITE_PATH="$KOPIE" OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 PORT=$PORT setsid npm start > "$OUT/server.log" 2>&1 &
SERVER=$!
for i in $(seq 1 120); do curl -sf "http://localhost:$PORT/api/health" > /dev/null && break; sleep 2; done
node docs/design/figur-jolia-eclair-07-12/app-aufnahme.mjs "$PORT" "$SAVE" D-P "$OUT"
RC=$?
kill -- -"$SERVER" 2>/dev/null; sleep 2; kill -9 -- -"$SERVER" 2>/dev/null
exit $RC
