# Tempo messen

Der automatische Wächter gegen Verlangsamung steht in `docs/regeln/tempo-waechter.md`.

## Wann
- Jeder Probelauf durch mehrere Spieltage (Browser klickt sich durch).
- Jede neue Seite im Saisonablauf.

## Wie
Gemessen wird „vom Klick bis bedienbar“, nur lokal und nur an Kopien unter `/tmp`. Vorher Produktionsbau (`npm run build`).

    node scripts/tempo/durchspiel/fahrer.mjs --neu
    node scripts/tempo/zeiten-tabelle.mjs /tmp/oly-durchspiel/zeiten.csv --md /tmp/oly-durchspiel/zeiten.md

Gegen einen älteren Lauf: `--gegen <alt.csv>`. Ohne `--gegen` gilt `data/generated/tempo-soll.json`.
Neue Vergleichswerte: `--soll-schreiben` (nur aus einem ganzen Lauf auf ruhigem Rechner, die Änderung im PR nennen).
Eigene Messskripte schreiben ihre Zeiten mit `schreibeZeit` aus `scripts/tempo/zeiten-tabelle.mjs`.
Die Rechenprobe (`scripts/tempo/rechenprobe.mjs`) rechnet heraus, dass Testrechner verschieden schnell sind.

## Wann es auffällt
Eine Station ist mehr als 1,5-mal so lang UND mindestens 3 s länger als der Median ihres Vergleichswerts.
Die Meldung `LANGSAMER` kommt sofort beim Messen; das Tabellen-Kommando endet dann mit Code 1.

## Was dann zu tun ist
- Ursache suchen und beheben, oder im PR begründen, warum die Station langsamer sein darf.
- Lange Rechnungen laufen nie im Server-Prozess, sondern im Kindprozess
  (`lib/season/rechen-kind.ts`, `docs/regeln/saison-kalender.md`).
- Nach dem Beschleunigen belegen, dass das Ergebnis gleich blieb:
  `scripts/tempo/station-rechnen.mjs … --stand <datei>` (Wert `gelesen`), Dateien vorher und nachher vergleichen.
- Ein neuer kleiner Klick (Merken, Gelesen, Haken), der an Wertungen, Spielerverzeichnis, Team-Übersicht und Saisonstand nichts ändert,
  meldet seine Version über `merkeListenUnveraendert` (`lib/foundation/nachlade-version.ts`) und kommt in den Wächter
  `tests/nachlade-version.test.ts`. Dann holt die Seite diese Listen nicht neu.
