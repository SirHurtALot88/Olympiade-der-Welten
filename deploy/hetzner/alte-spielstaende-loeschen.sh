#!/usr/bin/env bash
# alte-spielstaende-loeschen.sh — auf dem Hetzner-Server ausfuehren.
#
# Loescht alle Spielstaende ausser EINEM (Standard: CF1) und verdichtet danach die Datenbank-Datei
# (O25 "Spielstand verkleinern", Chris 13.12.: "Also eigentlich kann alles ausser CF1 weg").
# Gemessen an einer Kopie des Live-Abbilds: Datei 240 MB -> 33 MB, CF1 danach unveraendert ladbar.
#
# Nutzung (im Repo-Ordner auf dem Server, also /root/Olympiade-der-Welten):
#   bash deploy/hetzner/alte-spielstaende-loeschen.sh             nur Liste, nichts wird geaendert, App laeuft weiter
#   bash deploy/hetzner/alte-spielstaende-loeschen.sh --apply     LOESCHT WIRKLICH (sichert vorher, haelt die App kurz an)
#   bash deploy/hetzner/alte-spielstaende-loeschen.sh --zurueck   letzte Sicherung wieder einsetzen
#   Anderen Spielstand behalten: --behalte <saveId> (Standard new-game-1796654869247-gnyyyw = CF1)
#
# VORAUSSETZUNG: das Image auf dem Server enthaelt scripts/loesche-alte-spielstaende.ts, also erst nach dem
# Deploy des PRs, der dieses Skript mitbringt (auto-deploy.sh rollt main aus).
# Der Zeiger von Franky (`franky_remote_placeholder`) auf sein altes Spiel wird entfernt; ohne Zeiger greift der
# zuletzt benutzte aktive Stand, also CF1. Der Zeiger von Chris (`user_local`) auf CF1 bleibt.
set -euo pipefail

APPLY=0
ZURUECK=0
BEHALTE="new-game-1796654869247-gnyyyw"

while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1; shift ;;
    --zurueck) ZURUECK=1; shift ;;
    --behalte) BEHALTE="${2:-}"; shift 2 ;;
    *) echo "Unbekannte Option: $1" >&2; exit 2 ;;
  esac
done
[ -n "$BEHALTE" ] || { echo "FEHLER: --behalte braucht eine saveId." >&2; exit 2; }

# Repo finden, auch wenn dieses Skript woanders liegt — gleiche Ableitung wie in
# pull-repaired-save.sh, aus demselben Grund (man holt sich die Datei auch mal mit `git show`
# heraus und startet sie aus /root).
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
echo "Repo: $REPO_DIR"

COMPOSE="deploy/hetzner/docker-compose.yml"
ENV_FILE="deploy/hetzner/.env"
DB_IM_CONTAINER="/app/data/persistence/oly-app.sqlite"
SICHERUNG_DIR="/root/oly-save-sicherungen"
STEMPEL="$(date '+%Y%m%d-%H%M%S')"
SICHERUNG="$SICHERUNG_DIR/oly-app-vor-loeschen-alter-staende-$STEMPEL.sqlite.gz"

compose() { docker compose -f "$COMPOSE" --env-file "$ENV_FILE" "$@"; }

# Dieselbe Einsetz-Mechanik wie in pull-repaired-save.sh — WAL wegraeumen und Besitzrechte
# zuruecksetzen. Beides ist dort teuer gelernt worden:
#   - `-wal`/`-shm` gehoeren zur ALTEN Datei; bleiben sie liegen, mischt SQLite beide Staende.
#   - `docker compose cp` schreibt als root; die App laeuft als `oly` und kann sonst nicht mehr
#     schreiben ("attempt to write a readonly database").
einsetzen() {
  local quelle="$1"
  echo "      App anhalten ..."
  compose stop oly-app
  echo "      Datei einsetzen ..."
  compose cp "$quelle" "oly-app:$DB_IM_CONTAINER"
  compose run --rm --no-deps --entrypoint sh oly-app \
    -c "rm -f ${DB_IM_CONTAINER}-wal ${DB_IM_CONTAINER}-shm" >/dev/null 2>&1 || true
  echo "      Besitzrechte auf den Dienst-Benutzer zuruecksetzen ..."
  compose run --rm --no-deps --user 0 --entrypoint sh oly-app \
    -c "chown -R oly:nodejs /app/data" >/dev/null 2>&1 || true
  echo "      App starten ..."
  compose up -d oly-app
}

warte_auf_app() {
  sleep 5
  for _versuch in $(seq 1 24); do
    if compose exec -T oly-app node -e "
        const Database = require('better-sqlite3');
        const db = new Database('$DB_IM_CONTAINER', { readonly: true });
        const n = db.prepare('SELECT COUNT(*) AS n FROM saves').get().n;
        db.close();
        if (!n) process.exit(1);
      " >/dev/null 2>&1; then
      return 0
    fi
    sleep 5
  done
  return 1
}

if [ "$ZURUECK" = "1" ]; then
  LETZTE="$(ls -1t "$SICHERUNG_DIR"/oly-app-vor-loeschen-alter-staende-*.sqlite.gz 2>/dev/null | head -1 || true)"
  if [ -z "$LETZTE" ]; then
    echo "FEHLER: Keine Sicherung in $SICHERUNG_DIR gefunden." >&2
    exit 1
  fi
  echo "Zurueckdrehen auf: $LETZTE"
  gunzip -cf "$LETZTE" > /tmp/oly-loeschen-zurueck.sqlite
  einsetzen /tmp/oly-loeschen-zurueck.sqlite
  rm -f /tmp/oly-loeschen-zurueck.sqlite
  if warte_auf_app; then
    echo ""
    echo "FERTIG — der Stand von vor dem Loeschen ist wieder eingesetzt."
    exit 0
  fi
  echo "WARNUNG: Die App meldet sich nach 2 Minuten nicht mit lesbaren Spielstaenden." >&2
  exit 1
fi

if [ "$APPLY" = "0" ]; then
  echo ""
  echo "LISTE (es wird nichts geschrieben, die App laeuft weiter)"
  echo ""
  compose exec -T oly-app npx tsx scripts/loesche-alte-spielstaende.ts --behalte "$BEHALTE"
  echo ""
  echo "Wenn das so passt:  bash deploy/hetzner/alte-spielstaende-loeschen.sh --apply"
  exit 0
fi

echo ""
echo "[1/5] WAL einarbeiten und sichern ..."
mkdir -p "$SICHERUNG_DIR"
compose exec -T oly-app node -e "
    const Database = require('better-sqlite3');
    const db = new Database('$DB_IM_CONTAINER');
    db.pragma('wal_checkpoint(TRUNCATE)');
    db.close();
  " >/dev/null
compose cp "oly-app:$DB_IM_CONTAINER" /tmp/oly-vor-loeschen.sqlite
gzip -c /tmp/oly-vor-loeschen.sqlite > "$SICHERUNG"
rm -f /tmp/oly-vor-loeschen.sqlite
echo "      Sicherung: $SICHERUNG"

echo "[2/5] App anhalten (niemand sonst darf waehrenddessen schreiben) ..."
compose stop oly-app

echo "[3/5] Loeschen und verdichten ..."
set +e
compose run --rm --no-deps --entrypoint npx oly-app tsx scripts/loesche-alte-spielstaende.ts --behalte "$BEHALTE" --apply
LAUF_STATUS=$?
set -e

echo "[4/5] Besitzrechte zuruecksetzen ..."
compose run --rm --no-deps --user 0 --entrypoint sh oly-app \
  -c "chown -R oly:nodejs /app/data" >/dev/null 2>&1 || true

echo "[5/5] App starten ..."
compose up -d oly-app

if [ "$LAUF_STATUS" -ne 0 ]; then
  echo "" >&2
  echo "FEHLER: Das Loeschen ist mit Status $LAUF_STATUS abgebrochen." >&2
  echo "Der Spielstand kann teilweise geaendert sein. Zurueckdrehen mit:" >&2
  echo "  bash deploy/hetzner/alte-spielstaende-loeschen.sh --zurueck" >&2
  exit "$LAUF_STATUS"
fi

if warte_auf_app; then
  echo ""
  echo "FERTIG — nur noch $BEHALTE liegt in der Datenbank, die Datei ist verdichtet."
  echo "Sicherung liegt unter: $SICHERUNG"
  echo "Zurueckdrehen mit:      bash deploy/hetzner/alte-spielstaende-loeschen.sh --zurueck"
  exit 0
fi

echo "WARNUNG: Die App meldet sich nach 2 Minuten nicht mit lesbaren Spielstaenden." >&2
echo "Zurueckdrehen mit: bash deploy/hetzner/alte-spielstaende-loeschen.sh --zurueck" >&2
exit 1
