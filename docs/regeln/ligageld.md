# Ligageld und Luxusabgabe-Linien 1,15/1,35 (Stempel `ligageld`, Chris 20.12.)

**Anlass:** Gehaltskonzept Schritt 1 und 1b (Papier `/mnt/project-files/transferwelt/gehalt-ligageld-fable-20-12.md`, Abschnitt 15.4/15.6/15.9, Speicher `gehalt-ligageld-konzept.md`). Das Geld einer Liga hängt an Weltwirtschaft und Kontinent, nicht an den Gehältern; die Gehälter stellen sich darauf ein (spätere Schritte). Chris 20.12. 22:04: „ich will das mal ingame testen“, deshalb **nur neue Spiele**.

## Regel

- Stempel `seasonState.ligageld` (`lib/resolve/ligageld.ts`, Abfrage nur `ligageldFuer(gameState, matchdayId?)`, Rückweg `OLY_LIGAGELD=alt`, Notbremse `alt-sofort`). **Nur der Weg „neues Spiel“ stempelt `neu`** (Marke `ursprung: "neu"` wandert in jede Saison); Laden, Saisonwechsel und Spieltag führen den Wert fort und schalten nie von `alt` auf `neu`. Ein laufender Spielstand bleibt für immer `alt` (mit heutigen Kadern und Startbudgets schrumpft Liga 2 unter dem neuen Geld auf ~10,7 Spieler, Konzept 15.9).
- **Ligageld** (`lib/sponsors/ligageld-modell.ts`, rein; Lesen aus dem Spielstand `ligageld-spielstand.ts`): Sockel 50 % gleich für alle Klubs der Liga, Preisgeld 50 % am **Saisonende** nach dem in dieser Saison und Liga erreichten Platz, linear gewichtet, **Platz 1 = 3 × Platz 20**. Liga 2 = 50 % von Liga 1. Höhe = Ligamitte × Weltfaktor (`einnahmenFaktorFuer`) × Geldkraft (unsere Liga 1, Ausland `GELDKRAFT[kontinent]`). Kein Fallschirm, keine Aufsteiger-Hilfe; ein Absteiger bekommt im Abstiegsjahr noch den vollen Liga-1-Sockel (Sockel hängt an der Liga, in der gespielt wird). Keine harten Deckel.
- **Eichung:** Ligageld = **zwei Drittel** des alten Sponsor-Topfs (`LIGAGELD.summeJeKlub = 36` C je Klub bei Faktor 1, Abbild 20.12.: Topf ~54 C je Klub). Der Rest bleibt als „eigene Sponsoren“ (Verträge, Farb-Partner, Ziel) über `sponsorFaktor × 1/3`. Summe Geld im Spiel bleibt wie heute (20/20: Liga 1 Mitte 48, Liga 2 Mitte 24 bei Faktor 1). Das Konzept-Modell rechnete 84/42 in einem anderen Modelluniversum; 1:1 reproduzierbar ist nur das Verhältnis 2:1.
- **Buchung:** Sockel je Spieltag zu 1/N in `topfGrundJahr`; Preisgeld am Saisonende als **eigene Zeile `ligageld`** der Sponsor-Abrechnung (`ligageldPreisgeldZeile`, Log `ligageld:<Saison>:preisgeld`). Es ist TV-Geld und steht **jedem Klub der Liga zu, auch ohne Sponsorvertrag** (Chris/Koordinator 20.12.); Rang-Abschläge und Schlussausgleich berühren es nicht. Planung (Vorstand, Kredit, KI): Sockel + Preisgeld beim Erwartungsrang, **Aufsteiger planen mit Ligamitte** (Konzept 15.7).
- **Ausland (Schattenwelt):** Marke `welt.ligageld`, gleiche Rechnung je Kontinent mit n1/n2 und Geldkraft; Plätze aus der Auslands-Tabelle der Saison, sonst Ligamitte.
- **Luxusabgabe (1b):** Linien Median × **1,15 / 1,35** (`apronLinienFaktoren`, Konstanten `APRON_LINE_*_MEDIAN_FACTOR_LIGAGELD`), nur mit `ligageld` neu. Mit-geeicht: Schutzgrenze 0,25 × Referenzgehalt 75,5 statt 64,9 (`sponsorV3ReferenzGehalt`), Bagatellgrenze Abbau 3,1 % des Medians statt fest 2 C (`APRON_ABBAU_BAGATELLANTEIL_LIGAGELD`).

## Noch offen (nächste Schritte)

Schritt 2 Geldkraft 1,7/1,35/1/0,9/0,75; 3 Namen und Anzeige; 4 Lohnklassen (gebaut, `docs/regeln/lohn-klassen.md`); 7 Startbudget je Liga (L1 ≈ 320, L2 ≈ 170); Verkaufsdruck 12 C und KI-Sparziel mit-eichen (Schritt 6). Anzeige des Sponsor-Faktors zeigt den auf ein Drittel skalierten Wert.

## Prüfen

`tests/ligageld-stempel.test.ts`, `tests/ligageld-modell.test.ts`, `tests/ligageld-preisgeld-ohne-vertrag.test.ts`, `tests/apron-regel-stempel.test.ts`, `tests/apron-scharf-stempel.test.ts`; Messung am Spiel erst nach Chris' Ja (`scripts/wirtschafts-benchmark/lauf.ts`).
