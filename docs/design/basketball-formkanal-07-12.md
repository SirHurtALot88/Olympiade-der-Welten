# Basketball: Kommt der Formkanal an? (Diagnose 07.12.)

Auftrag: Projektleitung, 07.12. Anlass ist die Regler-Messung der Ausrüstung (`docs/design/ausruestung-regler-messung-07-12.md`, Branch `claude/ausruestung-regler-messung-07-12`). Sie meldete für Basketball „keine messbare Wirkung (Rand ≈ 0)“ eines Zuschlags über den Formkanal. Über diesen Kanal wirken auch Formkarten, Captain und Ausrüstung.

Dies ist nur eine Diagnose. Wertung und Engine sind unverändert, ein Fingerabdruck-Lauf ist deshalb nicht nötig.
Werkzeug: `scripts/miss-formkanal-wirkung.mjs` (neu). Es patcht eine **temporäre Kopie** der Engine nach dem Muster des Regler-Skripts.

## Ergebnis in einem Satz

**Der Befund ist ein Messartefakt. Basketball verschluckt den Formkanal nicht.** Eine gespielte Karte von +4 je Spieler hebt den Punkterand um 8,4 ± 1,6 Punkte. Die Siegquote ohne Sitzvorteil steigt damit auf 79 %, bei +8 auf 89 %. Dass die Regler-Messung nichts sah, hat drei Gründe:

1. **Der Spiegel der Sonde ist im Feldspiel keiner.** Ohne Aufstellung stellt Heim die besten n auf, Gast die ersten n.
2. Das Regler-Skript legt deshalb den Gast-Zuschlag zu 57 % auf Bankspieler.
3. Basketball ist ein chaotischer Live-Motor. Die gepaarte Saat senkt das Rauschen dort kaum, und Ausrüstungs-Δ von 0,1 bis 0,7 je Spieler gehen in ±6 pp Rauschen je Disziplin unter.

## 1. Liest Basketball den Formwert? Ja, auf diesem Weg

| Schritt | Ort |
|---|---|
| App: `form = formkanal + ausruestung` je Spieler in `place[name]`, für **beide** Seiten (`buildArenaAufstellungBeide`) | `lib/foundation/battle-arena/arena-aufstellung-adapter.ts:286-287`, `:328` |
| Basketball ist für echte Karten freigeschaltet | `lib/battle/formkarten-echt-disziplinen.ts:53` |
| Motor: `formEchtVon()` liest `place[n].form`, `breitPunkteVon()` = Form + Intensität | `arena-engine/20-03-kern-slots-traits-mutator-formkarten.js:822`, `:831` |
| Feldspiel-Bau: `breitP=breitPunkteVon(p,"basketball")` | `arena-engine/30-08-feldspiel-laufwege-bau.js:481` |
| `mitAufschlag()` hebt **alle** Attribute mit Matrixgewicht > 0 (breit) | `30-08…:483`, `20-03…:691`, `:706` |
| Aus den gehobenen Attributen entstehen alle Sub-Skills (`R2`) | `30-08…:484` |
| Sub-Skills gehen in die Trefferkurve (SCHUSS_NAH/FERN, TEAMGEIST), Kontest (ABWEHR), Freiwurf (`ftWert`) und Help-Defense (`antiz`) | `30-07-feldspiel-nba2k-kurve-bewegung-spacing.js:281`, `:294`; `30-08…:521`, `:580` |
| Zusätzlich steckt die Form in `eig` (nur für rho gelesen) | `30-08…:517` |

Der Kanal ist also vollständig verdrahtet. Kontrolle in der Messung: Δ`eig` je Spiel ist genau 6 × Z (zum Beispiel 48 bei Z = 8).

## 2. Beleg: Messung

Aufbau: Node-Motor, `disziplinProbe` mit Kaderfamilie (5 Paarungen aus dem Live-Abbild). Jede Paarung spielt gegen ihre umbenannte Kopie, 8 Saaten, gepaart mit der Kontrolle (Z = 0, gleiche Saat), mit Seitentausch. Das ergibt **80 gepaarte Spiele je Zeile**. Die zugeschlagene Seite bekommt +Z auf den Formwert jedes Spielers, wie eine gespielte Karte (`formPerPlayer`).

### 2a. Echter Spiegel (`--gast-sortiert`: Gast stellt dieselben Spieler wie Heim)

Rand in Kontroll-σ, ± ist der SE der gepaarten Verschiebung.

| Z je Spieler | Basketball: Δ Punkterand | Basketball: Siegquote nach Punkten | Basketball: Δ Wert-Rand | Hockey: Δ Wert-Rand | Football: Δ Wert-Rand |
|---|---|---|---|---|---|
| +2 | +1,6 ± 1,7 (0,16 σ) | 58,1 % | 0,33 σ | 0,59 σ | 0,97 σ |
| +4 | **+8,4 ± 1,6** (0,82 σ) | **78,7 %** | 1,04 σ | 1,28 σ | 1,88 σ |
| +8 | **+12,7 ± 1,6** (1,25 σ) | **89,4 %** | 1,68 σ | 2,36 σ | 3,59 σ |
| +16 | +20,4 ± 1,4 (2,0 σ) | 97,5 % | 2,91 σ | 4,65 σ | 6,70 σ |

In der Kontrolle gewinnt Heim 23 von 40 Spielen. Der mittlere Punkterand von Heim liegt bei +1,7 (σ 10,2), einen Sitzvorteil gibt es also nicht.

Kontrolle TDM (Spiegel der Sonde, Aufstellung dort deckungsgleich): +2 → 0,80 σ, +4 → 1,44 σ, +8 → 2,43 σ, +16 → 3,52 σ.

**Einordnung:** Basketball reagiert auf einen Eignungspunkt je Spieler mit etwa 0,2 Kontroll-σ, Hockey mit etwa 0,3, TDM mit etwa 0,4 bis 0,6. Basketball ist damit die schwächste der vier Feldspiel- und Kampf-Disziplinen, aber weit weg von null.

### 2b. Der Spiegel der Sonde (so wie das Regler-Skript misst)

| | Basketball | Hockey | Football | Tennis | TDM |
|---|---|---|---|---|---|
| Anteil der Heim-Starter, die auch für Gast spielen | **0,43** | 0,80 | 0,73 | **0,40** | 1,00 |
| Kontrolle: Heimsiege nach Punkten | **37/40** (Saat 999 und 424242: 40/40) | – | – | – | – |
| Kontrolle: mittlere Punkte Heim : Gast | **50 : 28** | – | – | – | – |
| Eignungssumme der Starter (Paarung 0) Heim : Gast | **308 : 197** | 275 : 256 | 272 : 268 | – | – |

Die Ursache liegt im Rückfall ohne Aufstellung:
- Heim: `ersatz=[...SQUAD].sort(nach Disziplinwert).slice(0,n)` (`arena-engine/30-08-feldspiel-laufwege-bau.js:433-434`).
- Gast: `OPP.slice(0,n)`, die ersten n in Array-Reihenfolge (`30-08…:445`).
- Dieselbe Bauform steht auf der Bühne (`40-21-buehne-bau-startreihenfolge-fechten-format.js:129-136`) sowie in `51-01…:482-534` und `82-02…:369-372`.

Im echten Spiel tritt das nicht auf, weil `buildArenaAufstellungBeide` beide Seiten setzt. Es betrifft nur Sonden ohne `place`. Der „Heim gewinnt 40 von 40“ der Regler-Doku für Basketball und Tennis ist also kein Sitzvorteil des Motors, sondern eine **ungleiche Aufstellung**. Mit sortiertem Gast verschwindet er: Basketball 23/40, Tennis Heim-Rand +105 statt +1.412.

Folgen für das Regler-Skript (`scripts/miss-ausruestung-regler.mts:312-314`, Branch `claude/ausruestung-regler-messung-07-12`):
- `aufGast` nimmt die Namen der **Heim**-Starter. Trägt der Gast die Ausrüstung, landet sie in Basketball nur zu 43 % bei Spielern, die wirklich antreten (Tennis 40 %).
- Das Spiel ist von vornherein einseitig: Heim liegt im Mittel 22 Punkte vorn.
- Tennis (Sonde, Z = 4): Die Siegquote bleibt bei 51 %. Im echten Spiegel steigt sie auf 84 %. Die als „schwach“ markierte Tennis-Zeile der Regler-Doku ist dasselbe Artefakt.

### 2c. Warum die Ausrüstungs-Δ in Basketball im Rauschen verschwinden

Die gepaarte Saat hilft in Basketball kaum. Jeder geänderte Attributwert verschiebt die `rr()`-Folge des Live-Spiels, danach läuft ein anderes Spiel. Die Streuung der gepaarten Differenz des Wert-Rands beträgt:

| Disziplin | Basketball | Hockey | Football | TDM |
|---|---|---|---|---|
| Streuung (Kontroll-σ) | **1,4** | 1,3 | 0,9 | 0,57 |

Bei 80 Spielen ist der SE je Disziplin in Basketball etwa 0,16 σ, das sind ±6 pp bereinigte Siegquote. Erwartet bei Regler 0,4, typischer Kader:
- Legendär: Δ 0,70 × 0,2 σ = 0,14 σ, also etwa 55 % (Sitz-Mischung 72 % wirksam: etwa 54 %).
- Gemessen: 49,9 %. Das liegt rund 1 SE daneben, ist also im Rauschen.
- Standard bis Episch (Δ 0,08 bis 0,38) liegen erwartungsgemäß bei 50,5 bis 53 %.

## 3. Ursache

Es gibt keinen Fehler in der Wertung. Die gelegte Karte zählt in Basketball (CLAUDE.md-Pflicht erfüllt). Der Regler-Befund entsteht aus drei Mess-Effekten:
1. Ungleiche Aufstellung im Sonden-Rückfall: `30-08-feldspiel-laufwege-bau.js:433-445`, Bühne `40-21…:129-136`.
2. Die Gast-Zuschlagsnamen im Regler-Skript (`miss-ausruestung-regler.mts:314`).
3. Kleine Δ bei chaotischem Live-Motor.

Echt, aber gewollt: Basketball reagiert je Eignungspunkt nur etwa halb so stark wie Hockey. Das ist eine Eigenschaft der Mechanik, kein Durchlassfehler.

## 4. Vorschlag (minimal, ohne Wertungsänderung)

> **Umgesetzt 07.12. (Option A):** Das Regler-Skript sortiert die Gastkopie und nimmt `aufGast` aus den Gast-Teilnehmern. Alle 20 Disziplinen sind nachgemessen, siehe `docs/design/ausruestung-regler-messung-07-12.md`, Abschnitt „Nachmessung 07.12.“.
> - Die gepoolte Kurve stieg stärker als hier geschätzt: bei 0,4 um +0,6 / +0,6 / +1,6 / +2,8 pp (Standard bis Legendär).
> - Neue Empfehlung ist **0,35**.
> - Basketball reagiert korrigiert mit 0,60 Kontroll-σ je Eignungspunkt.

**A. Messung korrigieren (empfohlen, sofort).** Im Regler-Skript die Gastkopie nach Disziplinwert sortieren: `umbenannt([...heim].sort((a,b)=>(b.d?.[d]??0)-(a.d?.[d]??0)), " II")`, wie `--gast-sortiert` hier. Alternativ `aufGast` aus den Seite-1-Teilnehmern der Kontrolle bilden.
- Danach ist der Spiegel echt. Die „bereinigte“ Quote und die rohe Quote fallen in Basketball, Tennis, vermutlich auch Speed-Schach, Eiskunstlauf und Staffel zusammen.
- Den Lauf `kader1|alle|0.4` für die Feldspiel- und Bühnen-Disziplinen wiederholen.
- Erwartete Wirkung auf **Fingerabdruck, rho und Pp: keine**, denn nur das Messskript ändert sich. Die gepoolte Regler-Kurve steigt um geschätzt +0,3 bis +0,5 pp, weil Basketball und Tennis nicht mehr mit etwa 50 % in den Schnitt gehen. Die Empfehlung 0,4 bleibt voraussichtlich, Legendär im typischen Kader rückt Richtung Korridor-Oberkante (62 %).
- Für Basketball mit kleinen Δ: mehr Spiele (Faktor 4 für ±3 pp) oder die Steigung aus großen Z (Tabelle 2a) linear herunterrechnen.

**B. Engine-Rückfall symmetrisch machen (nicht empfohlen ohne eigene Abnahme).** `gegner` ohne Aufstellung ebenfalls nach Disziplinwert wählen (`30-08…:445`, `40-21…:136`, `51-01…:534`, `82-02…:372`).
- Wirkung im echten Spiel: keine, denn dort sind beide Seiten gesetzt.
- Dieser Pfad ist aber genau der, den Fingerabdruck, `miss-alle-disziplinen.mjs` und `messe-arena-einfluss.mjs` fahren. **Fingerabdruck bewegt sich** (Soll neu schreiben), rho und Pp aller betroffenen Disziplinen müssen neu abgenommen werden.
- rho je Spieler hängt nicht davon ab, wer beim Gegner aufläuft. Die Änderung sollte rho kaum bewegen, aber Boxscore-Summen und Pp-Zahlen verschieben.
- Nur als eigener Wertungs-PR mit Freigabe.

**C. Basketball empfindlicher machen: kein Anlass.** Die Formkarte wirkt deutlich (+4: 79 %, +8: 89 % ohne Sitzvorteil). Eine Anhebung wäre eine Balance-Frage für Chris, kein Fehler-Fix.

## Wiederholen

```
node scripts/miss-formkanal-wirkung.mjs --disziplinen=basketball,hockey,football --z=2,4,8,16 --gast-sortiert
node scripts/miss-formkanal-wirkung.mjs --disziplinen=basketball,hockey,football,tdm --z=2,4,8,16
node scripts/miss-formkanal-wirkung.mjs --disziplinen=tennis --z=1,2,4 [--gast-sortiert]
```

Laufzeit: Basketball etwa 135 s für 360 Spiele (Node, 4 Z-Werte), Hockey etwa 60 s, Football etwa 80 s, Tennis 4 s.
