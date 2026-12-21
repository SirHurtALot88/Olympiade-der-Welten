# Vorstand: Gehalt nach Einnahmen (Stempel `vorstandGehaltBasis`, 21.12.)

**Chris, 21.12. (wörtlich):** „Nur weil ich Geld habe, gebe ich doch nicht als Budget an, dass ich immer das Doppelte ausgeben kann von dem, was ich einnehme.“ und „Wenn ich 80 in Einnahme kalkuliere und dann 110 % habe, dann dürfte ich 88 ausgeben und nicht 130.“ Dazu: Stars dürfen ihre Forderung nur leicht senken (nicht 25 gegen 12 für gleich starke Spieler); freie Stars sollen bei reichen Schattenteams im Ausland unterkommen.

## Befund
Mehrsaisons-Test 21.12. (`/mnt/project-files/marktwert-test/mehrsaisons-tabelle-21-12.md`): Liga 1 zahlte in Saison 3 138 Gehalt bei 124 Einnahmen. Ursache in `berechneVorstandBudgetStand`: Basis des Gehaltstopfs = `max(erwarteter Sponsor, Zielgehalt)`, das Zielgehalt folgt der schon gezahlten Gehaltssumme (Kreis), TV-Geld, Tickets und Marketing zählten nicht, die Quote lag bei 75 bis 100 %, „Stars“ legte +10 % auf diese Basis.

## Regel (`lib/finance/gehalt-nach-einnahmen.ts`)
- **Nachhaltige Einnahmen** = `erwarteterSponsorFuerKaufplanung`: Ligageld (Sockel plus erwartetes Preisgeld), Sponsor-Garantie, Treuebonus, Tickets, Marketing, Medaillen, Farb-Anteil. Vor dem ersten Spieltag fest, wandert von Saison zu Saison langsam (keine Prämien, kein Verkaufserlös, keine Kasse).
- **Basis des Gehaltstopfs** = 76 % (`GEHALT_ZIELQUOTE`) der Einnahmen. Das Zielgehalt darf sie nur um 10 % (`GEHALT_ZIELGEHALT_TOLERANZ`) heben (Übergang, kein Dauerzustand). Die Vertrauensquote (75 bis 100 %) rechnet wie bisher auf dieser Basis.
- **Rahmen „Stars“ / „Großzügig“** rechnen ihren Aufschlag (+10 % / +5 %) auf die Einnahmen, nicht mehr auf den Topf. **Harte Sperre `GEHALT_HARTE_SPERRE` = 110 % der Einnahmen** für alle Zusätze zusammen (Rahmen, Sonderbudget, Umschichtung): 80 Einnahmen, höchstens 88 Gehalt.
- Käufe, Verlängerungen und Vertragslose laufen alle über `kaufRahmen` / `gehalt.frei`; sie scheitern damit am neuen Rahmen. Die Kaderpflicht-Freigabe (Plätze bis zum Pflichtkader) bleibt unberührt, ein spielfähiger Kader geht vor.
- Gehaltshöhen, Lohn-Regler und Forderung der Vertragslosen bleiben unberührt. Die Forderung sinkt über „Lernen am Markt“ höchstens bis 90 % des Grundgehalts (`lib/contracts/gehalts-markt.ts`, `untergrenze`), also nie mehr als 10 % für Stars wie für alle.

## Stempel
`seasonState.vorstandGehaltBasis`, **nur neue Spiele** (Marke `ursprung: "neu"`, Muster `lib/resolve/eigene-sponsoren.ts`), Rückweg `OLY_VORSTAND_GEHALT_BASIS=alt` ab dem nächsten gewerteten Spieltag, Notbremse `alt-sofort`. Abfrage nur `vorstandGehaltBasisAktivFuer(gameState)`.

## Messung
`OLY_VORSTAND_GEHALT_BASIS=alt|neu npx tsx scripts/miss-vorstand-gehalt.ts --bis-spieltag 10` (Arena-Vorlauf: `OLY_ARENA_CHROMIUM_EXECUTABLE=/opt/pw-browsers/chromium-1243/chrome-linux64/chrome`). Zahlen siehe PR.
