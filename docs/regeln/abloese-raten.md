# Ablöse in Raten (Stempel `abloeseRaten`, 21.12.)

Lesen: bei jeder Änderung an Ablöse, Angeboten zwischen Teams, Vorstands-Transfertopf, Kontoauszug und Kontobuch.

**Chris, 21.12. (wörtlich):** „Es muss ja nicht zwangsweise die gesamte Ablöse passen, sondern nur der Teil, der auch in diese Saison fällt. Wenn man 3 Ratenzahlungen vereinbart über 30 Millionen und 30 Millionen sofort, dann wären es die 30 sofort plus die 10, die dieses Jahr noch als Rate anfallen. Die kommen dann von mir aus, wenn man zum Saisonstart kauft, dann zur Saisonmitte. Und die anderen dann erst entsprechend in den Folgesaisons. Das soll dann auch so angezeigt werden, also dass man auch wirklich sieht, so und so viel geht aktuell vom Budgettopf runter.“ Grundentscheid 20.12.: Ablöse in höchstens 3 Raten, ein Drittel sofort (`wirtschaftssystem-welt.md`).

## Regel
- **Nur im Angebotsweg** (`lib/market/angebot-vorgang.ts`, Spielerprofil „Angebot abgeben“): Raten 0 bis 3 (`ABLOESE_RATEN_MAX`), Anzahlung 1/3, 1/2 oder 2/3 (mindestens ein Drittel). Draft, Vereinslose, Kaderauffüllen und KI-Angebote kaufen weiter ohne Raten.
- **Zerlegung** (`lib/finance/abloese-raten.ts`, `zerlegeAbloese`): 60 Ablöse, drei Raten, halbe Anzahlung = 30 sofort + 10 / 10 / 10. Die Raten sind gleich, die letzte nimmt den Rundungsrest.
- **Fällig sind die Raten zur Saisonmitte**, gebucht mit dem Abschluss des Mittelspieltags (`bucheFaelligeAbloeseRaten`, im Spieltagsabschluss nach den Finanzen je Spieltag; idempotent je Rate). Die erste Rate fällt in die laufende Saison, wenn deren Mittelspieltag noch aussteht (`mitteStehtNochAus`), sonst in die nächste; die weiteren je eine Saison später.
- **Budget:** nur der Teil, der in die Saison fällt. Die Vorstandsrechnung (`berechneVorstandBudgetStand`) zählt Anzahlung + Raten dieser Saison als ausgegeben (offene Raten ohne die Kasse zu bewegen, gebuchte wie einen Kauf), spätere Raten belegen dort das Transferbudget, sobald ihre Saison läuft. Beim Anlegen eines Angebots wird nur dieser Saisonanteil reserviert und gegen `kaufRahmen` geprüft; die Kasse muss ihn tragen. Die Rate eines Verkäufers zählt als Verkaufserlös.
- **Buchung:** der Kauf zahlt nur die Anzahlung (`abloeseSofort` im Transferverlauf, `fee` bleibt der volle Preis), der Verkauf erhält nur sie (`netCashImpact`). Ratenplan in `seasonState.abloeseRatenPlaene`, bleibt über die Saisonwechsel. Kontoauszug und Kontobuch führen jede gebuchte Rate als Zeile `abloese_rate` (Käufer −, Verkäufer +, Klasse Umlauf); die Prüfung der Kasse (`transfer-finance-audit.ts`) und die GuV lesen dieselben Beträge. Vorstand und Betriebsergebnis der Vorsaison (`vorstand-quote-dynamisch.ts`) zählen die gebuchten Raten wie die Anzahlung.
- **Anzeige:** im Angebotskasten (Spielerprofil) „Diese Saison geht vom Topf …, später folgen …“; in Team > Verträge unter dem Transfertopf „Ablöse-Raten: … gehen diese Saison vom Topf ab, danach … in Saison N“ (`investition.raten`).
- **Aufpreis** für Raten ist entschieden, aber die Höhe offen: `ABLOESE_RATEN_AUFPREIS` steht auf 0. Rate ohne Geld im Topf: die Kasse darf unter 0 fallen, die Notbremsen der Kasse greifen wie sonst.

## Stempel
`seasonState.abloeseRaten`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lib/resolve/ausland-geld.ts`), Rückweg `OLY_ABLOESE_RATEN=alt` (neue Angebote ohne Raten; laufende Raten werden weiter gebucht), Notbremse `alt-sofort`. Abfrage nur `abloeseRatenAktivFuer(gameState)`.

## Tests, Messung
`tests/abloese-raten.test.ts` (Zerlegung, Saisonanteil, Topf, Buchung, Kontoauszug, Folgesaison), `tests/abloese-raten-stempel.test.ts`, Fall in `tests/angebot-vorgang.test.ts`. **Keine Saisonmessung** (Mess-Regel: nur nach Chris' Ja). Offen: Aufpreis, KI-Käufer mit Raten, Raten bei Verkauf an den freien Markt (gibt es nicht).
