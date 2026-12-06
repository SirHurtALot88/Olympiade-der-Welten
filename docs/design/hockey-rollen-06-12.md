# Hockey-Rollen „bringt / kostet“ in der Einsatzliste (06.12.)

## Befund

- Das verbindliche Mockup `public/mockups/einsatzliste-modern-17-11.html` kennt Hockey nicht (nur Basketball, Eiskunstlauf, Spurt,
  Battlefield) und keine „bringt/kostet“-Zeilen. Die Forderung steht im Konzept `rollen-wirkung-hockey-28-11.md` Abschnitt 3.2 und
  Stufe M (Mockup, „Chris sieht es vor dem Bau“); `hockey-rollen-bau-28-11.md` Abschnitt 7 Punkt 1 nennt sie „nicht gebaut“.
- Heute zeigt der Reiter „Rolle“ Rollenname, Beschreibung, Besetzer, Rechenweg, „Was hier zählt“ und Belastung, nichts zur Wirkung der
  Hockey-Rolle im Spiel (Scorer, Playmaker, Defensive, Torwart).

## Gebaut

Block „Bringt / kostet“ im Reiter „Rolle“, direkt unter der Rollenkarte, nur bei Hockey. Plus-/Minus-Zeilen im Stil der übrigen
Blöcke (`elm-ab`, Schrift über die Seitenvariablen, Farben `--bc-gut` / `--bc-warn`). Bei zwei Spielern je Seite eine Zusatzzeile
(ein Offensiver, ein Defensiver, höhere Abwehr-Güte spielt defensiv).

## Quelle der Werte (gezeigt = gebucht)

Die Wirkung ist im Motor Verhalten (`arena-engine/31-07-hockey-rollen.js`), keine abfragbare Zahl. Darum keine Prozentwerte, sondern
qualitative Sätze je Fokus. Zwei Anbindungen:

1. `HOCKEY_ROLLEN_TAFEL` (`lib/lineups/hockey-rollen-anzeige.ts`) spiegelt `FELDSPIEL_ROLLEN.hockey` des Motors (Fokus, Marke, Primär-,
   Nebenweg). `tests/hockey-rollen-anzeige.test.ts` liest `feldspielRollen()` aus dem Node-Motor und vergleicht Eintrag für Eintrag.
2. Der Block erscheint nur, wenn `hockeyFormatFuer(gameState, matchdayId) === "rollen"`, die Funktion, die den Kader-Umschlag füllt.
   In einer laufenden Saison ohne Stempel („neu“) und im Rückweg („alt“) rechnet der Motor keine Rollen, dann bleibt die Anzeige leer.

Der Slot einer Spielerposition kommt aus `resolveSlotRoleShortId("hockey", …)`, derselben Kennung, die die Arena versteht.

## Nicht Teil dieses Baus

- „Beste Rolle für diesen Spieler“ (Vorschau aus Primär- und Nebenweg), Warnung „kein Defensiver“ ab 4 je Seite, das Basketball-
  Gegenstück (Konzept `basketball-konzept-28-11.md`, Help Defense). Die Rollen-Marke in der Spielerkarte unter dem Feld.
- Wertung: unberührt (reine Anzeige), Fingerabdruck gleich Soll.

## Bilder

`docs/design/hockey-rollen-06-12/` (1920×1080 und 2560×1440, Kopie des Live-Spielstands `live-save`, Save `…liasqn`, Spieltag 6 mit
Hockey, Team A-A).
