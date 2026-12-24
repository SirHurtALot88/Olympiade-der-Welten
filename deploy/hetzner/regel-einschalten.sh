#!/usr/bin/env bash
# regel-einschalten.sh — auf dem Hetzner-Server ausfuehren.
#
# Schaltet in einem BESTEHENDEN Spiel vor dem ersten gewerteten Spieltag einzelne Regeln ein, die
# sonst nur neue Spiele bekommen (Kern: scripts/regel-einschalten.ts).
#
# Nutzung (im Repo-Ordner auf dem Server, also /root/Olympiade-der-Welten):
#   bash deploy/hetzner/regel-einschalten.sh --liste
#   bash deploy/hetzner/regel-einschalten.sh --save <saveId> --regel charakter            Trockenlauf
#   bash deploy/hetzner/regel-einschalten.sh --save <saveId> --regel charakter --apply    schreibt, sichert vorher
#   bash deploy/hetzner/regel-einschalten.sh --zurueck                                    letzte Sicherung einsetzen
#
# OHNE --apply WIRD NICHTS GESCHRIEBEN: der Trockenlauf rechnet auf einer Kopie der Datenbank.
set -euo pipefail

APPLY=0
ZURUECK=0
LISTE=0
SAVE=""
REGEL=""

while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1; shift ;;
    --zurueck) ZURUECK=1; shift ;;
    --liste) LISTE=1; shift ;;
    --save) SAVE="${2:-}"; shift 2 ;;
    --regel) REGEL="${2:-}"; shift 2 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
done

REPO_DIR="${OLY_REPO_DIR:-}"
if [ -z "$REPO_DIR" ]; then
  KANDIDAT="$(cd "$(dirname "$0")/../.." 2>/dev/null && pwd || echo "")"
  if [ -n "$KANDIDAT" ] && [ -f "$KANDIDAT/deploy/hetzner/docker-compose.yml" ]; then
    REPO_DIR="$KANDIDAT"
  elif [ -f "/root/Olympiade-der-Welten/deploy/hetzner/docker-compose.yml" ]; then
    REPO_DIR="/root/Olympiade-der-Welten"
  fi
fi
if [ -z "$REPO_DIR" ] || [ ! -f "$REPO_DIR/deploy/hetzner/docker-compose.yml" ]; then
  echo "FEHLER: Repo-Ordner nicht gefunden. Mit OLY_REPO_DIR=/pfad/zum/repo starten." >&2
  exit 2
fi
cd "$REPO_DIR"

COMPOSE="deploy/hetzner/docker-compose.yml"
ENV_FILE="deploy/hetzner/.env"
DB_IM_CONTAINER="/app/data/persistence/oly-app.sqlite"
PROBE_IM_CONTAINER="/tmp/oly-regel-probe.sqlite"
SICHERUNG_DIR="/root/oly-save-sicherungen"
SICHERUNG="$SICHERUNG_DIR/oly-app-vor-regel-$(date '+%Y%m%d-%H%M%S').sqlite.gz"
AUS_EXPORT=(-e OLY_AUTO_EXPORT_SAVES=0 -e OLY_AUTO_EXPORT_PUSH=0)

compose() { docker compose -f "$COMPOSE" --env-file "$ENV_FILE" "$@"; }

warte_auf_app() {
  for _versuch in $(seq 1 24); do
    sleep 5
    if compose exec -T oly-app node -e "
        const Database = require('better-sqlite3');
        const db = new Database('$DB_IM_CONTAINER', { readonly: true });
        const n = db.prepare('SELECT COUNT(*) AS n FROM saves').get().n;
        db.close();
        if (!n) process.exit(1);
      " >/dev/null 2>&1; then
      return 0
    fi
  done
  return 1
}

besitz_richten() {
  compose run --rm --no-deps --user 0 --entrypoint sh oly-app -c "chown -R oly:nodejs /app/data" >/dev/null 2>&1 || true
}

if [ "$LISTE" = "1" ]; then
  compose exec -T oly-app npx tsx scripts/regel-einschalten.ts --liste
  exit 0
fi

if [ "$ZURUECK" = "1" ]; then
  LETZTE="$(ls -1t "$SICHERUNG_DIR"/oly-app-vor-regel-*.sqlite.gz 2>/dev/null | head -1 || true)"
  if [ -z "$LETZTE" ]; then
    echo "FEHLER: Keine Sicherung in $SICHERUNG_DIR gefunden." >&2
    exit 1
  fi
  echo "Zurueckdrehen auf: $LETZTE"
  echo "Alles, was seit dieser Sicherung gespielt wurde, geht dabei verloren."
  gunzip -cf "$LETZTE" > /tmp/oly-regel-zurueck.sqlite
  compose stop oly-app
  compose cp /tmp/oly-regel-zurueck.sqlite "oly-app:$DB_IM_CONTAINER"
  compose run --rm --no-deps --entrypoint sh oly-app -c "rm -f ${DB_IM_CONTAINER}-wal ${DB_IM_CONTAINER}-shm" >/dev/null 2>&1 || true
  besitz_richten
  compose up -d oly-app
  rm -f /tmp/oly-regel-zurueck.sqlite
  warte_auf_app && { echo "FERTIG."; exit 0; }
  echo "WARNUNG: Die App meldet sich nach 2 Minuten nicht." >&2
  exit 1
fi

if [ -z "$SAVE" ] || [ -z "$REGEL" ]; then
  echo "Bitte --save <saveId> und --regel <name[,name]> angeben (--liste zeigt die Namen)." >&2
  exit 2
fi

if [ "$APPLY" = "0" ]; then
  echo "TROCKENLAUF auf einer Kopie (die App laeuft weiter, nichts wird geschrieben)"
  compose exec -T oly-app node -e "
      const Database = require('better-sqlite3');
      const db = new Database('$DB_IM_CONTAINER', { readonly: true });
      db.backup('$PROBE_IM_CONTAINER').then(() => db.close());
    "
  set +e
  compose exec -T -e OLY_APP_SQLITE_PATH="$PROBE_IM_CONTAINER" "${AUS_EXPORT[@]}" oly-app \
    npx tsx scripts/regel-einschalten.ts --save "$SAVE" --regel "$REGEL"
  STATUS=$?
  set -e
  compose exec -T oly-app sh -c "rm -f $PROBE_IM_CONTAINER ${PROBE_IM_CONTAINER}-wal ${PROBE_IM_CONTAINER}-shm" || true
  [ "$STATUS" -eq 0 ] && echo "Wenn das so passt, denselben Befehl mit --apply wiederholen."
  exit "$STATUS"
fi

echo "[1/3] App anhalten und sichern ..."
mkdir -p "$SICHERUNG_DIR"
compose exec -T oly-app node -e "
    const Database = require('better-sqlite3');
    const db = new Database('$DB_IM_CONTAINER');
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  " >/dev/null
compose stop oly-app
# Ab hier muss die App in jedem Fall wieder starten.
trap 'besitz_richten; compose up -d oly-app' EXIT
compose cp "oly-app:$DB_IM_CONTAINER" /tmp/oly-vor-regel.sqlite
gzip -c /tmp/oly-vor-regel.sqlite > "$SICHERUNG"
rm -f /tmp/oly-vor-regel.sqlite
echo "      Sicherung: $SICHERUNG"

echo "[2/3] Regel einschalten ..."
compose run --rm --no-deps "${AUS_EXPORT[@]}" --entrypoint npx oly-app \
  tsx scripts/regel-einschalten.ts --save "$SAVE" --regel "$REGEL" --apply

echo "[3/3] App starten ..."
trap - EXIT
besitz_richten
compose up -d oly-app
if warte_auf_app; then
  echo "FERTIG. Zurueckdrehen mit: bash deploy/hetzner/regel-einschalten.sh --zurueck"
  exit 0
fi
echo "WARNUNG: Die App meldet sich nach 2 Minuten nicht. Zurueckdrehen mit --zurueck." >&2
exit 1
