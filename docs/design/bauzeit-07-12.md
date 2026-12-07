# Bauzeit für Gebäude (07.12.)

Chris, 07.12.: „bitte bei den gebäuden noch eine bauzeit mit einbauen je höher die stufe desto länger dauert es“.

## Tabelle (gebuchte Spieltage je Zielstufe)

| Zielstufe | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Bauzeit | 1 | 2 | 3 | 5 | 7 |

Eine Stelle: `lib/facilities/bauzeit-tabelle.ts`. Gezählt werden komplett gewertete Spieltage (D1 und D2 gebucht), nicht Kalendertage.

## Ablauf

1. **Baubeginn** (Seite „Gebäude“, Ausbau bestätigen): Kosten aus dem Investitionstopf (Vorstands-Freigabe wie bisher, Kasse, Phasen-Fenster). Die Stufe im Bestand bleibt die alte; `seasonState.gebaeudeBauten[team][gebäude]` hält Zielstufe, Bauzeit und die Fertig-Marke. Ledger-Ereignis `facility_build_started` mit den Kosten (Stufe unverändert, daher keine Postfach-Karte).
2. **Laufender Bau**: alte Stufe wirkt weiter (Training, Erholung, Einnahmen, Unterhalt, Zustand). Wartung ist erlaubt, Rückbau und ein weiterer Ausbau am selben Gebäude nicht (`facility_bau_laeuft`). Andere Gebäude bauen parallel.
3. **Fertigstellung** beim Buchen des Spieltags, an dem die Zeit abläuft (`schliesseBauzeitAb`, in `legacy-matchday-result-apply-service`, nach der Transfer-Bilanz). Die neue Stufe gilt ab dem nächsten Spieltag; Zustand 100 %; Ereignis `facility_build_completed` erzeugt die Postfach-Meldung „… fertiggestellt“.
4. **Saisonwechsel**: der Bau läuft weiter. Der Takt ist `bauPosition` = Saison × 20 + gewertete Spieltage der Saison; ein Bau merkt sich nur die Marke `fertigPos`. Doppeltes Buchen eines Spieltags zählt nicht doppelt.

## Stempel und Rückweg

`seasonState.bauzeitRegel` (Kern `regel-stempel-kern`, Abfrage `bauzeitWirktFuer`). Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten gewerteten Spieltag, Gebäude vor dem Stempel waren sofort fertig. `OLY_BAUZEIT=aus`: neue Ausbauten wieder sofort, laufende Bauten beim nächsten Buchen fertig. `aus-sofort`: Notbremse, gleiches Verhalten ohne Wartefrist auf den Stempel. Nur Server (compose + `.env.example`).

Wertung: Gebäude fließen über Training-XP und Erholung mittelbar in die Form, aber nicht in die Spieltagswertung selbst. Weil die Stufe erst bei Fertigstellung steigt, wirken Trainings- und Erholungsbonus der neuen Stufe später als bisher. Das ist gewollt und gilt nur für neue Ausbauten ab dem Stempel; der Fingerabdruck der Wertung ändert sich nicht (siehe Prüfung im PR-Text).

## KI

- Je Gebäude nur ein Bau (Recovery-Lauf beim Spieltagsabschluss und Preseason-Plan).
- Mitten in der Saison baut die KI nur, wenn der Bau VOR dem letzten Spieltag fertig wird (`bauzeitPasstInSaison`); in der Preseason und zwischen den Saisons immer. Die Reha-Regel R4 (`entscheideKiReha`) kennt `bauLaeuft` und `bauzeitPasstInSaison`; „kurz vor Saisonende sinnlos bauen“ entfällt.

## Mehrspieler und Delegation

Der Bau liegt je Team im Spielstand; geschrieben wird nur über `/api/facilities/upgrade` hinter `authorizeServerRoomWrite` (unverändert). Delegiertes „Gebäude“ lässt die KI nach denselben Regeln bauen.

## Offen / Fragen an Chris

1. **Arena-Ausbauten** (Steh, Sitz, Loge) ohne Bauzeit, wie beauftragt. Gleiche Tabelle oder eigene?
2. **Bau nur im Management-Fenster:** Menschen bauen nur zwischen den Saisons und bis zum ersten Spieltag-Ergebnis. Zusammen mit „ein Bau je Gebäude“ heißt das: ein Gebäude steigt für den Menschen um höchstens EINE Stufe je Fenster (bisher gingen mehrere Stufen auf einmal). Soll das Fenster für Gebäude mit Bauzeit auch zwischen den Spieltagen offen sein (die KI-Reha baut ohnehin zwischen den Spieltagen)?
3. Abbrechen eines Baus gibt es nicht (kein Geld zurück).
