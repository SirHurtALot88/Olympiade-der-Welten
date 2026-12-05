# Dauer Breaking und I-Spy (01.12.)

Chris, 30.11.: jedes Match dauert beim vollen Kader (6) 3 bis 5 Minuten, Ziel etwa 4; mit weniger Spielern ist es kürzer und wird nicht gestreckt; das Tempo bleibt natürlich.
Ausgangslage bei k=6 (`scripts/miss-spieldauer-gebucht.mjs`): Breaking Tag-Team 122 s, Breaking Gauntlet 106 s, I-Spy 186 s. Ziel etwa 240 s, Band 220 bis 280.
Muster und Vorarbeit: `docs/design/dauer-nach-kadergroesse-30-11.md` (fünf Disziplinen mit Blockzahl). Diese Runde erweitert **dieselbe Regel** `dauerRegel`, kein neuer Stempel.

## 1. Ergebnis

| k=6 | Dauer vorher → nachher (s) | rho je Spiel vorher → nachher | Pp (A / B) vorher → nachher |
|---|---|---|---|
| Breaking Tag-Team | 122 (118/122/134) → 250 (248/250/250) | 0,915 → 0,927 | 10,0 / 13,9 → 10,6 / 13,4 |
| Breaking Gauntlet | 106 (108/106/104) → 236 (232/238/236) | 0,856 → 0,879 | (nicht gemessen) → 13,8 / 13,8 |
| I-Spy | 186 (186/186/186) → 264 (264/264/264) | 0,840 → 0,848 | 23,7 / 15,1 → 19,1 / 16,3 |

Stichprobe k=2 (nicht gestreckt, kürzer): Tag-Team 34 → 68 s, Gauntlet 32 → 78 s, I-Spy 62 → 94 s; k=4: Tag-Team 172 s, I-Spy 180 s. rho k=2 (4 Teilnehmer, Median über die Kader-Familie):
Tag-Team 0,679 → 0,721, Gauntlet 0,729 → 0,783, I-Spy 0,720 → 0,704. **Tag-Team und I-Spy bleiben bei k=2 unter 0,75**, wie schon vor dieser Runde (bekannte Schwäche der Feldgröße 2,
Spannweite 0,39 bis 0,61 bei vier Teilnehmern); sie ist bei Tag-Team und Gauntlet besser geworden, bei I-Spy innerhalb des Rauschens (Spannweite 0,41) leicht schlechter. Offen, siehe Abschnitt 8.
(rho für „vorher“ ist mit `--dauer=neu` nachgemessen; `disziplin-abnahme.json` führte I-Spy bis dahin mit 0,831.)

## 2. Was gebaut ist

`DAUER_BLOECKE_NEU2` im Motor (`public/mockups/battle-mode.engine.js`), gespiegelt in `lib/resolve/dauer-nach-kadergroesse.ts` (Wächter-Test `tests/dauer-breaking-ispy-01-12.test.ts`):

- **I-Spy: zwei Hallen zu je 22 Zügen** (`DAUER_BLOECKE_NEU2["i-spy"] = [2, 22]`). Jede Halle ist ein Block: eigene Truhen, eigener Raum (Werkstatt → Archiv → Salon je Seite), eine andere
  Karte (Layout-Variante, aus der Saat, ohne `rr()`), eine andere PixelLab-Kulisse aus den vorhandenen vier (`kulissen/i-spy`: Ruinengarten, Aztekentempel, Lost Place, Horror; bestellt wird nichts).
  Ermüdung, Balken, Kontakt-Schonfristen sind block-lokal (`artH = {...art, rundenN: 22}`, `ispyV2Start` je Halle); die Funde-Zähler laufen über beide Hallen. Gewertet wird die Summe.
  Zwischen den Hallen hält die Bühne mit der Zwischenstand-Tafel („Zwischenstand nach Halle 1 von 2“, Uhr steht, `buehneUhrAbzug`-Muster); die Halle wechselt mit der Tafel
  (`ispyHalleWechseln`: Karte, Raumart, Fallakte, Kulisse). Zug-Uhr: „Halle 2 · Zug 5 / 22“. Truhenzustand und Fallakte zählen nur die gezeigte Halle.
- **Breaking Tag-Team: zwei Kämpfe hintereinander** (`DAUER_BREAKING_TAGTEAM = {runden: 2, hpFaktor: 1,05, eskalFaktor: 1,2}`). Vor Kampf 2 stehen alle wieder bei vollen HP; in Kampf 2 sind Schaden und
  Gutschrift je Anschlag um 20 % höher, die Geräte schlagen härter zu. Seitenstand = Lebende beider Kämpfe (`u.rausRunden`, gezeigt = gebucht), Header „RUNDE 2 · GANG n · UMLAUF m“.
  Eine Tafel vor Runde 2 („Zwischenstand nach Runde 1 von 2 … die Geräte werden härter“).
- **Breaking Gauntlet: zwei Ketten** (`DAUER_BREAKING_GAUNTLET = {hpMax: 450, runden: 2, rundeHaerter: 3}`): Kette 2 mit vollen HP, die Geräte-Leiter beginnt drei Stufen höher. Dieselbe Tafel,
  Seitenstand = Lebende beider Ketten. HP 400 → 450, Ermüdungs- und Leiterskala laufen mit.

Mit einer Runde (Regel „neu“ oder „alt“) ist jede Zeile bitgleich zum Stand davor (Fingerabdruck, Abschnitt 7).

### Was verworfen wurde (gemessen, nicht geraten)

Der Vorschlag aus der Messung war „mehr Umläufe, die Eskalation läuft weiter“. Gemessen (Node-Motor, 48 Spiele, zwei Saatströme):

| Weg | Dauer k=6 | rho | Pp |
|---|---|---|---|
| Tag-Team, ein Kampf mit HP × 2,5 und Eskalation bis × 11 (11 Umläufe) | 242 s | 0,934 | 21,2 / 18,0 |
| derselbe mit gedeckelter Eskalation (× 4), HP × 2,6 (Anschläge je Kampf 726 bei HP × 2,8) | – | – | 20,2 |
| Tag-Team, zwei Kämpfe, Runde 2 mit zwei Eskalationsstufen Versatz, HP × 1,3 | 240 s | 0,913 | 31,6 / 29,9 (über 25) |
| Tag-Team, zwei Kämpfe, Versatz 1, HP × 1,15 | 248 s | – | 21,2 |
| Tag-Team, zwei Kämpfe, kein Versatz, Runde 2 mit + 0 % | 246–264 s | – | 11,1 |
| **zwei Kämpfe, Runde 2 mit + 20 % Schaden (gewählt)** | **250 s** | **0,927** | **10,6 / 13,4** |
| Gauntlet, ein Kampf mit HP 900 | 232 s | 0,700 (Schranke 0,75 verfehlt) | – |
| Gauntlet, HP 500 / 650 / 800 | – | 0,809 / 0,771 / 0,701 | – |
| **Gauntlet, zwei Ketten mit HP 450 (gewählt)** | **236 s** | **0,879** | **13,8 / 13,8** |

Ein längerer Einzelkampf verschiebt das Budget je Attribut (Ausdauer und Gesundheit tragen weniger, Entschlossenheit und Qual mehr), beim Gauntlet sinkt rho monoton mit der HP-Zahl.
Zwei Durchläufe mit derselben Mechanik halten das Budget (Pp 10,6); die Verschärfung in Runde 2 muss gleichmäßig sein (eine Verschiebung der Stufen hebt die Pp auf 21 bis 32).
„Härter“ heißt deshalb hier: derselbe Schaden-Verlauf wie in Runde 1, gleichmäßig 20 % mehr (Pp 13), nicht dieselben Umläufe unverändert.

## 3. Stempel und Rückweg

`seasonState.dauerRegel = { seasonId, regel }` kennt jetzt drei Werte: `alt` (vor dem 30.11.), `neu` (Stand 30.11., fünf Disziplinen), `neu2` (dazu I-Spy und Breaking). Vorgabe für neue Spiele und neue Saisons: `neu2`.
**Gebuchte Spieltage bleiben unverändert:** ein gültiger Stempel bleibt, solange die Saison läuft; eine mit `neu` gestempelte Saison zieht nur dann auf `neu2` nach, wenn **noch kein Spieltag
gebucht** ist (`dauerStempelNachLaden`), sonst greift `neu2` ab dem nächsten Saisonwechsel. Der Kader-Umschlag trägt `formatByDisciplineId.dauer` jetzt auch für Breaking und I-Spy (`"alt" | "neu" | "neu2"`);
fehlt er, rechnet der Motor `neu2` (Vorgabe). Der Eingabe-Hash trägt `dauerRegel` für Breaking und I-Spy **nur unter `neu2`** (unter `alt`/`neu` bleibt der Hash des Vorlaufs derselbe).
Schalter nur auf dem Server: `OLY_DAUER_REGEL` leer / `neu2` / `an` = Vorgabe, `neu` = Stand vom 30.11., `alt` = vor dem 30.11., `aus-sofort` = Notbremse. Kein neuer Build-Arg
(`NEXT_PUBLIC_OLY_DAUER_REGEL` besteht, Dockerfile, compose, `.env.example` und `oly-image.yml` bleiben unverändert). Messhebel `window.__arena.dauerBloecke("alt"|"neu"|"neu2"|null)`.

## 4. Anker (PP, C2, E1)

Wie am 30.11.: der Roh-Wert der neuen Länge wird über eine gemessene Quantil-Abbildung auf die Skala der Referenz zurückgeführt (`data/generated/dauer-wert-faktor.json`, Skript
`scripts/miss-dauer-wert-faktor.mjs --nur=i-spy,breaking,breaking-gauntlet --schreibe`, die fünf alten Einträge bleiben unverändert). Schlüssel `i-spy`, `breaking` (Tag-Team) und `breaking-gauntlet`
(eigene Referenz und eigene C2-/E1-Anker). „alt“ meint dort den Stand der Referenz (Regel `neu`), „neu“ die Regel `neu2`. p50 k=6: I-Spy × 1,36, Tag-Team × 1,98, Gauntlet × 2,25.
E1: die Punkte-Marge wird für I-Spy, Breaking und Breaking-Gauntlet durch das gemessene Margenverhältnis geteilt (der Seitenstand ist die Summe zweier Hallen bzw. die Lebenden zweier Kämpfe).
Die Marge ist nur über Medianverhältnisse abgeleitet und bei kleinen ganzzahligen Ständen grob (Breaking k=5 × 1,75, k=6 × 2); nicht gegen einen Ligalauf geprüft.
Prüfung `scripts/pruefe-dauer-anker.ts` kennt die drei neuen Schlüssel.

## 5. Dauer

`node scripts/miss-spieldauer-gebucht.mjs breaking breaking-gauntlet i-spy --k=2,4,6` (Sechzigstel im gebuchten Format; die Tafel-Pausen zählen mit). Für schnelle Wiederholungen ohne Browser
gab es dieselbe Rechnung über den Node-Motor (bitgleich zu Chromium: die Vorher-Werte 118/122/134 und 108/106/104 kamen identisch heraus).

## 6. Pp (Matrix gelesen, nicht verändert)

`node scripts/messe-arena-einfluss.mjs <diszi> 48 --node [--saat-versatz=10000000]`, `OLY_FORM_MODUS=echt`. Tag-Team 10,6 / 13,4, I-Spy 19,1 / 16,3 (Pflichtschranke 25; vorher 23,7 / 15,1).
Gauntlet (Rückweg-Format, `--breaking-format=gauntlet`) mit zwei Ketten 13,8 / 13,8; vor dieser Runde war es nicht neu gemessen.

## 7. Fingerabdruck

| | Wert |
|---|---|
| GESAMT main (Spielzeit-Regel) | `342399285fff` |
| **GESAMT nachher** | **`26c837519980`** (93 Einträge) |
| `DAUER-NEU` (9 Zeilen, außerhalb von GESAMT, die früheren Werte) | `73f23fb9e64f` |
| `BREAKING-GAUNTLET` (alter Gauntlet, unverändert) | `031655024229` |
| `BREAKING-GAUNTLET-NEU2` (zwei Ketten, außerhalb von GESAMT) | `910f1b54f9aa` |

Bewegt sind nur `spiele breaking`, `spieleBuehneGauntlet breaking` und `spiele i-spy` (je Saat 1/7/42). Alle anderen Schutzsummen sind unverändert (`DAUER-ALT`, `EIN-MASS-ALT`,
`WERTUNGSMODUS-ANDERS/-HEUTE`, `BUEHNE-INHALT-ALT`, `SPIELZEIT-ALT` …). Die `DAUER-NEU`-Zeilen treffen die früheren GESAMT-Werte byte-genau.

## 8. Abgleich im echten Spiel

**Motor-Seite (virtuelle Uhr, Tempo 1x, k=6, 1920x1080, `scripts/pruefe-dauer-bildfolge.mjs`):** Echtzeit I-Spy 238 s, Tag-Team 237 s, Gauntlet 222 s (alle im Band 220-280); die Tafel haelt an (Zeiger steht), Endstand im Kopf = Sonde (3145 : 3492, 6 : 0, 2 : 0). Bilder in `dauer-breaking-ispy-01-12/`.
**Echte Foundation-App (neues Spiel, 32 KI-Teams, Spieltag 5, I-Spy, k=3, 1920x1080, `scripts/dauer-sicht-vorbereiten.ts` + `dauer-app-aufnahmen.mjs`):** Umschlag `dauer: neu2`, Halle 1 -> Tafel (Zeiger steht) -> Halle 2 mit anderer Kulisse und Karte, Endstand 2440 : 2018 = Sonde. Die Echtzeit (400 s) ist NICHT aussagekraeftig: auf dem ausgelasteten Rechner lief die Seite mit rund einem Drittel der Bildrate. Die Tafel lag dort auf dem Zug-Verlaufsstreifen und ist danach hochgesetzt worden (nicht erneut aufgenommen). Breaking in der App und die grosse Tafel-Karte des Breaking sind NICHT in der App aufgenommen (Rechnerspeicher, Budget).

## 9. Offen / nicht gemacht

- k=2: Tag-Team 0,721 und I-Spy 0,729 liegen unter der Mindestschranke 0,75 (vorher 0,679 / 0,720). Das ist die bekannte Schwäche der Feldgröße 2 (vier Teilnehmer); gelöst ist sie nicht.
- Die Pp-Messung ist nicht gepoolt (zwei Ströme einzeln, kein `poole-arena-einfluss.mjs`).
- E1-Marge: nur über Medianverhältnisse, nicht gegen einen Ligalauf geprüft.
- `pps-referenz-frische` bleibt wie auf main (jede Motoränderung macht alle Referenzen „veraltet“, continue-on-error).

## 10. Abnahme nach dem Merge mit main (05.12.)

Merge von `origin/main` (Engine in Modulen `arena-engine/`, TDM-Serie): `dauerRegel "neu2"` = TDM-Serie + Breaking + I-Spy, eine Stufe (kein `neu3`; im Abbild trägt kein Spielstand einen `dauerRegel`-Stempel).
**Fingerabdruck** (`--node --soll-pruefen`): GESAMT `126b919516b6` -> `5ead8b38384c` (93 Einträge); bewegt sich NUR `spiele breaking 1|7|42` (`618a78380a90`/`9fcfb85a5f9a`/`ae3a91006f01` -> `90207a2a62cf`/`0a6bad2a1bc2`/`07bee019fed3`),
`spieleBuehneGauntlet breaking 1|7|42` (`65abaf6eb16d`/`690023b8a354`/`f27b0c7c420d` -> `54d24d0c2463`/`57751b1b0b4e`/`bebeeeb0374b`) und `spiele i-spy 1|7|42` (`1bc2c9096773`/`2eda83dcc23c`/`a9caf1fa6ad7` -> `b936c3e16cbc`/`f6899bfa5e7e`/`0acaf2fe3e90`).
Rückweg: `DAUER-NEU 73f23fb9e64f` (9 Zeilen, = die früheren Werte) und `BREAKING-GAUNTLET-NEU2 910f1b54f9aa`, beide ausserhalb von GESAMT, jeweils identisch zum Branch-Stand vor dem Merge; alle anderen Schutzsummen (u. a. `TDM-EINZEL`, `TDM-GEFECHT`, `DAUER-ALT`) unverändert zu main.
**rho je Spiel k=6** (`miss-alle-disziplinen.mjs 24 breaking i-spy --node`, 24 Spiele, 5 Kader-Varianten): Breaking 0,930, I-Spy 0,840 (Branch: 0,927 / 0,848, innerhalb des Rauschens); `HUD_RANGTREUE_JE_SPIEL` unverändert.
**App (Spielstand-Kopie, neues Spiel Spieltag 8, I-Spy + Breaking, k=3, 1920x1080, Echtzeit 1x):** `app-i-spy-merge-*.jpg` (Halle 1 -> Tafel -> Halle 2 „Zug 1/22“ -> Ende 44/44, 263 s im Band, Endstand im Kopf = Sonde, Umschlag `neu2`) und `app-breaking-*.jpg`
(Tag-Team: Runde 1 -> Tafel „Zwischenstand nach Runde 1 von 2, 3 : 0, Gleich: Runde 2 · alle wieder bei vollen HP · die Geräte werden härter“ -> „RUNDE 2 · GANG 25“ -> Ende 5 : 0 = Sonde, 156 s bei k=3, das Band gilt für k=6). Keine Zeitlupe (Tempo 1x, Uhr = Echtzeit).
Auffälligkeit: unter der Breaking-Tafel scheinen Reste des Banners „GEBROCHEN / WECHSEL“ durch (Banner und Tafel überlagern sich kurz), gleiches beim Endbanner „GIBT AUF“; optisch, nicht Wertung, nicht behoben.

## 11. Banner-Fix (05.12.): Zwischentafel und Ende ohne Überlagerung

Reine Anzeige (Fingerabdruck gleich Soll, GESAMT `5ead8b38384c`). Module `40-buehne-chassis` (die Tafel räumt Callout und HUD-Einblender beim Start sofort weg), `43-disziplin-breaking-motor` (Geräte-Plakette, WECHSEL-Fenster und Aufgabe-Banner entfallen, solange die Tafel steht; beim Ende bleibt nur das Aufgabe-Banner, das WECHSEL-Fenster des letzten Gangs entfällt ganz),
`46-buehne-bilder-...` (B5-Stempel „GEBROCHEN“ nicht unter der Tafel), `70-ui-effekte-zeit-livestand` (während der Tafel startet kein neues Callout). Ein neues Zentrums-Banner ersetzt das vorige (ein DOM-Element), es stapelt nichts.
Bilder: `app-breaking-gauntlet-*.jpg` (echte App, Gauntlet, k=3: Tafel „Runde 1 von 2“ sauber, Ende mit EINEM Banner „GEBROCHEN / Venom scheidet aus“) und `breaking-k6-1920-tafel-1.jpg` / `-ende.jpg` (Motor-Seite, Tag-Team, k=6, 244 s: Tafel sauber). Die Tag-Team-Ansicht in der echten App konnte nicht aufgenommen werden (die Spielplan-Auswahl der Kopie lieferte nur Gauntlet-Spieltage), ihr Tafel-Pfad ist über die Motor-Seite belegt.
**Offen, nicht in diesem Merge:** die innere Bühnen-Anzeige (Spielername, Standzeit, PEINIGT/HÄLT AUS) scheint in der App unter den Spielerkarten der Seitenleisten durch. Das liegt an der Arena-Seite (Karten über der Leinwand), nicht an dieser Änderung; weder Branch noch main haben die Geometrie der inneren Anzeige geändert. Fix übernimmt der Arena-Layout-Agent.
