#!/usr/bin/env bash
# server-wartung.sh — Bericht, Aufraeumen und Neubau auf dem Hetzner-Server, ferngesteuert ueber den
# GitHub-Workflow `.github/workflows/server-wartung.yml` (29.11.).
#
# WARUM: Der Server hing vom 23.11. abends an tagelang auf altem Code (Mockups ab 24.11. lieferten 404),
# und niemand konnte von aussen nachsehen: Agenten-Sitzungen haben kein SSH (nur HTTPS), Chris war nicht
# am Rechner. Ein GitHub-Runner darf per SSH auf den Server; dieser Workflow gibt den Agenten damit einen
# begrenzten, nachvollziehbaren Wartungszugang -- jeder Lauf steht mit voller Ausgabe im Actions-Log.
#
# Das Skript wird NICHT aus dem Server-Repo gestartet, sondern vom Workflow per `ssh ... bash -s` aus dem
# frischen GitHub-Stand eingespeist. So funktioniert es auch dann, wenn das Server-Repo selbst haengt.
#
# AKTIONEN (erstes Argument):
#   bericht     (Standard) nur lesen: Platte, Docker-Belegung, Deploy-Log, Repo-Stand, Container, Health.
#   aufraeumen  docker system prune -af (OHNE --volumes), Builder-Cache, apt-get clean, alte Journale,
#               git gc im Server-Repo. Fasst nie Volumes, Spielstaende oder laufende Container an.
#   neu-bauen   Server-Repo per --ff-only auf origin/main ziehen und oly-app-Image aus GHCR ziehen und starten (lokaler Build nur mit OLY_DEPLOY_LOKAL_BAUEN=1)
#               (wie auto-deploy.sh). Bricht ab, wenn das Repo lokale Aenderungen oder Commits hat.
#   alles       aufraeumen, dann neu-bauen, dann bericht.
#
# NIE: Volumes loeschen, an der SQLite / oly-data drehen, `git reset --hard`, Force-Push, Dateien in
# /root/oly-save-sicherungen anfassen. Lokale Aenderungen im Server-Repo werden nur GEMELDET.
set -uo pipefail

AKTION="${1:-bericht}"
REPO_DIR="${OLY_REPO_DIR:-/root/Olympiade-der-Welten}"
VOLUME="/mnt/HC_Volume_106761772"
COMPOSE_FILE="deploy/hetzner/docker-compose.yml"
ENV_FILE="deploy/hetzner/.env"

kopf() { echo; echo "===== $* ====="; }

bericht() {
  kopf "Zeit"; date -u +%Y-%m-%dT%H:%M:%SZ
  kopf "Platten"; df -h / "$VOLUME" 2>/dev/null
  kopf "Groesste Verbraucher"
  du -sh /var/lib/docker /var/lib/containerd "$VOLUME"/* /root/oly-save-sicherungen /var/log 2>/dev/null | sort -h | tail -12
  kopf "docker system df"; docker system df 2>&1 | head -20
  kopf "Container"; docker ps --format '{{.Names}}  {{.Status}}  {{.Image}}' 2>&1
  kopf "Deploy-Log (letzte 60 Zeilen)"; tail -60 /var/log/oly-deploy.log 2>/dev/null || echo "(kein Log)"
  kopf "Deploy-Stand"
  echo "zuletzt gebaut: $(cat /var/lib/oly-deploy/oly-app-gebaut 2>/dev/null || echo '(noch keine Datei)')"
  echo "Fehlversuch:    $(cat /var/lib/oly-deploy/oly-app-fehlversuch 2>/dev/null || echo '-')"
  if cd "$REPO_DIR" 2>/dev/null; then
    git fetch origin main --quiet 2>&1 | tail -3
    echo "HEAD:        $(git log --oneline -1 2>/dev/null)"
    echo "origin/main: $(git log --oneline -1 origin/main 2>/dev/null)"
    echo "HEAD hinter main um: $(git rev-list --count HEAD..origin/main 2>/dev/null) Commits"
    echo "Lokale Commits (nicht auf main): $(git rev-list --count origin/main..HEAD 2>/dev/null)"
    echo "Lokale Aenderungen:"; git status --short 2>/dev/null | head -20
  else
    echo "Repo $REPO_DIR nicht gefunden"
  fi
  kopf "Crontab"; crontab -l 2>/dev/null | grep -v '^#' | grep -v '^$' || echo "(leer)"
  kopf "Health"; curl -s -m 10 "${OLY_HEALTH_URL:-https://olympiade.duckdns.org/api/health}" 2>/dev/null | head -c 400 || echo "(nicht erreichbar)"; echo
}

aufraeumen() {
  kopf "Aufraeumen: vorher"; df -h / "$VOLUME" 2>/dev/null
  kopf "docker system prune -af (keine Volumes)"; docker system prune -af 2>&1 | tail -5
  kopf "docker builder prune -af"; docker builder prune -af 2>&1 | tail -3
  kopf "apt-get clean / journalctl --vacuum-time=14d"
  apt-get clean 2>&1 | tail -2 || true
  journalctl --vacuum-time=14d 2>&1 | tail -2 || true
  if cd "$REPO_DIR" 2>/dev/null; then
    kopf "git gc im Server-Repo"; git gc --prune=now --quiet 2>&1 | tail -3 || true
  fi
  kopf "Aufraeumen: nachher"; df -h / "$VOLUME" 2>/dev/null
}

neu_bauen() {
  cd "$REPO_DIR" || { echo "Repo $REPO_DIR fehlt"; return 1; }
  kopf "Repo-Stand pruefen"
  git fetch origin main --quiet
  if [ -n "$(git status --porcelain --untracked-files=no)" ]; then
    echo "ABBRUCH: lokale Aenderungen im Server-Repo -- erst ansehen (Aktion 'bericht'):"
    git status --short | head -20
    return 1
  fi
  if [ "$(git rev-list --count origin/main..HEAD)" != "0" ]; then
    echo "ABBRUCH: lokale Commits, die nicht auf main sind -- erst ansehen:"
    git log --oneline origin/main..HEAD | head -10
    return 1
  fi
  git merge --ff-only origin/main || { echo "ABBRUCH: --ff-only nicht moeglich"; return 1; }
  echo "Stand: $(git log --oneline -1)"
  export NEXT_PUBLIC_OLY_BUILD_SHA="$(git rev-parse HEAD)"
  export NEXT_PUBLIC_OLY_BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  # Seit 29.11. baut der Server nicht mehr selbst (3,7 GB RAM): das Image kommt aus GHCR
  # (.github/workflows/oly-image.yml). Lokal gebaut wird nur mit OLY_DEPLOY_LOKAL_BAUEN=1 in der .env.
  IMAGE_REPO="ghcr.io/sirhurtalot88/olympiade-der-welten/oly-app"
  LOKAL_BAUEN="${OLY_DEPLOY_LOKAL_BAUEN:-$(grep -E '^OLY_DEPLOY_LOKAL_BAUEN=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"'" || true)}"
  if [ "$LOKAL_BAUEN" = "1" ]; then
    kopf "oly-app lokal bauen und starten (OLY_DEPLOY_LOKAL_BAUEN=1)"
    if docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" build --pull oly-app 2>&1 | tail -40 \
       && docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d oly-app 2>&1 | tail -5; then
      ERFOLG=1
    else
      ERFOLG=0
    fi
  else
    TAG="sha-$(git rev-parse HEAD)"
    kopf "oly-app: Image $TAG aus GHCR ziehen und starten"
    if OLY_IMAGE_TAG="$TAG" docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" pull oly-app 2>&1 | tail -10 \
       && OLY_IMAGE_TAG="$TAG" docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d oly-app 2>&1 | tail -5; then
      docker tag "$IMAGE_REPO:$TAG" "$IMAGE_REPO:main" || true
      ERFOLG=1
    else
      ERFOLG=0
    fi
  fi
  if [ "$ERFOLG" = "1" ]; then
    mkdir -p /var/lib/oly-deploy
    git rev-parse HEAD > /var/lib/oly-deploy/oly-app-gebaut
    rm -f /var/lib/oly-deploy/oly-app-fehlversuch
    echo "oly-app: neu gestartet auf $(git rev-parse --short HEAD)"
  else
    echo "FEHLER: Image-Bezug oder Start fehlgeschlagen (Ausgabe oben; liegt das Image fuer diesen Commit schon in GHCR?)."
    return 1
  fi
  docker image prune -f >/dev/null 2>&1 || true
  docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" up -d caddy 2>&1 | tail -2 || true
  sleep 20
  kopf "Health nach dem Neubau"; curl -s -m 15 "${OLY_HEALTH_URL:-https://olympiade.duckdns.org/api/health}" | head -c 400; echo
}

case "$AKTION" in
  bericht) bericht ;;
  aufraeumen) aufraeumen ;;
  neu-bauen) neu_bauen ;;
  alles) aufraeumen; neu_bauen; bericht ;;
  *) echo "Unbekannte Aktion '$AKTION' (bericht | aufraeumen | neu-bauen | alles)"; exit 2 ;;
esac
