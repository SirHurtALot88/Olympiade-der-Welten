#!/usr/bin/env bash
# waechter.sh — Server-Alarm, auf dem Hetzner-Server per Cron alle 15 Minuten (Backlog #22).
#
# ANLASS: Deploy und Spiegel standen schon mehrfach tagelang still (volle Platte, Build-OOM, ff-only,
# ausgefallene Crons) und keiner hat es gemerkt. Dieses Skript prueft vier Dinge und meldet Fehler per
# Push-Nachricht (ntfy):
#
#   1. Deploy:    HEAD des Server-Repos == origin/main? Ein laufender Deploy hat Toleranz: Alarm erst,
#                 wenn der Server seit ueber 45 Minuten hinter main steht.
#   2. Health:    https://olympiade.duckdns.org/api/health antwortet mit 200?
#   3. Spiegel:   Branch live-save und bug-reports nicht aelter als 24 h (Schwelle wie in
#                 scripts/pruefe-spiegel-frische.ts).
#   4. Platz:     auf / und auf dem Volume /mnt/HC_Volume_106761772 mindestens 10 % frei.
#
# MELDEN: `curl -d "<text>" https://ntfy.sh/<topic>`. Das Topic steht NUR in deploy/hetzner/.env als
# OLY_NTFY_TOPIC (nie im Repo). Ohne Topic gibt es nur den Log-Eintrag. Entprellung: dieselbe Meldung
# hoechstens alle 6 Stunden; verschwindet das Problem, geht einmal eine Entwarnung raus.
#
#   bash deploy/hetzner/waechter.sh            normaler Lauf (Cron): pruefen, melden, Log
#   bash deploy/hetzner/waechter.sh --trocken  nur pruefen und berichten, nichts senden, nichts merken
#   bash deploy/hetzner/waechter.sh --test     schickt eine Test-Nachricht ans Topic und endet
#
# Einrichten: bash deploy/hetzner/waechter-einrichten.sh (Bericht) bzw. mit --apply.
#
# Umgebung (fuer Tests und Sonderfaelle):
#   OLY_NTFY_TOPIC         Topic (sonst aus deploy/hetzner/.env)
#   OLY_WAECHTER_STATE_DIR Standard /var/lib/oly-waechter
#   OLY_HEALTH_URL         Standard https://olympiade.duckdns.org/api/health
#   OLY_WAECHTER_PLATTEN   Pfade, Standard "/ /mnt/HC_Volume_106761772"
#   OLY_WAECHTER_OHNE_GIT=1  ueberspringt Deploy- und Spiegel-Pruefung
set -uo pipefail

MODUS="lauf"
case "${1:-}" in
  --trocken) MODUS="trocken" ;;
  --test) MODUS="test" ;;
  "") ;;
  *) echo "Unbekannter Schalter: $1 (erlaubt: --trocken, --test)" >&2; exit 2 ;;
esac

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
ENV_FILE="$REPO_DIR/deploy/hetzner/.env"
STATE_DIR="${OLY_WAECHTER_STATE_DIR:-/var/lib/oly-waechter}"
HEALTH_URL="${OLY_HEALTH_URL:-https://olympiade.duckdns.org/api/health}"
PLATTEN="${OLY_WAECHTER_PLATTEN:-/ /mnt/HC_Volume_106761772}"
HINTEN_TOLERANZ_MIN=45
SPIEGEL_MAX_STUNDEN=24
PLATZ_MIN_FREI_PROZENT=10
ENTPRELL_SEK=$((6 * 3600))

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# .env nie sourcen (Geheimnisse, Sonderzeichen): nur die eine Zeile lesen.
TOPIC="${OLY_NTFY_TOPIC:-}"
if [ -z "$TOPIC" ] && [ -f "$ENV_FILE" ]; then
  TOPIC="$(grep -E '^OLY_NTFY_TOPIC=' "$ENV_FILE" | tail -1 | cut -d= -f2- | tr -d "\"' \r" || true)"
fi

sende() {
  local text="$1"
  if [ -z "$TOPIC" ]; then
    log "(kein OLY_NTFY_TOPIC — nur Log) $text"
    return 0
  fi
  if curl -fsS -m 20 -H "Title: Olympiade-Server" -d "$text" "https://ntfy.sh/$TOPIC" >/dev/null 2>&1; then
    log "ntfy gesendet: $text"
  else
    log "WARNUNG: ntfy-Versand fehlgeschlagen: $text"
  fi
}

if [ "$MODUS" = "test" ]; then
  if [ -z "$TOPIC" ]; then echo "Kein OLY_NTFY_TOPIC gesetzt." >&2; exit 1; fi
  sende "Test vom Waechter: Wenn du das liest, funktioniert der Alarm."
  exit 0
fi

[ "$MODUS" = "lauf" ] && mkdir -p "$STATE_DIR"
JETZT="$(date +%s)"

# Probleme als "schluessel|text" sammeln.
PROBLEME=()
problem() { PROBLEME+=("$1|$2"); }

# ---- 1. + 3. Git: Deploy-Stand und Spiegel ----------------------------------------------------
if [ "${OLY_WAECHTER_OHNE_GIT:-0}" != "1" ] && [ -d "$REPO_DIR/.git" ]; then
  cd "$REPO_DIR"
  if git fetch --quiet origin main 2>/dev/null; then
    LOCAL="$(git rev-parse HEAD 2>/dev/null || true)"
    REMOTE="$(git rev-parse origin/main 2>/dev/null || true)"
    HINTEN_DATEI="$STATE_DIR/deploy-hinten-seit"
    if [ -n "$LOCAL" ] && [ -n "$REMOTE" ] && [ "$LOCAL" != "$REMOTE" ]; then
      SEIT="$JETZT"
      if [ -f "$HINTEN_DATEI" ]; then
        SEIT="$(cat "$HINTEN_DATEI")"
      elif [ "$MODUS" = "lauf" ]; then
        echo "$JETZT" > "$HINTEN_DATEI"
      fi
      MIN=$(( (JETZT - SEIT) / 60 ))
      log "Deploy: HEAD ${LOCAL:0:8} != origin/main ${REMOTE:0:8} (seit $MIN min)"
      if [ "$MIN" -ge "$HINTEN_TOLERANZ_MIN" ]; then
        problem "deploy" "Deploy steht seit $MIN min hinter main (Server ${LOCAL:0:8}, main ${REMOTE:0:8}). Pruefen: tail -30 /var/log/oly-deploy.log"
      fi
    else
      log "Deploy: ok (${LOCAL:0:8})"
      rm -f "$HINTEN_DATEI" 2>/dev/null || true
    fi
  else
    log "Deploy: git fetch origin main fehlgeschlagen (GitHub nicht erreichbar?) — uebersprungen"
  fi

  for branch in live-save bug-reports; do
    git fetch --quiet origin "$branch" 2>/dev/null || true
    GEPUSHT="$(git log -1 --format=%ct "origin/$branch" 2>/dev/null || true)"
    if [ -z "$GEPUSHT" ]; then
      problem "spiegel-$branch" "Spiegel $branch: kein Branch auf GitHub gefunden."
      continue
    fi
    STUNDEN=$(( (JETZT - GEPUSHT) / 3600 ))
    log "Spiegel $branch: vor $STUNDEN h"
    if [ "$STUNDEN" -ge "$SPIEGEL_MAX_STUNDEN" ]; then
      problem "spiegel-$branch" "Spiegel $branch ist $STUNDEN h alt (Grenze $SPIEGEL_MAX_STUNDEN h). Reparatur: bash deploy/hetzner/spiegel-reparieren.sh"
    fi
  done
fi

# ---- 2. Healthcheck ---------------------------------------------------------------------------
CODE="$(curl -s -o /dev/null -m 20 -w '%{http_code}' "$HEALTH_URL" 2>/dev/null || true)"
log "Health: HTTP ${CODE:-000}"
if [ "$CODE" != "200" ]; then
  problem "health" "Healthcheck antwortet mit HTTP ${CODE:-000} statt 200 ($HEALTH_URL)."
fi

# ---- 4. Plattenplatz --------------------------------------------------------------------------
for pfad in $PLATTEN; do
  [ -d "$pfad" ] || { log "Platz: $pfad nicht vorhanden — uebersprungen"; continue; }
  BELEGT="$(df -P "$pfad" 2>/dev/null | awk 'NR==2 {gsub("%","",$5); print $5}')"
  [ -n "$BELEGT" ] || continue
  FREI=$((100 - BELEGT))
  log "Platz: $pfad ${FREI} % frei"
  if [ "$FREI" -lt "$PLATZ_MIN_FREI_PROZENT" ]; then
    SCHLUESSEL="platz-$(echo "$pfad" | tr -c 'A-Za-z0-9\n' '_')"
    problem "$SCHLUESSEL" "Platte $pfad nur noch ${FREI} % frei (Grenze ${PLATZ_MIN_FREI_PROZENT} %). Pruefen: df -h $pfad"
  fi
done

# ---- Melden mit Entprellung und Entwarnung ----------------------------------------------------
AKTIV=" "
for eintrag in "${PROBLEME[@]+"${PROBLEME[@]}"}"; do
  schluessel="${eintrag%%|*}"
  text="${eintrag#*|}"
  AKTIV="$AKTIV$schluessel "
  log "PROBLEM [$schluessel] $text"
  [ "$MODUS" = "trocken" ] && continue
  datei="$STATE_DIR/alarm-$schluessel"
  letzte=0
  [ -f "$datei" ] && letzte="$(cat "$datei" 2>/dev/null || echo 0)"
  if [ $((JETZT - letzte)) -ge "$ENTPRELL_SEK" ]; then
    sende "ALARM: $text"
    echo "$JETZT" > "$datei"
  else
    log "  (schon gemeldet, naechste Wiederholung fruehestens nach 6 h)"
  fi
done

if [ "$MODUS" = "lauf" ]; then
  for datei in "$STATE_DIR"/alarm-*; do
    [ -f "$datei" ] || continue
    schluessel="$(basename "$datei")"
    schluessel="${schluessel#alarm-}"
    case "$AKTIV" in
      *" $schluessel "*) ;;
      *)
        sende "ENTWARNUNG: $schluessel ist wieder in Ordnung."
        rm -f "$datei"
        ;;
    esac
  done
fi

if [ "${#PROBLEME[@]}" -eq 0 ]; then
  log "Alles in Ordnung."
fi
exit 0
