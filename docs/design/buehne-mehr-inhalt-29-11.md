# Bühne mit mehr Inhalt: Showcase, Wettessen, Speed-Schach (29.11.)

Chris, 29.11.: „bau das, alles mit deinen Empfehlungen“ – zu den Vorschlägen 5.3, 5.6 und 5.7 aus
`docs/design/spieldauer-angleichen-29-11.md`. Die drei Bühnen waren vom **Inhalt** her zu kurz (60–62 s bei Tempo 1×,
Zielband 180–360 s). Eine Dehnung hätte nur Zeitlupe ergeben. Deshalb gibt es mehr Inhalt: denselben Block dreimal.

## 1. Was sich ändert

| Disziplin | bisher | neu |
|---|---|---|
| Showcase | ein Auftritt je Act, 5 Durchgänge | **drei Auftrittsrunden** zu je 5 Durchgängen, gewertet als Summe |
| Wettessen | ein Wettbewerb, 10 Minuten | **drei Gänge** (Vorspeise, Hauptgang, Nachtisch) zu je 10 Minuten, gewertet als Summe |
| Speed-Schach | eine Partie je Brett, 10 Züge | **drei Partien je Brett** zu je 10 Zügen; das Brett gewinnt, wer mehr Partiepunkte hat |

**Jeder Block rechnet wie der bisherige Einzelblock.** Damit bleibt das Budget je Attribut gleich (Pp wie vorher), und rho
wächst nur über die Verlässlichkeit:
- Showcase: Ermüdung je Runde (beginnt jede Runde frisch).
- Wettessen: jeder Gang ist ein eigener Zehn-Minuten-Wettbewerb. Mauer und Füllstand, Sprint-Minuten 1–4, Schlussspurt ab
  Minute 8 und die letzte Minute gelten je Gang. Die Haltung wird einmal gewählt und gilt in allen drei Gängen.
- Speed-Schach: eigene Uhr (180 s) und eigenes Blättchen je Partie. Die Ansage wird für 10 Züge geplant wie bisher.

**Reihenfolge und Bild:**
- Showcase: Runde 1 wie bisher, aufsteigend nach Eignung. In Runde 2 und 3 treten die Acts je Seite aufsteigend nach
  ihrem Zwischenstand auf, die Führenden zuletzt. Das Jury-Urteil fällt am Ende jeder Runde. Die drei X gelten je Runde.
  Goldener Buzzer und „Bester Act“ fallen erst nach der letzten Runde.
- Wettessen: Tafel-Uhr 10:00 je Gang, Bug „HAUPTGANG · MINUTE 3/10“. Der Tellerstapel beginnt je Gang neu. Ein Gericht des
  Tages für alle drei Gänge, damit die Einheit auf den Tafeln (z. B. „Wü“) über das ganze Spiel dieselbe bleibt
  (gezeigt = gebucht).
- Speed-Schach: Die Bretter laufen weiter nacheinander (seit 28.11.). Je Brett drei Partien hintereinander, je Partie eine
  eigene Zugfolge auf dem Brett. Kopfzeile „Brett 2 von 6 · Partie 2 von 3 · Zug 4/10 · Match 1:0“, die Uhren stehen zu
  Beginn jeder Partie wieder auf 3:00.
- **Zwischenstand:** Vor jedem neuen Block hält die Bühne 3 Sim-s an. Eine Karte in der Bildmitte zeigt den Stand:
  - Showcase/Wettessen: „Zwischenstand nach Runde 1 von 3“ bzw. „nach der Vorspeise (Gang 1 von 3)“ mit dem
    Mannschaftsstand und dem nächsten Block.
  - Speed-Schach: „Brett 2 · nach Partie 1 von 3“ mit dem Matchstand am Brett und dem Mannschaftsstand.
  - Dazu eine Ticker-/Bauchbinden-Zeile („zwischenstand“). Keine neuen Animationen, keine neuen Figuren.

## 2. Ein Maß und Wertungsmodus

- **Showcase, Wettessen:** Wertungsmaß ist die Summe der Punkte über alle drei Blöcke.
  - Team-Score: Summe je Seite.
  - Solo-Duelle: gewonnene Paarungen nach dieser Summe, Gleichstand ½.
  - Beide Modi laufen über dieselben Funktionen wie bisher (`buehneStand()` bzw. `wmBuehneStand()`). Getestet ist, dass der
    gebuchte Seitenstand gleich dem gezeigten ist.
- **Speed-Schach** (nur Solo-Duelle, kein Team-Score-Modus): Jede Partie ergibt 1 / ½ / 0:
  - Genau einer fällt in dieser Partie durch das Blättchen → Zeitsieg.
  - Sonst Remis, wenn ab Zug 8 der Partie der Vorteil unter 20 liegt UND das Match an diesem Brett vor der Partie
    ausgeglichen steht.
  - Sonst entscheidet das Vorzeichen des Partie-Vorteils.
- **Das Brett** gewinnt, wer mehr Partiepunkte hat (2:1, 2½:½, 3:0). Gleichstand (1½:1½) ist ein Remis, ½ : ½, **kein
  versteckter Tiebreak**. Der Seitenstand sind die Brettpunkte wie bisher.
- **Remis als Taktik (S-F1)** gilt jetzt je Brett statt über den Mannschaftsblick: Wer im Match hinten liegt, spielt weiter.
  Damit hängt keine Entscheidung mehr an der Enthüllungsreihenfolge. Die Vorab-Rechnung `schachRemisVorab()` und das
  „vorzeitig entschieden“ (S-F2) gelten nur noch für den Einzelblock.
- **Alle drei Partien werden gespielt**, auch wenn ein Match nach zwei Partien 2:0 steht. Der Ticker sagt dann „Match
  entschieden, Partie 3 wird ausgespielt“. Grund: Fiele die dritte Partie weg, verlöre gerade der Stärkere an einem
  ungleichen Brett zehn Züge eigene Punkte. Das verzerrt den Spielerwert (wert() = eigene Zugpunkte). Die Dauer bliebe
  außerdem nicht fest.

## 3. Stempel, Rückweg, Umschlag, Anker

- **Je Disziplin ein Stempel:**
  - `seasonState.showcaseFormat`, `seasonState.wettessenFormat`, `seasonState.speedSchachFormat`, je `{ seasonId, regel: "alt" | "neu" }`.
  - Code: `lib/resolve/buehne-inhalt.ts`. Abfrage nur über `buehneInhaltFuer(gameState, disziplin)` (bzw.
    `showcaseFormatFuer` usw.).
  - Ab wann: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel.
- **Rückweg** je Disziplin `OLY_SHOWCASE_FORMAT=alt`, `OLY_WETTESSEN_FORMAT=alt`, `OLY_SPEED_SCHACH_FORMAT=alt` (neue
  Saisons). **Notbremse** `=aus-sofort`.
  - In `deploy/hetzner/docker-compose.yml` als Laufzeit-Variable und als `NEXT_PUBLIC_`-Build-Arg eingetragen.
  - Ebenso im `Dockerfile`, in `.github/workflows/oly-image.yml` (Build-Args) und in `deploy/hetzner/.env.example`.
- **Stempelkette:** `save-repository.ts` und `legacy-matchday-result-apply-service.ts`, je drei Klammern mehr.
  `scripts/pruefe-saisonwechsel-stempel.ts` kennt die drei Stempel (Tabelle und Hash-Probe).
- **Reise zum Motor:**
  - Kader-Umschlag `formatByDisciplineId.showcase` / `.wettessen` / `.speedSchach` (`arenaFormatByDisciplineId`, je
    Disziplin und „alle“).
  - Chromium- und Node-Runner reichen ihn durch.
  - Der Wert steht im Eingabe-Hash (`berechneArenaEingabeHash`, nur diese drei Disziplinen).
  - Gewählt wird einmal je Spiel in `bauBuehne()` (`buehneInhaltAnwenden`). `M.sichern()` / `M.zurueck()` sichern die
    Blockzahl mit.
  - Messhebel `window.__arena.buehneInhalt("alt" | "neu" | {showcase: "alt", …} | null)`.
  - Sonden `buehneInhaltStand()`, `buehneInhaltSonde(d, saat)`, `buehneLaufStand()`.
  - Mess-Schalter `--buehne-inhalt=` in `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs`.
- **Anker je Regel (Variante `inhaltAlt`)**, gemessen auf der Kader-Familie:
  - Messung: Node-Motor, `OLY_FORM_MODUS=echt`, Feldgrößen 2–6 je 5 Paarungen × 40 Saaten, beide Regeln auf denselben
    Saaten (`disziplinProbe(..., {seitenDiag: true})`).
  - **PP-Referenz** (`<d>-pps-referenz.json`):
    - `feldgroessenAlt` = die bisherige Referenz.
    - `feldgroessen` = die alte, je Quantil mit dem gemessenen Verhältnis neu/alt skaliert. Der Median steigt um den
      Faktor 2,99–3,08, p99,5 um 2,88–3,00.
    - Die Verhältnisse stehen in der Datei unter `buehneInhalt.verhaeltnis`.
  - **C2** (`pp-skala-kalibrierung.json`):
    - `showcaseInhaltAlt`, `wettessenInhaltAlt`, `speed-schachInhaltAlt` sind Kopien.
    - Die Standard-Anker bleiben. Die C2-Kurve liest den Rohwert durch die je Regel geführte Referenz. Ein Spieler am
      Median jeder Regel bekommt deshalb dieselben PP (Test).
  - **E1** (`ergebnis-skala-kalibrierung.json`), Kopien `duellInhaltAlt` und `duellModusAndersInhaltAlt`:
    - Showcase (Marge in Punkten): Knoten je Lage mit dem gepoolten Verhältnis skaliert, 2,8–3,3 (unterste Lage 4,4).
    - Wettessen (relative Marge): ebenso, Verhältnis 0,88–0,98 (die relative Marge sinkt etwas, weil das Rauschen je
      Block sich teilweise ausgleicht).
    - Speed-Schach (Brettpunkte) und die Solo-Duelle (gewonnene Paarungen): gemessen gleich (ganzzahlige Margen, Quantile
      je Feldgröße neu = alt), unverändert.
  - **Abnehmer:**
    - `ppFuerArenaBoxscoreEintrag` (Buchung, HUD).
    - `runBattleModeArenaMatchday`.
    - `legacy-matchday-resolve-engine`: E1-Variante, vor dem Wertungsmodus; im anderen Modus `modusAndersInhaltAlt`.
    - `ArenaHudErlebnis` (regel).
  - **Offen:** Die Referenzen sind skaliert, nicht gegen einen Ligaspielstand neu gezogen. Nach der ersten Saison mit drei
    Blöcken neu ziehen (`ziehe-buehne-pps-referenz.ts`).

## 4. Abnahme

**rho je Spiel** (Median über die Kader-Familie, `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node
--je-seite=k --buehne-inhalt=alt|neu 24 showcase wettessen speed-schach`):

| k | Showcase alt → neu | Wettessen alt → neu | Speed-Schach alt → neu |
|---|---|---|---|
| 2 | 0,808 → **0,817** | 0,775 → **0,792** | 0,967 → **0,967** |
| 3 | 0,715 → **0,821** | 0,826 → **0,851** | 0,926 → **0,960** |
| 4 | 0,814 → **0,873** | 0,853 → **0,889** | 0,896 → **0,937** |
| 5 | 0,809 → **0,898** | 0,902 → **0,931** | 0,905 → **0,947** |
| 6 | 0,812 → **0,881** | 0,921 → **0,950** | 0,918 → **0,949** |

Bewertung:
- In jeder Feldgröße gilt: mindestens so hoch wie vorher und über 0,75.
- Showcase k=3 lag vorher **unter** der Mindestschranke (0,715) und besteht jetzt (0,821).
- Bei k=2 (vier Teilnehmer) ist die Rangkorrelation grob gestuft. Speed-Schach bleibt dort gleich, Wettessen k=2 liegt
  knapp unter dem Ziel 0,80, aber über der Schranke.
- Die Obergrenzen aus der Vorschlagsrechnung (0,910 / 0,951 / 0,959) werden fast erreicht. Mehr Ereignisse helfen hier,
  weil diese Bühnen unabhängige, vorab gewürfelte Durchgänge haben (Spearman-Brown-Fall).

**Pp-Abweichung** (`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs <d> 48 --node --buehne-inhalt=neu`, Strom 0
und 10 Mio.):

| | vorher (18.11.) | neu |
|---|---|---|
| Showcase | 10,2 / 9,7 | **9,9 / 10,1** |
| Wettessen | 10,6 / 9,8 | **10,7 / 10,7** |
| Speed-Schach | 11,3 / 11,4 | **12,5 / 11,8** |

Alle unter der Pflichtschranke 25 und unter dem Optimum 15.

**Dauer bei Tempo 1×** (`node scripts/miss-spieldauer.mjs showcase wettessen speed-schach --saaten=1,7,42`, alle Saaten
gleich):

| | vorher | neu |
|---|---|---|
| Showcase | 60 s | **186 s** (15 × 12 × 1,0 s + 2 Pausen) |
| Wettessen | 62 s | **188 s** (30 Minuten × 6 s + 2 Pausen) |
| Speed-Schach | 62 s | **222 s** (6 Bretter × 3 Partien × 20 Halbzüge × 0,5 s + 12 Pausen) |

Alle im Band 180–360 s. `data/generated/tempo-je-disziplin.json` führt die drei nicht mehr als Ausnahme. Der Motor-Lauf
(`MOTOREN[d].lauf`) richtet sein Zeitfenster bei mehreren Blöcken nach der Warteschlange
(`buehneLaufGrenze`, sonst wären die Spiele bei 120 Sim-s abgeschnitten worden). Dass jede Runde gezeigt und gebucht wird,
prüft der Test (`summe = rundenSumme` je Teilnehmer).

**HUD:** `HUD_RANGTREUE_JE_SPIEL` in `lib/foundation/battle-arena/arena-hud-erlebnis.ts` ist an
`data/generated/disziplin-abnahme.json` angeglichen (0,881 / 0,950 / 0,949).

## 5. Wertungs-Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`:

| Summe | main (mit Takeshi-Kurs #1802) | nachher |
|---|---|---|
| GESAMT (93) | `cb73ac02bd42` | **`04d6b45ae3ee`** |
| `spiele showcase 1/7/42` | 61d876cfb0e4 / a19a14556e7e / 338774e3897f | d084cfe92e44 / 63675eb06a68 / 6db82fdc80a7 |
| `spiele wettessen 1/7/42` | e25d2895ca88 / 52f8fc3af9bf / cf9a67ac0500 | 9cf66f7366fd / 8344daaceef7 / db13d366f6f3 |
| `spiele speed-schach 1/7/42` | 4ede70b54ce8 / 8038d7d0246b / 141084772a5a | bf9c00ad725e / 5f415c4de406 / 90f65e87e7c9 |
| `spieleBuehneDuell speed-schach 1/7/42` | fb574a20938b / 94652c8f11f5 / eef80a947a54 | e2aa96b85f49 / 6c0be403c7b2 / 6e275104e8db |
| BUEHNE-INHALT-ALT (18, neu, außerhalb) | – | **`35fd8a95e19f`** (je Zeile genau die alten Werte) |
| WERTUNGSMODUS-ANDERS (30) | `75a7e829778f` | `e61a20af68eb` (nur die Showcase- und Wettessen-Zeilen von `modus-anders`) |
| WERTUNGSMODUS-HEUTE (18) | `0d7c32589c92` | `c60fd628636c` (nur die Showcase- und Wettessen-Zeilen von `modus-heute`) |
| EIN-MASS-ALT (18) | `452d4b4e64e0` | `452d4b4e64e0` |
| TAKESHI-KURS-ALT (4) | `1a566bff70bd` | `1a566bff70bd` |

Alle anderen Zeilen und Schutzsummen sind byte-gleich (Vergleich gegen main mit `OLY_MOCKUP_DIR` auf den Stand von main).

- **Nur gewollte Zeilen bewegen sich:**
  - die neun `spiele showcase|wettessen|speed-schach`-Zeilen und die drei `spieleBuehneDuell speed-schach`-Zeilen,
  - außerhalb von GESAMT die Showcase-/Wettessen-Zeilen von WERTUNGSMODUS-ANDERS und WERTUNGSMODUS-HEUTE (die gebuchten
    Seitenstände im neuen Format).
- **Der Einzelblock bleibt geschützt:** `BUEHNE-INHALT-ALT` (18 Zeilen, außerhalb von GESAMT) trifft je Zeile den alten Wert.
- **EIN-MASS-ALT** rechnet seine Speed-Schach-Zeilen mit einem Block (ein nach der alten Ein-Maß-Regel gebuchter Spieltag
  liegt vor dem 29.11.) und bleibt `452d4b4e64e0`.
- **Tests:** `tests/wertungsmodus-team-solo.test.ts` („heutige Zuordnung bit-gleich zum Motor vor dem 28.11.“) rechnet
  entsprechend mit `buehneInhalt("alt")`.
- **Wächter:**
  - `tests/buehne-inhalt-29-11.test.ts` (neu): Stempel, Schalter, Umschlag, Anker, Rückweg bit-gleich, drei Blöcke vollständig
    gezeigt, Uhr je Partie, Mauer je Gang, Brettentscheid nach Partiepunkten, Solo-Duelle, Deploy-Schalter.
  - Angepasst:
    - Format-Tests (Kanarienvogel ohne Umschlag ist jetzt Football, „alle“ trägt die drei neuen Schlüssel),
    - `tests/disziplin-abnahme-guard.test.ts` (Showcase-Obergrenze 0,95, der Einzelblock bleibt über 0,75).

## 6. Sichtprüfung (Motor-Seite, kein Dev-Server)

Aufruf: `flock /tmp/oly-aufnahme.lock node scripts/screenshot-buehne-mehr-inhalt.mjs <ordner> <präfix> <disziplin>
[--viewport=…] [--nur-wechsel]`. Bilder in `docs/design/buehne-mehr-inhalt-29-11/`, je Aufnahme die Sonde als JSON
daneben.

Die Simulation läuft dabei über `window.__arena.sondenLauf()` (Sechzigstel bei Tempo 1×, danach gezeichnet), damit die Bilder
nicht an der Bildrate des geteilten Rechners hängen. Seitenfehler: keine. Sim-Dauer bis zum Ende: Showcase 185 s, Wettessen 187 s,
Speed-Schach 222 s.

**Bildfolgen bei 1920×1080** (je Disziplin):
- `<d>-1920-block1-0..2.jpg`: Block 1 bei 12 s, 0,7 s Abstand.
- `<d>-1920-wechsel-0/1.jpg`: die Zwischenstand-Pause.
- `<d>-1920-block2-0.jpg`: 1,5 s nach Beginn des zweiten Blocks.
- `<d>-1920-ende.jpg`: der Endstand.
- Bei Speed-Schach liegt schon Block 1 bei 12 s in der ersten Partie-Pause (Brett 1 nach 10 s). Der „Wechsel“ zeigt dort
  Brett 1 nach Partie 2.

**Stichproben bei 2560×1440 und 1710×1112:** `<d>-2560-*.jpg`, `<d>-1710-*.jpg` (Wechsel und Beginn Block 2).

**Was zu sehen ist:**
- Showcase:
  - Kopf „3 Runden zu je 5 Durchgängen — Summe zählt“, Bewertung „3 Runden à 5“, Sockel des Acts „Runde 2 · 2/5“.
  - Tabelle rechts „DG 5/15“, Top 3 nach Zwischenstand.
  - In Runde 2 tritt der Schwächste des Zwischenstands zuerst auf (Gram, 170 Punkte, `block2-0`).
- Wettessen:
  - Uhr „0:00 · VORSPEISE · MINUTE 10/10“ in der Pause, danach „9:45 · HAUPTGANG · MINUTE 1/10“.
  - Ticker „Minute 1 (Hauptgang): …“, Kopf „3 Gänge zu je 10 Minuten — Summe zählt“.
  - Die Tafeln zählen die Gesamtsumme in der Einheit des Tages weiter.
- Speed-Schach:
  - Kopfzeile unter dem Brett „Brett 1 von 6 · Partie 2 von 3 · Zug 10/10 · Match 2:0“, Mini-Bretter „P1 Zug 0/10“.
  - Ticker „Brett 1, Partie 2 von 3: Draco gewinnt nach Vorteil — Matchstand Draco 2 : 0 Greenkraut (Match entschieden,
    Partie 3 wird ausgespielt)“.
  - Endtabelle mit „Stand +3:0 / −0:3 / +2:1“ je Brett, Banner „… SIEGER — 1 : 5 · SOLO-DUELLE“.

**Korrekturschleife:**
1. Die erste Aufnahme stand auf dem Reiter „Aufstellung“ bzw. hinter der Vorstellungstafel. Das Skript klickt jetzt den Reiter
   Arena und pfeift einmal an, bevor `sondenLauf()` die Zeit führt.
2. Zwischenstand doppelt: Die Ticker-Zeile war als Banner gesetzt und lag genau über der Karte auf der Leinwand
   (`showcase-1920-wechsel-0` im ersten Lauf). Jetzt ist sie nur Ticker, die Karte ist die Einblendung. Dasselbe gilt für das
   Partie-Ende im Schach.
3. Ein verzögertes Banner des letzten Durchgangs („Führungswechsel“) kann noch in der Pause oben stehen. Die Karte sitzt deshalb
   unter der Banner-Zone:
   - Showcase: über der Bühnenmitte.
   - Wettessen: zwischen Uhr und Tafel, die Esser bleiben frei.
   - Speed-Schach: unter dem großen Brett, über der Bedienleiste. Nach dem Merge mit #1800 (Arena füllt die Fläche) stieß sie
     zuerst an die Bedienleiste; sie sitzt deshalb bei 72 % der Höhe statt 80 % (Bilder nach dem Merge neu aufgenommen).
4. Die Teamnamen auf der Karte stießen an die Zahl. Jetzt stehen sie mit Abstand zur gemessenen Zahlbreite und werden auf die
   Kartenbreite gekürzt („Armageddon Afterma…“).
5. „0 aufgetreten“ im Showcase-Kopf während Runde 2: Gezählt wird jetzt, wer die laufende Runde schon gezeigt hat (in der Pause
   nach Runde 1 „6 aufgetreten“).
6. Die Karte im Schach nannte als Mannschaftsstand die fertigen Bretter („0 : 0“), der Kopf den laufenden Stand („1 : 0“). Jetzt
   steht auf beiden derselbe laufende Stand (`buehneDuellStandText()`).

Keine Sprünge, kein Stapeln. Die Figuren bewegen sich wie bisher; es gibt keine neuen Animationen und keine neuen Figuren.

## 7. Offen

- Die HUD-Karten der App (`ArenaHudErlebnis`) in der echten App ansehen. Ohne Dev-Server ging das hier nicht; geprüft
  sind Motor-Seite, Sonden und Tests.
- PP-Referenzen nach der ersten Saison mit drei Blöcken gegen einen Ligaspielstand neu ziehen (Abschnitt 3).
- Wettessen k=2 liegt mit 0,792 unter dem Ziel 0,80 (über der Schranke). Vorher waren es 0,775.
- Der Live-Spielstand spielt seine laufende Saison im alten Format zu Ende. Drei Blöcke gelten ab dem nächsten
  Saisonwechsel.
