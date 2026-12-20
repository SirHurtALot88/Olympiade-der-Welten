# Zeitfahren: Support-Karte nur mit Akteur und Ziel im Bild (20.12.)

Reine Anzeige, Fingerabdruck e66607abe917 gleich. Regel (Chris): jede gerechnete Aktion ist sichtbar, Akteur und Ziel zusammen im Bild, die Kamera hält kurz drauf. Das gilt auch für Anschieben und Hochziehen (Art `support`).

## Befund
Bild `/mnt/project-files/abnahme/zeitfahren-einblender-20-12/nachher-gleichzeitig-1920.jpg`: Karte „The Dark Lady schiebt Grizz an“, Kamera auf SER (Nachzügler).

1. **Zeit:** Karte = `hudCallout`, 3400 ms Wandzeit (`ptSet`); Kamera-Halt = `ZF_KO_HALT.anschieben` 2,2 Anzeigesekunden in Rennzeit. Bei Tempo 4× (Bild) lebt die Karte rund 13 Anzeigesekunden und liegt über zig anderen Schnitten.
2. **Paarwechsel:** Mehrere Support-Ereignisse im Startpulk (Spur: bis zu drei binnen 0,3 s). Jedes setzt den Halt neu, die Karte des ersten blieb stehen, während die Kamera schon beim zweiten Paar war.
3. **Hilfe:** läuft schon ein Halt (Sturz, Rausschub), bleibt er; die Karte des Helfers stand trotzdem sofort, auch wenn der Helfer nicht im Bild war.

## Änderung
- `64-06`: `zfSupportKarteMerken` (nach dem Halt, vor `feed`), `zfSupportKarteNimm` (feed übergibt den Text), `zfSupportKarteTakt` (zeigt, wenn beide im Bild, nimmt weg, verwirft nach 0,8 s). Zustand modulweit (`zfSupK`), kein Feld am Läufer.
- `70-01 feed()`: Art `support` zeigt Banner und Sting nicht mehr selbst, wenn der Takt die Karte übernimmt (nur Iso-Ansicht, nicht stumm).
- `65-02 zeichneSpurt`: ruft den Takt je Bild.
- `zfSichtLauf` schreibt `karten`; Sicht-Wächter Prüfung `karte` (`docs/regeln/sicht-waechter.md`).
- Nicht angefasst: Kamera-Halt, Wertung, Einblender der Regie (`zfBzKontakt` prüft den Halt schon).
