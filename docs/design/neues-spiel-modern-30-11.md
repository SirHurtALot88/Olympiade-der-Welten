# Start, Spielstandwahl und Neues Spiel im neuen Stil (Fable, 30.11.)

Auftrag Chris, 30.11.: der ganze Weg vom Einstieg bis zum ersten Spieltag als klickbares Mockup, jede vorhandene Funktion mit
Platz, nichts erfunden, die neuen Regeln sichtbar. Das ist ein Entwurf: kein App-Code angefasst, nichts committet, 0 PixelLab-Generationen.

## Ansehen

| Was | Datei |
|---|---|
| Mockup, klickbar | `public/mockups/neues-spiel-modern-30-11.html` |
| Bilder | `docs/design/neues-spiel-modern-30-11/01` bis `07` |

Adresse: `?v=start|neu|raum`, `?modus=manager|battle`, `?z=leer|fertig`, `?still=1` (ohne graue Mockup-Leiste).

| Bild | Zustand |
|---|---|
| `01-spielstaende-1920.png` | Einstieg: Spielstand-Liste, aktiver Spielstand, Online-Raum, Werkzeuge |
| `02-neues-spiel-battle-1920.png` | Neues Spiel, Battle Mode, zwei Ligen, drei Menschen |
| `03-neues-spiel-manager-angelegt-1920.png` | Manager Mode, nach „Anlegen“: Blatt mit den acht Schritten bis Spieltag 1 |
| `04-warteraum-1920.png` | Online-Raum: Code, Mitspieler, Teams verteilen, Spiel starten |
| `05`, `06`, `07` | Neues Spiel bei 2560×1440 und 1710×1112, Spielstände bei 1710×1112 |

Geprüft bei 1920×1080, 2560×1440 und 1710×1112: kein Seitenscroll, kein Überlauf, keine Konsolenfehler.

## Aufbau

Drei Ansichten unter einem Kopf, wie Reiter. Die Icon-Schiene zeigt vor dem Spiel nur den Einstieg.

1. **Spielstände.** Links die sortierbare Liste (Name, Modus, Saison und Spieltag, wer wie viele Teams hat, zuletzt gespeichert),
   darunter der Einstieg ins neue Spiel mit den acht Schritten. Rechts der aktive Spielstand mit „Weiterspielen“, der Online-Raum,
   die Werkzeuge und der Regelstand neuer Spiele.
2. **Neues Spiel.** Eine Seite statt eines langen Assistenten: links Modus, Name, Einstellungen; in der Mitte alle 32 Klubs
   (im Battle Mode als zwei Ligen nebeneinander); rechts „Wer steuert was“, „Regelstand dieses Spiels“ und die Prüfung. Unten
   das Dock mit Status, dem Weg danach, „Setup prüfen“ und „Neues Spiel anlegen“.
3. **Online-Raum.** Raum-Code, Mitspieler mit Bereit-Status, Teamverteilung des Hosts, „Spiel starten“.

Bedienung der Klubs: erst die Farbe wählen (Chris, Franky, Ramona, KI), dann Klubs antippen. Das ersetzt das heutige zweite Raster
für Mitspieler. Höchstens vier Klubs je Mensch, ohne eigenen Klub bleibt „Anlegen“ gesperrt und sagt warum.

## Funktionen heute → Platz im Mockup

| Funktion heute (Quelle) | Platz im Mockup |
|---|---|
| „Weiterspielen“, wenn ein aktiver Spielstand existiert (`HomePageClient.tsx`) | Kopf rechts und Karte „Aktiver Spielstand“ |
| „Neues Spiel“ führt in den Anlege-Weg | Reiter „Neues Spiel“, Knopf in der Karte, Leiste „Neues Spiel“ unten |
| „Angemeldet als …“, Name aus dem Login | Kopf rechts |
| Raum erstellen mit Team-Verteilung (sechs Presets), Raum beitreten mit Code, Verbindungsstatus | Karte „Online-Raum“ |
| Fehlermeldungen (Server weg, keine Antwort) | Marke „Server verbunden“ in der Karte, Meldung als Toast (im Mockup nicht ausgelöst) |
| Save-Bereich filtern (Alle, Solo 1/2/4, Multiplayer 1v1/2v2/4v4, Custom) | Auswahlfeld im Kopf der Liste |
| Aktiven Spielstand wechseln, „Als aktiv setzen“ | Knopf „Aktivieren“ je Zeile |
| Klonen, Snapshot, Löschen je Spielstand | Knöpfe je Zeile |
| Mehrere auswählen, ausgewählte löschen | Knöpfe im Kopf der Liste, Häkchen je Zeile |
| Manuell speichern, Save duplizieren | Karte „Werkzeuge“ |
| Season-Start-Reset prüfen, danach in der Gefahrenzone ausführen | Karte „Werkzeuge“, Gefahrenzone mit dem Vorher/Nachher der Prüfung |
| Marken je Spielstand: Aktiv, Battle/Management Mode, Saison, Spieltag, zuletzt gespeichert, von wem, S1-Endstand, S2-Start, Sandbox, Stable Testpoint, Test Writes | Zeile der Liste (zweite Zeile unter dem Namen für Bereich und Marken) |
| Quelle des Spielstands, Save-ID | Marke in der Karte „Aktiver Spielstand“; die ID bleibt im Tooltip |
| Importstatus mit Warnungen zum Aufklappen | vier Kacheln in „Werkzeuge“ |
| Moduswahl Manager / Battle, dauerhaft (`new-game-mode-picker`) | „1 · Modus“ |
| Liga-Zuordnung im Battle Mode, Team verschieben, Warnung bei ungleich 16/16 | zwei Liga-Spalten, Knopf ⇄ je Klub, Zähler im Liga-Kopf, Hinweis in der Prüfung |
| Klub-Raster: eigene Klubs wählen, bis zu vier, auch Liga 2 | „4 · Klubs verteilen“ |
| Mitspieler Franky und Ramona zuweisen | dieselben Kacheln, Farbe „Franky“ oder „Ramona“ |
| Teamprofil öffnen (ⓘ) | Knopf „i“ je Klub |
| Portfolio-Kennzahlen (deine Teams, KI-Teams, 2. und 3. Spieler) | „Wer steuert was“ |
| Save-Name, Sandbox-Marke | „2 · Spielstand“ und „3 · Einstellungen“ |
| Presets Solo 1 Team und Online 4v4 (`NEW_GAME_VISIBLE_PRESET_IDS`) | „Schnellwahl“ |
| Setup prüfen (Trockenlauf): Baseline, Saison, Besitz, Raum, Hinweise, Blocker | Karte „Prüfung“ und Dock |
| Neues Spiel anlegen, gesperrt ohne eigenen Klub, mit Grund | Dock rechts, Grund links im Dock und in der Prüfung |
| Erfolgs- und Fehlermeldung | Blatt „Spielstand angelegt“, Meldungen in der Prüfung |
| Die acht Schritte des `newGameFlow` bis zur Einsatzliste | Blatt nach dem Anlegen, Leiste im Dock, Leiste auf der Startseite |
| Warteraum: Mitspieler (Rolle, Teams, Status), Teams verteilen mit Preset, Sperre während eines Spieltags, Bereit, Spiel starten, „Zum Spiel“, Weitergehen ohne getrennten Mitspieler (`RoomPageClient.tsx`, `FoundationRoomFlowBar`) | Ansicht „Online-Raum“ |
| Einladungslink mit Namenseingabe, „Raum nicht verfügbar“ | nicht gezeichnet; gleiche Karte „Raum-Code“ mit Meldung (siehe offene Fragen) |

## Neu sichtbar gegenüber heute

| Was | Stand im Code |
|---|---|
| **Regelstand dieses Spiels** (Wertung C2/E1/Tagesanker, Formkarten Plus/Minus, Format-Varianten, Form und Moral, Entwicklung, Trainingsvorlieben, Startbudget-Staffel, Sponsor-Topf, Arena, Medaillen, Marketing, Vorstand, Liga) | Alle Stempel werden beim Anlegen gesetzt; heute zeigt die Seite keinen davon |
| **Startkasse je Klub** als „Start 393 C · 315 + 78“ | Staffel `20 + 2 × (32 − Platz)` aus `startbudget-staffel.ts`; die Budgets im Mockup sind erfunden |
| **Delegationsstufe je Mensch** (Voll selbst, Halbautomatik, Voll KI) mit den acht Bereichen | Stufen und Bereiche aus `team-delegation.ts`. Heute beim Anlegen nicht wählbar: Ramona startet fest in der Halbautomatik, geändert wird später in den Einstellungen |
| **Fog of War an/aus** | Das Feld `scenarioMeta.scoutingNebelAus` existiert, ein Schalter beim Anlegen fehlt |
| **Menschen je Spielstand** in der Liste (C 1 · F 1 · R 1 · KI 29) | Daten liegen im Spielstand, die Liste zeigt sie heute nicht |

## Offene Fragen an Chris

1. **Startbudget-Standard.** Im Code steht +20 C für Budget-Platz 32 und je Platz besser +2 C (Platz 1 +82 C, #1703). Im Auftrag stand
   „+2/+40“. Welche Zahl gilt? Das Mockup zeigt den Code-Stand.
2. **Delegation beim Anlegen.** Soll die Stufe je Mensch schon hier wählbar sein, wie gezeichnet, oder bleibt es bei der festen Vorgabe
   und der Änderung in den Einstellungen?
3. **Fog of War.** Schalter beim Anlegen wie gezeichnet, zusätzlich später in den Einstellungen umschaltbar?
4. **Spieldauer.** Du hast sie als neue Regel genannt. In diesem Checkout gibt es dafür keinen Stempel; sie fehlt deshalb im Regelstand.
   Sobald sie im Spielstand steht, bekommt sie eine Zeile unter „Formate“.
5. **Schnellwahl.** Reichen „Solo 1 Team“, „Online 4v4“ und „Eigene Auswahl“, oder sollen Vorlagen wie „Chris + Franky + Ramona je ein Team“ dazu?
6. **Online-Raum mit Ramona.** Der Raum kennt heute nur Host und einen Mitspieler (Chris, Franky). Soll Ramona dort als dritte Farbe dazu?
7. **Schiene vor dem Spiel.** Gezeichnet ist eine kurze Schiene (Spielstände, Neues Spiel, Online-Raum, Einstellungen, Abmelden). Passt das,
   oder soll die Startseite ohne Schiene auskommen?
8. **Werkzeuge.** Saisonstart-Reset und Importstatus sind Diagnose. Sollen sie auf der Startseite bleiben oder in die Einstellungen wandern?
