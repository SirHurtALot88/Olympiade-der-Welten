# Showcase: Scheibe S3 (18.12.), Sabotage, Publikum wirft, Schiri, Ensemble im Bild

Teil der Talentshow-Reihe (S1 Iso-Bühne, S2 Doppelbühne, **S3 diese Scheibe**, S4 Jury-Schlusswertung, S5 Casting, S6 HUD/Regie/Kommentar). Alles hängt an der Doppelbühne (Stempel `showcaseRegel` „neu“); die alte Talentshow bleibt Zeichen für Zeichen wie sie war. Nur vorhandene Systeme angeschlossen (Schiri-Kern, Regie, Ticker, Arena-HUD), keine neuen gemeinsamen Bausteine. Keine Messläufe.

## 1. Ensemble im Bild (Chris: „man sieht die Spieler schlecht, wenn die so nah beieinander sind“)

- Das Ensemble steht **neben dem Act** (Bildschirm links und rechts, nicht davor und nicht genau dahinter), Grundring **2,2 m**, jede zweite Figur in einer zweiten Reihe **+0,8 m**, höchstens 3,4 m (`SHOWCASE_DOPPEL.ringR/ringMax`). Die größere Hälfte steht außen (vom Gegner weg).
- **Abstand nach Bildbreite gestaffelt** (`scEnsemblePlaetze`, 46-07): jeder Platz sitzt so weit vom Vorgänger, wie beide gezeichneten Körperbreiten (`scRadius`) plus 0,45 m verlangen. Große Figuren (Kraken, Geflügelte) stehen weiter weg; passt der Halbring nicht, gilt ein gleichmäßiger Vollring.
- Das Ring-Maß ist Anzeige: der Gunst-Zuschlag des Ensembles (höchstens ±8 %) hängt an der Rolle, nicht am Meterabstand. Die frühere Obergrenze 1,6 m (S2) ist dafür auf 3,4 m angehoben worden, auf Chris' ausdrücklichen Wunsch zu mehr Abstand.
- Gleichzeitig: „läuft · Solo-Duelle“ unter der Uhr (Kopfzeile `klsuffix`) heißt im Showcase-Doppel jetzt „Publikum-Gunst“ bzw. „Runden · Publikum-Gunst“ (`showcaseDoppelModusLabel`, 46-01).

## 2. Sabotage (Modul `46-08-showcase-sabotage.js`, Plan in `showcaseDoppelBauen`)

- Je Runde und Seite **höchstens ein Versuch eines Helfers** (Rolle Bühnentechnik). Neigung `0,5·Torment + 0,2·Geschick − 0,3·Spirit`, Wahrscheinlichkeit `0,5 / (1 + exp(−(Neigung − 25)/10))`, Entscheidung ein fester Hash (`cypherHash`, kein `rr()`), nie eine Quote. Gewählt wird der mit der höchsten Neigung unter den Helfern.
- Einschlag-Durchgang `t0` = 5 bis 13 (Hash). Der Saboteur **schleicht ab `t0 − 3`** über den Vorderrand zur **Winde auf der Seite des Gegners** (`SC_ANSCHLUSS.winde`), steht dort **0,55 bis 0,6 m** daneben (Pflicht: höchstens 0,8 m), kappt das Seil, der **Sandsack** (PixelLab, `showcase-sandsack.png`) fällt auf den Act (Treffer am Objekt, 0 m am Act).
- Wirkung: der gegnerische Act verliert in **drei Durchgängen je 12 %** seiner Gunst, zusammen höchstens etwa 1,8 % einer Runde: **stören, nicht entscheiden**.
- Sichtbar: Ticker, Regie-Ereignis (Wichtigkeit 9, Kamera zwischen Winde und Act, Akteur und Ziel zusammen im Bild), „GESTÖRT −12 %“ am Act, Staubring beim Einschlag. Erklärung im HUD-Kopfband nur als Hover der Runden-Kachel.

## 3. Schiri-Urteil (nur mit Schiri-Schalter)

- Gate wie Zeitfahren und TDM: Umschlag `formatByDisciplineId.schiri === "neu"` (Stempel `schiriRegel`, Server-Standard aus, `OLY_SCHIRI=an`) oder Messhebel `showcaseSchiri(true)`. Ohne Schalter bleibt die Sabotage ungeahndet.
- Kern: JS-Port zwischen den Marken `// <schiri-kern-start>` / `// <schiri-kern-ende>`, **derselbe Text wie in 61-14** (Test `tests/showcase-sabotage-s3.test.ts` prüft Textgleichheit und Gleichheit zu `lib/resolve/schiri-kern.ts`). Schiri aus den beiden mit Figur: Okto Binde (blind) oder Brando Bizeps (ausgewogen), je Spiel eine feste Wahl.
- Der Schiri **sieht nur bei Blick**: Blickseite wechselt alle 4 Durchgänge (Start aus dem Hash); `sicht` = Anteil der Durchgänge `t0 − 2 … t0`, in denen er zur Seite des Opfers blickt; dazu Sehschärfe und Abstand (Kern). Abstand Saboteur zur Winde 0,8 m (Kern-Nähe), „in Rechnung und im Bild“.
- Gesehen: Gelb (bei Wiederholung Zeitstrafe, dann Rot) gegen den Saboteur; **zusätzlich ein Abzug auf den Act SEINES Teams** in den drei Durchgängen danach: streng 15 %, ausgewogen 8 %, bestechlich 5 %, blind 4 %; Zeitstrafe ×1,5, Platzverweis ×2 (**Startwerte, ungemessen**; der Kern selbst rechnet weiter `punktabzug` 0). Nicht gesehen: nur Ticker „hat nichts gesehen“.
- Bild: Der Schiri-Figur (Brando/Okto) geht beim Versuch an den Rand der Szene, pfeift, Karte mit „−x %“ neben dem Saboteur.

## 4. Publikum wirft

Bricht ein Durchgang eines Acts unter **55 %** seines eigenen Rundenschnitts ein, wirft das Publikum mit Hash-Wahrscheinlichkeit 0,4 (höchstens 2 Würfe je Runde und Act): **Tomate** oder **Unterhose** (PixelLab, kleine Wurfbilder, freigestellt), Wirkung **−3 %** dieses Durchgangs. Flug vom vorderen Hallenrand zum Act, Treffer am Act (Tomate zerplatzt, Unterhose bleibt kurz hängen), Ticker und Regie-Ereignis.

## 5. Dateien

- Neu: `arena-engine/46-08-showcase-sabotage.js`, Bilder `public/sprites/arena/showcase/showcase-{sandsack,tomate,unterhose}.png` (+ `quellen.json`, Skript `scripts/pixellab-showcase-props-18-12.py`, 3 Generationen), `tests/showcase-sabotage-s3.test.ts`.
- Geändert: 46-01 (Gunst-Faktoren, Ticker, Hebel `showcaseSchiri`, Modus-Label), 46-07 (Plätze, Saboteur-Weg, Bilder, Regie, Lesestand `doppel.sab/wuerfe`), 44-10 (Label unter der Uhr; das Sieger-Banner behält die Modus-Marke, `tests/wertungsmodus-team-solo.test.ts` verlangt sie), HUD-Kachel-Hover (`ereignisse`), `reihenfolge.json`, Sondenschlüssel (+`showcaseSchiri`), Prüfskripte.
- Nicht berührt: Matrix, `sicht-waechter.ts` (gemeinsame Datei, kommt mit der Anschluss-Scheibe), rho/Pp-Messung.

## 6. Prüfung

`node scripts/pruefe-showcase-doppel-s2.mjs` (Abstände, Rundenzahl, Dauer), Aufnahmen `scripts/aufnahme-showcase-doppel-s2.mjs … --schiri=an --zeiten=wf1,sab1,pf1` (wf = Wurf, sab = Einschlag, pf = Pfiff), App-Aufnahme `scripts/aufnahme-showcase-doppel-app-s2.mjs`. Fingerabdruck: GESAMT unverändert; `SHOWCASE-DOPPEL` (nicht in GESAMT) ändert sich, weil die Gunst-Rechnung eine neue Regel enthält (Zeilen im PR genannt).

## Nachbesserung nach PM-Sichtung (18.12., abends)
- Totale D-P: Die Helfer standen links in zwei Spalten genau hinter dem Act und bildeten mit dem Ensemble ein Knäuel. Jetzt stehen sie links in einer Reihe an der Buehnenkante (`SC_GASSE_D`: x 5,4, y 3,5 + 1,3 je Platz, bis 4 je Spalte; die hintere Ecke y unter 3 liegt im Bild genau über dem linken Act), wie rechts im Bild verteilt. Wer vorn an der Buehne steht (Rueckweg vom Gang), geht erst in die Spalte (`weg`) und dann nach hinten, nicht quer durch den Ensemble-Ring.
- Der Sandsack bleibt nach dem Einschlag deckend am Boden und blendet erst im letzten Drittel aus (vorher halbdurchsichtig, las sich als zweiter Act).
- Seil: dicker und heller; im Augenblick des Kappens bleibt die Leine zur Hand des Saboteurs stehen, dazu ein heller Schnitt an der Hand.
- `scAbstandHalten` hat 40 statt 16 Durchlaeufe (Enge Gruppen); das Pruefskript wertet die Ankunft eines neuen Ensemble-Mitglieds ab Durchgang 3 (vorher 2), weil ein Helfer, der in der neuen Runde Ensemble wird, vom Rand zum Ring laeuft.
- Der Felsbrocken beim missglückten Kraftakt (S1) kippt jetzt deckend um und blendet nicht mehr auf 30 % aus (las sich als zweiter Act).
- Offen: Das Zugseil ist in der Nahaufnahme nur als dünne Linie und heller Schnitt-Blitz an der Hand des Saboteurs sichtbar (Bild `c-seil-kappen-schnitt-k6.png`), der Balken über dem Act liegt außerhalb des Bildes. Eine gezeichnete Leine bis zum Act wäre ein eigener kleiner Schritt (S6, Regie).
