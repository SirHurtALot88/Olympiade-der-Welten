# Sichtung offener Punkte abseits der Disziplinen (14.12.2026)

Auftrag Chris 14.12.: „nichts fixen, was es nicht mehr gibt oder alt ist.“ Geprüft wurde nur per Code-Lesen, Tests und `git log` gegen `main` (Stand `de23da04`), ohne Saisonläufe und ohne laufende App. Alle Zeilen mit „unklar“ lassen sich nur am echten Spielstand klären. Maßstab für „überholt“: neuer Stil Seite für Seite, Vorstand neu (#2180/#2202/#2231), Scouting-Aufträge, Training neu4/neu5, Drei-Punkte-Regel, Spielende-Bildschirm, Iso-Arena. Alle alten Spielstände sind seit 13.12. gelöscht, nur CF1 ist übrig.

## 1. Ergebnis in Kürze

Von den 97 In-Game-Meldungen auf dem Branch `bug-reports` (Juli bis 13.12.) sind:

| Status | Anzahl | Bedeutung |
|---|---|---|
| erledigt | 59 | im Code und meist mit Wächtertest belegt |
| überholt | 17 | Seite oder Funktion gibt es so nicht mehr (Neukonzept) |
| relevant | 6 | heute wirklich noch offen, alle klein (siehe Abschnitt 3) |
| unklar | 13 | nur am echten Stand mit Messung oder Sichtung klärbar |
| Betrieb | 2 | Fehlerprotokolle vom 13.12., kein Code-Fehler (Abschnitt 2) |

Die rund 40 Ein-Zeiler aus Juli/August (K5 im Backlog) sind damit abgehakt. **Es gibt keine offene Meldung, die ein Wertungs- oder Mehrspieler-Problem ist.** Wirklich offen ist nur eine kleine Anzeige-Liste.

## 2. Einzelne Meldungen, die eine Anmerkung brauchen

| Meldung | Befund |
|---|---|
| M96/M97 (13.12., „database disk image is malformed“, Server-Components-Fehler) | Beide kamen im Abstand von 4 Sekunden. Stack zeigt `/home/user/Olympiade-der-Welten/.next`, Quelle `auth_disabled`, URL `localhost:3390`, HeadlessChrome: also eine lokale Agenten-Sandbox, nicht der Hetzner-Server. Wahrscheinlich eine ohne WAL/SHM ausgetauschte SQLite-Kopie. Kein offener Code-Fehler. |
| M95 = O2 (`reading 'map'` im PUT `/api/singleplayer-state`) | Erledigt: Befund B1, liefert jetzt 400 statt 500 (`lib/persistence/spielstand-koerper.ts`, `tests/spielstand-koerper.test.ts`). Backlog führt es noch als „unklar“. |
| M72/M73/M86, Backlog U13/E31 (Mutatorpunkte) | Widerspruch in der Doku. Die Regel „Mutator = Form, keine Punkte“ gilt laut `docs/regeln/wertung-spieler.md:49` für den Battle-Modus, im Manager-Modus bleibt es unverändert; dort sind Mutatorpunkte in den Saisonpunkten (`tests/mutatorpunkte-in-der-saisontabelle.test.ts`). Die Meldungen sind also für den Manager-Modus erledigt, nicht „überholt“. Backlog U13 und E31 sollten das so sagen (Doku-Pflege). |
| M63 (Top Disziplinen: All-Time-Rang) | Der Block ist neu gebaut, die Daten (`allTimePoints`, `allTimePointsRank`) liegen vor, werden im neuen Profil aber nicht angezeigt: kleine echte Lücke (Abschnitt 3, A2). |
| M03, M04, M19 | Von den Lesern nur teilweise abgedeckt. M03 (Wunschliste füllt sich wieder): `tests/transfer-wishlist-stale-write.test.ts`, Wunschliste inzwischen durch Merkliste und Scouting-Aufträge ersetzt: erledigt/überholt. M04 (Cash nach Kauf): Markt ist neu gebaut, nur in der App prüfbar: unklar. M19 (zwei Rangziele, Erwartungen): Sponsor- und Vorstandsziele sind neu: überholt, nicht einzeln geprüft. |

Unklar (nur am echten Stand): M07 (Spieler nicht einsetzbar, Einzelfall), M14 (Schriftfarbe, Seite neu), M20 (Analytics Room: ist „nur Auskunft“ ein richtiger Zweck? Chris-Design), M30 (Bilder vorladen), M44, M46-Rest (Recovery-Gebäude stärker?), M59, M66, M68, M80, M90 (alles KI- oder Balance-Fragen, Messung am Live-Abbild), M92 (Sound/Profile in der Battle-Arena).

## 3. Wirklich offen: Meldungen

| Punkt | Quelle | Befund | Aufwand | parallel zu Arena |
|---|---|---|---|---|
| Saisonstand (Modern): Spalte „Verl.“ (Verletzungen) und PP-Rang neben den Disziplin-PP | M41, M28 | `SeasonStandingsModern.tsx`: `row.injuries` kommt an, es fehlt nur die Spalte (klassisch gab es sie); Disziplin-Rang nur als Farbe, Zahl fehlt (Rang je Wert aus `lib/season/season-value-ranks.ts`) | klein | ja |
| Spielerprofil, Tab Disziplinen: All-Time-PP und Rang je Disziplin (Delta „+2“ nur falls Chris es wieder will) | M63, M29, M36 | `spielerprofil/TabDisziplinen.tsx`, Daten schon in `PlayerDetailDrawerData.disciplineValues` | klein | ja |
| Team-Historie, All-Time-Zeile: Spalte Verletzungen | M39 | `components/foundation/historie/HistorieTeamHistorie.tsx:217-226` (PP, MW, Kasse da, Verletzungen fehlen) | klein | ja |
| Titelrennen auch in der Arena-Spieltagstabelle hervorheben | M34 (M33 ist erledigt, im Saisonstand) | `lib/season/title-race.ts` fertig, Einbau in das Iso-HUD fehlt. Erst klären, ob der Saisonstand reicht | klein bis mittel | nein (Arena-HUD) |
| Kampf-Spielende: Schaden erlitten und Heilung im Tooltip | M91-Rest | `app/foundation/battle-arena/ArenaSpielende.tsx`, `arena-hud-kampf.ts:86` „Anzeige folgt später“; gehört zur TDM-Benchmark (Support-Stat) | klein | nein |

## 4. Backlog-Punkte (`offene-punkte-backlog.md`, `ui-fixes-tracking.md`)

| Punkt | Status | Begründung | Aufwand | parallel zu Arena |
|---|---|---|---|---|
| O22 Nebel-Stufenfarbe Restseiten | **Ranks erledigt 14.12.** (Teams und Spieler, `ranksStufenSchwellen`); Team-Seite und Profil offen. Vorher: relevant, kleiner als gedacht | `lib/foundation/stufen-farbe.ts` ist laut `df3c46c9e` schon in Spielerliste, Markt, Draft und Vergleichsdialog. Es fehlt in `ranks-v2/RanksModern.tsx` (Z. 339, 360, 472), `TeamModern.tsx`, Spielerprofil; Merkliste und Scouting-Fundliste nicht geprüft. Nur sinnvoll, wenn Chris es noch will | klein bis mittel (Ranks zuerst) | ja |
| O46 Verkaufen-Test im Markt | erwartbar, wahrscheinlich kein Bug | `app/api/transfermarkt/sell/route.ts`: nur der echte Verkauf liefert 409/500, die Vorschau immer 200. Der Wächter-Fund ist ein echter Verkaufsversuch im schreibgeschützten Abbild; `tests/transfermarkt-sell-api.test.ts` deckt den Weg. Fund in die Altlastenliste als „erwartet“ | klein | ja |
| O40 Kontoauszug alte Spielstände | überholt | beide Stände sind seit 13.12. gelöscht; `kontoauszug.ts` kennt seither auch die Scouting-Gebühr, keine fehlende Buchungsart gefunden | keiner | – |
| homeV2/marketV2/players/lineup: gekappte Namen, Plus/Minus ohne Farbe | relevant | `scripts/seiten-waechter-altlasten.json` hat 19 Funde, seit 13.12. unverändert (`home-modern.css:47` `white-space:nowrap`, u. a.). Die battleArena-Einträge betreffen die alte flache Bühne: nach Chris' Regel nur Blocker, Einträge streichen oder belassen. changelog/generator/prize: Seitenscroll, niedrige Priorität | mittel (je Seite klein) | ja, außer battleArena |
| Spielerprofil-Vorschau Pixel-Figur abgeschnitten (Camille) | erledigt | #2211 (`ca8f7770`): Figur wird nach gemessener Hülle eingepasst (`spielerprofil/figur-huelle.ts`). Am Live-Abbild kurz ansehen | keiner | – |
| Vorstandsverhandlung für KI-Teams | offen, bewusst abgespalten | `vorstand-verhandlung-13-12.md` „Nicht gebaut“; heute entscheidet `entscheideKiVorstandMassnahmen` (`lib/finance/vorstand-budget-aktionen.ts:243`) selten und ohne Preis. Chris-Wunsch nicht belegt | groß, nur auf Chris' Wort | ja |
| O25 Spielstand standardmäßig gepackt | **erledigt 14.12.** (Standard gepackt, Rückweg `OLY_BLOB_ABLAGE=text`). Vorher: offen, Nutzen klein | #2189 gemergt; Standard ist weiter Text, nur `OLY_BLOB_ABLAGE=gz` packt `season_states` (`lib/persistence/blob-ablage.ts:12,26`). Es ist nur CF1 (ca. 20 MB) übrig; Schritt 2 wäre den Standard kippen oder die Variable in `deploy/hetzner/.env` setzen | klein | ja |
| Dependabot #1966, #1903, #1968 | alle drei noch offen | #1903 (LEC): `clean`, Weiche grün → mergen. #1966 (9 Action-Updates): 1 Job rot (`apk`), Basis veraltet → `@dependabot rebase`, dann prüfen. #1968 (28 npm-Updates): 1 Job rot (`arena-image-chromium-probe`) → nicht blind mergen | klein / mittel | ja |
| O2 `reading 'map'` | erledigt | siehe M95 | – | – |
| O12 Solo/Team-Marke | erledigt (Kopfzeile) | `EinsatzlisteModern.tsx:200-203, 2058`; Zeile je Spieler nicht geprüft | – | – |
| O29 Seiten-Wächter in der CI | erledigt | Job `seiten-waechter` in `ci.yml` | – | – |
| O13 Zwischenstand nach D1 | wartet auf Chris | `DisciplineStageSpieltagswertung.tsx:417` zeigt weiter das Schloss; Lesart nicht bestätigt | klein bis mittel | nein |
| O15 Formkarten-Plätze (Plus/Minus) | wartet auf Chris | Wertung, Fingerabdruck betroffen | klein | ja |
| O43 „Vor dem Anpfiff“ schmale Mittelspalte | unklar | Aufnahme nötig; `DisciplineStageArena.tsx:2170`; Vorspiel seit 13.12. nicht berührt | mittel | nein |
| O42 Nebel bei Ersteller auf `user_local`-Team | teils erledigt, ohne Folge | `ownsTeamAsSaveCreatorOnDefaultSlot` in drei Stellen eingebaut; Rest (`standings-overview`, `transfermarkt/buy`, KI-Routen) nicht belegt, ohne Folge solange alle Stände `user_local` haben | klein | ja |
| O27 `globals.css`, O28 knip/tote Seiten, O30 `confirm` (27 Treffer), O32 `BcTable` (nur 6 Dateien), O33 Shell (3.081 Zeilen), O31 Navigation | relevant, Aufräum-Serie | seit 13.12. kein Commit. `globals.css` ist sogar auf 1,68 MB gewachsen. Nichts davon ist dringend, alles gehört in „bei jedem Seitenumbau mitnehmen“ | groß, in Wellen | ja |
| O14 Trainingstempo-Ausreißer, O36 PP-Anker neu ziehen | überholt bzw. wartet | Training neu4/neu5 hat das Thema neu geregelt (O14); O36 braucht eine volle Saison und eine Wertungsänderung | – | – |

## 5. Vorschlag: welche Punkte als je 1 kleiner Sonnet-Auftrag

Reihenfolge nach Nutzen. Alle ohne Wertungsänderung, außer wo vermerkt; alle parallel zu Arena-Arbeit möglich, sofern oben „ja“ steht.

1. **Anzeige-Lücken Saisonstand und Profil (M41, M28, M63/M29):** Spalte „Verl.“ und PP-Rang im Saisonstand Modern; All-Time-PP und Rang im Profil-Tab Disziplinen. Ein PR, zwei kleine Stellen, Sichtprüfung am Live-Abbild.
2. **Team-Historie: Spalte Verletzungen (M39).** Kann an Auftrag 1 hängen, falls die Sichtprüfung dieselbe ist.
3. **Seiten-Wächter-Altlasten abbauen:** homeV2, marketV2, players, lineup (gekappte Namen, Plus/Minus-Farbe), O46 als „erwartet“ eintragen, battleArena-Altlasten streichen. Ein PR, die Liste wird kürzer.
4. **Dependabot-Handarbeit (Haiku möglich):** #1903 mergen, #1966 und #1968 rebasen, rote Jobs ansehen. Nicht blind mergen.
5. **Backlog-Pflege (Doku, klein):** `offene-punkte-backlog.md` auf diesen Stand bringen (O2, O12, O29, O40 und Camille erledigt; U13/E31 Mutator-Wortlaut; K5 abgehakt; M33/M34 Dubletten) und `ui-fixes-tracking.md` mit PR-Nummern nachziehen.
6. **Nur wenn Chris es noch will:** O22 Nebel-Stufenfarbe auf `RanksModern` (zuerst), Team-Seite und Profil; O25 Standard „gepackt“ (klein, geringer Nutzen).
7. **Arena-Folgen, nicht parallel zu Arena-Arbeit:** M34 Titelrennen im Arena-HUD und M91 Heilung/Schaden erlitten im Kampf-Spielende. Am besten in die TDM-Benchmark (Support-Stat) einbauen, nicht eigens.

Nicht bauen (weder erledigt noch gewollt): alle als überholt oder erledigt eingeordneten Meldungen, O40, die alten Seitenscroll-Einträge der flachen Bühne.

## 6. Wartet auf Chris

- O13 (Zwischenstand nach D1), O15 (Formkarten-Plätze), Vorstandsverhandlung für KI-Teams, O31 (Navigation), M20 (Zweck des Analytics Rooms), O43 (erst Aufnahme).
- Mess-Aufträge nach Chris' Ja (Mess-Regel 14.12.): KI-Gebäude seit Bauzeit (M68), KI-Kredit/Gehalt/Apron (M59, M80), KI-Gehälter gegen Chris' Verhandlungen (M90). Reine Auswertung am `live-save`-Abbild.
- Server-Schritte aus O38 (Sicherungen aufräumen, Dropbox-Backup prüfen) sind per HTTPS nicht prüfbar.

## 7. Verbrauch

Drei Sonnet-Lese-Subagenten (rund 488.000 Tokens laut Zähler) plus dieser Thread (Sonnet, klein): 100 % Sonnet, kein Opus, kein Fable. Die Selbstschätzungen von Threads liegen erfahrungsgemäß zu tief; die echten Zahlen zeigt die App.
