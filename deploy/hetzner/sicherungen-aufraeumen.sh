#!/usr/bin/env bash
# sicherungen-aufraeumen.sh — Aufraeumregel fuer /root/oly-save-sicherungen/ (Backlog #26).
#
# ANLASS: kader-auffuellen.sh, pull-repaired-save.sh und die Umzugsskripte legen dort bei jedem Lauf
# eine gezippte Spielstand-Kopie ab; kein Cron raeumt auf, der Ordner waechst ohne Grenze.
#
# REGEL: behalten werden die neuesten 10 Sicherungen PLUS die jeweils neueste je Kalendermonat.
# Alles andere faellt weg. Betrachtet werden nur Dateien *.sqlite und *.sqlite.gz im Ordner selbst.
#
#   bash deploy/hetzner/sicherungen-aufraeumen.sh            nur Bericht, loescht nichts
#   bash deploy/hetzner/sicherungen-aufraeumen.sh --apply    loescht die Kandidaten (Cron, woechentlich)
#
# Der Ordner ist nach save-sicherungen-auf-volume-umziehen.sh ein Symlink aufs Volume; das Skript
# loest ihn auf und loescht im Ziel. Der Symlink selbst bleibt.
#
# Umgebung: OLY_SICHERUNG_DIR (Standard /root/oly-save-sicherungen), OLY_SICHERUNG_BEHALTE (Standard 10).
set -euo pipefail

APPLY=0
case "${1:-}" in
  --apply) APPLY=1 ;;
  "") ;;
  *) echo "Unbekannter Schalter: $1 (erlaubt: --apply)" >&2; exit 2 ;;
esac

DIR_ANGEGEBEN="${OLY_SICHERUNG_DIR:-/root/oly-save-sicherungen}"
BEHALTE="${OLY_SICHERUNG_BEHALTE:-10}"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

if [ ! -d "$DIR_ANGEGEBEN" ]; then
  log "Kein Ordner $DIR_ANGEGEBEN — nichts zu tun."
  exit 0
fi
DIR="$(readlink -f "$DIR_ANGEGEBEN")"
[ "$DIR" = "$DIR_ANGEGEBEN" ] || log "Symlink: $DIR_ANGEGEBEN -> $DIR"

# Neueste zuerst: "Sekunden Pfad"
LISTE="$(find "$DIR" -maxdepth 1 -type f \( -name '*.sqlite' -o -name '*.sqlite.gz' \) -printf '%T@ %p\n' | sort -rn)"
GESAMT="$(printf '%s\n' "$LISTE" | grep -c . || true)"
log "Sicherungen in $DIR: $GESAMT (belegt: $(du -sh "$DIR" 2>/dev/null | cut -f1))"

N=0
declare -A MONAT_GESEHEN=()
LOESCHEN=()
BEHALTEN=0
while IFS= read -r zeile; do
  [ -n "$zeile" ] || continue
  ts="${zeile%% *}"
  pfad="${zeile#* }"
  ts="${ts%%.*}"
  N=$((N + 1))
  monat="$(date -d "@$ts" +%Y-%m)"
  neu_im_monat=0
  if [ -z "${MONAT_GESEHEN[$monat]:-}" ]; then
    MONAT_GESEHEN[$monat]=1
    neu_im_monat=1
  fi
  if [ "$N" -le "$BEHALTE" ] || [ "$neu_im_monat" = "1" ]; then
    BEHALTEN=$((BEHALTEN + 1))
  else
    LOESCHEN+=("$pfad")
  fi
done <<< "$LISTE"

log "Behalten: $BEHALTEN (neueste $BEHALTE + neueste je Monat), Kandidaten zum Loeschen: ${#LOESCHEN[@]}"
for pfad in "${LOESCHEN[@]+"${LOESCHEN[@]}"}"; do
  echo "    $(basename "$pfad")  ($(du -h "$pfad" | cut -f1))"
done

if [ "${#LOESCHEN[@]}" -eq 0 ]; then
  log "Nichts zu loeschen."
  exit 0
fi

if [ "$APPLY" != "1" ]; then
  log "Nur Bericht. Loeschen mit: bash deploy/hetzner/sicherungen-aufraeumen.sh --apply"
  exit 0
fi

for pfad in "${LOESCHEN[@]}"; do
  rm -f -- "$pfad"
done
log "Geloescht: ${#LOESCHEN[@]} Datei(en). Jetzt belegt: $(du -sh "$DIR" 2>/dev/null | cut -f1)"
