# Kommentar-Bausteine: Stilregeln für Gorrak und Vex (Fable, 12.12.)

Stand: **Stilprobe, erste Lieferung, noch nicht von Chris abgenommen; vertont (Gorrak, Vex), Tonalität seit 12.12. gekoppelt.** Bezug: `docs/design/spiel-bibel.md` (Kern, Ton, Kommentatoren). Daten: `data/kommentar/bausteine-zeitfahren.json` (27 Ereignisse, 144 Zeilen, 10 Wechselreden) und `data/kommentar/bausteine-allgemein.json` (13 Ereignisse, 53 Zeilen). Wer neue Zeilen schreibt, hält sich an diese Seite.

## Die eine Prüfung

**Laut sprechen. Würde ein deutscher Sportkommentator das genau so ins Mikro sagen?** Wenn man beim Sprechen stolpert oder der Satz nach Untertitel klingt, wird er umgeschrieben. Der Witz kommt danach, nie davor.

## Länge und Form

- **2 bis 8 Wörter sind der Normalfall, 14 die harte Grenze.** Ein Platzhalter zählt als ein Wort. `max_dauer_s` ist die Obergrenze für die Tondatei; ist die Aufnahme länger, wird der Text gekürzt, nicht das Tempo erhöht.
- **Ganze, sprechbare Sätze.** Kurze Ausrufe sind erlaubt, wenn man sie wirklich ruft („Bestzeit!“, „Die Tür ist zu!“). Telegrammstil ist es nicht.
- **Ein Gedanke je Zeile.** Erst die Sache, dann höchstens eine Pointe. Die Pointe steht am Ende.
- **Die Zeile muss ohne Bild stimmen und zum Ereignis passen.** Keine Zahlen, die die Simulation nicht liefert („zwölf Sekunden zurück“), kein „er“ oder „sie“ für Spieler (der Kader ist gemischt): Imperativ, „da“, „jemand“, „wer“ oder der Namensruf.
- **Platzhalter nur als eigener Ruf am Satzrand:** `{name}!`, `{team}!`, `{etappe}.`, `{zeit}!`. Der Ruf ist eine eigene Tondatei, der Rest ein fertiger Satz (Bibel: Namen nie Wort für Wort zusammensetzen). Deshalb nie gebeugt, nie mit Artikel, nie mitten im Satz. `{zeit}` nur sparsam: Zahlen gehören in die Einblendung.
- **Emotionsmarke** (`excited`, `angry`, `deadpan`, `sad`, `theatrical` oder keine) steht im Feld `emotion` und wird beim Vertonen als `(marke) ` vor den Text gesetzt. Nur setzen, wenn der Satz sie trägt; die Hälfte der Zeilen kommt ohne aus.
- **Fachsprache des Sports benutzen**, sie ist der halbe Ton: „Jetzt geht's in den Berg“, „der Mann mit dem Hammer“, „die Tür zumachen“, „auf dem Zettel haben“, „die Zeit, die es zu schlagen gilt“.

## Die beiden Stimmen

| | Gorrak Schädelspalter | Vex Nightshade |
|---|---|---|
| Wer | Ork, Mitte 50, früher selbst in der Arena, verbittert | Dunkelelfe, zynisch, hellwach |
| Redet wie | laut, kurz, Befehle und Urteile; duzt alle („Aufstehen!“, „Bringt Verbandszeug mit“) | ruhig, trocken, höflich im Ton und gemein im Inhalt; siezt das Publikum |
| Liebt | Härte, Risiko, saubere Fouls, den Berg | fremdes Scheitern, Geld, Wetten, den Blick hinter die Kulisse (Verträge, Schiri, Doping, Manager) |
| Witz | meint alles ernst; komisch ist, wie ernst | Understatement, Nachsatz, wörtlich genommene Redensart |
| Marke | „'87 …“, immer eine absurd brutale Erinnerung, höchstens eine je Spiel | „Schön.“, „Widerlich.“, „Oh.“ als trockener Schluss |
| Emotion | `excited`, `angry`, selten ohne | `deadpan` oder ohne, selten `sad` |

**Reibung:** Gorrak liefert die Vorlage, Vex den Konter. Vex gewinnt die Wechselrede, Gorrak merkt es nicht. Vex macht sich über Gorraks Geschichten lustig, nie über sein Alter an sich.

## Gut und schlecht

| Schlecht | Warum | Gut |
|---|---|---|
| „Amber trifft. Facecloak fällt. Überraschung: niemand.“ (von Chris abgelehnt) | übersetztes Englisch („Surprise: no one“), Telegramm | „Das war der Favorit. Betonung auf war.“ |
| „Er ist am Berg zusammengebrochen wie ein Kartenhaus im Sturm.“ | schiefes Bild, zu lang, „er“ | „Da war er, der Mann mit dem Hammer.“ |
| „Das macht keinen Sinn, aber am Ende des Tages zählt die Zeit.“ | Anglizismen als Füllsel | „Angekommen ist angekommen. Mehr Gutes fällt mir dazu nicht ein.“ |
| „Sturz. Schmerz. Ende.“ | sagt niemand so | „Gestürzt. Der Boden war heute einfach schneller.“ |
| „Früher war mehr Lametta, da gab es noch echte Kerle.“ | Altherrenspruch, passt zu jedem Ereignis | „Tot wär besser gewesen. Tote stehen nächste Woche wieder auf.“ |
| „{name} hat den Lauf von {team} gerettet.“ | Name mitten im Satz, lässt sich nicht aus Rufen bauen | „{name}! Bestzeit. Ab jetzt wird gezittert.“ |
| „Haha, voll auf die Nase, der Tollpatsch!“ | flach, Kommentator lacht über den eigenen Witz | „Mit dem Gesicht gebremst. Auch eine Technik.“ |

## Ton und Tabus

- **Schwarzer Humor aus der Welt des Spiels:** Verletzungen, Fouls, Bestechung, Doping, Verträge, Sanitäter, Tote, die wieder aufstehen. Vorbilder Blood Bowl, Deadpool, South Park.
- **Kein Rassismus, kein Sexismus, keine Witze über Herkunft, Körper oder Behinderung.** Auch nicht „unter Fantasy-Völkern“: Gorrak darf über Orks reden („bei uns zu Hause“), aber kein Volk wird als dumm, faul oder minderwertig vorgeführt.
- **Kein Boomer-Humor:** keine Ehefrau-, Schwiegermutter- oder Großmutter-Sprüche, kein „früher war alles besser“ ohne eigene Pointe. Gorraks „'87“ ist eine Figur, kein Freibrief.
- **Kein Denglisch, keine Lehnübersetzung** („macht Sinn“, „am Ende des Tages“, „nicht wirklich“, „Überraschung: niemand“). Sportwörter, die jeder Kommentator benutzt, bleiben (Derby, Comeback, Sprint, Foul).
- **Kein Breakdance beim Breaking** (das ist Folter), keine Zeitlupen-Sprüche (es gibt keine Zeitlupe).
- **Keine Emojis, keine Lautmalerei-Ketten, kein Lachen im Text.** Ein „Platsch!“ ist die Ausnahme.
- **Nichts doppelt:** jede Pointe einmal in der ganzen Bibliothek, auch über Disziplinen hinweg. Die Wiederholungssperre im Spiel ersetzt das nicht.

## Tonalität: Name und Satz klingen gleich (Chris, 12.12.)

Anlass: Ein freudiger Aufschrei „{name}!“ und danach „Der ist gerade am Berg gestorben“ passt nicht. **Regel: Die Stimmung der Namensaufnahme ist die Stimmung des Satzes.** Der Name kommt immer in der Fassung, die zur Satzstimmung gehört, nie pauschal als `ruf`.

Jede Zeile trägt drei Felder: `emotion` (Fish-Marke für den Satz), `stimmung` (Grundstimmung, lesbar) und `name_fassung` (welche Namensaufnahme das Spiel davorsetzt; `null`, wenn die Zeile keinen `{name}`- oder `{team}`-Ruf hat). Das Spiel liest `name_fassung` und holt die Datei `<slug>-<fassung>.ogg` aus `public/audio/kommentar/namen/` (Index `namen/index.json`), derselbe Sprecher wie der Satz.

| Satzstimmung (`stimmung`) | Fish-Marke (`emotion`) | Namensfassung Spieler | Namensfassung Teams | Wann |
|---|---|---|---|---|
| begeistert | `excited` | `ruf` | `ruf` | Bestzeit, Überholen, Bergspezialist, Zielsprint, Außenseiter vorn, Comeback, Fan-Liebling |
| spoettisch (spöttisch, schadenfroh) | `deadpan` | `spott` | `spott` | Sturz, Baden, Einbruch am Berg, Favorit patzt, abgeschlagen, Schmutz, Bestechung |
| sachlich (neutral, trocken, ruhig) | keine | `ruhig` | `ruhig` | Füller, Ansagen, Zwischenzeit, Ergebnis, trockene Feststellungen |
| empoert | `angry` | `ruf` (Ersatz, eigene Fassung `wuetend` für Spieler bei Bedarf nachbestellen) | `wuetend` | Foul, Behinderung, Schiri, Zeitstrafe, Zorn über Leistung |
| traurig (mitleidig, enttäuscht) | `sad` | `enttaeuscht` (neu seit 12.12., alle 439 Kaderspieler) | `enttaeuscht` | Verletzung, knapp verloren, Lauf vorbei |
| theatralisch | `theatrical` | `ruf` | `ruf` | nur Gorrak in Wechselreden |

**Leitfragen beim Zuordnen:**
- Was ist dem Spieler gerade passiert? Gutes (Bestzeit, überholt, geklettert) = begeistert. Schlechtes durch eigenes Zutun (Sturz, Einbruch, Patzer des Favoriten) = spöttisch. Schlechtes ohne Schuld (Verletzung) = traurig. Ungerechtes (Pfiff, Foul) = empört. Nur Feststellung = sachlich.
- Den Namen und den Satz nie in entgegengesetzten Stimmungen setzen. Zeilen, deren Pointe vom Kontrast lebt, trägt der Satz allein; der Name davor bleibt in der Satzstimmung.
- Wer eine neue Zeile schreibt, setzt `emotion`, `stimmung` und `name_fassung` zusammen. `name_fassung` folgt aus `stimmung` laut Tabelle, nicht umgekehrt.
- Füller und Ansagen ohne Name sind `sachlich`; Zeilen mit `{etappe}` oder `{zeit}` haben kein `name_fassung` (eigene Rufe, noch nicht vertont).
- Gorrak ist vom Charakter her oft `angry` oder ohne Marke, Vex `deadpan` oder ohne; bei Schadenfreude zählt der Inhalt der Zeile, nicht die Gewohnheit des Sprechers.

**Stand 12.12.:** 37 Emotionsmarken angepasst (Sätze neu vertont), Texte unverändert. Alle `{name}`/`{team}`-Zeilen tragen `name_fassung`. Spieler-Fassung `enttaeuscht` für die 439 Kaderspieler neu (Branch `claude/namen-fassung-ergaenzt-12-12`); der Pool mit 2.545 weiteren Spielern hat sie noch nicht.

## Stand 13.12.: Spott ohne Vor-Lacher, Wow-Momente und Aufreger

- **Spott klingt jetzt mit `(deadpan)` statt `(sarcastic)`** (Chris nach Hörprobe 13.12.): 65 Sätze und die Spott-Namen von 439 Kaderspielern und 32 Teams, beide Stimmen, neu vertont. Der Pool (2.545 Spieler) hat noch die alte Spott-Fassung. Tempo 1,0 (so wie in der Hörprobe), die Aufnahmen sind dadurch etwas länger als die alten; `max_dauer_s` der betroffenen 22 Zeilen wurde auf die gemessene Dauer angehoben.
- **Neue Ereignisse:** `allg_wow` (aufgeregter Wow-Moment, Marke `excited`, Namensfassung `ruf`) und `allg_aufreger` (empört, Marke `angry`, Namensfassung `wuetend`), je 6 Zeilen Gorrak und Vex. Dazu 12 neue Vex-Zeilen in bestehenden Ereignissen (6 aufgeregt, 6 empört), weil Vex bisher fast nur spöttisch oder trocken sprach.
- **Namensfassung `wuetend` gibt es jetzt auch für die 439 Kaderspieler** (878 Dateien); für den Pool noch nicht.
- **Lautstärke (Chris 13.12.):** alle Satz- und Namensaufnahmen sind auf −19 LUFS (integriert) angeglichen, Spitze begrenzt auf −1,5 dBFS; Messung mit ffmpeg `ebur128`, Streuung danach unter ±1 LUFS für 29 von 4.963 Dateien ausgenommen (sehr kurze, spitze Namen, bis −23 LUFS). Neue Aufnahmen immer mit denselben Werten angleichen; Laute (`laute/`) sind nicht angeglichen. Der Pool auf `kommentar-audio-pool` ist noch nicht angeglichen.
- Vertont mit `scripts/kommentar-vertonen.py` (Auftragsliste rein, fertige Opus-Dateien raus).

## Stand 13.12. (abends): Füller und Hallensprecher

- `data/kommentar/bausteine-fueller.json` (67 Zeilen): Füller `fue_zwischenstand`, `fue_fuehrung`, `fue_platzierung`, `fue_rueckblick_sturz`, `fue_rueckblick_foul`, Wortwechsel `allg_wechselrede` (11 Paare), Hallensprecher `hs_silas_ansage`, `hs_silas_ende` (Silas, Marken `(excited) (theatrical)`), `hs_dj_spot`, `hs_dj_ansage` (Werbesprecher, Stimme „Classic Radio DJ“). Sprecher `silas` und `dj` stehen jetzt im Index.
- Erfundene Marken der Spots (nicht doppelt verwenden, nicht mit echten Sponsoren des Spiels vermischen): Zahnarztpraxis Doktor Hackebeil, Sargtischlerei Eisenholz, Trollbräu, Heiltrank Express, Wettbüro Goldzahn, Sanitätsdienst Ruhepuls, Hexenküche Morgengrauen, Rüstungshaus Dornfeld; Radiosender „Radio Olympiade“. „Dr.“ nie ausgeschrieben lassen (die Stimme liest es falsch): „Doktor“.
- Sprachprüfung durch einen getrennten Prüfer (Opus): 31 von 67 Zeilen geändert (Lehnübersetzungen, Doppelungen mit der alten Bibliothek, ein Witz über den Körper gestrichen). Die Prüfung findet vor jedem Vertonen statt.
- Vertont mit `scripts/kommentar-vertonen.py` (Lautheit jetzt eingebaut: −19 LUFS, Gain höchstens ±14 dB, `alimiter` mit `level=0`; Messung neuer Dateien −20,0 bis −18,9 LUFS). Index und Dateien: `scripts/kommentar-fueller-bauen.py`.

## Für die nächste Lieferung

- Je Ereignis 4 bis 6 Varianten, etwa hälftig auf beide Figuren. IDs: `<ereignis>__<sprecher>_<nr>`, Ereignisse je Disziplin mit Kürzel (`zf_…`), übergreifend `allg_…`.
- Wechselreden: zwei Zeilen mit gleichem `paar`, `folge` 1 und 2, nur in ruhigen Phasen, nie getrennt abspielen.
- Offen: Spezialzeilen aus der Bibel (dritter Titel), die übrigen 19 Disziplinen, Sprechtexte für `{etappe}`- und `{team}`-Rufe (`docs/design/aussprache-regeln.md`), sprachliche Abnahme durch Chris vor dem Vertonen.
