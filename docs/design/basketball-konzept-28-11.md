# Basketball: Defense, Wurfprofil, Ballverluste, Puste (Konzept, 28.11.)

**Status: Konzept zur Abnahme durch Chris. Nichts davon ist gebaut.** Vorgeschichte: `benchmark-basketball-17-11.md` (Laufwege,
Fouls, Kamera), `basketball-puste-22-11.md` (Puste, Beteiligungsboden). Motor: `public/mockups/battle-mode.engine.js`, Rezepte
`battle-mode.rezepte.js`. **Die Rollenlogik (Rolle steuert Verhalten und Wertung, Rollen-Parität) gilt gemeinsam für die
Feldspiele und steht in `rollen-wirkung-hockey-28-11.md`** (Chris, 28.11.: „spieler sollen sich immer ihrer rollen entsprechend
verhalten – wie beim basketball mit help defense“); Baustein B3 hier ist ihre Basketball-Fassung.

Chris am 27.11., wörtlich:

- „defense passiert quasi nix bzw wird nicht getrackt? Blocks? steals? oder enge defense die zu nem miss führt müssten mit da rein“
- „und Lune ist n star mit >80 aber ist auch help defense, also würde ich eigentlich erwarten dass sie defensiv ne menace ist aber
  offensiv nicht jeden 3er von sonstwo trifft … generell kaum turnovers“
- „ausdauer soll sich noch bisschen mehr auswirken dass man mal aus der puste ist wenn man da nicht gut ist und die anderen evtl nen
  fast break bekommen weil man anfälliger für TOs ist steals etc“

## 1. Befund: was der Motor heute tut

Nachgemessen am 28.11. im Node-Motor (Kader-Familie live-save, 5 Paarungen × 10 Spiele, `OLY_FORM_MODUS=echt`, Sonde im Scratch,
nicht im Repo; die Wurfanteile stammen aus dem Benchmark vom 17.11.).

**Je Team und Spiel (4 je Seite / 6 je Seite):**

| Größe | 4 je Seite | 6 je Seite | Einordnung |
|---|---:|---:|---|
| Punkte | 54,1 | 57,0 | |
| Feldwürfe | 51,0 | 52,5 | |
| Rebounds | 30,8 | 31,0 | |
| Assists | 12,6 | 13,4 | |
| Steals | 3,5 | 3,9 | rund 6 % der Angriffe, real 7 bis 8 % |
| Blocks | 3,7 | 3,6 | rund 7 % der Würfe, real 5 bis 6 % |
| Ballverluste | 6,3 | 6,3 | **rund 11 % der Angriffe, real 13 bis 18 %** |
| Dreieranteil / Quote | 47 % / 33 % | | real 35 bis 40 % / 35 bis 37 % |
| Mitteldistanz Anteil / Quote | 19 % / 32 % | | real rund 40 % Quote |
| Dunk Anteil / Quote | 11 % / 83 % | | |

**Je Slot (4 je Seite, Mittel je Spieler und Spiel):**

| Slot | Eignung | Pkt | Würfe | Reb | Stl | Blk | TO |
|---|---:|---:|---:|---:|---:|---:|---:|
| Floor General | 56,7 | 21,1 | 15,6 | 8,7 | 0,92 | 0,90 | 2,04 |
| Rim Pressure | 41,5 | 12,2 | 13,1 | 8,4 | 0,93 | 1,01 | 1,27 |
| Perimeter | 40,1 | 10,7 | 11,2 | 7,0 | 0,91 | 0,97 | 1,19 |
| **Help Defense** | 41,9 | 10,1 | 11,1 | 6,7 | **0,76** | **0,82** | 1,81 |

Korrelation je Spieler: Eignung zu Steals 0,21, zu Blocks 0,25, zu Ballverlusten −0,03; tiefster Puste-Stand zu Ballverlusten 0,01.

**Was das heißt (Chris hat in allen vier Punkten recht):**

1. **Defense wird gezählt, aber sie hat kein Gesicht.** Steals und Blocks stehen im Boxscore (`Stl`, `Blk`), aber jeder Spieler
   kommt auf rund 0,9 je Spiel, egal wer er ist. Die enge Deckung, die einen Fehlwurf erzwingt (`bedraengnisMake` senkt die
   Trefferchance), wird **niemandem gutgeschrieben** und nirgends gezeigt. In der Wertformel (`feldspielWert`) macht Defense rund
   10 % des Team-Werts aus.
2. **Help Defense ist die schwächste Defensiv-Rolle.** Der Slot bringt nur `ABWEHR +3, ZWEITCHANCE +2, SCHUSS_FERN −1` (Punkte auf
   einer Hunderterskala) und einen Platz am Flügel. Er hat die wenigsten Steals und Blocks aller Rollen und die zweitmeisten
   Ballverluste. Die Rolle ist heute ein Etikett.
3. **Der Dreier hängt an der Klugheit, nicht an der Rolle.** `SCHUSS_FERN` liest Intelligenz 50, Awareness 22, Spirit 16. Ein Star
   mit über 80 trifft deshalb von überall, egal in welchem Slot; der Slot-Abzug von einem Punkt ändert nichts. Dazu ist fast jeder
   zweite Wurf ein Dreier.
4. **Ballverluste sind selten und zufällig.** Rund 11 % der Angriffe, ohne Zusammenhang mit Eignung oder Puste. Rund 95 % der
   Steals kommen aus der Passlinie, kaum einer aus dem Druck am Mann.
5. **Puste macht müde, aber nicht verwundbar.** Leere Puste bremst Tempo (×0,90) und Wurf (×0,94); auf Ballsicherheit, Rückweg
   und Deckung wirkt sie nicht. Einen Konter gegen ein müdes Team gibt es nicht.

## 2. Leitlinie

**Die Rolle verschiebt, WO der Wert eines Spielers entsteht, nicht WIE VIEL.** Ein Star im Slot Help Defense bleibt ein Star
(die Matrix muss durchkommen, rho je Spiel), aber sein Wert entsteht dann über Stops, Steals, Blocks und Defensiv-Rebounds, nicht
über Dreier. Jede Rolle hat einen **Primärweg** (volle Wirkung) und **Nebenwege** (dieselbe Aufgabe über andere Attribute, schlechter
gestellt). Die Matrix bleibt unangetastet; gelesen werden nur die vorhandenen Sub-Skills.

Matrix Basketball (zur Erinnerung): Spirit 22, Intelligenz 16, Awareness 14, Charisma 11, Speed 10, Dexterity 8, Power 7,
Stamina 6, Torment 6. Stand der Pp-Messung nach der Puste: Stamina +2,7 und Torment +2,7 **über** Matrix, Charisma −3,0,
Intelligenz −2,8, Awareness −1,4 **unter** Matrix. Neue Defense-Kanäle sollten deshalb vor allem Awareness, Intelligenz und
Charisma tragen, nicht Torment.

## 3. Bausteine

### B1 Defense wird gezählt und gezeigt (Stufe 0, reine Anzeige)

| | |
|---|---|
| Was | Aus den Daten, die der Motor schon hat: **gestörte Würfe** (Wurf mit Decker im Bedrängnis-Radius), **Stops** (gestörter Wurf, der danebengeht), **Gegner-Quote am Mann** (DFG%), Rebounds getrennt in **Offensiv/Defensiv**, **Dreier Treffer/Versuche**, abgefälschte Pässe |
| Attribut | keines, nur Zählung |
| Anzeige | Boxscore: neue Spalten `3P`, `OR/DR`, `Gest.`, `Stops`, `DFG%`; Team-Zeile mit FG%, 3P%, TO, STL, BLK. Feld: Schwebetext „GESTÖRT!“ über dem Decker bei einem Fehlwurf unter enger Deckung (wie heute „BLOCK!“), Ticker „X zwingt Y zum Fehlwurf“ |
| Wirkung | rho und Pp unverändert, Fingerabdruck unverändert (kein neuer Würfelwurf, Zähler in WeakMap bzw. aus dem Zug-Protokoll) |
| Messung | `diagGezeigtGebucht` erweitern: Summe der Spieler-Stops = Team-Stops; Fingerabdruck GESAMT `fe1dc086d68d` muss stehen |
| Stempel | keiner nötig |

Das allein beantwortet „wird nicht getrackt“ und kann sofort gebaut werden.

### B2 Defense zählt in der Wertung: der erwartete Stop (xStop)

| | |
|---|---|
| Was | Der Decker bekommt bei **jedem** gestörten Wurf den Anteil gutgeschrieben, um den er die Trefferchance gesenkt hat: `xStop = Chance-Abzug × Punkte des Wurfs`, unabhängig davon, ob der Wurf fällt. Das ist dieselbe Bauform wie die halbe Erwartungs-Buchung der Körbe (`punkte×0,5 + xp×0,5`): viele kleine, leise Gutschriften statt weniger lauter |
| Dazu | Offensivfoul gezogen (neu, siehe B4), abgefälschter Pass mit kleinem Gewicht; Steal/Block bleiben bei 1,5 |
| Attribut | `ABWEHR` (Torment 26, Speed 24, Awareness 20, Intelligenz 12, Dexterity 10, Charisma 8) über den vorhandenen `kontestFaktor` |
| Ziel | Defense-Anteil am Team-Wert von rund 10 % auf **25 bis 30 %** |
| Anzeige | Boxscore-Spalte `Imp` enthält den Defense-Teil; in der Spielerkarte zwei Balken „Offense / Defense“ |
| Wirkung rho | erwartet **neutral bis leicht positiv**: xStop ist ein Erwartungswert (wenig Streuung) und hängt an ABWEHR, also an der Eignung. Risiko: der Stern am Ball wird seltener gestört gewertet als er wirft; deshalb Gewicht kalibrieren, nicht raten |
| Wirkung Pp | Torment steigt etwas (heute schon +2,7 über Matrix). Gegenmittel in B3: die Help-Rolle liest Awareness und Spirit |
| Messung | `miss-alle-disziplinen.mjs --node 24 basketball` (rho je Spiel, Saison), `messe-arena-einfluss.mjs basketball 48` in zwei Saatströmen, dazu Defense-Anteil am Wert und Korrelation Eignung zu Defense-Wert (heute 0,33, Ziel über 0,5) |

### B3 Rollen mit Primär- und Nebenweg

Heute gibt der Slot zwei bis vier Punkte auf Sub-Skills. Neu bekommt jede Rolle ein **Verhalten** und ein **Wurfprofil**.

| Slot | Verhalten (neu) | Primärweg | Nebenweg | Wurfprofil |
|---|---|---|---|---|
| **Help Defense** | Freier Verteidiger: löst sich früher vom eigenen Mann (Hilfe-Radius größer), doppelt den Zug zum Korb, steht in der Passlinie, zieht Offensivfouls. Preis: sein Mann ist kurz frei (Kick-out möglich) | **Antizipation**: Awareness, Spirit, Intelligenz (genau der Slot-Text „rotiert über Awareness und Spirit“) | Athletik: Speed, Torment über `ABWEHR` (kommt später an, stört schwächer) | nah und Mitteldistanz normal, Dreier nur offen oder gegen die Uhr |
| **Rim Pressure** | Ringschützer in der Zone: Blocks und gestörte Würfe am Korb, boxt aus | `ABWEHR` + `ZWEITCHANCE` | Kraft: Power, Stamina über `SCHUSS_NAH` (Masse statt Timing) | Dunk/nah, kaum Dreier |
| **Perimeter** | Decker am Mann außen: enger Abstand, stört Dreier, Druck auf den Dribbler | `ABWEHR` | `LAUFTEMPO` (bleibt dran, stört weniger) | Dreier, Catch-and-Shoot |
| **Floor General** | führt den Ball, Deckung normal | `AUFBAU` | `TECHNIK` | alles, viel Pass |
| **Clutch Shot** | spart Kraft in der Deckung (weniger Druck) | `SCHUSS_FERN` | `ABSCHLUSS` | Dreier, auch gestört |
| **Fast Break** | bleibt nach dem Wurf des eigenen Teams hoch, läuft den Konter; Rückweg nach Ballverlust schnell | `LAUFTEMPO` | `AUFBAU` | Abschluss im Lauf |

Die Antizipation der Help Defense ist **kein neues Attribut und kein neues Matrixgewicht**, sondern ein zweites Rezept auf
denselben Attributen (Vorschlag: Awareness 40, Spirit 30, Intelligenz 20, Speed 10), nur in der Help-Rolle gelesen. Es hebt genau
die Attribute, die heute unter Matrix liegen.

**Wurfprofil = Wurfauswahl plus Abschlag außerhalb der Rolle.** (a) Auswahl: wer nicht Schütze ist, nimmt den Dreier nur offen
(Decker weiter als rund 1,5 m) oder wenn die Wurfuhr abläuft; der Dreieranteil sinkt von 47 % auf rund 38 bis 40 %. (b) Quote: ein
Dreier außerhalb des Rollenprofils trägt einen festen Abschlag (Vorschlag 6 bis 8 Prozentpunkte). Lune in Help Defense trifft dann
den offenen Dreier noch ordentlich, aber nicht mehr „von sonstwo“; im Slot Perimeter oder Clutch Shot trifft sie wie bisher. Das ist
die Entscheidung des Managers: wer den Star in die Deckung stellt, tauscht Körbe gegen Stops.

| | |
|---|---|
| Anzeige | Einsatzliste: je Slot zwei Zeilen „bringt / kostet“ (z. B. Help Defense: „+ Stops, Steals, Blocks von der Hilfsseite · − Dreier nur offen“). Arena: kleines Rollen-Icon an der Spielerkarte, Schwebetexte „HILFE!“, „OFFENSIVFOUL!“ |
| Wirkung rho | **der heikelste Baustein.** Die Eignung enthält den Slot-Aufschlag; wenn die Rolle Wert von Offense nach Defense verschiebt, muss die Summe stimmen, sonst verliert der Star in Help Defense Wert und rho sinkt. Abnahme je Slot (Rangtreue nach Slot-Gruppe, `slotId` liegt in der Sonde schon vor): der eignungsbeste Spieler bleibt in jedem Slot in mindestens 75 % der Spiele unter den ersten zwei seines Teams |
| Wirkung Pp | erwartet besser (Awareness, Intelligenz, Spirit steigen, Torment relativ sinkt) |
| Messung | Slot-Tabelle wie in Abschnitt 1: Help Defense soll bei Stops, Steals und Blocks **vorn** liegen (Ziel je rund das 1,5-fache des Team-Schnitts), Dreierversuche der Rolle unter der Hälfte des Perimeter-Spielers |

### B4 Ballverluste: mehr, sichtbar, verdient

| | |
|---|---|
| Was | Ziel **13 bis 15 % der Angriffe** (bei rund 57 Angriffen 7,5 bis 8,5 je Team statt 6,3). Arten, jede mit eigenem Ticker-Text: **Fehlpass** (vorhanden), **Ball verloren am Mann** (Steal durch Druck, heute fast stumm: `BK_STEAL_SKALA` 0,22 hochziehen), **abgefangener Pass** (vorhanden, dominiert), **Schrittfehler/Ball im Aus** (neu, eigener Fehler unter Druck oder ohne Puste), **Offensivfoul** (neu, gezogen von der Help Defense am Zug zum Korb), **24-Sekunden-Verstoß** (neu, selten: gute Team-Defense ohne Wurf) |
| Attribut | Ballsicherheit `AUFBAU` (Charisma 36, Dexterity 26, Intelligenz 14, Awareness 12) und `TEAMGEIST` gegen `ABWEHR` bzw. Antizipation; dazu Druck (Deckerabstand, gedoppelt) und Puste (B5). Charisma und Intelligenz liegen unter Matrix, der Kanal hilft dem Pp |
| Anzeige | Boxscore `TO` bleibt, Tooltip mit Aufschlüsselung; Team-Zeile „Punkte nach Ballverlust“; Ticker je Art |
| Wirkung rho | erwartet **positiv**: heute ist der Ballverlust reines Rauschen (Korrelation zur Eignung −0,03). Wird er an Ballsicherheit je Ballkontakt gehängt, verlieren schwächere Spieler den Ball häufiger. Achtung: der Stern hat die meisten Ballkontakte, absolut bleibt er vorn; gemessen wird deshalb die Rate je Ballkontakt |
| Messung | Ballverluste je Angriff, Anteil der Arten (Ziel: Steals rund 50 bis 55 %, davon mindestens ein Drittel am Mann), Korrelation `AUFBAU` zu TO-Rate je Ballkontakt (Ziel unter −0,3) |

### B5 Puste: aus der Puste heißt verwundbar

Heute: Vorrat `20 + 1,42 × AUSDAUER`, bei leerer Puste Tempo ×0,90, Rebound ×0,82, Wurf ×0,94, Anspielgewicht ×0,70.

| | |
|---|---|
| Was | Ein sichtbarer Zustand **„außer Puste“ unter 30 %** des Vorrats, mit vier Folgen: (1) **Ballsicherheit** sinkt (Steal-Chance gegen ihn und eigene Fehler bis ×1,5), (2) **Rückweg** langsamer, (3) **Deckung** schwächer (stört Würfe weniger, kommt zu spät zum Schützen), (4) Wurf wie bisher. Verbrauch zusätzlich durch **Sprints im Konter und Druck-Deckung**, nicht nur durch Laufen und Ball |
| Fast Break | Nach Steal oder Defensiv-Rebound prüft der Motor den Rückweg des Gegners: ist ein Verteidiger außer Puste oder steht das angreifende Team in Überzahl vor dem Ball, läuft der **Konter** (vorhandenes `fsLive.fastbreak`, Wurfbonus bleibt). Müde Teams kassieren damit einfache Körbe |
| Verschnaufen | Es gibt keine Auswechslung (alle Aufgestellten spielen). Wer außer Puste ist, **parkt** im Angriff in der Ecke und deckt mit Abstand, erholt sich dort schneller und wird seltener angespielt (vorhanden). Sichtbar als Zustand, kein Menü |
| Attribut | `AUSDAUER` (Stamina 48, Spirit 22, Torment 18, Speed 12) |
| Anzeige | Puste-Leiste wird unter 30 % rot und pulsiert, Atem-Symbol über der Figur (Requisit/Effekt, keine neue Animation), Ticker „X ist außer Puste — Konter!“, Boxscore-Team-Zeile „Konterpunkte“ |
| Wirkung rho | Probeläufe am 22.11. mit stärkerer Wirkung lagen bei 0,862 bis 0,868, also im Rauschen; erwartet neutral |
| Wirkung Pp | **das Risiko:** Stamina liegt schon bei 8,7 gegen Matrix 6. Mehr Wirkung treibt sie weiter. Gegenmittel: Vorrat flacher (`jeAusdauer` 1,42 auf rund 1,1), dafür die Wirkung unter der Schwelle steiler: weniger Dauerabzug, mehr sichtbare Momente. Erwartung: Pp gepoolt bleibt unter 20 (Pflicht 25), die angestrebten 15 werden mit diesem Wunsch vermutlich nicht erreicht. rho hat Vorrang |
| Messung | Anteil Spieler unter 30 % (Ziel 25 bis 35 % mindestens einmal je Spiel, heute rund 20 %), Ballverlust-Rate außer Puste gegen frisch (Ziel Faktor 1,4 bis 1,6), Konter je Spiel und Anteil gegen müde Rückwege, Korrelation Puste-Tief zu Ballverlusten (heute 0,01, Ziel über 0,25), Stamina-Gewicht in der Einflussmessung (Ziel höchstens 9) |

### B6 Wurfquoten nach Wurfart und Druck (Zielwerte)

Richtwerte, gerundet (NBA-Saisonmittel der letzten Jahre und FIBA/EuroLeague; vor dem Bau gegen die Quellen in
`basketball-finalisierung-recherche-fable.md` prüfen, die Zahlen hier stammen nicht aus einer frischen Recherche):

| Wurfart | Motor heute | NBA | FIBA/Europa | **Ziel Olympiade** |
|---|---:|---:|---:|---:|
| Dunk/Korbleger frei | 83 % (Dunk) | 65 bis 70 % am Ring | ähnlich | 75 bis 85 % Dunk, 60 bis 65 % Korbleger |
| Mitteldistanz | 32 % | 40 bis 42 % | 38 bis 40 % | **38 bis 42 %** |
| Dreier gesamt | 33 % | 36 bis 37 % | 34 bis 36 % | 34 bis 36 % |
| Dreier offen (Decker über 1,5 m) | nicht getrennt | 38 bis 40 % | | **38 bis 40 %** |
| Dreier gestört | nicht getrennt | 30 bis 33 % | | **28 bis 32 %** |
| Feldwurfquote gesamt | rund 43 bis 45 % (geschätzt aus den Anteilen) | 47 % | 45 bis 47 % | 45 bis 48 % |
| Dreieranteil an den Würfen | 47 % | 38 bis 40 % | 38 bis 42 % | **38 bis 42 %** |
| Freiwurf | vorhanden | 78 % | 75 bis 78 % | unverändert |
| Ballverluste je Angriff | 11 % | 13 bis 14 % | 16 bis 18 % | **13 bis 15 %** |
| Steals je Angriff | 6 % | 7 bis 8 % | 8 bis 9 % | 7 bis 8 % |
| Blocks je Wurf | 7 % | 5 bis 6 % | 3 bis 4 % | 5 bis 7 %, aber ungleich verteilt |
| Offensiv-Rebound-Anteil | nicht getrennt | 25 bis 28 % | 28 bis 32 % | 25 bis 30 % |
| Körbe nach Vorlage | rund 55 % (geschätzt: 12,6 Vorlagen je Team) | 60 bis 65 % | 55 bis 60 % | 55 bis 65 % |

Umsetzung über die vorhandene Kurve (`KURVE_BASKETBALL`: Lage je Wurfart, Skill-Term, Druck-Abzug): die Mitteldistanz bekommt
mehr Grundlage, der Druck drei klare Stufen (offen, gestört, eng), der Rollen-Abschlag aus B3 kommt als eigener Term dazu. Der
Spreizung zwischen gutem und schwachem Schützen (heute rund 9 Prozentpunkte zwischen Skill 40 und 80) wird **nicht** verkleinert:
sie ist der Kanal, über den die Eignung zählt.

## 4. Gesamtwirkung und Abnahme

| Abnahme | heute | Pflicht | Ziel |
|---|---:|---:|---:|
| rho je Spiel (Median, 5 Kader, 24 Spiele) | 0,862 | 0,75 | über 0,85 halten |
| rho Saison | 0,888 | | nicht unter 0,87 |
| Pp-Abweichung (zwei Saatströme, gepoolt) | 15,9 | 25 | unter 20, angestrebt 15 |
| Feldgrößen 2 bis 6 je Seite | | je 0,75 | je über 0,80 |
| Geister-Anteil (höchstens 3 Aktionen), 4 je Seite | 1,3 % | | nicht über 2 % |
| Defense-Anteil am Team-Wert | rund 10 % | | 25 bis 30 % |
| Help Defense bei Stops/Steals/Blocks | letzter | | erster |

Jede Stufe wird einzeln gegen den Stand davor gemessen (Messhebel `window.__arena.basketballRegel({...})` nach dem Muster
`basketballPuste`); fällt rho je Spiel um mehr als 0,02 unter den Vorstand, wird die Fassung verworfen, nicht die Schranke
diskutiert. Die Defense-Werte treffen den Decker, auch wenn die Form/Moral/Formkarten obendrauf kommen: gemessen wird wie immer
gegen die reine Eignung.

## 5. Stempel, Rückweg, Fingerabdruck

- **Ein Stempel für das ganze Paket:** `seasonState.basketballRegel` als Wechselliste (Muster `lib/resolve/basketball-puste.ts`),
  Werte `puste` (heute) und `defense`. Umstellung ab dem nächsten gewerteten Spieltag, gebuchte Spieltage behalten ihre Regel; der
  Wert reist im Kader-Umschlag (`formatByDisciplineId.basketball`) zu Host, Chromium-Runner und Node-Motor und steht im Eingabe-Hash
  des Vorlaufs (gezeigt = gebucht).
- **Rückweg:** `OLY_BASKETBALL_REGEL=puste` (nur Server), der vorhandene `OLY_BASKETBALL_PUSTE=alt` bleibt als zweiter Rückweg.
- **Fingerabdruck:** GESAMT bewegt sich absichtlich, und nur in `spiele basketball 1|7|42`. Der heutige Stand wird als
  `BASKETBALL-DEFENSE-ALT` (drei Zeilen, bitgleich zu den heutigen) außerhalb von GESAMT geschützt, neben `BASKETBALL-PUSTE-ALT`.
- **Anker je Regel:** C2-PP-Anker, E1-Anker und die PPS-Referenz verschieben sich (mehr Wert je Spieler durch xStop). Neu ziehen wie
  am 22.11. beschrieben, alte Werte unter eigener Variante behalten.
- **Stufe 0 braucht nichts davon** (reine Anzeige).

## 6. Bauplan in Stufen

| Stufe | Inhalt | Wertung berührt | Aufwand |
|---|---|---|---|
| **0** | B1: Defense zählen und zeigen (Boxscore, Schwebetext, Ticker, Team-Zeile) | nein | klein |
| **M** | Mockup Boxscore, Spielerkarte (Offense/Defense), Einsatzliste „bringt / kostet“ je Slot im Stil vom 17.11., Chris sieht es vor dem Bau | nein | klein |
| **1** | B2 xStop in der Wertformel + B3 Verhalten der Help Defense und des Ringschützers | ja | mittel, Review der Wertung |
| **2** | B3 Wurfprofil je Rolle + B6 Quoten nach Wurfart und Druck | ja | mittel |
| **3** | B4 Ballverluste + B5 Puste/Konter | ja | mittel |
| **4** | Anker und PPS-Referenz je Regel, Stempel, Fingerabdruck, Abnahme über alle Feldgrößen, Aufnahmen aus der App (1920×1080, 2560×1440) gegen das Mockup | ja | mittel |

Stufen 1 bis 3 laufen hinter dem Messhebel und gehen **gemeinsam** mit Stufe 4 scharf: ein Stempel, einmal Anker ziehen, ein
Rückweg. Keine neue Figur, keine neue Animation: Schwebetexte, Leisten und Icons sind Effekte bzw. Requisiten.

## 7. Offene Fragen an Chris

1. **Star in der Deckung:** Soll ein Dreier außerhalb der Rolle einen festen Abschlag tragen (Vorschlag 6 bis 8 Prozentpunkte),
   oder nur seltener genommen werden? **Empfehlung: beides**, sonst trifft Lune weiter jeden Dreier, den sie nimmt.
2. **Quoten-Maßstab:** NBA (weniger Ballverluste, mehr Blocks) oder FIBA (mehr Ballverluste)? **Empfehlung: Mittelweg wie in der
   Zielspalte**, Ballverluste 13 bis 15 % der Angriffe.
3. **Puste gegen Pp:** Mehr Wirkung der Ausdauer treibt Stamina über ihr Matrixgewicht (heute 8,7 gegen 6). **Empfehlung: Vorrat
   flacher, Wirkung unter 30 % steiler; Pp unter 20 akzeptieren, die angestrebten 15 für Basketball vorerst aufgeben.** Einverstanden?
4. **Verschnaufen:** Reicht das automatische Parken in der Ecke, oder willst du einen Manager-Hebel (Tempo-Vorgabe je Viertel oder
   eine Auszeit je Hälfte, die Puste zurückgibt)? **Empfehlung: erst automatisch, Hebel später**, weil jeder Hebel auch für KI,
   Delegation und Mehrspieler gebaut werden muss.
5. **Reihenfolge:** Stufe 0 (Anzeige) sofort bauen, während das Mockup für Boxscore und Einsatzliste entsteht? **Empfehlung: ja.**
6. **Offensivfoul und 24-Sekunden-Verstoß** als neue Ereignisse: gewünscht, oder zu viel Regelwerk? **Empfehlung: Offensivfoul ja
   (das ist das Markenzeichen der Help Defense), 24 Sekunden nur, wenn es in der Messung nicht stört.**
