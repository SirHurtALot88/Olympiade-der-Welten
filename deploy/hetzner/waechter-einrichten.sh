#!/usr/bin/env bash
# waechter-einrichten.sh — richtet den Server-Alarm (waechter.sh) und die Sicherungs-Aufraeumregel ein.
#
#   bash deploy/hetzner/waechter-einrichten.sh                         nur Bericht, aendert nichts
#   bash deploy/hetzner/waechter-einrichten.sh --apply --topic NAME    richtet ein
#   bash deploy/hetzner/waechter-einrichten.sh --apply                 richtet ein, Topic bleibt wie in .env
#
# --apply: schreibt OLY_NTFY_TOPIC in deploy/hetzner/.env (falls --topic gegeben), legt die Crons an
# (install-live-save-cron.sh --ensure-only: Waechter alle 15 Minuten, Sicherungen sonntags 04:30),
# schickt eine Test-Nachricht und fuehrt den Waechter einmal im Trockenlauf aus.
set -euo pipefail

APPLY=0
TOPIC=""
while [ $# -gt 0 ]; do
  case "$1" in
    --apply) APPLY=1 ;;
    --topic) shift; TOPIC="${1:-}" ;;
    *) echo "Unbekannter Schalter: $1" >&2; exit 2 ;;
  esac
  shift || true
done

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="$REPO_DIR/deploy/hetzner/.env"

AKTUELL="$(grep -E '^OLY_NTFY_TOPIC=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- || true)"
echo "Server-Alarm (Waechter)"
echo "  .env:        $ENV_FILE"
echo "  Topic jetzt: ${AKTUELL:-(nicht gesetzt — dann gibt es nur Log-Eintraege)}"
echo "  Crontab:     $(crontab -l 2>/dev/null | grep -c 'waechter.sh' || true) Waechter-Zeile(n), $(crontab -l 2>/dev/null | grep -c 'sicherungen-aufraeumen.sh' || true) Sicherungs-Zeile(n)"

if [ "$APPLY" != "1" ]; then
  echo ""
  echo "Nur Bericht. Einrichten mit:"
  echo "  bash deploy/hetzner/waechter-einrichten.sh --apply --topic DEIN-GEHEIMES-TOPIC"
  exit 0
fi

if [ -n "$TOPIC" ]; then
  case "$TOPIC" in
    *[!A-Za-z0-9_-]*) echo "FEHLER: Topic nur mit Buchstaben, Ziffern, - und _." >&2; exit 1 ;;
  esac
  touch "$ENV_FILE"
  grep -v '^OLY_NTFY_TOPIC=' "$ENV_FILE" > "$ENV_FILE.neu" || true
  echo "OLY_NTFY_TOPIC=$TOPIC" >> "$ENV_FILE.neu"
  cat "$ENV_FILE.neu" > "$ENV_FILE"
  rm -f "$ENV_FILE.neu"
  echo "Topic in .env gesetzt."
fi

bash "$REPO_DIR/deploy/hetzner/install-live-save-cron.sh" --ensure-only
echo "Crons eingerichtet. Aktuelle Crontab:"
crontab -l | sed 's/^/    /'

echo ""
echo "Test-Nachricht ..."
bash "$REPO_DIR/deploy/hetzner/waechter.sh" --test || echo "(kein Topic gesetzt — Test uebersprungen)"
echo ""
echo "Probelauf (sendet nichts):"
bash "$REPO_DIR/deploy/hetzner/waechter.sh" --trocken
