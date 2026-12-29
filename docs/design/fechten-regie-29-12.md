# Fechten: Zusammenschnitt und verständliche Anzeige (29.12.)

Reine Anzeige. Rechnung, Ergebnis und Fingerabdruck bleiben gleich.

## Was ein Laie vorher nicht verstand (Film vom heutigen Ablauf)

1. Zwei Stände, die sich widersprechen: oben Team-Treffer (z. B. 21 : 16), in der Tafel „Durchgänge 0 : 0“.
2. Nirgends stand, wer angreift oder warum ein Treffer saß.
3. Sprechblasen liefen 2,5 bis 4,6 Sekunden, ein Treffer 0,65 Sekunden.
4. 6 Gefechte zu je 18 Gängen, in zwei Blöcken verschachtelt.
5. Fast 5 Minuten lang.
6. Fechter klein, „Gunst“ und „aus dem Takt“ unklar, kein Zwischenstand am Ende eines Gefechts.

## Was jetzt gilt

- **Zusammenschnitt** (Standard), Knopf neben dem Tempo, **„Ganzes Spiel“** bleibt wählbar. Rund 3 statt 5 Minuten.
  Ganz gezeigt: erstes Gefecht, das engste Topgefecht komplett, je ein Durchgang der übrigen Gefechte.
  Der Rest läuft still im Hintergrund (dieselben Rechenschritte) und kommt als Karte „Inzwischen: N Gänge“.
- Vor jeder Aktion eine Ansage („X greift an“), ein Dreieck über dem Angreifer.
- Ergebnis in Worten (Treffer, Parade, Ausweichen, Doppeltreffer). Grund nur, wenn die Rechnung einen deutlichen hergibt (Wortgefecht, Technik, Nerven, Wagnis); keine Prozentzahlen.
- „Runde 2“ in der Tafel und als Ansage, sobald die zweite Runde beginnt. Das erste Paar steht von Anfang an auf der Planke.
- Tafel: Treffer groß, „Durchgänge a : b“, Frontbalken mit „ABSTURZ“.
- Kamera näher am Paar. Figuren mit leerem Bildrand (Krake, Taube) stehen jetzt in ihrem Ring.

## Technik

- `arena-engine/46-10b-fechten-regie.js` (Muster wie beim Football-Zusammenschnitt), Haken in `71-01` (`loop`).
- Rückweg: `?fechtenregie=0` oder localStorage `olyFechtenRegie="0"`.
- Sonden `fechtRegiePlan`, `fechtRegieLauf`.

## Offen

- Der Endbildschirm nennt die volle Kampfzeit (so beschriftet), auch wenn der Zusammenschnitt kürzer ist.
- Aufnahmen: `/mnt/project-files/abnahme/fechten-29-12/`.
