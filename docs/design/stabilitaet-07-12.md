# Stabilitäts-Durchlauf der App (07.12.)

Anlass (Chris, 07.12.): „aktuell geht es eher um die app an sich und stabilität“. Am 07.12. sind viele Änderungen auf `main`
gelandet (I-Spy, Tennis, Basketball-Regel „rang“, Transfer-Bilanz mit Nebel-Kasse-Filter, neue Figuren, GM-Porträts,
Sponsor-Wappen, Ausrüstungsbilder, Hockey „Bringt/kostet“, Kulissen I-Spy/Breaking, Board-Bilanz-Zeile im Verkaufsfenster).
Ziel: Fehler finden und beheben, bevor Chris ein neues Spiel startet. Nachtrag des Koordinators: Saisonübergang komplett,
Verträge, Draft/Picks und Zeiten messen.

Branch `claude/stabilitaet-07-12` (von `origin/main` 841308c1b). Alles lief lokal im Prod-Build gegen **Kopien** des
Live-Abbilds (`live-save` 14:40 UTC, Chris' Stand `new-game-1795114260527-nzr0z9`, Saison 2 Spieltag 2, Team D-P), nie gegen
den Live-Server. Einzige Live-Zugriffe: lesende `GET` (Healthcheck, eine statische Datei, ein `GET /api/singleplayer-state`
ohne Anmeldung, siehe S1). Chris hat um 14:47 UTC live ein neues Spiel angelegt (`new-game-1796654869247-gnyyyw`); dessen
Abbild (15:50) ist in Abschnitt 4 mitgeprüft.

## Kurzfassung

| Schwere | Befund | Stand |
|---|---|---|
| **kritisch** | S1 Die API verlangt keine Anmeldung: live lieferte `GET /api/singleplayer-state` ohne Login den ganzen Spielstand, Schreibwege ohne Sitzung laufen als Chris | **behoben** (`proxy.ts`), Rückweg `OLY_API_LOGIN=aus` |
| hoch | S2 Ganz-Blob-PUT: ein angemeldeter Mitspieler überschreibt Kader und Namen fremder Teams (gemessen: Franky entfernt einen D-P-Spieler) | beschrieben, Vorschlag unten |
| hoch | A1 Saisonende: „Weiter: Saisonabrechnung“ führt auf die Sponsoren-Seite ohne Buchungsknopf, Leertaste dreht sich im Kreis | **behoben** (Ziel jetzt Saisonabschluss im Saisonstand) |
| hoch | F1 Chris' neues Spiel: 4 von 5 gedrafteten D-P-Spielern haben keine Figur (Rahel, Amber, Devlish, Bubblegrim) | an PixelLab-Bestellung übergeben (Regel „eigener Kader immer mit Figur“) |
| mittel | P1 API-Antworten gehen ungepackt raus (Spielstand 15 MB statt 1,8 MB) | **behoben** (`lib/server/api-kompression.ts`), Rückweg `OLY_API_GZIP=aus` |
| mittel | A2 „Weiter: Arena starten“ auf der Arena-Seite tut nichts und öffnet das Ablauf-Fenster genau über „Zur Battle Arena“ | beschrieben, Vorschlag unten |
| niedrig | B1 `PUT /api/singleplayer-state` mit unvollständigem Körper: 500 und Auto-Fehlermeldung | **behoben** (400, `lib/persistence/spielstand-koerper.ts`) |
| niedrig | weitere Anzeige-Funde (Abschnitt 1), Kontoauszug unvollständig (Abschnitt 3), Blob-Wachstum (Abschnitt 6) | beschrieben |

Wertung und Engine nicht angefasst; Fingerabdruck nach den Fixes gleich Soll (`GESAMT f9631712c6ab`).


## 1. Seiten (Seiten-Wächter, 1920×1080, Kopie des Live-Abbilds, Team D-P)

`scripts/seiten-waechter.mjs --url <prod-kopie> --save new-game-1795114260527-nzr0z9 --team D-P --vps 1920x1080`: 95 Prüfungen
(alle Ansichten der Schiene samt Reitern, dazu Historie, Ewige Tabelle, Rekorde, Feier, Nach dem Spieltag, Saisonvorschau,
Teamprofil). Office (`view=hq`, Startreiter) lädt im Ladezeit-Lauf (Abschnitt 6) ohne Fehler; die Office-Reiter (Gespräch, Budget, Prämien, Bilanz) wurden nicht einzeln geklickt. **Keine fehlenden
Bilder (kein 404 auf Porträts, Figuren, Wappen, Items), keine rohen IDs, kein NaN.** GM-Porträts: 100 Pfade, 0 fehlend;
`tests/ausruestung-bilder.test.ts`, `tests/sponsor-wappen.test.ts` grün; D-P-Kader (11) hat alle Figuren mit Lauf, Angriff,
Tod, Treffer.

| Seite/Ablauf | Befund | Ursache | Fix/Vorschlag |
|---|---|---|---|
| Saisonstand „Bestenliste“, „Disziplinen“ | 20 Konsolenfehler `ERR_CONNECTION_REFUSED` auf Porträts, `ChunkLoadError` | kein App-Fehler: der lokale Prod-Server wurde während des Laufs beendet (SIGTERM, Code 143, mehrfach um 15:44/15:52/15:56 alle lokalen Server zugleich, vermutlich von einem parallelen Auftrag) | nachgeprüft: nach Neustart ohne Fund |
| Sponsoren (Altsystem, laufender Spielstand) | Seitenscroll 2972 px, Beträge in „Mio“ statt C | alte Sponsorenseite der Saison 2 (`sponsorRegel` alt); im neuen Spiel gilt der Topf | kein Eingriff, entfällt mit dem neuen Spiel |
| Rekorde | Seitenscroll 1432 px, „+142,5“ ohne Farbklasse | Rekordbuch passt nicht in 1080 px | Backlog (Seitenumbau) |
| Battle Arena · Test (`battleArena`) | Seitenscroll 9628 px | Test-/Werkstattansicht | keiner (keine Spielseite) |
| Arena-Kaderkarte | „Blood Cook Brutta“ gekappt (Breite 52 von 84) | Engine-HUD (`#kaderL .kkkopf b`) | Engine, nur dokumentiert (bekannt im Backlog für 1710) |
| Taktik | „+6,0 / −6,0“ in der Kartenliste ohne Farbklasse (6 Stellen) | `.bc-tbl__zeile .bc-r` | niedrig |
| Transfermarkt | „-13,0 C“ (Umschichten) und „+1/+2/+3“ (Gehaltslast) ohne Farbklasse | Anzeige | niedrig |
| Scouting | Sterne-Zeile per line-clamp gekappt | Anzeige | niedrig |
| Arena Breaking (Bild `stabilitaet-07-12/arena-breaking-einblendungen.jpg`) | „WECHSEL · GANG 12 → 13“ und „GIBT AUF“ liegen übereinander, darunter Textreste | zwei Einblendungen der Engine gleichzeitig | Engine, nur dokumentiert |

## 2. Spieltag in der App und Arena

**Arena je Disziplin** (`scripts/kulissen-ispy-breaking-app-aufnahmen-07-12.mjs`, Disziplin auf Spieltag 2 der Kopie gelegt,
Vorlauf per Node, Motor im Browser bis zum Ende, 1920×1080): **I-Spy, Tennis, Breaking, TDM laufen vollständig durch, 0
Seitenfehler**, Leinwand im Fenster, kein Seitenscroll, Spielerkarten decken 7,5–9,4 % der Leinwand. Vorlauf (Node) 5,3–7,2 s
je Disziplin. Bilder: `docs/design/stabilitaet-07-12/arena-*.jpg`.

**Ganzer Spieltag über den Taktgeber** (`tmp`-Treiber, Kopie, D-P, Spieltag 2 Gewichtheben + Schach):

| Schritt | Ergebnis |
|---|---|
| Start → „Weiter: Taktik setzen“ | Einsatzliste, leer, „Abgabe gesperrt“ |
| „Optimieren“, Formkarte gelegt | „Abgabebereit · 2 Warnungen“ (Bild `stabilitaet-07-12/spieltag-einsatzliste.jpg`) |
| „Weiter: Abgeben“ | Rückfrage („Formkarte(n) gesetzt · kein Kapitän … nicht mehr ändern“), nach Bestätigung **10–13 s** bis „Zur Arena“ |
| „Weiter: Arena starten“ | **A2**: auf der Arena-Seite tut der Knopf nichts; nach 0,6 s öffnet der Taktgeber sein Ablauf-Fenster, und das liegt genau über „Zur Battle Arena →“ (Bild `stabilitaet-07-12/spieltag-arena-vor-anpfiff.jpg`). Wer klickt, trifft das Fenster. Erst ein Klick daneben schließt es. |
| „Zur Battle Arena“, „Zur Arena“ | `battle-mode.engine.js` 1,99 MB (gzip) geladen; D1 **Gewichtheben im Motor bis zum Ende** (Spieluhr 6:06 bei Tempo 1×, Bild `stabilitaet-07-12/spieltag-arena-gewichtheben-ende.jpg`), D2 Schach im Motor (Tempo 4×) |
| „Spieltag abschließen“ (`arena-finish-matchday`) | **15,2 s** vom Klick bis zum Saisonstand (Bild `stabilitaet-07-12/spieltag-nach-abschluss.jpg`) |
| Nach dem Spieltag, Spieltagsergebnis, Saisonstand, Home | laden ohne Fehler (je 8–10 s im CPU-geteilten Testbrowser), kein Scroll, keine rohen IDs |

Gebucht (Kopie geprüft): Spieltag 2 mit Gewichtheben und Schach, je 32 Zeilen Quelle Arena, D-P gewinnt beide, Formkarte D1
gebucht, Spielstand steht auf Spieltag 3. 0 Konsolen- und Seitenfehler im letzten Lauf. Zwei Hinweise aus dem Lauf: Die Arena
liegt nach dem Ende als Vollfläche über der Seite; „Weiter zu Disziplin 2“ und „Spieltag abschließen“ sind erst nach „⤓ Zur Seite
(Wertung)“ klickbar (so gewollt, aber im Taktgeber nicht geführt). Gewichtheben lief mit 6:06 Spieluhr über dem Rahmen 3–5 min
(Saison 2 hat noch `dauerRegel` alt; im neuen Spiel gilt neu2) — Dauer nur beobachtet, nicht gemessen.

**A2 Vorschlag (nicht gebaut, braucht Sichtprüfung):** die Vorspiel-Tafel meldet wie die Einsatzliste eine eigene Taktgeber-Aktion
(`waehleTaktQuelle` um „arena-vorspiel“ erweitern, Aktion = `setPreMatchdayDismissed(true)`), und das Ablauf-Fenster öffnet sich
nicht automatisch, wenn die Seite eine eigene Hauptaktion hat.

## 3. Saisonübergang

### Skript (`scripts/pruefe-saisonwechsel-stempel.ts`, #1792) am Live-Abbild

Restsaison 2 (Spieltag 2 bis 20) gebucht (Mensch-Team mit KI-Aufstellung), dann `alle-ki`, `saisonende`, `stempel`:
**alle Prüfungen OK** — Saisonabschluss gebucht, gebuchte Spieltage Saison 1 und 2 bitgleich, Saisonstand 3 auf 0,
Auf-/Absteiger richtig, KI-Kauflauf 103 Käufe/0 Verkäufe in 130 s, 15 Vertragsenden (ablösefrei), 1 Vertragsauflösung, **kein
Kader unter 8 (min 10, max 16, Ø 13,3), kein Spieler doppelt, kein abgelaufener Vertrag im Kader, keine Laufzeit außerhalb 1–5**,
kein NaN, jedes Team mit Sponsorvertrag, Vorstandsfreigabe endlich.

Stempel nach dem Wechsel (Abfrage Saison 3): `dauerRegel` neu2, `basketballRegel` rang, `transferBilanzRegel` neu (wirkt),
Ausrüstung Regler 0,35 / Deckel 8, `kampfRegel` neu, `formRegel` v2, `sponsorRegel` topf, `entwicklungsRegel` neu2, Arena,
Medaillen, Trainingsvorlieben an, Format-Varianten gezogen (12 Spiele). Hinweis: zwischen Saisonwechsel und erstem gebuchten
Spieltag stehen viele Stempel auf der Platte noch mit `seasonId` S2 und werden beim Laden neu gestempelt; nach dem ersten
Spieltag sind sie gespeichert (geprüft). Wechselt in diesem Fenster ein Server-Schalter, gilt für die neue Saison der neue
Schalter — gebuchte Spieltage sind nicht betroffen.

**Geld:** Kassenänderung je Team über den Wechsel gegen die neuen Kontoauszugszeilen: Rest je Team genau +40 C Startkasse
(Kader-Regel, einmalig), Kredite zwischen Teams (4 Verträge) und KI-Gebäudebau (46 Ausbauten); danach Rest 0 bis 0,04 C
(Rundung). **Kein Geld verloren, nichts doppelt gebucht.** Befund (niedrig): der Kontoauszug (`lib/finance/kontoauszug.ts`)
kennt diese drei Flüsse nicht (Startkasse, Kreditaufnahme/-ablösung, Gebäudebau) — die Zeilen fehlen in der Anzeige.

**Verträge:** Endsaison statt Countdown, gezählt richtig (S3: Laufzeiten 1–5, keine abgelaufenen im Kader). Alte Gehaltspläne
aus Saison 1 tragen noch die Beschriftung „Season 1/2“ (bekannt, Backlog 30.11.: Beschriftung wird beim Lesen abgeleitet); im
neuen Spiel stimmen die Beschriftungen nach dem Wechsel (alle „Season 2“). Ein Altvertrag ohne Gehaltsplan (`player-2311-nula`,
P-S, Gehalt 0,66) — harmlos.

### Neues Spiel (Skript `neu`, 32 KI-Teams, Battle) bis Saison 2

Anlage samt Liga-Draft 78 s (Kader Ø 13,6, keiner unter Minimum, keiner doppelt), alle Stempel ab Saison 1 neu (Tabelle oben
gilt), Saison 1 in 665 s gespielt (20 Spieltage per Auto-Run mit Node-Vorlauf), Medaillen gebucht, Transfer-Bilanz an Spieltag
10 und 20 für alle 32 Teams gebucht, Wechsel 161 s (91 Käufe, 96 Vertragsenden ablösefrei), Kader 11–16, alle Prüfungen OK.
Draft-Verträge sind wie entschieden 1 Saison lang (Chris 19.11.): 317 von 434 Verträgen enden nach Saison 1.

### In der App (Kopie am Saisonende, Mensch D-P)

**A1 (behoben):** Der Taktgeber führte am Saisonende mit „Weiter: Saisonabrechnung“ auf die Sponsoren-Seite. Dort gibt es keinen
Buchungsknopf; ein erneuter Klick landete wieder dort (Stillstand nach 4 Klicks, Bild `stabilitaet-07-12/wechsel-stillstand-sponsoren.jpg`).
Gebucht wird nur im Saisonabschluss des Saisonstands („Abrechnung buchen“, `FoundationSeasonFinalePanel`). Ursache:
`apply_rewards` in `lib/foundation/game-flow-controller.ts` und die Blocker-Route `prize_money_not_applied` in
`lib/foundation/flow-blocker-routing.ts` zeigten auf `prize`. Fix: beide zeigen auf `seasonV2` / `season-finale`. Tests:
`tests/gameplay-priorities-wiring.test.ts`, `tests/season-finale-panel.test.ts`.

Über den Saisonabschluss in der App: „Abrechnung buchen“ **27,5 s** Server (`cash-prize-apply`), danach ist der Knopf weg
(zweites Buchen nicht möglich); „Verträge öffnen“ **10,2 s** (`season/transition`); „Verlängern“ öffnet den Verhandlungstisch.
Nach jedem dieser Schritte reagierte die Seite im (CPU-geteilten) Testbrowser rund 60 s lang nicht (Neuladen des Spielstands und
Neuberechnung im Browser) — auf Chris' Rechner sicher kürzer, aber messbar: Vorschlag unten (Abschnitt 6).

Der ganze Wechsel in der App (Kopie am Saisonende, Saisonabschluss im Saisonstand, Bilder `stabilitaet-07-12/saisonende-*.jpg`):

| Schritt | Ergebnis |
|---|---|
| Abrechnung buchen | 27,5 s Server, Knopf danach weg (kein zweites Buchen) |
| Verträge öffnen | 10,2 s |
| Verlängern (Amarie) | Verhandlungstisch, „Zusage … Du kannst jetzt abschließen“, abgeschlossen |
| Freigeben (Zynara, Zyra u. a.) | Rückfrage, Verkauf zum aktuellen Verkaufspreis, Buchung `vertragsende_abloese` |
| Verkauf über Team-Seite | **Board-Bilanz-Zeile da:** „Verkaufen 32 · Halten 6 · Dafür Strategie, Leistung · Dagegen Finanzen ×3, Leistung“ (anderer Spieler: „Verkaufen 75 · Halten 6“); Verkauf 1,1 s, Restgehalt: Ablöse 0 bei auslaufendem Vertrag |
| Neue Saison starten | „Erst prüfen“, dann Start mit Rückfrage; **138,8 s** Server (`preseason-workflow`, KI-Kauflauf eingeschlossen), danach ein Ganz-Blob-PUT (0,75 s) |
| Danach | „Saison 3 · Spieltag 1 / 20“, Taktgeber „Sponsor wählen“, 0 Konsolen-/Seitenfehler |

Nachgeprüft auf der Kopie: alle Stempel S3 neu (wie Skript), **D-P-Kasse +172,25 C = Kontoauszug +132,25 + Startkasse 40**
(Rest 0), KI-Teams wie im Skriptlauf (Rest nur Gebäudebau/Kredite), kein Spieler doppelt, kein abgelaufener Vertrag. D-P hat
danach 6 Spieler (vier freigegeben, einer verkauft — im Test absichtlich); der Mensch kauft vor Spieltag 1 nach.

**Frage (Regeltext gegen Code):** `CLAUDE.md` und `docs/regeln/wertung-spieler.md` sagen „Vertragsende ist ein Verkauf
(ablösefrei)“. Gebucht wird beim Freigeben und bei KI-Vertragsenden aber ein Erlös zum aktuellen Verkaufspreis
(`vertragsende_abloese`, z. B. Zynara 44,61 C). Falls „ablösefrei“ „ohne Restgehalt-Ablöse“ meint, passt es; falls „ohne Erlös“,
weicht der Code ab. Bitte einmal festlegen.

## 4. Chris' neues Spiel (Live-Abbild 15:50, `new-game-1796654869247-gnyyyw`, nur gelesen)

Alle Stempel stehen ab Saison 1 auf dem neuen Wert (wie im Skript-Spiel: `dauerRegel` neu2, Basketball rang, Transfer-Bilanz neu,
Ausrüstung 0,35, Ruhm neu, Sponsor-Topf, Entwicklung neu2, Format-Varianten 12 Spiele). Der Liga-Draft lief noch (Kader 5–6, kein
Spieler doppelt).

**F1 (hoch, Bestellung nötig):** Von den ersten fünf D-P-Picks haben **Rahel, Amber, Devlish, Bubblegrim keine Figur** (nur
Lilithara). Regel „eigener Kader: alle Figuren mit Basis-Animationen immer vorhanden, ohne Rückfrage“ — nach Draft-Ende den ganzen
D-P-Kader prüfen (`tmp`-Prüfung: `getFigurSpriteForPlayer` je Kaderspieler) und nachbestellen.

## 5. Mehrspieler-Stichprobe und Sicherheit

Lokaler Prod-Server **mit Login** (`OLY_AUTH_ENABLED=1`, Chris und Franky), Kopie mit eingesetzten Kauf-Erwartungen für D-P und B-B
(`tmp/stab/mp-probe.mjs`, 17/17 OK):

| Prüfung | Ergebnis |
|---|---|
| ohne Anmeldung `GET`/`PUT /api/singleplayer-state`, `POST /api/transfermarkt/buy` | **vor dem Fix 200/500/400, nach dem Fix 401**; `/api/health` bleibt 200 |
| Chris sieht D-P-Kasse exakt (18,5), Franky als Stufe (10), D-P im Nebel-Marker nur bei Franky | OK |
| Kauf-Erwartungen: Chris nur D-P, Franky keine fremden; Transfer-Bilanzen fremder Teams gekürzt | OK |
| `PUT` von Franky mit gefälschter D-P-Kasse (9999), gefälschter Erwartung, gelöschten Bilanzen | Antwort nur `save` + `saves` (keine Kassen, kein Spielstand, keine Bilanzen); Kasse, Erwartungen, Bilanzen bleiben Server-Stand |
| `PUT` von Franky mit D-P-Kader minus 1 und umbenanntem Team | **S2: angenommen** (Kader 11 → 10, Name „Von Franky umbenannt“) |

**S1 (kritisch, behoben).** Live gemessen: `GET https://olympiade.duckdns.org/api/singleplayer-state?compact=foundation-initial`
ohne Cookie → 200 mit dem aktiven Spielstand (15 MB). Die Login-Pflicht saß nur in den Layouts (`app/foundation/layout.tsx`,
`app/room/layout.tsx`); keine API-Route prüfte die Sitzung, und `resolveAuthoritativeWriteOwnerId` fällt ohne Sitzung auf den
lokalen Standard-Besitzer (Chris) zurück — jeder Schreibweg war damit für Unangemeldete offen. Fix: `proxy.ts` verlangt bei
`OLY_AUTH_ENABLED=1` für jede `/api/`-Anfrage eine gültige Sitzung (401 sonst), frei bleiben `/api/auth/*` und `/api/health`. Der
Server ruft seine API selbst nicht auf (Arena-Chromium lädt per `file://`, Crons lesen die SQLite; `deploy/` ruft nur `/api/health`).
Rückweg nur Server: `OLY_API_LOGIN=aus`. Test `tests/api-anmeldepflicht.test.ts`; am lokalen Prod-Server mit Login nachgemessen.
Nach dem Deploy einmal live prüfen: Login, Spieltag, Kartenschmiede (`/api/kartenschmiede/*` braucht jetzt ebenfalls die Sitzung).

**S2 (hoch, Vorschlag).** Der Ganz-Blob-PUT übernimmt für nicht verwaltete Teams nur Kassen, Bilanzen, Erwartungen und Lager vom
Server; Kader, Aufstellungen, Namen, Verträge kommen vom Client. Ein Mitspieler (oder ein veralteter Tab) kann so fremde Teams
überschreiben. Vorschlag: `uebernehmeServerKassen` zu „übernehme Server-Stand für fremde Teams“ ausbauen (`rosters`,
`lineupDrafts`, `teams[]`-Felder, Verträge, Trainingspläne je nicht verwaltetem Team vom Server), oder den PUT für Sitzungen ohne
eigenes Team im Spielstand mit 403 ablehnen. Größerer Eingriff in den Schreibweg — nicht in diesem Durchlauf gebaut.

**B1 (behoben):** `PUT` mit unvollständigem `gameState` (z. B. `{}`) warf 500 (`Cannot read properties of undefined (reading
'map')`) und eine Auto-Fehlermeldung. Jetzt 400 `game_state_incomplete` (`lib/persistence/spielstand-koerper.ts`, Test
`tests/spielstand-koerper.test.ts`). Hinweis: genau diese Auto-Meldung hat der lokale Testserver beim ersten Lauf auf den Branch
`bug-reports` geschoben (`bug-2026-12-07T14-56-48-213Z-9i0iux.json`, Quelle `auto-server`, `not_logged_in`) — sie stammt aus
diesem Durchlauf und kann als erledigt markiert werden. Lokale Prod-Starts brauchen deshalb auch `OLY_FEHLERPROTOKOLL=aus`.

## 6. Zeiten

| Messung | Heute (07.12.) | Früher | Vorschlag |
|---|---|---|---|
| `GET /api/singleplayer-state?compact=foundation-initial` | 14,98 MB; lokal 0,23 s ohne gzip; **live 2,46 s, ungepackt** (P1) | Backlog #16: Blob bis 17 MB | **behoben:** gzip für `/api/` → 1,76 MB (−88 %), lokal 0,45 s inkl. Packen |
| `GET /api/singleplayer-state` (voll) | 33,3 MB, 0,6 s lokal; gzip 4,05 MB | – | wird beim Start nicht genutzt |
| `season_states`-Blob von Chris' Stand | S2: 14,7 MB; **S3 nach dem Wechsel: 23,6 MB** (`seasonSnapshots` 6,2 → 12,3 MB) | 02.12.: bis 17 MB | Backlog #16 dringlicher: der Blob wächst um ~9 MB je Saison; `seasonSnapshots` in eigene Tabelle je Saison |
| Speichern des Blobs (Server, ein `saveSingleplayerState`) | S2 0,46–1,2 s, S3 0,65–0,99 s | – | wie oben |
| `PUT /api/singleplayer-state` (Ganz-Blob) | 0,93–1,19 s lokal (15 MB Körper) | – | Upload ungepackt; auf Teil-Routen umstellen (#16) |
| Hauptseiten, Aufruf per URL bis Ansicht steht | 2,3–4,2 s (Home 4,2, Taktik 3,9, Team 3,3, Spieler 3,3, Transfermarkt 3,2, Finanzen 2,8) | – | Taktik: `lab-context` 4 MB / 1,0–1,2 s |
| Bildlast beim ersten Aufruf | Spieler 27,6 MB, Team 16,3 MB übertragen | – | Porträts als Vorschaubild (z. B. 128 px webp) und `loading="lazy"` |
| Arena: `battle-mode.engine.js` | 5,69 MB roh, **1,99 MB gzip** (live 1,55 s) | 16.11.: 12,5 MB gzip; 18.10.: 7,7 MB roh | ok |
| Arena: Bilder bis „Vor dem Anpfiff“ | 65 Dateien, 2,3 MB | – | ok |
| Abgabe der Einsatzliste (Klick bis „Zur Arena“) | 10–13 s | 21.11.: 9–17 s | ok |
| Spieltagsbuchung Server (Auto-Run inkl. Arena-Vorlauf per Node, 19 Spieltage Saison 2 Live-Abbild) | **Median 18,2 s** (15–38 s), davon Vorlauf Median 7,9 s; Spieltagswechsel Median 6,8 s (4,9–15 s) | 21.11.: Wertung 13,6 s **plus** Vorlauf 34–39 s | der Vorlauf ist 4–5× schneller; die Wertung ohne Vorlauf liegt bei ~10 s |
| Dasselbe im neuen Spiel (Saison 1, 20 Spieltage) | Median 21,5 s, Wechsel Median 6,9 s | – | – |
| Saisonwechsel (Skript: Abschluss + Kette + Neue Saison + KI-Kauflauf) | 163 s (alter Stand), 161 s (neues Spiel); davon KI-Kauflauf 125–130 s | 29.11.: Kauflauf 203 s | ok |
| Saisonwechsel in der App | Abrechnung 27,5 s, Verträge öffnen 10,2 s, **Neue Saison starten 138,8 s** (Server, mit KI-Kauflauf); nach den ersten Schritten je ~60 s keine Reaktion im Testbrowser | – | Neuladen nach Saisonende-Schritten messen (Browser-Profil); vermutlich Neuberechnung der Ableitungen auf 15 MB; Kauflauf mit Fortschritt anzeigen |
| Spieltag abschließen in der App (Klick bis Saisonstand) | **15,2 s** | 21.11.: Wertung 13,6 s (Skriptmessung) | – |

**Engine-Split #1882 (05.12.):** Er hat den Spieltag **nicht** schneller gemacht und konnte es nicht: die 34 Module werden
bytegleich zur selben `battle-mode.engine.js` zusammengesetzt (`scripts/engine-zusammensetzen.mjs`), der Browser und der
Node-Vorlauf laden dieselbe Datei. Schneller als am 21.11. ist der Arena-Vorlauf (34–39 s → ~8 s) und die Engine-Datei
(12,5 → 2,0 MB gzip); beides kam aus anderen Änderungen (Node-Vorlauf, ausgelagerte Bilder).

**Wo es am meisten bringt:** (1) gzip (gebaut; live −13 MB je Laden), (2) Blob #16 — er wächst je Saison um ~9 MB und jeder
Schreibweg schreibt ihn ganz, (3) Bild-Vorschauen auf Spieler/Team, (4) Neuladen nach Saisonende-Schritten.

## 7. Umgebung (kein App-Fehler, für spätere Läufe)

- Lokale Prod-Server wurden mehrfach von außen beendet (SIGTERM an alle zugleich). Server deshalb in einer Neustart-Schleife
  starten.
- Der Arena-Vorlauf über Chromium braucht lokal `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium_headless_shell-1243/...`
  (sonst `chromium_start` und die Arena zeigt die Brücken-Wertung „PPS-Duell-Brücke“ statt des Motors).
- Browser-Treiber müssen `dialog`-Ereignisse annehmen (`window.confirm` bei Abgabe und „Neue Saison starten“).
- Lokale Starts: `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 OLY_FEHLERPROTOKOLL=aus`.

## 8. Geänderte Dateien

`proxy.ts`, `server.ts`, `lib/server/api-kompression.ts`, `lib/persistence/spielstand-koerper.ts`,
`app/api/singleplayer-state/route.ts`, `lib/foundation/game-flow-controller.ts`, `lib/foundation/flow-blocker-routing.ts`; Tests
`tests/api-anmeldepflicht.test.ts`, `tests/api-kompression.test.ts`, `tests/spielstand-koerper.test.ts`,
`tests/gameplay-priorities-wiring.test.ts`, `tests/season-finale-panel.test.ts`. Prüfungen: gezielte Vitest-Läufe grün (37 Dateien
um Flow/Inbox, 8 um den PUT), `npx tsc -p tsconfig.next.json --noEmit` grün, ESLint auf allen geänderten Dateien sauber,
Fingerabdruck gleich Soll.
