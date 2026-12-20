# Zeitfahren: Anzeige entschlacken (Runde 3, 19.12.)

Nur Anzeige (Fingerabdruck gleich Soll e66607abe917, Sicht-Wächter grün). Aus der Sichtung Runde 3 (Mängel Z2, Z3, Z4).

- **Z3 Gesamttabelle:** Die Regie-Tabelle (`.zftab.auto`) ist eine schmale Leiste am rechten Rand unter der Spielerspalte (Platz, Fahrer, Gesamtzeit, Abstand zum Ersten, höchstens 7 Zeilen plus Fokus-Zeile) und fängt keine Klicks ab. Die große Fassung mit allen Spalten bleibt im Blatt „Leistung“ (Taste 3 bzw. Tab), im Etappenhalt und im Endstand.
- **Z2 HUD:** Gruppenleiste eine Zeile statt drei (Namen im Hover, nur „löst ab“ steht im Bild); Höhenprofil: Steigungs-Beschriftungen kürzen sich auf „▲ 12 %“, wenn der Abschnitt zu schmal ist, und überlappende entfallen (61-10 `zfRProfilBeschriftung`).
- **Z4 Schilder:** Kürzel am Boden (61-09 `zfIsoMarkenZeichnen`) rutschen erst nach unten, dann seitlich, bis keines auf einem anderen liegt.
- **Nicht angefasst:** Länge der Etappe 3 (Chris entscheidet), Kamera, Wertung.
- Aufnahme: `scripts/aufnahme-zeitfahren-hud-r3.mjs <ordner>` (Produktions-Build, Testansicht ohne Login); Bilder unter `/mnt/project-files/abnahme/zeitfahren-hud-r3-19-12/`.
