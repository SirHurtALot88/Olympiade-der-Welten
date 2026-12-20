# KI vormerkt wie der Spieler (Chris, 19.12.)

Chris, wörtlich (19.12.): „KI Kann auch immer angebote machen und erhalten und annehmen etc nicht nur im fenster, GENAU Wie der spieler“. Ausgeführt wird weiter nur im Fenster (feste Regel 18.12.: kein Sofort, kein Abschlag).

Stempel `seasonState.kiVormerken` (`lib/resolve/ki-vormerken.ts`, `kiVormerkenFuer(gameState, matchdayId)`), Rückweg `OLY_KI_VORMERKEN=alt` (nur Server, compose + `deploy/hetzner/.env`). Standard neu, laufender Spielstand ab dem nächsten Spieltag. Wirkt nur mit `transferImmer` aktiv (`kiVormerkenAktiv` in `lib/ai/ki-vormerken.ts`).

## Was gebaut ist
- **KI-Vormerklauf** (`lib/ai/ki-vormerken.ts`, im Spieltagsabschluss nach den Vormerk-Ausführungen, nie beim Klick): die KI-Teams merken **freie** Wunschziele ihrer Merkliste (`aktualisiereKiMerkliste`, Nutzen per `buyUtility`, Nebel schon drin) in **dieselbe Liste** `seasonState.kaufVormerkungen` wie der Mensch vor, Feld `quelle: "ki"`, `reserviert` = Preis der Kaufvorschau. Gedrosselt: je Team höchstens 2 neue je Lauf, höchstens 3 offene, höchstens 6 Preisabfragen (Konstanten `KI_VORMERKEN_*`). Bestehende KI-Einträge bleiben, solange der Spieler frei und noch Wunschziel ist, sonst fallen sie still weg. Kasse minus Reserviertes muss den Preis tragen (wie beim Menschen). Verkaufssperre nach Abgang (Chris 22.11.) bleibt.
- **Nur ohne offenes Kauffenster:** im offenen Fenster kauft weiter der KI-Fensterlauf (`starteKiMittelFensterLaufImHintergrund`, Saisonstart-, Wechsel-Lauf), unverändert. Er läuft NACH den Vormerk-Ausführungen und füllt auf.
- **Konflikte im Fenster** (`fuehreKaufVormerkungenAus`, `sortiereNachGebot`): wollen mehrere Teams denselben Spieler, gewinnt das **Höchstgebot** (höchste Reservierung), bei Gleichstand der **Mensch vor der KI**, dann die **Reihenfolge** der Vormerkung. Verlierer fallen mit Grund weg (`ueberboten`, `anderes_team_zuerst`, Text in `vormerkGrundText`). KI-Einträge schreiben keine Verlaufszeile (Kauf steht in der Transferchronik); Menschen bekommen ihre Zeile wie bisher.
- **Eine Liste:** Mensch und KI liegen im selben Feld; die Übersicht „Vorgemerkt“ zeigt je Team nur die eigenen Zeilen (Mehrspieler, Nebel: keine Einsicht in KI-Vormerkungen anderer Teams).
- Probe am Abbild (`scripts/probe-ki-vormerken.ts`, Kopie unter /tmp): Spieltag 4, 39 KI-Teams, 9 mit freien Wunschzielen. Lauf 1: 16 neu in 0,8 s (21 Preisabfragen), Lauf 2: 5 neu, zusammen 21 Vormerkungen bei 9 Teams (höchstens 3), 4 von 12 Spielern von mehreren Teams gewollt, Preis = Marktwert (freie Spieler). Keine Messläufe über das Abbild hinaus.

## Noch nicht gebaut (Rest)
- **Angebote zwischen Teams** (Spieler fremder Teams kaufen: machen, erhalten, annehmen, Bedenkzeit): Gesamtkonzept V1/V3. KB1a/KB1b liefern die Gebote (`seasonState.kiGebote`), es gibt aber noch keinen Vorgang, der sie bucht. Die Liste braucht dafür eine Art „angebot“.
- **KI-Verkauf vormerken:** die Verkaufsabwägung läuft heute nur im Fensterlauf, die Transferliste (TL1) ist nur ein Signal.
- **Delegierte Menschenteams** (Bereich Transfers = KI) haben keine KI-Merkliste und damit keine KI-Vormerkung; sie werden weiter nur im Fensterlauf bedient.
- Vormerkung der KI für Verlängerungen, Reservierung gegen Gebäude/Kredite, Anzeige „KI“ in der Liste.
