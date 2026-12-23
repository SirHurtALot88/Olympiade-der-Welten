#!/usr/bin/env bash
# "Bereit" nicht doppelt pruefen (23.12.): gibt `schon_geprueft=true`, wenn derselbe PR-Kopf (gleicher Commit) im juengsten
# frueheren CI-Lauf schon ganz gruen war, und zwar mit mindestens der Stufe, die jetzt faellig ist: volle Stufe nur mit dem
# Merkzeichen `volle-pruefung-bestanden`, sonst reicht `test-and-smoke` (ein gekuerzt gepruefter Entwurf heisst
# `entwurf-schnell-geprueft` und zaehlt nie). Es zaehlt nur ein Lauf, der die Tests selbst gefahren hat (`pflicht-tests`
# gruen): ein Sparlauf, der seinerseits nur uebernommen hat, reicht nicht weiter. IM ZWEIFEL IMMER false: dann wird alles
# gefahren.
#
#   bash scripts/ci-pr-schon-gruen.sh <owner/repo> <kopf-sha> <volle_suite: true|false> <eigene-lauf-id>   braucht `gh` und `jq`
set -uo pipefail

repo="${1:-}"
kopf="${2:-}"
volle="${3:-}"
eigener="${4:-}"
nein() { echo "schon_geprueft=false"; exit 0; }
[[ -n "$repo" && -n "$kopf" && "$eigener" =~ ^[0-9]+$ ]] || nein
case "$volle" in
  true) merkzeichen="volle-pruefung-bestanden" ;;
  false) merkzeichen="test-and-smoke" ;;
  *) nein ;;
esac

# Nur der juengste andere Lauf zaehlt: ist er rot oder abgebrochen, hilft ein aelterer gruener nicht.
# `skipped` sind die Aufraeum-Laeufe beim Schliessen eines PR, die nichts pruefen.
lauf="$(gh api "repos/$repo/actions/workflows/ci.yml/runs?head_sha=$kopf&event=pull_request&per_page=100" 2>/dev/null |
  jq -r --argjson eigener "$eigener" '[.workflow_runs[] | select(.id != $eigener and .conclusion != "skipped")]
    | sort_by(.run_number) | last | select(. != null and .status == "completed" and .conclusion == "success") | .id')" || nein
[[ "$lauf" =~ ^[0-9]+$ ]] || nein

treffer="$(gh api "repos/$repo/actions/runs/$lauf/jobs?filter=latest&per_page=100" 2>/dev/null |
  jq -r --arg name "$merkzeichen" '[.jobs[] | select(.conclusion == "success") | .name]
    | if index($name) and index("pflicht-tests") then "ja" else "nein" end')" || nein
[[ "$treffer" == "ja" ]] || nein
echo "schon_geprueft=true"
