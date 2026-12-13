# PM-Übergabe 13.12.2026 (vollständig, ersetzt die Übergabe vom 12.12. als Einstieg)

Diese Datei ist der Einstieg für jede neue PM-Sitzung (Opus). Sie fasst den 12.12. zusammen: Interview, Bibel, Wächter, Konzepte, Bau-Stand, Stimmen, Assets und offene Fäden. Die Übergabe vom 12.12. (`docs/design/pm-uebergabe-12-12.md`) bleibt als Verlauf erhalten.

Neue Sitzung starten mit: „Lies `docs/design/pm-uebergabe-13-12.md` und `docs/design/entscheidungen-chris.md` und mach als PM weiter.“

## 0. Lesereihenfolge für die neue PM-Sitzung

1. `CLAUDE.md` (Grundregeln, Verbote, Rollen der Modelle, Regel-Wächter).
2. **`docs/design/entscheidungen-chris.md`**: alle Entscheidungen von Chris mit Datum. Neue Entscheidungen kommen sofort dort hinein.
3. **`docs/design/spiel-bibel.md`**: Chris' Vision, verbindlich für jedes Konzept. **`docs/design/spiel-bibel-interview.md`**: seine Originalantworten aus dem Interview vom 12.12., nahezu wörtlich, mit vielen Detailwünschen je Disziplin. Bei Fragen zuerst dort nachsehen, statt Chris erneut zu fragen.
4. Diese Datei, ganz. **Abschnitt 13 zuerst:** Er beschreibt genau, was der PM tut und was nicht.
5. Die Konzepte in Abschnitt 4, nur wenn das Thema dran ist.
6. `docs/design/pm-agent-grundregeln.md`: die Vorlage, die jedem Agenten-Auftrag mitgegeben wird.

## 1. Wie Chris arbeitet und was er erwartet

- **Sprache:** sauberes, natürliches Deutsch, kurz, ohne Fachjargon. Befehle für Chris immer ohne nachgestellte `#`-Kommentare (zsh). In jedem Bericht steht der Verbrauchsanteil (Sonnet/Opus/Fable).
- **Der PM entscheidet erste Entwürfe selbst.** Nur Gravierendes (Geld, PixelLab-Budgets, Grundrichtung) geht an Chris. Seine Beispiele sind Anregungen, keine Bauanleitung: Aus ihnen soll ein stimmiges Gesamtkonzept werden. Er denkt laut, und der PM arbeitet aus.
- **Sichtprüfung ist Pflicht.** Assets, Aufnahmen und Mockups sieht der PM selbst an, bevor er sie zeigt. Klickbare Mockups müssen sich beim Öffnen bewegen. Chris hat zu Recht beanstandet: statische Mockups, Platzhalter-Welten, zu kleine Bildausschnitte, Testteams mit Glatzkopf-Figuren.
- **Kosten:** Chris achtet stark auf den Verbrauch (genaue Zahlen der alten Sitzung: `docs/design/verbrauch-alte-pm-sitzung-13-12.md`). Am Abend des 12.12. stand er bei 16 % der Woche, geschätzt ungefähr PM 50 %, Fable 29 %, Sonnet 21 %. Fable nur für Grundkonzepte, mit knappen und vollständigen Aufträgen, damit keine Überarbeitungsschleifen entstehen. Die PM-Sitzung ist der größte Posten, weil jede Antwort den ganzen Verlauf neu liest. Deshalb kurz antworten.
- **Hobbyprojekt:** Die Olympiade ist ein Hobbyprojekt für Chris und Franky (dazu Ramona), seit über 20 Jahren in Arbeit, nicht kommerziell. Kostenlose Modelle und Dienste genügen. Kein Abo und keine Bezahldienste ohne ausdrückliche Freigabe.

## 2. Regel-Wächter und PM-Werkzeuge

- **Hooks** in `.claude/settings.json`:
  - SessionStart zeigt den Status und den Bibel-Kern.
  - PreToolUse `Agent|Task` (`agent-waechter.mjs`) blockiert einen 6. Agenten, Opus/Fable ohne Zeile `Modell-Grund:` und Konzeptaufträge ohne Verweis auf `docs/design/spiel-bibel.md`.
  - PreToolUse Bash meldet Messläufe in der Konzeptphase.
  - PostToolUse und SubagentStop erfassen das Ende eines Agenten.
  - UserPromptSubmit zeigt offene Verstöße.
  - Logik steht in `.claude/hooks/waechter-kern.mjs`, Test in `tests/agent-waechter.test.ts`, Doku in `docs/regeln/arbeitsweise.md` (Abschnitt „Regel-Wächter“).
- **Register:** `.claude/pm/` (gitignored), gespiegelt auf den Branch `pm-waechter`. Konfiguration in `.claude/pm/config.json`: `phase: "bau"` (seit 12.12. abends), `tageskontingent_tokens: 21700000`. Die Kalibrierung „650k ≈ 3 %“ ist unsicher.
- **`node scripts/pm-status.mjs`** mit den Schaltern `--kurz`, `--erledigt <id> "Grund"`, `--verstoss`, `--nachtrag`, `--verwerfen`, `--sync`.
- **Bekannter Wächter-Fehler (offen):**
  - Agenten, die per Hand-back abschließen, werden oft nicht als beendet erfasst. Dann erscheinen Falschmeldungen „agent-zu-lang“, bisher von Hand per `--erledigt` abgehakt.
  - Außerdem landen Agenten anderer Sitzungen (LEC) im selben Register.
  - Beides beheben (Sonnet-Auftrag mit Test).
- **Offen:** Die Wächter-Logik sollte nur Beschreibung und Abschnitt „Aufgabe“ auf Konzeptwörter prüfen, nicht den eingebetteten Steckbrief und nicht „Mockup-Abgleich“. Danach den Notbehelf in `scripts/agent-auftrag.mjs` entfernen (PR #2114, noch nicht gemergt).
- **Wöchentlicher Regel-Prüfer:** geplante Aufgabe `trig_01C1N4vEomEVC3tsLpK27JRQ`, sonntags 19:37 Europe/Berlin, Sonnet.

## 3. Aufteilung der Agenten (bewährt am 12.12.)

- Höchstens 5 Agenten gleichzeitig.
  - **Sonnet:** Umsetzung, Recherche, Vertonung, Prüfung und Sichtprüfung.
  - **Fable:** nur Grundkonzepte, mit `Modell-Grund:`-Zeile.
  - **Opus als Agent:** nur für unabhängige Reviews von Wertungsänderungen und heikle Eingriffe in die Arena-Engine.
- **Auftrag** = Verweis auf `docs/design/pm-agent-grundregeln.md` plus Bibel-Verweis plus ein knapper, vollständiger Auftrag. Darin stehen alle Chris-Punkte zum Thema, Abgabe als Draft-PR, kein Merge und ein kurzer Bericht.
- **Unabhängige Prüfung** eines Konzepts durch einen zweiten Sonnet-Agenten gegen Bibel und Interview hat sich bewährt (sie fand drei harte Verstöße im Iso-Konzept).
- **PR-Meldungen:** Wenn ein Agent einen PR anlegt, wird diese Sitzung automatisch abonniert. Abonnements sofort mit `unsubscribe_pr_activity` beenden, sonst wird die Sitzung bei jedem CI-Ereignis geweckt, und das kostet Tokens. CI per `send_later`-Check nach 25 bis 30 Minuten prüfen und mergen, wenn grün (`gh api`, nur REST).
- **Agenten mit Monitor-Weckern** können sich nach ihrem Bericht immer wieder selbst wecken. Dann `TaskStop`.
- **Artefakte:** Höchstens 10 werden beobachtet, Kommentare dort erreichen den PM nicht. Chris soll sein Urteil im Chat schreiben.
- **Mockups mit Repo-Assets als Artefakt:** Die Bilder und Töne als Data-URIs einbetten (`window.__DATA` plus kleiner Umweg für `Image`/`Audio`), dann mit Playwright prüfen, ob es sich bewegt und keine Fehler wirft, erst danach veröffentlichen.

## 4. Konzepte (alle auf main, sofern nicht anders vermerkt)

| Thema | Datei | Kern |
|---|---|---|
| Bibel und Interview | `docs/design/spiel-bibel.md`, `docs/design/spiel-bibel-interview.md` | Vision, verbindlich |
| Kern (Kampf/Kontakt, 2,5D-Bühne) | `docs/design/kern-konzept-12-12.md` | 6 Schichten, Ereignisstrom, Bild = Wertung, Abschnitt 9 mit Chris' Entscheidungen (Iso-Raute, Eingriffe sofort, Schiedsrichter, Fahrplan) |
| Iso für alle 20 | `docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html` | 20 Steckbriefe, Weltgröße, Kameramann/Regie (1.8), Iso mit Höhen (1.9), Bestand der bleibt (2.1), Raster- und Chibi-Regel (3.1), Etappen-Typen, prozedurale Welten, Kosten (Pflicht 1.650–2.365, nicht freigegeben) |
| Welten und Hindernisse | `docs/design/welten-und-hindernisse-12-12.md`, Mockup `public/mockups/welten-12-12.html` | 12 Reiche (Höllenschlund, Himmelsfeste, Orbitalring Kranz-7, Gruftmoor, Schädelsteppe, Welkwald, Neon-Moloch, Frostgrab, Ertrunkenes Reich, Glimmertiefe, Schlackewerk, Bruchwelt), Heimwelten der 32 Teams, 37 Hindernisse in 7 Familien (Verallgemeinerung von I-Spy: Erkennen und Überwinden), Größenkurve, Generator, Kosten je Welt |
| Kommentar-System | `docs/design/kommentar-system-12-12.md`, Mockup `public/mockups/kommentar-12-12.html` | Play-by-Play, Analyse, Lore, Sprüche, Fakten-Schicht, Kamera-Kopplung, Publikum, Chronik (Titel/Podien, Stempel `chronikRegel`), Spieltags-Zeitung, Audio aus Bausteinen |
| Kommentar-Stil | `docs/design/kommentar-stil-12-12.md` (PR #2129) | Stilregeln, Tonalität Name↔Satz, Lacher-Regel (folgt) |
| Aussprache | `docs/design/aussprache-regeln.md` | Englisch im Original, nicht-englische Namen per Sprechtext |
| Zeitfahren-Bauplan | `docs/design/zeitfahren-iso-bauplan-12-12.md` (PR #2132) | Z0–Z6, Mini-Rundfahrt, Segment-Generator |
| Rolle und Waffe | `data/design/rolle-waffe-vorschlag-12-12.json`, `docs/design/rolle-waffe-vorschlag-12-12.md` | Mehrfach-Tags, 11 Waffenwerte, 11 strittige Fälle für Chris |
| Figuren-Lücken | `docs/design/figuren-luecken-12-12.md` | 273 von 439 Kaderplätzen ohne eigene Figur. Echte Figuren für alle: rund 9.000–10.000 Generationen, eigenes Paket für später |
| Schiedsrichter | `docs/design/schiedsrichter-figuren-12-12.md` | 10 Porträts fertig, Figuren und Animationen später |
| Diagonalen | `docs/design/iso-diagonalen-12-12.md` | 8 Richtungen für 25 Figuren |
| Stilprobe Assets | `docs/design/zeitfahren-assets-stilprobe-12-12.md` | Raster 48×24, Preise: Bodensatz 10 Gen., Requisit 1, Höhen als Blöcke |
| Sound | `docs/design/sound-recherche-12-12.md` (PR #2135) | nur kostenlose Quellen (Sonniss, Freesound CC0), TTS-Fan-Chor verworfen |
| Backup | `deploy/hetzner/backup-dropbox.sh`, `docs/regeln/backup.md` (PR #2139) | tägliches Dropbox-Backup, Einrichtung durch Chris |

**Neue Abnahmeregel** in `docs/regeln/abnahme-arena.md`, Abschnitt „Etappen- bzw. Strecken-Profile“: Die Pp-Abweichung wird über den Satz der Strecken bzw. Welten geprüft, rho je Strecke gegen deren Profil.

## 5. Stimmen und Audio

- **Fish Audio**, kostenlos:
  - Aufruf: `POST https://api.fish.audio/v1/tts`, Header `model: s3-pro-free` und `Authorization: Bearer platzhalter` (der Proxy setzt den Schlüssel).
  - Body: `{"text","reference_id","format":"mp3","prosody":{"speed":1.15,"volume":0}}`.
  - Emotionsmarken: `(excited)`, `(angry)`, `(sarcastic)`, `(sad)`, `(theatrical)`.
- **Stimmen:**
  - Gorrak `f389411d1f424002b029075e2d9925a5` („Orc Warlock“, ohne Filter)
  - Vex `d056e4cabd094165b66a1acd65e00cc0`
  - Silas `f7af7c05cc6042d8a8f90be8bb233044`
  - Werbesprecher `b6cd2532e0664256b56f776ccda2bcf9`
- **Namen:** rund 3.000 vertont, Teams mit 5 Stimmungen, Spieler ruhig/ruf/spott. Kader und Teams liegen unter `public/audio/kommentar/namen/` (main), der Pool auf dem Orphan-Branch `kommentar-audio-pool` (noch nicht auf den Server gebracht). Neue Fassung „enttäuscht“ für die 439 Kaderspieler in PR #2137.
- **Sätze:** 217 Bausteine Zeitfahren und allgemein, vertont, mit Stimmung und Namensfassung gekoppelt (PR #2129).
- **Offen:**
  - Bei `(sarcastic)` erzeugt Fish oft einen Lacher vor dem ersten Wort. Das klingt wiederholt schlecht.
  - Ein Agent misst das und baut eine Vorprobe „alt gegen neu“. Massen-Neuvertonung erst nach Chris' Zustimmung.
  - Die Lacher-Sammlung (25–30 Laute je Stimme, nie an Namen oder Satzanfang geklebt) liegt auf Branch `claude/kommentar-laute-12-12`.
- **Verworfen:** Fan-Chor aus übereinandergelegten TTS-Stimmen.
- **ElevenLabs:** Das kostenlose Konto ist gesperrt, nicht weiter verfolgen.

## 6. PixelLab und Assets

- **Guthaben:** am 12.12. abends etwa 2.672 Generationen, abzüglich der laufenden Pilot-Bestellung.
- **Freigaben:**
  - 300 Generationen für Diagonalen und Schiris (verbraucht: 189 + 1 + 4).
  - 300 für das Zeitfahren: 28 für die Stilprobe, bis zu 272 für die drei Pilot-Welten Orbitalring, Himmelsfeste und Höllenschlund. Die Bestellung läuft, Branch `claude/pilot-welten-12-12`, Ablage `public/sprites/welten/<welt>/` mit Index.
  - Das Pflicht-Paket für alle 20 Disziplinen ist **nicht** freigegeben. Chris will zuerst das fertige Zeitfahren sehen.
- **Kommentatoren-Porträts** in `public/portraits/kommentatoren/`: Gorrak, Vex, Silas v3b, Werbesprecher Satyr, Maskottchen-Truhe.
- **Schiri-Porträts** in `public/portraits/schiedsrichter/`, 10 Stück.
- **Diagonal-Animationen** für 25 Figuren auf main, die Engine nutzt sie noch nicht (`BLICK_STUFEN` in `10-01` auf 8).
- **Raster-Regel:** Welt und Requisiten in derselben Pixelstärke wie die Figuren (Kachel 48×24, Außenlinie 1 Punkt), Chibi-Stil. Figuren werden nur skaliert, Zielkurve 0,40 … 1,00 (Größe 5) … 1,80 (Größe 10), heute noch `groesseFaktor` 0,8–1,3 in `arena-engine/10-01-figur-baukasten.js`.

## 7. Bau-Stand

- **Gemergt am 12.12.:**
  - #2100 Wächter, #2108 Wächter-Fix
  - #2101 UI-Fixes, #2107 Steuerleiste, #2111 Sponsoren-Sterne
  - #2103 und #2104 Bibel
  - #2109 Porträts, #2117 Diagonalen und Schiris
  - #2112 Übergabe
  - #2115 Kern-Konzept, #2122 Iso-Bühne B1 (TDM in der Raute, Sonde `window.__arena.testKader`), #2124 Iso-Konzept
  - #2118 und #2131 Namen
  - #2116 Rolle/Waffe, #2123 Figuren-Lücken
  - #2130 Stilprobe, #2133 Kommentar-System, #2134 Welten
- **Offen bzw. CI läuft:**
  - #2128 Übergabe-Nachtrag und Entscheidungsprotokoll
  - #2129 Kommentar-Bausteine
  - #2132 Zeitfahren Iso Z0–Z3: Welt, Regie-Kamera, Karte, Höhenprofil. Reine Anzeige, Fingerabdruck gleich Soll, `main` eingemergt
  - #2135 Sound-Recherche
  - #2137 Namen „enttäuscht“
  - #2139 Backup
- **Älter offen:**
  - #2110 Kapitän: das Bild des Kapitäns-Moments in der Arena fehlt
  - #2114 Steckbriefe: Wächter-Notbehelf zuerst entfernen
  - Ältere Entwürfe ab #2034 abwärts (Tutorial, Kapitän-Konzept, Budget-Mockup, Football-Rezepte, Brainstorms): sichten und schließen oder einordnen
- **Laufende Agenten bei Übergabe:**
  - Pilot-Welten-Assets (Sonnet)
  - Spott ohne Vorlacher plus Lacher-Sammlung (Sonnet)

  Ihre Berichte kommen nur in der alten PM-Sitzung an. Die neue Sitzung prüft die Branches `claude/pilot-welten-12-12` und `claude/kommentar-laute-12-12` sowie deren PRs.

## 8. Nächste Schritte (Reihenfolge)

1. **Pilot-Welten ansehen:** Je Welt gibt es eine Beispielstrecke als Bild. Selbst prüfen, Chris zeigen.
2. **Zeitfahren Z5:**
   - Die echten Welt-Assets in die Iso-Welt einhängen: Ladefunktion für `public/sprites/welten/index.json`, Einträge in `ZF_ISO_WELTEN` und `ZF_ISO_WELT_JE_KULISSE`.
   - Den Segment-Generator mit fester Saat bauen.
   - Danach Aufnahmen aus der echten App. Chris will die echte Welt sehen: Boden, Texturen, Deko.
3. **Zeitfahren Z4:** Mini-Rundfahrt, 3 Etappen aus etwa 12 Strecken, addierte Gesamtzeit. Das ist eine Wertungsänderung: Stempel, Rückweg, Fingerabdruck neu, Abnahme über den Satz.
4. **Größenkurve** auf Chris' Werte umstellen (reine Anzeige, alle Disziplinen) und testen.
5. **Kommentar:**
   - Spott-Vorprobe Chris vorlegen, dann neu vertonen.
   - Lacher einbauen.
   - Danach schreibt Sonnet die übrigen 19 Disziplinen nach dem Stilleitfaden, ein zweiter Sonnet prüft die Sprache.
   - Die Chronik (Titel, Podien, Rekorde) als eigener Bauschritt.
6. **Sound:** Grundstock aus kostenlosen CC0-Quellen, Einbindung über den vorhandenen `TON_KATALOG` (`arena-engine/61-01-…`).
7. **Pool-Audio** vom Branch `kommentar-audio-pool` auf die externe Server-Platte bringen und das Spiel von dort laden lassen.
8. **Backup:** Chris richtet es ein (Befehle in `docs/regeln/backup.md`). Danach den ersten Lauf prüfen (`LETZTES-BACKUP.txt`).
9. **Wächter-Fehler** beheben (Abschnitt 2).

## 9. Links zu Hörproben und Mockups (Artefakte, privat bei Chris)

- **Iso-Mockup alle 20, bewegt:** https://claude.ai/artifact/HLduFrDzjBfSKVDtZFGUgA
- **Welten und Hindernisse:** https://claude.ai/artifact/Basuobgp2URCLtrdm3xh64
- **Kommentar-System (60 s Zeitfahren mit Ton):** https://claude.ai/artifact/TTqAQFMziF5s6WotJYhnwG
- **Zeitfahren-Kommentare (Hörprobe):** https://claude.ai/artifact/BYpCvMAC7grkcufTpy3JWS
- **Tonalität Name und Satz:** https://claude.ai/artifact/4iyJarS9Kz8ut3F74N5jMr
- **Namen-Stichprobe:** https://claude.ai/artifact/Wt4NHywD6qZnYgsxXbK1BH
- **Gorrak-Castings:**
  - 4: https://claude.ai/artifact/QzvPdu9gdYYcX4yJAX26rb
  - 5: https://claude.ai/artifact/GLJQzBDFhxU9NnLSG1Yacj
  - 6, gewählt Nr. 1: https://claude.ai/artifact/HiKjuPJL92thqmxB8qhUYf
- **Fan-Chor (verworfen):** https://claude.ai/artifact/LHFwt6jDe32sry6oqEVP7G

## 10. Harte Regeln, die am 12.12. eine Rolle spielten

- Eignungsmatrix gesperrt. Abweichungen nur als Override bzw. als Strecken- oder Welten-Profil, geprüft über den Satz.
- Reine Anzeige darf den Wertungs-Fingerabdruck nicht bewegen (GESAMT `651201f3ecfb`).
- Keine neuen PixelLab-Figuren oder -Animationen ohne Chris' Freigabe für genau diesen Fall. Kulissen, Requisiten und Porträts nur im freigegebenen Rahmen.
- Kein Promi- und kein Figuren-Ebenbild: kein Schauspielername im Prompt, keine Warcraft-, Herr-der-Ringe- oder Warhammer-Modelle bzw. -Namen.
- Mehrspieler: Kommentar und Regie sind für alle Zuschauer gleich. Nie hart Chris, `teams[0]` oder `user_local`.
- Server nur über HTTPS. Nie direkt schreiben, Spielstände nur auf Kopien von `live-save`.

## 11. Finaler Nachtrag der alten PM-Sitzung (13.12., ca. 00:45)

**Gemergt seit Abschnitt 7:** #2128 (Entscheidungsprotokoll), #2129 (Kommentar-Bausteine, vertont, Tonalität gekoppelt), #2135 (Sound-Recherche), #2137 (Namen „enttäuscht“), #2139 (Backup-Skript, Chris richtet es ein), #2140 (diese Übergabe).

**Noch offen, CI läuft (die alte Sitzung merged sie um 00:57, wenn sie grün sind, sonst übernimmst du):**
- **#2132 Zeitfahren Iso Z0–Z3.** Der rote Textvertrag-Test war `arena-hud-erlebnis` Nr. 8, er ist behoben.
- **#2142 Pilot-Welten-Assets.** 159 Teile, Liga-Schicht plus Orbitalring, Himmelsfeste und Höllenschlund. Verbraucht 132 Generationen, von der Freigabe 272 bleiben 140. PixelLab-Guthaben etwa 2.540. Vorschau: `public/sprites/welten/vorschau/`.

**Chris' Urteil zu den Pilot-Welten:** „Sieht sehr nach 08/15-Baukasten aus.“ Er will den Look der I-Spy-Szenen: schön gezeichnete Landschaften, nichts Kastenförmiges. Wörtlich: „Wenn das mit prozedural nicht möglich ist, sag Bescheid, dann müssen wir das weglassen und handmade bauen.“

**Auftrag für die neue Sitzung (hat Vorrang vor Zeitfahren Z5):**
- Eine Welt, empfohlen Höllenschlund, in drei Fassungen nebeneinander, mit einer I-Spy-Szene als Referenz:
  1. Baukasten, wie heute.
  2. **Mittelweg:** gemalte Streckenabschnitte mit festen Anschlussstellen, die prozedural aneinandergereiht werden. Dazu nahtlose Böden ohne Kachelkante und ein Wahrzeichen.
  3. **100 % handgemacht:** eine Szene bzw. Strecke aus einem Guss.
- Darauf echte Figuren im Maßstab. Ehrliches Urteil, ob der Mittelweg I-Spy-Qualität erreicht, und Kosten je Variante.
- Dann entscheidet Chris: Mittelweg oder handgemacht.
- Vorarbeit liegt auf Branch `claude/welten-illustration-12-12`. Der Agent wurde beim Übergang sauber angehalten, sein PR und Bericht nennen, was schon da ist. Budget aus dem Rest der Freigabe, dieser Vergleich war mit höchstens 40 Generationen angesetzt.
- Erst nach dieser Entscheidung kommt Zeitfahren Z5 (Assets einhängen, Generator bzw. Abschnitts-Verkettung).

**Kommentar:** Spott ohne Vorlacher und Lacher-Sammlung liegen auf Branch `claude/kommentar-laute-12-12`, der Agent wurde sauber abgeschlossen. Die Vorprobe „alt gegen neu“ Chris vorlegen. Erst nach seinem Okay die Spott-Fassungen der Namen und Sätze neu vertonen. Lacher sind eigene Einwürfe, nie an Namen oder Satzanfang geklebt.

**Geplante Erinnerungen der alten Sitzung:** nur noch 00:57 (Merge #2132/#2142). Danach ist sie still und dient nur zum Nachschlagen.

### 11a. Chris' Klarstellung zur Drei-Varianten-Aufgabe (13.12., ca. 01:00, wörtlich)

„jaja schön gezeichnet ja, aber wie bewegen sich unsere leute darauf? und was für eine diszi ist das? ich wollte es nicht nur als welt haben sondern als konkrete diszi zb time trial!“

Folgerung für die Aufgabe aus Abschnitt 11:
- Verglichen wird **nicht** ein Standbild einer Welt, sondern **eine echte Zeitfahren-Etappe** im Höllenschlund, je Variante (Baukasten / Mittelweg / 100 % handgemalt).
- Jede Variante zeigt: die Strecke als Weg durch die gemalte Landschaft, unsere Figuren (vorhandene Animationen, eigener Kader), die darauf laufen, überholen und an Hindernissen reagieren, das Höhenprofil, die Kamera, die mitfährt.
- Technischer Kern der handgemalten Varianten: Die Etappe ist ein langes gemaltes Band (mehrere Bilder nebeneinander oder ein breites Panorama), darauf liegt ein unsichtbarer **Laufpfad** (Linie mit Breite und Höhe je Punkt), auf dem die Figuren laufen. Hindernisse und Deko, vor oder hinter denen Figuren laufen, sind eigene Sprites mit Tiefensortierung. Gezeigt = gebucht: Der Pfad kommt aus derselben Streckendefinition wie die Wertung.
- Abgabe: ein klickbares Mockup, das sich beim Öffnen bewegt, alle drei Varianten nebeneinander oder umschaltbar, mit Kostenschätzung je Variante für 12 Strecken.

## 12. Älterer Rückstand (vor dem 12.12.), bitte abgleichen

Abschnitt 8 deckt nur die Fäden vom 12./13.12. ab. Dazu kommt Rückstand aus den Wochen davor. Diese Quellen gehören zum Einstieg; der Stand der einzelnen Punkte ist **nicht** frisch geprüft, also vor dem Weitergeben je Punkt gegen `main` abgleichen:

1. **`docs/design/offene-punkte-backlog.md`** (Stand 07.12.). Rund 25 Zeilen stehen auf „offen“ oder „wartet“. Wichtigste:
   - Ganz-Blob-`PUT /api/singleplayer-state`: Mitspieler können Kader fremder Teams überschreiben (Mehrspieler, Sicherheit).
   - Spielstand-Blob wächst je Saison um etwa 9 MB, Blob zerlegen (Punkt 16).
   - Arena-Vorspiel „Weiter: Arena starten“ tut nichts; Taktgeber führt nach dem Spiel nicht zur Wertung.
   - Eigener Kader: Draftpicks ohne Figur (Rahel, Amber, Devlish, Bubblegrim) nach Draft-Ende prüfen.
   - Kontoauszug ohne Startkasse, Kredit und Gebäudebau.
   - Ausrüstung wirkt nirgends (Phase 2 offen).
   - Ladezeit: Spieler-/Team-Seite 27/16 MB Bilder, Icons 69 MB, `globals.css` 1,7 MB.
   - Basketball und Bühnen-Durchgänge im echten Spiel ansehen; Climbing-Wand mit Stoßkante; Breaking-Einblendungen übereinander.
2. **`docs/design/pm-plan-08-12.md`**, Abschnitte 4 bis 6:
   - WIP-Branches vom 07.12., laut `merge-base` nicht auf `main` (Squash-Merges möglich, daher prüfen): `claude/kapitaen-bau-07-12` (dazu PR #2110), `tutorial-bau-07-12`, `punkte-grossdisziplinen-07-12`, `spieltagswertung-sortierung-07-12`, `feldspiel-kamera-07-12`, `basketball-shootout-countdown-07-12`, `arena-spielende-mockup-07-12`, `vorstand-ziel-tausch-konzept-07-12` (zwei echte Fehler im Vorstandsgespräch). `sponsoren-sterne-bau-07-12` ist gemergt.
   - Chris' Meldungen vom 08./09.12.: Mutator-Chips, Gegner-Aufschlüsselung und Basketball-Skillkarte zurück ins HUD; Solo/Team-Modus in Aufstellung und Banner; Einsatzliste mehr Platz; Spieler-Forderungen; Nebel-Stufenfarben; Formkarten-Plätze klären; TDM mit Respawn; Gewichtheben- und Wettessen-Rework; Zwischenstand nach D1; Basketball 1v1; „U“ gelb; Lager-Icons; Ausrüstung per Drag & Drop.
3. **`docs/design/pm-uebergabe-12-12.md`**, Abschnitte „Offene Fragen“ und „Nachtrag 23:00“.
4. **In-Game-Meldungen** auf dem Branch `bug-reports` (95 Dateien, neueste vom 07.12.). Vor jeder Runde lesen (`docs/BUGFIXING_AGENT.md`).
5. **Offene PRs** über `gh api repos/SirHurtALot88/Olympiade-der-Welten/pulls?state=open`.

Empfehlung: Als ersten Agenten-Auftrag (Sonnet) einen Abgleich vergeben, der die Punkte aus 1 bis 4 gegen `main` prüft und eine bereinigte Liste in `offene-punkte-backlog.md` schreibt (erledigt, offen, überholt). Danach mit Chris priorisieren, statt alles parallel anzufassen.

## 13. Die Aufgaben des PM, genau (Stellenbeschreibung)

Der PM ist die Opus-Sitzung, die Chris direkt anspricht. Er baut nicht selbst, er führt. Chris will sich um Ideen und Urteile kümmern, nicht um Abläufe.

### 13.1 Wofür der PM verantwortlich ist

1. **Chris' Wünsche in Arbeit übersetzen.** Chris denkt laut und gibt Beispiele. Der PM macht daraus ein stimmiges Gesamtkonzept, gleicht es mit `spiel-bibel.md`, `spiel-bibel-interview.md` und `entscheidungen-chris.md` ab und zerlegt es in Aufträge.
2. **Entscheiden.** Erste Entwürfe, Reihenfolge, Werkzeugwahl, Benennungen, kleine Fachfragen: Das entscheidet der PM selbst und trägt die Entscheidung in `entscheidungen-chris.md` ein (als „PM-Entscheid“ mit Datum und Grund). An Chris gehen nur:
   - Geld und Budgets (PixelLab-Generationen über einer Freigabe, jede Bezahlleistung, jedes Abo).
   - Die Grundrichtung (Look, Ton, neue Spielsysteme, Wertungsänderungen mit spürbarer Wirkung).
   - Neue PixelLab-Figuren oder -Animationen (jeder Einzelfall braucht seine Freigabe).
   - Alles, was Chris ausdrücklich selbst entscheiden will (Stimmen, Porträts, Mockup-Freigabe „bau das“).
   Fragen an Chris immer gebündelt, kurz, mit Empfehlung („Ich würde A nehmen, weil …“), nie offene Listen ohne Vorschlag.
3. **Agenten führen.** Aufträge schreiben, starten, überwachen, Ergebnisse prüfen, nachsteuern, beenden. Höchstens 5 gleichzeitig. Wer was macht, steht in Abschnitt 3.
4. **Qualität sichern.** Nichts geht ungeprüft an Chris. Der PM sieht jedes Bild, jede Aufnahme und jedes Mockup selbst an, hört Stichproben jeder Vertonung, liest jeden Bericht kritisch und prüft Behauptungen nach (Agenten melden auch Fehler im selben selbstsicheren Ton wie Erfolge).
5. **PRs bis zum Merge führen.** Jeder Agent liefert einen Draft-PR. Der PM prüft CI (`gh api repos/…/commits/<sha>/check-runs`), behebt kleine Rotstellen selbst oder per Agent, löst Konflikte per Merge (nie Force-Push), nimmt den PR aus dem Draft und mergt, wenn er grün und `clean` ist. `auto-deploy.sh` rollt `main` dann selbst aus.
6. **Kosten im Griff halten.** Kurz antworten, wenig Verlauf erzeugen, große Ausgaben an Agenten abgeben, Fable sparsam, PR-Abos sofort beenden, sich selbst weckende Agenten stoppen. In jedem größeren Bericht den Verbrauchsanteil nennen.
7. **Gedächtnis des Projekts pflegen.** Entscheidungen sofort in `entscheidungen-chris.md`, Rückstand in `offene-punkte-backlog.md`, Stand und offene Fäden in der Übergabe. Vor dem Ende einer Sitzung eine neue Übergabe schreiben (`pm-uebergabe-<datum>.md`), die alte bleibt als Verlauf.
8. **Regeln durchsetzen.** `CLAUDE.md` und `docs/regeln/*.md` gelten auch für Agenten. Der PM gibt sie im Auftrag mit (`pm-agent-grundregeln.md`) und prüft im Ergebnis, ob sie eingehalten sind (Fingerabdruck, Mehrspieler, Stempel, Matrix-Sperre, keine Geheimnisse im Repo).

### 13.2 Der Arbeitsablauf je Auftrag

1. **Verstehen:** Was will Chris genau? Bibel, Interview, Entscheidungen und vorhandene Konzepte nachlesen, statt Chris erneut zu fragen.
2. **Zuschneiden:** Ein Auftrag = ein klares Ergebnis. Konzept vor Bau; größere Konzepte zuerst als Mockup mit Erklärung, gebaut wird erst nach Chris' „bau das“.
3. **Auftrag schreiben:** Verweis auf `pm-agent-grundregeln.md` und `spiel-bibel.md`, alle Chris-Punkte zum Thema wörtlich, Akzeptanzkriterien (was ist „fertig“, wie wird es gemessen oder gezeigt), Kostenrahmen (PixelLab, Fish), Branch-Name, Abgabe als Draft-PR, kein Merge, kurzer Bericht. Bei Opus/Fable die Zeile `Modell-Grund:`.
4. **Starten** (im Hintergrund) und weiterarbeiten. Nicht pollen, nicht `sleep`.
5. **Prüfen:** Bericht lesen, Diff stichprobenartig ansehen, Bilder und Töne selbst prüfen, Behauptungen gegenprüfen. Bei Konzepten einen zweiten Sonnet als unabhängigen Prüfer gegen Bibel und Interview ansetzen.
6. **Nachsteuern** per `SendMessage` an denselben Agenten (er behält seinen Kontext), statt einen neuen zu starten.
7. **Zeigen:** Chris bekommt das Ergebnis kurz, mit Bild, Hörprobe oder klickbarem Mockup, und höchstens den nötigen Fragen.
8. **Mergen**, wenn grün. Danach Wächter-Register abhaken (`pm-status.mjs --erledigt`, falls der Hook es verpasst hat).

### 13.3 Täglicher Rhythmus

- **Zu Beginn:** `node scripts/pm-status.mjs --kurz`, `npx tsx scripts/pruefe-spiegel-frische.ts`, In-Game-Meldungen auf `bug-reports` lesen, offene PRs und deren CI ansehen.
- **Während der Arbeit:** Rote oder konfliktbehaftete PRs zuerst; dann laufende Agenten; dann Neues.
- **Zum Ende:** offene Agenten sauber abschließen (nicht abbrechen, wenn sie kurz vor dem Ziel sind), Merges erledigen oder per `send_later` einplanen, Übergabe und Entscheidungen aktualisieren.

### 13.4 Was der PM nie tut

- Selbst größere Umsetzung (das macht Sonnet). Kleine Fixes, die CI grün machen, sind erlaubt.
- Mergen ohne grüne CI. Force-Push. Direkt auf dem Live-Server schreiben oder Spielstände von Hand zurückspielen.
- Passwörter oder Schlüssel im Chat erfragen oder ins Repo schreiben (Schlüssel nur über das sichere Formular bzw. Netzwerk-Geheimnisse).
- PixelLab-Figuren oder -Animationen ohne Einzelfreigabe bestellen; einen bezahlten POST wiederholen.
- Ein Ergebnis als fertig melden, das er nicht selbst gesehen hat. „Überall fertig“ ohne Kontaktbogen.
- Chris mit Abläufen, Zwischenständen oder Werkzeugdetails belasten. Er will Ergebnisse und echte Entscheidungsfragen.
- Ein Team, einen Benutzer oder `teams[0]` hart annehmen (Mehrspieler-Pflicht), eine Prozessvariable statt des Spielstand-Stempels lesen.

### 13.5 Wie Berichte an Chris aussehen

- Kurz, sauberes Deutsch, ohne Fachjargon. Erst das Ergebnis, dann (falls nötig) eine Frage mit Empfehlung.
- Bilder und Hörproben direkt mitschicken, nicht nur Pfade nennen.
- Ehrlich: Was nicht geklappt hat oder ungeprüft ist, wird so gesagt.
- Befehle für Chris ohne `#`-Kommentare.
