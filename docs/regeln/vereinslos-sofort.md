# Vereinslose jederzeit verpflichten (`vereinslosSofort`, 22.12.)

Chris 22.12.: „vereinslose dürfen IMMER verpflichtet werden! so könnte man gegen verletzungen reagieren oder sogar kurzfristig noch verstärkung holen wenn der markt es her gibt da müsste man dann entscheidne können ob SOFORT oder zum nächsten fenster“.

Das ersetzt für Vertragslose die frühere Regel „kein Sofort“ (`transfer-immer.md`). Spieler mit Vertrag (auch bei Auslandsklubs) sind nicht betroffen.

## Regel

- Gilt während der laufenden Saison bei **geschlossenem** Kauffenster. Im offenen Fenster, am Saisonende und im Startdraft bleibt alles wie bisher.
- Beim Abschluss wählt man **„Sofort“** oder **„zum nächsten Fenster“** (die heutige Vormerkung, `merkeKaufVor`).
- Sofort heißt nur: das Fenster sperrt nicht. Verhandlung, Forderung, Vorstand, Kasse, Kaderplatz gelten wie immer.
- **Der Spieltag darf sich nicht mehr ändern:** Ist er gewertet, teilweise gewertet oder eine Aufstellung schon gesperrt, ist der Neue erst ab dem nächsten Spieltag einsetzbar und bezahlt (`RosterEntry.spielberechtigtAb`). Sonst schon am laufenden. Abgegebene Aufstellungen bleiben gültig. Nach dem letzten Spieltag gibt es kein „Sofort“.
- **Gehalt** nur für die restlichen Spieltage (es wird ohnehin je Spieltag gebucht), dazu das Handgeld.
- **Auflösen und billiger zurückholen** geht nicht: die bestehende Sperre „in dieser Saison verkauft oder entlassen“ (`transfer-sold-cooldown.ts`) gilt für alle Teams. Ein Auflösungsweg muss dafür einen `transferHistory`-Eintrag `sell` oder `contract_exit` mit `fromTeamId` schreiben.

## KI (`lib/ai/ai-vereinslos-sofort-service.ts`)

Vor jedem Spieltag mit geschlossenem Fenster, nur KI-Teams, nur über den normalen Kaufweg:

1. Verletzungsnot (weniger Gesunde als Plätze am Spieltag): höchstens 2 billige Vertragslose je Team, 8 ligaweit je Spieltag.
2. Verstärkung: nur jeder dritte Spieltag (fester Würfel), ligaweit ein Spieler, stärker als der sechstbeste des Teams, Kasse trägt Ablöse, Handgeld und Jahresgehalt; erst ab Spieltag 2.

## Stempel

Nur neue Spiele (`stempleVereinslosSofortNeuesSpiel`), Abfrage `vereinslosSofortAktivFuer(gameState)`. Rückweg `OLY_VEREINSLOS_SOFORT=alt`, Notbremse `alt-sofort`.

Module: `lib/resolve/vereinslos-sofort.ts` (Stempel), `lib/market/vereinslos-sofort-lage.ts` (browser-tauglich), `lib/market/vereinslos-sofort-kauf.ts`. Tests: `tests/vereinslos-sofort*.test.ts`.
