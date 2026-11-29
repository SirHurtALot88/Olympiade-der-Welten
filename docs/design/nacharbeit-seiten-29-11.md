# Nacharbeit Seiten: Befunde aus dem unabhängigen Abgleich Mockup | App (29.11.)

Branch `claude/nacharbeit-seiten-29-11`. Keine Wertungs- oder Engine-Änderung. Aufnahmen: `docs/design/nacharbeit-seiten-29-11/` (1920x1080, 2560x1440, 1710x1112).

| # | Punkt | Stand |
|---|---|---|
| 1 | Nebel-Leck Kopfzeile | erledigt, Rest offen (siehe unten) |
| 2 | Kartenwerte nach Saisonende | im Code schon korrekt, Bild stammte von vor der Formatter-Korrektur (siehe unten) |
| 3 | Spielplan, Tabelle Disziplinen | angepasst |
| 4 | Zahlenschrift in Verträge und Transfers | erledigt |
| 5 | Englische Rohlabels (GM, Kapitänsstil) | erledigt, zentral |
| 6 | Streudiagramm Spieler-Seite | erledigt |
| 7 | Camille 82 / 64 und Nebelstufe 100–109 | geklärt, Datenlage bzw. andere Skala, kein Anzeigefehler |
| 8 | Kosmetik | teilweise (Tooltips), Rest offen |

## 1. Nebel-Leck

**Ursache:** `kasseLabel` der Shell-Kopfzeile las `selectedStandingRow.cash`, also die Zeile des *betrachteten* Teams. Beim Blick auf ein fremdes Team stand dort dessen exakte Kasse, während „Alle Teams“ nur die Spanne zeigt.
**Behebung:** `lib/foundation/shell-kasse.ts` (`kopfzeilenKasse`, `eigenesKopfzeilenTeamId`): die Kopfzeile zeigt immer die Kasse des Teams, das der angemeldete Manager steuert (gewähltes Team nur, wenn `canOwnerManageTeam`, sonst sein erstes eigenes; Zuschauer ohne eigenes Team: keine Kasse). Mehrspieler: Franky und Ramona sehen ein Team von Chris als fremd. Test: `tests/shell-kasse-nebel.test.ts`.

**Weitere Stellen, per grep gefunden und NICHT geändert (Entscheidung nötig, größerer Umbau):**
- `/api/season/standings-overview` und der Client-Spielstand liefern die exakte Kasse aller 32 Teams; die Vergröberung passiert heute nur in der Anzeige (so schon in der Doku der Team-Seite vom 29.11. vermerkt). Hart serverseitig bräuchte einen Slice wie bei den Sponsoren.
- Anzeige mit exakter Fremdkasse: Saisonstand (`season-v2/SeasonStandingsModern.tsx`, Spalte Cash, und `SeasonStandingsNewLook.tsx`), Finanzseite Liga-Vergleich (`finances/FinanzenModern.tsx`, Spalte Kasse), Home und Scouting-Seite zeigen die Kasse des *gewählten* Teams (bei gewähltem fremdem Team exakt).
- Das eigenständige Team-Profil (`team-profile/TeamProfileClient`) zeigt keine Kasse mehr.

## 2. Kartenwerte nach Saisonende

Im aktuellen Code rendert die Kader-Karte (`TeamModern.tsx`) Achsenwerte über `formatAchsenWert` (ganzzahlig), MVS und PP über `formatMvsKarte`/`formatPpKarte` (eine Nachkommastelle, Komma). Der Fund „26.98 / MVS 1“ stammt aus dem Bild vom 28.11. **vor** dieser Korrektur (Kommentar „Fund 28.11.“ in `lib/foundation/team-seite-karten.ts`). Die neuen Aufnahmen (`app-kader-*`) bestätigen die Formatierung. Falls der Fehler nach Saisonwechsel weiter auftritt, bitte Spielstand und Ansicht nennen.

## 3. Spielplan Disziplinen

Spaltenbreiten verdichtet (Summe der festen Spalten von 69,6 auf rund 57 Einheiten), Spaltenabstand 0,5 auf 0,35 em, Seitentafel 24 auf 21 em. „Medaillen-Kurs“ passt jetzt vollständig.

## 4. Zahlenschrift

Regel `.tsm-liste td b` setzte alle fetten Zellenwerte in RaniraSeason; die Zahlen in Verträge und Transfers (Gehalt, Netto bei Verkauf) schlagen jetzt in `--bc-zahl` durch (`team-ansichten.css`, ohne Kursiv).

## 5. Deutsche Anzeigenamen

Zentral in `lib/foundation/anzeige-labels.ts`: `gmTitelDeutsch` (nutzt die vorhandene Archetyp-Tabelle des Verkaufsfensters, dazu das Profil: „Wild · Kulturbewahrer“, „Beliebt · Rivalen-Falke“) und `kapitaensStilLabel` (Antreiber, Anführer, Zuchtmeister, Taktiker, Wildcard). Verwendet in Profil, Alle Teams und Kapitänswahl. Test: `tests/anzeige-labels.test.ts` (alle GM-Profile der Liga ohne englisches Rohwort). Hinweis: Die alten Seiten (`team-profile/TeamProfileNewLook`, `home-v2`, `team-settings`) zeigen die Rohtitel noch, sie sind nicht mehr im neuen Pfad.

## 6. Streudiagramm

- Liste „Bestes Preis-Leistungs-Verhältnis“ sortiert und zeigt jetzt dieselbe Größe: PP je 10 C Marktwert (`ppJe10`), mindestens vier Einsätze, Einheit „PP/10 C“ dran, unabhängig von der gewählten Hochachse (vorher: Wert der Hochachse, bei „Gesamt“ also OVR).
- Hochachse für „PP Saison“ in 5er-Schritten an die Daten (Mockup), nicht mehr feste 10.
- Farblegende (Klassen-Achsen, dein Kader, Nebelstufe) in der rechten Spalte ergänzt.

## 7. Camille 82 / 64, Nebelstufe „100–109“

- **Potenzial 64 gegen Gesamt 82:** „Potenzial“ ist der verdeckte Potenzialwert (`hiddenPotentialScore`) aus `playerPotential`, nicht die Obergrenze der Gesamt-Skala; beide Skalen sind verschieden gebaut (Potenzial steuert die Sterne und den Korridor +22). Ein Spieler kann also oberhalb seines Potenzialwerts liegen. Das ist Datenlage, kein Anzeigefehler; ob die Anzeige „Potenzial kleiner als Gesamt“ irritiert, ist eine Design-Frage (Vorschlag: ab Gesamt über Potenzial „am Limit“ zeigen).
- **„100–109“ bei Nebelkind:** Gesamt (OVR) liegt bei 47,5. „100–109“ ist eine *Eignung* (Disziplin-Eignung kann durch Slot-, Trait- und Formzuschläge über 100 steigen, Staffel-Rating 84,6 plus Zuschläge). Die Stufenfunktion `sichtbarerWert` bildet das korrekt in 10er-Stufen ab. Kein Fehler.

## 8. Kosmetik

- Kürzel „BL/FL“ auf den Kader-Karten: Tooltip mit ausgeschriebener Vertragsform (Vorne schwer, Hinten schwer), Tooltip am Feld erklärt „S = Saisons“.
- **Offen:** Transfers-Zeilen mit Porträt; Leerflächen im Team-Profil (Historie, Rivalen, Fans) durch niedrigere Tafeln.
