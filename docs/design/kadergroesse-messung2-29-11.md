# Kadergröße, zweite Messung: heute / +2 mit +40 C / +4 mit +80 C (29.11.)

Anlass: Chris am 29.11., wörtlich: „Bei Kadergröße +2 und 4 regeln wir das über das Startbudget. Bei Kadergröße +2 gibt es 40 Millionen
on top für jedes Team und bei +4 gibt es 80 Millionen on top.“ Auf die Frage, welche Variante gelten soll: „Du solltest ja beide
Versionen messen und dann schauen wir was besser ist!“

Vorgeschichte: `docs/design/form-last-kadergroesse-28-11.md` Teil B (PR #1786). Damals füllte die KI die neuen Plätze nur zur Hälfte
auf, weil der Kauf-Rahmen erschöpft war. Außerdem waren die Verletzungszahlen über eine Saison und eine Saat nicht belastbar.

**Kurz:** **+2 mit +40 C gewinnt.** +2 bringt fast den ganzen Gewinn bei der Last: große Spieltage zu 95 bis 97 % voll besetzt
statt 59 bis 67 %, ein Drittel weniger Verletzungen, halb so viele Erschöpfungs-Bremsen. Die Rangtreue bleibt dabei fast wie heute.
+4 legt bei der Last nur noch wenig drauf, kostet aber 8 C Gehalt je Team und Saison mehr, und die Rangtreue aus den Saisonläufen
sinkt um 0,02 bis 0,03. Weder +40 C noch +80 C decken die Mehrkosten ganz: Am Ende von Saison 2 liegt die Kasse je Team 31 bzw.
35 C unter heute. Der Liga-Wert bleibt aber stabil, weil das Geld in den Kadern steckt (Abschnitt 4).

## 1. Was gebaut ist (nur Messung, Standard bleibt „heute“)

Ohne `OLY_MESS_KADER_PLUS` rechnet alles Zeichen für Zeichen wie vorher. Der Server setzt die Variable nicht, und es gibt keinen
Stempel im Spielstand.

| Teil | Stelle | Wirkung bei `OLY_MESS_KADER_PLUS=2` / `=4` |
|---|---|---|
| Startkasse | `KADER_MESS_STARTKASSE_PLUS` (`lib/foundation/kader-mess-verschiebung.ts`), angewandt in `startbudgetStaffelFuerNeuesSpiel` (`lib/resolve/startbudget-staffel.ts`) | jedes Team +40 bzw. +80 C Startkasse, auf dem Weg der Startbudget-Staffel. Wie dort wächst nur die **Kasse**, `team.budget` nicht; Rang, Liga-Split, Draft-Stufen und Sponsor-Rang bleiben gleich. Der Stempel trägt `messStartkasse`. Eine gemeinsame Anlage ohne Schalter holt den Zuschlag im Messskript nach (`miss-teamfinanzen-saison.ts`, Block Kader-Messung). |
| Auffüllen bis Opt | `kaderMessFuelltBisOpt()`, angewandt in `berechneVorstandBudgetStand` (`lib/finance/vorstand-budgetfreigabe.ts`) | Der Vorstand gibt die Plätze bis zum verschobenen Opt frei wie unter der alten Quote-Regel (`kaderpflichtZuschlag` mit `bisOpt`). Ablöse nur aus der Kasse **über** der Notrücklage, Gehalt zum Platzpreis. `kaufRahmen` liefert die Zahl, deshalb rechnen KI-Planer und harte Sperre gleich. `OLY_MESS_KADER_AUFFUELLEN=0` schaltet das im Messlauf ab. |
| unverändert | — | Rücklage nach Finanzwert (Notrücklage geschützt), Vorstands-Quote über Opt sowie für Gebäude und Verlängerungen, keine Kadergrößen-Bremse beim Verkauf, GM-Senkung des Opt („kompakt, dafür stärker“, höchstens −2) |

**Wo der Rahmen erschöpft war (Befund).** Der Engpass war nicht das Geld, sondern der **Gehaltstopf des Vorstands**. Nach dem
Budget-Gespräch am Draft-Beginn deckelt der Vorstand schon in Saison 1 (`toepfeAbSaison1`). In der Stichprobe hatten fünf Teams
eine Quote von 80 % bei Vertrauen 2,3 bis 4,7. Der Gehaltstopf ist `Quote × max(Sponsor, Zielgehalt)`. Er deckt also bei einer
Quote unter 100 % nie den ganzen Soll-Kader. Quotenfrei ist nur der Pflichtkader, also das Minimum. Sobald ein Team das neue Minimum
erreichte, war im Gehaltstopf noch 0 bis 12 C frei, ein Platz kostet etwa 7,7 C Gehalt. Die Teams stiegen mit `nichts_leistbar` aus,
obwohl die Kasse noch voll war.

**Probelauf +2 mit +40 C, ohne Auffüllen** (Saat A, nur Draft, Stand vor dem Merge): Kader Ø 12,5, **11 Teams auf dem Minimum 10**,
die Kasse nach dem Draft lag im Schnitt bei 100 C und blieb ungenutzt. **Mehr Startbudget allein füllt die Plätze also nicht.** Mit
Auffüllen kamen 13,7 Spieler je Team heraus, kein Team blieb auf dem Minimum, und 59 C Kasse blieben übrig.

## 2. Methode

- **Läufe:** 32 KI-Teams ab Saison 1, Battle, 2×16. Je Saat eine gemeinsame Anlage (`applyNewGameSetup`), je Variante eine
  Wegwerf-Kopie unter `/tmp`: Liga-Draft im Einzelschritt, 20 Spieltage mit dem Node-Runner (`--arena-modus quick-sim`, kein
  Chromium), Saisonabschluss, Saisonende-Kette, Saisonwechsel, Kaufphase der KI, 20 Spieltage, Abschluss.
  **Zwei Saatströme (A, B) × zwei Saisons × drei Varianten = 6 Läufe.** Es lief immer nur ein Prozess, mit
  `OLY_ARENA_NODE_TIMEOUT_MS=900000`.
- **Code-Stand:** Branch mit gemergtem `origin/main` (Stand 29.11. nachmittags, Fingerabdruck GESAMT `eef83f8b7a61`). Ein neues Spiel
  rechnet mit Form-Regel v2. Zwei frühere Läufe auf dem alten main liegen nicht in den Tabellen.
- **Abbrüche:** Der geteilte Speicher hat Läufe mehrfach per OOM beendet, dazu kamen zwei Neustarts des Containers. Das Treiberskript
  setzt einen abgebrochenen Lauf von der liegengebliebenen SQLite fort (`--resume`). Beim Fortsetzen mitten in der Kaufphase blieb
  der Lauf-Datensatz auf „running“ stehen, und die Kaufphase wurde übersprungen (`ai_preseason_already_running`). Dieser Lauf (+2,
  Saat A) ist verworfen und ganz neu gerechnet. Das Messskript löscht den Datensatz beim Fortsetzen jetzt selbst. Alle sechs Läufe in
  den Tabellen liefen ohne Fortsetzung durch.
- **Werkzeuge:** `OLY_MESS_KADER_PLUS=0|2|4 npx tsx scripts/miss-teamfinanzen-saison.ts --von-anlage <id> --kader-messung --arena-modus
  quick-sim --seasons 2` sowie `npx tsx scripts/auswerte-kadergroesse-messung2.ts heute=a.json,b.json plus2=… plus4=… --rho-je-disziplin`.
  Die Kennzahlen kommen aus `scripts/lib/form-last-kennzahlen.ts` (neu dort: `berechneRhoJeDisziplin`).
- **Lesart:** Werte sind Mittel über die zwei Saatströme, in Klammern die Spanne (min–max). Ohne Klammer waren beide Läufe gleich.

## 3. Ergebnis

### 3.1 Saison 1 (Draft)

| Kennzahl | heute | +2 (+40 C) | +4 (+80 C) |
|---|---:|---:|---:|
| Min / Opt / Max | 8 / Team-Opt / 14 | 10 / Opt+2 / 16 | 12 / Opt+4 / 18 |
| Kader nach Draft Ø | 11,3 (11,2–11,3) | 13,6 (13,6–13,7) | 15,6 |
| kleinster / größter Kader | 8 / 14 | 11 / 16 | 12 / 18 |
| Teams auf dem Minimum | **7 (6–8)** | **0** | 1 |
| Teams auf (oder über) Opt der Matrix | 20 (19–21) | 24 | 24 |
| fehlende Plätze bis Opt je Team | 0,91 | 0,42 (0,38–0,47) | 0,44 |
| Ausgaben im Draft je Team (C) | 219 | 281 (+62) | 315 (+96) |
| Form Ø | 48,9 (48,8–49,0) | 49,3 (49,3–49,4) | 49,5 (49,4–49,5) |
| Form p10 | 31,8 (30,8–32,7) | 34,9 (34,4–35,4) | 35,5 (35,2–35,7) |
| Anteil ▼-Spieltage | 28 % (26–29) | 25 % (23–26) | 22 % (22–23) |
| **Verletzungsfälle je Team** | 5,3 (4,8–5,7) | **3,6 (3,2–3,9)** | 3,3 |
| Einsätze je Spieler und Spieltag | 0,71 (0,71–0,72) | 0,60 (0,59–0,60) | 0,52 |
| Erschöpfungs-Bremsen je Team | 10,1 (9,8–10,3) | 5,0 (4,7–5,2) | 3,2 (3,1–3,3) |
| Spieltage voll besetzt | 87 % (87–88) | 99 % (99–100) | 100 % |
| **große Spieltage (10–12 Plätze) voll** | 67 % (66–68) | **97 % (95–98)** | 100 % |
| fehlende Plätze je Team und Saison | 5,0 (4,9–5,0) | 0,2 (0,1–0,2) | 0,0 |
| Gehalt je Team (C je Saison) | 57,4 (57,1–57,7) | 76,0 (75,2–76,8) | 85,8 (84,7–86,8) |
| Σ Gehalt Liga (C) | 1.838 | 2.432 | 2.745 |
| Σ Sponsor gebucht (C) | 2.260 (2.235–2.285) | 2.747 (2.722–2.773) | 2.893 |
| **Kasse am Saisonende je Team (C)** | 98,0 (96,8–99,3) | 79,3 (78,0–80,5) | 81,7 (79,7–83,7) |
| kleinste Kasse (C) / Teams im Minus | 35,1 / 0 | 36,2 / 0 | 39,0 / 0 |
| Liga-Wert Σ Kasse + Σ Kaderwert (C) | 10.142 | 11.538 | 12.691 |
| **Kaderstärke Ø (beste 6)** | 46,2 (46,0–46,3) | 49,9 (49,8–50,0) | 50,9 (50,7–51,2) |
| rho je Spiel, ohne Form-Anteil | 0,777 (0,771–0,783) | 0,774 (0,764–0,784) | 0,744 (0,736–0,751) |
| rho je Spiel, mit Form | 0,752 (0,743–0,760) | 0,747 (0,739–0,755) | 0,706 (0,699–0,713) |

### 3.2 Saison 2 (nach Saisonwechsel und Kaufphase)

| Kennzahl | heute | +2 (+40 C) | +4 (+80 C) |
|---|---:|---:|---:|
| Kader nach Kaufphase Ø | 11,6 (11,4–11,8) | 13,7 (13,6–13,8) | 15,5 (15,4–15,5) |
| kleinster Kader | 9 (8–9) | 11 | 13 |
| Teams auf dem Minimum | 1 (0–1) | 0 | 0 |
| Teams auf (oder über) Opt | 18 (16–19) | 23 (22–23) | 19 (18–19) |
| fehlende Plätze bis Opt je Team | 0,67 (0,59–0,75) | 0,39 (0,34–0,44) | 0,61 (0,56–0,66) |
| Ausgaben Kaufphase netto je Team (C) | 71 | 101 | 112 |
| Form Ø | 49,1 (49,0–49,2) | 49,3 (49,3–49,4) | 49,5 |
| Form p10 | 33,3 (32,3–34,2) | 34,8 (34,6–34,9) | 36,0 (35,7–36,3) |
| Anteil ▼-Spieltage | 25 % (25–26) | 24 % | 22 % (22–23) |
| **Verletzungsfälle je Team** | 4,8 (4,7–4,9) | **3,5 (3,3–3,6)** | 2,6 (2,4–2,7) |
| Einsätze je Spieler und Spieltag | 0,69 (0,68–0,70) | 0,59 (0,59–0,60) | 0,52 (0,52–0,53) |
| Erschöpfungs-Bremsen je Team | 6,9 (6,5–7,3) | 4,4 (4,2–4,6) | 3,1 (2,9–3,3) |
| Spieltage voll besetzt | 91 % (89–92) | 99 % | 100 % |
| **große Spieltage (10–12 Plätze) voll** | 59 % (55–63) | **95 % (93–97)** | 100 % |
| fehlende Plätze je Team und Saison | 3,3 (2,8–3,9) | 0,3 (0,2–0,3) | 0,0 |
| **Gehalt je Team (C je Saison)** | 59,5 | **79,3 (78,5–80,0)** | **87,5 (86,4–88,7)** |
| Σ Sponsor gebucht (C) | 1.534 (1.474–1.594) | 2.056 (1.975–2.137) | 2.124 (2.037–2.211) |
| **Kasse am Saisonende je Team (C)** | 71,9 (69,2–74,5) | **40,8 (38,1–43,5)** | **37,2 (36,9–37,4)** |
| kleinste Kasse (C) | 6,3 (−3,5–16,1) | −22,2 (−23,2–−21,2) | −24,9 (−26,2–−23,5) |
| **Teams im Minus** | 1 (0–1) | 2 | 3 |
| Σ Schulden (C) | 0 | 12 (0–23) | 0 |
| Liga-Wert Σ Kasse + Σ Kaderwert (C) | 10.526 (10.378–10.674) | 11.825 (11.749–11.901) | 12.795 (12.723–12.866) |
| **Liga-Wert gegen Ende Saison 1** | +3,8 % (2,4–5,2) | **+2,5 % (1,7–3,3)** | +0,8 % (0,1–1,5) |
| **Kaderstärke Ø (beste 6)** | 49,8 (49,6–49,9) | 53,4 (53,2–53,5) | 54,4 (54,4–54,5) |
| rho je Spiel, ohne Form-Anteil | 0,799 (0,798–0,800) | 0,785 (0,782–0,787) | 0,780 (0,773–0,787) |
| rho je Spiel, mit Form | 0,775 (0,773–0,777) | 0,756 | 0,746 (0,745–0,747) |

### 3.3 rho je Disziplin

Ohne Form-Anteil, Mittel über beide Saatströme und beide Saisons. Je Disziplin, Lauf und Saison gibt es nur 16 Spiele, deshalb sind
die Spannen breit.

| Disziplin | heute | +2 | +4 |
|---|---:|---:|---:|
| basketball | 0,808 | 0,810 | 0,766 |
| battlefield | 0,765 | 0,759 | 0,694 |
| breaking | 0,801 | 0,794 | 0,793 |
| climbing | 0,780 | 0,770 | 0,754 |
| eiskunstlauf | 0,791 | 0,835 | 0,778 |
| fechten | 0,811 | 0,781 | 0,812 |
| football | 0,767 | 0,807 | 0,761 |
| gewichtheben | 0,742 | 0,708 | 0,696 |
| hockey | 0,781 | 0,776 | 0,736 |
| i-spy | 0,772 | 0,745 | 0,765 |
| mini-dm | 0,744 | 0,793 | 0,747 |
| showcase | 0,765 | 0,726 | 0,730 |
| speed-schach | 0,799 | 0,765 | 0,721 |
| spurt | 0,792 | 0,782 | 0,776 |
| staffel | 0,813 | 0,780 | 0,798 |
| takeshis-castle | 0,803 | 0,734 | 0,785 |
| tdm | 0,843 | 0,832 | 0,808 |
| tennis | 0,800 | 0,790 | 0,746 |
| time-trial | 0,791 | 0,781 | 0,769 |
| wettessen | 0,793 | 0,817 | 0,807 |

## 4. Lesart

1. **Die Auffüll-Regel wirkt, aber nicht ganz bis Opt.** Kein Team bleibt auf dem neuen Minimum, ein einziges +4-Team in Saison 1.
   24 von 32 Teams stehen auf dem Opt der Matrix. Die übrigen haben ihr Ziel als GM bewusst gesenkt („kompakt, dafür stärker“) oder
   stehen einen Platz darunter, weil die Kasse über der Notrücklage leer ist. Das ist die Rücklage nach Finanzwert, die greifen soll.
   Unter +4 rutschen in Saison 2 wieder etwas mehr Teams unter Opt (0,61 Plätze je Team): Ab Saison 2 greifen Quote und volle
   Rücklage, und 18 Plätze lassen sich nicht mehr ganz bezahlen.
2. **Die Last sinkt klar, und beide Saaten sind sich jetzt einig.** Anders als in der ersten Messung überlappen die Spannen nicht.
   Verletzungsfälle sinken von 5,3 / 4,8 je Team (Saison 1 / 2) auf 3,6 / 3,5 bei +2 (−32 % / −27 %) und auf 3,3 / 2,6 bei +4.
   Die Erschöpfungs-Bremsen halbieren sich bei +2. Große Spieltage sind heute in 59 bis 67 % der Fälle voll besetzt, bei +2 in 95 bis
   97 %, bei +4 immer.
3. **Die Form im Liga-Mittel bewegt sich kaum** (49,1 → 49,3 → 49,5). Unter v2 misst sie Leistung gegen Erwartung. Größere Kader
   heben nur den schlechten Rand: p10 steigt von 32 bis 33 auf 35 (+2) bzw. 36 (+4), die ▼-Tage sinken von 25 bis 28 % auf
   24 bis 25 % bzw. 22 %.
4. **Kaderstärke (beste 6) steigt bei beiden, +4 bringt kaum mehr.** Sie steigt um 3,6 bis 3,7 (+2) bzw. 4,6 bis 4,7 (+4). Anders als
   in der ersten Messung kauft die KI die neuen Plätze jetzt mit echten Spielern zum Platzpreis statt mit billigen Füllern. Deshalb
   kommen auch die besten sechs etwas höher. Der Schritt von +2 auf +4 bringt nur noch +1.
5. **Rangtreue: +2 neutral, +4 leicht darunter.** Gemeint ist die Korrelation zwischen Erwartung und Leistung über die Spieler beider
   Teams einer Paarung, aus den Saisonläufen gemessen. Bei +2 liegt sie um 0,003 (Saison 1) bzw. 0,014 (Saison 2) unter heute, das
   ist innerhalb der Spanne. Bei +4 liegt sie um 0,033 bzw. 0,019 darunter. In Saison 1 sinkt das Liga-Mittel mit Form unter 0,75
   (0,706), Battlefield und Gewichtheben fallen unter 0,70. **Die Engine ist nicht angefasst** (Fingerabdruck gleich main), die Mechanik
   rechnet also gleich. Erklärung, nicht nachgemessen: Mit mehr Auswahl stellt die KI je Disziplin ähnlich starke Spieler auf.
   Dadurch gibt es mehr enge Paare, und die kann kein Motor ordnen. Die Abnahme gegen die reine Eignung
   (`scripts/miss-alle-disziplinen.mjs`) betrifft das nicht. Für den Spieler zählt aber, dass die Tabelle unter +4 etwas „zufälliger“
   wirkt.
6. **Geld: +40 bzw. +80 C reichen nicht für „Kasse wie heute“, der Liga-Wert bleibt aber stabil.**
   - Der Draft kostet mehr als der Zuschlag: +62 C je Team bei +2 (Zuschlag 40), +96 C bei +4 (Zuschlag 80). Am Ende von Saison 1
     liegt die Kasse deshalb 19 C (+2) bzw. 16 C (+4) unter heute. Kein Team ist im Minus, die kleinste Kasse liegt bei 36 bzw. 39 C.
   - Laufend kostet jede Saison mehr Gehalt: +20 C (+2) bzw. +28 C (+4) je Team. Der Sponsor-Topf wächst von selbst um 16 bzw. 19 C
     mit. In Saison 2 fehlen netto 12 C (+2) bzw. 18 C (+4) je Team und Saison. Am Ende von Saison 2 liegt die Kasse 31 bzw. 35 C
     unter heute, mit 2 bzw. 3 Teams im Minus (heute 0 bis 1). Die kleinste Kasse liegt bei −22 bzw. −25 C.
   - **Liga-Wert** (Σ Kasse + Σ Kaderwert, Chris' Abnahme ±3 % je Saison): In Saison 2 heute +3,8 %, bei +2 **+2,5 %**, bei +4
     +0,8 %. Das Geld ist also nicht weg, es steckt in den Kadern. Bei +2 liegt der Liga-Wert sogar näher an der Abnahme als heute.

## 5. Empfehlung

**Gewinner: +2 mit +40 C Startkasse**, zusammen mit der Regel „Plätze bis Opt freigeben“.

- **Warum +2:** +2 holt den Großteil dessen, was Chris wollte. Bis auf eine Handvoll sind alle großen Spieltage besetzt (95 bis 97 %),
  es gibt ein Drittel weniger Verletzungen, die Erschöpfungs-Bremsen halbieren sich, und kein Team bleibt auf dem Minimum stehen. Die
  Rangtreue bleibt dabei praktisch wie heute.
- **Warum nicht +4:** +4 legt bei Last und Besetzung nur noch wenig drauf (große Spieltage 95 → 100 %, Verletzungen −0,1 bis −0,9 je
  Team, Kaderstärke +1). Dafür kostet es 8 C mehr Gehalt je Team und Saison, die Kasse endet nach Saison 2 noch tiefer, und die
  Rangtreue sinkt um 0,02 bis 0,03. 18 Plätze bezahlt die KI ab Saison 2 auch nicht mehr ganz.
- **Das Geld:** +40 C tragen Saison 1 ohne ein Team im Minus. Ab Saison 2 fehlen netto etwa **12 C je Team und Saison**, weil der
  Sponsor-Topf die Mehrgehälter nur zu rund 80 % mitzieht. Die Kassen sind also **eher zu leer als zu voll**. Kein Team ist pleite,
  aber 2 Teams stehen nach Saison 2 im Minus. Zwei Wege:
  1. **Einmalig mehr Startbudget** (+55 bis +60 C statt +40). Damit ist der Draft gedeckt, der laufende Fehlbetrag schiebt sich
     aber nur um etwa zwei Saisons hinaus.
  2. **Laufend über den Sponsor-Topf:** Sein Kader-Ersatz-Anteil wächst mit dem Kaderwert ohnehin mit. Eine Anhebung von etwa
     12 C je Team und Saison (rund 380 C für die Liga, knapp +20 % auf das in Saison 2 gebuchte Sponsorgeld) hielte die Kassen auf
     dem heutigen Stand.

  Da der Liga-Wert bei +2 innerhalb der ±3 % bleibt, ist auch **+40 C ohne Ausgleich vertretbar**. Dann gilt: Mehr Spieler kosten
  Kasse, die Teams halten mehr Wert im Kader.
- **Nicht ohne die Auffüll-Regel:** Startbudget allein füllt die Plätze nicht (Probelauf: 11 Teams auf dem Minimum, 100 C ungenutzt).
  Ohne die Freigabe bis Opt bleibt der Gehaltstopf der Engpass.

## 6. Offene Fragen an Chris

1. **+2 mit +40 C freigeben?** Und soll der laufende Fehlbetrag von etwa 12 C je Team und Saison ausgeglichen werden, einmalig über
   mehr Startbudget oder laufend über den Sponsor-Topf? Oder nimmt man ihn hin, weil der Liga-Wert stabil bleibt?
2. **Auffüll-Regel:** Der Vorstand gibt die Plätze bis Opt aus der Kasse über der Notrücklage frei, unabhängig von der Quote. Das ist
   die alte Quote-Regel (`quote: alt`) für die Plätze zwischen Minimum und Opt. Soll das auch **heute schon** gelten (ohne
   Kadervergrößerung)? Aktuell bleiben 6 bis 8 Teams auf 8 Spielern stehen und besetzen nur zwei Drittel der großen Spieltage.
3. **Vorstands-Quote in Saison 1:** In der Stichprobe hatten Teams schon im Saison-1-Draft eine Quote von 80 %, Vertrauen 2,3 bis 4,7
   nach dem Budget-Gespräch. CLAUDE.md nennt für Saison 1 eine Quote von 100 %. Ist das gewollt?
4. **Umsetzung als Regel-Stempel:** Wenn +2 kommt, gehört es als Stempel in den Spielstand: neues Spiel ab Saison 1, laufender
   Spielstand ab dem nächsten Saisonwechsel. Kader, Draft (eigene Pick-Grenze!), Vorstand, Rücklage und Team-Matrix müssen dieselbe
   Zahl sehen. `OLY_MESS_KADER_PLUS` ist dafür nicht gedacht.
5. **Rangtreue unter größeren Kadern:** Soll die Abnahme künftig zusätzlich aus Saisonläufen gemessen werden, also mit der Aufstellung,
   die die KI wirklich wählt? Unter +4 sinkt dieser Wert, obwohl die Mechanik gleich bleibt.

## 7. Prüfungen

- **Wertungs-Fingerabdruck:** `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node` ergibt **GESAMT eef83f8b7a61
  (93 Einträge)**, gleich dem gemergten main (CLAUDE.md, Stand 29.11. Spieldauer). Alle Schutzsummen sind unverändert. Die Engine ist
  nicht angefasst; vor dem Merge stand der Branch auf main `e27ce647f22b`.
- **Tests:** `tests/kader-mess-verschiebung.test.ts` ist erweitert. Er prüft: ohne Variable kein Zuschlag, kein Auffüllen und keine
  Änderung am Staffel-Stempel; Zuschlag 40 / 80 C je Stufe; Zuschlag über die Staffel auch bei Regel „alt“; mit
  `OLY_MESS_KADER_PLUS=2|4` verschobene Grenzen und Auffüllen an, abschaltbar mit `OLY_MESS_KADER_AUFFUELLEN=0`; `kaderpflichtZuschlag`
  mit `bisOpt` schützt die Notrücklage und endet am Opt. Grün mit `startbudget-staffel`, `fenster-auf-opt`, `liga-draft-modell`,
  `new-game-setup-service`, `office-vorstand-21-11`, `kompakter-payload-verfaelscht-den-vorstand-nicht`, `finanzen-v2-stufe0-3` und
  `finanzen-eine-zahl-audit`.
- Wegwerf-Kopien unter `/tmp/kmess2` sind nach der Auswertung gelöscht.
