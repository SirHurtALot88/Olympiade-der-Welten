# Nachwuchs-Reserve (Stempel `nachwuchsReserve`)

Chris, 22.12.: mehr junge, schwächere Spieler auf dem Markt, damit ab Saison 2 weltweit noch Auswahl da ist.

## Anlass

Die Welt hat fest 2.984 Figuren. Ein Karriereende ist eine Wiedergeburt, niemand kommt dazu. Die Klubs sind voller als früher, ab Saison 2 sind nur noch 13 bis 19 Spieler frei.

## Regel

- Nur neue Spiele (Battle-Modus). Rückweg `OLY_NACHWUCHS=alt`, Notbremse `=alt-sofort`.
- Beim Saisonwechsel kommen neue Figuren dazu, bis nach dem Transferfenster etwa 250 frei bleiben (offene Plätze im Ausland und bei unseren Teams sind abgezogen). Im ersten Wechsel sind das viele, danach wird nur nachgefüllt.
- Alter 18 bis 20, schwach (58 bis 63 Prozent ihrer Form), etwa 3 Prozent große Talente.
- Die Akademie legt keine Spieler an. Aufnahme über das Nachrücken im Ausland und die U23-Plätze.
- Wer zwei Saisonwechsel ohne Klub bleibt, beendet die Karriere und kommt mit 18 neu (braucht den Stempel `karriereEnde`).

Zahlen: `lib/nachwuchs/nachwuchs-zahlen.ts`. Logik: `lib/nachwuchs/nachwuchs-reserve.ts`.

## Name und Bild (offen, Chris entscheidet)

Eine Stelle: `lib/nachwuchs/nachwuchs-identitaet.ts`. Gelieferte Figuren aus `data/source/nachwuchs-figuren.json` (`name`, optional `portrait`, `race`, `gender`) gehen vor. Sonst Name aus Listen je Volk und **kein Bild** (normaler Platzhalter). Keine Bilder erzeugen ohne Chris' Ja.

## Wirkung auf Marktwerte (22.12., Kopie des Live-Stands, 300 neue Figuren, kein Saisonlauf)

Marktwerte sind Ränge über alle Spieler. Vorher zu nachher für die bisherigen 2.984:

| Gruppe | Summe Marktwert | je Spieler (Median) | größter Anstieg |
|---|---|---|---|
| alle | -0,49 % | -0,03 | +0,01 |
| Spieler in unseren Kadern (536) | -1,10 % | -0,17 | +0,01 |
| ab Marktwert 40 (573) | -0,01 % | 0,00 | |

Neue Figuren: Marktwert Median 2,5 (Welt 24,9), Stärke Median 36 (Welt 42), Potenzial Median 64. Disziplinwerte steigen bei niemandem.

Der erste Schub kann größer als 300 ausfallen (Probe mit vielen offenen Plätzen: 732). Mit 732 neuen Figuren: alle -0,93 % (Median -0,07), unsere Kader -2,05 % (Median -0,36), ab Marktwert 40 -0,02 %, größter Anstieg +0,01.

## Grenzen

Kein Saisonlauf gemessen. Die Aufnahme durch Auslandsklubs ist nur über den Stempel `auslandLohn` wirksam und noch nicht gemessen. Spielstand wächst um etwa 2,5 KB je neuer Figur.
