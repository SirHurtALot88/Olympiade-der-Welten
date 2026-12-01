# Dauer: TDM als Serie, Mini-DM offen (01.12.)

Chris, 30.11./01.12.: Ein Match dauert beim vollen Kader (6) **3 bis 5 Minuten, Ziel etwa 4**; mit weniger Spielern ist es entsprechend kürzer und wird nicht gestreckt; das Tempo bleibt natürlich und überall
gleich, keine Zeitlupe. Ausgangslage: `docs/design/spieldauer-alle-formate-30-11.md` (Messbefund), Muster: `docs/design/dauer-nach-kadergroesse-30-11.md` (`dauerRegel`).

**Stand:** TDM ist gebaut und abgenommen (Abschnitte 1 bis 7). **Mini-DM ist offen** (Abschnitt 8, mit Vorschlag und Größenordnung).

## 1. Was gebaut ist (TDM)

Das Gefecht „Kampf bis zum Ende“ (`tdmGefecht`, Buchung über `spieleTdmGefecht()`) wird zur **Serie aus drei Gefechten** (Motor `TDM_SERIE` in `public/mockups/battle-mode.engine.js`):

| | |
|---|---|
| Gefechte | **drei, alle werden gespielt** (`frueh:false`). Mit Abbruch nach 2:0 wären es im Mittel nur 2,1 Gefechte (~200 s bei k=6, zu kurz). |
| Karten / Startaufstellungen | Gefecht 1 **Linien** (wie bisher), Gefecht 2 **Weite Linien** (mehr Anlauf, breiter gefächert), Gefecht 3 **Keil** (Mitte vorn, Außen zurück). Beide Seiten stellen sich gleich auf (`kzwStartTdm(…, variante)`). Eigene Saat je Gefecht (`saat + i × 104729`); das erste Gefecht ist mit der alten Saat identisch. |
| Wertung | **gewonnene Gefechte**, bei Gleichstand die K.o.-Bilanz (über alle Gefechte), gleich auch dort: Unentschieden. Ein einzelnes Gefecht hat immer einen Sieger (`bfPodPlatzierungAus`), 3 Gefechte ergeben nie 1,5:1,5. |
| Seitenstand der Buchung | `seiten` von `spieleTdmGefecht` = **gewonnene Gefechte** (3:0 oder 2:1), nicht mehr die K.o.s. |
| Wert je Kämpfer | Anteil am Gesamtbeitrag **über alle drei Gefechte** (Summe der Roh-Beiträge, auf 100 normiert). |
| Tafel | nach Gefecht 1 und 2 eine Zwischenstand-Karte (kompakte Karte unten links wie bei den Bühnen: „Nach Gefecht n von 3“, Stand in Heim-/Gastfarbe, „Gleich: Gefecht n+1 · Aufstellung“) und eine Ticker-Zeile. **Die Uhr steht**: `t` läuft nicht, alle Figuren stehen. Dauer 3 Sekunden Wanduhr (`tafelWand`). |
| Anzeige | Phase „läuft · Gefecht 2 von 3“, große Zahl = Gefechtstand („2 : 1“, Beschriftung „Gefechte“), HUD-Spielerkarten laufen über die ganze Serie (Anteil über alle bisherigen Gefechte, am Ende der gebuchte Wert), HUD-Seitenstand = Gefechtstand. Jedes Gefecht beginnt mit Anmarsch aus den Aufbauplätzen. |
| Tempo | `TDM_SERIE.dehnung = 1,5` (Sim-Sekunden → Zuschauer-Sekunden in der Serie; ein einzelnes Gefecht läuft weiter mit `ZEIT_DEHNUNG.tdm = 1,88`). Nur Anzeige: weniger Dehnung heißt **schneller, näher an natürlich**, nicht Zeitlupe. Die Wertung (Takt-Protokoll) berührt das nicht. Kalibriert auf die Wanduhr der Messpaarung k=6 (276 s) **und** auf den Liga-Mittelwert (206 s, Abschnitt 4): bei 1,3 wäre die Messpaarung auf 243 s, der Liga-Mittelwert aber auf 174 s gefallen. |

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
  Serie: p50 des Anteils ×1,18 bis ×1,24, p99,5 ×0,97 bis ×0,98 (die Summe über drei Gefechte streut weniger).
- **Prüfung** (`npx tsx scripts/werte-dauer-tdm-anker.ts`, anderer Saatstrom 4242424): PP-Mittel und p90 der Spieler bei einem Gefecht gegen die Serie mit Faktor, alle fünf k innerhalb der Toleranz („ANKER STIMMEN“):

  | k | PP-Mittel 1 Gefecht / Serie | p90 1 Gefecht / Serie |
  |---|---|---|
  | 2 | 0,32 / 0,31 | 0,98 / 0,98 |
  | 3 | 0,38 / 0,37 | 1,19 / 1,19 |
  | 4 | 0,61 / 0,60 | 1,72 / 1,75 |
  | 5 | 0,89 / 0,88 | 2,27 / 2,26 |
  | 6 | 0,96 / 0,95 | 2,40 / 2,45 |

- **E1:** der Seitenstand der Serie (3:0, 2:1) hat nur zwei Stufen, in 94 bis 97 % der Serien steht 3:0. Wie bei Zeitfahren (1:0) nimmt E1 dann den **Leistungsabstand** der Seiten (mittlere C2-PP Sieger minus Verlierer):
  neuer Anker `disziplinen.tdm.duellSerie` in `data/generated/ergebnis-skala-kalibrierung.json` (`margeQuelle: "leistung"`, Knoten je k, Leistungs-Anker aus den Seiten-PP; `scripts/werte-dauer-tdm-anker.ts --schreibe`),
  Variante `serie` (`PodAnkerVariante`, `dauerAnkerVariante()`, gewählt in `legacy-matchday-resolve-engine.ts`). `duell` bleibt für den Einzelgefecht-Spieltag. Die E1-Ergebnisse der Serie (z. B. 7 : 4) hängen damit am Leistungsabstand,
  nicht an der Gefechtzahl. Nicht gegen einen Ligalauf geprüft (nur Kader-Familie).

## 4. Dauer, rho, Pp bei k=6 (und Stichprobe k=2)

Dauer = Wanduhr (`scripts/miss-spieldauer-gebucht.mjs`, virtuelle Uhr, enthält die Tafeln) bzw. Sechzigstel (Median der Saaten 1/7/42), Tempo 1x. Gemessen an der Messpaarung des Vorgängers (vier echte Kader der Kader-Familie, k Spieler je Seite):

| k | Dauer vorher (s) | Dauer nachher (s) | 60stel je Saat 1 / 7 / 42 |
|---|---|---|---|
| **6** | 95 (60stel 96) | **276** (60stel 284) | 284 / 284 / 256 |
| 5 | 80 | 214 | 214 / 186 / 216 |
| 4 | 76 | 212 | 212 / 178 / 222 |
| 3 | 64 | 166 | 166 / 158 / 166 |
| 2 | 76 | 186 | 182 / 186 / 214 |

Band bei k=6 (220 bis 280, Chris 180 bis 300): **276 s, im Band**. Kleinere k sind kürzer (nicht gestreckt: ein Gefecht dauert bei weniger Kämpfern kürzer, die Serie bleibt bei drei Gefechten). Vorher war TDM bei jedem k deutlich unter drei Minuten.

**Wichtig, Streuung über die Liga (`scripts/miss-dauer-tdm-liga.ts`):** ein Gefecht dauert, bis ein Team ausgeschaltet ist, also hängt die Länge am Stärkeabstand der Paarung. Die Messpaarung (zwei Top-Teams) ist ein eher langer Fall. Alle 256 Paarungen
(jede zweite der 496) der 32 Teams der Spielstand-Kopie, k=6, zwei Wiederholungen:

| | Takte p10 / p25 / p50 / p75 / p90 | Mittel | Dauer (s) |
|---|---|---|---|
| ein Gefecht | 14 / 17 / 22 / 29 / 38 | 24,0 | vorher (Dehnung 1,88): p10 50, p50 76, p90 127, Mittel 82 |
| **Serie, drei Gefechte** | 43 / 52 / 68 / 93 / 108 | 73,1 | **p10 129, p25 152, p50 193, p75 257, p90 295, Mittel 206** (Dehnung 1,5) |

48 % der Serien liegen zwischen 180 und 300 s, die übrigen verteilen sich auf beide Seiten (deutliche Kantersiege ~2:10 bis 3 Minuten, lange Kämpfe bis knapp 5). Das ist die Streuung des Formats „Kampf bis zum Ende“; Vorschlag zur Straffung in Abschnitt 9.

rho je Gefecht/Serie, Median über 30 Paare × 4 Wiederholungen, zwei Saatströme (`miss-tdm-gefecht-abnahme.mjs 4 --je-seite=2..6 --node`, `OLY_FORM_MODUS=echt`; `--serie=aus` rechnet ein Gefecht):

| k | ein Gefecht (vorher) Strom 0 / 10 Mio. | Serie (nachher) Strom 0 / 10 Mio. |
|---|---|---|
| 2 | 0,871 / 0,852 | **0,911 / 0,908** |
| 3 | 0,860 / 0,849 | **0,909 / 0,895** |
| 4 | 0,849 / 0,852 | **0,905 / 0,888** |
| 5 | 0,830 / 0,837 | **0,899 / 0,872** |
| 6 | 0,859 / 0,845 | **0,903 / 0,895** |

Kopfwert `disziplinProbe` (`miss-alle-disziplinen.mjs --node 24 tdm`): rho je Spiel **0,929** (Spannweite 0,042, vorher 0,910), Saison 0,958 (vorher 0,944). `rhoJeSpiel` in `data/generated/disziplin-abnahme.json` und `HUD_RANGTREUE_JE_SPIEL.tdm` stehen gemeinsam auf 0,929.
Star auf Rang 1: 80 bis 87 %, Paare mit ≥ 15 Eignungspunkten Abstand: 95 bis 97 % richtig. Mehr Ereignisse helfen hier, weil die Serie die Verlässlichkeit hebt (ein Gefecht entscheidet nicht mehr allein).

Pp-Abweichung (Budget-Methode, `--nur-pp --pp=48`, zwei Saatströme):

| k | vorher Strom 0 / 10 Mio. | nachher Strom 0 / 10 Mio. |
|---|---|---|
| 2 | – | 13,3 / 13,0 |
| 3 | 13,3 / 16,2 | 14,5 / 14,6 |
| 6 | 13,0 / 12,9 | **12,2 / 12,6** |

Alle unter dem Optimum 15 (Pflichtschranke 25).

## 5. Fingerabdruck

`node scripts/pruefe-wertung-fingerabdruck.mjs --node`:

| | Wert |
|---|---|
| GESAMT main (= `--dauer-neu`, Stand ohne TDM-Serie) | `342399285fff` (93 Einträge) |
| **GESAMT nachher** | **`a894bd776e12`** (93 Einträge) |
| `TDM-GEFECHT` (3 Zeilen `spieleTdmGefecht`, jetzt die Serie, außerhalb von GESAMT) | `ef62259074e6` → `2a6da45e86dd` |
| **`TDM-EINZEL`** (neu, 7 Zeilen, außerhalb von GESAMT) | `28fd8f6b616d`: `spieleTdmGefecht/einzel`, `spiele tdm/einzel`, `disziplinProbe tdm/einzel` mit `dauerBloecke("neu")`; jede Zeile trifft ihren früheren Wert (`ef62259074e6`, `610f6017f8c8`, …) |

Es bewegen sich NUR die TDM-Zeilen in GESAMT (`spiele tdm 1|7|42`, `disziplinProbe tdm`) und die Summe `TDM-GEFECHT`. `TDM-GEFECHT-ALT b24619940356`, `MINI-DM-FFA a05faa31770d`, `MINI-DM-FFA-ALT 52822fb92c43`,
`DAUER-ALT b387ed1c799b` und alle übrigen Schutzsummen sind unverändert. Neuer Schalter im Skript: `--dauer-neu` rechnet GESAMT in der Stufe `neu` (Gegenprobe: ergibt `342399285fff`).

**Messlauf-Deckel:** `MOTOREN.tdm.lauf` (der stumme Lauf von `disziplinProbe`, `spiele`, `einflussVon`) brach nach 120 Sim-Sekunden ab; die Serie dauert ~140 Sim-Sekunden (drei Gefechte à ~45 plus Anmarsch und Tafeln), das letzte Gefecht wäre abgeschnitten worden (gefunden, weil sich `disziplinProbe tdm` nach einer reinen Anzeige-Änderung bewegte). Der Deckel steht für TDM jetzt bei 400 s; ein einzelnes Gefecht erreicht 120 nie, der alte Stand bleibt bit-gleich (`TDM-EINZEL`).

## 6. Abgleich: Bildfolge über das ganze Spiel

`scripts/pruefe-dauer-tdm-bildfolge.mjs` (Motor-Seite `public/mockups/battle-mode.html`, dieselbe Engine wie die App; virtuelle Uhr, Tempo 1x, Anpfiff bis Ende, k=6, 1920×1080). Bilder und Bericht in `docs/design/dauer-tdm-minidm-01-12/`.

Ergebnis (`bildfolge-tdm-k6-s1-1920.json`, Bilder `tdm-k6-s1-1920-*.jpg`): Dauer **254 s** (Spielzeit ab Anpfiff bis `done`, Band 220 bis 300; die Wanduhr-Messung `miss-spieldauer-gebucht.mjs` derselben Paarung gibt 276 s, sie zählt Anpfiff und Nachlauf mit), zwei Tafeln („nach Gefecht 1: 1:0“, „nach Gefecht 2: 2:0“), **Uhr bewegt sich in der Tafel nicht** (0 von 3 gemessenen Tafelsekunden), Endstand Kopfzeile `3 : 0` = Replay `[3, 0]` = Buchung `[3, 0]` (`spieleTdmGefecht`).

Gelesene Bilder: `tdm-k6-s1-1920-tafel-1.jpg` / `-tafel-2.jpg` (Tafel unten links, kompakt wie bei den Bühnen), `-gefecht-2-anmarsch.jpg` / `-gefecht-3-anmarsch.jpg` (beide Teams wieder vollzählig, Lebensbalken voll, Spielerkarten zählen K/T/B weiter),
`-ende.jpg` (grosse Zahl und Banner „… Gefechte · a : b Ausschaltungen“).

**In der echten Foundation-App** (`scripts/dauer-tdm-app-aufnahmen.mjs`): Dev-Server auf einer Kopie des Live-Abbilds (`origin/live-save`, Spielstand `new-game-1795092009146-liasqn`, neues Spiel Saison 1 mit 32 Teams, Stempel `dauerRegel neu2` und `kampfRegel neu` beim Laden gesetzt),
Spieltag 1 mit TDM (`arena-alle-disziplinen-vorbereiten.ts`) und per Node-Quick-Sim gebucht (`format-varianten-sicht-vorbereiten.ts`): Nunchuck Ninjas (Team des Menschen) gegen Hell Raisers, gebucht `[0, 3]`, E1 `0 : 10`. Aufnahmen 1920×1080 und 2560×1440: `app-tdm-*-1920.png` / `-2560.png` (Tafeln, Anmarsch Gefecht 2/3, Ende), Messung `app-messung.jsonl`.

| Prüfung | Ergebnis |
|---|---|
| Serie aktiv (Stempel → Umschlag → Motor) | ja: `tdmReplayStand` meldet `serie: true, gefechte: 3, dehnung: 1,5`; Phase „läuft · Gefecht 2 von 3“ |
| Tafel hält das Spiel an | ja: 1920 4 von 4, 2560 5 von 5 Messungen, `t` steht (`uhrSteht: true`), Karte „NACH GEFECHT 1 VON 3 · 0 : 1 · Gleich: Gefecht 2 · Weite Linien“ unten links, nichts verdeckt |
| TEAM-SCORE-Text | war „Gefecht bis ein Team ausgeschaltet ist“ und ist jetzt „gewonnene Gefechte (Serie aus drei Gefechten, jedes bis ein Team ausgeschaltet ist)“ (Tabelle `WERTUNGS_MODUS_TABELLE.tdm`, Fund dieses Abgleichs) |
| „Stand als Ergebnis“ im HUD | rechnet mit den Serien-Ankern (`variante: "serie"`, Fund dieses Abgleichs); Endwert `0 : 10` = gebucht |
| Endstand = Buchung | ja: grosse Zahl `0 : 3`, Gefechtstand pro Tafel `0:1`, `0:2`, `0:3`; gebucht `duellSeiten [0, 3]`, `ergebnisNormiert [0, 10]` |
| Banner am Ende | war „HELL RAISERS SIEGER — 0 : 15 · AUSSCHALTUNGEN“ (K.o.-Summe neben der Zahl 0 : 3) und ist jetzt „… 0 : 3 · Gefechte · 0 : 15 Ausschaltungen“ (Fund dieses Abgleichs) |
| Wanduhr der App | nicht verwertbar: der Rechner war mit anderen Läufen ausgelastet, die App lief mit niedriger Bildrate und damit in Sendezeit langsamer (der Motor deckelt `dt` je Bild); dieses Spiel war zudem ein Kantersieg (Eignung 22 bis 34 gegen 34 bis 89, Gefechte à 5 bis 6 Takte, Uhr 0:49, Wanduhr 169 s bei 1920 und 198 s bei 2560). Kein Spielfeld-Überlauf (`ausserhalb: 0`); der Seitenscroll der App-Seite (Höhe 1947 bei 1080) besteht schon vor dem Start. Die Dauer steht deshalb aus der virtuellen Uhr (Abschnitt 4) |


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
- **Streuung über die Paarungen** (Abschnitt 4: Liga-Mittel 206 s, p10 129, p90 295; ein Kantersieg dauert um die zwei Minuten): ein Gefecht endet, wenn ein Team ausgeschaltet ist. Zwei Hebel, beide mit Neuabnahme (rho, Pp, Anker, Fingerabdruck):
  (a) **Verlängerung bei kurzer Serie:** sind die ersten drei Gefechte zusammen kürzer als ~60 Takte, folgen zwei weitere (fünf Gefechte, die Zahl bleibt ungerade; Simulation mit unabhängigen Gefechten: Anteil 26 %, p10 von 156 auf 194 s, im Band 72 % → 84 %);
  (b) ein früheres Sudden Death (`suddenAb` 30 → ~24) kürzt die langen Gefechte. Nicht gebaut: beides ändert die Mechanik, nicht nur das Format.
- Das Getümmel 6 gegen 6 ist dicht (Figuren überlappen teilweise), wie schon am 28.11. beschrieben; unverändert.
