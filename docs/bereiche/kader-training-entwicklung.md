# Steckbrief: Kader, Training, Entwicklung

## Ziel
Wenige, wirksame Entscheidungen: Kader aufstellen, Training als Richtung, Entwicklung aus Ursachen. Zero to Hero und Spieler-Geschichten sind der größte Spaß. Kein Mikromanagement.

## Bibel-Leitplanken
- „Manager, Eingriffe, KI“: Training gibt eine Richtung vor, der Rest passiert automatisch; Einsetzen macht man selbst, ein Assistent ist optional; Taktik-Tüfteln (Formkarten, schonen) erwünscht.
- „Spieler und Stars“: Persönlichkeit, Beziehungen im Kader, Alter (seit 18.12.), Spielerakte.
- „Dreck-System“: Verletzungen.

## Chris-Entscheidungen
- 18.11.: Form, Moral, Formkarten sind scharf. Eine Wahrheit für Kartenwerte (`calculateFormModifierForSide` über `formkartenZerlegungFuerSpieler`). Mutator = Form, keine Punkte.
- 18.11.: Verletzt heißt nicht einsetzbar (nicht manuell, nicht von der KI, nicht per Auto-Auffüllen) und 50 % Basisleistung in der Verletzungs-Disziplin.
- PP: Leistungsmaß, Top-Spieler um 5 je Disziplin; Skala C2, Ergebnisskala E1, Tagesanker.
- Training wirkt je Spieltag, Ziel-Disziplin mit Primär-/Nebenweg; Verletzte trainieren nicht; Alter gibt es (Stempel `alterRegel`). Vorlieben je Saison: 2 Lieblings-, 1 ungeliebte Disziplin.
- 07.12.: **Leicht < Mittel < Hart immer**; der Intensitätswunsch wirkt nur klein über Moral/Team-Stimmung.
- Entwicklung je Saison nach Verteilung 10/20/40/20/10 % (OVR-Änderung), aus Ursachen, nicht aus dem Würfel.
- 12.12.: Beziehungen im Kader (Freund-/Feindschaften) mit Wirkung; Wohl der Spieler (Spielzeit, Verhältnis zu GM und Kapitän, Teamerfolg, Verletzungsangst, Gehalt im Vergleich).
- 09.12.: Kampfrolle und Waffe als festes Spielerfeld (siehe `kern-kampf-kontakt.md`).

## Stand
- Trainingstempo 1,5 (#2051) und Intensitätsregel (#2037) gemergt. Kapitän (Profil, Captain-Wahl): PR #2110, 3 Aufnahmen fehlen (Stand 12.12.).
- Formkarten-Plätze: im Code nimmt Platz 1 Plus oder Minus, Platz 2 nur Plus; Chris hatte es umgekehrt beschrieben. Klärung **offen**.
- Ein Spieler mit +61 Attributpunkten im Trainingstempo ist zu prüfen: **offen**.

## Offene Aufgaben
1. PR #2110 abschließen und mergen.
2. Kleine Positionen Welle 2/3: Trainingstempo-Ausreißer +61, Kader Drag & Drop und Pfeiltasten, Markierungen für Forderungen, Solo/Team-Kennzeichnung in der Aufstellung.
3. Spielerakte und Beziehungen (mit `zwischen-den-spieltagen.md`).
4. Rollen- und Waffenfeld befüllen (Bildsichtung).

## Wichtige Dateien und Regeln
- `docs/regeln/wertung-spieler.md`, `docs/regeln/regel-stempel-vorlage.md`
- `lib/training/`, `lib/progression/`, `lib/morale/`, `lib/lineups/`
- `app/foundation/CLAUDE.md`

## Was ein Agent hier NIE tun darf
- Einen Pfad bauen, der Kartenwerte selbst mit x2 rechnet; Verletzte einsetzen oder trainieren lassen.
- Ein Alter oder Altersabbau einführen; Entwicklung aus dem Würfel statt aus Ursachen.
- „Hart“ unter „Mittel“ oder „Leicht“ rechnen lassen.
- Die Wertung bei reiner Anzeige anfassen; Fingerabdruck ohne Absicht bewegen.
- Die Eignungsmatrix (`official-discipline-weights.ts`) ändern.
