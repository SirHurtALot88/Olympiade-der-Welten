# Moosgrab-Bibel: Welt, Spielaufbau, Kämpfe und das Rezept für neue Szenarien

Stand 19.12.2026. **Nur für Spielleiter (Chris) und PM. Enthält alle Wendungen, nichts davon in Vorlesetexte, Cues, Kartennamen oder sichtbare Bereiche.**

Zweck: Alles, was wir an Welt, Regeln, Features und Bauweise haben, an einem Ort, damit neue Szenarien und Kampagnen nicht bei null anfangen. Die Bibel fasst zusammen und verweist; die Quelle der Wahrheit bleibt jeweils die genannte Datei. Die Claude-Docs-Kampagnenbibel (Chris, privat) wird nur gelesen, nie bearbeitet. Was nicht entschieden ist, steht in Abschnitt 12 als **offen**, nichts davon ist hier erfunden.

| Quelle | Inhalt |
|---|---|
| `docs/design/moosgrab-uebergabe.md` | Stand, Wendungen, feste Entscheidungen, Technik, Fallstricke |
| `docs/KAMPAGNEN_UEBERGABE.md` | Regelwerk am Tisch, Suno-Regeln, Weg von der Mini zur Karte |
| `docs/design/moosgrab-spielmodus-konzept.md` | Aufbau des Reiters „Spielen“, Datenmodell, Fog |
| `docs/design/moosgrab-balancing-und-gegner.md` | Punkte je Kampf, Gegnerliste |
| `docs/design/moosgrab-besetzung.md` | Welche Minis gebraucht werden |
| `apps/kartenschmiede/kampagnen/moosgrab/map1-5.json` | die eigentlichen Maps |

## 1. Die Welt in einem Absatz

Moosgrab ist ein Dorf am alten Wald. Etwas unter dem Dorf atmet, und Menschen werden zu Pilzwesen. Die Kampagne beginnt als leiser Horror (Map 1 bis 3), kippt in Map 4 absichtlich ins Sci-Fi („Fantasy bekommt Risse, absichtlich zu viel“) und endet in Map 5 als Chaos-Finale mit Flucht. Ton: ernst, dunkel, wenig Humor, viel Stille. Die Spieler erfahren die Wahrheit nur durch Fundstücke, Gespräche und Entscheidungen.

### Die Wahrheit (nur Spielleiter)

- Vor etwa 40 Jahren stürzte eine Forschungsstation „als Stern“ in den Wald. Sie züchtete ein Pilzgeflecht als lebende Waffe. Das Dorf baute den Brunnen auf das zugeschüttete Loch.
- Das Geflecht lernt erst Tiere, dann Menschen, dann **Namen**. Daher die Namensregel mit Sporenpunkten.
- **Thousand-Sons-Wendung:** Die „Gestalten in Rüstungen ohne Nähte“ (Map 4/5) sind leere Rüstungen (Minis: Rubric Marines). Der Gelehrte und der Rufer sind Zauberer (Minis: Sorcerer). Der Verwundete aus Map 4 ist der eine **Überlebende** (Space Marine), der in Map 5 mitkämpft.
- **Lene** (Map 1) ist die gerettete Tochter der Dorfältesten, die trotzdem zur **Erblühten** wird.
- **Mutter Hedda** (Map 2) hat weiche Handlungsrüstung: Beim letzten Treffer stirbt sie nicht, die Kerze geht aus, sie flieht zum Eiskeller (`hedda_geflohen`). Nur gezieltes Nachsetzen (Taste N) tötet sie.

## 2. Der Bogen der fünf Maps

| Map | Titel | Ton, Dauer, Tisch | Kern | Kämpfe und Boss |
|---|---|---|---|---|
| 1 | Der kranke Waldrand | Horror, Rettung, 2,5 h, 60×60 | Sporenuhr (3), drei Suchmarker, die Quelle; Lene retten | Sporenlinge; Boss Die Erblühte (130 P.); Cue 01B-5 mit Kupferanhänger; keine Rast |
| 2 | Die Kapelle ohne Priester | Stille, Rollenspiel, 2,5 h, 60×60 | Lärm-Leiste, Geduld, Mutter Hedda in der Krypta; Rast in der Krypta (einmal ganz heilen) | zuckendes Grab, die drei stehen auf, Gemeinde (erwacht oder erlöst); Kampf nur bei Lärm oder Glocke |
| 3 | Das Dorf bei Nacht | Schleichen, Misstrauen, Häuserkampf, 3 h, 60×60 | Brunnen öffnen; Überlebende in den Keller; ein Befallener wird zufällig gezogen (Frau oder Junge) | Sporenlinge, Harms, Gemeinde, Boss Der Schmied (125 P.), Der Enttarnte |
| 4 | Unter dem Brunnen | Sci-Fi-Risse, 2 h, 60×60 | Wurzelgänge werden Metall; Halle; vier Runden nach dem Erwachen durchhalten oder durch den Schacht; Fundstücke (Erkennungsmarke, Protokoll, Probe, tote Probe) | Wurzelgänge, Halle, Das Erwachen; Boss Der Gelehrte (110 P.); der Verwundete ist Verbündeter |
| 5 | Das Herz von Moosgrab | Chaos-Finale, dann Flucht, 3 h, 120×80 | drei Adern durchtrennen, Glut überladen, lebend den Schacht hinauf; Kampagnenende | Boss Der Rufer (175 P.) mit Gelehrtem, Rüstungen, Kleinvieh; danach Flucht vor dem Glutleib (190 P.) |

Folgen laufen automatisch über Flags und Leisten im Spielstand (`beimStart`, `folgen`), niemand wird gefragt, was in der letzten Map war.

### Map 5: Finale im Detail

- Rechnet **eine Stufe härter** als gewählt (`stufePlus: 1`); Verbündete zählen zur Gruppe (`verbuendeteZaehlen`).
- Einzige Rast der Map: im Schacht vor dem Durchbruch, alles heilen, Atemzug +1.
- Ziel: drei Adern (je Verteidigung 4+, LP 4) durchtrennen, dann liegt die Glutkammer offen. **Solange der Rufer steht, lässt sich die Glut nicht überladen.** Überladen: ein Held in Kontakt mit dem Herz, eine Aktion, W6 ab 5 (der Überlebende ab 3, gelesenes Protokoll +1). Danach läuft die Glut-Leiste, sechs Runden bis zum Bruch, alle den Schacht hinauf.
- „Ausatmen“ ist die Hort-Aktion des Herzens (Atemzug-Leiste bestimmt den Nachschub, höchstens 4 Sporenlinge je Runde).
- **Wer hält die Glut:** der Überlebende (oder ein Held an seiner Stelle), sonst bleibt ein Held, oder die Gruppe nimmt die **kurze Lunte** (alle rennen, vier Runden).
- Auf der Flucht keine neuen Wellen, nur der Glutleib, langsamer als die Helden. **Umkehren** beim Durchbruch: kein Kampf, Bad Ending. Zwei Gerettete aus Map 3 bedeuten in Map 5 das Seil.

## 3. Kampagnenmechaniken (laufen über alle Maps)

- **Atemzug-Leiste (0 bis 6, Kampagne):** Wie nah das ist, was unter Moosgrab atmet. +1 nach jeder Map und bei Trödeln oder Gewalt. Jeder Strich lässt eine Feindzone wachsen oder legt ein verseuchtes Feld (Filz) hin, **ohne es anzusagen**. Bei 6 „atmet es aus“: zwei Gegner kommen sofort (im Kampf) oder der nächste Kampf beginnt mit zwei mehr, die Leiste fällt auf 4. Jede Map hat ihren eigenen Wortlaut dafür (Wald, Friedhof, Garten, Geflecht, Fels).
- **Sporenpunkte und Namensregel (ab Map 2):** Wer den Namen seines Helden (oder der Tochter) laut sagt, bekommt 1 Sporenpunkt. Der Träger des Kupferanhängers bekommt bei jedem Mapwechsel einen. Jede Stufe hat ein Gesicht:

| Punkte | Stufe | Würfel | Regel |
|---|---|---|---|
| 1 bis 2 | gezeichnet | 4 | nur erzählen (grüner Rand unter dem Nagel, Flaum hinter den Ohren) |
| ab 3 | befallen | 3 | Gegner greifen ihn bevorzugt an |
| ab 5 | schwer befallen | 2 | wie oben |

  Die Würfelzahlen 3 und 2 sind **von Chris noch nicht bestätigt** (offen).
- **Sporennebel:** verseuchte Felder. Wer dort seine Aktivierung beendet, macht einen Qualitätstest, misslungen −1 auf Treffen bis Ende der nächsten Runde.
- **Beute:** W6-Beutewurf (1 nichts, 2 Heiltrank, 3 Rauchbombe, 4 Heldenelixier, 5 Feuertopf, 6 Amulett der Abwehr, in Zusatzmissionen 7 Ring der Regeneration). Beute landet beim Helden und lässt sich weitergeben.
- **Rast:** Nach jeder Map nur die OPR-Erholung (3 Wunden, 3 Power je Held, Zustände bleiben, Atemzug +1). Ganz heilen nur an sicherem Ort, einmal (Map 2 Krypta). Wo die Zeit drängt oder der Ort verseucht ist, steht „Keine Rast“.
- **Kampagnenende** (`kampagnenEnde`) gibt es nur in Map 5.

## 4. Wie ein Abend aufgebaut ist

Ein Abend ist ein **Schrittgraph**, nicht eine lineare Liste. Der Spielleiter-Laptop zeigt immer genau eine große Schrittkarte; Leertaste weiter, Backspace zurück (Undo inklusive Flags, Wunden, Leisten).

Schritttypen: `vorbereitung` (Checkliste, Folgen aus der letzten Map), `aufbau` (was auf den Tisch muss, Skizze), `cue` (Audio), `vorlesen`, `regel` (wörtlich ansagen), `spieler` (freie Phase mit Ereignis-Tasten), `wahl` (Antwortwahl, setzt Flags), `kampf`, `npc` (Fenster mit Stimme, Motiv, Kernsätzen, „weiß nicht“), `ende` (EP, Beute, Leisten, Folgen für die nächste Map).

Typischer Abend: Vorbereitung, Aufbau, Intro-Cue, Vorlesen, freie Phase (Suchmarker, Gespräch, Schleichen), Kampf bei Auslöser, Wahl, Boss, Ende mit Folgenliste.

**Regeln des Aufbaus (Chris, 14.10.):**
- **Aufgebaut wird nur, wenn gekämpft wird.** Story-Orte erzählt Chris; die Skizze ist nur Orientierung (`nurErzaehlen`). Ausnahme: Maps, die von Anfang an ein Kampf sind (Map 1).
- **Aufträge verraten nichts.** „Findet heraus, ob noch jemand lebt“, nicht „erfahrt von ihm“.
- **Ein Kampf startet höchstens mit einer Welle**, der Rest kommt als Nachschub am Rundenende (`rundenende.gegnerHinzu`).
- **Flags statt Pfade:** Wahlen setzen Flags, spätere Schritte und Maps fragen sie ab. Verzweigungen laufen nach wenigen Schritten wieder zusammen.
- Entfernungen am Tisch in **Kartenbreiten und Kartenlängen**, nicht in Zoll.
- Tische: 60×60 (Standard), 90×60, 90×90, 120×80 (Finale).

## 5. Wie Kämpfe funktionieren

Basis ist OPR Age of Fantasy (Qualität, Verteidigung, LP, Waffenzeilen), dazu die Quest-Regeln:

- **4 Aktionswürfel pro Zug** für Helden und Gegner (Blackstone Fortress). Bewegen 6″ (höchstens 2×), Angreifen und Helfen mit jedem Würfel, ein zweiter Angriff braucht 5+. Fähigkeiten haben Stufe 0 bis 3 (0 passiv, 1 = 3+, 2 = 5+, 3 = eine 6); ob ein Angriff trifft, wird danach normal gewürfelt.
- **Schicksalswürfel:** zu Rundenbeginn 5 W6, einzigartige Zahlen kommen in den Gruppenpool.
- **Initiative abwechselnd** wie OPR: ein Held, dann eine Gegnergruppe.
- **Verhaltenswürfel für Gegner:** ein W6 sagt, was sie mit ihren Würfeln tun.

| W6 | ruhig | wütend |
|---|---|---|
| 1 | zögern, keine Aktion | bewegen |
| 2 bis 3 | bewegen | bewegen und angreifen |
| 4 | bewegen und angreifen | bewegen und angreifen |
| 5 bis 6 | bewegen, angreifen und alles, was die Würfel hergeben | wie links |

  Ein Gegner schon im Nahkampf, der „bewegen“ würfelt, greift stattdessen an. **Wütend** ab Runde 4, nach Alarm (Lärm 6, Glocke) oder bei Boss, je Map über Flag `gegner_wuetend`.
- **Deckung (08.11.):** +1 auf den Verteidigungswurf gegen Beschuss, wenn das Ziel in oder hinter Deckung steht; nicht stapelbar; im Nahkampf nicht; hinter sichtblockierendem Gelände kann man nicht schießen. Gilt beide Seiten; „Zielsuchend“ und „Ignoriert Deckung“ heben es auf.
- **Schaden und Fog:** Chris trägt Wunden mit +1/+2/−1 pro Gegner ein. Spieler sehen nie Zahlen, nur **Zustandsstufen** mit Satz: unverletzt, angekratzt, verwundet (≤ ½), schwer verwundet (≤ ¼), am Ende (1 übrig), gefallen. Dazu die **Bedrohung** als Schädel 1 bis 6 (Kleinvieh bis Boss). Gegner können je eigene Zustandssätze und einen Todestext (`tod`, auch Beute) haben.
- **Verletzung und Tod:** Befallen statt tot ist ein Leitmotiv (Dunkelwasser-Idee), das Regelwerk selbst wurde nicht übernommen.
- **Gegnerkarten:** Postkarte quer 15×10 cm; Helden als Heldenbogen A4; Rahmen und Stufe hängen fest an den Punkten.

### Balancing (Chris, 14.10.; Details `moosgrab-balancing-und-gegner.md`)

- Die **Stufe vom Abendbeginn** gilt für jeden Kampf: Gegnerwelle = **25 / 50 / 75 / 100 %** der Heldenpunkte (Leicht, Normal, Schwer, Albtraum). Werte der Gegner bleiben, nur die Anzahl ändert sich. Keine neuen Stufen (08.11.).
- Jede Map ist für **340 Heldenpunkte auf Normal** geschrieben (Schurke 80, Krieger 105, Waldläufer 70, Kleriker 85). Geplant wird auf Normal.
- **Bosse und Story-Gegner** stehen auf jeder Stufe; auf Leicht steht der Boss allein. Wer auf Schwer mitwachsen soll, braucht `skaliert: true` oder eine `verstaerkung`. Nachschub skaliert seine Runden.
- Bewusst nicht nach Budget: `budgetFrei: "<Grund>"` (Beispiele: Das Erwachen in Map 4, die Flucht in Map 5).
- Der **Balancing-Test** in `tests/kartenschmiede.test.ts` muss grün sein: Normal höchstens 15 % über Budget (Bosse und Story-Gegner ausgenommen), Schwer wächst mit, wo Platz ist.
- Bosse der Stufe 6 ab 225 Punkten; bisher stärkster Boss Glutleib 190 P. Gruppe etwa 345 Punkte.

## 6. Das Bestiarium

Neue Gegner kommen als Fraktion **Urwild** mit Gift-Prägung. Alles Folgende gilt als Rolle, nicht als feste Mini (Minis siehe Abschnitt 9).

| Wer | Maps | P. | Werte | Rolle |
|---|---|---:|---|---|
| Sporenling | 1, 3, 4, 5 | 25 | Q5+ D6+ Z3, Biss A2 Gift, Speichel 12″ | Kleinvieh, hundegroß |
| Sporenling (zäh) / Grabgänger | 1, 2 | 25 | Q5+ D4+ Z4, Sporenstoß 9″, Langsam | Kleinvieh |
| Befallene Dorfbewohner (Gemeinde, Harms) | 2, 3, 5 | 25 | wie Sporenling | Story-Gegner, ein Pool von 8 Figuren deckt alles |
| Die Erblühte | 1 | 130 | Q4+ D4+ Z10, Wurzelarme A4 Reißend, Regeneration | Boss, trägt eigenen Sporennebel |
| Das zuckende Grab | 2 | 20 | Q5+ D5+ Z2, bewegt sich nicht | Gelände-Gegner |
| Der Schmied | 3 | 125 | Q4+ D3+ Z9, Hammer A4 DS(1) Reißend | Boss |
| Rüstungsmann / Leere Rüstung | 4, 5 | 55 | Q4+ D2+ Z3, Glutgewehr 18″, Langsam | Truppe |
| Der Gelehrte | 4, 5 | 110 | Q3+ D2+ Z5, Blaues Feuer 12″ Explosion(3), Zauberer | Boss Map 4, Magier Map 5 |
| Der Rufer | 5 | 175 | Q3+ D2+ Z7, Glutzauber 18″ A2 DS(1), Zauberer | Boss Map 5 |
| Der Glutleib | 5 | 190 | Q4+ D4+ Z12 Größe 2, Glutklauen A3 DS(1) | Verfolger |
| Der Überlebende | 4, 5 | 145 | Q3+ D2+ Z6, Schweres Gewehr 24″ A2 DS(1) | Verbündeter |
| Ader (Map 5) | 5 | – | D4+ LP 4 | Ziel, greift nicht an |
| Die Quelle (Map 1), das Herz (Map 5) | 1, 5 | – | greift nicht an | Ziel, Marker oder Gelände |

NPCs mit Stimme: Lene (Map 1), Mutter Hedda (Map 2, Kerze und Brotmesser), Wirtin mit Armbrust, Frau mit Kindern, Bäckerjunge, Knechte (Map 3), der Verwundete (Map 4). Namenlose NPCs kämpfen mit Q6+ D6+ Z1 und fallen beim ersten Treffer. Gegnerlisten und Besetzung: `moosgrab-balancing-und-gegner.md`, `moosgrab-besetzung.md`.

## 7. Gelände und Tisch

Gelände ist bewusst klein und bastelnah: Battle Systems Village Ruins, Filz als Boden, Kronkorken als Pilze. Eigenschaften nach OPR: **Deckung, Sicht blockiert, schwierig (höchstens 6″), gefährlich (W6, bei 1 eine Wunde), unpassierbar, verseucht**. Bestand in `szenarien.js` (`GELAENDE`): Ruine, Haus, Mauerrest, Zaun, umgestürzter Baum, Dickicht, Sporenbusch, Sporenwolke, Riesenpilze, Morast, Wasser, Felsen, Gräber, offenes Grab, Statue, Brunnen, Wurzelwand, glatte Wand, Werktisch, Glastank, Glutspalte, Altar. Jedes Teil hat Tischersatz („Lila Filz oder Watte“, „Alufolie über Karton“).

Jede Map hat `tischplan` (Heldenstart, Feindzonen A/B/…, aufdeckbare Orte) und `tabu`-Wörter.

## 8. Features des Spielleiter-Tools (Reiter „Spielen“ und Umfeld)

Olympiade-Seite, hinter Login: `https://olympiade.duckdns.org/kartenschmiede`. Reiter: Karten, Datenbank, Gruppe, Szenarien, Regeln, **Spielen**.

- **Karten:** Generator mit Seltenheitsrahmen, Punkte-Formel, Duell-Simulator, Fähigkeiten-Datenbank (Preis nach Mindestwurf ×1 / 0,95 / 0,55 / 0,35), Export als Bild/Text.
- **Gruppe:** Helden-Lineups mit Budget, Wellengröße, Druck.
- **Szenarien:** Moosgrab-Maps mit Tischskizze, Spielleiter-Blatt, Folgen; **Zusatzmissionen** aus Schauplatz × Ziel × Komplikation mit Alarmstufe (Abschnitt 11); A4-Druckbogen.
- **Spielen:** Schrittkarte, Leistenleiste, Gegnerspalte mit Schadensknöpfen und Zustandsstufen, NPC-Fenster, Antwortwahl, Ereignis-Tasten, Rundenende-Regeln, Undo, Audio-Cues mit Upload, Spielstand speichern, Übernahme von Leisten, Entscheidungen, Beute und Sporenpunkten in die nächste Map, Lage-Fenster (Ziele, Flucht, Sonderregeln), Gelände-Legende, Sporenpunkte je Held.
- **Tasten:** Leertaste weiter, Backspace zurück, 1 bis 4 Antwort, R Runde, A Cue, S Stopp, Tab, + und − (Gegner), F und weitere map-spezifische Ereignis-Tasten, N NPC-Fenster, Esc.
- **Technik:** `spiel-motor.js` (ohne DOM, getestet), `spiel.js` (Oberfläche), Maps als JSON, Eintrag in `SPIELMODUS_MAPS` in `lib/kartenschmiede/seite.ts`. Server: Karten, Gruppen, Szenarien, Spielstände, Audio liegen unter `kartenschmiede/` im Volume `oly-data`. Überschreibschutz (409) und Papierkorb.
- **Ideen aus dem Konzept, nie beauftragt:** Spieleransicht auf zweitem Gerät, Szenario-Editor im Browser, Druck des Abendprotokolls.

## 9. Von der Mini zur Karte

Feste Regel (Chris, 13.10.): **Keine Karten auf Verdacht.** Jede Karte entsteht aus einer Mini, die Chris selbst bemalt hat und zeigt.

1. Chris schickt Fotos.
2. Daraus Größe, Ausrüstung, Pose und Farben lesen und eine Karte bauen (Fraktion, Prägung, Werte nach der Punkte-Formel).
3. Fehlt eine Fähigkeit, neu in `katalog.js` anlegen, Preis mit Preis-Check prüfen.
4. Bild-Prompt im Stil der Kartenschmiede schreiben (filmische Szene statt Mini-Optik, Hochformat 4:5, Geschlecht und Körperform der Mini, keine erfundenen Waffen, matte Oberflächen).
5. Karte plus Prompt in die Werkbank (`werkbank/<name>.json`, Status „wartet auf Bild“). Stand: „Pilzbrut von Moosgrab“ wartet, „Ritterin des Schwarzen Grals“ ist fertig.
6. Kommt das Bild: nach `assets/`, `BILDER`, `VORLAGEN`, Karte als JPG an Chris, Werkbank „fertig“, PR.

Werte bleiben, wenn eine Mini zu einer Rolle gewählt wird, nur Name und Bild passen sich an. Viele Gegner laufen noch mit Platzhalter-Vorlagen (Giftmade, Sporenhülle).

## 10. Audio (Suno)

- Pro Map kurze Cues (Map 1: 8, Map 2: 10, Map 3: 8, Map 4: 5, Map 5: 8). Style: deutsche dunkle Fantasy, gesprochen, ruhiger Erzähler, kein Gesang.
- **Jeder Track endet** mit `[Church Bell Toll]`, der Anweisung, wörtlich „Ihr seid am Zug.“, dann `[End]`. Nach jedem `[Pause]` und Geräusch-Tag den Sprecher-Tag neu setzen.
- **Audio sagt „ihr“**, nie Heldennamen. Keine Spoiler, keine Spielleiter-Geheimnisse, vor Abgabe einmal laut lesen.
- Cue-Texte von Chris immer wortgleich mit den `audio`-Einträgen der Map abgleichen.
- Cue-IDs: `0<Map>B-<n>` oder `<Map>-X<n>` (Extra), `BATTLE-1` (Kampfmusik, Schleife). Fehlt ein Track, spielt Chris live (`optional`).

## 11. Rezept für ein neues Szenario oder eine neue Kampagne

**A) Zusatzmission (schnell, im Generator):** Schauplatz wählen (Waldrand, Friedhof, Dorf und weitere in `SCHAUPLAETZE`), Ziel (Bergen, Rettung, Untersuchen, Nest ausräuchern, Halten, Durchbruch, Jagd), Nebenziel (Plündern, Spur sichern, Begleiten, Verbrennen, Verhören), Komplikation (Zeitdruck, Erschöpft, Unwetter, Reiche Beute, Versprengt, Unerwartete Hilfe, Flüstern), Schwierigkeit (Anfänger 25 % bis Legendär 100 %). Die **Alarmstufe** steigt je Runde um 1, nach getanem Hauptziel um 3; bei 6 Verstärkung und wütende Tabelle.

**B) Neue Map oder Kampagne (Handarbeit nach Muster `map1.json`):**

1. **Kern in drei Sätzen:** Ton, was ist die Uhr (Leiste), was ist das Geheimnis, wie endet es.
2. **Aufträge** (Haupt, Neben) ohne Spoiler. **Hauptziel, Nebenziel, Spezialregel, Belohnung, Folgen, Spielleiter-Hinweis** (Format, das Chris mag), pro Teil ein Blatt: Auslöser, was sie sehen, Aktionstabelle, „weiter, wenn …“.
3. **Leisten** festlegen: Kampagnen-Leiste (Atemzug-Prinzip: etwas Großes rückt näher, jeder Strich legt unauffällig Gelände) plus eine Map-Leiste als Uhr (Sporenuhr, Lärm, Geduld, Glut). Schwellen mit Vorlesetext und `gmNotiz`.
4. **Flags und Folgen:** Jede Wahl setzt Flags (`wirktIn` nennen), `beimStart` der Folgemap liest sie. Verzweigungen binden vor Boss und Ende wieder zusammen.
5. **Gegner** nach Budget (340 Heldenpunkte, 25/50/75/100 %), `skaliert` oder `verstaerkung`; Boss mit eigenem Zustand, Todestext, Beute. Nachschub am Rundenende als Uhr.
6. **Verhalten:** ruhig bis Auslöser, dann wütend (`wuetendWenn`).
7. **Figuren (NPC)** mit Stimme, Motiv, Kernsätzen, „weiß nicht“, „wenn sie fragen“.
8. **Gelände und Tischplan:** nur Teile aus `GELAENDE`, Feindzonen, Heldenstart, aufdeckbare Orte.
9. **Rundenwurf** („Was regt sich …?“) als optionale Stimmungstabelle.
10. **Audio:** Cue-Liste mit Auslöser, Texte nach Abschnitt 10.
11. **Tabu-Wörter** und Spoiler-Test pflegen (Station, Labor, Soldat, Myzel, Marine, Forschung, Experiment, Thousand, Rubric, Sorcerer, Reaktor; je Kampagne eigene Liste).
12. **Einbauen:** JSON unter `kampagnen/<name>/mapN.json`, in `SPIELMODUS_MAPS` eintragen, Balancing-Test und Zufallsläufe (Kette der Maps) grün, Doku als `docs/design/<name>-*.md` (CI-Weiche).

**Prüfen vor jedem PR:**
```sh
npx vitest run tests/kartenschmiede.test.ts
npx eslint --quiet apps/kartenschmiede lib/kartenschmiede tests/kartenschmiede.test.ts --ignore-pattern "apps/kartenschmiede/vendor/**"
npx tsx scripts/kartenschmiede-eigenstaendig.ts /tmp/ks.html
```

**Gestaltungsprinzipien, die sich bewährt haben:** eine Uhr statt Zeitlimit; die Welt antwortet auf Lärm, Namen und Trödeln; Entscheidungen haben Folgen in späteren Maps, aber ohne neuen Pfad; Rollenspiel-Maps (2) und Kampf-Maps (1, 3) wechseln sich ab; Boss mit Mechanik, nicht nur Lebenspunkten; jede Map hat mindestens ein Fundstück, das später gelesen wird; Erzählen vor Aufbauen.

## 12. Feste Entscheidungen und offene Punkte

**Fest (nicht neu verhandeln):** keine feste Heldengruppe (Cues sagen „ihr“); gleiche Regeln für alle Spieler; keine Spoiler; Rollen in der Kartenschmiede nur Held und Gegner; Gegner Postkarte quer, Helden A4; Stufe 25/50/75/100 %; Deckung +1; 4 Aktionswürfel, Fähigkeitsstufen 0 bis 3; LP statt Zäh; Rast nach OPR; Kampagnenbibel nur lesen.

**Offen (nichts davon ist entschieden, vor Änderung Chris fragen):**
1. Cue-Texte 01B-4A „Die Frau aus den Wurzeln“ (nur bei Suno) und 01B-5 „Was von ihr blieb“ (nur Notiz in `map1.json`).
2. Pilzbrut-Bild in der Werkbank.
3. Minis für die Rollen (Gegnerliste, Spalte Miniatur); Karten erst nach Fotos.
4. **Bossphasen** (zwei Phasen, etwa ab halben LP): Chris 08.11. „im Hinterkopf“, erst bei ohnehin überarbeitetem Boss.
5. Alte Fragen vom 13.10.: Boss-Modus, Aktionswürfel zugleich als Zauberwurf, Befallene mit 3 und 2 Würfeln, Preise einiger Fähigkeiten (Wunden heilen, Lebensentzug, Nanoregeneration, Heilendes Licht, Psi-Blitz, Rudeljäger).
6. Begriffe **Treffen, Rüstung, Figuren** und die **Befall-Regel** sind unbestätigt. „LP“ und „Nah/Fern“ sind entschieden.
7. Ob nach Moosgrab eine zweite Kampagne kommt.
8. Ob Mutter Hedda die Dorfälteste ist und so heißt (Annahme, Kommentar im Doc).
9. Spieleransicht, Szenario-Editor, Abendprotokoll-Druck (Ideen, nie beauftragt).

## 13. Arbeitsweise und Fallstricke

- Sprache mit Chris: Deutsch. **Empfehlung statt Optionenliste.** Befehle für ihn ohne `#`-Kommentar (zsh).
- Kartenschmiede- und Moosgrab-PRs mergen bei grüner CI; der Server baut jeden `main`-Commit selbst. PRs anderer Sessions nicht anfassen. `package-lock.json` und `next-env.d.ts` nicht mitcommitten.
- Live-Test auf dem Server mit Benutzer **Franky** (Passwort bei Chris, nie ins Repo). Eigene Test-Spielstände danach löschen (`DELETE /api/kartenschmiede/spielstaende/<id>`, nur `gespeichertVon: "Franky"`), Chris' Spielstände nie anfassen.
- Kampagnenstand mit Chris' Live-Abenden abgleichen; seine In-Game-Meldungen liegen auf dem Branch `bug-reports`.
- Ein Push nur mit Kartenschmiede-Dateien fährt nur den Kartenschmiede-CI-Job; eine einzige Datei außerhalb startet die volle CI.
