# Klub-Philosophie: KI-Klubs kaufen nach ihrer eigenen Linie

Teil `philosophie` der Spur Menschen (`seasonState.menschenRegel`, `lib/resolve/menschen-regel.ts`): neue Spiele ab Start, markierte laufende
Spiele ab dem nächsten Saisonwechsel. Rückweg `OLY_MENSCHEN_AUS=philosophie`. Rechnung: `lib/ai/klub-philosophie.ts`.

## Chris' Vorgabe (29.12., wörtlich)

„es müssen nicht immer nur lücken gestopft werden - teams haben ihre eigene agenda nicht alle wollen in die breite gehen. man kauft erfolgreich
wenn man seine team philosphie erfüllt! zb wizards kaufen erstaml viel mental und wenn sie dar rihctig stark sind dann expandieren sie und wenn
sie nicht top 5 in mental sind müssten sie dort noch n peak player eher kaufen als in die breite zu gehen und lücken zu stopfen!“

## Was die Regel tut (nur KI-Klubs, nur Gewichtung, keine Sperre)

- **Linie:** höchste Achse der Klub-Identität (POW/SPE/MEN/SOC, Sportchef eingerechnet). Stärke der Linie aus ihrem Anteil (ab 28 %, voll ab 45 %);
  Allrounder haben keine. Gemessen wie die Kaderstärke: Schnitt der besten sechs, Ziel Top 5 der eigenen Liga.
- **Nicht in den Top 5:** Spitzenspieler auf der Hauptachse rücken vor (und dürfen die Kaufschwelle wie ein Klub-Plan-Wunsch senken), alles daneben
  zählt weniger. Allrounder-Sportchefs strafen weniger ab.
- **In den Top 5:** Spitze halten, Nebenachse ausbauen.
- **Klub-Plan:** Lücken in der Hauptachse wiegen schwerer. Ersetzt die Kernwert-Lücken-Gewichtung aus `kauf-bedarf.md` für Klubs mit Linie.
- **Halten:** die besten drei der Hauptachse gehören zum Kern (Klub-Plan: halten bzw. verlängern), gelten beim Abgeben als Leistungsträger
  (`spieler-wichtigkeit.ts`) und kosten das Ausland 30 % mehr (`auslands-angebote.ts`). Grund: die Verkäufe, nicht das Alter, haben die Klubs aus
  den Top 5 gedrückt.
- **Bündeln, ohne Kredit:** fehlt die Linie, stellt der Klub-Plan bis zu zwei teure Ergänzungsspieler abseits davon zum Verkauf (Grund `linie`),
  und solange ein Spitzenwunsch erst nach Verkauf oder zum Sommer geht, gibt er nichts für Breite daneben aus. Kredit bleibt Sache der
  risikofreudigen Manager (unverändert).
- **Nachwuchs:** wer als Stärkstes die Haupt- oder Nebenachse mitbringt, wird bevorzugt.
- **Grundbedarf zuerst:** Kader unter dem Minimum heißt keine Gewichtung. Geld, Gehalt und Kaderplatz prüft wie immer die Käufer-Rechnung.
- **Zeitung (Z30):** der Kaufgrund wird nur genannt, wenn der Neue heute unter den besten drei der Hauptachse seines Klubs steht.
- **Start-Draft:** unverändert, er folgt der Identität schon (Messung: 40 % der Draft-Käufe passen zur Hauptachse, Zufall 24 %).
