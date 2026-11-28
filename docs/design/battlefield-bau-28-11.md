# Battlefield „Fünf Punkte frei“: Bau und Messung (28.11.)

> **Stand nach Runde 2 (Team-Rangtreue): Abschnitt 9.** Die Abschnitte 1 bis 8 beschreiben Runde 1. Zahlen, Konstanten, Fingerabdruck und
> Anker gelten in der Fassung aus Abschnitt 9.

Auftrag: Chris zum Konzept `battlefield-konzept-28-11.md`: „bau das, alles mit deinen Empfehlungen“. Gebaut sind B1 bis B5. Die
Manager-Vorgabe offensiv/defensiv ist ausdrücklich **nicht** dabei. Vorgeschichte: `battlefield-5punkte-22-11.md`.

## 1. Was gebaut ist

Neues Format **`domination5frei`** neben `domination5` (Stand 22.11.) und `orte3`. Motor: `bfd5Gefecht(kaempfer, saat, N, frei)` in
`public/mockups/battle-mode.engine.js`. Jede neue Zeile hängt an `frei`, deshalb rechnet `domination5` bitgleich weiter (Fingerabdruck
`BATTLEFIELD-D5`, Abschnitt 5). Konstanten stehen in `BF_D5F_GRUND`, der Messhebel ist `window.__arena.battlefieldD5frei({...})`.

| Baustein | Umsetzung im Motor |
|---|---|
| **B1** Besitz ohne Besatzung | Die Halter-Bindung (`if(halter===k)continue`) fällt weg. Ein ruhiger eigener Ort ist kein Planziel mehr (Planwert 0). Gedreht wird ein Ort weiter nur, wenn ein Gegner **allein** dort den Balken füllt (kpTick-Regel unverändert). Umkämpft heißt: der Balken steht oder wird zurückgedrängt, der Besitzer zahlt weiter. |
| **B2** Rollen aus den Slots | `rollen`: Disruptor und Spotter bilden den **Stoßtrupp** (+1 auf unbewachte fremde Orte). Siege Core und Field Control spielen **Mitte** (`mitteRolle` +1,5 auf die Mitte). Morale Anchor und Commander bilden den **Rückraum**: `alarm` +3 auf einen eigenen Ort, der angegriffen wird, −0,8 auf eigene Angriffe; ohne Ziel wechselt er den eigenen Ort (`pendeln`), statt zu stehen. **Eröffnung:** In Takt 0 geht die Mitte-Rolle direkt zur Mitte. Das ist bei jeder Kopfzahl mindestens der Siege Core, also auch bei 2 je Team. **Alarm:** Gegner am Ort oder fremder Balken läuft. Mit lebendem Spotter gilt der Alarm schon, sobald ein Gegner dorthin losläuft. |
| **B3** Mitte zählt doppelt | Die Mitte bringt 2 Punkte je Sekunde (`mitteFaktor`), das Limit liegt bei 190. Spieldauer 73–83 s (Ziel 75–90). |
| **B4** Mehrteam-Kämpfe | Schlagwechsel und Zielwahl über alle Gegner wie bisher. Übermacht wird je fremdem Team gezählt, nicht als Summe aller Gegner (`uebermacht` 1,2). Zwei schwächere Teams an einem Ort sind also keine Übermacht. **Freikämpfer-Vorsprung:** Wer einen Ort freikämpft, der im Takt davor umkämpft war, startet mit +0,25 auf dem Balken bzw. drückt einen fremden Balken um 0,25 zurück (`vorsprung`). Respawn bleibt einzeln, 6 s, 100/75/50 % HP. |
| **B5** Besitz-Rente | Die Halte-Gutschrift (`wertung.halten × Befehl`) geht nicht mehr an den, der am Ort **steht**, sondern an die Eroberer, nach ihrem Anteil am Eroberungsbalken. Sie fließt, solange der Ort dem Team gehört, auch wenn die Eroberer woanders sind (Charisma-Kanal). `verteidigen` 1,25: Schaden und K.o. an einem eigenen Ort zählen in der Kampfrichterwertung 1,25-fach. |
| Wucht | `schaden` 1,8 statt 2,2. Kämpfe dauern länger, die Ausfallzeit sinkt (ausgeschaltet 20–23 % statt 24–28 %). Das ist der Hebel, den das Konzept statt längerer Wartezeit vorschlug. |

**Anzeige** (reine Zeichnung, nur vorhandene Basis-Animationen, Fingerabdruck unverändert):
- Ein Ort bleibt ohne Besatzung in Teamfarbe mit Fahne. So war es schon vorher, ist jetzt aber die Regel.
- Ein umkämpfter Ort (zwei oder mehr Teams in der Zone) bekommt einen pulsierenden Ring in den Farben der Anwesenden. Bei drei oder vier Teams steht „Dreikampf“ bzw. „Vierkampf“ über der Zone.
- Die Mitte ist breiter gezeichnet und mit „Mitte ×2 · Team“ beschriftet.
- In der Tafel ist das Kästchen der Mitte doppelt breit und trägt „×2“. Ein eigener Ort unter Angriff blinkt rot („Punkt in Gefahr“). Die Zeile darunter zeigt „N von 5 · +X P/s“.
- Ticker: „Dreikampf an der Mitte: A, B, C.“ meldet einen Kampf, sobald dort drei oder vier Teams beteiligt sind. Eine Eroberung der Mitte meldet „… die Mitte zählt doppelt.“
- Aufnahme (Motor-Seite, Kampfzeit 45 s): `battlefield-bau-28-11/pod-frei-1920x1080.png`. Die Mitte gehört Dire Legion und ist ohne Besatzung; im Westen kämpfen drei Teams.

## 2. Verhalten vorher/nachher (Sonde `scripts/miss-battlefield-verhalten.mjs`, neu im Repo, Stufe 0)

Je Feldgröße 30 Vier-Team-Pods (dieselben Vierergruppen wie die Abnahme), `OLY_FORM_MODUS=echt`, Node-Motor. Gelesen wird der
Schnappschuss am **Taktende**, dieselbe Sicht wie die Tabelle in Abschnitt 1 des Konzepts; sie reproduziert sie (k=2: 32/31/24 gegen 33/31/24).
Werte für Strom 0, Strom 10 000 000 in Klammern, wo er abweicht.

| k | Format | Kampf | ruhig stehen | ausgeschaltet | unterwegs | Mitte besetzt bis T5 | Mitte in Besitz (Anteil Zeit) | ≥3 Teams am Ort | Besitzwechsel | Dauer |
|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 2 | domination5 | 32 % (29) | 31 % | 24 % | 10 % | **0 %** | 0 % | 4 % | 7,1 | 89 s |
| 2 | **frei** | **51 % (50)** | **0 %** | 22 % | 18 % | **100 %** | 70 % (75) | 13 % | **12,2** | 81 s |
| 3 | domination5 | 38 % (35) | 23 % | 24 % | 11 % | 100 % | 90 % | 11 % | 9,5 | 84 s |
| 3 | **frei** | **58 % (55)** | **0 %** | 20 % | 16 % | 100 % | 53 % (63) | 16 % | 11,8 | 83 s |
| 4 | domination5 | 45 % (43) | 14 % | 26 % | 13 % | 100 % | 74 % | 18 % | 9,9 | 78 s |
| 4 | **frei** | **59 % (56)** | **0 %** | 21 % | 15 % | 100 % | 59 % (64) | 16 % | **13,1** | 83 s |
| 5 | domination5 | 50 % (48) | 9 % | 26 % | 13 % | 100 % | 63 % | 19 % | 8,5 | 75 s |
| 5 | **frei** | **60 % (58)** | **0 %** | 20 % | 15 % | 100 % | 56 % | 23 % | **12,5** | 83 s |
| 6 | domination5 | 53 % (50) | 7 % | 26 % | 13 % | 100 % | 63 % | 25 % | 8,3 | 76 s |
| 6 | **frei** | **59 % (58)** | **0 %** | 21 % | 15 % | 100 % | 59 % | 25 % | **12,4** | 76 s |

**Verhaltens-Schranken des Auftrags:** Mitte bis Takt 5 besetzt ≥ 90 % → **100 % bei jedem k, auch bei 2 je Team** (vorher 0 %).
Stehen ≤ 5 % → **0 %**. Kampfzeit ≥ 50 % → **50–60 %**; k=2 im Strom 10 000 000 liegt mit 50 % genau auf der Schranke.
Konzeptziele dazu: ≥3 Teams ab k=4 ≥ 15 % (16–25 %, erfüllt), Besitzwechsel ≥ 12 (11,8–13,6; k=3 knapp darunter),
ausgeschaltet ≤ 30 % (20–23 %, erfüllt). Zur Handlungszeit gemessen (Sonde, Spalte „HZ“) liegt die Kampfzeit bei 60–70 %.

**Nicht erfüllt:** Die Schneeball-Schranke des Konzepts (höchstens 15 % der Pods mit Platz 1 über doppelt so vielen Punkten wie Platz 2)
liegt bei 30–50 %. Das alte Format lag mit derselben Messung schon bei 7–63 %, ohne Mitte-Faktor sind es 27–43 %, mit `fuehrung` 3,5 bis 8
keine Besserung. Das ist das Signal der Eignung (das stärkste Team holt die Punkte), kein Fehler der Mitte.

## 3. Wie die Zahlen gewählt wurden (Varianten über `--d5frei`)

| Variante | Befund |
|---|---|
| Konzept wörtlich (`mitte` +1,5 für alle, `gelegenheit` +1, Wucht 2,2) | Die Mitte wird zur Dauerschlacht: in 10 bis 24 von 30 Pods besitzt sie **nie** jemand, Mitte in Besitz 10–31 % der Zeit, Besitzwechsel 5–8 |
| Mitte-Zug nur für die Mitte-Rolle (`mitte` 0, `mitteRolle` 1,5), `gelegenheit` 0, Übermacht 1,2 | Mitte in Besitz 59–70 %, Besitzwechsel 12–13,6. Bei k=2 liegt die Kampfzeit bei 46 % |
| dazu Wucht 1,8 | Kampfzeit k=2 51 %, ausgeschaltet −3 Punkte, rho unverändert → **gewählt** |
| `gelegenheit` 0,5 | kostet bei k=2 0,03 rho und Mitte-Besitz → 0 |
| `verteidigen` 1,25 / `pendeln` 2 | rho und Pp im Rauschen; vom Konzept empfohlen → behalten |

## 4. Abnahme: rho je Kampf und Pp (Pflicht)

`OLY_FORM_MODUS=echt node scripts/miss-battlefield-pod-ffa-abnahme.mjs 4 --gruppen=30 --format=domination5frei --je-seite=2..6 --pp=48 --pp-je-seite=2..6 --node`
(neu: `--node`; mit `--format=domination5 --node` reproduziert das Skript die Zahlen vom 22.11. exakt).

| k | rho heute (d5) | **rho frei** | Δ (schlechterer Strom) | Pp heute | **Pp frei** |
|---|---|---|---:|---|---|
| 2 | 0,819 / 0,851 | **0,887 / 0,876** | +0,03 | 10,2 / 13,4 | **11,1 / 12,7** |
| 3 | 0,865 / 0,885 | **0,877 / 0,875** | −0,01 | 6,1 / 6,6 | **8,6 / 7,4** |
| 4 | 0,901 / 0,895 | **0,885 / 0,899** | −0,016 | 6,8 / 11,0 | **9,0 / 9,6** |
| 5 | 0,929 / 0,920 | **0,912 / 0,918** | −0,017 | 8,1 / 10,5 | **4,7 / 8,8** |
| 6 | 0,939 / 0,929 | **0,932 / 0,934** | −0,007 | 8,2 / 7,9 | **5,8 / 8,3** |

- **rho:** Mindestschranke 0,75, Ziel 0,80 und das angestrebte Niveau 0,85 werden bei jedem k und in beiden Strömen erreicht. Höchstens 0,017 liegt
  ein Wert unter dem heutigen (Schranke 0,03). Die kleinste Feldgröße, bisher die schwächste, gewinnt am meisten (0,819 → 0,887). Saison-rho
  0,897–0,964, Paare ab 15 Punkten Abstand zu 99,3–99,8 % richtig, der eignungsbeste Spieler liegt in 51–78 % der Kämpfe auf Rang 1.
- **Pp:** 4,7–12,7, alle unter dem Optimum 15 (Schranke 25). Charisma (Matrix 20) misst jetzt 19,2–21,2. Vorher waren es 17–20; die Besitz-Rente
  trägt den Charisma-Kanal also mindestens so gut wie das Halten am Ort. Matrix nicht angefasst.
- **Offener Befund, Team-Ebene:** Team-rho (Teameignung gegen Pod-Platz, das, was die Liga als 2-1-0-0 bucht) fällt von 0,78–0,86 auf
  **0,34–0,57**. Das eignungsstärkste Team gewinnt 48–73 % statt 78–85 % der Pods und wird in 1–14 % Letzter (vorher 0–2 %). Das ist strukturell:
  Wenn niemand seine Punkte bewacht, laufen auch Schwächere Punkte im Rücken ab. Mit `fuehrung` 0, ohne Mitte-Faktor, mit Wucht 2,2, ohne Vorsprung,
  mit stärkerem Alarm oder ohne Rente liegt Team-rho jeweils bei 0,3–0,6. Die Pflicht-Abnahme (Spieler-rho, Pp) besteht. Das Konzept hatte das
  erwartet („Team-Ergebnis wird lauter“). Ob es so gewollt ist, muss Chris entscheiden (Abschnitt 8).

`data/generated/disziplin-abnahme.json`, Eintrag `battlefield`: Kopfwerte neu (rho je Spiel 0,875, Pp 11,1 / 12,7); der Stand vom 22.11. steht in `formatD5Alt`.

## 5. Stempel, Rückweg, Fingerabdruck

- `lib/resolve/battlefield-format.ts`: `BattlefieldFormat = "orte3" | "domination5" | "domination5frei"`, Vorgabe `domination5frei`. Schalter
  `OLY_BATTLEFIELD_FORMAT`: leer/`frei`/`an` → frei, `domination5`/`d5` → Rückweg auf den 22.11., `alt`/`orte3` → Gefecht je Ort. Ein neues Spiel
  startet ab Saison 1 im Format frei. Ein laufender Spielstand bekommt den Wechsel ab dem nächsten gewerteten Spieltag (Test „laufender Spielstand
  im Format domination5“); gebuchte Spieltage behalten ihr Format. `istFuenfPunkteFormat()` für Aufrufer, die nur die Familie brauchen.
- Motor-Vorgabe `BF_POD_FORMAT = "domination5frei"`, Lib `BATTLEFIELD_POD_FORMAT` ebenso. Host, Chromium-Runner und Node-Runner reichen das Format
  des Spieltags weiter wie bisher. Der Eingabe-Hash trägt `pod-domination5frei`.
- **Fingerabdruck** (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`): GESAMT `bcabd8088b9d` → **`552108f6a7d9`**
  (93 Einträge). Es bewegt sich **nur** `spieleBattlefieldPod` (2271b1fad9a4 → ec14913a74e3); `spiele battlefield 1|7|42`, `disziplinProbe
  battlefield` und `spieleArenaDomination` bleiben gleich, das Duell ist unberührt. Neu außerhalb von GESAMT: **`BATTLEFIELD-D5 67f50700444b`**
  aus drei Zeilen `spieleBattlefieldPod/domination5 <saat>` (2271b1fad9a4 / f9c5769a0253 / e00140987e5b). Die erste trifft den alten Wert, der
  Rückweg ist damit bitgenau geschützt. `BATTLEFIELD-ORTE3 6413fbdc4641` und alle anderen Schutzsummen bleiben unverändert. Die
  Anzeige-Änderungen haben den Fingerabdruck nicht bewegt (vor und nach der Anzeige-Runde identisch).

## 6. Anker je Format (C2, E1, Referenz)

- **Pod-Referenz** `data/generated/battlefield-pod-referenz.json`: `feldgroessen` = frei (neu gezogen, `ziehe-battlefield-pod-referenz.mjs
  --node --format=domination5frei`, 210 Gruppen × 6 × 2 Ströme). `feldgroessenD5` = der bisherige Standard, unverändert. Der Node-Lauf mit
  `--format=domination5` reproduziert ihn Zahl für Zahl. m90 k=2..6: 116/110/120/126/134 (d5: 78/86/108/108/110).
- **E1** (`ergebnis-skala-kalibrierung.json`): `pod` = frei, `podD5` = die am 22.11. aus drei Battle-Saves gezogenen Knoten, unverändert.
  **C2** (`pp-skala-kalibrierung.json`): `battlefield` = frei, `battlefieldD5` = Stand 22.11. Gewählt wird nach dem Format des Spieltags
  (`podVariante: "d5"` in der Resolve-Engine, `variante: "d5"` in `battlefield-pod-matchday.ts`).
- **Herkunft der frei-Anker: Motor-Proxy**, nicht aus frischen Saves (Muster Basketball-Puste 22.11.; frische Saves kosten Stunden und viel
  Speicher). `scripts/miss-battlefield-anker-proxy.ts` spielt alle 210 Vierergruppen × 2 × 2 Ströme je Format und vergleicht die Verteilungen:
  Spanne Platz 1–4 je Lage sowie Tagesbester und Median der rohen PP (8 Pods je „Spieltag“). Mit diesen Verhältnissen werden die Save-Anker
  übertragen. Median-Spanne ×1,09–1,24, oberes Ende ×1,19 (Limit 190/160), rTop ×0,92–0,99, rMed ×1,01–1,07. lP5/50/95 bleiben gleich, weil sie
  auf C2-PP stehen. **Bei Gelegenheit mit `miss-pp-skala.ts` und `werte-pp-skala-aus.mjs --nur-battlefield=frei` bzw.
  `werte-ergebnisskala-aus.ts --nur-battlefield-pod --format=domination5frei` aus Saves neu ziehen** (beide Skripte kennen den dritten Wert jetzt).

## 7. Tests, Werkzeuge

- Neu: `tests/battlefield-domination5frei.test.ts` (Node-Motor). Geprüft wird: Vorgabe frei; `domination5` bitgleich (2271b1fad9a4); gezeigt =
  gebucht (das Replay endet in beiden Fünf-Punkte-Formaten im gebuchten Endstand); Echtzeit nur `orte3`; Mitte doppelt (Punkte je Takt = 2 s ×
  Ortsfaktoren) und Limit 190; Verhalten bei k=2/4/6 (Mitte bis T5 ≥ 90 %, ruhig stehen ≤ 5 %, Dreikämpfe kommen vor).
- Angepasst: `battlefield-format.test.ts` (dritter Wert, Rückweg `domination5`, Umstellung laufender Spielstände),
  `battlefield-anker-je-format.test.ts` (Anker `d5`), `battlefield-domination5.test.ts` (Vorgabe; der Replay-Test läuft für beide Formate,
  nur mit Chromium 1194, hier übersprungen).
- Werkzeuge: `miss-battlefield-verhalten.mjs` (neu), `miss-battlefield-anker-proxy.ts` (neu), `--node` und `--d5frei` an
  `miss-battlefield-pod-ffa-abnahme.mjs`, `--node` und der dritte Wert an `ziehe-battlefield-pod-referenz.mjs`, `domination5frei` an
  `screenshot-battlefield-pod.mjs` (neu `OLY_CHROMIUM_PFAD`).

## 8. Offen

1. **Team-rho 0,34–0,57 statt rund 0,8** (Abschnitt 4). Die Pflicht-Abnahme besteht, aber die gebuchte Platzierung folgt der Teameignung
   deutlich lockerer. Frage an Chris: Ist das gewollt („wer hinten nichts bewacht, verliert Punkte“) oder soll der Rückraum stärker halten, z. B.
   ein Halter erst ab 4 je Team?
2. **Mockup (Stufe M) und Aufnahmen aus der echten App (Stufe 4)** fehlen. Hier gibt es keinen Dev-Server (Speicher) und keinen Login. Die
   Aufnahme oben stammt aus der Motor-Seite (Canvas 938 px). Der Abgleich bei 1920×1080 und 2560×1440 steht noch aus.
3. Anker aus dem Motor-Proxy statt aus Saves (Abschnitt 6).
4. Schneeball 30–50 % (Abschnitt 2); Rollen-Parität „derselbe Kämpfer in jeder Rolle“ ist nicht gemessen. Die Sonde zeigt nur den Mittelwert je
   Slot, der wie vorher streut (Field Control 0,4–0,9, Disruptor 0,4–0,45, Morale Anchor bis 1,75).
5. `tests/arena-node-runner-paritaet.test.ts` und die Chromium-Teile von `battlefield-domination5.test.ts` laufen in diesem Container nicht. Die
   erwartete Chromium-Version (1223 bzw. 1194) ist nicht installiert, nur 1243. Das liegt an der Umgebung, nicht an dieser Änderung.

## 9. Runde 2: Team-Rangtreue (28.11.)

Auftrag (Projektleitung nach Runde 1): Team-rho (Teameignung gegen Pod-Platz, also das, was die Liga als 2-1-0-0 bucht) lag bei 0,34–0,57. Ziel
war ≥ 0,70 bei 2 bis 6 je Team, ohne die Verhaltens-Schranken (Mitte bis T5 ≥ 90 %, Stehen ≤ 5 %, Kampfzeit ≥ 50 %), Spieler-rho ≥ 0,75 und
Pp ≤ 25 zu verletzen.

**Ursache:** Ohne Bewacher dreht ein schwacher Einzelner einen unbewachten Punkt genauso schnell, wie ein starker Trupp ihn genommen hat.
Die Punkte laufen dann im Rücken weg, und Kämpfe entscheiden kaum, wem ein Ort gehört. Dazu kam die Schneeball-Bremse „alle gegen den
Führenden“ (`fuehrung`): Ohne Bewacher traf sie genau das stärkste Team.

**Neue Hebel im Motor** (alle nur in `domination5frei`, `domination5` bleibt bitgleich):

| Hebel | Konstante | Wirkung |
|---|---|---|
| Fremde Orte drehen langsamer | `drehBedarf` | Ein fremder Ort braucht n-mal so lang wie ein neutraler. Der Besitzer hat Zeit zurückzukommen, und dann entscheidet der Kampf |
| Frühwarnung für alle | `alarmFrueh` | Der Alarm „Gegner läuft zu einem eigenen Ort los“ gilt für jedes Team, nicht nur mit Spotter |
| Balken-Tempo nach Eignung | `erobernEig` | Eroberungs- und Abwehrtempo × (1 + x · (Eignung − Pod-Mittel)/Pod-Mittel), geklemmt 0,3–3. Die Eignung ist die Matrix-gewichtete Summe, also kein Kanal neben der Matrix |
| Rückraum verteidigt nach Bedrohung | `plan.naheFeinde`, `plan.alarmAlle` | Pendeln zum am stärksten bedrohten eigenen Ort; Alarm-Bonus auch für Nicht-Rückraum |
| Eröffnung je Kopfzahl | `eroeffnung` | Die Mitte wird in Takt 0 von festen Slots angelaufen, unabhängig von der Rolle danach |

**Varianten** (Spieler-rho und Team-rho jeweils der schwächere Strom; 30 Gruppen, die letzten drei mit 90 Gruppen; Kampf/Mitte aus der Verhaltens-Sonde):

| Variante | k=2 Team | k=3 | k=4 | k=5 | k=6 | Spieler-rho min | Kampf k=2 |
|---|---:|---:|---:|---:|---:|---:|---:|
| Runde 1 | 0,44 | 0,34 | 0,49 | 0,50 | 0,51 | 0,875 | 50 % |
| `drehBedarf` 2 | 0,50 | 0,43 | 0,69 | 0,61 | 0,61 | 0,875 | 49 % |
| `drehBedarf` 3 + `alarmFrueh` | 0,58 | 0,49 | 0,73 | 0,69 | 0,65 | 0,869 | 48 % |
| … + `fuehrung` 0 | 0,59 | 0,47 | 0,72 | 0,66 | 0,70 | 0,865 | 47 % |
| `drehBedarf` 4, `fuehrung` 0 | 0,62 | 0,53 | 0,78 | 0,67 | 0,71 | 0,863 | 46 % |
| `drehBedarf` 3, `fuehrung` 0, `erobernEig` (absolut) 1 | 0,63 | 0,47 | 0,73 | 0,70 | 0,70 | 0,876 | 47 % |
| `drehBedarf` 3, `fuehrung` 0, Field Control als Rückraum | 0,59 | **0,78** | 0,74 | 0,64 | 0,68 | 0,866 | 47 % |
| … + `mitteRolle` 0, Wucht 1,5, `erobernEig` 2, `drehBedarf` 4 | 0,64 | 0,81 | 0,76 | 0,66 | 0,74 | 0,872 | 51 % |
| … + `schonDa` 0,8, `erobernEig` 3 | 0,64 | 0,79 | 0,73 | 0,79 | 0,68 | 0,875 | – |
| … + Siege Core als Stoßtrupp, Eröffnung nur Siege Core | 0,70 | 0,75 | 0,74 | 0,79 | 0,70 | 0,874 | 49 % |
| … Wucht 1,3 | 0,68 | 0,77 | 0,73 | 0,78 | 0,69 | 0,881 | 53 % |
| verworfen: Limit 260, Mitte ×1,5, `fuehrung` −1, `alarmAlle`, `naheFeinde`, `stossUnbewacht` 0, `verstaerken` 2, Wucht 2,6 | ≤ 0,70 | | | | | | |
| 90 Gruppen: Eröffnung Siege Core + Field Control bei allen k | 0,67 | 0,64 | 0,81 | 0,71 | 0,77 | 0,887 | |
| 90 Gruppen: Eröffnung nur Siege Core | 0,67 | 0,78 | 0,75 | 0,76 | 0,70 | 0,885 | |
| **90 Gruppen, gewählt:** Eröffnung je Kopfzahl, `erobernEig` 3 relativ zum Pod-Mittel, `drehBedarf` 6 | **0,67 / 0,72** | **0,81** | **0,84** | **0,76** | **0,78** | 0,885 | 52 % |

**Gewählt** (`BF_D5F_GRUND`): `drehBedarf` 6, `alarmFrueh` 1, `erobernEig` 3 (relativ zur mittleren Eignung des Pods), Wucht 1,3,
`fuehrung` 0, `mitteRolle` 0, `schonDa` 0,8. Rollen: Siege Core wird Stoßtrupp, Field Control Rückraum. Eröffnung zur Mitte: Siege Core,
bei 4 und 6 je Team zusätzlich Field Control.

**Abnahme der gewählten Fassung** (30 Gruppen, zwei Ströme, Pp 48 Läufe; Team-rho zusätzlich mit 90 Gruppen):

| k | Spieler-rho | Team-rho (30 Gr.) | Team-rho (90 Gr.) | bestes Team 1./≤2./Letzter | Pp |
|---|---|---|---|---|---|
| 2 | 0,887 / 0,902 | 0,702 / 0,687 | 0,671 / 0,717 | 80 / 93 / 2 % | 9,9 / 11,8 |
| 3 | 0,882 / 0,889 | 0,813 / 0,828 | 0,816 / 0,806 | 83 / 97 / 0 % | 7,3 / 9,0 |
| 4 | 0,910 / 0,912 | 0,847 / 0,817 | 0,851 / 0,837 | 87 / 97 / 0 % | 7,8 / 10,4 |
| 5 | 0,929 / 0,922 | 0,793 / 0,812 | 0,784 / 0,764 | 81 / 95 / 1 % | 7,7 / 6,0 |
| 6 | 0,934 / 0,936 | 0,792 / 0,795 | 0,783 / 0,798 | 80 / 95 / 0 % | 6,0 / 8,4 |

Zum Vergleich `domination5` (90 Gruppen): Team-rho 0,78–0,85. Das stärkste Team gewinnt jetzt wieder 79–87 % der Pods (Runde 1: 48–73 %,
`domination5`: 78–85 %). **k=2 liegt im Mittel bei 0,69, im schwächeren Strom bei 0,67 und damit knapp unter dem Ziel 0,70.** Mehr als 0,72
war bei 2 je Team in keiner Variante zu holen (Plateau 0,65–0,72 über zwölf Varianten). Der verbleibende Abstand zu `domination5` (0,81)
kommt aus der Eröffnung: Die Mitte als Vierkampf einzelner Kämpfer ist bei 2 je Team weitgehend Glück, und auf die Mitte-Eröffnung darf nicht
verzichtet werden (Schranke „Mitte bis Takt 5 auch bei 2 je Team“).

**Verhalten** (Sonde, beide Ströme): Kampfzeit 52–65 % (k=2: 53 / 52 %), ruhig stehen 0 %, Mitte bis Takt 5 besetzt 100 %, ausgeschaltet
16–18 %, Dauer 67–82 s. **Schranken erfüllt.** Von den Konzeptzielen (keine Pflicht) **verfehlt**: Orte mit drei und mehr Teams 7–11 %
(Ziel ≥ 15 %, Runde 1: 16–25 %) und Besitzwechsel 5,8–7,5 je Spiel (Ziel ≥ 12, Runde 1: 12–13). Das ist die direkte Folge des langsamen
Balkens: Punkte wechseln seltener, und wer angreift, trifft öfter auf einen Verteidiger statt auf ein Dreiergewühl. Schneeball (Platz 1 mit
mehr als doppelt so vielen Punkten wie Platz 2): 40–80 %. Das stärkere Team gewinnt jetzt eben auch deutlicher.

**Pp:** 6,0–11,8, Charisma 19,7–21,8 gegen Matrix 20. Die Eignungs-Kopplung des Balkens verschiebt kein Attribut über die Matrix hinaus.

**Fingerabdruck:** GESAMT **`e829a3e4995b`** (93); bewegt hat sich nur `spieleBattlefieldPod` (Runde 1 ec14913a74e3 → **56bdad42b41a**).
`BATTLEFIELD-D5 67f50700444b`, `BATTLEFIELD-ORTE3 6413fbdc4641` und die übrigen Schutzsummen sind unverändert.

**Anker neu gezogen:** Pod-Referenz `feldgroessen` (m90 k=2..6: 128/152/146/168/150) und der Motor-Proxy gegen `domination5`
(Median-Spanne ×1,19–1,37, rTop ×0,90–0,98, rMed ×0,98–1,05). Übertragen auf die unveränderten `podD5`/`battlefieldD5`, z. B. rTop k=4 5,78.
`disziplin-abnahme.json`: Kopfwerte neu, dazu `teamRhoJeK`.

**Tests:** `battlefield-domination5frei.test.ts` hat einen neuen Wächter: Das eignungsstärkste Team landet bei 4 je Team in ≥ 75 % der Pods
unter den ersten zwei. Die Anker-Erwartung ist angepasst.


## 10. Sichtprüfung (28.11.)

Auftrag: Bildfolgen des Vierer-Pods im Format `domination5frei` bei 1920×1080 (Motor-Seite `battle-mode.html`, Chromium, Sonden-Ticks, Pixeldichte 2) für 2, 4 und 6 je Team prüfen. Werkzeuge: `scripts/screenshot-battlefield-sicht.mjs <ordner> <je-seite> [zeiten]` (Bildfolge) und `scripts/analysiere-battlefield-bewegung.mjs <je-seite>` (Bewegungsauswertung je 0,1 s: Sprünge, Zittern, Stapeln, Stillstand; liest die neue Lese-Funktion `window.__arena.battlefieldFiguren()`). Bilder: `docs/design/battlefield-bau-28-11/sicht/vorher/` und `.../nachher/` (je k = 2, 4, 6, Zeiten 2, 6, 12, 20, 28, 38, 50, 62, Ende).

**Befund vorher**

| Punkt | Befund |
|---|---|
| Sprünge/Teleports | Keine. Kein Schritt über dem Dreifachen des Lauftempos (170 px/s), 0 Fälle bei k=2/4/6. Der Respawn setzt die Figur absichtlich an die Ecke. |
| Stapeln | **Fehler.** Beim Start und nach jedem Respawn liefen alle Kameraden einer Seite auf denselben Eckpunkt und standen deckungsgleich (k=4: 19 Paar-Frames unter 7 px, k=6: 47). Bei vier und mehr Kameraden überschnitten sich außerdem die Bögen zweier Nachbarteams am Ort; zwei Figuren standen mehrere Sekunden auf demselben Pixel (Nord, t = 66 s). |
| Zittern | 13 / 56 / 61 Richtungsumkehr-Ereignisse in 70 s (k=2/4/6), fast alle genau auf Taktgrenzen (2 s): ein Planwechsel dreht eine laufende Figur um. Das ist Verhalten (Planung), die Bewegung selbst ist glatt. Nicht angefasst. |
| Rückraum pendelt | Anteil Stillstand 76–94 % je Seite: die Figuren stehen in der Zone und kämpfen. Pendeln des Rückraums zwischen Orten ist sichtbar, kein Zeichenfehler. |
| Ortsnamen | **Fehler.** Der Ortsname wurde vor den Figuren gezeichnet und von Spielernamen überdeckt („Ost · fr“ unter „Hargorin“). „Dreikampf/Vierkampf“ stand über der Zone und lag auf dem Namen des Ortes darüber (Mitte gegen „Nord · frei“, unlesbar). |
| Süd | **Fehler.** Der Ort lag so tief (fy 0,85), dass Zone, Figurennamen und Ortsname am unteren Rand der Leinwand abgeschnitten waren. |
| Besitzfarben, Drei-/Vierkampf-Ring, Balken, Tafel | Lesbar. Ring in den Farben der Anwesenden, Fortschrittsbogen in der Angreiferfarbe, Tafel („N von 5 · +X P/s“, Respawn-Zeiten) überlagert keine Figur; nur die kurze Eroberungs-Ansage deckt Figuren zu (gewollt). |

**Korrekturen (nur Anzeige, `public/mockups/battle-mode.engine.js`)**

1. `bfd5BasisFuer(u)`: eigener Platz an der Ecke je Kamerad (drei je Reihe, weitere Reihen zur Feldmitte) für Start und Respawn.
2. `bfd5ReplayPlatz`: bei vier und mehr Kameraden Bogen höchstens 1,2 rad (Nachbarviertel liegen 1,57 rad auseinander), jeder zweite Kamerad 30 % weiter außen. Zusammen mit 1: Stapel-Paare k=4 19 → 3, k=6 47 → 13 (Rest sind kreuzende Läufer).
3. Neuer Durchgang `bfd5ZeichneOrtNamen()` nach den Figuren, mit dunklem Grund: der Ortsname bleibt lesbar; die Marke „Dreikampf/Vierkampf“ steht rechts neben der Zone und lässt den Ortsnamen frei.
4. Süd fy 0,85 → 0,815 (nur Zeichenort in `KP.orte`).
5. Neu: `window.__arena.battlefieldFiguren()`, nur lesend, für die Bewegungsauswertung.

Fingerabdruck nach den Änderungen: GESAMT **`e829a3e4995b`** unverändert, alle Schutzsummen gleich. `battlefield-domination5frei.test.ts` und `battlefield-format.test.ts` grün.

**Offen, nicht geändert**

- **Dichte bei vier Teams an einem Ort (k=6):** Spielernamen überlappen teilweise (`nachher/k6-t28.png`, `nachher/k4-t62.png`). Mehr Platz gibt der Kreis nicht her; Abhilfe wäre, Namen nur bei Fokus oder Bewegung zu zeigen (Designentscheidung).
- **Süd unter der Bedienleiste:** In der Motor-Seite deckt die Steuerleiste (Weiter, Tempo, Ton) das untere Ende der Süd-Zone. Das gehört zur Motor-Seite; in der App (Stufe 4, 1920×1080 und 2560×1440) zu prüfen.
- **Verhalten:** Richtungsumkehr auf Taktgrenzen (Planwechsel). Im Beispiel k=2, Saat 4242 gehen alle 196 Punkte an Cold Steel (`nachher/k2-t70.png`), drei Teams bleiben bei 0; eine Einzelprobe, nicht gegen Team-rho (Abschnitt 9) bewertet.

**Runde 2 (28.11., nach Sichtung durch die Projektleitung).** Bilder: `docs/design/battlefield-bau-28-11/sicht/nachher2/` (k = 2, 4, 6).

1. **Bedienleiste (liegt auch in der App unten rechts über der Leinwand, unterste 14 %):** Das Feld ist senkrecht enger gelegt, sodass Zonen, Figuren und Ortsnamen darüber enden. Orte: Nord fy 0,205, West/Mitte/Ost 0,43, Süd 0,655 (vorher 0,235 / 0,54 / 0,815); Zonenhöhe 0,52 statt 0,62 (`BF_D5_RYF`, Zone und Figurenbogen); die unteren Ecken (Start, Respawn) liegen bei H−122, Figuren werden bei H−96 begrenzt. Süd samt Ortsname endet bei etwa 83 % der Höhe, die Leiste beginnt bei 86 %.
2. **Ansage:** Im Pod erscheint die Kontrollpunkt-Ansage als schmale, halbtransparente Einblendung links oben unter der Tafel (Klasse `bfpod` in `battle-mode.css`, Position in `positioniereCallout`), in der freien Ecke zwischen Tafel, Nord- und West-Zone. Sie liegt über keiner Zone mehr.
3. **Namen:** Im Pod werden Beschriftungen nach dem Zeichnen der Figuren entzerrt: jeder Name nimmt die erste freie Lage (an Ort, 10/20/30 px tiefer, seitlich versetzt). Mitte, West und Nord sind damit lesbar; im dichtesten Fall (k=6, vier Teams am Nord-Ort) bleiben einzelne Namen leicht versetzt und der Ortsname-Grund deckt einen Namen teilweise.

Fingerabdruck GESAMT `e829a3e4995b` unverändert, `battlefield-domination5frei` und `battlefield-format` grün.
