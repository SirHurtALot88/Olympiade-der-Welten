# Saisonwechsel mit allen Saison-Stempeln, Ende-zu-Ende (29.11.)

Auftrag: den Saisonwechsel mit allen seit dem 28.11. als Saison-Stempel eingeführten Regeln am echten Spielstand durchfahren
(Wegwerf-Kopie, Produktionspfad, KI für alle Teams), dazu ein neues Spiel mit 32 KI-Teams und zwei Rückwege. Nichts wurde
auf den Server zurückgeschrieben, nichts am laufenden Spielstand umgebucht.

**Ergebnis kurz:** Der Wechsel Saison 2 → 3 läuft fehlerfrei. Jeder Stempel steht in Saison 3 auf dem erwarteten Wert, die
gebuchten Spieltage von Saison 2 bleiben bitgleich, alle 22 gespielten Spieltage am laufenden Stand (und 21 im neuen Spiel) buchen jede Disziplin aus dem Arena-Motor, ohne
Ausfall und ohne NaN. Umschlag und Eingabe-Hash tragen die Formate der Saison. Die Rückwege wirken wie dokumentiert ab der
nächsten Saison. **Keinen Code-Fehler in der Spiellogik gefunden, Wertung nicht angefasst.** Zwei Befunde betreffen den Betrieb
(Abschnitt 5). Behoben wurde nur ein Syntaxfehler in einem Hilfsskript (B5), das sich so gar nicht starten ließ.

## 1. Aufbau

| | |
|---|---|
| Abbild | `origin/live-save`, Stand 29.11. 06:00 UTC, Spielstand `new-game-1795114260527-nzr0z9` (Battle, Saison 2, Spieltag 1 gebucht) |
| Kopie | `/tmp/e2e/lauf.sqlite` (danach gelöscht) |
| Code | `origin/main` 0e61a9249 (29.11.) |
| Werkzeug | **`scripts/pruefe-saisonwechsel-stempel.ts`** (neu, wiederverwendbar, siehe Abschnitt 6) |
| Spieltage | `runLocalMatchdayAutoRun` mit `arenaModus: "quick-sim"` (Node-Motor, kein Chromium) + `executeMatchdayAdvance`, wie der Quick-Sim-Knopf |
| Saisonende | `runLocalSeasonCompletion` (Route `/api/season/completion`), `advanceSeasonTransitionToTransferWindow` („Verträge öffnen“), `applyPreSeasonNextSeasonSetup` (Route `/api/season/preseason-workflow`, `next_season_setup`), danach `fuehreKiPreseasonLaufAus` (der Dienst, den die Route im Hintergrund anstößt) |
| KI für alle | `applyGameModeOwnership` ohne Mensch-Teams (nur auf der Kopie) |

Gefahren: Saison 2 Spieltag 2 bis 20 (19 Spieltage), Saisonwechsel, Saison 3 Spieltag 1 bis 3. Neues Spiel: Anlage, Liga-Draft,
Saison 1 komplett, Wechsel nach Saison 2, Saison 2 Spieltag 1. Rückweg-Lauf: zweite Kopie vom Ende von Saison 2.

## 2. Stempel-Tabelle

„Platte“ = Rohwert in `season_states`, „Abfrage“ = Antwort der `…Fuer`/`…Aktiv`-Funktion. S2 = laufender Spielstand vor dem
Wechsel (Spieltag 20), S3 = nach dem Wechsel (Abfrage nach Spieltag 3 von Saison 3, gleich der vor Spieltag 1), Neu = neues
Spiel Saison 1.

| Regel | S2 vor dem Wechsel | S3 nach dem Wechsel | Neues Spiel S1 | erwartet S3 / neu |
|---|---|---|---|---|
| `wertungEinMass` | alt bis md1, neu ab md2 | neu | neu | neu ✔ (laufender Stand ab dem nächsten Spieltag, wie dokumentiert) |
| `wertungsModi` | Quelle „heute“ (4 Solo / 12 Team) | Quelle „saison“, 8 Solo / 8 Team | 8 / 8 | 8 / 8 ✔ |
| `kapitaenRegel` | aus | an, `verletzung: "halb"` | an, halb | an, halb ✔ |
| `battlefieldFormat` | domination5 bis md1, `domination5frei` ab md2 | `domination5frei` | `domination5frei` | ✔ |
| `basketballRegel` | puste (Umschlag „neu“) | `defense` (Umschlag „defense“) | `defense` | ✔ |
| `kampfRegel` | alt | neu | neu | ✔ |
| `formRegel` | v1 | v2 | v2 | ✔ |
| `zeitfahrenStrecke` | alt | lang | lang | ✔ |
| `wirtschaftsRegeln.laufzeitForderung` | – (alt) | neu | neu | ✔ |
| `wirtschaftsRegeln.aufAbsteiger` | – (alt) | neu, 6 feste Plätze | neu, 0 Plätze (keine Vorsaison) | ✔ |
| `wirtschaftsRegeln` übrige | quote/anker/kernschutz neu; toepfeS1, restgehalt, verkaufSchwellen, vertragsPlan fehlen (alt) | alle neu | alle neu | ✔ |
| `marketingRegel.teamAnteilMax` | fehlt → 65 | 70 (`klausel-v2`) | 70 | ✔ |
| `hockeyTorwart` | neu | neu | neu | ✔ |
| `breakingFormat` | tagteam | tagteam | tagteam | ✔ |
| `basketballPuste` | neu | neu | neu | ✔ |
| `climbingFormat` | canyon | canyon | canyon | ✔ |
| `wertungsSkalen` (pp / ergebnis / ppTagesanker) | c2 / e1 / an | c2 / e1 / an | c2 / e1 / an | ✔ |
| `sponsorRegel` | fehlt → alt | topf | topf | ✔ |
| `formkartenRegel` | plusminus | plusminus | plusminus | ✔ |
| `trainingsVorlieben` | fehlt → aus | v1 (an) | v1 | ✔ |
| `arenaRegel` | fehlt → aus | an | an | ✔ |
| `medaillenRegel` | fehlt → aus | an | an | ✔ |
| `marketingRegel` | an | an | an | ✔ |
| `kreditRegel` | raten | raten | raten | ✔ |
| `entwicklungsRegel` | fehlt → alt | neu2 | neu2 | ✔ |
| `belastungsRegel` | v2 | v2 | v2 | ✔ |
| `finanzenJeSpieltag` | v1 | v1 | v1 | ✔ |
| `ausruestungRegel` | Besitz an, Wirkung keine | dasselbe | dasselbe | ✔ |

### Neues Spiel (32 KI-Teams, Battle, `solo_1`)

Alle Stempel stehen ab Saison 1 auf dem neuen Wert (Spalte „Neues Spiel S1“ oben), und zwar schon auf der Platte, nicht erst in
der Lade-Migration. Danach komplett durchgespielt:

| Prüfung | Ergebnis |
|---|---|
| Liga-Draft | `ready`, Kader Ø 10,4 |
| 20 Spieltage Saison 1 | alle gebucht, 32/32 Zeilen je Disziplin, Quelle Arena/Pod, kein Ausfall, kein NaN, Umschlag vor/nach gleich |
| Saisonabschluss | ok; Sponsor-Abrechnung Σ 2531,8 C; **Medaillen Saison 1 gebucht: 120 Medaillen, Σ 32,0 C**; 0 Farb-Meister (seit dem Sponsor-Topf ersetzen die Farb-Partner den Farb-Meister) |
| Wechsel nach Saison 2 | ok; gebuchte Spieltage Saison 1 im Archiv bitgleich (`8a507a68469c`); Saisonstand 0; Aufsteiger R-C 14, B-B 15, V-V 16, Absteiger M-M 1, N-N 2, W-L 3 |
| Verträge und Kauflauf | 71 Vertragsenden, KI-Kauflauf 99 Käufe / 0 Verkäufe (203 s), Kader 8–14 (Ø 11,3) |
| Stempel Saison 2 | alle wie Saison 1 (neu), `aufAbsteiger` jetzt mit festen Plätzen |
| Saison 2 Spieltag 1 | Basketball + Fechten gebucht, Umschlag `basketball {defense}`, `fechten {einMass: neu}` |

## 3. Prüfungen am laufenden Spielstand

| Prüfung | Ergebnis |
|---|---|
| 19 Spieltage Saison 2 (md2–md20) | alle gebucht, Vorlauf je Spieltag „node“ (13–27 s), keine Blockade |
| Jede Disziplin gebucht | je Spieltag 32/32 Teamzeilen je Disziplin, Quelle `arena` bzw. `mini_dm_pod`, nie `pps`, keine Ausfall-Warnung |
| Vorlauf-Snapshot | Status `ready`, jede Arena-Disziplin `status: arena` mit Eingabe-Hash, Buchung ohne `arena_eingabe_divergenz` |
| Umschlag vor/nach Buchung | gleich an allen 22 Spieltagen (gezeigt = gebucht); S2: `tdm {kampf: alt}`, `time-trial {einMass: neu, zeitfahrenStrecke: alt}`, `basketball {basketball: neu}`; S3: `tdm {kampf: neu}`, `breaking {tagteam, einMass: neu}` |
| Eingabe-Hash trägt das Format | `hash-probe`: alten Stempel im Speicher eingesetzt → anderer Hash für time-trial, tdm, basketball, fechten, tennis, gewichtheben, breaking, hockey, climbing und die 4 Disziplinen mit abweichendem Wertungsmodus (showcase, eiskunstlauf, spurt, climbing) |
| Gebuchte Spieltage S2 unverändert | Fingerabdruck der 20 Spieltage (20 Spieltags-, 1280 Disziplin-, 4966 Spielerzeilen) vor dem Wechsel `ab95f067aeb0`, danach im Archiv (`seasonSnapshots`) `ab95f067aeb0`; der vom Server gebuchte Spieltag 1 `f76401cd7c3b` gleich dem Abbild |
| Saisonstand S3 | 32 Teams, alle Punkte 0 |
| Erwartungsrang Aufsteiger / Absteiger | Aufsteiger D-L 14, C-C 15, B-P 16 (von 16), Absteiger W-W 1, T-T 2, U-A 3 |
| Saisonabschluss | ok; Sponsor-Abrechnung 32 Teams, Σ 2286,4 C; Medaillen S2: keine (Regel in S2 aus — korrekt) |
| Kette | „Verträge öffnen“ bis `season_end_management`, danach sofort `next_season_setup` freigegeben |
| Verträge | Vertrags-Tick „18 freigegeben, 59 verlängert“, 18 Abgänge durch Vertragsende (= ablösefreier Verkauf), 1 angenommene Vertragsauflösung |
| KI-Kauflauf S3 | `completed`, 37 Käufe, 1 Verkauf, 130 s, keine Fehler-Warnung; Kader danach 9–14 (Ø 11,1), keiner unter 8 |
| Sponsor-Topf S3 | Regel `topf`, vorläufig beim Wechsel, nach Spieltag 3 eingefroren (Stichtag), 9 Sponsortermine; jedes Team mit Vertrag |
| Vorstand S3 | Freigabe je Team endlich, Quoten 0,7 / 0,8 / 0,9 / 1,0 |
| Finanzen je Spieltag S3 | 96 Buchungen (3 × 32), kein NaN; Σ Gehalt −267,8, Sponsor +213,8, Tickets +21,6, Dauerkarten +22,0, Marketing +29,2 C |
| NaN | kein NaN/Infinity in Kasse, Budget, Saisonstand, Gehalt nach jedem Spieltag und nach dem Wechsel |

## 4. Rückwege

Zweite Kopie vom Ende von Saison 2, Saisonwechsel mit `OLY_FORM_REGEL=aus OLY_ZEITFAHREN_STRECKE=alt OLY_KAMPF_REGEL=alt
OLY_KAPITAEN_ARENA=aus OLY_LAUFZEIT_FORDERUNG=alt`:

| Regel | S3 mit Rückweg | danach Variable entfernt |
|---|---|---|
| `formRegel` | v1 | v1 (bleibt) |
| `zeitfahrenStrecke` | alt | alt (bleibt) |
| `kampfRegel` | alt, Umschlag `tdm {kampf: alt}` an Spieltag 2 | alt (bleibt) |
| `kapitaenRegel` | aus | aus (bleibt) |
| `laufzeitForderung` | alt | alt (bleibt) |

Gegenprobe: dieselben fünf Variablen auf den schon gestempelten Saison-3-Stand des Hauptlaufs angewandt ändern nichts (v2 / lang /
neu / an / neu bleiben). Die Rückwege wirken also wie dokumentiert erst auf die nächste Saison, gestempelte Saisons rechnen wie
gestempelt. Wechsel, Kauflauf (37 Käufe), Abschluss und Spieltage liefen mit Rückweg genauso fehlerfrei.

## 5. Befunde

**B1 — Saison 2 des laufenden Spielstands lief ohne die Regeln vom 23./24.11. (Betrieb, kein Code-Fehler).** Saison 2 wurde am
27.11. um 10:05 UTC gestartet. Ihr Stempel auf der Platte kennt `marketingRegel`, `kreditRegel`, `ausruestungRegel`,
`belastungsRegel`, `finanzenJeSpieltag` und `wirtschaftsRegeln` nur mit `quote/anker/kernschutz` — alles Stand 23.11. früh.
Es fehlen `entwicklungsRegel` (main seit 23.11. 06:01), `arenaRegel`/`medaillenRegel` (23.11. 11:06), `toepfeS1` (23.11. 15:44),
`trainingsVorlieben`, `sponsorRegel` (24.11. 19:01). Der Code, der die Saison gewechselt hat, war also älter als main zu dieser Zeit.
Naheliegend: der Server hat zwischen 23.11. und 27.11. nicht ausgerollt (Auto-Deploy blockiert). Folge: Saison 2 rechnet
Sponsor alt, ohne Stadion-Platzarten, ohne Medaillen, ohne Trainingsvorlieben und mit der alten Entwicklungsregel — korrekt nach
der Regel „ohne Stempel rechnet die laufende Saison alt zu Ende“, aber nicht so, wie es geplant war. Ab Saison 3 greift alles.
Prüfen kann das nur Chris: `tail -n 200 /var/log/oly-deploy.log` und `git -C /root/Olympiade-der-Welten log -1` auf dem Server.

**B2 — Mehrere Rückweg-Variablen erreichen den Container nicht.** `deploy/hetzner/docker-compose.yml` reicht `OLY_FORM_REGEL`,
`OLY_ZEITFAHREN_STRECKE`, `OLY_KAMPF_REGEL`, `OLY_LAUFZEIT_FORDERUNG` (alle 28.11.), dazu `OLY_TRAINING_VORLIEBEN`,
`OLY_KI_VERTRAGSPLAN`, `OLY_KI_VERKAUF_SCHWELLEN`, `OLY_KI_RESTGEHALT`, `OLY_TOEPFE_AB_SAISON_1`, `OLY_FINANZEN_JE_SPIELTAG` und
`OLY_SPONSOR_REGEL` nicht durch. Ein Eintrag nur in `deploy/hetzner/.env` wirkt dort nicht. Bei Zeitfahren, Kampf-Regel und Sponsor
ist das so dokumentiert („nicht in compose eingetragen“), bei Form-Regel und Laufzeit-Forderung nicht. Der Rückweg im Code
funktioniert (Abschnitt 4); auf dem Server braucht er zusätzlich eine compose-Zeile. Nicht geändert, weil die Auslassung zum Teil
gewollt ist — Entscheidung für Chris.

**B3 — Formatstempel landen erst mit der ersten Buchung auf der Platte (Auffälligkeit, kein Fehler).** Der Saisonwechsel schreibt
`kapitaenRegel`, `formRegel`, `wirtschaftsRegeln` usw. direkt. Die Motorformate (`wertungEinMass`, `wertungsModi`,
`battlefieldFormat`, `basketballRegel`, `kampfRegel`, `zeitfahrenStrecke`, `hockeyTorwart`, `breakingFormat`, `basketballPuste`,
`climbingFormat`) entstehen dagegen in der Lade-Migration und werden vor dem Buchen des ersten Spieltags festgeschrieben
(`legacy-matchday-result-apply-service.ts`). Zwischen Wechsel und Spieltag 1 steht auf der Platte noch der Stempel der Vorsaison
(ungültig, weil andere `seasonId`); jede `…Fuer`-Abfrage rechnet dann dasselbe wie die Lade-Migration. Gemessen: nach dem
KI-Kauflauf noch „S2 alt“ auf der Platte, Abfrage „lang/neu“; nach Spieltag 1 „S3 lang/neu“ auf der Platte. Folge für den
Betrieb: wer einen Rückweg erst NACH dem Wechsel, aber VOR Spieltag 1 setzt, trifft die neue Saison noch — passt zu „ab der
nächsten Saison“.

**B4 — Testwerkzeug: das Team aus dem Spielstart bleibt menschlich.** Nach dem Wechsel stand D-P wieder auf `manual`
(`getProtectedHumanTeamIds` schützt `newGameFlow.selectedTeamId`), Spieltag 1 von Saison 3 blockierte deshalb mit
`missing_manual_lineup`. Im echten Spiel ist das richtig (D-P ist Chris' Team); für einen reinen KI-Lauf muss `alle-ki` nach dem
Wechsel noch einmal laufen. Nebenbei: die Kontrolleinstellung trägt dabei `displayLabel: "AI"` an einem `manual`-Team — nur
eine Beschriftung, nicht verfolgt.

**B5 — Syntaxfehler in `scripts/screenshot-training-kompakt.ts` (behoben).** Zeile 106 schachtelte doppelte Anführungszeichen
(`"[data-testid="training-plan-aendern"]"`, seit 3078a3489, 28.11.). Das Skript ließ sich so nicht starten, und ein volles
`npx tsc --noEmit` brach an dieser Stelle mit TS1005 ab, statt die übrigen Typfehler zu melden (die CI fährt dieses volle tsc nicht).
Behoben durch einfache Anführungszeichen außen; reine Skriptänderung, keine Wertung.

## 6. Fixes

| Datei | Änderung |
|---|---|
| `scripts/screenshot-training-kompakt.ts` | Anführungszeichen in Zeile 106 (B5) |
| `scripts/pruefe-saisonwechsel-stempel.ts` | neues Prüfskript |

Spiellogik und Motor unverändert; `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node` gibt weiter
**GESAMT `e27ce647f22b` (93 Einträge)**.

**Prüfskript** (immer auf eine Kopie unter `/tmp`, das Skript verweigert andere Pfade; ein Lauf zugleich):

```sh
OLY_APP_SQLITE_PATH=/tmp/e2e/lauf.sqlite OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 npx tsx scripts/pruefe-saisonwechsel-stempel.ts stempel <saveId>
```

Befehle: `stempel` (Tabelle Platte / geladen / Abfrage), `alle-ki`, `spieltage <n|rest>`, `saisonende [--ohne-kauflauf]`, `neu`,
`hash-probe`, `gebucht <seasonId> [matchdayId]`. Ein Lauf endet mit Code 1, wenn eine Prüfung fällt.

## 7. Korrekturliste für den laufenden Spielstand

Nichts umgebucht. Was ein Mensch entscheiden muss:

1. **Saison 2 ohne die Regeln vom 23./24.11.** (B1): Sponsor alt, keine Stadion-Platzarten/Tickets, keine Medaillen am Ende von
   Saison 2, keine Trainingsvorlieben, Entwicklung alt, Wirtschaftsregeln ohne toepfeS1/restgehalt/verkaufSchwellen/vertragsPlan,
   Marketing-Obergrenze 65 %. Vorschlag: so lassen (gebuchte Spieltage nie umbuchen), alles greift mit dem Wechsel nach Saison 3
   automatisch. Vorher den Deploy-Stand auf dem Server prüfen.
2. **Saison 2 rechnet mit „heute“-Zuordnung der Wertungsmodi, Kampf alt, Zeitfahren alt, Basketball Puste, Form v1, Kapitän aus**
   — so dokumentiert („ab dem nächsten Saisonwechsel“), keine Korrektur nötig.
3. **Wertung „Ein Maß“ und Battlefield `domination5frei` gelten in Saison 2 ab Spieltag 2** (Wechselliste) — so dokumentiert.
4. **D-P bleibt Chris' Team über den Wechsel** — richtig, keine Korrektur.
5. **compose-Durchreichung** für `OLY_FORM_REGEL` und `OLY_LAUFZEIT_FORDERUNG` (B2), falls die Rückwege auf dem Server nutzbar
   sein sollen.

## 8. Offene Punkte

- B1 auf dem Server bestätigen (Deploy-Log).
- B2 entscheiden: compose-Zeilen nachtragen oder die Doku der betroffenen Regeln auf „nur mit compose-Eintrag“ ändern.
- Medaillen wurden nur im neuen Spiel (Saison 1) gebucht gesehen; am laufenden Spielstand erst am Ende von Saison 3.
