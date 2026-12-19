# Käufer-Bewertung der KI-Teams, Scheibe KB1a (19.12.2026)

Konzept: `/mnt/project-files/transferwelt/gesamtkonzept.md` Abschnitt 8c, Bau-Reihenfolge Abschnitt 18 (Punkt 19); Zahlen aus dem Modell W1/W1b (Beschluss N12). Gerüst: `docs/regeln/verhandlung.md`, Richtpreis: `docs/regeln/abloese-modell.md` (P1a).

## Was es ist

Jedes KI-Team (nicht die Menschen) bietet für Spieler **fremder Teams** seinen eigenen Preis. Der Richtpreis (`abloeseFuer`) sagt nur, ab wann der Verkäufer zuhört; das **Gebot** ist die Sicht des Käufers.

- **Zahlungsbereitschaft ZB** = der Preis, bei dem `buyUtility` gerade so groß ist wie `stopUtility` (`lib/ai/organic-squad/utility.ts`, dieselbe Funktion wie beim heutigen KI-Kauf und bei der KI-Merkliste). Gesucht per Halbierung in [Richtpreis, Obergrenze]; dafür trägt `OrganicPlayerView` das neue Feld `preisAbloese` (nur der Kostenterm in `buyUtility` liest es, fehlt es, gilt `marketValue`, bit-gleich zu vorher).
- **Gebot** = Richtpreis + Eifer × Wissensgrad × (ZB − Richtpreis). **Eifer 0,35** allein, **0,80** im Wettstreit; danach heben die nicht Führenden in **Schritten von 5 % des Marktwerts** (mindestens 0,1 C) bis zur eigenen Grenze, höchstens 8 Runden. Der Sieger zahlt sein Gebot.
- **Deckel nach Marktwert-Stufe:** Stufen 7 bis 9 höchstens 2,5 × MW, 3 bis 6 höchstens 1,8 ×, 1 und 2 höchstens 1,5 ×. Die Stufe kommt aus dem Bracket des Verkaufsfaktors (`abloeseFuerMitStufe`).
- **Kaufbudget aus der Bilanz mit Reservierung:** Kasse − Rücklage (`economy.cashBuffer`), begrenzt vom freien Investitionstopf des Vorstands (`feeCap`); was in einem Gebot steckt, gilt als ausgegeben (`KbBudget`). **Höchstens 2 Gebote je Team und Abschluss**, nach Vorsprung des Kaufnutzens geordnet.
- **Nebel = eigener Scouting-Stand:** die Kandidaten kommen aus `buildOrganicDraftFrame` mit dem Wissensstand des Teams (`ki-nebel.ts`), kein Sonderwissen. Der **Wissensgrad** (**0,4 + 0,12 × Wissensstufe**, höchstens 1; ohne Nebel 1; PM-Entscheidung 19.12.: öffentliche Zahlen wie Marktwert, PP, Einsätze und Tabellen zählen als Grundwissen, gleiche Skala wie die Schatten-Klubs 0,4 bis 0,9) begrenzt den Aufschlag über dem Richtpreis, auch beim Nachbieten: wer den Spieler kaum kennt, bietet nur einen kleinen Aufschlag (Wissensgrad 0 hieße: höchstens den Richtpreis).
- Der Verkäufer darf nicht unter den Mindestkader fallen (grobe Vorstufe von „nicht zu haben“, die Verfügbarkeit mit Abgabedruck und Ersatz-Deckel ist KB1b).

## Wann und was es bewirkt

- **Gerechnet im Fenster-/Spieltagsabschluss, nie beim Klick:** nach dem mittleren Spieltag (Fenster zur Saisonmitte) und nach dem letzten (Saisonwechsel-Fenster), Hook `berechneKaeuferGeboteBeimAbschluss` in `lib/season/matchday-progress-service.ts` neben der KI-Merkliste. Eine Störung hält den Abschluss nie auf.
- **Wirkung heute: nur der Stand `seasonState.kiGebote`** (Gebote mit Betrag, Richtpreis, ZB, Wissensgrad, Mitbieter). **Gebucht wird nichts**: den Angebotsablauf (V1) und den Bieterwettstreit (V3) gibt es noch nicht, sie lesen diese Gebote später. Der heutige KI-Kauf (freie Spieler, Draft, Nachkauf) bleibt unverändert.
- Stempel `seasonState.kaeuferGebot` (`lib/resolve/kaeufer-gebot.ts`, **Standard neu seit 19.12.**, Rückweg `OLY_KAEUFER_GEBOT=alt`, nur Server). **Aktiv nur, wenn der Oberschalter `verhandlungNeuFuer` wahr ist UND dieser Stempel „neu“ ist** (`kaeuferGebotAktiv`). Ohne beides bleibt der Spielstand dieselbe Referenz.

## Wo es steht

- Reiner Kern ohne Spielstand: `lib/ai/kaeufer-gebot-kern.ts` (ZB-Suche, Gebot, Wettstreit, Budget, Deckel).
- Spielstand-Teil: `lib/ai/kaeufer-gebot.ts` (`berechneKaeuferGebote` rein, `aktualisiereKaeuferGebote` schreibt `kiGebote`, `kaeuferGeboteFensterNach`).
- Tests: `tests/kaeufer-gebot-kern.test.ts`, `tests/kaeufer-gebot-stempel.test.ts`. Probe: `OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-kaeufer-gebot.ts [--wissen-min 0.75]` (Abbild-Kopie, schreibt nichts).

## Befund der Probe am Live-Abbild (19.12., Spieltag 9 von 20)

- 19 Gebote von 13 Teams in unter einer Sekunde (je Team höchstens 2, 4 Wettstreite, keine Gebote über der Kasse, keine über 2,5 × MW).
- **Die KI kennt fast nichts** (Wissensstufe 0 bei rund 2.950 von 2.980 Spielern, Büro 0), daher gilt das Grundwissen 0,4: Gebot ÷ Richtpreis Median **1,12** (Ø 1,29, höchstens 2,68), Gebot ÷ MW Median 0,35, höchstens 0,64; 19 Gebote von 12 Teams. Mit Wissensgrad 1 für alle (Obergrenze) wären es rund 1,5 im Mittel. Vor der Anpassung (Wissensgrad = Stufe ÷ 5 = 0) lag jedes Gebot genau beim Richtpreis.
- **Der Richtpreis selbst liegt bei etwa 0,3 × MW** (Startverträge laufen 1 Jahr, Vertragsfaktor) und ist damit der Engpass für die Zielbänder (Ablöse ÷ MW, Mittelfeld 0,6 bis 1,5): das ist die Aufgabe von P1b (Normierung, Modell N12: Vertrag flach, Bracket × 0,5, Abgabedruck nur Überzählige), nicht von KB1a. Die Zielbänder werden erst mit P1b zusammen messbar.

## Offen

- Wissensgrad-Skala (0,4 + 0,12 × Stufe) nach Chris' Blick tunen; mehr KI-Scouting hebt die Gebote weiter.
- KB1b: Verfügbarkeit (zu haben / Aufpreis / nicht zu haben), Ersatz-Deckel, Gelegenheitskauf, Abgabedruck. V1/V3 buchen die Gebote. Schatten-Klubs erst mit T7.
- Menschliche Verkäufer bekommen noch keine Meldung zum Gebot (kommt mit V1).
