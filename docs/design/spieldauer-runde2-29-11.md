# Spieldauer Runde 2: Basketball, Takeshi, Battlefield-Pod (29.11.)

Chris, 29.11., zu `docs/design/spieldauer-angleichen-29-11.md`: „bau das, alles mit deinen Empfehlungen“. Drei Aufträge:

1. **Basketball kürzer** (~6 min bei 1×). Danach gilt das Band 3–6 min (180–360 s bei 1×) für alle Disziplinen.
2. **Takeshi ohne Zeitlupe:** ein längerer Parcours bei normalem Tempo, Bremse zurück auf 2, mindestens 3 min auch im Vierer-Pod.
3. **Battlefield im Vierer-Pod:** 7:32 → etwa 3:30.

## 1. Ergebnis auf einen Blick

| | vorher (#1799) | nachher | Weg |
|---|---:|---:|---|
| Basketball, Tempo 1× | 574 s (9:34) | **356 s (5:56)** | `ZEIT_DEHNUNG.basketball` 1,5 → **0,93** (nur Anzeige) |
| Takeshi Duell | 198 s (Bremse 3,3, Zeitlupe) | **200 s** (Bremse 2) | langer Kurs, Stempel `takeshiKurs` (Wertung) |
| Takeshi Vierer-Pod | 185 s (Bremse 3,3) | **192 s** (184–204, Bremse 2) | dito |
| Battlefield Vierer-Pod | 452 s (332–452) | **212 s** (160–218) | eigene Pod-Dehnung 5 → **2,4** (nur Anzeige) |
| Battlefield Duell | 162 s | 162 s | unverändert |

Dauer = Sechzigstel bis `vorbei()` / 60 × `ANZEIGE_BREMSE` (Sonde `sondenLauf`, wie `scripts/miss-spieldauer.mjs`), Median der Saaten
1/7/42/1337/4242 (Pods: Kader-Familie). Gemessen über den Node-Motor (gleiche Sonde, bitgleich zu Chromium); die Browser-Gegenprobe steht
in Abschnitt 6.

**Fingerabdruck** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`): Abschnitt 5.

## 2. Basketball

- Chris' Wortlaut war „Dehnung 1,5 → 1,0“. **Gemessen ergibt 1,0 aber 384 s (6:24), über dem Band.** Die Schätzung „~6:08“ in der
  Vorrunde stammte aus einer Messung vor dem 18.11. Die 24 s über 4 × 90 Sim-s sind die angehaltene Uhr (Freiwurf-Formation, Pausen),
  die in Sim-Sekunden laufen und zur Wertung gehören.
- **Gewählt: 0,93** → 356 s (5:56). Damit liegt Basketball im Band und trifft „~6 min“. Das Spiel läuft 7 % schneller als die
  Simulationszeit; gegenüber 1,0 ist das kaum sichtbar, gegenüber 1,5 deutlich (die Spielzüge laufen 1,6-mal so schnell wie seit 18.11.).
  **Für Chris:** Ist ihm das beim Zusehen zu schnell, ist 1,0 (6:24) der Rückweg; dann gilt für Basketball eine begründete Ausnahme
  vom Band.
- Reine Anzeige: Feldspiele ticken über `anzeigeSechzigstel` mit festem 1/60 (Render-Interpolation `viSchnappschussKF`); 0,93 heißt
  „manchmal zwei Ticks in einem Bild“, wie bei Tempo 2×. Fingerabdruck unverändert (alle Basketball-Zeilen gleich).
- Wächter `tests/tempo-je-disziplin.test.ts`: Basketball ohne Ausnahme im Band 180–360 s.

## 3. Takeshi: der lange Kurs (Wertungsänderung)

### 3.1 Was sich ändert

| | alt (bis 29.11.) | lang (neu) |
|---|---|---|
| Strecke | 1 | **1,7** |
| Fallen | 14 (zweimal die sieben Arten) | **24** in derselben Dichte je Meter (Abstand 0,069 alter Strecke) |
| Route | 12 Wegpunkte, 1390 px | **16 Wegpunkte, 2403 px** (= 1,73 × alt) |
| Figurentempo in Pixeln | Bezug | **1,02 ×** (Route / (Faktor × alte Route)) |
| Anzeige-Bremse | 3,3 (Zeitlupe ×0,3) | **2** (wie bis 28.11.) |
| Nervenkosten je Sturz | 27 | **0,75 × 27** |
| Burgpunkte je Falle | Stufe × (1 − Stopp-Anteil) | dasselbe **× 14/24** |

- **Gleich je Meter:** Was in Streckenanteilen eine örtliche Größe ist, ist durch 1,7 geteilt: Rempel-Fenster vor der Falle
  (`tackleFenster`), Gedränge-Radius, Rempel-Reichweite (0,035), Kamera-Vorlauf und -Rückblick. Antritt (3,2 s) und alle Zeiten an der
  Falle bleiben in Sekunden, weil die Figuren in Pixeln gleich schnell laufen.
- **Puste je Rennen:** Verbrauch und Erholung je Sekunde / 1,7 (wie beim Zeitfahren). Ohne das: rho 0,806 (die Puste trug zu viel).
- **Nerven 0,75:** Mit vollen Kosten schieden auf 24 Fallen 45 % aus (alt 24 %), mit 14/24 nur 12 %. 0,75 hält die Ausscheide-Quote
  des Grundkurses (gemessen 25–27 %) – „wer dreimal fällt, ist raus“ bleibt ungefähr so häufig wie vorher.
- **Burgpunkte × 14/24:** Die Sterne bleiben auf der alten Skala, der Zielbonus (Platz) behält sein Gewicht. `burgpunkte()` ist die eine
  Zahl für Mauer, HUD, Boxscore und `wert()` (gezeigt = gebucht).
- **Die Route** (Motor `TK_ROUTE_LANG`, Zonen `TK_ZONEN_LANG`, Tümpel `TK_TUEMPEL_LANG`): Start oben links am Torii, durch den Wald nach
  rechts, Kehre nach links über die Holzbauten, hinunter an den linken Rand, über den Steg den ganzen See entlang, den Hang hinauf und von
  unten durch den Burghof ins Tor. Kein Abschnitt kommt einem anderen näher als 134 px (alt 180 px), keiner kreuzt. Hindernisse und
  Kulisse nur aus den vorhandenen Bildern (Fallen-Bilder, Torii, Burg, Tribünen, Bäume) – keine Bestellung.
- Das lange Rezept ist ein `Object.create(BAHN_ART["takeshis-castle"])` mit eigenen Feldern, damit Messungen, die `jeSeite` am Grundrezept
  umschreiben (Pod-Sonden), auch den langen Kurs treffen.
- Die Mess-Schleifen laufen bis 90 × Faktor Sim-s (`bahnMaxT()`), sonst brächen lange Rennen nach 90 s ab.

### 3.2 Gewählt aus der Messung

`OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node 24 takeshis-castle [--takeshi-kurs=…]`, Kader-Familie:

| Variante | rho je Spiel | Saison | Dauer Duell / Pod (bei Bremse 2) | ausgeschieden (Pod k=4) |
|---|---:|---:|---|---:|
| **alt** (Grundkurs) | **0,844** (Spannweite 0,098) | 0,963 | 116 s / 112 s | 24 % |
| Faktor 1,7, 24 Fallen, Nerven voll | 0,850 | 0,965 | 188 s / 188 s | 45 % |
| dito, Nerven 14/24 | 0,856 | 0,930 | 216 s / 204 s | 12 % |
| **dito, Nerven 0,75 (gewählt)** | **0,869** (0,092) | 0,944 | **200 s / 192 s** | **26 %** |
| dito, Puste je Sekunde (nicht je Rennen) | 0,806 | 0,972 | – | – |
| Faktor 1,8, 25 Fallen | 0,842 | 0,958 | 176 s / 196 s | – |
| Faktor 1,7, 21 Fallen (drei Durchgänge) | 0,849 | 0,958 | – | – |

„Mehr Ereignisse helfen fast nie“ (CLAUDE.md) bestätigt sich: 24 statt 14 Fallen heben rho kaum (0,844 → 0,850). Der Gewinn auf 0,869
kommt aus den Nerven: weniger Ausscheiden durch eine Falle mehr oder weniger, also weniger Zufall in der Platzierung.

### 3.3 Abnahme

**rho je Spiel nach Feldgröße** (`--je-seite=k`, 24 Spiele, Kader-Familie, Form echt):

| k | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| alt | 0,883 | 0,860 | 0,822 | 0,847 | 0,844 |
| lang | 0,875 | 0,901 | 0,839 | 0,864 | 0,869 |

Jede Feldgröße über 0,75, vier von fünf über dem alten Wert; k = 2 liegt 0,008 darunter, innerhalb der Spannweite (0,16–0,18).

**Vierer-Pod** (`node scripts/miss-bahn-pod-abnahme.mjs takeshis-castle 2 --node --je-seite=4`, 210 Gruppen, zwei Ströme):

| | rho je Rennen | Team-rho | bestes Team gewinnt | Star auf 1 | ausgeschieden |
|---|---|---|---|---|---|
| alt | 0,885 / 0,887 | 0,870 / 0,863 | 85,5 / 82,6 % | 80,0 / 78,8 % | 23,6 / 24,6 % |
| lang | **0,901 / 0,903** | 0,864 / 0,880 | 83,6 / 84,0 % | 81,0 / 81,0 % | 25,5 / 27,1 % |

**Pp-Abweichung** (`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs takeshis-castle 96 --node`, Strom 0 / 10 Mio.):
PP_PLATZHALTER

### 3.4 Stempel, Rückweg, Anker

- Stempel `seasonState.takeshiKurs = { seasonId, regel: "alt" | "lang" }` (`lib/resolve/takeshi-kurs.ts`, Muster
  `zeitfahren-strecke.ts`). Abfrage nur über `takeshiKursFuer(gameState)`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten
  Saisonwechsel. Stempelkette: `save-repository.ts` und `legacy-matchday-result-apply-service.ts` (je eine Klammer mehr).
- Rückweg `OLY_TAKESHI_KURS=alt` (neue Saisons), Notbremse `=aus-sofort`. Im Browser `NEXT_PUBLIC_OLY_TAKESHI_KURS`. Eingetragen in
  `deploy/hetzner/docker-compose.yml` (Container und Build-Arg), `Dockerfile`, `.github/workflows/oly-image.yml` und `.env.example`.
- Reise zum Motor: Kader-Umschlag `formatByDisciplineId.takeshiKurs` (`arenaFormatByDisciplineId`, Takeshi und „alle“), Eingabe-Hash
  (nur Takeshi). **Fund beim Bau:** Der Bahn-Pod-Runner (Liga-Buchung, Chromium und Node) setzte gar keinen Umschlag; jetzt reicht er für
  Takeshi `bahnPodFormatUmschlag()` mit (die Staffel bleibt ohne, Zeichen für Zeichen wie vorher).
- Messhebel `window.__arena.takeshiKurs("alt" | "lang" | {faktor, fallen, nervenNorm, pusteJeRennen, …} | null)`, Sonde
  `takeshiKursStand()`; Schalter `--takeshi-kurs=` an `miss-alle-disziplinen.mjs`, `messe-arena-einfluss.mjs`, `miss-bahn-pod-abnahme.mjs`
  (dort auch `--node`) und `ziehe-bahn-pod-referenz.mjs` (dito).
- **Anker je Regel** (Variante `kursAlt`, alter Kurs = unveränderte Kopien):
  - `bahn-pod-referenz.json` (`takeshis-castleKursAlt`): m90 der Platz-Lücken und p50/p99,5 des Läuferwerts. Gelesen von
    `resolveBahnPodMargeReferenz` / `resolveBahnPodSpielerPpReferenz` (neuer Parameter `variante`), also von der Pod-Buchung
    (`berechneBahnPodOverrides`) und den Spieler-PP (`bahn-pod-matchday.ts`).
  - `pp-skala-kalibrierung.json` (`takeshis-castleKursAlt`, C2) und `ergebnis-skala-kalibrierung.json` (`podKursAlt`, E1).
  - Die Werte des langen Kurses = die bisherigen × Verhältnis lang/alt aus dem Motor-Proxy `scripts/miss-takeshi-anker-proxy.ts`
    (210 Vierergruppen × 2 Ströme je k). Die Verteilungen verschieben sich wenig, weil die Burgpunkte normiert sind:

| k | m90 | Läufer p50 | p99,5 | Spanne Platz 1–4 (E1, Median der Lagen) | C2 rTop | C2 rMed |
|---|---:|---:|---:|---:|---:|---:|
| 2 | ×1,002 | ×0,976 | ×0,981 | ×0,963 | ×0,957 | ×0,966 |
| 3 | ×0,957 | ×0,989 | ×0,970 | ×0,969 | ×0,975 | ×0,983 |
| 4 | ×0,986 | ×0,981 | ×0,962 | ×0,975 | ×1,005 | ×1,017 |
| 5 | ×0,983 | ×0,980 | ×0,967 | ×0,983 | ×0,998 | ×0,965 |
| 6 | ×1,009 | ×0,979 | ×0,974 | ×0,984 | ×0,995 | ×1,035 |

  - Die Duell-Referenz `takeshis-castle-pps-referenz.json` bleibt: Takeshi läuft in der Liga nur im Vierer-Pod, das Duell ist Rückfall.
  - Nach der ersten Saison mit „lang“ aus Saves neu ziehen (`ziehe-bahn-pod-referenz.mjs`, `werte-pp-skala-aus.mjs`,
    `werte-ergebnisskala-aus.ts`).

## 4. Battlefield im Vierer-Pod

- Der Pod spielt das gebuchte Protokoll (`bfd5Gefecht`) als Replay in 2-s-Takten ab. Mit der Duell-Dehnung 5 dauerte ein Takt 10 s
  Wandzeit, die Figuren gingen mit `replayTempo` 170 Weltpixeln je Sim-Sekunde / 5 = 34 px je Wandsekunde.
- **Nur Anzeige reicht:** Eine eigene Dehnung für den Pod, `BF_POD_ZEIT_DEHNUNG = 2,4` (das Duell behält 5). Es sind dieselben Ticks
  (festes 1/60), nur mehr davon je Wandsekunde. Wege, Schläge und Eroberungsbalken bleiben im Takt, weil alles in Sim-Zeit läuft; der
  Endstand ist der gebuchte. Ein Takt dauert jetzt 4,8 s statt 10 s.
- Dauer 452 → **212 s** (Saaten 1/7/42/1337/4242: 218/160/218/212/164). Ziel 210 s.
- Team-rho und Einzel-rho unverändert, weil die Wertung nicht angefasst ist (Fingerabdruck: `spieleBattlefieldPod` gleich).
- Lesbarkeit: Abschnitt 6.

## 5. Fingerabdruck

Vorher = origin/main mit #1799 (`OLY_MOCKUP_DIR` auf die main-Engine), nachher = dieser Stand, beide `--node`:

| Summe / Zeile | main | nachher |
|---|---|---|
| GESAMT (93) | `eef83f8b7a61` | **`cb73ac02bd42`** |
| `spiele takeshis-castle 1/7/42` | 805eb59fb17d / d908e2967e81 / c2f0477dfcb8 | c5f37a82eceb / d10d4644811f / 05009ac2e412 |
| `spieleBahnPod takeshis-castle` | a8854467ebc5 | b254561cc8f7 |
| TAKESHI-KURS-ALT (4, neu, außerhalb) | – | **`1a566bff70bd`** (je Zeile genau der alte Wert) |

- Nur diese vier Zeilen bewegen sich. Alle anderen 89 GESAMT-Zeilen und alle Schutzsummen (CLIMBING-STANDARD, BATTLEFIELD-ORTE3/-D5,
  HOCKEY-TORWART-ALT, BASKETBALL-PUSTE-ALT/-DEFENSE-ALT, BREAKING-GAUNTLET, EIN-MASS-ALT, WERTUNGSMODUS-ANDERS/-HEUTE, TDM-GEFECHT(-ALT),
  MINI-DM-FFA(-ALT), ZEITFAHREN-STRECKE-ALT) sind byte-gleich.
- Basketball (Dehnung) und Battlefield-Pod (Pod-Dehnung) bewegen keine Zeile: reine Anzeige.

## 6. Sichtprüfung

BILD_PLATZHALTER

## 7. Prüfungen

PRUEF_PLATZHALTER

## 8. Drin / angepasst / offen

- **Drin:** Basketball im Band (5:56); Takeshi als langer Kurs mit Stempel, Rückweg, Notbremse, Umschlag, Hash, Anker je Regel, Bremse 2;
  Battlefield-Pod 3:32 über die Anzeige; Wächter für das Band (Basketball, Battlefield-Pod) und für Takeshi (Bremse 2, Kurs).
- **Angepasst:** Basketball 0,93 statt der genannten 1,0 (1,0 ergäbe 6:24, s. Abschnitt 2). Takeshi-Nervenkosten 0,75 je Sturz
  (Ausscheide-Quote wie vorher), nicht im ursprünglichen Vorschlag 5.11.
- **Offen / für Chris:**
  - Basketball bei 0,93 ansehen; ist es zu schnell, zurück auf 1,0 (6:24, Ausnahme vom Band).
  - Hockey (8:04) und Gewichtheben (7:22) liegen weiter über 6 min (Chris-Vorgaben); die neun zu kurzen Disziplinen aus Runde 1
    (Vorschläge 5.1–5.9) sind nicht Teil dieser Runde.
  - Die echte App (kein Dev-Server) ist nicht geprüft; geprüft ist die Motor-Seite.
  - Takeshi-Anker nach der ersten Saison mit „lang“ aus Saves neu ziehen.
