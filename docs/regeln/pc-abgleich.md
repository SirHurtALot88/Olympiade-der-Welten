# PC-Abgleich: am PC spielen, Spielstand auf dem Server

Chris, 24.12.: „im browser live dauern die 44 picks deutlich länger als gerade in der test version … wie bekommen wir das hin dass man lokal spielßt aber die spielstände synchronisiert werden? dann hätten wir hier die performance aber ich immer zugriff auf die games wenn ich extern bin“ und „Wenn du lokal was mahcst pack die sache in den ordner in nen passenden Unterordner Oly Online oder so“ (Ordner `D:\Olympiade`).

## Schalter

`OLY_PC_ABGLEICH`: leer = **aus** (Standard, die App verhält sich wie vorher, Route antwortet 404), `an` = der Server verleiht Spielstände, `pc` = das lokale Spiel (setzt `scripts/lokal/start.mjs` selbst). Zum Einschalten `OLY_PC_ABGLEICH=an` in `deploy/hetzner/.env`. Ausschalten hebt jede Sperre sofort auf; die Tabelle `pc_ausleihen` bleibt liegen.

Einschalten auf dem Server (erst nach der Prüfung und dem Merge):

```bash
cd /root/Olympiade-der-Welten && echo "OLY_PC_ABGLEICH=an" >> deploy/hetzner/.env && docker compose -f deploy/hetzner/docker-compose.yml --env-file deploy/hetzner/.env up -d oly-app
```

## Regeln

- **Ein Spiel läuft nur an einem Ort.** Solange der PC ausgeliehen hat, ist der Spielstand auf der Website nur lesbar (auch nicht löschbar, auch nicht für KI-Läufe). „Hier weiterspielen“ beendet die Ausleihe; der PC sperrt sich und überschreibt nichts mehr.
- **Kein stiller Verlust.** Zurückgeschrieben wird nur, wenn der Server noch genau den Stand hat, auf dem der PC aufbaut (Prüfsumme über alle Zeilen), in einer Transaktion mit Gegenprobe. Vorher Sicherung unter `<Datenordner>/sicherungen/pc-abgleich/<saveId>/` (10 vor Abgleich, 5 je Ausleihe). Passt der PC-Stand nicht mehr, liegt er als eigener Spielstand „Name (PC Datum)“ daneben (Kategorie `recovery`, wird nie weggeräumt) und die Website fragt, mit welchem es weitergeht.
- **Ohne Netz** spielt man am PC weiter; die Änderungen werden nachgereicht, auch nach einem Neustart.
- Ein Fenster der Website, das vor der PC-Sitzung geladen wurde, darf danach nicht mehr schreiben (`end_version`).
- **Zugang:** einmal Website-Benutzer und Passwort am PC, danach ein Schlüssel je Gerät (`pc-geraete.json` neben der Datenbank, nur Hash, nicht im Spielstand-Spiegel; verfällt nach 90 Tagen ohne Nutzung). „Alle PCs abmelden“ auf der Website sperrt sie. Passwort wird am PC nicht gespeichert, Anmeldebremse wie beim Website-Login.
- **Gleiche Programmversion:** der PC holt den Commit des Servers (`/api/health`), dazu Schema-Kennung bei jedem Austausch. Die nicht geheimen `OLY_…`-Regelschalter des Servers gelten auch am PC.
- **Grenzen:** nur Spiele des Standard-Besitzers (Chris), weil das lokale Spiel ohne Anmeldung läuft. Spiele in einem gemeinsamen Raum bleiben auf dem Server. Neue Spiele, die am PC angelegt werden, werden nicht abgeglichen.

## Teile

| Teil | Ort |
|---|---|
| Paket (nur geänderte Zeilen), Prüfsumme, Einspielen | `lib/pc-abgleich/stand.ts` |
| Ausleihe, Sperre | `lib/pc-abgleich/ausleihe.ts`, Haken in `lib/persistence/` |
| Server (ausleihen, zurückschreiben, übernehmen) | `lib/pc-abgleich/server-dienst.ts`, `app/api/pc-abgleich/[aktion]`, `app/api/ausleihe` |
| PC (holen, nachreichen, Uhr) | `lib/pc-abgleich/pc-agent.ts`, `scripts/lokal/abgleich.ts`, `scripts/lokal/start.mjs` |
| Anzeige | `components/pc-abgleich/PcAbgleichAnzeige.tsx` |
| Windows-Ordner „Oly Online“ | `scripts/lokal/paket/`, gebaut vom Workflow `lokal-windows.yml` |

Tests: `tests/pc-abgleich.test.ts` (beide Seiten in einem Prozess), `scripts/lokal/pruefe-abgleich.mjs` (zwei echte Server auf einer Kopie).

## Start am PC ohne Skript-Nachladen

Avast hat am 24.12. einen Start blockiert, der ein Skript herunterlädt und ausführt. Deshalb liegt im Ordner nur `Olympiade starten.cmd`, das das mitgelieferte `node.exe` mit der mitgelieferten `einrichten.mjs` startet; das Spiel selbst kommt per `git`. Neuer Ort heißt neue Avast-Ausnahme (`D:\Olympiade\Oly Online\*`), die Chris selbst setzt.
