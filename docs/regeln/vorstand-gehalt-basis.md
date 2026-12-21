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

- **Auffüll-Deckel (21.12., gleicher Stempel):** Die Kaderpflicht-Freigabe quotenfrei gilt nur bis zum Pflichtkader (10). Die Plätze darüber bis Opt (Regel `plus2`, `bisOpt`) gaben das Gehalt zum Marktmedian aller Freien (7,8 C je Platz) über den Topf hinaus frei, unabhängig von den Einnahmen des Klubs, und der Zuschlag galt je Kauf, nicht für die Summe. Liga 2 (43 Einnahmen) kam so mit Kader 14,6 auf 67 Gehalt (156 %). Jetzt endet dieser Zuschlag an der harten Sperre (`KaderpflichtStand.auffuellDeckel` = 110 % der Einnahmen minus Gehaltssumme; `kaufRahmen().grenzeFuer` zieht das schon im Lauf Ausgegebene ab). Der Pflichtkader bleibt quotenfrei. Test `tests/auffuell-deckel-gehalt.test.ts`, Messskript `scripts/miss-liga2-gehalt.ts`.

## Stempel
`seasonState.vorstandGehaltBasis`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lib/resolve/eigene-sponsoren.ts`), Rückweg `OLY_VORSTAND_GEHALT_BASIS=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `vorstandGehaltBasisAktivFuer(gameState)`.

## Messung
`OLY_VORSTAND_GEHALT_BASIS=alt|neu npx tsx scripts/miss-vorstand-gehalt.ts --bis-spieltag 10` (Arena-Vorlauf: `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Zahlen siehe PR.
