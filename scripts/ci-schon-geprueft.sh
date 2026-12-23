#!/usr/bin/env bash
# main nicht doppelt prüfen (22.12.): gibt `schon_geprueft=true`, wenn der gepushte Stand Datei für Datei derselbe ist wie der
# Kopf des gemergten PR (gleicher Tree) und dieser Kopf die volle Prüfung bestanden hat (Check `volle-pruefung-bestanden`,
# Job in ci.yml). IM ZWEIFEL IMMER false: dann prüft main alles.
#
#   bash scripts/ci-schon-geprueft.sh <owner/repo> [commit, Standard HEAD]      braucht `gh` mit GH_TOKEN
set -uo pipefail

repo="${1:-}"
nein() { echo "schon_geprueft=false"; exit 0; }
[[ -n "$repo" ]] || nein
commit="$(git rev-parse --verify "${2:-HEAD}^{commit}" 2>/dev/null)" || nein
baum="$(git rev-parse --verify "$commit^{tree}" 2>/dev/null)" || nein

koepfe="$(gh api "repos/$repo/commits/$commit/pulls" \
  -q ".[] | select(.merged_at != null and .merge_commit_sha == \"$commit\") | .head.sha" 2>/dev/null)" || nein

for kopf in $koepfe; do
  kopfbaum="$(gh api "repos/$repo/commits/$kopf" -q .commit.tree.sha 2>/dev/null)" || continue
  [[ "$kopfbaum" == "$baum" ]] || continue
  erfolge="$(gh api "repos/$repo/commits/$kopf/check-runs?check_name=volle-pruefung-bestanden" \
    -q '[.check_runs[] | select(.conclusion == "success" and .app.slug == "github-actions")] | length' 2>/dev/null)" || continue
  if [[ "$erfolge" =~ ^[1-9][0-9]*$ ]]; then
    echo "schon_geprueft=true"
    exit 0
  fi
done
nein
