# Vermittler mit echten Bietern (Paket KM4)

Chris, 27.12.: „der Spielervermittler … er muss ja einen Club finden, der den Spieler auch abnimmt. Das heißt, es kann auch sein, dass er eher viel
schlägt, weil niemand den Spieler will. Oder wenn du dasselbe machst mit einem super beliebten Spieler … dann wirst du ja locker einen finden und
vielleicht sogar zu einem Preis, der höher ist als sein Marktwert.“

Konzept `/mnt/project-files/plan/markt-klubbeziehungen-27-12/konzept.md`, Abschnitt 4.2. Ersetzt für neue Spiele den Würfel aus
`verkaufs-chance.ts`; der bleibt nur noch die Schätzung in der Anzeige. Baut auf `interesse-stufen.md`, `spielervermittler.md`.

## Regel

- **Mindestpreis** (`verkaufVormerkungen[].vermittler.mindestPreis`): Vorschlag sind 90 % des Verkaufswerts heute, auf halbe C abgerundet. KI-Aufträge
  nehmen das untere Ende ihrer Spanne (89 %).
- **Echte Klubs:** alle KI-Teams, die Bedarf und Geld haben (`vermittlerKaeufer`), bei Menschen auch das Ausland. Ihre Grenze ist der höchste
  Preis, den sie zahlen würden. Wer keinen Kaderplatz hat, bietet nicht. Das Ausland zahlt höchstens den Einzelpreis (89 bis 99 %) und treibt
  nichts hoch, damit nicht mehr Geld von außen in die Welt kommt.
- **Wer auf der Seite „will ihn“ steht** und laut Klub-Plan aus der Kasse zahlt, wird immer angerufen: seine Grenze ist sein Höchstpreis,
  höchstens seine Kasse (sagt `vermittlerKaeufer` selbst mehr, gilt das). Klubs mit „Raten“ oder „erst verkaufen“ nur, wenn die eigene Rechnung sie findet.
- **Preis** (`lib/market/vermittler-bieter.ts`): einer allein zahlt 89 bis 99 % des Verkaufswerts, mindestens den Mindestpreis. Mehrere überbieten
  sich: Vorletzter plus 0,5 C, nie über die Grenze des Siegers. Keine Obergrenze nach Marktwert außer den Grenzen der Klubs.
- **Keiner:** keine Gebühr, die Zählung nennt „brauchen keinen“, „haben das Geld nicht“, „zahlen keine X C“, „haben keinen Platz“. Er fragt nach jedem Spieltag neu.
- 8 % Gebühr wie bisher. Verkauft wird nur mit Zusage (`vermittlerAngebot`); Angebot, Gegenforderung und Wechseltermin wie gehabt.
- **Aufträge ohne Mindestpreis** (vor der Regel erteilt) laufen unverändert.

## Anzeige

`VermittlerBieterWege.tsx`, eingehängt über `VerkaufsWege.tsx` (Verkaufsfenster, Kaderansicht, „Wer ihn will“). Selbst verhandeln nennt keine
Beträge: so kommen auf der Seite alle Preise aus einer Rechnung (Forderung links, Gebote rechts). „Chance in Worten“ ist eine Schätzung
(`vermittler-chance-wort.ts`), das Ergebnis kommt aus den Klubs.

## Stempel

`seasonState.vermittlerBieter`, nur neue Spiele, wirkt nur mit `interesseStufen`, Abfrage `vermittlerBieterRegel(gameState)`, Rückweg
`OLY_VERMITTLER_BIETER=alt`, Notbremse `alt-sofort`.

## Noch nicht gebaut (Konzept 4.2)

Ladenhüter (Klubs beim nächsten Versuch vorsichtiger), sinkende Bindung des angebotenen Spielers, Antwort erst mit der nächsten Marktrunde.

## Prüfen

`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-vermittler.ts` (zehn Versuche auf einer Kopie, speichert nichts).
