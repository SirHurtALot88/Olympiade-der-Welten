# Takeshi: der lange Kurs mit zweitem Abschnitt (30.11.)

Chris, 30.11.: Die Abspielgeschwindigkeit muss in allen Disziplinen gleich und natürlich sein. Keine Zeitlupe, nur um die Dauer zu füllen; eine
zu kurze Disziplin bekommt mehr Inhalt. Zielband für die Spieldauer, bei jeder Kadergröße k = 2..6: **3 bis 5 Minuten, Ziel etwa 4, höchstens 5**
(die Fassung „höchstens 6“ ist ersetzt). **Präzisiert am selben Tag:** das Band gilt für den **vollen Kader (k = 6)**; mit weniger Spielern darf es kürzer
sein und wird nicht gestreckt, gemessen wird bei k = 6, bei k = 2 nur eine Stichprobe (hier trotzdem alle fünf k, die Sonde ist billig). Grundlage: `docs/design/spieldauer-alle-formate-30-11.md` (Takeshi ohne Bremse 85 bis 101 s, Figurentempo schon
im natürlichen Band 1,6 bis 1,8 Figurenhöhen/s).

## 1. Kurzfassung

- **Die Zeitlupe ist weg.** `ANZEIGE_BREMSE` kennt nur noch Climbing (anderer Auftrag); die Phase „Zeitlupe ×½“ erscheint bei Takeshi nicht mehr.
- **Neuer Kurs „weit“** (Standard für neue Saisons): zwei Abschnitte in einer 2,2-fach breiten Welt, Strecke ×3,8 (Kurs lang: ×1,7), 64 Fallen
  (lang: 24), Nerven 0,44 je Sturz, Burgpunkte × 14/64. Abschnitt 1 ist Midoriyama wie bisher (Torii, Wald, Holzbauten, See und Steg), am
  **Außentor** beginnt Abschnitt 2, der **Burghof**: Kopfsteinpflaster, Zinnenmauer, Türme und Banner, ein Zinnengang nach Osten, die Kehre am Ostwall,
  der Rückweg nach Westen und der Anstieg ins Haupttor der Burg.
- **k = 6: 228 s (3:48; Saaten 224 bis 236), Ziel 240 s.** Kleinere Kader sind nicht gestreckt und liegen trotzdem bei 210 bis 232 s (die Dauer hängt am
  Streckenfaktor und an den Stopps, kaum an k). Vorher ohne Bremse 1:26 bis 1:38, mit Bremse 2 2:52 bis 3:24 (k = 2, 4, 6). Die Figuren laufen in Pixeln
  0,95-mal so schnell wie auf dem Grundkurs (Kurs lang: 1,02-mal), Figurenhöhen/s im Band 1 bis 3.
- **Abnahme:** rho je Spiel 0,875 (Kader-Familie, 24 Spiele), im Vierer-Pod 0,920 bis 0,952 (k = 6: 0,924 / 0,920); Pp-Abweichung **22,9 / 22,0** (Kurs lang
  21,0 / 24,1).
- **Fingerabdruck:** GESAMT `4a6c6fb7e51f` (main mit Climbing-Route) → **`0e8a28ea52c3`**, bewegt sich nur durch die vier Takeshi-Zeilen; der Kurs vom 29.11. steht als
  `TAKESHI-KURS-LANG 14609897220f`, der alte als `TAKESHI-KURS-ALT 1a566bff70bd`, beide außerhalb von GESAMT und bit-gleich zu den früheren Werten.

## 2. Was sich ändert

| | alt (bis 29.11.) | lang (29.11.) | **weit (30.11.)** |
|---|---|---|---|
| Strecke (Faktor) | 1 | 1,7 | **3,8** |
| Welt | 1 W | 1 W | **2,2 W (1240 × 470 je W), die Kamera folgt** |
| Fallen | 14 | 24 | **64** (Dichte je Meter 1,19 × lang) |
| Route | 1390 px | 2403 px | **5010 px, zwei Abschnitte** |
| Nervenkosten je Sturz | 1 | 0,75 | **0,44** |
| Burgpunkte je Falle | 1 | 14/24 | **14/64** |
| Anzeige-Bremse | 3,3 → 2 | 2 | **keine** |
| Sicherheitsdeckel | 60 s | 60 s | **60 s × Faktor** (nur ab Faktor > 2; sonst bit-gleich) |

**Die Route** (Motor `TK_ROUTE_WEIT`, Zonen `TK_ZONEN_WEIT`, Tribünen `TK_TRIBUENEN_WEIT`): Abschnitt 1 ist die Route des Kurses lang bis zur
unteren Geraden (Torii, Wald, Kehre über die Holzbauten, der Steg über den See); sie läuft nicht den Hang hinauf, sondern bei x = 1,0 W durch das
**Außentor** (Turm, Torbalken mit gelber Linie, Banner). Abschnitt 2 ist der Burghof (x 1,0 bis 2,2 W): untere Bahn nach Osten (y 0,85 bis 0,91 H),
Kehre am Ostwall, mittlere Bahn nach Westen (y 0,54 bis 0,60 H) und der letzte Anstieg auf das Torhaus bei (1,10 W, 0,36 H). **Burg** am Routenende
wie bisher (Torhaus, Mauer, Türme, Banner), dazu die Zinnenmauer des Hofs nach Osten bis zum Ostwall (Turm und Banner alle 480 px). Kein Abschnitt
kommt einem anderen näher als 126 px, keiner kreuzt (Wächter). Die Route ist 5010 px = 3,60 Grundkurse bei Faktor 3,8: Figurentempo in Pixeln 0,95 ×
Grundkurs (Kurs lang 1,02 ×).

**Hinter dem Faktor stecken drei Gründe:** Die Sim-Dauer hängt am Streckenfaktor und an der Fallenzahl (Stopps), nicht an der gezeichneten Länge.
Faktor 1,7 / 24 Fallen = 44 Sim-s (96 s Anzeige); Faktor 3,8 / 64 Fallen = 105 Sim-s (228 s bei k = 6). Fallendichte je Meter 19 % über dem Kurs lang, weil
der Hof dichter bestückt ist; mehr würde das Gedränge unlesbar machen. Erste Fassung (Faktor 3,6, 60 Fallen) lag bei 212 bis 222 s, auf Chris' Präzisierung
(k = 6 bei ~240 s) auf 3,8 / 64 angehoben; Faktor 4,2 / 58 Fallen hätte 230 bis 246 s gegeben, aber 5800 px Route gebraucht.

**Was in der Engine dafür angefasst ist** (nur Takeshi, alle anderen Bahnen Zeichen für Zeichen wie vorher):
- `TK_KURS_KONSTANTE.weit`, `tkLangArt` (Felder `weltF`, `innenhof`, `tribuenen`), `tkWeltW()`;
- Kamera: Klemme an die Weltbreite, Zoom bis 0,85 (das Feld zieht sich über den Hof auseinander), bei Zoom < 1 vertikal zentriert;
- Boden: Wiese und Blumen über die ganze Welt, Boden-Cache über die Weltbreite, Burghof-Pflaster, Zinnenmauer, Außentor; Bäume nur in Abschnitt 1;
- `bahnDeckelSek()` statt der festen 60 s (die 60 s deckelten die Dauer bei 132 s: **Fund beim Bau**, bei Faktor 3,8 sind es 228 s);
- `ANZEIGE_BREMSE` ohne Takeshi.

## 3. Messung

### 3.1 Spieldauer (Vierer-Pod, Live-Kader, Tempo 1×)

`node scripts/miss-spieldauer-gebucht.mjs takeshi-pod --k=2,3,4,5,6 --saaten=1,7,42` (Sechzigstel × Dehnung 2,17, ohne Bremse), Daten in
`data/generated/takeshi-spieldauer-30-11.json`:

| k | 2 | 3 | 4 | 5 | **6** |
|---|---:|---:|---:|---:|---:|
| ohne Bremse, Kurs lang (29.11.) | 86 | 98 | 96 | 98 | 96 |
| mit Bremse 2, Kurs lang (29.11.; gemessen k = 2, 4, 6) | 172 | – | 200 | – | 204 |
| erste Fassung weit (Faktor 3,6 / 60 Fallen), Median | 212 | 218 | 212 | 222 | 212 |
| **weit (Faktor 3,8 / 64 Fallen), Median der Saaten 1/7/42** | 222 | 210 | 224 | 226 | **228** |
| weit, Spannweite der drei Saaten | 216–222 | 210–222 | 220–232 | 220–230 | **224–236** |
| weit, Wanduhr (Playwright-Uhr, Anpfiff bis Endstand, Saat 1) | 214 | – | – | – | **219** |

Der volle Kader (k = 6) liegt bei 228 s (Wanduhr 219 s, Ziel 240 s, Band 180 bis 300 s); die kleineren Kader sind nicht gestreckt und liegen mit 210 bis 226 s
trotzdem im Band, weil die Dauer am Streckenfaktor und an den Stopps hängt, kaum an der Läuferzahl. Das Duell (Rückfall, 12 Figuren) braucht 282 s
(`miss-tempo-je-disziplin.mjs`). Der Wächter `tests/takeshi-langer-kurs-30-11.test.ts` hält k = 6 (200 bis 300 s, Median 240 ± 25) und die Obergrenze für die
übrigen k fest.

### 3.2 rho und Pp

| | alt (18.11.) | lang (29.11.) | **weit** |
|---|---:|---:|---:|
| rho je Spiel (Kader-Familie, 24 Spiele, Form echt) | 0,844 | 0,869 | **0,875** (Spannweite 0,075) |
| rho Saison | 0,963 | 0,944 | 0,916 |
| Pp-Abweichung Strom 0 / 10 Mio. (n = 96) | 18,9 / 20,8 | 21,0 / 24,1 | **22,9 / 22,0** |

Pod (`miss-bahn-pod-abnahme.mjs takeshis-castle 2 --node --je-seite=k`, 210 Gruppen, zwei Ströme; k = 6 Abnahmezahl, k = 4 und k = 2 Stichprobe):

| k | rho je Rennen (Strom 0 / 10 Mio.) | Star auf Rang 1 | bestes Team gewinnt | ausgeschieden |
|---|---|---|---|---|
| 2 | 0,945 / 0,952 | 86,4 / 86,9 % | 84,3 / 87,1 % | 21,0 / 21,8 % |
| 4 | 0,927 / 0,922 | 86,4 / 85,7 % | 88,6 / 86,2 % | 27,5 / 28,8 % |
| **6** | **0,924 / 0,920** | 83,6 / 85,7 % | 86,7 / 84,8 % | 37,6 / 39,0 % |

Jede gemessene Feldgröße weit über der Mindestschranke 0,75, dem Ziel 0,80 und dem angestrebten 0,85. Die Ausscheidequote bei k = 4 liegt bei ~28 % (Grundkurs
24 %; Nerven 0,44 gewählt, 0,40 gab 20 %, 0,50 gab 34 % bei 60 Fallen); sie steigt mit k, weil mehr Läufer an 64 Fallen einen Sturz haben. Pp: beide Ströme unter der
Pflichtschranke 25 und der höhere Wert unter dem des Kurses lang (22,9 gegen 24,1); der erste Strom liegt 1,9 über dem Kurs lang, der zweite 2,1 darunter,
also im Rauschen (die erste Fassung Faktor 3,6 / 60 Fallen: 20,9 / 21,8). Profil wie beim Kurs lang (Intelligence +3,1 / +2,7, Charisma +1,7 / +2,3, Awareness
+2,5 / +2,3 über der Matrix; Will −3,5 / −3,7, Stamina −3,5 / −2,7, Speed −2,8 / −3,7 darunter; Speed ist der bekannte Fall aus Task #150). Die Matrix ist
unberührt, das Rezept unverändert, nur 64 statt 24 Fallen werden gelesen. Das Optimum < 15 liegt ohne Matrix- oder Rezeptänderung nicht in Reichweite
(nächste Hebel: `fallenKoennen`, TECHNIK-Anteil der Kursmischung; offener Punkt).

### 3.3 Anker (C2, E1, Pod-Referenz)

Die Werte des Kurses lang (bis 30.11. ohne Suffix) sind unverändert als `takeshis-castleKursLang` / `podKursLang` kopiert (Variante `kursLang`); die Werte
ohne Suffix gehören jetzt dem Kurs weit = Werte lang × Verhältnis weit/lang aus dem Motor-Proxy (`scripts/miss-takeshi-anker-proxy.ts --von=lang --nach=weit`,
210 Vierergruppen × 2 Ströme je k, Form echt):

| k | m90 | Läufer p50 | p99,5 | Spanne Platz 1–4 (E1) | C2 rTop | C2 rMed |
|---|---:|---:|---:|---:|---:|---:|
| 2 | ×0,992 | ×0,954 | ×0,996 | ×1,040 | ×1,032 | ×1,000 |
| 3 | ×1,006 | ×0,925 | ×0,997 | ×0,974 | ×1,025 | ×1,044 |
| 4 | ×1,001 | ×0,934 | ×1,007 | ×1,016 | ×0,988 | ×1,017 |
| 5 | ×0,993 | ×0,936 | ×1,012 | ×1,017 | ×1,000 | ×1,009 |
| 6 | ×1,005 | ×0,925 | ×1,002 | ×0,985 | ×1,000 | ×1,000 |

Nach der ersten Saison mit „weit“ aus echten Spielständen neu ziehen (`ziehe-bahn-pod-referenz.mjs`, `werte-pp-skala-aus.mjs`, `werte-ergebnisskala-aus.ts`).

## 4. Stempel, Rückweg, gezeigt = gebucht

- `seasonState.takeshiKurs = { seasonId, regel: "alt" | "lang" | "weit" }` (`lib/resolve/takeshi-kurs.ts`). Neues Spiel ab Saison 1 „weit“; ein
  laufender Spielstand behält den Stempel seiner Saison (die laufende Saison läuft den Kurs, den sie hat, zu Ende, gebuchte Spieltage behalten ihren
  Kurs) und nimmt ab dem **nächsten Saisonwechsel** „weit“. Abfrage nur über `takeshiKursFuer(gameState)`.
- **Rückweg** `OLY_TAKESHI_KURS=lang` (neue Saisons mit dem Kurs vom 29.11.) oder `=alt` (alter Kurs); **Notbremse** `=aus-sofort` (jeder Rechenweg
  sofort alter Kurs). Im Browser `NEXT_PUBLIC_OLY_TAKESHI_KURS`. compose, Dockerfile, Workflow und `.env.example` kannten den Schalter schon (nur
  Kommentare angepasst; neu BAUEN).
- **Gezeigt = gebucht:** Kader-Umschlag `formatByDisciplineId.takeshiKurs` ("weit" geht neu zu Host, Chromium-Runner und Node-Motor), Eingabe-Hash
  (`arena-eingabe-hash.ts`, nur Takeshi), Anker-Variante `kursAlt` / `kursLang` / keine (`takeshiKursAnkerVariante`, gelesen von Pod-Buchung,
  Spieler-PP, Marge-Referenz).
- Messhebel `window.__arena.takeshiKurs("alt" | "lang" | "weit" | {faktor, fallen, nervenNorm, weltF, innenhof, route, …} | null)`.

## 5. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`:

| | main (29.11.) | **30.11.** |
|---|---|---|
| GESAMT (93 Einträge) | `4a6c6fb7e51f` | **`0e8a28ea52c3`** |
| `spiele takeshis-castle 1 / 7 / 42` | c5f37a82eceb / d10d4644811f / 05009ac2e412 | 9a67274f6068 / 00be5da4e73d / 4dabb33cf019 |
| `spieleBahnPod takeshis-castle` | b254561cc8f7 | 65fdcf5d2e43 |
| `TAKESHI-KURS-LANG` (4 Zeilen, neu, außerhalb) | – | **`14609897220f`** (je Zeile genau der bisherige GESAMT-Wert) |
| `TAKESHI-KURS-ALT` (außerhalb) | `1a566bff70bd` | `1a566bff70bd` (unverändert) |

Alle übrigen Zeilen und Schutzsummen sind byte-gleich zu main (Zeile für Zeile verglichen).

## 6. Abgleich im echten Spiel (App)

**Weg an „Noch nicht startklar“ vorbei** (Football-Agent, PR #1815): Kopie des `live-save`-Abbilds (Saison 2, Spieltag 3 = Takeshi k = 6 + Battlefield, Stempel `takeshiKurs: weit`
gesetzt, alle 32 Teams auf KI), der Spieltag über den Produktionspfad gebucht (`runLocalMatchdayAutoRun`, Vorlauf per Node-Quick-Sim, `OLY_ARENA_NODE_TIMEOUT_MS=400000`), ein Dev-Server
(`OLY_AUTO_EXPORT_SAVES=0 OLY_AUTO_EXPORT_PUSH=0 IS_WEBPACK_TEST=1`) unter `flock /tmp/oly-aufnahme.lock`, danach beendet. Die Arena spielt dann das gebuchte Rennen ab.
Bildfolge über das ganze Spiel bei **1920 × 1080 und 2560 × 1440** (Tempo 2×, ein Bild alle 12 s Wanduhr, `app-*` in `docs/design/takeshi-langer-kurs-30-11/`, Maße in `app-masse-*.jsonl`):
`app-00-vorstellung`, `app-10-lauf-02` (Midoriyama/Steg), `-04`, `-06`, `-08` (Burghof, zwei Bahnen), `app-20-endstand`.

- **Kamera folgt:** in beiden Auflösungen bleibt das Feld im Bild, der Zoom zieht sich im Hof auf; Zeitleiste oben läuft mit; keine Läufer außerhalb des Bildes, kein Seitenscroll der Leinwand
  (Leinwand 1899 × 720 bei 1920, 2560 × 970 bei 2560; die Arena-Seite scrollt unter dem Spielfeld wie bei den anderen Disziplinen).
- **Dauer:** Fortschritt 0,13 / 0,31 / 0,56 / 0,71 / 0,81 / 0,89 / 0,95 / 0,99 / 1,00 nach 12 · n s bei Tempo 2×; Sieger-Anzeige nach 108 s Wanduhr (= ~216 s bei 1×), Ende erkannt nach 126 bis
  137 s (= 252 bis 274 s bei 1×; die Bildfolge prüft nur alle 12 s und der Nachlauf mit „noch 1 im Rennen“ gehört dazu). Die Spielzeit-Uhr der Tafel zeigte 2:53 nach 84 s Wanduhr.
  Das passt zur Motor-Messung (k = 6: 228 s, Wanduhr 219 s) und liegt im Band 180 bis 300 s.
- **Endstand = Buchung:** Tafel und Banner zeigen in beiden Auflösungen „Lost Kingdom Sieger · 125 P“, dahinter Dire Legion 60,1 P, The Giants 25,6 P, Armageddon Aftermath 18 P
  (Burgpunkte-Zeile 60,1 · 125,0 · 18,0 · 25,6, Ligapunkte 2 · 1 · 0 · 0); es ist dasselbe Protokoll, das der Vorlauf gebucht hat (`arena_vorlauf` ok, Weg „node“). Ein Abgleich gegen die
  Liga-Tabelle war auf der Kopie nicht möglich, weil der Spieltag bewusst nicht weitergeschaltet wird.
- **Seitenfund:** die erste Seitenladung nach dem Dev-Server-Start stürzt gelegentlich ab (Speicher beim Übersetzen); das Skript lädt dann neu. Beim ersten Versuch bei 2560 stürzte die Seite ab (Out of Memory), der Wiederholungslauf lief durch.

Zusätzlich die Engine-Aufnahmen von der Motor-Seite `battle-mode.html` (Start, Ende Abschnitt 1, Hof, Ziel; `1920-k6-t*.png`, `2560-k6-t*.png`, k = 6, Saat 1, Tempo 1×):

| Zeit | 1920 × 1080 | 2560 × 1440 | zeigt |
|---|---|---|---|
| 0:06 | `1920-k6-t006.png` | `2560-k6-t006.png` | Start am Torii, Abschnitt 1 |
| 0:50 | `1920-k6-t050.png` | `2560-k6-t050.png` | Ende Abschnitt 1: Steg über den See, Außentor, Hof und Burg im Anschnitt |
| 1:50 | `1920-k6-t110.png` | `2560-k6-t110.png` | Abschnitt 2: Burghof, Zinnenmauer, Türme, zwei Bahnen |
| 3:45 | `1920-k6-t225.png` | `2560-k6-t225.png` | Ziel: Zieleinlauf, letzter Läufer scheidet vor dem Tor aus |

**Korrekturschleife** (jede Abweichung gesehen und behoben): (1) Die erste Fassung zeigte unter der Zinnenmauer einen Wiesenstreifen links der Hofkante → das Pflaster beginnt jetzt am linken
Burgflügel (x = 0,78 W). (2) Zwischen Burgflügel und Hofmauer fehlten 160 px Mauer → Lücke geschlossen, die Mauer läuft bis zum Ostwall durch. (3) Die Kamera klemmte an der Welt von 1 W; jetzt an
der Weltbreite 2,2 W, mit Zoom bis 0,85, damit das Feld im Hof nicht aus dem Bild läuft. (4) Der Deckel von 60 s kappte das Rennen bei 132 s → `bahnDeckelSek()`. **Liste drin / angepasst / fehlt:**
drin: zwei Abschnitte, Außentor, Burghof, mitlaufende Kamera, Zinnenmauer mit Türmen und Bannern, Außenwiese nur in Abschnitt 1; angepasst: Außentor als Turm plus Torbalken (kein Doppelflügel-Sprite
vorhanden); fehlt: eigene Hof-Kulissen (Brunnen, Galerie, Fackeln, siehe Offene Punkte). Kein Seitenscroll der Leinwand, keine Überlappung der HUD-Tafel mit dem Kurs.

## 7. Offene Punkte

- **Neue Kulissen: erledigt 07.12.** (`docs/design/pixellab-kulissen-07-12.md`). Stand davor (nur vorhandene PixelLab-Takeshi- und Burg-Assets, Guthaben abgelaufen): der Burghof ist aus
  `burg_mauer`, `burg_turm`, `burg_tor`, `deko_banner`, Kopfsteinpflaster-Kachel und Strichen gebaut. Für einen echten Remake-Stand fehlen: Innenhof-Boden
  mit eigenem Muster (Fugen, Platten, Wappen), Zinnengang mit Treppen, ein eigenes Außentor (Doppelflügel mit Wachtürmen statt Turm plus Balken),
  Zuschauergalerie auf der Mauer, Fackeln und Standarten im Hof, ein Innenhof-Brunnen. Bestellung erst, wenn Chris Guthaben und Freigabe gibt.
- **Ziel 240 s:** k = 6 liegt bei 228 s (Wanduhr 219 s). Mehr Dauer ginge über einen dritten Abschnitt (zusätzliche Weltbreite) statt über mehr Fallen.
- **Pp 22,9 / 22,0:** unter der Schranke 25, aber über dem angestrebten Optimum 15. Hebel: `fallenKoennen` (0,75), TECHNIK-Anteil der Kursmischung.
  **Erledigt 06.12.** (`docs/design/takeshi-pp-06-12.md`): eigenes Rezept des Kurses weit nach Kanalgewicht, Pp gepoolt 8,5 / 8,3, rho je Spiel 0,890.
- **Anker neu ziehen** nach der ersten Saison „weit“ aus echten Spielständen (Abschnitt 3.3), bis dahin Motor-Proxy.
- Die HUD-Rangtreue `HUD_RANGTREUE_JE_SPIEL["takeshis-castle"]` steht auf 0,875 (= `disziplin-abnahme.json`).
- Das Duell (Rückfall, in der Liga nicht gebucht) liest für „lang“ und „weit“ dieselbe Duell-Referenz (`takeshis-castle-pps-referenz.json` bleibt).
- Messwerkzeug: `scripts/miss-spieldauer-gebucht.mjs` kommt mit dem Spieldauer-Zweig (`claude/spieldauer-alle-formate-30-11`).
