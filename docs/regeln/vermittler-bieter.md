# Vermittler mit echten Bietern (Paket KM4)

Chris, 27.12.: „der Spielervermittler … er muss ja einen Club finden, der den Spieler auch abnimmt. Das heißt, es kann auch sein, dass er eher viel
schlägt, weil niemand den Spieler will. Oder wenn du dasselbe machst mit einem super beliebten Spieler … dann wirst du ja locker einen finden und
vielleicht sogar zu einem Preis, der höher ist als sein Marktwert.“

Konzept `/mnt/project-files/plan/markt-klubbeziehungen-27-12/konzept.md`, Abschnitt 4.2. Ersetzt für neue Spiele den Würfel aus
`verkaufs-chance.ts`; der bleibt nur noch die Schätzung in der Anzeige. Baut auf `interesse-stufen.md`, `spielervermittler.md`.

## Regel

- **Mindestpreis** (`verkaufVormerkungen[].vermittler.mindestPreis`): Vorschlag sind 80 % des Verkaufswerts heute, auf halbe C abgerundet. KI-Aufträge
  nehmen das untere Ende ihrer Spanne (89 %).
- **Echte Klubs:** alle KI-Teams, die Bedarf und Geld haben (`vermittlerKaeufer`). Ihre Grenze ist der höchste Preis, den sie zahlen würden.
  Wer keinen Kaderplatz hat, bietet nicht.
- **Ausland ist nur der Notausgang** (27.12.), nur für Menschen und nur, wenn kein Klub unserer Ligen den Mindestpreis zahlt: je Spieler und Fenster
  in der Hälfte der Fälle da, ein oder zwei Bieter, 70 bis 85 % des Verkaufswerts, je Verein höchstens zwei Spieler je Fenster.
- **Es spricht sich herum** (`seasonState.vermittlerFenster`): ab dem zweiten Auftrag für denselben Spieler im selben Fenster zahlen alle je Versuch
  10 % weniger (höchstens 30 %), das Ausland ist seltener da. Nachfragen nach Spieltagen zählen nicht als neuer Versuch.
- **Wer auf der Seite „will ihn“ steht** und laut Klub-Plan aus der Kasse zahlt, wird immer angerufen: seine Grenze ist sein Höchstpreis,
  höchstens seine Kasse (sagt `vermittlerKaeufer` selbst mehr, gilt das). Klubs mit „Raten“ oder „erst verkaufen“ nur, wenn die eigene Rechnung sie findet.
- **Preis** (`lib/market/vermittler-bieter.ts`): einer allein zahlt 89 bis 99 % des Verkaufswerts, mindestens den Mindestpreis, nie über seine Grenze.
  Mehrere überbieten sich: Vorletzter plus 0,5 C. Keine Obergrenze nach Marktwert außer den Grenzen der Klubs.
- **Keine Geldmaschine:** die Grenze je Klub kennt den Deckel fürs frische Schnäppchen (`hoechstensKaufpreis`). Wer vertragslos geholt wurde (Ablöse 0) und im selben oder
  nächsten Fenster ohne Entwicklung weitergeht, bringt höchstens den Marktwert (`vertragslosGrenze`). Messung: 8 Vertragslose sofort verkauft +61,7 C statt +122,6 C (Marktwert zusammen 106 C).
- **Keiner:** keine Gebühr, die Zählung nennt „brauchen keinen“, „haben das Geld nicht“, „zahlen keine X C“, „haben keinen Platz“. Er fragt nach jedem Spieltag neu.
- 8 % Gebühr wie bisher. Verkauft wird nur mit Zusage (`vermittlerAngebot`); Angebot, Gegenforderung und Wechseltermin wie gehabt.
- **Aufträge ohne Mindestpreis** (vor der Regel erteilt) laufen unverändert.

## Nur wer wirklich kaufen kann (30.12.)

Aus dem Prüflauf: ein Klub mit vollem Kader stand als Käufer da, „Annehmen“ tat scheinbar nichts; drei Klubs boten rund 23 C, sagten aber als Klub
nein (`zwei-ja.md`), und der Text nannte nur den Preis.

- Bei Aufträgen von Menschen macht der Vermittler je Bieter ein **Probe-Anlegen** (`vermittlerKaeuferGrund`: `legeAngebotAn` plus die Prüfung des
  Annehmens `zusageHindernis`). Wer scheitert, ist kein Bieter, der nächste rückt nach; „Niemand beißt an“ nennt den Grund.
- **Fällt der Platz oder das Geld nachträglich weg,** verfällt das Angebot und der Vermittler sucht sofort neu (`erneuereVermittlerAngebote`:
  beim Öffnen der Seite, beim abgelehnten Annehmen und je Spieltag). Jede Ablehnung steht als Satz beim Vermittler (`vermittler-ablehnung.ts`).

## Anzeige

`VermittlerBieterWege.tsx`, eingehängt über `VerkaufsWege.tsx` (Verkaufsfenster, Kaderansicht, „Wer ihn will“). Selbst verhandeln nennt keine
Beträge: so kommen auf der Seite alle Preise aus einer Rechnung (Forderung links, Gebote rechts). Wer beim Vermittler bietet, steht in der Mitte
unter „Bietet“ und zählt als ernster Klub (`interesse-ansicht.ts`). „Chance in Worten“ ist eine Schätzung
(`vermittler-chance-wort.ts`), das Ergebnis kommt aus den Klubs.

## Stempel

`seasonState.vermittlerBieter`, nur neue Spiele, wirkt nur mit `interesseStufen`, Abfrage `vermittlerBieterRegel(gameState)`, Rückweg
`OLY_VERMITTLER_BIETER=alt`, Notbremse `alt-sofort`.

## Noch nicht gebaut (Konzept 4.2)

Sinkende Bindung des angebotenen Spielers, Antwort erst mit der nächsten Marktrunde.

## Prüfen

`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/zeige-vermittler.ts` (zehn Versuche auf einer Kopie, speichert nichts).

## Handschlag und Kaderplatz (27.12., nur neue Spiele mit diesem Stempel)

- **Ein Handschlag gilt** (`lib/market/handschlag.ts`): Lebt ein angenommenes Angebot eines Klubs unserer Ligen (oder die angenommene Auslandsofferte eines KI-Verkäufers) für einen Spieler, nimmt ein KI-Verkäufer kein anderes an (Ausland, Klub, Tausch), und kein später vereinbartes wird vorher bezahlt.
- **Der Käufer reserviert Platz, Ablöse und Gehalt** (Fund aus dem Testspiel 27.12.: ein zugesagter Verkauf platzte, weil der Käufer inzwischen andere geholt hatte). Angenommene Käufe zählen bei jedem weiteren Kauf mit (`handschlagKaeufe`, `handschlagGebunden`, `kaderMitZusagen`), für KI-Klubs und Menschen. Ein KI-Klub hält zusätzlich Platz und Geld für seine offenen Gebote an Menschen, bis diese geantwortet haben (`platzFuerNeuesGebot`).
- **Eine Zusage entsteht nur, wenn der Käufer sie halten kann** (`lib/market/handschlag-pruefung.ts`): von zwei Einigungen auf einen Platz kommt nur eine zustande; ein Mensch bekommt beim Annehmen den Grund genannt. Mit Menschen zuerst.
- **Geplatztes steht oben:** Postfach und „Seit der letzten Runde“ (Zeile „ist geplatzt“ mit Grund, `kiMarktRunden.geplatzt`).
- **Platzt ein vereinbarter Wechsel trotzdem,** bekommen beteiligte Menschen eine Postfach-Meldung mit Name und Grund (reine Meldung, gilt auch für alte Stände).
