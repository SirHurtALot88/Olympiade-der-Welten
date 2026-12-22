# Vereinslose jederzeit verpflichten (`vereinslosSofort`, 22.12.)

Chris 22.12.: „vereinslose dürfen IMMER verpflichtet werden! so könnte man gegen verletzungen reagieren oder sogar kurzfristig noch verstärkung holen wenn der markt es her gibt da müsste man dann entscheidne können ob SOFORT oder zum nächsten fenster“.

Das ersetzt für Vertragslose die frühere Regel „kein Sofort“ (`transfer-immer.md`). Spieler mit Vertrag (auch bei Auslandsklubs) sind nicht betroffen.

## Regel

- Gilt während der laufenden Saison bei **geschlossenem** Kauffenster. Im offenen Fenster, am Saisonende und im Startdraft bleibt alles wie bisher.
- Beim Abschluss wählt man **„Sofort“** oder **„zum nächsten Fenster“** (die heutige Vormerkung, `merkeKaufVor`).
- Sofort heißt nur: das Fenster sperrt nicht. Verhandlung, Forderung, Vorstand, Kasse, Kaderplatz gelten wie immer.
- **Der Spieltag darf sich nicht mehr ändern:** Ist er gewertet, teilweise gewertet oder eine Aufstellung schon gesperrt, ist der Neue erst ab dem nächsten Spieltag einsetzbar und bezahlt (`RosterEntry.spielberechtigtAb`). Sonst schon am laufenden. Abgegebene Aufstellungen bleiben gültig. Nach dem letzten Spieltag gibt es kein „Sofort“.
- **Gehalt** nur für die restlichen Spieltage (es wird ohnehin je Spieltag gebucht), dazu das Handgeld.
- **Auflösen und billiger zurückholen** geht nicht: nach einer Vertragsauflösung ist der Spieler für den alten Klub bis zum Fenster der nächsten Saison gesperrt, alle anderen dürfen ihn sofort holen (Chris 22.12.). Als Auflösung zählen die angenommene Auflösung (`contract_exit`, `source: contract_dissolution_accepted`) und die Abgabe ohne Käufer (`sell` mit `aufloesung`). Ein neuer Auflösungsweg muss eine der beiden Kennungen schreiben, sonst sperrt er alle Teams wie ein Verkauf.

## Keine Sperre nach ausgelaufenem Vertrag (Chris, 22.12.)

Chris 22.12.: „wenn ein vertrag nun ausläuft ist er NICHT mehr gesperrt!!! das ist alt bitte sofort entfernen -> gesperrt ist nicht mal sein alter club, ob er da wieder hin wil list natürlich die frage“.

Ersetzt den Teil „Vertrag auslaufen lassen ist dasselbe wie ein Verkauf“ der Regel vom 22.11. Gilt **sofort in jedem Spielstand**, ohne Stempel (die Sperre wird nur aus der Historie gerechnet, nichts ist gespeichert).

- Ein ausgelaufener Vertrag sperrt niemanden, auch den alten Klub nicht; er hebt auch eine ältere Verkaufs-Sperre des Spielers auf. Ein Verkauf sperrt wie bisher alle Teams, eine Auflösung nur den alten Klub.
- **Der Spieler entscheidet**, ob er zum alten Klub zurückgeht (bestehende Regel `assessFreeAgentDispositionTowardTeam`, nach Moral aus Einsätzen, Gehalt, Rang): unter 22 (ohne „loyal“) will er nicht, unter 34 verlangt er 18 % mehr, ab 75 nimmt er 6 % weniger. Gilt auch auf dem KI-Schnellkaufweg.
- **Mindest-Ablöse bei der Rückkehr** (Absicherung, kein Verbot): Hat der alte Klub am Vertragsende Geld bekommen (laufende Spiele ohne `vertragsendeOhneGeld`), zahlt er für die Rückholung in dieser und der nächsten Saison mindestens diesen Betrag (`rueckkehrMindestAbloese`). Sonst wäre „auslaufen lassen, bis zu 1,65 × Marktwert kassieren, zum Marktwert zurückholen“ ein Gewinn ohne Gegenwert.

## KI (`lib/ai/ai-vereinslos-sofort-service.ts`)

Vor jedem Spieltag mit geschlossenem Fenster, nur KI-Teams, nur über den normalen Kaufweg:

1. Verletzungsnot (weniger Gesunde als Plätze am Spieltag): höchstens 2 billige Vertragslose je Team, 8 ligaweit je Spieltag.
2. Verstärkung: nur jeder dritte Spieltag (fester Würfel), ligaweit ein Spieler, stärker als der sechstbeste des Teams, Kasse trägt Ablöse, Handgeld und Jahresgehalt; erst ab Spieltag 2.

## Stempel

Nur neue Spiele (`stempleVereinslosSofortNeuesSpiel`), Abfrage `vereinslosSofortAktivFuer(gameState)`. Rückweg `OLY_VEREINSLOS_SOFORT=alt`, Notbremse `alt-sofort`.

Module: `lib/resolve/vereinslos-sofort.ts` (Stempel), `lib/market/vereinslos-sofort-lage.ts` (browser-tauglich), `lib/market/vereinslos-sofort-kauf.ts`. Tests: `tests/vereinslos-sofort*.test.ts`.
