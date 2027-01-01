# KI-Kaufrechnung: Hochtraden (Stempel `kaufRechnung`, 01.01.)

**Chris, 01.01.:** „entwickeln ist sehr stark und dann verkauft man was jetzt für eine mittelfeld liga nicht "komisch" ist aber das verhältnis zwischen entwicklung und kauf von nem "fertigen" spieler muss sich lohnen. Wenn ablösen komplett vermieden werden kommt ja auch nirgendwo das geld über transfers wieder rein um sich zb hoch zu traden“

Rückweg `OLY_KAUF_RECHNUNG=alt` (ab dem nächsten gewerteten Spieltag). Neue Spiele ab Saison 1, laufende ab dem nächsten Spieltag. Abfrage `kaufRechnungFuer`. Code und Zahlen (`KAUF_RECHNUNG_WERTE`) in `lib/market/kauf-rechnung.ts`. Nur KI-geführte Klubs, ohne Geldverleiher und Handelsklub.

| Regel | Was passiert |
|---|---|
| Erlös zuerst Transfergeld | 80 % des Verkaufserlöses (netto, diese und die zwei Vorsaisons, abzüglich Ablösen, höchstens die Kasse) gelten als offen. Solange er offen ist, rücken klare Verstärkungen vor, und Gebäude dürfen ihn nicht verbrauchen. |
| Fertige Spieler zählen mehr | Alter 23 bis 31 und klar besser als der achtbeste eigene Spieler (1,15 ×): sein Stärke-Nutzen zählt bis 35 % mehr. |
| Wiederverkaufswert | Bis 50 % des Marktwerts mindern den gefühlten Preis: voll bis 27 Jahre, ab 33 nichts. Mindestens ein Viertel des Preises bleibt. |

**Gegenproben:** Die beiden letzten Regeln wirken nur so stark, wie Geld da ist (Kasse gegen ein Jahresgehalt, 2. Liga gegen zwei). Budget, Gehaltsrahmen, Vorstandssperre und Preisgrenzen sind unverändert: gebucht wird nie mehr als vorher erlaubt, niemand verschuldet sich.
