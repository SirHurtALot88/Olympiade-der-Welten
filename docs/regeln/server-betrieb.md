# Server, Spielstände, Deploy, Betrieb

Fachregeln aus der Wurzel-`CLAUDE.md`, wörtlich übernommen (Auslagerung 05.12.). Lesen: bei jedem Zugriff auf Server, Spielstände, Meldungen, Deploy oder Speicherplatz.
Überholtes und Verlauf stehen in `docs/CLAUDE-ALT.md`.

## Der Server ist die einzige Quelle

Die Olympiade läuft **ausschließlich** auf dem Hetzner-Server. Nichts wird lokal gespielt,
nichts lokal gespeichert. Wer über „den Spielstand" redet, meint den auf diesem Server.

| | |
|---|---|
| Server | `OlympiadeServer` (Hetzner) |
| IPv4 | `135.181.102.2` |
| IPv6 | `2a01:4f9:c012:9009::` |
| Benutzer | `root` |
| App-URL | `https://olympiade.duckdns.org/foundation` |
| Healthcheck | `https://olympiade.duckdns.org/api/health` |
| Repo auf dem Server | `/root/Olympiade-der-Welten` |
| Spielstand im Container | `/app/data/persistence/oly-app.sqlite` (Volume `oly-data`) |
| Compose-Datei | `deploy/hetzner/docker-compose.yml` |
| Dienst | `oly-app` |

```sh
ssh root@135.181.102.2
```

Der Zugang selbst (Schlüssel/Passwort) liegt bei Chris, nicht im Repo. Ebenso `deploy/hetzner/.env`
mit Domain und Login-Geheimnissen — die Datei ist absichtlich nicht versioniert.

**Per SSH kommen Agenten nicht an den Server, per HTTPS inzwischen schon** — nachgemessen am 14.10.:
kein `ssh` im Container und Port 22 nicht erreichbar, aber die Netzwerk-Policy der Umgebung steht jetzt
auf „alle Domains“, und `https://olympiade.duckdns.org/api/health` antwortet mit 200 (früher `403 CONNECT
tunnel failed`). **Vor jeder Aussage „komme nicht ran“ neu messen**, statt diesen Absatz zu glauben.
Die App selbst (Foundation, Kartenschmiede) steht hinter `/login`.

### Eigene Passwörter der Mitspieler

Chris, 27.12.: Die Mitspieler legen ihr Passwort selbst fest und geben dabei eine Mail-Adresse an. **Das Repo ist öffentlich:**
Startpasswörter und wessen Anmeldung offen ist, gehören nie in Code, Doku, Commit oder PR.

- **Pflicht:** Für alle außer Chris reicht das Passwort aus der `.env` nicht (mehr), weder im Browser noch beim
  PC-Abgleich. Ohne eigenes Passwort gibt es keine Anmeldung und keine gültige Sitzung.
- Chris öffnet in den Einstellungen (Spielregeln, „Anmeldung der Mitspieler“) je Person die Anmeldung und tippt dabei ein
  neues Startpasswort ein. Offen 24 Stunden oder bis das eigene Passwort samt Mail gesetzt ist; „Schließen“ macht sie sofort
  zu, ebenso zehn Fehlversuche für das Konto. Die Liste zeigt, wann das Startpasswort benutzt und wann das eigene gesetzt wurde.
- Vergessen: Chris öffnet erneut. Mailversand gibt es noch nicht.
- **Mein Passwort ändern** (27.12.): jede angemeldete Person in den Einstellungen, Reiter „Mein Passwort“ (altes, neues
  zweimal). Danach enden ihre anderen Anmeldungen samt PC-Spiel; Fehlversuche bremst die Anmelde-Bremse. Hat Chris ein
  eigenes, gilt `OLY_USER_CHRIS_PASSWORD` nicht mehr.
- **Rückweg, falls Chris sich aussperrt** (nur Serverbesitzer): in `deploy/hetzner/.env` bei `OLY_USER_CHRIS_PASSWORD` ein
  **neues** Passwort eintragen (das unveränderte alte bleibt ungültig), dann
  `docker compose -f deploy/hetzner/docker-compose.yml up -d oly-app`. Damit gilt das neue aus der `.env`, bis er wieder ein
  eigenes setzt; alle Sitzungen von vorher enden. Angemeldete PC-Spiele enden erst, wenn er danach wieder ein eigenes setzt
  (bei Verdacht auf Fremdzugriff also gleich tun). Nie wieder einen früheren Wert in die `.env` eintragen. **Die Datei
  `zugaenge.json` dafür nicht löschen:** ohne sie (auch nach Verlust des Volumes oder einer alten Sicherung) gilt wieder, was
  in der `.env` steht.
- Ablage nur `zugaenge.json` neben der SQLite (Volume `oly-data`): scrypt-Hashes und Mail, nie Klartext, nie im Spielstand.
  Die Sicherung nimmt sie nur verschlüsselt mit (`backup.md`). Datei beschädigt: niemand kommt hinein (auch Chris nicht); aus der
  Sicherung zurückholen, sonst die Datei weglegen und vorher in der `.env` ein neues Passwort für Chris eintragen.
- **Kein Agent meldet sich mit einem Mitspieler-Konto an.** Ansehen geht mit dem Prüfer-Token. Braucht ein Live-Test
  Schreibzugriff, fragt der Agent vorher Chris; dabei angelegte Testabende der Kartenschmiede wieder löschen
  (`DELETE /api/kartenschmiede/spielstaende/<id>`), sonst kann eine spätere Map sie übernehmen.

Die Spielstände der Olympiade selbst kommen weiter über GitHub, siehe unten.

**Befehle für Chris immer ohne nachgestellte `#`-Kommentare schreiben.** Seine Shell ist zsh, und
die behandelt `#` interaktiv nicht als Kommentar — eine Zeile wie `befehl   # erklaerung` scheitert
mit `command not found: #`. Erklärungen gehören in den Fließtext, nicht in die Befehlszeile.

**Gefundene Fehler sofort beheben oder in `docs/design/offene-punkte-backlog.md` eintragen (Chris, 30.11.).**

## An die Spielstände kommen

Der Server pusht seine **komplette** SQLite (also alle Spielstände) per Cron auf den Branch
`live-save`:

```sh
git fetch origin live-save
git show origin/live-save:data/online-saves/hetzner-live.sqlite.gz > /tmp/abbild.gz
gunzip -c /tmp/abbild.gz > /tmp/abbild.sqlite
```

Danach zeigt man die Werkzeuge über `OLY_APP_SQLITE_PATH` auf die **Kopie**:

```sh
OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/e2e-saisonende-am-save-abbild.ts
```

Der SessionStart-Hook (`.claude/hooks/session-start.sh`) macht genau das automatisch, wenn der
lokale Store leer ist. Ein Store, in dem schon Spielstände liegen, wird **nie** überschrieben.

**Sicherung nur bei Änderung (28.12.):** `push-live-save.sh` läuft weiter alle 10 Minuten, packt und pusht aber nur, wenn sich die
Datenbank seit dem letzten erfolgreichen Push geändert hat (Merker `/var/lib/oly-deploy/live-save-stand`), sonst höchstens stündlich
ein Lebenszeichen. Von Hand im Terminal gestartet pusht es immer. Der JSON-Export im Server ist aus (`OLY_AUTO_EXPORT_SAVES=0` in der
compose-Datei); er war keine Sicherung aus einer dieser Anleitungen und lag im Container, also bis zum nächsten Deploy.

`data/online-saves/manifest.json` (JSON-Exporte auf `main`) ist der ältere, zweite Weg und nur noch
Rückfall. Er trug über die gesamte Historie nur Smoke- und Audit-Saves, nie einen echten Stand.

## `npm run dev` lokal: Auto-Export abschalten, sonst pusht er auf `main`

Gefunden 16.11. bei einem visuellen Arena-Audit: `npm run dev` startet standardmäßig
`lib/persistence/online-save-auto-export.ts`, und dieser Mechanismus **committet lokale
Spielstände und pusht sie auf `main`** — genau das, was der Abschnitt oben als "nichts wird lokal
gespielt, nichts lokal gespeichert" ausschließt. Bei diesem Fund baute er tatsächlich einen Commit
("chore(daten): auto-export N Save(s)") und versuchte zu pushen; nur ein fehlgeschlagener Rebase hat
ihn aufgehalten, und das Skript hat den Commit danach selbst zurückgenommen — verlassen sollte man
sich darauf nicht.

**Jede Session, die die App lokal mit einem Dev-Server startet** (Browser-Sichtprüfung, Screenshots,
manuelles Durchklicken), setzt deshalb vorher:

```sh
OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npm run dev
```

## API: Anmeldepflicht und gzip (07.12.)

Seit dem Stabilitäts-Durchlauf (`docs/design/stabilitaet-07-12.md`): Mit `OLY_AUTH_ENABLED=1` beantwortet `proxy.ts` jede
`/api/`-Anfrage ohne gültige Sitzung mit 401 (frei: `/api/auth/*`, `/api/health`); vorher lieferte die API live den ganzen
Spielstand ohne Login. `server.ts` packt `/api/`-JSON mit gzip (Spielstand 15 MB → 1,8 MB). Rückwege nur Server:
`OLY_API_LOGIN=aus`, `OLY_API_GZIP=aus`.

## Anmeldung: Bremse für Fehlversuche (22.12.)

`lib/auth/anmelde-bremse.ts`: nach 5 Fehlversuchen je Konto und Herkunft wächst die Pause (5 s, 10 s, …, höchstens 5 Minuten), dazu Grenzen je Herkunft (15) und je Konto (40, Pause höchstens 1 Minute). Keine dauerhafte Sperre; nach 1 Stunde Ruhe oder einem Neustart ist alles vergessen. Ein Gerät, das sich schon einmal angemeldet hat, zählt für sich. Die Herkunft kommt aus `x-forwarded-for` von Caddy: **kommt ein weiterer Proxy davor, muss `herkunftAus` angepasst werden**, sonst zählen alle gemeinsam. Der Prüfer-Zugang (Bearer-Token) läuft nicht über die Anmeldung.

## Teil-Speichern: Merken schickt nur die Änderung (24.12.)

Ändern sich nur die Merkliste, die Kauf- und Scoutliste oder die Verkaufsmarken, schickt der Browser nur diese Zeilen an
`POST /api/singleplayer-state/teil` statt den ganzen Spielstand (`lib/foundation/teil-speichern.ts`). Der Server wendet sie auf
seinen Stand an und speichert; im Zwei-Spieler-Raum ist das der einzige Weg für diese Listen (der volle PUT wird dort abgelehnt).
Jede andere Änderung geht weiter den alten Weg. Rückweg nur Server: `OLY_TEIL_SPEICHERN=aus` (im Raum geht Merken dann wieder
verloren). Neue Liste dazunehmen: `TEIL_LISTEN`, und der Test `tests/teil-speichern.test.ts` muss Browser und Server gleich sehen.

## Spielstand-Schutz (24.12.)

Jedes Speichern prüft, ob der gelesene Stand noch der gespeicherte ist, auch allein; die Schreib-Transaktion prüft noch einmal gegen andere Prozesse; ein abgebrochener gebündelter Ablauf (`gesammeltSpeichern`) soll nichts schreiben; ein Klick im Angebots-Weg schreibt einmal (nur bei `scharf`, sonst wie bisher bis zu drei Mal). Code: `lib/persistence/spielstand-schutz.ts`. Schalter `OLY_SPIELSTAND_SCHUTZ`: leer = `beobachten` (es wird nichts zusätzlich abgewiesen oder verworfen, nur protokolliert), `scharf` (abweisen/verwerfen; erst nach einer Saison ohne Fehlalarm und mit Chris' bzw. PM-Freigabe), `aus` (wie vorher). Im gemeinsamen Raum wird ein veralteter Stand in allen Stufen abgewiesen. Protokoll: `[spielstand-schutz]` im Server-Log und `spielstand-schutz.log` neben der Datenbank (übersteht Neustarts); `/api/health` → `spielstandSchutz` zeigt Stufe, Anzahl und den letzten Fall.

**Browser mit altem Stand (31.12., `lib/foundation/server-version.ts`):** Der Browser übernimmt eine neue Versionsnummer nur, wenn der Server vor seinem Schreiben nicht weiter war als er (`uebernimmServerVersion`); sonst lädt er nach. Wer im Browser-Code `saveVersion` aus einer Antwort setzt, nimmt diese Funktion (Wächter `tests/server-version.test.ts`). Zusätzlich weist `PUT /api/singleplayer-state` einen Stand ab, dem ein Transfer-Eintrag oder der Saisonwechsel des Servers fehlt. Diese Prüfungen gelten in allen Stufen von `OLY_SPIELSTAND_SCHUTZ`; Rückweg `OLY_BROWSER_STAND_SCHUTZ=aus` (ein offenes Fenster übernimmt ihn nach wenigen Sekunden; die Draft-Prüfung bleibt).

## PC-Abgleich (24.12.)

Schalter `OLY_PC_ABGLEICH` (leer = aus, `an` = dieser Server verleiht Spielstände an den PC). Alles Weitere: `docs/regeln/pc-abgleich.md`.

## Nur Änderungen nachladen (24.12.)

Der kompakte Spielstand für den Browser kommt mit einer Kennung (Prüfsumme des Inhalts). Beim nächsten Laden nennt der Browser sie
(`?stand=`), der Server schickt nur die Teile mit anderer Prüfsumme (`lib/persistence/stand-delta/`); der Server merkt sich dafür nur
Prüfsummen, keine alten Stände. Kennt er die Kennung nicht (Neustart) oder passt die Änderung nicht zum Stand im Browser, wird
vollständig geladen. Zusage (Test `tests/stand-delta.test.ts`): zusammengesetzt = vollständig geladen, zeichengleich, je Mitspieler
gefiltert. Rückweg nur Server: `OLY_SPIELSTAND_DELTA=aus`.

## Spielstand gepackt ablegen (O25, 13.12.)

`season_states` (der große Spielstand-Blob, 9 bis 17 MB) kann gepackt in SQLite liegen (etwa ein Zehntel). Standard seit 14.12. gepackt
(Schritt 2 erledigt; Schalter `OLY_BLOB_ABLAGE`, leer oder `gz` = packen), Rückweg `OLY_BLOB_ABLAGE=text`; jede Zeile trägt ihre Form selbst, Lesen versteht immer
beides. Eigene SQL-Abfragen auf `season_states.payload_json` über `lib/persistence/blob-ablage.ts` (Python: `gzip.decompress` bei `bytes`).
Nie auf ein Image von vor dieser Änderung zurückgehen, solange gepackte Zeilen liegen. Messung und Plan: `docs/design/spielstand-verkleinern-13-12.md`.

**Tempo am Spieltag (24.12.):** Gepackt wird mit Stufe 1 (rund halbe Packzeit, Zeile etwa 20 % größer); `OLY_BLOB_ABLAGE=gz6` = alte Stufe. Aufstellung abgeben
und die direkte Buchung (Quick-Sim bzw. ohne Zuschauen) schreiben den Spielstand einmal statt vier- bzw. dreimal (`OLY_SPIELTAG_BUENDELN=aus` = Rückweg).
Messen: `scripts/miss-spieltag-ablauf.mjs` gegen einen lokalen Produktionsbau auf einer Kopie (auf 2 Kerne begrenzen: `taskset -c 0,1`).
Inhalt statt Ablage: vergangene Saison-Rückblicke geben ihre Einzelzeilen ab (`OLY_RUECKBLICK_KOMPAKT=alt` als Rückweg), `docs/regeln/rueckblick-kompakt.md`.

**Entwicklungsverlauf kompakt (31.12.):** `playerProgressionEvents` in `game_metadata` steht nur noch mit den geänderten Werten
(`lib/persistence/verlauf-ablage.ts`), beim Laden entsteht Zeichen für Zeichen dieselbe Liste. Rückweg `OLY_VERLAUF_ABLAGE=voll`
(der nächste Speichervorgang stellt zurück). **Nie auf ein Image von vor dieser Änderung zurückgehen**, ohne vorher `voll` zu setzen und jeden
Spielstand einmal speichern zu lassen. Eigene SQL-Abfragen auf das Feld über `entpackeVerlauf`.

**Alte Spielstände löschen (Chris, 13.12.: „alles außer CF1 kann weg“):** `bash deploy/hetzner/alte-spielstaende-loeschen.sh` (ohne Schalter nur Liste,
`--apply` sichert, hält die App an, löscht über `deleteSaves`, entfernt Zeiger anderer Besitzer auf gelöschte Stände, `VACUUM`; `--zurueck`
spielt die Sicherung ein). An der Kopie des Abbilds: Datei 240 MB → 33 MB. Läuft erst, wenn das Image `scripts/loesche-alte-spielstaende.ts` enthält.

Lokale Prod-Starts für Prüfläufe zusätzlich mit `OLY_FEHLERPROTOKOLL=aus` (sonst schiebt der lokale Server Auto-Fehlermeldungen
auf den Branch `bug-reports`) und, wenn der Arena-Vorlauf über Chromium laufen soll,
`OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium_headless_shell-1243/chrome-headless-shell-linux64/chrome-headless-shell`.

**Saison-Archiv (seit 22.12.):** abgeschlossene Saisons liegen je Saison in der Tabelle `season_archiv`, nicht mehr im Hauptspielstand (Stempel `archivSaisons`, Rückweg `OLY_ARCHIV=alt`). **Nach dem ersten Archivieren kein einfaches Zurück auf eine ältere Version**; davor sichert die App die Datenbank selbst nach `data/persistence/sicherungen/`: `docs/regeln/archiv-saisons.md`.

## An Chris' In-Game-Meldungen kommen

Dieselbe Mechanik, anderer Branch: der Server pusht jede über die Flagge im Spiel abgeschickte
Meldung nach `bug-reports`. **Dafür muss Chris nichts tun** — nicht kopieren, nicht weiterleiten.

```sh
git fetch origin bug-reports
git ls-tree -r --name-only origin/bug-reports
git show origin/bug-reports:data/bug-reports/<datei>.json
```

Jede Meldung ist eine JSON-Datei mit `note` (Chris' Text), `page.view` (wo er stand), `game`
(Spielstand, Saison, Spieltag) und `createdAt`. Der Dateiname trägt den Zeitstempel, `ls-tree`
liefert sie also schon sortiert.

**Vor jeder Runde einmal lesen.** Die Tickets, die sonst mühsam aus Chats zusammengesucht werden,
stehen hier vollständig und mit Kontext — inklusive der Ansicht, in der er den Fehler gesehen hat.
Ausführlicher: `docs/BUGFIXING_AGENT.md`.

## Zuerst prüfen: spiegelt der Server überhaupt noch?

```sh
npx tsx scripts/pruefe-spiegel-frische.ts
```

Beide Spiegel (`live-save`, `bug-reports`) hängen an Crons **auf dem Server**. Fallen die aus,
schlägt nichts fehl — es passiert nur nichts mehr, und zwar lautlos. Am 19.08. stellte sich heraus,
dass beide seit dem 14.08. standen: fünf Tage lang war das neueste „aktuelle" Abbild fünf Tage alt,
und keine In-Game-Meldung erreichte GitHub.

**Ein veraltetes Abbild sieht aus wie ein gültiger Spielstand.** Wer darauf misst, misst die
Vergangenheit und hält sie für die Gegenwart. Der SessionStart-Hook fährt die Prüfung deshalb bei
jedem Start — auch dann, wenn er den Import überspringt.

Beheben kann das nur Chris auf dem Server. Dafür gibt es **einen** Befehl statt fünf:

```sh
ssh root@135.181.102.2
cd Olympiade-der-Welten && bash deploy/hetzner/spiegel-reparieren.sh
```

Das Skript prüft Crontab, Cron-Dienst, Deploy-Stand und Logs, richtet die Crons neu ein und
spiegelt einmal sofort. Es zerstört nichts — nur mit `--deploy-loesen` fasst es den Arbeitsbaum an,
und auch dann sagt es vorher, was es wegwirft.

## Etwas auf den Server zurückspielen

Nur über `deploy/hetzner/pull-repaired-save.sh` — **nicht** von Hand. Der Grund ist WAL: neben
`oly-app.sqlite` liegen `-wal` und `-shm`, die zur alten Datei gehören. Tauscht man nur die
Hauptdatei, schreibt SQLite beim Start die alte WAL auf den neuen Stand; bestenfalls ist der alte
Stand zurück, schlimmstenfalls ist die Datenbank kaputt. Das Skript sichert vorher, hält die App an,
räumt WAL/SHM weg und kann mit `--zurueck` alles rückgängig machen.

## Kader auffüllen, wenn ein Kauflauf abgebrochen ist

Ein Fehler beim Saisonstart konnte den KI-Kauflauf auf halber Strecke stehen lassen: die Sperre
`skipIfExistingMarketTransfers` fragte nur „existiert IRGENDEIN Transfer dieser Saison?" und stieg
dann für die **ganze Liga** aus. Teams blieben auf ihrem Minimum stehen, und auch ein erneuter Klick
auf „KI picken" tat nichts. Der Code ist repariert — ein **bestehender** Spielstand holt das aber
nicht von selbst nach, weil das Kauffenster der Saison durch ist.

```sh
ssh root@135.181.102.2
cd Olympiade-der-Welten && bash deploy/hetzner/kader-auffuellen.sh
```

Ohne Schalter gibt es **nur den Bericht**, die App läuft weiter. `--apply` fährt den Kauf wirklich
(sichert vorher nach `/root/oly-save-sicherungen/`, hält die App an, setzt Besitzrechte zurück),
`--zurueck` dreht auf die letzte Sicherung zurück. Gekauft wird über denselben Produktionspfad, den
das Spiel selbst nimmt — keine zweite Kauflogik.

## Regel in einem laufenden Spiel vor Spieltag 1 einschalten

Regeln mit „nur neue Spiele“ bleiben in laufenden Spielen auf `alt`. Solange in der laufenden Saison kein Spieltag gewertet ist, kann man sie
nachträglich einschalten: `bash deploy/hetzner/regel-einschalten.sh --save <saveId> --regel charakter,leiden-behandlung` (Trockenlauf auf einer
Kopie, die App läuft weiter), mit `--apply` wirklich (sichert vorher, hält die App an), `--zurueck` setzt die letzte Sicherung ein. `--liste`
zeigt die Namen der Regeln. Geändert wird nur der Stempel der genannten Regel (Kern `scripts/regel-einschalten.ts`).

## Deploy

`deploy/hetzner/auto-deploy.sh` pollt per Cron `main` und baut bei neuen Commits neu. Er zieht mit
`--ff-only`; ein liegengebliebener lokaler Commit im Server-Repo blockiert ihn deshalb dauerhaft.
Logs: `tail -f /var/log/oly-deploy.log`.

**Nach `main` vorerst nur per Squash (29.12., Paket 32).** `auto-deploy.sh` sucht den Image-Commit seit diesem Fix mit
`git log --first-parent`. Ohne das lieferte Git bei einem Merge-Commit den Branch-Commit ohne Image, und der Server blieb
stehen. **Bis `/api/health` → `commit` zeigt, dass der Server diesen Fix hat, keine Merge-Commits.** Von Hand austauschen
muss niemand etwas: das Skript liegt im Server-Repo, kommt mit dem `git merge --ff-only` selbst mit und wirkt ab dem
nächsten Cron-Lauf.

**Der Server baut oly-app nicht mehr selbst (29.11.).** Mit 3,7 GB RAM scheiterte `next build` seit 23.11. an `ERR_WORKER_OUT_OF_MEMORY`
(Chris: nicht mehr als 4 GB, größere Server sind zu teuer). Stattdessen baut `.github/workflows/oly-image.yml` bei jedem Push auf `main` das
Image und schiebt es nach `ghcr.io/sirhurtalot88/olympiade-der-welten/oly-app` (Tags `main`, `sha-<commit>`); `auto-deploy.sh` zieht
`sha-<commit>` per `docker compose pull` und startet neu. Ist das Image noch nicht da, probiert der nächste Cron-Lauf es erneut (bis 20 Minuten,
kein Fehlversuch). Rückfall: `OLY_DEPLOY_LOKAL_BAUEN=1` in `deploy/hetzner/.env` baut wieder lokal. `NEXT_PUBLIC_*`-Schalter kommen jetzt aus
GitHub-Repository-Variablen (`vars.OLY_…`). Einmalig für Chris: Paket auf public stellen. Alles Weitere:
`docs/design/deploy-ghcr-29-11.md`.

**LEC (lec-app) ebenso seit 07.12.2026.** Vorher baute der Server LEC bei jedem LEC-Merge selbst (`npm ci` + `next build`, gut 3,5 Minuten
Volllast); LEC und Olympiade waren dann spürbar langsam. Jetzt baut `.github/workflows/lec-image.yml` bei Pushes auf `apps/LEC/**` das Image
`ghcr.io/sirhurtalot88/olympiade-der-welten/lec-app` mit Tag `sha-<letzter Commit unter apps/LEC>`; `auto-deploy.sh` rechnet denselben Commit
aus, zieht per `docker pull`, setzt `:main` darauf und erzeugt den Container neu. Eigener Stand in `/var/lib/oly-deploy/lec-app-gebaut`, Warten
bis 20 Minuten, danach (oder bei „denied“, Paket privat) baut der Server einmal selbst; Fehlschlag höchstens stündlich neu. Rückfall:
`OLY_DEPLOY_LEC_LOKAL_BAUEN=1` in `deploy/hetzner/.env`. Einmalig für Chris: Paket `lec-app` auf public stellen.

## „Spieltag abschließen“ im Nebenlauf (23.12.)

Nach dem Buchen der zweiten Disziplin rechnet der Server den Abschluss in einem eigenen Kindprozess vor (`lib/season/abschluss-nebenlauf.ts`), auch zur Saisonmitte und am Saisonende; geschrieben wird erst beim Klick und nur, wenn der Stand seither gleich ist, sonst wird neu gerechnet. Die Oberfläche zeigt währenddessen den Schritt. Rückweg `OLY_ABSCHLUSS_NEBENLAUF=aus`; `OLY_ABSCHLUSS_VORRECHNEN=aus` rechnet erst beim Klick. Der Kindprozess läuft als eine zusammengebaute Datei (`.next/abschluss-kind.cjs`, baut `npm run build` über `scripts/baue-abschluss-kind.mjs`; Rückweg `OLY_ABSCHLUSS_KIND_BUENDEL=aus`, dann über `tsx`). Unter 1000 MB freiem Speicher (Saisonmitte: 1200 MB, letzter Spieltag: 1500 MB) gilt der alte Weg; unter 1300 MB rechnet er sparsam, und fällt der freie Speicher während der Rechnung unter 150 MB, wird er beendet (`OLY_ABSCHLUSS_NEBENLAUF_ABBRUCH_FREI_MB`) (`OLY_ABSCHLUSS_NEBENLAUF_MIN_FREI_MB` setzt beide Grenzen); der Kindprozess ist auf 1024 MB Heap gedeckelt (`OLY_ABSCHLUSS_NEBENLAUF_MAX_HEAP_MB`). Dauer, Gründe für den alten Weg und Neuberechnungen stehen als `[abschluss-nebenlauf]` im Server-Log, `/api/health` zeigt den freien Arbeitsspeicher (`arbeitsspeicher`) und Weg, Dauer und Grund des letzten Abschlusses (`letzterAbschluss`). Derselbe Kindprozess rechnet gleich die KI-Aufstellungen des neuen Spieltags mit (sonst stand der Server dafür nach jedem Spieltag mehrere Sekunden); geschrieben werden sie beim Aufruf `ai-batch-prewarm`, und nur, wenn seit dem Abschluss niemand gespeichert hat. Der Klick wartet seit 24.12. nicht mehr auf sie (`ai-batch-prewarm` tut es); nur unter 600 MB freiem Speicher läuft erst der Kindprozess zu Ende, dann wird geschrieben. Liegt beim Zuschauen die Buchung der letzten Disziplin vorgerechnet im Speicher, rechnet der Kindprozess den Abschluss gleich darauf voraus; gültig erst, wenn genau diese Buchung geschrieben ist. Rückweg `OLY_ABSCHLUSS_VORAUS=aus`. Bei offenem Fenster zur Saisonmitte und im alten Weg rechnet weiter die Route selbst. Rückweg `OLY_ABSCHLUSS_AUFSTELLUNGEN=aus`. Wer im Abschluss neben dem Spielstand schreibt oder etwas im Hintergrund anstößt, muss `istNurImSpeicher()` beachten.

## KI-Picks im Draft vorrechnen (24.12.)

Solange ein Mensch am Zug ist, rechnet der Server die KI-Züge nach dem angenommenen Pick auf einem eigenen Laufkontext durch (`lib/draft/draft-vorrechnen.ts`,
kein Kindprozess, ein Zug je Schritt, 5 ms Luft); nichts wird geschrieben. Angestoßen wird von der Draft-Seite (`aktion: "vorrechnen"`, nur der Spieler) und
von jeder kaufbaren Vorschau am Verhandlungstisch (`/api/transfermarkt/buy`, mit deren Konditionen; neu begonnen nur, wenn sich das Gebuchte ändert).
Bucht der Mensch genau den angenommenen Pick, läuft das Vorrechnen weiter, bis der KI-Lauf beginnt.

- **Übernehmen** (`lib/draft/draft-lauf-uebernahme.ts`): ist der frisch gelesene Stand nach dem Pick inhaltlich gleich dem angenommenen (tiefer Vergleich des
  ganzen `gameState`; erlaubt sind nur Kennungen und Zeiten des Menschen-Picks, `saveVersion`, Verhandlungs-Entwürfe, Preisauskunft), tritt der vorgerechnete
  Stand an die Stelle des Neubuchens; auch ein Teil. Nicht übernommen wird bei Claude-Draft oder wenn der Block nicht in die Grenzen des Aufrufs passt
  (`ki_schritt` im Tempo 1×, „je Runde“ über das Rundenende). Es greift bei „Vor zu meinem Pick“ (`ki_hintergrund` mit `schnell`) und im Tempo 3×: ein Schritt
  mit mindestens 6 angefragten Zügen nimmt den ganzen fertigen Lauf, sonst bucht er bis zu 3 s lang statt fest 6 Züge.
  Rückweg `OLY_DRAFT_LAUF_UEBERNEHMEN=aus`.
- **Nachschlagen** (sonst): die Bewertungen gelten, wenn seither nichts anderes gespeichert wurde und Kader, Kassen, Apron-Linien und Verlauf gleich sind
  (`lib/draft/draft-vorrechnen-speicher.ts`). Wer im Draft eine neue Eingabe in die KI-Bewertung einbaut, die der Vertrag des Menschen verändert, muss sie in
  den Schlüssel aufnehmen.
- **Sehen:** Logzeile `[draft-vorrechnen]` („N Züge übernommen“ bzw. der erste abweichende Feldpfad); `/api/health` → `draftVorrechnung` (Zähler und
  `letzterAusfall`, wenn Speicher oder Heap nicht reichten) und `arbeitsspeicher.heapGrenzeMb`/`heapBelegtMb`.
- Rückweg für alles: `OLY_DRAFT_VORRECHNEN=aus`. Speicher (24.12., Cloud): beim Überlegen rund 80 MB Heap zusätzlich (Prozess früher gemessen rund 500 MB,
  1,2 → 1,7 GB); der gemerkte Lauf zum Übernehmen fällt darin nicht auf. Unter 900 MB freiem Speicher oder 500 MB bis zur
  Heap-Grenze fällt es aus.

## Platz auf dem Server: Aktueller Stand der Blocker (Kurzfassung, Verlauf in `docs/CLAUDE-ALT.md`)

Dockers und Containerds Datenwurzel liegen seit 16.11. auf dem Hetzner-Volume (`/mnt/HC_Volume_106761772`); wer "no space left on device" sieht, prüft zuerst
`df -h /mnt/HC_Volume_106761772`, nicht `sda1`, dann `du -sh /var/lib/containerd`, `docker system df`, `docker system prune -af`. `/var/lib/containerd`
(eigener Systemdienst `containerd.service`, eigene Datenwurzel unabhängig von Dockers `data-root`) war der Platzfresser, nicht `/etc/docker/daemon.json`.
Umzugsskripte (alle: ohne Argument nur Bericht, `--apply` zieht um, `--zurueck` dreht zurück, `--loesche-altes` gibt den alten Platz frei):
`deploy/hetzner/docker-datenwurzel-auf-volume-umziehen.sh`, `deploy/hetzner/containerd-datenwurzel-auf-volume-umziehen.sh`,
`deploy/hetzner/save-sicherungen-auf-volume-umziehen.sh` (`/root/oly-save-sicherungen/` wird dort per Symlink aufs Volume gelegt, wächst unbegrenzt).
`.git` auf dem Server räumt `deploy/hetzner/git-repo-aufraeumen.sh` wöchentlich (sonntags 04:10, dritter Cron neben den Push-Crons, `install-live-save-cron.sh`)
per `git gc --prune=now`, weil `push-live-save.sh`/`push-bug-reports.sh` bewusst elternlose Commits per Force-Push bauen.

## Server-Stand prüfen, Sicherungen aufräumen, Dependabot (05.12., Backlog #22, #26, #28)

**Server-Stand prüfen (Agenten, per HTTPS).** Ein Push-Alarm (ntfy-Wächter) wurde verworfen (Chris, 05.12.); stattdessen prüft die Projektleitung den Server hin und wieder selbst und notiert das Ergebnis im Chat. Der SessionStart-Hook fährt die Prüfung bei jedem Start mit. Von Hand:

```sh
npx tsx scripts/pruefe-server-stand.ts
```

`/api/health` meldet dafür zusätzlich `commit` (kurzer Hash des laufenden Builds) und `gebautAm`; beides kommt aus dem Build-Stempel `NEXT_PUBLIC_OLY_BUILD_SHA`/`_DATE` (Image-Workflow: `github.sha`), ohne Stempel `null`. Das Skript zeigt Status, `database.ok`, `activeSaveId`, vergleicht den Commit mit `origin/main` („live = main“ / „live hinkt N Commits / X min hinter main“; ein Deploy braucht bis etwa 30 Minuten / „commit unbekannt (alter Build)“) und das Spiegel-Alter von `live-save` und `bug-reports`. Endet immer mit 0. Plattenplatz zeigt es seit 13.12. über das Health-Feld `speicher` (siehe unten).

**Speicher-Alarm (13.12.).** `/api/health` meldet zusätzlich `speicher` (frei/gesamt in GB, Prozent, `knapp`) für das Laufwerk, auf dem der Spielstand liegt (`lib/persistence/speicher-stand.ts`, nur statfs, schreibt nichts). `knapp` heißt unter 10 % oder unter 3 GB frei; `ok` bleibt dabei true, damit der Container nicht neu startet. Der Live-Save-Wächter (`.github/workflows/live-save-waechter.yml`, alle 6 h) hat dafür den Job `speicher-pruefen`: rot bei `knapp`, bei `database.ok` false oder wenn der Server dreimal nicht antwortet; GitHub mailt einen roten Lauf von selbst (kein ntfy). Grund: Eine volle Platte lässt Lesen zu, nur Schreiben scheitert; Healthcheck und Spielstand-Spiegel blieben vorher grün. `docker-aufraeumen.sh` zeigt und prüft seitdem auch das Volume (dort liegen seit 16.11. Docker und der Spielstand), nicht nur `/`. `scripts/pruefe-server-stand.ts` zeigt die Zeile „Speicher“.

**Sicherungen aufräumen (`deploy/hetzner/sicherungen-aufraeumen.sh`, sonntags 04:30, Log `/var/log/oly-sicherungen-aufraeumen.log`).** `/root/oly-save-sicherungen/` (nach `save-sicherungen-auf-volume-umziehen.sh` ein Symlink aufs Volume, das Skript löst ihn auf) behält die neuesten 10 Sicherungen plus die jeweils neueste je Kalendermonat; nur `*.sqlite` und `*.sqlite.gz` werden angefasst. Ohne Schalter nur Bericht, `--apply` löscht (der Cron nutzt `--apply`).

**Dependabot (`.github/dependabot.yml`).** npm wöchentlich (montags), gebündelt, nur Minor und Patch; Sicherheitsupdates einzeln; GitHub Actions monatlich; kein Major-Sprung (Next, React, Vitest bleiben, bis jemand sie bewusst hebt). `apps/LEC` ist mit eigener Gruppe aufgenommen (eigene `package.json`, eigener CI-Job `lec`); `apps/kartenschmiede` hat keine eigene `package.json` und fehlt bewusst. Eine Änderung an `package.json`/`package-lock.json` der Wurzel fährt über `scripts/ci-umfang.sh` die volle Suite samt Arena und Image-Probe (gewollt, `tests/ci-umfang-pr.test.ts`); `apps/LEC/package*.json` löst nur den Job `lec` aus.

## Prüfer-Zugang für Bilder von der Live-Seite (Chris, 16.12.)

Agenten sollen Bilder direkt von `https://olympiade.duckdns.org/foundation` machen, ohne die App selbst zu bauen.

- **Was es ist:** kein Konto, kein Passwort, nur ein geheimer Token. Der Server liest `OLY_PRUEFER_TOKEN` (`deploy/hetzner/.env`, durchgereicht in `docker-compose.yml`). Eine Anfrage mit `Authorization: Bearer <Token>` ist eine Prüfer-Sitzung (`lib/auth/pruefer.ts`). Ohne Variable oder unter 32 Zeichen ist der Prüfer aus.
- **Zweiter Weg (16.12.): Token aus den Einstellungen.** Chris' Konto: Einstellungen, Reiter „Spielregeln“, Karte „Agenten-Zugang (nur lesen)“, Knopf „Neues Token erzeugen“. Token `olyagent_…`, Klartext nur einmal sichtbar, gespeichert nur als Hash in `pruefer-tokens.json` neben der SQLite (Volume `oly-data`, überlebt Zurückspielen; Code `lib/auth/pruefer-tokens.ts`, Route `app/api/auth/agent-token`), „Sperren“ wirkt sofort. Gleiche Rechte wie das .env-Token. Das .env-Token wird beim Vergleich an den Rändern getrimmt (Zeilenumbruch in der .env).
- **Rechte:** nur ansehen. `proxy.ts` lehnt jede API-Anfrage außer GET/HEAD/OPTIONS mit 403 ab. Der Prüfer besitzt kein Team (`PRUEFER_OWNER_ID`), ist kein Manager, kommt nicht in Räume (Socket liest nur das Cookie) und kann sich nicht per Passwort anmelden. Gelesen wird mit Chris' Sicht. Eine Cookie-Sitzung einer echten Person hat Vorrang.
- **Agent-Seite:** In den Umgebungs-Einstellungen von Claude Code steht der Token als Netzwerk-Secret (Typ Bearer, Website `olympiade.duckdns.org`, Header `Authorization`, Präfix `Bearer`). Der Proxy hängt ihn an jede Anfrage an; der Agent sieht ihn nie und trägt ihn nirgends ein.
- **Bild machen:** `node scripts/pruefer-screenshot.mjs "<Pfad>" <ausgabe.png> [--vp=1920x1080] [--hud=80|aus] [--klick=Text ...] [--warte=ms]`. HUD-Größe in der Arena ist 80 % (Chris' Regel für Bilder). Beispiel Testarena: Pfad `/foundation?view=battleArena&team=<Team>&saveId=<aktiver Save>` mit `--klick=TDM --klick=Arena --klick="Kampf starten"`.
- **Grenzen:** Ein Bild zeigt, was der Spielstand auf dem Server gerade hat (Stempel alt oder neu). Braucht eine Ansicht einen Schreib-Aufruf, bekommt sie 403 und bleibt leer; das ist gewollt, dann den Weg melden statt den Prüfer zu erweitern.

## Eine Reihe für alle großen Rechnungen (27.12.)

Spieltagsabschluss, Winterpausen- und Postseason-Wochen, Fenster zum Saisonwechsel und KI-Käufe zum Saisonstart rechnen je in einem eigenen Prozess mit bis zu 1,3 GB. Im ganzen Server läuft immer nur einer (`lib/season/rechen-reihe.ts`), auch bei zwei Spielständen: der nächste wartet der Reihe nach, sein Spielstand ist dabei schon gesperrt, und den freien Speicher prüft er erst, wenn er dran ist. Vorrechnungen, auf die niemand wartet, stellen sich nicht an. Wer einen neuen großen Kindprozess baut, startet ihn über `starteRechenKind` oder holt sich vorher den Platz. Test: `tests/rechen-reihe.test.ts`.

## „Neue Saison starten“ im Nebenlauf (23.12.)

Nach „Neue Saison starten“ planen, verkaufen und kaufen die KI-Klubs rund eine Minute. Das rechnet ein eigener Kindprozess (`lib/season/saisonstart-kauflauf.ts`, `scripts/saisonstart-kauflauf.ts`), die Oberfläche zeigt die Schritte (`GET /api/season/preseason-workflow?saveId=…`). Solange er läuft, schreibt der Server diesen Spielstand nicht (409 `save_locked`). Geschrieben wird einmal am Ende: stirbt der Prozess oder der Server, ist die neue Saison unverändert da, und „Erneut versuchen“ bzw. das Neuladen startet den Lauf neu. Rückweg `OLY_SAISONSTART_NEBENLAUF=aus` (alter Weg im Server-Prozess); unter 1300 MB freiem Speicher (`OLY_SAISONSTART_NEBENLAUF_MIN_FREI_MB`) gilt er von selbst. Gemessen lokal mit 40 Klubs: Kindprozess rund 1,1 GB in der Spitze.

Unterschied zum alten Weg: das Aufsetzen speichert die neue Saison ohne die eingefrorene Gehaltsquote, die erst beim Laden aus der Datenbank eingetragen wird (`stempleVorstandGehaltBasisMitQuote`). Der Lauf im Server-Prozess rechnete auf dem noch nicht neu geladenen Stand mit der alten Vertrauensquote (110 %), der Kindprozess lädt frisch und rechnet mit der gültigen Quote (bei M-M 125 %, Transfertopf 34,5 statt 56,4). Auch der Rückfallweg (`=aus` oder zu wenig Speicher) lädt seit dem Folge-Fix vor dem Kauffenster frisch aus der Datenbank und rechnet damit mit derselben Quote (`tests/saisonstart-rueckfall-quote.test.ts`).

## Speichergrenzen im Server (24.12., Technik-Umbau Schritt 1)

Stellschrauben in `deploy/hetzner/.env`, leer = Standard:
- `OLY_MARKT_CACHE_STAENDE` (2): Spielstand-Stände, für die die Marktliste vorgehalten wird.
- `OLY_SPIELSTAND_CACHE_STAENDE` (2, früher 8): ganze Spielstände im Speicher.
- `OLY_WECHSEL_HEAP_MB` (1800, früher 3072): Speichergrenze des Laufs „Transferfenster zum Saisonwechsel“.
- `OLY_WECHSEL_MIN_FREI_MB` (1300): so viel muss vor dem Start frei sein, sonst Meldung „bitte noch einmal klicken“. Wer nach einer Minute wieder klickt, startet den Lauf auch bei knappem Speicher (sonst hinge der Saisonwechsel fest); `0` prüft nicht.

## Spielstand schlank halten (28.12.)

`lib/persistence/spielstand-schlank.ts`, beim Schreiben, keine Spielregel (Wertung und Anzeigen bleiben gleich). Rückweg `OLY_SPIELSTAND_SCHLANK=aus` (nur Server); schon Festgeschriebenes bleibt so.

- **Belastung vergangener Saisonen** ist eine feste Zahl je Spieler am Saison-Schnappschuss (`belastungSchnitt`); die gesunden Verletzungs-Würfe der Saison fallen weg, verletzte bleiben. Nur ab `seasonState.spielstandSchlankAb`: was beim Einschalten schon vergangen war, bleibt liegen. **Wer Würfe vergangener Saisonen neu lesen will, findet nur noch die Verletzten** (auch `export-fatigue-injury-audit`).
- Spieltags-Vorschau und Ausrüstungs-Momentaufnahmen der Vorsaison fallen beim Saisonwechsel weg.
- Die Marktwert-Signatur ist ein Streuwert statt der rund 1 MB langen Werteliste.
- Baseline-Prüfmeldungen: höchstens 50 (ältere Stände mit mehr behalten ihren Bestand).

## Speichern ohne Antwort (02.01.)

Gemeldet vom PC (1.1.): „Auto-Save … AbortError“, danach Konflikte (409). Bricht ein volles Speichern ab, hat der Server oft trotzdem geschrieben.
Jede Sendung trägt deshalb eine `schreibId`; liegt beim Server noch genau der Stand aus einer eigenen, unbeantworteten Sendung, wird die nächste angenommen
(`lib/persistence/eigener-schreibstand.ts`, Browser `lib/foundation/speicher-wiederholung.ts`). Jeder fremde Schreibvorgang bleibt ein Konflikt. Fehlgeschlagenes
Speichern wird von selbst wiederholt (5 s bis 60 s), das Zeitlimit fürs Speichern ist 90 s, und beim zweiten Konflikt in Folge lädt die Seite sich einmal neu.
