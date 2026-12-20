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
- V1/V3 buchen die Gebote. Schatten-Klubs erst mit T7. KB1b steht unten.
- Menschliche Verkäufer bekommen noch keine Meldung zum Gebot (kommt mit V1).

## KB1b: Verfügbarkeit, Ersatz-Deckel, Gelegenheitskauf, Abgabedruck (19.12.2026)

Konzept Abschnitt 8c („Verfügbarkeit und Ersatz“, Chris 18.12. 23:19 und 23:24). **Eigener Unterstempel `seasonState.kaeuferVerfuegbarkeit`** (`lib/resolve/kaeufer-verfuegbarkeit.ts`, **Standard alt**, Rückweg `OLY_KAEUFER_VERFUEGBARKEIT=alt`, nur Server). Wirkt nur, wenn zugleich `kaeuferGebot` neu UND `OLY_VERHANDLUNG=neu` gelten (`kaeuferVerfuegbarkeitAktiv` in `lib/ai/kaeufer-gebot.ts`). Ist er aus, rechnet KB1a bit-gleich wie vorher (Probe mit `--ohne-kb1b` zeigt dieselben 19 Gebote). **Alles wird im Abschluss gerechnet, nie beim Klick; gebucht wird weiter nichts** (Wirkung nur `seasonState.kiGebote`, jetzt mit den Feldern `verfuegbarkeit`, `gelistet`, `listeAuto`, `abgabedruck`, `richtpreisNormal`, `gelegenheit`, `ersatzGrenze` am Gebot und `gelegenheitTeams` am Stand).

**Zahlen sind Startwerte, nicht gemessen** (Konstanten oben in `lib/ai/kaeufer-verfuegbarkeit-kern.ts`).

- **Verfügbarkeit** (Spielstand-Teil `lib/ai/kaeufer-verfuegbarkeit.ts`, je Verkäufer-Team einmal gerechnet und gemerkt):
  - **zu haben:** auf der Transferliste (TL1, `seasonState.transferliste`, defensiv gelesen: fehlt das Feld, ist niemand gelistet) oder von einer **KI mit Abgabedruck über 0,5 im Lauf selbst gelistet** (`listeAuto`; die Transferliste TL1 muss diesen Eintrag später selbst übernehmen, KB1b schreibt keine Liste). Preis = der Richtpreis der Ablöse (P1b) **unverändert**: der **Abgabedruck steckt dort schon drin** (`abgabedruckImKader`, `abgabedruckUeberzaehlig` in `lib/market/abloese-modell.ts`: Überzählige gegen Wunschkader und Maximum, Abschlag `0,90 − 0,40 × A`, Boden 0,25 × MW). KB1b rechnet **keinen zweiten Abschlag** und liest nur A, um die KI-Eigenliste (A > 0,5) zu bestimmen. Die Liste allein senkt den Preis nicht (Modell N12).
  - **nur mit Aufpreis:** nicht gelistet, Richtpreis **ohne** Abgabedruck (zweiter Aufruf von `abloeseFuerMitStufe` mit `abgabedruck: 0`, der Abschlag gilt nur für Gelistete) × (1 + 0,20 + 0,20 × Bedeutung). **Bedeutung 0 bis 1** = größer aus „in wie vielen der 20 Disziplinen gehört er zu den besten 6 seines Teams“ (ab 10 voll) und dem Belastungszuwachs der Übrigen, wenn er geht (`(Bedarf/Kader)²`-Kurve der `kaderBelastung`, ab 0,3 voll). Eigene Rechnung im Modul, die Liga-Ränge der Verkaufs-Einschätzung (#2542) sind zu teuer je Spieler.
  - **nicht zu haben** (nur **KI-Verkäufer**; Menschen entscheiden selbst und bekommen den Aufpreis mit voller Bedeutung): Kader am Mindestkader, **einziger auf seinem Niveau an der Spitze** (Platz 1 oder 2 in mindestens 2 Disziplinen, Mitspieler höchstens 8 Punkte darunter fehlen, Eignung ab 55) oder unverzichtbar bei knappem Kader (Platz 1 oder 2 mit Lücke ab 12 zum Siebten, Kader höchstens Minimum + 1). Kein Gebot, egal wie hoch der Druck.
- **Ersatz-Deckel:** je Ziel der freie Nutzenwert N (Preis, bei dem `buyUtility` die Schwelle trifft, ohne Budget und Deckel, Suche bis 4 × MW). `ZB = min(N, Preis(Alt) + 0,5 × (N − N(Alt)))` über alle Alternativen unter den 30 besten Zielen des Teams mit N(Alt) ≥ 0,8 × N und einem Preis nach Verfügbarkeit. Ohne Alternative gilt N voll (einzigartiger Star). Ist die gewünschte Alternative nicht zu haben oder teurer, bleibt der Käufer bei der billigeren; ist ZB unter dem Richtpreis, gibt es kein Gebot. **Lücke:** freie (ablösefreie) Spieler zählen noch nicht als Alternative, die Kandidaten sind die Spieler fremder Teams.
- **Gelegenheitskauf:** liegt der Preis eines **zu habenden** Spielers unter 80 % seines normalen Richtpreises und reicht der normale Kaufnutzen nicht, gilt die um 15 % gesenkte Schwelle „lieber nichts tun“. **Höchstens ein Gelegenheitskauf je Team und Saison** (`kiGebote.gelegenheitTeams` merkt ihn über beide Fenster; weil KB1b nichts bucht, zählt schon das gewonnene Gebot, V1 muss einen nicht ausgeführten wieder freigeben), nur mit freiem Kaderplatz.
- Ausgewertet wird **nur bei aktivem Stempel**; das Käufer-Wissen (Nebel, Wissensgrad) bleibt wie in KB1a.

### Befund der Probe am Live-Abbild (19.12., Spieltag 9, 32 Teams, mit P1b auf main; Modellzahl, keine Messung)

`OLY_APP_SQLITE_PATH=/tmp/abbild.sqlite npx tsx scripts/probe-kaeufer-gebot.ts` (mit KB1b, Vergleich `--ohne-kb1b`), unter 3 Sekunden.
- **Ohne KB1b 14 Gebote, mit KB1b 11** (10 Teams, höchstens 2 je Team, 1 Wettstreit); Gebot ÷ Richtpreis Median 1,02, Gebot ÷ MW Ø etwa 0,95 (Richtpreis ÷ MW liegt mit P1b bei etwa 0,9). Der Ersatz-Deckel hat bei 8 der 11 Gebote gegriffen.
- Von den angesehenen Spielern (nur die für die Käufer interessanten) sind **etwa ein Fünftel nicht zu haben** (einziger an der Spitze oder unverzichtbar bei knappem Kader; „einziger“ ohne Spitzenbedingung sperrte im ersten Wurf 31 % und wurde nachgestellt).
- Unter den Geboten: **0 zu haben, 11 nur mit Aufpreis** (Ø 1,28 × normal). Im Abbild hat kein KI-Team Überzählige (P1b-Befund: Kader auf dem Wunschkader), deshalb ist nichts gelistet und kein Abgabedruck da. **Gelegenheitskauf: 0**, im Spielstand kommt die Bedingung (Preis unter 80 % und normaler Nutzen reicht nicht) praktisch nicht vor, wie im Modell W1. Der Pfad ist getrennt mit testweise stark gesenkter Schwelle und künstlicher Liste geprüft (2 Teams, im zweiten Lauf mit `gelegenheitTeams` keines mehr).

### Offen

- Die **Transferliste TL1** (#2568) liefert `seasonState.transferliste`; wenn sie gemergt ist, die `listeAuto`-Fälle dort im Fenster-Lauf eintragen lassen und die Probe mit echten Listen wiederholen.
- Ablösefreie Spieler als Alternative, Schatten-Klubs (T7), Meldung an menschliche Verkäufer und Hover-Wort in der Marktsuche (V1 bzw. Oberfläche).
- Alle Schwellen in der Kern-Datei sind Startwerte. Knappe Kasse und letztes Vertragsjahr drücken den Preis nicht (P1b), sie dürften den Spieler nur auf die Transferliste bringen (TL1).
