# Sonden-Gast-Symmetrie: Sind die Abnahmezahlen verzerrt? (Messung 07.12.)

Auftrag: Projektleitung, 07.12., als Folge von `docs/design/basketball-formkanal-07-12.md` (Branch `claude/basketball-formkanal-07-12`).
Nur Messung und Doku. **Wertung und Engine sind unverändert**, Fingerabdruck gleich Soll (`GESAMT 7149de1b9551`, `--node --soll-pruefen`).

## Ergebnis in drei Sätzen

1. **Ja, die rho-Abnahme ist verzerrt, und zwar nach oben.** Mit symmetrischer Aufstellung sinkt rho in EINEM Spiel in 17 von 20 Disziplinen. Am stärksten trifft es **Tennis 0,880 → 0,669, I-Spy 0,869 → 0,698 und Basketball 0,840 → 0,696**: alle drei **fallen unter die Schranke 0,75**. Eiskunstlauf (0,951 → 0,868) und Hockey bleiben darüber. Bei Hockey gilt das für die Zahl mit Torwart (0,826 → 0,796), die Feldspieler-Zahl sinkt von 0,744 auf 0,672.
2. **Die Pp-Abnahme ist nicht verzerrt.** `einflussVon` misst mit dem eingebauten Testkader, dessen Gastseite nur 6 Spieler hat und in 18 von 20 Disziplinen schon nach Disziplinwert geordnet ist. `--gast-sortiert` ist dort eingabegleich. Bei TDM und Spurt ändert sich nur die Reihenfolge. Dort bewegt sich Pp um −2,5 bis +4,2, bleibt aber unter 25 (Abschnitt 4).
3. **Empfehlung:** Die rho-Sonden auf `--gast-sortiert` umstellen, nach einem Beschluss der Projektleitung, weil drei Disziplinen dadurch durchfallen. Die Engine-Rückfallregel symmetrisch zu machen, wäre zusätzlich sauber. Sie bewegt den Fingerabdruck nur in TDM und Spurt (46 Zeilen) und ändert an gebuchten Spielen nichts, solange beide Seiten eine Aufstellung tragen.

## 1. Ursache

Ohne gesetzte Aufstellung (`place` leer, genau der Fall in jeder Sonde) gilt im Motor:

| Seite | Rückfall | Ort |
|---|---|---|
| Heim | `[...SQUAD].sort(d[disz]).slice(0,n)`: die besten n, nach Stärke geordnet | `30-08:433`, `40-21:129`, `51-01:482`, `63-02:94`, `82-02:369` |
| Gast | `OPP.slice(0,n)`: die ersten n im Array | `30-08:445`, `40-21:136`, `51-01:534`, `63-02:130`, `82-02:372` |

Die Kader-Familie (`data/generated/kaderfamilie-live-save.json`, fünf echte Paarungen, Gast 11 Spieler) steht in Array-Reihenfolge. Im Mittel gehört deshalb nur ein Teil der Gast-Starter zu den besten n (Spalte „Gast-Beste alt“). Die Heim-Starter sind dann je Spieler bis zu 23 Eignungspunkte stärker (Spalte „ΔEig“).

Im echten Spiel tritt das nicht auf: `buildArenaAufstellungBeide` setzt beide Seiten. Die KI ordnet ihre Spieler nach `selectionScore` absteigend auf die Plätze 0, 1, 2 … (`lib/ai/ai-legacy-lineup-engine.ts:823-851`). Eine KI-Seite stellt also die Besten zuerst. Das entspricht der Bedingung **sym**, nicht **alt**.

## 2. Methode

- **Werkzeug neu:** `scripts/miss-sonden-gast-symmetrie.mjs [spiele] [disziplin ...] [--bedingungen=alt,sym,mix] [--json=…]`. Es läuft auf dem Node-Motor, nutzt den Messcache und dieselbe `disziplinProbe` wie `miss-alle-disziplinen.mjs`. Die Kader-Familie ist dieselbe, die Saaten sind in allen Bedingungen gleich (`saat0` 1337, Schritt 7919, Formkarten und Mutatoren je Spiel wie Standard).
  - **alt:** wie heute.
  - **sym:** Gastkader je Disziplin stabil absteigend nach `d[disz]` sortiert, mit genau dem Vergleich der Heimseite (`familieGastSortiert`, `scripts/lib/rangtreue-messung.mjs`). Der unveränderte Rückfall wählt dann auf beiden Seiten dieselbe Menge in derselben Reihenfolge.
  - **mix:** dieselben besten n wie sym, aber in fester Pseudozufallsreihenfolge. Das trennt die **Auswahl** (wer antritt) von der **Paarung** (Brett i gegen Brett i, Rolle nach Slot).
- **Schalter in den Abnahme-Skripten (Standard unverändert):** `--gast-sortiert` in `scripts/miss-alle-disziplinen.mjs` (Kader-Familie und `--einzelkader`) und `scripts/messe-arena-einfluss.mjs`. Der Schalter geht in den Messcache-Schlüssel ein; ohne ihn bleibt der Schlüssel gleich. Gegenprobe: `miss-alle-disziplinen.mjs 24 tennis --node` gibt 0,880, mit `--gast-sortiert` 0,669, bitgleich zum neuen Werkzeug.
- **Maß:** rho je Spiel = Median über die fünf Paarungen des Mittels je Paarung (die Abnahmezahl aus `stand-aller-disziplinen.md`). Dazu das Mittel über alle Spiele mit Standardfehler (SD/√N). Star auf Rang 1 / in den ersten zwei und Paartreue ab 15 Eignungspunkten sind wie in `miss-star-paartreue.mjs` definiert. Hockey wird dort ohne Torwart gerechnet, die offizielle Zahl mit Torwart steht in Abschnitt 3.
- **Umfang:** 24 Spiele je Paarung, also 120 Spiele je Disziplin und Bedingung (SE ≤ 0,016). Mini-DM und Battlefield laufen mit 48 je Paarung (240 Spiele, SE ≤ 0,021). Beide stehen außerhalb der Wertung (generisches Chassis, siehe `generischeChassisWarnung`).
- **Pp:** `messe-arena-einfluss.mjs <d> 48 --node --saat-versatz=0|10000000`, zwei Saatstämme. TDM, Mini-DM und Battlefield laufen aus Zeitgründen mit n = 12 (gepaarte Saaten, für den Vergleich alt/sym ausreichend).

## 3. rho in EINEM Spiel, Star, Paartreue

Spalten: rho = Median über die Paarungen (Abnahmezahl); Mittel ± SE über alle Spiele; Star 1 / Top 2 / Paartreue jeweils alt / sym; „Gast-Beste alt“ = Anteil der Gast-Starter unter den besten n des Gastkaders (sym immer 100 %); ΔEig = mittlere Eignung Heim-Starter minus Gast-Starter, alt / sym.

| Disziplin | Spiele | rho alt | rho sym | Δ | rho mix | Mittel alt ± SE | Mittel sym ± SE | Star 1 % | Top 2 % | Paartreue % | Gast-Beste alt | ΔEig | Schranke |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| tdm | 24×5 | 0,929 | 0,929 | ±0,000 | 0,934 | 0,925 ± 0,004 | 0,925 ± 0,004 | 81 / 81 | 98 / 98 | 99,9 / 99,9 | 100 % | −4,2 / −4,2 | |
| mini-dm ¹ | 48×5 | 0,182 | 0,307 | +0,126 | – | 0,223 ± 0,018 | 0,223 ± 0,019 | 29 / 50 | 52 / 65 | 70,4 / 69,7 | 80 % | −7,0 / −8,9 | (außerhalb der Wertung) |
| battlefield ¹ | 48×5 | 0,570 | 0,357 | −0,214 | – | 0,560 ± 0,011 | 0,249 ± 0,021 | 13 / 7 | 25 / 21 | 82,7 / 65,0 | 67 % | 10,5 / 4,6 | (außerhalb der Wertung) |
| spurt | 24×5 | 0,903 | 0,883 | −0,020 | 0,879 | 0,896 ± 0,006 | 0,887 ± 0,006 | 76 / 70 | 95 / 96 | 99,0 / 99,2 | 67 % | 4,1 / 0,9 | |
| time-trial | 24×5 | 0,932 | 0,916 | −0,017 | 0,888 | 0,936 ± 0,004 | 0,912 ± 0,005 | 61 / 61 | 80 / 86 | 99,7 / 99,0 | 47 % | 12,2 / −3,5 | |
| climbing | 24×5 | 0,909 | 0,874 | −0,035 | 0,872 | 0,910 ± 0,005 | 0,882 ± 0,007 | 84 / 72 | 95 / 89 | 99,8 / 99,7 | 77 % | 0,1 / −3,7 | |
| staffel | 24×5 | 0,957 | 0,946 | −0,011 | 0,944 | 0,957 ± 0,003 | 0,951 ± 0,003 | 86 / 85 | 99 / 95 | 100 / 100 | 43 % | 13,5 / −2,0 | |
| takeshis-castle | 24×5 | 0,899 | 0,900 | +0,001 | 0,913 | 0,913 ± 0,006 | 0,914 ± 0,006 | 96 / 84 | 100 / 99 | 99,9 / 100 | 53 % | 11,2 / 2,7 | |
| gewichtheben | 24×5 | 0,902 | 0,882 | −0,020 | 0,876 | 0,886 ± 0,009 | 0,874 ± 0,010 | 75 / 72 | 91 / 94 | 98,2 / 98,2 | 93 % | 1,2 / 0,3 | |
| showcase | 24×5 | 0,918 | 0,905 | −0,014 | 0,892 | 0,922 ± 0,005 | 0,871 ± 0,010 | 75 / 57 | 93 / 86 | 99,4 / 99,0 | 50 % | 16,7 / 8,0 | |
| eiskunstlauf | 24×5 | 0,951 | 0,868 | −0,084 | 0,886 | 0,952 ± 0,003 | 0,864 ± 0,008 | 65 / 54 | 92 / 75 | 99,4 / 97,4 | 33 % | 22,9 / 4,8 | |
| breaking | 24×5 | 0,926 | 0,910 | −0,016 | 0,872 | 0,916 ± 0,004 | 0,876 ± 0,009 | 81 / 71 | 95 / 89 | 99,8 / 99,2 | 80 % | −2,3 / −5,1 | |
| wettessen | 24×5 | 0,944 | 0,901 | −0,043 | 0,919 | 0,922 ± 0,007 | 0,913 ± 0,006 | 61 / 85 | 92 / 99 | 99,1 / 99,1 | 73 % | 0,7 / −4,8 | |
| speed-schach | 24×5 | 0,955 | 0,923 | −0,032 | 0,920 | 0,948 ± 0,004 | 0,920 ± 0,005 | 80 / 66 | 98 / 93 | 99,8 / 99,5 | 37 % | 18,9 / 1,0 | |
| **i-spy** | 24×5 | 0,869 | **0,698** | **−0,171** | 0,759 | 0,879 ± 0,007 | 0,718 ± 0,013 | 42 / 40 | 79 / 75 | 99,3 / 97,2 | 50 % | 16,6 / 7,2 | **fällt unter 0,75** |
| **tennis** | 24×5 | 0,880 | **0,669** | **−0,211** | 0,727 | 0,889 ± 0,007 | 0,709 ± 0,014 | 57 / 48 | 80 / 78 | 97,6 / 93,3 | 33 % | 17,6 / −0,5 | **fällt unter 0,75** |
| fechten | 24×5 | 0,913 | 0,869 | −0,044 | 0,902 | 0,915 ± 0,006 | 0,876 ± 0,006 | 71 / 71 | 92 / 90 | 99,2 / 99,1 | 63 % | 4,6 / −1,8 | |
| **basketball** | 24×5 | 0,840 | **0,696** | **−0,144** | 0,619 | 0,812 ± 0,010 | 0,692 ± 0,013 | 47 / 33 | 72 / 47 | 96,3 / 91,5 | 37 % | 18,7 / 4,1 | **fällt unter 0,75** |
| football | 24×5 | 0,874 | 0,845 | −0,029 | 0,860 | 0,836 ± 0,011 | 0,829 ± 0,010 | 68 / 67 | 85 / 88 | 97,9 / 98,7 | 80 % | 2,3 / 0,5 | |
| hockey (nur Feld) | 24×5 | 0,744 | 0,672 | −0,073 | 0,777 | 0,776 ± 0,011 | 0,709 ± 0,016 | 38 / 32 | 61 / 52 | 96,5 / 94,7 | 93 % | −4,1 / −4,6 | (Feld-Zahl, keine Schranke) |
| hockey (mit Torwart, Abnahmezahl) | 24×5 | 0,826 | 0,796 | −0,030 | 0,813 | | | | | | | | |

¹ Mini-DM und Battlefield messen hier das alte, generische 4-gegen-4- bzw. Zweier-Chassis. Gewertet werden der Mini-DM-Pod und der Battlefield-Vierer-Pod (eigene Sonden, `miss-mini-dm-ffa-abnahme.mjs`, `miss-battlefield-pod-ffa-abnahme.mjs`), die diesen Rückfall nicht benutzen. Die Zeilen stehen nur der Vollständigkeit halber da.

Kontrolle mit einer Wegwerf-Kopie der Engine (Scratchpad, nicht im Repo), deren Gast-Rückfall wie Heim sortiert. Der Messlauf ist `miss-alle-disziplinen.mjs` ohne Schalter: Tennis 0,683, Basketball 0,708. Das stimmt mit sym (0,669 / 0,696) im Rahmen eines SE überein. Der kleine Rest kommt daher, dass dort das OPP-Array selbst unsortiert bleibt und andere Lesestellen (Bank, Reihenfolge der Zufallszüge) eine andere Folge sehen.

### Was der Vergleich zeigt

- **Zwei Effekte, beide nach oben verzerrend.** (a) **Spannweite:** Stellt der Gast schwächere Spieler, wird die Eignungsspanne im Spiel breiter, und eine Rangkorrelation steigt fast von selbst. In Eiskunstlauf, Speed-Schach, Tennis, I-Spy, Basketball und Showcase liegt ΔEig alt bei 16 bis 23 Punkten. (b) **Paarung:** In Duellen (Tennis, I-Spy, Fechten, Speed-Schach) traf der Heim-Star bisher einen zufälligen Gast. Symmetrisch trifft er den besten Gast, und sein Wert hängt am Gegner. Die Spalte mix trennt beides: Tennis alt 0,880 → mix 0,727 (Auswahl) → sym 0,669 (Paarung). I-Spy 0,869 → 0,759 → 0,698.
- **Basketball** ist der Sonderfall: mix (0,619) liegt **unter** sym (0,696). Die Rolle hängt am Slot-Index. Sortiert bekommt der Beste Rolle 0, gemischt eine beliebige Rolle. Der Basketball-Wert ist also nicht rollenneutral (vergleiche die Rollen-Parität in `disziplinProbe({rolleErzwingen})`).
- **Unverändert:** TDM (Gast der Kader-Familie dort schon die besten n, 100 %) und Takeshi's Castle.
- **Mini-DM steigt** (generisches Chassis, Rauschen; der Median springt, das Mittel bleibt bei 0,223).

## 4. Pp-Abweichung

`einflussVon` lädt keine Kader-Familie, sondern den eingebauten Testkader: SQUAD mit 11, OPP mit 6 Spielern. Auf der Gastseite treten also immer alle 6 an. Ob `OPP` schon nach Disziplinwert geordnet ist, wurde je Disziplin geprüft: **in 18 von 20 Disziplinen ist es das** (gleiches Array, gleiche Reihenfolge). `--gast-sortiert` liefert dort Eingaben, die Zeichen für Zeichen gleich sind, und damit dieselben Zahlen (Probe Tennis n = 48, Strom 0: 6,2 / 6,2 Pp). Nur in **TDM und Spurt** ändert die Sortierung die Reihenfolge (Auswahl gleich, alle 6).

Pp-Abweichung zur Matrix, Strom 0 / Strom 10 000 000. Node-Motor, Mutatoren je Lauf, n = 48 (TDM, Mini-DM und Battlefield n = 12). Bei „eingabegleich“ liefert sym Zeichen für Zeichen dieselben Eingaben wie alt, also dieselbe Zahl (gemessen am Beispiel Tennis).

| Disziplin | n | Pp alt | Pp sym | Δ | Schranke 25 |
|---|---|---|---|---|---|
| **tdm** | 12 | 17,0 / 16,4 | 20,3 / 13,9 | +3,3 / −2,5 | hält (Rauschen bei n = 12, keine Richtung) |
| **spurt** | 48 | 9,7 / 11,0 | 13,9 / 13,1 | +4,2 / +2,1 | hält, auch unter 15 |
| mini-dm ¹ | 12 | 67,4 / 84,8 | eingabegleich | 0 | (generisches Chassis, außerhalb der Wertung) |
| battlefield ¹ | 12 | 42,3 / 50,9 | eingabegleich | 0 | (außerhalb der Wertung) |
| time-trial | 48 | 11,4 / 12,2 | eingabegleich | 0 | hält |
| climbing | 48 | 16,0 / 16,4 | eingabegleich | 0 | hält |
| staffel | 48 | 13,1 / 14,4 | eingabegleich | 0 | hält |
| takeshis-castle | 48 | 6,7 / 10,8 | eingabegleich | 0 | hält |
| gewichtheben | 48 | 9,0 / 8,2 | eingabegleich | 0 | hält |
| showcase | 48 | 10,3 / 10,4 | eingabegleich | 0 | hält |
| eiskunstlauf | 48 | 10,6 / 11,4 | eingabegleich | 0 | hält |
| breaking | 48 | 9,6 / 12,2 | eingabegleich | 0 | hält |
| wettessen | 48 | 10,3 / 10,5 | eingabegleich | 0 | hält |
| speed-schach | 48 | 11,2 / 11,7 | eingabegleich | 0 | hält |
| i-spy | 48 | 11,5 / 13,5 | eingabegleich | 0 | hält |
| tennis | 48 | 6,2 / 6,5 | 6,2 (Strom 0 nachgemessen) | 0 | hält |
| fechten | 48 | 12,4 / 12,8 | eingabegleich | 0 | hält |
| basketball | 48 | 16,3 / 16,9 | eingabegleich | 0 | hält |
| football | 48 | 15,3 / 16,0 | eingabegleich | 0 | hält |
| hockey | 48 | 22,8 / **27,0** | eingabegleich | 0 | Strom 2 über 25, **unabhängig von dieser Frage** ² |

Durch die Symmetrie fällt **keine Disziplin über Pp 25**. Bei TDM und Spurt bleibt die Auswahl gleich (alle 6 Gast-Spieler treten an), nur die Reihenfolge ändert sich, und damit die Slot- und Startfolge. Die Verschiebung liegt im Rauschen zweier Ströme, eine gemeinsame Richtung gibt es nicht.

² Nebenbefund: Hockey liegt im zweiten Strom bei n = 48 über 25. Abnahmefähig ist laut `docs/design/hockey-pp-messbasis-10-11.md` nur der Pool aus drei Strömen, weil der Rauschboden eines einzelnen Stroms bei n = 48 hoch ist. Die letzte gepoolte Zahl war 15,8 / 23,3 (Hockey kürzer, 06.12.). Mit der Gast-Frage hat das nichts zu tun, die Eingaben sind gleich.

## 5. Fazit und Vorschläge

**Umgesetzt 07.12.:** Empfehlung 1 ist beschlossen und gebaut (Branch `claude/sonden-sym-standard-07-12`): sym ist Standard in allen Abnahme-Sonden, Rückweg `--gast-unsortiert`. Neuer Stand aller Disziplinen: `stand-aller-disziplinen.md`, Nachtrag 07.12.

**Sonden korrigieren: ja.** Die Bedingung sym bildet das echte Spiel besser ab: Die KI stellt die Besten zuerst, beide Seiten stellen auf. Heute misst jede rho-Sonde ein Spiel, in dem der Gast im Mittel klar schwächer und in anderer Ordnung antritt. Das schmeichelt vor allem den Duell- und Bühnen-Disziplinen.

1. **`--gast-sortiert` als neuen Standard** für `miss-alle-disziplinen.mjs`, `pruefe-rangtreue-schranke.mjs` und `miss-star-paartreue.mjs` übernehmen. Danach `stand-aller-disziplinen.md` neu ziehen. Folge: **Tennis, I-Spy und Basketball liegen unter 0,75** und brauchen Arbeit an der Validität (Paarung/Gegnerabhängigkeit des Werts bei Tennis und I-Spy, Rollenabhängigkeit bei Basketball). Eiskunstlauf fällt von 0,95 auf 0,87, Fechten und Wettessen auf etwa 0,87 bis 0,90. Weil drei Disziplinen dadurch die Schranke reißen, entscheidet die Projektleitung den Wechsel. Dieser Branch ändert den Standard nicht.
2. **Pp:** keine Korrektur nötig. Der Testkader ist bereits symmetrisch, für TDM und Spurt siehe Abschnitt 4 (beide bleiben unter 25, Spurt unter 15). Eine Pp-Messung mit der Kader-Familie (statt mit dem Testkader) wäre die nächste ehrliche Frage, liegt aber außerhalb dieses Auftrags.
3. **Engine-Rückfall symmetrisch (nur Vorschlag):** Gast-Rückfall wie Heim, also `[...OPP].sort((a,b)=>(b.d[disz]||0)-(a.d[disz]||0)).slice(0,n)` an den fünf Stellen (30-08, 40-21, 51-01, 63-02, 82-02). Die Wirkung ist mit der Wegwerf-Kopie gemessen (`pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen` mit `OLY_MOCKUP_DIR`): **GESAMT `7149de1b9551` → `b882b6fca890`, 46 Zeilen**, und zwar nur `spiele tdm` (auch `/einzel`, `/max5`, `/alt`), `spieleTdmGefecht` (alle Varianten), `disziplinProbe tdm` (4), `spiele spurt` (`hatz`, `hyrox`, `spielzeit-alt`) sowie `spurt/modus-heute` und `spurt/modus-anders`. Alle anderen 18 Disziplinen bleiben gleich, weil der Testkader dort schon sortiert ist. Auf gebuchte Spiele wirkt die Änderung nur, wenn eine Gastseite gar keinen Eintrag in `place` für die Disziplin hat; mit `buildArenaAufstellungBeide` kommt das praktisch nicht vor. Nutzen: Jede künftige Sonde misst von selbst symmetrisch, auch ohne Schalter. Kosten: ein Soll-Neuschreiben mit den 46 Zeilen im PR. Ein Stempel ist nicht nötig, solange keine echte Buchung betroffen ist. Das sollte vor dem Bau einmal am Live-Abbild geprüft werden: Wie viele Gastseiten tragen keine Aufstellung?
4. **Offene Frage für später:** Auch sym ist nur eine Näherung. Im echten Spiel verteilt die KI ihre Spieler über mehrere Disziplinen eines Spieltags, die gesetzten n sind also nicht immer die besten n je Disziplin. Eine Sonde mit den echten Aufstellungen aus dem Live-Abbild wäre der nächste Schritt.

## 6. Nachtrag 07.12.: Engine-Rückfall symmetrisch gebaut (Chris: „ja korrigieren“)

Vorschlag 3 ist umgesetzt (Branch `claude/engine-rueckfall-symmetrisch-07-12`). Ohne Eintrag in `place` stellen jetzt beide Seiten ihre besten n nach `d[disz]` (`gastRueckfallReihe` in `arena-engine/51-01`, fünf Stellen 30-08, 40-21, 51-01, 63-02, 82-02).

- **Stempel nötig:** Am Live-Abbild vom 07.12. tragen in zwei von sechs Spielständen einzelne Teams für eine Disziplin keinen Entwurfseintrag (3 von 640 bzw. 2 von 256 Team-Disziplinen). Der Rückfall kann also gebucht werden. Daher Regel-Stempel `seasonState.gastRueckfall` (`lib/resolve/gast-rueckfall.ts`): neues Spiel ab Saison 1, laufender Spielstand erst ab Saisonwechsel, Rückweg `OLY_GAST_RUECKFALL=alt`. Umschlag und Eingabe-Hash tragen nur „alt“; unter „neu“ bleiben sie Zeichen für Zeichen wie vorher.
- **Fingerabdruck:** GESAMT `f9631712c6ab` → `651201f3ecfb` (93), nur TDM- und Spurt-Zeilen (46 samt Schutzsummen). Neue Schutzsumme `GAST-RUECKFALL-ALT` (16 Zeilen) trifft bitgleich die alten Werte. Dass sich die anderen 18 Disziplinen nicht bewegen, liegt am Standalone-Testkader: Er trägt dort keine Disziplinwerte (d = 0, die Sortierung ist die Identität). Die Wirkung dort prüft `tests/gast-rueckfall-motor.test.ts`.
- **Folge für alle Sonden:** Jede Sonde ohne Aufstellung misst jetzt symmetrisch, auch ohne `--gast-sortiert` (der Schalter ist damit wirkungslos, aber unschädlich). `pruefe-rangtreue-schranke` ist mit dem neuen Motor grün: keine Disziplin unter 0,75, Tennis 0,790, I-Spy 0,805, Basketball 0,766 (nach den Nachbesserungen vom 07.12.); `spurt-hyrox` −0,043 bei relativer Schranke 0,050.
- **Abnahme TDM und Spurt:**

| Größe | TDM alt | TDM neu | Spurt alt | Spurt neu |
|---|---|---|---|---|
| rho je Spiel, `miss-alle-disziplinen.mjs 24 --node` | 0,929 | 0,929 | 0,903 | 0,884 |
| dto. `--gast-sortiert` | 0,929 | 0,929 | 0,883 | 0,883 |
| rho maßgeblich (Spurt: 96, Formkarten echt) | – | – | 0,890 | 0,891 |
| Pp maßgeblich (TDM: Gefecht k = 6; Spurt: 48, echt) | 12,5 / 12,6 | 12,5 / 12,6 | 8,5 / 9,9 | **13,2 / 11,5** |
| Pp `messe-arena-einfluss.mjs --node` (TDM n = 12, Spurt n = 48) | 17,0 / 16,4 | 17,4 / 14,6 | 9,7 / 11,0 | 14,8 / 13,9 |
| Spieldauer k = 6 (60stel) klassisch / Hatz / HYROX | 284 s | 284 s | 208 / 274 / 212 s | 196 / 274 / 210 s |

TDM bleibt bitgleich, weil die Kader-Familie dort schon nach TDM-Eignung sortiert ist. Spurt: rho bleibt 0,89, Pp steigt auf 13,2 / 11,5 (unter dem Optimum 15). Eingetragen in `data/generated/disziplin-abnahme.json`; `HUD_RANGTREUE_JE_SPIEL` bleibt.

### 6a. Unabhängiges Review nach dem Merge mit main (07.12., abends)

Stand: Branch gemergt mit `origin/main` 55e446e7 (Sonden sym als Standard #2018, Blut-Effekte #2025). Fingerabdruck gleich Soll des Branches
(GESAMT `651201f3ecfb`, `GAST-RUECKFALL-ALT 3a999bec9f73`); die 46 geänderten Zeilen sind nur TDM/Spurt, die 16 `…/gast-alt`-Zeilen treffen
bitgleich die Werte von main.

- **Messungen am gemergten Stand (Node-Motor, 24 Spiele × 5 Paarungen, Gast-Modus sym = Standard):** TDM rho 0,929 (main 0,929), Spurt 0,883
  (main 0,883). Mit `--gast-unsortiert`: Branch TDM 0,929 / Spurt 0,884, main TDM 0,929 / Spurt 0,903. **`--gast-unsortiert` misst auf dem
  neuen Motor also nicht mehr die alte Sonde** (der Motor sortiert jetzt selbst); dafür müsste das Skript zusätzlich
  `window.__arena.gastRueckfall("alt")` setzen (offen, Messwerkzeug, keine Wertung).
- **Pp** (`messe-arena-einfluss.mjs --node`, sym): Spurt 48 echt 13,2 / 11,5 (bitgleich zum Abnahmeeintrag von main), TDM n = 12 20,3 / 13,9
  (main n = 12 Stamm 0: 20,3, also unverändert; die 17,4 / 14,6 der Tabelle oben stammen aus der Zeit vor der sym-Sonde); alle unter 25.
- **Rangtreue-Wächter** gegen die sym-Basislinie von main: alle 20 Disziplinen und die Spurt-Mischung ±0,000 (16 im Wächterlauf,
  Fechten/Basketball/Football/Hockey und Mischung einzeln nachgemessen, der Wächterlauf selbst lief in die Zeitgrenze).
- **Rote Tests, die der Branch übersehen hatte (behoben):** `wertung-ein-mass` (Football-Umschlag eines laufenden Spielstands trägt jetzt
  `gastRueckfall: "alt"`), `wertungsmodus-team-solo` (WERTUNGSMODUS-HEUTE nur mit Rückweg `alt` bitgleich), `kontakt-spurt-schritt1`
  (Hänger), `basketball-puste-regel` (Spearman Anteil/Aktionen) und `hockey-torwart-regel` (Eignung/Fangquote neu gegen alt). Die letzten
  drei sind Wirkungstests auf einem Testkader ohne Aufstellung; sie laufen jetzt mit Messhebel `gastRueckfall("alt")`. **Offen:** Unter der
  neuen Vorgabe verfehlen sie ihre Schwellen (Hockey 0,307 gegen 0,335, Basketball −0,135 statt < −0,2, Spurt 0 Hänger in 24 Rennen);
  Neukalibrierung bzw. Prüfung der Aussage unter symmetrischer Aufstellung als eigener Auftrag.
- **Rückweg:** `OLY_GAST_RUECKFALL=alt` wirkt ab dem nächsten gewerteten Spieltag (nicht erst ab Saisonwechsel; nur die neue Regel wartet im
  laufenden Spielstand auf den Saisonwechsel). `aus-sofort`/`alt-sofort` werden jetzt wie `alt` gelesen (vorher als „neu“).
- **Live-Abbild 07.12.:** CF1 (Saison 1, noch kein Spieltag gewertet) bekommt „neu“; der laufende Spielstand in Saison 2 bleibt „alt“.

## Dateien

- `scripts/miss-sonden-gast-symmetrie.mjs` (neu): Vergleich alt / sym / mix.
- `scripts/lib/rangtreue-messung.mjs`: `IST_GAST_SORTIERT`, `gastSortiert`, `familieGastSortiert`, `setzeGastSortiert`, `stelleGastZurueck`.
- `scripts/miss-alle-disziplinen.mjs`, `scripts/messe-arena-einfluss.mjs`: Schalter `--gast-sortiert` (additiv, ohne ihn bitgleich).
