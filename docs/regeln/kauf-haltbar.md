# Kauf haltbar (Stempel `kaufHaltbar`, 21.12.)

**Chris, 21.12. (sinngemäß):** Wenn Teams aus Liga 2 sich auf dem freien Markt verstärken, ist das legitim. Aber man muss die Spieler auch halten können: wer langfristig über dem Budget liegt, muss später abgeben, und das Team zerfällt. Der GM muss darauf achten. Warum nicht 13 Spieler holen, wenn man das Budget hat, statt in teurere Leute zu investieren, die man sich eigentlich nicht leisten kann?

## Befund (Messlauf PR #2882, `/mnt/project-files/messweg-saisonlauf/`)
Liga 2 lag nach dem Draft bei 95 % Gehalt zu festen Einnahmen, nach dem Fenster zur Saisonmitte bei 149 %. Die Teams gaben billige Spieler ab (Gehalt um 1,9) und kauften teure vom freien Markt (um 8,3), bezahlt über den Polster-Bonus der dynamischen Quote (`vorstand-gehalt-basis.md`), gedeckelt erst beim Doppelten der Grundquote. 12 von 20 Teams blieben bei 11 Spielern.

## Warum Kader mit 10 bis 11 statt 14 herauskommen (Zahlen aus `/mnt/project-files/messweg-saisonlauf/`, Liga 2)
- **Es ist nicht das Geld.** Kasse Ø 117 (Minimum 38) nach dem Draft, Ø 154 (Minimum 54) nach dem Fenster; feste Einnahmen nur 32 bis 35. Das Polster ist da.
- **Es ist der Gehaltsrahmen je Platz.** Feste Einnahmen 35 bei Kader 14 ergeben 2,5 C je Platz (mit Sperre 2,75). Nach dem Draft hatte Liga 2 Ø 2,57 C je Spieler (95 %, Kader 12,1, 12 von 20 Teams unter 12). Nach dem Fenster Ø 4,34 C (149 %, Kader 11,9). Die Kader sind also nicht geschrumpft, sondern teurer geworden: billige Spieler raus, teure rein.
- **Der Kaderplan rechnet mit dem falschen Preis für die letzten Plätze.** `kaderplanRahmen` reserviert die offenen Plätze zum Marktmedian-Platzpreis (freie Spieler ab Marktwert 12: Gehalt 5 bis 6 C), den Fueller (Gehalt unter 3 C) nur als Rückfall (Fueller-Sperre „immer“). Ein Klub mit 2,5 C je Platz kann diese Reserve nie tragen. Folge: der GM senkt das Ziel um bis zu 2 (Hebel b, „weniger, dafür stärker“), der Plan kauft teure Spieler zuerst, und am Ende steht „Rahmen erschöpft“ (45 von 46 Protokollen).
- **Startgeld ist nicht die Stellschraube.** Weniger Startkasse in Liga 2 verkleinert das Polster, damit den Polster-Bonus der Gehaltsquote und den Rahmen, also eher weniger Spieler. Die Stellschrauben sind das Lohnniveau der Liga 2 (`lohnGebiet`, Lohn-Boden) und die festen Einnahmen (Ligageld).

## Regel (Mensch und KI gleich)
1. **Kein harter Deckel.** Gehalt über den festen Einnahmen bleibt möglich (Polster-Bonus der Quote aus #2831/#2833 unverändert). Erster Entwurf dieses PR mit hartem 110-%-Deckel wurde auf Chris' Einwand zurückgenommen: ein Team mit Polster muss angreifen können, sonst horten die reichen Teams.
2. **Haltbarkeit über die Laufzeit:** Der Teil des Gehalts über den festen Einnahmen muss ab dem zweiten Vertragsjahr aus dem Polster gedeckt sein, es zählt zur Ablöse gegen denselben Topf (`gehaltPolsterBedarf` in `vorstand-budgetfreigabe.ts`, geprüft in `pruefeKaufGegenRahmen`; Kaufweg übergibt `laufzeit`). Das erste Jahr deckt der Polster-Bonus. Der Pflichtkader bleibt ungesperrt. Gleiche Rechnung im Planer (`economy.haltbarKauf`, Laufzeit 3 als Schätzung).
3. **Handgeld im Paket:** geschätztes Handgeld (`OrganicPlayerView.handgeld`, nicht im Startdraft) zählt zur Ablöse gegen Kasse, Topf und im Kosten-Nutzen.
4. **Zuerst auffüllen (Top-Priorität des Kaderplaners):** mit `economy.fuellenZuerst` reserviert `kaderplanRahmen` alle tragbaren Plätze bis Opt zum Preis und Gehalt der billigsten Spieler, die Fueller-Sperre entfällt. Billige und teure Kandidaten konkurrieren über den Kosten-Nutzen; ein teurer kommt nur durch, wenn danach alle offenen Plätze billig besetzbar bleiben. Das Ziel wird nicht mehr gesenkt, solange die billigsten Plätze tragbar sind. Unit-Test: gleicher Rahmen, Gehaltszuwachs 6,0 statt 13,0 bei Kader 14.
5. **Kein Upgrade unter Opt:** `planOrganicSellsForTeam` führt keinen Upgrade-Tausch (`upgrade_churn`) und keine Umbau-Pläne aus, solange der Kader unter `optTarget` liegt.

## Stempel
`seasonState.kaufHaltbar`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lohnGebiet`), Rückweg `OLY_KAUF_HALTBAR=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `kaufHaltbarAktivFuer(gameState)` (`lib/resolve/kauf-haltbar.ts`). Tests: `tests/kauf-haltbar-stempel.test.ts`, `-vorstand.test.ts`, `-planer.test.ts`.

## Nicht gemessen
Kein Saisonlauf (Chris' Ja nötig). Erwartung: Liga-2-Kader füllen näher an das Ziel auf, mit niedrigerem Gehalt je Spieler; das Gehalt zu festen Einnahmen sinkt, bleibt aber nicht hart gedeckelt. Offen: Bleibt der Rahmen je Platz (2,5 C) unter dem, was die günstigsten Freien am Markt fordern (unter 4 C nur 29 bis 113 Spieler), füllt auch der neue Planer nicht bis 14. Dann ist das Lohnniveau der Liga 2 oder das Ligageld die Schraube, nicht das Startgeld.
