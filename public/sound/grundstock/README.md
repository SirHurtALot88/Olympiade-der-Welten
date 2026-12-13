# Sound-Grundstock (CC0, 13.12.)

25 Dateien, 1,4 MB, alle CC0 von Freesound. Herkunft, Urheber und Verwendung je Datei: `quellen.json`.
Wächter: `tests/sound-grundstock-quellen.test.ts` (jede Datei mit Eintrag, CC0, Katalog-Verweise vorhanden).

**Eingebaut** (Ton-Katalog `TON_KATALOG` in `arena-engine/61-01-kern-boden-kulisse-ton.js`, Konstante `G`):
- Kontakt: TDM, Mini-DM, Battlefield `treffer` (drei Varianten reihum) und `ausschaltung`; Football `tackle`.
- Pfiff: Football `pfiff` (kurz/lang im Wechsel). Jubel: Football `touchdown`, Gewichtheben `ausbruch`. Raunen: Gewichtheben `raunen`. Applaus: Showcase `applaus`.
- Publikum-Schleife: TDM, Battlefield, Football (`publikum_stadion`).
- UI-Klick: jeder Arena-Knopf (`ui.klick`, zwei Varianten), Hörer `uiKlickTon`.
- Höllenschlund: Lava-Schleife nur in der Zeitfahren-Iso-Welt `hoellenschlund` (`zfAmbienteTon`).

**Liegt bereit, noch nicht verdrahtet:** Schritte (`schritt_erde_1..4`, `schritt_stein`), `jubel_lang`, `buh`, `horn`, `ui_hover`, `ui_bestaetigt`, `hoellenschlund_wind`, `hoellenschlund_hoehle`. Schritte brauchen einen Aufrufer pro Laufschritt (Läufer-Animation), das gehört zur Disziplin-Arbeit.

**Eintrag im Katalog:** `{datei: G+"name.mp3"}` oder Feld für Varianten (Wechsel reihum, nie über `rr()`); Schleifen `{loop:true, datei:..., pegel:0.3}`. Ton darf die Wertung nie bewegen (Regel im Modulkopf).

**Leitplanken gegen Überladung (Chris, 13.12.: man soll von den Sounds nicht erschlagen werden):** Datei-Töne spielen mit 60 % der Aufruferlautstärke (`TON_SPARSAM`), haben einen Mindestabstand je Ereignis (`abstand`, Standard 0,6 s, Jubel 6 s, Pfiff 2 s), es laufen höchstens 2 Datei-Effekte gleichzeitig (`prio:"hoch"` bis 4), und hohe Ereignisse (Ausschaltung, Jubel, Pfiff) drücken die Publikum-Schleife kurz auf 45 % (`duck`). Schleifen sind leise (Stadion 0,16, Lava 0,2). Neue Einträge: `abstand` setzen, nur echte Höhepunkte als `prio:"hoch"`.

**Pegel sind nach Zahlen angeglichen, nicht nach Gehör abgenommen.** Wer zuhört, korrigiert `pegel` bzw. `vol` im Katalog.
