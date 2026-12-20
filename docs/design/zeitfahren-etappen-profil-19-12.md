# Zeitfahren-Rundfahrt: jede Etappe belohnt andere Fähigkeiten (19.12.)

**Stempel** `seasonState.zeitfahrenEtappenProfil` (`alt` | `neu`), **Standard alt**, Rückweg `OLY_ZEITFAHREN_ETAPPEN_PROFIL=alt`, Notbremse `=aus-sofort`, Einschalten `=neu` (ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel). Wirkt nur in einer Rundfahrt (`zeitfahrenRundfahrt` = rundfahrt); ohne sie bleibt der Kader-Umschlag byte-gleich. Code: `lib/resolve/zeitfahren-etappen-profil.ts`, Motor `arena-engine/61-12` (Abschnitt „ETAPPEN-PROFIL“, ganz unten), Haken in `spurtWerte` (`62-07`).

## Anlass (Chris, 19.12.)

„in allen 3 rennen obwohl die unterschiedlich sein sollten von der beschaffenheit und von benötigten skills enden sie alle EXAKT mit den gleichen platzierungen -> das darf auch nicht so passieren“.

Befund aus PR #2580: alle drei Etappen lesen dasselbe Rezept (`BAHN_ART["time-trial"].rezept`), die Streckentypen verschieben nur Kosten. Etappe 1 zu 2 hatte rho 0,95, die Top 3 waren gleich.

## Was die Regel tut

Jede Etappe bekommt ihr eigenes Rezept: die acht Subskills (ANTRITT, ENDTEMPO, TECHNIK, WENDIGKEIT, STEHEN, WUCHT, ROBUST, GESPUER) mischen die Attribute je Streckentyp und je Etappen-Art (Zeitfahren oder Feld) anders. Die Wirkung geht allein über `spurtWerte`: kein neuer Wurf, kein neues Feld am Läufer, Tempo, Ermüdung und Gelände lesen wie immer ihre Subskill-Zahlen.

- **flach:** Speed trägt (ANTRITT und ENDTEMPO), Stamina und Geschick zählen weniger.
- **bergig:** Stamina (ENDTEMPO, STEHEN) und Power (ANTRITT), Speed allein hilft wenig; im Berg-Nebenweg WUCHT mehr Torment.
- **Kopfstein:** Dexterity und Awareness (Fahrsicherheit und Linie), Speed kostet.
- **Dirt:** Stamina und Torment (der Pfad zehrt), Awareness im Gespür, Speed kostet.
- **Zeitfahren (Art):** allein gegen die Uhr, Einteilung und Kopf (Intelligence, Stamina, Dexterity), weniger Antritt. **Feld (Art):** das Gegenstück, Position und Antritt (Speed, Power, Awareness). So enden auch zwei Etappen desselben Typs (Satz „Klassiker“: Zeitfahren flach und Feld flach) nicht gleich.

Health kommt nicht vor: es hat im Zeitfahren Matrixgewicht 0 (Chris' „z. B. Health“ aus dem Auftrag ist damit bewusst nicht umgesetzt; die Eignungsmatrix bleibt gesperrt).

## Die Zahlen als Tabelle

Gewichtspunkte, die zum Basisrezept des Subskills dazukommen (Summe je Subskill 0, Gesamtgewicht bleibt). Gerechnet in `ZF_EP_ROH` / `ZF_EP_ART_ROH`, mal Typ- bzw. Art-Faktor (flach 2,4, Kopfstein 2,4, bergig 1,7, Dirt 2,6, Klassik 1; Zeitfahren 3, Feld 1), danach mal `ZF_EP_STAERKE` 1,3 und **minus der Mittelwert über die neun Etappen der drei Sätze** (flach 3, Kopfstein 2, bergig 2, Dirt 1, Klassik 1; Zeitfahren 3, Feld 6).

| Subskill (Basis) | flach | kopfstein | bergig | dirt | klassisch |
|---|---|---|---|---|---|
| ANTRITT (Spd 40, Pow 28, Dex 24, Awa 8) | Spd +34,8, Awa −3,8, Dex −15,1, Pow −15,8 | Dex +25,4, Awa +8,7, Pow −9,6, Spd −24,5 | Pow +23,2, Dex +3,1, Awa −2,0, Spd −24,2 | Pow +23,7, Awa −4,3, Dex −5,8, Spd −13,6 | Spd +6,7, Awa +2,4, Pow −3,4, Dex −5,8 |
| ENDTEMPO (Spd 32, Sta 26, Int 24, Dex 18) | Spd +29,9, Int −1,0, Dex −10,1, Sta −18,8 | Dex +18,0, Int +8,3, Sta −12,5, Spd −13,8 | Sta +33,5, Dex −2,6, Int −4,9, Spd −26,0 | Sta +20,7, Dex +6,5, Int −12,0, Spd −15,3 | Int +8,3, Spd +5,0, Sta −6,3, Dex −7,0 |
| TECHNIK (Int 40, Dex 34, Awa 26) | Int +22,1, Awa −9,6, Dex −12,4 | Dex +18,8, Awa −3,4, Int −15,4 | Awa +11,7, Dex +2,7, Int −14,3 | Awa +9,6, Dex +0,6, Int −10,2 | Int +3,4, Awa +2,8, Dex −6,2 |
| WENDIGKEIT (Dex 44, Awa 38, Spd 18) | Spd +14,8, Awa −5,4, Dex −9,4 | Dex +18,7, Awa −2,3, Spd −16,4 | Spd +4,9, Awa −0,4, Dex −4,5 | Awa +17,5, Dex −0,1, Spd −17,4 | Awa +4,0, Dex −0,1, Spd −3,9 |
| STEHEN (Sta 10, Int 26, Awa 32, Dex 24, Tor 8) | Int +9,5, Tor −1,5, Dex −2,1, Awa −2,3, Sta −3,6 | Awa +10,2, Dex +7,3, Sta −3,6, Tor −4,7, Int −9,2 | Sta +7,5, Tor +5,1, Int −3,3, Dex −3,4, Awa −5,8 | Sta +6,6, Tor +5,2, Dex −2,4, Awa −2,6, Int −6,8 | Int +3,3, Dex +1,0, Awa +0,8, Tor −1,5, Sta −3,6 |
| WUCHT (Tor 40, Dex 32, Awa 28) | Awa +9,0, Dex +4,9, Tor −13,9 | Dex +11,1, Awa −3,5, Tor −7,6 | Tor +16,3, Awa −6,1, Dex −10,2 | Tor +25,7, Awa −10,7, Dex −14,9 | Awa +2,8, Dex −1,4, Tor −1,4 |
| ROBUST (Awa 30, Dex 26, Sta 24, Int 20) | Int +14,2, Sta +3,9, Awa −7,3, Dex −10,7 | Dex +32,9, Awa +5,2, Int −17,0, Sta −21,1 | Sta +10,9, Awa +3,4, Int −5,3, Dex −8,9 | Sta +11,2, Awa +5,7, Int −5,6, Dex −11,3 | Int +7,9, Awa −1,0, Sta −2,4, Dex −4,5 |
| GESPUER (Dex 58, Awa 42) | Awa +12,8, Dex −12,8 | Dex +12,1, Awa −12,1 | Dex +4,1, Awa −4,1 | Dex +6,4, Awa −6,4 | Awa +0,3, Dex −0,3 |

| Subskill | zeitfahren | feld |
|---|---|---|
| ANTRITT | Dex +13,0, Awa +5,2, Pow −7,8, Spd −10,4 | Spd +5,2, Pow +3,9, Awa −2,6, Dex −6,5 |
| ENDTEMPO | Sta +7,8, Int +5,2, Spd −5,2, Dex −7,8 | Dex +3,9, Spd +2,6, Int −2,6, Sta −3,9 |
| TECHNIK | – | – |
| WENDIGKEIT | – | – |
| STEHEN | Int +15,6, Sta +5,2, Awa −10,4, Dex −10,4 | Awa +5,2, Dex +5,2, Sta −2,6, Int −7,8 |
| WUCHT | – | – |
| ROBUST | – | – |
| GESPUER | Dex +10,4, Awa −10,4 | Awa +5,2, Dex −5,2 |

**Warum „minus Mittelwert“:** Chris' Pflicht „die Matrixgewichte müssen in der Mechanik ankommen“. Über viele Spiele ist jedes Attribut im Schnitt genau so schwer wie vorher, nur die einzelne Etappe kippt. Deshalb steht die Klassik-Strecke auch nicht auf null (sie bekommt den Rest des Ausgleichs). Wächter `tests/zeitfahren-etappen-profil-tabelle.test.ts` prüft drei Dinge: Summe je Typ und Subskill null, Mittelwert null, und dass in keiner Kombination aus Typ und Art ein Gewicht unter 0 fällt (es werden nur Attribute verschoben, die im Basisrezept schon stehen). Hebel zum Nachstellen: `zeitfahrenEtappenProfilStaerke(f)`, Lesesonde `zeitfahrenEtappenProfilTabelle()`.

## Kleiner Rangvergleich (kein Saisonlauf)

`node scripts/miss-rundfahrt-etappen-rho.mjs 3` (Node-Motor, Kaderfamilie aus dem Live-Abbild, fünf Paarungen, drei Saaten, je 12 Läufer, Median je Zelle, Top-3-Überlappung als Mittel; Etappenreihenfolge wie gespielt: Zeitfahren zuerst). Zeiten je Etappe, rho nach Spearman:

| Satz | Profil | rho 1-2 | rho 1-3 | rho 2-3 | Top 3 gleich (von 3) 1-2 / 1-3 / 2-3 | rho Eignung zu Etappe 1 / 2 / 3 | rho Eignung zu Gesamt | Eignungsbester in Gesamt-Top-3 |
|---|---|---|---|---|---|---|---|---|
| klassiker | Profil aus | 0.96 | 0.96 | 0.96 | 2.5 / 2.2 / 2.3 | 0.85 / 0.84 / 0.86 | 0.86 | 100 % |
| klassiker | Profil AN | 0.85 | 0.90 | 0.91 | 2.2 / 2.4 / 2.1 | 0.76 / 0.82 / 0.87 | 0.87 | 100 % |
| bergtour | Profil aus | 0.96 | 0.95 | 0.96 | 2.5 / 2.7 / 2.5 | 0.85 / 0.84 / 0.83 | 0.85 | 100 % |
| bergtour | Profil AN | 0.85 | 0.64 | 0.69 | 2.1 / 1.5 / 2.0 | 0.76 / 0.82 / 0.66 | 0.87 | 100 % |
| dreckstour | Profil aus | 0.97 | 0.95 | 0.97 | 2.9 / 2.7 / 2.7 | 0.85 / 0.87 / 0.85 | 0.85 | 100 % |
| dreckstour | Profil AN | 0.70 | 0.73 | 0.85 | 2.1 / 1.9 / 2.5 | 0.66 / 0.85 / 0.70 | 0.78 | 100 % |

**Lesart:** ohne Profil enden die Etappen fast gleich (rho 0,95 bis 0,97, im Mittel 2,2 bis 2,9 von drei Top-Plätzen gleich). Mit Profil fällt rho je nach Satz auf 0,64 bis 0,91 und die Top-3-Überlappung auf 1,5 bis 2,5. Die Besten bleiben vorn: rho Eignung zur Gesamtwertung bleibt bei 0,78 bis 0,87 (vorher 0,85 bis 0,86), der Eignungsbeste landet in jedem Lauf in den Top 3 der Gesamtwertung. Am wenigsten ändert sich der Satz „Klassiker“ (Zeitfahren flach, Kopfstein, Feld flach): zwei flache Etappen sind sich trotz Art-Unterschied ähnlich, Zeitfahren zu Feld flach rho 0,90.

**Grenzen:** (1) Ein Teil der Ähnlichkeit ist nicht die Regel, sondern die Spieler: die zwölf Attribute hängen stark zusammen, wer in allen gut ist, ist es auch in jeder Etappe. Stärker kippen heißt Besten häufiger verlieren; der Hebel `ZF_EP_STAERKE` (jetzt 1,3) ist die eine Zahl dafür, über etwa 1,5 klemmen Gewichte bei 0 und der Ausgleich stimmt nicht mehr (gemessen bei 1,5: rho 0,5 bis 0,8, Eignung zu Gesamt nur 0,74 im Satz „Dreckstour“). (2) Gemessen nur die Zeiten, ohne Form, Moral, Formkarten, Ausrüstung. (3) Pp-Abweichung nach Matrix (`messe-arena-einfluss.mjs`) und rho in einem Spiel nach `miss-alle-disziplinen.mjs` sind **nicht** gemessen (Mess-Regel: teure Läufe nur nach Chris' Ja); der Mittelwert-Ausgleich macht sie nur im Schnitt neutral. Vor dem Einschalten im Spiel: Pp-Messung der Rundfahrt mit `OLY_ZEITFAHREN_ETAPPEN_PROFIL=neu`.

## Prüfung

- Fingerabdruck `--node --soll-pruefen`: gleich Soll (GESAMT e66607abe917, Gruppe ZEITFAHREN-RUNDFAHRT 55dff26ad2ee unverändert; der Fingerabdruck fährt ohne Profil-Umschlag).
- `tests/zeitfahren-etappen-profil-stempel.test.ts` (Schalter, neues Spiel, laufender Spielstand, Rückweg, Notbremse, Umschlag nur mit Rundfahrt), `tests/zeitfahren-etappen-profil-tabelle.test.ts` (Tabelle), Sonden-Schlüsselliste ergänzt.
- Aufnahme: keine (reine Zahlenänderung ohne Anzeige).
