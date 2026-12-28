# Auslandsmarkt: mehr Gehalt, Kauf nach Rolle, Angebote am Saisonwechsel

Stempel `seasonState.auslandMarkt`, nur neue Spiele, Rückweg `OLY_AUSLAND_MARKT=alt`, Notbremse `alt-sofort`. Abfrage `auslandMarktAktivFuer(gameState)` (`lib/resolve/ausland-markt.ts`).

## Chris' Vorgaben (22.12.)

- „Er würde nur wechseln wenn er deutlich mehr verdient, und bei dem niveau müsste er das ja auch locker bekommen.“
- „Manchmal muss man ja auch mal in der Breite schauen.“
- „Der Lohnregler sollte gerade in Aurelien teurer sein! und in dem anderen Land auch etwas teurer und den 2 schwachen dann günstiger.“
- „KI darf nur das sehen was ein Spieler auch sehen darf.“

## Zustimmung des Spielers (`lib/market/spieler-zustimmung.ts`)

Gemeinsame Funktion ohne eigene Stempel-Abfrage, gedacht für alle Richtungen (bei uns, ins Ausland, zu uns).

- Ja nur ab `WECHSEL_AUFSCHLAG_MIN` (15 %) über dem heutigen Gehalt; nach oben offen.
- Ausnahmen: Moral unter 40, Einsätze unter 20 % der gebuchten Spieltage (ab 5 Spieltagen), Gehalt über 0,4 × Marktwert.

## Gebot des Auslandsklubs

`Gehalt = max(normale Forderung × Lohnfaktor des Landes, heutiges Gehalt × 1,15)`. Wer das nicht bezahlen kann, bietet nicht. Gebucht wird genau dieses Gehalt; es bleibt bis
Vertragsende stehen (`SchattenVertrag.f`, der Jahresabschluss gleicht es nicht an die Auslandsformel an).

- Normale Forderung: `lib/contracts/normale-forderung.ts` (Grundforderung, Gehaltskurve, Aufschläge ohne Teambezug).
- Lohnfaktor je Land: `lib/schatten/lohn-land.ts`, heute überall 1. Die Zahlen legt der Thread „Ausland nach denselben Regeln spielen lassen“ fest.
- Spieler, die schon im Ausland sind, werden nicht angehoben.
- Wer bei seinem Klub ersetzt und weiterverkauft wird, braucht keinen Aufschlag (er verliert seinen Platz), verdient beim neuen Klub aber nie weniger als vorher.
- Vertragslose (Vertrag ausgelaufen) haben keine Untergrenze.

## Kauf nach Rolle (`lib/schatten/kauf-rolle.ts`)

Ersetzt für Aurelien und Solmara die Regel „mindestens 90 % vom Schnitt der besten sechs“.

- Stamm: mindestens so gut wie der Schwächste der besten sechs. Volles Angebot.
- Breite: besser als der Schwächste im Kader, oder Kader unter 12. Kein Aufschlag auf den Preis, Angebot zählt bei der Wahl 0,85.
- Bruma und Vesta: unverändert (dort begrenzt das Geld).

Werte fremder Spieler liest der Auslandsklub an einer Stelle: `lib/schatten/fremde-werte.ts` (heute der wahre Marktwert).

## Fenster zum Saisonwechsel

Nach dem Handel in der Liga: KI-Klubs kaufen im Ausland (`fuehreAuslandsKaufRunde`), dann eine Angebotswelle an unsere Spieler (`fuehreAuslandsWechselFensterAus`), eigene Zählung je
Fenster. Ein KI-Klub gibt dort einen Spieler der besten sechs nicht schon deshalb ab, weil nur noch ein Vertragsjahr läuft.

## Nicht enthalten

Spezialisten (POW, SPE, MEN, SOC), Talente als eigene Rolle, Umbruch der Topklubs, Lohnfaktoren, Scouting-Schätzung, Zustimmung im Handel zwischen unseren Klubs.

## Die Abfindung zählt beim Kauf mit (Stempel `kaufMitAbfindung`, 28.12.)

Anlass: Wirtschaftstest 28.12. Am Saisonende S1 zahlte das Ausland 1.473 C Abfindungen für 177 Auflösungen (1.190 C aus der Handelsrunde). Die Kaufprüfung rechnete die Abfindung nicht mit; die Hälfte dieser Käufe brachte weniger als 15 % mehr Marktwert.

- Ablöse (bzw. Handgeld) **plus Abfindung** für den Abgegebenen müssen bezahlbar sein.
- Der Zugewinn an Marktwert (Neuer minus Abgegebener) muss die Abfindung (bei Freien samt Handgeld) decken.
- Findet sich ein Käufer für den Abgegebenen, fällt keine Abfindung an. Findet sich keiner zum Handelspreis, wird er zum Reservisten-Preis angeboten.
- Verleihen statt auflösen gibt es zwischen Auslandsklubs nicht (nicht gebaut).

Gilt ab dem Saisonwechsel (neue Spiele ab Saison 1), Rückweg `OLY_KAUF_MIT_ABFINDUNG=alt`.
