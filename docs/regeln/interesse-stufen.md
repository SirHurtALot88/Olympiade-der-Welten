# Interesse-Stufen: „Wer ihn will“ und was es kostet (Paket KM3)

Chris, 27.12.: „je mehr ein Spieler scouten oder Interesse an ihm zeigen. Beim Football Manager gibt es da so verschiedene Stufen. Desto mehr kann
das ja vielleicht auch sogar seinen Wert beeinflussen.“ Und zum Aufschlag: bei Grimbolt sei das Interesse „ein Grund, mehr als 10 % Aufschlag zu
geben“. Konzept: `/mnt/project-files/plan/markt-klubbeziehungen-27-12/konzept.md`, Abschnitt 4.1.

## Die vier Stufen (`lib/market/interesse.ts`, nur Server)

| Stufe | Quelle im Spielstand |
|---|---|
| bietet | offenes Angebot, Vorvertrags-Angebot, Auslandsangebot, Gebot im KI-Markt |
| will | Wunsch im Klub-Plan mit Geld (Weg Kasse, Raten, erst verkaufen) und Höchstpreis ab 75 % des Verkaufswerts (`INTERESSE_PASSEND_AB`) |
| interessiert | anderer Wunsch im Klub-Plan (Geld erst im Sommer, wartet auf Vertragsende, Preis zu hoch) |
| beobachtet | Scout eines KI-Klubs hat ihn gefunden, oder er steht auf dessen Merkliste |

Ein Stern-Platz im Klub-Plan (`star: true`, ohne Disziplin) zählt wie jeder Wunsch; der Satz nennt „suchen einen Star“ statt einer Disziplin.

## Der Aufschlag (`lib/market/interesse-aufschlag.ts`)

Erster ernster Klub (bietet oder will) 0 %, jeder weitere 8 %, interessiert 2 %, beobachtet 0,5 %. Bis 24 % voll, darüber weiche Bremse Richtung
40 % (kein Deckel): `0,24 + 0,16 × (1 − e^(−(Summe − 0,24) / 0,16))`. Alle Zahlen sind ungemessene Startwerte.

- Der Aufschlag kommt auf den Verkaufswert, mit dem eine KI (oder ein delegiertes Team) verkauft (`verkaeuferPreis`). Ein eigener Wunschpreis gilt
  unverändert. Der Marktwert bleibt.
- Er ersetzt die alte Nachfrage je Mitbieter (+6 %) in `angebot-interessen.ts` und zählt in der Gehaltsforderung dieselben Klubs
  (`interesse-anzahl.ts`), damit nichts doppelt wirkt.
- Der zahlende Klub zählt selbst als genau ein ernster Klub.

## Schutz

- Scouting und Merkliste eines Menschen kommen nie vor. Das Gebot eines Menschen zählt nur, wenn eine KI zahlt.
- Der Klub-Plan bleibt auf dem Server. `/api/transfermarkt/interesse` gibt nur für eigene Spieler Klubs, Stufen, Sätze und die eigenen Beträge
  heraus, nie Höchstpreise oder Kassen.

## Anzeige

Verkaufsansichten: Kurzkasten plus Fenster „Wer ihn will“ (`WerIhnWill.tsx`), Vorlage Mockup-Bild `4-interesse`. Rechts stehen die bestehenden
Verkaufswege; der Vermittler mit echten Bietern kommt mit KM4.

## Stempel

`seasonState.interesseStufen`, nur neue Spiele, Abfrage `interesseStufenAktivFuer(gameState)`, Rückweg `OLY_INTERESSE_STUFEN=alt`, Notbremse
`alt-sofort`.

## Noch nicht gebaut (Konzept 4.1)

Andere hören vom Gebot und rücken eine Stufe auf; auffälliges Scouten wird bemerkt; zweimal zurückgezogenes Gebot gilt nicht mehr als ernst;
Verlauf „X sind raus“. Der Klub-Plan wird noch nicht im Spieltag gerechnet (Paket K2): bis dahin zeigt ein echtes Spiel nur Angebote, Gebote,
Scouts und Merklisten.

## Prüfen

`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-interesse.ts` (rechnet auf einer Kopie, speichert nichts).
