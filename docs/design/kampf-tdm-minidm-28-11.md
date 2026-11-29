# Kampf TDM und Mini-DM: Zielwahl, Laufwege, Eignung im Bild (28.11.)

Zwei Aufträge von Chris vom 26.11., wörtlich:

- **(d) Mini-DM-Wertung:** „die wertung im mini dm wirkt total wild teilweise — fallen angel zb oder aeon flux nur 2 punkte? und dann teils 192 wertung gegen 26 wertung in runde 5? bitte das mal sauber prüfen und fixen“
- **(j) Kampfverhalten:** „Team DM kämpft noch nicht richtig genauso wie mini dm — die spieler sollen sich wie beim basketball dynamisch bewegen und wirklich DIREKT angreifen und kämpfen — ihre supportive stats die mit rein fließen sollen dafür sorgen dass sie mehr oder weniger intelligent ihre gegner wählen genauso wie ihre persönlichkeit — und hier im screen sieht man nicht die eignung …“

## 1. Befund Mini-DM (d), am echten Spielstand nachgerechnet

Quelle: Abbild `origin/live-save` vom 29.11. 00:50 (`/tmp/kampf-abbild/abbild.sqlite`, nur Kopie gelesen). Spielstand
`new-game-1795114260527-nzr0z9`. Mini-DM lief in Saison 1 an Spieltag 2 und Spieltag 12. **Spieltag 12 wurde am 26.11. um 21:44
gebucht** – das ist der Abend von Chris' Meldung. Pod `minidm-pod:season-1:liga2:matchday-12:0`: Terrible Teachers (T-C),
Stone Cold (S-C), Dire Legion (D-L), Death Peaches (D-P), k = 5.

Nachbau im Node-Motor mit denselben Spielern, derselben Rollenbelegung (aus `slotIndex` der gebuchten Leistungszeilen) und
derselben Saat (`buildMiniDmFfaPodMatchSeed` → `seedZuZahl`). Die Spieler-PP der Buchung sind monoton im Rundenbeitrag, ihre
Reihenfolge je Runde gibt also die gebuchte Rundenplatzierung wieder. Ergebnis:

| Runde (Rolle) | gebucht (Platz 1 → 4, nach PP) | Nachbau ohne Verletzung | Nachbau mit Amarie/Zyra verletzt (50 %) |
|---|---|---|---|
| 1 Frontliner | Treantos, Kvaltigar, Shin Chan, **Aeon Flux** | gleich: Aeon Flux **Wertung 2, K.o. im 1. Takt** | gleich |
| 2 Finisher | **Fallen Angel**, Dark Cloud, Eremal, Emilia | gleich: Fallen Angel 179, Rundensieg | gleich |
| 3 Trick Fighter | Voidshard, Maru, Terratron, Deadface | gleich | gleich |
| 4 Iron Guard | Kara, Gary, Madora, **Amarie** | Amarie gewinnt (113) | **gleich wie gebucht**: Amarie letzte (18) |
| 5 Chaos Driver | Grunak, Illyra, Remiel, **Zyra** | Zyra gewinnt (107) | **gleich wie gebucht**: Zyra letzte (20) |
| Rundenpunkte | T-C 17, S-C 16, D-L 10, D-P 7 | T-C 15, S-C 15, D-P 13, D-L 7 | **T-C 17, S-C 16, D-L 10, D-P 7** (exakt) |

Damit sind die Ausreißer erklärt, und keiner davon ist ein Rechenfehler der Buchung:

1. **Amarie und Zyra traten verletzt an.** Beide hatten an Spieltag 12 eine Ermüdung von 87 % bzw. 90 % und wurden verletzt
   (`injuryEvents`, Ergebnis „injured“). Nach Chris' Regel vom 18.11. treten sie in der Disziplin, in der sie sich verletzen,
   mit 50 % von Eignung und Attributen an (`buildArenaTeam`, `INJURY_PERFORMANCE_MULTIPLIER`). Die Buchung hat das richtig
   gemacht. **Die Anzeige hat es nicht gezeigt:** Die Mini-DM-Bühne zeigte Zyra (Kachel 46) gegen Grunak (37) ohne jeden
   Hinweis, dass sie mit halber Kraft kämpft. So wirkt ein regelgerechtes Ergebnis wie ein Wertungsfehler.
2. **„nur 2 Punkte“ ist Aeon Flux' Wertung 2 in Runde 1.** Sie fiel im ersten Takt. Ursache war die alte Zielwahl: Die
   Schwachstelle (Mini-DM, für jeden gleich 50 %, weil die Matrix kein Intelligence führt) griff schon im ersten Takt. Da
   stehen alle voll, also nahm sie den Kämpfer mit dem kleinsten Stand, das heißt die wenigste Gesundheit. Aeon Flux (Gesundheit 44)
   wurde von allen drei zugleich angegangen und war nach einem Takt K.o. Fallen Angel gewann an Spieltag 12 ihre Runde
   (179, 4 Punkte). An Spieltag 2 wurde sie Letzte ihrer Runde (1 Punkt). Ihre Eignung von 40,7 liegt im Ligamittel (Will 1,1
   bei Gewicht 14).
3. **„192 gegen 26“ ist die Spannweite der Kampfrichterwertung.** Der Rundenbeitrag ist die Summe aus Schaden,
   Finish-/K.o.-Bonus und Taktpunkten. Wer lange steht und viel trifft, sammelt 150 bis 400, wer früh fällt, 0 bis 30. Über alle
   Runden der Kader-Familie liegt das Verhältnis bester zu schlechtester Beitrag je Runde im Median bei 11:1 (p1 0, p50 104,
   p99 410). Das war immer so und bestimmt nur die Rundenplätze (4-3-2-1). Gebucht wird über Rundenpunkte und Event-Platz,
   die PP laufen über die Kurve (p50/p99,5). An der Skala ist nichts falsch. Unverständlich war sie, weil die Eignung
   daneben fehlte.

Rangtreue der Mini-DM-Runde vorher: rho je Runde 0,82 (Kader-Familie). Der Eignungsbeste gewinnt seine Runde in 77 % und wird in
0,3 % Letzter. Ausreißer wie oben sind also Verletzung oder Gang-Up, keine systematische Schieflage.

**Fix (d):**
- **Anzeige (direkt, kein Stempel nötig):** Der Kader-Umschlag trägt jetzt `verletzt: { faktor: 0.5 }` für heute Verletzte
  (`lib/foundation/battle-arena/arena-kader-adapter.ts`). Die Mini-DM-Bühne zeigt je Kämpfer **„Eig 46“** (Kachel wie in der
  App), dahinter **„im Kampf 25“** (was in dieser Runde ankommt: Rolle, Form, Verletzung) und rot **„verletzt · 50 %“**. Das
  gilt in der neuen Bühne (Schilder oben) und in der alten (Eckschild). Gezeigt = gebucht.
- **Wertung (über den Stempel, s. 3):** Die Schwachstelle liest nur noch einen *wirklich* angeschlagenen Gegner *in der Nähe*.
  Im ersten Takt greift sie nie (Test „Mini-DM neu: im ersten Takt liest die Schwachstelle niemanden“). Der Gang-Up auf den
  Gesundheitsschwächsten fällt damit weg.

## 2. Kampfverhalten (j): Zielwahl und Laufwege

Vorher: Das TDM-Gefecht (`tdmSchlagwechsel`) und das Mini-DM-FFA (`mdffaSchlagwechsel`) waren reine Takt-Protokolle ohne Ort.
Jeder schlug gleichverteilt auf irgendeinen lebenden Gegner, quer über das Feld. Die Anzeige ließ die Figuren an ihren
Aufbauplätzen stehen und nur kurz anrucken. Auf der Mini-DM-Bühne standen sie fest in vier Ecken.

Neu (`KZW_KONSTANTE`, `kzwWahl`, `kzwBewegen` in `public/mockups/battle-mode.engine.js`, für beide Gefechte):

- **Ort im Protokoll.** Jeder Kämpfer hat eine Position. TDM: zwei Linien auf Armlänge, Leinwandpunkte 1240×470. Mini-DM:
  vier Plätze auf einem Kreis, isotrop, keine Ecke ist näher als eine andere. Je Takt läuft er höchstens `schritt` (240)
  auf seinen Platz am Ziel. Zwei, die sich gegenseitig angehen, treffen sich in der Mitte. Mehrere auf einen verteilen sich
  im Kreis um ihn (**Flanke**: vorn, ±55°, ±110°, hinten). Ketten (A auf B, B auf C) lösen sich in Reihenfolge auf.
  **Zuschlagen kann nur, wer seinen Platz erreicht hat**, sonst läuft er an (Ereignis `anlauf`). **Abstand halten:** vier
  Durchgänge, hochkant stärker gewichtet. TDM-Gedränge: Das ganze Getümmel wird je Takt ein Stück zur Feldmitte verschoben.
  Das ist eine reine Verschiebung, Abstände und Zielwahl bleiben gleich, und es hält den Kampf aus den Rändern unter
  Tafel und Bedienleiste. Tempo ist für alle gleich, Speed steht in keiner der beiden Matrizen.
- **Zielwahl als Abwägung** (`kzwWahl`):
  - **Nähe**: keine Ziele quer über das Feld.
  - **Bindung**: am Ziel bleiben.
  - Je klüger, desto stärker **angeschlagene Gegner**, **schwächere Gegner** (nach Eignung) und **Fokusfeuer** (dorthin, wo die
    eigenen Leute schon schlagen; nur TDM).
  - Wenig Klugheit heißt lautere Wahl (mehr Zufall).
- **Klugheit = unterstützende Attribute der Matrix** (Matrix gesperrt, nur gelesen, über denselben Kanalbau
  `E + kappa·(a − E)` mit den Matrixgewichten):
  - TDM: **Intelligence + Awareness** (6 + 2).
  - Mini-DM: **Dexterity + Will** (10 + 14), weil die Mini-DM-Matrix kein Kopf-Attribut führt.
  - **Primärweg** bleibt die Schwachstelle über Intelligence (TDM) mit Schadensbonus. **Nebenweg**: Klugheit aus
    Awareness/Dexterity/Will, die über Fokus und Schwäche-Wahl wirkt.
- **Persönlichkeit** (`leitePers`: Klasse, Rasse, Unterklassen, Traits):

  | Persönlichkeit | Neigung |
  |---|---|
  | Bollwerk | der Nächste, wer ihn angeht |
  | Draufgänger | der Stärkste (Chris: „aggressiv heißt: der Nächste bzw. der Stärkste“) |
  | Duellant | wer ihn angeht, sonst der Stärkste |
  | Schleicher | der Vereinzelte |
  | Beschützer | wer an den eigenen Leuten hängt |
  | Opportunist | der Schwächste |

- Unverändert: Kanäle, Schaden, K.o., Letzter Atem, Bündnis, Finisher, Ring, Rundenpunkte, Ligapunkte.

**Anzeige:**
- TDM-Replay läuft das Protokoll ab (`tdmReplayLaufen`): Anmarsch vom Aufbauplatz zur Startlinie, je Takt Laufweg in der
  ersten Takthälfte mit weichem An- und Auslaufen. Der Ort ist eine Funktion der Zeit, deshalb gibt es auch bei Tempowechsel
  keinen Sprung. Danach folgt der Schlag mit Ausfallschritt, der Blick geht zum Ziel, leichte Beinarbeit (4,5 px, langsam). Feine
  gestrichelte **Ziellinie** in Teamfarbe zeigt, wen jeder gewählt hat.
- Mini-DM-Bühne: Die Figuren laufen ihre Protokollorte ab (Laufzeit nach dem weitesten Weg, gut 420 px/s), schlagen dann, zeigen
  die Ziellinie, und die Namensschilder stehen fest oben.
- **HUD (Spielerlebnis, #1779):** TDM liefert jetzt Spielerkarten (`hudErlebnisStand`, Wert = Anteil am bisher gezeigten
  Gesamtbeitrag, am Ende der gebuchte Wert; Seitenstand = K.o.s). Jede HUD-Karte (alle Disziplinen) zeigt **„Eig 62“**, unter
  Scouting-Nebel die Stufe („Eig 40–50“). Mini-DM bleibt im HUD ein Pod; die Eignung steht dort auf den Bühnenschildern.

## 3. Stempel, Rückweg, Anker

- Stempel `seasonState.kampfRegel = { seasonId, regel }` (`lib/resolve/kampf-regel.ts`), Abfrage nur über
  `kampfRegelFuer(gameState)`.
- Ab wann: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel.
- Rückweg und Notbremse: Rückweg `OLY_KAMPF_REGEL=alt` (neue Saisons), Notbremse `OLY_KAMPF_REGEL=aus-sofort`.
- Stempelkette: `save-repository.ts` und `legacy-matchday-result-apply-service.ts`, je eine `)` mehr.
- **Der Live-Spielstand (Saison 2, zwei Spieltage gebucht) rechnet Saison 2 mit der alten Regel zu Ende; Saison 3 kämpft neu.**
- Reise zum Motor:
  - TDM über den Kader-Umschlag `formatByDisciplineId.kampf` (`arenaFormatByDisciplineId`, Host „alle“, Runner je Fixture).
  - Mini-DM über die Event-Option `kampf` (`bereiteMiniDmPodsVor`, Chromium- und Node-Runner).
  - Beides steht im Eingabe-Hash (`berechneArenaEingabeHash` für TDM, `berechneMiniDmFfaEingabeHash`).
  - Messhebel: `window.__arena.kampfRegel("alt"|"neu"|obj|null)`.
- Anker je Regel (Variante `kampfAlt`):
  - PP-Referenz TDM: `data/generated/tdm-pps-referenz.json` mit `feldgroessen` (neu) und `feldgroessenAlt`.
  - PP-Referenz Mini-DM: `data/generated/mini-dm-ffa-referenz.json` mit `feldgroessen` (neu) und `feldgroessenKampfAlt`.
  - Die neue Referenz ist die alte, je Quantil mit dem **gemessenen** Verhältnis neu/alt der Rohwert-Verteilung skaliert
    (Kader-Familie, Node-Motor, `OLY_FORM_MODUS=echt`; Verhältnisse stehen in der Datei unter `kampfRegel`):
    - TDM-Anteil p50: −2 bis −8 %, p99,5: −1 bis +6 %.
    - Mini-DM-Beitrag p50: −3 bis +1 %, p99,5: −2 bis −3 %.
  - C2-Anker: `tdmKampfAlt`, `mini-dmKampfAlt` (Kopien) in `pp-skala-kalibrierung.json`. Die C2-Kurve liest den Rohwert durch
    die je Regel geführte Referenz, die normierte Verteilung ist dieselbe.
  - E1-Anker: `duellKampfAlt` und `podKampfAlt` (Kopien) in `ergebnis-skala-kalibrierung.json`. K.o.-Marge (TDM, p50/p90 je
    k) und Spanne der Rundenpunkte (Mini-DM) sind neu wie alt gemessen gleich.
  - Abnehmer: `ppFuerArenaBoxscoreEintrag` (TDM, HUD), `berechnePlayerPpsAusMotorErgebnis` (Mini-DM), `berechneMiniDmFfaPodOverride`
    (Marge), `legacy-matchday-resolve-engine` (E1-Variante), `ArenaHudErlebnis` (regel).

## 4. Abnahme (Node-Motor, `OLY_FORM_MODUS=echt`, Kader-Familie, zwei Saatströme)

**TDM**, rho je Gefecht, Median über 30 Paare × 4 Gefechte (`miss-tdm-gefecht-abnahme.mjs 4 --je-seite=2..6 --node --kampf=…`):

| k | alt (Strom 0 / 10 Mio.) | neu (Strom 0 / 10 Mio.) |
|---|---|---|
| 2 | 0,816 / 0,837 | **0,871 / 0,852** |
| 3 | 0,825 / 0,852 | **0,860 / 0,849** |
| 4 | 0,826 / 0,829 | **0,849 / 0,852** |
| 5 | 0,843 / 0,822 | **0,830 / 0,837** |
| 6 | 0,844 / 0,818 | **0,859 / 0,845** |

Weitere Kennzahlen:
- Star auf Rang 1: 74–87 %. Paare mit ≥ 15 Eignungspunkten Abstand: 93–95 % richtig.
- Jedes Gefecht endet durch Ausscheiden einer Seite. Dauer 22,5–23,9 Takte (vorher 19,7–20,5, wegen Anmarsch und Anlauf).
- Kopfwert `disziplinProbe` (miss-alle-disziplinen `--node 24 tdm`): rho je Spiel 0,910, Saison 0,944.

**TDM Pp** (`--nur-pp --pp=48`):

| k | Strom 0 | Strom 10 Mio. |
|---|---|---|
| 3 | 13,3 | 16,2 |
| 6 | 13,0 | 12,9 |

Vorher bei k = 6: 13,4 / 13,6.

**Mini-DM**, rho je Runde, Mittel (`miss-mini-dm-ffa-abnahme.mjs 6 --k=2..6 --nur-k --node --kampf=…`):

| k | alt | neu |
|---|---|---|
| 2 | 0,800 / 0,814 | **0,810 / 0,817** |
| 3 | 0,821 / 0,825 | **0,826 / 0,834** |
| 4 | 0,834 / 0,830 | **0,832 / 0,830** |
| 5 | 0,825 / 0,826 | **0,832 / 0,833** |
| 6 | 0,820 / 0,820 | **0,828 / 0,826** |

Der Median je Runde bleibt 0,800, weil bei vier Kämpfern die Rangkorrelation diskret ist. Eignungsbester in der Runde auf
Platz 1: 72–79 %, Letzter: 0,3–0,6 %.

**Mini-DM Pp** (`--nur-pp --pp=24 --k=4,6`): k = 4: 7,7 / 7,6; k = 6: 8,4 / 8,2. Vorher 6,8 / 6,9 (alter Vierer-Pfad, 48 Läufe).

Alles über der harten Schranke 0,75 und über dem Ziel 0,80. Pp unter 25, bei TDM k = 6 unter dem Optimum 15.

## 5. Wertungs-Fingerabdruck (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node`)

| Summe | vorher (main 76eb38f4d) | nachher |
|---|---|---|
| GESAMT (93) | `e829a3e4995b` | `11201a8564bf` (auf main mit Basketball „defense“: `d815059dd80e` → `aaad43ff834a`), nur die vier TDM-Zeilen `spiele tdm 1/7/42` und `disziplinProbe tdm` bewegen sich (build() spielt dasselbe Gefecht ab) |
| TDM-GEFECHT (3) | `4f5a6af94a46` | `ef62259074e6` |
| TDM-GEFECHT-ALT (7, neu) | – | `b24619940356`: die drei `spieleTdmGefecht/alt`- und vier `spiele tdm/alt`-/`disziplinProbe tdm/alt`-Zeilen sind Zeile für Zeile die alten Werte |
| MINI-DM-FFA (6, neu) | – | `a05faa31770d` (k = 4 und 6, Saaten 1/7/42) |
| MINI-DM-FFA-ALT (6, neu) | – | `52822fb92c43`: bit-gleich zum Motor von main (nachgerechnet gegen `origin/main:public/mockups/battle-mode.engine.js`) |

Alle übrigen Schutzsummen sind unverändert. Hinweis: CLAUDE.md nannte noch `bcabd8088b9d`; main stand vor dieser Änderung
schon auf `e829a3e4995b` (Battlefield „Fünf Punkte frei“ #1777).

## 6. Sichtprüfung und Korrekturschleife

Bilder: `docs/design/kampf-tdm-minidm-28-11/` (Motor-Seite `battle-mode.html` über `scripts/screenshot-kampf-tdm-minidm.mjs`,
HUD im Nachbau `scripts/arena-hud-nachbau-foto.ts` mit Spieltag 17 TDM Terrible Teachers gegen Death Peaches aus dem Abbild).

| Bild | Inhalt |
|---|---|
| `tdm3-alt-blatt.jpg` | vorher: Figuren stehen in zwei Linien, kein Laufen |
| `tdm3-blatt.jpg`, `tdm6-blatt.jpg` | neu: Anmarsch, Aufeinanderzulaufen, Getümmel in der Mitte, Ziellinien |
| `minidm-blatt.jpg`, `minidm-blatt2.jpg` | Mini-DM neu: Laufen, Zange und Bündnis, Schilder mit „Eig · im Kampf“; Chromasyl rot „verletzt · 50 %“ |
| `app-tdm-hud-*-1920/2560.jpg` | App-HUD (Nachbau) mit TDM-Spielerkarten, Eignung je Karte (eigenes Team exakt, Gegner im Nebel) |

Korrekturschleife (Befund → Korrektur):
1. TDM, erste Fassung: Alle sechs stapelten sich zu einem Klumpen (Abstand 36 kleiner als Figurbreite). Reichweite 46→72,
   Abstand 36→60, vier statt zwei Trenndurchgänge, hochkant ×1,6.
2. TDM 6 gegen 6: Das Getümmel wanderte an den unteren Rand unter die Bedienleiste. Feld auf y 150–390 begrenzt,
   Mitte-Zug 35 % je Takt (reine Verschiebung). rho stieg dabei (k = 6: 0,834 → 0,859).
3. Mini-DM: Die Schilder unten wurden von der Bedienleiste (`.mdffa-ctrl`) verdeckt, und das vierte war nicht lesbar. Die
   Schilder stehen jetzt oben zwischen Punktetafel und Titel. Lange Namen überdeckten die Eignung, deshalb steht die Eignung
   jetzt in Zeile 2 und das Team wird auf die Restbreite gekürzt.
4. Mini-DM: Die Bühne war stark gestaucht, die Figuren lagen übereinander. Neue Abbildung Kreis → Bühne mit x 1,9 und y 0,75,
   Kreisgrenze 230→200.
5. HUD: Die neue Eignungszeile verschwand auf flachen Karten (5–6 je Seite), weil `span:not(.zu)` sie ausblendete. Selektor
   ergänzt, jetzt auf allen Karten sichtbar.

Bleibt (bewusst, s. offene Punkte):
- Bei 6 gegen 6 ist das TDM-Getümmel dicht. Figuren und Namensschilder überschneiden sich teilweise, gestapelt (deckungsgleich)
  steht niemand.
- In Runde 1 der Mini-DM sieht man noch Platzhalter-Ovale, wenn die PixelLab-Figuren noch laden. Das war schon vorher so.
- Das „First Blood“-Banner des Motors liegt kurz über der Feldmitte. Im App-HUD schweigt es, solange ein eigener Einblender
  steht.

## 7. Korrekturliste laufender Spielstand (nicht umgebucht, Chris: „laufender spielstand ist egal … sammeln“)

- Saison 1, Spieltag 12, Mini-DM-Pod liga2:0:
  - Amarie (Runde 4) und Zyra (Runde 5) kämpften regelgerecht verletzt mit 50 %. Die Buchung ist korrekt, die Anzeige zeigte
    das nicht, jetzt behoben.
  - Aeon Flux (Runde 1, Wertung 2) fiel durch den Gang-Up der alten Schwachstellenregel. Gebucht nach alter Regel, bleibt so.
- Saison 2 rechnet TDM (Spieltag 5, 17) und Mini-DM (Spieltag 6, 15) mit der alten Regel zu Ende (Stempel „alt“ beim nächsten
  Laden). Die neue Zielwahl gilt ab Saison 3.
- Kein Umbuchungsbedarf.

## 8. Offene Punkte

- Mini-DM-Pp mit `--pp=24` statt 48 gemessen (Laufzeit, gut 10 Minuten je k). Werte 7,6 bis 8,4, also weit unter 15. Ein Lauf mit 48 steht aus.
- Die PP-/E1-Referenzen der neuen Regel sind aus dem gemessenen Verhältnis auf der Kader-Familie skaliert, nicht neu gegen
  einen Ligaspielstand gezogen (`ziehe-buehne-pps-referenz.ts` / `ziehe-mini-dm-ffa-referenz.mjs` brauchen Chromium und
  einen Spielstand). Nach der ersten Saison mit „neu“ neu ziehen.
- Mini-DM-HUD (Pod) hat weiter keine Spielerkarten. Die Eignung steht auf der Bühne.
- Die Formation hängt nicht an der Rolle (Front/Back): Die Reihenfolge der Kämpfer im Kader bestimmt die Startreihe. Rollen
  mit eigener Startreihe wären der nächste Schritt (kein Wertungseffekt gemessen).
