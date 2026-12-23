# Kaderplatz-Extrageld gilt nicht für Gebäude (Stempel `kadergeldOhneBau`)

Der Vorstand gibt zusätzliches Geld frei, solange dem Kader Plätze fehlen (Kaderpflicht-Freigabe). Die Regel im Code war immer „für Gebäude und Verlängerungen gilt die Quote unverändert“, die Gebäude-Prüfung rechnete das Extrageld trotzdem mit (23.12. gefunden).

Nur neue Spiele. Rückweg `OLY_KADERGELD_OHNE_BAU=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage nur `kadergeldOhneBauAktivFuer(gameState)`.

- Gebäude und Arena dürfen höchstens `investition.freiGebaeude` ausgeben (Topf ohne Extrageld), dazu wie bisher die Baufreigabe.
- Im Budget-Gespräch fest für Gebäude gebundenes Geld bleibt baubar.
- Im Startdraft mit `kiGeldNutzen` steckt kein Extrageld im Topf, dort ändert sich nichts.
- Käufe rechnen unverändert.
