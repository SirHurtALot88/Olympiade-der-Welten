# Zeitfahren: HUD entzerren (20.12.)

Nur Anzeige (Wertungs-Fingerabdruck gleich Soll e66607abe917). Rest aus Sichtung Runde 3 (Z2, Z3) nach #2642/#2763.

Stand auf main vor der Änderung (Aufnahme `scripts/aufnahme-zeitfahren-hud-r3.mjs`): Gesamttabelle ist schon eine Randleiste (Z3 erledigt), Schilder im Start-Pulk überlappen nicht mehr (Z4 erledigt). Übrig war die Doppel-Einblendung mitten im Rennen: Meldung der Engine, großer Regie-Einblender und die Kamera-Tafel in der Karte sagten dasselbe in drei Kästen.

- **Einblender** (`.zfeinb`) wird eine schlanke Zeile, sobald zugleich die Meldung der Engine steht (`data-zf-meldung`): kleines Porträt, Überschrift, ein Satz. Die Zeilen „Übernimmt/Führte“ stehen im Hover (`title`).
- **Kamera-Tafel** (61-09 `zfIsoRegieFeld`): sichtbar nur „NAHAUFNAHME · nah“ und „Schnitt in 0,4 s“; der volle Satz (Grund) steht im Hover der Tafel.
- **Gesamttabelle** am Rand: erste fünf Plätze plus Fokus-Zeile (vorher sieben).
- Bilder: `/mnt/project-files/abnahme/zeitfahren-hud-20-12/` (vorher-/nachher-start|mitte|tabelle-1920).

## Ein Einblender-Slot (20.12., Folge)

Mangel: Meldung der Engine („SUPPORT · X schiebt Y an“) und Regie-Einblender („Ablösung · Hauptfeld“) standen untereinander mitten im Bild und verdeckten Köpfe. Messung vorher mit `scripts/aufnahme-zeitfahren-einblender.mjs` (Saat 7, Höllenschlund, Feld-Etappe): in 59 von 144 Proben waren beide Karten zugleich sichtbar.

- **Ein Platz, eine Karte:** Die Meldung der Engine hat den Platz direkt unter dem Rangband. Solange sie steht, wird der Regie-Einblender nicht gezeigt (`zfMeldungAn`); er wird gemerkt (`zfEinbWarte`) und erscheint danach am eigenen Platz, höchstens 2,4 s. Nachher: 0 von 146 Proben mit zwei Karten.
- **Meldung zweizeilig statt dreizeilig:** Titelwort und Satz in einer Zeile, die Unterzeile darunter (CSS am Ende von `arena-hud-erlebnis.css`).
- **Regie-Einblender** ist außer bei „letzter“ und „fest“ immer die schlanke Zeile (vorher nur neben einer Meldung).
- Support bleibt am Akteur sichtbar: Plakette, Ring und Kamera-Halt der Engine sind unverändert, nur die Textkarte ist schmaler und liegt allein.
- Nur Anzeige: kein Engine-Modul geändert, Fingerabdruck bleibt `e66607abe917`.
- Bilder: `/mnt/project-files/abnahme/zeitfahren-einblender-20-12/` (vorher-/nachher-gleichzeitig|meldung|einblender-1920).
