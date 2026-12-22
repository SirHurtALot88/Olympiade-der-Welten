# Was bleibt von einer Saison gespeichert (22.12.)

Frage: Welche Werte der neuen Statistik-, Profil-, Karriere- und Award-Seiten stehen nach dem Saisonende noch im Spielstand?
Was nicht gespeichert wird, ist verloren. Grundlage: `main` plus PR #3054 (Zähler, MVS) und #3063 (Karriere-Archiv).

## Gespeichert

| Wert | Wo |
|---|---|
| Spieler je Saison und Disziplin: PP, Einsätze, Gold/Silber/Bronze, Top 10/25/50, bester Rang, Support, Verletzungen | `seasonSnapshots[].playerPerformances[]` |
| Spieler je Saison: Klub, OVR, MVS samt Rang, Marktwert, Gehalt, Vertrag | ebenda |
| Podest-Spieltage, Spieler des Spiels, Bank, Auslandssaison (Klub, Platz, PP, Einsätze), Ausfälle im Ausland | `seasonSnapshots[].karriereArchiv` |
| Spieler-Awards Platz 1 bis 3 mit Wert, Spieler des Spieltags | `seasonSnapshots[].awardsVergabe` |
| **Neu:** je Award die besten 25 mit Wert | `awardsVergabe.ranglisten` |
| Team-Endstand (Rang, Punkte, Punkte je Bereich, Kasse, Marktwert, Liga), Meister | `seasonSnapshots[].finalStandings` |
| Team-Medaillen je Liga und Disziplin (Platz 1 bis 3 mit Wert), Farb-Meister | `seasonSnapshots[].medaillenVergabe` |
| **Neu:** jedes Team × Disziplin: 3P-2P-U-N, Punkte, Wertung, Verhältnis (also auch Platz 4 bis 40) | `seasonSnapshots[].teamDisziplinBilanz` |
| **Neu:** zwölf Attribute je Spieler am Saisonende (und zu Beginn, wo es keine Vorsaison gibt) | `seasonSnapshots[].attributStaende` |
| Liga 1 oder 2: je Saison am Team; Spieler und Awards über ihr Team. **Neu:** bei Ligawechsel mitten in der Saison die Disziplinen je Team | `finalStandings[].leagueTier`, `playerPerformances[].teamBreakdown` |
| Transfers, Vertragsverlängerungen, gespielte Karten | `transferHistory`, `seasonState.contractEvents`, `kartenKonto` |
| Verletzungen mit Disziplin und Diagnose (neue Spiele) | `player.injuryHistory` |
| Frühere Leben: eine Saison bis `fruehere[i].saison` gehört zu Leben `i` | `gameState.playerLifecycle[].fruehere` |

Code der neuen Felder: `lib/season/statistik-nachlass.ts` und `lib/awards/awards-vergabe.ts`. Die neuen Schnappschuss-Felder
gehen nicht in den Browser (die Kurzfassung nennt ihre Felder einzeln) und werden von keiner Wertung gelesen. Eine Seite, die
sie zeigen will, muss sie in die Kurzfassung oder einen Nachlade-Weg aufnehmen.

Größe, gemessen an einer Kopie des Live-Standes (Spieltag 4, 40 Teams): Attribute 72 KB (gepackt 29 KB) in der ersten Saison,
später rund die Hälfte weil der Start entfällt; Bilanz rund 25 KB, Ranglisten rund 15 KB je volle Saison (hochgerechnet).

## Nicht gespeichert

- **Attribute von Auslandsspielern** ohne Einsatz bei uns (rund 2.200 je Saison).
- **Werte je einzelnem Spiel aus der laufenden Saison** (erwartete PP, Zerlegung des Wettkampfwerts und der Formänderung, Grund
  fürs Fehlen): Die Einzelzeilen werden nach der Saison bewusst verdichtet.

## Gibt es im Spiel noch nicht, also nichts zu speichern

- Bleibende Folge einer Verletzung (`docs/regeln/verletzung-folgen.md`, V4 offen).
- Statistik je Disziplin im Ausland (die Auslandswelt rechnet nur eine Summe).
- Awards „Kapitän der Saison“ und „Sprung der Saison“ (werden nicht vergeben).
