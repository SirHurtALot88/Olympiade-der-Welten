# Charakter und Anweisungen (Aufgabe 2.4, 23./24.12.)

Gebaut zuerst für **TDM** und die **Zeitfahr-Rundfahrt**. Die vier Anweisungen sind der Vorschlag aus `plan/disziplin-vision-23-12.md`; Chris kann sie ändern.

## Regeln

- **Vier Anweisungen je Spieler**, vor dem Spiel in der Einsatzliste wählbar: Angreifen, Stellung halten, Mitspieler schützen, Gegner jagen. Standard ist **Automatisch**, niemand muss wählen.
- **Automatisch (auch für die KI):** aus Kampf-Rolle und Persönlichkeit (Heiler schützen, Assassinen jagen, Draufgänger greifen an, Bollwerke halten).
- **Eigensinnige hören nicht immer.** Die Chance ist eine weiche Kurve aus Teamgeist und Professionalität (kein Deckel), gewürfelt einmal je Spiel aus der Spielsaat. Wer nicht hört, ruft „Ich mach mein Ding!“, und der Spielverlauf nennt die ignorierte Anweisung.
- **Charakter allein wirkt auch ohne Befolgen:** Aggressive greifen etwas eher an und rempeln eher, Teamspieler schützen und helfen etwas eher. Freunde und Rivalen wirken wie bisher (`sozial-baustein.md`).
- **Nur Gewichte auf Entscheidungen, die ohnehin fallen.** Keine neue Nähe, kein neues Ereignis außer dem Ruf, kein zusätzlicher Wurf aus `rr()`.
- **Bewegung folgt der Entscheidung:** Zielwahl und Einsatz bestimmen, wohin die Figur läuft. Wer jagt, bekommt eine Beute (zuerst den eigenen Rivalen), jeder Jäger eine andere.

## Stempel

`seasonState.charakterAnweisungen` (`lib/resolve/charakter-anweisungen.ts`), **nur neue Spiele**. Rückweg `OLY_CHARAKTER=alt`, Notbremse `alt-sofort`. Ohne Stempel ist jeder Faktor 1, der Fingerabdruck bleibt.

## Wo es steht

| Teil | Datei |
|---|---|
| Zahlen, Wörter, Standard, Folge-Chance | `arena-engine/20-06-kern-charakter.js` (`CHA`) |
| TDM | `82-01` (Zielwahl, Schützen, Einsatz, Rückzug), `82-02` (Aufstellen, Ruf) |
| Rundfahrt | `61-12` (Angriff, Mitgehen, Nachjagen, Ruf), `64-06` (Rempeln, Anschieben, Hochziehen) |
| Werte an den Motor | `lib/foundation/battle-arena/arena-kader-adapter.ts` (`cw` = Teamgeist, Professionalität, Aggressivität) |
| Wahl des Managers | `LineupDraftModifierSide.anweisungen`, `lib/lineups/anweisungen.ts`, Einsatzliste |

## Neun Werte (30.12.)

Chris 30.12.: Die Charakterwerte sind „Prio“, alle neun sollen im Kampf wirken und zu sehen sein, später in allen Disziplinen. Baustein `arena-engine/20-10-kern-charakter-neun.js` (`CHN`), angeschlossen zuerst im TDM.

Persönlichkeit bestimmt, **was** jemand tut, nie **wie gut**: kein Zuschlag auf Wucht oder Deckung.

| Wert | Entscheidung im TDM | Wort an der Figur |
|---|---|---|
| Aggressivität, Teamgeist, Professionalität | wie oben (Angreifen, Schützen, Folgen) | Ruf „Ich mach mein Ding!“ |
| Ehrgeiz | geht auf den angeschlagenen Gegner; dreht etwas später ab | „Der ist fällig!“ |
| Nervenstärke | schwach: zieht sich früher zurück und zögert unter Druck (verliert den Zug) | „wird nervös“, „zögert“ (Figur wankt) |
| Fairness | fair: nicht zu dritt auf einen, nicht auf den Wankenden; unfair: fällt mit her, foult eher | „Eins gegen eins“, „Alle drauf!“ |
| Loyalität | deckt eher (Freunde erst recht), bleibt angeschlagen bei den Seinen | „Finger weg!“, „bleibt dran“ |
| Rampenlicht | sucht den stärksten Gegner; lässt sich nach einem Ausschalten feiern (verliert den Zug) | „Der gehört mir!“, „Habt ihr das gesehen?“ |
| Führung | ab 63 gibt die Figur ihr Ziel vor, wer daneben steht, zieht eher mit | „Auf den da!“ |

- **Stempel:** Feld `neun` in `seasonState.charakterAnweisungen`, **nur Spiele, die ab dem 30.12. neu angelegt werden**. Umschlag `formatByDisciplineId.charakterNeun="neu"`. Rückweg `OLY_CHARAKTER_NEUN=alt` (wirkt sofort); `OLY_CHARAKTER=alt` schaltet ihn mit ab. Die Testansicht Battle Arena zeigt die Regel.
- **Zufall** nur aus der Spielsaat, kein `rr()`. Ohne Marke rechnet der Motor wie vorher.
- **Anzeige:** Ereignis `wesen`, je Figur und Anlass einmal je Spiel und höchstens alle 3 Takte eines; `zögert` und Feiern jedes Mal, weil sie einen Zug kosten. Die Regie schwenkt dafür nicht um.
- **Für das Sammeln vor dem Angriff:** `chaNeunWartet(figur)` gibt -1 (rennt allein los) bis +1 (wartet auf die anderen).
- **Kleine Stichprobe** (30.12., Kopie des Live-Spielstands, 60 Spiele): stärkeres Team gewinnt 49 ohne, 50 mit. Keine rho-Neuabnahme.

## Weitere Disziplin anschließen

`chaSetzen(figur, spieler, wahl, rolle, persönlichkeit, wurf)` beim Aufstellen, dann `chaNeig(figur, "angreifen"|"schuetzen"|…)` als Faktor an eine Entscheidung. Dazu die ID in `CHARAKTER_ANWEISUNGEN_DISZIPLINEN` und `ANWEISUNG_DISZIPLINEN`, im Eingabe-Hash, und in `50-01` beim Übernehmen in `place`.

## Kleine Stichprobe (24.12., Kopie des Live-Spielstands)

| | ohne Regel | mit Regel |
|---|---|---|
| TDM, stärkeres Team gewinnt (384 Spiele) | 339 | 332 |
| Rundfahrt, stärkeres Team gewinnt (96 Spiele) | 76 | 77 |

Der Unterschied liegt im Rauschen. Im Schnitt hört ein Spieler zu 81 %; 29 von 536 Kaderspielern hören seltener als jedes zweite Mal. Keine rho-Neuabnahme, keine Saisonläufe.

**Neun Werte dazu:** beim Aufstellen `chaNeunSetzen(figur, spieler)`, dann je Entscheidung eine Funktion aus `20-10` (`chaNeunZiel`, `chaNeunRueckzug`, `chaNeunZoegert`, `chaNeunPose`, `chaNeunSchutz`, `chaNeunDreck`) und `chaNeunMelden` für das Bild. Der Adapter liefert die neun Werte schon für jede Disziplin, sobald die Marke da ist.
