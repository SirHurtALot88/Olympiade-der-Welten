# Spieldauer Runde 2: Basketball, Takeshi, Battlefield-Pod (29.11.)

Chris, 29.11., zu `docs/design/spieldauer-angleichen-29-11.md`: „bau das, alles mit deinen Empfehlungen“. Drei Aufträge:

1. **Basketball kürzer** (~6 min bei 1×). Danach gilt das Band 3–6 min (180–360 s bei 1×) für alle Disziplinen.
2. **Takeshi ohne Zeitlupe:** ein längerer Parcours bei normalem Tempo, Bremse zurück auf 2, mindestens 3 min auch im Vierer-Pod.
3. **Battlefield im Vierer-Pod:** 7:32 → etwa 3:30.

## 1. Ergebnis auf einen Blick

| | vorher (#1799) | nachher | Weg |
|---|---:|---:|---|
| Basketball, Tempo 1× | 574 s (9:34) | **356 s (5:56)** | `ZEIT_DEHNUNG.basketball` 1,5 → **0,93** (nur Anzeige) |
| Takeshi Duell | 198 s (Bremse 3,3, Zeitlupe) | **212 s** (208–216, Bremse 2) | langer Kurs, Stempel `takeshiKurs` (Wertung) |
| Takeshi Vierer-Pod | 185 s (Bremse 3,3) | **192 s** (184–204, Bremse 2) | dito; Figuren 0,82 statt 0,44 Figurenhöhen/s (Median) |
| Battlefield Vierer-Pod | 452 s (332–452) | **218 s** (160–218; fünf Saaten 212 s) | eigene Pod-Dehnung 5 → **2,4** (nur Anzeige) |
| Battlefield Duell | 162 s | 162 s | unverändert |

Dauer = Sechzigstel bis `vorbei()` / 60 × `ANZEIGE_BREMSE` (Sonde `sondenLauf`): `node scripts/miss-spieldauer.mjs takeshis-castle battlefield
--pods --saaten=1,7,42` im Browser (Median der Saaten, Pods mit der Kader-Familie; Staffel-Pod zur Kontrolle 206 s wie vorher). Basketball
über dieselbe Sonde im Node-Motor (dort zählt die Saat nicht; Feldspiel-Dauer hängt an der festen Spielzeit): 1,0 → 384 s, 0,93 → 356 s.
Der Node-Motor nennt für Takeshi Duell 200 s und Pod 192 s (184–204, fünf Saaten), Battlefield-Pod 212 s (fünf Saaten).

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
  unten durch den Burghof ins Tor. Kein Abschnitt kommt einem anderen näher als 125 px (alt 180 px), keiner kreuzt. Die obere Gerade liegt bei 0,27–0,33 H (erste Fassung 0,15–0,21 H: dort klemmte die Kamera am Kartenrand und die Läufer standen unter der Anzeigetafel, s. Abschnitt 6). Hindernisse und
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
| **dito, Nerven 0,75 (gewählt)** | **0,869** (0,092) | 0,944 | **200 s / 192 s** (Browser 212 s / 192 s) | **26 %** |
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
| | Strom 0 | Strom 10 Mio. | größte Einzelabweichungen (Strom 0) |
|---|---:|---:|---|
| alt (18.11., n = 96) | 18,9 | 20,8 | – |
| **lang** | **21,0** | **24,1** | intelligence +4,6, will −4,1, speed −3,6, charisma +3,0 |

Beide Ströme unter der Pflichtschranke 25, aber über dem alten Stand und im zweiten Strom knapp. Das Profil ist dasselbe wie vorher
(Intelligence/Charisma über, Speed/Stamina unter der Matrix; Speed ist der bekannte Fall aus Task #150). Der lange Kurs verschiebt etwas
Gewicht zu den Fallen-lesenden Sub-Skills (TECHNIK: Intelligence/Awareness), weil 24 statt 14 Fallen gelesen werden. **Beobachten:** Liegt
eine spätere Nachmessung über 25, ist der nächste Hebel `fallenKoennen` (0,75) bzw. der Anteil von TECHNIK an der Kursmischung.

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

Motor-Seite `public/mockups/battle-mode.html` (kein Dev-Server), Tempo 1×, unter `flock /tmp/oly-aufnahme.lock`, ein Browser:
`node scripts/screenshot-tempo-folge.mjs <disziplin> <ordner> --start=… --abstand=700 --bilder=6 [--pod] [--viewport=WxH] [--engine-alt=…]`
(`--pod`, `--viewport` und `--praefix` sind neu). Bilder unter `docs/design/spieldauer-runde2-29-11/vorher|nachher/`; „vorher“ = Engine von #1799.

**Figurentempo** (`miss-tempo-je-disziplin.mjs`, 40-s-Fenster bei 1×, Figurenhöhen/s, Mittel über 1,0 / Median der bewegten; `--pod` neu):

| | vorher | nachher |
|---|---|---|
| Basketball | 2,50 / 2,45 | **3,88 / 3,91** (über dem Band 1–3, s. Abschnitt 2) |
| Takeshi Duell | 0 / 0,44 (Zeitlupe) | **1,34 / 0,77** |
| Takeshi Vierer-Pod | 0 / 0,44 | **1,27 / 0,82** |
| Battlefield-Pod | rechnerisch ~0,65 | rechnerisch ~1,35 |

Beim Battlefield-Pod misst die Tempo-Sonde nichts Brauchbares (das Replay zeichnet die Figuren über einen eigenen Pfad, die Sonde sieht 10
von 24 und nur Sprünge). Rechnerisch: `replayTempo` 170 Weltpixel je Sim-Sekunde / Dehnung 5 bzw. 2,4 = 34 bzw. 71 px je Wandsekunde, bei
etwa 53 Weltpixeln Figurenhöhe (aus den Bildern) 0,65 bzw. 1,35 Figurenhöhen/s – vorher unter, jetzt im Band.

- **Basketball** (`nachher/basketball-00..05.jpg`, 1920, 0,5 s Abstand; `basketball-2560-*`): ein Dunk mit anschließendem Gegenzug.
  Der Ball und die Spieler sind in jedem Bild an einer anderen, nachvollziehbaren Stelle; keine Sprünge, kein Stapeln außer dem normalen
  Gedränge unter dem Korb. Die Einblendung „DUNK!“ steht 1,5 s. Vorher (`vorher/basketball-*`) passiert in derselben Zeit sichtbar weniger.
  **Befund:** schneller als seit 18.11. (Lauf 3,9 statt 2,5 Figurenhöhen/s). Lesbar, aber an der Grenze; Entscheidung bei Chris (Abschnitt 2).
- **Takeshi Duell** (`nachher/takeshis-castle-00..05.jpg`, 0,7 s, ab 15 s; `takeshi-duell-t60-*`, `takeshi-duell-t150-*`): Die Rennuhr
  läuft 0:07 → 0:09 in 3,5 s (vorher bei Zeitlupe 0:04 → 0:05). Die Figuren laufen sichtbar von Falle zu Falle („Falle 3/24 → 4/24“),
  nicht mehr stehend. Bei 60 s verteilt sich das Feld auf den linken Abstieg und den Steg über den See, kein Abschnitt überdeckt einen
  anderen.
- **Takeshi Vierer-Pod** (`takeshi-pod-1920-*`, `takeshi-pod-2560-*`, `takeshi-pod-1710-*`): 24 Läufer, Gedränge an den Fallen wie gewollt
  („im Gedränge“), Kamera ohne Sprung. Bei 1710 × 1112 nach 90 s steht der Führende schon am Burghof, der Rest auf dem Steg; die Kamera
  zoomt aus, die untersten Läufer liegen dann knapp über der Bedienleiste der Motor-Seite (das tat der Grundkurs bei weit verteiltem Feld
  genauso).
- **Battlefield-Pod** (`battlefield-pod-1920-00..05.jpg`, 0,7 s, ab 30 s; vorher gleich): Nach 3,5 s Wandzeit sind nachher ein
  Respawn-Gang („zurück 75 % HP“), eine Eroberung („Cold Steel übernimmt Punkt West“) und Schlagwechsel an der Mitte zu sehen; vorher
  steht in derselben Folge fast alles still. Kein Teleport; die Figuren gehen im Takt des Protokolls zu ihren Orten.

**Korrekturschleife Takeshi:**
1. Erste Route (`nachher/route1/`): obere Gerade bei 0,15–0,21 H. Die Kamera klemmte am Kartenrand, die führenden Läufer und ihre Namen
   standen unter der Anzeigetafel. → Obere Gerade auf 0,27–0,33 H gesenkt, linke Gerade auf 0,60 H (Abstand der Abschnitte jetzt ≥ 125 px).
2. Zweite Fassung: Weil die Route oft nach unten wegknickt, setzte die Kastenmitte (Läufer + Vorlauf) die Läufer weiterhin an den oberen
   Bildrand. → Auf dem langen Kurs zielt die Kamera zu 60 % auf die Laufenden, zu 40 % auf die Kastenmitte (nur Anzeige, Grundkurs
   unverändert). Danach stehen die Läufer im mittleren Band (`takeshis-castle-00..05.jpg`).

**Nicht geprüft:** die echte App (kein Dev-Server; die Arena wird parallel auf Vollfläche umgebaut, dort nicht eingegriffen).

## 7. Prüfungen

- `node scripts/pruefe-wertung-fingerabdruck.mjs --node`: s. Abschnitt 5, nach allen Änderungen (auch Route und Kamera) erneut gefahren,
  unverändert `cb73ac02bd42`.
- `npx tsc --noEmit -p tsconfig.next.json`: ohne Fehler.
- Quelltext-Wächter (`fahre-quelltext-waechter.ts`-Auswahl, 180 Dateien, `--maxWorkers=2` wegen des geteilten Speichers): 2293 Tests grün,
  rot nur `arena-kulisse-motor.test.ts` (Chromium 1223 fehlt lokal).
- Gezielt (`--maxWorkers=1`): `takeshi-kurs-29-11` (neu, 11 Tests: Stempel, Schalter, Umschlag, Bahn-Pod-Umschlag, Anker je Regel, Motor =
  TS-Quelle, Rückweg bitgleich, 24 Fallen je Meter, Route/Tempo/Abstände, Umschlag gezeigt = gebucht, compose/Dockerfile/Workflow),
  `tempo-je-disziplin` (neu: Basketball und Battlefield-Pod ohne Ausnahme im Band, Takeshi Bremse 2), `arena-hud-erlebnis`,
  `breaking-format`, `basketball-puste-format`, `hockey-torwart-format` („alle“ trägt `takeshiKurs`), `zeitfahren-strecke-28-11`,
  `wertung-ein-mass`, `bahn-pod-liga`, `bahn-pod-vier-teams`, `pp-skala`, `ergebnis-skala`, `server-wartung-deploy-retry` (Build-Args),
  `arena-eingabe-stabil`, `spiele-bahn-invarianten`: 158 grün. `arena-node-runner-paritaet` braucht Chromium 1223 (lokal rot).
- `data/generated/`: `tempo-je-disziplin.json` (Runde 2), `disziplin-abnahme.json` (Takeshi rho 0,869 / Saison 0,944 / Pp 21,0 und 24,1,
  alter Kurs unter `takeshiKurs.kursAltVorher`), `bahn-pod-referenz.json`, `pp-skala-kalibrierung.json`, `ergebnis-skala-kalibrierung.json`.
- HUD-Rangtreue `HUD_RANGTREUE_JE_SPIEL["takeshis-castle"]` 0,844 → 0,869 (= `disziplin-abnahme.json`).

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
