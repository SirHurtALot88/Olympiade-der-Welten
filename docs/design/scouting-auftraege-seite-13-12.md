# Scouting-Aufträge, Seite (PR 2 von 4, 13.12.)

Kern: `docs/design/scouting-auftraege-kern-13-12.md`. Mockup: `public/mockups/scouting-auftraege-13-12.html` (Ansichten „Aufträge und Funde“ und „Neuer Auftrag“).
Aufnahmen und Messung: `/mnt/project-files/scouting-seite/` (1920×1080 und 2560×1440, Spielstand-Abbild vom Server, Chris' Death Peaches).

## Was gebaut ist

- **Reiter „Aufträge“** in der Scouting-Seite (nur sichtbar, wenn der Spielstand den Stempel `scoutAuftragRegel` auf „neu“ hat; sonst Hinweis auf der Seite).
  `app/foundation/scouting-auftraege/ScoutAuftraegeSeite.tsx` (Karten, Fundliste, Kurzbericht), `ScoutAuftragFormular.tsx` (Neu und Ändern), `scouting-auftraege.css` (Präfix `sau-`, baut auf `scouting-modern.css` auf).
- **Anzeigemodell** `lib/scouting/scout-auftraege-ansicht.ts`: eine Funktion `baueScoutAuftraegeAnsicht(gameState, teamId)`, rein. Plätze, Tempo und Gebühr aus derselben Tabelle wie die Buchung (gezeigt = gebucht).
- **Im Kern ergänzt:** `aendereScoutAuftrag` (neue Kriterien, gleicher Platz und gleiche Nummer; Sichtungen und Funde fangen neu an, „Passt nicht“ und Pause bleiben; der Auftrag gehört danach dem Menschen), dazu `scoutFundWissensStufe` und `scoutZielAnzeigen` für die Anzeige.
- **Anlegen, Ändern, Pause, Beenden („Wirklich beenden“ als zweiter Klick), „Passt nicht“, „Auf die Wunschliste“** (mit Platzprüfung der Wunschliste). Beim Anlegen ohne freien Platz ersetzt ein Auftrag des Menschen den jüngsten von Chefscout/KI; die Vorschau sagt das vorher. Sind alle Plätze mit eigenen Aufträgen belegt, ist „Neuer Auftrag“ gesperrt und erklärt warum.
- **Schalter „auch Spieler anderer Teams“** (Standard „nur freie Spieler“) im Formular, Schritt 3, neben Marktwert von/bis und Gehalt bis.
- **Marke „Fund“ im Transfermarkt** (`scoutingAuftragFundIds` aus `FoundationMarketV2ShellHost` in `TransfermarktModern`, grünes Tag neben dem Wegweiser), nur für Funde des aktiven Teams.
- **Schreibweg:** `aendereScoutAuftraege` im Scope der Schale (wie `toggleScoutingWatch`): Schreibschutz und Besitz (`selectedTeamCanManage`, `activeManagerTeamId`) werden dort geprüft, gespeichert wird über den normalen Spielstand-Speicherweg der Schale (Sitzungs-Identität serverseitig). Kein hartes Team, kein `teams[0]`.

## Nebel und Anzeige

Verdeckte Werte (Disziplin, Attribut) erscheinen nur als Bereich („70–74“, gestrichelt), nie als „~Zahl“; die Fundliste sortiert nach dem gezeigten Wert (Untergrenze). Achsen, Klasse, Rasse, Marktwert und Gehalt sind für jeden sichtbar. Die Vorschau „Suchfeld“ zählt nur öffentliche Kriterien (Test aus dem Kern). Der Vergleich mit dem Kader (Rang, „Top 6“, Balken) nutzt nur die öffentlichen Achsen.

## Mockup-Abgleich (1920×1080 und 2560×1440)

- **Drin:** drei Spalten (Aufträge | Funde | Kurzbericht), Auftragskarten mit Kriterien, Fortschritt, „Suchfeld durch in etwa n Spieltagen“, Ändern/Pause/Beenden, gesperrte Karte „Weiterer Auftrag ab Stufe n“, Kostenkasten, „+ Neuer Auftrag“; Fundliste sortierbar mit Wissen, POW/SPE/MEN/SOC, Top 6, Gesucht (Bereich gestrichelt), Marktwert, Gehalt, Note; „Knapp daneben“ (gedämpft); Kurzbericht mit Achsenbalken und Strich des Top-6-Schnitts, Vergleich mit dem Kader, Knöpfen; Formular in drei Schritten plus Vorschau (Suchfeld, Tempo, Dauer, Kosten, Platz, Hinweis zum Ersetzen).
- **Angepasst:** Note als Zahl statt Kreis mit Schulnote (Scout-Urteil kommt mit dem Chefscout); „Merken“-Spalte nur als Stern-Anzeige, die Aktion sitzt im Kurzbericht; Rolle/Bedarf/Talent im Formular fehlen, weil der Kern sie noch nicht kann; die Kopfleiste (KPIs) sitzt in der Seite, das Regieband bleibt das der Schale.
- **Fehlt bewusst (PR 3 und 4):** Tagebuch der Scouts, Chefscout-Karte mit Schalter, Meldung in der Inbox, Traits und Urteilstext im Kurzbericht, Automatik-Schalter (Wunschliste ab Note 2).

## Prüfung

`tests/scout-auftraege-ansicht.test.tsx` (13 Fälle: Anzeigemodell, Nebel, Mehrspieler, Marke, Ändern, Formular-Umrechnung, Seite gerendert, Schreibschutz). Aufnahme: `scripts/scout-auftraege-vorbereiten.ts` (legt Beispielaufträge auf einer Kopie des Abbilds an) und `scripts/aufnahme-scout-auftraege-13-12.mjs` (Harness mit der echten Seite, misst Seitenscroll, Überlauf und gekappten Text). Büro-Stufe 3 in den Bildern „buero3-*“ ist für die Aufnahme gesetzt (Death Peaches haben heute kein Office); „echt-*“ zeigt den Stand wie im Spielstand.
