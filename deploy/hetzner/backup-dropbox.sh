#!/usr/bin/env bash
# backup-dropbox.sh — auf dem Hetzner-Server ausfuehren (Cron, taeglich 04:17).
#
# Chris, 12.12.: "Ich arbeite seit ueber 20 Jahren an der Olympiade, das darf nicht verloren gehen."
# Ziel: alles aus GitHub und vom Server zusaetzlich in der Dropbox (rclone-Remote `dropbox:`).
#
# Gesichert wird:
#   1. GitHub-Spiegel   Bare-Mirror ALLER Branches/Tags (inkl. live-save, bug-reports, ...),
#                       inkrementell per `rclone sync`; sonntags zusaetzlich ein `git bundle` als Einzeldatei.
#   2. Spielstand       alle SQLite-Dateien aus dem Volume oly-data per VACUUM INTO (WAL-sicher, nie roh
#                       kopiert), integritaetsgeprueft, zstd/gzip-komprimiert; dazu die uebrigen Dateien im
#                       Volume, die Bug-Meldungen und das LEC-Volume. Die LEC-SQLite (lec.sqlite) kommt
#                       ebenfalls konsistent per VACUUM INTO samt quick_check (nie roh aus dem Volume getart).
#   3. Konfiguration    deploy/hetzner/.env + compose + Caddyfile + Crontab, NUR verschluesselt (gpg AES256,
#                       Passphrase-Datei ausserhalb des Repos). Ohne Passphrase-Datei wird sie uebersprungen.
#
# Ablage in der Dropbox (Standard `dropbox:Olympiade-Backup`):
#   github-mirror.git/            Mirror (inkrementell)
#   taeglich/JJJJ-MM-TT/          Spielstand + Konfig, 14 Tage
#   woechentlich/JJJJ-MM-TT_oly-github.bundle     Bundle, Standard 4 Wochen (Platz!)
#   monatlich/JJJJ-MM/            Spielstand + Konfig, 12 Monate
#   LETZTES-BACKUP.txt            Status, Groessen, Commit-Stand
#
#   bash deploy/hetzner/backup-dropbox.sh             normaler Lauf
#   bash deploy/hetzner/backup-dropbox.sh --bundle    Wochen-Bundle heute erzwingen
#
# Konfiguration (alles optional) in /root/.oly-backup.env — gehoert NICHT ins Repo:
#   OLY_BACKUP_REMOTE            Ziel, Standard dropbox:Olympiade-Backup
#   OLY_BACKUP_ARBEITSDIR        Arbeitsordner (Mirror, Zwischenablage); Standard auf dem Hetzner-Volume
#   OLY_BACKUP_REPO_URL          Standard https://github.com/SirHurtALot88/Olympiade-der-Welten.git
#                                (Zugang wie bei auto-deploy.sh: gespeicherter Git-Zugang, credential.helper store;
#                                 ein Token steht nie hier, nur in ~/.git-credentials)
#   OLY_BACKUP_KONFIG            an | aus   (Standard: an, wenn die Passphrase-Datei existiert)
#   OLY_BACKUP_PASSPHRASE_DATEI  Standard /root/.oly-backup-passphrase (chmod 600)
#   OLY_BACKUP_WOCHEN_BEHALTEN   Standard 4 (jedes Bundle ist so gross wie das Repo, Dropbox-Platz beachten)
#   OLY_BACKUP_TAGE_BEHALTEN     Standard 14
#   OLY_BACKUP_MONATE_BEHALTEN   Standard 12
#   OLY_BACKUP_BUNDLE            auto (sonntags) | ja | nein
#   OLY_BACKUP_RCLONE_CONFIG     eigene rclone.conf (Standard: die von rclone)
#   OLY_BACKUP_MELDEN_BEFEHL     Platzhalter: Befehl, der bei Fehlern mit der Meldung als $1 laeuft
#   OLY_BACKUP_LOG               Standard /var/log/oly-backup.log
#   OLY_BACKUP_SQLITE_QUELLE     nur Tests: lokale SQLite statt Container (Docker wird dann uebersprungen)
#   OLY_BACKUP_DOCKER            an | aus (Standard: an, ausser bei OLY_BACKUP_SQLITE_QUELLE)
#   OLY_BACKUP_LEC_SQLITE_QUELLE nur Tests: lokale LEC-SQLite statt Container (Ergebnis liegt unter db/lec.sqlite.*)
#   OLY_BACKUP_HEUTE             nur Tests: Datum JJJJ-MM-TT
set -euo pipefail

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
KONFIG_DATEI="${OLY_BACKUP_KONFIG_DATEI:-/root/.oly-backup.env}"
if [ -f "$KONFIG_DATEI" ]; then
  # shellcheck disable=SC1090
  . "$KONFIG_DATEI"
fi

REMOTE="${OLY_BACKUP_REMOTE:-dropbox:Olympiade-Backup}"
REPO_URL="${OLY_BACKUP_REPO_URL:-https://github.com/SirHurtALot88/Olympiade-der-Welten.git}"
VOLUME_WURZEL="/mnt/HC_Volume_106761772"
if [ -n "${OLY_BACKUP_ARBEITSDIR:-}" ]; then
  ARBEIT="$OLY_BACKUP_ARBEITSDIR"
elif [ -d "$VOLUME_WURZEL" ]; then
  ARBEIT="$VOLUME_WURZEL/oly-backup"
else
  ARBEIT="/root/oly-backup"
fi
LOG="${OLY_BACKUP_LOG:-/var/log/oly-backup.log}"
PASSPHRASE_DATEI="${OLY_BACKUP_PASSPHRASE_DATEI:-/root/.oly-backup-passphrase}"
WOCHEN="${OLY_BACKUP_WOCHEN_BEHALTEN:-4}"
TAGE="${OLY_BACKUP_TAGE_BEHALTEN:-14}"
MONATE="${OLY_BACKUP_MONATE_BEHALTEN:-12}"
BUNDLE_MODUS="${OLY_BACKUP_BUNDLE:-auto}"
[ "${1:-}" = "--bundle" ] && BUNDLE_MODUS="ja"
QUELLE_LOKAL="${OLY_BACKUP_SQLITE_QUELLE:-}"
if [ -n "$QUELLE_LOKAL" ]; then DOCKER="${OLY_BACKUP_DOCKER:-aus}"; else DOCKER="${OLY_BACKUP_DOCKER:-an}"; fi
KONFIG_MODUS="${OLY_BACKUP_KONFIG:-an}"
HEUTE="${OLY_BACKUP_HEUTE:-$(date -u +%Y-%m-%d)}"
COMPOSE="$REPO_DIR/deploy/hetzner/docker-compose.yml"
DB_VERZEICHNIS_IM_CONTAINER="/app/data/persistence"
MIN_FREI_GB="${OLY_BACKUP_MIN_FREI_GB:-8}"

if [ -n "${OLY_BACKUP_RCLONE_CONFIG:-}" ]; then export RCLONE_CONFIG="$OLY_BACKUP_RCLONE_CONFIG"; fi
export GIT_TERMINAL_PROMPT=0
umask 077

# Logging: Datei plus Bildschirm. Ist die Logdatei nicht beschreibbar, nur Bildschirm.
if touch "$LOG" 2>/dev/null; then
  exec > >(tee -a "$LOG") 2>&1
fi
log() { echo "[$(date -u '+%Y-%m-%d %H:%M:%S')] $*"; }

FEHLER=()
WARNUNGEN=()
fehler() { FEHLER+=("$*"); log "FEHLER: $*"; }
warne() { WARNUNGEN+=("$*"); log "WARNUNG: $*"; }

melden() {
  local text="$1"
  if [ -n "${OLY_BACKUP_MELDEN_BEFEHL:-}" ]; then
    # Platzhalter: z. B. OLY_BACKUP_MELDEN_BEFEHL="/root/oly-melden.sh" (eigenes Skript, ausserhalb des Repos)
    "$OLY_BACKUP_MELDEN_BEFEHL" "$text" || log "WARNUNG: Meldebefehl fehlgeschlagen."
  fi
}

mkdir -p "$ARBEIT"
exec 9>"$ARBEIT/backup.lock"
if ! flock -n 9; then
  log "Ein anderer Backup-Lauf ist noch aktiv -- dieser Lauf beendet sich."
  exit 0
fi

# rclone liest sonst die Eingabe der umgebenden Schleifen mit.
rc() { rclone "$@" </dev/null; }
RC_FLAGS=(--transfers 4 --checkers 8 --retries 3 --low-level-retries 10 --tpslimit 8 --dropbox-batch-mode sync)
if [ -n "${OLY_BACKUP_RCLONE_FLAGS:-}" ]; then
  read -r -a RC_FLAGS <<<"$OLY_BACKUP_RCLONE_FLAGS"
fi

MIRROR="$ARBEIT/github-mirror.git"
STAGE="$ARBEIT/stage/$HEUTE"
BUNDLE_DATEI="$ARBEIT/stage/${HEUTE}_oly-github.bundle"
BERICHT_ZEILEN=()
bericht() { BERICHT_ZEILEN+=("$*"); }
groesse() { du -sh "$1" 2>/dev/null | cut -f1; }
bytes_frei_gb() { df -Pk "$ARBEIT" | awk 'NR==2 {printf "%d", $4/1024/1024}'; }

log "=== Backup-Lauf $HEUTE gestartet (Remote $REMOTE, Arbeitsordner $ARBEIT) ==="
for werkzeug in git rclone flock; do
  command -v "$werkzeug" >/dev/null 2>&1 || { fehler "Werkzeug '$werkzeug' fehlt (rclone: curl https://rclone.org/install.sh | bash)."; }
done
if [ "${#FEHLER[@]}" -gt 0 ]; then
  melden "Olympiade-Backup $HEUTE: ${FEHLER[*]}"
  exit 1
fi

rm -rf "$ARBEIT/stage"
mkdir -p "$STAGE"
trap 'rm -rf "$ARBEIT/stage"' EXIT

# ---------------------------------------------------------------------------
# 1. GitHub-Spiegel
# ---------------------------------------------------------------------------
schritt_mirror() {
  log "[1] GitHub-Spiegel aktualisieren ($REPO_URL)"
  if [ ! -d "$MIRROR" ]; then
    rm -rf "$MIRROR.neu"
    git clone --mirror "$REPO_URL" "$MIRROR.neu" || return 1
    mv "$MIRROR.neu" "$MIRROR" || return 1
  fi
  # Jeder Abruf wird zu einem Pack (keine Tausende loser Objekte, die Dropbox einzeln hochladen muesste).
  git -C "$MIRROR" config fetch.unpackLimit 1 || return 1
  git -C "$MIRROR" config transfer.unpackLimit 1 || return 1
  git -C "$MIRROR" remote set-url origin "$REPO_URL" || return 1
  git -C "$MIRROR" remote update --prune || return 1
  # Lose Objekte (falls doch welche) zu Packs buendeln, ohne die grossen Packs umzuschreiben.
  git -C "$MIRROR" repack -d -q || return 1
  local anzahl fehlend=""
  anzahl="$(git -C "$MIRROR" for-each-ref | wc -l | tr -d ' ')"
  for b in main live-save bug-reports kommentar-audio-pool pm-waechter; do
    git -C "$MIRROR" show-ref --verify --quiet "refs/heads/$b" || fehlend="$fehlend $b"
  done
  if [ -n "$fehlend" ]; then warne "Im Spiegel fehlen erwartete Branches:$fehlend"; fi
  bericht "GitHub-Spiegel: $anzahl Refs, Stand main $(git -C "$MIRROR" rev-parse --short=10 refs/heads/main 2>/dev/null || echo '?'), Groesse $(groesse "$MIRROR")"
  log "[1] Spiegel zur Dropbox synchronisieren"
  rc sync --create-empty-src-dirs "$MIRROR" "$REMOTE/github-mirror.git" "${RC_FLAGS[@]}" || return 1
}

schritt_bundle() {
  local woche_tag
  woche_tag="$(date -u -d "$HEUTE" +%u)"
  case "$BUNDLE_MODUS" in
    nein) return 0 ;;
    ja) ;;
    *) [ "$woche_tag" = "7" ] || return 0 ;;
  esac
  [ -d "$MIRROR" ] || { fehler "Bundle: kein Spiegel vorhanden."; return 1; }
  log "[1b] Wochen-Bundle bauen"
  local frei
  frei="$(bytes_frei_gb)"
  if [ "$frei" -lt "$MIN_FREI_GB" ]; then
    fehler "Bundle: nur $frei GB frei in $ARBEIT (Minimum $MIN_FREI_GB GB); 'df -h $VOLUME_WURZEL' pruefen."
    return 1
  fi
  git -C "$MIRROR" bundle create "$BUNDLE_DATEI" --all || return 1
  git -C "$MIRROR" bundle verify "$BUNDLE_DATEI" || return 1
  rc copyto "$BUNDLE_DATEI" "$REMOTE/woechentlich/${HEUTE}_oly-github.bundle" "${RC_FLAGS[@]}" || return 1
  bericht "Wochen-Bundle: ${HEUTE}_oly-github.bundle, $(groesse "$BUNDLE_DATEI")"
  rm -f "$BUNDLE_DATEI"
}

# ---------------------------------------------------------------------------
# 2. Spielstand und Volumes
# ---------------------------------------------------------------------------
komprimiere() {
  # komprimiere <datei>; schreibt <datei>.zst (oder .gz) und entfernt das Original
  local datei="$1"
  if command -v zstd >/dev/null 2>&1; then
    zstd -q -T0 -10 --rm -f "$datei"
  else
    gzip -f "$datei"
  fi
}

schritt_spielstand() {
  log "[2] Spielstand sichern"
  mkdir -p "$STAGE/db" || return 1
  if [ -n "$QUELLE_LOKAL" ]; then
    command -v sqlite3 >/dev/null 2>&1 || { fehler "Spielstand: sqlite3 fehlt (Testmodus)."; return 1; }
    sqlite3 "$QUELLE_LOKAL" ".backup '$STAGE/db/$(basename "$QUELLE_LOKAL")'" || return 1
  elif [ "$DOCKER" = "an" ]; then
    # VACUUM INTO liest einen konsistenten Schnappschuss inklusive WAL; die App laeuft weiter.
    # Die Datei wird im Container unter /tmp geschrieben und herauskopiert (wie push-live-save.sh).
    if ! docker compose -f "$COMPOSE" exec -T oly-app node -e "
      const Database = require('better-sqlite3');
      const fs = require('fs');
      const quelle = '$DB_VERZEICHNIS_IM_CONTAINER';
      const ziel = '/tmp/oly-backup-db';
      fs.rmSync(ziel, { recursive: true, force: true });
      fs.mkdirSync(ziel, { recursive: true });
      const dateien = fs.readdirSync(quelle).filter((n) => /\.(sqlite|db)\$/.test(n));
      if (dateien.length === 0) { console.error('keine SQLite-Datei in ' + quelle); process.exit(2); }
      for (const name of dateien) {
        const db = new Database(quelle + '/' + name, { readonly: true });
        db.exec(\"VACUUM INTO '\" + ziel + '/' + name + \"'\");
        db.close();
        const kopie = new Database(ziel + '/' + name, { readonly: true });
        const ergebnis = kopie.pragma('quick_check', { simple: true });
        kopie.close();
        if (ergebnis !== 'ok') { console.error('quick_check ' + name + ': ' + ergebnis); process.exit(3); }
        console.log('      ' + name + ': ok, ' + fs.statSync(ziel + '/' + name).size + ' Bytes');
      }
    "; then
      fehler "Spielstand: VACUUM INTO im Container fehlgeschlagen (laeuft oly-app?)."
      return 1
    fi
    docker compose -f "$COMPOSE" cp "oly-app:/tmp/oly-backup-db/." "$STAGE/db/" || return 1
    docker compose -f "$COMPOSE" exec -T oly-app rm -rf /tmp/oly-backup-db || warne "Aufraeumen im Container fehlgeschlagen."
  else
    warne "Spielstand uebersprungen (OLY_BACKUP_DOCKER=aus)."
    return 0
  fi
  local f
  for f in "$STAGE"/db/*; do
    [ -f "$f" ] || continue
    sha256sum "$f" | sed "s#$STAGE/##" >>"$STAGE/PRUEFSUMMEN.txt"
    komprimiere "$f" || return 1
  done
  if ! ls "$STAGE"/db/* >/dev/null 2>&1; then fehler "Spielstand: keine Datei entstanden."; return 1; fi
  bericht "Spielstand: $(find "$STAGE/db" -type f | wc -l | tr -d ' ') SQLite-Datei(en), komprimiert $(groesse "$STAGE/db")"
}

tar_aus_container() {
  # tar_aus_container <dienst> <verzeichnis> <zieldatei> [tar-Optionen...]
  local dienst="$1" verz="$2" ziel="$3"
  shift 3
  if docker compose -f "$COMPOSE" exec -T "$dienst" tar -C "$verz" "$@" -cf - . >"$ziel.tar" 2>/dev/null; then
    komprimiere "$ziel.tar"
    return 0
  fi
  rm -f "$ziel.tar"
  return 1
}

schritt_volumes() {
  [ "$DOCKER" = "an" ] || return 0
  log "[2b] Uebrige Volume-Dateien sichern"
  mkdir -p "$STAGE/volumes"
  # Alles in oly-data ausser den SQLite-Dateien (die liegen oben konsistent vor) und den Zugaengen (Passwort-Hashes und
  # Mail-Adressen: nur verschluesselt in Schritt 3).
  if tar_aus_container oly-app "$DB_VERZEICHNIS_IM_CONTAINER" "$STAGE/volumes/oly-data-rest" \
      --exclude='*.sqlite' --exclude='*.sqlite-wal' --exclude='*.sqlite-shm' --exclude='*.db' --exclude='*.db-wal' --exclude='*.db-shm' \
      --exclude='zugaenge.json*'; then
    :
  else
    warne "oly-data: Rest-Dateien nicht gesichert."
  fi
  tar_aus_container oly-app /app/data/bug-reports "$STAGE/volumes/oly-bug-reports" || warne "oly-bug-reports nicht gesichert."
  # LEC: die Datenbank nie roh tarren (laufende Schreibzugriffe/WAL), sondern separat per VACUUM INTO.
  tar_aus_container lec-app /app/data "$STAGE/volumes/lec-data" \
      --exclude='*.sqlite' --exclude='*.sqlite-wal' --exclude='*.sqlite-shm' --exclude='*.sqlite-journal' \
    || warne "lec-data (ohne Datenbank) nicht gesichert (lec-app laeuft nicht?)."
  bericht "Volumes (Rest, Bug-Meldungen, LEC): $(groesse "$STAGE/volumes")"
}

# LEC-SQLite: konsistente Kopie per VACUUM INTO (Prisma im LEC-Container, dort gibt es weder sqlite3 noch better-sqlite3).
# Die Kopie wird mit PRAGMA quick_check geprueft. Fehlt der Container, ist das nur eine Warnung (LEC ist optional).
schritt_lec_db() {
  log "[2c] LEC-Datenbank sichern"
  mkdir -p "$STAGE/db" || return 1
  local ziel="$STAGE/db"
  if [ -n "${OLY_BACKUP_LEC_SQLITE_QUELLE:-}" ]; then
    command -v sqlite3 >/dev/null 2>&1 || { fehler "LEC-Datenbank: sqlite3 fehlt (Testmodus)."; return 1; }
    sqlite3 "$OLY_BACKUP_LEC_SQLITE_QUELLE" "VACUUM INTO '$ziel/lec.sqlite'" || return 1
    [ "$(sqlite3 "$ziel/lec.sqlite" 'PRAGMA quick_check;')" = "ok" ] || { fehler "LEC-Datenbank: quick_check fehlgeschlagen."; return 1; }
  elif [ "$DOCKER" = "an" ]; then
    if ! docker compose -f "$COMPOSE" ps --status running lec-app 2>/dev/null | grep -q lec-app; then
      warne "LEC-Datenbank nicht gesichert (lec-app laeuft nicht)."
      return 0
    fi
    if ! docker compose -f "$COMPOSE" exec -T lec-app node -e "
      const { PrismaClient } = require('@prisma/client');
      const fs = require('fs');
      const quelle = process.env.LEC_SQLITE_PATH || '/app/data/lec.sqlite';
      const ziel = '/tmp/lec-backup.sqlite';
      fs.rmSync(ziel, { force: true });
      (async () => {
        const db = new PrismaClient({ datasourceUrl: 'file:' + quelle });
        await db.\$executeRawUnsafe(\"VACUUM INTO '\" + ziel + \"'\");
        await db.\$disconnect();
        const kopie = new PrismaClient({ datasourceUrl: 'file:' + ziel });
        const r = await kopie.\$queryRawUnsafe('PRAGMA quick_check');
        await kopie.\$disconnect();
        const ok = r.length === 1 && Object.values(r[0])[0] === 'ok';
        if (!ok) { console.error('quick_check: ' + JSON.stringify(r)); process.exit(3); }
        console.log('      lec.sqlite: ok, ' + fs.statSync(ziel).size + ' Bytes');
      })().catch((e) => { console.error(e); process.exit(2); });
    "; then
      fehler "LEC-Datenbank: VACUUM INTO im Container fehlgeschlagen."
      docker compose -f "$COMPOSE" exec -T lec-app rm -f /tmp/lec-backup.sqlite || true
      return 1
    fi
    docker compose -f "$COMPOSE" cp "lec-app:/tmp/lec-backup.sqlite" "$ziel/lec.sqlite" || return 1
    docker compose -f "$COMPOSE" exec -T lec-app rm -f /tmp/lec-backup.sqlite || warne "Aufraeumen im LEC-Container fehlgeschlagen."
  else
    return 0
  fi
  sha256sum "$ziel/lec.sqlite" | sed "s#$STAGE/##" >>"$STAGE/PRUEFSUMMEN.txt"
  komprimiere "$ziel/lec.sqlite" || return 1
  bericht "LEC-Datenbank: lec.sqlite konsistent (VACUUM INTO, quick_check ok), komprimiert $(du -h "$ziel"/lec.sqlite.* | cut -f1)"
}

# ---------------------------------------------------------------------------
# 3. Konfiguration (nur verschluesselt)
# ---------------------------------------------------------------------------
schritt_konfig() {
  if [ "$KONFIG_MODUS" = "aus" ]; then
    bericht "Konfiguration: per Schalter ausgelassen"
    return 0
  fi
  if [ ! -f "$PASSPHRASE_DATEI" ]; then
    warne "Konfiguration uebersprungen: keine Passphrase-Datei $PASSPHRASE_DATEI (unverschluesselt wird nie hochgeladen)."
    bericht "Konfiguration: UEBERSPRUNGEN (keine Passphrase-Datei)"
    return 0
  fi
  command -v gpg >/dev/null 2>&1 || { warne "Konfiguration uebersprungen: gpg fehlt."; return 0; }
  log "[3] Konfiguration verschluesseln"
  local roh="$ARBEIT/stage/konfig-roh"
  mkdir -p "$roh/deploy-hetzner"
  local d
  for d in .env docker-compose.yml Caddyfile; do
    [ -f "$REPO_DIR/deploy/hetzner/$d" ] && cp "$REPO_DIR/deploy/hetzner/$d" "$roh/deploy-hetzner/$d"
  done
  crontab -l >"$roh/crontab.txt" 2>/dev/null || true
  [ -f "$KONFIG_DATEI" ] && cp "$KONFIG_DATEI" "$roh/oly-backup.env"
  if [ "$DOCKER" = "an" ]; then
    docker compose -f "$COMPOSE" exec -T oly-app cat "$DB_VERZEICHNIS_IM_CONTAINER/zugaenge.json" >"$roh/zugaenge.json" 2>/dev/null \
      || rm -f "$roh/zugaenge.json"
  fi
  mkdir -p "$STAGE/konfig" || return 1
  set -o pipefail
  tar -C "$roh" -cf - . \
    | gpg --batch --yes --quiet --pinentry-mode loopback --symmetric --cipher-algo AES256 \
        --passphrase-file "$PASSPHRASE_DATEI" -o "$STAGE/konfig/konfig.tar.gpg" || return 1
  rm -rf "$roh"
  bericht "Konfiguration: konfig.tar.gpg (AES256), $(groesse "$STAGE/konfig")"
}

# ---------------------------------------------------------------------------
# 4. Hochladen
# ---------------------------------------------------------------------------
schritt_hochladen() {
  log "[4] Tages-Snapshot hochladen (taeglich/$HEUTE)"
  rc copy "$STAGE" "$REMOTE/taeglich/$HEUTE" "${RC_FLAGS[@]}" || return 1
  rc check "$STAGE" "$REMOTE/taeglich/$HEUTE" --one-way || return 1
  local monat="${HEUTE:0:7}"
  if [ -z "$(rc lsf "$REMOTE/monatlich/$monat" 2>/dev/null || true)" ]; then
    log "[4] Monats-Snapshot hochladen (monatlich/$monat)"
    rc copy "$STAGE" "$REMOTE/monatlich/$monat" "${RC_FLAGS[@]}" || return 1
  fi
}

# ---------------------------------------------------------------------------
# 5. Aufbewahrung (nach dem Datum im Namen, nicht nach Datei-Zeit)
# ---------------------------------------------------------------------------
rotiere() {
  # rotiere <unterordner> <grenzdatum> <laenge: 10 fuer JJJJ-MM-TT, 7 fuer JJJJ-MM>
  local pfad="$1" grenze="$2" laenge="$3" name datum
  local liste
  liste="$(rc lsf "$REMOTE/$pfad" 2>/dev/null || true)"
  while IFS= read -r name; do
    [ -n "$name" ] || continue
    datum="${name:0:$laenge}"
    [[ "$datum" =~ ^[0-9]{4}-[0-9]{2}(-[0-9]{2})?$ ]] || continue
    if [[ "$datum" < "$grenze" ]]; then
      log "[5] Aufbewahrung: loesche $pfad/$name (aelter als $grenze)"
      if [[ "$name" == */ ]]; then rc purge "$REMOTE/$pfad/${name%/}"; else rc deletefile "$REMOTE/$pfad/$name"; fi
    fi
  done <<<"$liste"
}

schritt_rotation() {
  log "[5] Aufbewahrung anwenden (taeglich $TAGE, woechentlich $WOCHEN, monatlich $MONATE)"
  rotiere taeglich "$(date -u -d "$HEUTE -$((TAGE - 1)) days" +%Y-%m-%d)" 10
  rotiere woechentlich "$(date -u -d "$HEUTE -$(((WOCHEN - 1) * 7)) days" +%Y-%m-%d)" 10
  rotiere monatlich "$(date -u -d "${HEUTE:0:7}-01 -$((MONATE - 1)) months" +%Y-%m)" 7
}

# ---------------------------------------------------------------------------
# Ablauf: jeder Schritt einzeln; ein Fehler stoppt die uebrigen nicht
# ---------------------------------------------------------------------------
lauf() {
  local name="$1"
  shift
  if ! "$@"; then fehler "Schritt '$name' fehlgeschlagen."; fi
}

lauf "GitHub-Spiegel" schritt_mirror
lauf "Wochen-Bundle" schritt_bundle
lauf "Spielstand" schritt_spielstand
lauf "Volumes" schritt_volumes
lauf "LEC-Datenbank" schritt_lec_db
lauf "Konfiguration" schritt_konfig
lauf "Hochladen" schritt_hochladen
# Aufbewahrung nur nach einem fehlerfreien Lauf, damit nie alte Sicherungen fallen, ohne dass neue da sind.
if [ "${#FEHLER[@]}" -eq 0 ]; then
  lauf "Aufbewahrung" schritt_rotation
else
  warne "Aufbewahrung ausgelassen wegen Fehlern."
fi

# ---------------------------------------------------------------------------
# Bericht
# ---------------------------------------------------------------------------
STATUS="OK"
[ "${#FEHLER[@]}" -gt 0 ] && STATUS="FEHLER"
SERVER_COMMIT="$(git -C "$REPO_DIR" rev-parse --short=10 HEAD 2>/dev/null || echo '?')"
BERICHT="$ARBEIT/LETZTES-BACKUP.txt"
{
  echo "Olympiade-Backup"
  echo "Status:        $STATUS"
  echo "Datum (UTC):   $(date -u '+%Y-%m-%d %H:%M:%S')"
  echo "Server:        $(hostname)"
  echo "Server-Stand:  $SERVER_COMMIT (Repo auf dem Server)"
  echo "Remote:        $REMOTE"
  local_zeile=""
  for local_zeile in "${BERICHT_ZEILEN[@]:-}"; do [ -n "$local_zeile" ] && echo "$local_zeile"; done
  if [ -d "$STAGE" ]; then
    echo "Snapshot-Dateien:"
    (cd "$STAGE" && find . -type f -exec du -h {} + | sed 's#\./#  #' | sort -k2)
  fi
  for local_zeile in "${WARNUNGEN[@]:-}"; do [ -n "$local_zeile" ] && echo "WARNUNG: $local_zeile"; done
  for local_zeile in "${FEHLER[@]:-}"; do [ -n "$local_zeile" ] && echo "FEHLER:  $local_zeile"; done
} >"$BERICHT"
cat "$BERICHT"
rc copyto "$BERICHT" "$REMOTE/LETZTES-BACKUP.txt" "${RC_FLAGS[@]}" || log "WARNUNG: LETZTES-BACKUP.txt nicht hochgeladen."

if [ "$STATUS" != "OK" ]; then
  melden "Olympiade-Backup $HEUTE FEHLGESCHLAGEN: ${FEHLER[*]}"
  log "=== Backup-Lauf $HEUTE mit FEHLERN beendet ==="
  exit 1
fi
log "=== Backup-Lauf $HEUTE erfolgreich beendet ==="
