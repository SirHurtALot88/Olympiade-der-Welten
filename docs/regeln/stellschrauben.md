# Stellschrauben-Register (Chris, 20.12.)

Für große Systeme (Konjunktur, Marketing, Fans, Preise, Gehalt, Entwicklung, Geldkraft) gibt es **Master-Schrauben**: je eine Zahl mit Neutralwert 1,0
und genau einer Austrittsstelle im Code. Wer rebalancen will, schaut zuerst hier, nicht in die Dutzende Einzelzahlen. Konzept und Begründung:
`/mnt/project-files/stellschrauben/konzept-20-12.md`.

## Regeln

- **Quelle ist `lib/stellschrauben/register.ts`.** Die Tabelle unten wird daraus erzeugt (`npx tsx scripts/stellschrauben-liste.ts --schreiben`), nie von Hand pflegen.
- **Tag `// @stellschraube <id>`** steht als Zeilenende-Kommentar genau an der Austrittsstelle (`grep -rn "@stellschraube" lib`). Status `geplant` = noch keine einzelne Stelle, dann darf es keinen Tag geben.
- **Wächter** `tests/stellschrauben-register.test.ts`: jeder angeschlossene Eintrag hat genau einen Tag in der genannten Datei, jeder Tag steht im Register, die Tabelle hier ist aktuell.
- **Neutral = 1,0 = bitgleich** (Fingerabdruck und Benchmarks dürfen sich beim Einbau nicht bewegen). **Keine Deckel** (Chris 20.12.): Schrauben sind Multiplikatoren, keine Kappen.
- **Wert im Spielstand, nie `process.env` am Rechenweg** (Regel-Stempel-Muster, `docs/regeln/regel-stempel-vorlage.md`). Stand S1: der Wert existiert noch nicht, das Register ist nur Ordnung.
- **Kopplung beachten:** Der Sponsor-Topf ist Kosten minus Einnahmen. Mehr Marketing oder Tickets senkt den Sponsor, das Liga-Vermögen bleibt nahezu gleich.
- **Nach jedem Drehen messen** (Spalte Messung), teure Läufe am echten Spiel nur nach Chris' Ja. Neue große System-Schraube: Eintrag im Register, Tag setzen, Tabelle erneuern.

## Stand und nächste Scheiben

- S1 (dieses Register, Tags, Wächter): gebaut.
- S2: `seasonState.stellschrauben`, `stellschraubeFuer(gameState, id)`, Wirkung ab dem nächsten Saisonwechsel, Rückweg `OLY_STELLSCHRAUBEN=aus`; zuerst `wirtschaft.konjunktur`, `marketing.ertrag`, `fans.wachstum`.
- S3: Gehalt, Preise, Handgeld, Entwicklung, Geldkraft anschließen (je mit Benchmark), `arena.ertrag` auf eine Stelle zusammenziehen, kleine Übersicht in der Admin-Seite.

## Tabelle

<!-- stellschrauben:start (erzeugt mit npx tsx scripts/stellschrauben-liste.ts --schreiben) -->
| id | Tag im Code | Name | 1,0 = neutral, darueber heisst | Austritt | Koppelt mit | Wann drehen | Messung |
|---|---|---|---|---|---|---|---|
| `wirtschaft.konjunktur` | ja | Konjunktur (Weltwirtschafts- und Salary-Faktor) | Ueber 1,0 = staerkere Ausschlaege des Saisonfaktors (heute Wuerfel 0,82 bis 1,24), unter 1,0 = ruhigere Konjunktur. | `lib/resolve/sponsor-regel.ts` (einnahmenFaktorFuer) | Sponsor (Elastizitaet 1), Marketing (0,8), Tickets (0,6); Medaillen und Ziele bleiben konstant; der Sponsor-Topf folgt den Gehaeltern. | Liga insgesamt zu reich oder zu arm, Kassen schaukeln zu stark von Saison zu Saison. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `marketing.ertrag` | ja | Marketing-Ertrag | Ueber 1,0 = mehr Marketing-Geld an der Kasse (Teammarke und Team-Anteile), Werbegeld und Moral bleiben. | `lib/marketing/marketing-team.ts` (ansKasse) | Der Sponsor-Topf ist Kosten minus Einnahmen: mehr Marketing senkt den Sponsor, das Liga-Vermoegen bleibt nahezu gleich. | Marketing traegt zu wenig oder zu viel zum Teameinkommen bei, Schere reich/arm. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `fans.wachstum` | ja | Fan-Wachstum | Ueber 1,0 = Fanzuwachs und -verlust je Spieltag und Saisonende groesser. | `lib/arena/fan-modell.ts` (wendeFanGruendeAn) | Fanbasis -> Ticket- und Dauerkartengeld, Stimmung, Marketing-Reichweite. | Fanbasen bewegen sich zu traege oder zu wild, Spitze und Unterbau laufen auseinander. | `npx vitest run tests/fan-modell*.test.ts --pool=forks --maxWorkers=2` |
| `arena.ertrag` | geplant | Arena-Ertrag (Tickets, Dauerkarten) | Ueber 1,0 = mehr Ticket- und Dauerkartengeld. | `lib/arena/arena-stand.ts` (mehrere Aufrufe von einnahmenFaktorFuer(…, "arena") (arena-stand, arena-guv); fuer S2 erst auf eine Stelle zusammenziehen) | Sponsor sinkt automatisch (Topf), Fanbasis steuert die Nachfrage. | Stadion zu lukrativ oder Ausbau lohnt sich nie. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `gehalt.index` | geplant | Welt-Lohnindex | Ueber 1,0 = alle Gehaelter teurer (Gehalt = Forderung x Index fuer alle Klubs der Welt). | `lib/resolve/gehalts-modell.ts` (noch offen: Rechenstelle der Forderung (Wirtschaftssystem-Scheibe, docs/regeln/wirtschaftssystem-welt.md)) | Sponsor-Topf (= Gehaelter), Ruecklage, Kadergroesse, Kaufkraft. | Gehaltsbudget-Anteil der Teams ausserhalb 72 bis 84 %. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `transfer.preise` | ja | Abloese-Preise | Ueber 1,0 = alle Abloesen teurer (Richtpreis und Gebote). | `lib/market/abloese-modell.ts` (abloeseFuerMitStufe) | Handgeld, Raten, Kaeufer-Gebot (KB1a), Auslandspreise, Kassen der Verkaeufer. | Abloese durch Marktwert geteilt zu hoch oder zu niedrig, zu wenig oder zu viele Wechsel. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `transfer.handgeld` | ja | Handgeld | Ueber 1,0 = Handgeld-Staffel hoeher. | `lib/contracts/handgeld.ts` (berechneHandgeld) | Kassen von Kaeufern, Bietgefechte, Verlaengerungsquote. | Teams koennen sich keine Neuen leisten oder verschleudern die Kasse. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `entwicklung.tempo` | ja | Entwicklungs-Tempo | Ueber 1,0 = Spieler entwickeln sich je Saison schneller (Liga-Thermostat und Korridor ziehen mit). | `lib/training/entwicklung-neu.ts` (entwicklungsParameterFuer) | Marktwert, Gehaltsforderung, Alter und Abbau; Korridor Liga-Schnitt -1 bis +1. | Liga-Schnitt der Netto-Entwicklung ausserhalb des Korridors, Spitze zu schwach oder zu stark. | `npx tsx scripts/prognose-entwicklung.ts` |
| `welt.geldkraft` | ja | Geldkraft der Kontinente | Ueber 1,0 = Kaufkraft und Einnahmen eines Kontinents hoeher (je Kontinent ein Wert). | `lib/schatten/schatten-parameter.ts` (GELDKRAFT) | Einnahmen und Gehaltsrahmen der Auslandsklubs, Auslandsangebote, Preise. | Auslandsklubs horten Kasse oder bluten aus, Schere AUR/VES zu gross oder zu klein. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `welt.ligaschere` | ja | Schere Liga 1 zu Liga 2 je Land | Naeher an 1 = Liga 2 bekommt mehr vom selben Topf (0,5 = 2:1, 0,625 = 2:1,25, 0,75 = 2:1,5); die Summe je Land bleibt. | `lib/resolve/geld-verteilung.ts` (GELD_VERTEILUNG.liga2Anteil) | Gehaltsrahmen beider Ligen (Ausland), Staerke der Liga 1 der schwachen Laender gegen unsere Liga. | Liga 2 kommt mit den Gehaeltern nicht hin, waehrend Liga 1 Geld hortet. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `bau.puffer` | ja | Geldpuffer der KI vor dem Bauen | Hoeher = KI-Klubs bauen erst mit mehr Geld auf dem Konto, kleine Klubs seltener. | `lib/resolve/geld-verteilung.ts` (GELD_VERTEILUNG.bau.pufferMin) | Gebaeude-Ausgaben, Unterhalt, Kassen der kleinen Klubs. | Kleine Klubs bauen sich leer oder niemand baut mehr. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
| `bau.ausland` | ja | Ausbau der Auslandsklubs: Anteil des Baugelds je Saison | Hoeher = reiche Auslandsklubs bauen schneller und horten weniger. | `lib/resolve/geld-verteilung.ts` (GELD_VERTEILUNG.ausland.jahresAnteil) | Kassen im Ausland, Unterhalt, Transferbudget der Auslandsklubs. | Auslandsklubs horten weiter oder haben kein Geld mehr fuer Spieler. | `npx tsx scripts/wirtschafts-benchmark/lauf.ts` |
<!-- stellschrauben:ende -->
