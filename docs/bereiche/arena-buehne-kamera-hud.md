# Steckbrief: Arena, Bühne, Kamera, HUD

## Ziel
Die Arena fühlt sich an wie eine moderne Sportübertragung (Vorbild Formel 1, dazu NBA 2K) und läuft in **allen 20 Disziplinen** im 2,5D-Look: Bodenebene, Figuren nebeneinander, gekachelte Kulissen, Kamera folgt.

**Verbindlich (Chris, 13.12.):** Arena immer **2D-isometrisch** (Iso-Raute mit Höhenstufen, Welt größer als der Schirm, Regie-Kamera; `docs/design/iso-alle-20-konzept-12-12.md`, Mockup `public/mockups/iso-alle-20-12-12.html`): nie eine flache Seiten- oder Draufsicht bauen, auch nicht im Mockup; an der alten flachen Bühne nichts mehr verschönern, nur echte Blocker beheben (Chris, 13.12.).

## Bibel-Leitplanken
- „Arena als Sportübertragung“: keine Zufallszahlen über Köpfen; Stand, Position, Zeit und Rückstand in Tabellen und Einblendungen; man weiß immer, wo man steht.
- Kamera: Regie-Modus (schneidet zur Action, zoomt bei Verletzung, krassem Play, knappem Ende) und freier Modus (Klick auf Spieler); Streckenleiste anklickbar. Die Führung folgt immer einer nachvollziehbaren Logik.
- „Jede Disziplin muss bestehen“: Punkt 6 Spannung, Punkt 7 Dauer höchstens 3, eher 2 Minuten (Chris 26.12.), keine Zeitlupe.
- Ton: Publikum, Treffer, Pfiffe; Heimpublikum lauter.

## Chris-Entscheidungen
- 09.12.: Zeichnen nur im Browser; der Server rechnet nur. Keine Einzel-Bitmap als Feld (außer Suchbild-Disziplinen). Logik und Zeichnen trennen (feste Logiktakte).
- 09.12.: Das heutige HUD (Bandbreite, Über-/Unterperformance, PP) ist gut und bleibt.
- 09.12.: Blut und Gore: alles erlaubt, kein Schalter. Suno-Hymnen beim Einlauf: noch nicht.
- 12.12.: „nicht nur alles was neu bestellt wird! ALLE disziplinen müssen in dem look laufen! Ich will dann keine altlasten mehr sehen wie dieses hässliche gewichtheben wo nix passiert“. Gewichtheben und Wettessen werden komplett neu gebaut.
- 12.12.: „Fertig“ nur mit Kontaktbogen über alle Disziplinen und Formate (Regel `ui-stil.md`, 07.12.).

## Stand
- 2,5D-Ziel steht; Diagonalen kosten 5 statt 3 Richtungen je Animation (ca. +67 %), **offen**: ob „mit Laufen zuerst“ oder nur Angriff/Treffer/Tod.
- PR #2107 (Steuerleiste oben, Impact-Leiste unten): Code fertig, Kontaktbogen fehlt (Stand 12.12. abends).
- Wieder ins HUD (fehlen seit #2040): Mutator-Chips, Gegner-Aufschlüsselung, Basketball-Skillkarte.
- Ruckeln bei Takeshi (24 Läufer): Ursache ungemessen.

## Offene Aufgaben
1. Kamera- und Bühnenkonzept (Opus) mit 2,5D für alle 20; Takeshi neu denken (Wellen zu 4, Zwischenzeiten).
2. Time Trial: Fokus per Klick, Höhenprofil scrollen, Streckenleiste klickbar (Pro-Cycling-Manager-Stil).
3. Automatischer Arena-Sichtwächter über alle 20 Disziplinen.
4. Solo/Team klar in Einsatzliste und Score-Banner.
5. Spielende-Screen: Mockup liegt auf `claude/arena-spielende-mockup-07-12`, Browser-Prüfung offen.

## Wichtige Dateien und Regeln
- `docs/regeln/ui-stil.md` (Abschnitt „Arena: eine Regel für alle 20“, Kontaktbogen), `docs/regeln/abnahme-arena.md`
- `lib/foundation/battle-arena/`, `app/foundation/discipline-stage/`, `arena-engine/CLAUDE.md`
- `docs/design/stand-aller-disziplinen.md`, `docs/design/pm-plan-08-12.md` Abschnitt 5

## Was ein Agent hier NIE tun darf
- Ein Bau als „überall fertig“ melden ohne Kontaktbogen und eigene Sichtprüfung (Aufnahmen bei 1920×1080 und 2560×1440).
- Zeitlupe, Zufallszahlen über Köpfen oder zentrierte Schmalspalten einbauen.
- Eine Disziplin im alten Look lassen, weil sie „nicht neu bestellt“ wurde.
- Aufnahmen und Dev-Server parallel starten (immer nur ein Agent, `flock /tmp/oly-aufnahme.lock`).
- Die Wertung bei reiner Anzeige anfassen.
