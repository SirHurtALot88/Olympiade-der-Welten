# Teamhilfe-Statistik (Chris, 13.12.)

**Frage:** Wirken Hilfsaktionen („Bubblegrim zieht Camille am Seil hoch“, „schiebt an“) auf Zeit und Impact, und kann man sie zählen und zeigen?

**Befund (Engine gelesen):**
- Hilfsaktionen gibt es nur in **Climbing** (Seilschaft, `arena-engine/64-01-climbing-canyon-motor.js`, `stepClimbingCanyon`). Hockey und Basketball haben Vorlagen, sonst keine Helfen-Mechanik.
- Wirkung: Der Geholfene klettert kurz schneller (`schub`, Faktor `zugFaktor`), die Zeit ist die Wertung, also steigt sein Impact. Der Helfer zahlt: Hochziehen = Stillstand (`zugPause`) plus Puste, Anschieben = Puste. **Gutschrift für den Helfer gibt es nicht.** Netto kostet Hochziehen mehr Zeit, als der Geholfene gewinnt.
- Gezählt wurde schon (`gegeben`, `bekommen`), gezeigt nirgends.

**Gebaut (reine Anzeige, Fingerabdruck unverändert):**
- Zähler am Kletterer-Zustand (`CANYON.K`, keine Laeuferobjekte): `gezogen`, `geschoben`, `opferS` (Stillstand beim Hochziehen), `gespartS` (geschätzter Zeitgewinn des Geholfenen). Lesefunktion `canyonTeamStat`.
- HUD-Stand: `team` je Spieler (`HudMotorSpieler.team`), Sekunden in Zuschauzeit.
- Spalte **Support** (Chris: „nenn die Spalte Support“) in der Läufertabelle (Climbing) und auf dem Spielende-Bildschirm.
- **Teamplayer des Spiels** (`teamplayerDesSpiels`): meiste Hilfen, bei Gleichstand mehr geopferte Zeit; Kasten neben „Spieler des Spiels“ plus kleine Marke am Namen in der Tabelle.

**Gespeichert und über die Saison gezeigt (Chris 13.12., „1-3 ja“, Punkt 2):**
- Der Motor liefert das Feld `support` (`gegeben`, `bekommen`, `gezogen`, `geschoben`, `opferSek`) über einen **eigenen Einstieg `spieleBahnMitSupport`**, nicht in `spieleBahn` selbst: der Wertungs-Fingerabdruck hasht das ganze Ergebnis von `spieleBahn`, ein Zusatzfeld dort hätte 6 Climbing-Zeilen bewegt. Beide Läufer (Chromium und Node) rufen den neuen Einstieg für das Bahn-Chassis. **Wer künftig Anzeige-Felder an Bahn-Ergebnisse hängt, tut es ebenso.**
- Weg bis zur Akte: Runner (`arena-support.ts`) → Team-Punkte → Vorlauf-Dienst → Vorschau (`topPlayers`) → Ergebnis-Mapper → `playerDisciplinePerformances.support`. Nur gesetzt, wenn jemand geholfen oder Hilfe bekommen hat.
- **Spielerakte:** Karriere-Reiter, Tafel „Support“ (Saison und Karriere), aus den Laufbahn-Zählern (`player-discipline-laufbahn.ts`, `player-support.ts`).
- **Rekordbuch:** Rekord „Meiste Hilfen in einem Spiel“ und Saisonreihe „Hilfsbereitester Spieler der Saison“ (`league-record-book.ts`).

**Nicht hier gebaut (Chris-Entscheidung):**
1. Helfer-Gutschrift in der Wertung: kommt gebündelt in die H4-Abnahme im Höllenschlund-Thread (braucht rho, Pp, Fingerabdruck).
2. Schutz im Kampf (Heilung, Schild, Frontlinie als Support-Stat): kommt mit der TDM-Benchmark; Zahlen liegen im Motor vor (`st.heal`, `st.schild`, `st.tank`).
