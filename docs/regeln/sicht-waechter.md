# Sicht-Wächter: „Bild = Wertung“ (Chris, 13.12.)

Die normalen Tests sagen nur, dass das Spiel läuft. Die Sicht-Wächter sagen, ob das, was man **sieht**, zu dem passt, was **gerechnet** wird (Chris: „ich will wenigstens, dass das, was ich sehe, auch funktioniert“). Sie laufen in der CI (`tests/arena-sicht-waechter.test.ts`), ohne Browser und ohne Bildvergleich, auf einer **Spur**: der Aufzeichnung eines ganzen Rennens aus dem Node-Motor.

**Jede Disziplin-Abnahme fährt sie** (Verweis in `abnahme-arena.md`, Abschnitt „Sicht-Wächter“). Von Hand: `npx tsx scripts/pruefe-sicht-waechter.ts [--saaten=8] [--kontakt=neu|qa] [--alle]`.

## Die vier Prüfungen

| Prüfung | Regel | Grenze (`SICHT_GRENZEN` in `lib/battle/sicht-waechter.ts`) |
|---|---|---|
| `staffel-gross/liga/kamera` | Große Staffel, Saat 12, t=224,97 s: ein Ellbogen im Pulk mehr als eine Bildbreite abseits der Spitzengruppe bleibt außer Bild, weil die Regie (84-05) gerade die Spitze bzw. einen Führungswechsel filmt (Wichtigkeit). Alle übrigen Kontakte der Saaten 11 bis 13 sind im Bild. | Regie-Priorität „Kontakt-Kamera“ (84-05), nicht Anschluss B1 |
| **Nähe** | Bei jedem Körperkontakt (`raus`, `sturz`, `abprall`, `anschieben`, `hilfe`; später Windschatten, Heilung) stehen Akteur und Ziel **in der Rechnung und im Bild** höchstens eine Körperlänge auseinander. Vorbeifahrten (`platz`, `tuer`, `ueberholt`) sind kein Kontakt. | Rechnung (Längsabstand `u.pos` mal Streckenlänge) ≤ 2,0 m; Boden (Füße) ≤ 2,5 m (Körperlänge plus 0,5 m Spurversatz); Bild ≤ 1,0 Figurenhöhe |
| **Blick** | Die gezeigte Blickrichtung passt zur Bewegungsrichtung auf dem Bildschirm (ohne Kamera gerechnet). Gesperrte (Rausschub, Sturz), Stehende und nicht gezeichnete Figuren werden nicht beurteilt. | halbe Sektorbreite (180° geteilt durch `BLICK_STUFEN`: 45° bei vier, 22,5° bei acht Richtungen; Figuren mit Diagonal-Streifen melden Schlüssel 10 bis 17 = acht Sektoren) plus 24° (Hysterese 14°, Kurvenschlupf 10°); erst drei aufeinanderfolgende falsche Messbilder (0,15 s Rechenzeit) sind ein Befund |
| **Kamera** | Während jedes Körperkontakts liegen Akteur **und** Ziel (ganze Figur, Kopf bis Fuß) im Bildausschnitt 1240×470. | nach 0,1 s Rechenzeit Schonfrist in mindestens 90 % der Messbilder des Ereignisses |
| **Weg** | Ein Läufer steht nie ohne Grund neben dem Weg (nur Welten mit gezeichneter Wegmaske). Grund ist ausschließlich Rausschub oder Lava-Sturz. | Fuß höchstens 0,05 m über dem Wegrand |

Alle Grenzen stehen an einer einzigen Stelle. Wer eine ändert, begründet es hier mit Datum. Die Prüfung rechnet in Anzeige-Sekunden dort, wo der Zuschauer sie erlebt (`ds` = Anzeigesekunden je Rechensekunde).

## Wie es gebaut ist

- **Spur schreiben:** `window.__arena.zfSichtLauf(saat, {kontakt, welt, schritt})` (Modul `arena-engine/64-06`, reine Lese-Sonde; fährt das Rennen Schritt für Schritt mit `stepSpurt`, zeichnet alle 3 Schritte per `draw()` und liest `laeuferXY`, `zfIsoFuss`, die gezeigte Richtung `zfBlickGezeigt` aus `65-02`). Sie schreibt kein Feld an Läufer-Objekten, stellt alle QA-Schalter zurück und ändert das Spielergebnis nicht (Test C).
- **Laufseite:** `scripts/lib/sicht-waechter-lauf.mjs` (Node-Motor mit Kulissen-Datei; ohne sie fällt das Zeitfahren auf die alte Draufsicht).
- **Prüfungen:** `lib/battle/sicht-waechter.ts`, reine Funktionen auf der Spur.
- **Jede Prüfung hat einen Selbsttest mit absichtlich kaputter Spur, der rot werden muss** (Teil A der Testdatei), und eine gute Spur, die grün bleibt. Ein Wächter, der nie anschlägt, wäre wertlos.
- **Nicht leer laufen:** die echten Läufe verlangen eine brauchbare Spur (Iso-Welt aktiv, Messbilder, gezeichnete Richtung, mindestens acht Körperkontakte).

## Erwartet rot (bekannte Fehler auf main)

Der Wächter findet schon auf main echte Fehler. Sie stehen in `ERWARTET_ROT` (`lib/battle/sicht-waechter.ts`), machen die CI nicht rot, **solange sie rot sind**. Wird eine Prüfung grün, schlägt der Test mit „ERWARTET ROT, IST ABER GRÜN“ an: **der Fix-PR streicht dann den Eintrag hier und im Code.**

| Schlüssel | Fehler | Behebt |
|---|---|---|
| (derzeit keine) | | |

Kamera und Weg sind auf main grün. Die Kamera-Prüfung im Hebel `qa` wird bewusst nicht gefahren (der Hebel erzwingt Ereignisse an beliebiger Stelle, auch dort, wo die Regie schon anderes zeigt). Nähe ist seit #2225 grün: Kontakt nur bei höchstens 1,4 m in der Rechnung. Die Figurenhöhe für die Bildgrenze wird zum Zeitpunkt des Ereignisses gelesen (die Kamera zoomt zwischen 88 und 131 Punkten). Körperkontakte sind selten (etwa einer je vier Spiele): die Saaten des Zeitfahren-Laufs sind feste Saaten mit Kontakt (`SAATEN` im Test).

## Neue Disziplin anschließen (TDM, Staffel, …)

1. Der Motor der Disziplin schreibt dieselbe Spur (`SichtSpur` in `lib/battle/sicht-waechter.ts`): `ereignisse` mit Art, Akteur, Ziel und den drei Abständen; `bilder` mit Fuß auf dem Schirm (`x`,`y`), Fuß ohne Kamera (`wx`,`wy`), Zustand, Sperre, gezeigter Richtung, Wegabstand; Kamera-Daten und `ds`.
2. Neue Kontaktarten in `KONTAKT_ARTEN`, neue Richtungsschlüssel in `BLICK_SCHLUESSEL_WINKEL` eintragen.
3. Eine eigene Datei `tests/arena-sicht-waechter-<disziplin>.test.ts` mit `echteRennen(...)` aus `tests/helpers/sicht-waechter-rennen.ts` (Disziplin-Eintrag mit Läufen, Saaten, Prüfungen). **Ein Rennen-Paket je Datei, Richtwert höchstens ~60 s lokal**: die Spuren entstehen in einem `beforeAll` mit 240 s Frist, und die CI fährt mehrere Dateien parallel (die eine Sammeldatei lief am 21.12. lokal 124 s und riss auf Shard 2 die Frist). Was noch kaputt ist, kommt mit Grund in `ERWARTET_ROT`, nie als übersprungener Test.
4. Diese Datei und den Abschnitt in `abnahme-arena.md` um die Disziplin ergänzen.

## TDM Taumeln (19.12.)

`tests/tdm-taumeln-sicht.test.ts`: Nähe-Wächter in der Rechnung (Nahkampf-Taumeln höchstens 100 Punkte zwischen Angreifer und Ziel, Fern-Taumeln nur mit eigenem Treffer im selben Takt), Regie-Satz, Zeitpunkt nach dem Schlag, Kamera hält mindestens 2 s. Noch keine volle TDM-Spur wie beim Zeitfahren; Einzelheiten `docs/design/kampfsystem-leicht-15-12.md` Abschnitt 18.

## Große Staffel (Anschluss B1, 18.12.)

Eintrag `staffel-gross` in `DISZIPLINEN` (drei Saaten 11, 12, 13, 16 Teams aus der Kaderfamilie des Live-Abbilds, k = 6, Läufe `naehe`, `blick`, `kamera`, `weg`). Spur: `__arena.staffelGross.sichtLauf` (84-03, Node ohne Leinwand, Geometrie 1240×470, Zoom 1,5, `sgaKopflos`), Messbild alle `spurDt` = 0,05 s Rechenzeit; Laufseite `staffelSpur` in `scripts/lib/sicht-waechter-lauf.mjs`. Was für dieses Rennen eingeführt wurde, jeweils mit Selbsttest in Teil A:
- **`sperre: "gang"`**: Läufer auf der Bank, Wartende beim Gang zur Wartestelle, **Anlaufende** in der Wechselgasse (Seitenschritte, dann Stand) und **Abgelöste** auf dem Weg zur Bank gehen frei. Die Wegprüfung lässt sie aus (sie laufen über den Wegrand), die Blickprüfung beurteilt sie nicht (der Blick dreht erst beim Stehen).
- **`SichtEreignis.kameraAbS`**: Beginn der Kamera-Pflicht in Rechenzeit, statt der festen Schonfrist von 0,1 s. Die Regie der Großen Staffel meldet Kontakte erst nach `meldeVerzugS` (1,55 s) und schneidet dann; Übergaben haben keine Kamera-Pflicht (`kamera: false`).
- **`SichtSpur.blickGemischt`** und `SICHT_GRENZEN.blickVierRichtungenGrad` (78 Grad): Figuren ohne Diagonal-Streifen (Blickschlüssel 0 bis 3) zeigen nur vier Richtungen und legen Diagonalen auf eine Achse (`BLICK_8_AUF_4`); für sie gilt die bauartbedingte Grenze (halber Sektor 22,5 + Hysterese 10 + Achsenabbildung 45), Figuren mit Diagonale (10 bis 17) behalten 47 Grad.
- Zur Spur gehört das Anzeigefeld `stRoh` (Motorzustand), nur zur Diagnose.
- Die Anzeige wurde dafür **korrigiert** (reine Anzeige, Wertung unberührt): Läufer schauen bei merklicher Bodenbewegung (über 1 m/s, über etwa 0,25 s geglättet) in ihre tatsächliche Bewegungsrichtung statt stur in Kursrichtung (Spurwechsel, Startgedränge, Seitenschritte der Wechselgasse).

## Grenzen (ehrlich)

- Die Prüfungen sehen **Rechnung und Bildposition**, nicht Pixel: ob ein Asset hübsch ist, ob ein Effekt wirklich aufblitzt oder ein Text abgeschnitten ist, prüft weiter die Sichtprüfung mit Aufnahme (`ui-stil.md`, PM-Abnahme-Checkliste).
- Gefahren wird die Welt Höllenschlund (Kulisse `etappe-vulkan`). Die Gebiete aus PR #2222 (Frostpass, Wüstenpfad, Moorwald) hängen sich mit Kulissen-Id in `scripts/lib/sicht-waechter-lauf.mjs` (`opt.kulisse`, `opt.welt`) und einem weiteren Lauf in der Testdatei an.

## Feld-Kamera-Wächter (Rundfahrt R7, 15.12.)

`lib/battle/feld-kamera-waechter.ts` und `tests/zeitfahren-feld-waechter.test.ts`: in Feld-Etappen der Rundfahrt muss der Gefilmte in mindestens 95 % der Messbilder im sichtbaren Bild stehen (98 % an Brücke und Trichter), in Gruppen-Einstellungen mindestens 80 % der Gruppe; Schonfrist nach Schnitt 0,35 s. Bekannte Fehler nur mit Grund in `ERWARTET_ROT_FELD` (leer). Spur über `__arena.zfFeldLauf`. Einzelheiten `docs/design/zeitfahren-rundfahrt-14-12.md` Abschnitt 20.

## Feld-Etappe der Rundfahrt (20.12., Stempel zeitfahrenKontaktNaehe)

Eintrag `time-trial-feld` (Dateien `tests/arena-sicht-waechter-feld-etappe1.test.ts` und `-feld-etappe23.test.ts`, Läufe in `tests/helpers/sicht-waechter-feld.ts`): erste Feld-Etappe einer Rundfahrt mit Abschnitten (Massenstart, sechs Spuren), Stempel an (Messhebel `zeitfahrenKontaktNaehe`), Frostpass flach 7/11/23, Höllenschlund klassisch 5/17, Wüstenpfad Dirt 5/29, je Nähe, Blick, Kamera, Weg. Dazu eine **Gegenprobe**: dieselbe Etappe mit der alten Regel muss bei der Nähe rot sein. Spur über `feldSpur` in `scripts/lib/sicht-waechter-lauf.mjs`; `zfSichtLauf` endet bei einer Rundfahrt mit der ersten Etappe. Was die Regel tut und die Messwerte: `docs/design/zeitfahren-kontakt-naehe-20-12.md`.
Zwei Wächter-Änderungen mit Grund: **Kurve** (`blickKurveGrad` 60: dreht die Bewegung zwischen den Fensterhälften um mehr als 60°, zählt die zweite Hälfte, wenn sie besser passt; Haarnadel, gerade Strecke bleibt streng, Selbsttest) und **`blickMinWelt` 0,5 → 1,0** (Kriechen am Steilhang).

Seit 20.12. (PM-Sichtung): `feldSpur({ etappe })` fährt auch Etappe 2 (Zeitfahren, Nähe und Blick) und 3 (Feld) der Rundfahrt als Spur (`zfSichtLauf` mit `etappe`: die ersten laufen stumm vorweg). Das Abnahme-Skript macht die Ereignisbilder im Augenblick des Kontakts (Pause im ersten Bild nach dem Ereignis) und misst im selben Zustand; mit dem Stempel zeigt die Kamera im Kontakt-Halt einen Ring unter Akteur und Ziel und ein Schild „AKTEUR > ZIEL“.

## Support-Karte (20.12., Chris-Regel: Akteur und Ziel zusammen im Bild)

Fund (PM-Sichtung der Einblender-Bilder): die Karte „SUPPORT · The Dark Lady schiebt Grizz an“ stand, die Kamera zeigte SER allein. Ursache: die Karte (HUD-Einblender, 3,4 s Wandzeit) lief unabhängig vom Kamera-Halt (2,2 Anzeigesekunden in Rennzeit) und hing bei Tempo 4× über mehreren anderen Szenen; zwei Support-Ereignisse zugleich ließen die Kamera beim zweiten Paar, die Karte des ersten stand weiter.

- **Fünfte Prüfung `karte`** (`pruefeKarte`, `SICHT_GRENZEN.karteWarteS` 0,8 und `karteAussenS` 0,35): (1) jede gezeigte Karte steht nur, solange Akteur und Ziel im Bild stehen und die Kamera kein anderes Paar im Kontakt-Halt hält (Anteil wie die Kamera, die letzten 0,35 s zählen nicht), (2) steht das Paar eines Support-Ereignisses binnen 0,8 s im Bild und hält die Kamera nicht gerade ein anderes Paar, gibt es eine Karte (eine eigene oder die eines gleichzeitigen Ereignisses, das sie abgelöst hat: eine Karte je Moment). Spur: `karten` aus `zfSichtLauf`; ohne `karten` (andere Disziplinen) wird nichts geprüft. Läuft in `time-trial/neu` und allen Feld-Läufen.
- **Engine (64-06, 70-01, 65-02):** `feed()` zeigt die Karte der Art `support` nicht mehr selbst. `zfSupportKarteMerken` merkt das Paar (nach dem Kamera-Halt), der Takt `zfSupportKarteTakt` (aus `zeichneSpurt`) zeigt sie frühestens 0,25 s nach dem Ereignis, sobald beide im Bild stehen und die Kamera kein anderes Paar hält, nimmt sie weg, wenn eine Figur länger als 0,35 s fehlt oder 3,4 Anzeigesekunden um sind, und verwirft sie, wenn die Kamera nicht binnen 0,8 s hinschwenkt. Ticker, Protokoll und Highlights bleiben unverändert. Nur Iso-Ansicht (alte Draufsicht: Karte wie vorher).
- Selbsttest in Teil A (`Karte (Support)`): Karte bei fehlendem Ziel rot, fehlende Karte bei Paar im Bild rot, abgelöste Karte grün.
- **Nicht Teil davon:** Einblender der Regie für Ablösung, Mitgehen und Windschatten (Rang 2 in `zfEinbRang`) prüfen noch nicht, ob ihr Paar im Bild steht; dasselbe Muster (Paar im Bild, sonst warten oder verwerfen) ließe sich dort ansetzen.

## Zeitfahren-Rundfahrt auf der echten Karte (22.12., Stempel zeitfahrenEchteKarte)

Buchung und Arena rechnen auf derselben Karte; Zuschauen darf nie ein anderes Ergebnis bringen als Überspringen. Auf der echten Karte gelten immer die Regeln der echten Nähe. Wächter `tests/zeitfahren-echte-karte-gezeigt-gebucht.test.ts`; Messwerte `docs/design/zeitfahren-echte-karte-22-12.md`.

## I-Spy Iso-Halle (23.12.)

`tests/ispy-iso-sicht.test.ts`: Ausschnitt eines Spiels aus dem Node-Motor über `__arena.ispyIsoStand()` (46-15). Geprüft: beim Berühren stehen Angreifer und Ziel eines Schubsers höchstens eine Figurenbreite auseinander (beide im selben Zug am selben Fundort), und wer sichtbar läuft, schaut in Laufrichtung. Keine volle Spur wie beim Zeitfahren (Kamera- und Wegprüfung fehlen).
