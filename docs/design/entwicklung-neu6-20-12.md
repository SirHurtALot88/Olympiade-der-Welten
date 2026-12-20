# Entwicklung neu6: Talentsprünge und Altersabbau (20.12.2026)

Scheibe A2 des Alter-Konzepts (`/mnt/project-files/alter/konzept.md`). Chris, 19.12.: junge Spieler mit hohem Potenzial und schwachem Ist-Wert sollen auch mal krass zulegen (Marktwert zum Beispiel von 15 auf 25 Mio.), manche sollen sich spürbar verschlechtern, der Liga-Schnitt der Netto-Entwicklung bleibt im Korridor −1 bis +1. PM-Review 19.12. 23:20: Abbau nicht für alle ab 30 gleich hart, im Schnitt etwa −8 bis −12, breit gestreut, steiler erst ab etwa 33.

## Regel

Stempel `seasonState.entwicklungsRegel = "neu6"` (Vorgabe für neue Saisons seit 20.12.), Rückweg `OLY_ENTWICKLUNG=neu5` (nur Server, compose und `deploy/hetzner/.env`). Laufende Spielstände: ab dem nächsten Saisonwechsel; eine laufende neu5-Saison wird nie umgestempelt. Ohne Lebenslauf (`alterRegel`) rechnet neu6 wie neu5. Die Zahlen stehen in `lib/training/entwicklung-alter.ts`, die Anbindung je Spieltag in `lib/training/entwicklung-alter-tag.ts`.

- **Entfaltung** (Training-Zuwachs, geht durch Saison-Deckel und Ertragskurve der Obergrenzen): `K × Typ-Rate × Alters-Fenster × Luft (Potenzial − Gesamtwert) × 7,1`, `K = 0,30`; Typ-Rate wunder 0,90, blitz 0,40, schnell 0,20, normal 0,10, langsam 0,045, stockend 0,012; Fenster bis 20 Jahre 1,0, bis 23 0,8, bis 26 0,45, bis 29 0,18, danach 0 (Frühblüher −3, Spätzünder +3 Jahre). Gleichmäßig über die Spieltage, nach der Luft je Attribut verteilt, mal Intensität (Hart ≈ 1,4, Mittel 1, Leicht ≈ 0,8). Nur wer an dem Tag trainiert.
- **Saison-Deckel nach Alter:** bis 21 Jahre 40, 22 bis 23 Jahre 30, ab 24 Jahre 20 (wie neu5). Weiche Bremse bei 60 % des Deckels.
- **Altersabbau** (geht mit dem Abbau des Tages, also auch durch den Ligafaktor): ab Abbaustart bis Karriereende, `0,33 × Tempo × Gesamtwert × 7,1 × (1 + 0,35 je Abbaujahr) × Alters-Faktor × Streuung`. Alters-Faktor bis 32 Jahre 1, 33 = 1,3, 34 = 1,6, ab 35 = 2,0. Streuung je Spieler und Saison fest gewürfelt: 15 % halten sich (0,2), der Rest 0,35 bis 1,75. Körper zuerst (Power/Speed 1,6, Stamina 1,5 … Will und Determination 0). Boden −35 je Saison; die Minus-Bremse für diese Spieler beginnt bei −21.
- **Nach dem Karriereende** gibt es keinen weiteren Abbau; die Wiedergeburt (A4) fehlt noch, der Ausgediente bleibt auf seinem Stand.

## Rechenmodell (`scripts/modell-entwicklung-neu6.ts`)

Am Live-Abbild (2.984 Spieler, 439 in Teams), echte Marktwert-Kette, 12 Läufe. Die Grundentwicklung (Training/Leistung) ist als Verteilung angenommen, **keine Messung am Spiel**. Ergebnis (Netto je Saison): Teams Schnitt +0,0 (neu5 +0,9), p90 +8,4; junge Spieler mit Luft ab 15 Gesamtwert +6,0 im Schnitt, p90 +13,9, Spitze bis +40; ab 30 im Schnitt −8,7 (in Teams −9,2), Median −2,6, p10 −33; im Abbau Median −11,8; 34 und älter Schnitt −18. MW-Wirkung: +10 Netto ≈ +6 %, +40 ≈ +26 % (MW 10 bis 20). Wunder/Blitz (10 %) Median +6,5 % MW je Saison, p90 +22 %; ein Wunderkind geht von 8,6 auf 24,8 in fünf Saisons (Kogoro Mori). **Von 15 auf 25 Mio. in einer Saison (+67 %) bräuchte etwa +90 Netto und ist mit Deckel 40 nicht drin**, in zwei bis drei Saisons schon. Tabellen: `/mnt/project-files/entwicklung-neu6/neu6-k0.3.md`.

## Offen

- **A6 Pool und Ausland:** Spieler ohne Team entwickeln sich weiter nicht (Wachstum und Alterung). Braucht einen einmaligen Durchlauf am Saisonwechsel inklusive Marktwert-Neuberechnung; eigener PR.
- **A3 Klassenwechsel im Alter, A4 Karriereende und Wiedergeburt:** ohne A4 altert die Liga ohne Nachschub; Abbau endet am Karriereende.
- **Messung** (Saisonlauf, Wirtschaftsmodell) nur nach Chris' Ja. Der Ligafaktor (Thermostat, 0,6 bis 1,6) skaliert den Altersabbau mit; im Modell bleibt er bei etwa 1,0.
