# Wertungsmodus „Team-Score" / „Solo-Duelle" je Disziplin und Saison (28.11.)

## 0. Auftrag

Chris, 28.11., wörtlich: „gewichtheben – bitte auch beide varianten bauen aber klar und transparent immer nennen! das muss
auch in der einsatzliste klar sein ob eine diszi team score hat oder solo score 1v1 quasi. weil wenn nur 3 spieler dabei sind
kann es ja gar kein unentschieden geben! du gehst zb von nem 6v6 aus, da kann es das geben und ist auch ok so, wir brauchen
nicht immer ne entscheidung. Und wenn wir das für quasi alle diszis außer die 4er pods machen dann haben wir ne menge variation
und man könnte sagen pro season 8 als solo und 8 als team diszis oder so".

Baut auf „ein Maß" auf (`docs/design/wertung-ein-mass-28-11.md`): je Spiel zählt genau EIN Maß, Gleichstand = Remis, kein
verdeckter Tiebreak. Neu ist nur, WELCHES Maß eine Disziplin in einer Saison hat.

| Modus | Marke (überall gleich) | Was zählt | Remis |
|---|---|---|---|
| team | **Team-Score** | Summe aller Spieler (kg, Punkte, Treffer, Platzpunkte …) | gleiche Summe |
| solo | **Solo-Duelle** („Solo-Duelle · 1 gegen 1" in der Einsatzliste) | gewonnene Paarungen (1 / ½ / 0) | gleich viele gewonnene Paarungen |

Paarungen im Solo-Modus: echte Duell-Disziplinen (Gewichtheben, Tennis, Fechten, Speed-Schach) paaren wie bisher **Slot gegen
Slot**; die abgeleiteten Solo-Modi (Auftritt-Bühnen, Bahnen) paaren **Platz 1 gegen Platz 1** nach der eigenen Leistung im Spiel
(bester gegen besten …). Überzählige Spieler einer Seite (Unterzahl) haben keinen Gegner und zählen nicht — dieselbe Regel wie ein
Brett ohne Gegner im Duell.

## 1. Bestandsaufnahme (16 Disziplinen, Vierer-Pods ausgenommen)

Vierer-Pods laut Spielplan (`VIERER_POD_DISCIPLINE_IDS`, `lib/season/season-discipline-schedule.ts`): Mini-DM, Battlefield,
Takeshi's Castle, Staffel. Sie laufen als Gruppe mit Platzierung und kennen weder Team-Score noch Solo gegen EINEN Gegner.

| Disziplin | Chassis | heute | Team-Score | Solo-Duelle | zulässig |
|---|---|---|---|---|---|
| TDM | Kampf (`spieleTdmGefecht`) | Team (Gefecht bis ein Team aus ist) | ✓ | ✗ — ein Gefecht, keine Einzelwertung; Paarungen nach Schaden widersprächen dem sichtbaren Ausgang | nur Team |
| Basketball | Feldspiel | Team (Punkte) | ✓ | ✗ — Anzeigetafel; Paarungen nach Boxscore könnten dem Spielstand widersprechen | nur Team |
| Football | Feldspiel | Team (Punkte) | ✓ | ✗ — wie Basketball | nur Team |
| Hockey | Feldspiel | Team (Tore) | ✓ | ✗ — wie Basketball; Torwart/Feldspieler nicht vergleichbar | nur Team |
| Breaking | Gauntlet/Tag-Team | Team (Verbliebene der K.o.-Kette) | ✓ | ✗ — keine festen Paarungen im Format | nur Team |
| Speed-Schach | Bühne-Duell | Solo (Bretter 1/½/0) | ✗ — nur unsichtbare Zugqualität als Summe | ✓ | nur Solo |
| Gewichtheben | Bühne-Heben | Solo (Duelle) | ✓ Gesamt-kg | ✓ Zweikampf je Duell | beide |
| Tennis | Bühne-Duell | Solo (Plätze, Doppel = ein Platz) | ✓ Ballwechsel aller Plätze | ✓ | beide |
| Fechten | Bühne-Duell | Solo (Bahnen) | ✓ Treffer aller Bahnen (Mannschaftsstaffel) | ✓ | beide |
| Showcase | Bühne-Auftritt | Team (Jurypunkte) | ✓ | ✓ Platz gegen Platz | beide |
| Eiskunstlauf | Bühne-Auftritt | Team (Wertungspunkte) | ✓ | ✓ Platz gegen Platz | beide |
| Wettessen | Bühne-Auftritt | Team (Esspunkte) | ✓ | ✓ Platz gegen Platz | beide |
| I-Spy | Bühne-Auftritt (Schatzsuche) | Team (Fundpunkte) | ✓ | ✓ Platz gegen Platz | beide |
| Spurt | Bahn | Team (Platzpunkte im gemeinsamen Feld) | ✓ | ✓ Platz gegen Platz (Zieleinlauf) | beide |
| Climbing | Bahn | Team (Platzpunkte) | ✓ | ✓ Platz gegen Platz | beide |
| Zeitfahren | Bahn | Team (Punkte, „ein Maß") | ✓ | ✓ Platz gegen Platz (Punkte je Fahrer) | beide |

Ergebnis: 5 fest Team, 1 fest Solo, 10 mit beiden Modi.

## 2. Messung je Disziplin und Modus

**rho je Spiel** (`node scripts/miss-alle-disziplinen.mjs --node 24 <16 Disziplinen>`, Median über die Kaderfamilie): der Modus
ändert `wert()`/`u.summe` nicht — die Spieler-Rangtreue und die Pp-Abweichung sind in beiden Modi **dieselbe Zahl** (die Abnahme
misst die Mechanik, nicht die Mannschaftswertung). Alle 16 liegen über der Mindestschranke 0,75.

**Remis und Team-Treue** (`node scripts/miss-wertungsmodus-team-solo.mjs 20`, Node-Motor, Kaderfamilie live-save, Feld 2..6,
5 Paarungen × beide Seiten × 20 Spiele = 1000 Spiele je Disziplin und Modus; Rohdaten `data/generated/wertungsmodus-messung.json`).
Team-Treue = Anteil der entschiedenen Spiele, die die nach Eignung stärkere Seite gewinnt (Abstand ≥ 1 Eignungspunkt).

| Disziplin | rho je Spiel | Modus | Remis gesamt | Remis Feld 2 / 3 / 4 / 5 / 6 | Team-Treue | zulässig |
|---|---:|---|---:|---|---:|---|
| Gewichtheben | 0,892 | Solo (heute) | 19,3 % | 53 / 0 / 34 / 0 / 9,5 | 80,4 % | ✓ |
| | | Team | 0 % | 0 / 0 / 0 / 0 / 0 | 73,9 % | ✓ |
| Tennis | 0,885 | Solo (heute) | 13,1 % | 15 / 14,5 / 16 / 7 / 13 | 77,0 % | ✓ |
| | | Team | 9,5 % | 15 / 7,5 / 10,5 / 7 / 7,5 | 79,2 % | ✓ |
| Fechten | 0,876 | Solo (heute) | 21,5 % | 37 / 20,5 / 20,5 / 10,5 / 19 | 80,1 % | ✓ |
| | | Team | 5,2 % | 7 / 8 / 5,5 / 3,5 / 2 | 82,9 % | ✓ |
| Showcase | 0,771 | Team (heute) | 0,2 % | 0,5 / 0 / 0 / 0,5 / 0 | 89,5 % | ✓ |
| | | Solo | 13,7 % | 37,5 / 0 / 20,5 / 0,5 / 10 | 89,2 % | ✓ |
| Eiskunstlauf | 0,927 | Team (heute) | 0 % | 0 / 0 / 0 / 0 / 0 | 92,1 % | ✓ |
| | | Solo | 17,2 % | 28,5 / 0 / 39 / 0,5 / 18 | 91,7 % | ✓ |
| Wettessen | 0,905 | Team (heute) | 0 % | 0 / 0 / 0 / 0 / 0 | 91,1 % | ✓ |
| | | Solo | 11,2 % | 18 / 0,5 / 20 / 1 / 16,5 | 91,8 % | ✓ |
| I-Spy | 0,853 | Team (heute) | 0 % | 0 / 0 / 0 / 0 / 0 | 71,1 % | ✓ |
| | | Solo | 18,0 % | 42,5 / 1 / 28,5 / 1 / 17 | 70,6 % | ✓ |
| Spurt | 0,903 | Team (heute) | 7,0 % | 22 / 0 / 3,5 / 0 / 9,5 | 86,5 % | ✓ |
| | | Solo | 9,5 % | 22 / 0 / 6,5 / 0 / 19 | 88,9 % | ✓ |
| Climbing | 0,867 | Team (heute) | 4,3 % | 10 / 0 / 10 / 0 / 1,5 | 95,8 % | ✓ |
| | | Solo | 6,0 % | 10 / 0 / 11,5 / 0 / 8,5 | 96,3 % | ✓ |
| Zeitfahren | 0,934 | Team (heute) | 1,5 % | 6 / 0 / 0 / 0 / 1,5 | 88,4 % | ✓ |
| | | Solo | 8,1 % | 25 / 0 / 0,5 / 0 / 15 | 90,2 % | ✓ |
| Speed-Schach | 0,904 | Solo (fest) | — | — | — | ✓ |
| TDM / Basketball / Football / Hockey / Breaking | 0,914 / 0,853 / 0,874 / 0,782 / 0,903 | Team (fest) | — | — | — | ✓ |

Lesart:

- **Chris' Satz bestätigt:** Solo mit ungerader Spielerzahl kennt kein Remis, solange jede Paarung entschieden ist (Spurt, Climbing:
  0 % bei 3 und 5). Wo eine einzelne Paarung selbst unentschieden enden kann (Tennis 5 : 5 auf einem Platz, Fechten
  Treffergleichstand, Schach-Remis, punktgleiche Auftritte), gibt es auch bei 3 oder 5 ein Remis — über ½-Paarungen. Das zeigt die
  Einsatzliste je Spielerzahl an (Abschnitt 4).
- **Team-Score macht Remis selten** (Summen gleichen sich fast nie), Solo bei gerader Zahl häufig (2v2: 18–53 %, 4v4: 20–39 %).
- **Team-Treue** liegt in beiden Modi nahe beieinander; einzige merkliche Ausnahme Gewichtheben: Gesamt-kg 73,9 % gegen 80,4 % in
  Duellen (große Heber dominieren die Summe, die Duelle gleichen über die Slots aus). Kein Ausschlussgrund — die Abnahme ist rho je
  Spiel — aber ein Hinweis für Chris (Abschnitt 7).
- **Zulässig** sind damit alle zehn Doppel-Disziplinen in beiden Modi (rho ≥ 0,75 und ein sichtbarer, ehrlicher Stand je Modus).

## 3. Bau

### Motor (`public/mockups/battle-mode.engine.js`)

- `WM_HEUTE`, `WM_BEIDE`, `WM_TEXT` (gespiegelt aus `lib/resolve/wertungs-modus.ts`, Wächter-Test), `wertungsModusVon(d)` liest den
  Kader-Umschlag `formatByDisciplineId.wertungsModus` (`{<disziplin>: "team"|"solo"}`), ein unzulässiger Modus wird ignoriert.
- **Eine Funktion je Chassis für Kopf, Banner und Buchung** (gezeigt = gebucht):
  - Bühne: `wmBuehneStand()` — Gewichtheben Team = Gesamt-kg (live über `hebenSichtbareSumme`, am Ende `u.summe`), Tennis Team =
    gewonnene Ballwechsel aller Plätze (`tennisRubberPunkte`), Fechten Team = Treffer aller Bahnen, Auftritt-Bühnen Solo =
    `wmSoloPaarung()` über die (gerundeten) Punkte. `spieleBuehneHeben/-Duell/-Auftritt`, `buehneStand()`, `#score`,
    `buehneDuellStandText()` und `#kmitte` lesen sie.
  - Bahn: `wmBahnStand()` in `bahnTeamstand()` — Solo über die Läuferpunkte (eine Nachkommastelle wie angezeigt), vor dem Start 0 : 0.
- Marke: `#klsuffix`, Banner (`wmBuehneBanner`, `renderEndstandBahn`): „UNENTSCHIEDEN — 3 : 3 · Solo-Duelle", „… SIEGER — 2432 : 1803
  kg · Team-Score", „… 18 : 37 Punkte nach Rang · Team-Score". Auch die festen Disziplinen nennen ihren Modus (Bühne/Bahn).
- `wert()`, `u.summe`, rr() unberührt: Rangtreue/Pp bit-gleich, die heutige Zuordnung bucht bit-gleich.
- Messhebel `window.__arena.wertungsModus(null | "anders" | {d: modus})`, `wertungsModusVon(d)`, `wertungsModusTabelle()`,
  Sonde `wertungsModusSonde(d, saat)`.

### Spielstand und Schalter (`lib/resolve/wertungs-modus.ts`)

- `seasonState.wertungsModi = { seasonId, quelle: "saison"|"heute", modi }`, gesetzt in der Lade-Migration (`save-repository.ts`)
  und vor jeder Buchung (`legacy-matchday-result-apply-service.ts`), abgefragt nur über `wertungsModusFuer(gameState, d)`.
- **Zuordnung je Saison** (`waehleWertungsModi(seasonId)`): feste Disziplinen fest (5 Team, 1 Solo); die zehn übrigen nach
  FNV-1a(Saison-Id | Disziplin) gereiht, die ersten **7** Solo, der Rest Team — zusammen **8 Solo / 8 Team** (Chris' Vorschlag).
  Über 1000 Saison-Ids ist jede Doppel-Disziplin in 68–72 % der Saisons Solo. Beispiele: `season-1` Solo = Gewichtheben, Tennis,
  Showcase, Eiskunstlauf, Wettessen, Spurt, Climbing (+ Speed-Schach), Team = Fechten, I-Spy, Zeitfahren (+ fünf feste);
  `season-2` Solo = Tennis, Fechten, Showcase, Wettessen, I-Spy, Spurt, Climbing.
- **Ab wann:** neues Spiel ab Saison 1; ein laufender Spielstand (schon gebuchte Spieltage, kein Stempel) rechnet die Saison mit
  der heutigen Zuordnung zu Ende, ab dem nächsten Saisonwechsel wird gewählt. Ein gestempelter Saisonstand bleibt.
- **Rückweg** `OLY_WERTUNGSMODUS=aus` (compose + `.env`, `NEXT_PUBLIC_…` für den Browser, neu bauen): ab der nächsten Saison wieder
  die heutige Zuordnung.
- **Umschlag/Hash:** `arenaFormatByDisciplineId` hängt `wertungsModus` NUR an, wenn eine Disziplin vom heutigen Modus abweicht;
  ebenso der Eingabe-Hash des Vorlaufs (`arena-eingabe-hash.ts`). Die heutige Zuordnung behält Umschlag und Hash byte-gleich.
- **Buchung:** die Arena-Zeile trägt `wertungsModus` (Resolve-Engine → Mapper → `DisciplineResultRow`), damit jede Anzeige den
  gebuchten Modus zeigt.

### E1 (`lib/resolve/ergebnis-skala.ts`)

Neue Variante `modusAnders` → Anker `duellModusAnders` je Disziplin (Siegmargen des anderen Modus, Feld 2..6, aus dem Motor,
`scripts/miss-wertungsmodus-team-solo.mjs 20 --schreibe`); Leistungs-Anker aus `duell` übernommen (der Modus ändert keine
Spieler-PP). Die Resolve-Engine wählt sie, wenn `wertungsModusAnders()` gilt (vor der Ein-Maß-Variante: der Modus legt das Maß fest).
PP-/C2-Anker: unverändert, weil der Modus die Spielerwerte nicht berührt.

### Fingerabdruck

- **GESAMT `bcabd8088b9d` (93 Einträge) unverändert** — der Motor ohne Umschlag rechnet die heutige Zuordnung.
- `WERTUNGSMODUS-ANDERS ad9614a0d5fd` (30 Zeilen `<d>/modus-anders <saat>`, gebuchter Seitenstand im anderen Modus) außerhalb.
- `WERTUNGSMODUS-HEUTE 0d7c32589c92` (18 Zeilen, gebuchter Seitenstand der Auftritt-Bühnen, Spurt, Climbing in der heutigen
  Zuordnung, den GESAMT bisher nicht schützte) außerhalb — auf dem Motor vor dieser Änderung derselbe Wert (nachgerechnet).
- Alle übrigen Schutzsummen unverändert.

## 4. Anzeige (eine Quelle: `wertungsModusAnzeige()` / `WERTUNGS_MODUS_MARKE`)

| Stelle | Was steht da |
|---|---|
| Einsatzliste (`LineupNewLook.tsx`, Block je Disziplin, `nl-lineup-wertungsmodus-d1/d2`) | „Solo-Duelle · 1 gegen 1 · diese Saison", Erklärung („Bester gegen Besten …; je Duell entscheidet: Platz im Ziel"), Remis-Hinweis für die Spielerzahl („Bei 3 gegen 3: kein Unentschieden möglich" / „… nur über ½ : ½" / „3 : 3 ist ein Unentschieden"); Gegnerzeile „D1 Fechten · Solo-Duelle · vs." |
| Saisonstand / Spieltage (`SeasonStandingsModern.tsx`) | je Disziplin der Paarung „Fechten · 1. Durchgang · Team-Score" (Tooltip = Erklärung) |
| Arena (Motor) | Kopf `#klsuffix` „Solo-Duelle" bzw. „kg · Team-Score", `#score`/`#kmitte` im Modus-Maß, Banner „UNENTSCHIEDEN — 3 : 3 · Solo-Duelle" / „… 2432 : 1803 kg · Team-Score" |
| Spieltagswertung (`DisciplineStageSpieltagswertung.tsx`) | Kopf der Begegnungen „8 Duelle · Solo-Duelle", Tooltip der Zelle = Einheit mit Modus |
| Nach dem Spieltag, Arena-Spieltagszeile | „Remis gegen X 3 : 3 · Solo-Duelle → 5 : 5" (`duellErgebnisText`) |

## 5. Tests

`tests/wertungsmodus-team-solo.test.ts` (25 Tests): je Doppel-Disziplin und Modus Summe der Paarungen = Kopf = Banner = Buchung
(2/1/0) über Kader, Feld 3/4/6 und Saaten; Solo mit ungerader Zahl: Remis nur mit ½-Paarung, Spurt/Climbing nie; Saisonzuordnung
8/8, deterministisch, wechselnd, feste fest; Stempel (neues Spiel, laufend, gestempelt bleibt, Schalter aus, Manager); Umschlag und
E1-Variante nur bei Abweichung; Motor-Tabelle und Marken = TS-Quelle; Umschlag = Hebel; heutige Zuordnung bit-gleich (Hash
`0d7c32589c92`).

## 6. Grenzen

- Kein Dev-Server/Build in diesem Lauf (Speicher): keine Aufnahmen Mockup | App. Der Einsatzlisten-Block ist im Stil des Kulissen-Blocks
  daneben gebaut; Abgleich-Bilder stehen aus.
- Live-Kopf Auftritt-Solo: während des Auftritts paart der Kopf nach dem bis dahin gezeigten Stand (Paarungen, in denen beide noch bei
  0 stehen, zählen noch nicht); am Ende = Buchung.
- Wettessen im Team-Score zeigt den Kopf weiter in der Einheit des Tages (Würstchen/Austern …), gebucht wird in Esspunkten — dieselbe
  Reihenfolge, andere Skala (vor dem 28.11. so gebaut).

## 7. Offene Fragen (mit Empfehlung)

1. **8/8 heißt 7 von 10 Doppel-Disziplinen Solo.** Weil fünf Disziplinen fest Team sind und nur Speed-Schach fest Solo, braucht die
   Saison sieben Solo-Wahlen aus zehn. Alternative: Hälfte der Doppel-Disziplinen (5/5) → insgesamt 6 Solo / 10 Team. Empfehlung:
   bei 8/8 bleiben (Chris' Zahl); eine Konstante (`WERTUNGS_MODUS_SOLO_ZIEL`).
2. **Saison 1 ist in jedem neuen Spiel gleich** (Saison-Id `season-1`). Wenn das stört: Save-Id mit in den Hash nehmen. Empfehlung:
   so lassen (vorhersehbar, testbar), erst bei Bedarf.
3. **Unterzahl im Solo:** ein Spieler ohne Gegner zählt nicht (wie ein Brett ohne Gegner). Nach „fehlender Fahrer = 0" wäre ein
   kampfloser Sieg der vollzähligen Seite denkbar. Empfehlung: Chris fragen, da es dieselbe Frage wie in „ein Maß" Abschnitt 7 ist.
4. **Gewichtheben im Team-Score belohnt Masse** (Team-Treue 73,9 % gegen 80,4 % in Duellen) und kennt praktisch kein Remis. Beides
   gewollt laut Auftrag; falls zu stark: Sinclair-kg statt Roh-kg summieren (eine Zeile in `wmBuehneStand()`).
5. **Breaking und TDM fest Team:** Breaking ist eine K.o.-Kette ohne feste Paarungen. Wenn Chris Breaking als „1v1" sehen will, wäre
   „gewonnene Gänge" ein mögliches Solo-Maß — braucht eine eigene Messrunde.
6. **Duell-Tiebreak im Gewichtheben** (gleicher Zweikampf → weniger Versuche, dann Los) bleibt innerhalb EINES Duells bestehen; er
   entscheidet ein Duell, nicht das Mannschaftsergebnis an einem zweiten Maß. Empfehlung: so lassen.
