# Schiri im Zeitfahren (B3 angedockt, 15.12.)

Kern: `docs/design/schiri-kern-15-12.md` (PR #2344, `lib/resolve/schiri-kern.ts`, Stempel `schiriRegel`). Figuren: PR #2350 (Okto Binde, Brando Bizeps). Beziehungen und Persönlichkeit: `beziehungen-b3b-zeitfahren-15-12.md`. **Die Regel bleibt aus** (Server-Standard), bis Chris sie freigibt (`OLY_SCHIRI=an`); Rückweg `OLY_SCHIRI=alt`. Keine Messläufe, die Zahlen sind Startwerte.

## Was der Zuschauer sieht
- Ein Schiedsrichter läuft am nahen Wegrand mit dem Feld (auf der Brücke am Rand der Fahrbahn). Beim Urteil geht er **seitlich hinter die Szene** (4 m hinter dem hinteren der beiden), nie zwischen Kamera und Akteur oder Ziel. Er folgt der Mitte des Feldes und ist mit der Spitze schneller (1,6-faches Tempo des Schnellsten), damit er nie weit zurückbleibt.
- **Urteil nur nach einem echten Kontakt** (Tackle, Sturz von der Brücke, Abprall) an der Stelle, wo die Mechanik schon Nähe (höchstens 1,4 m) und Rechnung prüft. Die Entscheidung trifft der Kern (`bewerteInteraktion`), je nach Schiri-Typ streng, blind, bestechlich oder ausgewogen; Foul-Neigung leicht aus Persönlichkeit, Disziplin und Beziehung (Rivale bis +0,08, Freund bis −0,03).
- **Pfiff:** Arm hoch mit Pfeife und ein heller Ring (Pfiff-Pose aus #2350), er schaut zum Geschehen. Danach hebt er die **Karte nur für den Moment des Urteils** (gelb bei Verwarnung, gelb mit „+5s“ bei Zeitstrafe, rot bei Platzverweis). In der Ruhe zeigt er keine Karte (Chris, 15.12.). Kleines Namensschild „SCHIRI · NAME“ (nur ab Nahbild).
- **Einblender:** je Moment eine Meldung (Kopf Verwarnung, Zeitstrafe oder Platzverweis; Zeilen Schiri, Karte, Abstand), Rang 2 in der Reihe (nach Beziehung), also nur eine Meldung je Moment. **Eine Meldung je Moment:** Der Einblender trägt den Vorfall als Zeile „Vorfall“ (z. B. „Umbra raus · −1,0 s“); die Motor-Meldung des Tackles entfällt dann. Ein gerade stehendes Banner weicht dem Urteil (bleibt in den Highlights), andere große Meldungen warten, bis das Urteil durch ist (pausierbar, `zfSchiriWarteMs` in 61-14, Haken in `feed` 70-01 und `hudEinblenderWeg` 71-01). Im Urteil tragen nur Akteur und Ziel Faden und Etikett (Beziehung, Ablösung, Angriff). Steht ein Zeitfahr-Einblender ohne On-Fire-Einblender, rutscht die Motor-Meldung darunter (CSS `:has(.zfeinb.auf)`).
- **Kamera:** hält auf Akteur und Ziel, bis Pfiff und Karte durch sind (mindestens 3,2 Anzeige-Sekunden).
- **Übersehene Fouls und Kontakte ohne Foul bleiben unsichtbar** (nur im Protokoll der Sonde `zfSchiri()`).

## Wirkung (nur Zeit, nie Punkte)
| Urteil | Wirkung |
|---|---|
| Verwarnung | nur Bild, keine Zeit |
| Zeitstrafe | +5 Sendesekunden auf die Fahrzeit (`bahnZeit` in 52-02, über `zfSimVon`), gilt für Etappenzeit, Rangband und Rundfahrt-Gesamtzeit |
| Platzverweis | scheidet aus der Etappe aus: bleibt stehen (grau, nie mehr im Kontakt), kommt am Rennende als Letzter in die Zielreihenfolge, Zuschlag 180 s in der Zeitenliste; die Rundfahrt rechnet die Etappe mit dieser Zeit |
Kein Punktabzug (`punktabzug` bleibt 0). Härten je Kontaktart: Rausschub 0,5, Sturz 0,72, Abprall 0,34.

## Wie es angeschlossen ist
- Modul `arena-engine/61-14-zeitfahren-schiri.js` (Manifest vor 61-07): JS-Port des Kerns zwischen den Marken `// <schiri-kern-start>` und `// <schiri-kern-ende>`; Wächter `tests/zeitfahren-schiri.test.ts` führt den Port gegen `lib/resolve/schiri-kern.ts` (9 Schiris × 40 Ereignisse, gleiche Urteile, Strafen, Texte) und fährt Rennen im Node-Motor.
- **Schalter:** `zfSchiriAn()` = Kontakt-System an UND `echterKader.formatByDisciplineId.schiri === "neu"` (Umschlag aus `lib/resolve/climbing-format.ts`, nur wenn `schiriAktivFuer`, auch im Eingabe-Hash) oder Hebel `__arena.schiriQa({id,sehen,haerte}|true|false|null)`. Ohne Stempel: Kader und Rennen byteweise wie vorher (Test „ohne Schiri“).
- Haken: `zfSchiriKontakt(a,b,art)` nach jedem `zfBzKontakt` in `64-06`, `zfSchiriSchritt(dt)` am Anfang von `zfKontaktSchritt`, `zfSchiriZeichnen()` am Ende von `zfRfSchattenAlle` (61-12), `zfSchiriZuschlag(u)` in `bahnZeit`, Platzverweis in `bahnRangliste` (60-01) und im Streckenband-Etikett (65-02).
- **Anzeige rechnet nicht:** Entscheidung, Pfiff-Ort und Schiri-Weg laufen stumm und laut gleich (Test: gleiche Positionen und Protokoll); nur Einblender, Meldung und Zeichnen hängen an `!stumm`.
- Schiri-Auswahl: `SCHIRI_POOL` hat 9 Namen, `schiri-okto` (blind) und `schiri-brando` (ausgewogen) bringen ihre Figur mit (`__schiri-okto-binde`, `__schiri-brando-bizeps`), die anderen sieben die neutrale `__schiri`. Der Kern-Test `waehleSchiri` ist deterministisch je Saat.
- Sonden: `zfSchiri()` (Schiri, Position, Zähler, Protokoll, Zuschläge, Ausgeschiedene), `zfFeldLauf(saat,{laut:true}).schiri`; Fixture `tests/fixtures/arena-sonden-schluessel.json` hat 367 Schlüssel.

## Grenzen (offen)
- Solo-Rundfahrt wertet nach Zielreihenfolge: eine Zeitstrafe ändert dort nur die angezeigte Zeit, nicht den Rang (Team-Modus mit Gesamtzeit wirkt voll). Die Hochrechnung im Rangband zeigt die Strafe erst im Ziel.
- Der Schiri steht am Rand und beachtet keine Verdeckung durch Hügel; auf der Brücke steht er 0,8 m neben der Mitte.
- Der Messhebel `bahnKontakt("qa")` erzeugt viel mehr Kontakte als das echte Spiel, im Bild also viel mehr Pfiffe als im echten Rennen.
- Härten, 5 s, 180 s, Schiri-Tempo, Pfiff-Dauer (1,1 s) und Kartendauer (1,7 s) sind Startwerte ohne Messung. Kein Einsatz in anderen Disziplinen (TDM siehe Kern-Doku).
- Kein Messlauf (rho, Pp, Dauer) gemacht, der Fingerabdruck der Wertung ist unverändert (`GESAMT 77c1b8dc47e0`, `--node --soll-pruefen`).

## Bilder aus der echten App
`/mnt/project-files/zf-schiri/` (Produktions-Build, Spielstand-Kopie, 1920×1080, Frostpass, Saat 7, Prüfkader D-P aus #2345, Hebel `schiriQa` und `bahnKontakt("qa")`): `schiri-pfiff.jpg` (Zeitstrafe, Pfiff-Ring, Name, +5s-Karte, Kamera auf Akteur und Ziel), `schiri-karte.jpg` (Platzverweis, rote Karte), `schiri-strafe.jpg` (zweiter Platzverweis, Schiri neben dem Wegpunkt). Hinweis: In den Aufnahmen mit Prüfkader zeigt das Einblender-Porträt einen Buchstaben, weil der Prüfkader nicht der Spieltag-Kader der Spielstand-Kopie ist (das HUD sucht Porträts über die Aufstellung); mit `AV_KADER=spieltag` erscheinen die Porträts (`schiri-pfiff-echter-kader.jpg`, dort aber teils kahle Figuren). Im echten Spiel kein Fehler. Skript: `AV_SAVE=<id> AV_TEAM=D-P AV_PORT=3217 flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-schiri-app.mjs <ordner> --saat=7 --gebiet=frostpass [--schiri=schiri-brando] [--haerte=1.3]`. Cloud-Fallen: Build nur mit `env -u NODE_OPTIONS NODE_OPTIONS=--max-old-space-size=6144 npm run build` (sonst läuft die Typprüfung in den Speicher), vorher `npx prisma generate` und `npm rebuild better-sqlite3`; alten `next start` per `pkill -f next-server` beenden.
