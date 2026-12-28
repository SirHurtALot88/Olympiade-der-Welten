# Direktkauf beim Auslandsklub (22.12.2026, Stempel `auslandDirektkauf`)

**Chris, wörtlich (22.12.):** „Man soll ja Spieler direkt bei Auslandclubs kaufen.“ und „Der Transfermarkt ist niemals dazwischen bei Verhandlungen. Der Spieler wechselt dann ja zur Saisonmitte oder zum Saisonende sofort zum anderen Club.“ Außerdem: „Im Ausland gelten natürlich immer dieselben Regeln, auch was Direktwechsel angeht.“

## Regel

- Der Auslandsklub ist im Angebots-Vorgang (`docs/regeln/angebote.md`) ein Verkäufer wie unsere Teams: Gebot, Antwort des Klubs, Gespräch mit dem Spieler, Vollzug im Fenster. Kein zweites Fenster.
- Ablöse an die Klubkasse (bei Raten und Klauseln auch später), der alte Vertrag endet, niemand zahlt den Restvertrag. Der Spieler ist dazwischen nie vereinslos und steht nie auf dem freien Markt.
- Derselbe Richtpreis wie bei unseren Teams; der Klub gibt niemanden ab, wenn er am Mindestkader ist. Fremde Werte bleiben verdeckt wie bei Spielern unserer KI-Teams.
- **Einigung bis zum Fenster geschützt:** Ist die Ablöse vereinbart (`angenommen`), darf die Auslandswelt den Spieler weder verlängern lassen noch verkaufen, entlassen oder ersetzen (`mitVorgemerktenGesichert`). Am Saisonende zahlt der Klub sein Gehalt weiter, ein auslaufender Vertrag läuft bis zum Fenster.
- Stempel nur für neue Spiele, Rückweg `OLY_AUSLAND_DIREKTKAUF=alt`, Notbremse `alt-sofort`.

## Stellen

- Kern `lib/market/ausland-direktkauf.ts`: `sichtFuerVerein`/`sichtFuerSpieler` zeigen den Klub als Team mit Kader, **nur zum Rechnen und Anzeigen, nie speichern**. Gebucht wird in `schattenWelt`.
- Buchung im Kaufweg: `executeLocalTransfermarktBuy` mit `auslandKlubId`; Kontobuch-Art `kauf_ausland` (Umlauf).
- Einstieg in der Oberfläche: Spielerlisten des Auslands (Saisonstand, Liga-Beste) öffnen das Spielerprofil, dort „Angebot machen“.
- Tests `tests/ausland-direktkauf.test.ts`, `tests/ausland-direktkauf-stempel.test.ts`.

## KI-Klubs (Stempel `kiDirektAusland`, 22.12.)

**Chris, 22.12.:** Direkter Kauf gilt für alle Wechsel, „sowohl unter den Clubs bei uns oder mit den Clubs im Ausland“; der Transfermarkt ist nie dazwischen.

- Unsere KI-Klubs bieten bei Auslandsklubs über denselben Angebots-Vorgang wie der Mensch. Die Spieler der Auslandsklubs sind zusätzliche Ziele der Käufer-Rechnung (`lib/market/ki-direkt-ausland.ts`, `auslandsZiele`); wen, für wie viel und wie oft entscheidet die Rechnung (`kaeufer-gebot.ts`, mit `mehrWechsel`).
- **Eigene Runde:** erst handeln die 40 Teams untereinander (die Käufer-Rechnung sieht das Ausland nicht), danach laufen die Gebote ins Ausland mit dem, was an Geld und Kaderplatz übrig ist (`lib/ai/ki-ausland-runde.ts`).
- **Laufzeit:** je Block wird der Spielstand einmal geschrieben statt bei jeder Buchung (`lib/persistence/gesammelt-speichern.ts`, gilt für alle Spielstände, Ergebnis gleich).
- Gekoppelter Abgang beim Kauf im Ausland: nie zurück an den Auslandsklub, sondern an einen dritten KI-Klub oder gegen Abfindung.
- Auslandsklubs kaufen bei uns mit Angeboten (`lib/schatten/auslands-angebote.ts`), untereinander im Auslandshandel (`mehr-wechsel.md`).
- **Mutige Auslandsklubs** (Chris, 22.12.: „gerade von auslands teams erwarte ich aggressiveres bieten“, „die Wirtschaft muss nur in sich geschlossen sein“): je Welle bis 24 Angebote, je Team bis 3 Verkäufe und 6 Angebote je Saison, Spieler der besten 70 %, erstes Gebot mindestens 1,1 × Marktwert, nach Absage zweimal +15 % (bei unseren Menschen als neues Angebot „legt nach“, für die Moral zählt nur die letzte Absage). Kein Deckel für Liga und Volumen; bezahlt wird nur aus der Kasse des Klubs. Zahlen: `AUSLAND_MUT` in `schatten-parameter.ts`.
- **Gehalt bei Wechsel zur Saisonmitte** (Fehlerbehebung, gilt für Mensch und KI): unsere Teams zahlen je Spieltag, Auslandsklubs am Saisonende das volle Jahr. Beim Wechsel zahlt der abgebende Auslandsklub seinen gespielten Anteil noch selbst, der kaufende bekommt ihn zurück (`lib/schatten/gehalt-anteil.ts`).
- **Mindestkader:** kein KI-Klub fällt beim Verkauf darunter. Verkauft der Mensch selbst, bleibt es erlaubt, das Postfach warnt („Danach hast du nur N Spieler …“).
- Im Verhandlungsfenster steht „Der Vorstand gibt nicht genug frei, der Wechsel scheitert im Fenster“, auch im Verlauf.
- Stempel nur für neue Spiele, Rückweg `OLY_KI_DIREKT_AUSLAND=alt`, Notbremse `alt-sofort`. Tests `tests/ki-direkt-ausland.test.ts`, `tests/ki-direkt-ausland-stempel.test.ts`.

## Gemeinsamer Markt zur Saisonmitte (Stempel `gemeinsamerMarkt`, 28.12.)

**Chris, 28.12.:** „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“

- **Befund** (Lauf 28.12.): im Winter kaufte unsere KI praktisch nichts im Ausland. Die Auslandsrunde lief bei vollen Kadern (37 von 39 Klubs ab 16) und brachte
  null Gebote; die Verkäufe ans Ausland (55 Spieler) kamen erst danach, und Geld und Plätze nutzte niemand mehr.
- **Neu:** zur Saisonmitte rechnet die KI erst **nach** den Verkäufen ans Ausland, Liga und Ausland in einer Rechnung (`fuehreWinterMarktRunde`, `lib/ai/ki-ausland-runde.ts`).
- **Preis vorher fragen** gilt auch beim Auslandsklub (wie bei uns, `ki-marktrunden.md`), auch in den Kaufrunden im Sommer.
- Kein Kaufzwang, keine Quote, kein Deckel. Laufende Spiele schalten erst beim Saisonwechsel um; Rückweg `OLY_GEMEINSAMER_MARKT=alt`.

## Gleicher Preis für Ausland und Liga (Stempel `auslandPreisGleich`, 28.12.)

**Chris, 28.12.:** „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“

- **Befund:** ein Liga-Klub zahlt für Stammkräfte den Aufschlag der Wichtigkeit (bis zur Obergrenze, `verhandlung.md`). Gegenüber dem Ausland zählte dieser Aufschlag höchstens
  1,15-fach, und ab Platz 7 nach Marktwert nahm die KI jedes Angebot.
- **Neu:** für Stammkräfte, Leistungsträger und die besten sechs nach Marktwert verlangt die KI (und ein delegiertes Team) vom Ausland mindestens denselben Preis wie von
  einem Liga-Klub (`verkaeuferPreis`), nie über die Obergrenze. Der Mindestkader gilt für alle Spieler wie in der Liga.
- **Unverändert:** auslaufender Vertrag und Kasse im Minus (dann geht er wie bisher), gelistete, freigegebene und überzählige Spieler. Für Stammspieler darf das Ausland seit
  der Entscheidung vom 28.12. bis zum 1,6-Fachen bieten (`schatten-welt.md`), sonst bleibt sein Höchstgebot. Kein Verkaufsverbot, keine Quote.
- Laufende Spiele schalten erst beim Saisonwechsel um; Rückweg `OLY_AUSLAND_PREIS_GLEICH=alt`.

## Noch nicht gebaut

- Einigung mit dem Spieler vor Vertragsende ohne Ablöse (eigener Bau).

**Offene Stelle (22.12.):** Spieler im letzten Vertragsjahr kann man im Ausland noch mit Ablöse kaufen, weil der Mensch sie dort nicht direkt ansprechen kann (der Vorvertrag kennt nur Spieler in unseren Kadern). Sobald das Ansprechen im Ausland gebaut ist, fällt das Gebot wie bei uns weg. Bis dahin darf `nurNochAbloesefrei` (#2952) Auslandsklubs nicht erfassen.
