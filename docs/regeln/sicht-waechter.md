# Sicht-Wächter: „Bild = Wertung“ (Chris, 13.12.)

Die normalen Tests sagen nur, dass das Spiel läuft. Die Sicht-Wächter sagen, ob das, was man **sieht**, zu dem passt, was **gerechnet** wird (Chris: „ich will wenigstens, dass das, was ich sehe, auch funktioniert“). Sie laufen in der CI (`tests/arena-sicht-waechter.test.ts`), ohne Browser und ohne Bildvergleich, auf einer **Spur**: der Aufzeichnung eines ganzen Rennens aus dem Node-Motor.

**Jede Disziplin-Abnahme fährt sie** (Verweis in `abnahme-arena.md`, Abschnitt „Sicht-Wächter“). Von Hand: `npx tsx scripts/pruefe-sicht-waechter.ts [--saaten=8] [--kontakt=neu|qa] [--alle]`.

## Die vier Prüfungen

| Prüfung | Regel | Grenze (`SICHT_GRENZEN` in `lib/battle/sicht-waechter.ts`) |
|---|---|---|
| (derzeit keine) | | |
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
3. In `tests/arena-sicht-waechter.test.ts` einen Eintrag in `DISZIPLINEN` (Läufe, Saaten, Prüfungen). Was noch kaputt ist, kommt mit Grund in `ERWARTET_ROT`, nie als übersprungener Test.
4. Diese Datei und den Abschnitt in `abnahme-arena.md` um die Disziplin ergänzen.

## Grenzen (ehrlich)

- Die Prüfungen sehen **Rechnung und Bildposition**, nicht Pixel: ob ein Asset hübsch ist, ob ein Effekt wirklich aufblitzt oder ein Text abgeschnitten ist, prüft weiter die Sichtprüfung mit Aufnahme (`ui-stil.md`, PM-Abnahme-Checkliste).
- Gefahren wird die Welt Höllenschlund (Kulisse `etappe-vulkan`). Die Gebiete aus PR #2222 (Frostpass, Wüstenpfad, Moorwald) hängen sich mit Kulissen-Id in `scripts/lib/sicht-waechter-lauf.mjs` (`opt.kulisse`, `opt.welt`) und einem weiteren Lauf in der Testdatei an.

## Feld-Kamera-Wächter (Rundfahrt R7, 15.12.)

`lib/battle/feld-kamera-waechter.ts` und `tests/zeitfahren-feld-waechter.test.ts`: in Feld-Etappen der Rundfahrt muss der Gefilmte in mindestens 95 % der Messbilder im sichtbaren Bild stehen (98 % an Brücke und Trichter), in Gruppen-Einstellungen mindestens 80 % der Gruppe; Schonfrist nach Schnitt 0,35 s. Bekannte Fehler nur mit Grund in `ERWARTET_ROT_FELD` (leer). Spur über `__arena.zfFeldLauf`. Einzelheiten `docs/design/zeitfahren-rundfahrt-14-12.md` Abschnitt 20.
