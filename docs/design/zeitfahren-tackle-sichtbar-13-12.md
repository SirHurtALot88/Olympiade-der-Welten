# Zeitfahren Höllenschlund: Tackle und Lava-Sturz sichtbar (13.12.)

Nur Anzeige. Wertung, Sperrzeiten und Fingerabdruck sind unverändert (GESAMT 651201f3ecfb); es kommt kein `rr()` hinzu.

**Was Chris sah:** „RAUSGETACKELT“ stand im Einblender, aber das Opfer stand aufrecht auf dem Weg, der Angreifer war nicht im Bild, die Kamera folgte oft einem anderen Läufer.

**Was jetzt passiert** (Module `64-06` Kontakt, `61-09` Kamera und Regie-Feld, `60-01` J2-Regie, `65-02` Zeichnen):
- **Regie-Halt:** Ein erfolgreicher Rempler hält die Kamera 2,6 s, ein Lava-Sturz 3,2 s (Anzeige-Sekunden bei Tempo 1×) auf Angreifer und Opfer. Harter Schnitt, Zoom nah, Mitte zwischen beiden; im letzten Drittel gleitet die Kamera zum Opfer. Die Schnittsperre (3 s) und die J2-Regie (60-01) dürfen in dieser Zeit nicht dazwischenfunken. Nur im Auto-Modus: wer selbst einen Läufer angeklickt hat, behält seine Kamera. Ist der Abstand über etwa 24 m (nur Messhebel `qa`), zeigt die Kamera nur das Opfer.
- **Tackle:** Sternblitz und Stoßring am Kontaktpunkt, das Opfer hebt ab, kippt um etwa 83 Grad zur Seite (Drehpunkt Fuß), Staubwolke, steht wieder auf. Die Sperrzeit (0,8 bis 1,5 s) bleibt wie sie ist.
- **Lava-Sturz:** Das Opfer überschlägt sich anderthalbmal, taucht ein (Deckkraft fällt), Lavaspritzer und Ring am Aufschlag, danach blubbert es an der Stelle bis zum Wiedereinstieg am Brückenkopf.
- **Regie-Feld unten links:** bricht lange Sätze um (bis zu drei Zeilen, Breite bis ein Drittel des Bildes) statt sie mit „…“ abzuschneiden.

**Messhebel:** `__arena.bahnKontakt("qa")` erzwingt Ereignisse bei Begegnungen bis 48 m, `"qa1"` nur bei echter Nähe (4 m), `"qa3"` bei 12 m, `"qa2"` bei 8 m. Aufnahme: `scripts/aufnahme-zeitfahren-tackle-13-12.mjs` (Bildfolge je Ereignis, `--film` mit Video). Rezept wie `aufnahme-zeitfahren-kontakt-app.mjs`.

Bilder und Video: Projektordner `hoellenschlund-iso/tackle-fix/`.
