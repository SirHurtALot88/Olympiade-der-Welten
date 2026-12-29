# Klub-Abmachungen und Leih-Anrufe (27.12.)

Stempel `klubAbmachungen` (nur neue Spiele, gilt nur mit `klubGespraech`), Rückweg `OLY_KLUB_ABMACHUNGEN=alt`, Notbremse `alt-sofort`.
Ergänzt `klub-gespraech.md` und `leihe.md`. Auftrag: Leihe als Thema und Anruf, Berichtstausch, „Nicht abwerben“ auch unter KI-Klubs, Freundschaftsspiel. Alle Zahlen sind ungemessene Startwerte. Bündnis, Notruf und Verrat fehlen (KM9).

„Nicht abwerben“ und der Verkauf eines Berichts gab es schon (KM5); neu sind nur der Tausch-Anruf und die KI-Klubs untereinander. Ein Bericht ist Verhandlungsware, nie geteiltes Wissen.

| | Auslöser | Entscheidung | Folge | Wirkt auf |
|---|---|---|---|---|
| **Leihe im Gespräch** | ich rufe an | KI-Manager wie im Leih-Fenster | Spieler wechselt auf Zeit, Listenpreis | Kader, Gehalt, Einsätze |
| **Leih-Anruf** | Klub hat eine Lücke (er leiht von mir) oder ein Talent ohne Platz (er verleiht) | Ja oder Nein auf der Karte | wie oben | wie oben |
| **Berichtstausch** | Klub sucht einen Spieler, den ich besser kenne, und kennt einen von meiner Merkliste | Ja oder Nein | beide Berichte wandern | Scouting, Gebote |
| **Nicht abwerben (KI-KI)** | Preseason Woche 3, erste Winterwoche | einer schaut auf den anderen, beide schauen oder man ist sich gut | höchstens zwei je Durchgang | KI-Gebote sind gesperrt, Draufgänger brechen manchmal |
| **Freundschaftsspiel** | befreundet (ab +3 beidseitig), Preseason | Handschlag am Tisch oder Anruf; KI-Klubs ab Preseason Woche 2, höchstens 5 | am Ende von Preseason Woche 3 ein Ergebnis in einer Zeile | Finanzen, Entwicklung, Zusammenhalt, Müdigkeit |

## Freundschaftsspiel

Es spielt die zweite Reihe (Rang 7 bis 12 nach Marktwert). Je Klub eines je Saison.
- 0,5 C Eintrittsgeld je Klub. Die Geldregel rechnet es zu den Plan-Einnahmen, TV-Geld und Sponsor zahlen entsprechend weniger.
- Bis 23 Jahre zählt das Spiel für die Entfaltung wie ein Einsatz, nie über die trainierten Spieltage hinaus.
- Zusammenhalt +3 zwischen den Mitspielern eines Klubs (nur mit `spielerBeziehungen`).
- Müdigkeit +12. Es gibt keinen eigenen Verletzungswurf; das Risiko steigt über die vorhandene Müdigkeitsrechnung.

## Keine billige Vermehrung

Leihe und Freundschaftsspiel buchen keine Beziehung und kein Gedächtnis (kein „Handschlag“), ebenso alles zwischen zwei KI-Klubs. Leihe und Spiel liegen je allein auf dem Tisch. Am Tisch gehen Leihen nur zu den Standardbedingungen (60 % Gehalt, bis Saisonende), alles andere im Leih-Fenster.

## Anrufe

Gleiche Grenzen wie in `klub-gespraech.md` (Abstand, höchstens 6 je Saison, zwei Wochen gültig). Leihe und Freundschaftsspiel kommen nach dem Ende einer Preseason- oder Winterwoche, der Tausch nach einem Spieltag.

## Code

`lib/klub/klub-spiel.ts` (lesen), `lib/klub/klub-wochen.ts` (KI-Durchgang, Austragen, Anrufe), Haken in `lib/season/wochen-wirkungen.ts`.
