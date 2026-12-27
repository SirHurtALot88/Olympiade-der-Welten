# I-Spy-Kurzfassung (27.12.)

Zweite Disziplin im Format der Climbing-Kurzfassung (`climbing-kurzfassung-26-12.md`). Der Film zeigt nur das gerechnete Spiel; Wertung und
Fingerabdruck sind unverändert.

## Aufbau

| Teil | Datei |
|---|---|
| stummer Mitschnitt und Drehbuch (rein, `KI-REIN`) | `arena-engine/46-16-ispy-kurzfassung-regie.js` |
| Kamera, Stand-Tafel, Anschluss an den Abspieler | `arena-engine/46-17-ispy-kurzfassung-bild.js` |
| Sätze zur Halle und Blatt für den Kern (rein, `KIG-REIN`) | `arena-engine/70-05-ispy-gespraech.js` |
| gemeinsamer Abspieler mit Adapter je Disziplin | `arena-engine/65-07-climbing-kurzfassung-abspielen.js` (`kfaAdapter()`) |

Eine weitere Disziplin braucht: Mitschnitt, Drehbuch, Kamera, Blatt und einen Adapter; dazu je ein Eintrag in `KURZFASSUNG_DISZIPLINEN`
(`app/foundation/battle-arena/arena-kurzfassung.ts`) und `MIT_GESPRAECH` (`lib/foundation/battle-arena/kommentar-weltfakten.ts`).

## Regie

- Zielzeit 68 s (2 Spieler), 100 s (bis 4), 128 s (6), nie mehr als drei Viertel des ganzen Spiels; dazu die letzten Sätze nach dem Schluss.
- Auftakt auf die ganze Halle, dann Szenen von mindestens 10 s um Tresor, Akte, Führungswechsel und Schubser, dann die letzten Züge.
- Kamera: je Ereignis Akteur und Ziel im Ausschnitt.
- Gespräch: keine Punktezahlen während des Spiels (die Anzeige zählt weiter), Endstand und Wette erst nach dem letzten Zug.

## Nebenbei behoben

`sichern()/zurueck()` der Mess-Sonden setzte die Züge je Halle auf den Einzelblock zurück (I Spy 32 statt 22). Nach einem solchen Durchlauf
blieben die Figuren in der zweiten Halle am Eingang stehen.
