# Attribut-Skala: echte Attribute, gestreckte Stärke-Anzeige (Chris, 22.12.)

**Standard für neue Spiele: die Attribute bleiben, wie sie in der Datenbank stehen** (bester Schnitt 75, Tyrael 72,2, Schwächster 14,3). Chris, 22.12., Entscheidungskarte „Attribute echt lassen“ (Frage: „Sollen die 12 Attribute im neuen Spiel ihre echten Werte behalten, und nur die angezeigte Stärke wird auf 1 bis 100 gestreckt?“), dazu: „nicht den ‚gestreckten‘ schnitt nehmen sondern den realen schnitt der 12 attribute!“. Gestreckt wird nur die angezeigte „Stärke“ im Spielerprofil (`seasonState.staerkeAnker`, Bester 98, Tyrael etwa 95; `docs/regeln/wertung-spieler.md`). Der Stempel steht dann auf `alt`, alle Rechenstellen unten rechnen mit Faktor 1.

## Streckung der Attribute (Chris, 21.12., seit 22.12. nur noch mit Schalter)

Chris, 21.12. 16:58: „ja streckung so dass die gesamtstärke eines spielers auch 1 oder 100 erreichen kann“. Vorgeschichte: Bericht `/mnt/project-files/gehalt-analyse/talente-21-12.md`, Auftrag `/mnt/project-files/attribut-skala/streckung-auftrag-21-12.md`. **Nur neue Spiele**, Stempel `seasonState.attributSkala` (`ursprung: "gestreckt"`), einschalten mit `OLY_ATTRIBUT_SKALA=gestreckt` (leer oder `alt` = echte Attribute). Schon gestreckt angelegte Spiele bleiben gestreckt.

## Was gestreckt wird
- Der **Schnitt der zwölf Attribute** (Welt roh: Schwächster 14,3, p1 32, p10 40, Mitte 50,5, p90 60, p99 67, Bester 75) wird rangtreu stückweise linear auf **4 / 20 / 34 / 43 / 51 / 59 / 68 / 82 / 96** gezogen (Knoten Schwächster, p1, p10, p25, Mitte, p75, p90, p99, Bester; `ATTRIBUT_SKALA_ZIELE`). Jenseits der Ränder geht die Gerade weiter, kein Deckel.
- **Profil:** Abstände der Attribute zum eigenen Schnitt mal Glättung g = 0,85 (ab 25 Punkten Abstand von 50 kleiner, mindestens 0,3), dann eine Verschiebung je Spieler (Bisektion), damit der Schnitt nach dem Klemmen auf 1 bis 99 das Ziel trifft (Abweichung ≤ 0,01). Mit g = 1 wären die Zacken größer, 4 bis 5 % der Werte am Rand.
- **Obergrenzen** (`hiddenAttributeCeiling`) laufen durch dieselbe Abbildung ihres Schnitts, nie unter dem Wert. Die Eignung je Disziplin wird danach neu gerechnet (Rang in der Liga).
- Mathematik `lib/alter/attribut-streckung.ts`, Bau `lib/alter/attribut-skala-neues-spiel.ts` (`streckeNeuesSpiel`, ganz innen in `mitNeuStempeln` des Neuen Spiels), Stempel und Hilfen `lib/resolve/attribut-skala.ts`. Probe am Abbild: `npx tsx scripts/modell-attribut-skala-21-12.ts --abbild /tmp/abbild.sqlite`.

## Anker (`seasonState.attributSkalaAnker`, einmal beim Anlegen, bleibt)
`mittelAlt`/`mittelNeu` (neun Knoten des Schnitts), `gesamtAlt`/`gesamtNeu` (dieselben Stellen am Gesamtwert `gesamtwertAusAttributen`), `faktor` = mittlere Steigung p10 bis p90 (Abbild: 1,707). Abfrage nur `attributSkalaAnkerFuer` / `attributSkalaAktivFuer` (ohne Anker oder ohne Stempel: alte Skala, alles bit-gleich).

## Was mitrechnet (Potenzial bleibt auf der alten Skala)
`hiddenPotentialScore` und Sterne hängen an der Eignung (Rang), nicht an den Attributen, und bleiben unverändert. Wo der Gesamtwert mit dem Potenzial verglichen wird, rechnet der Leser zurück (`gesamtwertAufAlteSkala`): Entfaltung/Altersabbau (`alterSaisonFuer`), Grundentwicklung von Ausland und Pool (`welt-entwicklung-rechnung.ts`), Marktwert-Lücke (`marktwert-spielstand.ts`), Potenzialspanne im Profil (`gesamtwertAufNeueSkala`).
- **Budgets mal Faktor:** `entwicklungsParameterFuer` liefert in gestreckten Spielen skalierte Parameter (`skaliereParameter`: Trainings-/Leistungsskala, Grund- und Marktwertabbau, Schwung-Summe, Saisongrenzen); Entfaltung, Altersabbau, Saison-Deckel nach Alter, Minus-Bremse und Boden in `alterSaisonFuer` und `saison-zuwachs-deckel.ts`. Probe: Entfaltung der Jungen 12,0 → 19,6, Abbau ab 33 31,98 → 55,1 (Faktor ≈ 1,6 bis 1,7).
- **Wiedergeburt** (`karriere-ende.ts`): Ziel-Gesamtwert und Verschiebung der Obergrenzen auf der gestreckten Skala.
- **Stärke-Anzeige** (`staerke-anker.ts`): im gestreckten Spiel Identität (nicht doppelt strecken).

## Bekannte Grenzen
- Obergrenzen: viele Werte liegen bei 99 (Decken-Schnitt Median 87, p90 99), weil der Abstand der Obergrenze zum Wert mit der Skala wächst. Kein Deckel, Regler wäre die Spreizung der Obergrenzen.
- Der Faktor ist ein Weltwert (Ø 1,7), die lokale Steigung reicht von 0,9 (Schwache) bis 2,1; Schwache bekommen relativ zu viel, die Spitze etwas zu wenig Budget.
- Marktwert (Leistungswert, Rang) bleibt je Spieler gleich; Eignung ändert sich durch die Zacken-Glättung (Rangkorrelation Ø 0,94, beste 100 je Disziplin Ø 62 gleich).
- **Keine Messung über Saisons** (Mess-Regel): Welt-Schnitt, p10 und Spitze über mehrere Saisons nur mit Chris' Ja; Ausrüstungsboni, Wirtschafts-Benchmark (`scripts/wirtschafts-benchmark`) kennen die Skala noch nicht.
