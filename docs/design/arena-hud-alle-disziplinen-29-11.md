# Arena: alle 20 Disziplinen in der echten App durchgeprüft, Komfort-Bedienung vervollständigt (29.11.)

Chris 29.11.: „Bist du mal alle 20 Disziplinen durchgegangen und hast geguckt, ob das UI-Problem … mit dem Rework gefixt ist und überall
die HUD-Elemente korrekt sind, ob möglichst die maximale Fläche genutzt wird? Ich will … einen Button auf Vollbild … Zum Beispiel die
Scores kann man ja auch mit Tab einblenden. Pause mit Leertaste, so Comfort-Features … Man soll halt alles sehen können … Oder zumindest,
dass die Player Points am Ende angezeigt werden.“ Dazu davor: „das gilt für alle Diszis“.

Reine Anzeige. Der Wertungs-Fingerabdruck blieb: `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node` →
**GESAMT `14f05085891d`** (= main), alle Schutzsummen wie auf main. Keine neuen Felder an Läufer-/Spielerobjekten, keine PixelLab-Bestellung.
Bilder: `docs/design/arena-hud-alle-disziplinen-29-11/`.

## 1. Vorgehen (echte App, alle 20)

`scripts/arena-alle-disziplinen-aufnahmen.mjs` (neu) legt je Disziplin den Spieltag 1 einer **Spielstand-Kopie** auf diese Disziplin
(`scripts/arena-alle-disziplinen-vorbereiten.ts`, neu: KI-Aufstellungen, Kapitän, Vorlauf per Node-Quick-Sim, Rücksetzen auf die
Basis-Kopie nach jeder Disziplin, weil ein Quick-Sim-Ende den Spieltag bucht), öffnet die Arena im Dev-Server (Webpack,
`IS_WEBPACK_TEST=1`, `--max-old-space-size=6144`, Auto-Export aus) und nimmt je Disziplin auf: Vorstellung, laufend bei 1920×1080,
2560×1440 und 1710×1112, Karten aus (S), Vollbild (F), Tab gehalten, Tastenhilfe (?), Leertaste (Pause), Endstand (Quick-Sim) samt Blatt
Leistung. Zu jeder Aufnahme schreibt es Maße (`messung.jsonl`): Leinwand, HUD außerhalb des Fensters, abgeschnittener Text, doppelte Knöpfe,
Vollbild-Element enthält HUD und Leiste, Blatt, Hilfe. Je Disziplin der Auftritt mit der größten Spielerzahl.

Nur ein Dev-Server und ein Browser (`flock /tmp/oly-aufnahme.lock`), alles auf der Kopie, Dev-Server am Ende beendet.
Spielstand der Kopie: Abbild vom 29.11., Saison 1, Spieltag 1, Nunchuck Ninjas gegen Hell Raisers (bei Hockey läuft hier noch das alte
Format ohne Shootout-Stempel; der Stand von main mit #1807 ist eingemergt, die Arena-Hülle ist für beide Formate dieselbe).

## 2. Befund und Stand je Disziplin

Fläche = Leinwand-Anteil an Breite × Höhe des Fensters (die Motor-Leinwand hat das feste Verhältnis 1240:470, darüber und darunter
steht die unscharfe Fortsetzung der Szene, `arena-vollflaeche-29-11.md`). 1920×1080: 99 % × 67 %, 1710×1112: 100 % × 58 %,
Ausnahmen in der Tabelle. „Tasten“: Leertaste, Tab gehalten, ?, F/Vollbild (Fullscreen-Element enthält HUD, Leiste, Karten und Tafeln),
S, H, 1–4 – in allen 20 gemessen.

| # | Disziplin | Fläche | HUD | Tasten | Korrigiert | Offen |
|---|---|---|---|---|---|---|
| 1 | Hockey | ok 99×67 | ok | ok | Tab/Hilfe/Vollbild-Zustand neu; Blatt Leistung zeigt am Ende PP | – |
| 2 | Basketball | ok | ok (Motor-HUD + Karten) | ok | wie 1; Filter des Motor-HUDs auf V | – |
| 3 | Football | ok | ok | ok | wie 1 | – |
| 4 | TDM | ok | ok | ok | Meldung „Spieltag wird gewertet“ lag über der Bedienleiste, jetzt in der Kopfzeile | Gefecht endet in Sekunden: Leertaste zeigt Weiter/Vorbei |
| 5 | Battlefield (Pod) | ok | ok, keine Spielerkarten (Pod) | ok | Tab zeigt Teams mit Platz | – |
| 6 | Mini-DM (Pod) | **war kaputt:** Teamkarten und Paarungsliste (bei 1080: 1045–1272) standen unter dem Fenster, nach dem ersten Aufdecken auch Ticker und Rundenliste (bis 1415) | ok | Leertaste = „nächste Runde aufdecken“ (kein Pause) | Leinwand in der Höhe begrenzt, schlanke Teamzeile, Paarungsliste/Ticker/Rundenliste/Titelkarte im Bild aus; der Ticker steht im Blatt Verlauf (4) | Paarungsliste (Runde 1–6) nicht mehr sichtbar |
| 7 | Tennis | ok | ok (Doppel, Duell x von 5) | ok | wie 1 | – |
| 8 | Fechten | ok | ok | ok | wie 1 | – |
| 9 | Breaking | ok | ok, Infotafeln unten im Bild | ok | wie 1 | – |
| 10 | Gewichtheben | ok | ok | ok | wie 1 | – |
| 11 | Showcase | ok | ok | ok | wie 1 | – |
| 12 | Wettessen | ok | ok | ok | wie 1 | Porträt-Datei Lakshmi Ekelemann fehlt (404, HUD zeigt Initialen) |
| 13 | Speed-Schach | ok | ok | ok | **Fehler:** `pageerror` „Cannot read properties of undefined (reading '29')“ im Endstand (Wertungstabelle las `verlauf` einer Zeile ohne Verlauf) – abgefangen | – |
| 14 | Eiskunstlauf | ok | ok | ok | wie 1 | – |
| 15 | Zeitfahren | ok | ok | ok | wie 1 | – |
| 16 | Staffel (Pod) | Leinwand 86 % × 58 % bei 1920 (breitenbegrenzt durch die Teamzeile des Motors, Rand = Fortsetzung); 1710 voll | ok | ok | Tab zeigt Teams mit Platz | Teamkacheln der Staffel stehen dreimal (HUD oben, Kacheln des Motors, Beschriftung im Bild) |
| 17 | Spurt | ok | ok | ok | wie 1 | – |
| 18 | Takeshi (Bahn-Pod) | wie Staffel | ok | ok | wie 16 | wie 16; Porträt 404 |
| 19 | Climbing | ok | ok | ok | wie 1 | – |
| 20 | I-Spy | ok | ok | ok | wie 1 | – |

Weitere Messungen: kein Seitenscroll im Fenster, kein HUD-Teil außerhalb des Fensters (`aus` leer in allen 20 × 3 Größen), je Aufnahme
genau eine Bedienleiste. Namen in der Top-3-Leiste unten und in schmalen Karten werden mit „…“ gekürzt (gewollt, Name im Tooltip).
Das kleine „N“ unten links ist der Dev-Indikator von Next.js.

## 3. Was gebaut ist

- **Vollbild**: Knopf und Taste F schalten echtes Browser-Vollbild auf `.oly-arena-buehne` (enthält Leinwand, HUD, Karten, Tafeln und
  Bedienleiste); `webkit`-Rückfall; der Knopf trägt den Zustand („Vollbild aus“) und folgt `fullscreenchange` (Esc des Browsers beendet es).
  Gemessen in allen 20: Fullscreen-Element enthält HUD und Leiste. Hintergrund der Bühne im Vollbild `#06080c`.
- **F war doppelt belegt**: das HUD fing F (Vollbild) in der Capture-Phase ab, der Motor las F weiter als Spielverlauf-Filter (nur Basketball/
  Climbing-Motor-HUD) – der Filter war damit nicht erreichbar. Entschieden: **F = Vollbild, Filter = V** (Motor, Beschriftung und Tooltip).
- **Tab gehalten = Leistungstafel** über dem Bild (Blatt Leistung: Spieler, Eignung, Erwartung, Impact, Abstand, Wert, Teamsummen); Loslassen,
  Fensterwechsel oder Blur stellen das vorherige Blatt wieder her; der Browser-Fokuswechsel ist nur bei aktiver Arena unterdrückt. In
  Vierergruppen zeigt die Tafel die Teams mit Platz und Anzeige.
- **Player Points**: die Kennzahl der Tafel heißt „Impact“ (laufende PP-Hochrechnung aus derselben Rechenstelle wie die Buchung,
  `ppFuerArenaBoxscoreEintrag`) und wechselt im Endstand auf **„PP“ (gebucht)** – dann ist es `kontext.gebuchtePp`, also die gebuchte Zahl, nicht
  neu gerechnet. Davor erfindet nichts eine Schätzung außerhalb dieser Rechenstelle.
- **Tastenhilfe**: Taste `?` und Knopf „Tasten“ in der Bedienleiste; Liste `ARENA_TASTEN` (Quelle für Tafel und Test).
- **Meldung „Spieltag wird gewertet“** (Shell-Toast, unten mittig) lag über der Bedienleiste der Arena; in der Vollfläche steht sie jetzt
  schlank in der Kopfzeile der Bühne.
- **Mini-DM** (s. Tabelle), **Speed-Schach-Endstand** (s. Tabelle).

## 4. Tasten

| Taste | Wirkung |
|---|---|
| Leertaste | Pause / Weiter; Mini-DM: nächste Runde aufdecken |
| T | Tempo wechseln |
| Tab (gehalten) | Leistungstafel über dem Bild, Loslassen blendet aus |
| 1 2 3 4 | Blatt Spieltag, Tabelle, Leistung, Verlauf |
| S | Spielerkarten ein/aus (je Betrachter gemerkt) |
| H | HUD klein / groß |
| F | Vollbild ein/aus |
| K | Kamera (wo mehrere) |
| L | Live-Stand der Bühne (wo vorhanden) |
| V | Spielverlauf-Filter (Basketball-Motor-HUD), vorher F |
| ← → | Spielerkarte blättern (Basketball) |
| ? | Tastenhilfe |
| Esc | schließt Hilfe, dann Blatt; im Vollbild verlässt Esc das Vollbild (Browser) |

## 5. Bilder und Korrekturschleife

Vorher | nachher: `paar-01-minidm-lauf-1920.jpg`, `paar-03-minidm-ende-1920.jpg` (Mini-DM), `paar-02-tdm-meldung-1920.jpg` (Meldung).
Neu: `komfort-01-tab-und-hilfe-hockey-1920.jpg`, `komfort-02-tab-fechten-takeshi-1920.jpg` (Tab bei Duell und Pod),
`komfort-03-endstand-pp-1920.jpg` (PP im Endstand), `groesse-01-hockey-2560-1710.jpg`, `groesse-02-minidm-2560-1710.jpg`.
Alle 20 laufend bei 1920×1080: `uebersicht-1..5.jpg`.

Schleife: (1) Tab-Release ging nicht – der Tasten-Effekt baute sich beim Blattwechsel neu auf und setzte die Merkung zurück; Merkung nur noch
beim Abbau der Komponente zurückgesetzt. (2) Tastenhilfe stand um die halbe Breite versetzt, weil die Einblend-Animation `transform`
überschreibt; Zentrierung ohne transform. (3) Mini-DM: erster Anlauf mit Raster ließ die Leinwand verrutschen; zweiter Anlauf begrenzt nur
die Breite (Seitenverhältnis bleibt) und kürzt die Teamzeile; Ticker/Rundenliste/Titelkarte/Banner erschienen erst nach dem Aufdecken
unter dem Fenster und wurden danach ebenfalls gemessen und ausgeblendet (1920: Teamzeile endet bei 1014, 2560: 1334, 1710: 980). (4) Pausentest
lief zunächst gegen ein beendetes Spiel (TDM endet in Sekunden) und wurde nach vorn gezogen.

## 6. Offen

- **Staffel/Takeshi (Pods)**: bei 16:9 nur 86 % Breite; die Teamkacheln des Motors, die HUD-Zeile oben und die Beschriftung im Bild zeigen
  dieselben Teams dreimal. Aufräumen heißt, die Kacheln des Motors ins HUD zu ziehen (Pod-Chassis, eigener Auftrag).
- **Mini-DM**: Paarungsliste (Runde 1–6) nicht mehr im Bild (stand vorher unsichtbar außerhalb); wenn gewünscht als Blatt-Reiter nachziehen.
- **Echtes Vollbild nur gemessen, nicht gesehen**: der Headless-Browser liefert im Vollbild dasselbe Fenster; gemessen ist, dass das
  Fullscreen-Element HUD und Leiste enthält und dass die Leinwand ihre Maße behält. Bitte einmal von Hand am 4K-Monitor ansehen.
- Zwei Porträt-Dateien (Lakshmi Ekelemann u. a.) fehlen auf der Kopie (404, Initialen als Ersatz).
- Auf der Kopie läuft Hockey ohne Shootout-Stempel (altes Format); die Shootout-Arena ist nicht erneut durchgemessen.

## 7. Tests

`tests/arena-komfort-29-11.test.ts` (neu, 11 Fälle: Tastenliste, F/V, Leertaste/T, ?-Hilfe, Tab-Halten samt Release, PP-Kopf, Vollbild,
Toast, Mini-DM, Speed-Schach, Skript); `tests/arena-hud-erlebnis.test.ts` angepasst (Kopf „PP“/„Impact“). 77 grün in den
Arena-HUD-Tests; `npx tsc --noEmit -p tsconfig.next.json` sauber. `tests/arena-kulisse-motor.test.ts` startet lokal nicht
(Chromium-Revision fehlt) – vorbestehend.
