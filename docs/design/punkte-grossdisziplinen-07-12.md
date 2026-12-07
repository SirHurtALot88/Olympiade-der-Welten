# Tabellenpunkte nach Größe der Disziplin + Spieltagsprogramm der Arena (07.12.)

## Auftrag (Chris, 07.12., wörtlich)

> „dass wir diszis mit 2-4 spielern als sieg 2 punkte geben, bei 5-6 spieler geben sie 3 punkte für den sieger, unentschieden bleibt bei 1
> und 4er battles wären dann 3-2-1-0 — weil momentan ist es gar nicht mehr wie früher dass "große" disziplinen mehr bringen wenn man da ein
> starkes team rein sendet … aber 2-3-4-5-6 punkte zu geben finde ich auch wieder zu krass“

> „zu punkten -> variante a und ok 1,5 punkte für ein unentschieden ist dann auch genehmigt. und punkt D finde ich auch gut, arena wird eher
> gefüllt bei großereignissen und 6er als 2er spielen, beliebt sind immer die 4er kämpfe die geben auch einen bonus standardmäßig“

## Regel (Variante A)

| Starter je Team (Slots laut Spielplan) | Duell Sieg / Remis / Niederlage | Vierergruppe Platz 1-2-3-4 |
|---|---|---|
| 2, 3, 4 | 2 / 1 / 0 | 2-1-0-0 (wie bisher) |
| 5, 6 („Großdisziplin“) | 3 / 1,5 / 0 | 3-2-1-0 |

- **Starter** = `discipline1/2.playerCount` aus `getSeasonDisciplineSchedule` — dieselbe Zahl, mit der Einsatzliste (Slots), Spielplan
  („x Plätze je Team“) und die Wertung (`legacyScorePlayerCount`) rechnen. Format-Varianten (`formatVarianteFuer`) ändern die Slotzahl nicht.
- **Die Wertung ändert sich nicht.** Die Engine (`legacy-matchday-resolve-engine.ts`) bucht NACH Ausgang, Pod-Platz, Spieler-PP und
  Ergebnisskala nur die Tabellen-Punktzahl um (`punkteNachTafel`); die Zeile trägt den Vermerk `punkteStufe: "gross"`.
  Ein Test vergleicht alte und neue Regel am selben Spieltag: Ausgang, Platz, Verhältnis, Rang und Spieler-PP sind gleich.
- Halbe Punkte: Tabelle, Sortierung und Gleichstand rechnen mit einer Nachkommastelle (`roundValue(…, 1)`, unverändert); angezeigt wird
  deutsch („43,5“, `punkteText`). Rang 1 bleibt der beste; Gleichstand weiter über das Punkteverhältnis.

## Stempel und Rückweg

- `seasonState.punkteRegel` (`lib/resolve/punkte-regel.ts`, auf dem Regel-Stempel-Kern). Abfrage nur `punkteRegelFuer(gameState, matchdayId)`
  bzw. `punkteTafelFuer(gameState, matchdayId, starter)`. Reine Tafeln und Lesehilfen ohne Spielstand: `lib/standings/punkte-tafel.ts`.
- Neues Spiel: ab Saison 1 (`neues-spiel-regelstand.ts`). Laufender Spielstand: **ab dem nächsten Saisonwechsel** (Lade-Migration und
  Buchung stempeln „alt“ für die laufende Saison, `neuErstAbSaisonwechsel`). Nie wird mitten in einer Saison umgerechnet; gebuchte Spieltage
  behalten ihre Punkte.
- `OLY_PUNKTE_REGEL=alt` (nur Server, compose + `.env.example`): Rückweg ab dem nächsten Saisonwechsel; vor dem ersten gewerteten Spieltag einer
  Saison gilt er sofort. `alt-sofort`: Notbremse ab dem nächsten gewerteten Spieltag.
- `scripts/pruefe-saisonwechsel-stempel.ts` zeigt die Zeile `punkteRegel`.

## Teil D: Spieltagsprogramm der Arena

- Je Disziplin des Spieltags nach Startern: k=2 ×0,85 · k=3 ×0,925 · k=4 ×1,00 · k=5 ×1,075 · k=6 ×1,15 (Mittel über k = 2…6 genau 1,00);
  Vierer-Kampf (Vierergruppe: Mini-DM, Battlefield, Bahn-Pods) zusätzlich ×1,10 („standardmäßig“).
- Spieltagsfaktor = Mittel beider Disziplinen ÷ Saisonmittel aller Spieltage (`programmNorm`). Weil an jedem Spieltag in beiden Ligen gleich
  viele Heimspiele stattfinden, ist der mittlere Faktor einer Saison genau 1,00: **Umverteilung, keine Inflation**.
- Wirkt als Ereignis-Zeile „Spieltagsprogramm: Fechten 5er + Staffel 2er ×0,97“ (Produkt mit Derby, Spitzenspiel …, begrenzt 0,5–2,0). Das
  gebuchte Heimspiel trägt `programm: { faktor, ticketsOhne }`; die Finanzen-Arena zeigt die Zeile unter „Anlass“, der Spielplan die
  erwartete Tageskasse mit Faktor im Hover.
- Stempel `seasonState.arenaRegel.programm = "an"` (neue Saison/neues Spiel, `arenaRegelFuerNeueSaison`), Abfrage `arenaProgrammAktiv`.
  Rückweg `OLY_ARENA_PROGRAMM=aus` (ab der nächsten Saison), Notbremse `aus-sofort` (ab dem nächsten Heimspiel).

## Abnehmer (geprüft)

| Abnehmer | rechnet mit | Anpassung |
|---|---|---|
| Tabelle, Rang, Aufstieg/Abstieg 2×16, Prämien, Sponsor-Leistungsteil, Vorstand-Rangziele, Gutscheine Platz 1–3 | Rängen aus `standings.points` | keine: die Ränge folgen den gebuchten Punkten |
| `standings-preview-engine` / Nachbuchung / Feld-Rennen-Ledger | `teamPoints` der Zeilen | keine, die Zeile trägt die neue Zahl |
| Bilanz S-U-N (`standings-bilanz`), Matchwinner, Leaders S-U-N | Ausgang aus der Punktzahl (`>= 2`) | `ausgangDerZeile` (Vierergruppe Platz 2 = Remis, auch mit 2 Punkten) |
| Duellpunkte-Matrix Saisonstand, Disziplin-Kacheln Startseite, letzte Meldungen | `moeglich += 2` | Höchstpunkte der Tafel (2 bzw. 3) |
| Form-Kästchen (3–4 / 2 / 0–1) | absolute Tagespunkte | Anteil an den Höchstpunkten des Spieltags (bei 4 identisch) |
| „Duell-Verlauf?“ (`tagespunkte > 4`) | absolute Grenze 4 | Grenze = Höchstpunkte des Spieltags |
| Titelrennen letzter Spieltag, Vorstand „rechnerisch erreichbar“, „Noch x Spieltage · bis y Pkt“ | 4 je Spieltag | Höchstpunkte laut Spielplan (`lib/season/punkte-je-spieltag.ts`) |
| Arena-Stimmung, Serie, Fan-Gründe | Tagespunkte 0–4 | auf die 4er-Skala zurückgeführt (`normiereTagespunkte`) |
| Ruhm „1 je Duellpunkt“ | `teamPoints` | bleibt bei 2/1/0 (`grundPunkteDerZeile`), die Ruhm-Wirtschaft bewegt sich nicht |
| Ruhm „Sieg gegen Favorit“, Arena-Spieltag-Ansicht, Nach dem Spieltag | Vergleich der beiden Punktzahlen | keine |
| Spielplan-Farben `p0…p4`, `q0…q4` | Punktzahl als Klasse | Stufe 0–4 aus dem Anteil (`punkteStufe4`); Vierergruppe nach Platz |
| Ewige Tabelle (Awards-Historie) | Summe gebuchter Punkte | keine: summiert, was gebucht ist (ab Regelstart mehr Punkte je Saison) |
| KI (Doktrin, Lebenszyklus) | speichert `points` nur | keine |

## Messung

Stand 07.12. (Lauf A, Saison 1, 32 KI-Teams von Anfang an, `scripts/miss-teamfinanzen-saison.ts --arena-modus quick-sim --punkte-messung`,
Auswertung `scripts/auswerte-punkte-grossdisziplinen.ts`; paarweise alt/neu aus denselben gebuchten Ergebnissen, Arena mit/ohne Programm im
selben Heimspiel). **Offen:** Saisons 2–3 von Lauf A und der zweite Saatstamm (Lauf B), beide wegen des Kontingents abgebrochen.

| Kennzahl | alt (2/1/0) | neu (Variante A) |
|---|---|---|
| Anteil Tabellenpunkte aus 5–6er-Disziplinen (40 % der Einsätze) | 38,8 % | 50,8 % |
| Punkte je Team und Saison | 38,0 | 47,3 |
| Spearman Kaderbreite (Eignung Plätze 5–6) ↔ Platz, je Liga | 0,629 | 0,638 |
| Spearman Top-4-Stärke ↔ Platz | 0,363 | 0,393 |
| Abstand Platz 1–2 in Spieltagen | 2,37 | 2,54 |
| Abstand Platz 13–14 (Liga 1) in Spieltagen | 0,53 | 0 |

- 15 von 32 Teams wechseln den Rang, 4 die Zone, in Liga 1 ein anderer Meister.
- Spielplan-Fairness: jedes Team 16 große Einsätze, davon 5 in Vierergruppen; alle spielen je Spieltag dieselben Disziplinen, kein Ausgleich nötig.
- Gebuchter Vermerk gegen Spielplan-k: 0 Abweichungen.
- Arena: Kasse ligaweit 245,68 C mit Programm, 246,53 C ohne = −0,3 % (Abnahme ±3 % erfüllt); je Team −3,7 % bis +3,6 %; mittlerer
  Heimfaktor je Team 0,95–1,05.
