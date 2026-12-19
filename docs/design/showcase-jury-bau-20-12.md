# Showcase: Scheibe S4 (20.12.), Jury-Schlusswertung

Teil der Talentshow-Reihe (S1 Iso-Bühne, S2 Doppelbühne, S3 Sabotage, **S4 diese Scheibe**, S5 Casting, S6 HUD/Regie/Kommentar). Chris 15.12.: fünf Juroren, beste und schlechteste Note fallen weg; eine Jury, die separat am Ende wertet und das Ergebnis je nach Vorliebe des Jurors noch kippen kann, das Publikum trägt den größeren Teil. Nur vorhandene Bausteine angeschlossen (`lib/resolve/jury-wertung.ts`, Stempel `juryRegel`, Doppelbühne, Jurypult aus S1), keine Messläufe.

## Schalter und Rückweg

- Kein neuer Stempel. Die Jury gilt, wenn **beide** bestehenden Regeln „neu“ sind: Doppelbühne (`showcaseRegel`) und `juryRegel` (`OLY_JURY=an`, Standard aus, Rückweg wieder leer oder `alt`). Abfrage `showcaseJuryAktivFuer` (`lib/resolve/showcase-regel.ts`), Umschlag `formatByDisciplineId.juryRegel = "neu"` (nur Showcase und „alle“, fehlt sonst), Eingabe-Hash trägt `juryRegel` nur dann.
- Messhebel `window.__arena.showcaseJury(true|false|null)`, Leseprobe `showcaseJuryProbe()`.
- Ohne Jury rechnet der Showcase Zeichen für Zeichen wie nach S3: Fingerabdruck GESAMT und alle bisherigen Gruppen unverändert, neu ist nur die Gruppe `SHOWCASE-JURY` (6 Zeilen, nicht in GESAMT). Auf dem Server bleibt `OLY_JURY` leer, bis Chris nach der Messung freigibt.

## Regel (alle Zahlen sind Startwerte, ungemessen)

- Nach dem letzten Durchgang wertet die Jury **je Team einmal den ganzen Auftritt des Abends**. Leistung eines Acts = sein Durchgangsmittel auf 0 bis 10 (bester Act des Abends ≈ 9,1); Leistung des Teams = Mittel seiner Acts, jede Teamgröße 2 bis 6.
- Vorliebe der Juroren (Besetzung aus fester Saat, jede der drei kommt vor): **Technik** = Akrobatik/Schützenkunst, **Mut und Kraft** = Kraftakt/Kampfkunst, **Charme** = Gesang/Zaubershow; je Vorliebe das Mittel der Acts des Teams dieser Art (fehlt die Art, zählt die Teamleistung). Note = 80 % Leistung + 20 % Vorliebe, dazu Strenge ±0,4 und Tagesform ±0,8; beste und schlechteste Note fallen weg, es zählen die drei mittleren.
- **Kippen nur bei knappem Ergebnis:** Unterschied der Jury-Mittel (volle Wirkung ab 1,5 Notenpunkten) verschiebt den Endstand um **höchstens 6 % der gesamten Gunst** (Heim plus, Gast minus oder umgekehrt). Ist das Publikum weiter auseinander, bleibt es beim Publikum; ist es näher, kann die Jury drehen. Gezeigt = gebucht: `showcaseSeitenSumme` addiert den Zuschlag erst, wenn die Ergebnistafel gezeigt wurde.
- Wertungsmodus „Solo-Duelle“: die Jury zählt wie eine weitere Runde (Sieg 1, Gleichstand ½).
- Einzelwertung (`u.summe`, PP, Boxscore) bleibt unverändert (Test). Das Gewicht Publikum gegen Jury (6 %) und der Kippabstand (1,5 Notenpunkte) sind die Stellschrauben für Chris' Messung (`SC_JURY.kippMax`, `kippVoll`).
- Die in S3 gebauten Schiri-Strafen (Abzug je Strenge) bleiben unverändert; die Strenge der Juroren steckt in jeder Note (±0,4).

## Ablauf und Bild (rund 16 s, bei k=6 etwa 4:30 Gesamtdauer)

0,8 s Beginn, dann je Team 6 s: fünf Tafeln im Abstand von 0,8 s, danach das Streichen (zwei Noten grau und durchkreuzt, Kopfzeile nennt die drei zählenden Noten und das Mittel), dann 3,5 s Ergebnistafel (Publikum-Gunst, Jury-Mittel, Zuschlag, Endstand, ein Satz zur Wirkung; bei Kippen rot). Jede Tafel zeigt Juror, Note und Vorliebe in Teamfarbe; die Lampe am Pult nimmt die Note (grün ab 7,5, gelb ab 6, sonst rot, gestrichen grau); der Platz des gewerteten Teams leuchtet. Der Ticker begründet jede Tafel („Charme: Lady Yueqin (Zaubershow) überzeugt“). HUD-Kopfband: „Jury 6,0 : 7,0 (±303 Gunst, kippt)“ mit Hover-Erklärung (`ArenaHudErlebnis.tsx`).

## Dateien

Neu: `arena-engine/46-09-showcase-jury.js` (Kern-Port zwischen `jury-kern-start/-ende`, Plan, Haltepunkt, Lesestand), `tests/showcase-jury-s4.test.ts`. Geändert: 46-01 (Aufruf im Bau, Seitensumme, Solo-Runde, Sonden), 46-07 (Tafeln, Ergebnistafel, Lampen, HUD-Block, Lesestand), 44-01 (`done` wartet auf die Jury, eine Zeile im gemeinsamen Chassis), 83-02 (Zeitfenster der Messläufe), `reihenfolge.json`, `climbing-format.ts`, `arena-eingabe-hash.ts`, `arena-testansicht-formate.ts`, `arena-hud-erlebnis.ts`/`.tsx`, Fingerabdruck-Skript und -Soll, Sondenschlüssel.

## Offen

- Messung (rho und Pp ändern sich nicht, nur das Mannschaftsergebnis; Verhältnis Publikum zu Jury und Häufigkeit des Kippens) nur nach Chris' Ja. In den Testkadern bestätigte die Jury das Publikum fast immer, gekippt wurde in 12 Probe-Saaten nie; das Verhältnis sieht man erst mit knappen Spielen.
- Eiskunstlauf ist noch nicht angeschlossen; Casting (S5) und HUD/Regie/Kommentar (S6) folgen. Die „Kamera auf den entscheidenden Juror“ kam nicht: die Totale zeigt das Pult nur am Rand, deshalb stehen die Tafeln in Bildschirmkoordinaten.
