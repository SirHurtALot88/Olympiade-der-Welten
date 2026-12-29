# Tennis: Zusammenschnitt und Erklärung (29.12.)

Chris (29.12.): erst alle 20 Disziplinen auf eine verständliche Basis. Reine Anzeige, Rechnung und Fingerabdruck unverändert.

## Vorher unklar
- Jeder Ballwechsel dauerte unter 2 s, 72 Stück in gut 3 Minuten, die fünf Duelle wechselten sich in drei Durchgängen ab.
- Die große Zahl oben zählt Duelle, in denen ein Team gerade vorn liegt (halbe bei Gleichstand); sie geht darum auch zurück.
- Kein Wort, wer aufschlägt, wie viele Punkte ein Duell hat, was ein Punkt bewirkt und warum er fiel.
- Figuren klein, immer dieselbe Totale.

## Jetzt
- Gezeigt werden die wichtigen Ballwechsel (Duellauftakt, Entscheidung, letzter Punkt, Führungswechsel, Breaks), rund 3 Minuten; Auswahl über `regieWaehle` (33-05).
- Ansage oben: Duell, Durchgang, Punkt, wer aufschlägt, Stand, Duellball. Ergebnis mit Grund aus dem Punktvergleich in Worten (ohne Zahlen, Aufschlagvorteil) und Folge.
- Aufschläger und Rückschläger (samt Doppelpartnern) sind immer im Bild; Tafel und „ASS!“ weichen ihnen aus.
- Die große Anzeige (App) zeigt beim Tennis den laufenden Duellstand (`71-01`, nur Anzeige).
- Nahkamera auf den Ballwechsel, größere Figuren, Zwischenstand zwischen den Durchgängen.
- Zählweise der Rechnung bleibt: ein Duell hat 12 Punkte (Doppel 24), keine Spiele und Sätze. Echte Tenniszählung wäre eine neue Regel mit Abnahme.
- Knopf „Ganzes Spiel“ zeigt jeden Ballwechsel. Rückweg `?tennisregie=0` oder localStorage `olyTennisRegie="0"`. Quick-Sim und Sonden laufen im alten Takt.

Modul: `arena-engine/46-12-tennis-iso-court.js`.
