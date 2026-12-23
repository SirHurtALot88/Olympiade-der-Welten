# KI baut Gebäude aus dem Überschuss (Stempel `gebaeudeUeberschuss`, Chris 21.12.)

> **Seit 22.12. (Stempel `geldVerteilung`, nur neue Spiele):** Vor jedem KI-Bau kommt zuerst der Kader (Puffer, offene Plätze, Verlängerungen). Siehe `docs/regeln/geld-verteilung.md`.

**Anlass (Chris 21.12.):** Reiche Klubs sollen ihr Geld nicht horten. „Fanshop ist vielleicht ein bisschen übertrieben, würde ich jetzt runterregeln. Gegebenenfalls Mehreinnahmen durch Sponsoren oder das Marketing der Spieler. Und was ist mit Stadion?“ Freigabe 14:40: „Klingt gut, setz das um und balancier es sauber.“ Konzept `gebaeude/konzept-21-12.md` (G5), Endmodell `gehalt-analyse/geldmodell-stadion-21-12.md` (Variante V7, PR #2854).

## Regel (nur KI-Klubs und Menschen-Teams mit delegiertem Bereich Gebäude)

Nach jedem Kassensturz (Spieltag 5, 10, 15) prüft jedes solche Team seinen **Überschuss** und baut bis zu **zwei** Stufen aus dem Rest seines Jahresbudgets:

1. **Überschuss** = Kasse − 2,5 × Rücklage nach Finanzwert − 5 % der planbaren Einnahmen (nie unter 0). Die Schwelle 5 % (statt 10 %) war im Modell der größte Hebel gegen dicke Polster.
2. **Jahresbudget** = 50 % des Überschusses (Modell `-b250/5/6/5`: Ausbau 0,5, Schwelle 5 %, Verfall 5 %). Rest = 0,5 × (Überschuss + schon Verbautes) − schon Verbautes, Rechnung `gebaeudeUeberschussRest`. Der Rest wird aus den Gebäude-Ereignissen mit Marke `ausUeberschuss` gelesen, es gibt keinen eigenen Speicher.
3. **Vier Arten mit festen Anteilen** (Chris 21.12. 16:07: „Die sollen die schon alle benutzen und nicht nur 3“; vorher drei Arten zu je einem Drittel): **Bedarf 45 %, Stadion 25 %, Marketing 20 %, Fanshop 10 %** (`GEBAEUDE_UEBERSCHUSS.artAnteil`). Gebaut wird die Art, in die diese Saison bisher (im Verhältnis zu ihrem Anteil) am wenigsten floss (`ueberschussArtenReihenfolge`, Gleichstand: Bedarf, Marketing, Stadion, Fanshop). Die Ertrags-Arten behalten zusammen 55 %, die Geldsenke bleibt; Bedarfs-Gebäude bringen kein Geld, sie wirken über Reha, Training, Scouting usw.
   - **Bedarf** (neu): alle sechs Bedarfs-Gebäude (Reha, Trainingszentrum, Akademie, Scouting-Büro, Lagezentrum, Spezialtrakt). Ein Gebäude kommt in Frage, wenn sein **Wert im KI-Plan** mindestens 40 ist (die Reha ab 28, wie die Bau-Schwelle des Plans bei echtem Verletzungsdruck). Der Plan-Wert **ist** das Teamprofil: viele Verletzte und Ermüdung heben die Reha, junge Spieler und Entwickler-Prägung Training und Akademie, Kaderlücken und Vertragswellen das Scouting, Zieldruck das Lagezentrum, eine klare Stärkenachse den Spezialtrakt (+12 für alle bei Überschuss, Punkt 6). Gereiht wird nach **Wert minus 8 je schon gebaute Stufe** (`bedarfsRangfolge`): zuerst entstehen die gebrauchten Gebäude, dann geht eines tiefer. Ohne Bedarf (unter der Schwelle) wird nie gebaut; Stufe 5 und vom Plan abzubauende Gebäude kommen nie in Frage.
   - **Fanshop** (Modell-Rendite 1,5 %): das Gebäude `fan_shop`, **nur bis Stufe 3** (Konzept 7.2).
   - **Marketing und Sponsoren** (4,5 %): mit dem Stempel `gebaeudeArten` (G4, `docs/regeln/gebaeude-arten.md`) **nur** die Marketing-Zentrale (bis Stufe 5; ist sie fertig, geht das Geld an die nächste Art). Ohne den Stempel (alter Weg, unverändert) das Gebäude mit dem besten Plan-Wert ab 45, ohne Fanshop, alte Arena und Zentrale.
   - **Stadion** (5 %, Fan-Faktor, Kapazität 3 × Einnahmen): ein Arena-Schritt (Sitz oder Steh), nur wenn der Schnitt der letzten drei Heimspiele mindestens 80 % voll war.
4. Passt die gewählte Stufe nicht in den Rest, probiert die Regel die nächste Art. Kasse, Bauzeit (nur was vor Saisonende fertig wird), Obergrenzen und die **Sparauflage** des Vorstands gelten weiter.
5. **Bezahlt aus dem Überschuss, nicht aus Baufreigabe oder Investitionstopf.** Das Ereignis trägt die Marke `ausUeberschuss`; `berechneVorstandBudgetStand` und der Kassensturz zählen es nicht gegen Topf und Baufreigabe (die Kasse ist trotzdem gesunken). Der Vorstand gibt Reichen damit nicht mehr Bauerlaubnis, sie nutzen ihren Überschuss selbst.
6. **KI-Plan** (Konzept 7.2): der Überschuss-Bonus (`surplusSignal`) gilt für alle Gebäude nach Bedarf (+12 Punkte), nicht mehr nur für Fanshop und Arena (das war ein Horten-Verstärker); Einnahmegebäude ab Stufe 3 bekommen −30.

Menschen ohne Delegation bleiben unberührt, Ausland baut nicht nach dieser Regel (seit 22.12. eigene Ausbaustufe, `docs/regeln/geld-verteilung.md`). Keine Wertungsänderung (Fingerabdruck unberührt).

## Stempel

`seasonState.gebaeudeUeberschuss` (`lib/resolve/gebaeude-ueberschuss.ts`, Abfrage nur `gebaeudeUeberschussAktivFuer`), **nur neue Spiele** (Marke `ursprung`, wie `lohnUnten`), Rückweg `OLY_GEBAEUDE_UEBERSCHUSS=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Server-Lauf `lib/ai/ai-ueberschuss-bau-service.ts`, aufgerufen im Spieltagsabschluss nach dem Bau aus der Baufreigabe. Tutorial-Satz: kein Tutorial-Satz betroffen.

## Messung (nur Modell, keine Saisonläufe im Spiel)

Das Spiel baut diskrete Stufen, das Modell rechnet einen stetigen Bestand. Geprüft wurde deshalb die Rechnung am Endmodell V7 (`scripts/wirtschafts-benchmark/lang-21-12.ts`, noch in PR #2854; 3 Saatstämme, 40 Saisons, Zahlen aus dem Lauf vom 21.12., Rohdateien `/mnt/project-files/gebaeude/b3-messung-21-12/`). Nur der Ausbau-Anteil wurde verschoben:

| Jahresanteil des Überschusses | Gebäude-Anteil an den Einnahmen (S5 / S20 / S40) | Kasse Aurelien 1 (S5 / S20 / S40) | Kasse Olympiade 1 (S5 / S20 / S40) | Kasse Vesperia 2 (S40) |
|---|---|---|---|---|
| 30 % | 2 / 13 / 16 % | 342 / 447 / 379 | 102 / 124 / 120 | 32 |
| **50 % (gewählt)** | **3 / 13 / 15 %** | **235 / 262 / 239** | **73 / 88 / 85** | **20** |
| 70 % | 3 / 14 / 16 % | 169 / 199 / 191 | 56 / 69 / 70 | 14 |

Gewählt sind 50 %: die Gebäude-Rendite liegt bei 15 % der Einnahmen im eingeschwungenen Zustand (Ziel etwa 15 %), die Kasse reicher Klubs bleibt flach (Aurelien 1 etwa 235 bis 262 über 40 Saisons statt 340 bis 460), keine Pleiten. Mit 70 % würde Vesperia 2 zu dünn. Fanshop-Betrag und Marketing-Deckel sind **nicht** gesenkt bzw. angehoben: das gehört in G3 (Fanshop als Fanartikel-Gebäude) und G4 (Marketing-Zentrale). Die Modell-Renditen 1,5 / 4,5 / 5 % stehen in `GEBAEUDE_UEBERSCHUSS.rendite` nur zur Dokumentation; im Spiel entstehen die Erträge aus den Gebäuden selbst. Offen: ob die diskreten Stufen im Spiel dieselbe Rendite erreichen wie der stetige Bestand im Modell (Messlauf am echten Spiel nur nach Chris' Ja).

## Bedarf: Kurzbeleg nach fünf Saisons (Test `tests/ki-ueberschuss-bedarf-5-saisons.test.ts`, 21.12.)

Echte Wahl gegen echte Katalog-Kosten, Plan-Werte je Profil fest, je Saison Überschuss 145 (Jahresbudget 72,5 C), drei Kassenstürze mit je höchstens zwei Bauten. Kein Saisonlauf im Spiel.

| Profil | Gebäude nach 5 Saisons | Bauten | Bedarf C | Ertrag C |
|---|---|---|---|---|
| viele Verletzte | Reha 5, Marketing 4, Fanshop 3 | 23 | 131 | 199 |
| junger Kader, Entwickler | Training 4, Akademie 3, Spezialtrakt 1, Marketing 4, Fanshop 3 | 26 | 136 | 199 |
| viele Transfers, Zieldruck | Scouting 4, Lagezentrum 2, Training 2, Marketing 5, Fanshop 3 | 21 | 108 | 219 |
| ohne besonderen Bedarf | Marketing 5, Fanshop 3 | 23 | 0 | 279 |

Zusammen nutzen die drei Bedarfs-Teams alle sechs Bedarfs-Gebäude. Der Bedarf-Anteil von 45 % wird nicht ausgeschöpft, wenn das Team schon alles Nötige hat (Reha 5 kostet 131 C); der Rest geht dann in Marketing, Stadion und Fanshop, die Geldsenke bleibt.

**Nicht gemessen:** die Auswirkung auf die Gesamtwirtschaft (Gebäude-Rendite und Kassen im Wirtschafts-Benchmark). Nach den Modell-Renditen sinkt die gewichtete Rendite der Überschuss-Bauten von 3,65 % auf etwa 2,3 % je investierter C (Bedarf bringt kein Geld), also eine stärkere Senke; ob die Gebäude-Rendite von 15 % der Einnahmen im eingeschwungenen Zustand auf rund 10 % sinkt und ob Vesperia 2 trägt, zeigt erst ein Messlauf (nur nach Chris' Ja). Nicht drin: Pflege-Pflicht (Gebäude unter Zustand 60 reparieren vor dem Ausbau), Reha-Wirkung (G1).
