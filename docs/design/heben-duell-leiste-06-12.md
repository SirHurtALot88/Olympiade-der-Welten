# Gewichtheben: Duell-Leiste zeigt die Paarung des Motors (06.12.)

**Befund.** Im Hantel-Duell-Format (Solo-Duelle) paarte die Duell-Leiste des Arena-HUD die Heber anders als der Motor: Leiste
„Platz 1 Calista – Nezhet … Platz 5 Blood – Ivera“, die Untertitel der Bühne „2. Blood – Executioner, 3. Brightpaw – Nezhet …“.
Die Leiste zählte 4 : 1 gewonnene Duelle, Banner und Buchung 3 : 2.

**Ursache.** `hudErlebnisStand()` (Modul 71) lieferte für Gewichtheben (`heben:true`, nicht `duell:true`) keine `duelle`. Das HUD
(`ArenaHudErlebnis.tsx`) fiel auf den Zweig „Solo-Duelle ohne feste Bretter“ zurück und paarte selbst: beide Seiten nach Impact
sortiert, Platz i gegen Platz i, Sieger nach Impact. Der Motor paart dagegen über den Slot (`baueHebenDuelle`, `duellNr`) und
entscheidet nach Zweikampf-kg.

**Änderung (reine Anzeige).**
- `arena-engine/71-ui-hud-einlauf-bedienung.js`: für Gewichtheben im Hantel-Format liefert die Sonde `duelle` aus `u.duellNr`
  (Paar = Heim- und Gast-Heber mit gleicher `duellNr`), Urteil über `hebenDuellEntschieden(u, true)` (dieselbe Funktion wie der
  Score-Bug), Stand = sichtbare Zweikampf-kg, `dran` aus der Warteschlange. Spieler tragen `brett = duellNr`. Keine neuen Felder an
  Spielerobjekten, kein `rr()`.
- `arena-engine/90-sonden-protokoll-export.js`: neue Messsonde `window.__arena.hudDuellProbe(disziplin, saat)` (Leiste, Banner,
  gebuchter Seitenstand, Paare).
- Wächter `tests/heben-duell-leiste-06-12.test.ts`: Node-Motor, fünf Saaten, Gewichtheben, Fechten, Tennis, Speed-Schach:
  Leiste = Banner = Buchung; bei Gewichtheben zusätzlich Paarung und Urteil je Duell = Motor.

**Andere Disziplinen.** Nicht betroffen: Fechten, Tennis und Speed-Schach (`duell:true`) lieferten die Leiste schon aus dem Motor
(Wächter bestätigt Leiste = Banner = Buchung). Breaking, Wettessen, Showcase, Eiskunstlauf paaren laut
`WERTUNGS_MODUS_TABELLE` ausdrücklich „Platz gegen Platz“ nach der eigenen Leistung; dort ist die Impact-Paarung des HUD gewollt.
Die Sandsack-Schicht (Gewichtheben, anderes Format) lieferte die Slot-Paarung schon.

**Fingerabdruck.** Unverändert (Engine nur im HUD-Lesepfad und in einer Sonde angefasst).

**Bilder** (echte App, 1920 x 1080, Kopie des Live-Spielstands, Hantel-Format erzwungen mit `OLY_FORMAT_VARIANTEN=aus-sofort`):
`docs/design/heben-duell-leiste-06-12/gewichtheben-b-lauf-1920.png` (laufend), `gewichtheben-f-ende-1920.png` (Ende, Leiste
Jolia–Diablo … Akame–Burster = Untertitel, 0 : 5 = Banner), dazu 2560 und 1710.
