#!/usr/bin/env bash
# Sagt der CI, WIE VIEL sie prüfen muss (Effizienz-Auftrag, Chris 05.12.). Gibt Zeilen `name=wert` aus,
# die der Weichen-Job nach $GITHUB_OUTPUT schreibt.
#
#   bash scripts/ci-umfang.sh <event> <basis-sha> <label-volle-ci: true|false> [kopf, Standard HEAD]
#
#   volle_suite   true  = die komplette Vitest-Suite (alle vier Shards). false nur auf einem Pull Request
#                         OHNE `volle-ci`-Label und ohne Änderung an Paket-/Test-/CI-Infrastruktur: dort
#                         läuft die Auswahl (betroffene Tests + Wächter, scripts/ci-pr-testauswahl.ts).
#   arena_laufen  true  = Chromium-Arena-Tests und Browser-Smokes. Auf PRs nur, wenn Arena, Wertung,
#                         Spielablauf oder die Infrastruktur berührt sind.
#   docker_laufen true  = Image-Probe (Docker-Build mit Chromium). Auf PRs nur bei Dockerfile/deploy/Paketen.
#
#   seiten_laufen true  = Seiten-Wächter (scripts/seiten-waechter.mjs, Browser über alle Ansichten, O29). Auf PRs nur, wenn
#                         Oberfläche (App, Komponenten, Foundation-Lib, Bilder/Schrift/Mockups), der Wächter selbst oder die
#                         Infrastruktur berührt sind.
#
# IM ZWEIFEL IMMER true: push und workflow_dispatch (also main), unbekannte Basis, nicht holbarer Diff.
set -euo pipefail

ereignis="${1:-}"
basis="${2:-}"
label="${3:-false}"
kopf="${4:-HEAD}"

# Änderungen, die ALLE Tests betreffen können (Konfiguration, Testgerüst, CI selbst).
INFRA='^(package(-lock)?\.json|vitest\.config\.[^/]*|tsconfig[^/]*\.json|\.github/|tests/(setup|helpers|_helpers|_fixtures)/|scripts/(ci-|fahre-)[^/]*|next\.config\.[^/]*|Dockerfile|\.dockerignore)'

# Arena, Wertung, Spielablauf: alles, was die Chromium-Tests und der Gameplay-Smoke tatsächlich lesen
# (Imports von tests/arena-*, battle-mode-*, hud-system-*, live-stand-*, mini-dm-ffa-*, scripts/smoke-*).
ARENA='^(public/mockups/battle-mode|public/sprites/(arena|kulissen)/|lib/(battle|resolve|arena|matchday-arena|golden-master|player-formulas|season|game|lineups|standings|persistence)/|lib/foundation/(battle-arena|discipline-stage|matchday-|arena-|discipline-scenes)|app/foundation/(discipline-stage|battle-arena)/|app/api/|server\.ts|scripts/(pruefe-wertung|miss-|arena-|smoke-|check-local-live|ensure-ci-gameplay|lib/)|data/generated/[^/]*(kalibrierung|anker|abnahme|referenz|fingerabdruck)|tests/(arena|battle-mode|hud-system|live-stand|mini-dm-ffa|chromium))'

# Oberfläche: was der Seiten-Wächter am Prod-Build sehen kann (Seiten, Komponenten, Foundation-Lib, Schrift/Bilder, Wächter + Altlasten).
SEITEN='^(app/|components/|lib/foundation/|public/(fonts|sprites|mockups|icons)/|scripts/seiten-waechter)'

DOCKER='^(Dockerfile|\.dockerignore|deploy/|package(-lock)?\.json|\.github/workflows/ci\.yml)'

if [[ "$ereignis" != "pull_request" ]]; then
  printf 'volle_suite=true\narena_laufen=true\ndocker_laufen=true\nseiten_laufen=true\n'
  exit 0
fi

beruehrt() { bash "$(dirname "$0")/ci-beruehrt.sh" "$basis" "$1" "$kopf"; }

if [[ "$label" == "true" ]]; then
  volle=true
  arena=true
  docker=true
  seiten=true
else
  volle="$(beruehrt "$INFRA")"
  arena="$(beruehrt "$ARENA")"
  docker="$(beruehrt "$DOCKER")"
  seiten="$(beruehrt "$SEITEN")"
  # Infrastruktur berührt = alles prüfen, auch die Chromium-Seite.
  if [[ "$volle" == "true" ]]; then
    arena=true
    seiten=true
  fi
fi

printf 'volle_suite=%s\narena_laufen=%s\ndocker_laufen=%s\nseiten_laufen=%s\n' "$volle" "$arena" "$docker" "$seiten"
