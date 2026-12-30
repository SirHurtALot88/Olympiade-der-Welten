#!/bin/sh
# Produktions-Start (im Docker-Container): DATABASE_URL konsistent aus
# LEC_SQLITE_PATH ableiten, ausstehende Migrationen anwenden, dann den
# Next.js-Server starten. Siehe scripts/with-db-env.ts fuer denselben
# Aufloesungsweg wie im App-Runtime (src/lib/db/client.ts).
set -e

# Der Container startet als root, repariert die Rechte im Datenvolume und faellt dann auf den
# Benutzer "lec" zurueck. Hintergrund: gehoert die SQLite-Datei im Volume root (frueher als root
# angelegt oder kopiert), kann "lec" nicht schreiben, die Migration bricht mit "attempt to write a
# readonly database" ab, und die App startet nie. So heilt sich das von selbst, ohne Handarbeit.
if [ "$(id -u)" = "0" ]; then
  DATA_DIR="$(dirname "${LEC_SQLITE_PATH:-/app/data/lec.sqlite}")"
  mkdir -p "$DATA_DIR"
  chown -R lec:nodejs "$DATA_DIR"
  exec runuser -u lec -- "$0" "$@"
fi

if [ -z "$LEC_SQLITE_PATH" ]; then
  export LEC_SQLITE_PATH="/app/data/lec.sqlite"
fi
export DATABASE_URL="file:${LEC_SQLITE_PATH}"

mkdir -p "$(dirname "$LEC_SQLITE_PATH")"

echo "[start-hosted] wende Prisma-Migrationen an ($DATABASE_URL) ..."
npx prisma migrate deploy

echo "[start-hosted] starte Next.js-Server ..."
# Next direkt starten statt ueber "npm run start" (Chris 24.12.2026, Arbeitsspeicher): npm blieb sonst als Elternprozess mit gut
# 50 MB im Speicher liegen, und das Stoppsignal von Docker kommt so ohne Umweg beim Server an.
# --keepAliveTimeout (Chris 30.12.2026: „Gecheckt“ und „VK setzen“ scheitern zeitweise): Node schließt ruhende Verbindungen nach 5 s,
# Caddy davor hält sie 2 Minuten offen und schickt die nächste Anfrage manchmal genau in eine gerade geschlossene Verbindung. Caddy antwortet
# dann mit 502, und POST-Anfragen wiederholt er nicht. Länger als Caddy offen halten (130 s), dann schließt immer Caddy zuerst.
exec node node_modules/next/dist/bin/next start --keepAliveTimeout 130000
