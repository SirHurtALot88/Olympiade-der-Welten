#!/usr/bin/env bash
# MINI-PRÜFUNG für LEC vor dem Push (Chris, 28.12.2026: „eine Mini-Prüfung, damit das nicht 40 Minuten pro Karte dauert“).
# Prüft Typen und nur die Tests, die von den geänderten Dateien abhängen (gegen origin/main). Die volle Prüfung
# (alle Tests, Build, Rauchtest) macht danach die CI in .github/workflows/lec-ci.yml in EINEM Job.
#
#   bash apps/LEC/scripts/schnell-pruefen.sh          schnell: Typen + betroffene Tests
#   bash apps/LEC/scripts/schnell-pruefen.sh --voll   alle Tests + Build, wie die CI (ohne Rauchtest)
set -euo pipefail
cd "$(dirname "$0")/.."
start=$(date +%s)
[ -d node_modules ] || npm ci --no-audit --no-fund --loglevel=error
[ -d node_modules/.prisma/client ] || npx prisma generate >/dev/null
git fetch -q origin main 2>/dev/null || true
echo "== Typen"
npx tsc --noEmit
if [ "${1:-}" = "--voll" ]; then
  echo "== Alle Tests"
  npx vitest run
  echo "== Build"
  npm run build
else
  echo "== Betroffene Tests (geändert gegenüber origin/main)"
  npx vitest run --changed origin/main --passWithNoTests
fi
echo "Mini-Prüfung grün in $(( $(date +%s) - start )) s."
