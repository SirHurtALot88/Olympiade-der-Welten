# Benchmark-Prüfung Zeitfahren (Rundfahrt) und TDM: Lückenliste (15.12.)

Auftrag (Chris, 15.12.): Zeitfahren und TDM sollen alle Spielsysteme tragen (Freundschaften, Rivalitäten, Persönlichkeit, Kommentar, Support, Effekte), gute Bewegung haben und sich wie ein Spiel anfühlen, mindestens 90 % fertig. Dieses Dokument ist die ehrliche Bestandsaufnahme. Nur gelesen und angesehen, nichts gebaut, keine Messläufe.

Bilder (alle aus der echten App, 1920×1080): `/mnt/project-files/benchmark-pruefung/zeitfahren/` und `/mnt/project-files/benchmark-pruefung/tdm/`.

## 0. Kurzfassung

1. **90 % heute sind nicht erreichbar, rund 60 % (Zeitfahren) und rund 50 % (TDM) stehen.** Das Bild und die Regie sind weit: Beide Disziplinen sehen stark aus, das Zeitfahren erzählt ein Rennen (Gruppenleiste, Rangband, Ablösung, Angriff), das TDM hat Rollen, Front, Heiler, Wände und Fallen. Die **Systeme dahinter hängen aber kaum dran**: Freundschaften und Rivalitäten sind noch in keiner der beiden Disziplinen sichtbar oder wirksam, die Persönlichkeit wirkt nur unsichtbar im Verhalten, der Kommentar läuft nur im Zeitfahren, das Effekt-Paket ist nicht eingebaut, Schiri und Verletzung fehlen in beiden.
2. **Chris sieht heute im echten Spiel fast nichts davon.** Auf dem Server stehen alle neuen Schalter auf „alt“ (Standard in `deploy/hetzner/docker-compose.yml`: `OLY_TDM_FORMAT=alt`, Rundfahrt und Streckenabschnitte leer = aus, Beziehungen aus). Der laufende Spielstand bekommt die Regeln ohnehin erst nach dem nächsten Saisonwechsel. Dazu stehen TDM P8d, P8e und P9 sowie Beziehungen B1 und B2 noch als offene PRs, nicht auf `main`.
3. **Realistischer Weg:** Heute lassen sich mit etwa acht kleinen Sonnet-PRs (höchstens fünf gleichzeitig, je eine Disziplin nur ein Thread) etwa **75 bis 80 %** erreichen: alle offenen PRs auf main, Beziehungen sichtbar und im Verhalten, Persönlichkeit lesbar, Kommentar im TDM, Effekte eingebaut, Lesbarkeit im Gedränge. **Die letzten 10 bis 15 % brauchen mehrere Tage:** Schiri und Verletzung (der gemeinsame Baustein, zwei neue Schiri-Figuren), Eingriffe des Managers (TDM P11), die Abnahme-Messung (nur nach Chris' Ja) und die vielen KI-Figuren ohne eigenes Bild.
4. **Zwei Dinge sind Chris' Entscheidung:** (a) die Abnahme-Messungen und das Einschalten der Schalter (rho, Pp, Dauer; Zeitfahren R8, TDM Respawn mit Front, Fläche, Hindernissen), (b) die PixelLab-Freigabe für Figuren ohne Bild und Schiris.

## 1. Prüfaufbau und Grenzen (damit niemand mehr hineinliest, als drinsteht)

- Spielstand: Abbild von `live-save` (15.12. 16:50, Saison 1, Spieltag 7), Kopie, nie der echte Stand. Disziplin per Hebel in die Arena gelegt (Zeitfahren und TDM kommen am Spieltag 7 nicht vor).
- Code: `main` (0c2ddab7) plus die Kette der offenen TDM-PRs #2336 (P8d), #2340 (P8e), #2342 (P9) lokal zusammengeführt, Produktions-Build. **Beziehungen B1/B2 (#2339, #2341) ließen sich nicht darauf legen (Konflikte in den Stempelketten), sie sind nur im Code gelesen.**
- Rundfahrt und TDM-Format kamen über die Messhebel (`zeitfahrenRundfahrt`, `tdmFormat("respawn")`), nicht über Stempel. Folge: Der Kopf der Wertung zeigt im Prüfaufbau „MINI DM“ (Name des Spieltag-Slots) und im TDM „BEST OF 3“ mit dem Serientext. Der Code ist format-bewusst (`lib/resolve/wertungs-modus.ts`, `TDM_RESPAWN`), **das ist deshalb kein belegter Fehler, sondern muss in einem neuen Spiel mit gesetzten Stempeln gegengeprüft werden** (Punkt Z9/T12).
- Keine Messläufe (rho, Pp, Dauer), keine Videos, je Disziplin die Schlüsselbilder des vorhandenen Aufnahmeskripts.

## 2. Zeitfahren (Rundfahrt)

Stand der Bau-Doku (`zeitfahren-rundfahrt-14-12.md`): R1, R2, R3, R5, R6, R7 gebaut und auf main; **R8 (Abnahme: rho, Pp, Dauer, Stempel an) offen**, nur nach Chris' Ja. Sicht-Wächter in der CI grün, `ERWARTET_ROT` leer.

### 2.1 PM-Checkliste

| Punkt | Stand | Beleg | Aufwand | Vorschlag PR-Schnitt |
|---|---|---|---|---|
| Akteur und Ziel bei jeder Interaktion nebeneinander | fertig | Sicht-Wächter „Nähe/Kamera“ in der CI (`tests/arena-sicht-waechter.test.ts`, Zeitfahren 1,4 m); Bild `zeitfahren/angriff-einblender.jpg`, `abloesung.jpg` (Zweier-Einstellung, beide im Bild) | – | – |
| Laufrichtung, 8 Richtungen | teilweise | Läufe fast aller Figuren mit Diagonalen (#2232, #2237); Aktionsbilder (`angriff`, `treffer`, `tod`) fehlen die Diagonalen bei 214, 231 bzw. 210 von 388 Figuren (`animationsbedarf-15-12.md`, PR #2322); im Rennen unauffällig | L (PixelLab, Freigabe) | nur nach Chris' Freigabe, zuerst die 14 Figuren von Death Peaches |
| Jede gerechnete Aktion sichtbar mit Kamera-Halt | fertig (mit Rest) | Tackle, Abprall, Sturz, Ablösung, Angriff, Zieleinlauf: Regie-Regeln in 64-06; Bilder `ablosung.jpg`, `angriff-einblender.jpg`. Rest: **Windschatten selbst hat nur Luftstriche, keinen Einblender und keinen Kommentar**; ob die Feld-Regie bei „Anschieben“ hält, ist nicht belegt | S | „Windschatten sichtbar“: Einblender „Im Windschatten“ ab 4 s, ein Satz im Kommentar |
| Führung, Zeit, Abstand verständlich | fertig | Rangband, Gruppenleiste mit Sekunden, Etappentafel, Gesamtzeit, Karten (`zeitfahren/regie-spitze.jpg`, `regie-verfolger.jpg`) | – | – |
| Kontakt-Check der Bibel (9 Fragen) | teilweise | Doku Abschnitt 9 sagt 8 von 9 „Ja“; **Frage 4 „Persönlichkeit sichtbar“ ist im Bild nicht belegt** (Verhalten ja, kein Wort, kein Etikett, siehe 4.2), Frage 5 „Dreck“ (Schiri, Verletzung) fehlt, Frage 7 Dauer ungemessen | M | siehe Z3 und Z8 |
| Start, Ziel, Gebiet | fertig | Tor, Tafel, Zentrum (#2263) in allen vier Gebieten, karierte Linie, Gebiete Frostpass/Wüstenpfad/Moorwald/Höllenschlund (Bilder `rundfahrt-r3/`) | – | – |
| Nichts abgeschnitten, nichts überlappend | teilweise | Einblender „Ablösung/Angriff“ liegt über den Köpfen der Läufer (`abloesung.jpg`, `angriff-einblender.jpg`); Gruppenbilder: drei bis vier Figuren stehen übereinander (`abloesung.jpg`, `regie-verfolger.jpg`, der große Greenkraut deckt Nachbarn); Notiz „GRUPPENBILD“ überdeckt das Wort „KARTE“ des Kartenrahmens | M | Z5 |
| Kein Gitter-Look | fertig | gemalter Weg, Pflaster als Belag, keine Kästen | – | – |
| Berge sichtbar | fertig | Höhenrelief (#2227, #2256), Frostpass-Gipfel im Hintergrund, Anstieg im Höhenprofil (`regie-verfolger.jpg`) | – | – |
| Spannung im Rennen | teilweise | Gruppenleiste, Angriffe, Ablösung, Schlusssprint gebaut; die Wirkung („gleiche Zeit im Feld“, Hauptfeld-Effekt nur mäßig) ist **ungemessen** (R8) | L | R8, nur nach Chris' Ja |

### 2.2 Systeme

| System | Stand | Beleg | Aufwand | Vorschlag PR-Schnitt |
|---|---|---|---|---|
| Freundschaften und Rivalitäten: gebucht | teilweise | B2 (#2341, offen, nicht auf main) bucht Kontakte (Tackle, Sturz, Anschieben) nach dem Spieltag als `spielerBeziehungen`, wertungsneutral; nicht gebucht werden **Windschatten und Ablösung** (kein Protokoll mit Abstand) | S | Z4a: B1 und B2 mergen, dann Windschatten/Ablösung ins Begegnungsprotokoll |
| … sichtbar | fehlt | B3 (Anzeige in Spielerakte und Aufstellung) und B3b (Faden, Einblender in der Arena) sind nicht gebaut; im Bild keine Spur | M + M | Z4b: B3 Spielerakte; Z4c: B3b Faden und Einblender im Feld |
| … wirkt | fehlt | B5 (Bahn: Freund hilft, Rivale rempelt) nicht gebaut; im Feld-Code kein Haken (`zfRfR6`, R7 lesen keine Beziehung) | M | Z4d: B5, wertungswirksam, Stempel und Messung |
| Spielerpersönlichkeit genutzt | teilweise (unsichtbar) | `kontaktProfil(u).kb` steuert Angriffsneigung (61-12 Z. 424), Tackle (64-02 Z. 557, 64-06 Z. 385), Risiko in Abschnitten (61-13 Z. 184, 231). **Nirgends sichtbar** (kein Wort an der Figur, keine Zeile im Einblender, kein Kommentar-Bezug) | S–M | Z3: Etikett „Draufgänger/Schleicher/…“ in Fokuskarte und Einblender, rein Anzeige |
| Kommentar-Abspieler | teilweise | Modul 70-02, `KOM_DISZIPLINEN=["time-trial"]`; angeschlossen: Etappen-Ansage, Start, Einholen, Sturz, Foul, Sprint, Ziel knapp, Bestzeit. **Es fehlen Windschatten, Ablösung, Angriff, Gesamtstand der Rundfahrt, Etappenwechsel** | M | Z1: sechs neue Ereignisse mit Sätzen (Vertonung über Fish, Werkzeug vorhanden) |
| Arena-HUD „Spielerlebnis“ | fertig | Karten links/rechts, Rangband, Impact-Leiste unten (alle Bilder) | – | – |
| Support-Spalte | teilweise | Spalte „Support“ im HUD-Blatt (`90-03` Z. 2081), aber `boxscore.support` wird **nur im Climbing** gefüllt (`arena-support.ts`, `90-03` Z. 783); Anschieben, Führungsarbeit und Windschatten-Geben zählen nicht in die Spielerakte | M | Z2: Hilfen, Ablösungen, Windschatten gegeben als `support` ins Boxscore und die Akte |
| Effekt-Paket (#2327) | fehlt für Zeitfahren | 18 Streifen unter `public/sprites/arena/vfx/` vorhanden, **im Motor nicht verdrahtet** (nur alte `fx_*` aus 70-01); fürs Zeitfahren wirklich nötig: `fx_aufprall` beim Tackle | S | Z6: `fx_aufprall` beim Kontakt einbauen |
| Figuren ohne eigenes Sprite | teilweise | Bei Cash Creators fehlt `public/sprites/figuren/jack-bot/` (Porträt vorhanden), JACK-BOT läuft als kahle Standardfigur (`abloesung.jpg`, `regie-verfolger.jpg`: „JAC“); Bestand: rund 400 von 787 Figuren ohne Bild, 166 Kaderfiguren (`animationsbedarf-15-12.md`) | S (Zählung) + L (Bestellung) | Z7: erst Liste „Kaderfiguren ohne Sprite“, Bestellung nur mit Chris' Ja |
| Scorebug-Beschriftung | unklar | im Prüfaufbau „MINI DM“ statt „ZEITFAHREN“ (siehe 1) | S | Z9: in neuem Spiel mit Stempeln gegenprüfen |
| Schiri, Verletzung | fehlt | Konzept „gemeinsamer Baustein“ (Doku Abschnitt 9, Frage 5); weder Foul-Pfiff noch Verletzung nach Sturz; Jury-Baustein #2337 ist ein anderer Fall | L | Z8: gemeinsamer Baustein mit TDM P10 |

### 2.3 Offene Punkte aus der Bau-Doku

| Punkt | Stand | Beleg | Aufwand | Vorschlag |
|---|---|---|---|---|
| R8 Abnahme (rho ≥ 0,75, Pp ≤ 25, Dauer 3 bis 5 min, zwei Saatstämme) und Stempel an | offen | Doku Abschnitt 11; Stempel `zeitfahrenRundfahrt` steht auf „aus“ | L (Messläufe) | **nur nach Chris' Ja**; ohne R8 sieht niemand die Rundfahrt im Spiel |
| „Gleiche Zeit im Feld“ | offen | Abschnitt 18/20 „Grenzen“: 1,0-s-Kette gilt weiter | M | im R8-Paket mitentscheiden |
| Team-Modus: Helfer, Kapitän, Peloton | teilweise | Fahrertyp „Helfer“ ist Etikett; Führungsarbeit R7 ja, Kapitäns-Rolle nein | M | nach R8 |
| Live-Rennen gegen Spur weicht ab | offen | PR #2244 (offen, nicht Draft): „Live-Rennen = Spur“ | S | #2244 prüfen und mergen |
| Körpergröße und Engstellen (Überholen nur per Tackle) | teilweise | Konzept #2266, Stufen S1 bis S3 gebaut; Größenbild bei großen Figuren (Greenkraut) verdeckt Nachbarn | M | Z5 |

## 3. TDM (Respawn, mit P8d, P8e, P9)

Stand der Bau-Doku (`tdm-benchmark-bau-13-12.md`): P1 bis P5, P7/P7b/P7c, P8a, P8b, P8c **auf main**. **P8d (#2336), P8e (#2340), P9 (#2342) sind offene PRs** (P8e und P9 Draft). Die Nummer P9 im Bau (Hindernisse und Fallen) ist **nicht** das P9 des Konzepts („Support in die Wertung“). Noch nicht angefangen: Konzept-P10 (Schiri, Foul, Verletzung) und P11 (Eingriffe).

### 3.1 PM-Checkliste

| Punkt | Stand | Beleg | Aufwand | Vorschlag PR-Schnitt |
|---|---|---|---|---|
| Akteur und Ziel nebeneinander | fertig | harte Nähe-Regel 86 Punkte (= 2 m) in P8e, Nahtreffer über 88: 0 % (Messung P9); Bild `tdm/app-nahaufnahme-1920.png` | – | – |
| Laufrichtung (8 Richtungen) | teilweise | Läufe mit Diagonalen; Angriff/Treffer/Tod ohne Diagonalen bei 214/231/210 Figuren, im TDM besonders sichtbar | L (PixelLab) | Freigabe nötig, siehe 2.1 |
| Jede gerechnete Aktion sichtbar, Kamera hält | teilweise | Heilung (grüne Kreuze), Rückzug-Strich, Abfangen, Fernschuss mit Linie, Wand bricht, Falle: sichtbar. **Schwebetexte überlagern sich** („Falle gleich!“, „Springt über!“, „Rückzug“, „Neues Ziel“, Schadenszahlen liegen übereinander, `tdm/app-takt60-1920.png`); die Regie-Nahaufnahme ist im Bild nicht belegt (P9-Doku) | M | T2: Schwebetexte stapeln und priorisieren |
| Führung/Stand verständlich | teilweise | Team-Balken mit Anteil am Impact, Uhr, Respawn-Zähler „Kyori 3 s“; **Ausschaltungen als Spielstand ja, aber kein Verlauf der Spielminuten für Zuschauer** | S | – |
| Kontakt-Check der Bibel (9 Fragen) | teilweise | Rollen ja, Persönlichkeit nein (kein Wort an der Figur, im Konzept ausdrücklich verlangt), Dreck nein, Support in der Spalte ja aber nicht in der Wertung, Dauer ungemessen | M–L | T4, T6, T9, T11 |
| Start, Ziel, Gebiet (hier: Arena-Elemente) | fertig | gemalte Arena, Tore, Säulen, Zaun, Eissäulen, Pappwand, Stachelplatte, Fackeln, Zuschauer | – | – |
| Nichts abgeschnitten, nichts überlappend | teilweise | **Knäuel in der Mitte bleibt** (zwei Haufen bei Takt 60), Namenskürzel überlappen sich, Einblender und Zahlen übereinander (`tdm/app-takt60-1920.png`); die PM-Sichtung P8c nannte beides schon | M | T2 |
| Kein Gitter-Look | fertig | gemalter Boden, keine Kästen | – | – |

### 3.2 Systeme

| System | Stand | Beleg | Aufwand | Vorschlag PR-Schnitt |
|---|---|---|---|---|
| Freundschaften und Rivalitäten: gebucht | fehlt | B2 bucht nur Zeitfahren; TDM-Motor liefert kein Begegnungsprotokoll mit Abstand (Heilung, Abfangen, Ausschalten, Nachtreten) | M | T5a: Begegnungsliste aus dem TDM-Protokoll, an B2 anschließen |
| … sichtbar | fehlt | im Bild keine Fäden, keine Beziehungs-Einblender; B3/B3b nicht gebaut | M | T5b: nach B3b |
| … wirkt | fehlt | der Haken steht (`kzwBeziehung`, ±0,2 in der Zielwahl, 82-01), **es gibt keine Datenquelle** (`beziehungen` am Spieler wird nirgends befüllt); Fingerabdruck unberührt | M | T5c: B4 (Motor liest `spielerBeziehungen`), wertungswirksam mit Stempel und Messung |
| Spielerpersönlichkeit genutzt | teilweise (unsichtbar) | `leitePers` gibt die Neigung in der Zielwahl (82-01 Z. 71, 159) und beim Support-Nutzen (P8b); Konzept verlangt „jede Eigenart steht als Wort an der Figur“ (Amber, Krolach, Runo, Devlish), **nichts davon im Bild**, keine Revanche, kein „hält die Linie“-Etikett | M | T4: Etiketten an Figur und Einblender (reine Anzeige) |
| Kommentar-Abspieler | fehlt | `KOM_DISZIPLINEN=["time-trial"]`, im TDM-Motor kein `kommentarEreignis`; Konzept nennt Gorrak und Vex mit Revanche, Schutz, Heilung, Foul, Comeback | M | T3: TDM anschließen, Ereignistabelle `KOM_EV` erweitern, Sätze vertonen |
| Arena-HUD „Spielerlebnis“ | fertig | HUD-Profil Kampf (P3): Karten, Team-Score, Impact-Leiste, Rollen-Legende (`tdm/app-totale-takt12-1920.png`) | – | – |
| Support-Spalte | teilweise | Spalte im HUD gezählt (Heilen, Abfangen; P8b), **nicht ins Boxscore und nicht in die Spielerakte** (`boxscore.support` nur Climbing); Konzept-P9 („Support in die Wertung“, Messung Pflicht, Heiler weder bevorzugt noch benachteiligt) nicht gebaut | M + L | T6a: persistieren und anzeigen (wertungsneutral); T6b: in die Wertung, Messung nur nach Chris' Ja |
| Effekt-Paket (#2327) | fehlt | Geschosse und Einschläge je Element liegen als Assets bereit; im Motor nicht eingebunden, Fernschuss und Magie nutzen die alten Striche und Kreise (`tdm/app-takt60-1920.png`) | M | T7: Zuordnung Element → Streifen, Geschoss fliegt, Einschlag am Ziel |
| Figuren ohne eigenes Sprite | fehlt (schwer) | In der Aufnahme sind **7 von 12 Figuren die kahle Standardfigur** (GRO, STE, DAR, FLA, THR, FUN, FAT: KI-Kader ohne PixelLab-Bild); eigener Kader ist laut Chris-Regel vollständig | S (Zählung) + L | T8: Liste, Bestellung nur mit Chris' Ja; bis dahin Standardfigur in Klassenfarbe unterscheidbar machen |
| Scorebug-Beschriftung | unklar | im Prüfaufbau „MINI DM · BEST OF 3“ und Serientext (siehe 1) | S | T12 |
| Schiri, Foul, Verletzung (Konzept P10) | fehlt | kein Schiri im Motor, keine Verwarnung, keine Zeitstrafe, „Verletzte nicht einsetzbar“ nicht ausgelöst; Konzept: zwei neue Schiri-Figuren (44 bis 76 Generationen, freigegeben mit Kostenschätzung vorab) | L | T9: gemeinsamer Baustein mit Z8, Stempel `arenaDreck` |
| Eingriffe des Managers (Konzept P11) | fehlt | Zuruf, Taktik, Wechsel, Auszeit: kein Code im Respawn-Pfad (`52-01` Zielansage nur im alten Pfad); Mehrspieler und Delegation Pflicht | L | T10: Zuruf zuerst, dann Wechsel |

### 3.3 Offene Punkte aus der Bau-Doku

| Punkt | Stand | Beleg | Aufwand | Vorschlag |
|---|---|---|---|---|
| P8d, P8e, P9 auf main | offen | #2336, #2340, #2342 (Ketten-PRs, Fingerabdruck-Soll wandert mit) | S je PR (PM) | T1: nacheinander mergen, nach jedem Merge den nächsten auf main bringen |
| Zwei Knäuel, Schwebetexte | offen | PM-Sichtung P8c | M | T2 |
| Regie-Nahaufnahme im Bild belegen | offen | P9-Doku „Offen“ | S | T2 |
| Nahkampf-Schlag auf Wand ohne eigene Animation, Wand/Falle ohne Ton | offen | P9-Doku | S–M | T7 |
| Ein Layout je Arena, weitere Fallen und Hindernisse | offen | P9-Doku | M | später |
| Abnahme-Messung Respawn mit Front, Fläche, Hindernissen (rho > 0,80, Pp ≤ 25, Dauer 3 bis 5 min, Heiler-Parität) | offen | P8c: Ausschaltungen bei Kadern mit Heilern −11 %, dort aufpassen | L | **nur nach Chris' Ja** |
| Server-Schalter `OLY_TDM_FORMAT=neu` | aus | compose Zeile 318, Standard `alt` | S (Chris) | erst nach der Messung |

## 4. Was Chris im Spiel heute wirklich sieht

| Frage | Antwort |
|---|---|
| Sieht er die Rundfahrt? | Nein. Stempel aus, ein laufender Spielstand bekommt ihn erst nach dem nächsten Saisonwechsel, und erst nach R8. |
| Sieht er das neue TDM (Rollen, Front, Heiler, Wände)? | Nein, solange `OLY_TDM_FORMAT=alt` auf dem Server steht und P8d bis P9 nicht auf main sind. |
| Sieht er Freundschaften oder Rivalitäten? | Nirgends, weder in der Akte noch in der Arena. |
| Wirkt Persönlichkeit? | Ja, unsichtbar, im Verhalten beider Disziplinen. Gesehen wird sie nirgends. |

Damit er beim Einschalten sofort „da hat sich jemand Mühe gegeben“ sagt, lohnt die Reihenfolge: erst sichtbar machen (Z3, T3, T4, T7, Z1, B3), dann einschalten (Messung).

## 5. Vorschlag: PR-Schnitte in der Reihenfolge

Je Schnitt ein frischer Sonnet-Thread mit Auszug und Dateiliste, ein PR. **Je Disziplin höchstens ein Thread gleichzeitig.**

**Heute, Welle 1 (parallel, ohne Wertungsänderung):**

1. **T1** P8d, P8e, P9 mergen (PM; ein Thread für alle drei, nacheinander), danach #2339/#2341 (B1, B2) mergen oder die Stempelketten-Konflikte lösen. Voraussetzung für alles andere.
2. **Z3 + T4** Persönlichkeit lesbar: ein Etikett aus `leitePers` in Fokuskarte und Einblender beider Disziplinen („Draufgänger“, „Beschützer“, „Revanche“), rein Anzeige. S bis M.
3. **T2** TDM-Lesbarkeit: Schwebetexte stapeln und priorisieren, Namenskürzel entzerren, Regie-Nahaufnahme belegen. M.
4. **T3 + Z1** Kommentar: TDM anschließen, Zeitfahren um Windschatten, Ablösung, Angriff, Rundfahrt-Stand erweitern; Sätze über das Fish-Werkzeug vertonen. M.
5. **T7 + Z6** Effekt-Paket einbauen (Geschoss fliegt, Einschlag am Ziel, `fx_aufprall` beim Tackle). M.

**Heute, Welle 2 (nach Welle 1, mit Stempel, ohne Messlauf):**

6. **Z4b/Z4c + T5b** Beziehungen sichtbar: B3 (Spielerakte, Aufstellung) und B3b (Faden und Einblender in der Arena). M plus M.
7. **Z2 + T6a** Support ins Boxscore und in die Spielerakte (wertungsneutral), „Hilfsbereitester der Saison“. M.
8. **Z4a + T5a** Begegnungsprotokolle für Windschatten, Ablösung und TDM-Ereignisse in die Buchung (B2). M.

**Mehrere Tage, mit Chris' Entscheidung:**

9. **Z4d + T5c** B4/B5, Beziehungen wirken im Verhalten, Stempel `spielerBeziehungenRegel` an, Messung.
10. **T9 + Z8** Schiri, Foul, Verletzung als gemeinsamer Baustein (zwei neue Schiri-Figuren).
11. **T10** Eingriffe: Zuruf, Taktik, Wechsel, Auszeit, mit Mehrspieler und Delegation.
12. **Z7 + T8** Figuren ohne Bild: Zählung heute, Bestellung nach Freigabe (Menschenkader zuerst).
13. **R8 + TDM-Messung** Abnahme, danach `OLY_TDM_FORMAT=neu` und Rundfahrt-Stempel an.

## 6. Ehrliche Prozentzahlen

Geschätzt nach der Zahl der erfüllten Punkte der PM-Checkliste und der Systemtabellen (nicht gemessen):

| | Bild, Bewegung, Regie | Systeme | Gesamt |
|---|---|---|---|
| Zeitfahren (Rundfahrt) | etwa 80 % | etwa 40 % | **etwa 60 %** |
| TDM (Respawn) | etwa 65 % | etwa 30 % | **etwa 50 %** |

Nach Welle 1 und 2 (acht PRs): Zeitfahren etwa 80 %, TDM etwa 75 %. Die 90 % verlangen die Pakete aus dem dritten Block.

## 7. Verbrauch dieses Prüf-Threads

Selbstschätzung, keine App-Zahl: grob 3 bis 4 Mio. Tokens (mit Cache-Lesen), 100 % Sonnet 5.5, keine Subagenten, keine Messläufe.
