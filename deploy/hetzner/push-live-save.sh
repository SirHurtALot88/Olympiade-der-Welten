#!/usr/bin/env bash
# push-live-save.sh — auf dem Hetzner-Server ausfuehren.
#
# Kopiert die Live-Spielstand-SQLite aus dem laufenden Docker-Container und pusht sie
# (gzip-komprimiert) auf den GitHub-Branch "live-save". Von dort liest Claude den
# aktuellen Save. So kann ein Bug in genau deinem aktiven Spielstand reproduziert werden.
#
# Bewusst so gebaut:
#   - Es wird NUR der eigene Branch "live-save" gepusht → main bleibt unberuehrt,
#     der Auto-Deploy (der main pollt) baut NICHT neu, das Spiel laeuft ohne Unterbrechung.
#   - Der Arbeitsbaum wird NICHT angefasst (eigener temporaerer Git-Index) → Auto-Deploy
#     bleibt sauber.
#   - Nutzt den bereits gespeicherten Git-Zugang (wie auto-deploy.sh) — keine Tokens hier.
set -euo pipefail

# ---------------------------------------------------------------------------
# ANMELDUNG FEHLT? DANN SAG DAS AUCH.
#
# GEMESSEN AM 19.08.: beide Spiegel standen seit dem 14.08. still. Im Log stand fuenf Tage lang,
# alle 15 Minuten, nur:
#
#     fatal: could not read Username for 'https://github.com': No such device or address
#
# Das ist die Meldung von git, wenn es im Cron nach einem Passwort fragen will und kein Terminal
# findet. Wer sie nicht kennt, liest daraus einen Netzwerk- oder Geraetefehler — dabei fehlt
# schlicht der gespeicherte Zugang. `git fetch` laeuft ohne Anmeldung weiter, `git push` nicht;
# der Auto-Deploy funktionierte deshalb die ganze Zeit, und niemand kam auf die Spur.
#
# Diese Funktion uebersetzt die drei Faelle in Klartext samt Loesung. Sie aendert nichts am
# Verhalten — sie macht nur sichtbar, was zu tun ist.
# ---------------------------------------------------------------------------
erklaere_push_fehler() {
  local ausgabe="$1"
  case "$ausgabe" in
    *"could not read Username"*|*"Authentication failed"*|*"Password authentication is not supported"*|*"terminal prompts disabled"*)
      echo ""
      echo "!!! DER PUSH SCHEITERT AN DER ANMELDUNG, NICHT AM NETZ !!!"
      echo ""
      echo "  GitHub nimmt fuer Git keine Passwoerter mehr an — es braucht einen Token."
      echo ""
      echo "  1) Token erzeugen:  https://github.com/settings/tokens/new"
      echo "     Note 'Olympiade Server', Expiration 'No expiration', Scope: repo"
      echo ""
      echo "  2) Auf diesem Server EINMAL von Hand pushen und den Token als Passwort eingeben:"
      echo "       git config --global credential.helper store"
      echo "       cd /root/Olympiade-der-Welten"
      echo "       bash $(basename "$0")"
      echo "     Username = der GitHub-Benutzername, Password = der Token (er wird beim"
      echo "     Einfuegen nicht angezeigt, das ist normal)."
      echo ""
      echo "  Danach liegt der Zugang in ~/.git-credentials und der Cron laeuft wieder allein."
      echo ""
      ;;
  esac
}

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$REPO_DIR"

COMPOSE="deploy/hetzner/docker-compose.yml"
BRANCH="live-save"
TMP_DIR="${OLY_LIVE_SAVE_TMP:-/tmp}"
TMP_DB="$TMP_DIR/oly-live.sqlite"
TMP_GZ="$TMP_DIR/oly-live.sqlite.gz"

# NUR PACKEN, WENN SICH ETWAS GEAENDERT HAT (28.12.). Hier steht, was zuletzt ERFOLGREICH auf GitHub ankam: Pruefsumme der
# Datenbank, Git-Baum, Zeitpunkt. Geschrieben wird erst NACH dem Push -- scheitert er, versucht es der naechste Lauf erneut.
# Ohne Aenderung geht hoechstens einmal je Stunde ein Lebenszeichen raus (derselbe Baum, nur ein neuer Commit), sonst hielten
# live-save-waechter.yml (Grenze 12 h) und pruefe-spiegel-frische.ts die Sicherung fuer tot. Von Hand im Terminal gestartet
# wird immer gepackt und gepusht.
STAND_DATEI="${OLY_LIVE_SAVE_STAND_DATEI:-/var/lib/oly-deploy/live-save-stand}"
LEBENSZEICHEN_SEK="${OLY_LIVE_SAVE_LEBENSZEICHEN_SEK:-3600}"

DB_IM_CONTAINER="/app/data/persistence/oly-app.sqlite"
trap 'rm -f "$TMP_DB" "$TMP_DB-wal" "$TMP_DB-shm" "$TMP_DIR/oly-live-werkstatt.json"' EXIT

# WARUM DIESER SCHRITT: die App laeuft mit `journal_mode = WAL` (lib/persistence/sqlite.ts).
# Dabei landen frische Schreibvorgaenge NICHT sofort in `oly-app.sqlite`, sondern in der
# Seitendatei `oly-app.sqlite-wal` — bis ein Checkpoint sie einarbeitet.
#
# Vorher kopierte dieses Skript nur `oly-app.sqlite`. Ergebnis: der Cron lief brav alle 10
# Minuten und pushte jedes Mal denselben VERALTETEN Stand, ohne dass irgendwo ein Fehler
# auftauchte. Ein Spielstand war so tagelang "aktuell" auf GitHub und stimmte trotzdem nicht.
#
# Der Checkpoint laeuft ueber die better-sqlite3-Instanz der App selbst (die Abhaengigkeit ist im
# Container garantiert vorhanden — ein `sqlite3`-CLI waere es nicht). TRUNCATE arbeitet die WAL
# vollstaendig ein und leert sie; die laufende App nimmt daran keinen Schaden, ein Checkpoint ist
# ein normaler, nebenlaeufiger SQLite-Vorgang.
echo "[1/4] WAL einarbeiten (sonst fehlt alles seit dem letzten Checkpoint) ..."
if ! docker compose -f "$COMPOSE" exec -T oly-app node -e "
  const Database = require('better-sqlite3');
  const db = new Database('$DB_IM_CONTAINER');
  const result = db.pragma('wal_checkpoint(TRUNCATE)');
  db.close();
  console.log('      Checkpoint:', JSON.stringify(result));
"; then
  echo "FEHLER: WAL-Checkpoint fehlgeschlagen — es wird NICHT gepusht." >&2
  echo "        Ein Push waere sonst ein veralteter Stand, der wie ein aktueller aussieht." >&2
  exit 1
fi

# TAGESFASSUNGEN (28.12.). "live-save" hat immer nur die neueste Fassung: ein unbemerkt beschaedigter Stand ueberschreibt
# nach 10 Minuten die letzte gute. Deshalb bleibt je Tag die erste gute Fassung unter refs/save-tage/JJJJ-MM-TT liegen, die
# letzten 7. Kein Branch: ein Klon laedt sie nicht mit, sie haben keine Geschichte, und es wird derselbe Git-Baum wie fuer
# "live-save" verwendet (nichts neu zu packen oder hochzuladen). Ansehen: docs/regeln/backup.md.
TAGE_STAND_DATEI="$STAND_DATEI-tage"
TAGE_BEHALTEN=7

# Gut ist nur, was sich oeffnen und pruefen laesst und mindestens einen Spielstand enthaelt (ein leeres Volume waere sonst "gut").
spielstand_ist_gut() {
  python3 -I - "$1" <<'PY' 2>/dev/null
import sqlite3, sys
db = sqlite3.connect(sys.argv[1])
ok = db.execute("PRAGMA quick_check").fetchone()[0] == "ok" and db.execute("SELECT count(*) FROM saves").fetchone()[0] > 0
sys.exit(0 if ok else 1)
PY
}

# $1 = Git-Baum, der gerade auf "live-save" liegt; $TMP_DB ist die Datei dazu. Nie hart abbrechen: die Hauptsicherung geht vor.
tagesfassung() {
  local baum="$1" tag ref letzter_tag="" letzter_baum="" refs commit alt
  tag="$(TZ=Europe/Berlin date +%F)"
  ref="refs/save-tage/$tag"
  if [ -f "$TAGE_STAND_DATEI" ]; then read -r letzter_tag letzter_baum < "$TAGE_STAND_DATEI" || true; fi
  # Unveraenderte Tage zaehlen nicht, sonst verdraengten sieben ruhige Tage alle aelteren Fassungen.
  if [ "$tag" = "$letzter_tag" ] || [ "$baum" = "$letzter_baum" ]; then return 0; fi
  if ! spielstand_ist_gut "$TMP_DB"; then
    echo "WARNUNG: Spielstand besteht die Pruefung nicht (oder python3 fehlt) -- keine Tagesfassung, aeltere bleiben liegen." >&2
    return 0
  fi
  refs="$(git ls-remote origin 'refs/save-tage/*')" || return 1
  if ! grep -q "[[:space:]]$ref\$" <<<"$refs"; then
    commit="$(git commit-tree "$baum" -m "chore(saves): Tagesfassung $tag")" || return 1
    # Ohne -f: eine schon vorhandene Fassung dieses Tages wird nie ueberschrieben.
    git push -q origin "$commit:$ref" || return 1
    echo "      Tagesfassung $tag abgelegt ($ref)."
    # Erst nach dem gelungenen Push aufraeumen: die neuesten $TAGE_BEHALTEN bleiben, die eben abgelegte immer.
    for alt in $({ awk '{print $2}' <<<"$refs"; echo "$ref"; } | grep -E '^refs/save-tage/[0-9]{4}-[0-9]{2}-[0-9]{2}$' | sort -r | tail -n +$((TAGE_BEHALTEN + 1))); do
      [ "$alt" = "$ref" ] || git push -q origin ":$alt" || return 1
    done
  fi
  echo "$tag $baum" > "$TAGE_STAND_DATEI"
}

echo "[2/4] Live-Save aus dem Container kopieren ..."
docker compose -f "$COMPOSE" cp "oly-app:$DB_IM_CONTAINER" "$TMP_DB"
# Freigeschaltete Werkstatt-Figuren fuer Testlaeufe (1.1.). Scheitert das, geht die Sicherung trotzdem raus.
TMP_FIGUREN="$TMP_DIR/oly-live-werkstatt.json"
if ! docker compose -f "$COMPOSE" exec -T oly-app node - < deploy/hetzner/werkstatt-paket.js > "$TMP_FIGUREN"; then
  echo "WARNUNG: Werkstatt-Figuren nicht lesbar -- Sicherung ohne sie." >&2
  : > "$TMP_FIGUREN"
fi
SUMME="$(cat "$TMP_DB" "$TMP_FIGUREN" | sha256sum | cut -d' ' -f1)"
ALT_SUMME="" ALT_BAUM="" ALT_ZEIT=0
if [ -f "$STAND_DATEI" ]; then read -r ALT_SUMME ALT_BAUM ALT_ZEIT < "$STAND_DATEI" || true; fi
JETZT="$(date +%s)"
UNVERAENDERT=0
if [ ! -t 1 ] && [ "$SUMME" = "$ALT_SUMME" ] && git cat-file -e "${ALT_BAUM}^{tree}" 2>/dev/null; then
  UNVERAENDERT=1
  if [ $((JETZT - ${ALT_ZEIT:-0})) -lt "$LEBENSZEICHEN_SEK" ]; then
    rm -f "$TMP_DB"
    echo "[3/4] Spielstand unveraendert seit der letzten Sicherung -- nichts zu tun."
    exit 0
  fi
fi

if [ "$UNVERAENDERT" = "1" ]; then
  echo "[3/4] Spielstand unveraendert -- nur Lebenszeichen (ohne neu zu packen)."
  TREE="$ALT_BAUM"
else
  gzip -cf "$TMP_DB" > "$TMP_GZ"
  echo "      Groesse: $(du -h "$TMP_GZ" | cut -f1)"

  echo "[3/4] Commit bauen (main + Arbeitsbaum bleiben unberuehrt) ..."
  export GIT_INDEX_FILE="$TMP_DIR/oly-live-index"
  rm -f "$GIT_INDEX_FILE"
  git read-tree --empty
  BLOB="$(git hash-object -w "$TMP_GZ")"
  git update-index --add --cacheinfo 100644 "$BLOB" "data/online-saves/hetzner-live.sqlite.gz"
  if [ -s "$TMP_FIGUREN" ]; then
    git update-index --add --cacheinfo 100644 "$(git hash-object -w "$TMP_FIGUREN")" "data/online-saves/werkstatt-freigaben.json"
  fi
  TREE="$(git write-tree)"
  unset GIT_INDEX_FILE
  rm -f "$TMP_GZ"
fi
# Bewusst ein ELTERNLOSER Einzel-Commit + Force-Push: der Branch "live-save" bleibt so
# immer genau EIN Commit (~wenige MB) statt bei jedem Cron-Lauf zu wachsen → kein Repo-Muell.
COMMIT="$(printf 'chore(saves): live Hetzner save snapshot' | git commit-tree "$TREE")"

echo "[4/4] Push nach GitHub (Branch $BRANCH) ..."
if ! PUSH_AUSGABE="$(git push -f origin "$COMMIT:refs/heads/$BRANCH" 2>&1)"; then
  printf '%s\n' "$PUSH_AUSGABE"
  erklaere_push_fehler "$PUSH_AUSGABE"
  exit 1
fi
printf '%s\n' "$PUSH_AUSGABE"

# Erst jetzt merken. Laesst sich die Datei nicht schreiben, wird beim naechsten Lauf eben wieder gepackt.
{ mkdir -p "$(dirname "$STAND_DATEI")" && echo "$SUMME $TREE $JETZT" > "$STAND_DATEI"; } || echo "WARNUNG: $STAND_DATEI nicht schreibbar." >&2

tagesfassung "$TREE" || echo "WARNUNG: Tagesfassung nicht abgelegt -- der naechste Lauf mit Push versucht es erneut." >&2

echo ""
echo "FERTIG — dein Live-Save liegt jetzt auf GitHub (Branch '$BRANCH')."
echo "Sag Claude Bescheid: 'live save ist da'."
