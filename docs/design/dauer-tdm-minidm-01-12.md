# Dauer: TDM als Serie, Mini-DM offen (01.12.)

Chris, 30.11./01.12.: Ein Match dauert beim vollen Kader (6) **3 bis 5 Minuten, Ziel etwa 4**; mit weniger Spielern ist es entsprechend kürzer und wird nicht gestreckt; das Tempo bleibt natürlich und überall
gleich, keine Zeitlupe. Ausgangslage: `docs/design/spieldauer-alle-formate-30-11.md` (Messbefund), Muster: `docs/design/dauer-nach-kadergroesse-30-11.md` (`dauerRegel`).

**Stand:** TDM ist gebaut und abgenommen (Abschnitte 1 bis 7). **Mini-DM ist seit 06.12. gebaut und abgenommen: `docs/design/dauer-minidm-01-12.md`** (Abschnitt 8 unten ist der ursprüngliche Befund und Vorschlag).

## 1. Was gebaut ist (TDM)

Das Gefecht „Kampf bis zum Ende“ (`tdmGefecht`, Buchung über `spieleTdmGefecht()`) wird zur **Serie aus drei bis fünf Gefechten** (Motor `TDM_SERIE` in `public/mockups/battle-mode.engine.js`):

| | |
|---|---|
| Gefechte | **mindestens drei, höchstens fünf** (`TDM_SERIE.gefechte:3, maxGefechte:5, minTakte:60`). Ab dem dritten folgt ein weiteres Gefecht, solange die Serie unter **60 Takten** liegt (Kantersiege enden in wenigen Takten und dauerten sonst unter drei Minuten) oder der Gefechtstand gleich ist (bei 2:2 entscheidet das fünfte). Es wird nie vorzeitig abgebrochen (kein „2:0 und Schluss“). Liga: 61 % der Serien haben 3, 26 % 4, 13 % 5 Gefechte. |
| Karten / Startaufstellungen | Gefecht 1 **Linien** (wie bisher), Gefecht 2 **Weite Linien** (mehr Anlauf, breiter gefächert), Gefecht 3 **Keil** (Mitte vorn, Außen zurück); Gefecht 4 und 5 wiederholen Linien und Weite Linien (mit eigener Saat). Beide Seiten stellen sich gleich auf (`kzwStartTdm(…, variante)`). Eigene Saat je Gefecht (`saat + i × 104729`); das erste Gefecht ist mit der alten Saat identisch. |
| Wertung | **gewonnene Gefechte**, bei Gleichstand die K.o.-Bilanz (über alle Gefechte), gleich auch dort: Unentschieden. Ein einzelnes Gefecht hat immer einen Sieger (`bfPodPlatzierungAus`); der Seitenstand der Buchung ist nie gleich, weil bei 2:2 das fünfte Gefecht folgt (die K.o.-Bilanz bleibt der Rückfall). |
| Seitenstand der Buchung | `seiten` von `spieleTdmGefecht` = **gewonnene Gefechte** (3:0, 2:1, 4:1, 3:2 …), nicht mehr die K.o.s. |
| Wert je Kämpfer | Anteil am Gesamtbeitrag **über alle gespielten Gefechte** (Summe der Roh-Beiträge, auf 100 normiert). |
| Tafel | nach jedem Gefecht außer dem letzten eine Zwischenstand-Karte (kompakte Karte unten links wie bei den Bühnen: „Nach Gefecht n“, Stand in Heim-/Gastfarbe, „Gleich: Gefecht n+1 · Aufstellung“; die Gesamtzahl wird nicht vorweggenommen) und eine Ticker-Zeile. **Die Uhr steht**: `t` läuft nicht, alle Figuren stehen. Dauer 3 Sekunden Wanduhr (`tafelWand`). |
| Anzeige | Phase „läuft · Gefecht 2 (3 bis 5)“, große Zahl = Gefechtstand („2 : 1“, Beschriftung „Gefechte“), HUD-Spielerkarten laufen über die ganze Serie (Anteil über alle bisherigen Gefechte, am Ende der gebuchte Wert), HUD-Seitenstand = Gefechtstand. Jedes Gefecht beginnt mit Anmarsch aus den Aufbauplätzen. |
| Tempo | `TDM_SERIE.dehnung = 1,5` (ein einzelnes Gefecht läuft weiter mit `ZEIT_DEHNUNG.tdm = 1,88`). Nur Anzeige. **Gemessen** (`scripts/miss-tempo-je-disziplin.mjs tdm basketball hockey --fenster=60 --ohne-dauer`, Figurenhöhen je Sekunde der bewegten Figuren, Tempo 1x): Dehnung 1,5: Laufen 2,48, Mittel 1,32, p95 3,19, bewegt 39 % der Bilder; Dehnung 1,88: Laufen 2,55, Mittel 1,17, p95 2,94, bewegt 34 %. Zum Vergleich Hockey 2,04 / 1,90 / 2,83 und Basketball 3,87 / 3,70 / 5,70. Beide liegen im Band 1 bis 3 (Laufen); 1,5 hält die Figuren länger in Bewegung (Mittel 1,32 statt 1,17) und liegt damit näher an den anderen Kampf-/Feldspiel-Disziplinen, die Spitze (p95) liegt knapp über 3. Die Serie behält 1,5. |

`tdmGefecht(seiten, saat, jeSeite)` ist jetzt die Weiche (Serie oder `tdmGefechtEinzel`, das alte Gefecht mit Startvariante 0); alle Aufrufer (Buchung, Sonden, `build()`) bekommen dadurch dieselbe Rechnung, gezeigt = gebucht
ohne zweite Kopie. Rückgabe der Serie: dieselben Felder wie ein Gefecht (`teams`, `kaempfer`, `takte`, …) plus `gefechte` (die drei Protokolle) und `siege`.

## 2. Stempel: neue Stufe `neu2`, bestehende Stempel bleiben

`seasonState.dauerRegel = { seasonId, regel }` kennt jetzt **drei Stufen**:

| Stufe | Wirkung |
|---|---|
| `alt` | Stand vor dem 30.11. |
| `neu` | Stand vom 30.11.: Showcase, Speed-Schach, Eiskunstlauf, Fechten, Tennis nach Blöcken; **TDM ein Gefecht** |
| `neu2` | `neu` plus **TDM als Serie** (und weitere Disziplinen derselben Stufe: `DAUER_NEU2_DISZIPLINEN`, hier nur `tdm`) |

- **Bestehende Spielstände:** ein gültiger Stempel `neu` bleibt bis zum nächsten Saisonwechsel (gebuchte Spieltage und die laufende Saison ändern sich nicht); der Saisonwechsel stempelt neu aus dem Schalter, also `neu2`.
  Neues Spiel: ab Saison 1 `neu2`. Eine begonnene Saison ohne Stempel bleibt `alt`, wie bisher.
- **Abstimmung mit dem parallelen Agenten (Breaking, I-Spy):** gemeinsame Stufe `neu2`. Wer eine Disziplin in diese Stufe legt, trägt sie in `DAUER_NEU2_DISZIPLINEN` (`lib/resolve/dauer-nach-kadergroesse.ts`) ein und wertet im Motor `dauerRegel()==="neu2"`
  (Vorgabe ohne Umschlag ist `neu2`, `dauerBloecke(...)` kennt `alt|neu|neu2`). Die Änderungen dieser PR sind je Disziplin getrennt (TDM-Funktionen `tdmSerie*`, `kzwStartTdm`, Replay `tdmReplay*`, Fingerabdruck `TDM-EINZEL`, Datei `tests/dauer-tdm-01-12.test.ts`).
- **Schalter** `OLY_DAUER_REGEL` (nur Server, compose/`.env.example`/Dockerfile/`oly-image.yml` stehen schon): nicht gesetzt oder `neu2`/`an` = neue Saisons `neu2`; **`neu` = neue Saisons wie 30.11. (Rückweg ohne TDM-Serie)**; `alt` = vor dem 30.11.;
  `aus-sofort` = Notbremse, jeder Rechenweg rechnet sofort `alt`. Messhebel: `window.__arena.dauerBloecke("alt"|"neu"|"neu2"|null)` und `window.__arena.tdmSerie(true|false|null)` (Serie unabhängig von der Regel).
- **TDM-Serie nur mit der neuen Kampf-Regel** (`kampfRegel` `neu`): die alte Zielwahl rechnet ein Gefecht (Notbremse, `TDM-GEFECHT-ALT` bleibt byte-gleich). `dauerWirksam()`/`dauerAnkerVariante()` und der Motor (`tdmSerieAktiv`) fragen dieselbe Bedingung.
- **Kader-Umschlag:** `formatByDisciplineId.dauer` reist jetzt auch für TDM (immer, nie weggelassen; sonst würde der Motor auf seine Vorgabe `neu2` fallen). Eingabe-Hash: TDM trägt `dauerRegel` nur in `neu2` (alte Hashes bleiben gültig).
  Umschlag-Tests: `tests/kampf-tdm-minidm-28-11.test.ts` (`{ kampf: "neu", dauer: "neu2" }`), `tests/climbing-format.test.ts` laufen grün. Keine neuen Build-Args (die Variable gab es schon).

## 3. Anker (PP, C2, E1)

- **PP/C2:** `data/generated/dauer-wert-faktor.json` hat jetzt `faktoren.tdm` (je k die Quantile p1..p99,5 des Anteils bei einem Gefecht `qAlt` und bei der Serie `qNeu`; Skript `scripts/miss-dauer-tdm-anker.mjs --schreibe`).
  Der Serien-Wert wird über dieselbe Quantil-Abbildung auf die Skala der Referenz (`tdm-pps-referenz.json`, C2-Anker) zurückgeführt wie bei den Bühnen (gezeigt = gebucht, HUD-Erwartung `arenaPpsQuantile` ebenso).
  Serie (3 bis 5 Gefechte): p50 des Anteils ×1,19 bis ×1,25, p99,5 ×0,97 bis ×0,99 (die Summe über mehrere Gefechte streut weniger).
- **Prüfung** (`npx tsx scripts/werte-dauer-tdm-anker.ts`, anderer Saatstrom 4242424): PP-Mittel und p90 der Spieler bei einem Gefecht gegen die Serie mit Faktor, alle fünf k innerhalb der Toleranz („ANKER STIMMEN“):

  | k | PP-Mittel 1 Gefecht / Serie | p90 1 Gefecht / Serie |
  |---|---|---|
  | 2 | 0,32 / 0,31 | 0,98 / 0,98 |
  | 3 | 0,38 / 0,37 | 1,19 / 1,18 |
  | 4 | 0,61 / 0,60 | 1,72 / 1,74 |
  | 5 | 0,89 / 0,88 | 2,27 / 2,25 |
  | 6 | 0,96 / 0,95 | 2,40 / 2,43 |

- **E1:** der Seitenstand der Serie hat wenige Stufen (3:0, 2:1, 4:1, …; 3:0 in rund 46 %). Wie bei Zeitfahren (1:0) nimmt E1 dann den **Leistungsabstand** der Seiten (mittlere C2-PP Sieger minus Verlierer):
  neuer Anker `disziplinen.tdm.duellSerie` in `data/generated/ergebnis-skala-kalibrierung.json` (`margeQuelle: "leistung"`, Knoten je k, Leistungs-Anker aus den Seiten-PP; `scripts/werte-dauer-tdm-anker.ts --schreibe`),
  Variante `serie` (`PodAnkerVariante`, `dauerAnkerVariante()`, gewählt in `legacy-matchday-resolve-engine.ts`). `duell` bleibt für den Einzelgefecht-Spieltag. Die E1-Ergebnisse der Serie (z. B. 7 : 4) hängen damit am Leistungsabstand,
  nicht an der Gefechtzahl. Nicht gegen einen Ligalauf geprüft (nur Kader-Familie).

## 4. Dauer, rho, Pp bei k=6 (und Stichprobe k=2)

Dauer = Wanduhr (`scripts/miss-spieldauer-gebucht.mjs`, virtuelle Uhr, enthält die Tafeln) bzw. Sechzigstel (Median der Saaten 1/7/42), Tempo 1x. Gemessen an der Messpaarung des Vorgängers (vier echte Kader der Kader-Familie, k Spieler je Seite):

| k | Dauer vorher (s) | Dauer nachher (s) | 60stel je Saat 1 / 7 / 42 |
|---|---|---|---|
| **6** | 95 (60stel 96) | **280** (60stel 284) | 284 / 284 / 256 |
| 5 | 80 | 214 | 214 / 186 / 216 |
| 4 | 76 | 212 | 212 / 178 / 222 |
| 3 | 64 | 220 | 224 / 216 / 220 |
| 2 | 76 | 186 | 182 / 186 / 214 |

Band bei k=6 (220 bis 280, Chris 180 bis 300): **280 s, im Band**. Kleinere k sind kürzer (nicht gestreckt: ein Gefecht dauert bei weniger Kämpfern kürzer, die Serie bleibt bei drei Gefechten). Vorher war TDM bei jedem k deutlich unter drei Minuten.

**Streuung über die Liga (`scripts/miss-dauer-tdm-liga.ts`):** ein Gefecht dauert, bis ein Team ausgeschaltet ist, also hängt die Länge am Stärkeabstand der Paarung; die Messpaarung (zwei Top-Teams) ist ein eher langer Fall.
Alle 256 Paarungen (jede zweite der 496) der 32 Teams der Spielstand-Kopie, k=6, zwei Wiederholungen. Mit fester Serie aus drei Gefechten lag die Dauer bei p10 129 / Median 193 / p90 295 s (Mittel 206, 48 % im Band 180 bis 300). Deshalb 3 bis 5 Gefechte
mit Schwelle 60 Takte (60 / 80 / 100 Takte probiert: 80 lässt p10 bei 218 und p90 bei 302, 100 erst bei 348):

| | Takte p10 / p25 / p50 / p75 / p90 | Mittel | Dauer (s) |
|---|---|---|---|
| ein Gefecht | 14 / 17 / 22 / 29 / 38 | 24,0 | vorher (Dehnung 1,88): p10 50, p50 76, p90 127, Mittel 82 |
| Serie, fest 3 Gefechte | 43 / 52 / 68 / 93 / 108 | 73,1 | p10 129, p25 152, p50 193, p75 257, p90 295, Mittel 206 (48 % im Band) |
| **Serie, 3 bis 5 Gefechte (60 Takte)** | 62 / 66 / 74 / 93 / 108 | 80,8 | **p10 183, p25 193, p50 213, p75 257, p90 295, Mittel 230, 83 % im Band 180 bis 300** (Dehnung 1,5) |

Rest-Streuung: lange Gefechte (p90) bleiben bei ~295 s; ein Kantersieg mit fünf kurzen Gefechten liegt um 180 s.

rho je Gefecht/Serie, Median über 30 Paare × 4 Wiederholungen, zwei Saatströme (`miss-tdm-gefecht-abnahme.mjs 4 --je-seite=2..6 --node`, `OLY_FORM_MODUS=echt`; `--serie=aus` rechnet ein Gefecht):

| k | ein Gefecht (vorher) Strom 0 / 10 Mio. | Serie (nachher) Strom 0 / 10 Mio. |
|---|---|---|
| 2 | 0,871 / 0,852 | **0,907 / 0,912** |
| 3 | 0,860 / 0,849 | **0,910 / 0,894** |
| 4 | 0,849 / 0,852 | **0,907 / 0,891** |
| 5 | 0,830 / 0,837 | **0,895 / 0,876** |
| 6 | 0,859 / 0,845 | **0,901 / 0,896** |

Kopfwert `disziplinProbe` (`miss-alle-disziplinen.mjs --node 24 tdm`): rho je Spiel **0,930** (Spannweite 0,038, vorher 0,910), Saison 0,958 (vorher 0,944). `rhoJeSpiel` in `data/generated/disziplin-abnahme.json` und `HUD_RANGTREUE_JE_SPIEL.tdm` stehen gemeinsam auf 0,93.
Star auf Rang 1: 80 bis 87 %, Paare mit ≥ 15 Eignungspunkten Abstand: 95 bis 97 % richtig. Mehr Ereignisse helfen hier, weil die Serie die Verlässlichkeit hebt (ein Gefecht entscheidet nicht mehr allein).

Pp-Abweichung (Budget-Methode, `--nur-pp --pp=48`, zwei Saatströme):

| k | vorher Strom 0 / 10 Mio. | nachher Strom 0 / 10 Mio. |
|---|---|---|
| 2 | – | 13,6 / 13,5 |
| 3 | 13,3 / 16,2 | 14,2 / 15,2 |
| 6 | 13,0 / 12,9 | **12,5 / 12,5** |

Alle unter dem Optimum 15 (Pflichtschranke 25).

## 4a. Kantersieg-Dauer (06.12.)

**Messung** (`scripts/miss-dauer-tdm-liga.ts`, 32 Teams der Spielstand-Kopie, 256 Paarungen x 2, Dauer = 1,5 x (3 Sim-s Anmarsch je Gefecht + 1,7 je Takt) + 3 s je Tafel): Die 80 s aus dem Backlog waren der Stand vor der Serie. Mit Deckel 5 Gefechte lagen 8 bis 10 % der Serien unter 180 s (k=6: 41 von 512, k=2: 50, k=4: 53), das Minimum bei 134 bis 142 s. Kantersiege (5 Gefechte, 5:0) sind 13 bis 16 % der Serien, davon endeten 35 bis 42 % unter 180 s (Takte im Mittel nur 60, weil der Deckel die Schwelle `minTakte` 60 abschnitt).

**Änderung:** Deckel `maxGefechte` 5 -> 7 (`TDM_SERIE`, `arena-engine/82-pod-tdm-gefecht.js`). Die Schwelle (mindestens 3 Gefechte, danach weiter, solange unter 60 Takten oder Gleichstand) gilt jetzt auch im Kantersieg; der Unterlegene bekommt nichts geschenkt (Kantersieg bleibt 6:0 bzw. 7:0, Seitenstand = gewonnene Gefechte, kein Füllspiel, jedes Gefecht ist ein echtes Gefecht bis zum Ausscheiden). 7 ist ungerade, ein Gleichstand ist am Deckel ausgeschlossen. Jede Serie, die vorher bei höchstens 5 Gefechten und mindestens 60 Takten endete, bleibt bit-gleich.

**Ergebnis** (k=6): Kantersiege (5 bis 7 Gefechte) liegen bei **188 bis 218 s im Mittel 209 bis 218**, keiner unter 188 s; Serien unter 180 s insgesamt 8 % -> **4 %** (k=6: 41 -> 18, k=2: 50 -> 15), unter 150 s: 0; Band 180 bis 300: 83 % -> **87 %** (k=6), 79 % -> 86 % (k=2). Gefechte je Serie k=6: 3 = 61 %, 4 = 27 %, 5 = 8 %, 6 = 4 %, 7 = 1 %. Der Rest unter 180 s (min 173 s) sind knappe 3:0-Serien mit wenig Takten.

**Abnahme:** Die Kader-Familie der Abnahme trifft den Fall (Kantersieg bei Deckel 5) nicht, rho und Pp bleiben deshalb gleich wie in Abschnitt 4: rho je Spiel k=2..6 Strom 0 / 10 Mio.: 0,907/0,912, 0,910/0,894, 0,907/0,891, 0,896/0,876, 0,901/0,896; Pp-Abweichung k=2 13,9/13,5, k=3 14,3/15,2, k=6 12,5/12,6. `werte-dauer-tdm-anker.ts`: ANKER STIMMEN (E1/C2-Anker brauchen keine Nachziehung). **Fingerabdruck:** GESAMT `d5b9466877ec` unverändert, `TDM-GEFECHT` `c717bd8d50f2` unverändert (die Saaten 1/7/42 haben keinen Kantersieg mit Deckel); neue Schutzsumme `TDM-SERIE-MAX5` (7 Zeilen, außerhalb GESAMT, `995079d63b40`) rechnet mit Messhebel `window.__arena.tdmSerieMax(5)` den Stand davor, damit der Rückweg geschützt bleibt, sobald ein Fall den Deckel berührt. Kein neuer Stempel: die Änderung wirkt unter `dauerRegel neu2`; Rückweg `OLY_DAUER_REGEL=neu` (ein Gefecht).

## 5. Fingerabdruck

`node scripts/pruefe-wertung-fingerabdruck.mjs --node`:

| | Wert |
|---|---|
| GESAMT main (= `--dauer-neu`, Stand ohne TDM-Serie) | `342399285fff` (93 Einträge) |
| **GESAMT nachher** | **`126b919516b6`** (93 Einträge) |
| `TDM-GEFECHT` (3 Zeilen `spieleTdmGefecht`, jetzt die Serie, außerhalb von GESAMT) | `ef62259074e6` → `c717bd8d50f2` |
| **`TDM-EINZEL`** (neu, 7 Zeilen, außerhalb von GESAMT) | `28fd8f6b616d`: `spieleTdmGefecht/einzel`, `spiele tdm/einzel`, `disziplinProbe tdm/einzel` mit `dauerBloecke("neu")`; jede Zeile trifft ihren früheren Wert (`ef62259074e6`, `610f6017f8c8`, …) |

Es bewegen sich NUR die TDM-Zeilen in GESAMT (`spiele tdm 1|7|42`, `disziplinProbe tdm`) und die Summe `TDM-GEFECHT`. `TDM-GEFECHT-ALT b24619940356`, `MINI-DM-FFA a05faa31770d`, `MINI-DM-FFA-ALT 52822fb92c43`,
`DAUER-ALT b387ed1c799b` und alle übrigen Schutzsummen sind unverändert. Neuer Schalter im Skript: `--dauer-neu` rechnet GESAMT in der Stufe `neu` (Gegenprobe: ergibt `342399285fff`).

**Messlauf-Deckel:** `MOTOREN.tdm.lauf` (der stumme Lauf von `disziplinProbe`, `spiele`, `einflussVon`) brach nach 120 Sim-Sekunden ab; die Serie dauert bis ~220 Sim-Sekunden (drei bis fünf Gefechte à ~45 plus Anmarsch und Tafeln), das letzte Gefecht wäre abgeschnitten worden (gefunden, weil sich `disziplinProbe tdm` nach einer reinen Anzeige-Änderung bewegte). Der Deckel steht für TDM jetzt bei 400 s; ein einzelnes Gefecht erreicht 120 nie, der alte Stand bleibt bit-gleich (`TDM-EINZEL`).

## 6. Abgleich: Bildfolge über das ganze Spiel

`scripts/pruefe-dauer-tdm-bildfolge.mjs` (Motor-Seite `public/mockups/battle-mode.html`, dieselbe Engine wie die App; virtuelle Uhr, Tempo 1x, Anpfiff bis Ende, k=6, 1920×1080). Bilder und Bericht in `docs/design/dauer-tdm-minidm-01-12/`.

Ergebnis (`bildfolge-tdm-k6-s1-1920.json`, Bilder `tdm-k6-s1-1920-*.jpg`): Dauer **260 s** (Spielzeit ab Anpfiff bis `done`, Band 220 bis 300; die Wanduhr-Messung `miss-spieldauer-gebucht.mjs` derselben Paarung gibt 280 s, sie zählt Anpfiff und Nachlauf mit), zwei Tafeln („nach Gefecht 1: 1:0“, „nach Gefecht 2: 2:0“), **Uhr bewegt sich in der Tafel nicht** (0 von 2 gemessenen Tafelsekunden), Endstand Kopfzeile `3 : 0` = Replay `[3, 0]` = Buchung `[3, 0]` (`spieleTdmGefecht`). Diese Paarung hat lange Gefechte, deshalb bleibt es bei drei.

Gelesene Bilder: `tdm-k6-s1-1920-tafel-1.jpg` / `-tafel-2.jpg` (Tafel unten links, kompakt wie bei den Bühnen), `-gefecht-2-anmarsch.jpg` / `-gefecht-3-anmarsch.jpg` (beide Teams wieder vollzählig, Lebensbalken voll, Spielerkarten zählen K/T/B weiter),
`-ende.jpg` (grosse Zahl und Banner „… Gefechte · a : b Ausschaltungen“).

**In der echten Foundation-App** (`scripts/dauer-tdm-app-aufnahmen.mjs`): Dev-Server auf einer Kopie des Live-Abbilds (`origin/live-save`, Spielstand `new-game-1795092009146-liasqn`, neues Spiel Saison 1 mit 32 Teams, Stempel `dauerRegel neu2` und `kampfRegel neu` beim Laden gesetzt),
Spieltag 1 mit TDM (`arena-alle-disziplinen-vorbereiten.ts`) und per Node-Quick-Sim gebucht (`format-varianten-sicht-vorbereiten.ts`): Nunchuck Ninjas (Team des Menschen) gegen Hell Raisers, gebucht `[0, 5]` (fünf Gefechte, weil das Spiel ein Kantersieg mit sehr kurzen Gefechten ist), E1 `0 : 10`. Aufnahmen 1920×1080: `app-tdm-*-1920.png` (Tafeln, Anmarsch, Ende); 2560×1440 wurde nur im Lauf mit drei festen Gefechten aufgenommen (Bilder nicht mehr abgelegt), Messung `app-messung.jsonl`.

| Prüfung | Ergebnis |
|---|---|
| Serie aktiv (Stempel → Umschlag → Motor) | ja: `tdmReplayStand` meldet `serie: true, gefechte: 5, dehnung: 1,5`; Phase „läuft · Gefecht 4“ |
| Tafel hält das Spiel an | ja (Lauf mit 3 festen Gefechten: 1920 4 von 4, 2560 5 von 5 Messungen `t` steht; Lauf mit 3 bis 5: Tafeln nach Gefecht 1 bis 4 aufgenommen, Uhr 0:49 vor und nach der Tafel nach Gefecht 3), Karte „NACH GEFECHT 4 · 0 : 4 · Gleich: Gefecht 5“ unten links, nichts verdeckt |
| TEAM-SCORE-Text | war „Gefecht bis ein Team ausgeschaltet ist“ und ist jetzt „gewonnene Gefechte (Serie aus drei Gefechten, jedes bis ein Team ausgeschaltet ist)“ (Tabelle `WERTUNGS_MODUS_TABELLE.tdm`, Fund dieses Abgleichs) |
| „Stand als Ergebnis“ im HUD | rechnet mit den Serien-Ankern (`variante: "serie"`, Fund dieses Abgleichs); Endwert `0 : 10` = gebucht |
| Endstand = Buchung | ja: grosse Zahl `0 : 5`, Gefechtstand je Tafel `0:1` bis `0:4`; gebucht `duellSeiten [0, 5]`, `ergebnisNormiert [0, 10]` |
| Banner am Ende | war „HELL RAISERS SIEGER — 0 : 15 · AUSSCHALTUNGEN“ (K.o.-Summe neben der Zahl 0 : 3) und ist jetzt „… 0 : 3 · Gefechte · 0 : 15 Ausschaltungen“ (Fund dieses Abgleichs) |
| Wanduhr der App | nicht verwertbar: der Rechner war mit anderen Läufen ausgelastet, die App lief mit niedriger Bildrate und damit in Sendezeit langsamer (der Motor deckelt `dt` je Bild); dieses Spiel war zudem ein Kantersieg (Eignung 22 bis 34 gegen 34 bis 89, Gefechte à 5 bis 6 Takte; selbst mit fünf Gefechten nur Uhr 1:21, Wanduhr 253 s). Das ist der untere Rand der Streuung, den die Schwelle nicht anhebt. Kein Spielfeld-Überlauf (`ausserhalb: 0`); der Seitenscroll der App-Seite (Höhe 1947 bei 1080) besteht schon vor dem Start. Die Dauer steht deshalb aus der virtuellen Uhr (Abschnitt 4) |


## 7. Tests

`tests/dauer-tdm-01-12.test.ts` (neu): Stempel-Stufen (Vorgabe, `neu` bleibt bis Saisonwechsel, Schalter, Notbremse), `dauerWirksam`/`dauerAnkerVariante`, Umschlag, Faktoren, E1-Anker, Motor (drei Gefechte, Seitenstand = Gefechtsiege,
Rückweg `neu`/`alt`/alte Kampf-Regel bit-gleich zum Einzelgefecht, Takte ×3, Anzeige = Buchung über `tdmReplayStand`). Angepasst: `tests/kampf-tdm-minidm-28-11.test.ts` (Umschlag von TDM trägt `dauer`).
Zwischen zwei Läufen: `tests/dauer-nach-kadergroesse-30-11.test.ts`, `tests/disziplin-abnahme-guard.test.ts`, `tests/arena-hud-erlebnis.test.ts`, `tests/breaking-format.test.ts`, `tests/climbing-format.test.ts` grün.

## 8. Mini-DM: offen

**Befund (nachgemessen, 01.12.):** das Vierer-FFA hat je Kadergröße k genau k Rollenrunden, jede Runde ist ein Gefecht von 8 bis 12 Takten (Deckel 12, im Mittel ~11). Die Rundenshow spielt einen Takt in ~1 s
(`ms(250)` Mindestpause plus Laufzeit der Bühne), eine Runde dauert samt Titelkarte und Platz-Enthüllung ~12 s, bei k=6 also 71 s, bei k=2 24 s. Die Figuren laufen dabei mit gut 420 px/s (grob 6 Figurenhöhen je Sekunde,
also schon Sprinttempo), nicht in Zeitlupe.

**Warum nicht einfach langsamer abspielen:** um bei k=6 auf ~240 s zu kommen, müsste jeder Takt ~3,3 s dauern. Das wäre Zeitlupe (die Figuren liefen dann mit ~2 Figurenhöhen je Sekunde und blieben zwischen den Schlägen stehen) und widerspricht der Regel
„nichts künstlich verlangsamen“. Mehr Rundenshow allein reicht auch nach der Messung nicht (bei k=2 wären es acht Wiederholungen derselben Runde).

**Vorschlag (Größenordnung: eigener Auftrag, vergleichbar mit der TDM-Serie plus Bühne):**
1. **Runden als echte Live-Gefechte im TDM-Takt:** Takt-Anzeige wie bei TDM (Laufweg, dann Schlag, natürliches Tempo ~2 s je Takt) und Rundenlänge von heute ≤ 12 auf ~20 Takte (`MDFFA` Stand/Wucht-Verhältnis, Ring-Eskalation später), damit eine Runde ~40 s dauert. rho/Pp neu messen (Budget je Attribut gleich halten, die Rundenpunkte bleiben 4-3-2-1).
2. **Danach ein Finale der besten zwei Teams** (ein Duell im selben Takt-Chassis, ~30 s) statt einer siebten Runde; Liga-Punkte 2-1-0-0 bleiben (Chris), das Finale entscheidet nur Platz 1/2.
3. **Stufe `neu2` mitnehmen** (gleicher Stempel `dauerRegel`, ein Schalter) und die PP-/E1-Anker wie bei TDM über eine Quantil-Abbildung (`dauer-wert-faktor.json`, Eintrag `mini-dm`) auf die bestehende Referenz zurückführen.
4. Rechnung: k=6 → 6 × ~38 s + Finale 30 s + Tafeln ≈ 260 s; k=2 → 2 × 38 + 30 ≈ 110 s (nicht gestreckt).

**Nicht gemacht**, weil es die Mini-DM-Bühne (DOM/Canvas-Choreografie, `mdffaBuehne`, `spieleTakte`), das Gefecht (`mdffaSchlagwechsel`, Rundenlänge) und die Wertung (rho je Runde, Pp, Rundenpunkte, Platz) zugleich berührt und
die Messung mit Chromium-Show (Wanduhr, `done` wird nie gesetzt) trägt. Mini-DM bleibt in diesem Stand unverändert bei 24 bis 71 s (Fingerabdruck `MINI-DM-FFA a05faa31770d`, `…-ALT 52822fb92c43`).

## 9. Offen / nicht gemacht

- **Abgleich in der echten Foundation-App:** siehe Abschnitt 6 (APP_ABSCHNITT).
- E1-Anker `duellSerie` und die Quantil-Abbildung sind auf der Kader-Familie gezogen, nicht gegen einen Ligalauf; nach der ersten Saison mit `neu2` neu ziehen (`miss-dauer-tdm-anker.mjs`, `werte-dauer-tdm-anker.ts`).
- Die Tafel steht nur bei Wiedergabe in der Arena; die Quick-Sim-Buchung rechnet die Serie ohne Anzeige.
- k=2 und k=3 liegen mit 162 und 144 s unter drei Minuten (nicht gestreckt, wie von Chris verlangt). Wer dort mehr will, braucht ein viertes Gefecht bei kleinem k (dann wäre es gestreckt, bewusst nicht gebaut).
- Die Startaufstellungen unterscheiden sich in Anlauf und Form, nicht im Boden: ein anderer Boden/Kulisse je Gefecht wäre eine eigene PixelLab-Bestellung (Kulissen sind freigegeben, hier nicht bestellt).
- Streuung der Dauer: gelöst bis auf den langen Rand (Abschnitt 4). Ein früheres Sudden Death (`suddenAb` 30 → ~24) würde die langen Gefechte kürzen, ist nicht gebaut (ändert die Mechanik).
- Das Getümmel 6 gegen 6 ist dicht (Figuren überlappen teilweise), wie schon am 28.11. beschrieben; unverändert.
