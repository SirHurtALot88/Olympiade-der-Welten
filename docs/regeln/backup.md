# Sicherungskopie in der Dropbox

Chris, 12.12.: „Ich arbeite seit über 20 Jahren an der Olympiade, das darf nicht verloren gehen. Ich will eine tägliche Sicherungskopie in meiner Dropbox: alles aus GitHub und vom Server. Dann haben wir es in GitHub, Dropbox und auf dem Hetzner-Server.“

Das Skript `deploy/hetzner/backup-dropbox.sh` läuft **auf dem Server** täglich per Cron und lädt per `rclone` in die Dropbox (Remote `dropbox:`, Ordner `Olympiade-Backup/`). Es ändert nichts am Spiel und am Repo; die App läuft währenddessen weiter.

## Was gesichert wird

| Teil | Wie | Ablage in `Olympiade-Backup/` | Aufbewahrung |
|---|---|---|---|
| GitHub komplett (alle Branches, Tags, auch `live-save`, `bug-reports`, `kommentar-audio-pool`, `pm-waechter`) | Bare-Mirror (`git clone --mirror`, danach `git remote update --prune`), inkrementell per `rclone sync` | `github-mirror.git/` | immer der letzte Stand |
| GitHub als Einzeldatei | sonntags `git bundle create --all`, geprüft mit `git bundle verify` | `woechentlich/JJJJ-MM-TT_oly-github.bundle` | 4 Wochen (`OLY_BACKUP_WOCHEN_BEHALTEN`) |
| Spielstand | alle SQLite-Dateien aus Volume `oly-data` per `VACUUM INTO` im Container (WAL-sicher, nie roh kopiert), `quick_check`, zstd, SHA-256-Liste | `taeglich/JJJJ-MM-TT/db/` | 14 Tage täglich, 12 Monate je 1 Stand (`monatlich/JJJJ-MM/`) |
| Übrige Daten | Rest von `oly-data`, Volume `oly-bug-reports`, `lec-data` (ohne die SQLite-Datei) als tar.zst; die LEC-Datenbank `lec.sqlite` kommt seit 18.12. konsistent per `VACUUM INTO` (Prisma im Container `lec-app`, `quick_check`, zstd, SHA-256) nach `db/` | `taeglich/…/volumes/` | wie Spielstand |
| Konfiguration | `deploy/hetzner/.env`, compose, Caddyfile, Crontab, `~/.oly-backup.env` und die Zugänge `zugaenge.json` (Passwort-Hashes, Mail-Adressen; nie unverschlüsselt) als **verschlüsseltes** `konfig.tar.gpg` (gpg AES256); ohne Passphrase-Datei wird nichts Unverschlüsseltes hochgeladen | `taeglich/…/konfig/` | wie Spielstand |
| Status | `LETZTES-BACKUP.txt` (Status, Datum, Server-Stand, Größen, Fehler) | Wurzel | überschrieben |

Nicht gesichert: der Medien-Cache (`oly-media-cache`, erzeugbar), Docker-Images, Caddy-Zertifikate (holt Caddy neu).

Aufbewahrung nach dem Datum im Namen. Sie läuft nur nach einem fehlerfreien Lauf, damit nie alte Sicherungen fallen, ohne dass neue da sind.

**Platz in der Dropbox (Schätzung):** Mirror etwa 3 bis 4 GB, vier Bundles etwa 12 bis 14 GB, Spielstand-Snapshots (14 + 12) etwa 1 bis 2 GB, zusammen **etwa 17 bis 20 GB**. Wird es zu eng: `OLY_BACKUP_WOCHEN_BEHALTEN=2` in `/root/.oly-backup.env`. Jedes Bundle ist so groß wie das ganze Repo, deshalb Standard 4 statt 8 Wochen (der Mirror ist ohnehin jeden Tag vollständig).

## Tagesfassungen des Spielstands auf GitHub (28.12.)

Unabhängig von der Dropbox. `live-save` hat immer nur die neueste Fassung; `deploy/hetzner/push-live-save.sh` legt zusätzlich je Tag (deutsche Zeit) die erste gute Fassung unter `refs/save-tage/JJJJ-MM-TT` ab und behält die letzten 7. Läuft über den vorhandenen Cron, nichts einzurichten.

- **Gut** heißt: SQLite-Schnellprüfung bestanden und mindestens ein Spielstand darin. Sonst entsteht keine Tagesfassung und nichts Altes wird gelöscht. Einen inhaltlich falschen, aber technisch heilen Stand erkennt die Prüfung nicht.
- Tage ohne Änderung zählen nicht: es sind die letzten 7 Tage, an denen sich etwas getan hat.
- Platz: höchstens 7 × rund 21 MB auf GitHub. Keine Geschichte, ein Klon lädt sie nicht mit (der Dropbox-Mirror und das Bundle schon).
- Sie sind so öffentlich wie `live-save` und das Repo, nur eben 7 Tage lang.

Ansehen (auf irgendeinem Rechner mit dem Repo, ändert nichts am Server), Datum aus der Liste einsetzen:

```sh
git ls-remote origin 'refs/save-tage/*'
git fetch origin refs/save-tage/2026-12-28
git show FETCH_HEAD:data/online-saves/hetzner-live.sqlite.gz > /tmp/tag.sqlite.gz
gunzip -c /tmp/tag.sqlite.gz > /tmp/tag.sqlite
OLY_APP_SQLITE_PATH=/tmp/tag.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run dev
```

Der letzte Befehl startet das Spiel lokal auf dieser Kopie. **Zurückgespielt wird nie von Hand und nie ohne Chris** (nur über `pull-repaired-save.sh`, siehe „Wiederherstellen“).

## Einrichtung durch Chris (einmalig)

Auf dem Mac (rclone ist dort nur für den Browser-Login nötig):

```sh
brew install rclone
rclone authorize "dropbox"
```

Der Browser öffnet sich, Dropbox freigeben; im Terminal erscheint ein Token als `{"access_token":…}`. Diesen Block komplett kopieren.

Auf dem Server (`ssh root@135.181.102.2`):

```sh
curl https://rclone.org/install.sh | bash
rclone config
```

Dort: `n` (New remote), Name `dropbox`, Storage `dropbox`, Client-ID und Secret leer lassen, bei „Edit advanced config“ `n`, bei „Use web browser to automatically authenticate“ `n`, beim Aufruf „config_token>“ den kopierten Block einfügen, dann `y` und `q`.

```sh
rclone lsd dropbox:
apt-get install -y gnupg
umask 077
openssl rand -base64 33 > /root/.oly-backup-passphrase
cat /root/.oly-backup-passphrase
```

Die ausgegebene Passphrase **zusätzlich im Passwortmanager ablegen**: ohne sie ist `konfig.tar.gpg` nicht lesbar, und die Datei auf dem Server verschwindet im Ernstfall mit dem Server. Wer die Konfiguration nicht sichern will: in `/root/.oly-backup.env` die Zeile `OLY_BACKUP_KONFIG=aus` eintragen.

Probelauf mit Bundle (der erste Lauf lädt viele GB hoch und dauert lange; im Hintergrund starten und das Log lesen):

```sh
cd /root/Olympiade-der-Welten
git pull --ff-only
nohup bash deploy/hetzner/backup-dropbox.sh --bundle >/dev/null 2>&1 &
tail -f /var/log/oly-backup.log
```

Cronjob täglich 04:17 (`crontab -e`, diese eine Zeile anhängen):

```
17 4 * * * /root/Olympiade-der-Welten/deploy/hetzner/backup-dropbox.sh >/dev/null 2>&1
```

Prüfung:

```sh
rclone ls dropbox:Olympiade-Backup
rclone cat dropbox:Olympiade-Backup/LETZTES-BACKUP.txt
tail -n 30 /var/log/oly-backup.log
```

Ordner: ohne Angabe liegt der Arbeitsordner (Mirror, Zwischenablage) auf dem Hetzner-Volume unter `/mnt/HC_Volume_106761772/oly-backup`; bei „No space left“ zuerst `df -h /mnt/HC_Volume_106761772`. Der Git-Zugang zu GitHub ist der gespeicherte (`credential.helper store`), wie bei `auto-deploy.sh`; Tokens stehen nie im Skript.

Optionen (alle in `/root/.oly-backup.env`, nicht im Repo): `OLY_BACKUP_REMOTE`, `OLY_BACKUP_ARBEITSDIR`, `OLY_BACKUP_KONFIG`, `OLY_BACKUP_WOCHEN_BEHALTEN`, `OLY_BACKUP_TAGE_BEHALTEN`, `OLY_BACKUP_MONATE_BEHALTEN`, `OLY_BACKUP_MELDEN_BEFEHL` (Platzhalter: ein eigenes Skript außerhalb des Repos, das bei Fehlern mit dem Text als `$1` läuft, z. B. für eine Mail oder Push-Nachricht). Kopf von `backup-dropbox.sh` listet alle. Exit-Code 1 bei jedem Fehler; Fehlerschritte stoppen die übrigen nicht.

## Wiederherstellen

Repo aus dem Mirror oder dem Bundle (auf jedem Rechner mit git und rclone):

```sh
rclone copy dropbox:Olympiade-Backup/github-mirror.git ~/oly-mirror.git
git clone ~/oly-mirror.git ~/Olympiade-der-Welten
```

oder aus dem Bundle:

```sh
rclone copy dropbox:Olympiade-Backup/woechentlich ~/oly-bundles
git clone ~/oly-bundles/JJJJ-MM-TT_oly-github.bundle ~/Olympiade-der-Welten
```

Danach `git remote set-url origin https://github.com/SirHurtALot88/Olympiade-der-Welten.git`. Alle Branches stehen als `origin/…`; weitere lokale Branches mit `git branch <name> origin/<name>`.

Spielstand: Snapshot holen und entpacken, dann **nur** über `deploy/hetzner/pull-repaired-save.sh` auf den Server zurückspielen (WAL-Dateien, nie die Hauptdatei von Hand tauschen):

```sh
rclone copy dropbox:Olympiade-Backup/taeglich/JJJJ-MM-TT/db /tmp/oly-wieder
zstd -d /tmp/oly-wieder/oly-app.sqlite.zst
sha256sum /tmp/oly-wieder/oly-app.sqlite
```

Die Summe steht in `PRUEFSUMMEN.txt` im Snapshot. Zurück auf den Server geht es nur so, wie `pull-repaired-save.sh` es vorsieht: die entpackte Datei als `data/online-saves/hetzner-live-repariert.sqlite.gz` (gzip) auf den Branch `save-repariert` committen und pushen, dann auf dem Server `bash deploy/hetzner/pull-repaired-save.sh --pruefen` und danach ohne `--pruefen`. Das Skript sichert zuerst den bisherigen Stand (`--zurueck` nimmt ihn wieder).

Konfiguration entschlüsseln:

```sh
rclone copy dropbox:Olympiade-Backup/taeglich/JJJJ-MM-TT/konfig /tmp/oly-konfig
gpg --decrypt /tmp/oly-konfig/konfig.tar.gpg | tar -xf - -C /tmp/oly-konfig
```

## Getestet (12.12., im Container, rclone-Remote vom Typ `local`)

Mirror, Bundle (`verify` und Klon), Spielstand mit WAL, Verschlüsselung und Entschlüsselung, Aufbewahrung über 13 simulierte Monate, Sperre per `flock`, Fehlerfall (kaputte Repo-URL: Exit 1, übrige Schritte laufen, Aufbewahrung ausgelassen). Nicht getestet ohne Server: der Docker-Pfad (`VACUUM INTO` im Container, `docker compose cp`, tar der Volumes) und die echte Dropbox; der erste Lauf auf dem Server ist die Abnahme.
