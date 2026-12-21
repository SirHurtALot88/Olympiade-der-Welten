# KI baut Gebäude aus dem Überschuss (Stempel `gebaeudeUeberschuss`, Chris 21.12.)

**Anlass (Chris 21.12.):** Reiche Klubs sollen ihr Geld nicht horten. „Fanshop ist vielleicht ein bisschen übertrieben, würde ich jetzt runterregeln. Gegebenenfalls Mehreinnahmen durch Sponsoren oder das Marketing der Spieler. Und was ist mit Stadion?“ Freigabe 14:40: „Klingt gut, setz das um und balancier es sauber.“ Konzept `gebaeude/konzept-21-12.md` (G5), Endmodell `gehalt-analyse/geldmodell-stadion-21-12.md` (Variante V7, PR #2854).

## Regel (nur KI-Klubs und Menschen-Teams mit delegiertem Bereich Gebäude)

Nach jedem Kassensturz (Spieltag 5, 10, 15) prüft jedes solche Team seinen **Überschuss** und baut bis zu **zwei** Stufen aus dem Rest seines Jahresbudgets:

1. **Überschuss** = Kasse − 2,5 × Rücklage nach Finanzwert − 5 % der planbaren Einnahmen (nie unter 0). Die Schwelle 5 % (statt 10 %) war im Modell der größte Hebel gegen dicke Polster.
2. **Jahresbudget** = 50 % des Überschusses (Modell `-b250/5/6/5`: Ausbau 0,5, Schwelle 5 %, Verfall 5 %). Rest = 0,5 × (Überschuss + schon Verbautes) − schon Verbautes, Rechnung `gebaeudeUeberschussRest`. Der Rest wird aus den Gebäude-Ereignissen mit Marke `ausUeberschuss` gelesen, es gibt keinen eigenen Speicher.
3. **Drei Arten, je ein Drittel** (Endmodell 34 / 33 / 33 %): gebaut wird die Art, in die diese Saison bisher am wenigsten floss (`ueberschussArtenReihenfolge`).
   - **Fanshop** (Modell-Rendite 1,5 %): das Gebäude `fan_shop`, **nur bis Stufe 3** (Konzept 7.2).
   - **Marketing und Sponsoren** (4,5 %): das Gebäude mit dem besten Bedarfs-Wert im KI-Plan (Score ab 45; ohne Fanshop und alte Arena). Mit dem Stempel `gebaeudeArten` (G4, `docs/regeln/gebaeude-arten.md`) ist es zuerst die Marketing-Zentrale (bis Stufe 5); ohne ihn tragen die Gebäudestufen die Sponsor-Achse mit.
   - **Stadion** (5 %, Fan-Faktor, Kapazität 3 × Einnahmen): ein Arena-Schritt (Sitz oder Steh), nur wenn der Schnitt der letzten drei Heimspiele mindestens 80 % voll war. Die Kapazitäts-Sättigung des Modells ist im Spiel die Auslastung.
4. Passt die gewählte Stufe nicht in den Rest, probiert die Regel die nächste Art. Kasse, Bauzeit (nur was vor Saisonende fertig wird), Obergrenzen und die **Sparauflage** des Vorstands gelten weiter.
5. **Bezahlt aus dem Überschuss, nicht aus Baufreigabe oder Investitionstopf.** Das Ereignis trägt die Marke `ausUeberschuss`; `berechneVorstandBudgetStand` und der Kassensturz zählen es nicht gegen Topf und Baufreigabe (die Kasse ist trotzdem gesunken). Der Vorstand gibt Reichen damit nicht mehr Bauerlaubnis, sie nutzen ihren Überschuss selbst.
6. **KI-Plan** (Konzept 7.2): der Überschuss-Bonus (`surplusSignal`) gilt für alle Gebäude nach Bedarf (+12 Punkte), nicht mehr nur für Fanshop und Arena (das war ein Horten-Verstärker); Einnahmegebäude ab Stufe 3 bekommen −30.

Menschen ohne Delegation bleiben unberührt, Ausland hat keine Gebäude. Keine Wertungsänderung (Fingerabdruck unberührt).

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
