# Wertung „Ein Maß“: Remis ist Remis, Zeitfahren nach Punkten (0b/0h, 28.11.)

## 0. Auftrag und Entscheidung

- **0b Fechten:** Arena „UNENTSCHIEDEN — 3 : 3 · BAHNEN“ (Lost Kingdom gegen Death Peaches, Saison 1, Spieltag 18), gebucht
  als Sieg für Lost Kingdom (S 2,0 / N 0,0). Bahn 5 (Treffer 3 : 3) ging verdeckt per „Priorität“ an LK, der Kopf zeigte bei
  0:55 „3:1“, obwohl die Bahnen 1 : 2 standen. Tennis: Ticker „3 Plätze“ für Death Peaches, angezeigt 2 : 1.
  **Chris:** „unentschieden ist unentschieden da gibt es dann keinen sieg nach punkten, gibt ja entweder nach punkten oder
  nach matchups“.
- **0h Zeitfahren:** „WICKED WIZARDS SIEGER — 1 : 0 NACH ZEITSUMME · MIT 50,4 S VORSPRUNG“ mit 5 Fahrern (29,8 Punkte) gegen
  Death Peaches mit 6 (39,5 Punkte). **Chris:** zeitgewertete Team-Disziplinen nach der Summe der Punkte, Zeiten nur Info,
  fehlender Fahrer = 0.

**Regel „neu“:** je Disziplin genau EIN Wertungsmaß, das die Arena zeigt und die Buchung liest. Gleichstand in diesem Maß =
Remis (1 : 1 Punkte, E1-Remis), kein verdeckter Tiebreak über ein zweites Maß.

## 1. Ursachen (Datei:Zeile vor dem Fix)

| Fund | Ursache |
|---|---|
| Fechten 3 : 3 gebucht als Sieg | `spieleBuehneDuell()` (`public/mockups/battle-mode.engine.js`, damals ~72726) buchte für Fechten die **kumulierten Treffer** (`[treffer(0),treffer(1)]`, F-F1 „Staffel“), die Arena zeigte und entschied die **Bahnen** (`buehneStand()`/`duellBretterGewonnen()`). LK–DP: Treffer 33 : 32, Bahnen 3 : 3. |
| Verdeckte Priorität | `bauBuehne()` Fechten-Zweig (~22850): bei Treffergleichstand `prioA=rr()<0.5` → `gefechtSieg` für eine Seite; Ticker „verloren (Priorität gegen ihn …)“. |
| Kopf „3:1“ bei Bahnen 1 : 2 | `buehneDuellStandText()` (~32637): Zwischenstand = Zahl der Bretter mit laufendem **Vorteil** > 0 (interne Punktdifferenz), nicht Treffer/Punkte. |
| Tennis Ticker 3 statt 2 Plätze | Ticker „Platz entschieden“ (~30154) feuerte je Spieler; das Doppel (zwei Spieler, EIN Rubber, `rubberIdx`) erschien zweimal. Platz-Entscheid zudem nach unsichtbarem `vorteil`, die Tabelle zeigte den Nullsummen-Punktestand (`punktGewinner`). |
| Zeitfahren 5 gegen 6 | `bahnTeamstand()` „zeit“-Zweig (~45410): `seiten` = 1 : 0 nach **kleinerer Zeitsumme** über alle Fahrer der Seite — eine Seite mit weniger Fahrern hat zwangsläufig die kleinere Summe. |
| Warum WW nur 5 Fahrer hatte | Kader von Wicked Wizards zu Saison 2: **10 Spieler** (6 aktiv, 3 auslaufend, 1 ohne Status) für 11 Einsatzplätze (D1 Basketball 5 + D2 Zeitfahren 6) → „Partial lineup is allowed (10/11)“, Zeitfahren 5/6 (Buchungslog Spieltag 1, Saison 2). Kein Wertungsfehler, sondern Kadergröße. |
| Gleiche Fehlerklasse | Gewichtheben: 3 : 3 Duelle wurden per Gesamt-kg gebucht (`arenaTeamPointsForFixtureMitTiebreak`), die Arena zeigte UNENTSCHIEDEN. Breaking (Tag-Team): Rest-HP-Zuschlag +0,5 bei der Notbremse, angezeigt nur die Verbliebenen. Spieltagswertung: die Marke S/U/N verglich den Seitenstand neu statt den gebuchten Ausgang zu lesen. |

Die Spieltagswertung kennt Remis (`teamPoints` 1, Ausgang `draw`, Marke „U“). Fechten hatte trotzdem 8 S / 8 N je Liga,
weil die Treffersumme fast nie gleich steht.

## 2. Fix

Alles im Motor hinter `einMassNeu()`, ein Schalter für alle Wege (Host, Chromium-Runner, Node-Motor):

- **Fechten:** `seiten` = Bahnen (1/½/0). Treffergleichstand auf einer Bahn → `gefechtRemis`, ½ : ½. Das Los wird weiter
  gezogen (rr()-Folge bit-identisch), entscheidet aber nichts. Ticker „Bahn 5 unentschieden (Treffergleichstand)“, Tabelle
  „=“, Mannschaftsleiste „½“, keine P-Lampe.
- **Tennis:** Platz-Ausgang = sichtbarer Punktestand (`tennisRubberPunkte()`, Doppel = beide Plätze zusammen),
  Gleichstand ½. Ticker eine Zeile je Rubber („A & B: Doppel (Platz 5/6) gewonnen (Punkte 11:9)“).
- **Zwischenstand im Kopf (Fechten/Tennis):** Summe der laufenden Einzelstände je begonnenem Rubber im selben Maß
  (`duellBrettPunkteLaufend()`, vorn 1, gleich ½, hinten 0); fertige Rubber mit ihrem Ergebnis. Am Ende = gebuchter Stand.
- **Zeitfahren:** `seiten` = Punktesumme je Seite (`bahnRangliste().punkte`, auf eine Nachkommastelle wie angezeigt),
  fehlender Fahrer = 0; Banner „… Punkte · mit X Punkten Vorsprung“, Zeitsummen bleiben als Info (`zusatz`), die
  Zeit-Anzeigezahl der Buchung entfällt. Live-Score und Prognose-Band zeigen den Punktestand.
- **Gewichtheben:** `gesamtKg` entfällt → 3 : 3 = Remis. **Breaking:** kein Rest-HP-Zuschlag.
- **Spieltagswertung:** Marke aus dem gebuchten Verhältnis (`wertungsMarke`), Zeitfahren-Zeilen nach Punkten als Punkte
  gezeigt (`istPunkteZeitfahren`).
- **E1:** Fechten-Anker auf Bahnen-Margen neu abgeleitet (`scripts/leite-wertung-ein-mass-anker-ab.mjs --schreibe`,
  Node-Motor, Kaderfamilie, Feld 2..6); die alten Treffer-Anker liegen unter `fechten.duellEinMassAlt` für „alt“ gebuchte
  Spieltage (Variante `einMassAlt`). Tennis (Rubber), Gewichtheben (Duelle) und Zeitfahren (`margeQuelle: leistung`)
  behalten ihre Anker.

`wert()`/`u.summe` bleiben unberührt: Rangtreue und Pp sind bit-identisch (Messung unten).

## 3. Stempel, Schalter, ab wann

`seasonState.wertungEinMass` (Wechselliste je Saison, `lib/resolve/wertung-ein-mass.ts`, Muster `breaking-format.ts`),
gelesen über `wertungEinMassFuer(gameState, matchdayId)`; reist als `formatByDisciplineId.einMass` im Kader-Umschlag
(Fechten, Tennis, Zeitfahren, Gewichtheben, Breaking, „alle“) und steht im Eingabe-Hash des Vorlaufs.

- Neues Spiel: „neu“ ab Saison 1.
- Laufender Spielstand: **ab dem nächsten noch nicht gewerteten Spieltag** (Fehlerbehebung; Vorgabe
  `OLY_WERTUNG_EIN_MASS_AB=spieltag`). Konfigurierbar: `OLY_WERTUNG_EIN_MASS_AB=saison` → erst ab der nächsten Saison.
- Rückweg `OLY_WERTUNG_EIN_MASS=alt` (Server, compose reicht `NEXT_PUBLIC_…` an den Browser; neu bauen). Gebuchte Spieltage
  behalten ihre Regel.
- Messhebel `window.__arena.wertungEinMass("alt"|"neu"|null)`.

## 4. Fingerabdruck

`spiele <d>` hasht nur Protokoll und Spielerwerte, **nicht** den gebuchten Seitenstand — genau dort saßen die Fehler. Neu
am Ende von GESAMT: `spieleBuehneDuell fechten|tennis|speed-schach`, `spieleBuehneHeben gewichtheben`,
`spieleBuehneGauntlet breaking`, `spieleBahn time-trial` je Saat 1/7/42 (18 Zeilen).

- GESAMT `fe1dc086d68d` (75) → **`bcabd8088b9d` (93 Einträge)**; die ersten 75 Zeilen sind byte-gleich.
- Mit den 18 neuen Zeilen auf dem alten Motor: `ac7d0eb8e26c` (93). Es bewegen sich fechten (3), tennis (3),
  gewichtheben (3, `gesamtKg` fällt weg) und time-trial (3); speed-schach und breaking bleiben.
- Rückweg geschützt: **`EIN-MASS-ALT 452d4b4e64e0`** (18 Zeilen `…/alt <saat>`, je bit-gleich zur Zeile des alten Motors),
  außerhalb von GESAMT. Die übrigen Schutzsummen sind unverändert.

## 5. Messung

`node scripts/miss-alle-disziplinen.mjs --node 24 fechten tennis time-trial gewichtheben breaking`, vorher (Motor von
`main`) und nachher identisch: Zeitfahren 0,934 / Breaking 0,903 / Gewichtheben 0,892 / Tennis 0,885 / Fechten 0,876 (rho je
Spiel, Median; Saison 0,972 / 0,944 / 0,944 / 0,958 / 0,979). Pp unverändert per Konstruktion (`einflussVon` liest `wert()`).

Remisquote Fechten nach Bahnen (Motor, Kaderfamilie, 2000 Spiele): 21,6 % gesamt; Feld 2 38 %, 3 18 %, 4 23 %, 5 10 %,
6 19 %. Vorher (Treffersumme) fast null.

Tennis nach Punkten (Motor, Kaderfamilie, 300 Spiele je Feldgröße): Mannschafts-Remis Feld 2 15 %, 3 18 %, 4 16 %, 5 9 %,
6 10 % (halbe Plätze 10–19 %). Vorher 0–1 % (und das waren Plätze mit Vorteil exakt 0, die für BEIDE als verloren zählten).

## 6. Abbild (nur gelesen)

`node scripts/pruefe-wertung-ein-mass-am-abbild.mjs <abbild.sqlite>` — Ergebnis für den aktiven Spielstand im Bericht des
Auftrags. Gewichtheben/Breaking exakt nachrechenbar (keine Abweichung), Zeitfahren über die Fahrer-Reihenfolge mit Grenzen
für den Zeitanteil, Fechten/Tennis nicht nachrechenbar (Einzelergebnisse je Bahn/Platz sind nicht gespeichert).

## 7. Offene Punkte

- **Fechten: Bahnen statt Treffer-Staffel.** E3 (14.10.) hatte die kumulierte Treffer-Staffel bestellt; die Arena zeigte
  aber immer Bahnen. Gewählt ist hier das gezeigte Maß (Bahnen, ½ bei Treffergleichstand), wie im Auftrag vorgegeben. Will
  Chris die Staffel nach Treffern, wird die Anzeige umgestellt statt der Buchung — eine Zeile im Motor.
- **Tennis kennt wieder Remis.** Bei 10 Ballwechseln je Platz steht ein Platz in 10–19 % der Fälle 5 : 5 → ½ : ½, die
  Mannschaft in 9–18 % Remis. Chris hatte am 21.11. „Tennis 2:2 bei 5 Einzeln“ als Fehler gemeldet (damals strukturell,
  gerade Rubber-Zahl). Will er Tennis ohne Remis, ist der saubere Weg ein sichtbar gespielter Tiebreak-Ballwechsel bei 5 : 5
  (Mechanikänderung mit Messrunde), nicht ein verdeckter Entscheid über den Vorsprung.
- **Gewichtheben ohne kg-Tiebreak** kehrt Chris' ältere Vorgabe „möglichst wenige Unentschieden“ (Plan 3.5) um; folgt der
  jüngeren allgemeinen Regel. Folge (Motor, Kaderfamilie, 200 Spiele je Feld): Remis bei Feld 2 58 %, Feld 4 45 %, Feld 6
  13,5 % (gerade Duellzahl). Das ist die größte Nebenwirkung des Pakets. Alternativen, falls Chris das nicht will: den
  kg-Entscheid SICHTBAR machen („3 : 3 · Sieg nach Gesamt-kg“ in Banner, Kopf und Spieltagswertung) und Gewichtheben aus der
  Regel nehmen (eine Zeile in `spieleBuehneHeben()`), oder eine ungerade Duellzahl.
- **Unterzahl im Duell:** eine Bahn ohne Gegner wird nicht gewertet (weder Sieg noch Niederlage); nach „fehlender Läufer = 0“
  wäre ein kampfloser Sieg der vollzähligen Seite denkbar — nicht geändert.
- **Staffel** bleibt Zieleinlauf: eine unterbesetzte Staffel läuft mehr Beine (gleiche Strecke), der Zeitvergleich ist dort
  fair.
