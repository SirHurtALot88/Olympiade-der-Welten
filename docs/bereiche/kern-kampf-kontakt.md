# Steckbrief: Kern Kampf und Kontakt

## Ziel
Ein gemeinsamer Kern für alle 20 Disziplinen statt 20 Einzellösungen: Kampfrollen, Verhalten je Figur, Körperkontakt, Dreck-Ebene, Trefferfeedback. Das sichtbare Geschehen entscheidet das Ergebnis. Pilot ist TDM mit Respawn.

## Bibel-Leitplanken
- „Kern“ Punkt 2 und 3: Was man sieht, ist, was berechnet wird; dreckiger Sport mit schwarzem Humor.
- „Jede Disziplin muss bestehen“: Kontakt-Check 1 bis 5 (Bild = Wertung, Kontakt bzw. Dreck, Rollen, Persönlichkeit, Dreck mit Folgen). Nicht jede Disziplin braucht Körperkontakt (Speedschach: Uhr, Ablenken).
- „Dreck-System“: Verletzungen mit Angreifer und Verteidiger, +0,5 PP für das Verletzen eines Gegners, Revanche nach Charakter.
- „Arbeitsweise zu Konzepten“: ein gemeinsamer Kern, Animationen als Baukasten.

## Chris-Entscheidungen
- 09.12.: „Dreckiger Sport“ ist höchste Priorität. Nahkämpfer prügeln, Fernkämpfer (Hunter, Ranger, Magier) halten Abstand und sind an der Waffe erkennbar; die Slots geben Persönlichkeit.
- 09.12.: Kampfrolle und Waffe als festes Spielerfeld, einmal per Bildsichtung befüllt (ca. 300 aktive Charaktere zuerst), von Chris korrigierbar. Heiler können immer auch normal angreifen.
- 09.12.: Eine deterministische Simulation mit Saat; Server und Browser rechnen mit demselben Code. KI-Begegnungen laufen kopflos in Node. Live-Eingriffe werden als Eingaben mit Zeitstempel gespeichert und nachgerechnet.
- 09.12.: Eingriffe ändern Verhalten, nie pauschal Werte; kein No-Brainer-Knopf.
- 09.12.: Konzepte zuerst, Balancing einmal am Ende; neue Mechaniken hinter einem Regel-Stempel (Rückweg `=alt`).
- 12.12.: Kein Permatod; TDM-Tote respawnen; eine Verletzung wiegt schwerer als ein Tod.

## Stand
- Kontakt-Regler existieren (`arena-engine/20-02`, Kampf `52-01`), wirken aber nur in wenigen Disziplinen. Persönlichkeiten existieren als Daten, wirken kaum auf dem Feld.
- Rollenfeld in den Spielerdaten: Chris hat freigegeben; **gebaut als P2 (13.12.)**: `data/generated/kampfrollen.json` (787 Figuren, Rolle + Waffe, Bildsichtung, von Chris korrigierbar), Zugriffe `kampfRolle`/`kampfWaffe`/`istHeiler` im Motor hinter dem Stempel `arenaKern`; Mischrollen (Chris, 13.12.): Tags geben die Heilung, das Bild die Kampfart; Wertung unverändert. Details `docs/design/tdm-benchmark-bau-13-12.md`.
- Kern-Konzept (Fable): **offen**, wartet auf Chris' „Go“ (PM-Übergabe 12.12.). Pilot TDM danach.
- Verletzungen sind noch Eignungsdifferenz, nicht simuliert (Konzept nötig).

## Offene Aufgaben
1. Kern-Konzept mit Mockup und Erklärung (Fable), dann Chris' „bau das“.
2. Rollen und Waffen taggen (Sonnet mit Bildern), Stichprobe durch Chris.
3. Pilot TDM mit Respawn, Last Team Standing als zweite Variante.
4. Danach Fechten/Kampf, Basketball (Defense, Steal, Rebound, Block), Staffel/Bahn (Rempler), Football.
5. Animations-Baukasten: Liste „benötigt / vorhanden“, Kosten schätzen (siehe `assets-pixellab.md`).

## Wichtige Dateien und Regeln
- `docs/design/spiel-bibel.md`, `docs/design/pm-plan-08-12.md` (Abschnitte Vision, Technik-Entscheidungen)
- `docs/regeln/abnahme-arena.md`, `docs/regeln/wertung-spieler.md`
- `arena-engine/CLAUDE.md`, `node scripts/engine-zusammensetzen.mjs --liste <disziplin>`
- `docs/design/kontakt-persoenlichkeit-16-11.md`, `docs/design/persoenlichkeits-taxonomie-konzept-08-11.md`

## Was ein Agent hier NIE tun darf
- Den Kern ohne Chris' Abnahme des Konzepts bauen oder ein Konzept eigenmächtig ändern.
- Messläufe (rho, Pp, Dauer) in der Konzeptphase; Balancing kommt einmal am Ende.
- Die Live-Wertung ohne Stempel verändern; den Fingerabdruck nicht ohne Absicht bewegen.
- `arena-engine/` Monolithen direkt bearbeiten (Module ändern, dann zusammensetzen).
- Neue Figuren oder Animationen bestellen (nur mit Chris' Freigabe für genau diesen Fall).
