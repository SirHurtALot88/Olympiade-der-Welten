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
- **Echtes Gegenangebot** (Eingabe `gegenangebot: { gehalt, ausland }`, bis V1/V7 gibt es keines, also immer `null`; PM-Korrektur 19.12.): der Deckel fällt, er **fordert das Gehalt dieses Angebots**, ohne Deckel und ohne die Einzelgrenzen, nie weniger als die Forderung mit Deckel (ein niedriges Gegenangebot senkt nichts). **Ausland** (Platzhalter der Schatten-Grenze, Schatten-Ligen gibt es noch nicht): das Angebot zählt höchstens das **2,0-Fache** seiner Forderung (`FORDERUNG_AUFSCHLAG.SCHATTEN_GRENZE`).
- **L2 Leistung** (nur Verlängerung): `(Leistungsfaktor − 1) × 0,25` mit dem Leistungsfaktor des Marktwert-Brackets (`bracketLeistungsFaktor`, 0,65 bis 1,65), begrenzt **−5 % bis +10 %**; eigener Faktor nach V4, unabhängig vom 40-%-Deckel, ersetzt die 5 % Nachverhandlung nicht.

## Wo sie wirken und wo man sie sieht

- KI-Planer: siehe unten (Offen). Vorschau der Verhandlung `buildContractNegotiationPreview` (Eingabe `forderungAufschlag`, Ausgabe `forderungAufschlaege`): Kauf (`transfermarkt-local-service`, Vorschau-Cache-Schlüssel trägt die Aufschläge; Draft-Festkonditionen ausgenommen) und Verlängerung (`contract-renewal-service`, Mensch und KI über dieselbe Vorschau).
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

- **KI-Käufe**: die vier KI-Planer (`ai-market-plan-apply-service`, `ai-transfermarkt-preview-service`, `chunked-redraft-topup-service` ×2) tragen V4 über `kaufForderungsFaktorFuer` (Gehaltskurve × V4, dieselbe Rechenstelle). **Noch nicht**: die beiden `baseSalary`-Stellen in `transfermarkt-local-service` (Schnellpfad/Draft, dort sind Draft-Festkonditionen nicht zu trennen) und L2 beim Kauf (gibt es nur bei Verlängerung).
- Interessenten sind heute fast nie vorhanden (1,4 % der Spieler); mit V1 (offene Angebote) und mehr Funden je Auftrag wird der Effekt größer.
- Das Potenzial ist im API-Paket der Vorschau über `baseExpectedSalary` und `demandMultiplier` rückrechenbar; die Oberfläche zeigt nur das Wort.
- Einschalten (`OLY_VERHANDLUNG=neu` plus die Unterschalter) braucht Chris' Ja und die Wirkung auf Apron und Sponsor-Topf (Aufschläge erhöhen die Gehaltssumme).

## Persönliche Forderung und Vertrags-Charakter (28.12., Vertragspoker Schritt 1)

Chris 28.12. wörtlich: „muss nicht unbedingt im laufenden Spiel ankommen. Ich mache ja eh ein neues.“

- **Stempel** `leistungsGehaltRegel` (`OLY_LEISTUNGS_GEHALT`, Rückweg `alt`, Notbremse `alt-sofort`), **nur neu angelegte Spiele**. Unabhängig vom Oberschalter `OLY_VERHANDLUNG`.
- Chris 28.12. 14:25 wörtlich: „und warum sollte es übheruapt paushcale aufschläge oder abschläge geben in der situation? hängt das nicht sehr stark vom spieler ab und der position in der er sich befindet sowohl im team als auch sportlich etc?“ Die erste Fassung (+30 % für die Besten nach Rang, Abschlag für alle anderen) ist damit entfallen.
- **Persönliche Forderung** (`lib/contracts/leistungs-gehalt.ts`): Marktpreis als Basis, darauf nur die eigene Lage, höchstens ±30 %. Die ersten drei messen gegen Spieler derselben Preisklasse (Zehntel nach Marktwert), der Mittlere liegt bei null:
  - Leistung: Saisonpunkte (−15 bis +15 %).
  - Bedeutung: Abstand zum Ersatz in seinen stärksten Disziplinen (−15 bis +15 %); zählt nach einem Klubwechsel nicht mehr.
  - Alternativen: überdurchschnittlich viele zahlungsfähige Klubs mit Bedarf (bis +5 %), keiner (−6 %).
  - Kaum gespielt: −5 % (nur unsere Ligen). Vertrag läuft mit der Saison aus: +5 %.
- **Nicht doppelt:** Ego, Talent, Interessenten, Moral, Charakter und Teamfit stecken schon in der Verhandlung; Alter und Potenzial über die Laufzeit rechnet `alterLaufzeitRegel`.
- **Aufstrebende Talente** (klares Potenzial, bis 27) bekommen nie weniger als den Marktpreis.
- **Ausgleich:** eine Korrektur für alle gleich, höchstens ±2 %. Spieler ohne Bucheintrag: Faktor 1.
- **Mit Alter und Laufzeit zusammen** höchstens +30 % über dem Marktpreis (`deckleAlterPreis`); der Abschlag bei langer Laufzeit bleibt voll.
- **Fest je Saison:** gerechnet nur im Saisonabschluss (`aktualisiereLeistungsGehalt`), vor den neuen Auslandsverträgen. In Saison 1 gibt es noch nichts.
- **Summe unserer Klubs (29.12., Stempel `lageAusgleich`, `OLY_LAGE_AUSGLEICH`, Rückweg `alt`, Notbremse `alt-sofort`):** Chris 29.12. wörtlich: „Aber wieso sind die normalen Verhandlungen so viel teurer als der Startdraft?“ Die Lage hob die Forderungen unserer 40 Klubs nach Saison 1 um rund 8 %. Unsere Kader bekommen deshalb einen eigenen Ausgleich (`ausgleichUnsere`, mit dem Zuschlag am Vertragsende), der ihre Summe neutral hält. Ausland und Vertragslose behalten den Welt-Ausgleich. Gilt ab dem nächsten Saisonende nach dem Stempeln, **nur neue Spiele** (29.12.). Die +30-%-Grenze aus Lage und Alter und die Star-Erkennung messen ohne diese Senkung (`leistungsGehaltFaktorOhneUnsereFuer`), sonst hebt die Grenze den Altersaufschlag um denselben Betrag an und lange Verträge werden nicht billiger.
- **Eine Rechenstelle:** `gehaltskurveFaktorFuer` (Mensch, KI, Ausland). Gespeichert: `seasonState.leistungsGehalt`, je Saison ersetzt. Die 2 bis 3 stärksten Gründe stehen als Satz im Verhandlungsfenster (`lageSatz`).
- **L2** (Leistung bei Verlängerung) entfällt, solange die Regel gilt.

- **Vertrags-Charakter** (`lib/persoenlichkeit/vertrags-charakter.ts`): aus den Persönlichkeitswerten, nichts gespeichert. LOY ≥ 66 Treue Seele, LOY ≤ 36 Söldner, EHR ≥ 72 Titeljäger, LOY ≤ 56 mit Flexible/Fearless/Gambler/Renegade/Resourceful Weltenbummler, sonst Profi (ohne Etikett). Kopf der Spielerakte, fremde Spieler erst nach dem Scouting. Noch ohne Wirkung auf Entscheidungen (Schritt 4).
- Beispiele und Summen an einem Saisonende-Stand: `npx tsx scripts/leistungs-gehalt-tabelle.ts --abbild <kopie.sqlite>`; Tests `tests/leistungs-gehalt.test.ts`.

## Alter und Laufzeit im Preis (28.12., Stempel `alterLaufzeitRegel`)

- **Nur neu angelegte Spiele**, `OLY_ALTER_LAUFZEIT=alt` / `alt-sofort`. Rechnung `lib/contracts/alter-laufzeit.ts`.
- Der Preis je Laufzeit ist der Schnitt der Vertragsjahre nach demselben Altersverlauf wie die Entwicklung; Junge mit Luft nach oben kosten auf lange Sicht mehr. Verbleibende Karrierejahre werden nie genannt.
- Wer nachlässt: KI bietet höchstens 2 Saisons.
- Ein Star, der unter seiner Forderung bleibt, bindet sich nur 1 bis 2 Saisons; 3 bis 5 sind ausgegraut.
- Vorzeitig verlängern: wer im Abstieg ist, darf für eine lange Laufzeit unter sein heutiges Gehalt (`fruehGehaltsBodenFuer`), alle anderen nicht.
- Startdraft: KI-Gehälter werden im Nachlauf nie teurer als beim Pick.
- Tests `tests/alter-laufzeit.test.ts`, Tabelle `scripts/alter-laufzeit-tabelle.ts`.
