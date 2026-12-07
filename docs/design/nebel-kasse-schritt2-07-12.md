# Nebel-Kasse Schritt 2 und 3: Auslieferung filtern, Schreibweg absichern (07.12.)

Plan `docs/design/offene-punkte-backlog.md` (Befund und Plan 06.12.), Inventur `docs/design/nebel-kasse-inventur-07-12.md`, Schritt 1 `lib/finance/finanz-vergleich.ts`. Regeln (Entscheidungen Chris 07.12. a/b/c): `docs/regeln/wirtschaft.md`, Abschnitt „Scouting-Nebel: fremde Kasse“.

## Gebaut (`lib/finance/nebel-kasse-filter.ts`)

Betrachter = angemeldete Sitzung (`resolveSessionOwnerId`, ohne Login der lokale Standard-Besitzer). „Fremd“ = Team, das er nicht verwaltet (`canOwnerManageTeam`). Bei `isScoutingNebelAus` geht alles exakt raus.

**Stufenzahl:** Mitte der Spanne von `kasseSpanne` (`kasseStufenwert`), nie „~Zahl“ um den Wert. Der Spielstand trägt `nebelKasse = { seasonId, teamIds }` (nur Auslieferung, wird beim Speichern entfernt); `finanzSichtFuerTeam` macht daraus über `spanneAusStufenwert` genau die Spanne, die der wahre Wert ergäbe. Der Blob trägt also nicht mehr Information als die Anzeige.

| Feld (nur laufende Saison, nur fremde Teams) | Auslieferung |
|---|---|
| `teams[].cash` | Stufenzahl |
| `seasonSnapshots[laufende Saison].finalStandings/teamSnapshots`: `cashEnd, cashEntry, cashCarryOver, cashFc, cashSeasonEnd, cashTotal` | Stufenzahl |
| `standings[team]`: `cash, cashFc, cashTotal` / `guv` / `guvPosten` | Stufenzahl / 10er-Stufe / `null` |
| `marketingStand[team].ansKasse` | 10er-Stufe |
| `spieltagFinanzen`, `sponsorPayoutLogs`, `sponsorEvents`, `apronSettlementLogs`, `aiEmergencyCashInjections` | Einträge fremder Teams der laufenden Saison weggelassen |
| `objectiveRewardApplyLogs[laufende Saison].payload.cashDeltaByTeamId` | nur eigene Teams, `totalCashDelta` = deren Summe |
| `GET /api/season/standings-overview` (laufende Saison) | `cash, cashFc, cashTotal` Stufenzahl, `guv` 10er-Stufe, `guvPosten` null; Cache bleibt exakt, gefiltert wird erst die Antwort; ETag je Betrachter |
| `GET /api/season/team-overview-slice` (laufende Saison) | wie oben, dazu `team.cash`; ETag je Betrachter |
| `GET /api/season/snapshots` | nur der Snapshot der laufenden Saison |

**Bleibt exakt (Entscheidung):** abgeschlossene Saisons (Snapshots, Historie, Ewige Tabelle, archivierte Feeds), Transfersummen (`transferHistory`), `teams[].budget` und `ligaDraft.startKasse` (Startbudget, Lobby), Kreditsummen (`loans`, `loanOriginationLogs`: Geschäfte zwischen Teams wie Ablösen), `teamSeasonObjectives[].rewardCash` (Zielprämie, keine Kasse). Die Saisonstand-Seite zeigt bei Archiv-Ansicht exakt (`baueFinanzVergleich(..., { vergangenheit })`).

**Schreibweg (Schritt 3):** `PUT /api/singleplayer-state` ruft nach der Rehydrierung `uebernehmeServerKassen(client, existing.gameState, resolveAuthoritativeWriteOwnerId())`: für nicht verwaltete Teams kommen `teams[].cash/budget`, die Verlaufsprotokolle (Einträge fremder Teams der laufenden Saison werden aus dem Server-Stand an ihre alte Stelle zurückgesetzt), `marketingStand.ansKasse`, `standings`-Kassen/GuV, Snapshot-Kassen und das Belohnungs-Log IMMER vom Server, auch bei Nebel aus. Verwalter ist der Besitz laut Server-Spielstand, nie ein Body-Feld, frisch gelesen. Eigene Teams schreibt der Client wie bisher. `authorizeServerRoomWrite` passt hier nicht (es braucht ein einzelnes Zielteam; der Ganz-Blob-PUT hat keines). Alle anderen Teilschreib-Routen rechnen auf dem Server-Stand und nehmen keinen Client-Blob entgegen (geprüft: nur dieser PUT schreibt `body.gameState`).

## Nachbesserung nach Review (07.12.)

- **Vorstand:** `normalizeLoadedFoundationGameState` rechnet Ziele und Vertrauen fremder Teams (Marker `nebelKasse.teamIds`) nicht mehr neu; `uebernehmeServerKassen` holt zusätzlich `teamSeasonObjectives` der laufenden Saison und `boardConfidence` (samt `pressureMomentum`) fremder Teams vom Server. Am Live-Abbild: laden, filtern, normalisieren (kompakt und voll), PUT: Ziele, Vertrauen und Kassen fremder Teams bitgleich zum Server.
- **Schutzmenge:** Vereinigung aus server-fremden Teams und `nebelKasse.teamIds` des Clients (Besitzwechsel zwischen Laden und Speichern speichert keine Stufenzahl als Kasse). Marker aus anderer Saison als der Server: PUT antwortet 409.
- **Kauf-Antwort:** `POST /api/transfermarkt/buy` liefert `gameStateAfter` jetzt über `spielstandFuerBrowser` und `nebelKasseFuerBrowser`. Alle anderen Routen geprüft (`compactFoundationInitialGameState`/`gameState` in Antworten): nur `singleplayer-state` und diese.
- **Anzeige:** Steht ein Team im Marker, zeigt `finanzSichtFuerTeam` immer die Spanne.

## Neues Spiel und KI-Antworten (07.12., Nachbesserung 2)

- **Neues Spiel:** `lib/board/vorstand-staende-ergaenzen.ts` (`ergaenzeVorstandsStaende`) legt Ziele und Vertrauen aller Teams auf dem Server an, wenn sie fehlen (`refreshTeamObjectiveState` auf exakten Kassen, dieselbe Rechnung wie vorher im Browser; Unterschiede entstehen nur, wo der Browser Stufenkassen sähe). Aufgerufen im neuen-Spiel-Weg vor dem Draft-Start (Fehler dort nie fatal) und im PUT (fremde Teams ohne Server-Stand bekommen Server-Werte, nie Body-Werte). Test `tests/nebel-kasse-neues-spiel.test.ts`: 32 Teams mit Zielen und Vertrauen, Round-Trip unverändert, KI-Neigung nie null.
- **KI-Routen:** `market-plan-apply`, `roster-fill`, `picks-run` liefern Kassenzahlen (`cash*`, `*Cash*`) nicht verwalteter Teams nur als Stufenzahl (`nebelKasseFuerAntwort`). Offen: Vorschau-Routen (`market-plan-preview`, Lineup-/Transfermarkt-KI-Vorschauen) nicht einzeln geprüft.

## Bewusst offen (ehrlich dokumentiert)

- **Ligabezogene Ziele des eigenen Teams** im Browser rechnen mit Stufenwerten fremder Teams (Anzeige; gebucht wird serverseitig). **„AI Turn simulieren“** (Teams erweitert) schreibt eine auf Stufen gerechnete Zusammenfassung in `gameState.logs`.

- **Klassische Ansichten** (Saisonstand klassisch, Teams klassisch, Teamprofil klassisch, Sponsoren klassisch, Drawer, Teams-Verträge, Teamprofil-Gehalt): lesen `team.cash` und zeigen für fremde Teams jetzt die Stufenzahl wie einen exakten Wert (nichts Wahres sichtbar, aber ohne Spanne-Darstellung). Sie fallen mit dem Seitenumbau weg; Umstellung auf den Slice bleibt Schritt 1b.
- **Browser-Rechnungen mit Stufenwerten, nur Anzeige:** KI-Zug-Vorschau in Teams erweitert (`runAiTurn`, `buildAiTransferIntents`) für ein gewähltes fremdes KI-Team; Rückfall-Reihung des Saisonstands nach Kasse (nur wenn kein gebuchter Rang da ist); Vorstands-Vertrauen fremder Teams (`vertrauenGrob`, schon Stufe). Alle Buchungen laufen serverseitig auf dem exakten Stand (Spieltag, Saisonwechsel, Transfers, KI-Picks); der Browser bucht nichts, und der Schreibweg setzt fremde Kassen zurück, daher kann keine Stufenzahl als Kasse landen. Der gebuchte Rang kommt vom Server.
- **Browser-Zeilen, die Kassen aus dem Blob ableiten und nicht gefiltert werden:** Hall of Fame/Ewige Tabelle nutzen abgeschlossene Saisons (exakt). Gehaltssumme und Marktwert fremder Teams (Roster) sind kein Kassenfeld und unverändert.
- **GuV in der Finanzen-Liga (Reiter Liga, Spalte „GuV p. a.“):** wird im Browser aus Sponsor, Gehalt und Gebäuden aller Teams gerechnet (`buildFinancesLeagueTable`) und zeigt fremde GuV noch exakt (Sichtprüfung 07.12.: Kasse als Spanne, GuV exakt). Entscheidung a verlangt dort eine Stufe; das ist Schritt 1b (Umstellung auf den Slice), nicht in diesem Schritt.
- **Saisonstand „Verein“:** Cash als Spanne; die GuV-Spalte zeigt die 10er-Stufe wie eine genaue Zahl (z. B. +65,0), Sponsoren, Gehälter, Transfers bleiben (kein Kassenfeld).
- **Cockpit (c):** Es gibt keinen Admin-Begriff (nur die Dev-Konstante `FOUNDATION_ADMIN_UNLOCK_ALL_TEAMS`, die bei `false` bleibt). Nicht erfunden: das Cockpit (`multiseason-balance-dashboard`) zeigt für fremde Teams jetzt Stufenzahlen und fehlende Verlaufszeilen; ein Admin-Zugang wäre eine neue Regel (Chris-Entscheidung).
- **Posteingang-Szenarionachrichten** (`game-inbox-service.ts`, „bleibt reich“ mit `cashEnd`): rechnen im Browser mit Stufenzahlen; Texte ohne Zahl wären Schritt 1b.
- **Online-Räume** laufen über eigene Routen (`room_save_generic_write_forbidden`); nicht Teil dieses Schritts.
- **Prisma-Lesepfad** (`source=prisma`, schreibgeschützt) ungefiltert.

## Tests

`tests/nebel-kasse-schritt2.test.ts` (Antwort an A ohne exakte Kasse von B in allen Feldern, Nebel aus exakt, drei Menschen, Round-Trip bitgleich, Schreibversuch fremder Kasse, abgeschlossene Saison und Transfersummen exakt, Feeds, Slice-Spanne gleich). Wertung: Fingerabdruck gleich Soll.

## Sichtprüfung 07.12. (Kopie des Live-Abbilds, aktives Team D-P, 1920x1080)

Finanzen, Finanzen-Liga, Teams, Saisonstand (Sport und Verein), Historie: keine Konsolenfehler. Eigene Kasse exakt (18,5 C), fremde als Spanne (z. B. „50–80“), Historie geladen. `GET /api/singleplayer-state` (curl): 0 exakte Fremdkassen unter Kassenschlüsseln, `nebelKasse` gesetzt, nur D-P exakt, Verlaufszeilen fremder Teams der laufenden Saison weg (1 von 32).
