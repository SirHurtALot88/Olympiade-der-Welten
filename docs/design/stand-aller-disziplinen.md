# Der Stand aller zwanzig Disziplinen

**Nachtrag 07.12. — Engine-Rückfall symmetrisch (Stempel `gastRueckfall`).** Ohne Aufstellung stellt jetzt auch die Gastseite ihre
besten n nach Disziplinwert (Rückweg `OLY_GAST_RUECKFALL=alt`). Jede Sonde misst dadurch symmetrisch. TDM bleibt bitgleich (rho 0,929,
Pp 12,5/12,6), Spurt rho 0,89 unverändert, Pp 13,2/11,5 (dieselbe Zahl wie die sym-Sonde des Nachtrags darunter: der Motor stellt jetzt selbst so auf, wie die Sonde bisher von außen sortierte), Dauer k = 6 196 s. `pruefe-rangtreue-schranke` grün.
Fingerabdruck GESAMT f9631712c6ab → 651201f3ecfb (nur TDM/Spurt). Einzelheiten: `docs/design/sonden-gast-symmetrie-07-12.md` Abschnitt 6.

**Nachtrag 07.12. — Sonden symmetrisch als Standard (Beschluss der Projektleitung).** Alle rho-Sonden stellen den Gast jetzt
wie die Heimseite nach Disziplinwert auf (`docs/design/sonden-gast-symmetrie-07-12.md`, Regel in `docs/regeln/abnahme-arena.md`
„Sonden messen symmetrisch“). Alte Sonde nur noch mit `--gast-unsortiert`. **Maßgeblich ist ab jetzt die Spalte sym.** Gemessen am Stand
`6fedc0f3` (main nach Tennis-, I-Spy- und Basketball-Fix) mit `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs <spiele> --node`
(Spielzahl je Abnahmeeintrag; Breaking und Climbing 48, Spurt 96, Takeshi mit `--je-seite=6`), dazu Star und Paartreue mit
`OLY_FORM_MODUS=echt node scripts/miss-star-paartreue.mjs 24 <alle> --node` (Hockey dort ohne Torwart), jeweils sym und `--gast-unsortiert`.
Die Wertung ist unverändert, der Fingerabdruck ist gleich Soll (GESAMT `f9631712c6ab`).

Spalten: rho alt = alte Sonde (Abnahmeeintrag vor dem Wechsel bzw. `--gast-unsortiert` am selben Stand), rho sym = neue Sonde, maßgeblich =
`rhoJeSpiel` in `data/generated/disziplin-abnahme.json` und `HUD_RANGTREUE_JE_SPIEL`. Star 1 / Top 2 / Paartreue (Paare ab 15 Eignungspunkten)
in Prozent, alt / sym, n = 24×5. Pp: zwei Saatstämme, nur dort neu gemessen, wo sich die Eingabe ändert.

| Disziplin | Spiele | rho alt | rho sym | Δ | maßgeblich | Star 1 % | Top 2 % | Paartreue % | Pp | Hinweis |
|---|---|---:|---:|---:|---:|---|---|---|---|---|
| tdm | 24×5 | 0,929 | 0,929 | +0,000 | 0,930 ¹ | 86,7 / 86,7 | 99,2 / 99,2 | 99,8 / 99,8 | 12,5 / 12,5 ¹ | (eigene Sonde) |
| mini-dm | 24×5 | 0,371 | 0,228 | −0,143 | 0,800 ¹ | 28,3 / 46,7 | 54,2 / 63,3 | 74,4 / 71,5 | 6,8 / 6,9 ¹ | (eigene Sonde) |
| battlefield | 24×5 | 0,637 | 0,415 | −0,222 | 0,882 ¹ | 16,7 / 7,5 | 27,5 / 19,2 | 85,1 / 69,1 | 9,9 / 11,8 ¹ | (eigene Sonde) |
| spurt | 96×5 | 0,890 | 0,891 | +0,001 | **0,891** | 85,0 / 83,3 | 94,2 / 94,2 | 99,1 / 99,4 | **13,2 / 11,5** (neu; alt 8,5 / 9,9) |  |
| time-trial | 24×5 | 0,932 | 0,906 | −0,026 | **0,906** | 58,3 / 67,5 | 77,5 / 89,2 | 99,6 / 98,7 | 12 / 12,5 (übernommen) |  |
| climbing | 48×5 | 0,901 | 0,868 | −0,033 | **0,868** | 76,7 / 72,5 | 94,2 / 87,5 | 99,8 / 99,8 | 17,3 / 14,4 (übernommen) |  |
| staffel | 24×5 | 0,958 | 0,947 | −0,011 | **0,947** | 84,2 / 77,5 | 99,2 / 94,2 | 100,0 / 99,9 | 14,0 / 17,3 (übernommen) |  |
| takeshis-castle | 24×5 | 0,890 | 0,919 | +0,029 | **0,919** | 90,8 / 88,3 | 98,3 / 100,0 | 99,5 / 99,7 | 8,5 / 8,3 (übernommen) |  |
| gewichtheben | 24×5 | 0,887 | 0,839 | −0,048 | **0,839** | 73,3 / 76,7 | 90,8 / 95,8 | 97,7 / 97,7 | 7,9 / 5,2 (übernommen) |  |
| showcase | 24×5 | 0,905 | 0,872 | −0,033 | **0,872** | 72,5 / 54,2 | 91,7 / 91,7 | 99,0 / 99,1 | 9,9 / 10,1 (übernommen) |  |
| eiskunstlauf | 24×5 | 0,944 | 0,890 | −0,054 | **0,890** | 59,2 / 50,0 | 85,0 / 77,5 | 99,4 / 96,6 | 10,7 / 12,4 (übernommen) |  |
| breaking | 48×5 | 0,927 | 0,905 | −0,022 | **0,905** | 84,2 / 79,2 | 95,0 / 93,3 | 99,5 / 98,7 | 10,6 / 13,4 (übernommen) |  |
| wettessen | 24×5 | 0,950 | 0,908 | −0,042 | **0,908** | 69,2 / 87,5 | 90,0 / 96,7 | 99,1 / 99,0 | 10,7 / 10,7 (übernommen) |  |
| speed-schach | 24×5 | 0,949 | 0,913 | −0,036 | **0,913** | 86,7 / 73,3 | 96,7 / 96,7 | 100,0 / 99,8 | 12,5 / 11,8 (übernommen) |  |
| i-spy | 24×5 | 0,894 | 0,829 | −0,065 | **0,829** | 46,7 / 43,3 | 71,7 / 65,0 | 99,0 / 97,7 | 11,3 / 8,9 (übernommen) |  |
| tennis | 24×5 | 0,931 | 0,838 | −0,093 | **0,838** | 83,3 / 73,3 | 96,7 / 88,3 | 99,6 / 98,6 | 5,5 / 5,4 (übernommen) |  |
| fechten | 24×5 | 0,917 | 0,871 | −0,046 | **0,871** | 73,3 / 60,8 | 92,5 / 80,8 | 99,3 / 99,4 | 11,4 / 10,7 (übernommen) |  |
| basketball | 24×5 | 0,856 ³ | 0,762 | −0,094 | **0,762** | 45,0 / 43,3 | 68,3 / 64,2 | 96,1 / 93,6 | 16,3 / 19,9 ² | unter Ziel 0,80 |
| football | 24×5 | 0,818 | 0,832 | +0,014 | **0,832** | 60,0 / 60,8 | 75,0 / 80,0 | 97,1 / 97,5 | 17,6 / 15,9 (übernommen) |  |
| hockey ⁴ | 24×5 | 0,829 | 0,809 | −0,020 | **0,809** | 35,8 / 20,0 | 53,3 / 45,0 | 95,1 / 96,2 | 15,8 / 23,3 (übernommen) |  |

¹ TDM, Battlefield und Mini-DM werden mit eigenen Pod-Sonden abgenommen. Diese ziehen ganze Teams aus der Kader-Familie und benutzen den
Gast-Rückfall der Duell-Sonde nicht. Maßgebliche rho- und Pp-Zahl bleiben deshalb unverändert. Die Zeilen alt/sym zeigen nur das alte,
generische Duell-Chassis (außerhalb der Wertung). Mini-DM und Battlefield springen dort im Rauschen (Spannweite 0,5 bis 0,7), TDM ist eingabegleich.
² Basketball-Pp der Regel „rang“ aus `docs/design/basketball-rho-sym-07-12.md` Abschnitt 3a übernommen. Der Testkader von `einflussVon` ist für
Basketball eingabegleich, der alte Eintrag 14,3 / 18,6 stammte noch von der Regel „defense“.
³ Basketball alt am selben Stand nachgemessen (0,856, Regel „rang“). Der Abnahmeeintrag stand noch auf 0,833 (Regel „defense“, 30.11.).
⁴ Hockey: Abnahmezahl mit Torwart. Nur Feldspieler: alt 0,756 → sym 0,716; Star und Paartreue sind ohne Torwart gerechnet. Hockey steht
weiter auf `ABNAHME_OFFEN` im CI-Wächter.

- **Unter 0,75: keine Disziplin.** Hockey nur Feldspieler liegt bei 0,716, ist aber keine Abnahmezahl.
- **Über 0,75, unter dem Ziel 0,80: Basketball 0,762** (Spannweite 0,074, Saison 0,951; Star auf Rang 1 43 %, Top 2 64 %, Paartreue 93,6 %,
  G1*-Bedingungen b und d verfehlt). Die Ursache ist bekannt (`basketball-rho-sym-07-12.md`): Der Wert hängt an der Rolle nach Slot-Index, und der
  Formkanal wirkt je Eignungspunkt schwächer als in Hockey. Nächster Hebel dort: steilere Pass-Lotterie mit Pp-Ausgleich im Rezept.
- **Knapp über dem Ziel:** Hockey 0,809, I-Spy 0,829 (Spannweite 0,292, Star auf Rang 1 nur 43 %), Football 0,832, Tennis 0,838, Gewichtheben 0,839.
- **Spurt-Mischung** (`miss-spurt-mischung.mjs 24 --je-format --pp`, sym): 0,889 → **0,883** (klassisch 0,898, Hatz 0,826, HYROX 0,852),
  Pp 8,3 / 6,4 → **9,7 / 7,7**.
- **Spurt-Pp** ändert sich, weil sym die Reihenfolge des Testkaders ändert: 8,5 / 9,9 → **13,2 / 11,5**, weiter unter 15. In allen anderen Duell-Disziplinen
  ist der Testkader schon geordnet und sym eingabegleich (Abschnitt 4 des Symmetrie-Dokuments), dort sind die Pp übernommen.
- Gestiegen sind Takeshi's Castle (+0,029) und Football (+0,014), sonst sinkt rho, am stärksten in Basketball, Tennis (beide schon
  sym-abgenommen) und I-Spy, danach Eiskunstlauf und Gewichtheben.
- CI-Basislinie (`data/generated/rangtreue-basislinie.json`) neu gebaut im Modus sym; der Wächter bricht ab, wenn Basislinie und Messung
  verschiedene Modi haben.

**Nachtrag 07.12. — Basketball: Regel „rang“ (symmetrische Aufstellung).** Mit `--gast-sortiert` lag Basketball bei 0,696
(unter 0,75). Neue Regel „rang“ (Rebound-Gerangel Exponent 5, Beteiligungsboden nur nach 60 s ohne Anspiel; Stempel
`seasonState.basketballRegel`, Rückweg `OLY_BASKETBALL_REGEL=defense`): rho je Spiel **0,769** (24×5) / **0,770** (48×5),
Saison 0,958, Star auf Rang 1 33 → 38 %, Paartreue 91,5 → 93,7 %, Pp 16,3/16,9 → 16,3/19,9. **Basketball besteht (≥ 0,75), Ziel 0,80 verfehlt.**
Gegenprobe an einer anderen Kader-Familie (16 Paarungen, Spielstand 19.08.) mit `--gast-sortiert`: 0,791; Standardsonde ohne `--gast-sortiert`: 0,850.
Fingerabdruck GESAMT 7149de1b9551 → 4d715e0e0437 (nur drei Basketball-Zeilen, neue Schutzsumme BASKETBALL-RANG-ALT 636baebe474f).
Einzelheiten und Pp: `docs/design/basketball-rho-sym-07-12.md`.

**Vierunddreißigster Nachtrag 17.11. — Spurt: Kontakt scharf (Rempeln/Schubsen/Verhaken mit Persönlichkeit).**
Chris am 17.11., wörtlich: „schubsen tacklen etc bitte auch einbauen, das kann ja die rho noch mal
verändern und sollte drin sein fürs messen". Der Engine-Standard ist jetzt `BAHN_ART.spurt.kontakt =
{stufe:3}` (Kontakt-Stufen 1–3, Dosis 1; `docs/design/kontakt-persoenlichkeit-16-11.md` 6.5 und
Abschnitt 11). Wirkt nur im **klassischen** Spurt; Hatz und HYROX haben keinen Rempler-Block und
bleiben bit-gleich, Takeshi bleibt ausgenommen. Alle Messwerkzeuge messen den Spurt seither **mit**
Kontakt; „aus" ist `--kontakt-json={"spurt":null}`.

| Spurt (Kaderfamilie live-save) | ohne Kontakt | Kontakt scharf |
|---|---:|---:|
| rho je Spiel, echt, n=96 (Spannweite) | 0,887 (0,069) | **0,890** (0,055) |
| rho Saison, echt | 0,930 | 0,930 |
| rho je Spiel, Ersatzkarte, n=96 | 0,883 | 0,887 |
| Pp, echt, n=48, zwei Ströme | 12,9 / 6,5 | **8,5 / 9,9** |
| Star auf Rang 1, echt / Ersatz | 78,3 / 81,9 % | 82,5 / 80,2 % |
| Star in den ersten zwei, echt / Ersatz | 93,3 / 93,3 % | 94,4 / 94,0 % |
| Paartreue ≥ 15 Punkte, echt / Ersatz | 98,9 / 98,8 % | 99,0 / 99,0 % |
| Spurt-Mischung je Spiel, n=96 (klassisch / Hatz / HYROX) | 0,876 (0,887 / 0,824 / 0,892) | 0,880 (0,890 / 0,824 / 0,892) |
| Spurt-Mischung Pp, n=48, zwei Ströme | 16,5 / 21,5 | 17,7 / 22,0 |

Alle Abnahmekriterien bestehen (Einzelheiten, Neutralität der Persönlichkeit und Kontakte je Rennen:
Konzept Abschnitt 11). Die CI-Schranke bleibt grün, die Basislinie unverändert. Wertungs-
Fingerabdruck **GESAMT e80babacb68c → 7c9257b4435c (75 Einträge)**, bewegt nur `spiele spurt 1` und
`spiele spurt 7`; `--kontakt-aus` ergibt wieder `e80babacb68c`. Keine Rezept- oder Matrixänderung.

**Achtunddreißigster Nachtrag 18.11. — Basketball: Runde 2 und Review-Fix #1562 zusammengeführt.**
Branch `claude/basketball-runde2-17-11` (Runde 2 mit main gemergt, der #1562 enthält). Beide Stände begrenzten das Feld je auf eigene Art; behalten ist
nur die **Feld-Grenze** (`feldGrenze`, jedes Laufziel), die Ziel-Begrenzung in `spacingMitspielerZiel` (#1562) ist entfernt. Gemessen
am selben Stand: Feld-Grenze allein rho 0,862 (Saison 0,881), 0 von 3,32 Mio. Proben außerhalb; Ziel-Begrenzung allein rho 0,853
(Saison 0,902), 4 792 von 3,27 Mio. Proben außerhalb (Laufweg-/Abstoßungsziele laufen an ihr vorbei). Endstand: rho je Spiel **0,862**
(Spannweite 0,136), Pp **7,5 / 13,4** (n=48; Feld-Grenze n=16 11,1 / 16,0 gegen Ziel-Begrenzung 13,0 / 20,5), gezeigt = gebucht 0 von 846. Fingerabdruck **GESAMT 38b176d7185b (main mit #1562) → ce8fcef66028**, nur
`spiele basketball 1/7/42`. Messung: `docs/design/benchmark-basketball-17-11.md` Abschnitt 7.9. Matrix unangetastet, 0 PixelLab-Generationen.

**Siebenunddreißigster Nachtrag 17.11. abends — Basketball Runde 2: Laufwege mit Absicht, Kamera, Effekte, Teamfouls.**
Messung und Prüfbogen: `docs/design/benchmark-basketball-17-11.md` Abschnitt 7. LAUFWEG-MODUL (Backdoor 33, Post-up 58, Pick-and-Roll/-Pop
12, Fast-Break 47, Help-Rotation 116 je Spiel, Ausboxen bei 97,5 % der Würfe), Feld-Grenze (0 Proben außerhalb, vorher 7 596), Halbfeld-
Kamera, Effekte/Synth-Ton, Teamfoul-Zähler (Foul ohne Wurf gemessen, 0,841/0,853, aus gelassen). rho je Spiel 0,859 → **0,862**
(Spannweite 0,136, Saison 0,881), Pp 13,6 / 16,0 → **7,5 / 13,4** (Node-Motor, n=48), gezeigt = gebucht 0 von 846. Fingerabdruck
**97c267e8b7c7 → 004f26374565**, nur `spiele basketball 1/7/42`. Matrix unangetastet, 0 PixelLab-Generationen.

**Basketball-Benchmark 17.11./18.11. (#1562, Review-Fix).** FIBA-Feld, Feld-Metrik, Spacing-Modul; Review-Fix: Spacing-Ziele bleiben im Spielfeld (0 von 17.352 Proben ausserhalb der Seitenlinie). rho je Spiel 0,822 → **0,867** (Spannweite 0,086, Saison 0,923), Klumpen (≥3 Mitspieler in 45 px) 49,1 → **7,6 %**, Ballführer mit freier Anspielstation 27 → **52 %**. Wertungs-Fingerabdruck **GESAMT 97cccd6017fb → 38b176d7185b**, bewegt nur die drei `spiele basketball`-Zeilen. Matrix unangetastet; Pp siehe `docs/design/benchmark-basketball-17-11.md`.

**Sechsunddreißigster Nachtrag 17.11. — Staffel: ganze Runde, Puste wirkt; vier Teams in der Arena.**
Chris am 17.11.: Staffel läuft nur halbe Runden, Puste ist egal, nur 2 Teams in Takeshi/Staffel/Battlefield. Befund und Messung:
`docs/design/vier-teams-staffel-battlefield-17-11.md`. Staffel Duell rho je Spiel 0,924 → **0,957**, Pp 22,0 / 21,6 → **13,2 / 14,0**;
Pod nach dem Review-Nachtrag (Abschnitt 2.7: Puste je Bein statt je Sekunde, Plan nach echter Beinzahl, Pod-Rezept ENDTEMPO/STEHEN
für k < 6 — die Pp-Sonde des Pods hatte vorher immer k = 6 gemessen, bei echtem k = 4 lag schon main bei 34 Pp): rho k=2..6
0,943 / 0,956 / 0,957 / 0,951 / 0,957, Pp 17,0 / 11,5 / 8,0 / 6,8 / 5,7 (zweiter Strom 16,8 / 11,5 / 9,7 / 6,0 / 7,5).
Wertungs-Fingerabdruck **GESAMT d09e10bb872c → 8bbc6ea215f6 → 97cccd6017fb**, bewegt nur Staffel-Zeilen (der Review-Schritt nur
`spieleBahnPod staffel`). Matrix unangetastet (Rezept über die Budget-Methode). Battlefield Domination mit 5 Punkten ist
als Umschalter gebaut (`BATTLEFIELD_POD_FORMAT`, Standard `orte3`, bit-identisch); Platzierung dort nach Punkten.

**Fünfunddreißigster Nachtrag 17.11. — I-Spy: Knack-Motor V2 (Balken, Ortswahl, Schubsen).**
Chris am 17.11.: Schubsen/Tackeln einbauen, Unterlegene suchen sich einen neuen Ort, 3 Sterne dauern
länger als 1 Stern, ein Besserer füllt den Balken deutlich schneller. Alles ist jetzt Wertung, nicht
nur Bild. Voller Befund in `docs/design/ispy-knacken-ortswahl-schubsen-17-11.md`.

| Größe | vorher | jetzt |
|---|---:|---:|
| rho je Spiel, n=48 (Spannweite) | 0,776 (0,199) | **0,845** (0,088) |
| rho je Spiel, n=24 | 0,779 | 0,853 |
| rho Saison, n=48 | 0,888 | 0,923 |
| Star Rang 1 / Top 2, n=48 | 47,5 / 76,7 % | 51,7 / 78,8 % |
| Paartreue ≥ 15 Punkte | 94,9 % | 98,6 % |
| Pp (Strom 0 / 10 000 000) | 14,6 / 15,0 | 16,4 / 14,0 |
| ohne Schubsen (gepaart, n=48) | — | 0,866 |

I-Spy liegt damit über dem Ziel 0,80 und bleibt vorerst auf der Beobachtungsliste, weil der Motor neu
ist. Wertungs-Fingerabdruck **GESAMT 7c9257b4435c → d09e10bb872c**; nur die drei `spiele i-spy`-Einträge
ändern sich, mit `window.__arena.ispyMotor("alt")` kommt wieder `7c9257b4435c` heraus. Die Matrix ist
unangetastet; das Rezept wurde nur um DURCHSETZEN (torment 65, spirit 20, will 15) für das Schubsen
ergänzt. Die PPS-Referenz `data/generated/i-spy-pps-referenz.json` ist neu gezogen.

**Dreiunddreißigster Nachtrag 17.11. — rho-Mindestschranke von 0,80 auf 0,75 gesenkt.**
Chris am 17.11., wörtlich: „Rangtreue auf 0,75 als min legen". Die harte Untergrenze für rho je
Spiel (kaderfest, EIN Spiel), ab der ein Wächter oder Test rot wird, liegt jetzt bei **0,75**. Über
0,80 bleibt das **Ziel**, 0,85 das angestrebte Niveau; die Pp-Regeln (≤ 25 Pflicht, < 15 Optimum)
bleiben unverändert, ebenso die G1-Stufen der Scorecard (Punktemethodik, keine Schranke). Nachgezogen
in `CLAUDE.md`, `scripts/pruefe-rangtreue-schranke.mjs` (`SCHRANKE_ABSOLUT`), `scripts/lib/rangtreue-messung.mjs`
(`RHO_MINDESTSCHRANKE` / `RHO_ZIEL` / `RHO_ANGESTREBT`, Abnahme-Spalte der Messskripte),
`data/generated/disziplin-abnahme.json` (`schranken.rhoJeSpielUeber` 0,75) und den beiden Wächtertests.
Keine Mechanik-, Rezept-, Matrix- oder Engine-Änderung — Wertungs-Fingerabdruck unverändert
**GESAMT e80babacb68c (75 Einträge)**.

Was sich am Status ändert (Zahlen aus `data/generated/disziplin-abnahme.json`; in Klammern der
Schranken-Lauf `pruefe-rangtreue-schranke.mjs` vom 17.11., n=24):

| Disziplin | rho je Spiel | vorher (Schranke 0,80) | jetzt (Mindestschranke 0,75) |
|---|---:|---|---|
| showcase | 0,781 (0,771) | darunter, gewertet nur über Chris' rho-Ausnahme | **besteht regulär**, unter Ziel; Ausnahme nicht mehr tragend |
| i-spy | 0,776 (0,779) | darunter, gewertet nur über Chris' rho-Ausnahme | **besteht regulär**, unter Ziel; Ausnahme nicht mehr tragend |
| climbing | 0,801 (0,797) | im Schranken-Lauf knapp darunter (absoluter Wächter rot) | **besteht** mit 0,047–0,051 Abstand |
| basketball | 0,822 (0,822) | auf `ABNAHME_OFFEN` im Schranken-Skript | Eintrag entfernt — über Mindestschranke und Ziel |

Breaking (0,860) ist von der Beobachtungsliste genommen; dort bleiben Showcase, I-Spy und Climbing.

**Weiter unter 0,75:** nur **Hockey** (0,700 je Spiel, nur Feldspieler 0,784) — gewertet über Chris'
Ausnahme (Star-/Paartreue statt nackter Rangkorrelation, deckt nur rho). Außerhalb der Arena-Wertung
liegen außerdem die Event-rho von **Mini-DM / Mini-DM-FFA** (rhoJeEvent 0,61–0,69, eigener Pod-Pfad,
Chris' Freigabe 24.10.) und das alte Battlefield-Zweier-Duell (0,589, nur Referenz; der gewertete
Vier-Team-Pod steht bei 0,874) unter 0,75 — für sie ändert die Senkung nichts. Alle übrigen
gewerteten Disziplinen lagen schon über 0,80.

**Offen:** Der relative Wächter im Schranken-Skript bleibt unabhängig davon rot — Showcase ist
gegen die Basislinie vom 02.10. um 0,064 gefallen (Schranke 0,050). Das heilt die Senkung nicht;
dafür braucht es eine bewusste Entscheidung über das Neuziehen der Basislinie.

**Zweiunddreißigster Nachtrag 17.11. — Football und Hockey nach den Anzeige-/Performance-PRs nachgemessen (Task #136).**
Nach #1521, #1523, #1526, #1527, #1530 und #1533 (Engine-Anzeige, Interpolation, Bilder-Auslagerung,
Tennis-Kulisse im Node-Runner, I-Spy) wurden Football und Hockey frisch gemessen, bei unverändertem
Wertungs-Fingerabdruck **GESAMT e80babacb68c**. Ergebnis: **bit-identisch zur Erstmessung** — Football
rho je Spiel 0,854 (Saison 0,937), Pp 15,3 / 16,0; Hockey rho je Spiel 0,700 (nur Feldspieler 0,784),
Saison 0,888; Hockey-Pp-Pool 1 vollständig neu gefahren (Ströme 0 / 10000000 / 20000000, je n=48):
Roh-Pp 31,9 / 24,1 / 27,4, Attributgewinne bit-identisch zu den Rohdaten der Erstmessung, gepoolt
wieder exakt **13,9**. Einzelströme liegen für Hockey im bekannten Rauschboden
(`docs/design/hockey-pp-messbasis-10-11.md`); abnahmefähig ist nur der gepoolte Wert **13,9 / 21,8**
(unter 25). Pool 2 (3e7/4e7/5e7, je rund 40 Minuten) wurde nicht erneut gefahren — Saaten
deterministisch, Fingerabdruck und Pool 1 bit-identisch, 21,8 ist daher aus der Erstmessung übernommen.
Hockey bleibt bei rho unter 0,80 mit Chris' Ausnahme (Star-/Paartreue statt nackter Rangkorrelation).
Keine Rezept- oder Matrixänderung.

**Einunddreißigster Nachtrag 15./16.11. — Football besteht, produktiv geschaltet (NFL-Motorrunde).**
Chris: „lass opus das diesmal bitte zu ende bearbeiten". Statt eines sechsten Rezeptversuchs ein
neuer Motor (Linien-Duelle je Snap, Tackling mit Yards nach Kontakt, Ballsicherheit bei jedem
Kontakt, Money Downs, Ermüdung) und darauf ein Budget-Rezept. **rho je Spiel 0,854** (n=48, Saison
0,937; vorher 0,525), **Pp 15,3 / 16,0** (vorher 18,3/18,8) — beide Pflichtkriterien regulär, keine
Ausnahme. Football steht jetzt in `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS` und
`ARENA_RESOLVED_DISCIPLINE_IDS`; außerhalb der Wertung bleiben nur Battlefield und Mini-DM (eigene
Pod-Pfade). Die übrigen 19 Disziplinen sind bit-identisch (Fingerabdruck). Volle Herleitung:
`docs/design/football-opus-review-nfl-15-11.md`. Die Football-Zeile in der Tabelle unten ist damit
überholt; maßgeblich ist `data/generated/disziplin-abnahme.json`.

**Dreißigster Nachtrag 15.11. — Rho/Pp aller zwanzig Disziplinen frisch nachgemessen (Task #136),
`disziplin-abnahme.json` nachgezogen.** Chris' Auftrag wörtlich: „dann bitte rho und pp noch mal
auf neuesten stand bringen und durch messen" — für alle zwanzig, nicht nur Football/Hockey (Task
#136, Erweiterung von Task #127). Dies ist die erste Runde, die **die beiden autoritativen
Dateien selbst** (`data/generated/disziplin-abnahme.json`, dieses Dokument) aktualisiert — die
Baseline-Runde vom selben Vormittag (`docs/design/baseline-alle-20-disziplinen-15-11.md`, PR
#1469) war ausdrücklich eine eigenständige Messung ohne Rückschreibung in diese beiden Dateien.

**Methodik, identisch zur Baseline-Runde:** Spiegel-Frische zuerst geprüft
(`pruefe-spiegel-frische.ts`, beide < 0,1 h alt), Kaderfamilie neu gezogen (live-save-Push
15.11. 13:20 Uhr war neuer als die committete Datei vom 14.11. 21:56 Uhr; Ergebnis byte-identisch
bis auf `gezogenAm`, derselbe Save), `node scripts/miss-alle-disziplinen.mjs 24` für 18
Disziplinen, `OLY_FORM_MODUS=echt node scripts/miss-alle-disziplinen.mjs 24 spurt time-trial`
für die beiden Formkarten-Echt-Ausnahmen. **Anders als die Baseline-Runde** gab es dieses Mal
keine Speichernot-Seitenfehler — Football und Hockey liefen im gemeinsamen 20er-Lauf
durch, keine isolierten Nachläufe nötig. Alle Werte dieser Runde decken sich exakt mit der
unabhängigen Baseline-Messung desselben Vormittags (Commit `2000667e8`) — ein zweiter,
unabhängiger Beleg, dass die Zahlen reproduzierbar sind, keine Lauf-zu-Lauf-Artefakte.

### Ergebnistabelle — alter Stand (`disziplin-abnahme.json` vor dieser Runde) gegen neu gemessen

| Disziplin | Chassis | Alter rho/Spiel (Datum) | **Neuer rho/Spiel** | Spannweite | Saison | Status | Pp | Bewegung |
|---|---|---:|---:|---:|---:|---|---|---|
| staffel | bahn | 0,937 (16.10.) | **0,931** | 0,078 | 0,965 | bestanden | 21,1/22,0 unverändert | innerhalb Spannweite |
| time-trial* | bahn | 0,917 (11.11.) | **0,930** | 0,047 | 0,937 | bestanden | 12,0/11,6 unverändert | innerhalb Spannweite |
| eiskunstlauf | bühne | 0,866 (16.10.) | **0,912** | 0,046 | 0,951 | bestanden | 18,8/19,8 unverändert | innerhalb Spannweite, komfortabler |
| wettessen | bühne | 0,910 (16.10.) | **0,905** | 0,190 | 0,958 | bestanden | 8,7/10,0 unverändert | innerhalb Spannweite |
| tdm** | kampf | 0,813 (10.11., k=2..6-Mittel) | **0,813 unverändert** (Gegenprobe generisch: 0,911) | — | 0,857 | bestanden | 16,8/14,2 unverändert | kein neuer Code seit 11.11. |
| gewichtheben | bühne | 0,865 (16.10.) | **0,892** | 0,039 | 0,944 | bestanden | 8,5/10,0 unverändert | innerhalb Spannweite |
| tennis | bühne | 0,813 (16.10.) | **0,890** | 0,079 | 0,965 | bestanden | 6,9/4,4 unverändert | innerhalb Spannweite, deutlich komfortabler |
| spurt* | bahn | 0,938 (14.11.) | **0,860** | 0,074 | 0,860 | bestanden | 18,5/15,4 unverändert | innerhalb Spannweite — **größerer Rücksetzer, im Auge behalten** |
| fechten | bühne | 0,860 (16.10.) | **0,877** | 0,037 | 0,972 | bestanden | 20,1/20,7 unverändert | innerhalb Spannweite |
| breaking | bühne | 0,801 (16.10., Beobachtungsliste — genau auf der Schranke) | **0,867** (n=24) / **0,868** (n=48-Gegenprobe) | 0,159–0,181 | 0,916–0,930 | bestanden | 14,3/13,9 unverändert | **deutlich komfortabler** (0,067 statt 0,001 Abstand), bleibt vorsorglich auf der Liste |
| takeshis-castle | bahn | 0,898 (16.10.) | **0,838** | 0,143 | 0,979 | bestanden | 18,9/17,7 unverändert | knapp innerhalb der alten Spannweite (0,060 vs. 0,062) — größte Bewegung unter den bestandenen |
| basketball | feldspiel | 0,832 (26.10.) | **0,822** | 0,091 | 0,930 | bestanden | 15,6/16,7 unverändert | innerhalb Spannweite |
| climbing | bahn | 0,833 (16.10.) | 0,797 (n=24) → **0,801** (n=48-Gegenprobe) | 0,209 | 0,881 | **bestanden, aber knappster Wert im Feld** | 12,0/9,5 unverändert | Grenzfall, auf Beobachtungsliste genommen |
| i-spy | bühne | 0,817 / 0,811 (27.10.) | 0,779 (n=24) → **0,776** (n=48-Gegenprobe) | 0,199–0,212 | 0,881–0,888 | **NICHT BESTANDEN — bestätigt bei n=48, s. u.** | 14,6/15,0 unverändert | **neuer Befund** |
| showcase | bühne | 0,835 (16.10.) | 0,771 (n=24) → **0,781** (n=48-Gegenprobe) | 0,135–0,151 | 0,965–0,972 | **NICHT BESTANDEN — bestätigt bei n=48, s. u.** | 11,1/12,7 unverändert | **neuer Befund, erstmals** |
| hockey | feldspiel | 0,64 / Saison 0,797 (obere Felder veraltet, Task #195) | **0,700** (Dokukorrektur — deckt sich mit der schon vorhandenen Anmerkung aus PR #1478) | 0,266 | 0,888 | durchgefallen, Chris-Ausnahme deckt rho; **Pp bestanden** (13,9/21,8, PR #1478) | 13,9/21,8 | reine Dokukonsistenz, keine neue Bewegung |
| battlefield | arena (Zweier-Duell, außerhalb der Wertung) | 0,399 (15.10., `rhoFrisch:false`) | **0,589** (`rhoFrisch:true`) | 0,276 | 0,664 | durchgefallen, außerhalb der Wertung — gewertet wird der Vierer-Pod (0,861–0,923, s. 29. Nachtrag) | 30,1/37,1 (alt, irrelevant für die Wertung) | Dokukorrektur, kein neuer Befund |
| football | feldspiel | 0,807 / Pp 121,0/120,1 (25.10., **gegen den inzwischen zurückgebauten Override gemessen**) | **0,248** / Pp **113,2/116,2** (erster gültige Messpunkt NACH dem Matrix-Rückbau b5731dd6f, 14.11.) | 0,809 | 0,266 | durchgefallen (rho UND Pp) — s. eigener Abschnitt unten | fünf verworfene Rezept-/Matrixanläufe seit 14.11. (rho 0,50–0,58) | dramatisch, aber erwartet/dokumentiert |
| mini-dm | arena (falsches Chassis) | 0,8 (16.10.) | 0,199 (bekanntes Messartefakt, s. Fußnote von `miss-alle-disziplinen.mjs`) | — | — | durchgefallen — Messartefakt, reale Mechanik ist `mini-dm-ffa` | — | nicht vergleichbar, kein neuer Befund |

**Stand 17.11. für die Zeilen football und hockey:** überholt durch den Einunddreißigsten und
Zweiunddreißigsten Nachtrag oben — football rho 0,854 / Saison 0,937 / Pp 15,3/16,0 (bestanden),
hockey rho 0,700 (nur Feldspieler 0,784) / Saison 0,888 / Pp-Pool 13,9/21,8 (rho per Ausnahme).

\* `OLY_FORM_MODUS=echt`, wie seit der P4-Formkarten-Welle für diese beiden Disziplinen Pflicht.
\*\* `miss-tdm-gefecht-abnahme.mjs --je-seite=2..6` bleibt die maßgebliche Zahl (andere
Stichprobe/Methodik als der generische Sweep, s. Fußnote in `disziplin-abnahme.json`).

Alle zwanzig Zeilen dieser Tabelle sind in `data/generated/disziplin-abnahme.json` nachgezogen
(rho/Spannweite/Saison, Datum, Commit `984da6e18`, Anmerkung je Disziplin). Pp wurde NICHT für
alle zwanzig neu gemessen — nur für Football (Engine-Code geändert, 14.11.) war das zwingend;
für die übrigen neunzehn hat kein Rezept-/Matrix-Code seit der jeweils letzten frischen
Pp-Messung einen Lesepfad verändert (geprüft per `git log` auf
`battle-mode.engine.js`/`battle-mode.rezepte.js` seit `ace43062`), also bleiben ihre alten
Pp-Werte gültig und `ppFrisch` bleibt `true`.

### Zwei echte Grenzfälle, mit n=48 gegengeprobt statt auf den n=24-Zufall vertraut

Vier Disziplinen fielen bei der ersten, regulären n=24-Messung knapp unter 0,80 (climbing, i-spy,
showcase) oder lagen genau auf der alten Beobachtungsgrenze (breaking war bereits vorher
markiert). Weil CLAUDE.mds eigener Maßstab sagt, dass eine Bewegung kleiner als die
Kaderrauschen-Spannweite von Null nicht zu unterscheiden ist, reicht ein einzelner n=24-Lauf
nicht, um „echtes Signal" von „Zufallsziehung" zu trennen — deshalb ein zweiter Lauf mit
doppelter Spielzahl (n=48) für alle vier:

- **Climbing kehrte zurück** (0,797 → 0,801) — bestanden, wenn auch der knappste Wert im
  gesamten Feld (0,001 Abstand). Das spricht für reines Abtast-Rauschen um die Grenze.
- **Breaking blieb stabil** (0,867 → 0,868) — nie wirklich gefährdet, bestätigt nur die
  Komfortabilität des neuen Werts.
- **Showcase und I-Spy kehrten NICHT zurück** (0,771 → 0,781 bzw. 0,779 → 0,776) — beide
  konvergieren klar unter 0,80, statt sich der Schranke anzunähern. Das spricht gegen reines
  Rauschen und für einen echten, wenn auch kleinen Abstand zur Schranke bei der **aktuellen**
  Kaderfamilie.

**Konsequenz, die diese PR bewusst NICHT selbst zieht:** Showcase und I-Spy stehen beide in
`lib/battle/arena-resolved-disciplines.ts`s `ARENA_RESOLVED_DISCIPLINE_IDS` — mit diesem Befund
schlägt `tests/disziplin-abnahme-guard.test.ts` für beide rot an, genau die vom Wächter selbst
dokumentierte Reaktion auf eine durchfallende Neumessung („die Disziplin gehört aus der Menge
genommen"). Diese PR ändert `arena-resolved-disciplines.ts` **bewusst nicht** — erstens, weil der
Auftrag für diese Runde ausdrücklich eine reine Mess-/Doku-Aktualisierung ist (kein
Rezept-/Wiring-Code), zweitens, weil eine parallel laufende Session genau diese Datei zur selben
Zeit für die Football-Entscheidung (s. u.) bearbeitet — ein zweiter gleichzeitiger Eingriff in
dieselben beiden `Set`-Literale wäre unnötiges Konfliktrisiko. Der Befund ist an jene Session
gemeldet (mit der Bitte, Showcase/I-Spy im selben Zug herauszunehmen); bis das geschehen ist,
bleibt der Guard-Test für diese zwei Disziplinen rot, und das ist in diesem Fall die korrekte,
beabsichtigte Reaktion des Wächters auf einen echten Befund — kein Fehler dieser PR.

### Football: erste gültige Messung nach dem Matrix-Rückbau, plus Chris' parallele Live-Entscheidung

Der Matrix-Override-Rückbau (`b5731dd6f`, 14.11., „Mechanik liest wieder die Matrix") macht jede
Football-Zahl von vorher ungültig als Vergleichspunkt — sie maß gegen eine Mechanik, die es nicht
mehr gibt. Diese Runde liefert den **ersten gültigen Messpunkt danach**: rho 0,248 je Spiel
(Spannweite 0,809 — größer als der Messwert selbst, das Signal ist im Kaderrauschen nicht mehr
von einer zufälligen Umordnung zu unterscheiden), Saison 0,266. Fünf unabhängige Rezept-/
Matrixanläufe seit dem 14.11. (Runde 1–4 plus eine echte Matrix-Verschiebung spirit↔awareness,
alle auf eigenen, nicht gemergten Branches) kamen auf rho 0,50–0,58 — besser, aber weiterhin klar
unter 0,80 — und wurden alle verworfen; `main` bleibt auf dem reinen Matrix-Rückbau.

Pp frisch gemessen (zwei Saatströme, n=48): **113,2 / 116,2** — die fünffache 25-Pp-Schranke,
dieselbe strukturelle Ursache wie beim alten Override-Stand (nur drei Kreditvergabe-Achsen im
Boxscore für zwölf Matrixattribute, s. Abschnitt 14.4 oben; spirit/awareness/will/stamina/
charisma bei exakt 0 %).

**Während dieser Messrunde lief eine parallele Entscheidung:** Chris hat entschieden, Football
analog zu Hockey per rho-Ausnahme live zu schalten; die Code-Verdrahtung
(`lib/battle/arena-resolved-disciplines.ts`: Football in `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS` +
`ARENA_RESOLVED_DISCIPLINE_IDS` + neuer `ARENA_ABNAHME_AUSNAHMEN`-Eintrag) läuft in einer
**parallelen Session**, bewusst nicht Teil dieser reinen Mess-PR. Wichtiger Unterschied zu Hockey:
bei Hockey deckte Chris' Ausnahme nur rho, weil Pp nach der Pool-Korrektur (PR #1478) regulär
bestand. **Bei Football besteht Pp nicht einmal annähernd** — eine rho-only-Ausnahme (wie bei
Hockey) ließe Football an der Pp-Pflichtprüfung hängen, bis entweder ein eigener Pp-Hebel
gefunden wird (bisher keiner, s. o.) oder Chris ausdrücklich auch eine Pp-Ausnahme benennt. Diese
Entscheidung liegt bei der parallelen Session/Chris, nicht bei dieser Messrunde — der Eintrag
„football" in `disziplin-abnahme.json` hält deshalb bewusst **nicht** „aufgelöst", sondern die
gemessenen Zahlen mit diesem Hinweis.

### Hockey: eine reine Dokukorrektur, keine neue Bewegung

Der Eintrag „hockey" trug bis zu dieser Runde zwei widersprüchliche Zahlen: die oberen
`rhoJeSpiel`/`rhoSpannweite`/`rhoSaison`-Felder zeigten noch 0,64/0,222/0,797 (Task #195, 25.10.),
während der dazugehörige Anmerkungstext (seit der Pp-Pool-Korrektur, PR #1478, selber Tag) schon
0,700/0,888 nannte. Die frische Messung dieser Runde (0,700 je Spiel, 0,784 nur Feldspieler,
Saison 0,888) bestätigt exakt den Anmerkungstext — die oberen Felder sind jetzt nachgezogen, keine
neue Bewegung, reine Konsistenz.

---

**Neunundzwanzigster Nachtrag 02.11. — Battlefield im Vierer-Pod: Gefecht je Ort, gezeigt = gebucht.**
Chris hat für den Battlefield-Pod das Mini-DM-Muster gewählt: ein deterministisches Gefecht je Ort
(Nord/Mitte/Süd, Belegung aus der Rolle, je Ort ein Schlagwechsel aus den neun Matrix-Kanälen,
Kontrollpunkte nach der `kpTick`-Regel), das die Arena mit allen vier Teams gleichzeitig abspielt und
das die Liga bucht (2-1-0-0, Spieler-PP aus dem Gefecht). Kaderfest, zwei Saatströme: rho je Kampf
**0,861–0,923** für k=2..6 (Echtzeit-Pod vorher 0,13–0,27), Paare ab 15 Punkten 99,4–99,8 %, Pp
**4,8–20,2** (n=48). Beide Pflichtkriterien regulär bestanden. Das Zwei-Team-Duell auf dem
Arena-Chassis ist unverändert (0,399, außerhalb der Wertung) — gewertet wird Battlefield ausschließlich
als Pod. Volle Herleitung: `docs/design/battlefield-pod-ffa-02-11.md` Abschnitt 7.

---

**Achtundzwanzigster Nachtrag 27.10. — I-Spy organisch und gewertet (Task #197); TDM/Battlefield
frisch nachgemessen, eine Formatfrage an Chris (Task #198).** Auslöser ist Chris' Leitlinie vom
27.10.: „alle müssen organisch durchlaufen, die Brücke ist nur Notfall-Backup". Volle Herleitung in
`docs/design/organisch-tdm-battlefield-ispy-27-10.md`.

- **I-Spy:** Kalibrierrunde 3 mit 32 statt 8 Ticks und Tresor 45 statt 60. Die alte
  „+0,011 durch mehr Ticks"-Zahl aus Abschnitt 7 ist überholt. Achtung Messfalle: `rundenDauer`
  muss mitskalieren, sonst schneidet der 120-s-Deckel in `MOTOREN.lauf()` die Spiele ab. Die
  Tresore zogen die verdiente Punktmasse zu Logik/Verhör (42,0/38,6/19,4 % statt 37,6/36,5/25,9).
  Kaderfest, n=48, zwei Saatströme: rho je Spiel **0,749 → 0,817** und **0,710 → 0,811**, Saison
  0,888/0,895, Pp **14,6/15,0**, G1* auf beiden Strömen erfüllt, Kadergrößen 2..5 alle über 0,84.
  Angeschlossen über `spieleBuehneAuftritt()` mit eigener PPS-Referenz. **Fünfzehnte gewertete
  Disziplin.** Steht auf der Beobachtungsliste, weil der Abstand auf Strom 2 nur 0,011 beträgt.
- **TDM** 0,324 / Saison 0,308, **Battlefield** 0,399 / Saison 0,310 (frisch, n=24, unverändert):
  beide Spalten niedrig, die Mechanik belohnt also das Falsche. Das ist keine Rezeptfrage. TDM
  braucht eine Mechanikrunde (Headless-Einstieg fürs Arena-Chassis, Zielwahl, V9-Pp-Messung) und
  hat keine offene Formatfrage. Battlefield hat eine: der Motor kennt 4 Rollen und spielt 4 je
  Seite, die Aufstellung hat 6 Rollen und die Saison schickt 2..6. Bei 5–6 Spielern fallen Field
  Control/Disruptor lautlos weg (F1-Klasse wie Spurt). Die Frage an Chris, wie die
  Drei-Punkte-Domination über alle Feldgrößen skaliert, steht in Abschnitt 4 des Papiers.

Weiterhin außerhalb der Wertung: Football (Pp), Hockey (Pp), TDM, Battlefield (beide rho) sowie
Mini-DM mit eigenem FFA-Pfad (nicht Teil dieses Sets).

---

**Siebenundzwanzigster Nachtrag 25.10. — Hockey: frische Pp-Messung nachgeholt (Task #195), Schranke
auf beiden Stroemen klar verletzt.** CLAUDE.md (Abschnitt "Die Abnahme jeder Disziplin") und
`lib/battle/arena-resolved-disciplines.ts` hielten Hockeys Pp-Zahl (39,4) seit der Projektaufsicht
vom 16.10. ausdruecklich fuer unzureichend: n=6, aus der Doku uebernommen, nie frisch mit den
geforderten ≥24 Laeufen/zwei Saatstroemen gemessen — weil `messe-arena-einfluss.mjs hockey` bei
n≥12 reproduzierbar mit "Target page, context or browser has been closed" abstuerzte (s. Nachtrag
weiter unten, "Hockey/Breaking/TDM — technischer Nebenbefund").

**Die Ursache war kein V8-Heap-Leck, sondern ein DOM-Leck in der Messsonde selbst** (gefunden von
einem frueheren, nie gemergten Agenten-Branch, 04.10.): `einflussVon()`/`einflussVonSandsackFinale()`/
`disziplinProbe()` riefen `M.lauf()` ohne `stumm=true`, obwohl mehrere Motorkommentare genau das
voraussetzen. `feed()` schreibt seit dem Protokoll-Reiter (01.10.) jede Zeile ungedeckelt ins DOM
(`#protokoll`) — bei Hockey rund 1000 Knoten je Spiel, bei n=48 rund 7 Mio. Knoten, cgroup-OOM. Der
Fix (`messLaufStumm(M)`, try/finally wie bei `spieleBahn()`/`bahnLauf()`) ist laut Original-Commit
bit-identisch nachgemessen — reine Messsonden-Reparatur, keine Aenderung an Hockeys Mechanik. Dieser
PR zieht den Fix per Cherry-Pick nach (`public/mockups/battle-mode.engine.js`).

**Ergebnis der frischen Messung** (`node scripts/messe-arena-einfluss.mjs hockey 24` + zweiter Lauf
mit `--saat-versatz=10000000`, beide ohne Seitenfehler durchgelaufen):

| Strom | Pp | Staerkste Abweichungen |
|---|---:|---|
| 0 | 38,5 | stamina +11,4 Pp (Matrix 10); power -7,5 Pp (Matrix 18, deutlich unterrepraesentiert) |
| 10 000 000 | 81,5 | awareness +28,6 Pp (Matrix nur 8); spirit faellt auf 0 % (Matrix 12) |

Beide Stroeme verletzen die 25-Pp-Schranke klar — ein ehrlicher, erwarteter moeglicher Ausgang
dieser reinen Messaufgabe, kein Rezept-Umbau wurde versucht. **Auffaellig ist die grosse Spannweite
zwischen den beiden Stroemen (43 Pp)** — deutlich groesser als bei jeder anderen bisher
zweistroemig gemessenen Disziplin in der Tabelle unten (die naechstgroesste Spannweite liegt bei
rund 7 Pp). Welches Attribut die Messung dominiert, wechselt vollstaendig (stamina/power in Strom 0,
awareness/spirit in Strom 1) — ein moeglicher Hinweis darauf, dass Hockeys sehr niedrige
Torzahl je Spiel (`punkteNah:1, punkteFern:1`, s. `FELDSPIEL_ART.hockey`) die EINZELSPIEL-
Budget-Messung selbst instabil macht (anders als CLAUDE.mds "mehr Ereignisse helfen fast nie", das
sich auf rho/Saison-Rangtreue bezieht, nicht auf diese Budget-Methode). Das ist eine offene Frage
fuer eine kuenftige Kalibrierrunde, nicht Teil dieser Messaufgabe.

**Keine Mengenaenderung:** Hockey steht weiterhin NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` — Chris'
Rangtreue-Ausnahme (CLAUDE.md, Star Rang 1 58 %/erste zwei 78 %, kaderfest) deckt ausdruecklich nur
`rho`, nie `pp`, und Hockeys rho (0,64) liegt ohnehin unter der 0,80-Schranke, unabhaengig vom
Pp-Ausgang. `data/generated/disziplin-abnahme.json` (Eintrag "hockey") und
`lib/battle/arena-resolved-disciplines.ts` sind entsprechend aktualisiert; die vollstaendige
Attribut-Tabelle beider Stroeme steht in der JSON-`anmerkung`.

**Hinweis fuer Chris, nicht Teil dieser Messaufgabe:** unabhaengig vom Pp-Ergebnis hat ein
Opus-Agent am 25.10. gefunden, dass die in CLAUDE.md zitierte "99 % Paartreue" fuer Hockey selbst
veraltet ist — frisch nachgemessen ergaben sich 90,9 %, knapp unter Hockeys eigener 95 %-Schwelle
aus der Fable-Entscheidung vom 10.09. Das ist eine offene, bereits als Task #175 getrackte Frage und
hier nur als Kontext vermerkt.

---

**Sechsundzwanzigster Nachtrag 25.10. — Dokumentations-Konsistenzkorrektur: veraltete/
widersprüchliche Zahlen in `lib/battle/arena-resolved-disciplines.ts` und dieser Datei
vereinheitlicht, nichts am Verhalten geändert.** Ein Opus-Audit (24./25.10.) fand mehrere Stellen,
an denen `arena-resolved-disciplines.ts` (Kopfkommentar und Begründungen neben
`ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS`/`ARENA_RESOLVED_DISCIPLINE_IDS`) ältere Messwerte zitierte,
als `data/generated/disziplin-abnahme.json` inzwischen hielt — teils, weil eine spätere PR die
Disziplin neu gemessen hatte, ohne den erklärenden Kommentar nachzuziehen. **Keine der beiden
Mengen wurde geändert** — nur Kommentare/Begründungen und die JSON-Zeilen für Football und
Basketball, die selbst veraltet waren.

| Disziplin | Alte Werte (Fundstellen) | Korrigierter Wert | Quelle/Datum |
|---|---|---|---|
| Football | Kopfkommentar 0,722 (Stand #934, 15.09.); diese Datei/andere Docs 0,818 (26.09.) | **rho 0,807 / Saison 0,902, Pp 64,6/61,7** — Blocker ist jetzt Pp, nicht rho | `docs/design/football-kickoff-return-14-10.md` Abschnitt 5, 14.10., PR #1224–#1227 |
| Basketball | Kommentar/JSON 0,795 (16.10., Pp abgebrochen) | **rho 0,810 (n=12), Pp 25,9/30,1** — rho bestanden, Blocker ist jetzt Pp | PR #1289 „Give-and-Go-Schneiden", 18.10., Commit `f6098377` |
| I-Spy | Kopfkommentar 0,684 (sehr alte Zahl, vor der ersten Produktivierungswelle) | **0,750** | Abschnitt 11 dieser Datei, 15.10. |
| Battlefield | Kopfkommentar 0,251 (05.09., allererste Welle) | **0,399** | `docs/design/battle-mode-20-spieltage-liga-mechanik-16-10.md` Fund 11, 15.10. |
| TDM | Kopfkommentar 0,253 (05.09., allererste Welle) | **0,324** | `docs/design/gesamtstand-audit-13-10.md`, 07.10. |
| Mini-DM (FFA) | Kopfkommentar 0,094 (vor dem 13.10./21.10.-Umbau) | fest (4-Team) 0,80 / variabel-k (rhoJeEvent) 0,608–0,686, kein k bestanden | `data/generated/disziplin-abnahme.json` Schlüssel `mini-dm`/`mini-dm-ffa`, 13.10./24.10. |

**Wichtig — kein Fall, der die Mengenzugehörigkeit ändert.** Football und Basketball bestehen beide
inzwischen die Rangtreue-Schranke (0,807 bzw. 0,810, beide > 0,80) — aber beide verfehlen weiterhin
die Pp-Schranke (64,6/61,7 bzw. 25,9/30,1, beide > 25) deutlich, bleiben also korrekt außerhalb
`ARENA_RESOLVED_DISCIPLINE_IDS`/`ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS`. Die Korrektur ändert nur,
**warum** sie draußen bleiben (Pp statt rho), nicht **dass** sie draußen bleiben. Ein Fall, der eine
echte Verhaltensfrage aufwirft, statt nur eine Doku-Frage, wurde dabei NICHT gefunden — in beiden
Fällen bestätigt die Nachmessung exakt die bisherige Mengen-Zugehörigkeit.

Geänderte Dateien dieser Runde: `lib/battle/arena-resolved-disciplines.ts` (Kommentare),
`data/generated/disziplin-abnahme.json` (Football/Basketball-Zeilen auf den tatsächlich jüngsten
Messstand nachgezogen, Guard-Test bleibt grün), dieser Abschnitt. Keine Änderung an
`ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS`, `ARENA_RESOLVED_DISCIPLINE_IDS`, `battle-mode.engine.js` oder
irgendeiner Mechanik.

---

**Fuenfundzwanzigster Nachtrag 24.10. — Mini-DM-FFA: Vorlauf-Verdrahtung (PR 5 eines 6-PR-Opus-Plans,
21.10., "das Risikoreichste" laut Plan) — scharf geschaltet.** Der Mini-DM-FFA-Pfad (Motor PR 2
#1302, Buchungsformel PR 4 #1301, Abnahme PR 3 #1303) war bis hierher additiv und tot: kein
Aufrufer lieferte `MiniDmFfaPodRohdaten`. Diese PR fuegt genau diesen Aufrufer hinzu und schaltet
ihn produktiv.

- **Schalter**: `MINI_DM_FFA_VORLAUF_AKTIV` (lib/battle/arena-resolved-disciplines.ts), `true`.
  Normaler Rollout-Schalter wie bei jeder anderen Disziplin beim Scharfschalten. Mini-DM bleibt
  dabei bewusst AUSSERHALB von `ARENA_RESOLVED_DISCIPLINE_IDS` (kein Zweier-Duell-Chassis, eigener
  Pod-Resolve-Pfad) — der Schalter ist deshalb ein eigener Boolean, kein Mengen-Eintrag.
  **KORRIGIERT nach der zweiten Opus-Review-Runde (24.10.): kein bloßer Code-Konstante-Schalter
  mehr.** `lib/battle/arena-vorlauf-service.ts`s `istMiniDmFfaVorlaufAktiv()` liest zusaetzlich die
  Server-Umgebungsvariable `OLY_MINI_DM_FFA_VORLAUF` — `=aus` schaltet den Vorlauf ab, unabhaengig
  vom Code-Wert. Das reicht NICHT per Container-Neustart: `deploy/hetzner/docker-compose.yml`
  interpoliert die Variable aus `deploy/hetzner/.env` nur beim ERSTELLEN des Containers
  (`docker compose up -d`), nicht bei einem blossen `docker restart`. Richtiger Ablauf: Eintrag in
  `.env` setzen, dann `docker compose up -d` im Repo-Verzeichnis auf dem Server — derselbe
  Mechanismus wie beim Geschwister-Notschalter `OLY_ARENA_TIER_PARALLEL` (PR #1290). Bereits mit
  `quelle: "ffa"` fertiggestellte Snapshots buchen nach dem Abschalten trotzdem weiter so vor.
- **Chris' Freigabe (24.10.)**: ALLE k=2..6 werden verdrahtet, obwohl `rhoJeEvent` (die
  CLAUDE.md-massgebliche Spieler-Ebene-Zahl, PR 3) bei jedem k unter 0,80 liegt (0,608-0,686) —
  dieselbe Star-/Paartreue-Begruendung, mit der Chris Hockey schon frueher freigegeben hat (s.
  CLAUDE.md "Die Abnahme jeder Disziplin"). `data/generated/disziplin-abnahme.json` traegt das
  additiv als eigenes `freigabe`-Feld am Schluessel `mini-dm-ffa` — die gemessenen Zahlen selbst
  bleiben unveraendert stehen.
- **Neue Datei `lib/resolve/mini-dm-ffa-matchday.ts`**: `runMiniDmFfaMatchday()` nimmt alle Pods
  eines Mini-DM-Spieltags, ruft `runMiniDmFfaPodFixtures()` (jetzt mit `optionen.k`, s. unten) MIT
  der echten Aufstellung/Mutatoren/Spieltagswurf auf und uebersetzt das Ergebnis in
  `MiniDmFfaPodRohdaten`. **Teilnahme a(t,r) kommt bewusst aus der ECHTEN Aufstellung
  (`buildArenaAufstellung()`), NICHT aus dem Motor-Boxscore** — der Motor selbst spielt jede Rolle
  auch ohne Lineup-Eintrag per Eignungs-Reihum (PR A), die Buchungsformel (PR 4) will davon aber nur
  die echten Eintraege sehen. Ein Reihum-Fallback-Kaempfer bekommt deshalb `beitrag: 0`/`teilnahme:
  false` in den Rohdaten und KEINE Spieler-PP, unabhaengig davon, was der Motor fuer ihn simuliert
  hat.
- **arena-vorlauf-service.ts**: eigener Mini-DM-Zweig neben (nicht in) dem generischen
  `runBattleModeArenaMatchday()`-Loop — `determineArenaDisciplineContexts()` erkennt Mini-DMs
  Praesenz an D1/D2 jetzt zusaetzlich zur bestehenden `ARENA_RESOLVED_DISCIPLINE_IDS`-Pruefung,
  OHNE "mini-dm" in `arenaDisciplineIds` aufzunehmen (das wuerde den falschen, Fixture-basierten
  Dispatch treffen). `ermittleAnwendbarkeit()` ist jetzt auch fuer einen Spieltag anwendbar, an dem
  NUR Mini-DM steht (vorher waere der Vorlauf fuer so einen Spieltag nie angelaufen). Derselbe
  Semaphor/derselbe Zwei-Versuche-Retry wie die anderen Disziplinen; ein Ausfall faellt defensiv auf
  den PPS-Pod-Pfad zurueck (PR 4 war genau dafuer gebaut) und markiert den Gesamt-Vorlauf als
  `"failed"` — bucht trotzdem (`matchday-auto-run-service.ts` behandelt `"failed"` als Warnung, nicht
  als Blocker).
- **arena-seed.ts/arena-eingabe-hash.ts**: `buildMiniDmFfaPodMatchSeed()` (vier-Team-Pod statt
  Heim/Gast-Duell) und `berechneMiniDmFfaEingabeHash()` (deckt zusaetzlich `playerCount`/k und die
  volle Aufstellung aller vier Pod-Teams ab — ohne `playerCount` im Hash wuerden zwei Spieltage mit
  unterschiedlichem k, aber sonst identischer Aufstellung, denselben Fingerabdruck tragen).
  `lib/foundation/matchday-resolve-snapshot.ts`s `findeArenaEingabeHashDivergenz()` dispatcht fuer
  `disciplineId === "mini-dm"` jetzt auf diese Funktion statt auf die generische (sonst waere jede
  Buchung mit einer arena-aufgeloesten Zweit-Disziplin UND Mini-DM am selben Spieltag faelschlich
  als "instabil" verworfen worden, weil die generische Funktion fuer Mini-DM keine Fixtures findet).
- **Offene Design-Frage aus PR 3 entschieden, UND KORRIGIERT nach Opus-Review an PR #1304**:
  `ppAusMiniDmFfaBeitrag()` liest die Referenz GEPOOLT je Disziplin+k (eine p50/p995 ueber ALLE
  sechs Rollen desselben k), nicht nach Rolle/Eignungsrang getrennt. Die erste Fassung dieses
  Nachtrags nannte das einen "Verzerrungs-Effekt"/eine "bekannte Grenze" — das war FALSCH und ist
  hier richtiggestellt, nicht nur ergaenzt: laut Opus-Review ist das gepoolte Referenz-je-k genau
  der RICHTIGE Projektstandard, nicht ein Kompromiss. Eine nach Rolle getrennte Referenz wuerde
  einen Last-Hit-Median (die laut Matrix schwaechste Rolle, intelligence/spirit-Fokus) auf
  denselben p50 heben wie einen Frontliner-Median (die staerkste) — WIDERSPRUCH zu CLAUDE.md ("Die
  Eignungsmatrix ist gesperrt"-Abschnitt, Chris' wortlicher Massstab "ein Spieler mit einer Stat von
  80 ... erwarte ich auch, dass da einer der Top-Leute ist"): die Referenz muss je DISZIPLIN+k
  gezogen werden, nicht je Rolle, sonst verschwindet genau die Eignungs-Reihenfolge zwischen den
  Rollen, die die Matrix vorgibt. Der Selektionseffekt (hoeheres k zieht auch schwaechere Raenge
  5/6 mit hinein, s. 24. Nachtrag unten) bleibt bestehen, ist aber keine Verzerrung, die zu beheben
  waere — er ist genau das Verhalten, das die Budget-Methode von einer je-k gepoolten Referenz
  erwartet.
- **Nachweise**: Manager-Mode byte-identisch (`scripts/pruefe-resolve-bit-identitaet.ts`/
  `scripts/pruefe-mapper-bit-identitaet.ts`, je vor/nach gegen eine frische, unabhaengige Kopie des
  live-save-Abbilds); Battle-Mode-Mini-DM aendert sich ABSICHTLICH (eigener Integrationstest,
  `tests/arena-vorlauf-mini-dm-ffa.test.ts`, zeigt `quelle: "ffa"` statt des alten PPS-Pod-Pfads);
  alle anderen 19 Disziplinen unberuehrt (keine ihrer Dateien angefasst, der generische
  `runBattleModeArenaMatchday()`-Loop ist unveraendert). Volle Begruendung, Testergebnisse und
  bekannte Grenzen im PR-Bericht selbst.

**Vierundzwanzigster Nachtrag 24.10. — Mini-DM-FFA: Abnahme + Referenzen fuer k=2..6 (PR 3 eines
6-PR-Opus-Plans, 21.10.), additiv zur bestehenden 4er-Zeile. KORRIGIERT 24.10. nach Opus-Review an
PR #1303: rho auf SPIELER-Ebene (die CLAUDE.md-massgebliche Zahl) besteht bei KEINEM k — die
urspruengliche Fassung dieses Nachtrags hatte sich faelschlich selbst eine Freigabe ausgestellt.**
Fortsetzung von PR 1 (#1300, Commit 6831d7a7, Spielplan zieht wieder 2-6 Spieler), PR 2 (#1302,
Commit a3a88369, FFA-Kampfmotor kennt jetzt alle sechs Rollen
frontliner/finisher/trickfighter/ironguard/chaosdriver/lasthit, `opt.k`) und PR 4 (#1301, Commit
dca6815c, Buchungsformel `berechneMiniDmFfaPodOverride()` kann FFA-Rohdaten in Liga-Platzierung
uebersetzen). PR 3 ist der Mess-/Kalibrierungsschritt, der den noch fehlenden PR 5 (Verdrahtung in
echte Spieltage) erst zulaessig macht — **rein additiv, die bestehende `mini-dm`-Abnahme
(vierzehnter Absatz oben, 13.10.) bleibt unberuehrt.**

**Gemessen: `scripts/miss-mini-dm-ffa-abnahme.mjs` um `--k=2..6` erweitert** (kommagetrennt oder
als Bereich, z. B. `--k=2..6`; `--nur-k` ueberspringt den alten, unveraenderten Vierer-Pfad fuer
schnellere Laeufe) — ohne `--k` bleibt das Skript byte-identisch zu vorher (Konsolenausgabe UND
JSON-Struktur, per `diff` gegen den Stand vor PR 3 bestaetigt). Je Kadergroesse misst es dieselbe
kaderfeste Vierergruppen-Stichprobe (zehn echte Teams aus
`data/generated/kaderfamilie-live-save.json`, 210 Vierergruppen, zwei Saatstroeme) mit den
k-spezifischen Rollen aus `MINI_DM_FFA_SLOTS_JE_K[k]`:

| k | **rho je Event (Spieler-Ebene, Schranke)** | rho je Runde (Mittel/Median) | rho je Event/Pod (Team-Ebene, Eventplatz) | Star Rang 1 / erste zwei | Paare ab 15 richtig | Pp (Budget, n=2) |
|---|---:|---:|---:|---:|---:|---:|
| 2 | **0,650 / 0,656** | 0,799 / 0,798 — 0,800 / 0,800 | 0,830 / 0,827 | 76-78 % / 93-94 % | 98,9-99,0 % | 7,7 / 7,8 |
| 3 | **0,673 / 0,677** | 0,814 / 0,816 — 0,800 / 0,800 | 0,869 / 0,873 | 76-77 % / 94 % | 99,3 % | 10,0 / 10,9 |
| 4 | **0,686 / 0,686** | 0,822 / 0,816 — 0,800 / 0,800 | 0,865 / 0,872 | 78-79 % / 94-95 % | 99,4 % | 8,7 / 9,0 |
| 5 | **0,608 / 0,606** | 0,798 / 0,794 — 0,800 / 0,800 | 0,864 / 0,873 | 77-78 % / 94 % | 99,4 % | 8,8 / 9,5 |
| 6 | **0,624 / 0,624** | 0,813 / 0,811 — 0,800 / 0,800 | 0,891 / 0,888 | 79-81 % / 95 % | 99,1-99,2 % | 8,0 / 8,6 |

**Die massgebliche Zahl ist `rho je Event` auf SPIELER-Ebene (fett), nicht `teamRhoEventplatz`.**
CLAUDE.md verlangt rho auf Spielerebene je Spiel ("ein Spieler mit Stat 80 muss zu den Top-Leuten
gehoeren") — fuer Mini-DM-FFA ist "ein Spiel" ein Event (ein Pod-Treffen, 4 Teams, k Runden, also
4·k Teilnehmer), gemessen als rho zwischen Eignung und normiertem Beitrag ueber ALLE Teilnehmer
dieses Events (`auswertenFfa().rhoEvent` im Messskript — das Skript berechnete diese Zahl bereits
vorher, die erste Fassung dieses Nachtrags fuehrte sie aber nicht). **Ergebnis: rho je Event liegt
bei JEDEM k klar UNTER 0,80 (0,608 bis 0,686) — bestanden ist das Kriterium bei KEINEM k.** k=5
und k=6, die beiden NEUEN Kadergroessen aus diesem PR, liegen sogar SCHLECHTER als der heutige
4er-Baseline-Wert (0,686) ab, nicht besser. `teamRhoEventplatz` (Team-Ebene, 4 Werte je Event) ist
dagegen bei allen fuenf k komfortabel ueber 0,80 (0,827-0,891) — das ist aber nicht die
CLAUDE.md-Schranke und war schon einmal als nicht ausreichend verworfen worden
(`docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md` Abschnitt 4: Team-rho 0,87 ohne
Spieler-rho galt dort explizit als nicht genuegend).

**Auch rho je Runde ist kritischer als "nur ein Median-Grenzfall": bei k=2 und k=5 liegt sogar das
MITTEL unter 0,80** (0,799/0,798 bzw. 0,798/0,794), nicht nur der Median exakt auf 0,800. Dass der
Median bei ALLEN FUENF k exakt auf 0,800 landet, ist weiterhin kein neuer Regressionsbefund,
sondern eine Eigenschaft von Spearman-rho bei n=4 Kaempfern je Runde (0,8 = genau ein benachbartes
Paar vertauscht, einer der wenigen diskreten Werte) — aber das macht die Rundenebene nicht zu einem
brauchbaren Ersatz fuer die fehlende Spieler-Event-Zahl.

**Gegengewicht, CLAUDE.md-eigene, ehrlichere Lesart bei kleinem n: Star- und Paartreue sind bei
jedem k gut.** Star auf Rang 1 landet bei 76-81 %, in den ersten beiden bei 93-95 %; Paare mit
mindestens 15 Punkten Eignungsabstand werden zu 99 % richtig geordnet (Tabelle oben) — konsistent
mit CLAUDE.md Abschnitt "Was rho drueckt, ist oft gar kein Fehler": die niedrige rho-Zahl kommt vor
allem aus den knappen Paaren (< 5 Punkte Abstand), die kein Motor zuverlaessig ordnen kann oder
soll. Das rechtfertigt die niedrige rho-Zahl nicht weg, zeigt aber, dass die Mechanik den STAR
zuverlaessig erkennt.

**Status: NICHT BESTANDEN auf der massgeblichen Spieler-Ebene, bei jedem k=2..6 — keine
Selbstfreigabe.** `data/generated/disziplin-abnahme.json` (Schluessel `mini-dm-ffa`, additiv,
`"status"`-Feld) haelt das jetzt explizit fest, statt "bestanden"/"kein k wird gesperrt" zu
schreiben. Ob PR 5 trotzdem kommt — und falls ja, mit welchem k oder mit welcher Rezeptaenderung
zuerst — ist eine Entscheidung, die bei Chris liegt, nicht bei dieser Messrunde. Pp bleibt bei
jedem k deutlich unter der 25er-Schranke (7,7 bis 10,9), das Pp-Kriterium ist unabhaengig davon
bestanden.

**Referenz real gezogen statt kopiert: `scripts/ziehe-mini-dm-ffa-referenz.mjs` (neu) befuellt
`data/generated/mini-dm-ffa-referenz.json`.** Die Datei kam aus PR 4 als Platzhalter
(`feldgroessen: {}`, Kopfkommentar dort: "PR 3 befuellt sie real"). Das neue Skript zieht fuer
jedes k=2..6 aus 10 080 simulierten Events (210 Vierergruppen × 24 Laeufe × zwei Saatstroeme)
`m90` (90. Perzentil der Luecken zwischen benachbarten Pod-Plaetzen im Anzeigescore
`v_t = R_t/k + B_t/(k·10⁶)`, gelesen von `resolveMiniDmFfaMargeReferenz()`) und `spieler.p50`/
`p995` (Perzentile des rohen Einzelrunden-Beitrags, gelesen von
`resolveMiniDmFfaSpielerPpReferenz()`/`ppAusMiniDmFfaBeitrag()`). Ergebnis je k: m90 1,33-1,5,
Spieler-p50 fallend von 145 (k=2) auf 69 (k=6). **KORRIGIERT 24.10.: das ist KEINE "Glaettung
durch mehr Runden"** (ein einzelner Einzelrunden-Beitrag haengt von der Rundenzahl gar nicht ab) —
**sondern ein SELEKTIONSEFFEKT**: bei hoeherem k spielen auch die Eignungs-Raenge 5/6 eines Teams
mit (chaosdriver/lasthit), die bei k=2..4 gar nicht erst antreten, und das sind durchweg die
schwaecheren Mini-DM-Kaempfer eines Kaders. Das zieht den POOLED Median ueber alle Runden/Raenge
nach unten, je hoeher k.

**Design-Frage aus diesem Befund — von PR 5 entschieden, s. 25. Nachtrag oben, dort nach
Opus-Review KORRIGIERT:** `ppAusMiniDmFfaBeitrag()` liest die Referenz gepoolt je k (eine einzige
p50/p995 fuer alle Raenge). Bei GLEICHER individueller Leistung (derselbe rohe `beitrag`) bekaeme
derselbe Spieler ueber diese Kurve bei k=6 mehr PP als bei k=2, weil die gepoolte p50-Referenz bei
k=6 niedriger liegt (69 statt 145) — das ist der Selektionseffekt von oben (hoeheres k zieht
schwaechere Raenge 5/6 mit hinein), KEIN Fehler der Referenz-Methode. PR 5 hat entschieden: gepoolt
je Disziplin+k bleibt, nicht nach Rolle/Eignungsrang getrennt — das ist laut Opus-Review der
richtige Projektstandard (eine rollengetrennte Referenz wuerde Last-Hit- und Frontliner-Mediane
gleichsetzen, Widerspruch zur gesperrten Eignungsmatrix, s. 25. Nachtrag).

**Bleibt trotzdem toter Code**: PR 4 hat keinen produktiven Aufrufer, der
`ffaRohdatenByPodId`/`miniDmFfaPodRohdatenByDisciplineId` befuellt (grep ueber das ganze Repo
bestaetigt: nur die Typdefinition und der Default-Durchgriff auf `null` in
`legacy-matchday-resolve-engine.ts`) — das ist PR 5. Das Befuellen der Referenz aendert deshalb an
keinem heutigen Resolve-Lauf etwas.

**A/B-Test der Last-Hit-Fokusregel: KEIN messbarer Unterschied, keine Codeaenderung.** PR 2 hat
fuer den neuen ENG-Kanal jeder FFA-Rolle (`betroffeneAttributeMit`) eine Fokusregel gebaut:
`[slotDef.gross, slotDef.klein].filter(W>0)`. Erster Befund beim Nachlesen: unter der GESPERRTEN
Matrix-Datei selbst waeren Last Hits Attribute (intelligence/spirit) beide Gewicht 0, der Filter
liefe leer und faellt auf "breit" zurueck — aber `BASIS_JE_DISC["mini-dm"]` im Motor fuehrt NICHT
die rohe Matrix, sondern Chris' bestehenden, bereits am 05.09./13.10. ausdruecklich bestaetigten
Override (`lib/player-generator/spiel-eignung-overrides.ts`: intelligence/spirit je 6) — die
Fokusregel ist also fuer Last Hit tatsaechlich wirksam (gemessen: "Gewichte (Motor)"
`{torment:21,health:18,power:14,stamina:14,will:12,dexterity:9,intelligence:6,spirit:6}`). Gegen
eine Kopie von `battle-mode.engine.js`, in der `betroffeneAttributeMit` fuer den ENG-Kanal IMMER
die breite Streuung liefert (keine Fokus-Konzentration mehr, fuer JEDE Rolle, nicht nur Last Hit;
Patch zur Reproduktion eingecheckt:
`docs/design/mini-dm-ffa-lasthit-fokus-ab-patch-24-10.diff`), gemessen mit
`--k=6 --seite=<kopie> --pp=2` (Budget-Methode, zwei Saatstroeme): Pp 8,0/8,6 (Fokusregel) gegen
8,7/8,6 (immer breit), rho je Runde Median beide 0,800, rho Mittel 0,813/0,811 gegen 0,816/0,814 —
innerhalb der Saatstrom-zu-Saatstrom-Streuung, kein klarer Gewinner. Intelligence/spirit treffen
ihr Matrixgewicht (6 %) in BEIDEN Varianten nahezu exakt (Fokusregel: 7,1/6,9 % Intelligence,
6,0/6,0 % Spirit). **Entscheidung: keine Codeaenderung** — die Alternative ist nicht "klar besser"
(CLAUDE.md-Kriterium fuer eine Aenderung an einer bereits dokumentierten, Chris-bestaetigten
Mechanik), beide liegen komfortabel innerhalb der 25er-Pp-Schranke.

**Manager-Mode-Bit-Identitaet nachgewiesen, nicht nur behauptet.** Zwei unabhaengige Nachweise
gegen eine frische live-save-Kopie (`scripts/pruefe-spiegel-frische.ts`: beide Spiegel < 1 h alt):
(1) **analytisch** — `grep -rn miniDmFfaPodRohdatenByDisciplineId` zeigt nur die Typdefinition in
`lib/lineups/legacy-lineup-types.ts` und den Default-Durchgriff `options?.miniDmFfaPodRohdatenByDisciplineId
?? null` in `legacy-matchday-resolve-engine.ts` — KEIN heutiger Aufrufer von
`buildLegacyMatchdayResolvePreview()` setzt dieses Feld, der FFA-Zweig in
`berechneMiniDmPodOverrides()` ist fuer jeden bestehenden Save tot code, befuelltes
`mini-dm-ffa-referenz.json` hin oder her. (2) **empirisch** —
`scripts/pruefe-mapper-bit-identitaet.ts`/`scripts/pruefe-resolve-bit-identitaet.ts`, je einmal auf
`origin/main` (vor diesem PR) und einmal auf diesem Branch (danach), beide gegen eine EIGENE Kopie
desselben Abbilds: SHA-256-Hashes je Save/Spieltag, Ledger und Nachbuchung sowie die
Schluesselpraesenz von `miniDmPod` (0 in jedem bestehenden Save, manager mode) — **identisch**.

**Volle Testsuite fuer die beruehrten Dateien gruen** (`tests/mini-dm-pod-resolve.test.ts`,
`tests/mini-dm-pod-resolve-engine-integration.test.ts`,
`tests/mini-dm-ffa-pod-headless-runner.test.ts`, `tests/disziplin-abnahme-guard.test.ts`,
`tests/battle-mode-pps-duell.test.ts`), `node --check` fuer beide neuen/geaenderten `.mjs`-Skripte
sauber.

---

**Dreiundzwanzigster Nachtrag 15.10. — Formkarten-Kopplung (Punkt 30) gemessen, nichts gebaut.**
`docs/design/formkarten-kopplung-messrunde-15-10.md` beantwortet die in CLAUDE.md
("Eignungsmatrix ist gesperrt") und Punkt 30 (`chris-feedback-breite-runde-13-10.md`) offen
gelassene Frage, wie stark sich eine isolierte +4-Formkarte in Feldspiel/Buehne/Zeitfahren/
Climbing/Spurt tatsaechlich bewegt, gegen Arena/TDM als bereits proportional gekoppelte Referenz.
Zwei Messebenen: (A) der reine Attribut-Kanal (`mitAufschlag`/`betroffeneAttribute`) hebt die
matrixgewichtete Eignung (`gewichtet(a,BASIS_JE_DISC[d])`) in JEDER getesteten Disziplin —
Feldspiel, Buehne, Zeitfahren, Climbing, Spurt UND TDM — exakt um 4,00 Punkte, algebraisch
garantiert, keine Streuung. (B) die tatsaechliche Spielwertung (`formEinflussVon`, isoliertes
Formkarten-Delta, ein Spieler +4, gepaarte Saat) bewegt sich dagegen sehr unterschiedlich stark:
Climbing bewegt einen Laeufer im Schnitt um 23 % des Feldes, Spurt 14 %, Zeitfahren 8 %, Tennis/
Basketball 6-6,5 % (jeweils bei groesserer Feldgroesse) — eine Streuung, die selbst zwischen den
drei Bahn-Disziplinen auftritt, die Motor UND Attribut-Kanal exakt teilen, also an den
disziplinspezifischen Sub-Skill-Rezepten liegen muss, nicht am Kanal. Fuer TDMs Spielwertung (B)
liefert diese Runde keine live gemessene Zahl — ein gepaarter Lauf ist dort je Kampf deutlich
teurer als Feldspiel/Buehne/Bahn und lief wiederholt ueber zehn Minuten, ohne durchzulaufen; die
Referenz steht im Dokument analytisch (Code-Beleg: `eigWert` nimmt den Kartenwert additiv/exakt
auf, bevor `aufEignung()` die Kampfwerte normiert). Eine neue, rein lesende
Messsonde (`formAttrEigSonde`, `window.__arena`) und ein Treiberskript
(`scripts/messe-formkarten-kopplung.mjs`) kamen dazu; keine Mechanik-Aenderung. Die
Design-Entscheidung (proportionale Kopplung nachziehen oder Rohattribut-Kopplung bewusst
behalten) bleibt unveraendert bei Chris.

**Zweiundzwanzigster Nachtrag 15.10. — Eiskunstlauf: E-F2 gebaut, bei ungerader Feldgroesse laeuft
jetzt der Star solo, nicht der Schwaechste.** Chris' Sammel-Antwort auf eine Liste offener Punkte
("ja ueberall D, bau weiter") deckte `docs/design/fable-ideen-buehne-auftritt-30-09.md` Abschnitt
„E-F2" (Klasse C, winzig) ab: `fusioniereSeite()` (`public/mockups/battle-mode.engine.js`, DUETT-
Block) paarte bislang von oben (Rang 1+2, 3+4, …) — bei ungerader Feldgroesse (3 oder 5 je Seite,
zwei von fuenf Saisons laut `buildSeasonPlayerCountByDiscipline`) blieb dadurch der SCHWAECHSTE
Laeufer als Rest solo, ein Nebeneffekt der Sortierrichtung, keine bewusste Entscheidung. Geaendert:
Paarung beginnt jetzt ab Index `g.length % 2` statt immer bei 0, sodass bei ungerader Groesse
`g[0]` (der Star) unberuehrt bleibt; `baueGruppenJeSeite()` (Startreihenfolge) kennt denselben
Rest-Index, damit der Star-Solo-Auftritt nach dem `reverse()` auch tatsaechlich der letzte Starter
seiner Seite ist ("das Duett eroeffnet, der Star schliesst ab"). Bei gerader Feldgroesse aendert
sich nichts (`rest===0`), bit-identisch bestaetigt.

**Gemessen, vorher/nachher, kaderfest (live-save-Kaderfamilie, `miss-alle-disziplinen.mjs`):**

| Feldgroesse je Seite | rho je Spiel (vorher → nachher) | Spannweite | rho Saison (vorher → nachher) | Abnahme |
|---|---:|---:|---:|---|
| 3 (ungerade) | 0,919 → 0,905 | 0,181 → 0,262 | 1,000 → 1,000 | bestanden (beide) |
| 5 (ungerade) | 0,843 → 0,866 | 0,111 → 0,080 | 0,976 → 0,976 | bestanden (beide) |
| 4 (gerade, Kontrolle) | 0,849 → 0,849 | 0,159 → 0,159 | 0,976 → 0,976 | bit-identisch |
| 6/Standard (gerade) | 0,866 → 0,866 | 0,105 → 0,105 | 0,986 → 0,986 | bit-identisch |

Die einzigen Bewegungen (je-Seite 3 und 5) liegen innerhalb der eigenen Kaderrauschen-Spannweite
der Disziplin und sind damit von Null nicht unterscheidbar — keine Regression, die Schranke
(>0,80 je Spiel) haelt in jeder getesteten Feldgroesse vor UND nach der Aenderung.

**Pp-Pflichtpruefung (`messe-arena-einfluss.mjs`, zwei unabhaengige Saatstroeme, n=24):** die
letzte Showcase/Eiskunstlauf-Pp-Zahl im Repo war alt (Teil 2 oben, n=48, 26.09.) — diese Runde
misst frisch nach. Standardmessung (`einflussVon` baut die Disziplin ohne `jeSeite`-Parameter,
also mit der geraden Katalog-Feldgroesse) ist vom Rest-Index gar nicht beruehrt und deshalb
erwartungsgemaess bit-identisch vorher/nachher: **19,9 Pp / 17,8 Pp** (beide Stroeme deutlich
unter der 25-Pp-Schranke).

**Gebaut, kein Draft:** beide Pflichtzahlen halten, in keiner getesteten Konfiguration ein
Regress. Aenderung in `public/mockups/battle-mode.engine.js` (`fusioniereSeite()` und
`baueGruppenJeSeite()` im Eiskunstlauf-DUETT-Block), s. Abschnitt 5b unten (Eiskunstlauf-Zeile)
fuer die Kurzfassung in der grossen Tabelle.

**Einundzwanzigster Nachtrag 15.10. — Time-Trial: PP nach Zeit statt Platz gebaut (Task #105,
Margin-Formel, Variante D/E aus der 15.10.-Diagnose), nach dem Stamina-Puffer desselben Tages
(Zwanzigster Nachtrag unten) jetzt SICHER.** Die Diagnose in
`docs/design/time-trial-sequenzieller-start-pp-zeit-15-10.md` Abschnitt 2 hatte die Margin-Formel
als "implementierungsreif, sobald Schritt 1 (Stamina-Kalibrierung) steht" markiert, aber mit
Puffer von nur 0,3-1,5 Pp auf dem schwaecheren Saatstrom — zu knapp, um sie scharf zu schalten.
Die Stamina-Kalibrierung (Zwanzigster Nachtrag) schuf den Puffer (Pp-Abweichung 22,3/24,1 →
13,5/14,1); dieser Nachtrag prueft, ob er reicht, und baut die Formel, weil er es tut.

**Baseline unabhaengig reproduziert** (`node scripts/messe-arena-einfluss.mjs time-trial 24
--saat-versatz=0`/`10000000`, ohne jede Margin-Aenderung): 13,5/14,1 Pp — bestaetigt den
Zwanzigsten Nachtrag bit-genau, eigener Messlauf.

**Umsetzung:** `BAHN_ART["time-trial"].marginAnteil:0.20` (neues, NUR fuer Time-Trial gesetztes
Feld — jede andere Bahn liest hier `undefined` und bleibt unveraendert). `bahnRangliste()` mischt
fuer Time-Trial 20 % Zeitabstand-Margin in die Rangpunkte: Anker N..1 bleibt exakt wie bisher
(schnellste Zielzeit N Punkte, langsamste 1), nur die Zwischenschritte richten sich jetzt linear
nach dem tatsaechlichen Zeitabstand zum Feld (relativ zur Feldspanne: bester..schlechtester
Zielzeit dieses Rennens) statt nach gleichen Eins-Schritten — Variante D/E aus der Diagnose, nicht
die ungedaempfte Variante A, die dort auf beiden Saatstroemen riss. `MOTOREN["time-trial"].wert()`
ruft jetzt `bahnRangliste()` direkt auf (kein zweiter, separat gepflegter Formel-Code), damit die
Pflichtsonde nie von der Produktions-PP abweichen kann (Diagnose Abschnitt 2.1).
`data/generated/time-trial-pps-referenz.json` neu gezogen (`scripts/ziehe-buehne-pps-referenz.ts
time-trial` gegen den frischen `live-save`-Spiegel) — die neue, kontinuierliche Verteilung
verschiebt `iMittel` leicht (z.B. Feldgroesse 4: 4,5 → 4,49), `iKrass` unveraendert.

**Gemessen (n=24, zwei unabhaengige Saatstroeme):**

| Groesse | Strom 0 | Strom 10 000 000 |
|---|---:|---:|
| Abweichung zur Matrix (vorher → nachher) | 13,5 → 12,9 Pp | 14,1 → 13,8 Pp |
| rho je Spiel (Median, kaderfest, n=24) | 0,943 → **0,943** | unveraendert |
| Spannweite | 0,049 | unveraendert |
| rho Saison (Median) | 0,951 → **0,951** | unveraendert |

**Pp-Abweichung sinkt sogar leicht statt nur zu halten** — der neue Puffer liegt bei rund 11-12 Pp
auf beiden Stroemen, weit ueber der verlangten 3-5-Pp-Marke. **rho je Spiel bleibt bit-genau bei
0,943**, exakt die mathematische Invarianz, die die Diagnose vorhergesagt hatte (Spearman haengt
nur am Rang, nicht am Massstab einer monotonen Neufassung, s. dortiger Abschnitt 2.2) — kein
Zielkonflikt zwischen rho und Pp-Abweichung in dieser Runde.

**Isolation geprueft:** `node scripts/miss-alle-disziplinen.mjs 24 staffel spurt time-trial
takeshis-castle climbing` — Staffel 0,937, Spurt 0,910, Takeshi's Castle 0,898, Climbing 0,833,
alle vier bit-identisch zu ihrem eigenen Stand (`marginAnteil` ist nur in
`BAHN_ART["time-trial"]` gesetzt, `bahnRangliste()` liest es generisch fuer alle fuenf Bahnen,
greift aber nur dort, wo das Feld gesetzt ist). Vier neue Tests
(`tests/time-trial-pp-margin-formel.test.ts`, Playwright/Chromium gegen
`public/mockups/battle-mode.html`): Anker bleibt N..1 bei vollstaendigen Rennen, Monotonie
(schnellere Zielzeit nie weniger Punkte), die Formel wirkt wirklich (Punkteschritte nicht alle
exakt 1), Spurt bleibt bit-identisch ganzzahlig. Bestehende Pflicht-Invarianten
(`tests/spiele-bahn-invarianten.test.ts`, 240 Saaten je Bahn) und
`tests/battle-mode-arena-team-points.test.ts` bleiben gruen (95 bzw. 77 Tests).

**Scope-Grenze:** `wertung:"zeit"` (die TEAM-Wertung, Zeitsumme) ist unveraendert — nur die
INDIVIDUELLE PP je Laeufer (`bahnRangliste().punkte`) traegt jetzt die Margin-Mischung. Keine
andere Bahn-Disziplin angefasst (`marginAnteil` existiert nirgends sonst).

---

**Zwanzigster Nachtrag 15.10. — Time-Trial: Stamina-Ueberschuss im Rangpunkte-Rezept kalibriert
(Budget-Methode, Climbing-Vorbild), PP-nach-Zeit-Frage bleibt ausserhalb des Scopes.**
`docs/design/time-trial-sequenzieller-start-pp-zeit-15-10.md` Abschnitt 2.5 diagnostizierte den
Auftrag: Stamina trug im Rangpunkte-Rezept auf JEDEM gemessenen Saatstrom rund +9 Pp zu viel
(`messe-arena-einfluss.mjs time-trial 24`, zwei unabhaengige Stroeme `--saat-versatz=0`/
`10000000`), weil STEHEN **und** ENDTEMPO beide `u.STEHEN`/Stamina streckenweit (nicht nur
zonenweit) lesen (`mued`/`KRAFT_VON`/`leer`/`pusteRegen` in `tempoVon()`/`stepSpurt()`) — derselbe
Fehler, den die Climbing-Kalibrierrunde (16.09., `climbing-kalibrierung-16-09.md`) schon einmal
gefunden hatte: ein Attribut sitzt in zu vielen Kanaelen gleichzeitig und gewinnt strukturell.

**Baseline (vor dieser Runde, n=24, zwei Saatstroeme):** Abweichung zur Matrix 22,3/24,1 Pp,
Stamina +8,8/+10,3 (groesster Einzelposten auf beiden Stroemen), Dexterity (Matrix 25, das
schwerste Attribut) -4,4/-4,1 das groesste Loch. rho je Spiel 0,923, Spannweite 0,064, Saison
0,902 (bestand die 0,80-Schranke bereits deutlich, aber die 23.09.-Pp-Fixrunde hatte keinen Puffer
mehr fuer die Task-#105-Margin-PP uebrig gelassen).

**Kalibriert (ein Hebel, zwei Messschritte, wie bei Climbing):** nur
`BAHN_ART["time-trial"].rezept.STEHEN` geaendert (Kommentar am Code, `public/mockups/
battle-mode.engine.js`), ANTRITT/ENDTEMPO/TECHNIK/WENDIGKEIT/WUCHT/ROBUST/GESPUER unveraendert.
Schritt 1: `{stamina:34,intelligence:26,awareness:32,dexterity:8}` → `{stamina:18,…,dexterity:24}`
schloss das Dexterity-Loch fast vollstaendig (-4,4 → -0,1 bei n=24), liess Stamina bei +5,1 Pp
stehen. Schritt 2: ein kleiner Torment-Anteil (Matrix nur 3, aber durch WUCHTs auf die Berg-Zonen
begrenzten Kanal praktisch tot, 0,4-0,7 %) auf weitere Kosten von Stamina
(`{stamina:10,intelligence:26,awareness:32,dexterity:24,torment:8}`) senkte Stamina auf +3,5/+4,2
Pp — **unter die Haelfte des Ausgangswerts auf BEIDEN Stroemen**, ohne Dexterity erneut zu
verschieben (-0,7/-0,9 nach Schritt 2, weiterhin nah an der Matrix).

| Groesse | Strom 0 | Strom 10 000 000 |
|---|---:|---:|
| Abweichung zur Matrix (vorher → nachher) | 22,3 → 13,5 Pp | 24,1 → 14,1 Pp |
| Stamina (vorher → nachher) | +8,8 → +3,5 Pp | +10,3 → +4,2 Pp |
| Dexterity (vorher → nachher) | -4,4 → -0,7 Pp | -4,1 → -0,9 Pp |
| rho je Spiel (Median, kaderfest, n=24) | 0,923 → **0,943** | — |
| Spannweite | 0,064 → 0,049 | — |
| rho Saison (Median) | 0,902 → **0,951** | — |

rho **verbessert sich, statt nur gehalten zu werden** — kein Zielkonflikt zwischen rho und
Pp-Abweichung in dieser Runde, anders als bei den im 15.10.-Dokument geprueften PP-nach-Zeit-
Prototypen. **Isolation geprueft:**
`node scripts/miss-alle-disziplinen.mjs 24 staffel spurt time-trial takeshis-castle climbing` —
Staffel 0,937, Spurt 0,910, Takeshi's Castle 0,898, Climbing 0,833, alle vier unveraendert
gegenueber ihrem eigenen Stand (jede Bahn-Disziplin fuehrt ihr eigenes, getrenntes `rezept`-Objekt
in `BAHN_ART`; nur der `STEHEN`-Eintrag unter `"time-trial"` wurde angefasst).

**Scope-Grenze, bewusst eingehalten:** diese Runde aendert NICHTS an `bahnRangliste()`,
`MOTOREN["time-trial"].wert()`, der Zeitsumme (`wertung:"zeit"`) oder der PPS-Referenz — nur die
`rezept`-Gewichte, die die bestehende Rangpunkte-Wertung durchreicht. Die PP-nach-Zeit-Frage
(Task #105, margin-basierte Individual-PP) bleibt unveraendert Abschnitt 2 des 15.10.-Dokuments:
nicht gebaut, jetzt mit mehr Puffer fuer einen spaeteren Anlauf, aber ein eigener, separater
Auftrag.

---

**Neunzehnter Nachtrag 13.10. — Mini-DM FFA: Chris' Override (Intelligence/Spirit) gebaut, neuer
Schlagwechsel ersetzt den alten Sandplatz-Takt, rho/Pp auf dem GESPIELTEN FORMAT bestehen —
nicht in echte Spieltagsergebnisse verdrahtet.** Chris' Auftrag 13.10., wörtlich: „auch das FFA
soll nach den gewichtungen geschehen die vorgegeben sind! weil du schreibst eigenes system,
nirgendwo soll ein 'EIGENES' system genutzt werden sondern die vorgegebene Verteilung!
Intelligenz kann dabei ja auch für schwachstellen genutzt werden oder positionierung, spirit für
kurzfristiges zusammenarbeiten mit anderen kontrahenten um ggf. zu gewinnen" — dazu „bitte mini
dm gerade ziehen und rein mergen damit ich das echte auch sehen kann".

**Die Matrix-Frage zuerst geklärt, nicht übergangen.** Die offizielle, gesperrte Eignungsmatrix
führt für Mini-DM nur sechs Attribute (torment 24, health 20, power 16, stamina 16, will 14,
dexterity 10); Intelligence und Spirit stehen dort auf 0. Das bisherige Mini-DM-Rezept im Motor
war also bereits matrixtreu — Chris' Sorge „eigenes System" galt nicht dem, was schon da war,
sondern dem, was er zusätzlich wollte. Die einzige saubere Art, Intelligence/Spirit trotzdem
wirken zu lassen, ist der Override-Mechanismus aus `lib/player-generator/
spiel-eignung-overrides.ts` (CLAUDE.md: „der einzige legitime Weg, wenn eine Disziplin intern
andere Gewichte braucht als die Matrix zeigt", bisher nur für Football genutzt). Mini-DM ist
jetzt die zweite Ausnahme, mit Chris' obigem Zitat als Beleg: die zwölf neuen Punkte kommen
PROPORTIONAL aus den sechs Matrix-Attributen (je ×0,88), Intelligence und Spirit bekommen je 6
(kleiner als jedes Matrix-Attribut, weil Chris sie als situative Wege beschreibt, nicht als neue
Hauptsache) — Summe bleibt 100, die Matrix-Datei selbst bleibt byte-identisch.

**Befund vor dem Bau: das Sandplatz-FFA maß rho 0,40 je Runde — die Ursache saß im Aufbau, nicht
im Rezeptgewicht.** Die alte FFA-Runde lief über denselben Zwei-Seiten-Nahkampf-Takt wie das
4-gegen-4 (Profile gegeneinander statt gewichteter Summe, Geometrie/Ecke als zusätzliche
Varianz-Quelle). Neu gebaut: ein eigenständiger „Schlagwechsel" (`mdffaSchlagwechsel()`,
höchstens zwölf Takte, ein Leben, Bruchpunkt, Finisher, Ring), in dem JEDES der acht
Override-Gewichte genau einen benannten Kanal hat — keine zweite Gewichtung neben der
vorgegebenen Verteilung: Torment/Power → Wucht, Health → Stand, Stamina → Ausdauer,
Will/Health → Finisher überstehen, Torment/Power → Finisher setzen, Dexterity → Treffer,
**Intelligence → Schwachstelle lesen (Zielwahl) und Positionierung (Ausweichen vor
Doppelangriffen)**, **Spirit → Zweckbündnis (zwei Nicht-Führende jagen für zwei Takte gemeinsam
den Führenden, geteilte Beute bei Erfolg)** — exakt Chris' zwei genannte Wege. Menge kommt aus
der Eignung, Form aus dem Profil (`c = E + kappa·(a−E)`, dasselbe Prinzip wie `aufEignung()` in
der Arena, hier für alle Kanäle).

**Gemessen (13.10., `scripts/miss-mini-dm-ffa-abnahme.mjs`, kaderfest: zehn echte Kader, 210
Vierergruppen, zwei Saatströme) — von mir unabhängig nachgemessen, nicht nur aus dem Code
übernommen:**

| Größe | Strom 0 | Strom 10 000 000 | Schranke |
|---|---:|---:|---:|
| rho je Runde (Mittel / Median) | 0,822 / 0,800 | 0,816 / 0,800 | > 0,80 |
| Validität je Runde | 0,900 | 0,910 | — |
| Star Rang 1 / erste zwei | 78,1 % / 94,8 % | 78,8 % / 94,6 % | — |
| Pp (Budget-Methode, +15, n=2) | 8,7 | 9,0 | ≤ 25 |

Die Pp-Aufschlüsselung ist lehrbuchhaft matrixtreu: torment 22,2 %/Gewicht 21, health 16,5 %/18,
power 14,3 %/14, stamina 12,8 %/14, will 10,4 %/12, dexterity 10,1 %/9, **intelligence 7,4 %/6,
spirit 6,4 %/6** — alle acht Override-Attribute tragen proportional zu ihrem Gewicht,
Charisma/Awareness/Determination/Speed (Gewicht 0) tragen exakt 0 %. `npx vitest run` (29
bestehende Mini-DM-Tests, unverändert grün), `node --check` sauber.

**Was das NICHT ist: keine Verdrahtung in echte Spieltagsergebnisse.** `ARENA_RESOLVED_
DISCIPLINE_IDS` (`lib/battle/arena-resolved-disciplines.ts`) gilt für das generische
4-gegen-4-Chassis (`MOTOREN["mini-dm"]`), nicht für das FFA-Format — dessen rho (0,094, s.
Tabelle unten) ist von dieser Änderung unberührt und bleibt bewusst draußen, der Eintrag wurde
hier absichtlich NICHT ergänzt (das wäre der falsche Hebel). Mini-DMs reale Saisonpunkte laufen
weiterhin über den alten `getRankToPointsValue()`-Pfad, nicht über eine Arena-Simulation; und
selbst eine korrekte Verdrahtung würde an **keinem** von Chris' sieben echten Spielständen etwas
ändern, weil alle sieben strukturell im Manager Mode laufen (s. `gesamtstand-audit-13-10.md`).
Eine Verdrahtung des FFA-Formats in echte Ergebnisse braucht einen eigenen, separaten
Resolve-Pfad (neu, nicht Teil dieser Änderung) — das ist absichtlich nicht mitgebaut, um dieses
bereits große Paket nicht weiter aufzublähen.

**Was Chris jetzt tatsächlich sehen kann:** die komplette neue Schlagwechsel-Choreografie
(Stand-Balken, Schadenszahlen, Ereignis-Ticker mit Zweckbündnis/Positionierung/Finisher/K.o./
Ring) ist im Battle-Arena-Entwicklerwerkzeug (`battle-mode.html`, erreichbar über den
„Battle Arena"-Reiter in der echten App) voll funktionsfähig — das ist aktuell der einzige Ort,
an dem IRGENDEINE Arena-Disziplin sichtbar ist, unabhängig von Mini-DM (s. Manager-Mode-Befund
oben).

---

**Achtzehnter Nachtrag 11.10. — Staffel O7 „Eingespielte Paare" gebaut (Klasse S); dabei die
Bein-Reihenfolge im Produktivpfad repariert.** Chris' Freigabe 11.10. („Ja, bauen") zu Fable 4.1
(`fable-ideen-bahn-30-09.md` 4.1, O7 in `staffel-nachtkonzept-03-10.md`): jedes Geber/Nehmer-Paar
eines Teams bekommt im Spielstand einen Zaehler (`SeasonState.staffelWechselPaare?`, additiv und
optional wie `DisciplineResultRecord.momente?` — ein Stand ohne das Feld hat einfach noch keine
Paar-Geschichte). Bonus auf `Q` der Wechselformel nach gemeinsamen Spielen VOR dem Rennen:
1 → +0,03, 2 → +0,06, ≥3 → +0,10 und „eingespielt" (Ausfuehrungsstreuung ×0,90). Neue Reihenfolge
oder Kaderwechsel setzt genau das betroffene Paar zurueck. Fortgeschrieben im Result-Apply (jeder
Spieltagspfad, idempotent je Spieltag), gelesen im Aufstellungs-Rohr zur Arena und in der
Einsatzliste („eingespielt seit N Spielen"). Kein zusaetzlicher `rr()`-Zug.

**Befund vor dem Bau, das Abbruchkriterium des Auftrags:** der Motor lief die Staffel-Beine im
echten Spiel NICHT in Aufstellungsreihenfolge. `inDisc()` filtert den Kader nur, und der Kader
kommt nach TDM-Eignung sortiert (`buildArenaTeam`) — ein als Anchor gesetzter Laeufer lief Bein 1,
der Start Runner das letzte (Playwright, Aufstellung ueber `__olyArenaKader` wie im
Headless-Lauf). Der Slot wirkte nur auf Slot-Aufschlag und Rennplan (`planJeSlot` „schluss" auf
Bein 1). Ein Paar-Zaehler nach Aufstellung haette also andere Laeufer belohnt als die, die den
Stab tauschen. Minimal-invasive Korrektur: nur fuer die Staffel und nur, wenn jeder gesetzte
Laeufer einen eindeutigen Staffel-Slot hat, werden die Gesetzten nach Slot-Index geordnet
(`staffelNachSlot` in `bauSpurt()`); Messpfad (keine Aufstellung) und jede andere Bahn
bit-identisch. Zusaetzlich wendet der Motor den Bonus nur an, wenn der tatsaechliche Geber der
erwartete ist (`wechselPaarGeber`). Spieler-Identitaet: `playerId`, aufgeloest ueber die
Kaderzeile (`activePlayerId` ist die Zeilen-Id) — am Live-Abbild in allen 10 052
Aufstellungseintraegen konsistent.

Gemessen (Kader-Familie live-save, fuenf Paarungen; Bonus kaderfest ueber die neue Mess-Sonde
`--staffel-paare=…`, weil die Messung keine Staffel aufstellt):

| Variante | rho/Spiel Median (n=48) | Spannweite | vigilante-armageddon | Pp S1/S2 (n=144) | Star Rang1 | Star ≤2 | Paartreue ≥15 |
|---|---:|---:|---:|---:|---:|---:|---:|
| ohne Paar-Geschichte (= heute, Nullprobe) | 0,933 | 0,105 | 0,845 | 21,1 / 22,0 | 60,0 % | 88,3 % | 99,9 % |
| „zufall": 0–3 Spiele je Paar, unabhaengig vom Koennen | 0,933 | 0,123 | 0,832 | 20,9 / 21,6 | 62,5 % | 89,2 % | 99,9 % |
| „alle": jedes Paar eingespielt (Obergrenze) | 0,941 | 0,114 | 0,840 | 22,2 / 21,5 | 63,8 % | 87,9 % | 99,9 % |

Nullprobe ohne Paar-Felder: `miss-alle-disziplinen.mjs 24` fuer alle zwanzig ALLE_ZWANZIG, Pp
21,1/22,0 wie im Siebzehnten Nachtrag; `verify-staffel-o7-eingespielte-paare-paket-11-10.mjs`
(I) disziplinProbe aller zwanzig + einflussVon(staffel) gegen den Stand vor dem Paket
bit-identisch. Die Abbruchregel („kostet der Bonus rho, kleiner machen") musste nicht greifen:
Median unveraendert, Sentinel −0,013 bzw. −0,005 (innerhalb der Kaderspannweite, klar ueber 0,80),
Pp 20,9/21,6 bzw. 22,2/21,5 (heute 21,1/22,0, Schranke 25). Die Bein-Reihenfolge-Korrektur produktionsnah gemessen (Aufstellung ueber
`__olyArenaKader`, n=48, Basis gegen neu): Slotfolge = Kaderfolge 0,937 → 0,937 (identisch),
umgekehrt 0,929 → 0,923, verwuerfelt 0,883 → 0,924 — die alte Fehlzuordnung Rennplan/Bein kostete
bei verwuerfelter Aufstellung rho.

**Unabhaengiges Review (12.10., PR #1172), vier Befunde — keiner davon ein Korruptions- oder
Determinismus-Bug, alle dokumentiert statt behoben:**

1. **Wirkt heute an keinem einzigen Live-Spielstand (alle sieben laufen im Manager Mode).** Der
   Bonus und die Beinreihenfolge-Korrektur sitzen im Motor (`battle-mode.engine.js`); ein Ergebnis
   geht dort nur durch, wenn `isBattleModeSave(gameState)` UND die Disziplin einen eigenen Eintrag
   in `arenaTeamPointsByDisciplineId` hat (`legacy-matchday-resolve-engine.ts` Z. 338-347) — sonst
   bleibt es beim PPS-Pfad. Keiner der sieben Spielstaende im Live-Abbild hat `scenarioMeta.gameMode`
   gesetzt, laeuft also im Manager Mode: dasselbe gilt seit PR #1154 schon fuer O2 „Marke und Zug".
   Der Zaehler wird trotzdem fortgeschrieben und das Einsatzlisten-Badge trotzdem angezeigt — Chris
   sieht ein Versprechen („wechselt etwas schneller und sicherer"), das sich in seinen eigenen
   Spielstaenden nicht einloest. Das ist dieselbe Einschraenkung, die in der Tabelle unten bei fast
   jeder Disziplin als „nicht im echten Spielstand" steht, hier nur zum ersten Mal konkret an einem
   sichtbaren UI-Element. Kein Blocker fuer diesen PR (konsistent mit dem gesamten Projektstand),
   aber Chris sollte es wissen, bevor er das Badge zum ersten Mal sieht.
2. **Idempotenz gilt nur fuer den juengsten Spieltag mit unveraenderter Aufstellung.**
   Wird ueber `forceReplace` ein AELTERER Spieltag neu gebucht, nachdem bereits ein neuerer lief
   (oder derselbe Spieltag mit geaenderter Aufstellung), kann das die Paare des zwischenzeitlich
   gelaufenen, neueren Spieltags auf 0 zuruecksetzen. Erreichbar nur ueber manuelles Neu-Buchen
   (Apply-Route/MVP-Scoring/Debug-Bootstrap), nicht im normalen Spielfluss. Niedrige Schwere:
   betrifft nur die Zaehler-Anzeige/den Bonus, nicht die Korrektheit des gebuchten Ergebnisses.
3. **Zaehler und Motor koennen auseinanderlaufen, wenn ein im Entwurf stehender Laeufer in der
   Arena nicht antritt** (fehlender Attributbogen o.ae. — `resolveStaffelLegPlayerIds` prueft nur
   `players`, der Arena-Adapter filtert zusaetzlich). Die Geber-Pruefung (`wechselPaarGeber`)
   verhindert, dass ein falscher Bonus wirkt; gezaehlt werden kann aber ein Paar, das nie
   gewechselt hat. Niedrige Schwere, reine Anzeige-Ungenauigkeit.
4. **Die (I)-Isolationspruefung im Verify-Skript ist schwaecher, als sie aussieht** — der Messpfad
   stellt nie eine Staffel-Aufstellung, beruehrt den neuen Code also strukturell nicht und muss
   zwangslaeufig gruen sein. Die Rueckfallzweige (doppelter/unbekannter Slot, Teilaufstellung) sind
   nur durch Lesen, nicht durch einen Test geprueft (und laut Review korrekt). Fuer eine kuenftige
   Kalibrierrunde: das Verify-Skript sollte diese Zweige direkt pruefen statt nur durch Code-Lesen.

**Siebzehnter Nachtrag 06.10. — Staffel-Sentinel behoben: der Tempo-Kanal, nicht Marke/Zug.**
Nach dem Sechzehnten Nachtrag (O2 „Marke und Zug", unten) blieb der Sentinel
vigilante-armageddon bei JEDER getesteten Variante unter 0,80 (beste 0,797), obwohl der
Median-rho von 0,895 auf 0,937 stieg und Pp von 37,7/41,1 auf 35,6/37,9 sank. Diagnose mit
`messe-arena-einfluss.mjs staffel` (zwei Saatstroeme, Versatz 0/10 000 000): ANTRITT und
ENDTEMPO — ueber `grund*tempoSpanne` praktisch die gesamte Renndauer, s. `tempoVon()` — liefen
ausschliesslich ueber Speed und Stamina (Speed +11,2/+11,3 Pp ueber Matrix, Stamina +6,8/+7,1),
ohne jeden Kanal fuer Awareness/Dexterity/Charisma. In einer Paarung mit vielen Laeufern in
enger Eignungsspanne (vigilante-armageddon, acht von zwoelf zwischen Eig 39 und 46) entschied
dadurch die Rezeptform statt die Eignung — genau wie das O2-Konzeptpapier es fuer den „Pp-Rest"
vorhergesagt hatte (staffel-nachtkonzept-03-10.md 5.3: „Der Rest (Speed +10) sitzt im
Tempo-Kanal … das ist mit keinem Wechsel-/Haltungskonzept zu beheben und gehoert in eine eigene
Rezept-/Nenner-Runde").

**Ursache bestaetigt, NICHT der Wechsel-/Zug-Mechanismus** (`staffelZugProbe` vor und nach der
Aenderung: Break-even des Angriffs unveraendert bei traeger ≈ 62-65, da `staffelTraeger` und
`ZUG_FADE` ausschliesslich WUCHT/TECHNIK lesen, die diese Runde nicht anfasst). Behoben allein
im Rezept (`public/mockups/battle-mode.engine.js`, `BAHN_ART.staffel.rezept`): ANTRITT verliert
STAMINA (die Ermuedung traegt STEHEN ohnehin separat) und bekommt DEXTERITY/AWARENESS
("explosiv UND wach aus dem Startblock"); ENDTEMPO gibt einen Teil von SPEED/STAMINA an SPIRIT
ab. TECHNIK und WUCHT bleiben byte-identisch — ihre Kalibrierung (ZUG_FADE auf traeger 62,9)
haengt direkt an ihrer heutigen Zusammensetzung. Zusaetzlich `KURVE_KOSTEN` (nur fuer
`BA().staffel` scharf, kein geteilter Bahn-Code) 0,12 → 0,20, damit WENDIGKEIT (jetzt
dexterity:46/awareness:40/speed:14) spuerbar mehr Gewicht auf der Uhr bekommt, ohne den
Wechsel-/Zug-Code zu beruehren; `KURVE_WENDIG` bleibt proportional (`KURVE_KOSTEN/100`), WENDIGKEIT
100 gleicht die Kurve weiterhin vollstaendig aus.

Gemessen, Kader-Familie (live-save, fuenf Paarungen), Schalter an (`staffelMarkeZug(true,
{modus:"ki"})`, FLIEG_MAX 0,24 unveraendert):

| Variante | rho/Spiel (Median) | Spannweite | vigilante-armageddon | Pp S1/S2 | Star Rang1 | Star ≤2 | Paartreue ≥15 |
|---|---:|---:|---:|---:|---:|---:|---:|
| vorher (O2, Sechzehnter Nachtrag) | 0,937 | 0,188 | 0,756 | 35,6 / 37,9 | 61 % | 88 % | 99,8 % |
| **nachher (Tempo-Kanal-Fix)** | **0,933** | **0,105** | **0,845** | **21,1 / 22,0** | **60,0 %** | **88,3 %** | **99,9 %** |

Alle fuenf Paarungen einzeln (n=48, nachher): vigilante-armageddon 0,845 · coldsteel-direlegion
0,878 · goldengladiators-silversoldiers 0,950 · mortalsin-natureswrath 0,936 ·
piratecrew-raginglunatics 0,933. Reproduziert bei n=96 (0,933 Median, Sentinel 0,840) — kein
n=48-Zufallstreffer.

**Alle Extremvarianten jetzt ebenfalls ueber 0,80** (vorher war 0,797 das Maximum ueber alle
getesteten Varianten): KI 0,845 · Kader-Regel 0,849 · alle Normal (mit Gewinn) 0,822 · alle
Angreifen 0,814 · alle Absichern 0,841 · Zufalls-Haltung 0,826. Das stuetzt die Diagnose: die
Ursache sass nicht in einer bestimmten Haltung oder einer bestimmten Marke-Vorgabe, sondern im
rezeptweiten Tempo-Kanal, der jede Variante gleich betraf.

**Vier Abnahmekriterien dieser Runde — drei klar erfuellt, eines ein ehrlicher Fast-Treffer:**
(a) Sentinel vigilante-armageddon ueber 0,80: **erfuellt**, 0,845 (vorher 0,756), mit Marge
reproduziert bei n=96 und in jeder getesteten Extremvariante. (b) Median-rho mindestens auf dem
bisherigen Niveau: **0,933 gegen 0,937, −0,004** — eine Bewegung, die kleiner ist als die eigene
Kader-Spannweite dieser Messung (0,105-0,111) und nach dem Massstab aus Abschnitt „Messgrundlage
kaderfest" von Null nicht zu unterscheiden ist, aber formal unter dem Vorwert; mehrere
Gegenproben (KURVE_KOSTEN 0,17/0,20/0,24, ANTRITT-Speed 28 vs. 32) bestaetigten dasselbe
Plateau um 0,930-0,935, kein Hinweis auf einen einfachen weiteren Gewinn. (c) Pp ≤ 25 bei zwei
Saatstroemen: **erfuellt**, 21,1 / 22,0 (vorher 35,6 / 37,9) — der verbleibende Rest sitzt in
Charisma (−6,0/−6,5 Pp), dessen einzige Kanaele TECHNIK/WUCHT absichtlich unangetastet blieben,
und Health (−2,0, Matrixgewicht nur 2). (d) Star auf Rang 1 nicht weiter verschlechtert:
**im Rahmen der Messgenauigkeit erfuellt** (60,0 % gegen 61 % vorher, Differenz < 1 Standardfehler
bei n=240 Rennen) — bleibt aber klar unter dem Vor-O2-Stand von 69 %. Das deckt sich mit der
eigenen Diagnose des O2-Konzeptpapiers (5.4): der Ruecksetzer kommt aus dem haelftig geteilten
fliegenden Gewinn selbst (`FLIEG_MAX`), nicht aus dem Tempo-Kanal, den diese Runde behoben hat —
eine Korrektur daran wuerde den Wechsel-/Zug-Mechanismus aendern, den diese Runde bewusst nicht
anfasst, s.o. Bleibt ein offener Punkt fuer eine kuenftige, auf `FLIEG_MAX`/den Marke-Gewinn
fokussierte Runde.

**Isolation geprueft:** `node scripts/miss-alle-disziplinen.mjs 24 staffel spurt time-trial
takeshis-castle climbing` — spurt/time-trial/takeshis-castle/climbing unveraendert (0,880 /
0,923 / 0,898 / 0,837, identisch zum Stand vor dieser Runde), weil `KURVE_KOSTEN`/`KURVE_WENDIG`
ausschliesslich hinter `BA().staffel` scharf sind und die anderen vier Bahnen ihr eigenes
`rezept` fuehren. `node --check public/mockups/battle-mode.engine.js` sauber. Staffel mit
Schalter AUS (Produktionsstand) bewegt sich mit, weil das Rezept unconditional ist (nicht hinter
`staffelMarkeZug.aktiv`): 0,906 bei n=24 (vorher 0,899, 26.09.-Nachtrag) — keine Verschlechterung
des heute aktiven Standardverhaltens.

Geaenderte Datei: nur `public/mockups/battle-mode.engine.js` (`BAHN_ART.staffel.rezept`,
`KURVE_KOSTEN`/`KURVE_WENDIG`). Wechsel-/Zug-Code (`stepSpurt`, `zugFaktor`, `ZUG_FADE`,
`STAFFEL_MARKE`, `FLIEG_MAX`) byte-identisch.

---

**Sechzehnter Nachtrag 04.10. — drei Bahn-Pakete aus der Nachtkonzeptrunde gebaut (Staffel O2,
Spurt S-N1+S-N2, Time-Trial J2).** Chris hat nach den Nachtkonzepten vom 03.10. drei Pakete zum
Bau freigegeben. Alle drei teilen sich `battle-mode.engine.js` (`BAHN_ART`, `stepSpurt`,
`tempoVon`) und wurden deshalb nacheinander in einem Arbeitsbaum gebaut, je ein Commit. Die
beiden Klasse-B-Pakete stehen hinter einem QA-Schalter, Standard **aus** (Muster
`sandsackVorschauAktiv`); ohne Schalter ist jede Bahn bit-identisch zu vorher (Rohdaten-Hash der
Sonde, nicht nur rho). Gemessen mit derselben Kader-Familie (live-save, fuenf Paarungen) wie
alle Zahlen hier; Pp mit `einflussVon` an zwei Saatstaemmen (Versatz 0 / 10 000 000).

1. **Staffel — Paket O2 „Marke und Zug"** (`docs/design/staffel-nachtkonzept-03-10.md`).
   Gebaut: B1 Marke (Wechsel als Risikoregler mit fliegendem Gewinn, FLIEG_MAX 0,24), B2 Zug
   (Haltung auf dem Bein, Traeger 0,5·WUCHT+0,5·TECHNIK), B3 Stufe 1 (Automatik aus
   Persoenlichkeit, Tabelle 3.4, ohne den bedingten Duellanten = O3), B4 Anzeigen (Anlaufmarke,
   Wechselzeile mit Vorzeichen, Bein-Duell-Banner, Abstandsuhr am Wechsel-Schild,
   Einbruch-Banner, Anweisungsbilanz im Endstand). Nicht gebaut: O3, Stufe-2-Managerfeld.
   Schalter: `window.__arena.staffelMarkeZug(true,{modus:"ki"})`.

   *Zwei Abweichungen vom Papier, beide begruendet:* (a) Der fliegende Gewinn wird physisch als
   Vorlauf von 0,65·|netto| Sekunden umgesetzt (symmetrisch zum Stolpern auf 35 % Tempo) und
   `startT` rueckt um denselben Betrag vor — K4 sagt nur „startet in der Uhr frueher", was in
   einem integrierenden Motor allein keine Zeit bringt. (b) Der Fade-Beiwert des Angriffs ist am
   Motor kalibriert: 0,00004 (Papier) ergibt einen Break-even unter traeger 30, der Angriff waere
   fuer fast alle ein Gewinn. **ZUG_FADE 0,000068 → Break-even traeger 62,9**
   (`window.__arena.staffelZugProbe`, 480 Beine echter Kaderprofile):

   | traeger | n | Angriff gegen Normal (ms je Bein) | Angriff traegt | Absichern (ms) |
   |---|---:|---:|---:|---:|
   | < 40 | 142 | −114,6 | 0 % | −24,8 |
   | 40–55 | 128 | −50 bis −24 | 0 % | −20,5 |
   | 55–60 | 37 | −11,6 | 0 % | −20,8 |
   | 60–65 | 33 | −0,6 | 39 % | −20,9 |
   | 65–70 | 61 | +11,1 | 100 % | −20,3 |
   | ≥ 70 | 79 | +21 bis +41 | 100 % | −19 |

   *Designregel 1:* Schalter an, alle Normal, `fliegMax:0` → Hash `b28b99a1475b`, identisch zu
   Schalter aus. *Isolation:* spurt/time-trial/takeshis-castle/climbing bit-identisch.

   Gemessen, n=48 (rho) / n=48 (Pp), 6 je Seite:

   | Variante | rho/Spiel | vigilante-armageddon | Saison | Pp S1 / S2 | Star Rang 1 | Star ≤ 2 | Paare ≥15 | Patzer | getragen / eingebr. | Sieger kippt |
   |---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---:|
   | heute (Schalter aus) | 0,895 | **0,698** | 0,930 | 37,7 / 41,1 | 69 % | 88 % | 98,8 % | 0,48 | — | — |
   | **KI (Persoenlichkeit, Stufe 1)** | **0,937** | **0,756** | 0,923 | **35,6 / 37,9** | 61 % | 88 % | 99,8 % | 0,42 | 1,0 / 1,6 | 1 % |
   | Kader-Regel (Modell-KI) | 0,928 | 0,797 | 0,937 | 37,2 / 34,7 | 65 % | 93 % | 99,8 % | 0,50 | 3,3 / 0 | 3 % |
   | alle Normal (mit Gewinn) | 0,915 | 0,729 | 0,923 | 38,8 / 39,4 | 60 % | 85 % | 99,6 % | 0,49 | — | 4 % |
   | alle Angreifen | 0,930 | 0,759 | 0,965 | 31,0 / 30,0 | 61 % | 85 % | 99,7 % | 0,88 | 3,7 / 8,3 | 9 % |
   | alle Absichern | 0,927 | 0,771 | 0,937 | 42,6 / 40,4 | 65 % | 90 % | 99,7 % | 0,27 | — | 1 % |
   | Zufall (Namens-Hash) | 0,929 | 0,797 | 0,951 | 35,8 / 35,2 | 62 % | 84 % | 99,5 % | 0,58 | 1,2 / 1,8 | 6 % |
   | KI, FLIEG_MAX 0,16 (Info) | 0,931 | 0,756 | — | 36,0 / 39,9 | | | | | | |
   | KI, FLIEG_MAX 0,32 (Info) | 0,940 | 0,769 | — | 34,2 / 35,4 | | | | | | |

   Beingroessen (KI, n=48): 2 je Seite 0,836 (heute 0,825), 4 je Seite 0,870 (heute 0,880), 6 je
   Seite 0,937 — Median ueberall ueber 0,80; die Automatik zeigt bei 2 je Seite auf keinen
   fehlenden Mittellaeufer (Bein 1 ohne Marke, jeder Haltung aus eigenem Kader).

   **Ehrlich gegen die Abnahme aus 7.3:** rho-Median bestanden und deutlich besser (0,895 →
   0,937); Pp nicht schlechter (37,7/41,1 → 35,6/37,9), Ziel ≤ 25 weiter offen. **Nicht
   bestanden: der Sentinel** — vigilante-armageddon steigt 0,698 → 0,756, bleibt unter 0,80
   (Modell sagte 0,867; das Modell reproduzierte schon den Basiswert nicht, 0,811 statt 0,698).
   Auch FLIEG_MAX 0,16/0,32 und alle Extremvarianten bleiben darunter (beste 0,797). Diagnose:
   in dieser Paarung liegen acht von zwoelf Laeufern zwischen Eignung 39 und 46, und ihre
   Reihenfolge folgt der Rezeptform statt der Eignung (Lulu, Eig 39,4, im Mittel Rang 4–5;
   Jorund, Eig 45,8, Rang 7) — das ist der Tempo-Kanal/Pp-Rest (Speed +10), den das Papier selbst
   als eigene Runde ausweist, nicht ein Wechsel-/Haltungsproblem. **Ebenfalls nicht bestanden:
   „Star auf Rang 1 nicht unter heute"** — 69 % → 61 % (Star in den ersten zwei bleibt 88 %); der
   Effekt kommt aus dem fliegenden Gewinn selbst (alle Normal mit Gewinn: 60 %), der hälftig
   beiden Wechselpartnern gutgeschrieben wird — derselbe Zielkonflikt, den das Papier in 5.4 fuer
   FLIEG_MAX benennt. **Kleiner als vorhergesagt:** Sieger kippt in 1 % statt 10 % der Rennen
   (die Automatik vergibt bei diesem Kader ueberwiegend Absichern-Marken, 5,3 von 10, weil viele
   Paare unter TECHNIK 45 liegen), Fuehrungswechsel steigen nicht (0,56 → 0,51 je Rennen,
   gemessen als Fuehrung je 1 % Strecke), Zielabstand waechst (1,20 → 1,43 Sim-s Median).
   Sichtprobe (Live-Rennen, Tempo 4×): keine Seitenfehler, alle B4-Anzeigen erscheinen.

2. **Spurt — Paket S-N1 + S-N2 „Die Säule muss laufen"** (`docs/design/spurt-nachtkonzept-03-10.md`).
   Gebaut: S-N1 Joker-Station (8 % der Strecke, **nur KI-Vorgabe**: teuerster eigener Stopp, bei
   Gleichstand die spaeteste — keine Manager-Anweisung), S-N2 Station als Bewegung (Kriechen
   k=0,25, Stopp ×1/(1−k), Puste-Gutschrift am Hindernis ×(1−k)), S-N5 Anzeigen
   (Stationsduell-Tafel, gedrosselter Ticker fuer die saubere Station mit Stationsbestzeit,
   Fotofinish-Banner unter 0,1 echten Sekunden **ohne** Pause/Standbild — die angehaltene
   Sekunde waere T und ist nicht gebaut), dazu die Joker-Schleife als Bogen im Bild und eine
   Tickerzeile beim Abbiegen. Nicht gebaut: S-N3, S-N4, Manager-Joker.
   Schalter: `window.__arena.spurtSaeule(true)` (Teilschalter `{joker:false}` /
   `{kriechen:false}` fuer die Einzelmessung). Neue Sonde: `spurtSzenenProbe`.

   Gemessen n=24 je Paarung, 6 je Seite (Papier-Vorhersage in Klammern):

   | Variante | rho/Spiel | Saison | Pp S1 / S2 | Stillstand | Saeulenzeit | Restpuste | Einbr./Rennen | Star Rang 1 / ≤ 2 | Paare ≥15 |
   |---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
   | heute | 0,880 | 0,939 | 19,2 / 15,4 | 43,3 % | 19,7 % | 15 % | 3,4 | 48 / 76 % | 99,3 % |
   | **Paket** | **0,910** (0,907) | 0,963 (0,964) | **18,7 / 15,6** (16,1 / 12,5) | **0,0 %** (0) | **0,0 %** (0) | 18 % (18) | 2,5 | 57 / 80 % | 99,5 % |
   | nur Joker | 0,901 (0,903) | 0,964 (0,972) | 18,9 / 18,0 (23,5 / 19,5) | 36,1 % | 17,3 % | 12 % (11) | 5,2 | 57 / 85 % | 99,5 % |
   | nur Kriechen | 0,891 (0,891) | 0,965 (0,965) | 17,8 / 18,9 (17,8) | 0,0 % | 0,0 % | 25 % (24) | 1,3 | 50 / 73 % | 99,4 % |

   Joker-Stationen (KI, 120 Rennen × 12): Mauer 1044, Seil 252, Strohballen 96 — die
   Kraftstationen dominieren wegen `wuchtPreisFaktor`, wie das Papier vorhersagt.
   Beingroessen (Paket, n=24): 4 je Seite 0,870 → 0,921; **2 je Seite 0,725 → 0,717** — dort
   lag schon die Basis unter 0,80 (das Papier hat 2/4 je Seite nicht gemessen); ehrlichere
   Abnahme bei 2 je Seite: Star in den ersten zwei 93 % → 93 %, Paare ≥15 96,6 % → 97,8 %.

   **Bewertung:** rho, Saison, Stillstand, Saeule und Restpuste treffen die Vorhersage auf ±0,01
   bzw. ±1 Punkt. **Pp bleibt an beiden Staemmen klar unter 25, verbessert sich aber nicht wie
   vorhergesagt** (18,7/15,6 gegen heute 19,2/15,4, Papier 16,1/12,5) — im Mittel neutral.
   Ohne Schalter bit-identisch (Rohdaten-Hash spurt `fc7f6b28a7e8` unveraendert);
   Isolationsnachweis ueber alle zwanzig s. Punkt 4 unten. Sichtprobe: keine Seitenfehler,
   Joker-Bogen, Duell-Tafel und Stationsbestzeiten erscheinen; ein Fotofinish unter 0,1 s kam
   im Probelauf nicht vor (selten, wie im Papier).

3. **Time-Trial — nur J2 „Die Live-Ampel"** (`docs/design/time-trial-nachtkonzept-03-10.md`
   Abschnitt 3.3). **J1 (Startfolge umkehren) ist NICHT gebaut** — Chris hat es abgelehnt („So
   lassen"), die Startfolge ist unveraendert. Gebaut, Klasse A, ohne Schalter direkt aktiv: stille
   Messpunkte alle 10 % als **eigenes** Feld `ampelPunkte`/`u.mp` (nicht in `zwischenzeiten` —
   Endstand-Spalten und ZZ-Toene bleiben unveraendert), Ampel im Fokus-Panel (grün/rot gegen die
   Messpunktzeit des Hot-Seat-Halters, vor dem ersten Zieleinlauf gegen die Bestzeit im Feld),
   Ticker nur bei Kipppunkten (Farbwechsel, mit Gelaendegrund „der Berg kostet" / „die Abfahrt
   bringt es"), Regie-Automatik auf den Fahrer innerhalb 3 % des Hot Seats mit 4 s
   Mindestverweildauer. Neue Sonde: `ttAmpelProbe` (spielt die Ampel in echter Zeitfolge nach).

   **Bit-identisch:** Rohdaten-Hash time-trial `6ba2652ef3e4` vor und nach (rho 0,923 / Saison
   0,902, n=24), ebenso spurt und staffel. Die Messpunkte schreiben nur `u.mp` (Uebergangszeit
   im Tick interpoliert), nichts davon fliesst in `tempoVon()`/`wert()` zurueck, kein `rr()`.
   **Dramaturgie wie vorhergesagt fast stumm:** 120 Rennen (Kader-Familie × 24) — Kipppunkte je
   Rennen Median **1** (Papier 1), P90 5 (Papier 4), 46 % der Rennen ganz ohne Kipppunkt;
   Hot-Seat-Wechsel Median 0. Das ist der bekannte und akzeptierte Befund „J2 ohne J1 ist die
   Erzaehlung ohne die Reihenfolge"; die Regie findet ohne J1 kaum Kandidaten innerhalb 3 %
   und bleibt in der Sichtprobe bei der Startnummernfolge. Sichtprobe: Ampel erscheint im Panel
   („● ROT +17,8 s gegen Bestzeit bei 80 %", danach „gegen Hot Seat"), keine Seitenfehler.

4. **Isolationsnachweis ueber alle zwanzig.** Endstand dieses Arbeitsbaums (alle drei Pakete,
   Schalter aus) gegen `main` `e0225175`: der SHA-1 der kompletten `disziplinProbe`-Rohdaten
   (jeder Teilnehmer, jede Eignung, jeder Wert, jede Etappe) ist fuer **alle zwanzig**
   Disziplinen identisch (n=4 je Paarung, fuenf Paarungen; bei n=24 zusaetzlich fuer spurt,
   time-trial, takeshis-castle, climbing und staffel). Ein Hash-Vergleich ist strenger als ein
   rho-Vergleich — er wuerde schon eine einzige verschobene Nachkommastelle zeigen. Die volle
   n=24-Runde ueber alle zwanzig wurde zweimal gestartet und abgebrochen: die Maschine lief mit
   Last ~20 auf 4 Kernen (parallele Messlaeufe anderer Sitzungen), TDM allein brauchte bei n=4
   sechs Minuten. Ohne Schalter sind die Bahn-Rennen ausserdem strukturell unberuehrt: jede neue
   Zeile haengt an Feldern (`u.haltung`, `u.marke`, `u.kriechK`, `u.jokerIdx`), die nur der
   QA-Einstieg vergibt, bzw. an `u.mp`, das nie zurueckgelesen wird.

---

**Sechzehnter Nachtrag 04.10. (Tennis) — nur der abgeschwaechte Druckmesser (T-N1, Klasse A\*),
die Kernmechanik bleibt `vorteil`.** Chris hat die Tennis-Kernmechanik aus dem Nachtkonzept
(`docs/design/tennis-nachtkonzept-03-10.md`, **T-N2 „Rennen bis 7" als Platzentscheider mit
Clutch-/Momentum-Termen**) ausdruecklich **abgelehnt — das gilt weiterhin**. Gebaut wurde deshalb
weder T-N2 noch das volle T-N1 (eine `a:b`-Tafel ueber ein Rennen, das nicht entscheidet, waere
genau der Widerspruch, den Fechten mit F1 beseitigt hat), sondern nur die im Papier (3.1, Absatz
„rho/Pp", und Frage 1 in Abschnitt 6) als „schwaecher, aber moeglich" beschriebene Fassung im
heutigen Format:

- **Siegchance und Wichtigkeit ueber die verbleibenden Runden** (`tennisDruckStand()` in
  `battle-mode.engine.js`): symmetrisches Modell, Rundendifferenz ~ N(0, 30²), analytisch statt
  Monte-Carlo (kein Zufall, kein `rr()`). Sigma 30 ist an 720 echten Plaetzen nachgemessen
  (Rauschen innerhalb eines Platzes 29,4; Gesamtstreuung 36,5, davon Staerke-Drift 21,6).
  Wichtigkeit nach Morris = erwartete Siegchance nach gewonnener minus nach verlorener naechster
  Runde. Gelesen wird nur der von BEIDEN Seiten enthuellte Stand — spoilerfrei.
- **Banner nach Wichtigkeit statt nach Ereignis**, Schwellen am echten `vorteil`-Verlauf
  nachgerechnet (nicht aus der Rennen-bis-13-Tabelle uebertragen): MATCHBALL (Fuehrender kaeme
  mit der naechsten Runde auf ≥ 95 %, faellt mit einer verlorenen auf ≤ 80 %; ~1,2 je
  Mannschaftskampf, nur Runde 7–10), ABGEWEHRT (~0,3 je Kampf), ENTSCHEIDUNGSPUNKT (letzte Runde,
  Wichtigkeit ≥ 0,5; ~0,5 je Kampf), COMEBACK (Sieger lag bei ≤ 15 %; ~0,26 je Kampf). Die
  naheliegende Schwelle „Siegchance > 90 %" taugt in diesem Format NICHT als Matchball: sie wird
  in 91 % aller Plaetze ueberschritten, meist schon in Runde 2–5.
- **Ticker-Dosis aus der Wichtigkeit:** eigene Zeile nur fuer Runden mit Wichtigkeit ≥ 0,30,
  Fuehrungswechsel/BREAK nur dort als Banner, eine Druck-Uebersicht je Runde. Nebenbefund: die
  Ballwechsel-Zeilen gaben immer ein `kind` mit und landeten deshalb trotz Stufe „routine" alle
  im sichtbaren Ticker (vorher 145 Zeilen in 1:02 = 140/min). Nachher 20 Zeilen (19,4/min) im
  Ticker, alles Uebrige im Protokoll — Zielband ≤ 30 erreicht.
- **Spannungsleiste je Platz** (Fuellstand in der Mannschafts-Leiste = Wichtigkeit der naechsten
  Runde) und die Siegchance des Fokus-Platzes in der Kopfzeile.

**`vorteil`-System unveraendert:** `u.summe`, `vorteil`, `verlauf`, `runden[]`, Punktevergabe,
`punktGewinner`/Aufschlag (`TENNIS_AUFSCHLAG_H`, Tiebreak-Wechselregel) und der Platzsieger
(`u.vorteil>0`) sind bit-identisch — nachgewiesen auf Rundenebene (120 Spiele, voller
`TEILNEHMER`-Dump), im Produktionspfad `spieleBuehneDuell("tennis")` (200 Spiele, `seiten` +
`boxscore`) und mit den Abnahmesonden (s. Tabelle). Kein Feature-Flag noetig.

| Sonde (vorher = Engine aus `HEAD`, nachher = dieser Stand, je eigener Spiegelbaum) | vorher | nachher |
|---|---:|---:|
| `miss-alle-disziplinen.mjs 24`, Tennis rho je Spiel / Saison (Median, Spannweite) | 0,813 (0,199) / 0,944 | 0,813 (0,199) / 0,944 |
| `miss-alle-disziplinen.mjs 24`, alle zwanzig Disziplinen | — | Ausgabe zeichengleich (`diff` leer) |
| `messe-arena-einfluss.mjs tennis 48`, Strom 1 / `--saat-versatz=10000000` | 6,9 / 4,4 Pp | 6,9 / 4,4 Pp (Attributvektoren zeichengleich) |
| `miss-ticker-dichte.mjs tennis` (sichtbarer Ticker) | 145 Zeilen, 140/min | 20 Zeilen, 19,4/min |

(Die im Nachtkonzept zitierten Pp 9,8 / 6,2 stammen aus PR #1135; der heutige `main`-Stand misst
6,9 / 4,4 — beides weit unter 25, und von dieser Aenderung unberuehrt.)

**Ehrlich:** das ist deutlich weniger Drama als das abgelehnte Rennen bis 7 (Papier: ~5
„abgewehrt" je Kampf). Die meisten Plaetze sind im Summenformat frueh strukturell entschieden
(nur 6 % enden innerhalb ±20 Punkte); in einem von fuenf Sichtpruefungs-Spielen kam gar kein
Druckmesser-Banner, nur die Uebersichtszeilen. Der Druckmesser zeigt das jetzt, statt es zu
ueberschreien.

**Fuenfzehnter Nachtrag 02.10. — reine Doku-Pflege: Staffel-Pp bei n=48 bestaetigt, Breaking-Pp
nach dem Speicherleck-Fix neu gemessen.** Zwei offene Positionen aus fruaheren Nachtraegen
nachgezogen, keine Code-Aenderung in `battle-mode.engine.js`.

1. **Staffel.** Der Elfte-Nachtrag-Tabellenwert (60,4 Pp bei n=24, "strukturell unsicher", weil
   das Skript fuer sechs an einem Teamergebnis haengende Laeufer selbst n=144 empfiehlt) ist
   ueberholt: PR #1109 (Bahn-Alternativ-Rechner, 01.10., reine Endstand-Anzeige, kein Rezept
   beruehrt) hat **61,9 Pp bei n=48** gemessen und als bit-identisch zum Vorher-Stand bestaetigt
   (`node scripts/messe-arena-einfluss.mjs staffel 48`, unabhaengig in dieser Runde erneut
   nachgerechnet: exakt 61,9 Pp, gleicher Attributvektor). Status bleibt **VERLETZT** — die Zahl
   ist jetzt nur nicht mehr unbestaetigt. Die vom Skript fuer Staffel empfohlene n=144-Messung
   (zwei unabhaengige Saatstroeme) bleibt eine offene Position fuer eine kuenftige
   Staffel-Kalibrierrunde; dieser Nachtrag ist reine Bestandsaufnahme, kein Rezept wurde
   angefasst.

2. **Breaking.** Seit PR #1092 (B0, 01.10.) ist das Speicherleck im Messskript selbst behoben
   (`AudioContext`/`setTimeout` liefen im Messpfad unbegrenzt mit und trieben den Chrome-Renderer
   in den Cgroup-OOM-Kill ab `n≥12`) — Breaking laeuft seitdem bei n=48 glatt durch, keine
   Engine-Aenderung. Frisch gemessen in dieser Runde auf dem aktuellen Stand (der die Breaking-
   Gauntlet-Mechanik aus PR #1097, 01.10., bereits enthaelt):
   - `node scripts/messe-arena-einfluss.mjs breaking 48` → **14,3 Pp** (296 s, keine
     Seitenfehler) — bit-identisch zur Zahl aus PR #1097.
   - `node scripts/messe-arena-einfluss-zweiter-saatstamm.mjs breaking 48` → **13,9 Pp**,
     deckungsgleich mit dem zweiten Saatstrom aus PR #1097 (identisches Skript, identischer
     Default-Versatz, Engine seit PR #1097 fuer Breaking unveraendert — bestaetigt per
     `git log` ueber `public/mockups/battle-mode.engine.js` seit `eb583702`).

   **Beide Werte liegen klar unter der 25-Pp-Schranke — Breaking besteht die Pp-Pflichtpruefung
   bei n=48 ueber zwei unabhaengige Saatstroeme.** Kein Hinweis auf eine notwendige
   Kalibrierrunde; anders als bei Gewichtheben/Climbing ist hier **keine** Folgeaufgabe noetig.
   Die alte, in diesem Dokument zwischenzeitlich kursierende n=1/n=2-Zeile (13,9/14,9) und die
   noch aeltere n=12-Vorher-Messung (26,8, Neunter Nachtrag, vor dem Gauntlet-Umbau) sind damit
   endgueltig durch die n=48-Zweistrom-Messung ersetzt. Hockey und TDM sind von diesem
   Speicherleck-Fix **nicht** betroffen (ihr OOM sitzt an anderer Stelle, s.u.) und bleiben bei
   kleinem `n` offen.

**Vierzehnter Nachtrag 01.10. — Climbing-Kalibrierrunde, von ABNAHME_OFFEN zurueck zu
„bestanden" mit Puffer.** Opus hatte Climbing nach dem Mutator-Feature (Dreizehnter Nachtrag)
als Validitaetsproblem markiert (`ABNAHME_OFFEN` in `scripts/pruefe-rangtreue-schranke.mjs`):
0,814 ohne Mutator, 0,791 mit — unter der 0,80-Schranke mit praktisch null Puffer, und zwar
bereits vor dem Mutator ein latentes Problem. **Diagnose:** `gehoben()` hebt bei einem
Mutator-Treffer alle zwoelf Rohattribute um einen FLACHEN, eignungsunabhaengigen Betrag
(+3,5/+7 je Treffer, ~18 % der Teilnehmer). Climbings Paarungen liegen oft nur 5-15
Eignungspunkte auseinander — ein Mutator-Treffer ist dafuer oft groesser als der ganze
Eignungsabstand der Paarung und kippt die Reihenfolge. Ursache war nicht der (projektweit
gleiche, hier nicht angefasste) Mutator, sondern dass zu wenig vom echten Eignungsunterschied
ueberhaupt in der Kletterzeit ankam. **Fix (ausschliesslich `BAHN_ART.climbing` in
`public/mockups/battle-mode.engine.js`):** `tempoSpanne` (der Kanal, ueber den ENDTEMPO — nahezu
matrixtreu seit dem Climbing-PR-2-Pp-Fix — die gesamte Kletterzeit traegt) von 0,80 auf 2,20
angehoben; `zeitlimit` von 16,3 auf 10,6 Sim-s nachgezogen, um den 40-55-%-Top-out-Korridor aus
dem Gegencheck zu halten (neu: 44,4 % bei k=1,29, fast exakt wie die urspruengliche 44,8-%-
Eichung). **Gemessen** (kaderfest, live-save-Kaderfamilie, n=24, Mutatoren „je-spiel" wie im
Spiel, vier unabhaengige Saatstroeme): rho je Spiel 0,828/0,835/0,837/0,856, Mittel **0,839**
(vorher 0,791/0,796/0,791/0,807, Mittel 0,796) — die zuvor schwaechste Paarung
(„coldsteel-direlegion") stieg von 0,66-0,70 auf 0,776. Pp **14,2/11,1** ueber zwei unabhaengige
Saatstroeme (vorher 16,4/16,9) — die Aenderung hat die Pp-Abweichung VERBESSERT statt
verschlechtert, weil ENDTEMPO der Kanal ist, der der Matrix ohnehin am naechsten liegt. Die
uebrigen vier Bahn-Disziplinen (Spurt, Staffel, Time-Trial, Takeshi's Castle) bleiben
bit-identisch (nachgemessen gegen die bestehende Basislinie). Climbing ist aus `ABNAHME_OFFEN`
entfernt, die Basislinie fuer Climbing in `data/generated/rangtreue-basislinie.json` von Hand
nachgezogen (das Baubauskript ueberschreibt beim Aufruf mit nur einer Disziplin die GANZE Datei,
s. dessen eigener Kopfkommentar — deshalb Handpflege statt Skriptlauf).

**Dreizehnter Nachtrag 29.09. — Mutator organisch (Battle-Modus), rho-Probe misst jetzt mit
Mutatoren.** Seit `docs/design/mutator-trait-organische-performance-konzept-29-09.md` (Abschnitt 11)
zieht `disziplinProbe` je Spiel einen Mutator-Wurf wie im Spiel (Standard `mutatoren:"je-spiel"`,
+3,5 auf jedes Attribut je Treffer, rho gegen die Eignung **ohne** Mutator); `einflussVon` zieht je
Lauf gepaart. Neumessung `miss-alle-disziplinen.mjs 24` (vorher = `main` direkt davor): Time-Trial
0,929→0,923, Speed-Schach 0,906→0,898, Spurt 0,906→0,880, Staffel 0,899→0,898, Eiskunstlauf
0,878→0,866, Takeshi 0,874→0,871, Wettessen 0,872→0,866, Showcase 0,845→0,835, Gewichtheben
0,843→0,836, Breaking 0,833→0,808, Fechten 0,832→0,860, Tennis 0,827→0,813, Football 0,818→0,814,
**Climbing 0,814→0,791**, Basketball 0,769→0,756, I-Spy 0,756→0,750, Hockey 0,686→0,640, TDM
0,306→0,404, Battlefield 0,392→0,399, Mini-DM 0,394→0,321. Gepaart über sechs Saatsätze liegt
Climbing ohne Mutator bei 0,808, mit bei 0,801 (Δ −0,007) — der Einzelsatz überzeichnet; Climbing
steht auf der Schranke (Konzeptdokument 11.3/11.4). Pp: s. dort, Abschnitt 11.3.

**Zwoelfter Nachtrag 26.09. (Abend) — komplette rho-Neumessung nach 13 gemergten PRs, erste
vollstaendige Pp-Abweichungs-Sondierung ueber alle zwanzig Disziplinen.** Ein Container-Neustart
hatte mehrere zuvor laufende Hintergrundmessungen unterbrochen; dieser Nachtrag setzt sie fort,
ohne bereits gesicherte Werte erneut zu messen.

**Teil 1 — rho je Spiel, alle zwanzig Disziplinen frisch gezogen** (`node
scripts/miss-alle-disziplinen.mjs 24`, kaderfest, live-save-Kaderfamilie, nach den heute
gemergten PRs #1024–#1036: Broadcast Runde 2, Tennis/Fechten-Nahansicht, Basketball-Rollen/
Ballpose, Hockey-T1, TDM-Respawn-Format-Fix, Breaking-Attribution-Doku, Climbing-PR2,
TDM-Cast-Reset, Fechten-F1, Eiskunstlauf-E0, Bahn-Puste-Fix, WAGNIS-Risiko-Fix). Abschnitt 1 und
5b sind entsprechend nachgezogen. **Vierzehn bestehen, zwei sind knapp, vier fallen durch**
(vorher zwoelf/zwei/sechs, s. Sechster Nachtrag).

Der auffaelligste Sprung ist **Football**: von „durchgefallen" (0,516, Achter Nachtrag 15.09.)
auf „bestanden" (0,818). Das ist **keine heutige Codeaenderung** — die 0,516 war seit dem
15.09. nie neu gezogen worden, waehrend Football laengst hoeher lag; keine PR der heutigen Runde
fasst Football an, und PR #1037 (Uhr/Spielstand, s.u.) ist ausdruecklich nicht gemergt. **I-Spy**
ruecke von 0,684 auf 0,756 und von „durchgefallen" auf „knapp" — dieselbe Art Dokulücke, kleiner:
Abschnitt 7 (26.09., I-Spy-P1-Prototyp) zitierte schon vorher 0,756 als aktuellen Stand. Beide
Faelle sind eine Mahnung an das Dokument selbst, nicht an die Mechanik: eine Tabelle, die nur bei
Bedarf einzelne Zeilen nachzieht, veraltet leise.

**Climbing** wechselt durch PR 2 (26.09., Griffarten/Balance/Zeitlimit kalibriert) von „knapp"
zurueck zu „bestanden" (0,790 → 0,814) — der einzige ECHTE Bucket-Wechsel aus einer heutigen
Codeaenderung. Alle uebrigen Bewegungen liegen im Rahmen des bekannten Kaderrauschens oder aus
dem geteilten Chassis-Code der heutigen PRs.

**Teil 2 — erste vollstaendige Pp-Abweichungs-Sondierung ueber alle zwanzig Disziplinen.**
CLAUDE.md (Abschnitt „Die Eignungsmatrix ist gesperrt", 21.09.) macht die Pp-Abweichung
(Budget-Methode, `scripts/messe-arena-einfluss.mjs`) zur Pflichtpruefung fuer jede Disziplin —
bislang wurde sie nur einzeln gemessen, wenn ein Rezept ohnehin umgebaut wurde (Time-Trial,
Breaking, Gewichtheben, Climbing). Dieser Nachtrag ist der erste Versuch, alle zwanzig
durchzumessen, gegen die unveraenderte, gesperrte Matrix, Ziel ≤ 25 Pp:

| Disziplin | Pp | n | Status |
|---|---:|---|---|
| Spurt | 11,4 | 24 | bestanden |
| I-Spy | 13,6 | 12 (n=24 zweimal an Chromium-Abstuerzen gescheitert, s.u.) | bestanden |
| Wettessen | 13,6 / 14,7 | 48, 2 Saatstroeme | bestanden |
| Breaking | 14,3 / 13,9 | 48, 2 Saatstroeme (Speicherleck behoben, s. Fuenfzehnter Nachtrag) | bestanden |
| Climbing | 16,4 / 16,9 | 24, 2 Saatstroeme | bestanden |
| Speed-Schach | 17,3 / 18,3 | 48, 2 Saatstroeme | bestanden |
| Eiskunstlauf | 20,2 / 20,2 | 48, 2 Saatstroeme | bestanden |
| Time-Trial | 22,8 | 24 | bestanden (nah an der Schranke) |
| Showcase | 28,4 / 29,3 | 48, 2 Saatstroeme | VERLETZT |
| Gewichtheben | 29,1 | 24 | VERLETZT (neu, s.u. — Regression) |
| Basketball | 33,4 | 24 | VERLETZT (neu entdeckt) |
| Takeshi's Castle | 36,4 | 24 (Kopfzahl vor Timeout geretttet, Detailtabelle fehlt) | VERLETZT |
| Hockey | 38,5 / 81,5 | 24, 2 Saatstroeme (Sechsundzwanzigster Nachtrag 25.10., Messsonden-Leak behoben) | VERLETZT |
| Fechten | 40,6 / 42,1 | 48, 2 Saatstroeme | VERLETZT |
| Football | 47,3 | 24 (identisch mit PR #1037s eigenem Basiswert) | VERLETZT |
| TDM | 51,4 | 2 (n=6/24 an OOM-Abstuerzen gescheitert, s.u.) | VERLETZT, Zahl sehr klein |
| Tennis | 53,9 / 56,4 | 48, 2 Saatstroeme | VERLETZT |
| Battlefield | 54 | 24 | VERLETZT |
| Staffel | 61,9 | 48 (PR #1109 bit-identisch bestaetigt, s. Fuenfzehnter Nachtrag) | VERLETZT, klar verletzt |
| Mini-DM | 115 → 55,6 / 43,9 (07.10., P1, n=12, 2 Saatstroeme; vorher am selben n 77,9 / 85,2) | 24 / 12 | VERLETZT, aber deutlich kleiner |

**Ursachen, wo bekannt:**
- **Fechten/Tennis/Showcase:** der WAGNIS-Fix (PR #1036, 26.09., generischer Auftritt-Risiko-Block
  fuer alle Buehnen-Disziplinen) deckte vorbestehende Rezept-Luecken auf, die nie gegen Pp
  geprueft worden waren — dieselbe Art Luecke wie bei Gewichtheben/Breaking/Tennis vor deren
  eigenen frueheren Nachzieh-Korrekturen (s. Abschnitt 5b), nur diesmal zum ersten Mal an der
  Pp-Zahl sichtbar statt am rho.
- **Gewichtheben:** dieselbe Ursache trifft vermutlich auch hier zu — die fruehere Messung
  (Fuenfter/Sechster Nachtrag, `HEBEN_TAGESMAX_ANSAGE_K`-Umbau) hatte Pp bei 17,3 (n=48)
  eingefahren; die heutige 29,1 (n=24) ist eine spuerbare Verschlechterung. Gewichtheben laeuft
  wie Fechten/Tennis/Showcase ueber den generischen `BUEHNE_ART`-Auftritt-Block, den der
  WAGNIS-Fix heute angefasst hat — plausibelste, aber noch nicht isoliert bestaetigte Ursache;
  eine dedizierte Nachmessung mit/ohne WAGNIS-Fix steht aus.
- **Basketball:** neu entdeckt, nie zuvor dokumentiert — speed (20,1 % gemessen gegen 10 Pp
  Matrixgewicht) und torment (12,1 % gegen 6 Pp) sind ueberrepraesentiert, spirit (17,8 % gegen
  22 Pp) und awareness (9,1 % gegen 14 Pp) sind untergewichtet.
- **Football:** sechs der zwoelf Matrixattribute (awareness, will, spirit, intelligence,
  charisma, stamina) werden von `feldspielWert()` fuer Football mechanisch gar nicht gelesen
  (0–0,7 % gemessener Anteil gegen 3–8 Pp Matrixgewicht) — bestaetigt identisch mit PR #1037s
  eigener Diagnose. Kein Ein-Zeilen-Fix: braucht die dort skizzierte P2–P4-Rezeptrunde (die
  sechs fehlenden Attribute an echte Kanaele binden), PR #1037 selbst bleibt deshalb bewusst
  zurueckgestellt.
- **Staffel/Takeshi's Castle:** beide zum ersten Mal durchgemessen, beide neu entdeckt. Staffels
  Zahl ist strukturell unsicher — dasselbe Verlaesslichkeitsproblem wie bei der rho-Messung:
  sechs Laeufer teilen sich ein Team-Ergebnis, das Skript empfiehlt selbst n=144 statt n=24
  (`messe-arena-einfluss.mjs`-Kommentar zu `VORGABE.staffel`); diese Runde hatte dafuer keine
  Zeit mehr, s. „Was diese Runde nicht geschafft hat" unten. **Nachtrag 02.10. (PR #1109,
  Bahn-Alternativ-Rechner):** bei n=48 bit-identisch bestaetigt (61,9 Pp, vorher/nachher gleich,
  s. Fuenfzehnter Nachtrag) — die Zahl ist damit nicht mehr „strukturell unsicher" im Sinne von
  „unbestaetigt", bleibt aber klar ueber der 25-Pp-Schranke; die vom Skript empfohlene
  n=144-Messung steht fuer eine kuenftige Kalibrierrunde weiter offen.
- **TDM/Mini-DM/Battlefield:** dieselbe seit Monaten bekannte Ursache wie bei der niedrigen
  rho dieser drei (Abschnitt 5 Punkt 1) — Zielwahl ist Geometrie statt Bedrohung, nicht an der
  Eignung ausgerichtet. Mini-DMs 115 Pp ist die mit Abstand deutlichste Verletzung im gesamten
  Feld.
- **Hockey/Breaking/TDM — technischer Nebenbefund, kein Rezeptbefund:** alle drei liessen sich
  bei `n≥12` (Hockey, TDM) bzw. `n≥12` (Breaking) reproduzierbar nicht messen — der
  Playwright-Chromium-Prozess stirbt mit `page.evaluate: Target page, context or browser has
  been closed`. Fuer Breaking und TDM bestaetigt `dmesg` einen echten Cgroup-OOM-Kill des
  Chrome-Prozesses bei rund 13,5–13,7 GB RSS, unabhaengig davon, ob gleichzeitig andere
  Messungen liefen — bei Breaking stieg das schon zwischen n=2 (16 s, erfolgreich) und n=12
  (OOM) sprunghaft an. Das riecht nach einem echten Speicherleck in der jeweiligen
  Simulationsschleife (Gauntlet-Kette bei Breaking, Team-Kampf-Loop bei TDM), nicht nach
  gewoehnlichem Sandbox-Rauschen — ein eigener Befund fuer eine kommende Runde, hier nur
  dokumentiert, nicht verfolgt. Die gemeldeten Pp-Werte fuer diese drei stammen deshalb aus
  bewusst kleinen `n` (1–6) und sind entsprechend weniger belastbar als die uebrigen Zeilen.
  **Nachtrag 02.10.:** fuer Breaking ist das inzwischen behoben (PR #1092/B0, echtes
  WebAudio-/Timer-Speicherleck im Messskript selbst, keine Engine-Aenderung) — n=48 laeuft seitdem
  glatt durch, s. Fuenfzehnter Nachtrag. Hockey und TDM sind von diesem Fix unberuehrt (ihr Leck
  sitzt an anderer Stelle) und bleiben offen. **Nachtrag 25.10. (Task #195, Sechsundzwanzigster
  Nachtrag oben):** fuer Hockey ist das inzwischen ebenfalls behoben — eigenes DOM-Leck in der
  Messsonde (`#protokoll` ungedeckelt ohne `stumm`), nicht dasselbe Leck wie bei Breaking. n=24
  mit zwei Saatstroemen laeuft seitdem glatt durch. TDM bleibt unberuehrt und offen.

**Was diese Runde nicht geschafft hat:** die von Chris/CLAUDE.md gewuenschte Staffel-Nachmessung
bei n=144 (fuer eine belastbare Pp-Zahl statt der strukturell unsicheren n=24-60,4) — bei der
Gesamtlaufzeit dieser Runde (Hockey/TDM/Breaking brauchten je mehrere Anlaeufe) war dafuer keine
Zeit mehr; das bleibt fuer die naechste Runde offen. **Nachtrag 02.10.:** eine n=48-Messung kam
stattdessen ueber PR #1109 (Bahn-Alternativ-Rechner) nebenbei zustande und bestaetigte den Wert
bit-identisch bei 61,9 Pp (s. Fuenfzehnter Nachtrag) — die volle n=144-Messung bleibt trotzdem
eine offene Position.

**Was diese Runde NICHT ist:** eine Reparaturrunde. Kein Rezept wurde angefasst, die gesperrte
Matrix bleibt unveraendert. Jede Pp-Verletzung oben ist ab jetzt eine offene Position fuer die
naechste dedizierte Budget-Methode-Runde der jeweiligen Disziplin — genau wie es CLAUDE.md seit
dem 21.09. fuer jede Disziplin verlangt.

**Elfter Nachtrag 23.09. — Time-Trial: Pp-Abweichung auf Rezept-Ebene behoben.** TECHNIK/WUCHT
standen seit dem K5-Hindernisse-Umbau (07.09., `hindernisse:[]`) bei 0 % gemessenem Einfluss —
der Huerden-Sturz-Zweig in `stepSpurt()`, ihr einziger Leser, laeuft seither nie mehr, obwohl
die gesperrte Matrix ihnen 25 Pp (Dexterity ueber TECHNIK) bzw. 3 Pp (Torment ueber WUCHT)
zuweist. Baseline **68,7 Pp** (`messe-arena-einfluss.mjs time-trial 48`) — die hoechste aller
zwanzig Disziplinen. Fuenf Kalibrierschritte, ausschliesslich im Rezept
(`BAHN_ART["time-trial"]`, `public/mockups/battle-mode.engine.js`), Matrix unangetastet: (1)
`kurveSkill` liest TECHNIK statt WENDIGKEIT (Kurve ist die technischere Gelaendeart), (2) WUCHT
bekommt einen Nebenweg im Steigungs-Kanal (`bergNebenSkill`/`bergNebenAnteil`, Primaerweg bleibt
ENDTEMPO — dasselbe Primaer-/Nebenweg-Muster, das Chris am 21.09. fuer I-Spy eingefuehrt und
ausdruecklich fuers Gesamtprojekt verallgemeinert hat), (3) ANTRITT/ENDTEMPO/STEHEN verlieren
Speed/Stamina-Anteile zugunsten von Dexterity/Awareness, (4) `bergNebenAnteil` 0,30→0,40, (5)
neuer, streckenweiter (zonen-unabhaengiger) achter Rezept-Eintrag GESPUER
({dexterity:58,awareness:42}) in einem neuen `tempoVon()`-Faktor, weil TECHNIK/WENDIGKEIT/WUCHT
nur an den Gelaendezonen (~45 % der Strecke) wirken, Speed/Stamina ueber ANTRITT/ENDTEMPO/STEHEN
aber die GANZE Strecke abdeckten.

**Ergebnis, drei unabhaengige Saatstroeme:** 68,7 → 66,4/67,0 (Schritt 1 allein) → 38,0/34,6
(Schritte 1-3) → 35,3 (Schritt 4, einfach gemessen) → **17,8/18,1/19,4 Pp** (voller Fix,
`n=48`, PR-eigene Straenge plus ein dritter, unabhaengiger Reviewer-Strang) — klar unter der
25er-Schranke. Groesster Restausschlag durchgaengig Stamina (+6,7 bis +7,4), vermutlich ueber
die Ermuedungs-/Reservenlogik `KRAFT_VON`/`pusteRegen` (liest STEHEN+ROBUST, beide
stamina-lastig) — nicht behoben, weil die Schranke bereits erreicht ist. Rangtreue
(`miss-alle-disziplinen.mjs 24 time-trial`, kaderfest): **rho je Spiel 0,929, Saison 0,902**
(vorher 0,828/0,832) — deutlich verbessert, kein Zielkonflikt. Isolationsmessung bestaetigt: die
uebrigen drei Bahn-Chassis (spurt, staffel, takeshis-castle, climbing) bit-identisch
unveraendert, da `kurveSkill`/`bergNebenSkill`/`bergNebenAnteil`/`gespuerSkill`/`gespuerGrad`
ausschliesslich bei `time-trial` gesetzt sind. `data/generated/time-trial-pps-referenz.json`
neu gezogen (nur Provenienz, Werte rein rangpunktebasiert unveraendert).

**Zehnter Nachtrag 23.09. — Breaking-Gauntlet: Pp-Abweichung nachgezogen.** Fortsetzung des
Neunten Nachtrags direkt darunter: die dort offene Nachmessung wurde jetzt geholt (`n=4`, zwei
unabhaengige Saatstaemme — Standardseeds und der im Handbuch 3.2 dokumentierte Alternativseed
`zieheFormkarten(20260824+i·15485863)/M.bau(4241+i·32452843)`, gegen eine unveraenderte Kopie
des Motors gemessen, um die Produktionsdatei nicht anzufassen): **14,2 Pp / 15,7 Pp**, beide
deutlich unter der 25er-Schranke aus CLAUDE.md. `n=4` ist bewusst klein (dieselbe
Sandbox-Rechenlast wie im Neunten Nachtrag beschrieben liess n=12 und n=24 je nach >15 Minuten
ohne Ergebnis abbrechen) und liest laut Handbuch 3.2 eher niedriger als der wahre Wert — bei
einem Abstand von 9-11 Pp zur Schranke ist das Ergebnis trotzdem belastbar genug, um es nicht
erneut auf eine grosse Messung zu vertagen.

Der Fix sitzt ausschliesslich im Rezept (`BUEHNE_ART.breaking.rezept`,
`public/mockups/battle-mode.engine.js`), NICHT in der Eignungsmatrix (bleibt gesperrt) und NICHT
in `gauntletRunde()`s Koeffizienten. Ursache war, dass TECHNIK/NERVEN (die beiden
erfolgschance-speisenden Kanaele) nicht nur ueber ihren Formel-Koeffizienten wirken, sondern
zusaetzlich ueber die Ueberlebensdauer im Gauntlet verstaerkt werden — Wille sass vor dem Fix in
FUENF der sieben Kanaele (darunter beiden erfolgsgebundenen) und nahm sich dadurch mehr als
seinen Matrixanteil (28 von 100). Drei Kalibrierrunden (voller Kommentar an
`BUEHNE_ART.breaking` im Code) verteilten die Kanaele neu: jedes Attribut sitzt jetzt in
hoechstens einem der beiden erfolgsgebundenen Kanaele, GRUNDLAGE/PUBLIKUM (die immer wirkenden,
nicht verstaerkten Kanaele) sind proportional zur Matrix gesetzt. Rangtreue nachgemessen
(`miss-alle-disziplinen.mjs 24 breaking`, kaderfest): **rho je Spiel 0,833** (vorher 0,820 bei
PR #1015) — innerhalb der dortigen Spannweite, also unveraendert im Rahmen des Kaderrauschens,
die Schranke bleibt bestanden. `data/generated/breaking-pps-referenz.json` neu gezogen (die
09.09.-Fassung war noch vom alten 8-Runden-Auftritt-Format vor dem Gauntlet-Umbau);
`scripts/ziehe-buehne-pps-referenz.ts` nannte dabei faelschlich `spieleBuehneAuftritt` als
aufgerufene Funktion (reine Dokumentations-Luecke seit dem Gauntlet-Umbau, `chassis`-Feld dort
diente nur der Anzeige) — auf `spieleBuehneGauntlet` korrigiert.

**Neunter Nachtrag 22.09. — Breaking wird zum Gauntlet (Chris' Vorgabe), Rangtreue neu
kalibriert.** Chris, woertlich: „breaking point faend ich vermutlich besser wenn da spieler 1
vs 1 kaempft und der sieger kaempft dann vs spieler 2 aus dem anderen team usw. so kann zb ein
starker spieler auf slot 6 noch mal richtig aufholen und spieler 4 5 und 6 vom gegner besiegen.
die HP nimmt er natuerlich mit in die folgerunde, geht also angeschlagen in die kaempfe rein,
wer uebrig bleibt scored einen punkt." Ersetzt Breakings bisherigen WERTUNG_AUFTRITT-Ablauf
(zwoelf unabhaengige Einzelauftritte, je acht feste Durchgaenge) durch eine echte Kette:
Team-Slot 1 gegen Team-Slot 1 (feste Aufstellungsreihenfolge), der Sieger bleibt MIT seinem
aktuellen HP-Stand im Ring und tritt gegen den naechsten Kaempfer des Verliererteams an, bis ein
Team komplett aufgebraucht ist — `gauntlet:true` (`BUEHNE_ART.breaking`, `baueGauntlet()`,
`public/mockups/battle-mode.engine.js`). Rezept/Attribut-Kanaele bleiben WOERTLICH unveraendert
(dieselbe Ertragende-Formel wie im alten Block, nur oefter durchlaufen); die Eignungsmatrix wird
nicht angefasst.

**Kalibrierrunde, weil der erste Anlauf rho unter die Schranke druecken liess.** Bei
`GAUNTLET_HP_MAX:100` fiel rho je Spiel kaderfest auf 0,707 (von 0,869 vorher), obwohl die
Saisonzahl kaum bewegte (0,935 vs. 0,951) — nach `rho(Spiel)=rho(Saison)*Wurzel(Verlaesslichkeit)`
ein reines Verlaesslichkeitsproblem: ein einzelnes Duell entschied nach durchschnittlich 6-8
Zuegen, kurz genug, dass ein einziger ungluecklicher Fehlschlag einen eigentlich staerkeren
Kaempfer aus der GESAMTEN Kette wirft (sein ganzer Beitrag zu `u.summe` bricht in diesem Moment
ab) — ein Gambler's-Ruin-Effekt mit zu wenigen Schritten, kein Attribut-/Rezeptproblem. Hebel:
`GAUNTLET_HP_MAX` (mehr Zuege je Duell, ohne Rezept/Formel zu beruehren) plus `rundenDauer`
0,625→0,35 (haelt die Gesamtdauer unter dem 120-s-Messfenster, s. Motor-Kommentar). Gemessen
(`miss-alle-disziplinen.mjs 24`, kaderfest): HP_MAX 100 → rho 0,707 (Spannweite 0,330, Saison
0,935/0,413); HP_MAX 200 (rundenDauer noch 0,625) → 0,774 (0,306, 0,902/0,413); HP_MAX 400 +
rundenDauer 0,35 → **0,820 (Spannweite 0,309, Saison 0,930, Spannweite 0,420) — bestanden**,
wenn auch mit spuerbar hoeherer Spannweite als die alte Auftritt-Mechanik (0,114) — ein
Gauntlet ist strukturell naeher an einem echten K.o.-Turnier (Oberraschungen sind Teil des
Formats) als an zwoelf unabhaengigen Einzelbewertungen, und das zeigt sich hier ehrlich in der
Zahl. Pp-Abweichung (`messe-arena-einfluss.mjs breaking`, Vorher-Messung n=12): 26,8 Pp (bereits
vor dem Umbau knapp ueber der 25-Schranke, unveraendert von der Rezeptkalibrierung, die Torment
in die Erfolgschance holte, s. Kommentar an `BUEHNE_ART.breaking` weiter unten) — eine
Nachmessung nach dem Umbau lief in dieser Sandbox wegen extremer, sitzungsfremder
Rechenlast (paralleler Agenten-Betrieb, `load average` zeitweise 40-75 auf vier Kernen) zweimal
(n=12, dann n=6) je über 20 Minuten, ohne fertigzuwerden, und wurde beide Male abgebrochen; s.
PR-Beschreibung für den vollen Verlauf und die Wiederholungsempfehlung. Rezept/Attribut-Kanäle
sind dabei WOERTLICH unveraendert (`gauntletRunde()` ist eine reine Extraktion derselben Formel,
s.o.) — strukturell spricht deshalb nichts fuer eine grosse Verschiebung, aber das ist eine
Vermutung, keine Messung, bis die Nachmessung nachgeholt ist. Produktionsanbindung: Breaking
wechselt von
`ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS` zu einer neuen `ARENA_BUEHNE_GAUNTLET_DISCIPLINE_IDS`/
`spieleBuehneGauntlet()` (`lib/battle/arena-headless-runner.ts`) — der Seitenstand ist jetzt eine
Ueberlebenden-Zaehlung (`u.raus`), nicht mehr eine Punktsumme, weil sonst ein Team mit mehr
rohen Punkten trotz weniger Ueberlebender haette gewinnen koennen.

**Achter Nachtrag 15.09. — Football: Anzeige/KI-Kauf auf die Spiel-Eignung umgestellt
(Fable-Entscheidung E3, `docs/pm-briefings/fable-entscheidung-e1-e2-e3-basketball-hockey-
football-10-09.md` Abschnitt 3), auf dem aktuellen `main`-Stand nachgebaut — dabei einen
echten rho-Preis unter der 0,80-Schranke gefunden.** Chris' Auftrag: "die Werte der Eignung
sind fix! Danach muss gebalanced werden und es darf nur diese Wahrheit geben." Umgesetzt in
`lib/player-generator/spiel-eignung-overrides.ts` (ein Eintrag, football, 1:1 aus dem
bisherigen `FELDSPIEL_ART.football.spielEignung`-Prototyp-Schalter): `resolveDisciplineWeight
Profile()` ist jetzt DIE EINE Gewichtsquelle fuer `p.d.football` (Kaderbildschirm/Transfermarkt/
Teamstaerke/KI-Kauf/Training/Scouting), die DB-Seed-Zeilen (`weightPct`, KI-Needs-Engine), die
Slot-Rollen-Grundprofile UND `BASIS_JE_DISC.football` im Motor — vier Konsumenten, ein und
dieselbe Tabelle, per Skript nachgerechnet (`resolveDisciplineWeightProfile`,
`disciplineWeightSeedRows`, `calculateRawDisciplineScore` und `resolveSlotRolesForDiscipline`
liefern fuer denselben Beispielspieler identische Zahlen, s. PR-Beschreibung). Die Matrix
(`official-discipline-weights.ts`) bleibt byte-identisch — Chris' Regel vom 05.09.

**Der rho-Preis, kaderfest auf dem aktuellen `main` (nach PR #924s Korridor-Refit) gemessen:**
Football stand bei rho 0,813/Spiel (0,916/Saison, bestanden) — NACH dem Override faellt das
auf **0,722/Spiel (0,832/Saison, "knapp")**, unterhalb der Schranke. Root Cause identifiziert,
nicht nur die vom 10.09. vorausgesagte "F2"-Kompression: die alten, matrix-treuen Slot-Rollen-
Texte fuer Football boosteten ueberwiegend spirit/charisma/will — Attribute, die REZEPT C
(PR #884/#924) fuer KEINEN einzigen Sub-Skill verwendet (PASSGENAUIGKEIT/LAUFKRAFT/PASSSCHUTZ/
ABWEHR_PASS/ABWEHR_LAUF/BALLSICHERHEIT/TEAMGEIST rechnen ausschliesslich aus power/health/speed/
torment/determination/dexterity/awareness/stamina/will). Der Slot-Bonus war fuer die Simulation
also groesstenteils WIRKUNGSLOS. Mit dem Override zeigen die Slot-Rollen jetzt korrekt auf
power/health/speed/torment/… — GENAU die Attribute, die Rezept C konsumiert — und die
Slot-ZUWEISUNG (die nicht 1:1 der Eignung folgt) speist damit zum ersten Mal direkt in die
tatsaechliche Ereignis-Berechnung ein. Das ist kein Implementierungsfehler dieses PRs, sondern
eine STRUKTURELLE Kopplung, die erst durch die Vereinheitlichung sichtbar wird — und die exakte
Balance-Runde, die Chris angekuendigt hat (PR #884 -> #924 brauchte zwei Runden fuer denselben
Sprung in die andere Richtung). **Empfehlung: NICHT in dieser PR beheben** (haette denselben
mehrstufigen Mess-/Kalibrierungsaufwand wie #884/#924 noetig) — Football steht ohnehin nicht in
`ARENA_RESOLVED_DISCIPLINE_IDS` (PR #924 bewusst nicht produktiv geschaltet), das
Minispiel-Risiko ist also erst beim naechsten Football-Anschluss real. Anzeige/KI-Kauf/DB-Seed
werden durch DIESE PR schon korrekt vereinheitlicht (Chris' unmittelbarer Auftrag) — die
minispiel-interne Rangtreue braucht eine eigene, dedizierte Runde vor dem naechsten
Produktiv-Anschluss. Alle anderen 19 Disziplinen kaderfest bit-identisch nachgemessen (24
Spiele, `node scripts/miss-alle-disziplinen.mjs 24`), `tsc --noEmit` gegen `origin/main` leer,
Slot-Invariante haelt (max 0,005 Pp).

**Siebter Nachtrag 14.09. — Spurt produktionsangebunden, Feldgroessen-Fund F1 behoben.**
`BAHN_ART.spurt.jeSeite` war 4, waehrend die Saison fuer jede Disziplin gleichverteilt 2..6
Laeufer je Seite wuerfelt (`buildSeasonPlayerCountByDiscipline()`) — die einzige der vier
Bahnen, bei der Motor-Feldgroesse und Saison-Maximalfeldgroesse auseinanderfielen (Opus-Review
PR #881, Fund F1). Gegen den echten Spielstand gemessen (`runArenaFixtures()`, 32 Teams, 64
Fixtures) fuehrte das in ALLEN 64 Fixtures zu einem zu kleinen Boxscore (512 statt 768
Eintraege) UND in 4 von 64 zu 4-gegen-2 statt 4-gegen-4. Fix: `jeSeite` 4 -> 6 (dieselbe
Feldgroesse wie Staffel/Takeshi's Castle/Time-Trial), plus die zwei Slots (drivephase/
photofinish), die `lib/lineups/matchday-slot-roles.ts` fuer Spurt bereits fuehrte, jetzt auch
im Motor (`scripts/generiere-arena-daten.ts`, neue `SLOT_ZAHL_UEBERSCHREIBUNG`). Kaderfest
(n=24) gemessen: rho/Spiel 0,871 → **0,894** (Spannweite 0,236 → 0,138, Saison 0,905 → 0,916)
— eine reale, aber kleine Bewegung (innerhalb der eigenen Kaderrauschen-Spannweite, s.
`docs/design/messgrundlage-kaderfest.md`), reproduzierbar auf denselben Kadern/Seeds. Die
anderen drei Bahn-Disziplinen bit-identisch nachgemessen (staffel 0,899, takeshis-castle
0,879, time-trial 0,825, climbing 0,782 — alle exakt wie vorher). Spurt steht jetzt in
`ARENA_RESOLVED_DISCIPLINE_IDS`/`ARENA_BAHN_DISCIPLINE_IDS`, PPS-Referenz gegen den
reparierten Motor neu gezogen. Dazu Teil B: `stepHuerden()` ergaenzt (fehlte als einzige der
vier Bahnen, `bahnBewegung()` wartete seit PR 0.3 explizit darauf) — die Laeufer-Sprites
hatten wie Time-Trial vor PR #908 keine eigene Bewegungspose (die globale Sprite-Uhr `t` ist
auf der Bahn immer eingefroren) und standen animatorisch still waehrend der Bewegung; jetzt
per `u.vizSchritt` (1:1 aus `stepZeitfahren()` uebertragen), rein praesentational, rho-neutral
nachgemessen. S. PR-Beschreibung fuer Details und Screenshots.

**Sechster Nachtrag 07.09. — Fechten/Eiskunstlauf/Breaking-Politur umgesetzt (Fable-Recherche
`fechten-eiskunstlauf-breaking-politur-recherche-07-09.md`), noch am selben Tag wie der Fuenfte
Nachtrag unten.** Zwei unabhaengige Befunde, zwei getrennte Aenderungen:

1. **Waffenschwung-Pose korrigiert (alle drei Disziplinen, rho-neutral).** Jede Buehne-Disziplin
   ausser Gewichtheben/Speed-Schach zeichnete beim Treffer die zufaellig zugewiesene
   Kosmetik-Waffe des Charakters (`b.waffe`), unabhaengig von der Disziplin — ein Fechter mit
   Axt-Kosmetik schwang eine Axt. Behoben nach dem bestehenden Football-Ausruestungs-Muster:
   Fechten bekommt jetzt IMMER die Schwert-Waffenebene, Eiskunstlauf und Breaking bekommen GAR
   KEINE Waffenebene mehr (die "slash"-Pose selbst bleibt, nur die Waffe verschwindet). Reine
   Zeichenaenderung, keine Zahl in `rezept`/`erfolg`/`punkte` beruehrt — Fechten bit-identisch
   nachgemessen (0,816 vorher/nachher). Showcase hat denselben Bug, ist aber bewusst NICHT
   angefasst (eine der drei live geschalteten Buehnen-Disziplinen, ausserhalb dieses Auftrags).
2. **Eiskunstlauf/Breaking: Durchgangszahl verdoppelt, Rundendauer halbiert.** Beide hatten ein
   Verlaesslichkeits-, kein Validitaetsproblem (Saisonzahl 0,944/0,937, hoeher als Fechtens
   0,888) — anders als bei Hockey (CLAUDE.md warnt dort explizit) hat `bauBuehne()` keine
   RNG-Kaskade, ein Lehrbuch-Fall fuer Spearman-Brown. `BUEHNE_ART.eiskunstlauf`: `rundenN` 6→12,
   `rundenDauer` 0,85→0,425. `BUEHNE_ART.breaking`: `rundenN` 4→8, `rundenDauer` 1,25→0,625 —
   beide halten die Gesamtdauer bei Chris' ~60-s-Ziel. Gemessen (kaderfest,
   live-save-Kaderfamilie): Eiskunstlauf **0,792 → 0,875** (n=24) / 0,887 (n=96), Breaking
   **0,804 → 0,869** (n=24) / 0,873 (n=96) — beide klar ueber der 0,85-Zielmarke, Saisonzahlen
   kaum bewegt (0,944→0,965, 0,937→0,951). Die anderen sieben Buehne-Disziplinen (darunter die
   drei produktivierten Gewichtheben/Speed-Schach/Showcase) bit-identisch nachgemessen — die
   Aenderung bleibt vollstaendig auf die beiden `BUEHNE_ART`-Eintraege plus den neuen
   disziplin-spezifischen Zeichenzweig beschraenkt. Fechten bekommt in dieser Runde bewusst
   KEINEN Rezeptumbau (0,816 bestanden, Puffer-Beobachtung bleibt fuer die naechste Runde offen,
   s. Fechten-Zeile in Abschnitt 5b).

Damit wandert Eiskunstlauf von „knapp" nach „bestanden" — das Feld steht jetzt bei **zwoelf
bestanden, zwei knapp, sechs durchgefallen** (vorher elf/drei/sechs). Tabelle und Tally in
Abschnitt 1 sowie die Eiskunstlauf-/Breaking-Zeilen in Abschnitt 5b sind aktualisiert.

**Fuenfter Nachtrag 07.09. — Tennis-Rezeptkalibrierung nachgezogen (PR #850), noch am selben
Tag wie der Vierte Nachtrag unten.** Der dort beschriebene Tennis-Fall (0,814 → 0,786,
„bestanden" → „knapp") ist behoben: eine eigene, aus Tennis' MATRIX abgeleitete
Buehnen-Rezeptkalibrierung (statt der bisherigen 1:1-Uebernahme aus dem alten Feldspiel-Rezept,
s. Tennis-Zeile in Abschnitt 5b) hebt Tennis kaderfest auf **0,825** (Saison 0,839) — wieder
klar ueber der 0,80-Schranke, mit rund 0,025 Puffer gegenueber dem eigenen Kaderrauschen
(Spannweite ~0,21). Die anderen acht Buehnen-Disziplinen (darunter die drei produktivierten
Gewichtheben/Speed-Schach/Showcase) sind bit-identisch nachgemessen — die Aenderung bleibt
vollstaendig auf `BUEHNE_ART.tennis.rezept` beschraenkt, nichts leckt in den gemeinsamen
Buehnen-Code. Tabelle und Bilanz unten sind entsprechend aktualisiert.

Damit aendert die Kombination aus Viertem und Fuenftem Nachtrag **netto keine einzige
Bucket-Zugehoerigkeit** gegenueber der 06.09.-Fassung: elf der zwoelf unten gefundenen stale
Zeilen bewegten sich nur zahlenmaessig (reiner Dokumentationsrueckstand), und Tennis' kurzer,
echter Fall unter die Schranke ist noch am selben Tag durch die eigene Rezeptkorrektur behoben —
Tennis landet wieder in „bestanden", nur mit der ehrlichen 0,825 statt der alten, teils
fehlerhaften 0,814. Das Feld steht unveraendert bei **elf bestanden, drei knapp, sechs
durchgefallen**.

**Vierter Nachtrag 07.09. — komplette Neumessung an `main` (`7a70413e`), zwoelf von zwanzig
Zeilen waren stale.** `node scripts/miss-alle-disziplinen.mjs 24` frisch gegen den aktuellen
`main`-Stand gefahren (kaderfest, dieselbe `data/generated/kaderfamilie-live-save.json` wie
jede fruehere Runde) — keine Zahl unten ist aus einem alten Bericht uebernommen. Der PM-Briefing
`docs/pm-briefings/pm-gesamtstand-07-09.md` (Abschnitt 1) hatte bereits zehn stale Zeilen an
einem fruaheren Commit (`461e9014`) gefunden; seither ist PR #848 (Staffel, Oval-Bahn) gemergt
und hat ueber den geteilten Bahn-Chassis-Code zusaetzlich **Time-Trial** bewegt — macht zwoelf.
Acht Zeilen (Staffel, Spurt, Climbing, Hockey in beiden Varianten, Football, Battlefield, TDM,
Mini-DM) sind unveraendert und stimmten schon vorher.

**Der schaerfste Fall bleibt Tennis, und er ist jetzt hier korrigiert:** rho je Spiel faellt von
0,814 auf **0,786** — unter die 0,80-Schranke, „bestanden" wird „knapp". Das ist **keine
Regression**, sondern die ehrliche Zahl nach dem korrekten Bugfix in PR #820 (die Buehne-
Spiegelasymmetrie: die Gastseite bekam ueber `istGegner` weder Slot-Aufschlag noch Stufenwert,
ihre echte Aufstellung wurde nie gelesen). Tennis' alte 0,814 war teilweise ein Messartefakt
einer kaputten Gastseite; die neue 0,786 ist die erste echte Zahl, die das Rezept je bekommen
hat. Wer hier nach einem neuen Bug sucht, sucht am falschen Ort — s. Abschnitt 1, Unterabschnitt
zu Tennis.

**Nebenbefund, nicht Teil dieser Dokupflege:** die eingecheckte `data/generated/
rangtreue-basislinie.json` (zuletzt 06.09. gezogen) traegt fuer Time-Trial noch die alte Zahl
(0,867/0,050) und stimmt damit nicht mehr mit einer frischen Messung an `main` ueberein
(0,828/0,087 hier) — mutmasslich dieselbe PR #848, die den geteilten Bahn-Code aendert, den
Time-Trial sich mit Staffel, Spurt, Climbing und Takeshi's Castle teilt. Die uebrigen neunzehn
Zeilen der Basislinie stimmen bit-identisch mit dieser Messung. Dieser Fund aendert nichts an
dieser PR (reine Dokumentation, `battle-mode.engine.js` und `rangtreue-basislinie.json` bleiben
unangetastet) — er gehoert in den naechsten Basislinien-Nachzug-PR, den Abschnitt 6 der
PM-Briefing-Empfehlung ohnehin schon fordert.

**Dritter Nachtrag 06.09. — komplette Neumessung, alle zwanzig Zeilen.** Die beiden Nachtraege
vom 05.09. hatten je eine Disziplin (Basketball, Spurt) einzeln nachgezogen und den Rest des
Dokuments unangetastet gelassen. Das war genau die Luecke, vor der `docs/pm-briefings/
pm-gesamtstand-2026-09-06.md` warnt: **vier Zeilen liefen seither an drei Tagen echter
Umsetzung vorbei** — Staffel (0,681 → **0,915**), Takeshi's Castle (0,697 → **0,886**), Spurt
(0,857 → **0,871**, PR #801 „Rezept-Paket B (feste Stationsfolge) + U3-Optik", 05.09., **nach**
dem Stand, den der Zweite Nachtrag unten noch trug) und Football (0,468 → **0,516**, PR #803
„eigene Spiel-Eignung im Motor statt Matrixaenderung", 05.09., **nach** dem Stand, den
`football-review-bugfixes.md` und dieses Dokument zuletzt trugen). Zusaetzlich haben sich, ohne
dass eine dieser drei etwas an ihrer Mechanik geaendert hat, auch die drei Arena-Zahlen
messbar bewegt (Battlefield 0,325 → 0,387, TDM 0,113 → 0,253, Mini-DM 0,269 → 0,094) — nach der
Faustregel dieses Dokuments (Abschnitt 2b) ist das bei einer Kader-Spannweite groesser als der
eigene Median **Kaderrauschen, kein Befund** (s. PM-Briefing Abschnitt 1a).

Alle zwanzig Zeilen unten sind heute (06.09.) frisch gemessen mit
`node scripts/miss-alle-disziplinen.mjs 24` (kaderfest, `data/generated/kaderfamilie-live-save.json`)
und `node scripts/baue-rangtreue-basislinie.mjs 24` — dieselbe Basislinie wurde damit auch
neu eingecheckt, sodass `scripts/pruefe-rangtreue-schranke.mjs` wieder gegen den echten
aktuellen Stand prueft, nicht mehr gegen den 04.09.-Stand (s. Abschnitt 2b). Jede Zahl unten
ersetzt die aelteren Nachtraege vollstaendig — sie sind unten nur noch als Historie stehen
gelassen, nicht mehr als aktueller Stand zu lesen.

**Nachtrag 05.09.:** Basketballs Zeile (Abschnitt 1) und der Produktions-Abschnitt (Abschnitt 4,
„Scoring und Produktion") sind auf den Stand nach K3 und der Hockey-Produktivierung
nachgezogen — der Rest dieses Dokuments (Stand 03.09.) gilt unveraendert weiter, da keine
andere Disziplin seither an ihrer Mechanik etwas geaendert hat.

**Zweiter Nachtrag 05.09.:** Spurts Zeile (Abschnitt 1 und 4) ist auf den Stand nach der
Umsetzung von `docs/design/spurt-modellierung-recherche-05-09.md` (Prototyp P6) nachgezogen —
Spurt ist jetzt ein Hindernislauf mit Zeitpreis je Hindernis statt eines Ermuedungssprints mit
Huerden als Dekoration, rho 0,652 → 0,857 (kaderfest, n=24). `node scripts/miss-alle-disziplinen.mjs
24` bestaetigt alle uebrigen 19 Zeilen bit-identisch zum Stand davor.

Stand 03.09.2026 (zweite grosse Revision; vorherige Fassung 02.09.2026). Gemessen mit
`node scripts/miss-alle-disziplinen.mjs 24` — 24 Spiele je Kader-Variante, **kaderfest** ueber
fuenf echte Team-Paarungen aus dem live-save-Abbild (s.
`docs/design/messgrundlage-kaderfest.md`), nicht mehr ueber einen einzigen, zufaellig
gezogenen Testkader.

Das ist die zweite grosse Revision dieses Dokuments, aus zwei unabhaengigen Gruenden zugleich
faellig: (1) die Messgrundlage selbst wurde am 03.09. ehrlicher gemacht (Median ueber fuenf
echte Kader statt einer Zahl), und (2) seit der letzten Fassung landeten vier grosse
Umsetzungsrunden — Tennis/Fechten-Chassiswechsel auf die Buehne, Footballs Live-Motor,
Gewichthebens Gameplay-Vervollstaendigung und ein zweiter Hockey-Rezeptversuch, der
explizit **verworfen** wurde. Jede Zahl unten wurde fuer diesen Bericht frisch gemessen, nicht
aus alten Berichten uebernommen.

Chris' Frage war: *„welche sind quasi spielreif?"* — und dann, praeziser: *„dass die diszis
INSGESAMT soweit fertig werden also was gameplay angeht, visuals, bewegungen, scoring usw"*.
Dieses Dokument beantwortet beides, getrennt nach vier Achsen.

---

## 1. Rangtreue — die Abnahmezahl

Die Schranke steht in CLAUDE.md und gilt fuer alle: **rho ueber 0,80 in EINEM Spiel**. Neu
seit dem 03.09.: **jede Zeile ist ein Median ueber fuenf echte Kader-Paarungen**, nicht mehr
eine Einzelmessung — mit einer Spannweite daneben, die zeigt, wie stark rho bei
**unveraenderter Mechanik** allein durch die Kaderziehung schwankt. Eine Bewegung, die kleiner
ist als die eigene Spannweite einer Disziplin, ist von Null nicht unterscheidbar (s. Abschnitt 2).

Die zweite Rho-Spalte (Saison) sagt daneben, ob die Mechanik ueberhaupt das Richtige belohnt.
Der Zusammenhang aus CLAUDE.md gilt unveraendert:

    rho(ein Spiel) = rho(Saison) x Wurzel(Verlaesslichkeit)

| Disziplin | Chassis | rho je Spiel (Median) | Spannweite | rho Saison (Median) | Abnahme |
|---|---|---:|---:|---:|---|
| Time-Trial | Bahn | 0,943 (15.10.-Nachtrag, Stamina-Kalibrierung; Baseline unmittelbar davor 0,923, die alte 0,929 war bereits Dokumentationsrueckstand) | 0,049 | 0,951 | bestanden |
| Speed-Schach | Buehne | 0,906 | 0,057 | 0,979 | bestanden |
| Spurt | Bahn | 0,906 | 0,144 | 0,964 | bestanden |
| Staffel | Bahn | 0,899 | 0,100 | 0,951 | bestanden |
| Showcase | Buehne | 0,896 | 0,160 | 0,930 | bestanden |
| Eiskunstlauf | Buehne | 0,878 | 0,102 | 0,986 | bestanden |
| Takeshi's Castle | Bahn | 0,874 | 0,065 | 0,958 | bestanden |
| Wettessen | Buehne | 0,872 | 0,128 | 0,916 | bestanden |
| Gewichtheben | Buehne | 0,843 | 0,208 | 0,930 | bestanden |
| Breaking | Buehne | 0,833 | 0,250 | 0,914 | bestanden |
| Fechten | Buehne | 0,825 | 0,188 | 0,902 | bestanden |
| Tennis | Buehne | 0,821 | 0,206 | 0,853 | bestanden |
| **Football** | **Feldspiel** | **0,818** | 0,124 | **0,874** | **bestanden — s.u., 26.09.-Nachtrag** |
| Climbing | Bahn | 0,814 | 0,214 | 0,846 | bestanden |
| Basketball | Feldspiel | 0,769 | 0,105 | 0,923 | knapp |
| I-Spy | Buehne | 0,756 | 0,170 | 0,909 | knapp |
| Hockey (alle 12, inkl. Torwart) | Feldspiel | 0,686 | 0,180 | 0,860 | durchgefallen |
| ↳ Hockey, nur Feldspieler | Feldspiel | 0,725 | 0,204 | 0,836 | knapp |
| Mini-DM | Arena | 0,588 (07.10., P1; vorher 0,365) | 0,680 | 0,595 | durchgefallen |
| Battlefield | Arena | 0,399 (07.10., unveraendert) | 0,834 | 0,310 | durchgefallen |
| TDM | Arena | 0,324 (07.10., unveraendert) | 0,861 | 0,308 | durchgefallen |

**Diese Tabelle ist die komplette Neumessung vom 26.09. (Abend), s. Zwoelfter Nachtrag ganz
oben.** Die Saison-Spannweite (fuenfte Spalte der alten Tabelle) wurde in dieser Runde nicht mit
herausgeschrieben, nur der Saison-Median — wer sie braucht, zieht sie mit
`node scripts/miss-alle-disziplinen.mjs 24` frisch. TDMs Spannbreite in der rho-je-Spiel-Spalte
(0,306–0,326) kommt aus zwei leicht unterschiedlichen Quellen derselben Messrunde, kein neuer
Befund.

**Vierzehn bestehen, zwei sind knapp, vier fallen durch** (Zwoelfter Nachtrag 26.09. (Abend):
vorher zwoelf/zwei/sechs). Der auffaelligste Sprung ist **Football**, von "durchgefallen" (0,516)
auf "bestanden" (0,818) — das ist **keine heutige Codeaenderung**, sondern eine Dokulücke: die
0,516 stammte aus dem Achten Nachtrag (15.09.) und wurde seither nie neu gezogen, waehrend der
echte Stand laengst hoeher lag (s. Zwoelfter Nachtrag). **I-Spy** ruecke von 0,684 auf 0,756 und
von "durchgefallen" auf "knapp" — dieselbe Art Dokulücke, kleiner: Abschnitt 7 (26.09., weiter
unten) zitierte bereits 0,756 als aktuellen Stand, waehrend diese Tabelle noch die alte 0,684
trug. Alle uebrigen Bewegungen liegen im Rahmen des bekannten Kaderrauschens oder sind Ergebnis
der 13 heute gemergten PRs (#1024–#1036, s. Zwoelfter Nachtrag) auf dem geteilten Chassis-Code.
Bucketing: bestanden ab 0,80, knapp ab 0,70, sonst durchgefallen —
`scripts/miss-alle-disziplinen.mjs`. Die eingerueckte Hockey-Zeile ist kein einundzwanzigster
Eintrag, sondern dieselben Spiele derselben Disziplin ohne die beiden Torhueter (s. Abschnitt
1a) — sie zaehlt nicht mit in diese Bilanz, ist aber die ehrlichere Frage fuer „belohnt Hockeys
Mechanik das Richtige".

### Tennis: eine echte, aber kurzlebige Regression — und noch am selben Tag behoben

Tennis fiel von 0,814 auf 0,786, unter die 0,80-Schranke — **als direkte Folge des korrekten
Bugfixes in PR #820** (Buehne-Spiegelasymmetrie: die Gastseite bekam ueber `istGegner` weder
Slot-Aufschlag noch Stufenwert, ihre echte Aufstellung wurde nie gelesen). Tennis' fruehere
0,814 war zum Teil ein Messartefakt einer kaputten Gastseite. Der Fix war richtig, die neue Zahl
ehrlicher — und die ehrliche Zahl reichte nicht. Wer hier einen neuen Bug sucht, sucht am
falschen Ort: es gab keinen. Der eigentliche Fehlbetrag sass im Rezept, das laut Abschnitt 5b
„1:1 aus dem alten Feldspiel-Rezept uebernommen, nicht neu kalibriert" war — es hatte nie eine
eigene Kalibrierung. **Das ist inzwischen behoben** (PR #850, s. Fuenfter Nachtrag ganz oben und
die Tennis-Zeile in Abschnitt 5b): eine eigene, aus Tennis' MATRIX abgeleitete Rezeptkorrektur
hebt Tennis kaderfest auf 0,825 — mit 0,014 Fehlbetrag war das die billigste offene
Rangtreue-Baustelle im gesamten Feld, und sie ist es nicht mehr.

### 1a. Hockey: zwei Zahlen, nicht eine — und welche Frage jede beantwortet

Seit dieser Runde (`docs/design/hockey-zufriedenstellend.md`,
`docs/design/hockey-naechster-hebel-recherche-fable.md` Abschnitt 1.1) misst
`scripts/miss-alle-disziplinen.mjs` Hockey automatisch zweimal: einmal ueber alle zwoelf
Gefeldeten (die Zeile, gegen die auch `scripts/pruefe-rangtreue-schranke.mjs` als CI-Gate
misst — **bewusst nicht umgestellt**, weil ein echtes Chris-Spiel tatsaechlich zwei Torhueter
mitfeldet und die Schranke genau DAS Spiel absichern soll), und einmal ohne die beiden
Torhueter. `feldspielProbe`/`disziplinProbe` markieren dafuer jeden Torwart (`torwart:true`);
`scripts/lib/rangtreue-messung.mjs` erkennt das automatisch und liefert die zweite Zeile nur,
wenn eine Disziplin ueberhaupt eine Torwart-Rolle hat (heute nur Hockey).

**Warum zwei Zahlen ehrlicher sind als eine.** Ein Torwart-Wert schwankt in EINEM Spiel um
±3,4 Tore rein binomial (40 Schuesse bei ~9 % Torquote) — mehr, als der ganze reale
Faehigkeitsunterschied zwischen dem besten und dem schlechtesten gefeldeten Torwart ausmacht
(1,35 Tore). Seine Eignung ist zudem die Feldspieler-Matrix (power/health), nicht sein
PARADE-Wert (Korrelation nur 0,46) — zwei Zeilen in einer Zwoelfer-Rangliste, die strukturell
Rauschen statt Faehigkeit tragen. Die Zwoelferzahl ist deshalb die **richtige Zahl fuers
CI-Gate** (sie misst das reale Spiel, Torwarte inklusive), aber die **falsche Zahl fuer die
Frage „funktioniert die Feldspieler-Mechanik"** — dafuer ist die Feldspieler-Zahl gemeint, und
sie ist es, die im Fazit dieses Dokuments (Abschnitt 5, Punkt 3) und im eigenen Bericht
zaehlt. `scripts/miss-rangtreue-nach-rolle.mjs` bleibt daneben fuer die Frage bestehen, WIE
gut die Torwart-Wertformel selbst ist (PARADE gegen GSAA ueber die Saison, gemessen 0,39 —
ehrlich schwach, aber ein eigener Befund mit eigener Sonde, kein Grund, ihn in die
Feldspieler-Rangtreue mit hineinzurechnen).

### Was hier wirklich Code ist und was nur die neue Messmethode zeigt

Nicht jede Bewegung gegenueber der 02.09.-Fassung ist eine echte Aenderung an der Mechanik.
**Vier Disziplinen bewegten sich, weil an ihrem Code tatsaechlich etwas geaendert wurde:**

| Disziplin | vorher (Chassis) | vorher (rho je Spiel/Saison) | jetzt (Chassis) | jetzt (rho je Spiel/Saison) | Bericht |
|---|---|---:|---|---:|---|
| Tennis | Feldspiel | 0,505 / 0,853 | **Buehne** | **0,814 / 0,839** | `tennis-fechten-buehne-umsetzung.md` |
| Fechten | Arena | 0,153 / 0,378 | **Buehne** | **0,840 / 0,874** | `tennis-fechten-buehne-umsetzung.md` |
| Gewichtheben | Buehne | 0,720 / 0,860 | Buehne | **0,887 / 0,944** | `gewichtheben-zufriedenstellend.md` |
| Football | Feldspiel (Vorab-Pfad) | 0,345 / 0,699 | Feldspiel (**Live-Motor**) | **0,516 / 0,811** | `football-review-bugfixes.md`, PR #803 |

Tennis und Fechten sind der groesste Sprung, den dieses Dokument je in einer Runde gesehen
hat: beide wechselten das Chassis komplett (nicht nur ein Rezept) und sprangen von
„durchgefallen, mit deutlichem Abstand" auf „bestanden, mit komfortablem Puffer". Football
ist ein anderer Fall: ein strukturell notwendiger Schritt (echter Live-Motor mit Downs, Line
of Scrimmage, Formationen statt 48 kontextloser Duelle) liess die Kopfzahl beim Umstieg
zunaechst **sinken** (0,345 → 0,305), weil das neue Rezept beim Start reine, ungemessene
Platzhalter trug. Das ist inzwischen **nicht mehr der Stand**: eine eigene Rezeptkalibrierung
gegen echte NFL-2024-Quoten (`football-rezept-kalibrierung.md`, 04.09.) hat das Rezept
gemessen und gefittet und die Kopfzahl auf 0,460 gehoben; eine anschliessende Down-Verdrahtung
in vier bis dahin toten Entscheidungsfunktionen (`football-review-bugfixes.md`, ebenfalls
04.09.) hat sie auf 0,468 bewegt. **Seither (PR #803, 05.09.) bekam Football einen eigenen
`spielEignung`-Block statt weiterhin ueber `official-discipline-weights.ts` zu laufen — Chris'
Vorgabe, die Matrix selbst nicht anzufassen, blieb dabei unangetastet (Diff dagegen leer,
verifiziert im Commit) — und die Kopfzahl bewegte sich dadurch auf **0,516** (Spannweite
0,383 → 0,172, Saisonzahl 0,671 → 0,811).** Diese letzte Bewegung ist grosser als die vorherige
Kader-Spannweite und damit nach der eigenen Faustregel real (s. Abschnitt 2). Football bleibt
klar unter der 0,80-Schranke (s. Abschnitt 5), ist aber kein Platzhalter-Rezept mehr, und die
naechste Bewegung kam am Ende doch nicht aus einer weiteren Rezeptrunde, sondern aus einem
eigenen Eignungspfad neben der gesperrten Matrix.

**Alle uebrigen sechzehn Zeilen bewegten sich ausschliesslich, weil die Messmethode selbst sich
geaendert hat** — an ihrem Motor-Code wurde nichts angefasst. Die 02.09.-Fassung mass jede
Disziplin einmal, gegen einen einzigen, zufaellig gueltigen Testkader (Vigilante
Wranglers/Armageddon Aftermath). Heute ist jede Zahl ein Median ueber fuenf echte
Team-Paarungen, und `messgrundlage-kaderfest.md` hat bereits nachgewiesen, dass dieser Median
fuer die meisten Disziplinen **niedriger** liegt als die alte Einzelziehung — nicht weil etwas
schlechter wurde, sondern weil der alte Wert selbst nur eine von vielen moeglichen Ziehungen
war. Sichtbar z. B. bei Climbing (0,846 → 0,790, bestanden → knapp), Takeshi's Castle (0,842 →
0,697, bestanden → durchgefallen) oder I-Spy (0,776 → 0,692, knapp → durchgefallen) — keine
dieser drei Disziplinen hat seit dem 02.09. eine einzige geaenderte Zeile Motor-Code. Showcase
ist die Ausnahme in die andere Richtung (0,784 → 0,880, knapp → bestanden) — auch das reines
Kaderrauschen, kein Fortschritt.

**Das ist die eigentliche Lehre der kaderfesten Methode:** ein Grossteil der frueheren
Bucket-Wechsel in diesem Dokument (bestanden/knapp/durchgefallen) war nie ein belastbarer
Befund ueber die Mechanik, sondern Kaderrauschen, das wie ein Befund aussah.

### Was die zwei Spalten zusammen sagen

Wo die Saisonzahl hoch und die Einzelspielzahl niedrig ist, belohnt die Mechanik das Richtige,
aber zu laut — ein **Verlaesslichkeitsproblem**, das sich ueber Ereignisdichte loest, nicht
ueber Rezepte. Hockey (Feldspieler: 0,719 gegen 0,818; alle 12: 0,669 gegen 0,832, s. Abschnitt
1a) und Battlefield (0,387 gegen 0,595) stehen so da.
Football ruecke naeher an dieses Muster heran, seit der eigene `spielEignung`-Block (PR #803)
sowohl die Einzelspiel- als auch die Saisonzahl deutlich angehoben hat: **0,516/0,811**, statt
zuvor **beider** Zahlen kaderfest niedrig (0,468/0,671). Die Luecke zur 0,80-Schranke bleibt
in der Saisonzahl klein (0,811, ueber der Schranke) und in der Einzelspielzahl gross (0,516) —
das ist naeher am Verlaesslichkeitsmuster (Mechanik belohnt das Richtige, aber zu laut) als am
frueheren Befund einer echten Validitaetsluecke, aber bei nur einer Messrunde seit PR #803
noch nicht abschliessend eingeordnet.

Wo beide Zahlen niedrig sind, belohnt die Mechanik das Falsche — ein **Validitaetsproblem**. Die
verbleibenden drei Arena-Disziplinen (TDM, Mini-DM, Battlefield) stehen so da: 0,07 bis 0,60 in
der Saison (06.09.; die genauen Zahlen bewegen sich bei unveraenderter Mechanik messbar, s.
Abschnitt 5 Punkt 1 — Kaderrauschen, kein Befund).

### 1b. Ticket geschlossen (14.09.): Hockey-Puste-Risiko nahe der CI-Schranke

Eine fruehere Notiz hatte gewarnt, eine geplante, **ausgangsrelevante** Hockey-Puste-Mechanik
koenne rho zu nah an die 0,80-Schranke draengen (konkret genannt: 0,616 gegen 0,615). PR #914
(`docs/design/hockey-puste-kalibrierung-13-09.md` Abschnitt 4) hat diese Sorge nachgemessen,
nicht nur diskutiert: eine wirksame Puste kostete Hockey tatsaechlich rho — 0,669 → 0,616 (alle
zwoelf) bzw. 0,719 → 0,689 (nur Feldspieler), auch nach Abschwaechen der Wirkung um zwei Drittel
kam es nur auf 0,628 zurueck (Abschnitt 4.2 dort). Die Entscheidung: `tempoMin`,
`wuchtMin`, `zweikampfMin` (`FELDSPIEL_ART.hockey.puste` in `battle-mode.engine.js`, Suche nach
diesen drei Namen) stehen auf **exakt 1** — jede Multiplikation ist damit algebraisch neutral
(`x*1 === x` in IEEE 754) und die Simulation gegenueber der Basislinie **bitgleich**, gemessen
und dokumentiert bestaetigt (Abschnitt 4.4 dort). Die Puste-Leiste ist in Hockey also **nur
sichtbar**, nie ausgangsrelevant — sie kann rho nicht bewegen, weder heute noch durch spaeteres
Kalibrieren ihrer (wirkungslosen) Konstanten.

Frisch nachgemessen fuer diese Aufraeumrunde (`node scripts/miss-alle-disziplinen.mjs 24
hockey`, 14.09.): **0,669 / 0,719**, unveraendert gegenueber der Basislinie — Hockey bleibt
durchgefallen bzw. knapp, aber das ist das bekannte, groessere Validitaetsproblem aus Abschnitt
1a/5 Punkt 3, nicht das hier gemeinte Nahe-an-der-Schranke-Risiko einer wirksamen Puste. **Dieses
Ticket ist damit geschlossen:** die Sorge war berechtigt (die Messung bestaetigt sie sogar), die
Entscheidung „nur sichtbar" raeumt sie vollstaendig aus — es gibt keine im Motor aktive oder in
offenen Docs geplante ausgangsrelevante Hockey-Puste-Version, die diese Schranke noch gefaehrden
koennte. Abschnitt 4.3 des Kalibrierungsdokuments nennt zwar Bedingungen, unter denen man eine
wirksame Version *in Zukunft* erneut versuchen koennte (Verbrauch von LAUFTEMPO entkoppeln, nur
auf positionsneutrale Kanaele wirken) — das ist explizit ein hypothetischer Pfad fuer eine
etwaige spaetere Runde, keine geplante oder angefangene Umsetzung.

---

## 2. Warum die alten Zahlen nicht mehr gelten — zwei unabhaengige Gruende

### 2a) Der Formkarten-Bug (bereits in der 02.09.-Fassung behoben)

`zieheFormkarten` nahm `z % n` von einem linearen Kongruenzgenerator, also die UNTERSTEN Bits.
Deren Periode ist bei vier Formwerten genau vier. Nachgerechnet ergaben **24 verschiedene
Saaten genau VIER verschiedene Kartensaetze**, 1000 Saaten ebenfalls vier.

Jede Rangtreue, jede Pp-Zahl und jeder Korridor dieses Projekts lief damit auf vier Spielen,
die sich sechsmal wiederholten. Seit dem Umstieg auf die oberen Bits sind es 24 aus 24. Dieser
Fund gilt weiterhin, aendert seit dem 02.09. aber nichts mehr — er ist Geschichte, keine offene
Baustelle.

### 2b) Der Einzelkader-Bug (neu behoben, 03.09.)

Selbst nach dem Formkarten-Fix mass `disziplinProbe` **immer** dieselben 17 Spieler in
derselben Paarung. Speist man andere Aufteilungen derselben Spieler ein, bewegt sich rho bei
**unveraenderter Mechanik** um bis zu 0,73 (TDM) — s. `messgrundlage-kaderfest.md` Abschnitt 1
fuer die volle Vergleichstabelle. Jede „Verbesserung" oder „Verschlechterung", die eine
fruehere Runde an einer Nachkommastelle festmachte, konnte teilweise oder ganz Kader-Zufall
gewesen sein.

Seit dem 03.09. misst `scripts/miss-alle-disziplinen.mjs` deshalb **kaderfest**: Median und
Spannweite ueber fuenf echte Team-Paarungen aus dem live-save-Abbild
(`data/generated/kaderfamilie-live-save.json`), mit derselben Formel eingebaut in eine
CI-Schranke (`scripts/pruefe-rangtreue-schranke.mjs`, Basislinie in
`data/generated/rangtreue-basislinie.json`). Details, Herleitung der
`schranke = max(0,05; 0,3×Spannweite)`-Formel und was sie bewusst nicht faengt: siehe
`docs/design/messgrundlage-kaderfest.md`.

**Nebenbefund vom 03.09., seit 06.09. behoben:** die eingecheckte `rangtreue-basislinie.json`
war zwischenzeitlich mehrfach hinter dem Motor-Stand zurueckgeblieben — zuletzt auf dem 04.09.,
also **vor** den Staffel-, Takeshi's-Castle-, Spurt- und Football-Runden vom 05./06.09. Die CI
haette Staffel von 0,915 auf ihr altes 0,681 zurueckfallen lassen koennen, ohne rot zu werden
(`docs/pm-briefings/pm-gesamtstand-2026-09-06.md` Abschnitt 3, „Basislinie schuetzt nichts").
`node scripts/baue-rangtreue-basislinie.mjs 24` ist am 06.09. neu gelaufen und hat
`rangtreue-basislinie.json` auf den in Abschnitt 1 dieses Dokuments gezeigten Stand gebracht;
`scripts/pruefe-rangtreue-schranke.mjs` laeuft danach bit-identisch grün (alle zwanzig Zeilen
±0,000 gegen die neue Basislinie). Das ist jetzt Teil des normalen Pflegezyklus, nicht mehr
eine offene Luecke: **wer eine Zeile in Abschnitt 1 bewegt, zieht die Basislinie im selben PR
nach**, sonst faellt das Dokument wieder hinter die CI-Schranke zurueck wie hier geschehen.

---

## 3. Dieselbe Luecke, vier Mal (historisch — behoben, s. Abschnitt 5a)

`p.d` haelt genau ZWEI Disziplinwerte vorberechnet: `tdm` und `spurt`. Alle vier Chassis lasen
die Eignung als `p.d[disziplin] || 0` — fuer die uebrigen achtzehn Disziplinen fiel der
Basiswert damit auf 0, und `eig` bestand nur aus Slot-, Trait- und Formzuschlag.

| Chassis | Funktion | behoben |
|---|---|---|
| Feldspiel | `bauFeldspiel` | 25.08. (Chris' Fund) |
| Buehne | `bauBuehne` | 02.09. |
| Bahn | `bauSpurt` | 02.09. |
| Arena | `baueEinheit` | 02.09. |

In der Arena wog sie am schwersten, weil `eigWert` dort ueber `aufEignung()` direkt in die
KAMPFWERTE geht und nicht nur in die Anzeige. Fechtens fruehere 0,153 (Arena) trugen diesen
Fix bereits, waren aber trotzdem durchgefallen — der Grund war, wie sich erst am 03.09. zeigte,
nicht mehr diese Luecke, sondern das Arena-Chassis selbst (s. Abschnitt 5). Dieser Abschnitt
bleibt als historischer Befund stehen; es gibt keine offene fuenfte Fundstelle.

---

## 4. Die anderen drei Achsen

### Visuals

Es gibt weiterhin **vier Bilder fuer zwanzig Disziplinen**, eines je Chassis: `bodenFeldspiel`,
`bodenBuehne`, `bodenArena`, `bodenSpurt`. Eigene Arenen haben weiterhin genau zwei Disziplinen
— Basketball (Court) und Eishockey (Eisflaeche mit Linien, Torraeumen, Toren). Von den
uebrigen achtzehn teilen sich siebzehn das Bild ihres Chassis, mit kleinen Abweichungen wie
Bodenfarbe (`BA().boden`), Hindernissen und Steigung. **Gewichtheben ist die Ausnahme:**
`zeichneBuehne()` verzweigt fuer `heben:true` in eine eigene `zeichneHeben()`
(`public/mockups/battle-mode.engine.js:10629/10716`) — statt der zwoelf Teilnehmer in zwei
Reihen, die alle anderen Buehnen-Disziplinen zeigen, rendert sie nur das aktive Duell (zwei
Heber mittig, Hantel mit Last, Duellstand gross, wartende Paare klein am Rand). Das ist die
"eigenes Buehnenbild"-Zeile in Abschnitt 5b: kein eigenes Chassis wie bei Basketball/Eishockey
(der Boden bleibt `bodenBuehne`), aber eine eigene, nicht geteilte Szene innerhalb des
Buehnen-Chassis (Bericht: `gewichtheben-buehnenbild-fortschritt.md` Abschnitt S2).

**Neu seit dem 03.09.: Tennis und Fechten haben das geteilte Bild gewechselt, nicht nur das
Rezept.** Tennis zeigte vorher das Feldspiel-Bild, Fechten das Arena-Bild (Sandgrund,
Steinring, Fackeln) — beide zeigen jetzt das Buehnen-Bild (Podest, Scheinwerfer), zusammen mit
Speed-Schach, Showcase, Wettessen, Eiskunstlauf, Breaking und I-Spy. Das ist konsistent mit
ihrer neuen Mechanik (beide laufen jetzt als abstraktes Duell ueber Runden, kein Feld/keine
Arena mehr), aendert aber nichts an der grundsaetzlichen Lage: 18 von 20 Disziplinen teilen
sich vier Bilder, keine hat eine eigene.

Football zeichnet innerhalb seines weiterhin geteilten Feldspiel-Bildes seit der
Live-Migration Endzonen, eine Line of Scrimmage und zwei sichtbar getrennte Formationen (Snap-
Phase) — eine der auffaelligeren Binnendifferenzierungen unter den 18 Bild-Teilern, nach
eigenem Bericht aber noch „enger/ueberlappender als ein sauberes Formations-Diagramm", kein
fertiges Bild.

### Bewegungen

Die Sprites koennen laufen, angreifen, stuerzen, taumeln und den Schlaeger fuehren. Neben
Eishockey (Bodycheck, Torwartbogen, Schussphasen, Bandenzweikampf) hat jetzt auch **Football**
disziplineigene Bewegungsmuster: eine Snap-Standphase (Formation → Zug → Ergebnis) und fuenf
visuell unterschiedene Spielzug-Typen (Lauf, Screen, kurzer/mittlerer Pass, tiefer Pass,
Field-Goal/Punt) mit je eigener Ballflugbahn. Nach eigenem Bericht funktioniert das strukturell,
ist aber noch nicht fein poliert (Formationen standen beim ersten Sichttest zu dicht). Die
uebrigen siebzehn Disziplinen — inklusive der frisch migrierten Tennis/Fechten — haben weiterhin
keine eigenen Bewegungen ueber das generische Chassis-Repertoire hinaus.

**Bekannte, benannte Luecke (triagiert, nicht gebaut):** Fuer die Arena existiert **keinerlei
Audio-Infrastruktur** ausserhalb Basketballs — der sichtbare Ton-Regler steuert ausschliesslich
`bkVolume`/`bkMuted`, `public/sound/` enthaelt nur einen `basketball/`-Ordner, und die
Basketball-Rollenprofile (`lib/lineups/matchday-slot-roles.ts`) sind nicht an das eigene
Slot-/Rollensystem der Arena (`SLOTVON`, `renderKader`) angebunden, obwohl beide dieselben
Rollen-IDs kennen. Beides sind Chris' letzte zwei In-Game-Meldungen ueberhaupt (25.08.),
beide betreffen die Arena; beide sind laut Triage Feature-Luecken, kein Ein-Zeilen-Fix
(`data/bug-reports/triage/bug-2026-08-25T13-50-21-597Z-rtyqa9.md`).

### Scoring und Produktion

**Stand 06.09., vierte Revision dieses Abschnitts:** fuenf Disziplinen laufen inzwischen ueber
die Arena (`ARENA_RESOLVED_DISCIPLINE_IDS = {"basketball", "gewichtheben", "hockey",
"speed-schach", "showcase"}`), jede mit echter Boxscore-an-PPs-Berechnung (Impact-Kurve,
`battle-mode-arena-team-points.ts`) statt der alten PPS-Rang-Formel:

- **Basketball** — seit laenger produktiviert, seither zwei weitere Runden: PR #755
  (Perzentilrang → absolute Impact-Kurve) und **K3** (04.09., `basketball-k3.md`): Feldkorb-
  Punkte werden jetzt zur Haelfte als `technik`-Erwartungswert statt als binaeres Treffer/Fehl
  gebucht (dasselbe Muster wie Hockeys K3, s.u.) — rho je Spiel **0,757 → 0,772** (n=24),
  Saisonzahl unveraendert (0,923), wie von einer erwartungswertneutralen Formel vorhergesagt.
- **Gewichtheben** — produktiviert (`gewichtheben-produktivierung.md`, S6): eigene
  Buehnen-Duell-Referenz, `barbell.tsx` bewusst noch kosmetisch belassen (keine Blockade fuer
  den Live-Betrieb).
- **Hockey** — produktiviert (`hockey-produktivierung.md`, PR #780): kein neues Chassis noetig
  (nutzt wie Basketball das Feldspiel-Chassis), aber eine **eigene Torwart-Referenz** war
  empirisch noetig — Feldspieler- und Torwart-Median liegen je Feldgroesse unterschiedlich weit
  auseinander und wechseln sogar die Richtung (n=3: Feld weit ueber Torwart; n=6: Feld unter
  Torwart). Chris hat Hockeys Rangtreue (0,669 alle 12 / 0,719 nur Feldspieler, s. Abschnitt 1a)
  fuer den Live-Betrieb ausdruecklich akzeptiert — kein weiterer Rangtreue-Anlauf vorgesehen
  (Aufgabe #20 entsprechend geschlossen).
- **Speed-Schach und Showcase** — NEU seit dieser Fassung produktiviert
  (`speed-schach-showcase-produktivierung.md`, Produktivierungswelle 1, 06.09.): zwei NEUE
  Buehnen-Chassis-Dispatch-Funktionen (`spieleBuehneDuell()` fuer Speed-Schachs `art.duell`,
  `spieleBuehneAuftritt()` fuer Showcases `art`-ohne-`heben`/`duell`), da bisher nur das
  Buehnen-Heben-Chassis (Gewichtheben) ans Arena-Resolve angebunden war. Beim Bau ein
  vorbestehender Motor-Fehler gefunden und behoben: die `art.duell`-Paarung in `bauBuehne()`
  zaehlte Bretter ueber die feste Motor-Konstante `art.jeSeite` statt ueber die tatsaechliche
  Teilnehmerzahl — bei weniger als sechs gesetzten Spielern (z.B. bei einer gewuerfelten
  Feldgroesse < 6) griff das ins Leere (`mine[i]` `undefined`). Nie zuvor aufgefallen, weil
  Speed-Schach/I-Spy vor dieser Welle nie ausserhalb einer manuell voll besetzten Aufstellung
  simuliert wurden.

**Die anderen fuenfzehn** — einschliesslich Tennis, Fechten und Football trotz ihrer grossen
Mechanik-Runden — laufen weiterhin ausschliesslich im Mockup, abgerechnet ueber den alten
PPS-Rang-Pfad (`legacy-matchday-resolve-engine.ts`). Acht davon (Time-Trial, Wettessen,
Fechten, Tennis, Breaking, Climbing, Eiskunstlauf, Takeshi's Castle) haben die Rangtreue-Schranke
bereits bestanden oder liegen knapp darunter — bei ihnen fehlt nur die Produktivierung (Konfigurations-
eintrag + eigene PPS-Referenz ziehen, ggf. mit einem neuen Buehnen-/Bahn-Chassis-Dispatch wie in
dieser Welle), keine eigene Optik oder Bewegung. **Staffel bestand die Schranke ebenfalls
(0,915), ist aber BEWUSST NICHT dabei**: `bahnTeamstand()` liefert fuer Staffel `gewertet:false`
— das Spiel selbst hat dort noch keine Wertung (die Live-HUD-Meldung sagt woertlich "fuer diese
Disziplin gibt es noch keine Wertung"). Ein Arena-Team-Ergebnis auf dieser Grundlage waere keine
Konfigurationsaenderung mehr, sondern eine neue Wertungsmechanik — das gehoert zu "Wertungstabelle
Welle 2", nicht zur Produktivierung. Eine Live-Motor-Befoerderung wie bei Basketball/Hockey waere
fuer die verbleibenden Disziplinen trotzdem ein eigener, noch nicht angefasster Auftrag.

**Unveraendert: kein aktiver Save nutzt Battle Mode.** Alle sieben Saves im aktuellen
`live-save`-Abbild (gepruft 06.09., derselbe Befund wie bei Hockey/Gewichtheben) haben
`scenarioMeta.gameMode` nicht gesetzt (`isBattleModeSave()` faellt auf `"manager"` zurueck) —
die gesamte Arena-Produktivierung, alle fuenf Disziplinen zusammen, wirkt sich auf KEINEN von
Chris' aktuellen Spielstaenden aus. `gameMode` wird bei Save-Anlage entschieden und aendert sich
nie wieder (s. `lib/season/game-mode.ts`); erst ein NEUER Save mit Battle-Mode-Wahl wuerde diese
Mechanik ueberhaupt scharf schalten.

---

## 5. Was als naechstes den groessten Hebel hat

Zwei der bisher groessten Hebel dieses Dokuments sind seit der letzten Fassung **abgearbeitet**
und fallen aus dieser Liste heraus: die Eignungsluecke (Abschnitt 3, behoben in allen vier
Chassis) und der Tennis/Fechten-Chassis-Fehlgriff (Abschnitt 1, beide jetzt bestanden). Was
bleibt bzw. neu hinzukommt:

1. **Die Arena-Zielwahl — weiterhin der groesste ungehobene Hebel, jetzt mit einem konkreten
   Vorschlag statt nur einer Diagnose.** TDM (0,253), Mini-DM (0,094) und Battlefield (0,387)
   bleiben alle deutlich unter der Schranke, mit derselben Ursache wie in jeder frueheren
   Fassung: die Zielwahl ist Geometrie, nicht Bedrohung (264 von 288 Kaempfern zielen auf den
   Naechsten). Fables Recherche vom 03.09.
   (`docs/design/arena-mini-dm-tdm-battlefield-rollout-plan.md`) bestaetigt das unabhaengig neu
   und liefert zusaetzlich einen konkreten, noch nicht gebauten Vorschlag: Zielwahl nach
   `u.zielP==="bedrohung"` (existiert bereits als Spieler-Option, ist aber nicht KI-Standard)
   mit Hysterese als Standardverhalten. **Reine Recherche, kein Commit an der Engine** — der
   naechste Schritt ist Umsetzung, keine weitere Recherche. **Achtung bei der Abnahme
   einer kuenftigen Runde:** alle drei Arena-Zahlen haben sich zwischen dem 04.09. und dem
   06.09. spuerbar bewegt, ohne dass an ihrer Mechanik etwas geaendert wurde (TDM 0,113→0,253,
   Mini-DM 0,269→0,094, Battlefield 0,325→0,387) — bei einer Kader-Spannweite, die groesser
   ist als der eigene Median, ist das nach der projekteigenen Faustregel **Kaderrauschen**,
   kein Befund (`docs/pm-briefings/pm-gesamtstand-2026-09-06.md` Abschnitt 1a). Eine Arena-
   Runde braucht deshalb zuerst eine groessere Stichprobe (n ≥ 96–150), bevor sie ihren eigenen
   Erfolg ueberhaupt nachweisen kann.
2. **Football: die Rezeptkalibrierung ist inzwischen gelaufen, und ein eigener Eignungspfad
   neben der gesperrten Matrix hat den naechsten Sprung bereits gebracht.** Der Live-Motor
   selbst (Downs, Formationen, eigene Kurve) war beim Umstieg der richtige Unterbau, aber alle
   acht Sub-Skill-Gewichte und alle Wahrscheinlichkeitskonstanten waren zunaechst ungemessene
   Platzhalter, und die Kopfzahl bewegte sich deshalb kaderfest zunaechst RUECKWAERTS
   (0,345 → 0,305). Das ist **erledigt**: `football-rezept-kalibrierung.md` (04.09.) hat
   `skillMittel`/`steil`/`korrektur` gegen reale NFL-2024-Quoten gefittet (Completion-Quote
   65,3 %, Yards/Attempt 7,1) und den Football-Korridor (`scripts/miss-football-korridor.mjs`)
   gebaut; die Kopfzahl stand seither bei 0,460 (`football-zufriedenstellend.md` bestaetigt sie
   per Sicht-QA erneut). Eine anschliessende Down-Verdrahtung in vier bis dahin toten
   Entscheidungsfunktionen (`waehlePlayCall`/`waehleFormationOffense`/
   `waehleFormationDefense`/`waehleFootballTier`, `football-review-bugfixes.md`, ebenfalls
   04.09.) hat sie auf 0,468 bewegt. **Seither (PR #803, 05.09.) hat Football einen eigenen
   `spielEignung`-Block in `FELDSPIEL_ART.football` bekommen, statt weiter ausschliesslich ueber
   `official-discipline-weights.ts` zu laufen — genau der von der Kalibrierungsrunde selbst
   benannte naechste Kandidat, nur ohne die gesperrte Matrix anzufassen (Diff dagegen leer,
   verifiziert im Commit).** Die Kopfzahl bewegte sich dadurch auf **0,516** (Spannweite
   0,383 → 0,172, Saisonzahl 0,671 → 0,811) — eine Bewegung deutlich groesser als die vorherige
   Kader-Spannweite, also nach der eigenen Faustregel real. Football bleibt klar unter der
   0,80-Schranke, aber der naechste Hebel ist damit teilweise bereits gezogen; ob weiteres
   Feintuning an `spielEignung` selbst oder ein struktureller Schritt (z. B. Anzeige/KI-Kauf auf
   dieselbe Eignung umstellen, s. das Risiko in Abschnitt 3 des PM-Briefings) sinnvoller ist,
   ist eine offene Frage fuer die naechste Football-Runde.
3. **Hockey: der billige Hebel ist gezogen, der teure (Zoneneintritt) hat sich zweimal nicht
   nachweisbar gehalten — ein dritter struktureller Anlauf ist nicht mehr das naechste
   Sinnvolle.** Nach drei Kalibrierrunden (Torwart-Fix, sieben-Schritt-Liste, eigene
   Erfolgskurve, Sinkhorn-Fix: netto 0,617→0,647 einzelkader) wurde ein vierter Rezeptanlauf
   verworfen (`hockey-ueber-080-versuch2.md`), und ein struktureller Anlauf — Zoneneintritt als
   Zweikampf, der bei n=24 gewinnend aussah — kippte bei n=96 im Vorzeichen (RNG-Kaskade eines
   40-50x je Spiel gewuerfelten Ereignisses dominiert die Messung, `hockey-zoneneintritt-
   umsetzung.md`) und wurde deshalb ebenfalls **nicht committed**. Was diese Runde stattdessen
   umgesetzt hat, gemessen und gehalten (`hockey-zufriedenstellend.md`):
   - **Die Feldspieler-only-Messung ist jetzt Standard** (Abschnitt 1a) — Hockeys ehrlichere
     Zahl ist **0,719** Feldspieler (0,818 Saison), nicht 0,618 ueber alle zwoelf.
   - **K3 (Tore halb als xG buchen)**, aus derselben Recherche (Abschnitt 3.3 dort): jeder
     Schuss aufs Tor bucht seine kalibrierte Torwahrscheinlichkeit auf `u.xg`, `feldspielWert`
     zahlt `punkte·1,5+xg·1,5` statt `punkte·3`. KEIN neuer `rr()`-Aufruf, KEINE Verschiebung
     bestehender Wuerfe — reine Bilanzierung eines bereits berechneten Werts, deshalb ohne das
     RNG-Kaskade-Risiko, an dem der Zoneneintritt scheiterte. Gemessen (kaderfest, n=24 und
     n=48, dieselbe Kader-Familie): Feldspieler-rho je Spiel **0,651→0,719** (n=24) bzw.
     **0,666→0,714** (n=48) — eine Bewegung, die groesser ist als die eigene Kader-Spannweite
     (0,182–0,197), also nach der Projekt-eigenen Faustregel real. Torkorridor, Endstaende und
     Basketball bit-identisch (reine Wertformel-Aenderung, kein Mechanikeingriff).
   - **HK_TW_BASIS/HK_TW_REF nachgezogen** (Opus-Review `hockey-opus-review-nhl.md` Abschnitt 2,
     04.09., `hockey-torwart-konstanten-nachgezogen.md`): die beiden Torwart-Kalibrierungs-
     konstanten waren seit K3 und der Passqualitaets-/Abpraller-Kette nicht mehr nachgezogen
     worden — jeder Torwart startete dadurch 4,84 Wertpunkte unter dem Feldspieler-Schnitt,
     rein arithmetisch. Frisch gezogen (Kader-Familie, n=24): `HK_TW_BASIS` 7,16→**9,13**,
     `HK_TW_REF` 0,907→**0,871**. Wirkung ausschliesslich auf die alle-12-Zahl: **0,618→0,669**
     (Saison 0,748→0,832); die Feldspieler-only-Zahl bleibt **bit-identisch** (0,719/0,182) —
     der Isolationsnachweis, dass die Bewegung vollstaendig in den zwei Torwart-Zeilen sitzt.
     Basketball/Football/Gewichtheben ebenfalls bit-identisch gegengeprueft.
   Hockey steht damit bei **0,719 Feldspieler-rho, „knapp"** statt 0,80 — echt besser als vor
   dieser Runde, aber nicht am Ziel. CLAUDE.md dokumentiert bereits, dass mehr Ereignisdichte
   hier kaum hilft; der naechste strukturelle Hebel bliebe der Zoneneintritt oder der
   Netfront-Schirm aus derselben Recherche, aber beide brauchen — anders als K3 — entweder eine
   deutlich groessere Stichprobe (n≥150) oder einen Bauweg ohne neuen `rr()`-Wurf im
   Tick-Loop, um an dieser Projektgroesse ueberhaupt sauber messbar zu sein.
4. **Gewichtheben wartet auf eine Architekturentscheidung von Chris, nicht auf mehr
   Kalibrierung.** Die Gameplay-Runde vom 03.09. (`gewichtheben-gameplay-fertig.md`) ist eine
   echte, gemessene Verbesserung — Zocker-Archetyp fuehrt jetzt, Pp-Abweichung fast halbiert
   (47,6→23,1 bei n=48), rho 0,595→0,720 kaderfest (jeSeite 6) — und stoesst danach an eine
   strukturelle Grenze: `LAST` (die physische Zweikampf-Obergrenze) haengt deterministisch nur
   an power/health/determination, waehrend Charisma nur innerhalb eines
   wahrscheinlichkeitsbasierten Fensters wirken kann. Die offene Frage steht bewusst ungeloest
   im Bericht: **soll Selbstvertrauen (Charisma) auch die physische Hebe-Obergrenze selbst
   beruehren, nicht nur die Erfolgswahrscheinlichkeit darin?** Das ist eine Design-, keine
   Kalibrierfrage, und sie ist Chris' Entscheidung — bislang unbeantwortet.
5. **Die verbleibenden vier „Knapp"-Disziplinen** (Climbing, Basketball, Eiskunstlauf,
   Gewichtheben) brauchen weiterhin je eine Rezeptrunde nach Chris' Budget-Methode — aber jetzt
   gegen die ehrlichere kaderfeste Zahl, nicht gegen die alte Einzelkader-Zahl. Fuer Climbing und
   Eiskunstlauf ist das eine neue Erkenntnis dieser Runde: beide waren in der alten Messung noch
   „bestanden".

---

## 5a. Die Arena im Einzelnen — was gepruef ist und was noch offen

Aus Fables aelterem Bericht (`arena-duell-recherche-fable.md`, Wertformel-Runde) und der
frischen Recherche vom 03.09. (`arena-mini-dm-tdm-battlefield-rollout-plan.md`):

| Befund | Stand |
|---|---|
| Wertformel vergab 44 % fuer Getroffenwerden | **behoben** — `tank` gestrichen, `verh` auf 0,4 gesetzt, beides durchgemessen |
| Eignung war Slot plus Formkarte plus Trait | **behoben** — vierte Fundstelle derselben Luecke |
| Battlefield stellte Fuehrungsrollen faelschlich nach hinten (rho −0,49) | **behoben und nachgemessen** — Reihen-Fix vom 03.09., Saison-Validitaet 0,595 (kaderfest, 06.09.; stand zwischenzeitlich bei 0,619, die Bewegung dazwischen ist Kaderrauschen, s. Abschnitt 5 Punkt 1); die Zahl war frueher „nachzumessen", ist es nicht mehr |
| Zielwahl ist Geometrie statt Bedrohung | **weiterhin offen** — jetzt mit einem konkreten, ausgearbeiteten Vorschlag (K1, s. u.), aber ohne Commit an der Engine |
| Fechten gehoert nicht in die Arena | **behoben** — Fechten ist seit dem 03.09. eine Buehnen-Disziplin, taucht in dieser Tabelle nicht mehr auf |

### Die eine Entscheidung, die Chris gehoert

Der direkteste Weg, dem Staerkeren mehr Gelegenheiten zu geben, waere die **Schlagfrequenz**:
sie ist heute fuer alle identisch (`cdKuerzung` gibt konstant 0 zurueck, `abkling` teilt nur
durch die Ermuedung). Ein schneller, geschickter Kaempfer schlaegt also exakt so oft zu wie ein
langsamer, und genau deshalb korreliert die Zahl der Gelegenheiten nicht mit der Eignung,
waehrend der Schaden JE Gelegenheit es sehr wohl tut. Das ist aber KEINE Luecke, sondern eine
getroffene Entscheidung, inzwischen noch deutlicher belegt: der Kommentar an der Stelle zitiert
Chris woertlich — *„schau, dass Tempo nicht den Angriff beschleunigt — du musst die Mechaniken
wirklich von Eslabong uebernehmen, sonst funktioniert es nicht"* —, mit Verweis auf Eslabongs
eigene, tempounabhaengige Klassenkarten. Sie umzudrehen ist ein Eingriff in das Kampfgefuehl und
gehoert Chris, nicht der Automatik.

Die Alternative ohne diesen Eingriff ist Fables **K1**: Zielwahl nach Bedrohung statt nach
Naehe, mit Hysterese, damit niemand im Kreis laeuft — technisch ein Standardwechsel auf das
bereits existierende `zielP==="bedrohung"`-Overlay, kein Neubau. Dann bekommt der Starke nicht
mehr Schlaege, aber die Schlaege der anderen konzentrieren sich sinnvoller. Das ist der
naechste konkrete Schritt fuer alle drei verbleibenden Arena-Disziplinen — noch nicht
umgesetzt.

---

## 5b. Wie weit ist jede Disziplin? — die Prozentzahlen

Die Prozentzahlen sind meine Einschaetzung, keine Messung. Gewichtet ueber vier Achsen:
**Rangtreue 40 %** (die einzige gemessene), **eigene Mechanik 25 %**, **Bild und Bewegung
20 %**, **im echten Spielstand 15 %**. „Eigene Mechanik" heisst: hat die Disziplin Regeln, die
ueber das hinausgehen, was ihr Chassis fuer alle mitbringt.

| Disziplin | fertig | rho | Was steht |
|---|---:|---:|---|
| Basketball | 92 % | 0,769 | Live-Motor mit Zonen, Manndeckung und Spielzuegen · eigener Court · einzige Disziplin im echten Spielstand · **individuelle PPs jetzt aus dem echten Boxscore-Impact, nicht mehr aus dem alten PPS-Rang** (K3, 04.09.: Feldkorb-Punkte zur Haelfte als `technik`-Erwartungswert statt binaer, rho 0,757→0,772→0,769 [07.09., reines Kaderrauschen]) |
| Hockey | 71 % | 0,725 (Feldspieler) / 0,686 (alle 12), 26.09.-Nachtrag | Live-Motor mit Torwart, Bodychecks, Strafen und Ueberzahl · eigene Eisflaeche · Feldspieler-only-Messung jetzt Standard (Abschnitt 1a) · K3 (Tore halb als xG) gemessen umgesetzt, rho Feldspieler 0,651→0,719 · HK_TW_BASIS/HK_TW_REF nachgezogen (7,16/0,907→9,13/0,871), alle-12 dadurch 0,618→0,669, Feldspieler bit-identisch · ein struktureller Anlauf (Zoneneintritt) zweimal gebaut, beide Male bei groesserem n nicht haltbar, nicht committed — spuerbar besser als vor dieser Runde, aber nicht bei 0,80 · Chris hat die aktuelle Rangtreue fuer den Live-Betrieb ausdruecklich abgenommen (rangtreuer als echtes Eishockey, rho ≈ 0,40) · **produktiviert** (`docs/design/hockey-produktivierung.md`, PR #780, gemergt): `ARENA_RESOLVED_DISCIPLINE_IDS`, nutzt das bestehende Feldspiel-Chassis (kein neues), eigene Torwart-PPS-Referenz — im echten Spielstand, sobald ein Save Battle Mode nutzt |
| Fechten | 48 % | 0,825 (26.09.-Nachtrag) | Auf der Buehne (vorher Arena, rho 0,153) · Rangtreue bestanden, Puffer kleiner als in der 06.09.-Fassung notiert (0,840 → 0,816, Dokumentationsrueckstand, s. Vierter Nachtrag) · Rezept ein erster, unkalibrierter Entwurf, bewusst NICHT in dieser Runde umgebaut (Puffer 0,016 kleiner als das eigene Kaderrauschen 0,192 — Beobachtungspunkt fuer die naechste Neumessung, s. Sechster Nachtrag) · kein interaktiver Paar-Rechner (optional, nicht noetig fuer die Abnahme) · **Nachtrag 07.09.:** Waffenschwung-Pose zeigt jetzt IMMER eine Schwertwaffenebene statt der zufaelligen Kosmetik-Waffe, rho bit-identisch bestaetigt · nicht im echten Spielstand |
| Tennis | 48 % | 0,821 (26.09.-Nachtrag) | Auf der Buehne (vorher Feldspiel, rho 0,505) · Rangtreue bestanden · nicht im echten Spielstand · **Nachtrag 07.09. (Tennis-eigene Rezeptkalibrierung, s. `battle-mode.engine.js` Kommentar bei `BUEHNE_ART.tennis`):** das Rezept war bis hierher tatsaechlich 1:1 aus dem alten Feldspiel-Rezept uebernommen, nie gegen Tennis' eigene MATRIX gefittet (`docs/pm-briefings/pm-gesamtstand-07-09.md` Abschnitt 6 Punkt 5) — dieselbe Luecke wie bei Gewichtheben/Breaking vor deren NACHGEZOGEN-Korrekturen: TECHNIK (der Rollenkanal mit dem groessten Erfolgs-Koeffizienten) trug determination (Matrixgewicht 6) statt dexterity (12), und PUBLIKUM (der rauschaermste Kanal, reiner Festzuschlag) trug charisma (Matrixgewicht 4, das niedrigste der ganzen Matrix) mit 45 % Rollengewicht statt awareness (20). Nach dem #820-Symmetriefix war Tennis kaderfest bei 0,786 durchgefallen (s. PR #840, Nebenfund); mit der Rezeptkorrektur (nur `rezept`-Attributgewichte geaendert, keine Aenderung an der gemeinsamen Buehnen-Punkteformel) jetzt kaderfest 0,786 -> 0,825 (n=24, Saison 0,846 -> 0,839) — die anderen acht Buehnen-Disziplinen bit-identisch nachgemessen (`node scripts/miss-alle-disziplinen.mjs 24 gewichtheben showcase eiskunstlauf breaking wettessen speed-schach i-spy tennis fechten`). Ein Review-Anlauf hatte AUSDAUER testweise auf stamina:55/spirit:30/determination:15 verschoben (nicht Matrix-proportional: spirit (18) ist in Tennis' Matrix schwerer als stamina (12), die Verschiebung machte stamina aber noch dominanter) — Revert-Messung zeigte, dass das nicht tragend war (0,825 mit Original-Gewichten gegen 0,830 mit der Verschiebung, beides klar ueber der Schranke), AUSDAUER blieb deshalb unveraendert. Aspiratives 0,85-Ziel nicht erreicht — dafuer fehlt der Buehne weiterhin das Sinkhorn-Rezeptwerkzeug aus Recherche-Teil F.2. |
| Time-Trial | 55 % | 0,943 (15.10.-Nachtrag) | Kurvenmodell mit Linie und Risiko · Rangtreue bestanden, aber real gesunken (0,867 → 0,828, kaderfest reproduziert, s. Vierter Nachtrag — mutmasslich PR #848 ueber den geteilten Bahn-Chassis-Code) · Bild vom Chassis · **Nachtrag 04.10.:** J2 Live-Ampel (stille Messpunkte, Kipppunkt-Ticker, Regie) gebaut, bit-identisch; J1 nach Chris' Entscheidung nicht gebaut, s. Sechzehnter Nachtrag · **Nachtrag 15.10. (Stamina-Kalibrierung, s. Zwanzigster Nachtrag oben):** STEHEN nachgezogen (Climbing-Budget-Methode) — Stamina-Ueberschuss 22.09.-Rezept +8,8/+10,3 Pp (zwei Saatstroeme) → +3,5/+4,2 Pp, Dexterity-Loch -4,4/-4,1 → -0,7/-0,9, rho 0,923 → 0,943 (verbessert, nicht nur gehalten), Saison 0,902 → 0,951 · Isolation gegen die anderen vier Bahn-Disziplinen bestaetigt · **Nachtrag 15.10. (PP nach Zeit statt Platz, Task #105, s. Einundzwanzigster Nachtrag oben):** Margin-Formel gebaut (`marginAnteil:0.20`, Variante D/E) -- `bahnRangliste()` mischt 20 % Zeitabstand-Margin in die bisherigen Rangpunkte, Anker N..1 unveraendert; `MOTOREN["time-trial"].wert()` ruft dieselbe Funktion auf, PPS-Referenz neu gezogen. Pp 13,5/14,1 → 12,9/13,8 (Puffer ~11-12 Pp, weit ueber der 3-5-Pp-Marke), rho 0,943 → 0,943 bit-genau (erwartete Spearman-Invarianz) · Isolation erneut bestaetigt |
| Gewichtheben | 70 % | 0,843 (26.09.-Nachtrag) | Reissen und Stossen, Duelle je Slot, Nullwertung, eigenes Buehnenbild · Architekturfrage entschieden (04.09.): Charisma beruehrt jetzt auch die physische Hebe-Obergrenze (`HEBEN_TAGESMAX_ANSAGE_K`), nicht nur die Erfolgschance — rho 0,720 -> 0,887, Pp 23,1 -> 17,3, Korridor haelt bei beiden Werten · Ein-Zeilen-Umkehr dokumentiert, falls Chris die physische Obergrenze lieber unangetastet haette · **produktiviert** (`docs/design/gewichtheben-produktivierung.md`, S6): `ARENA_RESOLVED_DISCIPLINE_IDS`, eigenes Buehnen-Duell-Motor-Chassis (`spieleBuehneHeben`), individuelle PPs aus echten Zweikampf-kg, Gesamt-kg-Tiebreak — im echten Spielstand, sobald ein Save Battle Mode nutzt · **Nachtrag 07.09. (kuehner Versuch, `docs/design/gewichtheben-risiko-versuch-recherche-06-09.md`):** freiwilliger Zuschlag ueber das Ausgleichskilo im dritten Versuch, deterministisch aus ANSAGE, mit Verletzungsrisiko bei Misslingen und "Punktesieg"-Auszeichnung bei Gelingen — Belohnung bewusst NICHT in `u.summe`/`u.zweikampf`, sondern reines Ticker-/Boxscore-Ereignis (s. Recherche Abschnitt 2.5). #840 zog die Basislinie nach der #813/#820-Bisektion auf 0,847 zurueck; die frische Neumessung dieser Runde (07.09., an `main` `7a70413e`) bestaetigt seither **0,854** — Bewegung liegt innerhalb der eigenen Kaderrauschen-Spannweite (~0,21) und ist damit nicht von Null unterscheidbar, keine neue Rezeptaenderung. |
| Climbing | 48 % | 0,814 (26.09.-Nachtrag) | Steigung und Kraftbudget statt Antritt · nach PR 2 (26.09., Griffarten/Balance/Zeitlimit kalibriert) kaderfest wieder bestanden (vorher 0,790, knapp) · Bild vom Chassis |
| Speed-Schach | 45 % | 0,906 (26.09.-Nachtrag) | Duell-Variante der Buehne, Brett gegen Brett · beste Rangtreue im Feld ausser Staffel · eigenes Buehnenbild (Fokus-Brett, Uhren, Bewertungsbalken, PR #809) · **Produktivierung (06.09.) als PR vorbereitet** (`docs/design/speed-schach-showcase-produktivierung.md`): `ARENA_RESOLVED_DISCIPLINE_IDS`, neues Buehnen-Duell-Chassis (`spieleBuehneDuell`, generisch ueber `art.duell`), dabei einen vorbestehenden Motor-Fehler in der Duell-Paarung gefunden und behoben (Brettzahl zaehlte vorher ueber `art.jeSeite` statt die tatsaechliche Teilnehmerzahl) — noch nicht gemergt/im echten Spielstand, kein aktiver Save nutzt Battle Mode |
| Wettessen | 40 % | 0,872 (26.09.-Nachtrag) | Nur Buehnen-Durchgaenge mit eigenem Rezept · keine eigene Mechanik |
| Eiskunstlauf | 40 % | 0,878 (26.09.-Nachtrag) | Nur Buehnen-Durchgaenge mit eigenem Rezept · **Nachtrag 07.09. (Fable-Recherche `fechten-eiskunstlauf-breaking-politur-recherche-07-09.md`):** stand kaderfest knapp unter der Schranke (0,792, reines Verlaesslichkeitsproblem bei exzellenter Saisonzahl 0,944) — `rundenN` 6→12, `rundenDauer` 0,85→0,425 (Spearman-Brown-Fall, keine RNG-Kaskade wie bei Hockey) hebt kaderfest auf **0,875** (Saison 0,965), die anderen acht Buehnen-Disziplinen bit-identisch nachgemessen. Dazu die Waffenpose korrigiert: keine Waffenebene mehr beim Landen (vorher zufaellige Kampfwaffe je nach Kosmetik), rho-neutral · **Nachtrag 15.10. (E-F2, Zweiundzwanzigster Nachtrag oben):** bei ungerader Feldgroesse laeuft jetzt der Star solo statt des Schwaechsten (`fusioniereSeite()` paart ab Index `rest` statt immer ab 0) — rho je Spiel 0,919→0,905 (je-Seite 3) und 0,843→0,866 (je-Seite 5), beide Bewegungen innerhalb der Kaderrauschen-Spannweite, gerade Feldgroessen bit-identisch; Pp 19,9/17,8 (zwei Saatstroeme, unveraendert, da die Standardmessung die gerade Katalog-Feldgroesse nutzt) |
| Breaking | 40 % | 0,833 (26.09.-Nachtrag) | Nur Buehnen-Durchgaenge mit eigenem Rezept · keine eigene Mechanik · **Nachtrag 07.09. (dieselbe Recherche wie Eiskunstlauf):** stand kaderfest mit knappstem Puffer aller bestandenen Disziplinen (0,804, nur 0,004 ueber der Schranke) — `rundenN` 4→8, `rundenDauer` 1,25→0,625 hebt kaderfest auf **0,869** (Saison 0,951). Dazu dieselbe Waffenpose-Korrektur wie Eiskunstlauf, rho-neutral |
| Showcase | 40 % | 0,896 (26.09.-Nachtrag) | Nur Buehnen-Durchgaenge mit eigenem Rezept · kaderfest bestanden (vorher knapp, reines Kaderrauschen) · **Produktivierung (06.09.) als PR vorbereitet** (`docs/design/speed-schach-showcase-produktivierung.md`): `ARENA_RESOLVED_DISCIPLINE_IDS`, neues Buehnen-Auftritt-Chassis (`spieleBuehneAuftritt`, Seitenstand = Summe der Auftrittswerte, wie `updateHudBuehne()` es schon live zeigt) — noch nicht gemergt/im echten Spielstand, kein aktiver Save nutzt Battle Mode |
| **Takeshi's Castle** | **50 %** | **0,874 (26.09.-Nachtrag)** | **Kaderfest bestanden (vorher als 0,697/durchgefallen, dann 0,886 dokumentiert — beides Dokumentationsrueckstand, s. Vierter Nachtrag)** · Hindernisse, Nerven, Burgpunkte, drei Kurse, zehn Fallen (PR #810) · PR #813 (Route+Chaos) offen, nicht Voraussetzung fuer die Abnahme · **13.09.: der TYP der Falle entscheidet den Sauber-Wurf mit (`fallenKoennen:0.75`) — vorher wuerfelte an allen vierzehn Fallen dieselbe TECHNIK, die Sauber-Quote desselben Laeufers an starker und schwacher Falle lag 1,3 Pp auseinander, jetzt 13,8 Pp; rho 0,861 → 0,883, s. `takeshi-hindernis-vs-strecke-recherche-13-09.md`** · nicht im echten Spielstand |
| **Staffel** | **48 %** | **0,906 (06.10.-Nachtrag, n=24, Schalter aus)** | **Kaderfest bestanden, beste Rangtreue im gesamten Feld (vorher als 0,681/durchgefallen dokumentiert — reines Kaderrauschen, s. Abschnitt 1)** · Abschnittszeit, stufenlose Uebergabe, Kurve, Zug an der Spitze · nicht im echten Spielstand · Paket O2 „Marke und Zug" hinter QA-Schalter (Standard aus) · **Nachtrag 06.10. (Siebzehnter Nachtrag):** Tempo-Kanal-Rezept nachgezogen (ANTRITT/ENDTEMPO verloren Speed/Stamina-Uebergewicht, gewannen Dexterity/Awareness/Spirit; `KURVE_KOSTEN` 0,12→0,20) — mit Schalter KI rho 0,933 (n=48/96, vorher 0,937), **Sentinel vigilante-armageddon 0,845 — jetzt ueber 0,80** (vorher 0,756, bestes vorher 0,797), Pp 21,1/22,0 (vorher 35,6/37,9, Ziel ≤25 **erreicht**), Star Rang1 60,0 % (vorher 61 %, statistisch flach, bleibt unter dem Vor-O2-Stand 69 % — Ursache laut O2-Papier der haelftig geteilte fliegende Gewinn, nicht der Tempo-Kanal, absichtlich nicht angefasst). Wechsel-/Zug-Mechanismus (TECHNIK/WUCHT/ZUG_FADE/FLIEG_MAX) byte-identisch, alle Extremvarianten (Angreifen/Absichern/Zufall/Kader-Regel) jetzt ebenfalls ueber 0,80 · **Nachtrag 11.10. (Achtzehnter Nachtrag):** O7 „Eingespielte Paare" gebaut (Paar-Zaehler im Spielstand, bis +0,10 auf Q, ab drei Spielen engere Streuung) — rho 0,933 → 0,933 (zufaellige Paar-Geschichte) / 0,941 (alle eingespielt), Sentinel 0,832/0,840, Pp 20,9/21,6 bzw. 22,2/21,5; dabei die Bein-Reihenfolge im Produktivpfad auf die Slot-Reihenfolge korrigiert (vorher lief der Kader-TDM-Beste Bein 1, egal welcher Slot) |
| I-Spy | 35 % | 0,756 (26.09.-Nachtrag; die alte 0,684 hier war bereits vor P1-Prototyp-Runde in Abschnitt 7 stale) | Duell-Variante der Buehne · Spielerwert auf eigene Punkte umgestellt · P1-Prototyp "Spur statt Los" gebaut, gemessen, verworfen (Abschnitt 7) · I-2k "Kennerblick" (07.10.) gebaut, gemessen, verworfen (Abschnitt 7, Nachtrag) |
| Spurt | 55 % | 0,906 (26.09.-Nachtrag) | Hindernislauf statt Ermuedungssprint (05.09., `spurt-modellierung-recherche-05-09.md` Prototyp P6): Zeitpreis je Hindernis nach Sub-Skill (0,36–0,84 s), Rempler gedaempft, Ermuedung halbiert — rho 0,652 → 0,871, Dexterity-Einfluss 3,5 % → 16,7 % · Huerden, Windschatten, Rempler, drei Rennplaene · Bild vom Chassis · **Nachtrag 14.09. (Produktionsanbindung, s. Siebter Nachtrag oben):** Feldgroesse 4 → 6 behoben (Opus-Review PR #881 Fund F1), rho 0,871 → 0,894 · eigene Bewegungspose ergaenzt (`stepHuerden`, war die letzte der vier Bahnen ohne, wie Time-Trial vor PR #908) · **jetzt produktiviert** (`ARENA_RESOLVED_DISCIPLINE_IDS`/`ARENA_BAHN_DISCIPLINE_IDS`) — im echten Spielstand, sobald ein Save Battle Mode nutzt · **Nachtrag 04.10.:** Paket S-N1+S-N2 (Joker 8 % + Kriechen) hinter QA-Schalter gebaut (Standard aus, bit-identisch); mit Schalter rho 0,910 (heute 0,880, n=24), Pp 18,7/15,6, Stillstand und Saeulenzeit 0 %, s. Sechzehnter Nachtrag |
| **Football** | **32 %** | **0,818 (26.09.-Nachtrag — die alte 0,516 war stale, keine heutige Codeaenderung an Football, s. Zwoelfter Nachtrag)** | **Neuer Live-Motor** (Downs, Line of Scrimmage, echte Formationen, Snap-Phase, fuenf sichtbar unterschiedliche Spielzuege) statt des alten Vorab-Pfads · strukturell der groesste Fortschritt seit der letzten Fassung · Rezept war beim Umstieg vollstaendig ungemessene Platzhalter (Kopfzahl zunaechst RUECKWAERTS, 0,345→0,305), seither **gegen echte NFL-2024-Quoten kalibriert** (`football-rezept-kalibrierung.md`, →0,460), mit einer Down-Verdrahtung in vier zuvor toten Entscheidungsfunktionen nachgezogen (`football-review-bugfixes.md`, →0,468) und mit einem eigenen `spielEignung`-Block neben der gesperrten Matrix weiter angehoben (PR #803, 05.09., →**0,516**) · Anzeige/Teamstaerke/KI-Kauf ordnen Football weiterhin nach der alten Matrix, das Minispiel nach der neuen (bekannter, akzeptierter Nebeneffekt aus PR #803, Chris' Entscheidung offen) · nicht im echten Spielstand |
| Mini-DM | 35 % | **0,588 / 0,576** (07.10., Strom 1/2; vorher 0,365/0,363) | Gemeinsamer Arena-Motor mit eigenen Slots · Wertformel und Eignung repariert · **Nachtrag 07.10. (Arena-Persoenlichkeit P1, `arena-zielwahl-opus-empfehlung-02-10.md` Abschnitt 10):** Zusammenhalt ist Handwerk (`ARENA_ART["mini-dm"].persHandwerk:["z"]`, alle auf "ausgewogen"), Zielneigung/Haltung/Bindung bleiben Persoenlichkeit — rho Saison 0,311 → 0,595/0,643, 10 von 10 Paarung-Strom-Faellen besser, Paare ≥15 67/66 → 77/76 %, Team-Ergebnistreue 88,7 → 86,5 %, **Pp 77,9/85,2 → 55,6/43,9** (n=12, besser, aber weiter ueber 25) · gemessen wird weiter das 4-gegen-4, nicht das FFA |
| TDM | 30 % | 0,324 / 0,247 (07.10., Strom 1/2, unveraendert) | Aeltester Motor, am staerksten eingemessen · **Nachtrag 07.10. (P1):** mit Zusammenhalt+Bindung als Handwerk (V9) gemessen 0,416/0,432, Star Rang 1 2 → 14–15 %, A–E bestanden — aber **vorerst nicht eingeschaltet** (`persHandwerk:[]`), weil die Pflicht-Pp-Messung (F) auf der ueberlasteten Messmaschine nicht ins Ziel kam; Einschalten ist eine Zeile, sobald F gemessen ist |
| Battlefield | 30 % | 0,399 / 0,391 (07.10., Strom 1/2, unveraendert) | Aufstellung repariert und nachgemessen · **Nachtrag 07.10. (P1):** mit V9 gemessen 0,583/0,616, Saison-Validitaet 0,31 → 0,81/0,76, A–E bestanden, aber **Pp 35,7/48,6 → 62,8/85,4** (Kriterium F klar verfehlt) — nach Abbruchregel 1 `persHandwerk:[]`, bit-identisch zum Stand davor; braucht zuerst die TMP/AUS-Pp-Reparatur am Chassis |

**Kein Durchschnitt ueber alles**, weil die Achsen ungleich schwer wiegen: die neunzehn
Disziplinen ausserhalb von Basketball koennen zusammen keine 15 % erreichen, solange sie nicht
im Spielstand laufen, und die vierzehn ohne eigenes Bild keine 20 %. Wer die Zahlen heben will,
hebt sie am billigsten ueber diese beiden Achsen, nicht ueber Rezepte.

---

## 6. Das Werkzeug

`window.__arena.disziplinProbe(dId, {n, kaderFamilie})` baut, laesst laufen und sammelt
`wert()` und `eig` je Teilnehmer ein — fuer alle vier Chassis ueber dieselbe
`MOTOREN`-Schnittstelle, seit dem 03.09. optional ueber mehrere Kader-Varianten statt eines
einzigen fest verdrahteten Testkaders (s. `docs/design/messgrundlage-kaderfest.md`).

```
node scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...]                # kaderfest, Standard
node scripts/miss-alle-disziplinen.mjs [spiele] [disziplin ...] --einzelkader  # alte Einzelkader-Messung
node scripts/miss-alle-disziplinen.mjs [spiele] gewichtheben --je-seite=<6|4|2> # Gewichtheben mit anderer Kadergroesse
```

Ohne Disziplinliste laufen alle zwanzig — das dauert rund elf Minuten (fuenf Kader-Varianten
je Disziplin, n=24). `scripts/pruefe-rangtreue-schranke.mjs` nutzt denselben Kern
(`scripts/lib/rangtreue-messung.mjs`) fuer die CI-Schranke gegen die eingecheckte Basislinie
(s. Abschnitt 2b fuer deren aktuellen Pflegezustand).

## 7. I-Spy: P1-Prototyp "Spur statt Los" gescheitert, Ist-Stand bleibt (26.09.)

`docs/design/i-spy-opus-konzeptreview-26-09.md` diagnostizierte das I-Spy-Plateau (rho je Spiel
0,756, Saison 0,909, Zeile 331) als Konzept- statt Zahlenproblem und schlug als Hauptvorschlag P1
"Spur statt Los" vor (eigene, personengebundene Spuren statt eines geteilten Zwoelf-Truhen-Pools,
angesammelter Spuersinn statt Spuerwurf je Tick, eine echte Graben-oder-Knacken-Entscheidung, zwei
Konten statt Teilpunkten) — mit einem PR-0-Abbruchkriterium, weil die eigene rho-Schaetzung
(0,78–0,84) ausdruecklich ungemessen war.

**Der Prototyp wurde gebaut (isolierte Worktree, nichts am Motor committet) und gemessen — er
verfehlt alle drei Bedingungen des Abbruchkriteriums klar, nicht knapp:**

| Kennzahl | Ziel (Abbruchkriterium) | Beste gemessene P1-Konfiguration |
|---|---|---:|
| rho je Spiel (Median, n=24) | ≥ 0,78 | 0,659–0,689 (acht Varianten getestet) |
| Paarweise besser als Ist-Stand | ≥ 4 von 5 | **0 von 5** |
| Star auf Rang 1 | ≥ 47,5 % | 38,3 % |

Diagnose (Details, volle Messtabelle mit acht Varianten und Reproduktionsschritten:
`docs/design/i-spy-p1-prototyp-befund-26-09.md`): die im Konzeptreview vorgeschlagene Art-Wahl
("die Rätselart, deren Knack-Sub-Skill am höchsten ist") schneidet jeden Spieler auf nur drei der
zehn Matrixattribute zusammen — ohne die geteilte Truhen-Ressource des Ist-Stands, die Spieler
bisher inzidentell zu mehreren Rätselarten je Spiel zwang, fehlt der Kanal, der die breite
`eig`-Summe stützt. Eine gemessene Abschwächung (Knackchance aus dem Mittel aller drei Sub-Skills
statt dem Maximum) hob die Saison-Validität von 0,671 auf 0,776 — die groesste Einzelbewegung aller
Stellschrauben — reicht aber nicht ueber die Schranke. Kein Bug: die Engine lief in allen acht
Varianten fehlerfrei, das Verhalten ist monoton im Koennen; das Problem liegt in der Struktur.

**Entscheidung: I-Spy bleibt beim Ist-Stand** (0,756/0,909, Zeile 331) — kein halbfertiger Umbau in
`battle-mode.engine.js`. Naechstbeste Ideen (nicht umgesetzt, s. Befund-Dokument Abschnitt 5): P2
"Mehrwege im Finden" auf dem BESTEHENDEN Kern (ohne die P1-Kernmechanik), eine P1-Variante mit
deterministischer Rätselart-Rotation statt fixer Spezialisierung, oder Chris' Entscheidung zur
"ehrlicheren Abnahme" aus `CLAUDE.md` (Ist-Stand erfuellt dort 3 von 4 Bedingungen, Star Rang1 nur
2,5 Punkte unter der Schranke).

**Nachtrag 07.10. — I-2k „Kennerblick" (Mehrwege im Finden) gebaut, gemessen, verworfen.** Chris hat
den Prototyp aus `docs/design/i-spy-fable-empfehlung-02-10.md` freigegeben; Befund dort in Abschnitt
10. Nullprobe bit-identisch, dann Dosisreihe 0,80/0,85/0,90: rho je Spiel 0,717/0,724/0,738
(Ist 0,750), Saison 0,818/0,818/0,804 (Ist 0,881), Star Rang 1 39,2/37,5/39,2 % (Ist 43,3 %),
Paartreue 93,6/93,4/92,9 % (Ist 94,6 %), Pp bei 0,90 25,9/19,0 (n=24). Sechs der acht Zeilen des
Abbruchkriteriums verfehlt (a bis e in jeder Dosis) — **nicht gemergt, I-Spy bleibt beim Ist-Stand**
(Basislinie 0,750/0,881). Ursache: der Nebenweg hebt das Mittelfeld mit hoher Knack-Kompetenz,
nicht den Star (bei Umbrafond liegt 0,85·KENNERBLICK unter SPUERSINN). Die Entscheidung G1* mit
Toleranz vs. dritter Anlauf liegt bei Chris; die dafuer verlangte n=48-Nachmessung des Ist-Stands
liest Star Rang 1 47,1 %, Top 2 77,1 %, Paartreue 94,5 %, Saison-Median 0,839.

## 8. Speed-Schach: „Die Uhr wird der dritte Spieler", Stufe 1 + 2 — gebaut, hinter Flag AUS (Nachtrag 04.10.)

Quelle: `docs/design/speed-schach-nachtkonzept-03-10.md` (Abschnitt 3.2/3.3), von Chris zum Bau
freigegeben. Stufe 3 (Armageddon) bewusst **nicht** gebaut (Klasse T, abgelehnt); auch sonst kein
Mechanismus, der ein 3:3 erzwingt oder verhindert. Klasse B, deshalb hinter
`BUEHNE_FLAGS.speedSchachUhr` in `battle-mode.engine.js`, **Standard 0 = aus** — jeder echte
Spielstand laeuft unveraendert (Muster `sandsackVorschauAktiv`). Einschalten fuer Messungen:
`--flags=speedSchachUhr:1|2` an `miss-alle-disziplinen.mjs`, `messe-arena-einfluss.mjs`,
`miss-speed-schach-spiegel.mjs` und dem neuen `miss-speed-schach-uhr.mjs` (Brett-Kennzahlen).

Gebaut: TEMPO (speed 50/dexterity 30/awareness 20), entkoppelte Uhr 12 s/17 s × (1+(50−TEMPO)·0,022),
Start 180 s, Zeitnot unter 30 s, `u.geflaggt`/`u.zeitSieg` im Paarungsblock (genau einer geflaggt →
Brett auf Zeit verloren, sonst `vorteil`), ein gemeinsamer Brettentscheid `duellBrettSieg()` fuer
alle fuenf Leser. Stufe 2: Ansage rechnen/normal/blitzen (×1,30/+4 pp · ×1 · ×0,72/−4 pp), Zeitnot
−0,10·(1−NERVEN/100)·1,6 auf die Erfolgschance, Restzuege nach dem Blaettchen 0 Punkte, KI =
Zeitbudget-Regel (25 s Rand). Uebergabe `{d,slot,haltung}` im Motor und im Adapter-Typ angelegt
(die Einsatzliste selbst hat noch kein Haltungsfeld — Grundgeruest der Konsultation, Zeile 0).

Gemessen am echten Motor, kaderfest (Familie live-save, 5 Paarungen), 04.10.:

| | Flag aus (heute) | Stufe 1 | Stufe 2, KI beidseitig | Papier-Sonde (5.2, KI) |
|---|---:|---:|---:|---:|
| rho je Spiel (Median, n=24) | 0,898 | 0,898 (bit-identisch) | **0,909** | 0,923 |
| rho je Spiel 4 / 2 je Seite | 0,914 / 0,906 | — | 0,915 / 0,892 | — |
| Pp n=48, zwei Saatstroeme | 17,7 / 17,6 | 17,7 (bit-identisch) | **11,8 / 11,4** | 12,2 / 13,4 |
| Pp n=24 gestueckelt 4×6, zwei Stroeme | 17,2 / 18,4 | — | **12,6 / 11,3** | — |
| speed-Anteil (Matrix 10) | 7,0 % | 7,0 % | 10,2 % | 8,5 % |
| Spieler geflaggt (n=48 je Paarung) | — | 26,8 % | 5,6 % | 1,2 % |
| Brett auf Zeit gegen den Vorteil | — | **3,9 %** | **0,0 %** | 0,0 % |
| Mannschaftskampf 3:3 | 22,5 % | 21,7 % | 20,4 % | ~30 % |
| Spiegeltest Heim:Gast (600, identischer Kader) | 256:260 | 256:260 | 249:243, Bretter 2,52:2,52 | — |

„Kein Knopf immer besser" (Heimsieg gegen KI-beidseitig 67,5 % / Gastsieg 12,1 %, die Familie ist
heimlastig, s. Flag aus 68,3/9,2): Heim pauschal rechnen 20,4 %, pauschal blitzen 63,8 %; Gast
pauschal rechnen 9,2 %, blitzen 7,9 % — beide Pauschalen verlieren auf beiden Seiten gegen die
KI-Regel. Extremfaelle: alle rechnen rho 0,839 (47 % geflaggt, 16,7 % Entscheide gegen den
Vorteil), alle blitzen 0,887. KI-Ansagen: rechnen 44 % · normal 17 % · blitzen 38 %.

**Ehrliche Befunde.** (1) Der echte Kader streut TEMPO von 10 bis 99 (Quartile 34/75) — viel
breiter als die synthetische Sonde. In **Stufe 1 allein** flaggt deshalb praktisch jeder unter
TEMPO 35 und keiner ueber 40: 46,5 % der Bretter werden auf Zeit entschieden, fast immer im Einklang
mit dem Vorteil, aber deterministisch nach TEMPO statt als Ereignis. Stufe 1 ohne Stufe 2 ist so
nicht empfehlenswert; mit Stufe 2 waehlen langsame Haende Blitzen, und nur noch 5,6 % flaggen.
(2) Mit der Zeitbudget-KI auf **beiden** Seiten entsteht **kein** Sieg auf Zeit gegen den Vorteil
(0,0 %, wie die Sonde in 5.2 und deren Lesart 5.3 Punkt 5): Botez-Hansen-Momente kommen nur aus
Manager-Entscheidungen (Heim rechnen: 22,2 %). Sensitivitaet, nicht eingebaut: KI-Rand 10 s →
0,7 %, 0 s → 3,3 % (rho 0,901, Pp 11,8) — eine einzige Konstante (`SCHACH_KI_RAND_S`), falls Chris
das Zielband 1–5 % auch ohne Manager-Eingriff will.

## 9. Wettessen: „Die Mauer, die Haltung" (K1 + K2) — gebaut, hinter Flag AUS (Nachtrag 04.10.)

Quelle: `docs/design/wettessen-nachtkonzept-03-10.md` (Abschnitt 3 K1/K2, Anhang A), von Chris
freigegeben. K3 (Tunken) nicht gebaut; keine Disqualifikation, kein Live-Eingriff, `rundenN`/
`rundenDauer`/60 s Sendezeit unveraendert. Klasse B hinter `BUEHNE_FLAGS.wettessenMauer`
(0 aus · 1 K1 · 2 K1+K2), **Standard 0**. Eigene Weiche `mauer:true` an `BUEHNE_ART.wettessen`;
`ermued` entfaellt nur dort und nur mit Flag, die anderen fuenf Buehnen bleiben unberuehrt.
Messwerkzeug neu: `scripts/miss-wettessen-mauer.mjs` (echter Motor, kaderfest, inkl. Erwartung je
Esser und Haltung ueber 40 feste Zufallsstroeme — der „tote Knopf"-Test).

Gebaut: Fuellstand = Summe der Minutenpunkte, K = 65 + AUSDAUER·5 (Steigung 5 behalten — health/
stamina liegen nur +0,4 bis +1,0 ueber der Matrix, die Stellschraube „4" war nicht noetig);
Mauerfaktor 0,45+NERVEN·0,005, Erfolg −0,05, halber Bonus; Minute 10 doppelter WAGNIS-Trade-off,
voller Bonus. K2: Sprint/Gleichmaessig/Schlussspurt, KI nach NERVEN (≥60 Schlussspurt, <45
Gleichmaessig, sonst Sprint), Uebergabe `{d,slot,haltung}`.

**Kalibrierung K2 am Motor** (das Papier warnte: erster Satz „Sprint immer am besten"). Am echten
Motor kippte es mit den Startwerten andersherum: Sprint beste Wahl fuer 7 % (toter Knopf),
Schlussspurt 69 %, beste Haltung staerker an der Eignung (0,46) als an NERVEN (0,39). Raster ueber
fuenf Konstanten, gewaehlt: Sprint-Erfolg −0,10 → **−0,07**, Schlussspurt-Bonus ×1,5 → **×1,18**,
NERVEN-Zuschlag 0,004 → **0,006**, frueh ×0,97 → **×0,965** (Sprint-Basis ×1,10, K ×0,92 und
Minuten wie im Papier). Ergebnis n=24 × 5 Paarungen:

| Beste Haltung (Erwartung) | Sprint | Gleichmaessig | Schlussspurt |
|---|---:|---:|---:|
| alle Esser | 26,7 % | 26,8 % | 46,5 % |
| NERVEN < 45 | 17,6 % | 79,2 % | 3,3 % |
| NERVEN 45-59 | 35,1 % | 44,1 % | 20,9 % |
| NERVEN ≥ 60 | 25,4 % | 2,6 % | 72,0 % |

rho(beste Haltung, NERVEN) 0,657 > rho(…, Eignung) 0,625. KI trifft die beste Haltung in 63 %,
Verlust gegen das Optimum 2,3 Punkte je Esser — jede Pauschale verliert mehr (alle Schlussspurt
3,5 · alle Sprint 5,9 · alle Gleichmaessig 7,2): kein Knopf ist immer besser. Schwaechste Stelle:
im Band NERVEN 45-59 waehlt die KI Sprint, im Mittel waere dort Gleichmaessig knapp besser (44 zu 35 %).

Gemessen am echten Motor, kaderfest (Familie live-save), 04.10.:

| | Flag aus (heute) | K1 | K1+K2, KI | Papier-Sonde (ohne Slot/Form) |
|---|---:|---:|---:|---:|
| rho je Spiel 6 je Seite (n=24) | 0,866 | 0,908 | **0,910** | 0,951 → 0,962 |
| rho je Spiel 4 je Seite (n=24) | 0,801 | 0,833 | **0,848** | — |
| rho je Spiel 2 je Seite (n=48) | 0,771 (knapp) | 0,792 (knapp) | **0,811** | — |
| Pp n=48, zwei Saatstroeme | 14,1 / 15,0 | 9,2 / 9,8 | **8,7 / 10,0** | 11,8 → 12,2 |
| will-Anteil (Matrix 26) / torment (6) | 22,5 / 12,0 | 25,6 / 7,4 | 25,3 / 9,0 | — |
| Pp alle Sprint / alle Schlussspurt | — | — | 8,1 / 7,5 | 13,5 / 12,0 |
| Mauer-Minute Median, Spanne | — | 7, 4-10 | 6, 4-10 | 7, 4-10 |
| Spiegeltest Heim:Gast (300) | 154:146 | 149:151 | 152:147 | — |

Kurve je Minute (K1+K2): 73 72 73 72 69 61 56 59 58 63 — statt der flachen Ist-Linie. Extremfaelle
rho (6 je Seite): alle Sprint 0,913, alle Gleichmaessig 0,908 (= K1, bit-identisch), alle
Schlussspurt 0,909; einseitige Pauschalen 0,909-0,914, Heimsieg 46,7-48,3 % gegen 50,0 % mit KI.

**Offen/ehrlich:** (1) Die mittlere Seitensumme sinkt mit der Mauer um ~10,5 % (Spiegel 4744 → 4242
Punkte) — die PPS-Referenz `data/generated/wettessen-pps-referenz.json` ist seit dem 04.10.
(Nachtrag) MIT `wettessenMauer:2` gezogen (`scripts/ziehe-buehne-pps-referenz.ts wettessen
--flags=wettessenMauer:2`, 64 Fixtures je Feldgroesse 2-6, Feld `buehneFlags` in der Datei).
Mediane je Feldgroesse 847/798,5/764,5/742/699,5 → 781,5/745/703/666/632 (−6,7 bis −10,2 %),
iKrass nur −0,2 bis −3,6 % (1230 → 1197 bei 5). Der Median-Esser bekommt damit wieder genau
1,38 PPS (5,5 · 0,25); gegen die alte Referenz laege er mit Mauer bei 1,02-1,10. **Kopplung:**
die Referenz wird unabhaengig vom Schalter statisch importiert — sie und `BUEHNE_FLAGS.wettessenMauer=2`
muessen GEMEINSAM live gehen; mit Flag aus gegen die neue Referenz waere Wettessen ueberbewertet. (2) Bei 2 je Seite liegt schon der heutige Motor knapp unter 0,80 (0,771, n=48,
Spannweite 0,30); K1+K2 hebt ihn darueber. (3) Die Einsatzliste hat noch kein Haltungsfeld —
ohne Grundgeruest entscheidet immer die KI-Vorgabe.

**Climbing-Kontakt (14.10., Produktions-PR, Konzept `docs/design/climbing-kontakt-konzept-14-10.md`
Anhang A).** Chris' Freigabe fuer E4, woertlich: „ja möchte ich, unsere oly ist ja ein brutalerer
sport als das normale climbing" — dreht sein eigenes Veto vom 24.09. (G-1 abgelehnt) fuer eine
gedeckelte, „kein Sturz, nur Balance/Zeit"-Form um. Gebaut: zwei Kreuzungsgriffe je Routenpaar
(Index 4/7 der zehn `hindernisse`), an denen der fuehrende Duellpartner den aufholenden
herunterziehen kann (Zugstaerke aus WUCHT, Widerstand aus GLEICHGEWICHT+Balance), mit einem
eigenen Wehren-Gegenwurf, der den Balanceverlust bei Erfolg auf einen kleinen Rest drueckt.
Schreibt ausschliesslich `u.balance` des Gezogenen — kein Kanal aendert `u.hoch`, einen Sturz
oder einen Rang direkt ("kein Zug durch fremde Hand").

Patch 1:1 aus dem Konzeptpapier (`kreuzungsPos`-Block in `BAHN_ART.climbing`, Kontakt-Block in
`stepSpurt()` vor der HUERDEN-Schleife, Diagnosefelder in `wandProbe()`), diesmal gegen die
PRODUKTIONSDATEI gemessen statt gegen eine disposable Kopie — frisch verifiziert, nicht nur aus
dem Konzeptpapier kopiert:

| Kennzahl | Strom 1 (1337/7919) | Strom 2 (424242/6089) | Ziel |
|---|---:|---:|---|
| rho je Spiel (kaderfest) | 0,833 | 0,816 | > 0,80 |
| Pp-Abweichung (n=48) | 12,0 | 9,5 | ≤ 25 |

Ereignisse/Rennen 3,83, 93 % der Rennen mit ≥ 1 Ereignis, Wehr-Erfolgsquote 49,3 %, Ziehender von
Heimseite 53,0 % (wandProbe, n=300) — alle vier Werte reproduzieren das Konzeptpapier exakt, kein
Drift gegenueber dem Stand vom 14.10. `node --check`/`eslint` auf der Engine: 0 neue Fehler/
Warnungen gegenueber der Basislinie.

## 10. Feldspiel-Taktik-Karte: gemeinsames Fundament, Basketball P4 (15.10.)

Quelle: `docs/design/feldspiel-taktik-karte-fundament-15-10.md`. Chris' Sammel-Freigabe ("ja
ueberall D, bau weiter") auf `fable-ideen-feldspiel-30-09.md` 2.2 ("Eine Taktik-Karte, drei
Optionssaetze"), Basketball zuerst. **Reines Fundament, Klasse A, bit-identisch gemessen** — kein
Mechanik-Umbau. Zwei Abhaengigkeiten vorab geprueft: Task #31 ("Spiel des Tages") hat nur die
"Drei Momente" gebaut, **nicht** den vollen Replay aus 2.1 — die Praemisse "ohne Replay ist jede
Taktik-Karte ein Formular" bleibt fuer eine manager-seitige UI offen. Task #33 (F1/B1) hat
Basketball P4 an keiner Stelle vorbereitet.

Gebaut in `battle-mode.engine.js`: `FELDSPIEL_ART.<disziplin>.taktik`-Schema (disziplin-generisch,
nur Basketball gefuellt), die vier P4-Schalter (Angriff/Verteidigung/Screen-Coverage/Bretter) 1:1
aus `basketball-opus-konzeptreview-26-09.md`, eine deterministische KI-Vorgabe je Schalter (liest
nur bestehende Rezeptwerte, kein `rr()`), und `berechneTaktikAuto`/`effektiverTaktik`/`setzeTaktik`
nach dem Muster von `berechneFokusAuto`. Die neuen Felder (`fsLive.taktikAuto`/`taktikManuell`)
werden von KEINER Mechanik gelesen — nachgewiesen per Grep ueber die ganze Datei.

| | vorher (HEAD) | nachher (Fundament) |
|---|---:|---:|
| rho je Spiel (n=24, Median) | 0,795 | **0,795** |
| rho Saison (Median) | 0,881 | 0,881 |

Bit-identisch. Pp (`messe-arena-einfluss.mjs basketball 24`): **33,7 Pp**, gegen die seit 26.09.
dokumentierte, unveraenderte Verletzung von 33,4 Pp (`gesamtstand-audit-13-10.md` Zeile 100) —
kein neuer Schaden, nur das bekannte, hier nicht angefasste Rezeptproblem.

**Bewusst nicht Teil dieser Runde:** die Mechanik-Bindung je Schalter (zwei der vier Schalter
haengen an P1 Foul-System/P3 Pick-and-Roll, die noch nicht existieren) und die UI-Integration in
den Matchday-/Lineup-Fluss (eigenes Vorhaben, s. `app/foundation/legacy-lineup-lab/`) — beides
klar als naechster Schritt dokumentiert, nicht halbfertig gebaut.

## 11. I-Spy: Raumwahl (I-1) gebaut, Standard bleibt Werkstatt (15.10.)

Chris' Freigabe ("ja ueberall D, bau weiter"), Spezifikation `docs/design/fable-ideen-arena-
ispy-30-09.md` Abschnitt 6/I-1, Kontext `docs/design/i-spy-fable-empfehlung-02-10.md` Abschnitt
8. Voller Befund: `docs/design/i-spy-raumwahl-i1-15-10.md`.

Gebaut: drei Raeume (Archiv/Werkstatt/Salon) als Varianten der Fundort-Art-Verteilung — gleiche
zwoelf Positionen, gleiche Stufenmultimenge, nur die Art-Beschriftung zweier kleiner
Stufe-1-Bloecke wandert (Archiv 48,4/35,5/16,1 %, Werkstatt — unveraendert — 41,9/35,5/22,6 %,
Salon 35,5/48,4/16,1 % Logik/Verhoer/Mechanik). Kein neues Attribut, kein neues Rezept. Eine
intelligente KI-Regel (Argmax ueber das Team-Mittel der drei Knack-Sub-Skills) ist vollstaendig
gebaut, dazu manuelle Uebersteuerung je Seite (`window.__arena.ispyRaumWahl()`, Muster wie
`buehneHaltungTest`).

**Gemessener Befund, der den Plan korrigiert hat:** die Spezifikation nahm an, die KI-Regel sei
"per Konstruktion" rho-neutral (wie die Bahn mit ihrer Standardaufstellung). Nachgemessen
(kaderfeste live-save-Familie) bewegt der reine Argmax als Standard rho/Spiel von 0,750 auf
0,700 — getragen von EINER einzigen Kader-Paarung (Team-Mittel-Marge 14,9 Punkte, ihr eigenes
rho faellt dort von 0,750 auf 0,649), kein gleichmaessiger Effekt ueber alle fuenf Paarungen.
Kontrollmessung (beide Seiten fest auf Werkstatt) reproduziert exakt 0,750/0,177/0,881/0,210 —
die Verdrahtung ist korrekt, der Effekt kommt ausschliesslich aus der Raum-Differenzierung
selbst. Ein Schwellenwert-Versuch (Marge ≥8-13 vor dem Wechsel) aenderte fast nichts (0,700 →
0,703-0,704); erst eine Schwelle praktisch ausserhalb jeder realistischen Marge naeherte sich
wieder der Baseline an.

**Entscheidung:** der echte Standard ohne jede Vorgabe ist "Werkstatt fuer beide Seiten" (bit-
identisch zum Ist-Stand), die intelligente Wahl bleibt als explizite vierte Option (`"auto"`)
verfuegbar, aber kein stiller Standard. Gemessen, Standardpfad:

| Kennzahl | Wert |
|---|---:|
| rho je Spiel (kaderfest) | 0,750 (bit-identisch zum Ist-Stand) |
| rho Saison | 0,881 |
| Pp, Strom 1 / Strom 2 | 15,3 / 11,1 |
| Pp je Raum (fest gewaehlt), Archiv/Werkstatt/Salon/"auto" | 19,8 / 15,3 / 14,5 / 17,7 |

Alle Pp-Werte weit unter der 25er-Schranke — das Spezifikations-Risiko ("±8 Pp Art-Verschiebung
≈ ±3 Pp Attributebene") bestaetigt sich auf der Pp-Seite vollstaendig; das einzige offene Risiko
war die rho-Seite, dort jetzt durch den Werkstatt-Standard abgefangen. I-Spy ist nicht arena-
aufgeloest (`lib/battle/arena-resolved-disciplines.ts`), hat deshalb keine bestehende Lineup-UI
und bekommt vorerst nur eine Ticker-Ansage bei unterschiedlicher Raumwahl — eine echte
Vorspiel-Auswahloberfläche ist der naheliegende naechste Schritt, sobald die Disziplin selbst
arena-aufgeloest wird.

## 12. Basketball — Option D (Viertellaenge erneut anheben), 15.10., NICHT umgesetzt

Chris' Antwort auf die Frage aus `docs/design/basketball-tempo-passing-diagnose-14-10.md`
Abschnitt 5/6: **Option D** — die Viertellaenge erneut anheben, um mehr Tempowechsel/Passspiel/
Possessions zu bekommen (sein eigentliches Ziel hinter der "Spieler ballen sich zusammen/zu wenig
Passspiel"-Beschwerde). Ergebnis dieser Runde: **nichts gebaut** — jede getestete Stufe haelt rho
zwar formal ueber 0,80, aber keine mit einem Puffer, der groesser ist als das Kaderrauschen
(0,06-0,085) — exakt der Fall, den der Auftrag selbst als "nicht sicher genug" vorgesehen hat.

**Vorab-Befund, der jede weitere Basketball-Zeitrunde betrifft:** `VIERTEL_DAUER_BASKETBALL`
(`battle-mode.engine.js:7886`) ist fuer die tatsaechlich gespielte Partie **toter Code**. Der
Code-Kommentar an dieser Stelle (s. `basketball-tempo-passing-diagnose-14-10.md` Abschnitt 3.3)
nennt sie "DIE EINE Konstante, die Chris gehoert" — das stimmt nicht mehr. Die Live-Simulation
liest die Viertellaenge ausschliesslich aus `FELDSPIEL_ART.basketball.live.periodenDauer`
(`:7020`, hartkodiert `90`); `LIVE()` (`:7590`) liefert fuer Basketball nie `null`, also greift
der `VIERTEL_DAUER_BASKETBALL`-Fallback in `naechsterAngriff()` (`:11299`) nie. Nachgewiesen: eine
Aenderung von `VIERTEL_DAUER_BASKETBALL` 90→105 allein ergab bit-identisches rho (0,795/0,085,
n=24) gegen die Baseline — erst das Nachziehen von `periodenDauer` in der `live`-Zeile bewegte
irgendetwas. Jede kuenftige Runde, die an dieser Stellschraube dreht, muss **beide** Stellen
aendern, sonst misst sie sich selbst eine wirkungslose Aenderung vor.

**Baseline (90s/Viertel, 360s Gesamt, origin/main, frisch nachgemessen statt nur zitiert):**

| Groesse | Wert |
|---|---:|
| rho je Spiel (Median, n=24, Kader-Familie live-save) | 0,795 (Spannweite 0,085) |
| Pp-Abweichung, Strom 1 / Strom 2 (n=24, Saatversatz 10.000.000) | 33,7 / 35,1 Pp |
| Possessions/Spiel (Mittel, 10 Saaten) | 72,3 |
| Paesse/Spiel | 169,9 (2,35/Possession) |
| Feldwurfversuche/Spiel | 79,6 (1,10/Possession) |

Pp-Zahl deckt sich mit der 14.10.-Diagnose (33,7 Pp) — vorbestehender, von dieser Runde
unabhaengiger Rezeptzustand (analog Football), nicht Teil dieses Auftrags.

**Drei Stufen (beide Konstanten synchron angehoben, je n=24 fuer rho, 10 Saaten fuer Possessions/
Paesse/FGA; Pp nur am Endstand als Stichprobe, s.u.):**

| Viertellaenge | Gesamtspielzeit | rho je Spiel (Median) | Spannweite | Marge ueber 0,80 | Possessions | Paesse | FGA |
|---:|---:|---:|---:|---:|---:|---:|---:|
| 90s (Basis) | 360s | 0,795 | 0,085 | −0,005 | 72,3 | 169,9 | 79,6 |
| 105s | 420s | **0,804** | 0,061 | **+0,004** | 84,7 (+17 %) | 205,3 (+21 %) | 92,0 (+16 %) |
| 120s | 480s | **0,817** | 0,072 | **+0,017** | 96,2 (+33 %) | 231,1 (+36 %) | 103,3 (+30 %) |

**Pp bei 120s (ein Saatstrom, Sanitycheck):** 31,5 Pp — gegenueber 33,7/35,1 Pp der Baseline nicht
schlechter, eher leicht besser; bestaetigt die Erwartung, dass eine reine Zeitaenderung die
Attributgewichtung nicht verschiebt. Kein zweiter Strom gefahren, weil nichts gebaut wird (s.u.) —
bei einer kuenftigen Umsetzung waere der zweite Strom vor dem Merge Pflicht.

**Lesart.** Der praktische Effekt, den Chris wollte, ist eindeutig da: Possessions, Paesse und
Feldwurfversuche steigen bei jeder Stufe deutlich und monoton (120s: +33 %/+36 %/+30 % gegenueber
heute). Die rho-Zahl bewegt sich dabei NICHT in die gefuerchtete Richtung — anders als die alte,
nicht direkt uebertragbare 180→120s-Gesamtspielzeit-Regression aus der Vor-Viertel-Aera
(rho 0,785→0,718, s. `basketball-tempo-passing-diagnose-14-10.md` Abschnitt 3.3), steigt rho hier
mit laengeren Vierteln leicht an (0,795→0,804→0,817) statt zu fallen. Das Risiko "laenger macht
rho kaputt" bestaetigt sich also nicht.

Trotzdem ist keine der drei Stufen **sicher**: die Marge ueber der 0,80-Schranke (+0,004 bei 105s,
+0,017 bei 120s) bleibt in beiden Faellen kleiner als die Spannweite des Kaderrauschens bei
UNVERAENDERTER Mechanik (0,06-0,085, gemessen an genau dieser Kader-Familie). Eine Verbesserung,
die kleiner ist als das Rauschen, ist von Zufall nicht unterscheidbar (`docs/design/
messgrundlage-kaderfest.md`) — bei 120s koennte die naechste Kader-Ziehung ebenso gut wieder unter
0,80 fallen. Damit ist auch die hoechste der drei getesteten, moderaten Stufen kein belastbares
"haelt rho sicher", nur ein "haelt rho im selben knappen Fenster wie heute, eher an dessen guenstigem
Rand".

**Entscheidung dieser Runde:** nichts committet. `VIERTEL_DAUER_BASKETBALL`/`periodenDauer` bleiben
bei 90, keine Mechanik-Aenderung in `battle-mode.engine.js`. Grund: der Auftrag verlangte
ausdruecklich eine Stufe mit **echtem** Puffer ("nicht knapp"), nicht nur eine, die formal ueber
0,80 liegt — und keine der drei bietet den. Basketballs rho steht ohnehin seit dem 14.10. im
selben knappen Fenster um 0,79-0,82; eine Zeitaenderung allein hebt es nicht verlaesslich heraus.

**Fuer eine kuenftige Runde:** die Richtung (laenger = mehr Possessions, rho tendenziell nicht
schlechter) ist jetzt durch drei unabhaengige Messpunkte belegt, nicht nur vermutet. Wer Option D
spaeter umsetzen will, hat zwei ehrliche Wege: (a) eine groessere Stichprobe (mehr Kader-Varianten
oder ein zweiter unabhaengiger Kader-Pool) um zu pruefen, ob die Mehrheit der Varianten bei 120s
wirklich ueber 0,80 bleibt, statt nur der Median einer Familie, oder (b) zuerst Option E (Validitaet
sichern, s. Diagnose-Dokument Abschnitt 6) fahren, damit die Basislinie selbst einen echten Puffer
hat, bevor eine Zeitaenderung drauf aufbaut.

Gemessene/geaenderte Dateien dieser Runde: nur dieser Abschnitt (`docs/design/
stand-aller-disziplinen.md`). `battle-mode.engine.js` wurde fuer die Messung temporaer editiert
(`VIERTEL_DAUER_BASKETBALL`, `FELDSPIEL_ART.basketball.live.periodenDauer`, sowie ein
Possession/Pass-Zaehler in `passeAb()`/`naechsterAngriff()` analog zur 14.10.-Runde) und vor dem
Commit vollstaendig zurueckgesetzt — `git diff` gegen `origin/main` zeigt fuer diese Datei keine
Aenderung.

---

## 13. Pp-Rauschboden: einflussVon() auf RNG-Rauschen geprueft, Schranke haelt (Task #174, 18.10.)

Hintergrund: `docs/design/neue-disziplin-handbuch.md` Abschnitt 3.2 hatte als „verwandten, noch
offenen" Befund notiert, dass Basis- und Hebungslauf in `einflussVon()` sich Seed UND
rr()-Aufrufzahl teilen (`battle-mode.engine.js:9545`ff., Basketball-Wurfbonus-Runde) — jeder
zusaetzliche bedingte Wuerfel-Aufruf verschiebt die Zufallsfolge und kann ein Pp-Artefakt
erzeugen, das nichts mit echtem Attributeinfluss zu tun hat. Auftrag dieser Runde: wie gross ist
dieser Rauschboden tatsaechlich, und haelt die ≤25-Pp-Schranke mit genuegend Abstand darueber?

**Mechanismus am Code bestaetigt.** `rr()` (`battle-mode.engine.js:34053`) ist ein LCG mit einem
globalen `seed`, den `M.bau(saat)` je Durchlauf auf `saat` zuruecksetzt. Zwei frische Proben:

| Probe | Disziplin | n | Befund |
|---|---|---:|---|
| Kontrolle ohne bedingte Wuerfel | Spurt (reine Rennmechanik) | 48 | intelligence/charisma/spirit (Matrix 0) lesen EXAKT 0,0 % — kein Rauschen, weil keine Verzweigung |
| rr()-Zaehlung je Spiel (instrumentierte Kopie, nicht im Repo) | Basketball (6v6, Feldspiel-Live) | 1 | health/determination/will (Matrix 0, nirgends gelesen) exakt Delta 0 bei allen 12 Spielern; die neun lebenden Attribute verschieben die rr()-Aufrufzahl um bis zu −292/+227 (≈ 9 % von 3306) |

**Ergebnis.** Ein Gewicht-0-Attribut, das (wie an beiden Proben gemessen) auch mechanisch toter
Code ist, liest in `einflussVon()` exakt null — kein Rauschen, kein Risiko fuer die Schranke. Das
reale Risiko sitzt bei den lebenden Attributen, deren rr()-Verschiebung sich mit dem echten
Effekt mischt. Ob n=24/48 das ausmittelt, zeigt die bestehende Messhistorie: zwei unabhaengige
Saatstroeme schwankten um 1,4–2,2 Pp (17,2/19,4 fruehe Rezeptstufe PR #680; 33,7/35,1 Abschnitt 12
oben, 15.10.) — 6–9 % der 25-Pp-Schranke, also ein kleiner Rauschboden gegen eine Schranke mit
echtem Puffer. **Keine Code-Aenderung noetig — die Schranke haelt.** Basketballs aktuelle
33,7/35,1 Pp liegen zwar selbst schon ueber 25, das ist aber der vorbestehende Rezeptbefund aus
Abschnitt 12, nicht dieses Rauschen.

**Werkzeuggrenze.** Ein frischer `einflussVon("basketball",12)`-Lauf blieb in dieser Sitzung
zweimal unzuverlaessig (einmal > 15 Minuten ohne Ausgabe, einmal > 35 Minuten haengend ohne
Fehlermeldung) — vermutlich derselbe Speicherdruck, den der Skriptkopf von
`messe-arena-einfluss.mjs` schon fuer n=48 beschreibt, hier vermutlich verschaerft durch mehrere
`einflussVon()`-Aufrufe in EINER Playwright-Seite ohne Reload. Empfehlung fuer kuenftige
Basketball-Pp-Messungen: pro Saatstrom einen frischen Prozess starten (wie das Standard-Skript es
ohnehin tut), keine Mehrfachaufrufe in einer Seite verketten.

Ausfuehrlicher Mechanismus, Zahlen und Code-Zitate: `docs/design/neue-disziplin-handbuch.md`
Abschnitt 3.2 (Nachtrag 18.10.). Gemessene/geaenderte Dateien dieser Runde: nur Dokumentation
(dieser Abschnitt + Handbuch-Nachtrag); keine Aenderung an `battle-mode.engine.js` oder sonstigem
Produktionscode — die fuer die rr()-Zaehlung instrumentierte Engine-Kopie lag ausserhalb des
Repos, in einer temporaeren Sandbox-Kopie, und wurde nicht committet.

## 14. Football: die Pp-Pflichtpruefung mass seit PR #934 gegen den falschen Tisch —
## korrigiert, Pp jetzt 121,0/120,1 statt 64,6/61,7 (Task #196, 25.10.)

Auftrag: Football hatte die rho-Schranke bestanden (0,807/Spiel, 14.10., PR #1224-#1227,
`docs/design/football-kickoff-return-14-10.md` Abschnitt 5), aber Pp lag mit 64,6/61,7 (zwei
Saatstroeme) weit ueber der 25-Pp-Schranke — als „eigene, offene Baustelle" markiert. Ziel dieser
Runde: pruezise diagnostizieren, WELCHE Attribute die Abweichung tragen, und gezielt kalibrieren.

### 14.1 Der eigentliche Befund: kein Rezeptfehler, sondern ein Messwerkzeug-Bug

`scripts/messe-arena-einfluss.mjs` vergleicht den gemessenen Attributanteil gegen
`window.__arena.matrix(d)` (`battle-mode.engine.js`), und das ist `BASIS_JE_DISC[d]`.
**`BASIS_JE_DISC.football` ist aber NICHT die gesperrte Eignungsmatrix — es ist der
Spiel-Eignungs-Override** (`lib/player-generator/spiel-eignung-overrides.ts`): seit PR #934
(16.09., `docs/design/football-balance-runde-nach-e3-15-09.md` Abschnitt 6, Kommentar bei
`betroffeneAttribute()`) speist `BASIS_JE_DISC.football` bewusst aus derselben Quelle wie die
Kaderanzeige/der KI-Kauf — `{power:22,health:18,speed:14,torment:12,determination:10,
awareness:8,stamina:6,dexterity:4,will:3,spirit:3}` (Summe 100, OHNE charisma-Eintrag). Die
echte, gesperrte Matrix (`lib/player-generator/official-discipline-weights.ts`) lautet dagegen
`{power:6,health:14,determination:8,stamina:6,awareness:11,will:10,charisma:4,spirit:25,
torment:16}` (plus speed/dexterity/intelligence:0) — komplett verschieden, am deutlichsten bei
spirit (25 vs. 3) und charisma (4 vs. gar nicht vorhanden).

**Football ist die EINZIGE der zwanzig Zeilen in `BASIS_JE_DISC`, die von der Matrix abweicht** —
jede andere Disziplin hat keinen Override, also ist ihre `BASIS_JE_DISC`-Zeile bit-identisch zur
Matrix (nachgezaehlt: alle 19 anderen Zeilen stimmen mit `official-discipline-weights.ts` exakt
ueberein). Der Override ist legitim fuer `mitAufschlag()`/die Kaderanzeige (genau der Zweck, fuer
den Chris ihn am 05.09. eingefuehrt hat, weil Anzeige- und Spielordnung mit rho 0,427
auseinanderlagen) — aber CLAUDE.md sagt woertlich: „die Pp-Pflichtpruefung laeuft aber
ausdruecklich gegen die Matrix, nicht gegen den Override" (Abschnitt „Die Eignungsmatrix ist
gesperrt", ergaenzt 21.09., nachdem genau diese Frage schon bei Football UND bei I-Spy aufkam).
Der Code hat diese Policy nie umgesetzt: `einflussVon()`, `einflussVonMitSlot()`,
`formAttrEigSonde()` und der `matrix()`-Export lasen alle `BASIS_JE_DISC` roh, ohne zwischen
„Override fuer die Anzeige" und „Matrix fuer die Pflichtpruefung" zu unterscheiden.

**Konsequenz: JEDE bisher fuer Football berichtete Pp-Zahl mass gegen den falschen Tisch** — 47,3
(24.09.), 71,1 (gescheiterter P1-Versuch), 51,7/57,8 (02.10.), 64,0/71,3 (nach Kicker-/QB-Slot),
64,6/61,7 (nach Kickoff-Return, 14.10.). Das macht diese Zahlen als Pp-Pflichtpruefung UNGUELTIG,
nicht nur ungenau: der tatsaechliche Attributkanal im Motor (die „Anteil"-Spalte) war in jeder
dieser Messungen korrekt, nur die Vergleichsspalte („Matrix") war falsch.

### 14.2 Der Fix: eine zweite, dedizierte Tabelle nur fuer die Pp-Messwerkzeuge

`public/mockups/battle-mode.engine.js`: neue Konstante `PP_MATRIX_JE_DISC` direkt nach
`BASIS_JE_DISC` — ein Spread von `BASIS_JE_DISC` mit EINEM ueberschriebenen Eintrag
(`football`, die echte Matrix oben). Fuer alle 19 anderen Disziplinen bit-identisch zu
`BASIS_JE_DISC`. Nur vier Lesestellen umgestellt, alle auf der Mess-/Berichtsseite:
`einflussVon()`s `W`, `einflussVonMitSlot()`s `W`, `formAttrEigSonde()`s `W`, und der
`window.__arena.matrix(d)`-Export (den `messe-arena-einfluss.mjs`,
`messe-qb-slot-einfluss.mjs`, `messe-arena-einfluss-zweiter-saatstamm.mjs`,
`miss-hockey-bestand.mjs` u.a. fuer ihre „Matrix"-Anzeigespalte nutzen). **`BASIS_JE_DISC`
selbst, `mitAufschlag()`, `betroffeneAttribute()` und `eigMutator()` bleiben UNVERAENDERT auf dem
Override** — Kaderanzeige, KI-Kauf, Formkarten-/Mutator-Eignungsbonus sind dadurch bit-identisch
zum Stand vorher. Kein `rr()`-konsumierender Code wurde angefasst, also ist rho fuer KEINE
Disziplin betroffen (bestaetigt: `node --check`/`eslint` 0 neue Fehler/Warnungen, ein
Synthetik-Kader-Sondierungslauf `miss-alle-disziplinen.mjs 48 football` lief ohne Absturz weiter
deutlich ueber der Schranke).

### 14.3 Die korrigierte Zahl, kaderfest (n=48, zwei unabhaengige Saatstroeme)

`node scripts/messe-arena-einfluss.mjs football 48` / `... --saat-versatz=10000000`:

| Attribut | Matrix | Anteil Strom 0 | Diff Strom 0 | Anteil Strom 2 | Diff Strom 2 |
|---|---:|---:|---:|---:|---:|
| spirit | 25 | 0 % | −25,0 | 0 % | −25,0 |
| speed | 0 | 23,0 % | +23,0 | 23,7 % | +23,7 |
| health | 14 | 33,2 % | +19,2 | 32,0 % | +18,0 |
| power | 6 | 17,4 % | +11,4 | 19,9 % | +13,9 |
| awareness | 11 | 0 % | −11,0 | 0 % | −11,0 |
| will | 10 | 0 % | −10,0 | 0 % | −10,0 |
| torment | 16 | 20,1 % | +4,1 | 19,1 % | +3,1 |
| stamina | 6 | 0 % | −6,0 | 0 % | −6,0 |
| determination | 8 | 3,5 % | −4,5 | 3,9 % | −4,1 |
| charisma | 4 | 0 % | −4,0 | 0 % | −4,0 |
| dexterity | 0 | 2,8 % | +2,8 | 1,3 % | +1,3 |
| intelligence | 0 | 0 % | 0,0 | 0 % | 0,0 |
| **Summe (Pp)** | | | **121,0** | | **120,1** |

**Pp fast verdoppelt sich gegenueber der (ungueltigen) alten Zahl — von 64,6/61,7 auf
121,0/120,1.** Beide Stroeme stimmen eng ueberein (Differenz 0,9 Pp), das ist also ein stabiler,
reproduzierbarer Befund, kein Messrauschen. Sechs Matrixattribute (spirit, awareness, will,
stamina, charisma — und intelligence, das mit Matrixgewicht 0 ohnehin unproblematisch ist) lesen
exakt 0 % — bestaetigt identisch zu `football-kickoff-slot-plan-14-10.md` Abschnitt 2.1s
„sechs tote Attribute", nur mit der jetzt RICHTIGEN Referenzspalte. **spirit allein ist mit
−25,0 Pp die mit Abstand groesste Einzelabweichung** — ueber ein Fuenftel der gesamten Pp-Zahl —,
gefolgt von speed (0 Matrixgewicht, aber 23 % gemessen, weil es als Nebenattribut in TEAMGEIST
sitzt, s. 14.4) und health (power/health/torment sind die drei Kanaele, die praktisch die
gesamte Mechanik tragen: LAUFKRAFT, ABWEHR_LAUF, ABWEHR_PASS, PASSSCHUTZ, BALLSICHERHEIT und
TEAMGEIST bauen alle ueberwiegend auf diesen drei).

### 14.4 Warum keine Rezept-Kalibrierung in dieser Runde versucht wurde — der einzige Hebel ist bereits widerlegt

Die einzige Stelle mit genug mechanischem Gewicht, um spirit (die 25-Pp-Luecke) ueberhaupt
spuerbar zu bewegen, ist TEAMGEIST (~44,5 % des gesamten mechanischen Gewichts laut
`football-rezept-kalibrierung.md` Abschnitt 4.4/4.5 — mit Abstand der schwerste der acht
Sub-Skills, weil er seit der Rezept-Feinkalibrierung die Receiver-Lotterie jedes kompletten
Passes zieht, `resolvePass()`). TEAMGEISTS aktuelle Mischung (`health:45,torment:30,speed:25`)
ist genau DESHALB mit speed bestueckt (ein Attribut mit Matrixgewicht 0) — das erklaert fast die
gesamte speed-Ueberrepraesentation oben.

**Genau dieser Hebel ist in der aktuellen Rezeptfassung (REZEPT C) bereits getestet und
gescheitert**, direkt am Code dokumentiert (`battle-mode.engine.js`, Kommentar bei
`TEAMGEIST:{health:45,torment:30,speed:25}`): ein 8-%-spirit-Zusatz in TEAMGEIST senkte rho je
Spiel kaderfest von 0,814 auf 0,788 (durchgefallen), 15 % spirit auf 0,765. Ein noch
weitergehender Versuch unter der ALTEN Rezeptfassung (`football-rezept-kalibrierung.md`
Abschnitt 4.5, kompletter Sinkhorn-Neubau mit TEAMGEIST als dominantem spirit/torment/charisma-
Mix) reproduzierte denselben Ausfall (rho 0,407, Saison-Spannweite 0,608 — „eine kaderabhaengig
instabile Mechanik"). Die anderen vier schweren Kanaele (LAUFKRAFT, PASSGENAUIGKEIT, ABWEHR_PASS,
ABWEHR_LAUF) sind bewusst unangetastet, weil sie direkt gegen den recherchierten NFL-Korridor
(Completion-Quote, Yards/Attempt, Sack-/Interception-Quote) gefittet sind — ein Eingriff dort
riskiert zugleich rho UND den Korridor.

Angesichts einer jetzt auf ~120 Pp korrigierten Luecke (nicht 64,6) und eines bereits zweifach
unabhaengig widerlegten einzigen nennenswerten Hebels wurde in dieser Runde **keine neue
Rezeptaenderung versucht** — ein weiterer Anlauf an genau dem Hebel, der schon zweimal
nachweislich scheiterte, waere kein neues Experiment, sondern eine Wiederholung eines bereits
bekannten Ergebnisses, bei Kosten von ~20 Minuten pro Messlauf (zwei Stroeme, n=48) in einer zum
Zeitpunkt dieser Runde stark ressourcenbeschraenkten, geteilten Umgebung.

**Strukturelle Ursache, nicht Kalibrierung** (dieselbe Klasse Befund wie die TDM-Diagnose
derselben Woche): Football hat nur DREI unabhaengige Kreditvergabe-Achsen im Boxscore (Passer
ueber PASSGENAUIGKEIT, Laeufer ueber LAUFKRAFT, Receiver ueber TEAMGEIST) fuer zwoelf
Matrixattribute. Jede Achse, die genug mechanisches Gewicht hat, um spirit/charisma/will/
awareness/stamina ueberhaupt spuerbar zu tragen, ist bereits mit power/health/torment belegt —
denselben drei Attributen, die ueberall sonst im Rezept schon ueberrepraesentiert sind. Das
Projekt hat diese Diagnose bereits 04.09. selbst vorausgesagt
(`football-rezept-kalibrierung.md` Abschnitt 6, Punkt 2): „Eine zweite unabhaengige Offensiv-
Rolle statt TEAMGEIST-als-Ersatz-Receiver... verlangt aber einen neunten fachlichen Sub-Skill
und damit eine neue MATRIX-DISKUSSION" — ausdruecklich eine Mechanik-, keine
Rezeptaenderung, und bewusst nicht Teil dieser (oder jener) Runde.

### 14.5 Ergebnis dieser Runde

rho unveraendert (0,807/Spiel, 0,902/Saison, kaderfest — `football-kickoff-return-14-10.md`
Abschnitt 5.1, durch diesen PR nicht beruehrt). Pp: **121,0/120,1** (korrigiert gegen die echte
Matrix; die alte 64,6/61,7 war ein Messwerkzeug-Fehler, kein echter Fortschritt). Beide WEIT
ueber der 25-Pp-Schranke — Football bleibt **nicht bestanden** und bleibt bewusst draussen,
sowohl aus `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS` (dort war Football ohnehin nie Mitglied, s.
`lib/battle/arena-resolved-disciplines.ts`) als auch aus `ARENA_RESOLVED_DISCIPLINE_IDS`.

Geaenderte Dateien: `public/mockups/battle-mode.engine.js` (nur die vier `W=`-Lesestellen der
Pp-Messwerkzeuge plus die neue `PP_MATRIX_JE_DISC`-Konstante — reine Mess-/Berichtskorrektur,
bit-identisches Produktions-/Kaderverhalten fuer alle zwanzig Disziplinen), dieser Abschnitt,
`data/generated/disziplin-abnahme.json` (Footballs `pp`/`datum`/`quelle`-Felder auf die
korrigierte Zahl nachgezogen, `ppFrisch` bleibt `false` — Football ist weiterhin nicht
angeschlossen, die Tabelle hat dafuer keine Commit-Pflicht).

---

## 15. Gewichtheben Weg C „Sandsack-Rennen": Scoring-Entscheidung Silo-kg (Task #74, 25.10.)

Letzter offener Punkt der Gewichtheben-Weg-C-Produktivierung (Flag 10, freie Stationswahl nach
Auffassungsgabe, `docs/design/gewichtheben-sandsack-wegc-freie-stationswahl-05-10.md`): die
Mannschaftswertung stand zwischen **Arbeitswert** (Referenz-Sekunden je kg und Station, 05./06.10.
als vorlaeufiger Default gesetzt) und **Silo-kg** (die real transportierten/gestapelten Kilogramm).
Chris' Entscheidung: **Silo-kg.**

**Zwei Zweige der Branches `wegc-6v6-vergleich-05-10`/`visual-fix-sandsack-05-10` (13 Commits,
bf1403e4..8b4b3784) auf `main` rebased** (eigentlich ein Merge von `origin/main` in den
Feature-Stand, da die 198 Commits seit dem gemeinsamen Vorfahren — u.a. der komplette
Mini-DM-6-Rollen-Umbau — eine lineare Commit-fuer-Commit-Rebase in `battle-mode.engine.js` mehrfach
an derselben Stelle hätte konfliktieren lassen; inhaltlich entspricht das Ergebnis der gleichen
Operation). Konflikte nur in fünf Dateien, alle additiv und sauber vereinbar: `battle-mode.engine.js`
(Schild-Rendering/Zweitwaffen-Zweig von main neben der Sandsack-Trage-Pose-Flagge `u.vizOhneSchild`;
Gauntlet-Spoiler-Fix von main neben der Weg-C-Parallel-HUD-Zeile; außerdem ein durch den Merge erst
sichtbar gewordener, ECHTER Fehler: `BUEHNE_FLAGS`/`buehneFlags()` existierten unabhängig auf beiden
Seiten je einmal — zwei `const`-Deklarationen desselben Namens im selben Scope, zwei identische
Objektliteral-Schlüssel `buehneFlags` in `window.__arena` — zusammengeführt zu je einer Stelle,
alle drei Flag-Familien (`gewichthebenSandsack`, `speedSchachUhr`, `wettessenMauer`) im selben
Objekt) sowie vier Messskripte (`scripts/lib/rangtreue-messung.mjs`,
`scripts/messe-arena-einfluss.mjs`, `scripts/miss-alle-disziplinen.mjs`,
`scripts/miss-arena-buehne-spiegel.mjs`, dort die Nachtpaket-/Staffel-Paar-Mess-Schalter beider
Seiten vereint). `lib/battle/arena-resolved-disciplines.ts` und der Resolve-/Mapper-/Ledger-Pfad
sind von den Branches **unberührt** — Weg C lebt ausschließlich hinter `BUEHNE_FLAGS.
gewichthebenSandsack` in `public/mockups/battle-mode.engine.js` und bleibt eine Messvariante ohne
Produktionsanbindung; die Manager-Mode-Bit-Identitätspruefung (CLAUDE.md) entfaellt deshalb fuer
diese PR.

**Die Umsetzung der Entscheidung ist eine Entkopplung, nicht ein simples Flag-Kippen.** Der Code
kannte bis dahin nur EINEN Schalter (`SANDSACK_PAR_KONF.freiWertung`), der gleichzeitig (a) die
Mannschaftswertung UND (b) die KI-Stationswahl steuerte (`sandsackFreiWertJeKg()`) UND (c) die
interne Spielernote (`freiNoteMass`, Boxscore-Spalte „Note", die Groesse, die in die Rangtreue-
Messung geht). Ein blosses `freiWertung: 0` (Silo-kg ueberall) trifft genau den Degenerationsfall,
den die Entscheidungs-Doku (Abschnitt 3) schon am 05.10. beschrieben hatte: „Ansturm auf Station 3"
— mit Silo-kg als Spielernote ist kg·m/s zwischen Stationen nicht vergleichbar (Station 3 liefert
jedem mehr kg·m/s als Station 1, unabhaengig vom Koennen), und frisch nachgemessen fiel die
schwaechste Kader-Paarung (Mortal Sin – Nature's Wrath) damit auf 0,798 — unter die 0,80-Schranke.

Geloest durch Entkopplung: **`freiWertung: 0`** (Silo-kg) bleibt die sichtbare Mannschaftswertung
UND die Waehrung, nach der die KI ihre Station waehlt — genau das, was Chris entschieden hat, und
was Team/Zuschauer auf dem Bildschirm sehen. **`freiNoteMass: 1`** (Arbeitswert, stationsneutral)
bleibt dagegen der Standard fuer die interne Spielernote — ein reines Messdetail der Rangtreue, nie
Teil der sichtbaren Wertung, und im Code nicht an `freiWertung` gekoppelt (`sandsackFreiMass()`
liest `freiNoteMass`, die KI-Vorschau `sandsackFreiWertJeKg()` liest `freiWertung` — zwei
unabhaengige Schalter). Die Boxscore-Spalte "AW" (Arbeitswert) wurde zu "kg" (Silo-kg) umbenannt,
mit einer neuen Gutschrift-Groesse (`gutschrift[].kg` neben dem bestehenden `.aw`), damit die
Spieler-Summe exakt das Mannschafts-Silo-kg ergibt statt des Arbeitswerts; alle HUD-/Ticker-/
Endstand-Texte zeigen jetzt Silo-kg als Hauptzahl (Arbeitswert bleibt als Diagnosewert daneben
sichtbar, wie zuvor Silo-kg neben Arbeitswert stand).

**Nachgemessen (Flag 10, Kader-Familie `kaderfamilie-live-save.json`, 5 Paarungen):**

| Größe | n=24 | n=48 |
|---|---:|---:|
| rho je Spiel, Median | 0,880 | 0,870 |
| rho, schwächste Paarung (Mortal Sin – Nature's Wrath) | 0,805 | 0,831 |
| rho Saison, Median | 0,944 | 0,958 |
| Pp Strom 1 (n=12, Standard-Saat) | — | 8,7 |
| Pp Strom 2 (n=12, Saatversatz 10 000 000) | — | 12,1 |
| awareness: Matrixgewicht / gemessener Einfluss | 0 / 0,0 % (beide Stroeme) | |

Beide Pflichtabnahmen bestehen (rho > 0,80, Pp ≤ 25, zwei unabhaengige Saatstroeme). Zum Vergleich
die mit Arbeitswert als vorlaeufigem Default gemessenen Zahlen vom 05./06.10.: rho je Spiel 0,849,
schwaechste Paarung 0,825, Pp 11,3/10,0 — die Silo-kg-Zahlen liegen in derselben Grossenordnung
(Median etwas niedriger bei n=24, bei n=48 vergleichbar; schwaechste Paarung bei n=48 sogar leicht
hoeher), beide Varianten bestehen die Schranke mit Puffer.

**Ehrlicher Nebenbefund, kein Abnahme-Verstoss:** Mit Silo-kg als KI-Waehrung ist Station 3 (115 kg
auf 8 m) fuer jeden Traeger die ergiebigste Station — dieselbe Dynamik, die die Entscheidungs-Doku
vom 05.10. beschreibt. `awareness` ("Auffassungsgabe", der Namensgeber der Flag-10-Mechanik)
bleibt deshalb fuer das MANNSCHAFTSERGEBNIS praktisch wirkungslos (Matrixgewicht 0 fuer
Gewichtheben, s. `lib/player-generator/official-discipline-weights.ts` — das ist also keine
Pp-Verletzung, sondern exakt das vorgegebene Gewicht). Die Flag-10-Mechanik bleibt als KI-
Geschicklichkeits-Showcase interessant (Abschnitt 5 der Entscheidungs-Doku: „kein Knopf ist immer
besser"), traegt aber mit Silo-kg weniger zur STATIONS-Vielfalt bei als mit Arbeitswert. Das ist ein
Spieldesign-Kompromiss, keine gemessene Zahl, die eine Schranke verletzt — hier dokumentiert, damit
eine kuenftige Kalibrierrunde ihn kennt.

**Produktionsstatus unveraendert:** `BUEHNE_FLAGS.gewichthebenSandsack` bleibt per Default 0 (aus).
Gewichtheben laeuft im echten Spiel weiterhin ueber die sechs Hantel-Duelle
(`baueHebenDuelle()`); Weg C ist eine vollstaendig kalibrierte, aber bewusst noch nicht scharf
geschaltete Alternative, genau wie `speedSchachUhr`/`wettessenMauer` bei anderen Disziplinen. Das
Scharfschalten (welcher Flag-Wert, welche Disziplin-ID, welches Produktions-Rollout) ist eine
eigene Entscheidung, die diese PR nicht trifft.

PR: `gewichtheben-weg-c-sandsack-silo-kg` gegen `main`. Geaenderte Dateien:
`public/mockups/battle-mode.engine.js`, `scripts/lib/rangtreue-messung.mjs`,
`scripts/messe-arena-einfluss.mjs`, `scripts/miss-alle-disziplinen.mjs`,
`scripts/miss-arena-buehne-spiegel.mjs`, plus die Weg-C-eigenen Messskripte
(`scripts/miss-sandsack-wegc*.mjs`, `scripts/pruefe-sandsack-wegc-isolation.mjs`,
`scripts/screenshot-sandsack-wegc-parallel.mjs`) und Doku (`docs/design/gewichtheben-sandsack-*`,
dieser Abschnitt).

---

## 16. Basketball — Pp-Kalibrierungsrunde (Task #194, 25.10.), ZWEI Fassungen gemessen, BEIDE verworfen

Hintergrund: PR #1289 (Give-and-Go-Schneiden, 18.10.) hatte rho auf 0,810 gehoben (Schranke
bestanden) und Pp von 43,0/44,7 auf 25,9/30,1 gesenkt (zwei Saatstroeme, n=12) — eine deutliche
Verbesserung, aber weiterhin ueber der 25-Pp-Schranke. Auftrag dieser Runde: den letzten
Blocker (Pp) schliessen, ohne rho zu verlieren.

**Ausgangsdiagnose** (`docs/design/basketball-tempo-passing-diagnose-14-10.md` Abschnitt 2,
n=24, ein Saatstrom, VOR Give-and-Go, Give-and-Go aendert kein Rezeptgewicht): die drei
groessten Einzelabweichungen waren awareness −7,9 Pp (Matrix 14, Mechanik 6,1 %), torment
+7,0 Pp (Matrix 6, Mechanik 13 %), speed +6,5 Pp (Matrix 10, Mechanik 16,5 %). `ABWEHR`
(`battle-mode.rezepte.js`) ist genau torment/speed-gefuehrt (24-26 der 100 Punkte), awareness
nur Dritter (20) — der naheliegende Hebel.

**Fassung 1** (torment 26→22, speed 24→20, awareness 20→28, Rest unveraendert). Gemessen
(`messe-arena-einfluss.mjs basketball 12`, zwei Saatstroeme, dasselbe Protokoll wie PR #1289):

| Attribut (Auszug) | Strom 1 vorher→nachher | Strom 2 vorher→nachher |
|---|---:|---:|
| **Pp gesamt** | **25,9 → 29,0** | **30,1 → 23,7** |
| awareness | (n.b.) → −4,2 | (n.b.) → −3,2 |
| speed | (n.b.) → +5,2 | (n.b.) → +5,3 |
| torment | (n.b.) → +3,2 | (n.b.) → +2,2 |
| charisma (neu negativ) | → −4,3 | → −3,3 |
| power (neu negativ) | → −2,4 | → −3,5 |

Gemischtes Ergebnis: EIN Strom verbessert sich unter die Schranke, der ANDERE verschlechtert
sich DEUTLICHER als vorher. awareness bewegt sich in beiden Stroemen wie erhofft, speed bleibt
praktisch unveraendert ueberrepraesentiert (ABWEHRs speed-Anteil ist also nicht der
Haupttreiber — der groessere Kanal ist `LAUFTEMPO` mit speed:52, aber **disziplinuebergreifend**
fuer Basketball/Football/Hockey und deshalb fuer eine basketball-only-Runde kein vertretbarer
Hebel). Zwei bisher unauffaellige Attribute (charisma, power) drehen NEU und in BEIDEN Stroemen
gleich gerichtet ins Minus — kein Stroemrauschen, sondern ein echter, nicht vorhergesehener
Nebeneffekt: ABWEHR steuert ueber den Rebound-/Steal-Pfad (Boxscore-Gewichte
steals+bloecke×1,5) genug vom Spielverlauf, dass eine Verschiebung weit ausserhalb der drei
direkt gedrehten Attribute durchschlaegt.

**Fassung 2** (torment 18, speed 14, awareness 24, power NEU 12, charisma 12, intelligence 12,
dexterity 8 — gezielt gegen GENAU die vier in Fassung 1 robust auffaelligen Attribute
gerichtet: speed/torment weiter senken, charisma/power direkt bedienen). Ergebnis: **DEUTLICH
schlechter** in BEIDEN Stroemen (39,3 / 37,1 Pp) — awareness faellt in Strom 1 auf −11,5 (vorher
−4,2), torment steigt wieder auf +6,6/+5,6 (fast zurueck auf den Ausgangsstand), power in
Strom 2 auf −7,0 (von −3,5), dexterity/stamina drehen neu ins Plus. Jede einzelne Teiländerung
war inhaltlich begruendbar (Power fuer Low-Post-Verteidigung, Charisma fuer Kommunikation) —
gemessen hat die Kombination die Lage trotzdem verschlechtert, nicht verbessert.

**Entscheidung: beide Fassungen verworfen, nichts committet.** `battle-mode.rezepte.js` bleibt
bit-identisch zu `origin/main` (per `git diff` gegenprüft). Das deckt sich mit der bereits im
Rezept dokumentierten "VERWORFEN"-Liste (fünf frühere ABWEHR-Fassungen, alle schlechter als der
Status quo) — diese Runde fügt zwei weitere hinzu, nicht weil die Methode falsch war (beide
Fassungen folgten real gemessenen, stromrobusten Signalen, keine Vermutung), sondern weil die
Pp-Metrik auf ABWEHR-Verschiebungen nachweislich NICHT monoton reagiert: ein logisch
stimmiger, auf zwei Stroemen robust begruendeter Schritt verschlechtert in Fassung 2 trotzdem
alle vier Zielattribute gleichzeitig.

**Befund fuer die naechste Runde:** speeds Ueberrepraesentation sitzt mechanisch ueberwiegend
in `LAUFTEMPO` (speed:52 von 100, disziplinuebergreifend), nicht in `ABWEHR` (hier maximal 24
von 100) — ABWEHR allein kann speed deshalb nicht weit genug senken, ohne selbst zu kollabieren.
Ein Fix muesste entweder `LAUFTEMPO` anfassen (Risiko: Football/Hockey/alle Feldspiel-
Disziplinen betroffen, ausserhalb des Auftrags dieser Runde) oder einen voellig anderen,
noch nicht versuchten Hebel finden (z. B. die Erfolgsformel selbst, nicht das Rezept — bisher
unangetastet, s. Rezeptkommentar "Erfolgsformeln ... mit KEINER Zeile angefasst").

**Konsequenz fuer `ARENA_RESOLVED_DISCIPLINE_IDS`:** keine Aenderung. Basketball bleibt draussen
— Pp (25,9/30,1, PR #1289, unveraendert durch diese Runde) ist weiterhin der einzige offene
Blocker, rho (0,810/0,068) bleibt bestanden. `lib/battle/arena-resolved-disciplines.ts` und
`data/generated/disziplin-abnahme.json` sind unveraendert.

Gemessene/geaenderte Dateien dieser Runde: nur dieser Abschnitt
(`docs/design/stand-aller-disziplinen.md`). `public/mockups/battle-mode.rezepte.js` wurde fuer
beide Fassungen temporaer editiert und vor dem Commit vollstaendig zurueckgesetzt — `git diff`
gegen `origin/main` zeigt fuer diese Datei keine Aenderung.

## 17. Basketball — Pp-Kalibrierung, TEIL 2 (Task #194, 25./26.10.): ZWEITCHANCE statt ABWEHR, BESTANDEN — 14. Disziplin (NICHT 20/20, s. Opus-Review-Korrektur am Ende des Abschnitts)

Fortsetzung von Abschnitt 16 (dort: sieben ABWEHR-Fassungen insgesamt verworfen, ABWEHR als Hebel
ausgereizt; Befund am Ende: speeds Ueberrepraesentation sitzt mechanisch ueberwiegend in
`LAUFTEMPO`, disziplinuebergreifend und deshalb kein vertretbarer Hebel fuer eine Basketball-only-
Runde). Auftrag dieser Runde: denselben letzten Blocker (Pp) ueber einen noch unversuchten Hebel
schliessen — eine Erfolgsformel-/Rezept-Stelle AUSSERHALB von ABWEHR und AUSSERHALB von LAUFTEMPO.

**Erst neu gemessen, nicht der 14.10.-Diagnose vertraut.** Die in Abschnitt 16 zitierte Diagnose
(awareness −7,9 Pp, torment +7,0 Pp, speed +6,5 Pp) stammte von VOR Give-and-Go (PR #1289,
18.10.). Frisch gemessen (`messe-arena-einfluss.mjs basketball 12`, zwei Saatstroeme, Ausgangsstand
UNVERAENDERT reproduziert — 25,9 / 30,1 Pp, deckt sich exakt mit dem in `disziplin-abnahme.json`
eingetragenen Stand):

| Attribut | Strom 1 (Diff.) | Strom 2 (Diff.) | robust? |
|---|---:|---:|---|
| torment | +5,0 | +1,9 | ja, beide ueber Matrix |
| speed | +3,0 | +3,1 | ja, beide ueber Matrix |
| stamina | +3,5 | +2,3 | ja, beide ueber Matrix |
| awareness | −2,7 | −7,5 | ja, beide unter Matrix |
| charisma | −1,1 | −3,7 | ja, beide unter Matrix |
| power | −7,0 | −2,7 | ja, beide unter Matrix |
| intelligence | −0,8 | +4,7 | nein, Vorzeichen wechselt |
| spirit | +1,5 | −1,2 | nein, Vorzeichen wechselt |
| dexterity | −1,3 | +3,0 | nein, Vorzeichen wechselt |

Das Bild NACH Give-and-Go ist also ein anderes als das von 14.10.: power ist jetzt die
groesste robuste Einzelabweichung (nicht mehr erwaehnt in der alten Diagnose), stamina ist neu
robust ueber Matrix. awareness/torment/speed bleiben robust, nur mit anderen Betraegen.

**Der neue Hebel: ZWEITCHANCE statt ABWEHR.** `ZWEITCHANCE` (`public/mockups/battle-mode.rezepte.js`)
fuehrte vor dieser Runde `{torment:26,intelligence:24,spirit:20,speed:16,awareness:10,stamina:4}` —
genau die drei robust ueberrepraesentierten Attribute (torment, speed, stamina) stehen hier mit
hohem Budget, awareness (robust unterrepraesentiert) nur mit 10 von 100. Anders als in Abschnitt 16
wurde ZWEITCHANCE in dieser Runde ISOLIERT gedreht — in den sieben verworfenen ABWEHR-Fassungen kam
ZWEITCHANCE nur in Kombination mit ABWEHR-Umbauten vor (Abschnitt 16, "VERWORFEN"-Liste in
`battle-mode.rezepte.js`), nie fuer sich allein gemessen.

**Drei Fassungen gemessen** (`messe-arena-einfluss.mjs basketball 12`, zwei Saatstroeme, dasselbe
Protokoll wie Abschnitt 16):

| Fassung | ZWEITCHANCE | Pp Strom 1 | Pp Strom 2 |
|---|---|---:|---:|
| Ausgangsstand | torment26/intelligence24/spirit20/speed16/awareness10/stamina4 | 25,9 | 30,1 |
| 1 | torment20/intelligence24/spirit20/speed12/awareness22/stamina2 | 24,9 | 21,4 |
| 2 | torment20/intelligence24/spirit26/speed6/awareness22/stamina2 | 21,1 | 24,8 |
| 3 (gewaehlt) | torment20/intelligence24/spirit23/speed9/awareness22/stamina2 | **22,9** | **17,6** |

Alle drei bestehen die 25-Pp-Schranke auf BEIDEN Stroemen — aber Fassung 1 und 2 nur mit sehr
duennem Sicherheitsabstand auf je einem Strom (24,9 bzw. 24,8, nur 0,1-0,2 Pp unter der Schranke).
Fassung 3 ist der Mittelweg zwischen 1 und 2 (speed/spirit mittig zwischen beiden) und haelt auf
BEIDEN Stroemen den groessten Abstand zur Schranke (2,1 / 7,4 Pp) — deshalb die gewaehlte, nicht
Fassung 1 oder 2. Die Nicht-Monotonie, vor der Abschnitt 16 warnt, zeigt sich auch hier: Fassung 1
gegen Fassung 2 tauschen bei Strom 1/2 fast die Rollen (24,9/21,4 gegen 21,1/24,8) — ein einzelner
Parameter (speed/spirit-Verhaeltnis) reicht, um die beiden Stroeme gegenlaeufig zu bewegen.

**rho geprueft, nicht nur gehalten — verbessert.** Pflichtschranke aus CLAUDE.md: rho je Spiel >
0,80 nach jeder Aenderung. Zwei unabhaengige Sonden, beide vorher/nachher am selben Checkout
gemessen (`git stash`/`git stash pop` um den Vorher-Lauf):

| Sonde | vorher | nachher |
|---|---:|---:|
| `miss-feldspiel-rangtreue.mjs basketball 24 6` — rho(gesamt) | 0,832 | 0,877 |
| `miss-feldspiel-rangtreue.mjs basketball 24 6` — rho(je Seite) | 0,825 | 0,883 |
| `miss-alle-disziplinen.mjs 24 basketball` — rho je Spiel (Kaderfamilie-Median, n=24) | — (nicht erneut vorher gemessen, s. u.) | 0,832 (Spannweite 0,104) |

Die dritte Zeile hat keinen direkten Vorher-Wert aus derselben Messung (nur den alten
PR #1289-Stand 0,810 bei n=12 — anderer Stichprobenumfang, kein 1:1-Vergleich) — bestanden ist sie
trotzdem klar. Beide Sonden zusammen zeigen: die ZWEITCHANCE-Aenderung hat rho nicht nur gehalten,
sondern in BEIDEN Messverfahren verbessert.

**Entscheidung: Fassung 3 eingebaut, Basketball jetzt vollstaendig gewertet.** Pp (25,9/30,1 ->
22,9/17,6) und rho (0,810 -> 0,832/0,877 je nach Sonde) bestehen beide Pflichtkriterien.
`battle-mode.rezepte.js` enthaelt die neue ZWEITCHANCE-Zeile samt Messhistorie im Kommentar.
`data/generated/disziplin-abnahme.json` (Schluessel "basketball") ist auf den neuen Stand
aktualisiert (`ppFrisch`/`rhoFrisch` beide `true`). `lib/battle/arena-resolved-disciplines.ts`:
Basketball ist jetzt Mitglied von `ARENA_RESOLVED_DISCIPLINE_IDS` (vorher dort bewusst
ausgeschlossen, s. Kommentar an der Menge) — **damit besteht Basketball als VIERZEHNTE Disziplin
beide Pflichtkriterien (rho > 0,80 und Pp ≤ 25).**

Die Aenderung betrifft ausschliesslich `public/mockups/battle-mode.rezepte.js` (ein Sub-Skill-
Rezept) — kein Manager-Mode-, Resolve-, Mapper- oder Ledger-Code wurde inhaltlich angefasst
(`arena-resolved-disciplines.ts` bekommt nur einen zusaetzlichen Set-Eintrag, keine neue Logik).
Eine Bit-Identitaets-Pruefung war deshalb nicht erforderlich, s. die entsprechende Klausel in
CLAUDE.md/der Aufgabenstellung.

**OPUS-REVIEW-KORREKTUR (26.10., unabhaengige Pruefung nach Chris' ausdruecklicher Anforderung
"wir muessen extrem sauber agieren").** Die Ueberschrift und der obige Absatz behaupteten
urspruenglich "alle 20 Disziplinen bestehen" — das ist sachlich falsch und wurde nachtraeglich
korrigiert. `ARENA_RESOLVED_DISCIPLINE_IDS` hat nach dieser Runde **14 Eintraege**, nicht 20.
Weiterhin draussen: Football (Pp 121,0/120,1), Hockey (Pp 38,5/81,5), I-Spy (rho 0,750),
Battlefield (rho 0,399), TDM (rho 0,324), Mini-DM (strukturell ausserhalb, FFA-Ebene 0,608-0,686).
Richtig ist: "Basketball als 14. Disziplin gewertet, 14/20".

Der Review hat rho/Pp unabhaengig nachgerechnet und BEIDE Kriterien fuer Basketball bestaetigt --
aber mit einem echten methodischen Mangel in dieser Runde: Fassung 3 wurde bei n=12 UND auf
genau den zwei Stroemen ausgewaehlt, auf denen auch abgenommen wurde. Bei n=12 ist das Ergebnis
deshalb nicht robust (Spanne ueber fuenf unabhaengig gemessenen Stroemen: 17,6 bis 27,7 -- ein
frischer dritter Strom reisst die 25-Pp-Schranke). Auf dem im Handbuch vorgeschriebenen Umfang
n=48 (zwei unabhaengige Stroeme) besteht Basketball dagegen klar und robust: **15,6 / 16,7**.
`data/generated/disziplin-abnahme.json` haelt seit dieser Korrektur die n=48-Werte fest, nicht
die urspruenglichen n=12-Werte (22,9/17,6). rho wurde ebenfalls unabhaengig reproduziert (n=24:
0,832, exakt; n=48: 0,821) und Manager-Mode-Bit-Identitaet gegen ein frisches Live-Save-Abbild
bestaetigt (8/8 Saves identisch) -- beides bestanden.

---

## Nachtrag 27.10. — Battlefield: Rollen je Kadergröße, drei Orte, dynamische Punktwahl (Task #198)

Chris 27.10.: bei 2 Spielern kein Commander/Spotter, jede Rolle nimmt Punkte ein, keine feste
Rolle→Ort-Aufteilung. Umgesetzt: eigene Rollen je k (k=2 Siege Core + Morale Anchor … k=6 alle
sechs, Matrix-Mittel bei jedem k exakt), `jeSeite` 4 → 6, drei Orte nach K6 Abschnitt 4, jede
Rolle erobert mit mindestens 1, dynamische Punktwahl statt Formation/Offensivzwang. Weiterhin
**nicht angeschlossen**. Details und alle Zahlen: `docs/design/battlefield-rollen-je-kadergroesse-27-10.md`.

| k | rho je Spiel vorher → nachher | Saison vorher → nachher |
|---|---|---|
| 2 | 0,750 → 0,808 | 0,800 → 0,800 |
| 3 | 0,521 → 0,686 | 0,600 → 0,829 |
| 4 | 0,399 → 0,401 | 0,310 → 0,643 |
| 5 | 0,232 → 0,556 | 0,358 → 0,661 |
| 6 | 0,257 → 0,228 | 0,483 → 0,308 |

Pp k=4 35,7/48,6 → 99,6/107,4 (Ströme widersprüchlich; `wert()` misst nur Kampf, s. Dokument),
k=2 118,4 → 79,1. Rangtreue-Basislinie Battlefield jetzt bei der neuen Standardgröße k=6.

