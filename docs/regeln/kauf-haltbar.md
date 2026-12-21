# Kauf haltbar (Stempel `kaufHaltbar`, 21.12.)

**Chris, 21.12. (sinngemäß):** Wenn Teams aus Liga 2 sich auf dem freien Markt verstärken, ist das legitim. Aber man muss die Spieler auch halten können: wer langfristig über dem Budget liegt, muss später abgeben, und das Team zerfällt. Der GM muss darauf achten. Warum nicht 13 Spieler holen, wenn man das Budget hat, statt in teurere Leute zu investieren, die man sich eigentlich nicht leisten kann?

## Befund (Messlauf PR #2882, `/mnt/project-files/messweg-saisonlauf/`)
Liga 2 lag nach dem Draft bei 95 % Gehalt zu festen Einnahmen, nach dem Fenster zur Saisonmitte bei 149 %. Die Teams gaben billige Spieler ab (Gehalt um 1,9) und kauften teure vom freien Markt (um 8,3), bezahlt über den Polster-Bonus der dynamischen Quote (`vorstand-gehalt-basis.md`), gedeckelt erst beim Doppelten der Grundquote. 12 von 20 Teams blieben bei 11 Spielern.

## Regel (Mensch und KI gleich, ein Kern)
1. **Das Polster trägt nur Ablöse und Handgeld, nie Gehalt.** Mit Stempel steigt die Gehaltsquote nie über die harte Sperre (110 % der festen Einnahmen, `GEHALT_HARTE_SPERRE`); der Polster-Bonus der Quote zählt für das Gehalt nicht mehr. Die **Gehaltsreserve** (`gehalt.gehaltReserve`) entfällt, der Transfertopf rechnet mit dem ganzen Polster. Käufe, Auffüllen, Vormerken und Verlängern lesen weiter dasselbe `kaufRahmen`, also gilt die Sperre überall gleich. Kern: `berechneVorstandBudgetStand` in `lib/finance/vorstand-budgetfreigabe.ts` (`haltbar`).
2. **Das neue Gehalt muss über die Laufzeit unter der Sperre bleiben.** Geprüft wird gegen die Gehaltssumme aller laufenden Verträge plus das neue Gehalt (strenger als nötig: auslaufende Verträge geben später Platz frei, das wird nicht angerechnet). Die festen Einnahmen der nächsten Saison werden nicht vorhergesagt.
3. **Paket im Planer:** das geschätzte Handgeld (`OrganicPlayerView.handgeld`, gesetzt in `buildOrganicDraftFrame`, Laufzeit 3 als Schätzung, nicht im Startdraft) zählt zur Ablöse: gegen Kasse, Topf (`grenzeFuer().fee`) und im Kosten-Nutzen. Die Kasse sinkt um beides.
4. **Zuerst auffüllen, dann Upgrades:** `planOrganicSellsForTeam` führt keinen Upgrade-Tausch (`upgrade_churn`) und keine Umbau-Pläne (inkl. Qualitätstausch mit Kredit) aus, solange der Kader unter dem Optimum (`optTarget`) liegt. Der Kaderplan selbst reserviert die Plätze bis Opt schon (`kaderplanRahmen`); mit der Gehaltsgrenze bei 110 % ist diese Reserve jetzt bindend.

## Stempel
`seasonState.kaufHaltbar`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lohnGebiet`), Rückweg `OLY_KAUF_HALTBAR=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `kaufHaltbarAktivFuer(gameState)` (`lib/resolve/kauf-haltbar.ts`). Tests: `tests/kauf-haltbar-stempel.test.ts`, `-vorstand.test.ts`, `-planer.test.ts`.

## Nicht gemessen
Kein Saisonlauf (Chris' Ja nötig). Erwartung: Liga-2-Gehalt zu festen Einnahmen bleibt bei höchstens 110 %; die Käufe verlagern sich auf Ablöse (Polster) und billigere Gehälter. Offen: ob die Kader in Liga 2 trotzdem klein bleiben, weil das Marktgehalt der günstigsten Freien (Lohn-Boden, `lohn-klassen.md`) höher liegt als der Rahmen trägt; das ist ein Lohn-Thema, kein Kauf-Thema.
