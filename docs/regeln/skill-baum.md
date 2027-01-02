# Skilltree (Stempel `seasonState.skillBaum`)

**Chris, 31.12.:** grafischer Baum wie in Diablo, Pfade gelost, umskillbar, drei Sets (Kampf, Tempo, Kreativ) mit allen 20 Disziplinen,
KI wählt vor, Reiter „Skills“ weit vorne. Ulti ist die Krone des Pfads, Skill-Bilder werden gezeichnet (Ausnahme von der PixelLab-Regel,
nur für diese Bilder), verborgenes Talent kommt. **Chris, 02.01.:** „du kannst auch weiter an den skilltrees für die spieler arbeiten“.
Konzeptseite: https://claude.ai/artifact/6bjfLM6i3FLggcAYbhhMki

## Stand 02.01. (nur Anzeige, wirkt nicht auf die Wertung)
- **Nur neue Spiele.** Allein „neues Spiel“ setzt `skillBaum {saat, abSaison}` (`lib/resolve/skill-baum-regel.ts`). Rückweg `OLY_SKILL_BAUM=aus` (für neu angelegte Spiele).
- Reiter im Spielerprofil nach „Überblick“, nur in Spielen mit Stempel, mit Ausbau-Knoten, Legende und „Als Nächstes“. Aufgeteilt ist nur der **Druid** (`lib/skills/skill-baum-daten.ts`).
- **Ein Baum, drei Äste (Chris, 02.01.:** aus mehreren Unterklassen kombinieren, erste Skills am Anfang frei; Aufteilung vorgeschlagen, noch nicht
  bestätigt): Mitte = gezogener Pfad der Haupt-Unterklasse mit Ulti, links und rechts je eine weitere Unterklasse (3 Skills), sonst weitere eigene Pfade.
- Der erste Skill jedes Asts ist frei. Mitte nach Alter beim Spielstart: bis 20 ein Skill, bis 23 zwei, bis 26 drei, ab 27 auch die Ulti.
- Aktiv: Erkennungs-Skill, je einer aus Mitte und Seitenast, dazu die Ulti.
- Fremde Spieler zeigen nur den Erkennungs-Skill, alle anderen Knoten gleich als „?“.
- Bilder: `public/skills/`, Quellen und Rezept in `scripts/skill-bilder/`.

## Kommt später
Wirkung im Kampf (Rechenkern PR #3933, noch nicht gemergt), Lernen mit Spieltagen, Ausbau wählen, Umskillen, Scouting in Stufen, verborgenes
Talent, Team-Übersicht, Tutorial-Hinweis, die übrigen 54 Unterklassen.
