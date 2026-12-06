# Takeshi: Rezept nach Kanalgewicht (Pp 22 → 8,4, 06.12.)

Auftrag: Takeshi's Castle näher an die Matrix bringen. Stand vorher (Kurs weit, 30.11.): rho je Spiel 0,875, Pp 22,9 / 22,0 — die
Pflichtschranke 25 hielt, das Optimum < 15 nicht. Backlog: „Optimum < 15 braucht ein neues Rezept: `fallenKoennen`, Technik-Anteil".

## 1. Ergebnis

| | vorher (30.11.) | **06.12.** |
|---|---:|---:|
| Pp-Abweichung, gepoolt (Pool A: Saat 0 / 1e7 / 2e7, Pool B: 3e7 / 4e7 / 5e7, je n = 48) | 22,9 / 22,0 (n = 96, einzeln) | **8,5 / 8,3** |
| Pp je Einzelstrom | 24,4 (Strom 0, n = 48) | 10,5 / 9,9 / 10,7 und 9,4 / 8,2 / 11,0 |
| rho je Spiel (Kader-Familie, 24 Spiele), k = 6 | 0,875 | **0,890** (Spannweite 0,048) |
| rho Saison, k = 6 | 0,916 | 0,965 |

**Bestanden: Pp unter dem Optimum 15 in beiden Pools, rho je Spiel steigt.** Die Matrix ist unberührt, kein Override, kein neuer Kanal:
geändert ist nur die Zusammensetzung der sieben Sub-Skills, und nur auf dem Kurs weit.

## 2. Diagnose: welcher Kanal zählt

Takeshi läuft mit `mengeAusEignung`: die Eignung (Matrix) setzt die MENGE der sieben Sub-Skills, das Rezept nur ihre FORM (Sub-Skill k = Eignung ×
w_k / Mittel der sieben). Ein Attribut a trägt damit in linearer Näherung

    Anteil(a) = Matrix(a) + Σ_k I_k · (Anteil von a in k − mittlerer Anteil von a über die sieben)

mit I_k = wie stark Sub-Skill k im Rennen zählt (normiert auf Summe 1). Zählten alle sieben gleich, wäre die Abweichung null, egal wie das
Rezept aussieht. Die sieben I_k sind an die zehn gemessenen Attributgewinne angepasst (`messe-arena-einfluss`, Basis, Strom 0, n = 48;
das Modell trifft die Messung auf 1,4 Pp: 23,0 gegen 24,4):

| Sub-Skill | I_k | wofür er zählt |
|---|---:|---|
| WUCHT | 0,35 | Durchbruch-Wurf an allen 64 Fallen, Sauber-Wurf und Burgpunkte (3 Sterne) an den Wucht-Fallen, Gedränge, Rempler |
| TECHNIK | 0,28 | ¼ des Sauber-Wurfs an jeder Falle (`fallenKoennen` 0,75), Sturzdauer, Ausweichen, Burgpunkte (2 Sterne) |
| STEHEN | 0,18 | Nervenkostüm (Ausscheiden), Müdigkeit, Puste |
| ROBUST | 0,10 | Nervenkosten je Sturz, Burgpunkte (3 Sterne) |
| WENDIGKEIT | 0,07 | Aufstehen, Nerven-Regeneration, Bahnwechsel |
| ANTRITT | 0,03 | Tempo am Start |
| ENDTEMPO | 0,00 | Tempo auf der Strecke |

Auf 64 Fallen entscheiden die Fallen, das Lauftempo kaum (die Wertung sind Burgpunkte plus ein Zielbonus nach Platz). Daraus folgen die
Abweichungen direkt: **Speed** saß nur in ANTRITT und **Stamina** nur in ENDTEMPO (gemessen 1,0 % und 0,7 % statt 4 und 6), **Intelligence**
nur in TECHNIK und **Torment** nur in WUCHT, den zwei schwersten Kanälen (15,8 % und 9,9 % statt 11 und 7); Will lag mit 19,4 % unter 22,
weil es schwer in den toten Tempo-Kanälen steckt. Das erklärt auch, warum die zwei Speed-Reparaturen vom 16.11. (Task #150) scheiterten:
ENDTEMPO und WENDIGKEIT, wohin Speed damals zusätzlich kam, gehören selbst zu den leichten Kanälen.

`fallenKoennen` (der Hebel aus dem Backlog) hätte nur einen Teil des TECHNIK-Gewichts in die anderen Fallen-Kanäle geschoben, vor allem in
das ohnehin zu schwere WUCHT, und an Speed/Stamina nichts geändert; überschlagen (TECHNIK verliert etwa 0,07 seines Gewichts) bleibt er bei
rund 20 Pp. Deshalb das Rezept (nicht gemessen, um das Budget von drei schweren Messungen zu schonen).

## 3. Der eine Hebel: das Rezept des Kurses weit

Das Rezept ist am Modell entworfen (Suche mit Nebenbedingungen: ANTRITT behält Speed, ENDTEMPO behält Stamina, WENDIGKEIT und STEHEN bleiben
gleich, jede neue Zuordnung muss fachlich passen; Modell-Pp 6,1) und dann gemessen:

| Sub-Skill | vorher (Grundrezept) | **Kurs weit ab 06.12.** | warum |
|---|---|---|---|
| ANTRITT | will 40, det 32, speed 28 | unverändert | |
| ENDTEMPO | will 38, det 33, stamina 29 | will 32, det 24, stamina 24, **intelligence 20** | die Strecke einteilen; Intelligence auch in einem leichten Kanal |
| TECHNIK | int 36, aw 30, dex 22, will 12 | int 32, aw 22, dex 19, **will 27** | Falle lesen braucht Nerven; weniger Int/Aw im schweren Kanal |
| WENDIGKEIT | cha 40, dex 32, aw 28 | unverändert | |
| STEHEN | will 46, det 34, health 20 | unverändert | |
| WUCHT | cha 28, det 32, will 30, torment 10 | cha 18, det 30, will 26, torment 3, **speed 13, stamina 10** | Anlauf und Kraftreserve beim Durchbrettern |
| ROBUST | health 28, will 30, det 24, cha 18 | health 22, will 30, det 22, cha 16, **torment 10** | Schmerz aushalten ist Nehmerqualität |

Gemessen, gepoolt (Anteil in %, Matrix in Klammern):

| Attribut | Basis Strom 0 | Pool A | Pool B |
|---|---:|---:|---:|
| will (22) | 19,4 | 19,7 | 20,2 |
| determination (18) | 16,9 | 17,2 | 18,8 |
| charisma (14) | 15,5 | 14,6 | 15,0 |
| intelligence (11) | 15,8 | 11,5 | 12,1 |
| awareness (8) | 10,5 | 8,8 | 8,6 |
| torment (7) | 9,9 | 7,8 | 6,4 |
| stamina (6) | 0,7 | 6,6 | 6,3 |
| dexterity (6) | 6,6 | 7,0 | 6,4 |
| health (4) | 3,9 | 3,6 | 3,8 |
| speed (4) | 1,0 | 3,3 | 2,4 |
| **Pp** | **24,4** | **8,5** | **8,3** |

Rest: Will liegt noch 2 Punkte unter der Matrix, Speed schwankt zwischen den Strömen (0,6 bis 4,4 %). Keine Zahl ist mehr als 1,1 über ihrem
Matrixgewicht.

**Nur der Kurs weit** liest das neue Rezept (`TK_REZEPT_WEIT` in `arena-engine/63-bahn-formate-spurt-staffel-hatz-hyrox.js`, über
`TK_KURS_KONSTANTE.weit.rezept` und `tkLangArt`). Kurs alt und lang lesen weiter `BAHN_ART["takeshis-castle"].rezept`; ihre Rückwege sind bit-gleich
(`TAKESHI-KURS-ALT 1a566bff70bd`, `TAKESHI-KURS-LANG 14609897220f` unverändert). Es gibt keinen eigenen Stempel für das Rezept: ein Spielstand mit
`takeshiKurs: weit` spielt ab dem Deploy das neue Rezept (gebuchte Spieltage bleiben, wie bei jeder Rezeptänderung bisher).

## 4. rho, Pod, Dauer

rho je Spiel (`OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs --node 24 takeshis-castle --je-seite=k`, Median über die Kader-Familie):

| k | 2 | 3 | 4 | 5 | 6 |
|---|---:|---:|---:|---:|---:|
| vorher | 0,933 | 0,933 | 0,886 | 0,908 | 0,875 |
| **06.12.** | 0,917 | 0,922 | 0,880 | 0,892 | **0,890** |

Jede Kadergröße über 0,85 und über dem alten Abnahmewert 0,875; k = 6 (die Abnahmezahl) steigt, k = 2 bis 5 bewegen sich um 0,006 bis 0,016,
innerhalb der Spannweite (0,06 bis 0,15).

Vierer-Pod, wie in der Liga (`miss-bahn-pod-abnahme.mjs takeshis-castle 2 --node --je-seite=k`, 210 Gruppen, Ströme 0 / 10 Mio.):

| k | rho je Rennen vorher | **06.12.** | Star auf Rang 1 | bestes Team gewinnt | ausgeschieden vorher → jetzt |
|---|---|---|---|---|---|
| 2 | 0,945 / 0,952 | **0,963 / 0,961** | 87,4 / 89,8 % | 89,8 / 87,6 % | 21,0 / 21,8 → 21,1 / 21,3 % |
| 4 | 0,927 / 0,922 | **0,940 / 0,934** | 89,0 / 89,8 % | 90,7 / 89,5 % | 27,5 / 28,8 → 27,0 / 28,5 % |
| 6 | 0,924 / 0,920 | **0,934 / 0,932** | 87,4 / 88,3 % | 91,4 / 87,1 % | 37,6 / 39,0 → 36,6 / 38,5 % |

Spieldauer (`miss-spieldauer-gebucht.mjs takeshi-pod --k=2,3,4,5,6 --saaten=1,7,42`, Median, s): vorher 222 / 210 / 224 / 226 / 228, jetzt
228 / 222 / 224 / 222 / **232** — im Rauschen der drei Saaten, k = 6 weiter im Band (Ziel 240).

## 5. Anker (C2, E1, Pod-Referenz)

`OLY_FORM_MODUS=echt npx tsx scripts/miss-takeshi-anker-proxy.ts --von='{"weltF":2.2,"rezept":<Grundrezept>}' --nach=weit` (neu: `--von`/`--nach`
nehmen auch ein JSON-Objekt für den Messhebel `takeshiKurs`), 210 Vierergruppen × 2 Ströme je k. Die Werte ohne Suffix (`takeshis-castle`) sind mit
den Verhältnissen neu/alt übertragen, nach demselben Verfahren wie am 30.11. (Pod-Referenz m90/Median/p95/p50/p99,5 je k, Feld
`takeshiRezeptVerhaeltnis`; E1-Knoten je k mit der Spanne-Median, gesamt mit deren Median; C2 rTop/rMed je k, gesamt mit dem Mittel, `faktor` = 5 / rTop).
`takeshis-castleKursAlt` und `…KursLang` bleiben unverändert.

| k | m90 | Läufer p50 | p99,5 | Spanne (E1) | C2 rTop | C2 rMed |
|---|---:|---:|---:|---:|---:|---:|
| 2 | ×0,951 | ×0,977 | ×1,031 | ×0,953 | ×0,975 | ×1,000 |
| 3 | ×0,970 | ×0,988 | ×1,020 | ×1,040 | ×0,991 | ×1,008 |
| 4 | ×0,989 | ×0,996 | ×1,017 | ×0,996 | ×1,002 | ×0,966 |
| 5 | ×1,008 | ×0,993 | ×1,013 | ×1,002 | ×1,002 | ×1,018 |
| 6 | ×0,960 | ×1,018 | ×1,014 | ×1,014 | ×0,995 | ×0,966 |

C2 gesamt: rTop 4,886 → 4,834 (Faktor 1,0233 → 1,0343), rMed 0,924 → 0,932. E1 gesamt ×1,002.

## 6. Fingerabdruck

`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`: es bewegen sich genau die vier Takeshi-Zeilen
(`spiele takeshis-castle 1 / 7 / 42`: 9a67274f6068 / 00be5da4e73d / 4dabb33cf019 → 10bb84ebf4c4 / 56f216492045 / 49c19f217ba4,
`spieleBahnPod takeshis-castle`: 65fdcf5d2e43 → aff05324dadd); alle Schutzsummen, auch TAKESHI-KURS-ALT und -LANG, sind unverändert.
**GESAMT `d5b9466877ec` → `38a4ca6e8937`** (93 Einträge, Stand nach dem Merge mit main), Soll in `data/generated/wertung-fingerabdruck-soll.json`.

## 7. Messaufwand und Werkzeuge

Eine Diagnose-Messung (Basis, ein Strom n = 48) und **eine** schwere Pp-Messung (zwei Pools zu je drei Strömen, Node-Motor, je Strom ~14 min);
dazu rho k = 2..6 (Basis und neu), Pod k = 2/4/6, Spieldauer, Anker-Proxy. Kanalmodell und Rezeptsuche sind kleine Hilfsskripte (lineare
Anpassung der I_k an die Rohgewinne aus `--rohdaten`), die Rechnung steht in Abschnitt 2.

## 8. Offene Punkte

- Will liegt in beiden Pools noch 1,8 bis 2,3 unter der Matrix, Speed streut zwischen den Strömen (Pool B 2,4 %). Beides klein gegen die Schranke.
- Das Modell sagt auch für die Kurse alt und lang, warum sie über 15 liegen; deren Rezept bleibt als Rückweg bewusst unverändert.
- Die Anker bleiben ein Motor-Proxy; nach der ersten Saison auf dem Kurs weit aus echten Spielständen neu ziehen (wie in `takeshi-langer-kurs-30-11.md` 3.3).
- Die Trait-Verteilung (`traitVerteilung`, Modul 20) liest für die Frage „speist der Slot-Fokus das Rezept?“ weiter das Grundrezept; die
  Attributmenge ist in beiden Rezepten dieselbe, das Ergebnis also gleich.
