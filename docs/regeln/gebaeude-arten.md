# Gebäude-Arten: Fanartikel-Fanshop und Marketing-Zentrale (Stempel `gebaeudeArten`, Chris 21.12.)

**Anlass (Chris 21.12.):** „Fanshop ist vielleicht ein bisschen übertrieben, würde ich jetzt runterregeln. Gegebenenfalls Mehreinnahmen durch Sponsoren oder das Marketing der Spieler. Und was ist mit Stadion?“ Freigabe 14:40: „Klingt gut, setz das um und balancier es sauber.“ Konzept `gebaeude/konzept-21-12.md` (G3, G4), Endmodell `gehalt-analyse/geldmodell-stadion-21-12.md` (V7, PR #2854), Überschuss-Bau `docs/regeln/gebaeude-ueberschuss.md` (G5, PR #2870).

## Regel

**G3 Fanartikel-Fanshop.** Der Fanshop zahlt statt 3,9 / 7,8 / 11,7 / 17,2 / 25,0 C nur noch **0,2 / 0,4 / 0,8 / 1,3 / 2,2 C** je Saison (Stufe 1 bis 5), das sind **1,5 % der aufgelaufenen Baukosten** (10 / 29 / 52 / 88 / 144 C), die Modell-Rendite des Fanshops. Dazu kommen zwei Fan-Wirkungen:
- **Fan-Faktor** auf den Betrag: Wurzel aus (Fanbasis des Teams ÷ Schnitt der gespeicherten Arena-Stände), **weich** gegen 0,75 bis 1,35 (tanh, kein harter Deckel). Die Einnahme kommt von den Fans.
- **Fanbindung:** der Abkühl-Schwund der Fanbasis je Spieltag (Anker unter Fanbasis, `FAN_KONFIG.zerfall`) sinkt um **5 % je Stufe** (Stufe 5 = −25 %), gewichtet mit dem Zustand des Gebäudes. Die Rückkehr nach oben bleibt unberührt. So hat Geld im Fanshop einen zweiten Sinn über Arena-Tickets, Sponsor-Marke und Marketing.
- Unterhalt (0,4 bis 3,4 C) und Verschleiß bleiben: der Fanshop ist jetzt eine **Senke**, die sich über Fans und nicht über Geld lohnt.

**G4 Marketing-Zentrale** (neues Gebäude `marketing_center`, fünf Stufen). Baukosten **8 / 14 / 23 / 36 / 56 C** (Summe 137), Unterhalt **0,7 / 1,2 / 2,1 / 3,3 / 4,8 C**, Bauzeit wie alle (1 / 2 / 3 / 5 / 7 Spieltage). Ertrag **0,4 / 1,0 / 2,0 / 3,6 / 6,2 C** je Saison = **4,5 % der aufgelaufenen Baukosten**, mal der **Beliebtheit** des Teams (wie die Arena; `einnahmeBeliebtheitSkaliert`). Nach Unterhalt und Pflege bleibt etwa null übrig: eine Senke mit kleinem Ertrag, keine Geldmaschine. Die Konzept-Zusätze (Reichweite, Teammarke, Anhebung des Team-Anteil-Deckels) sind **nicht** gebaut; sie würden die Marketing-Deckel verschieben und bräuchten eine eigene Messung. Keine Spieltags-Kräfte (die würden die Wertung berühren).

**Stadion** bleibt wie es ist (Arena mit Platzarten, Fan-Faktor, Rendite im Modell 5 %).

**KI:** Im Überschuss-Bau (G5) ist die Art „Marketing und Sponsoren“ jetzt die Marketing-Zentrale (bis Stufe 5, danach wieder das Gebäude mit dem besten Bedarf im KI-Plan). Im KI-Plan der Baufreigabe bekommt sie nur bei starker Marken-Neigung genug Punkte (`finances × 0,15 + commercialAppetite × 30`, ab Stufe 3 −20). Der Fanshop zählt weiter nur bis Stufe 3 mit (G5).

**Sponsor-Leihe:** Im neuen Regelstand wird der Fanshop **nicht** mehr verliehen (der Katalog-Leihwert von 25 C wäre dort ein falscher Preis).

## Stempel

`seasonState.gebaeudeArten` (`lib/resolve/gebaeude-arten.ts`, Abfrage nur `gebaeudeArtenAktivFuer`), **nur neue Spiele** (Marke `ursprung`, wie `gebaeudeUeberschuss`). Ein laufendes Spiel behält den alten Fanshop (25 C auf Stufe 5), und die Marketing-Zentrale ist dort **nicht baubar** (`marketing_zentrale_nur_neue_spiele`) und im Gebäude-Bildschirm ausgeblendet. Rückweg `OLY_GEBAEUDE_ARTEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Keine Wertungsänderung (Fingerabdruck unberührt).

**Seit dem 24.12.** (Stempel `gebaeudeWerte`, `gebaeude-werte.md`, Abschnitt „Geldgebäude“) gelten dort die neuen Zahlen für Fanshop und Marketing-Zentrale, und die Zentrale ist auch in laufenden Spielen ab dem Saisonwechsel baubar.

## Eine Rechenstelle

`getTeamFacilityState` (`lib/facilities/facility-effects.ts`) hängt im neuen Regelstand den **abgeleiteten** Fan-Faktor an die Gebäude-Sammlung (`fanartikelFaktor`, nie gespeichert). Daraus lesen alle: `facilityBaseIncome` (Buchung `buildRows`, GuV `season-end-guv.ts`, Vorschau, KI-Plan, Gebäude-Seite), `facilityEffectText` (Karten, Vorschau), `fanSchwundFaktor` (Fan-Modell, `lib/arena/arena-stand.ts`). Gezeigt = gebucht.

## Messung (nur Modell, keine Saisonläufe im Spiel)

Modell V7 (`scripts/wirtschafts-benchmark/lang-21-12.ts`, 3 Saatstämme, 40 Saisons, Rohdaten `/mnt/project-files/gebaeude/g3g4-messung-21-12/`); die Spiel-Zahlen oben sind genau die Modell-Renditen (Fanshop 1,5 %, Marketing 4,5 %, Stadion 5 %):

| Saison 40 | Fanshop 1,5 % (G3/G4) | Fanshop 6 % (vorher) |
|---|---|---|
| Gebäude-Rendite in % der Einnahmen | **15 %** | 30 % |
| Kasse je Team Liga 1 / Liga 2 | 116 / 57 | 140 / 69 |
| Teams im Minus | 0 % | 0 % |
| Vesperia 2, Teams unter 12 Spielern (S5 / S10 / S20 / S30 / S40) | 7 / 15 / 6 / 12 / 8 % | 5 / 13 / 7 / 13 / 14 % |

Gesamtrendite etwa 15 %, Kassen flach, keine Pleiten, Vesperia 2 nicht dünner als vorher (rauscht stark, 6 bis 15 %). **Offen:** ob die diskreten Stufen im echten Spiel dieselbe Rendite erreichen wie der stetige Bestand im Modell (Messlauf am echten Spiel nur nach Chris' Ja). Die Fanbindung (Schwund −25 %) ist im Modell nicht abgebildet.
