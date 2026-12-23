# Vorzeitig verlängern (23.12.)

**Chris, 23.12.:** „man kann alle spieler vorverlängern“. Ersetzt die Regel vom 28.11. (nur im letzten Vertragsjahr).

## Regel (Stempel `fruehVerlaengern`)

1. Jeder Vertrag lässt sich verlängern, egal wie lange er noch läuft (Mensch und KI, gleiche Rechenstelle).
2. Die neue Laufzeit ersetzt den alten Vertrag, muss länger sein als der Rest und geht höchstens bis 5 Saisons. Bei 5 Saisons Rest geht nichts.
3. Das neue Gehalt gilt sofort (in der Saison ab dem nächsten Spieltag, am Saisonwechsel ab der kommenden Saison).
4. Unter dem heutigen Jahresgehalt unterschreibt niemand. So lässt sich ein schwacher Moment nicht billig festschreiben.
5. Wer auf mehr hofft (bis 23 Jahre oder ehrgeizig), verlangt 10 % mehr als üblich.
6. Wer unzufrieden ist (will nicht verlängern oder denkt an Abschied), lehnt ab.
7. Höchstens einmal je Fenster: in dieser Saison schon verlängert, oder in der vorigen und die neue hat noch nicht begonnen.
8. Die Wechselsperre nach der Verlängerung gilt auch hier (`verlaengert-sperre.md`).
9. Die Grenzen der Verlängerung im letzten Jahr gelten weiter (Moral-Laufzeitgrenze, Laufzeit-Forderung, Vorstands-Gehaltstopf, in der Saison mindestens 2 Saisons).

## KI

Geprüft wird in der Saison, je Spieler an einem festen Spieltag, nur bei KI-Klubs und delegierten Verträgen:

- **Stars:** die drei wertvollsten im Kader mit genau zwei Saisons Rest, bis 30 Jahre; Ziel 4 Saisons.
- **Talente:** bis 23 Jahre, Potenzial ab 70, unter den acht wertvollsten, 2 oder 3 Saisons Rest; Ziel 5 Saisons.
- Nur wenn das Gehalt ins Budget passt (Kassen-Tor wie bei jeder Verlängerung, dazu `sprengtGehaltsbudget` aus `vertrags-mitte.md`, mit dem Zuschlag aus der Kasse). Wer nicht unterschreibt, bleibt unter Vertrag: keine Liste, keine Freigabe.
- Spieler auf der Transferliste oder mit zugesagtem Verkauf bleiben außen vor.

Die auslaufenden Verträge plant weiter `vertrags-mitte.md`.

## Code

`lib/contracts/frueh-verlaengern.ts` (Regeln), `ki-frueh-verlaengerung.ts` (KI), Dienst `contract-renewal-service.ts`, Stempel `lib/resolve/frueh-verlaengern.ts`.

## Stempel und Rückweg

`seasonState.fruehVerlaengern`, Abfrage nur `fruehVerlaengernAktivFuer(gameState)`. Der Code-Standard gilt nur für neue Spiele. **Auf dem Server steht in der compose-Datei `laufend`** (23.12., weil Chris sein neues Spiel vor dem Merge startet): laufende Spiele sind ab dem nächsten Laden dabei. `OLY_FRUEH_VERLAENGERN=alt` ist der Rückweg, `alt-sofort` die Notbremse. Wird `laufend` entfernt, fallen Spiele, die nicht mit der Regel angelegt wurden, ab dem nächsten Spieltag wieder auf `alt`.
