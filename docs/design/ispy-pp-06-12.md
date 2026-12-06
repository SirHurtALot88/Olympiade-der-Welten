# I-Spy näher an die Eignungsmatrix (Pp-Runde 06.12.)

Auftrag der Projektleitung: I-Spy-Pp unter das Optimum 15 bringen, ohne rho je Spiel (0,848) zu verlieren und ohne die Spieldauer zu ändern.
Matrix (`official-discipline-weights.ts`) und Motor (`42-disziplin-ispy-motor.js`) unangetastet, kein Override. Geändert ist nur das
Bühnen-Rezept von I-Spy (`BUEHNE_ART["i-spy"].rezept` in `arena-engine/40-buehne-chassis.js`), also die Gewichte, mit denen die Attribute in die Sub-Skills (Wege) eingehen.

## 1. Ausgangslage (Messung 1 von 3)

`OLY_FORM_MODUS=echt node scripts/messe-arena-einfluss.mjs i-spy 48 --node --saat-versatz=<s> --rohdaten=...`, gepoolt mit
`scripts/poole-arena-einfluss.mjs`. Pool A Saat 0/1e7/2e7, Pool B 3e7/4e7/5e7 (je n=144).

| Attribut | Matrix | Pool A | Pool B |
|---|---|---|---|
| intelligence | 18 | 23,4 (+5,4) | 23,2 (+5,2) |
| torment | 17 | 16,5 | 16,3 |
| spirit | 13 | 11,7 | 11,3 |
| will | 12 | 12,7 | 12,6 |
| charisma | 9 | 6,9 (−2,1) | 7,0 (−2,0) |
| speed | 8 | 5,5 (−2,5) | 5,7 (−2,3) |
| determination | 8 | 10,0 (+2,0) | 9,9 (+1,9) |
| dexterity | 8 | 6,3 (−1,7) | 6,6 (−1,4) |
| awareness | 5 | 3,8 | 4,6 |
| health | 2 | 3,2 (+1,2) | 2,9 |
| **Pp gepoolt** | | **18,6** | **17,1** |

Die Abweichungen sind über alle sechs Ströme stabil (Standardfehler 0,1 bis 0,5), also kein Rauschen.

## 2. Kanal-Diagnose

Ein lineares Modell (gemessene Anteile = Σ Sub-Skill-Anteil × Rezeptgewicht, nichtnegative kleinste Quadrate, Restfehler 1,5 Pp)
schätzt, wie viel Einfluss jeder Weg trägt: SPÜRSINN rund 30 % (Sicht auf Stufe-2/3-Truhen und dreifach gewichtet in der
allgemeinen Rätselkompetenz des Tempos), LOGIK 23 %, MENSCHENKENNTNIS 18 %, FINGERFERTIGKEIT 10 %, AUSDAUER 9 %, NERVEN 8 %,
DURCHSETZEN 2 %, TEAMGEIST ≈ 0. Das Intelligence-Übergewicht kommt damit fast ganz über SPÜRSINN (60 % intelligence),
das Determination-Übergewicht über LOGIK und NERVEN, das Health-Übergewicht über AUSDAUER.

## 3. Hebel: Rezept neu gemischt (nur Matrix-Attribute, Summen je Sub-Skill 100)

| Sub-Skill | vorher | nachher |
|---|---|---|
| SPÜRSINN | intelligence 60, torment 30, awareness 10 | intelligence 47, torment 30, awareness 11, charisma 6, speed 6 |
| LOGIK | intelligence 22, will 48, determination 30 | intelligence 20, will 47, determination 25, spirit 8 |
| NERVEN | will 25, awareness 20, determination 25, dexterity 20, speed 10 | will 18, awareness 22, determination 13, dexterity 32, speed 15 |
| AUSDAUER | spirit 50, health 30, speed 20 | spirit 50, health 20, speed 30 |

MENSCHENKENNTNIS, FINGERFERTIGKEIT, TEAMGEIST, DURCHSETZEN unverändert. Vorhersage des Modells: rund 4 Pp; gemessen ~10 bis 13 (das Modell hält die Weg-Anteile fest, die sich mitbewegen).

## 4. Ergebnis (Messung 2 von 3)

| | Pool A | Pool B |
|---|---|---|
| Pp gepoolt vorher | 18,6 | 17,1 |
| **Pp gepoolt nachher** | **12,7** | **9,5** |
| Einzelströme nachher | 12,4 / 12,2 / 14,7 | 10,4 / 10,7 / 9,4 |

Größte Restabweichungen: determination −2,1/−1,6, speed +1,7/+1,8, intelligence +1,8/−0,2, spirit +1,2/+1,3, torment −0,7/−1,5.

rho je Spiel (`miss-alle-disziplinen.mjs --node 48 i-spy --je-seite=k`, Kader-Familie live-save, gleiche Sonde für main und neu):

| k | main | neu | Saison neu |
|---|---|---|---|
| 2 | 0,704 | 0,677 | 0,800 |
| 3 | 0,814 | 0,852 | 0,943 |
| 4 | 0,839 | 0,831 | 0,929 |
| 5 | 0,869 | 0,873 | 0,952 |
| 6 | 0,848 | **0,860** | 0,951 |

k=2 (4 Teilnehmer, Spannweite 0,40) lag schon auf main unter 0,75; die Bewegung liegt weit innerhalb der Spannweite. Mittel k=2..6: 0,815 → 0,819.

Spieldauer (`miss-spieldauer-gebucht.mjs i-spy --k=6 --saaten=1,7,42`): 264 s vorher und nachher.

## 5. Anker (PPS-Referenz, C2, E1, Dauer-Faktor)

Die Rohpunkte-Verteilung wurde mit `miss-dauer-wert-faktor.mjs 24 --nur=i-spy` auf main und auf dem Branch verglichen (Quantile p1..p99,5 je k):
Median neu/main 0,99 bis 1,01, äußere Quantile 0,94 bis 1,05. Das liegt im Stichprobenrauschen derselben Messung (main n=24 gegen den
gespeicherten Stand n=48: 0,98 bis 1,04). Die Summe der Punkte ändert das Rezept nicht, nur wer sie holt. **Anker bleiben deshalb unverändert**
(`i-spy-pps-referenz.json`, `pp-skala-kalibrierung.json`, `ergebnis-skala-kalibrierung.json`, `dauer-wert-faktor.json`).

## 6. Fingerabdruck

Es bewegen sich nur I-Spy-Zeilen (`spiele i-spy` 1/7/42, `i-spy/modus-anders`, `i-spy/modus-heute`, `spiele i-spy/dauer-neu`, je 1|7|42), dazu die
Sammelwerte GESAMT `d5b9466877ec` -> `162b011b0a24`, WERTUNGSMODUS-ANDERS `99b5faabf29d` -> `822925fd3535`, WERTUNGSMODUS-HEUTE `cc954f9829a0` -> `8bbbe3e1ca74`, DAUER-NEU `73f23fb9e64f` -> `4492c111f5ee`. Neue Sollwerte in `data/generated/wertung-fingerabdruck-soll.json`.

## 7. Offen

- k=2 rho 0,68 (schon vorher 0,70, Feldgröße 2 bei 4 Teilnehmern): eigene Runde, nicht über das Rezept.
- Rest-Pp: determination liegt jetzt ~2 unter, speed ~2 über der Matrix; ein Feinschliff (NERVEN determination 13 → 18, speed 15 → 10) wäre die dritte Messung, nicht gemacht (Optimum erreicht).
- `pps-referenz-frische` meldet I-Spy wie jede Motoränderung als „veraltet“ (continue-on-error), inhaltlich siehe Abschnitt 5.
