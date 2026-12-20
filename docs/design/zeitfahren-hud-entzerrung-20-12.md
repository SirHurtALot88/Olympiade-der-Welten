# Zeitfahren: HUD entzerren (20.12.)

Nur Anzeige (Wertungs-Fingerabdruck gleich Soll e66607abe917). Rest aus Sichtung Runde 3 (Z2, Z3) nach #2642/#2763.

Stand auf main vor der Änderung (Aufnahme `scripts/aufnahme-zeitfahren-hud-r3.mjs`): Gesamttabelle ist schon eine Randleiste (Z3 erledigt), Schilder im Start-Pulk überlappen nicht mehr (Z4 erledigt). Übrig war die Doppel-Einblendung mitten im Rennen: Meldung der Engine, großer Regie-Einblender und die Kamera-Tafel in der Karte sagten dasselbe in drei Kästen.

- **Einblender** (`.zfeinb`) wird eine schlanke Zeile, sobald zugleich die Meldung der Engine steht (`data-zf-meldung`): kleines Porträt, Überschrift, ein Satz. Die Zeilen „Übernimmt/Führte“ stehen im Hover (`title`).
- **Kamera-Tafel** (61-09 `zfIsoRegieFeld`): sichtbar nur „NAHAUFNAHME · nah“ und „Schnitt in 0,4 s“; der volle Satz (Grund) steht im Hover der Tafel.
- **Gesamttabelle** am Rand: erste fünf Plätze plus Fokus-Zeile (vorher sieben).
- Bilder: `/mnt/project-files/abnahme/zeitfahren-hud-20-12/` (vorher-/nachher-start|mitte|tabelle-1920).
