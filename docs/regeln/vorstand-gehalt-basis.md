# Vorstand: Gehalt nach Einnahmen (Stempel `vorstandGehaltBasis`, 21.12.)

**Chris, 21.12. (wörtlich):** „Nur weil ich Geld habe, gebe ich doch nicht als Budget an, dass ich immer das Doppelte ausgeben kann von dem, was ich einnehme.“ und „Wenn ich 80 in Einnahme kalkuliere und dann 110 % habe, dann dürfte ich 88 ausgeben und nicht 130.“ Dazu: Stars dürfen ihre Forderung nur leicht senken (nicht 25 gegen 12 für gleich starke Spieler); freie Stars sollen bei reichen Schattenteams im Ausland unterkommen.

## Befund
Mehrsaisons-Test 21.12. (`/mnt/project-files/marktwert-test/mehrsaisons-tabelle-21-12.md`): Liga 1 zahlte in Saison 3 138 Gehalt bei 124 Einnahmen. Ursache in `berechneVorstandBudgetStand`: Basis des Gehaltstopfs = `max(erwarteter Sponsor, Zielgehalt)`, das Zielgehalt folgt der schon gezahlten Gehaltssumme (Kreis), TV-Geld, Tickets und Marketing zählten nicht, die Quote lag bei 75 bis 100 %, „Stars“ legte +10 % auf diese Basis.

## Regel (`lib/finance/gehalt-nach-einnahmen.ts`)
**Chris, 21.12. (wörtlich, gekürzt):** „Bei Sponsoren rechnen die ja mit, das ist ein großer Betrag, der ist einkalkuliert, genauso wie die TV-Gelder. Davon gibst du bei normalem Vertrauen quasi 100 % frei. Fan- und Marketing-Einnahmen sind ein automatisches Plus, das du als Puffer nutzen kannst. Bei 110 % wird schon was davon angezapft. Das Minus entsteht eigentlich nur, wenn die Teams ihre Ziele nicht erreichen, weil sie dann weniger TV- und Sponsorgelder bekommen.“ (Grund: nicht horten, sonst bleiben wir schwächer als die starken Auslandsligen; ein Team darf auch mal in eine Krise.)

- **Feste Einnahmen** = `erwarteterSponsorFuerPlanung`: Ligageld (Sockel plus erwartetes Preisgeld nach erwartetem Platz), Sponsor-Garantie bzw. feste Sponsoren, Treuebonus. Vor dem ersten Spieltag fest. **Puffer (zählt nicht zur Basis):** Tickets/Fans, Marketing, Medaillen, Farb-Anteil (`planbareEinnahmenFuer`, nur Anzeige und Messung).
- **Basis des Gehaltstopfs** = 100 % (`GEHALT_ZIELQUOTE`) der festen Einnahmen. Das Zielgehalt darf sie nur um 10 % (`GEHALT_ZIELGEHALT_TOLERANZ`) heben (Übergang, kein Dauerzustand). Die Vertrauensquote (75 bis 100 %) rechnet wie bisher auf dieser Basis (Vertrauen unter normal gibt weniger frei).
- **Rahmen „Stars“ / „Großzügig“** rechnen ihren Aufschlag (+10 % / +5 %) auf die festen Einnahmen. **Harte Sperre `GEHALT_HARTE_SPERRE` = 110 % der festen Einnahmen** für alle Zusätze zusammen (Rahmen, Sonderbudget, Umschichtung): 80 feste Einnahmen, höchstens 88 Gehalt; die letzten 10 % trägt der Puffer.
- Käufe, Verlängerungen und Vertragslose laufen alle über `kaufRahmen` / `gehalt.frei`; sie scheitern damit am neuen Rahmen. Die Kaderpflicht-Freigabe (Plätze bis zum Pflichtkader) bleibt unberührt, ein spielfähiger Kader geht vor.
- Gehaltshöhen, Lohn-Regler und Forderung der Vertragslosen bleiben unberührt. Die Forderung sinkt über „Lernen am Markt“ höchstens bis 90 % des Grundgehalts (`lib/contracts/gehalts-markt.ts`, `untergrenze`).
- **Vorher (PR #2821):** Basis 76 % aller planbaren Einnahmen (inklusive Fans, Marketing, Medaillen). Gleicher Stempel, nur neue Zahlen; Spielstände, die schon `neu` tragen, rechnen ab dem nächsten Rechenvorgang nach der neuen Regel (die Regel steckt im Code, nicht im Stempelwert).

## Stempel
`seasonState.vorstandGehaltBasis`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lib/resolve/eigene-sponsoren.ts`), Rückweg `OLY_VORSTAND_GEHALT_BASIS=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `vorstandGehaltBasisAktivFuer(gameState)`.

## Messung
`OLY_VORSTAND_GEHALT_BASIS=alt|neu npx tsx scripts/miss-vorstand-gehalt.ts --bis-spieltag 10` (Arena-Vorlauf: `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Zahlen siehe PR.

## Dynamische Quote mit Boost (Marke `quote: "dynamisch"`, 21.12.)
**Chris, 21.12. (wörtlich, gekürzt):** „Wenn Budget da ist bzw. viel Cash vorhanden und Reserve gedeckt, darf der Vorstand mehr freigeben. 110 % ist dann nicht das absolute Maximum, sondern das vorläufige. Bis zu 50 % mehr (40 → 60, Liga 1 80 → 120), um richtig anzugreifen. Dann haben wir Kürzungen und Boosts.“ und „Das Budget ergibt sich aus dem, was man einnimmt, und einem Teil des Cashs auf dem Konto.“

- **Modul** `lib/finance/vorstand-quote-dynamisch.ts` (reine Funktion `berechneQuote`, Einfrieren `friereVorstandQuoteEin`, Anschluss `stempleVorstandGehaltBasisMitQuote` in den Lade- und Spieltag-Ketten). Quote je Team im Spielstand: `seasonState.vorstandQuote[teamId]`, **zum Saisonstart eingefroren** (gezeigt = gebucht), ab Saison 2.
- **Zielquote** = 100 + Vertrauen (−30 bis +5) + Kassenpolster (±10) + Betriebsergebnis der Vorsaison (±10) + GM-Typ (±5, Finanzwert der Identität) + Ehrgeiz (±5) + Weltwirtschaft (±5), begrenzt auf 75 bis 110. **Kasse unter der Rücklage: höchstens 90.** Feste Einnahmen um mehr als 10 % gefallen: Abschläge aus Vertrauen und Ergebnis nur zur Hälfte.
- **Boost (Quote über 110):** nur für gesunde Teams (Basis-Ziel ab 105, Vertrauen ab 5, feste Einnahmen nicht eingebrochen). Grenze `boostGrenzeFuer`: Mehrbetrag über den festen Einnahmen höchstens **0,5 × Puffer + Polster ÷ 2** (das Polster über der Rücklage reicht für 2 Saisons), nie über **150 %**. Wie viel davon freigegeben wird, bestimmt die Angriffslust: ehrgeizig und drängend 100 %, normal 50 %, bescheiden und sparsam 0 %.
- **Dämpfung:** ±10 Punkte je Saison. Der Boost über 110 % verfällt dagegen sofort, sobald das Team nicht mehr gesund ist oder das Polster ihn nicht mehr trägt (immer gedeckelt, nie auf Pump).
- **Wirkung:** Gehaltstopf = Quote × feste Einnahmen (über 100 % ohne die 10 %-Toleranz des Zielgehalts), die harte Sperre folgt der Quote (mindestens 110 %). Hebel des Budget-Gesprächs verschieben die Quote um denselben Abstand wie die Vertrauensstufe, bleiben aber unter der Boost-Grenze. **Nur Gehalt:** die Ablöse-Quote bleibt die Vertrauensstufe.
- **Stempel:** Marke in `seasonState.vorstandGehaltBasis.quote`, **nur neue Spiele** (laufende Spiele bleiben bei der Vertrauensquote), Rückweg `OLY_VORSTAND_QUOTE=alt` (neue Spiele ohne Marke), Notbremse `alt-sofort`. Abfrage nur `vorstandQuoteDynamischAktivFuer(gameState)`.
- **Rechenmodell** (kein Saisonlauf): `npx tsx scripts/rechne-vorstand-quote.ts`. Tests: `tests/vorstand-quote-dynamisch.test.ts`, `tests/vorstand-quote-stand.test.ts`.
- **Offen / Annahmen:** GM-Typ und Ehrgeiz aus `finances` und `ambition` der Identität (hoher Finanzwert = sparsam); Betriebsergebnis = Kassenänderung ohne Transfers (Saison 2 ohne Vorsaison = 0); die Vorschau der nächsten Saison (`vorausschau`) rechnet noch mit der Vertrauensstufe. Kein Messlauf ohne Chris' Ja.
