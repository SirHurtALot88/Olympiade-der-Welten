# Belege zur Disziplin-Matrix

Stand 2026-12-21. Erzeugt aus `docs/stand/disziplin-matrix.json` (nicht von Hand ändern, siehe `docs/stand/disziplin-matrix.md`, Abschnitt Pflege).

## Zeitfahren (Rundfahrt) (77 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Rundfahrt 3 Etappen Server-Standard; Siegerzeiten 1:46+1:54+1:07 (Bericht 21.12.); Dauer nicht per miss-spieldauer-gebucht gemessen |
| 2–6 Slots | ✅ | 2-6 je Team; Rollen und Kapitän in Gruppenleiste (#2659), Endstand zeigt Teamgröße; abnahme/rundfahrt-endstand-20-12 |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel zeitfahrenRundfahrt/EtappenLaenge/Profil/KontaktNaehe, compose Standard an, Rückweg je Stempel |
| Balance | 🟡 | rho 0,906, Pp 12/12,5 nur Einzelzeitfahren (07.12.); Rundfahrt R8 (rho, Pp, Dauer) ungemessen, Server spielt Rundfahrt |
| Seed-Layout | ✅ | Strecke aus Seed (zeitfahren-strecke-seed.test), Streckentyp je Spiel gezogen, Rundfahrt-Satz zieheRundfahrtSatz, 3 Gebiete |
| Iso-Bühne | ✅ | Iso-Welt 61-09 mit Höhen und Regie-Kamera im Standard; abnahme/zeitfahren-21-12 (Kontaktbögen Etappe 1-3) |
| Strecke / Feld | ✅ | Tor, Schachbrett-Ziel, Tafel; Tore nach Wegrichtung (#2862); abnahme/zeitfahren-tore-21-12, Bericht 21.12. 'Start/Ziel ja' |
| Umgebung | ✅ | Gebiete, echte Berge (#2763, #2623), Zuschauer blicken zur Strecke (#2871); abnahme/zeitfahren-zuschauer-21-12 |
| Figuren 8 R. | ✅ | Echte Figuren, 8 Richtungen (zeitfahren-laufrichtung.test); Bericht 21.12.: Laufrichtung ja; Geisterbild verdeckt (#2652) |
| Posen | 🟡 | Tackle, Sturz, Abprall mit Flugbild, Angriff-Ring; abnahme/zeitfahren-kontakt-20-12; Jubel/Erschöpfungs-Posen nicht belegt |
| Aktion sichtbar | ✅ | Kontakt nur bei Nähe (#2738), Support-Karte nur mit Akteur+Ziel (#2778), Paar-Marke (#2789); Bericht 21.12. Prüfliste ja |
| Persönl. / Puste | 🟡 | Typ im Hover, Strich und Paar-Hinweis (#2671, #2659); Atemwolken/Schweiß nur in alter Seitenansicht (61-06), nicht in Iso |
| Verletzung / Schiri | 🟡 | Schiri 61-14 (OLY_SCHIRI an), tests/zeitfahren-schiri; Schiri-Blick im Standard nicht gesichtet, Verletzung nicht belegt |
| Kamera / Regie | ✅ | Regie ruhiger (#2605), Gruppenbild mittel (#2725, #2855), Kontakt-Kamera nah (#2746); zeitfahren-regie/-kamera.test; Chris-Urteil offen |
| HUD | ✅ | HUD entzerrt, ein Einblender-Slot (#2771, #2774), Rangband; abnahme/zeitfahren-hud-20-12, rundfahrt-endstand-20-12 (1920+2560) |
| Icons | 🟡 | Disziplin-Icon im Arena-HUD, Klassen-Icons in Vorraum/Spielende; neue Rassen-/Klassen-SVG (#2881) im Spiel-HUD nicht belegt |
| Kommentar | ✅ | time-trial in KOM_DISZIPLINEN, Wechselreden/Füller (70-02), Standard an; Etappentafel-Kommentar offen |
| Soundkulisse | 🟡 | 4 sfx-Aufrufe (start, bergauf, zwischenzeit, ziel) + Höllenschlund-Ambiente; Pegel nicht gehört |
| Sicht-Wächter | ✅ | arena-sicht-waechter-zeitfahren/-feld-etappe1/-feld-etappe23.test, Prüfung 'karte' (#2778); ERWARTET_ROT ohne Zeitfahren |
| Abnahme-Skript | ✅ | scripts/abnahme-zeitfahren.mjs (#2630), Pakete abnahme/zeitfahren-21-12, zeitfahren-etappen-20-12, r4-zeitfahr-etappe-19-12 |
| Eingriff im Spiel | ⬜ | Nur Konzept #2381; im Code nur Datenfeld zurufPlan (olyDataTypes.ts), kein Stempel eingriffeRegel, keine Trainerbank |
| Flüssig / Start | 🟡 | Pulk entzerrt (#2626), Kamera-Nachlauf 18->11 px; Messung Ruckeln/Start im Standard fehlt; Fix #2593 |

## Spurt (Hürden, Hatz, HYROX) (52 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | 3 Formate je Spiel gezogen; Dauer gemessen: Hürden 208-226 s, HYROX 216-226 s, Hatz 274 s (k=3..6); Hatz k=2 nur 124 s |
| 2–6 Slots | 🟡 | Rolle am Namen (#2661); 2-6 nur per Doku-Regel, HYROX-Doppel mit Joker bei 3 (Variante C) nicht gebaut |
| Wertung | ✅ | In ARENA_RESOLVED; Kontakt-Nähe scharf seit 17.11. (bahn-kontakt, kontakt-spurt-schritt1.test); neue Varianten A-C nicht gebaut |
| Balance | ✅ | rho 0,891 (Mischung 0,883; Hatz 0,826, HYROX 0,852), Pp 13,2/11,5 (07.12., disziplin-abnahme.json) |
| Seed-Layout | ✅ | Format je Spiel aus Saat gezogen (FORMAT_VARIANTEN spurt: klassisch, Hatz, HYROX; pruefe-spurt-formatwahl.mjs) |
| Iso-Bühne | ⬜ | Flaches Bahn-Chassis, 61-05/61-03 ohne Raute (Code-Grep); keine Iso-Sicht |
| Strecke / Feld | 🟡 | Hürden, Startschuss, Zielbogen; Fallgitter, Schlammgrube, Roxzone, Steinbruch fehlen (spurt-varianten-15-12) |
| Umgebung | 🟡 | Gemalte Kulisse Halle/Bahn (kulissen-rework-spurt-08-11); Requisiten mit Zustand fehlen; keine Höhen |
| Figuren 8 R. | 🟡 | Echte Pixelfiguren (Sichtung 20.12.); Laufrichtung nur seitlich, nicht gesondert belegt |
| Posen | 🟡 | Lauf, Sturz, Rempler vorhanden (Sichtung 20.12.: Sturz Wassergraben); probe-spurt-animation.mjs; keine Jubel-/Hürden-Umtreten-Pose |
| Aktion sichtbar | 🟡 | Kamera nimmt Sturz-Akteur mit, Schwebetexte weichen aus (#2661; abnahme/spurt-kamera-20-12); Nähe 2 m nicht am Bild gemessen |
| Persönl. / Puste | 🟡 | Persönlichkeit wirkt im Kontakt (Stand 17.11.), Rolle am Namen (#2661); Erschöpfungs-Effekt im Spurt nicht belegt |
| Verletzung / Schiri | ⬜ | Kein Schiri, kein Fehlstart/Bein stellen/Hürde umtreten im Code (spurt-varianten-15-12 offen) |
| Kamera / Regie | 🟡 | Stationsduell-Kamera 62-09, Sturz-Akteur im Bild (#2661); keine Regie-Kamera (Kern 61-10) angeschlossen |
| HUD | 🟡 | Generisches ArenaHudErlebnis, Rolle am Namen, Endtabelle mit Legende (Sichtung 20.12.); Hover nicht gesichtet |
| Icons | 🟡 | Disziplin-Icon im Arena-HUD, Klassen-Icons in Vorraum/Spielende; neue Rassen-/Klassen-SVG (#2881) im Spiel-HUD nicht belegt |
| Kommentar | ✅ | Seit #2673 in KOM_DISZIPLINEN; Probe: Hürden 13 Sätze in 231 s, Hatz/HYROX nur Ansage und Ende (kommentar-spurt-20-12) |
| Soundkulisse | 🟡 | 4 sfx-Aufrufe (startschuss, huerde, riss, ziel); Fallgitter/Fotofinish-Töne fehlen; nicht gehört |
| Sicht-Wächter | ⬜ | Kein Spurt-Eintrag in tests/arena-sicht-waechter*.test.ts |
| Abnahme-Skript | 🟡 | Probe-Skripte (probe-kommentar-spurt, probe-spurt-animation), abnahme/spurt-kamera-20-12; kein festes Abnahme-Skript |
| Eingriff im Spiel | ⬜ | Nur Konzept #2381; im Code nur Datenfeld zurufPlan (olyDataTypes.ts), kein Stempel eingriffeRegel, keine Trainerbank |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download), Ruckel-Aufzeichner #2657; Messung dieser Disziplin nach dem Fix fehlt |

## Staffel (Große Staffel) (70 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | compose OLY_STAFFEL_FORMAT=gross, STRECKE=gelaende; Sieger 336-369 s, letztes Team bis 408 s (Chris-Ausnahme 6 Min); App-Dauer ungemessen |
| 2–6 Slots | ✅ | 2-6 Läufer je Team (staffel-weniger-als-sechs-laeufer.test, staffel-unterbesetzt-doppellauf.test), Wechsel Reihum sichtbar |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel staffelFormat (gross) + staffelStrecke, Leiter 4,5-0,5, Bilanz nach Vierteln; Rückweg OLY_STAFFEL_FORMAT=alt |
| Balance | 🟡 | rho 0,947, Pp 14/17,3 nur Vierergruppe alt (07.12.); Große Staffel ungemessen (nur nach Chris' Ja) |
| Seed-Layout | ✅ | Gebiet je Spiel aus Saat (#2528, staffel-gross-gebiet.test); Gelände-Profil je Rennen aus Rennsaat (#2643, staffel-strecke-stempel.test) |
| Iso-Bühne | ✅ | Iso-Oval 84-03 im Server-Standard gross; disziplin-bau/staffel (battle-mode); Testansicht zeigt weiter flache Vierergruppe |
| Strecke / Feld | ✅ | Gelände-Rundkurs mit Steigung, Engstellen, Belag (#2643), Wechselgasse, Schachbrett; disziplin-bau/staffel/strecke-20-12 |
| Umgebung | ✅ | Gebiet aus Zeitfahr-Baukasten mit Höhen, Zuschauer, Requisiten, Minikarte; disziplin-bau/staffel/gebiete, einschalten-20-12 |
| Figuren 8 R. | ✅ | Echte Figuren, Blick-Prüfung des Sicht-Wächters staffel-gross grün (ERWARTET_ROT nur kamera) |
| Posen | 🟡 | Stab sichtbar, Stab fällt, Taumeln/Sturz im Gelände; Greif-Pose bei Übergabe fehlt (braucht Chris-Freigabe) |
| Aktion sichtbar | ✅ | Regie hält auf Stabübergabe (#2672), Berührung bei 0,55 m; abnahme/staffel-uebergabe-20-12; Ellbogen nur bei Nähe 1,4 m |
| Persönl. / Puste | 🟡 | Kontakt-Profil aus Persönlichkeit, Puste-Zehrung in Rechnung (84-02); Erschöpfung und Persönlichkeit im Bild nicht belegt |
| Verletzung / Schiri | 🟡 | Ellbogen, Verhaken, Foul, Abdrängen in Rechnung und Bild; kein Schiri, keine Strafen, keine Verletzung |
| Kamera / Regie | 🟡 | Regie 84-05 (Gefilmter 100 % im Bild, staffel-gross-regie.test), Übergabe-Halt; bekannter Rotbefund Saat 12 (ERWARTET_ROT kamera) |
| HUD | 🟡 | Rangturm 16/20, +1 Runde, halbe Punkte, Legende Endtabelle (#2662); echte App-Seite mit HUD nach Einschalten nicht gesichtet |
| Icons | 🟡 | Disziplin-Icon im Arena-HUD, Klassen-Icons in Vorraum/Spielende; neue Rassen-/Klassen-SVG (#2881) im Spiel-HUD nicht belegt |
| Kommentar | ✅ | staffel in KOM_DISZIPLINEN (nur Große Staffel, kommentarStaffelBeobachten), staffel-gross-anschluss-b1.test; nicht gehört |
| Soundkulisse | 🟡 | Katalog staffel + Publikum; sfx-Aufrufe nur im Vierer-Motor 64-03, Große Staffel 84-* ruft keine Effekte |
| Sicht-Wächter | 🟡 | arena-sicht-waechter-staffel.test (3 Saaten: Nähe, Blick, Kamera, Weg); ERWARTET_ROT staffel-gross/liga/kamera offen |
| Abnahme-Skript | ✅ | aufnahme-staffel-gross-arena/-uebergabe/-strecke.mjs; Pakete disziplin-bau/staffel, abnahme/staffel-uebergabe-20-12, staffel-takeshi-20-12 |
| Eingriff im Spiel | ⬜ | Nur Konzept #2381; im Code nur Datenfeld zurufPlan (olyDataTypes.ts), kein Stempel eingriffeRegel, keine Trainerbank |
| Flüssig / Start | 🟡 | Bildrate Cloud-Chromium 31-33 fps (staffel-gross-bau-18-12), kein Ruckel-Messwert im echten Spiel |

## Takeshi's Castle (43 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Standard spielt weiter Bahn-Kurs weit (3:48 k=6, Sichtung 3:57); OLY_TAKESHI_POOL=pool steht an, Rechenkern an kein Rennen angeschlossen |
| 2–6 Slots | 🟡 | Bahn-Kurs: alle laufen, je-seite=6 gemessen; Wellen, Helfer-Rollen des Pools nicht im Spiel (takeshi-iso-bau Scheibe 6 offen) |
| Wertung | 🟡 | In ARENA_RESOLVED, aber Stempel takeshiPool=pool wirkt nicht: tkPoolRennen nirgends im Chassis gerufen; Wertung bleibt alt |
| Balance | ✅ | rho 0,919, Pp 8,5/8,3 für Kurs weit (07.12.); Pool und Kurs lang ungemessen, gespielt wird weit |
| Seed-Layout | 🟡 | 3 benannte Kurse per Saat (Nordhof, Sumpfpfad, Die Mauern: Fallenfolge); Karte und Kurs weit je Saison fest |
| Iso-Bühne | 🟡 | Iso-Welt 61-15..61-20 nur über Vorschau-Sonde tkIsoVorschau; Standardpfad schräge Karte/Seitenansicht |
| Strecke / Feld | 🟡 | Standard: gemalte Karte, Fallen, Zielband mit Zeiten (#2662); Iso-Strecke mit Start/Ziel-Tor nur Vorschau |
| Umgebung | 🟡 | Gemalte Midoriyama-Kulisse (kulissen-rework-takeshi-08-11); Iso-Welt mit Zuschauerrand/Burg nur Vorschau |
| Figuren 8 R. | 🟡 | Echte Figuren, 8 Richtungen in Iso-Vorschau; im Standard Bahn-Chassis, Laufrichtung nicht gesondert belegt |
| Posen | 🟡 | Gehen, Sturz, Treffer vorhanden (Bestand); Requisiten-Zustandsbilder (Fegearm, Kanone) nur Vorschau |
| Aktion sichtbar | 🟡 | Fallen, Rempeln, Zielband mit Zeiten (#2662; abnahme/staffel-takeshi-20-12); Vorschau-Aktionen bucht nichts |
| Persönl. / Puste | 🟡 | Etiketten Vorsichtig/Beherzt/Kopf voran sichtbar (Sichtung 20.12.); Beziehungen und Erschöpfung fehlen |
| Verletzung / Schiri | ⬜ | Kein Schiri, keine Strafen, keine Verletzung in Takeshi (Vision 4.6 'nicht gebaut') |
| Kamera / Regie | 🟡 | Bahn-Kamera folgt Spitze; Regie-Kamera 61-15 nur in Vorschau, hält dort auf Ereignisse |
| HUD | 🟡 | Zielband mit Zeiten, Wechselzone/Bahnzahlen (#2662), Endtabelle mit Legende; Vier-Teams-Tafel, Hindernis-Tafel, Helfer fehlen |
| Icons | 🟡 | Disziplin-Icon im Arena-HUD, Klassen-Icons in Vorraum/Spielende; neue Rassen-/Klassen-SVG (#2881) im Spiel-HUD nicht belegt |
| Kommentar | ⬜ | takeshis-castle nicht in KOM_DISZIPLINEN (70-02 Zeile 27) |
| Soundkulisse | 🟡 | 4 sfx-Aufrufe (platsch, falle, sturz, tor), probe-takeshi-ton.mjs; keine Stimme/Musik, nicht gehört |
| Sicht-Wächter | ⬜ | Kein Takeshi-Eintrag in tests/arena-sicht-waechter*.test.ts (takeshi-iso-rechnung.test prüft nur Nähe der Rechnung) |
| Abnahme-Skript | 🟡 | aufnahme-takeshi-iso.mjs, Pakete disziplin-bau/takeshi s1-s5; kein festes Abnahme-Skript für den Standardpfad |
| Eingriff im Spiel | ⬜ | Nur Konzept #2381; im Code nur Datenfeld zurufPlan (olyDataTypes.ts), kein Stempel eingriffeRegel, keine Trainerbank |
| Flüssig / Start | 🟡 | miss-takeshi-frametimes.mjs, takeshi-performance-diagnose-13-10; Messwert nach #2593 fehlt |

## Climbing (Canyon, lange Route) (48 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Canyon + lange Route (Canyon, Eisfall, Halle) Standard; 236 s k=6, k=3/5 304/316 s (climbing-lange-route-30-11); Seil-Regel fehlt |
| 2–6 Slots | ✅ | Seilschaften 2-6, k=2..6 gemessen; Rollen unter Namen sichtbar (Sichtung 20.12.) |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel climbingRoute (lang), CLIMBING_FORMAT leer = Canyon; bahn-climbing-gezeigt-gleich-gebucht.test |
| Balance | ✅ | rho 0,868, Pp 17,3/14,4 (07.12., disziplin-abnahme.json), Star Rang 1 72,5 %, Paartreue 99,8 % |
| Seed-Layout | ⬜ | Route fest Canyon, Eisfall, Halle; keine aus Saat gezogene Karte belegt |
| Iso-Bühne | ⬜ | Flache Wand-Frontansicht, 65-01/61-07 ohne Iso-Projektion (Code-Grep) |
| Strecke / Feld | ✅ | Gemalte Wand mit Griffen, Band, Engstelle, Seil, Glocke je Gebiet; climbing-canyon-bau-18-11, screenshot-climbing-lange-route.mjs |
| Umgebung | 🟡 | Canyon, Eisfall, Halle gemalt, Höhe sichtbar (Sichtung 20.12.); Zuschauer/animierte Requisiten (Seil spannbar) fehlen |
| Figuren 8 R. | 🟡 | Echte Pixelfiguren mit Namen (Sichtung 20.12.); Laufrichtung an der Wand nicht eindeutig |
| Posen | 🟡 | Zustand rutsch/sturz mit Pause (65-01 Z.156), Balance-Ring; echte Kletteranimationen (Chris-Wunsch) fehlen |
| Aktion sichtbar | 🟡 | Ereignistext 'hängt im Seil/Sturz ins Seil'; Test gezeigt=gebucht; Pose-Zuordnung im Bild nicht sicher (Sichtung 20.12.) |
| Persönl. / Puste | 🟡 | Rollen unter den Namen (Tank, Rogue, Sprinter); Persönlichkeit und Erschöpfung nicht als Bild belegt |
| Verletzung / Schiri | ⬜ | Kein Wandrichter, kein Seil kappen/Finger treten (Konzept offen, grep 'wandrichter' leer) |
| Kamera / Regie | 🟡 | Regie-Kamera folgt Wandfuß und Seil (Sichtung 20.12.); Kamera-Halt auf Griff/Wandrichter nicht gesichtet |
| HUD | 🟡 | Bedienleiste, hud-system-climbing.test, Zeiten und Legende der Wege im Endstand (Sichtung 20.12.); Hover nicht gesichtet |
| Icons | 🟡 | Disziplin-Icon im Arena-HUD, Klassen-Icons in Vorraum/Spielende; neue Rassen-/Klassen-SVG (#2881) im Spiel-HUD nicht belegt |
| Kommentar | ⬜ | climbing nicht in KOM_DISZIPLINEN (70-02 Zeile 27) |
| Soundkulisse | 🟡 | 6 sfx-Aufrufe (griff, zug, fehlgriff, topout...); keine Ambiente/Musik/Stimme (Sichtung 20.12.), nicht gehört |
| Sicht-Wächter | ⬜ | Kein Climbing-Eintrag in tests/arena-sicht-waechter*.test.ts |
| Abnahme-Skript | 🟡 | screenshot-climbing-*.mjs, pruefe-climbing-route-app.mjs, Doku climbing-lange-route-30-11; kein Paket seit Dezember |
| Eingriff im Spiel | ⬜ | Nur Konzept #2381; im Code nur Datenfeld zurufPlan (olyDataTypes.ts), kein Stempel eingriffeRegel, keine Trainerbank |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download), Ruckel-Aufzeichner #2657; Messung dieser Disziplin nach dem Fix fehlt |

## TDM (Team-Deathmatch) (68 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Respawn 4:00 Standard (OLY_TDM_FORMAT neu), tests/tdm-format-respawn.test.ts; Endbild '4:00 gespielt' (abnahme/benchmark-runde-2) |
| 2–6 Slots | ✅ | k=2..6 gemessen; Rollen-Staffel Nah/Fern/Heiler tdmRollen Standard seit 21.12. (#2846), tests/tdm-rollen-t2.test.ts |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel tdmFormat, kampfLeicht, tdmRollen im Server-Standard 'neu' mit Rückweg alt |
| Balance | 🟡 | rho 0,94, Pp 10,2/11,1 (k=6), k=2 20,9/19,6 vom 13.12.; vor K2/K3, leichtem Kampf, tdmRollen: Neumessung nötig |
| Seed-Layout | 🟡 | Kulisse Basis/Lava/Frost je Begegnung gezogen; Hindernisse fest ('nur ein Layout je Arena'); Format nicht gezogen |
| Iso-Bühne | ✅ | Raute 61-00 + gemalte Bühne 61-10 im Standard (arenaKern neu), Zoom 1-3x; abnahme/tdm-21-12 |
| Strecke / Feld | ✅ | Gemalte Arena 61-10 mit Toren, Säulen, Fackeln, Pappwand, Stachelplatte; abnahme/tdm-21-12, benchmark-runde-2 |
| Umgebung | ✅ | Zuschauer, Blut, Eis-Zäune, Knochen, Säulen sichtbar (abnahme/tdm-21-12/video-an-f08-3min34.jpg); Lava/Frost-Varianten |
| Figuren 8 R. | 🟡 | Echte Sprites nur S/O/W/N, keine Diagonalen (61-00 Z.25); Platzhalter bis 45 s (18.12.), danach nicht neu gemessen |
| Posen | 🟡 | Treffer, Blut, Taumeln mit Sternen/Schild, Rückkehr da; Schlag auf Wand und Heil-Pose ohne eigene Animation |
| Aktion sichtbar | 🟡 | Zielstriche nur für gezeigte Aktion (#2721), Halt auf Akteur+Ziel (#2741), abnahme/tdm-knaeuel-21-12; Endknäuel offen |
| Persönl. / Puste | 🟡 | Plaketten Persönlichkeit/Status (#2784, #2741), Beziehungen B4 (tests/tdm-beziehung-b4), Puste-Balken; keine Schweiß/Atemwolken |
| Verletzung / Schiri | 🟡 | Schiri 82-05 an (OLY_SCHIRI), Zeitstrafe/Platzverweis, tests/tdm-schiri-p10; Verletzungsfolge nicht belegt, keine Messung |
| Kamera / Regie | ✅ | Regie 82-04 + Halt 1,5 s auf Akteur und Ziel (#2741), tests/tdm-kamera-halt-t5, abnahme/tdm-t5-t7-20-12 (Kontaktbogen) |
| HUD | 🟡 | Hover-Karten (#2775, tests/arena-hud-kampf-hover), Legende (#2758), Rangband; 'Stand als Ergebnis'-Rest (M12), 2560 nicht neu gesichtet |
| Icons | 🟡 | Rollen-Symbole/Legende (KampfRolleSymbol), Status-Plaketten; Rassen-/Klassen-SVG (#2881) nicht in der Arena eingebunden |
| Kommentar | ✅ | tdm in KOM_DISZIPLINEN (70-02), 28 tdm_-Meldungen (#2378), scripts/aufnahme-tdm-kommentar.mjs; Respawn-Zeilen fehlen |
| Soundkulisse | 🟡 | TON_KATALOG tdm (Treffer/Ausschaltung/Publikum) via sfx(disc,...) in 52-01; nicht gehört, keine Musik (Sichtung 20.12.) |
| Sicht-Wächter | 🟡 | Teilwächter tests/tdm-taumeln-sicht, tdm-verhalten-k2, tdm-kamera-halt-t5; nicht in arena-sicht-waechter-*.test.ts |
| Abnahme-Skript | ✅ | 24 Skripte scripts/aufnahme-tdm-*.mjs, Pakete abnahme/tdm-21-12, tdm-knaeuel-21-12, tdm-rollen-20-12, tdm-t5-t7-20-12 |
| Eingriff im Spiel | ⬜ | Kein eingriffeRegel/Trainerbank im Code (grep 21.12.); zurufPlan nur Datenfeld, wird nicht gelesen; Konzept #2381 |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download) und #2525 gemergt; Start/fps für TDM nicht neu gemessen; Chris 20.12.: Ruckeln, Ursache unbekannt |

## Mini-DM (41 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | 4-Team-FFA, Rollenrunden + Finale, 234 s bei k=6 (dauer-minidm-01-12.md, tests/dauer-minidm-01-12); gewählte Grube nicht gebaut |
| 2–6 Slots | 🟡 | Ein Kämpfer je Team und Runde (Rollenrunden), nicht 2-6 gleichzeitig; Rolle je Runde sichtbar (Sichtung 20.12.) |
| Wertung | ✅ | Pod-Pfad (nicht in Arena-Menge): MINI_DM_FFA_VORLAUF_AKTIV an, Rückweg OLY_MINI_DM_FFA_VORLAUF=aus; tests/mini-dm-pod-resolve |
| Balance | ✅ | mini-dm-ffa: rho je Runde 0,81-0,84, Pp 7-8, Star Rang 1 81 %, 'BESTANDEN (Chris 06.12.)' (disziplin-abnahme.json) |
| Seed-Layout | 🟡 | Kulisse Grube/Sägewerk/Strom-Käfig je Begegnung aus Saat gezogen (50-01/61-01); Layout und Format fest |
| Iso-Bühne | ⬜ | Flache Draufsicht (80-01); Raute 61-00 gilt nur für TDM (Kopfkommentar 61-00) |
| Strecke / Feld | 🟡 | Kulissenbild je Variante; Sichtung 20.12.: Boden wirkt wie flaches Gitter; keine Grube mit Fallen/Krone (nicht gebaut) |
| Umgebung | 🟡 | Illustrierte Kulissen; keine Zuschauer, Höhen, Requisiten; Stachelfeld, Säge, Hammersäule, Sprengfass nicht gebaut |
| Figuren 8 R. | 🟡 | Echte Pixel-Figuren im Kampf (Sichtung 20.12.), Teamnamen 'Beispiel', leere Porträts; keine Diagonalen |
| Posen | 🟡 | Angriff, Treffer, K.o. mit Funken vorhanden; 'Besiegte liegen bleiben' nicht gebaut |
| Aktion sichtbar | 🟡 | Treffer bei Nähe sichtbar ('-31', 'K.O.'), aber Figuren als Knäuel am Mittelkreis (live-runde1-kampf-27s.jpg); kein Wächter |
| Persönl. / Puste | 🟡 | Zielwahl nach Persönlichkeit (28.11., tests/kampf-tdm-minidm-28-11); Beziehungen nicht angeschlossen, keine Puste-Effekte |
| Verletzung / Schiri | ⬜ | Kein Schiri/keine Strafen (Schiri nur Zeitfahren, TDM, Showcase); Falle und Dreck nicht gebaut |
| Kamera / Regie | ⬜ | Starre Gesamtansicht in zwei Phasen (Sichtung 20.12.); Kern-Regie 61-10 nur TDM/Staffel/Showcase/Zeitfahren |
| HUD | 🟡 | Titelkarte, Rundenbanner, Rang je Team (Sichtung 20.12.); keine Hover-Karten, keine Zeiten/Abstände, Paarungen nur per Tab |
| Icons | ⬜ | Rassen-/Klassen-SVG (#2881, public/race-icons) und Leiden-Icons (#2878) nicht in der Arena eingebunden (grep app/lib) |
| Kommentar | ⬜ | mini-dm nicht in KOM_DISZIPLINEN (time-trial, tdm, staffel, spurt) |
| Soundkulisse | 🟡 | TON_KATALOG mini-dm (Treffer, Ausschaltung, Kulissen-Rauschen); Kontakt-Sounds in Sichtung 20.12. aufgerufen, nicht gehört |
| Sicht-Wächter | ⬜ | tests/arena-sicht-waechter-*.test.ts führt nur Zeitfahren und Staffel |
| Abnahme-Skript | 🟡 | scripts/miss-mini-dm-ffa-abnahme.mjs, dauer-minidm-app-aufnahmen.mjs, abnahme/vision-sichtung-20-12/mini-dm; kein festes Paket |
| Eingriff im Spiel | ⬜ | Kein eingriffeRegel/Trainerbank im Code (grep 21.12.); zurufPlan nur Datenfeld, wird nicht gelesen; Konzept #2381 |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download) und #2525 gemergt; Testansicht startet ohne Zusatzklick (#2658); Leertaste deckt Runde auf; keine Messung |

## Battlefield (43 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | domination5frei Standard, 218 s bei k=6 (spieldauer-alle-formate-30-11.md Z.85), tests/battlefield-domination5frei; k=2-5 knapp unter 3 Min |
| 2–6 Slots | ✅ | Rollen je Kadergröße (tests/battlefield-rollen-je-kadergroesse), k=2..6 gemessen, Rollenlabel im Bild (Sichtung 20.12.) |
| Wertung | ✅ | Pod-Pfad (nicht in Arena-Menge): BATTLEFIELD_POD_VORLAUF_AKTIV, Format-Stempel domination5frei, Rückweg OLY_BATTLEFIELD_FORMAT=alt |
| Balance | ✅ | rho 0,882, Pp 9,9/11,8 (28.11., gespieltes Format); Star Rang 1 nur 7,5 %, Paartreue 69 % (07.12.) unter Schwellen |
| Seed-Layout | 🟡 | Kulisse Eroberung/Wüstenruine je Begegnung; Format fest domination5frei, keine Ziehung (orte3/domination5 nur Rückweg) |
| Iso-Bühne | ⬜ | Flache Draufsicht (81-01); Raute 61-00 nur TDM; Mockup battlefield-varianten-15-12 zählt nicht |
| Strecke / Feld | ✅ | Fünf Punkte mit Flaggen, Zonenringen, gemalten Wegen (abnahme/vision-sichtung-20-12/battlefield/spiel-25s-1-22.jpg); Wagen/Gleis offen |
| Umgebung | 🟡 | Gras, Wege, Ruinen; keine Zuschauer, keine Höhen; Pechfass/Hindernisse nicht verdrahtet (bildName null) |
| Figuren 8 R. | 🟡 | Teils nackte Platzhalterfiguren (Bild 1:22), Namen und HP-Balken; Laufrichtung nicht eindeutig, keine Diagonalen |
| Posen | 🟡 | Nahschlag-Mechanik 52-01 wie TDM; Posen im Standbild nicht beurteilbar, Aktionen als Zahlen/Einblendungen |
| Aktion sichtbar | 🟡 | Treffer als Zahlen sichtbar; Besitz ohne Besatzung nur über Ortsschrift lesbar; Orts-Labels überdecken Figuren |
| Persönl. / Puste | ⬜ | Persönlichkeit/Beziehungen nicht angeschlossen (Stempel OLY_SPIELER_BEZIEHUNGEN nur TDM/Zeitfahren); keine Puste-Effekte |
| Verletzung / Schiri | ⬜ | Kein Schiri/keine Strafen/Verletzungsfolge im Pod-Pfad; Verrat nicht gebaut |
| Kamera / Regie | ⬜ | Gesamtfeld in drei Phasen unverändert (Sichtung 20.12.), folgt weder Führung noch Kampfstelle |
| HUD | 🟡 | Kopfleiste je Team Platz/Punkte/Balken (Sichtung 20.12.); Endtabelle erklärt Punkte nicht; Hover nicht geprüft |
| Icons | ⬜ | Rassen-/Klassen-SVG (#2881, public/race-icons) und Leiden-Icons (#2878) nicht in der Arena eingebunden (grep app/lib) |
| Kommentar | ⬜ | battlefield nicht in KOM_DISZIPLINEN (time-trial, tdm, staffel, spurt) |
| Soundkulisse | 🟡 | TON_KATALOG battlefield da; Sichtung 20.12.: nur UI-Klicks/Publikumsdatei, kein Kontakt-Ton; nicht gehört |
| Sicht-Wächter | ⬜ | tests/arena-sicht-waechter-*.test.ts führt nur Zeitfahren und Staffel |
| Abnahme-Skript | 🟡 | scripts/miss-battlefield-pod-ffa-abnahme.mjs, abnahme/vision-sichtung-20-12/battlefield; kein festes Aufnahmeskript/Paket |
| Eingriff im Spiel | ⬜ | Kein eingriffeRegel/Trainerbank im Code (grep 21.12.); zurufPlan nur Datenfeld, wird nicht gelesen; Konzept #2381 |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download) und #2525 gemergt; Bedienung (Pause, Tempo, Tab) gemessen 29.11.; Start/fps nicht gemessen |

## Breaking (Folter) (52 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Tag-Team-1v1 Standard (OLY_BREAKING_FORMAT leer), 250 s bei k=6 (dauer-breaking-ispy-01-12.md), tests/breaking-tagteam-regel |
| 2–6 Slots | ✅ | Tag-Team 6 gegen 6, jeder kommt dran, Wartekarten im Bild (Sichtung 20.12.), Waffenfolge je Spieler (tests/breaking-waffen-aufstellung) |
| Wertung | ✅ | In ARENA_RESOLVED; Format-Stempel breaking (tagteam/gauntlet) mit Rückweg OLY_BREAKING_FORMAT=alt; tests/breaking-format |
| Balance | 🟡 | rho 0,905, Pp 10,6/13,4 (07.12.); Spannweite 0,298, k=2 vor Umbau 0,721; Gauntlet und Stand nach 15.12. nicht neu gemessen |
| Seed-Layout | ✅ | Format Tag-Team/Gauntlet je Spiel gezogen (format-varianten.ts, OLY_FORMAT_VARIANTEN leer), Kulisse Keller; tests/breaking-format |
| Iso-Bühne | ⬜ | Alte flache Bühne 44-03 (Cypher/Kerker); Raute 61-00 nur TDM; Mockup breaking-varianten-15-12 zählt nicht |
| Strecke / Feld | ✅ | Kerker mit Mauern, Fackeln, Ketten, Werkzeugtisch, Folterbank (abnahme/vision-sichtung-20-12/breaking, Bild mitte-2-11) |
| Umgebung | ✅ | Galerie mit Publikum (Silhouetten), Fackeln, Blutspuren, Käfig mit Skelett sichtbar; Requisiten noch statisch |
| Figuren 8 R. | 🟡 | Echte Pixel-Figuren (Gronkslime, Henker), klein; Laufrichtung im Standbild nicht beurteilbar, keine Diagonalen |
| Posen | 🟡 | Hieb/Peinigen mit Schadenszahl; Pose Liegen/Sitzen am Opfer fehlt (PixelLab-Freigabe offen); Werkzeug wirkt nicht im Bild |
| Aktion sichtbar | 🟡 | Hieb -16 mit Verlauf und 'Gerät trifft Kanal'; Kontakt nur bei Nähe nicht messbar; kein Wächter |
| Persönl. / Puste | 🟡 | On-Fire/Wie-erwartet-Plaketten, Willensbalken als Erschöpfung (durchgehend); Persönlichkeit/Beziehungen nicht ablesbar, keine Schweiß/Atem |
| Verletzung / Schiri | ⬜ | Kein Schiri; Verwarnung bei Eingriff vom Rand (Die Reihe) und Werkzeug-gegen-Rüstung (B11) nicht gebaut |
| Kamera / Regie | 🟡 | Feste Totale hält beide Kämpfer im Bild (Sichtung 20.12.); keine Regie-Kamera |
| HUD | 🟡 | Team-Score, Balken, Phase, Verlauf, Impact-Karten (Sichtung 20.12.); Hover nicht geprüft; Waffenanzeige in Arena nicht gesichtet |
| Icons | 🟡 | Werkzeug-Icon (Rute), ON-FIRE/STARK-Plaketten im HUD; Rassen-/Klassen-SVG (#2881) nicht eingebunden |
| Kommentar | ⬜ | breaking nicht in KOM_DISZIPLINEN (time-trial, tdm, staffel, spurt); breaking.tsx nur Kommentar-Text |
| Soundkulisse | 🟡 | 9 x sfx("breaking",...) in arena-engine, TON_KATALOG-Eintrag; nicht gehört, keine Musik/Ambiente (Sichtung 20.12.) |
| Sicht-Wächter | ⬜ | tests/arena-sicht-waechter-*.test.ts führt nur Zeitfahren und Staffel |
| Abnahme-Skript | 🟡 | scripts/kulissen-ispy-breaking-app-aufnahmen-07-12.mjs, dauer-Messung, abnahme/vision-sichtung-20-12/breaking; kein festes Paket |
| Eingriff im Spiel | ⬜ | Waffenfolge je Gang (lib/lineups/breaking-waffen.ts) ist Planung vor dem Spiel; Eingriff vom Rand/Zuruf nicht gebaut |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download) und #2525 gemergt; Start/fps für Breaking nicht gemessen; Bedienung ok (29.11.) |

## Gewichtheben (55 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Hantel-Duell Standard, 292 s (lange-disziplinen-kuerzen-30-11.md Z.27), rho 0,839; Seil (Tauziehen) nicht im Spiel |
| 2–6 Slots | ✅ | 6 Duelle Slot gegen Slot, jeder Slot ein Duell (Sichtung 20.12.); Schicht 6 gegen 6 in 41-04; Hantel zählt Solo |
| Wertung | ✅ | In ARENA_RESOLVED (erster Eintrag); Format-Stempel gewichthebenFormat (hantel/schicht), tests/gewichtheben-schicht-29-11 |
| Balance | ✅ | Hantel rho 0,839, Pp 7,9/5,2 (07.12., Star 76,7 %, Paartreue 97,7 %); Schicht rho 0,81-0,91, Pp 8,9/9,5 (29.11., Bau-Doku) |
| Seed-Layout | ✅ | Format Hantel/Schicht je Spiel gezogen (format-varianten.ts, je 50 %, OLY_FORMAT_VARIANTEN leer); Kulisse Sandsack/Hafen/Oase |
| Iso-Bühne | ⬜ | Alte Bühne 40-04/41-02 (Seitenansicht); Raute 61-00 nur TDM |
| Strecke / Feld | ✅ | Matte mit Hantel, Plattenanzeige, Versuchsfeld (abnahme/vision-sichtung-20-12/gewichtheben/mitte-duell-5-totale-unveraendert.jpg) |
| Umgebung | ✅ | Hafenkulisse mit Schiff/Leuchtturm, Zuschauerreihe, Scheinwerfer, Konfetti (Sichtung 20.12.) |
| Figuren 8 R. | 🟡 | Echte Pixel-Figuren, Heben-Pose; Blick/Richtung nicht belegt, Figurenreihe links/rechts statisch |
| Posen | 🟡 | Stemmen/Stoßen und Trage-Pose (41-03) da; Ziehen/Stemmen für das Seil fehlen (PixelLab-Freigabe offen) |
| Aktion sichtbar | ✅ | Versuch, kg und gültig/ungültig im Bild; tests/gewichtheben-kg-folgt-dem-score, heben-kg-anzeige-06-12 |
| Persönl. / Puste | 🟡 | Plaketten ON FIRE/STARK/UNTER WERT, Impact; Persönlichkeitsverhalten und Puste-Effekte nicht belegt |
| Verletzung / Schiri | ⬜ | Dreck (Gewicht heimlich auflegen, Kreide sabotieren) Entscheidung offen, kein Schiri |
| Kamera / Regie | ⬜ | Feste Totale in drei Duellen, keine Nachführung (Sichtung 20.12.) |
| HUD | 🟡 | Duell-Leiste, Boxscore, Rang-Karten, Hover-Karte 'Stoßen'; Regelzeile Dauertext, Hover nicht geprüft; Kopfwert-Widerspruch möglich |
| Icons | 🟡 | Status-Plaketten im HUD; Rassen-/Klassen-SVG (#2881) nicht eingebunden; keine Disziplin-Icons belegt |
| Kommentar | ⬜ | gewichtheben nicht in KOM_DISZIPLINEN (time-trial, tdm, staffel, spurt) |
| Soundkulisse | 🟡 | 31 x sfx("gewichtheben",...) in arena-engine, TON_KATALOG; Jubel/Raunen aufgerufen, nicht gehört, keine Musik |
| Sicht-Wächter | ⬜ | tests/arena-sicht-waechter-*.test.ts führt nur Zeitfahren und Staffel |
| Abnahme-Skript | 🟡 | scripts/heben-kg-ticker-aufnahmen.mjs, abnahme/vision-sichtung-20-12/gewichtheben; Schicht-Aufnahmen von 06.10., kein festes Paket |
| Eingriff im Spiel | ⬜ | Kein eingriffeRegel/Trainerbank im Code (grep 21.12.); zurufPlan nur Datenfeld, wird nicht gelesen; Konzept #2381 |
| Flüssig / Start | 🟡 | Fix #2593 (kein Vorab-Download) und #2525 gemergt; Start/fps für Gewichtheben nicht gemessen; Bedienung ok (29.11.) |

## Basketball (48 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Spiel 244 s bei k=6, Dreier 217 s, Format gezogen (lange-disziplinen-kuerzen-30-11); nach Rebound-Regel #2602 nicht neu gemessen |
| 2–6 Slots | 🟡 | k=2..6 Dauer gemessen, Rollen über FELDSPIEL_ROLLEN (31-05); Slot-Aufgabe im Feldspiel nie gesichtet (Chip erst #2658) |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel basketballRegel und basketballRebound (#2602), Server an, Rückweg alt; tests/basketball-rebound-stempel |
| Balance | 🟡 | rho 0,762, Pp 16,3/19,9 (07.12.); Rebound-Regel #2602 (Standard an) drückt grobe rho auf ca. 0,725, Neumessung offen |
| Seed-Layout | ✅ | Format je Spiel gezogen Spiel/Dreier (format-varianten.ts, OLY_FORMAT_VARIANTEN leer, test format-varianten-29-11); Halle fest |
| Iso-Bühne | ⬜ | Flache Draufsicht, kein 61-00-Raute-Aufruf; seit 14.12. keine Iso-/Kamera-Arbeit in arena-engine/3x,4x gemergt (git log) |
| Strecke / Feld | 🟡 | Parkett, FIBA-Linien, Korbanlage, Shotclock gemalt (35-06); gesichtet nur Dreier-Shootout, Feldspiel nie (vision-sichtung-20-12) |
| Umgebung | 🟡 | Halle mit Tribüne, flach (35-03 Z.7-9, 35-06); keine Zuschauerfiguren, keine bewegten Requisiten (11-04 nicht verdrahtet) |
| Figuren 8 R. | 🟡 | Figurenbaukasten ohne Platzhalter im Code (10-01, 11-03, Wächter figuren-vollstaendig); 8 Richtungen im Spiel nicht gesichtet |
| Posen | 🟡 | Kanon-Posen walk/angriff/treffer/tod wiederverwendet; Wurf-, Block-, Dunk-Pose im Dreier-Lauf 20.12. nicht im Bild |
| Aktion sichtbar | 🟡 | Wurf, Steal, Freiwurf gerechnet und gezeigt (34-01, 35-05); Nähe-Prüfung (max. 2 m) nicht per Wächter belegt |
| Persönl. / Puste | 🟡 | Puste-Leiste unter den Füßen (35-05 Z.283), Schweißtropfen nur beim Drive (35-06 Z.13); keine Persönlichkeit/Groll im Bild |
| Verletzung / Schiri | 🟡 | Fouls, Freiwürfe, Teamfouls gerechnet (34-01, 30-05); Schiri mit Blickkegel (B1) nicht angeschlossen, Verletzung nicht belegt |
| Kamera / Regie | 🟡 | Feld-Kamera mit Zielwahl (35-05 Z.497-524); Regie-Kern 61-10 nicht verdrahtet (nur TDM, Showcase, Zeitfahren) |
| HUD | 🟡 | Motor-HUD plus Karten (35-01, ArenaHudErlebnis), Endstand; zuletzt 29.11. geprüft, Feldspiel nicht gesichtet, Hover ungeprüft |
| Icons | 🟡 | Klassen-Icons nur in Vorraum und Endstand (ArenaVorraum.tsx:790, ArenaSpielende.tsx:490, #2881), nicht im Spielbild |
| Kommentar | ⬜ | Nicht in KOM_DISZIPLINEN (70-02 Z.27: time-trial, tdm, staffel, spurt), kein Hallensprecher; seit 20.12. nichts gemergt |
| Soundkulisse | 🟡 | bkSfx-Aufrufe (34-01, 34-03), 6 Dateien in public/sound/basketball, Buzzer nur Basketball (#2660); nie gehört |
| Sicht-Wächter | ⬜ | Kein Sicht-Wächter: tests/arena-sicht-waechter-* decken nur Zeitfahren und Staffel; Motor schreibt keine SichtSpur |
| Abnahme-Skript | 🟡 | Sichtungspaket vision-sichtung-20-12/basketball (nur Dreier); alte screenshot-basketball-*.mjs; kein festes Abnahmeskript |
| Eingriff im Spiel | ⬜ | Nicht vorhanden (21.12.): kein eingriffeRegel/Trainerbank, zurufPlan nur Datenfeld (olyDataTypes.ts:5995), Konzept eingriffe-im-spiel-16-12 |
| Flüssig / Start | 🟡 | Start-Fix #2593, Bildraten-Fixes #2410, Ruckel-Aufzeichner #2657 gebaut; für diese Disziplin keine Messung (Headless 3-13 fps) |

## Football (45 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Spiel 284 s bei k=6 im Band, Goal-Line-Stand per Ziehung (spieldauer-alle-formate-30-11); Chris-Wahl A/B nicht gebaut |
| 2–6 Slots | 🟡 | SLOTS_FOOTBALL (31-01), Dauer für k=2..6 gemessen; Rollenentfall (zweiter Blocker, Ersatz-QB) nicht belegt |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel footballFormat (Goal-Line) mit Rückweg, WERTUNG_FOOTBALL (33-02); tests/football-goalline-30-11 |
| Balance | ✅ | rho 0,832, Pp 17,6/15,9, Star 60,8 %, Paartreue 97,5 % (disziplin-abnahme.json 07.12.); Goal-Line rho 0,84-0,87 |
| Seed-Layout | ✅ | Format je Spiel gezogen Spiel/Goal-Line (format-varianten.ts, OLY_FORMAT_VARIANTEN leer, test format-varianten-29-11); Feld fest |
| Iso-Bühne | ⬜ | Flache Draufsicht, kein 61-00-Raute-Aufruf; seit 14.12. keine Iso-/Kamera-Arbeit in arena-engine/3x,4x gemergt (git log) |
| Strecke / Feld | 🟡 | Yardlinien und Zahlen gemalt (33-02 footballFeldZeichnen, Sichtung 20.12.); Endzonen, Torpfosten, Graben fehlen |
| Umgebung | 🟡 | Strandkulisse mit Palmen und Schirmen (Sichtung football/mitte-viertel-3); keine Zuschauer, Höhen oder bewegte Requisiten |
| Figuren 8 R. | 🟡 | Spieler in Teamfarbe (00-03), Namensschilder; Laufrichtung nicht gesichtet; Ball aus Kenney-CC0 statt PixelLab (61-01 Z.218) |
| Posen | 🟡 | Kanon-Posen wiederverwendet; Block, Hechtsprung, Fangen, Jubel nicht gebaut (Konzept Stufe 2, nicht freigegeben) |
| Aktion sichtbar | 🟡 | Downs, Snap, Sack, Interception, PRD gerechnet (33-02); Tackle-Nähe nicht geprüft; TOUCHDOWN-Schriftzug überdeckt Namen |
| Persönl. / Puste | ⬜ | Keine Puste-Leiste im Football (35-05 Z.282), kein Schweiß/Atemwolken; Persönlichkeit im Verhalten nicht ablesbar (Sichtung) |
| Verletzung / Schiri | ⬜ | Flagge, Strafen, Verletzung nicht gebaut (keine Treffer flagge/penalty in 33-02); Schiri-Figur nur Kulisse |
| Kamera / Regie | 🟡 | Feld-Kamera mit Zielwahl (35-05), folgt dem Ball nicht auf größerem Feld; Regie-Kern nicht verdrahtet |
| HUD | 🟡 | Scorebug, Yardzahlen, Endtabelle (35-01, 33-02), ON-FIRE-Marke in Karten; Hover ungeprüft, 4-Minuten-Verlauf nur Mockup |
| Icons | 🟡 | Klassen-Icons nur in Vorraum und Endstand (ArenaVorraum.tsx:790, ArenaSpielende.tsx:490, #2881), nicht im Spielbild |
| Kommentar | ⬜ | Nicht in KOM_DISZIPLINEN (70-02 Z.27: time-trial, tdm, staffel, spurt), kein Hallensprecher; seit 20.12. nichts gemergt |
| Soundkulisse | 🟡 | TON_KATALOG.football mit Dateien (61-01 Z.580); Aufruf nur sfx(feldspielDisc,'pfiff') 34-03 Z.826, snap/tackle ohne Aufruf; nie gehört |
| Sicht-Wächter | ⬜ | Kein Sicht-Wächter: tests/arena-sicht-waechter-* decken nur Zeitfahren und Staffel; Motor schreibt keine SichtSpur |
| Abnahme-Skript | 🟡 | Sichtungspaket vision-sichtung-20-12/football, screenshot-football-goalline.mjs; kein festes Abnahmeskript |
| Eingriff im Spiel | ⬜ | Nicht vorhanden (21.12.): kein eingriffeRegel/Trainerbank, zurufPlan nur Datenfeld (olyDataTypes.ts:5995), Konzept eingriffe-im-spiel-16-12 |
| Flüssig / Start | 🟡 | Start-Fix #2593, Bildraten-Fixes #2410, Ruckel-Aufzeichner #2657 gebaut; für diese Disziplin keine Messung (Headless 3-13 fps) |

## Hockey (52 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Feldspiel 245 s bei k=6, Shootout 250 s (disziplin-abnahme.json, spieldauer-alle-formate); Torwart-raus-Endphase gesichtet 20.12. |
| 2–6 Slots | ✅ | Rollen Scorer/Playmaker/Defensive/Torwart als Marke am Spieler (31-07), k=2..6 gemessen; tests/hockey-rollen-*, hockey-torwart-slot |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel hockeyTorwart, hockeyRollen, hockeyModus mit Rückweg, WERTUNG_HOCKEY (34-02); tests/hockey-* |
| Balance | 🟡 | rho 0,809, Pp 15,8/23,3 (07.12.), aber nur Feldspieler 0,716 unter 0,75; Hockey weiter ABNAHME_OFFEN (pruefe-rangtreue-schranke.mjs) |
| Seed-Layout | ✅ | Format Feldspiel/Shootout nach Spielplan gezogen (hockey-modus.ts, format-varianten.ts, test format-varianten-29-11); Eisfläche fest |
| Iso-Bühne | ⬜ | Flache Draufsicht, kein 61-00-Raute-Aufruf; seit 14.12. keine Iso-/Kamera-Arbeit in arena-engine/3x,4x gemergt (git log) |
| Strecke / Feld | ✅ | Eisfläche mit Mittel-/Blaulinien, Anspielkreisen, Toren, Bande, Strafbank gemalt (35-02); Sichtung hockey/mitte-2drittel |
| Umgebung | 🟡 | Dunkle Tribüne am Rand, Publikums-Loop (35-02 Z.37); keine Zuschauerfiguren, keine bewegten Requisiten (B5 nicht verdrahtet) |
| Figuren 8 R. | 🟡 | Figurenbaukasten ohne Platzhalter im Code (10-01, 11-03, Wächter figuren-vollstaendig); 8 Richtungen im Spiel nicht gesichtet |
| Posen | 🟡 | Kanon-Posen plus Schussablauf (30-06 HOCKEY_SCHUSS); Torwart-Hechtsprung, Parade, Niederschlag nicht gebaut |
| Aktion sichtbar | 🟡 | Tor 'gezeigt = gebucht' (34-02), Bodycheck/Stockcheck mit Text im Bild (Sichtung); Nähe max. 1 Feldeinheit nicht per Wächter geprüft |
| Persönl. / Puste | 🟡 | Puste-Leiste unter den Füßen (35-05 Z.283, miss-hockey-puste); keine Schweißtropfen/Atemwolken, keine Persönlichkeit/Groll im Bild |
| Verletzung / Schiri | 🟡 | Strafen 2 min, Strafbank, Überzahl, Bodycheck gerechnet (31-04), Schiri-Figur im Bild; Schiri nur Anzeige, kein Faustkampf |
| Kamera / Regie | 🟡 | Feld-Kamera (35-05); bei Check bleibt die Totale (Sichtung hockey/mitte-2drittel); Regie-Kern nicht verdrahtet |
| HUD | 🟡 | Scorebug, Rollen-Marken, Shootout-HUD, WERTUNG_HOCKEY (35-01, 31-07, 32-01); Kopf 'Stand als Ergebnis 5:5' bei 0:0 widerspricht |
| Icons | 🟡 | Klassen-Icons nur in Vorraum und Endstand (ArenaVorraum.tsx:790, ArenaSpielende.tsx:490, #2881), nicht im Spielbild |
| Kommentar | ⬜ | Nicht in KOM_DISZIPLINEN (70-02 Z.27: time-trial, tdm, staffel, spurt), kein Hallensprecher; seit 20.12. nichts gemergt |
| Soundkulisse | 🟡 | sfx hockey tor/schuss/treffer/pfiff plus Publikums-Loop (34-02, 34-01, 31-02, 31-04); falscher Buzzer behoben (#2660); nie gehört |
| Sicht-Wächter | ⬜ | Kein Sicht-Wächter: tests/arena-sicht-waechter-* decken nur Zeitfahren und Staffel; Motor schreibt keine SichtSpur |
| Abnahme-Skript | 🟡 | Sichtungspaket vision-sichtung-20-12/hockey; screenshot-hockey-*.mjs, hockey-shootout-*; kein festes Abnahmeskript |
| Eingriff im Spiel | ⬜ | Nicht vorhanden (21.12.): kein eingriffeRegel/Trainerbank, zurufPlan nur Datenfeld (olyDataTypes.ts:5995), Konzept eingriffe-im-spiel-16-12 |
| Flüssig / Start | 🟡 | Start-Fix #2593, Bildraten-Fixes #2410, Ruckel-Aufzeichner #2657 gebaut; für diese Disziplin keine Messung (Headless 3-13 fps) |

## Tennis (48 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Duell mit Aufschlag, Druck, Tiebreak, 236 s bei k=6 (dauer-nach-kadergroesse-30-11); Sichtung 20.12.: 5 Duelle in 3:36, keine Hänger |
| 2–6 Slots | ✅ | Duelle Slot gegen Slot, k=2 90 s bis k=6 236 s gemessen, Slot-Bauchbinde (45-11); Sichtung 20.12. mit 5 Duellen plus Doppel |
| Wertung | ✅ | In ARENA_RESOLVED; WERTUNG_DUELL (46-04), tennisRubberPunkte aus Punktezeiten, Dauer-Regel neu2 mit Rückweg (OLY_DAUER_REGEL) |
| Balance | ✅ | rho 0,838 (sym), Pp 5,5/5,4, Star 63 %, Paartreue 97,9 % (disziplin-abnahme.json, tennis-rho-sym-07-12.md) |
| Seed-Layout | ⬜ | Kein Format-Eintrag für Tennis in format-varianten.ts; Belag/Kulisse nur Optik (44-07 Z.221: 'Belag bleibt reine Optik') |
| Iso-Bühne | ⬜ | Platz in Schrägperspektive aus 44-07, keine Iso-Raute, Welt nicht größer als Schirm; seit 14.12. keine Iso-/Kamera-Arbeit gemergt |
| Strecke / Feld | ✅ | Platz mit Linien, Netz, Hochstuhl gemalt (44-07 tennisPlatzGeometrie); gesichtet tennis/mitte-duell2-schlag-am-netz |
| Umgebung | ✅ | Tribüne mit Publikum, Banner 'Olympiade der Welten', Rasen (Sichtung tennis/mitte-duell2); Ballkinder fehlen |
| Figuren 8 R. | 🟡 | Figuren rund 40 px hoch, keine Platzhalter (Sichtung 20.12.); Laufrichtung nicht gesichtet |
| Posen | 🟡 | Schläger als Handrequisit (11-02), Angriff-Pose wiederverwendet; Schlag- und Standpose im Bild nicht trennbar (Sichtung) |
| Aktion sichtbar | 🟡 | Aufschlag, Ass, Netz, Schlagarten mit Flugbogen sichtbar (44-07); Schlagwahl nicht als Wahl sichtbar; Verlauf überlappt |
| Persönl. / Puste | ⬜ | Keine Puste-Leiste, keine Schweißtropfen/Atemwolken; Persönlichkeit im Verhalten nicht ablesbar (Sichtung 20.12.) |
| Verletzung / Schiri | ⬜ | Körperschuss, Schläger werfen, Verwarnung nicht gebaut; kein Schiri-Stuhl mit Blickkegel (nur Mockup) |
| Kamera / Regie | 🟡 | Nahansicht-Regie duellFokusWaehlen (45-10); kein Regie-Kern, folgt nicht Führung/Spannung |
| HUD | 🟡 | Spielstand, Tiebreak, Aufschlag, Verlaufskurve, WERTUNG_DUELL (44-10, 45-11, 46-04); Verlauf überlappt zeilenweise (Sichtung) |
| Icons | 🟡 | Klassen-Icons nur in Vorraum und Endstand (ArenaVorraum.tsx:790, ArenaSpielende.tsx:490, #2881), nicht im Spielbild |
| Kommentar | ⬜ | Nicht in KOM_DISZIPLINEN (70-02 Z.27: time-trial, tdm, staffel, spurt), kein Hallensprecher; seit 20.12. nichts gemergt |
| Soundkulisse | 🟡 | sfx tennis aufschlag/ass/netz (44-07 Z.94-95) im Katalog; kein Ambiente-Aufruf belegt; nie gehört |
| Sicht-Wächter | ⬜ | Kein Sicht-Wächter: tests/arena-sicht-waechter-* decken nur Zeitfahren und Staffel; Motor schreibt keine SichtSpur |
| Abnahme-Skript | 🟡 | Sichtungspaket vision-sichtung-20-12/tennis; alt verify-tennis-schach-sequenziell-reveal-13-10.mjs; kein festes Abnahmeskript |
| Eingriff im Spiel | ⬜ | Nicht vorhanden (21.12.): kein eingriffeRegel/Trainerbank, zurufPlan nur Datenfeld (olyDataTypes.ts:5995), Konzept eingriffe-im-spiel-16-12 |
| Flüssig / Start | 🟡 | Start-Fix #2593, Bildraten-Fixes #2410, Ruckel-Aufzeichner #2657 gebaut; für diese Disziplin keine Messung (Headless 3-13 fps) |

## Fechten (36 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Planke seit #2644 Server-Standard (Wortgefecht, Front); Dauer/Format der Planke nie gemessen, nur Sonde 8 Gefechte; Treppe 200 s |
| 2–6 Slots | 🟡 | Bahnen je Duell, k=2 70 s bis k=6 200 s gemessen (Treppe); Planke nur 6 gegen 6 gesondet; Bahn-Leiste im Bild (Sichtung) |
| Wertung | ✅ | In ARENA_RESOLVED; Stempel fechtenPlanke (#2332) Server neu, Rückweg alt; tests fechten-planke-motor/-stempel/-fundus |
| Balance | 🟡 | rho 0,871, Pp 11,4/10,7 (07.12.) gelten für die alte Treppe; Planke (Standard) ungemessen, Messung nur nach Chris' Ja |
| Seed-Layout | ⬜ | Neun Gänge/Bahnen und fünf Planken-Areale fest; kein Format-Eintrag in format-varianten.ts; Kulisse fest |
| Iso-Bühne | ⬜ | Bühne und Planke flach (44-06 Z.414-462, 44-11 ohne Zeichnung); #2644 war nur ein Schalter in compose, kein Bild-/Kamera-Umbau |
| Strecke / Feld | 🟡 | Planke nur als graues Rechteck in der Bühne (Sichtung fechten/mitte-3-periode); Abgrundkante, Trefferlampen, Ständer fehlen |
| Umgebung | 🟡 | Dunkle Stadion-Kulisse mit Scheinwerfern und Publikum (Sichtung 20.12., noch Treppe); Fackelpfosten, Tisch, Requisiten fehlen |
| Figuren 8 R. | 🟡 | Figurenbaukasten ohne Platzhalter im Code (10-01, 11-03, Wächter figuren-vollstaendig); 8 Richtungen im Spiel nicht gesichtet |
| Posen | 🟡 | Degen als Handrequisit (11-02), Angriff-Pose wiederverwendet; Parade/Riposte/Entwaffnen nur Wunsch (PixelLab-Freigabe nötig) |
| Aktion sichtbar | 🟡 | Klingenfunke, Treffer-Treppe 'gezeigt = gebucht' (44-06); Wortgang der Planke (108 je Gefecht) ohne Sprechblase unsichtbar |
| Persönl. / Puste | ⬜ | Wort wirkt nur in der Rechnung (44-11), nicht im Bild; keine Puste/Erschöpfung, keine Persönlichkeit sichtbar |
| Verletzung / Schiri | ⬜ | Schiri-Zettel, Gelb, Tritte/Sand/Stoßen (Scheibe 4) nicht gebaut; keine Schiri-Figur im Bild (Sichtung); Blut nur als Spruchtext |
| Kamera / Regie | 🟡 | Nahansicht-Regie duellFokusWaehlen (45-10); Planke nicht schräg im Bild, kein Regie-Kern, folgt nicht der Front |
| HUD | 🟡 | Treffer-Treppe, Perioden-HUD, Brett-Meldung mit Durchgängen (44-01 Z.316 fechtenPlankeBrettText); Gunst-Anzeige fehlt, Verlauf überlappt |
| Icons | 🟡 | Klassen-Icons nur in Vorraum und Endstand (ArenaVorraum.tsx:790, ArenaSpielende.tsx:490, #2881), nicht im Spielbild |
| Kommentar | ⬜ | Nicht in KOM_DISZIPLINEN (70-02 Z.27: time-trial, tdm, staffel, spurt), kein Hallensprecher; seit 20.12. nichts gemergt |
| Soundkulisse | 🟡 | sfx fechten klingen/treffer/halt (44-06 Z.118-123), Katalog mit Lampe, Publikum-Loop; keine Schiri-Stimme, nie gehört |
| Sicht-Wächter | ⬜ | Kein Sicht-Wächter: tests/arena-sicht-waechter-* decken nur Zeitfahren und Staffel; Motor schreibt keine SichtSpur |
| Abnahme-Skript | 🟡 | Sichtungspaket vision-sichtung-20-12/fechten (noch Treppe); alt verify-fechten-*.mjs; kein Abnahmeskript für die Planke |
| Eingriff im Spiel | ⬜ | Nicht vorhanden (21.12.): kein eingriffeRegel/Trainerbank, zurufPlan nur Datenfeld (olyDataTypes.ts:5995), Konzept eingriffe-im-spiel-16-12 |
| Flüssig / Start | 🟡 | Start-Fix #2593, Bildraten-Fixes #2410, Ruckel-Aufzeichner #2657 gebaut; für diese Disziplin keine Messung (Headless 3-13 fps) |

## Showcase (64 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | ✅ | Doppelbühne + Jury Server-Standard (OLY_SHOWCASE:-neu, OLY_JURY:-an, #2644); Prüfung 6 Runden 4:15, Sichtung 20.12. 4:00 |
| 2–6 Slots | ✅ | Act/Ensemble/Helfer/Saboteur k=2..6; Aufnahmen s2 k2+k6, tests/showcase-doppelbuehne-s2, pruefe-showcase-doppel-s2.mjs |
| Wertung | ✅ | Stempel showcaseRegel + juryRegel mit Rückweg, Standard neu/an; in ARENA_RESOLVED; tests/showcase-regel-stempel, showcase-jury-s4 |
| Balance | 🟡 | rho 0,872, Pp 9,9/10,1 (07.12.) gelten für alte Talentshow; Doppelbühne + Jury ungemessen (showcase-jury-bau-20-12, Offen) |
| Seed-Layout | 🟡 | Jury-Besetzung/Strenge aus Saat (46-09); Bühne und Format fest, Casting als zweites Format (S5) fehlt |
| Iso-Bühne | ✅ | Iso-Raute im Standard (46-07, arenaKern neu); Bild abnahme/vision-sichtung-20-12/showcase/start-auftakt-iso-raute.jpg |
| Strecke / Feld | ✅ | Bühne mit Rampen, Vorhang, Gunstbalken, Jurypult gemalt (gesichtet); Bilder für Winde und Nebelmaschine fehlen noch |
| Umgebung | ✅ | Publikum, Vorhang, Podest, Höhen sichtbar (Sichtung 20.12.); Publikum aus wiederholten Sprites |
| Figuren 8 R. | ✅ | Echte Figuren mit Ring und Schild (Act, Ensemble, Helfer), keine Platzhalter (Sichtung 20.12.) |
| Posen | 🟡 | Requisiten animiert (Sandsack, Felsbrocken, Seil kappen, Wurf); Posen Singen/Tanzen/Verbeugen nicht beauftragt (Stufe 2) |
| Aktion sichtbar | ✅ | Sabotage 0,55 m an der Winde, Wurf, Seil kappen sichtbar; tests/showcase-sabotage-s3, Aufnahmen disziplin-bau/showcase/s3 |
| Persönl. / Puste | 🟡 | Persönlichkeit steuert Schiri-Neigung/Sabotage (46-08); Sichtung 20.12.: im Bild kein Persönlichkeits-/Beziehungsbezug |
| Verletzung / Schiri | 🟡 | Schiri im Standard an (OLY_SCHIRI:-an) ahndet Sabotage (46-08); Aufnahme nur mit --schiri=an; keine Verletzung/Dreck-Folge |
| Kamera / Regie | 🟡 | Regie-Ereignisse in 46-07 (Sabotage Wichtigkeit 9, Führungswechsel); Kamera-Halt nicht gegen Bild geprüft |
| HUD | 🟡 | Rundenleiste, Gunstbalken, Jury-Tafeln mit Streichung (disziplin-bau/showcase/s4); Hover nur am Kopfband, keine Hover-Karten je Spieler |
| Icons | 🟡 | Disziplin-Icon im HUD, Rasse/Klasse in Vorraum und Endstand (ArenaSpielende); in der laufenden Bühne nicht eingebunden |
| Kommentar | ⬜ | Fehlt in KOM_DISZIPLINEN (70-02: time-trial, tdm, staffel, spurt); keine kommentarEreignis-Aufrufe |
| Soundkulisse | 🟡 | 13 sfx("showcase"…) in 46-01/46-09, TON_KATALOG.showcase, Publikum-Schleife; nicht gehört, Jury-Stimme/Tomate ohne eigene Datei |
| Sicht-Wächter | ⬜ | Nicht in tests/arena-sicht-waechter*.test.ts, lib/battle/sicht-waechter.ts, docs/regeln/sicht-waechter.md (grep 21.12.) |
| Abnahme-Skript | ✅ | Skripte aufnahme-showcase-doppel(-app)-s2, aufnahme-showcase-iso-s1, pruefe-showcase-doppel-s2; Pakete disziplin-bau/showcase/s1..s4 |
| Eingriff im Spiel | ⬜ | Kein Eingriff im Spiel: eingriffeRegel/Trainerbank nicht im Code (grep 21.12.); Konzept eingriffe-im-spiel-16-12 nur Doku |
| Flüssig / Start | 🟡 | Start-Fix #2593 (kein Vorab-Download, vorher 10,3 s); nach dem Fix für diese Disziplin weder Start noch fps gemessen |

## Eiskunstlauf (36 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Alte Kür läuft, 260 s bei k=6 (dauer-nach-kadergroesse-30-11); gewählte Formate Eis-Duell (A) und Paarlauf (B) nicht gebaut |
| 2–6 Slots | 🟡 | Spotlight je Paar, Paare bis k=6 (46-02); Rolle nur im Endstand sichtbar, Paarlauf-Rollen (Spotter) fehlen |
| Wertung | 🟡 | In ARENA_RESOLVED; Jury-Stempel (OLY_JURY:-an) wird vom Motor 44-02 nicht gelesen, Kür-Rechnung unverändert alt |
| Balance | ✅ | rho 0,890, Pp 10,7/12,4 (07.12., disziplin-abnahme.json) für die gespielte Kür; Star-Rang 59/50 %, schwach |
| Seed-Layout | ⬜ | Eisfläche und Kür-Aufbau fest; nur Sturz-Würfe per rr() (44-02), kein gezogenes Layout oder Format |
| Iso-Bühne | ⬜ | Flach (45-08); KERN_BUEHNEN in 61-00 kennt nur tdm, Iso für Eiskunstlauf nicht gemergt (Stand 21.12.) |
| Strecke / Feld | 🟡 | Eisfläche mit Bande und goldener Kante aus Canvas (45-08), gesichtet; Bande mit Tor, Jurytafeln, Ansage-Tafel fehlen |
| Umgebung | 🟡 | Tribüne mit Zuschauern, Bandenwerbung sichtbar (Sichtung 20.12.); nur Kiss-and-Cry als Requisit |
| Figuren 8 R. | 🟡 | Baukasten-Figuren, im Bild klein; keine Eiskunst-Posen, Blickrichtung nicht belegt |
| Posen | 🟡 | Sturz mit Wiederholungs-Fenster sichtbar; Sprung, Pirouette, Hebung nicht beauftragt (Stufe 2) |
| Aktion sichtbar | 🟡 | Sturz und Elemente (+Pkt) im Bild; Kufen-Attacke (A) nicht gebaut; Bild = Wertung ohne Wächter |
| Persönl. / Puste | ⬜ | Sichtung 20.12.: kein Persönlichkeits-/Beziehungsbezug; Puste-Kern (OLY_PUSTE leer) nicht angeschlossen |
| Verletzung / Schiri | ⬜ | Kein Foul, Schiri oder Verletzung; Kufen-Attacke mit Gelb und bestechliche Richter nur Konzept |
| Kamera / Regie | 🟡 | Spotlight auf dem Paar (44-02, 46-02); Folgen der Führung in Standbildern nicht erkennbar |
| HUD | 🟡 | Zwischenstand-Tafel, Endstand erklärt Wertung (Bild ende-089s-endstand); Hover, Duell-Balken, Jury-Tafeln mit Streichung fehlen |
| Icons | 🟡 | Disziplin-Icon im HUD, Rasse/Klasse in Vorraum und Endstand (ArenaSpielende); in der laufenden Bühne nicht eingebunden |
| Kommentar | ⬜ | Fehlt in KOM_DISZIPLINEN (70-02: time-trial, tdm, staffel, spurt); keine kommentarEreignis-Aufrufe |
| Soundkulisse | 🟡 | 5 sfx("eiskunstlauf"…) in 44-02, TON_KATALOG.eiskunstlauf, probe-eiskunstlauf-ton.mjs; nicht gehört, keine Musik |
| Sicht-Wächter | ⬜ | Nicht in tests/arena-sicht-waechter*.test.ts, lib/battle/sicht-waechter.ts, docs/regeln/sicht-waechter.md (grep 21.12.) |
| Abnahme-Skript | 🟡 | Nur Sichtung abnahme/vision-sichtung-20-12/eiskunstlauf (4 Bilder), altes verify-showcase-eiskunstlauf-…-13-10; kein festes Paket |
| Eingriff im Spiel | ⬜ | Kein Eingriff im Spiel: eingriffeRegel/Trainerbank nicht im Code (grep 21.12.); Konzept eingriffe-im-spiel-16-12 nur Doku |
| Flüssig / Start | 🟡 | Start-Fix #2593 (kein Vorab-Download, vorher 10,3 s); nach dem Fix für diese Disziplin weder Start noch fps gemessen |

## Speed-Schach (39 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Brettduell läuft, 222 s bei k=6 (30.11.); gewählte Lebendschach-Rollen und Brettduelle mit Wellen/Wartenden nicht gebaut |
| 2–6 Slots | 🟡 | Brett i = Spieler i (bis 6 Bretter) mit Fokus-Brett; Zieher/Wächter/Ablenker nur Tabelle ohne Verbraucher (besetzung-rollen.ts) |
| Wertung | 🟡 | In ARENA_RESOLVED; Stempel speedSchachFormat (drei Partien), Uhr-Flag an; Lebendschach-Mechanik fehlt |
| Balance | ✅ | rho 0,913, Pp 12,5/11,8 (07.12., disziplin-abnahme.json); Star-Rang 73 %, Paartreue 99,8 % |
| Seed-Layout | ⬜ | Brettaufbau und Format fest (drei Partien); Zugwahl per rr() in 44-05, kein gezogenes Layout |
| Iso-Bühne | ⬜ | Flach (46-06), Konzept iso-alle-20 verlangt Iso; KERN_BUEHNEN nur tdm, nicht gemergt (Stand 21.12.) |
| Strecke / Feld | 🟡 | Fokus-Brett mit Uhr, Zugliste, Partie-Tafel gemalt (46-06); Podeste, Tische, Kreidetafel, Trommel fehlen |
| Umgebung | 🟡 | Park-Kulisse mit Brunnen, Bänken, Laub (Sichtung 20.12.); keine Zuschauer, nur Uhr als Requisit |
| Figuren 8 R. | ✅ | Echte Figuren (Zephyra, Terratron) und Schachsteine schach_weiss/schwarz, gesichtet 20.12. (mitte-025s-Bild) |
| Posen | 🟡 | Uhrschlag animiert (44-05), Laufen/Angriff aus Baukasten; Posen Uhr drücken, Trommeln, Schubsen fehlen |
| Aktion sichtbar | 🟡 | Zug mit Pfeil und Güte-Marker am Brett, Zeitnot sichtbar; Dreck-Aktionen nicht gebaut; Wächter fehlt |
| Persönl. / Puste | ⬜ | Kein Persönlichkeits-/Beziehungsbezug im Bild belegt; Puste-Kern nicht angeschlossen |
| Verletzung / Schiri | ⬜ | Kein Foul, Ablenken, Schiri-Gelb oder Verletzung; Schiri-Kern (61-14) nicht an Schach angeschlossen |
| Kamera / Regie | 🟡 | Fokus-Brett mit Wächter-Auswahl, folgt dem letzten Zieher (46-06); gegen Bild nicht geprüft |
| HUD | 🟡 | Partie-Tafel „Brett 1 nach Partie 2 von 3“, Uhr; Vorteil-Balken ohne lesbaren Füllstand; Verlauf-Fix #2660 (q2-q3-20-12) |
| Icons | 🟡 | Disziplin-Icon im HUD, Rasse/Klasse in Vorraum und Endstand (ArenaSpielende); in der laufenden Bühne nicht eingebunden |
| Kommentar | ⬜ | Fehlt in KOM_DISZIPLINEN (70-02: time-trial, tdm, staffel, spurt); keine kommentarEreignis-Aufrufe |
| Soundkulisse | 🟡 | 3 sfx("speed-schach"…) in 46-06, TON_KATALOG:553, probe-schach-ton.mjs; Uhrschlag-Quelle ungeklärt, nicht gehört |
| Sicht-Wächter | ⬜ | Nicht in tests/arena-sicht-waechter*.test.ts, lib/battle/sicht-waechter.ts, docs/regeln/sicht-waechter.md (grep 21.12.) |
| Abnahme-Skript | 🟡 | Skripte screenshot-speed-schach*, miss-speed-schach-uhr/-spiegel, Sichtung vision-sichtung-20-12/speed-schach; kein festes Paket |
| Eingriff im Spiel | ⬜ | Kein Eingriff im Spiel: eingriffeRegel/Trainerbank nicht im Code (grep 21.12.); Konzept eingriffe-im-spiel-16-12 nur Doku |
| Flüssig / Start | 🟡 | Start-Fix #2593 (kein Vorab-Download, vorher 10,3 s); nach dem Fix für diese Disziplin weder Start noch fps gemessen |

## I-Spy (41 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Zwei Hallen à 22 Züge, 264 s bei k=6 (01.12.); gewählte Sternen-Rätsel mit zwei Plätzen (A) und Wege (B, C) nicht verdrahtet |
| 2–6 Slots | 🟡 | Je Spieler eigene Suche; Löser/Wache/Träger nur Vorschlag (besetzung-rollen.ts), im Bild nicht sichtbar (Sichtung 20.12.) |
| Wertung | 🟡 | In ARENA_RESOLVED; Knack-Motor V2 mit Dauer-Block neu2; Pool-Zusammensteller (lib/resolve) ohne Verbraucher im Motor |
| Balance | 🟡 | rho 0,829, Pp 11,3/8,9 (07.12.), aber bei k=2 nur 0,704 unter Schranke 0,75 (dauer-breaking-ispy-01-12) |
| Seed-Layout | ✅ | ISPY_LAYOUT_VARIANTEN und ispyHalleWechseln: Karte, Raumart, Fallakte, Kulisse je Spiel und Halle aus Seed (42-01) |
| Iso-Bühne | ⬜ | Flach (45-06); die 38 Iso-Bilder aus PR #2441 sind nicht eingebaut (kein Iso-Bezug in den I-Spy-Modulen) |
| Strecke / Feld | 🟡 | Halle mit Fundorten, Truhen, Spuren und Zug-Uhr (gesichtet); Sternenuhr, Tor-Kammer, Tresor nur Asset-Probe |
| Umgebung | 🟡 | Sechs Kulissen (Museum, Archiv, Aztec, Horror …) mit Hallenwechsel; flache JPG-Hüllen, Requisiten fehlen |
| Figuren 8 R. | ✅ | Echte Figuren mit Lupen- und Rassen-Marken in der Halle, gesichtet 20.12. (mitte-037s-Bild); flach |
| Posen | 🟡 | Lupen-/Sprechblasen-Marker statt Posen; Hantieren und Kauern nicht gebaut (Bauplan Zeile 236) |
| Aktion sichtbar | 🟡 | Suchen, Fund, Schubsen im Bild (42-01); Nähe beim Schubsen nicht gegen das Bild geprüft |
| Persönl. / Puste | 🟡 | Haftfaktor aus Persönlichkeit in der Rechnung (42-01); im Bild nicht sichtbar, Vertrauens-Beziehungen fehlen |
| Verletzung / Schiri | ⬜ | Schubsen kostet nur Zeit (Schutzregel), kein Foul, Schiri oder Verletzung |
| Kamera / Regie | ⬜ | Sichtung 20.12.: immer die ganze Halle, kein Nahschwenk auf Akteur und Ziel |
| HUD | 🟡 | Zug-Uhr Halle/Zug, Team-Score-Balken, Fallakte; Staffelzeile-Fix #2660 (q2-q3-20-12); Hover-Karten fehlen |
| Icons | 🟡 | Disziplin-Icon im HUD, Rasse/Klasse in Vorraum und Endstand (ArenaSpielende); in der laufenden Bühne nicht eingebunden |
| Kommentar | ⬜ | Fehlt in KOM_DISZIPLINEN (70-02: time-trial, tdm, staffel, spurt); keine kommentarEreignis-Aufrufe |
| Soundkulisse | 🟡 | 5 sfx("i-spy"…) in 44-08/44-10, TON_KATALOG:779; nicht gehört, keine Musik |
| Sicht-Wächter | ⬜ | Nicht in tests/arena-sicht-waechter*.test.ts, lib/battle/sicht-waechter.ts, docs/regeln/sicht-waechter.md (grep 21.12.) |
| Abnahme-Skript | 🟡 | Skripte verify-ispy-fallakte, ispy-kontaktbogen, Sichtung vision-sichtung-20-12/i-spy; kein festes Paket |
| Eingriff im Spiel | ⬜ | Kein Eingriff im Spiel: eingriffeRegel/Trainerbank nicht im Code (grep 21.12.); Konzept eingriffe-im-spiel-16-12 nur Doku |
| Flüssig / Start | 🟡 | Start-Fix #2593 (kein Vorab-Download, vorher 10,3 s); nach dem Fix für diese Disziplin weder Start noch fps gemessen |

## Wettessen (41 %)

| Schritt | Status | Beleg |
|---|:---:|---|
| Ablauf | 🟡 | Drei Gänge + Mauer (Magen) laufen, 188 s für alle k (spieldauer-alle-formate-30-11); gewähltes Band (B), Klauen/Treten fehlen |
| 2–6 Slots | 🟡 | Einzelplatz je Slot, 6 gegen 6 gesichtet 20.12.; 2v2 und 4v4 nur Bilder vom 03.11.; Rolle nur im Endstand |
| Wertung | 🟡 | In ARENA_RESOLVED; Stempel wettessenFormat (drei Gänge), Mauer-Flag an (40-16); Band-Mechanik fehlt |
| Balance | ✅ | rho 0,908, Pp 10,7/10,7 (07.12., disziplin-abnahme.json); Star-Rang 87,5 %, Paartreue 99,0 %; #2660 nur Anzeige |
| Seed-Layout | 🟡 | Gericht des Spieltags je Spiel gewählt (45-15, W-F2), aber nur Anzeige; Layout und Format fest |
| Iso-Bühne | ⬜ | Flach (40-08, 45-15); KERN_BUEHNEN in 61-00 nur tdm, Iso für Wettessen nicht gemergt (Stand 21.12.) |
| Strecke / Feld | 🟡 | Tresen mit Plätzen, Zahlenschildern, Menüschild und Kopf-an-Kopf-Band gemalt; Band mit Gerichten, Würmer, Krug nicht gebaut |
| Umgebung | 🟡 | Taverne mit Regalen, Girlanden, Lampen (gesichtet 20.12.); keine Zuschauer, fünf Requisiten-Bilder |
| Figuren 8 R. | ✅ | Esser als echte Figuren mit Essens-Zuständen (Kauen, Schlingen, Pause), gesichtet 20.12. (mitte-012s-Bild) |
| Posen | 🟡 | Kauen, Schlingen, Pause aus Baukasten (44-09); Posen Sitzen/Essen und Zurücklehnen nicht bestellt |
| Aktion sichtbar | 🟡 | Biss und Schlingen im Bild mit +Punkte-Schwebetext (44-09); Klauen/Treten fehlen; Wächter fehlt |
| Persönl. / Puste | ⬜ | Kein Persönlichkeits-/Beziehungsbezug; Puste-Kern (OLY_PUSTE leer) nicht angeschlossen, keine Schweißtropfen |
| Verletzung / Schiri | ⬜ | Würgen/Platzen, Klauen-Foul, Schiri verwarnt Treten: nicht gebaut |
| Kamera / Regie | 🟡 | Kopf-an-Kopf-Band und Nahaufnahme der Esser (45-15); feste Ansicht, folgt keiner Aktion |
| HUD | 🟡 | Kopf-an-Kopf-Leiste, Gang-Uhr, Menü; Endstand „30:00 gespielt“ mit Legende (Q2-Fix #2660, q2-q3-20-12); Hover-Karten fehlen |
| Icons | 🟡 | Disziplin-Icon im HUD, Rasse/Klasse in Vorraum und Endstand (ArenaSpielende); in der laufenden Bühne nicht eingebunden |
| Kommentar | ⬜ | Fehlt in KOM_DISZIPLINEN (70-02: time-trial, tdm, staffel, spurt); keine kommentarEreignis-Aufrufe |
| Soundkulisse | 🟡 | 9 sfx("wettessen"…) in 44-09/45-15 (Biss, Schlingen, Pause), TON_KATALOG:741; nicht gehört, keine Musik |
| Sicht-Wächter | ⬜ | Nicht in tests/arena-sicht-waechter*.test.ts, lib/battle/sicht-waechter.ts, docs/regeln/sicht-waechter.md (grep 21.12.) |
| Abnahme-Skript | 🟡 | Skripte screenshot-wettessen-matrix, pruefe-wettessen-identisch, miss-wettessen-mauer; abnahme/q2-q3-20-12; kein festes Paket |
| Eingriff im Spiel | ⬜ | Nur Vorab-Strategie (strategie-vorlagen, Pilot); im Spiel kein Eingriff, eingriffeRegel nicht im Code (grep 21.12.) |
| Flüssig / Start | 🟡 | Start-Fix #2593 (kein Vorab-Download, vorher 10,3 s); nach dem Fix für diese Disziplin weder Start noch fps gemessen |
