# Form-Bilanz, Scouting, Einstellungen im neuen Stil (29.11.)

Branch `claude/seiten-formbilanz-scouting-einstellungen-29-11`, drei Bauten, je ein Commit. Keine Wertungs- oder Engine-Änderung.
Aufnahmen aus der echten App (Dev-Server mit `OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1`, gegen eine KOPIE des Live-Abbilds, `scripts/screenshot-seiten-formbilanz-scouting-einstellungen-29-11.ts`):
`docs/design/seiten-formbilanz-scouting-einstellungen-29-11/` (`app-*-1920|2560|1710.png`, Bildpaare `paar-*-1920.png` = Mockup links, App rechts).
Alle 24 Aufnahmen: kein Seitenscroll, keine JS-Fehler. **Hinweis zur Form-Bilanz:** das Abbild hatte nur einen Spieltag Form-Verlauf, für die Aufnahme wurde in der KOPIE ein 20-Spieltage-Verlauf nach der echten Fortschreibung (`advancePlayerFormDetail`) synthetisch erzeugt; die Zahlen auf dem Bild sind deshalb Beispiel, die Rechenwege echt. Das Scouting-Bild zeigt den einen echten Wunschlisten-Eintrag der Kopie.

## 1. Form-Bilanz (Reiter „Form-Bilanz“ in Taktik)
Code: `lib/foundation/form-bilanz-modell.ts`, `app/foundation/form-bilanz/`, Anschluss im Regieband (`FoundationShellRouterBody`) und über `formBilanzSlot` im Lineup-Client (der Entwurf bleibt beim Reiterwechsel erhalten). Test `tests/form-bilanz-modell.test.ts`.
Zerlegt `playerFormState[].verlauf` je Spieler in Leistung, Verletzung, Training, Erschöpfung, Zug zur Mitte (genau wie `advancePlayerFormState`, Residuum aus den gebuchten Leistungszeilen neu gerechnet, mit Regressions-Korrektur nur unter Form-Regel v2). Nicht Erklärtes (Rundung, Grenze 0/100) steht als „Nicht zugeordnet“. Liga-Vergleich = Mittel der KI-Teams; fremde Einzelspieler kommen nicht vor.

| Mockup-Element | Stand |
|---|---|
| Kopf mit Rang, Kader, vier Kennzahlen gegen Liga | drin |
| Woher die Form kommt (Balken, Liga-Strich), Klartext-Satz, fünf Regeln | drin, Regeltexte folgen v1/v2 des Spielstands |
| Spielertabelle mit Kurve, Training, Einsätze, Verletzungstage, Ende, Hauptgrund; sortierbar | drin |
| Was hilft (Kurve, Balken, Verletzung/Training/Rotation/Läuft) | drin, Verletzungstext nennt v2 („einmal −10“) |
| Kadertiefe-Tabelle | angepasst: Spalte „große Tage voll“ fehlt (keine Datenquelle im Verlauf), Gruppen nach Kadergröße, sortierbar |
| „Vorschlag Form-Regel v2“ (heute gegen v2) | fehlt bewusst: v2 ist seit #1786 scharf; die Seite zeigt stattdessen die geltende Regel |

## 2. Scouting (ersetzt `scouting-center-v2/`)
Code: `app/foundation/scouting-modern/` (Komponente, Typen, CSS). Gleiche Props wie zuvor, dazu `scoutingNebelAus`. Reiter Übersicht / Scouting Report / Merkliste bleiben im Regieband.
Nebel: Intel, Stufe, CA/PO kommen gestuft vom Server, sortiert wird nach der sichtbaren Stufe (Name bei Gleichstand), Marktwert immer exakt, Spaltenköpfe mit Glossar-Tooltips, Potenzial-Einstufung deutsch.

| Mockup-Element | Stand |
|---|---|
| Office (Slots, Tempo, Passiv, Tempo je Spieltag, Erkenntnisleiter) | drin; „Nächste Stufe: Kosten“ fehlt (nicht in den Props), Link zum Gebäude statt Preis |
| Wunschliste als Tabelle: Rang, Pfeile, Status, Intel, Stufe, CA, PO, Note, Marktwert, Top-6 | drin; Umordnen per Pfeile nur in der Sortierung „#“; „Team“-Zeile ersetzt durch Klasse · Rasse (kein Teamfeld); Top-6 erst nach Anklicken (Report geladen) |
| Kurzprofil mit Achsen (Strich = Schnitt Top 6), Karten, Traits, Urteil | drin; Achsen/Traits erst mit geladenem Report |
| Report: Liste, Bericht, Einordnung im Kader, Leiter | drin; Disziplinen als Kacheln, Wirkung je Disziplin ergänzt |
| Nebel-Band | drin |
| Erfundene Mockup-Werte (Intel-Stände, Team-Bestwerte) | nicht übernommen |

## 3. Einstellungen (ersetzt `team-settings/`, 2962 Zeilen)
Code: `app/foundation/einstellungen-modern/`. Fünf Reiter: Spielstände, Neues Spiel, Mitspieler und Delegation, Spielregeln, Team-Profil. Schreibwege: `runSaveAction`, `runNewGameSetup` (`/api/new-game`), `/api/team-settings/control` (Delegation, Besitzer oder Host), `saveTeamSettings` (Identität). **Neu:** `POST /api/team-settings/regeln` (Aktion `spielregel_update`, Host-Wache, in `api-write-route-policy` eingetragen) für den Scouting-Nebel-Schalter, für den es bisher keinen Schreibweg gab.

| Mockup-Element | Stand |
|---|---|
| Spielstände-Liste (Laden, Duplizieren, Löschen, Urheber), Tests/Sandbox-Bereich, Bereichswahl | drin |
| Details: Modus, Stand, Nebel, Wer steuert was, Sichern, Importstatus mit Warnungen, Gefahrenzone (Reset erst prüfen) | drin |
| Sicherungspunkte je Spieltag | fehlt (war im Mockup nur „Vorschlag“) |
| Neues Spiel: Modus, Wer spielt mit, Name, Sandbox, Klub-Raster je Liga, Vorschau, Anlegen | drin; Besitzer je Klub über C/F/R-Knöpfe statt Durchklicken; Mehrfach-Löschen entfällt |
| Mitspieler: Stufe und acht Bereiche je Team und Besitzer, Am-Tisch-Block | drin (alle Mehrspieler-Besitzer aus den Steuerungs-Einstellungen); „Bereit-Regel“ fehlt (Vorschlag, keine Engine) |
| Spielregeln: Nebel schaltbar, feste Regeln mit Schloss | drin |
| Identität je Team (Rohwerte) | drin als Reiter „Team-Profil“ |
| Strategie-Profil (Lore/Bias), KI-Automatik je Team, AI-Preseason-Diagnose | **nicht übernommen** (laut Mockup Werkzeuge für den Admin-Bereich, ohne Spielerwirkung); Folgeauftrag, falls gewünscht |

Zusätzlich: Navigationsname „Settings“ wurde „Einstellungen“.

## Aufgeräumt
Gelöscht: `app/foundation/scouting-center-v2/` (8 Dateien), `app/foundation/team-settings/` (3 Dateien), rund 2.700 Zeilen alte CSS in `app/globals.css` (`.nl-scout*`, `.nl-teamsettings*`, `.nl-newgame*`, `.scouting-report-*`, `.scout-grade-ring*`, `.scouting-queue*`, `.scout-verdict-*`, `.scouting-center-v2-*`). Tests auf die neuen Dateien umgestellt (Absichten erhalten): scouting-display-contract, foundation-scouting-ui-contract, scout-verdict-service, scouting-feinschliff-velo-look, foundation-home-v2-ui-contract, player-star-tier, new-game-setup-ui-contract, ein-weg-zum-neuen-spielstand, save-created-by, team-settings-aufraeumen-velo-look, foundation-performance-architecture.
