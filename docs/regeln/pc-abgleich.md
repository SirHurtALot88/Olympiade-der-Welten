# PC-Abgleich: am PC spielen, Spielstand auf dem Server

Chris, 24.12.: „im browser live dauern die 44 picks deutlich länger als gerade in der test version … wie bekommen wir das hin dass man lokal spielßt aber die spielstände synchronisiert werden? dann hätten wir hier die performance aber ich immer zugriff auf die games wenn ich extern bin“ und „Wenn du lokal was mahcst pack die sache in den ordner in nen passenden Unterordner Oly Online oder so“ (Ordner `D:\Olympiade`).

## Schalter

`OLY_PC_ABGLEICH`: `an` = der Server verleiht Spielstände, `pc` = das lokale Spiel (setzt `scripts/lokal/start.mjs` selbst), alles andere = aus (die Route antwortet 404). Auf dem Hetzner-Server ist **leer = an**: den Standard setzt `deploy/hetzner/docker-compose.yml` (24.12.), ohne Compose (lokal, CI) bleibt leer = aus. Zurück: `OLY_PC_ABGLEICH=aus` in `deploy/hetzner/.env`, dann `docker compose ... up -d oly-app`. Ausschalten hebt jede Sperre sofort auf; die Tabelle `pc_ausleihen` bleibt liegen.

## Regeln

- **Ein Spiel läuft nur an einem Ort.** Solange der PC ausgeliehen hat, ist der Spielstand auf der Website nur lesbar (auch nicht löschbar, auch nicht für KI-Läufe). „Hier weiterspielen“ beendet die Ausleihe; der PC sperrt sich und überschreibt nichts mehr.
- **Kein stiller Verlust.** Zurückgeschrieben wird nur, wenn der Server noch genau den Stand hat, auf dem der PC aufbaut (Prüfsumme über alle Zeilen), in einer Transaktion mit Gegenprobe. Vorher Sicherung unter `<Datenordner>/sicherungen/pc-abgleich/<saveId>/` (10 vor Abgleich, höchstens eine je 10 Minuten; 5 je Ausleihe). Passt der PC-Stand nicht mehr, liegt er als eigener Spielstand „Name (PC Datum)“ daneben (Kategorie `recovery`, wird nie weggeräumt) und die Website fragt, mit welchem es weitergeht.
- **Ohne Netz** spielt man am PC weiter; die Änderungen werden nachgereicht, auch nach einem Neustart oder wenn die letzte Ausleihe schon zurückgegeben war.
- **Verlorene Antwort:** vor der nächsten Sendung fragt der PC, ob die vorige angekommen ist; der Server merkt das in derselben Transaktion wie die Zeilen.
- **Zustand am PC** (`abgleich.json`) wird mit `fsync` geschrieben, die vorige Fassung bleibt als `.vorher`. Sind beide unlesbar, kommt die PC-Kopie erst als eigener Spielstand auf die Website, dann wird neu geholt.
- **Nichts wird am PC weggeräumt, was nur dort liegt** (`spielstand/alt/behalten/`). Der Abgleich startet neu, wenn er ausfällt; bleibt sein Lebenszeichen 60 s aus, zeigt das Spiel rot. Je Ordner läuft nur ein Start (`laeuft.pid`, alle 10 s aufgefrischt, nach 60 s ohne Auffrischen hinfällig).
- Ein Fenster, das vor der PC-Sitzung (Website) oder vor dem letzten Herunterladen (PC) geladen wurde, darf nicht mehr schreiben (`end_version`, und nie mit einer höheren Version als der gespeicherten); am PC lädt es nach dem Neustart selbst neu.
- **Zugang:** einmal Website-Benutzer und Passwort am PC, danach ein Schlüssel je Gerät (`pc-geraete.json` neben der Datenbank, nur Hash, nicht im Spielstand-Spiegel; verfällt nach 90 Tagen ohne Nutzung). „Alle PCs abmelden“ auf der Website sperrt sie. Passwort wird am PC nicht gespeichert, Anmeldebremse wie beim Website-Login.
- **Gleiche Programmversion:** der PC holt den Commit des Servers (`/api/health`), dazu Schema-Kennung bei jedem Austausch. Die nicht geheimen `OLY_…`-Regelschalter des Servers gelten auch am PC.
- **Grenzen:** nur Spiele des Standard-Besitzers (Chris), weil das lokale Spiel ohne Anmeldung läuft. Spiele in einem gemeinsamen Raum bleiben auf dem Server. Am PC lässt sich kein Spielstand neu anlegen oder kopieren (klare Absage), er käme nicht auf die Website. In der Datenbank steht als Gerät nur „PC“, weil sie in den öffentlichen Zweig `live-save` wandert.

## Start

Chris, 25.12.: „ach die auswahl soll einfach immer 1 wählen“. Der Start fragt nicht mehr, er nimmt Nummer 1 und nennt das Spiel im Fenster. Die Liste ist nach der letzten Änderung auf dem Server sortiert (`saves.updated_at`, neueste zuerst); eine neu angelegte Nebenstand-Kopie „Name (PC Datum)“ steht direkt hinter ihrem Original und rückt erst nach oben, wenn man mit ihr weiterspielt. `--spiel <id>` geht vor. Code: `lib/pc-abgleich/spielwahl.ts`.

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
