# Teamhilfe-Statistik (Chris, 13.12.)

**Frage:** Wirken Hilfsaktionen („Bubblegrim zieht Camille am Seil hoch“, „schiebt an“) auf Zeit und Impact, und kann man sie zählen und zeigen?

**Befund (Engine gelesen):**
- Hilfsaktionen gibt es nur in **Climbing** (Seilschaft, `arena-engine/64-01-climbing-canyon-motor.js`, `stepClimbingCanyon`). Hockey und Basketball haben Vorlagen, sonst keine Helfen-Mechanik.
- Wirkung: Der Geholfene klettert kurz schneller (`schub`, Faktor `zugFaktor`), die Zeit ist die Wertung, also steigt sein Impact. Der Helfer zahlt: Hochziehen = Stillstand (`zugPause`) plus Puste, Anschieben = Puste. **Gutschrift für den Helfer gibt es nicht.** Netto kostet Hochziehen mehr Zeit, als der Geholfene gewinnt.
- Gezählt wurde schon (`gegeben`, `bekommen`), gezeigt nirgends.

**Gebaut (reine Anzeige, Fingerabdruck unverändert):**
- Zähler am Kletterer-Zustand (`CANYON.K`, keine Laeuferobjekte): `gezogen`, `geschoben`, `opferS` (Stillstand beim Hochziehen), `gespartS` (geschätzter Zeitgewinn des Geholfenen). Lesefunktion `canyonTeamStat`.
- HUD-Stand: `team` je Spieler (`HudMotorSpieler.team`), Sekunden in Zuschauzeit.
- Spalte **Hilf** in der Läufertabelle (Climbing) und auf dem Spielende-Bildschirm.
- **Teamplayer des Spiels** (`teamplayerDesSpiels`): meiste Hilfen, bei Gleichstand mehr geopferte Zeit; Kasten neben „Spieler des Spiels“ plus kleine Marke am Namen in der Tabelle.

**Nicht gebaut, Vorschlag an Chris:**
1. Helfer-Gutschrift in der Wertung (Hilfe zählt dem Helfer anteilig als Impact). Braucht neue Abnahme (rho, Pp, Fingerabdruck).
2. Spielerakte und Rekordbuch: Hilfen über Spieltage zählen braucht ein neues Feld in der gebuchten Leistung (`playerDisciplinePerformances`), also Buchung und Speicherstand.
3. Weitere Disziplinen (Schutz, Heilung, Schild im Kampf): Zahlen liegen im Motor vor (`st.heal`, `st.schild`, `st.tank`), eigene Anzeige später.
