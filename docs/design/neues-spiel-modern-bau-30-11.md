# Start, Spielstände, Neues Spiel, Warteraum: Bau nach dem Mockup (30.11.)

Auftrag Chris, 30.11.: „Ja, bau die Mockups ein, mit Review.“ Vorlage `public/mockups/neues-spiel-modern-30-11.html`, Erklärung `neues-spiel-modern-30-11.md`.

## Was gebaut ist

| Teil | Datei |
|---|---|
| Startseite, drei Reiter (Spielstände, Neues Spiel, Online-Raum), Adresse `/?v=start\|neu\|raum` | `app/HomePageClient.tsx`, `app/start-modern/` |
| Zustand des Anlege-Wegs (ein Aufruf-Ort für `/api/new-game`) | `app/start-modern/use-neues-spiel.ts` |
| Warteraum im selben Rahmen | `app/room/[roomCode]/RoomPageClient.tsx` |
| Leichte Lese-Route für Liste, aktiven Spielstand, Importstatus | `app/api/singleplayer-state/uebersicht/route.ts` |
| Regelstand aus dem echten Setup | `lib/game/neues-spiel-regelstand.ts` (liest die Resolver nach denselben Lade-Stempeln wie `save-repository.ts`) |
| Delegationsstufe und Fog of War beim Anlegen | `NewGameSetupInput.delegationByOwner`, `scoutingNebelAus` in `new-game-setup-service.ts` |

Entscheidungen des PM, so umgesetzt: (1) Stufe je Mensch und Fog of War sind beim Anlegen wählbar (Vorgabe Chris und Franky voll selbst, Ramona Halbautomatik, Nebel an), geschrieben wird dasselbe Feld wie in den Einstellungen und nur bei Abweichung. (2) Startkasse und Kader-Regel wie im Code (plus2, +40 C), die Kacheln zeigen die echte Startkasse aus dem Trockenlauf. (3) Der Regelstand zeigt alle Stempel inklusive Spieldauer, Spielzeit, Climbing-Route, Takeshi-Kurs, Format-Varianten und Kader-Regel. (4) Der Raum kann weiter nur Gastgeber plus Mitspieler; Ramona im Raum steht im Backlog. (5) Die Liste zeigt nur echte Daten.

Entfernt: Solo-Karte und LobbyCard-Raster der alten Startseite, die Reiter „Spielstände“ und „Neues Spiel“ der Einstellungen samt CSS, der Wizard-Zustand und die Handler in der Shell (`use-foundation-page-state.ts`, `use-foundation-shell-router-body-scope.tsx`), die Aktivität „Neues Spiel“, tote Klassen in `globals.css`. Alte Adressen (`tab=saves`, `newGame=1`) leiten auf `/` bzw. `/?v=neu`.

**Ergänzt 31.12. (Chris):** Die Stufe wird nicht mehr je Mensch, sondern je eigenem Klub gewählt, mit einem Satz „Selbst / KI“ und aufklappbaren Schaltern je Bereich (`delegationByTeam`, geschrieben in `delegation.stufe`/`bereiche` wie in den Einstellungen; vor Budget-Gespräch und Draft). `delegationByOwner` bleibt für Skripte.

## Beim Bau gefundene Fehler

- **Fog of War ging beim Speichern verloren.** `buildScenarioMeta` baut `scenarioMeta` bei jedem Schreiben aus einer festen Liste neu; `scoutingNebelAus` fehlte. Der Schalter in den Einstellungen meldete „gespeichert“ und war nach dem Laden wieder an. Behoben in `lib/persistence/scenario-meta.ts`, Test in `tests/neues-spiel-start-modern.test.ts`.
- **„Manuell sichern“ machte die Sicherung zum aktiven Spielstand** (der Server aktiviert jeden Klon). Die Startseite aktiviert danach den bisherigen wieder.

## Abgleich Mockup und App

Bildpaare (links Mockup, rechts App, je Hälfte 1280 breit): `paar-<ansicht>-<breite>.png` in `docs/design/neues-spiel-modern-bau-30-11/`, Ansichten start, neu, warteraum bei 1920×1080 und 2560×1440, dazu 1710×1112 für start und neu. Aufnahmen: `scripts/screenshot-neues-spiel-bau.ts`, Durchlauf: `scripts/e2e-neues-spiel-bau.ts`. Gemessen in allen drei Größen: kein Seitenscroll in Spielstände, Neues Spiel, Online-Raum.

Echter Durchlauf auf einer Kopie der Live-Datenbank: Battle Mode, ein Mensch (Chris, Voll KI, Fog aus, Sandbox) angelegt, Blatt, Saison-Info öffnet von selbst, Einsatzliste von Spieltag 1 öffnet mit 13 Spielern im Kader. Im Spielstand stehen alle Stempel (C2, E1-Skala, Formkarten Plus/Minus, Kader-Regel plus2, Dauer, Spielzeit, Canyon, Takeshi weit, Format-Varianten und weitere), `delegation.stufe = voll_ki` und `scoutingNebelAus`.

**Drin:** Reiter und Kopf, Icon-Schiene, Spielstand-Liste (sortierbar, Bereichsfilter, Mehrfachauswahl, Aktivieren, Klonen, Snapshot, Löschen, Marken), aktiver Spielstand, Online-Raum erstellen und beitreten, Werkzeuge (Sichern, Duplizieren, Snapshot, Saisonstart-Reset mit Vorschau, Importstatus mit Warnungen), Regelstand, Modus, Name, Schnellwahl, Fog, Sandbox, Startkasse, Klubraster (Pinsel, Ligen 16/16, Liga-Wechsel), Wer steuert was mit Stufen und Bereichen, Prüfung, Dock, Blatt „Spielstand angelegt“, Warteraum mit Mitspielern, Teams verteilen, Bereit, Spiel starten, Raum beenden.

**Angepasst:** Standardmodus ist Battle (Kacheltext „32 Klubs“ statt „Standard“), weil die neuen Regeln dort gelten. „Menschen“ zeigt die Zahl der Teams bei Menschen (aus `teams.humanControlled`), die Aufteilung C/F/R nur beim aktiven Spielstand. Die Spalte „von“ heißt jetzt „angelegt von“ (Urheber, nicht letzter Speicherer). Der Reiter „Online-Raum“ zeigt Erstellen, Beitreten und den Ablauf; der Warteraum selbst liegt unter `/room/<Code>`. Im Warteraum fehlt der Rang im Raster (der Raum kennt das neue Spiel noch nicht), und der Regelstand zeigt nur bei frischem Raum-Spiel einen Stand (Manager Mode, wie `startRoom` baut). Mit Login entfällt das Namensfeld. Der Regelstand-Block der Startseite scrollt im Rahmen.

**Fehlt:** Teamprofil „i“ je Klub (Profile gibt es erst im Spielstand), Einladungslink mit Namenseingabe und „Raum nicht verfügbar“ bleiben auf `/room/<Code>` in der neuen Hülle ohne eigenes Mockup-Bild, `FoundationRoomFlowBar` bleibt unverändert in der Shell.

## Offen

Ramona als dritte Person im Raum, siehe `offene-punkte-backlog.md`. Die Absicht `?newGame=1` in der Shell (`newGameIntentRef`) ist ohne Absender; Aufräumen ist ein eigener Schritt.
