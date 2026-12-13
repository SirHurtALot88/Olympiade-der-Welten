# Hoellenschlund als Zeitfahren in drei Fassungen (13.12.)

Mockup: `public/mockups/zeitfahren-hoelle-3-varianten-13-12.html` (Tasten 1/2/3 Variante, N neue Saat, R Neustart, M Karte, K Kosten; URL `?v=baukasten|mittel|hand&saat=N`).
Vergleichsbild: `public/sprites/welten/vorschau/vergleich/vergleich-hoelle-3-varianten.png`, Einzelbilder und Aufnahmen (2 s, 6 s bei 1920x1080) im selben Ordner.

Chris' Auftrag: nicht als Welt, sondern als konkrete Disziplin (Zeitfahren) zeigen, mit laufenden Figuren. Das Mockup ist deshalb eine laufende Etappe: sechs echte Figuren (Glorpix G2, Abu-T G5, Hellvoice G5, Arabelle Stormtide G5, Pandemonium G8, Grieving Colossus G10) laufen mit ihren Walk-Sheets (Groessenfaktor 0,5 bis 1,8) auf einem unsichtbaren Pfad, ueberholen sich, reagieren an Hindernissen (Groesse 10 raeumt den Block weg, Groesse 8 ebenso, mittlere springen, kleine gehen drumherum; Feuerduese: warten; Treppe und Steg bremsen), Tiefensortierung nach Fusspunkt, Folgekamera, Hoehenprofil unten, Minikarte. Gezeigt = gebucht: eine Etappendefinition (Pfad, Hindernisse, Hoehe) liefert Bild, Lauf und Profil. Keine Zeitlupe, Etappenzeit rund 21 s.

Referenz I-Spy: `ruinengarten.jpg`, weil es die erste Halle der I-Spy-Rotation und die einzige gemalte Aussenlandschaft ist.

## Was jede Fassung zeigt

1. **Baukasten** (Bestand aus PR 2142): Iso-Kacheln 48x24, Pfad als Kachelkette, Plateau mit Treppe, Lavasteg, Liga-Bogen. Technisch sauber, Hoehe ist echt (Plateau), aber der Weg liest sich nur schwach als Strasse und das Bild bleibt Baukasten.
2. **Mittelweg**: gemalte 384x256-Abschnitte (gerade, Steg ueber Lavafluss, Kurve, Treppe) mit festen Anschlusszeilen, per Saat verkettet, Naht 40 px gedithert, nahtloser Boden, Wahrzeichen am Ziel, Requisiten nach Saat. Gut lesbar, wirkt gemalt, aber man sieht Nahtstellen, wechselnde Wegbreiten (28/42/60/77 px) und Farbspruenge.
3. **Handgemalt**: zwei zusammenhaengende Pixen-Bilder (512x384), nur die Naht und der Rand ergaenzt, Pfad von Hand nachgezeichnet. Mit Abstand am naechsten an I-Spy; fest, keine Neukombination.

## Staerken und Schwaechen

| | Staerke | Schwaeche |
|---|---|---|
| Baukasten | beliebig viele Strecken, echte Hoehe, 0 neue Bilder je Strecke | 08/15-Wirkung, Weg schwach lesbar |
| Mittelweg | neue Strecke per Saat ohne Kosten, gemalter Eindruck | Pixen trifft kleine Abschnitte nur etwa jedes zweite Mal (geschlossene Schleifen, Querstrassen, wechselnde Breite), Nahtstellen und Breitensprung sichtbar, Hoehe nur gespielt (Anheben, Stegbuckel) |
| Handgemalt | I-Spy-Qualitaet, ein Guss | jede Strecke neu zu bestellen, keine Variation, 2 bis 3 Versuche je brauchbares Bild |

## Ehrliches Urteil

Der Mittelweg erreicht I-Spy-Qualitaet nicht ganz: das Einzelbild ist gut, die Kette zeigt aber Naehte und Wegbreitensprung, die man in der Bewegung merkt. Handgemalt erreicht sie, kostet aber pro Strecke 7 bis 9 Generationen. Empfehlung: Handgemalt fuer die Hauptstrecken je Reich (Wiedererkennung), Mittelweg als Mix fuer weitere Strecken nach Nacharbeit (Wegbreite fest, Auswahl statt Zufall), der Baukasten bleibt Notnagel.

Pixen-Steuerbarkeit (gemessen): breite 512x384-Szenen mit "horizontal across the whole picture" gelingen sehr gut; 256x256 malt den Weg senkrecht, als Kreuz oder verzweigt; 384x256 gelingt rund 45 %; `no_background` geht nur bis 65 536 px (sonst 422, kostenlos) und liefert Platten statt Streifen; 256x256-Sheets mit `no_background` schneiden sauber frei.

## Kosten in Generationen (1 je Bild)

| | Welt mit ca. 12 Strecken | alle 12 Reiche | neue Strecke danach |
|---|---|---|---|
| Baukasten | ca. 48 (Kernsatz 41 + Liga 7) | ca. 499 | 0 |
| Mittelweg | ca. 35-40 (Bibliothek) | ca. 420-480 | 0 (Saat) |
| Handgemalt | ca. 95-100 (+5 Requisitenbogen) | ca. 1150 | 7-9 |

Verbraucht in dieser Studie: 29 von 40 erlaubten Generationen (2 davon frueher), Protokoll `data/generated/welten-illustration-vergleich.json`. Davon Handgemalt 6, Mittelweg 16 (7 brauchbar) plus 4 Requisitenbogen, Strassenteile 2 (unbrauchbar). Keine neuen Figuren oder Animationen.

## Engine-Aufwand

- Speicher: gemalte Buehnen sind klein (rund 1000-1900 x 420 px, 2-3 MB), Kamera ueber ein Offscreen-Bild ist unkritisch.
- Mittelweg braucht Abschnittskette (Anschlusszeilen, vertikaler Versatz), Pfadpolylinie je Abschnitt, Vorrendern in ein Offscreen-Canvas, Farbangleichung (Reinhard) und feste Wegbreite (Auswahl oder Inpainting).
- Handgemalt: nur Pfadpolylinie von Hand, keine Neukombination.
- Hoehe: in schraeg gemalten Ansichten schwach; im Mockup durch Anheben der Laeufer und Stegbuckel gespielt, Profil und Verlangsamung kommen aus der Definition.
- Die Wertung ist nicht beruehrt (reine Anzeige, Mockup).
