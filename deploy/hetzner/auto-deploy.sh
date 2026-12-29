#!/usr/bin/env bash
# Oly Auto-Deploy
# Prueft, ob auf dem GitHub-Branch (Standard: main) neue Commits liegen, und
# zieht (seit 29.11. aus GHCR, nicht mehr lokal gebaut) und startet Oly nur dann neu. Als Cron alle paar Minuten laufen lassen:
#   */5 * * * * /root/Olympiade-der-Welten/deploy/hetzner/auto-deploy.sh >> /var/log/oly-deploy.log 2>&1
#
# Nutzt den bereits gespeicherten Git-Zugang (credential.helper store) — es
# muessen KEINE Passwoerter/Token in dieser Datei oder bei GitHub liegen.
set -euo pipefail

BRANCH="${OLY_DEPLOY_BRANCH:-main}"

# Repo-Wurzel = zwei Ebenen ueber diesem Skript (deploy/hetzner/..)
REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_DIR"

COMPOSE_FILE="deploy/hetzner/docker-compose.yml"
ENV_FILE="deploy/hetzner/.env"

log() { echo "[$(date '+%Y-%m-%d %H:%M:%S')] $*"; }

# 1) Neuen Stand von GitHub holen (nur Infos, noch nichts anwenden)
git fetch origin "$BRANCH" --quiet

LOCAL="$(git rev-parse HEAD)"
REMOTE="$(git rev-parse "origin/${BRANCH}")"

# ZULETZT ERFOLGREICH GEBAUTER STAND (29.11., Fund Saisonwechsel-E2E/Mockup-404): Bis hierher entschied
# allein "HEAD = origin/main", ob es etwas zu tun gibt. Schlug der oly-app-Build fehl, stand HEAD aber
# schon auf dem neuen Stand (der Merge kommt VOR dem Build) -- jeder spaetere Lauf sah "nichts Neues"
# und versuchte es NIE wieder. So lief der Server vom 23.11. abends an tagelang auf altem Code, waehrend
# main 30+ PRs weiter war, ohne dass es auffiel. Jetzt zaehlt der zuletzt ERFOLGREICH gebaute Stand
# (Datei unten); ein gescheiterter Build wird hoechstens einmal je Stunde wiederholt (kein Dauer-Build
# alle fuenf Minuten, der die Platte weiter fuellt).
STAND_DATEI="${OLY_DEPLOY_STAND_DATEI:-/var/lib/oly-deploy/oly-app-gebaut}"
FEHL_DATEI="${OLY_DEPLOY_FEHL_DATEI:-/var/lib/oly-deploy/oly-app-fehlversuch}"
mkdir -p "$(dirname "$STAND_DATEI")" 2>/dev/null || true
GEBAUT="$(cat "$STAND_DATEI" 2>/dev/null || true)"
# Erster Lauf mit dieser Logik: ohne Datei gilt der heutige HEAD als gebaut (Verhalten wie vorher).
if [ -z "$GEBAUT" ]; then GEBAUT="$LOCAL"; echo "$GEBAUT" > "$STAND_DATEI" 2>/dev/null || true; fi

# LEC (07.12.2026): eigener Stand = der letzte Commit, der apps/LEC/ beruehrt. Das Image dazu baut GitHub Actions
# (.github/workflows/lec-image.yml, Tag sha-<dieser Commit>); hier wird es nur gezogen. Unabhaengig vom Oly-Stand, damit
# ein LEC-Deploy, der noch auf sein Image wartet, beim naechsten Cron-Lauf weiterlaeuft, auch wenn Oly laengst fertig ist.
LEC_IMAGE_REPO="ghcr.io/sirhurtalot88/olympiade-der-welten/lec-app"
LEC_STAND_DATEI="${OLY_DEPLOY_LEC_STAND_DATEI:-/var/lib/oly-deploy/lec-app-gebaut}"
LEC_WARTE_DATEI="${OLY_DEPLOY_LEC_WARTE_DATEI:-/var/lib/oly-deploy/lec-app-warte}"
LEC_FEHL_DATEI="${OLY_DEPLOY_LEC_FEHL_DATEI:-/var/lib/oly-deploy/lec-app-fehlversuch}"
# --first-parent (29.12., Paket 32): ohne es ueberspringt `git log -- <pfade>` einen Merge-Commit, dessen Baum dem
# PR-Branch gleicht, und liefert den Branch-Commit -- fuer den baut GitHub nie ein Image (Tags gibt es nur fuer main).
# Der Server wartete dann vergeblich. Gilt fuer LEC_SOLL und OLY_SOLL.
LEC_SOLL="$(git log -1 --first-parent --format=%H "$REMOTE" -- apps/LEC 2>/dev/null || true)"
# OLY-SOLL (28.12.2026, Chris: „LEC ist separat“): reine LEC-Commits loesen oly-image.yml nicht mehr aus und haben
# deshalb kein oly-app-Image. oly-app zieht das Image des letzten Commits, der NICHT nur LEC beruehrt.
OLY_SOLL="$(git log -1 --first-parent --format=%H "$REMOTE" -- . ':(exclude)apps/LEC' ':(exclude)docs/enterich-cards' 2>/dev/null || true)"
[ -n "$OLY_SOLL" ] || OLY_SOLL="$REMOTE"
LEC_IST="$(cat "$LEC_STAND_DATEI" 2>/dev/null || true)"
# Erster Lauf ohne Datei: der heutige Stand gilt als gebaut (kein erzwungener Neubau).
if [ -z "$LEC_IST" ] && [ -n "$LEC_SOLL" ]; then LEC_IST="$LEC_SOLL"; echo "$LEC_IST" > "$LEC_STAND_DATEI" 2>/dev/null || true; fi
lec_gedrosselt() {
  # Derselbe LEC-Stand ist vor weniger als einer Stunde gescheitert: nicht alle fuenf Minuten neu versuchen.
  local sha zeit
  [ -f "$LEC_FEHL_DATEI" ] || return 1
  read -r sha zeit < "$LEC_FEHL_DATEI" || return 1
  [ "${sha:-}" = "$LEC_SOLL" ] && [ $(( $(date +%s) - ${zeit:-0} )) -lt 3600 ]
}
lec_offen() { [ -n "$LEC_SOLL" ] && [ "$LEC_IST" != "$LEC_SOLL" ] && ! lec_gedrosselt; }

if [ "$LOCAL" = "$REMOTE" ] && [ "$GEBAUT" = "$REMOTE" ] && ! lec_offen; then
  # Nichts Neues — still beenden (kein Log-Spam)
  exit 0
fi

if [ "$GEBAUT" != "$REMOTE" ] && [ -f "$FEHL_DATEI" ]; then
  read -r FEHL_SHA FEHL_ZEIT < "$FEHL_DATEI" || true
  if [ "${FEHL_SHA:-}" = "$REMOTE" ] && [ $(( $(date +%s) - ${FEHL_ZEIT:-0} )) -lt 3600 ]; then
    # Derselbe Stand ist vor weniger als einer Stunde gescheitert -- spaeter erneut versuchen. Ein wartender
    # LEC-Deploy laeuft trotzdem weiter (28.12.2026: die Olympiade haelt LEC nicht auf), oly-app bleibt dann aussen vor.
    if ! lec_offen; then exit 0; fi
    OLY_GESPERRT=1
  fi
fi

log "Neue Aenderungen auf '${BRANCH}' gefunden (HEAD ${LOCAL:0:7}, zuletzt gebaut ${GEBAUT:0:7} -> ${REMOTE:0:7}). Deploye ..."

# 2) Sauber auf den neuen Stand ziehen (nur Vorwaerts-Merge, keine Konflikte)
git merge --ff-only "origin/${BRANCH}"

# Build-Stempel fuer die Sidebar-Version-Badge (lib/app-version.ts). Wird von
# docker-compose.yml als build-arg an den Dockerfile-builder-Stage
# durchgereicht und dort vor `npm run build` als NEXT_PUBLIC_*-ENV gesetzt,
# damit Next.js die Werte ins Client-Bundle inlined.
export NEXT_PUBLIC_OLY_BUILD_SHA="$(git rev-parse HEAD)"
export NEXT_PUBLIC_OLY_BUILD_DATE="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
log "Build-Stempel: ${NEXT_PUBLIC_OLY_BUILD_SHA:0:7} @ ${NEXT_PUBLIC_OLY_BUILD_DATE}"

# 3) oly-app und lec-app UNABHAENGIG bauen & starten (16.11., Chris-Fund).
#
# VORHER: ein einziges "docker compose up -d --build" fuer BEIDE Dienste. Schlug lec-apps Build
# fehl (konkreter Anlass: Debian-APT-GPG-Fehler im gecachten Basis-Image, s. unten), brach der
# GESAMTE Befehl ab, BEVOR irgendein Container ersetzt wurde -- auch oly-app blieb dann auf dem
# alten Image stehen, obwohl der Git-Pull in Schritt 2 laengst erfolgreich war. Der alte Kommentar
# im Compose-File ("ein LEC-Build-Fehler betrifft den bereits laufenden oly-app-Container nicht")
# stimmte nur fuer den schon LAUFENDEN Container, nicht fuers NEUBAUEN -- das Gegenteil von dem,
# was er suggerierte. Dadurch stand der Server real von 14.11. 09:13 bis 16.11. komplett still,
# ohne dass irgendein Fehler das je offensichtlich gemacht haette (derselbe "schlaegt lautlos fehl"-
# Charakter wie die Spiegel-Ausfaelle oben).
#
# JETZT: separate Build+Start-Befehle je Dienst, genau wie die CI-Weiche
# (scripts/ci-nur-kartenschmiede.sh/ci-beruehrt.sh) zwischen Oly und den Nebenprojekten
# unterscheidet -- nur Dateien unter apps/LEC/ bzw. docs/enterich-cards/ zaehlen als
# LEC-relevant, alles andere als Oly-relevant. Ein fehlgeschlagener lec-app-Build (oder
# umgekehrt) wird nur noch als WARNUNG geloggt, wirft den Deploy aber NICHT um (derselbe
# "Fehler hier darf den Deploy nicht umwerfen"-Stil wie bei 'docker image prune' und dem
# Cron-Install unten). Zusaetzlicher Nebeneffekt: wird nur ein Dienst beruehrt, baut auch nur
# der neu -- kein verschwendeter LEC-Build bei einer reinen Oly-Aenderung und umgekehrt.
#
# '--pull' bei JEDEM Build: behebt den akuten Fund vom 16.11. an der Wurzel. Der GPG-Fehler
# ("At least one invalid signature was encountered") kam nicht von einem toten Debian-Spiegel,
# sondern vom lokal gecachten 'node:22-bookworm-slim'-Basis-Image, dessen eingebauter
# debian-archive-keyring inzwischen zu alt fuer Debians aktuelle Signierschluessel war -- Docker
# zieht ein FROM-Image nie von selbst neu, auch wenn es laengst veraltet ist. '--pull' erzwingt
# bei jedem Build einen frischen Zug der Basis-Images, bevor gebaut wird.
# Gegen den zuletzt GEBAUTEN Stand vergleichen (nicht gegen HEAD): sonst fiele ein frueher gescheiterter
# Oly-Build beim Wiederholungsversuch aus dem Diff. Kennt Git den gebauten Stand nicht, alles bauen.
if git cat-file -e "${GEBAUT}^{commit}" 2>/dev/null; then
  DATEIEN="$(git diff --name-only "$GEBAUT" "$REMOTE")"
else
  DATEIEN="(unbekannter Stand, alles bauen)"
fi
LEC_MUSTER='^(apps/LEC/|docs/enterich-cards/)'
OLY_BERUEHRT=0
# Leerer Diff (Oly-Stand schon gebaut, der Lauf kommt nur wegen eines wartenden LEC-Deploys): Oly nicht anfassen.
if [ -n "$DATEIEN" ] && grep -q -v -E "$LEC_MUSTER" <<<"$DATEIEN"; then OLY_BERUEHRT=1; fi

compose() { docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" "$@"; }

# Image-Bezug (29.11.): der Server baut oly-app NICHT mehr selbst (3,7 GB RAM, `next build` scheiterte seit
# 23.11. mit ERR_WORKER_OUT_OF_MEMORY). GitHub Actions baut bei jedem Push auf main das Image und schiebt es
# nach GHCR (.github/workflows/oly-image.yml, Tag sha-<voller commit>); hier wird nur gezogen.
# Rueckfall: OLY_DEPLOY_LOKAL_BAUEN=1 in deploy/hetzner/.env baut wieder lokal (altes Verhalten).
IMAGE_REPO="ghcr.io/sirhurtalot88/olympiade-der-welten/oly-app"
WARTE_DATEI="${OLY_DEPLOY_WARTE_DATEI:-/var/lib/oly-deploy/oly-app-warte}"
WARTE_MAX_SEKUNDEN=1200
LOKAL_BAUEN="${OLY_DEPLOY_LOKAL_BAUEN:-$(grep -E '^OLY_DEPLOY_LOKAL_BAUEN=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"'" || true)}"

# Rueckgabe: 0 = fertig, 2 = Image noch nicht in GHCR (spaeter erneut versuchen), 1 = Fehler.
# Erstes Argument: der Commit, dessen Image gezogen wird (Standard: der neueste main-Stand).
oly_app_aus_ghcr() {
  local tag="sha-${1:-$OLY_SOLL}"
  # Hoechstens ~4 Minuten je Cron-Lauf (der Cron laeuft alle 5 Minuten, Laeufe sollen nicht ueberlappen).
  if ! OLY_IMAGE_TAG="$tag" timeout 240 docker compose -f "$COMPOSE_FILE" --env-file "$ENV_FILE" pull oly-app; then
    return 2
  fi
  OLY_IMAGE_TAG="$tag" compose up -d oly-app || return 1
  # Standard-Tag `main` lokal auf den laufenden Stand zeigen lassen: ein spaeteres `compose up -d` von Hand
  # (ohne OLY_IMAGE_TAG) ersetzt den Container dann nicht durch ein anderes Image.
  docker tag "${IMAGE_REPO}:${tag}" "${IMAGE_REPO}:main" || true
  # Alte sha-Images wegraeumen (nur Images, nie Volumes; ein laufender Container haelt seines fest).
  docker images --format '{{.Repository}}:{{.Tag}}' "$IMAGE_REPO" | grep ':sha-' | grep -v ":${tag}\$" \
    | xargs -r docker rmi >/dev/null 2>&1 || true
  return 0
}

# RUECKGRIFF AUF DEN NEUESTEN FERTIGEN ZWISCHENSTAND (13.12., PM-Fund): Bis hierher wartete der Server nur auf
# das Image des allerneuesten main-Commits. oly-image.yml baut einen Lauf zu Ende und ersetzt wartende Laeufe
# durch den neuesten Push; ein Build dauert rund 12 Minuten. Kommen Merges schneller als das, ist das Image fuer
# den gerade neuesten Commit nie fertig, wenn der Cron schaut -- am 12./13.12. stand der Server so ueber vier
# Stunden auf altem Code, obwohl dazwischen mehrere Images fertig in GHCR lagen. Jetzt: fehlt das neueste Image,
# wird das neueste FERTIGE Image eines Commits zwischen dem gebauten Stand und main gezogen (nur vorwaerts,
# nie zurueck), und der Server wartet danach weiter auf den neuesten Stand.
neuester_fertiger_zwischenstand() {
  git cat-file -e "${GEBAUT}^{commit}" 2>/dev/null || return 1
  local sha
  for sha in $(git rev-list --first-parent --max-count=12 "${GEBAUT}..${OLY_SOLL}" -- . ':(exclude)apps/LEC' ':(exclude)docs/enterich-cards' 2>/dev/null); do
    [ "$sha" = "$OLY_SOLL" ] && continue
    if timeout 20 docker manifest inspect "${IMAGE_REPO}:sha-${sha}" >/dev/null 2>&1; then
      echo "$sha"
      return 0
    fi
  done
  return 1
}

OLY_ERGEBNIS=1
if [ "${OLY_GESPERRT:-0}" = "1" ]; then
  log "oly-app: Stand ${REMOTE:0:7} ist vor weniger als einer Stunde gescheitert -- nur lec-app wird ausgerollt."
elif [ "$OLY_BERUEHRT" = "1" ]; then
  if [ "$LOKAL_BAUEN" = "1" ]; then
    log "Oly-relevante Aenderungen -- baue und starte oly-app lokal neu (OLY_DEPLOY_LOKAL_BAUEN=1) ..."
    if compose build --pull oly-app && compose up -d oly-app; then OLY_ERGEBNIS=0; else OLY_ERGEBNIS=1; fi
  else
    log "Oly-relevante Aenderungen -- ziehe Image sha-${OLY_SOLL:0:7} aus GHCR und starte oly-app neu ..."
    if oly_app_aus_ghcr; then OLY_ERGEBNIS=0; else OLY_ERGEBNIS=$?; fi
  fi
  if [ "$OLY_ERGEBNIS" = "0" ]; then
    log "oly-app: Deploy fertig."
    echo "$REMOTE" > "$STAND_DATEI" 2>/dev/null || log "WARNUNG: Stand-Datei $STAND_DATEI nicht schreibbar."
    rm -f "$FEHL_DATEI" "$WARTE_DATEI" 2>/dev/null || true
  elif [ "$OLY_ERGEBNIS" = "2" ]; then
    # Image noch nicht da (CI baut noch): kein Fehlversuch, der naechste Cron-Lauf probiert es wieder.
    # Bis dahin den neuesten fertigen Zwischenstand ausrollen (Rueckgriff, s. neuester_fertiger_zwischenstand).
    ZWISCHEN="$(neuester_fertiger_zwischenstand || true)"
    if [ -n "$ZWISCHEN" ]; then
      log "Image sha-${OLY_SOLL:0:7} noch nicht in GHCR -- rolle den neuesten fertigen Zwischenstand sha-${ZWISCHEN:0:7} aus ..."
      if oly_app_aus_ghcr "$ZWISCHEN"; then
        log "oly-app: Zwischenstand ${ZWISCHEN:0:7} laeuft; ${OLY_SOLL:0:7} folgt, sobald sein Image fertig ist."
        echo "$ZWISCHEN" > "$STAND_DATEI" 2>/dev/null || log "WARNUNG: Stand-Datei $STAND_DATEI nicht schreibbar."
        GEBAUT="$ZWISCHEN"
      else
        log "WARNUNG: Zwischenstand ${ZWISCHEN:0:7} liess sich nicht ausrollen -- es bleibt beim laufenden Stand."
      fi
    fi
    WARTE_SHA=""; WARTE_SEIT=0
    if [ -f "$WARTE_DATEI" ]; then read -r WARTE_SHA WARTE_SEIT < "$WARTE_DATEI" || true; fi
    if [ "${WARTE_SHA:-}" != "$OLY_SOLL" ]; then WARTE_SEIT="$(date +%s)"; echo "$OLY_SOLL $WARTE_SEIT" > "$WARTE_DATEI" 2>/dev/null || true; fi
    if [ $(( $(date +%s) - ${WARTE_SEIT:-0} )) -lt "$WARTE_MAX_SEKUNDEN" ]; then
      log "Image sha-${OLY_SOLL:0:7} noch nicht in GHCR (CI baut?) -- naechster Cron-Lauf versucht es erneut."
    else
      log "FEHLER: Image sha-${OLY_SOLL:0:7} nach 20 Minuten nicht in GHCR -- Workflow 'oly-app-Image' pruefen; naechster Versuch in einer Stunde."
      echo "$REMOTE $(date +%s)" > "$FEHL_DATEI" 2>/dev/null || true
      rm -f "$WARTE_DATEI" 2>/dev/null || true
    fi
  else
    log "FEHLER: oly-app-Deploy fehlgeschlagen (Stand ${REMOTE:0:7}) -- naechster Versuch in einer Stunde."
    log "        Platte: $(df -h / | tail -1 | awk '{print $4" frei von "$2}') · Volume: $(df -h /mnt/HC_Volume_106761772 2>/dev/null | tail -1 | awk '{print $4" frei von "$2}')"
    echo "$REMOTE $(date +%s)" > "$FEHL_DATEI" 2>/dev/null || true
  fi
else
  log "Keine Oly-relevanten Aenderungen -- oly-app wird nicht neu gebaut."
  echo "$REMOTE" > "$STAND_DATEI" 2>/dev/null || true
fi

# lec-app (07.12.2026): Image aus GHCR statt Server-Build. Vorher baute der Server LEC bei jedem LEC-Merge selbst
# (`npm ci` + `next build`, gut 3,5 Minuten Volllast) -- LEC und Olympiade waren in der Zeit spuerbar langsam.
# Rueckfall: OLY_DEPLOY_LEC_LOKAL_BAUEN=1 in deploy/hetzner/.env baut wieder lokal. Liefert GHCR das Image nicht
# (Paket privat und kein Login: "denied", oder nach 20 Minuten immer noch nicht gebaut), baut der Server einmal selbst.
LEC_LOKAL_BAUEN="${OLY_DEPLOY_LEC_LOKAL_BAUEN:-$(grep -E '^OLY_DEPLOY_LEC_LOKAL_BAUEN=' "$ENV_FILE" 2>/dev/null | tail -1 | cut -d= -f2- | tr -d "\"'" || true)}"

lec_app_lokal_bauen() {
  # Version fuer die Anzeige in LEC (Chris, 02.12.): Kurz-Commit und Bauzeit gehen als Build-Argument ins Image.
  export LEC_COMMIT="${LEC_SOLL:0:7}" LEC_BUILT_AT="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
  compose build --pull lec-app && compose up -d lec-app
}

# Rueckgabe: 0 = fertig, 2 = Image noch nicht in GHCR (spaeter erneut), 3 = kein Zugriff auf das Paket, 1 = Fehler.
lec_app_gesund() {
  # Bis zu 90 s auf /api/health im Container warten (curl steckt im Image, s. apps/LEC/Dockerfile).
  local i
  for i in $(seq 1 30); do
    if compose exec -T lec-app curl -fsS http://127.0.0.1:3000/api/health >/dev/null 2>&1; then return 0; fi
    sleep 3
  done
  return 1
}

# RUECKGRIFF FUER LEC (28.12.2026): kommen LEC-Merges schneller als ein Image-Bau (3 bis 6 Minuten), ist das Image des
# neuesten LEC-Commits beim Cron-Lauf oft noch nicht fertig, und der Server wartete Merge um Merge auf altem Stand
# (gemessen 28.12.: drei Merges in 10 Minuten, LEC blieb 15+ Minuten alt). Wie bei oly-app: fehlt das neueste Image,
# wird das neueste FERTIGE eines LEC-Commits zwischen laufendem Stand und Soll gezogen (nur vorwaerts).
lec_neuester_fertiger_zwischenstand() {
  [ -n "$LEC_IST" ] && git cat-file -e "${LEC_IST}^{commit}" 2>/dev/null || return 1
  local sha
  for sha in $(git rev-list --max-count=12 "${LEC_IST}..${LEC_SOLL}" -- apps/LEC 2>/dev/null); do
    [ "$sha" = "$LEC_SOLL" ] && continue
    if timeout 20 docker manifest inspect "${LEC_IMAGE_REPO}:sha-${sha}" >/dev/null 2>&1; then
      echo "$sha"
      return 0
    fi
  done
  return 1
}

lec_app_aus_ghcr() {
  local tag="sha-${1:-$LEC_SOLL}" ausgabe
  if ! ausgabe="$(timeout 240 docker pull "${LEC_IMAGE_REPO}:${tag}" 2>&1)"; then
    if grep -q -i -E 'denied|unauthorized' <<<"$ausgabe"; then return 3; fi
    return 2
  fi
  # WAECHTER (28.12.2026, Chris: schneller pruefen, aber Stabilitaet halten): das bisher laufende Image merken. Startet
  # das neue nicht sauber (/api/health nach 90 s nicht ok), geht lec-app sofort auf das alte zurueck; der Stand gilt als
  # gescheitert (naechster Versuch in einer Stunde) und die alten sha-Tags bleiben liegen.
  local vorher
  vorher="$(docker image inspect -f '{{.Id}}' "${LEC_IMAGE_REPO}:main" 2>/dev/null || true)"
  # Compose kennt nur das Tag `main`: darauf zeigen lassen und den Container mit genau diesem Image neu erzeugen.
  docker tag "${LEC_IMAGE_REPO}:${tag}" "${LEC_IMAGE_REPO}:main" || return 1
  compose up -d --no-build --force-recreate lec-app || return 1
  if ! lec_app_gesund; then
    if [ -n "$vorher" ]; then
      log "WAECHTER: lec-app ${tag} meldet sich nach 90 s nicht gesund -- zurueck auf das vorige Image."
      docker tag "$vorher" "${LEC_IMAGE_REPO}:main" && compose up -d --no-build --force-recreate lec-app || true
    else
      log "WAECHTER: lec-app ${tag} meldet sich nach 90 s nicht gesund, kein voriges Image zum Zurueckgehen."
    fi
    return 1
  fi
  docker images --format '{{.Repository}}:{{.Tag}}' "$LEC_IMAGE_REPO" | grep ':sha-' | grep -v ":${tag}\$" \
    | xargs -r docker rmi >/dev/null 2>&1 || true
  return 0
}

if [ -z "$LEC_SOLL" ] || [ "$LEC_IST" = "$LEC_SOLL" ]; then
  log "Keine LEC-relevanten Aenderungen -- lec-app bleibt."
elif lec_gedrosselt; then
  log "lec-app: Stand ${LEC_SOLL:0:7} ist vor weniger als einer Stunde gescheitert -- spaeter erneut."
else
  LEC_ERGEBNIS=1
  if [ "$LEC_LOKAL_BAUEN" = "1" ]; then
    log "LEC-relevante Aenderungen -- baue lec-app lokal (OLY_DEPLOY_LEC_LOKAL_BAUEN=1) ..."
    if lec_app_lokal_bauen; then LEC_ERGEBNIS=0; fi
  else
    log "LEC-relevante Aenderungen -- ziehe lec-app-Image sha-${LEC_SOLL:0:7} aus GHCR ..."
    if lec_app_aus_ghcr; then LEC_ERGEBNIS=0; else LEC_ERGEBNIS=$?; fi
    if [ "$LEC_ERGEBNIS" = "3" ]; then
      log "lec-app: kein Zugriff auf ${LEC_IMAGE_REPO} (Paket privat?) -- baue diesmal lokal. Abhilfe: Paket auf GitHub auf public stellen."
      if lec_app_lokal_bauen; then LEC_ERGEBNIS=0; else LEC_ERGEBNIS=1; fi
    elif [ "$LEC_ERGEBNIS" = "2" ]; then
      LEC_WARTE_SHA=""; LEC_WARTE_SEIT=0
      if [ -f "$LEC_WARTE_DATEI" ]; then read -r LEC_WARTE_SHA LEC_WARTE_SEIT < "$LEC_WARTE_DATEI" || true; fi
      if [ "${LEC_WARTE_SHA:-}" != "$LEC_SOLL" ]; then LEC_WARTE_SEIT="$(date +%s)"; echo "$LEC_SOLL $LEC_WARTE_SEIT" > "$LEC_WARTE_DATEI" 2>/dev/null || true; fi
      LEC_ZWISCHEN="$(lec_neuester_fertiger_zwischenstand || true)"
      if [ -n "$LEC_ZWISCHEN" ]; then
        log "lec-app: Image sha-${LEC_SOLL:0:7} noch nicht in GHCR -- rolle den neuesten fertigen Zwischenstand sha-${LEC_ZWISCHEN:0:7} aus ..."
        if lec_app_aus_ghcr "$LEC_ZWISCHEN"; then
          log "lec-app: Zwischenstand ${LEC_ZWISCHEN:0:7} laeuft; ${LEC_SOLL:0:7} folgt, sobald sein Image fertig ist."
          echo "$LEC_ZWISCHEN" > "$LEC_STAND_DATEI" 2>/dev/null || true
        else
          log "WARNUNG: lec-app-Zwischenstand ${LEC_ZWISCHEN:0:7} liess sich nicht ausrollen -- es bleibt beim laufenden Stand."
        fi
      fi
      if [ $(( $(date +%s) - ${LEC_WARTE_SEIT:-0} )) -lt "$WARTE_MAX_SEKUNDEN" ]; then
        log "lec-app: Image sha-${LEC_SOLL:0:7} noch nicht in GHCR (Workflow 'lec-app-Image' baut?) -- naechster Cron-Lauf versucht es erneut."
      else
        log "lec-app: Image sha-${LEC_SOLL:0:7} nach 20 Minuten nicht in GHCR -- baue diesmal lokal."
        if lec_app_lokal_bauen; then LEC_ERGEBNIS=0; else LEC_ERGEBNIS=1; fi
      fi
    fi
  fi
  if [ "$LEC_ERGEBNIS" = "0" ]; then
    log "lec-app: Deploy fertig (Stand ${LEC_SOLL:0:7})."
    echo "$LEC_SOLL" > "$LEC_STAND_DATEI" 2>/dev/null || true
    rm -f "$LEC_WARTE_DATEI" "$LEC_FEHL_DATEI" 2>/dev/null || true
  elif [ "$LEC_ERGEBNIS" != "2" ]; then
    log "WARNUNG: lec-app-Deploy fehlgeschlagen (Stand ${LEC_SOLL:0:7}) -- naechster Versuch in einer Stunde; oly-app bleibt davon unberuehrt."
    echo "$LEC_SOLL $(date +%s)" > "$LEC_FEHL_DATEI" 2>/dev/null || true
    rm -f "$LEC_WARTE_DATEI" 2>/dev/null || true
  fi
fi

# caddy baut nie (festes 'caddy:2'-Image) -- nur sicherstellen, dass es laeuft bzw. eine
# geaenderte Caddyfile/Env uebernimmt. Guenstig genug, um das jeden Lauf zu tun.
compose up -d caddy

# Geaenderte Caddyfile wirklich laden: `up -d` allein tut dafuer NICHTS (die Compose-Konfiguration
# ist unveraendert, der Container wird nicht neu erzeugt), und die Datei ist als EINZELDATEI
# gemountet -- `git pull` ersetzt sie durch eine neue Inode, der Container sieht weiter die alte.
# Ein Neustart des Containers bindet den Pfad neu (Ausfall ~1-2 s, Zertifikate liegen im Volume
# caddy-data).
#
# Bewusst KEIN Blick in den Git-Diff (DATEIEN): bash liest dieses Skript waehrend des Laufs aus der
# alten Datei weiter, die `git merge --ff-only` oben ersetzt hat -- ein Block, der erst durch diesen
# Merge ins Skript kommt, liefe im selben Lauf nicht, und beim naechsten Deploy waere die Caddyfile
# nicht mehr im Diff. Stattdessen: Datei IM Container gegen die auf der Platte vergleichen. Das
# heilt sich beim naechsten Lauf von selbst (auch nach einem abgebrochenen Deploy).
if ! compose exec -T caddy cat /etc/caddy/Caddyfile 2>/dev/null | cmp -s - deploy/hetzner/Caddyfile; then
  log "Caddyfile im Container weicht von der Platte ab -- starte caddy neu ..."
  compose restart caddy || log "WARNUNG: caddy-Neustart fehlgeschlagen -- Caddyfile ggf. von Hand laden."
fi

# 3b) Alte, ungenutzte Images wegraeumen (E1, Fund F10: kein Deploy-Skript tat das bisher).
#
# Jeder erfolgreiche Build oben hinterlaesst das VORHERIGE Image als "dangling" (ohne Tag,
# niemand zeigt mehr drauf), weil `compose up -d` den Container ersetzt, das alte Image aber
# nicht loescht. Seit Chromium im Image steckt (E1), kostet jedes dieser Images mehrere
# hundert MB zusaetzlich (Plan Abschnitt 4.2, ~0,6-0,75 GB) -- das summiert sich ueber viele
# Deploys zur alten "no space left on device"-Falle (CLAUDE.md, 01.09.), nur eine Ebene
# hoeher (Images statt Git-Historie).
#
# `docker image prune -f` entfernt NUR dangling Images (keinen Tag, kein laufender Container
# zeigt drauf) -- das laufende oly-app-/lec-app-/caddy-Image bleibt unberuehrt, weil der
# frisch gestartete Container genau darauf zeigt. Ein Fehler hier darf den Deploy NICHT
# umwerfen (wie bei den Push-Crons unten): das Spiel laeuft, nur die Platte raeumt sich
# diesmal nicht auf.
if ! docker image prune -f >/dev/null; then
  log "WARNUNG: 'docker image prune' fehlgeschlagen — Deploy ist trotzdem durch."
fi

# 4) Push-Crons nachziehen (Live-Save, Bug-Meldungen).
#
# WARUM HIER: eine neue Cron-Zeile im Installer nuetzt nichts, solange niemand den Installer auf dem
# Server erneut ausfuehrt. Genau daran ist die Bug-Melde-Kette gescheitert — die Zeile fuer
# push-bug-reports.sh kam dazu, auf dem Server lief aber weiter die alte Crontab mit nur dem
# Live-Save, und keine einzige Meldung erreichte GitHub. Niemandem faellt das auf, weil nichts
# fehlschlaegt; es passiert nur schlicht nichts. Seitdem richtet sich jede neue Zeile beim naechsten
# Deploy selbst ein.
#
# Idempotent und still: aendert sich nichts, gibt es keine Ausgabe. Ein Fehler beim Crontab-Schreiben
# darf den Deploy NICHT umwerfen — das Spiel laeuft dann trotzdem, nur die Spiegelung haengt.
if ! bash deploy/hetzner/install-live-save-cron.sh --ensure-only; then
  log "WARNUNG: Push-Crons konnten nicht eingerichtet werden — Deploy ist trotzdem durch."
fi

log "Deploy fertig — jetzt auf Stand ${REMOTE:0:7}."
