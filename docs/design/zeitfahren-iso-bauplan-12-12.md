# Zeitfahren in der Iso-Sicht: Bauplan und Stand (12.12.)

Chris, 12.12.: „Wir müssen mal eine Disziplin fertig bauen: Time Trial. Bevor ich das Gesamtpaket absegne, wird das Mockup umgesetzt und gereviewt, dann haben wir einen besseren Eindruck, was es für alle 20 kostet.“

Vorlage: `docs/design/iso-alle-20-konzept-12-12.md` (1.7 Weltgröße, 1.8 Kameramann, 1.9 Iso mit Höhen, 2.1 Bestand, 3.1 Raster, Steckbrief Zeitfahren, Nachtrag Etappen-Typen), Mockup `public/mockups/iso-alle-20-12-12.html` (`?d=time-trial`). Kern B1 (`arena-engine/61-00-kern-buehne-raute.js`) liefert die Umrechnung Boden → Bild (`KERN_ANSICHTEN.raute`).

## 1. Das Format: Mini-Rundfahrt (Chris, 12.12., später gebaut, Z4/Z5)

- Satz von etwa **12 Strecken** unterschiedlicher Länge und Art, jede mit eigenem Profil (dieselben zwölf Attribute, andere Zusammensetzung; Regel „Etappen- bzw. Strecken-Profile“ in `docs/regeln/abnahme-arena.md`).
- **Je Spiel drei Etappen**, zusammen eine kleine Rundfahrt: ein **klassisches Zeitfahren bzw. eine flache Sprinter-Etappe**, eine **Hügel- oder Bergetappe**, eine **Special-Etappe** (Kopfsteinpflaster, Wüste, Stadt, Küste o. Ä.). Alternativ zufällig; die Dreiteilung ist Chris' Favorit.
- Jede Etappe etwa 1 bis 1,5 Minuten, zusammen 3 bis 5 Minuten. **Gewertet wird die addierte Gesamtzeit** wie bei der Tour; nach jeder Etappe die Gesamtwertung als Einblendung, der Etappensieger zusätzlich sichtbar. Dieses Wertungsprinzip ist neu im Spiel.
- Wertungsseite: neues Format als `FORMAT_VARIANTEN`-Eintrag mit Stempel, Rückweg-Schalter (`OLY_…=aus`, Notbremse `=aus-sofort`) und Schutzsumme. Abnahme nach der Satz-Regel: Pp-Abweichung über den Satz, rho je Etappe gegen ihr Profil, dazu: die insgesamt Besten gewinnen die Rundfahrt am häufigsten. **Eigener Bauschritt mit Fingerabdruck-Änderung (Z4), nicht in Z0 bis Z3.**

### Empfehlung: Segment-Baukasten mit fester Saat plus handgebaute Startsets

Chris, 12.12. abends: „Detailliert und hübsch, keine Kahlstrecke“, Strecken **prozedural aus Segmenten mit fester Saat**, Deko je Welt. Und: die Welten sind **Dark-Fantasy-Sci-Fi** (Hölle, Himmel, Raumstation, Untoten-Sumpf), nicht Strand und Bergisches Land; das waren nur Beispiele. Ein Welten- und Hindernis-Konzept entsteht parallel (Branch `claude/welten-hindernisse-12-12`). Z1 bis Z3 sind darum **welten-neutral** gebaut (Abschnitt 6).

Der Bau von Z1 hat es bestätigt: Die Welt entsteht schon heute **aus Segmenten**. Aus der Zonenliste der Strecke (`BAHN_ART["time-trial"].gelaende`: `kurve`, `steigung`, `abfahrt`, dazwischen flach) wird ein Bodenverlauf mit Höhenstufen gezogen; die Geländehöhe um die Strecke ist eine Funktion des Abstands zur Strecke. Das lässt sich ausbauen zu:

| Segment | Bodenwirkung | Profilkanal (Matrix, nur gelesen) | Darstellung |
|---|---|---|---|
| flach | Tempo | Speed, Stamina | Asphalt |
| Anstieg / Abfahrt | Höhenstufen ± | Stamina, Power / Dexterity, Awareness | Rampe, Staubfahne |
| Kopfsteinpflaster | Sturzrisiko, Tempo-Abzug | Health, Dexterity, Power | Pflasterkachel |
| Sand (Wüste, Küste) | Tempo-Abzug, Zehr | Stamina, Health, Determination | Sandkachel |
| Engstelle | Positionskampf | Awareness, Torment | Felsen links und rechts |
| Brücke / Steg | Linie, Abkürzung mit Risiko | Dexterity, Intelligence | Brücke über Schlucht |

**Vorschlag:** zwölf Strecken = **vier handgebaute Startsets** (je ein Wegverlauf mit Charakter: Bergkurs, Talrunde, Küste, Stadt) plus **acht prozedurale** aus dem Baukasten mit fester Saat je Strecken-Id (kein Zufall zur Laufzeit, immer dieselbe Strecke je Id). Das Gelände (Terrassen, Schlucht, Kulissenpalette) kommt aus denselben Funktionen wie heute; neu je Strecke sind nur die Segmentliste und eine Wegführung (Schlangenform mit Kurven in den `kurve`-Zonen). Kosten: der Baukasten ist Code und ein kleiner Satz Kacheln pro Untergrund (Abschnitt 5); zwölf handgebaute Welten wären dagegen zwölf Wegführungen, zwölf Requisiten-Sätze und zwölf Abnahmen von Hand. Die Abnahme bleibt je Strecke nötig (rho gegen das Profil).

## 2. Zerlegung in PRs

| Nr. | Inhalt | Wertung berührt? | Assets |
|---|---|---|---|
| **Z0** | Bestand abhaken (Abschnitt 3), Rückweg-Schalter | nein | keine |
| **Z1** | Iso-Welt: Wegführung aus den Zonen, Höhenstufen und Terrassen, Klippenwände, Schlucht mit Brücke, Engstelle, Tiefensortierung (Szenenliste), Läufer und Wartende/Eingelaufene in der Iso-Welt, alles auf `KERN_ANSICHTEN.raute` | nein (reine Anzeige, Fingerabdruck gleich Soll) | Platzhalter aus Code im Pixelraster |
| **Z2** | Regie-Kamera: Verfolgerfahrt, Schnitt mit Ansage (1,0 s), Mindestdauer 3 s, ganzzahlige Zoomstufen weit/mittel/nah, Regie-Feld mit Begründung, freier Modus (Klick auf Läufer, Mini-Karte, Klick ins Leere = Regie), anklickbare Mini-Karte | nein | keine |
| **Z3** | Höhenprofil-Einblendung (Meterachse, alle Läufer, Kamera-Fokus, Zwischenzeiten); Platz für die drei Etappen der Rundfahrt mit Gesamtwertung (kommt mit Z4) | nein | keine |
| **Z4** | Mini-Rundfahrt: `FORMAT_VARIANTEN`-Eintrag, Stempel, Rückweg, Schutzsumme, Strecken-Satz mit Profilen (Override-Tabelle nach `spiel-eignung-overrides.ts`), addierte Gesamtzeit, Gesamtwertung nach jeder Etappe; Messung je Etappe und als Satz (`scripts/miss-alle-disziplinen.mjs`, neue Satz-Option) | **ja**, `--soll-schreiben`, Zeilen im PR | keine |
| **Z5** | Assets einsetzen (Abschnitt 5), Platzhalter ersetzen | nein | PixelLab, **nach Freigabe** |
| **Z6** | Kontaktbogen und Abnahme: alle Strecken, 1920 und 2560, Mockup-Abgleich, Dauer | nein | keine |

## 3. Z0: Bestand, der bleibt (gegen `node scripts/engine-zusammensetzen.mjs --liste time-trial` abgehakt)

| Bestand (Modul) | In der Iso-Sicht |
|---|---|
| Einzelstart im festen Abstand, abwechselnd Heim und Gast, Startfolge (`64-06`) | unverändert (Rechnung), Wartende stehen hinter der Startlinie |
| Zonen `kurve`/`steigung`/`abfahrt` mit `gelaendeFaktor` und Zehrfaktor, Kurvenmodell, Messpunkte, Zwischenzeiten ZZ1/ZZ2, Live-Ampel (`61-06`, `64-06`) | unverändert; Höhenstufen der Welt aus derselben Zonenliste |
| Startrampe mit Countdown, Zwischenzeit-Tafel, Startnummer-Weste, Schnaufen bei Erschöpfung, Geisterfahrer (Hot-Seat-Zeit) | bleibt, gezeichnet an der Iso-Position der Läufer |
| Fokus-Läufer (Auto-Regie, Läuferwahl-Chips, Pfeile, „Auto“) (`71-06`) | bleibt; die Kamera folgt `bahnFokus` |
| Hot Seat, Rampenuhr „Nächster“, Zielzähler (`zeichneZfKopf`) | bleibt |
| Höhenprofil mit allen Läufern, anklickbar (`zeichneZfProfilstreifen`) | bleibt und wird in Z3 erweitert |
| Kulissen je Spiel (zehn Karten mit Palette) | die Palette färbt Gras, Erde, Asphalt, Bäume der Iso-Welt |
| Ziellinie, Einlauf, Eingelaufene, Zielzeit-Etiketten, Endstand, Team-Feier, Formate (`zeitfahrenStrecke` alt/lang) | bleibt |
| **Fällt weg:** Seitenansicht des Reliefs (Kulissenbild mit Strecke als Band), `71-06`-Einzelkamera | ersetzt durch Welt, Karte, Profil; über `kernAnsicht("flach")` bzw. `zfAnsicht("seite")` weiter abrufbar |

## 4. Rückweg und Stempel

Die Darstellung hängt hinter dem QA-Schalter `window.__arena.zfAnsicht("seite" | "iso")` und dem vorhandenen `kernAnsicht("flach")`: wer „flach“ oder „seite“ setzt, bekommt die bisherige Seitenansicht Wort für Wort. Kein neues Feld an Läufer- oder Spielerobjekten (WeakMaps und modulweite Listen).

## 5. Z5: Assets (Liste und Schätzung, nichts bestellt)

Preise nach Konzept 5.1. Alles im Raster der Figuren (48 Bildpunkte je Meter, ganzzahlig skaliert). Bis zur Freigabe bleiben Platzhalter aus Code.

| Gruppe | Inhalt | Aufträge | Generationen (Schätzung) |
|---|---|---:|---:|
| Bodensets Iso (K1) | Wiese, Asphalt/Landstraße, Erde/Fels, Sand, Kopfsteinpflaster (je ein `create-tiles-pro`-Satz) | 5 | 50 bis 100 |
| Höhen-Baukasten (K1b) | Klippe gerade, Innen-/Außenecke, Rampe in zwei Richtungen für Wiese/Erde, Stein, Pflaster | 3 Sätze | 30 bis 60 |
| Brücke, Steg, Geländer | 6 Teile | 6 | 8 bis 12 |
| Landschaft (K8b) | Bäume (je Palette zwei), Büsche, Felsbrocken (3), Zuschauerhügel, Fahnenmast, Wegweiser, Zaun, Wasserkante | 12 | 16 bis 24 |
| Streckenrequisiten | Startrampe, Zeitmesstor, Zielbogen, Heuballen, Zuschauergruppen am Anstieg, Marktstand, Treppe, Kilometerschild | 10 bis 14 | 13 bis 28 |
| Effekte | Staubfahne, Schlamm, Wasserspritzer | 3 | 3 bis 6 |
| **Summe Zeitfahren (ohne gemeinsame Bodensets anderer Disziplinen)** | | | **etwa 120 bis 230** |

Hinweis: Bodensets und Höhen-Baukasten sind Katalog-Teile und werden von anderen Disziplinen (Takeshi, Battlefield, Climbing-Boden) mitgenutzt; der Zeitfahren-Anteil an den Kosten für alle 20 ist deshalb kleiner als die Summe. Figuren (Läufer) sind vorhanden.

## 6. Gebaut: Z0 bis Z3 (Stand 12.12.)

Neues Engine-Modul `arena-engine/61-09-zeitfahren-iso-welt.js` (Etikett `time-trial`, im Manifest hinter `61-06`), dazu kleine Einhängestellen in `61-06` (Boden, Läuferposition, Geist, Profilstreifen), `62-09` (Kamera), `65-02` (Läuferschleife, Überlagerung), `63-02` (Reset), `64-06` (Sonden) und `90-03` (`testKader` für Bahn und Größen, nur Aufnahmen). **Nur Darstellung**: u.pos, Startfolge, Zonen und Rechnung sind unverändert, kein `rr()`, kein neues Feld an Läuferobjekten, im Node-Motor läuft nichts davon (`zfSeite()` ist dort falsch). Fingerabdruck gleich Soll (GESAMT `651201f3ecfb`).

**Z1 Welt.** Der Weg entsteht aus der Zonenliste: Wegpunkte (Schlangenform, Ecken per Chaikin abgerundet) plus 6 m Anlauf und 6 m Auslauf; die Höhe ist die der bisherigen Seitenansicht (`zfHoehe`) in Metern (`ZF_ISO_HM = 0,08`: +4 m, +2 m, +6 m, +4 m). Welt 64 × 44 Kacheln. Gelände: am Weg schräge Deckel (Rampen), daneben Terrassen in ganzen Metern (Abstand zum Weg), Klippenwände mit Grasnarbe, Sockel rings um die Welt, Schlucht (−2 m) mit Brücke über dem Weg, Engstelle mit Felsen. Die Umrechnung ist `KERN_ANSICHTEN.raute` (B1) plus Höhe (eine Stufe = halbe Kachel im Bild). **Tiefensortierung:** der Boden wird einmal gemalt, danach flicht die Läuferschleife nur die Dinge ein, die jemanden verdecken können (Kacheln ab +1 m, Brücke, Requisiten), nach dem Schlüssel `gx + gy` (`zfIsoSzeneBis`); die Läufer sind nach demselben Schlüssel sortiert.

**Z2 Regie.** Verfolgerfahrt mit dem Fokus-Läufer (Auto-Regie der Strecke oder Klick), Zoomstufen als ganze Faktoren der Kachelbreite (weit 24, mittel 48, nah 72; sie springen, Fahrten sind stufenlos, mindestens 2 s je Stufe), Nahaufnahme beim Einholen (anderer Läufer innerhalb von 7 m), Totale vor dem Start und nach dem Ziel. Harter Schnitt (Ziel weiter als etwa 20 m) nur mit Ansage eine Sekunde vorher und mindestens 3 s Abstand, sonst Fahrt. Regie-Feld nennt Einstellung und Grund. Freier Modus: Klick auf einen Läufer (Kamera folgt, Auto aus), Klick auf die Karte (freie Kamera), Klick ins Leere gibt an die Regie zurück. Keine Zeitlupe. Probelauf eines ganzen Rennens: Totale, Verfolgerfahrt, Nahaufnahme, zwei Schnitte mit Ansage (0,9 s und 1,0 s vorher), Totale am Ende.

**Z3 Karte und Profil.** Mini-Karte der ganzen Welt (Höhen gefärbt, Weg, Läufer, Start und Ziel, Bildausschnitt der Kamera), anklickbar. Das Höhenprofil (Streifen unten, alle Läufer, anklickbar) bekommt Meterachse und Titel. Der Platz für die drei Etappen der Rundfahrt mit Gesamtwertung (Chris' Vorgabe) ist vorbereitet, gefüllt wird er mit Z4.

**Welten-neutral (Vorgabe PM 12.12.).** Nichts Irdisches ist fest eingebaut. `ZF_ISO_WELTEN` beschreibt eine Welt als Daten (Name, Deko-Arten mit Dichte, Hindernisse an Stellen, optional Farben); Farben kommen sonst aus der Kulissenpalette. Heute gibt es nur den neutralen Eintrag `standard`; neue Welten sind neue Einträge, kein neuer Code. Die **Asset-Tabelle** `ZF_ISO_ASSETS` (`"welt/name"` → Bild, Größe, Anker) hängt die Bilder von `claude/zeitfahren-assets-12-12` (Ablage `public/sprites/kulissen/zeitfahren/<welt>/`) später ein; ohne Eintrag zeichnet das Modul den Platzhalter (kein 404, nichts zur Laufzeit nachgeladen). Namen: boden, weg, rand, klippe, rampe, bruecke, baum1, baum2, busch, fels1, fels2, zuschauer, tor, start, ziel, deko1 bis deko4.

**Segment-Generator (Plan, eigener Bau, Z4/Z5).** Heute ist die Wegführung eine feste Liste von Wegpunkten (`ZF_ISO_PUNKTE`) und die Höhe folgt den Zonen. Der Generator ersetzt die Liste durch eine **Segmentliste mit fester Saat je Strecken-Id** (Saat aus Spiel, Saison und Etappe, keine Laufzeit-Zufälle): jedes Segment hat Länge, Zonenart (flach, Anstieg, Abfahrt, Kurve) und Bodenart; Kurven legen die Richtung, Anstieg und Abfahrt die Höhe; die Wegpunkte folgen daraus. Deko, Hindernisse und Engstellen kommen aus der Welt-Tabelle, gesetzt nach demselben Hash. Die Hindernisse mit Erkennen- und Überwinden-Werten liefert das Welten-Konzept. Fairness: Heim und Gast laufen dieselbe Strecke einzeln, es gibt keinen Vorteil durch Position; die Abnahme prüft die gesetzte Segmentliste je Etappe (rho gegen das Profil) und den Satz (Pp-Abweichung).

**Figurengröße.** Die Engine skaliert Figuren schon (`groesseFaktor`, `10-01`): Größe 1 = 0,80, Größe 5 = 1,02 (ohne Wert 1,0), Größe 10 = 1,30, stetig, nicht ganzzahlig. Die Bahn reichte die Größe bisher nicht an die Zeichnung durch; in der Iso-Welt tut sie das jetzt (`groesse` im Zeichen-Stellvertreter, nur in der Iso-Welt, alle anderen Bahn-Disziplinen unverändert). **Abweichung von Chris' Richtwerten (10 ≈ 1,8, 2 ≈ 0,5): nur gemeldet, nicht umgebaut**; die Kurve legt das Welten-Konzept fest, es ist eine Stelle (`groesseFaktor`). Wege (3 Kacheln breit), die Engstelle (3 Kacheln zwischen den Felsen) und die Höhenblöcke sind auf Größe 5 bezogen; auch ein Läufer mit Faktor 1,8 hat in der Engstelle noch eine Kachel Luft. Raster: die Figuren-Skalierung bricht das Pixelraster (nicht ganzzahlig), das klärt das Welten-Konzept.

### Nachbesserung nach der PM-Sichtprüfung (12.12.)

| Fund | Behoben |
|---|---|
| Einblendungen stapeln sich in der Bildmitte, über den Figuren | **Feste Plätze am Rand.** Über den Figuren steht nichts mehr: keine Blase, keine Namen und Zahlenabzeichen, keine Schwebetexte, keine Zwischenzeit- und Rampentafel, kein Geist-Text, keine Zielzeit-Etiketten. Am Boden stehen Ring in Teamfarbe und drei Buchstaben (`kernKuerzel`), der Fokus mit weißem Ring. Regie-Feld klein links unten über der Karte (zwei Zeilen, bei Schnitt rot mit Ansage), Kopf („Nächster“, „Hot Seat“, „im Ziel“) rechts unten über dem Profil, Karte links unten, Profil unten. Die Ereignis-Banner oben („Läuft nicht“, „On Fire“) gehören dem HUD der App, nicht der Engine; der Engine-Anteil zeigt höchstens eine Ereigniszeile (das Regie-Feld). |
| Rosa Rechtecke mit Diagonalstrich auf den Figuren | Das ist die **Startnummer-Weste** (`DISZIPLIN_PROP["time-trial"]`, Motorsport-Optik mit Rennstreifen), kein fehlendes Bild. In der Iso-Welt wird sie nicht mehr gezeichnet (die alte Seitenansicht behält sie). Die Figuren erscheinen als echte Sprites ohne Overlay. |
| Höhenprofil verdeckt das untere Fünftel | Schmales Band (25 statt 53 Bildpunkte Innenhöhe), halbtransparent (50 %), Meterachse nur mit der höchsten Marke. Die Kamera klemmt den verfolgten Läufer in den Bildbereich zwischen 30 % und 64 % der Höhe und 25 % bis 70 % der Breite; er liegt nie unter dem Band. |
| Kopfzeile zeigt „Climbing“ | **Ursache benannt, keine App-Cache-Falle:** Im Spielstand-Abbild gibt es für den aktiven Spieltag 6 bereits einen gespeicherten Arena-Vorlauf (`matchdayResolveSnapshots` mit `arenaVorlauf` für TDM und Climbing, Status ready). Eine geänderte `disciplineSchedule` in der Kopie ändert dessen Signatur nicht, der Vorlauf bleibt „bereits fertig“, die Arena zeigt TDM und Climbing. Lösung für die Aufnahme: in der **Kopie** den Spieltag auf 13 gestellt (laut Spielplan Zeitfahren an Tag 13; `matchday_states` auf `matchday-13`, Vorbereitung mit `AHD_MATCHDAY=matchday-13`), der Vorlauf wurde per Node-Weg wirklich neu gerechnet. Die App zeigt jetzt „Spieltag 13 · Time Trial · danach Football“ in Kopfzeile, Reitern und Karten. Der echte Spielstand und `main` sind unberührt. |
| „Okto Binde“ im Kader | Kam aus meiner Schaufenster-Liste (`testKader`), nicht aus dem Spielstand; Okto Binde ist ein Schiedsrichter. Die Aufnahmen laufen jetzt **ohne** `testKader`: die echten Death Peaches (Camille, Akali, Xelara, Abu T) gegen Undercover Agents (Krolach, Draco, Lava Golem, Johanna) aus dem Spielstand, alle mit PixelLab-Figur. Das Aufnahmeskript nutzt den Schiedsrichternamen nirgends mehr. |

### Abgleich Mockup gegen App (Aufnahmen aus der echten App, Chris' Spielstand)

Aufnahmen am Abbild von `live-save` (Kopie, Spieltag 13 mit Zeitfahren als Disziplin 1, Death Peaches), Produktions-Build, Chromium ohne Skalierung, 1920×1080 und 2560×1440, vier Rennzeiten. Bilder in `docs/design/zeitfahren-iso-12-12/`; die Mockup-Bilder liegen als Vorlage dabei.

| Bild | Inhalt |
|---|---|
| `mockup-zeitfahren-1920.jpg`, `-2560.jpg` | Mockup, Einzelansicht Zeitfahren |
| `app-t003-1920.jpg`, `-2560.jpg` | App, 3 s nach dem Start |
| `app-t015-1920.jpg`, `-2560.jpg` | App, 15 s: zwei Läufer im Bild, Schnitt-Ansage im Regie-Feld |
| `app-t028-1920.jpg`, `-2560.jpg` | App, 28 s |
| `app-t045-1920.jpg`, `-2560.jpg` | App, alle im Ziel: Totale |
| `motor-groessen-t012-1920.jpg` | Motor-Seite: Lava Golem (Größe 10) neben Xelara (Größe 3), Engine-Skalierung 1,3 zu 0,87 (nur Aufnahme, Größen per `testKader`) |
| `motor-alt-seitenansicht-t010-1920.jpg` | Gegenprobe auf der Motor-Seite: `zfAnsicht("seite")` zeigt die bisherige Seitenansicht (die App-Gegenprobe nach der Nachbesserung scheiterte an Aufnahmezuständen, nicht am Code) |
| `kontaktbogen-stichproben-unveraendert.jpg` | Hockey, Spurt, Tennis, Battlefield, Climbing: unverändert |

**Drin:** Welt größer als der Schirm mit Höhenstufen, Klippenwände, Schlucht mit Brücke, Engstelle mit Felsen, Start- und Zielbogen, Zwischenzeit-Tore, Zuschauer am Anstieg, Bäume je Kulissen-Palette, Tiefensortierung, Verfolgerfahrt, Nahaufnahme, Totale, Schnitt mit Ansage, Regie-Feld mit Grund, anklickbare Mini-Karte mit Bildausschnitt, Klick auf Läufer, Höhenprofil mit allen Läufern und Meterachse, Kopf (Nächster, Hot Seat, im Ziel), alle Bestandsteile aus Z0 (Rampenuhr und Hot Seat im Kopf, Geist als Marke, Schnaufen, Puste-Balken des Fokus).

**Angepasst (warum):** Weg und Welt aus der Zonenliste der bisherigen Strecke statt zwei Etappen (Etappen kommen mit Z4); Platzhalter aus Code in der Palette der Kulisse (Assets Z5); Zoomstufen als ganze Faktoren der logischen Kachelbreite; keine Texte über den Figuren (PM-Regel), dafür Ring und Kürzel am Boden und feste Plätze am Rand; Startnummer-Weste, Blase, Zwischenzeit-Tafel und Rampen-Countdown entfallen in der Iso-Welt (Bibel: keine Zahlen über Köpfen; die Information steht im HUD, im Kopf und im Profil).

**Fehlt (warum):** kleines Fenster (Bild im Bild) mit dem Führenden (zweite Kamera, eigener Bauabschnitt); Etappen-Tabs und Gesamtwertung (Z4); Wegweiser, Fahnen, Heuballen, Marktstand (Assets Z5); Staubfahne in der Abfahrt (Effekt Z5); Umriss verdeckter Läufer (die Szenenreihenfolge verdeckt korrekt, der Umriss ist ein Wunsch).

**Assets und Index (PM, 12.12.):** `ZF_ISO_ASSETS` ist nach `"welt/name"` geschlüsselt, passend zu `public/sprites/welten/<welt>/`. Der Index `public/sprites/welten/index.json` und der Branch `claude/pilot-welten-12-12` lagen beim Bau noch nicht vor; das Format ist darum nicht abgeglichen. Beim Einbau (Z5) kommt eine Ladefunktion, die den Index liest und je Eintrag `{w,h,ax,ay,bild}` setzt; die Zeichenstellen (`zfIsoAssetZeichnen`) bleiben, nur die Tabelle füllt sich. Die Welt-Id kommt aus `ZF_ISO_WELT_JE_KULISSE`; die drei Pilot-Welten (Orbitalring Kranz-7, Himmelsfeste, Höllenschlund) werden dort und in `ZF_ISO_WELTEN` eingetragen.

### Prüfungen

- Fingerabdruck `env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: gleich Soll.
- `tests/zeitfahren-iso-welt.test.ts` (neu), `tests/engine-module-konsistent.test.ts`, `tests/arena-sonden-schluessel.test.ts` (drei neue Sonden: `zfAnsicht`, `zfIsoProbe`, `zfIsoWelt`), `tests/kern-buehne-raute.test.ts`.
- Konsole: keine Fehler im Lauf der App-Aufnahmen (die drei 404 der Motor-Seite sind Kulissenbilder und kommen auch in der alten Ansicht).

## 7. H2 (13.12.): Welt „Höllenschlund“, gemalte Wege (Fassung D)

Chris wählte Fassung D des Mockups `hoellenschlund-iso-13-12` (kein Kachelraster, organische Straßen). Umsetzung nur Darstellung in `61-09` (Abschnitt „H2“): `ZF_ISO_WELTEN.hoellenschlund` (Daten: Wegpunkte, Schlucht, Lava, Vulkan, Deko), geglättete Kurve (Catmull-Rom), wechselnde Breite, Pflasterband mit Randsteinen, gemalter Boden, weiches Höhennetz, Felswand nur an Schlucht und Weltrand, Brücke, Vulkan, Horizont, Knochentor, Runentafeln, Lava glüht (zwei Phasen). Alles wird einmal in einen Atlas gebacken (sobald alle Bilder da sind; vorher Platzhalter: dunkler Grund mit Wegband). Höhen: Zonenhöhe `zfHoehe` × 9 Bildpunkte je Meter im Atlas, in der Szene Engine-Meter (24 Bildpunkte je Meter). Läufer: `wp(u.pos)` auf derselben Kurve und Höhe wie das Pflasterband, Bild = Wertung.
**Wahl im Spiel:** `ZF_ISO_WELT_JE_KULISSE["etappe-vulkan"] = "hoellenschlund"` (die Vulkan-Karte der Zeitfahr-Kulissen). QA: `window.__arena.zfIsoWelt("hoellenschlund")` erzwingt die Welt, `zfIsoWelt(null)` gibt zurück. Bilder: `public/sprites/welten/hoellenschlund-iso/` und `welten/hoelle/`, geladen über `engineBild`. Aufnahmen (echter Spielstand, Death Peaches): `docs/design/zeitfahren-hoelle-h2/`.

**H2-Nachbesserung (13.12.):** Welt kommt in der QA-Aufnahme über `--kulisse=etappe-vulkan` (`kulisseQa`) wie im Spiel, nie Standardwelt; Boden-Texel feiner (24 je Meter, Straße bleibt 16), Figuren in der Iso-Welt ohne Glättung; Gesichtsmarke (Spieler ohne eigene Figur, `GESICHTSMARKE_HOEHE` in `11-03`) sitzt auf dem Kopf statt 58 Einheiten darüber; Weg endet früher ([57.5,39.4]), Eingelaufene vier je Reihe flach, Auslauf bleibt auf der Insel.

**H2-Nachbesserung 2 (13.12.): Füße bleiben auf dem Pflaster.** Chris sah im Mockup (Fassung D) einen Läufer neben dem Weg und einen an der Brücke unten in der Schlucht. Ursache im Mockup: Läuferhöhe kam aus der Geländehöhe (`hAt`), in der Schlucht ist das der Schluchtboden (bis 81 Bildpunkte unter dem Deck), und der Querversatz war nur auf ±2,85 begrenzt (Weg mindestens ±3,08, Randstein darin). Behoben: Fußhöhe = Pflasterhöhe (`psAt`), Querversatz höchstens halbe Breite minus 0,6. In der Engine-Welt war die Höhe schon die Pflasterhöhe; falsch war nur die Warteschlange (bis 7,35 m hinter dem Start, der Weg beginnt 6 m davor, also bis 1,36 m neben dem Pflaster). Jetzt: Wartende zwei Spalten ±0,8, vier Reihen, auf der Kurve (`stelle`), Eingelaufene sechs je Reihe (±2,25, Reihenabstand 1,0, höchstens 5,2 m hinter dem Ziel), Querversatz auf der Strecke auf halbe Breite minus 0,7 geklemmt (nur Anzeige, `u.pos` bleibt). Sonde `window.__arena.zfFussProbe()` und Prüfskript `node scripts/pruefe-zeitfahren-iso-fuss.mjs` (ganzes Rennen, Randabstand, Wegenden, Brückenhöhe). „Vom Weg getackelt werden und erst an der Stelle zurück“ ist H4b (Wertung), nicht hier.
