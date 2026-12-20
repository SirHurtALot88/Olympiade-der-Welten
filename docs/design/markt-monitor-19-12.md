# Markt-Monitor (19.12.)

Werkzeug, keine Spielwirkung. Beantwortet: Wird genug gehandelt, werden Verträge verlängert, bleiben Kader und Kassen gesund, wird gehortet?

## Zwei Wege, ein Kern

- `scripts/markt-monitor/kern.ts`: Kennzahlen je Saison und Liga (alle, 1, 2) und Ampeln. Zielbänder stehen in `BAND_TEXTE` und `SCHWELLEN`.
- `scripts/markt-monitor/abbild.ts`: am Spielstand-Abbild. `npx tsx scripts/markt-monitor/abbild.ts --abbild /tmp/abbild.sqlite [--save CF1] [--sichern ordner] [--vorher datei.json]`.
- `scripts/markt-monitor/modell.ts`: am Wirtschafts-Modell, standardmäßig 10 Saisons, Szenarien `heute` und `neu`, Faktor 1,0 und 0,82. `npx tsx scripts/markt-monitor/modell.ts [--saisons 10] [--laeufe 5] [--faktoren 1,0.82] [--szenarien heute,neu]`.
- Test: `tests/markt-monitor.test.ts`.

## Kennzahlen

Wechsel gesamt, zwischen Teams, Käufe freier Spieler, Vermittler-Verkäufe, Verlängerungen, Ausläufe (mit Quote), Kader min/Ø/max, Kasse min/Median/max und Summe, Teams im Notkredit, Horten (Kader ab 16, oder Kasse über dem Doppelten des Medians bei Käufen unter 10 % der Kasse), Gehaltssumme durch Einnahmensumme.

## Grenzen (ehrlich)

- Das Abbild ist ein Stand, kein Verlauf: Verlaufs-Ampeln (Kader/Kasse sinken) brauchen eine frühere Zeile (`--sichern`, später `--vorher`). Bei Saison 1 zählt der Draft-Aufbau (Auffüllen, Maskottchen) nicht als Handel.
- Zwischen Teams gibt es im heutigen Spiel noch keinen Weg: die Spalte bleibt im Abbild 0, bis der Angebots-Vorgang gemergt ist.
- Vermittler-Verkäufe erkennt der Monitor an `source`/`phase` mit „vermittler“; die Regel (PR #2601) ist noch nicht auf main. Im Modell gibt es sie nicht (Spalte „–“).
- Einnahmen im Abbild sind der Planungswert der KI-Kaufplanung (ohne Leistungsteil des Sponsor-Topfs); Gehalt÷Einnahmen ist dort nur grob.
- Das Modell bildet den Kader nach Saison 1 zu klein ab (Näherung, `wirtschafts-modell.md`): die Kader-Ampel im Szenario `heute` ist wahrscheinlich zu streng.
- Zielbänder sind ein Vorschlag (Chris: Kader 13 bis 15, nichts sinkt, kein Horten); die Zahlen dahinter hat der PM gesetzt und sie sind in `kern.ts` an einer Stelle änderbar.
