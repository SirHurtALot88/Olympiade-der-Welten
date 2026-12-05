#!/usr/bin/env bash
# install-live-save-cron.sh — richtet die Push-Crons UND die woechentliche Git-Bereinigung auf
# dem Hetzner-Server ein.
#
#   1. Live-Spielstand alle 10 Minuten nach GitHub (Branch "live-save").
#   2. Bug-Meldungen alle 15 Minuten nach GitHub (Branch "bug-reports").
#   3. Git-Repo-Bereinigung woechentlich (git-repo-aufraeumen.sh) — die elternlosen Force-Push-
#      Commits aus 1./2. haeufen sich sonst lokal als "dangling objects" an (ANLASS 01.09.: 6,8 GB
#      reine Git-Historie bei nur ~200 MB Arbeitsbaum, s. git-repo-aufraeumen.sh).
#   4. Docker-Aufraeumen woechentlich (docker-aufraeumen.sh) — ANLASS 14.11.: 23 GB verwaister
#      Containerd-Reste aus gescheiterten Build-Versuchen, 13 GB davon in Sekunden mit
#      `docker system prune -af` weg, aber nirgends automatisiert. Nur sichere, bereits von Hand
#      erprobte Schritte, siehe docker-aufraeumen.sh.
#
#   5. Server-Alarm (waechter.sh) alle 15 Minuten, Backlog #22 — meldet per ntfy, siehe waechter.sh.
#   6. Sicherungen aufraeumen (sicherungen-aufraeumen.sh) woechentlich, Backlog #26.
#
# Danach ist auf GitHub IMMER dein aktueller Stand UND jede im Spiel gemeldete Sache — ohne dass du
# je wieder etwas tippst. Claude liest beides von dort (siehe docs/BUGFIXING_AGENT.md).
#
# ZWEI AUFRUFARTEN:
#   bash install-live-save-cron.sh                 von Hand: richtet ein und pusht sofort einmal
#   bash install-live-save-cron.sh --ensure-only   aus auto-deploy.sh: still, ohne Sofort-Push
#
# Das `--ensure-only` ist der Grund, warum dieses Skript ueberhaupt zweimal existieren darf: eine
# neue Cron-Zeile hier drin nuetzt nichts, solange niemand das Skript auf dem Server erneut
# ausfuehrt. Genau das ist passiert — die Zeile fuer die Bug-Meldungen kam dazu, auf dem Server lief
# aber weiter die alte Crontab mit nur dem Live-Save, und die Meldungen erreichten GitHub nie.
# Seitdem ruft `auto-deploy.sh` diese Datei bei jedem Deploy auf: neue Zeilen richten sich selbst ein.
#
# Idempotent: mehrfaches Ausfuehren legt keine Duplikate an. Der Auto-Deploy-Cron selbst bleibt
# unangetastet — entfernt werden nur die drei eigenen Zeilen, bevor sie neu geschrieben werden.
set -euo pipefail

ENSURE_ONLY=0
[ "${1:-}" = "--ensure-only" ] && ENSURE_ONLY=1

REPO_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
SAVE_CRON="*/10 * * * * cd $REPO_DIR && bash deploy/hetzner/push-live-save.sh >> /var/log/oly-live-save.log 2>&1"
# Versetzt zur vollen Viertelstunde, damit die beiden Pushes nicht gleichzeitig auf denselben
# Git-Zugang gehen. Meldungen sind selten — 15 Minuten sind reichlich schnell.
BUGS_CRON="7,22,37,52 * * * * cd $REPO_DIR && bash deploy/hetzner/push-bug-reports.sh >> /var/log/oly-bug-reports.log 2>&1"
# Sonntagnacht, abseits jeder Stosszeit. `git gc --prune=now` braucht selbst bei mehreren GB nur
# Sekunden bis wenige Minuten — kein Grund, das haeufiger als woechentlich zu tun.
GC_CRON="10 4 * * 0 cd $REPO_DIR && bash deploy/hetzner/git-repo-aufraeumen.sh >> /var/log/oly-git-gc.log 2>&1"
# 10 Minuten versetzt zur Git-Bereinigung — beide sind in Sekunden bis wenigen Minuten fertig,
# eine Ueberlappung waere ungefaehrlich, aber unnoetig.
DOCKER_CRON="20 4 * * 0 cd $REPO_DIR && bash deploy/hetzner/docker-aufraeumen.sh >> /var/log/oly-docker-aufraeumen.log 2>&1"

# Server-Alarm (Backlog #22): alle 15 Minuten, versetzt zu den Pushes. Ohne OLY_NTFY_TOPIC nur Log.
WAECHTER_CRON="2,17,32,47 * * * * cd $REPO_DIR && bash deploy/hetzner/waechter.sh >> /var/log/oly-waechter.log 2>&1"
# Sicherungen aufraeumen (Backlog #26): sonntags, nach Bereinigung von Repo und Docker.
SICHERUNG_CRON="30 4 * * 0 cd $REPO_DIR && bash deploy/hetzner/sicherungen-aufraeumen.sh --apply >> /var/log/oly-sicherungen-aufraeumen.log 2>&1"

BEFORE="$(crontab -l 2>/dev/null || true)"
AFTER="$(
  printf '%s\n' "$BEFORE" | grep -v -e 'push-live-save.sh' -e 'push-bug-reports.sh' -e 'git-repo-aufraeumen.sh' -e 'docker-aufraeumen.sh' -e 'waechter.sh' -e 'sicherungen-aufraeumen.sh' | sed '/^$/d' || true
  echo "$SAVE_CRON"
  echo "$BUGS_CRON"
  echo "$GC_CRON"
  echo "$DOCKER_CRON"
  echo "$WAECHTER_CRON"
  echo "$SICHERUNG_CRON"
)"

if [ "$BEFORE" = "$AFTER" ]; then
  # Schon auf Stand. Im Deploy-Pfad heisst das: nichts sagen, kein Log-Spam bei jedem Deploy.
  [ "$ENSURE_ONLY" = "1" ] && exit 0
  echo "Crons sind bereits auf Stand — nichts zu aendern."
else
  printf '%s\n' "$AFTER" | crontab -
  echo "Crons eingerichtet:"
  echo "    Live-Save     → alle 10 Minuten nach GitHub (Branch 'live-save')"
  echo "    Bug-Meldungen → alle 15 Minuten nach GitHub (Branch 'bug-reports')"
  echo "    Git-Bereinigung → sonntags 04:10 (git gc --prune=now)"
  echo "    Docker-Aufraeumen → sonntags 04:20 (docker system prune -af, apt-get clean, journalctl --vacuum)"
  echo "    Waechter → alle 15 Minuten (waechter.sh, ntfy ueber OLY_NTFY_TOPIC in .env)"
  echo "    Sicherungen aufraeumen → sonntags 04:30 (neueste 10 + je Monat die neueste)"
fi

if [ "$ENSURE_ONLY" = "1" ]; then
  # Der Deploy soll nicht auf zwei Git-Pushes warten — der Cron holt das binnen Minuten nach.
  exit 0
fi

echo "Aktuelle Crontab:"
crontab -l | sed 's/^/    /'
echo ""
echo "Mache jetzt gleich den ersten Push ..."
bash "$REPO_DIR/deploy/hetzner/push-live-save.sh"
bash "$REPO_DIR/deploy/hetzner/push-bug-reports.sh"
echo ""
echo "Und einmal sofort aufraeumen, statt bis Sonntag zu warten ..."
bash "$REPO_DIR/deploy/hetzner/git-repo-aufraeumen.sh"
bash "$REPO_DIR/deploy/hetzner/docker-aufraeumen.sh"
