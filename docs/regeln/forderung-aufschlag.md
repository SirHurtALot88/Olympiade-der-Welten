# Forderungs-Aufschläge (Scheiben V4 und L2, 19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 6 und 18 (Zeilen 14 und 14a), Herleitung `/mnt/project-files/transferwelt/gehalt-fm-vergleich.md` (L2). Baut auf der Gehaltskurve L1 (`docs/regeln/gehaltskurve.md`, PR #2567) auf und liegt wie sie **außerhalb der Klammer 0,5 bis 1,45** der Forderung.

## Zwei Unterstempel unter `verhandlungRegel`

| Scheibe | Stempel | Schalter (Server) | Standard |
|---|---|---|---|
| V4 Ego, Potenzial, Interessenten | `seasonState.forderungAufschlag` | `OLY_FORDERUNG_AUFSCHLAG` (`neu`/`an`, Rückweg `alt`/`aus`) | alt |
| L2 Leistung bei Verlängerung | `seasonState.verlaengerungLeistung` | `OLY_VERLAENGERUNG_LEISTUNG` (`neu`/`an`, Rückweg `alt`/`aus`) | alt |

Beide wirken **nur**, wenn der Oberschalter `OLY_VERHANDLUNG=neu` gilt (`forderungAufschlagAktivFuer`, `verlaengerungLeistungAktivFuer`, beide fragen `verhandlungNeuFuer`); `OLY_VERHANDLUNG=alt-sofort` schaltet beide sofort ab. Einzeln abschaltbar. Neues Spiel: ab Saison 1; laufender Spielstand: ab dem nächsten gewerteten Spieltag; gebuchte Spieltage behalten ihre Regel. Bestehende Verträge ändern sich nie, es geht nur um die Forderung bei Kauf und Verlängerung.

## Die Regel

Eine Rechenstelle: `lib/contracts/forderung-aufschlag.ts` (rein: `wendeForderungAufschlagAn`; Anschluss: `forderungAufschlagEingabeFuer(gameState, player, { teamId, verlaengerungLeistungsFaktor })`, `null` solange alt).

- **Ego**: Mittel aus Ehrgeiz und Rampenlicht (Persönlichkeitswerte 1 bis 100); bis 60 nichts, ab 80 die vollen **+15 %**, dazwischen gerade.
- **Talent (Potenzial)**: Abstand zwischen verdecktem Potenzial und heutiger Stärke (CA); bis 20 Punkte nichts, ab 40 die vollen **+15 %**. Der Mensch sieht **nur das Wort „hoch“** und den Satz „Hohe Forderung, vermutlich Talent“, nie die Zahl (weder Prozent noch im Aufschlüsselungs-Eintrag `demandBreakdown`). Vereinfachung: „er weiß es“ ist immer wahr.
- **Interessenten**: je weiterer Interessent **+5 %**, bis **+15 %**. Interessent = anderes Team (nicht das verhandelnde), dessen **Chefscout- oder KI-Auftrag** (nicht pausiert, aktuelle Saison, nicht „mensch“) den Spieler unter den Funden hat; je Team einmal (`interessentenAnzahlFuer`). Echte offene Angebote kommen mit V1 dazu.
- **Deckel**: ohne echtes Gegenangebot zusammen höchstens **+40 %** (Summe der drei Einzelgrenzen wäre 45 %).
- **Echtes Gegenangebot** (Eingabe `gegenangebot: { gehalt, ausland }`, bis V1/V7 gibt es keines, also immer `null`): der Deckel fällt, die Forderung steigt bis zur ungedeckelten Summe (die Einzelgrenzen bleiben, also höchstens **+45 %**), aber **nie über das Gehalt dieses Angebots**; ein niedriges Gegenangebot senkt nie unter die Forderung mit Deckel. **Ausland** (Platzhalter der Schatten-Grenze, Schatten-Ligen gibt es noch nicht): das Angebot zählt höchstens das **2,0-Fache** seiner Forderung (`FORDERUNG_AUFSCHLAG.SCHATTEN_GRENZE`). Auslegung der Konzeptzeile „bis zu dem Gehalt, das ihm dort geboten wird“: Das Gegenangebot ist die Obergrenze, es hebt den Deckel nur bis zur Summe der Einzelgrenzen. Wenn Chris will, dass ein Gegenangebot die Forderung auch über +45 % trägt, ist das eine Zeile in `wendeForderungAufschlagAn`.
- **L2 Leistung** (nur Verlängerung): `(Leistungsfaktor − 1) × 0,25` mit dem Leistungsfaktor des Marktwert-Brackets (`bracketLeistungsFaktor`, 0,65 bis 1,65), begrenzt **−5 % bis +10 %**; eigener Faktor nach V4, unabhängig vom 40-%-Deckel, ersetzt die 5 % Nachverhandlung nicht.

## Wo sie wirken und wo man sie sieht

- Vorschau der Verhandlung `buildContractNegotiationPreview` (Eingabe `forderungAufschlag`, Ausgabe `forderungAufschlaege`): Kauf (`transfermarkt-local-service`, Vorschau-Cache-Schlüssel trägt die Aufschläge; Draft-Festkonditionen ausgenommen) und Verlängerung (`contract-renewal-service`, Mensch und KI über dieselbe Vorschau).
- Anzeige: Verhandlungstisch, Spalte „Forderung“, je Aufschlag eine Zeile mit Grund im Hover (`data-testid="tisch-aufschlag-<ego|potenzial|interessenten|leistung>"`), Zeile „Aufschläge begrenzt – max. +40 %“ und „Gegenangebot“, wenn sie greifen. Keine Summe, damit das Talent nicht rückrechenbar ist.
- Tests: `tests/forderung-aufschlag.test.ts` (Rechnung, Deckel, Gegenangebot, Ausland, Interessenten, Vorschau), `tests/forderung-aufschlag-stempel.test.ts` (beide Stempel, Oberschalter, Rückweg).

## Tabelle am Abbild (19.12., nur Rechnung, kein Messlauf)

`npx tsx scripts/forderung-aufschlag-tabelle.ts --abbild /tmp/abbild.sqlite` (Kopie von `live-save`, 2.984 Spieler, 32 Teams mit Scout-Aufträgen):

| Stufe nach Marktwert | Ø Ego | Ø Talent | Ø Interess. | Ø Summe | Ego > 0 | Talent > 0 | Deckel greift |
|---|---|---|---|---|---|---|---|
| unterste 25 % | 1,1 % | 3,9 % | 0,0 % | 5,0 % | 20 % | 49 % | 0 % |
| 25–75 % | 2,4 % | 1,6 % | 0,1 % | 4,1 % | 38 % | 38 % | 0 % |
| 75–90 % | 3,2 % | 0,0 % | 0,1 % | 3,3 % | 47 % | 4 % | 0 % |
| 90–98 % | 4,1 % | 0,0 % | 0,0 % | 4,1 % | 61 % | 0 % | 0 % |
| oberste 2 % | 5,1 % | 0,0 % | 0,0 % | 5,1 % | 72 % | 0 % | 0 % |
| alle | 2,4 % | 1,8 % | 0,1 % | 4,2 % | 37 % | 32 % | 0 % |

Summe V4: Median 2,3 %, 90. Perzentil 12,3 %, 99. Perzentil 19,5 %, Maximum 30,0 %. Interessenten: 98,6 % der Spieler haben keinen, 1,1 % einen. Würde jeder Vertrag neu verhandelt, stiege die Gehaltssumme um etwa **4,2 %** (L1 normiert auf null, V4 und L2 tun das nicht, sie sind bewusst Aufschläge).

Die Schwellen (Ego ab 60, Talent ab 20 Punkten Abstand) sind an dieser Verteilung eingestellt: Median Ehrgeiz/Rampenlicht 57, Median Potenzial-Abstand 14,5, 90. Perzentil 29,5.

## Offen

- **KI-Käufe** (Schnellpfad und Empfehlung in `transfermarkt-local-service`, die vier KI-Planer) lesen die V4-Aufschläge noch nicht; nur Mensch-Käufe und alle Verlängerungen (Mensch und KI) tragen sie. Vor dem Einschalten braucht es diese Anbindung, sonst zahlt die KI beim Kauf weniger als der Mensch.
- Interessenten sind heute fast nie vorhanden (1,4 % der Spieler); mit V1 (offene Angebote) und mehr Funden je Auftrag wird der Effekt größer.
- Das Potenzial ist im API-Paket der Vorschau über `baseExpectedSalary` und `demandMultiplier` rückrechenbar; die Oberfläche zeigt nur das Wort.
- Einschalten (`OLY_VERHANDLUNG=neu` plus die Unterschalter) braucht Chris' Ja und die Wirkung auf Apron und Sponsor-Topf (Aufschläge erhöhen die Gehaltssumme).
