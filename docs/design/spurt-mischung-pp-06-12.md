# Spurt-Mischung: Pp näher an die Matrix (06.12.)

Auftrag der Projektleitung: die Spurt-Mischung (Pp gepoolt 17,7 / 22,0, Optimum < 15 verfehlt) näher an die gesperrte
Eignungsmatrix bringen, ohne rho zu verlieren und ohne die Spieldauer merklich zu ändern. Matrix und Rezept
(`BAHN_ART.spurt.rezept`) bleiben unberührt, Takeshi-Code ebenfalls.

## 1. Was „Spurt-Mischung“ ist

Das Spiel zieht das Spurt-Format je Spiel (Hürdenlauf klassisch / Die Hatz / HYROX, je ein Drittel; `spurtFormatWaehlen()`,
`FORMAT_VARIANTEN`). Die Zeile `spurt` in `data/generated/disziplin-abnahme.json` misst nur das klassische Format; die Zeile
`spurt-mischung` misst die echte Mischung mit eingehängtem Kader (`scripts/miss-spurt-mischung.mjs`).

Alle drei Formate lesen dieselben sieben Rollen (ANTRITT, ENDTEMPO, TECHNIK, WENDIGKEIT, STEHEN, WUCHT, ROBUST) aus demselben
Rezept. Das Rezept ist am klassischen Lauf kalibriert (Pp 9,1 bei echten Karten). Hatz und HYROX kombinieren die Rollen aber
anders, jede mit eigenen Gewichten, und genau dort lag die Abweichung.

## 2. Befund je Format (einflussVon, echte Karten, 96 Läufe, Saat 0)

| Format | Pp | zu viel | zu wenig |
|---|---:|---|---|
| klassisch | 9,1 (n=16) | stamina +2,0, dexterity +1,2 | power −3,0 |
| Hatz | 25,6 | power +4,7, health +4,4, dexterity +3,4 | will −5,6, stamina −4,0, torment −2,6 |
| HYROX | 18,4 | power +3,5, awareness +2,6, dexterity +2,0 | will −3,8, torment −2,4, stamina −1,7 |

Ursache in beiden Formaten dieselbe: **will und stamina kommen nur über ENDTEMPO herein, power vor allem über ANTRITT.**
- Hatz (Regel „kurz“): die eine Zwischenwelle entscheidet die Ränge 5 bis 12 und nimmt als Hauptwert reinen ANTRITT; ENDTEMPO
  zählt nur in der Finalwelle der letzten Vier.
- HYROX: die Strecke ist 0,55 ANTRITT / 0,45 ENDTEMPO, die Kraftstationen 0,55 WUCHT (power 49) / 0,45 STEHEN.

Ein reiner Gewichts-Sweep über die vorhandenen Stationsgewichte bewegte beide Formate kaum (Hatz 25,6 bis 28,6, HYROX 17,1 bis
18,7): der Hebel fehlte.

## 3. Änderung

**Hatz** (`hatzWelleScore`, Modul 63; Gewichte der Regel „kurz“ in `SPIELZEIT_KONSTANTE.kurz.hatzW`, Modul 30):
neues Feld `hatzW.endtempo`: der Hauptwert der Zwischenwelle ist `(1−e)·ANTRITT + e·ENDTEMPO`. Gleich viele `rr()`-Würfe;
ohne das Feld (Regel „alt“) bit-gleich wie vorher.

| hatzW (Regel „kurz“) | haupt | technik | wendig | wucht | robust | stehen | endtempo |
|---|---:|---:|---:|---:|---:|---:|---:|
| vorher | 0,40 | 0,14 | 0,06 | 0,02 | 0,09 | 0,26 | (0) |
| jetzt | 0,42 | 0,12 | 0,04 | 0,08 | 0,02 | 0,24 | 0,55 |

Finalgewichte (`HATZ_W_FINALE`) unverändert; sie bewegten Pp im Sweep nicht.

**HYROX** (`HYROX_W`, Modul 63): die beiden festen Mischanteile sind jetzt Gewichte (`endtempo` der Strecke, `kraftStehen` der
Kraftstationen), über `__arena.hyroxGewichte` messbar.

| HYROX_W | pace | technik | kletter | kraft | endtempo (Strecke) | kraftStehen |
|---|---:|---:|---:|---:|---:|---:|
| vorher | 0,40 | 0,20 | 0,20 | 0,20 | 0,45 | 0,45 |
| jetzt | 0,44 | 0,10 | 0,24 | 0,22 | 0,65 | 0,55 |

Gewichtssummen bleiben 1,0; das klassische Format, das Rezept, das gemeinsame Bahn-Chassis (Modul 62/64) und Takeshi sind
nicht berührt. Gemeinsames Modul angefasst: nur die eine `hatzW`-Zeile der Spielzeit-Regel in Modul 30 (Spurt-eigener Wert) plus
ein Kommentar.

## 4. Messung

Einzelformate (96 Läufe, drei Ströme):

| Format | Saat 0 | 10 000 000 | 30 000 000 |
|---|---|---|---|
| Hatz vorher → jetzt | 25,6 → 7,9 | 23,4 → 8,5 | 25,5 → 9,3 |
| HYROX vorher → jetzt | 18,4 → 7,1 | 20,5 → 7,3 | 19,4 → 9,0 |

**Mischung, Pp gepoolt** (echte Karten, Node-Motor, eingehängter Kader `kaderfamilie-live-save.json`, 48 Läufe je Strom,
Anteile über die drei Ströme gemittelt, dann Abweichung gegen die Matrix; Vergleich mit `origin/main` 512433b8 in derselben Rechnung):

| Pool | main | neu | Einzelströme neu |
|---|---:|---:|---|
| 0 / 1e7 / 2e7 | 19,7 | **8,3** | 9,4 / 8,3 / 7,4 |
| 3e7 / 4e7 / 5e7 | 17,2 | **6,4** | 6,2 / 7,4 / 5,8 |

Restabweichung Pool 1: health +2,1, speed −1,6, will −1,3, determination −0,8; alles andere unter 1.

**rho** (`OLY_FORM_MODUS=echt node scripts/miss-spurt-mischung.mjs 24 --je-format`, 5 Kadervarianten):

| | vorher (30.11.) | jetzt |
|---|---:|---:|
| Mischung je Spiel | 0,881 | **0,889** (Spannweite 0,044, Saison 0,970) |
| klassisch | 0,894 | 0,894 |
| Hatz | 0,868 | 0,865 |
| HYROX | 0,895 | 0,881 |

HYROX verliert 0,014 (innerhalb der Nacht-CI-Toleranz 0,05 gegen die Basislinie 0,895), die Mischung gewinnt 0,008.

**Spurt-PP-Anker** (`data/generated/spurt-pps-referenz.json`): Rangpunkte (`wertung:"rang"`), je Rang fest; die Verteilung hängt
nicht daran, welche Attribute die Ränge entscheiden. Kein Nachziehen nötig.

## 5. Werkzeug

- `scripts/sonde-spurt-format-pp.mjs <klassisch|hatz|hyrox|mischung> [laeufe] [versatz]`: Pp je Format ohne Browser (Node-Motor,
  echte Karten), mit Attributtabelle. Hatz/HYROX mit 96 Läufen brauchen etwa 5 Sekunden, klassisch etwa 3,5 Sekunden je Lauf.
- `scripts/messe-spurt-mischung-pool.mjs [laeufe=48] [engine-datei]`: die gepoolte Mischungszahl aus Abschnitt 4 (etwa 10 Minuten).
  Mit einer zweiten Engine-Datei (z. B. `git show origin/main:public/mockups/battle-mode.engine.js`) misst sie den Vergleich.

## 6. Spieldauer und Fingerabdruck

**Spieldauer** (`scripts/miss-spieldauer-gebucht.mjs spurt-hatz spurt-hyrox --k=2,4,6`, Wand bei k=6 bzw. Sechzigstel):

| Fall | main | neu |
|---|---|---|
| Hatz k=2 / 4 / 6 (60stel) | 124 / 274 / 274 s | 124 / 274 / 274 s |
| Hatz k=6 Wand | 272 s | 268 s |
| HYROX k=2 / 4 / 6 (60stel) | 226 / 222 / 216 s | 230 / 224 / 212 s |
| HYROX k=6 Wand | 223 s | 222 s |

Die Hatz hat feste Wellendauern, HYROX hängt über `HYROX_SKALA_SEK` am Score; die Gewichtssummen sind gleich geblieben, die Dauer
bewegt sich nur im Rauschen.

**Fingerabdruck** (`--node --soll-pruefen`): GESAMT `d5b9466877ec` → `8ea1f3349dcd` (93 Einträge vor dem Merge mit main). Bewegt
haben sich nur die sechs Zeilen `spiele spurt/hatz 1/7/42` und `spiele spurt/hyrox 1/7/42`. Klassischer Spurt, Takeshi und
`SPIELZEIT-ALT` (darin `spurt/hatz/spielzeit-alt`) bleiben gleich; die rho-Messung `miss-alle-disziplinen --node spurt` (k=2..6,
nur klassisch) ist damit unverändert bit-gleich und wurde nicht wiederholt.

## 7. Offen

- Restabweichung health +1,4 bis +2,1 (beide Formate über STEHEN/ROBUST) und speed −1,2 bis −1,6; unter dem Optimum, kein Auftrag.
- HYROX rho 0,895 → 0,881 (Mischung steigt); die Nacht-Basislinie `spurt-hyrox` (0,895, Toleranz 0,05) muss nicht neu gebaut werden.
