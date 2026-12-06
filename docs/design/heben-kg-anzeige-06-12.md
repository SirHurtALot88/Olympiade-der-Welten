# Gewichtheben: zwei Zahlen für denselben Zweikampf (06.12.)

**Befund.** Am Ende stand auf der Bühne unter Calista „Zweikampf 242 kg“, in der Duell-Kachel des HUD 277 (Harlan: 200 gegen 229).

**Ursache.** Beide Zahlen sind richtig, meinen aber Verschiedenes. Das Duell wird auf der **Sinclair-normierten** Summe entschieden und gebucht (`u.summe`, `hebenDuellEntschieden`; Kachel und Karten lesen sie über `hebenSichtbareSumme`, Modul 71-01). Die Bühne zeigt die **gehobenen kg der Größe** (`sinclairAnzeige(kg, groesse)`, Modul 41-01, Koeffizient 1,145 bei Größe 5: 242 x 1,145 = 277). Die Größe ist nur Anzeige (`docs/design/gewichtheben-plan.md` 6.3: „309 kg · 480 Sinclair“, wenn beide Zahlen stehen); die Bühnenzeile zeigte aber nur die eine. Bei verschiedenen Größen kann die kg-Zahl daher sogar das Gegenteil des gebuchten Siegers nahelegen. Zusätzlich zählte die Bühnenzeile bei Nullwertung (eine Übung ganz gezeigt, nichts gültig) die halbe Summe, gebucht ist 0.

**Änderung (reine Anzeige).**
- `46-05`: neue `hebenZweikampfSinclair(u)` / `hebenZweikampfText(u)`; die Zeile unter dem Heber lautet „Zweikampf 242 kg · 277 Sinclair“ (bei Nullwertung „—“).
- `71-01`: Duell-Einträge tragen `einheit: "Sinclair"`; `ArenaHudErlebnis.tsx` hängt „Sinclair“ an den Stand in den Spielerkarten („277 : 229 Sinclair · gegen …“), Tooltip an der Kachel.
- `90-03`: Sonde `hudDuellProbe` liefert zusätzlich `buehnenZeile` je Heber.
- Wächter `tests/heben-kg-anzeige-06-12.test.ts`: fünf Saaten, Sinclair der Bühnenzeile = Kachel = gebuchte Summe.

**Fingerabdruck:** gleich Soll (GESAMT `7149de1b9551`). **Bild:** `docs/design/heben-kg-anzeige-06-12/gewichtheben-ende-1920x1080.png` (echte App, Kopie des Live-Spielstands, Hantel-Format erzwungen).
