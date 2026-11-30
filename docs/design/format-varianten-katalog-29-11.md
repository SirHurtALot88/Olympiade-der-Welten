# Format-Varianten: Katalog aller 20 Disziplinen und Saisonplan (29.11.)

> **Stand 29.11. abends — Abschnitt 2 ist ERSETZT.** Chris hat entschieden: das Format wird **je Spiel** gezogen (zu Saisonbeginn,
> deterministisch aus Saison-Id + Spieltag + Disziplin), nicht je Saison für die ganze Liga; alle Formate einer Disziplin gleich
> wahrscheinlich; keine Höchstzahl je Saison, keine Mindestsaison. Gebaut ist das in `docs/design/format-varianten-bau-29-11.md`
> (Stempel `seasonState.formatVarianten`). Die Regeln „je Saison“, „höchstens fünf“, „Saison 1 bleibt Standard“ und „nie drei
> Saisons in Folge“ unten gelten nicht mehr. Katalog, Kanäle, Risiken und Kurzmechaniken bleiben gültig. Mockup, Modell-Skript und
> Bilder liegen auf dem Branch `claude/format-varianten-katalog-29-11`.

**Status: Konzept und Übersichts-Mockup. Kein App-Code, kein Motor-Code, nichts bestellt, der Wertungs-Fingerabdruck bewegt sich nicht.**
Mockup: `public/mockups/format-varianten-29-11.html` · Zufallsmodell: `scripts/miss-basketball-dreier-modell.mjs` ·
Bilder: `docs/design/format-varianten-29-11/`.

## 0. Auftrag und Empfehlung

Chris, 29.11., wörtlich: „Ich meinte Varianten, die Fable doch auch schon vorgeschlagen und herausgearbeitet hatte — für
Basketball z. B. ein 3-Point-Shootout als 1v1 etc. … das wäre dann der nächste Schritt zwischen Solo und Team antreten.“

Gemeint ist eine zweite Achse neben dem Wertungsmodus: je Disziplin ein zweites, spielerisch anderes **Format**, das in
manchen Saisons statt des Standardformats läuft. Dieses Papier sammelt die Vorarbeit (Brainstorm und Machbarkeit vom 08.11.,
Knockout-Sonde, Sandsack, Gewichtheben-Remake vom 17.11., Hockey-Shootout vom 29.11.) an einer Stelle, gleicht sie mit dem
heutigen Motor ab und schlägt Auswahlregel und Reihenfolge vor.

**Empfehlung in fünf Sätzen.** Das Format wird wie der Wertungsmodus **je Saison für die ganze Liga** gestempelt, und zwar
zuerst das Format und danach der Modus, weil ein Format seine zulässigen Modi mitbringt. Je Saison spielen **höchstens fünf**
Disziplinen ihre Variante, und höchstens die Hälfte der freigegebenen. Welle 1 nimmt, was fast fertig ist: Spurt (Hatz und
HYROX laufen schon, nur per Hash je Spiel), Hockey-Shootout (freigegeben), Basketball Dreier-Shootout 1 gegen 1 (gleiches
Baumuster wie der Hockey-Shootout), Gewichtheben „Die Schicht“ (Sandsack, im Motor hinter einem Schalter) und, falls Chris
abgelöste Formate zurückhaben will, Breaking-Gauntlet. Der Dreier-Shootout trägt im Zufallsmodell die Abnahme (rho je Spiel
0,87–0,92), **aber nur, wenn der Spielerwert überwiegend die Wurfgüte bucht** — mit reinen Punkten bleibt er bei 0,78.
Drei ältere Vorschläge sind überholt oder schwach und stehen unten ehrlich so drin: Football „Hai-Gasse“ (rechnete mit dem
inzwischen zurückgenommenen Override), Eiskunstlauf (keine Empfehlung) und die Vierergruppen (Welle 3).

## 1. Begriffsrahmen: drei Achsen

| Achse | Werte | Wer legt fest | Stand |
|---|---|---|---|
| **Wertungsmodus** | Team-Score · Solo-Duelle (Vierergruppen: keiner von beiden) | Stempel `seasonState.wertungsModi`, je Saison 8 Solo / 8 Team | live seit 28.11. |
| **Format** | Standard · Variante (je Disziplin null bis zwei Varianten) | **neu:** Stempel je Saison, Abschnitt 2 | dieses Papier |
| **Feldgröße** | 2 bis 6 Plätze je Team | Spielplan je Spieltag | live |

**Format ist nicht Regel.** Der Motor kennt heute viele Stempel, die wie Formate heißen, aber etwas anderes sind:

- **Regel** = neue Fassung desselben Spiels, die die alte ablöst; die alte bleibt nur als Rückweg (Basketball „defense“,
  Hockey-Torwart, Zeitfahren-Strecke, Takeshi-Kurs, Bühne mit drei Blöcken, Kampf-Zielwahl). Eine Regel wechselt nicht hin und her.
- **Format** = ein zweites Spiel mit anderer Siegbedingung oder Teilnehmerstruktur, das **neben** dem Standard bestehen bleibt
  und saisonweise drankommt. Jedes Format hat seine eigene Abnahme (rho je Spiel ≥ 0,75, Ziel über 0,80; Pp ≤ 25 auf zwei
  Saatstämmen), eigene C2-/E1-Anker und eigene Fingerabdruck-Zeilen außerhalb von GESAMT.

**Was es davon heute schon gibt** (Abgleich mit `CLAUDE.md`, Abschnitt Wertungs-Fingerabdruck, und dem Motor):

| Disziplin | Was im Motor liegt | Einordnung |
|---|---|---|
| Spurt | drei Formate: Hürdenlauf, Hatz, HYROX. `spurtFormatWaehlen()` zieht bei echtem Kader **je Spiel per Hash** eines davon (je ein Drittel). Gemessen einzeln 0,894 / 0,823 / 0,895, in der Mischung 0,870, Pp 17,7 / 22,0. | **Die einzige echte Format-Achse, die schon läuft** — aber nicht planbar: kein Stempel, keine Anzeige im Spielplan. |
| Breaking | Tag-Team (Standard seit 22.11.) und Gauntlet (`BREAKING-GAUNTLET`, rho 0,856, eigene Anker und PP-Referenz) | abgelöstes Format als Rückweg; als Variante sofort nutzbar |
| Battlefield | „Fünf Punkte frei“ (Standard), dazu „Fünf Punkte“ vom 22.11. und „Gefecht je Ort“ (`BATTLEFIELD-ORTE3`) | abgelöste Formate als Rückweg |
| Climbing | Canyon (Standard), alte Wand (`CLIMBING-STANDARD`) | abgelöstes Format als Rückweg |
| Gewichtheben | Hantel-Duell (Standard), Sandsack hinter `BUEHNE_FLAGS.gewichthebenSandsack` (die App setzt den Schalter nie) | zweites Format gebaut, aber ohne Wahl und ohne fertige Anzeige |

Eine wählbare Variante mit Stempel, Anzeige und Buchung gibt es also **noch nirgends**; am nächsten dran ist Spurt.

**Vier Regeln für jede Variante** (aus der Vorarbeit, unverändert gültig):

1. Sie liest **nur Attribute, die die Matrix der Disziplin gewichtet** — die Matrix bleibt gesperrt, die Eignungszahl im
   Kaderbildschirm bleibt die Matrix-Zahl, egal welches Format läuft.
2. **Kein Nicht-Teilnehmer:** jeder Spieler wird in jedem Spiel an aussagekräftiger Last gemessen (Lehre aus dem Sandsack).
3. **Eigener Spielerwert aus eigenen Handlungen**, nicht nur Rang oder Teamergebnis (Muster Referenz-Inversion).
4. **Nur die Basis-Animationen** walk / angriff / treffer / tod. Keine neue Figur, keine neue Animation; Requisiten erst,
   wenn wieder PixelLab-Guthaben da ist (derzeit abgelaufen).

## 2. Wie das Format je Saison gewählt wird (Vorschlag)

### 2.1 Stempel

Ein Stempel für alle Disziplinen, nach dem Muster `lib/resolve/wertungs-modus.ts`:

    seasonState.formatVarianten = { seasonId, quelle: "saison" | "standard", formate: { <disziplin>: "<formatId>" } }

- Abfrage nur über `formatVarianteFuer(gameState, disziplinId)`, nie über eine Prozess-Variable.
- Gesetzt beim Anlegen eines Spiels und beim Saisonwechsel. Ein laufender Spielstand spielt die Saison im Standard zu Ende;
  gebuchte Spieltage behalten ihr Format (gezeigt = gebucht in der Wiedergabe).
- **Saison 1 eines neuen Spiels bleibt ganz im Standard** (erst die Liga kennenlernen), Varianten frühestens ab Saison 2.
- Reiseweg wie heute: Kader-Umschlag `formatByDisciplineId`, Eingabe-Hash des Vorlaufs, Anker-Variante je Format. Das Feld
  wird nur gesetzt, wenn eine Disziplin vom Standard abweicht — bestehende Umschläge und Hashes bleiben byte-gleich.
- Rückweg `OLY_FORMAT_VARIANTEN=aus` (neue Saisons wieder nur Standard), Notbremse `=aus-sofort`, nur Server.
- Der Hockey-Shootout-Entwurf sieht einen eigenen Stempel `seasonState.hockeyModus` vor. Empfehlung: gleich den gemeinsamen
  Stempel bauen, sonst entstehen zwanzig einzelne.

### 2.2 Auswahlregel

1. **Freigegeben** ist eine Variante erst, wenn sie im Motor die Abnahme bestanden hat und ihre Anzeige die Sichtprüfung.
2. **Wie viele:** `N = min(5, aufgerundet(freigegebene Disziplinen / 2))`. Mit Welle 1 (fünf Disziplinen) sind das drei je
   Saison, ab elf freigegebenen fünf. So bleibt das Standardformat der Normalfall und jede Variante etwas Besonderes.
3. **Welche:** die freigegebenen Disziplinen nach FNV-1a(Saison-Id | „format“ | Disziplin) reihen, die ersten N spielen ihre
   Variante — deterministisch, wie bei den Wertungsmodi. Hat eine Disziplin zwei Varianten (Spurt, Gewichtheben, Basketball,
   Hockey), wählt ein zweiter Hash.
4. **Nie drei Saisons in Folge** dieselbe Disziplin in der Variante: wer zweimal dran war, rückt ans Ende der Reihe.
5. **Für die ganze Liga und beide Spieltage der Disziplin.** Jede Disziplin kommt je Saison zweimal dran; beide Male im
   selben Format. Das passt zum Grundsatz „ligaweite Ereignisse treffen alle Teams gleich“ und macht Kader und Training planbar.

### 2.3 Zusammenspiel mit Team-Score / Solo-Duelle

**Erst das Format, dann der Modus.** Jedes Format trägt seine zulässigen Modi mit sich; `waehleWertungsModi` liest danach die
Zulässigkeit des gestempelten Formats statt der festen Tabelle und verteilt wie gehabt auf 8 Solo / 8 Team.

| Disziplin | Standard zulässig | Variante | Variante zulässig | Was sich ändert |
|---|---|---|---|---|
| Hockey | nur Team | Shootout | Team und Solo | elfte Disziplin mit beiden Modi |
| Basketball | nur Team | Dreier-Shootout 1 gegen 1 | Team und Solo | echte Slot-Duelle |
| TDM | nur Team | Die Brücke | Team und Solo | erstes Solo im Kampf |
| Speed-Schach | nur Solo | Blitz-Gauntlet | nur Team | erstes Team-Maß im Schach |
| alle übrigen | wie heute | — | wie Standard | nichts |

Formate mit **Rangfolge aus einem Spiel** (Knockout, Grube, Hatz, Rundlauf, Mêlée, Ekelroulette) bedienen beide Modi wie die
Bahnen heute: Team-Score = Rangpunkte, Solo-Duelle = Platz gegen Platz.

### 2.4 Vierergruppen

Mini DM, Battlefield, Staffel und Takeshi laufen als Gruppe mit Platz 1 bis 4 und kennen weder Team-Score noch Solo-Duelle.
Eine Variante dort muss ebenfalls Platz 1 bis 4 für vier Teams liefern und zur Gruppen-Buchung passen. Das ist der teuerste
Fall; alle vier stehen in Welle 3. Battlefield ist gerade erst (28.11.) neu gebaut und bleibt vorerst unangetastet.

### 2.5 Anzeige, Mehrspieler, KI

- **Eine Marke überall:** „Hockey · Shootout · Solo-Duelle“ in Spielplan, Einsatzliste, Arena-Kopf und Endstand (Muster
  `WM_TEXT`, eine TS-Quelle, Wächter-Test). Der Spielplan zeigt die Varianten der Saison ab dem Saisonstart.
- **Mehrspieler:** der Stempel ist ligaweit, es gibt keinen Zustand je Manager. Die Einsatzliste jedes Menschen zeigt das Format
  des Spieltags; delegierte Bereiche füllt die KI mit denselben Funktionen wie für KI-Teams.
- **KI:** stellt nach derselben Eignung auf. Wo ein Format eine Rollenwahl kennt (Torwart im Shootout), nutzt die KI die
  Regel des Formats.

## 3. Katalog aller 20 Disziplinen

Lesart: **rho Standard** aus `data/generated/disziplin-abnahme.json` (Median über die Kaderfamilie). **Kanäle** nennt nur
Attribute mit Matrixgewicht (in Klammern das Gewicht). **Stand:** live · im Motor · Prototyp · Konzept/Modell · Idee.
**Aufwand** S / M / L. Modi: T = Team-Score, S = Solo-Duelle, 4 = Vierergruppe. Alle Varianten kommen mit walk / angriff /
treffer / tod aus.

### 3.1 Übersicht

| # | Disziplin | Standardformat (Modi, rho) | Variante | Struktur | Modi | rho-Erwartung | Stand | Aufw. | Welle |
|---:|---|---|---|---|---|---|---|---|---:|
| 1 | TDM | Gefecht bis ein Team aus ist (T, 0,910) | Die Brücke | 1 gegen 1 auf dem Steg, Slot gegen Slot | T, S | offen | Idee | L | 3 |
| 2 | Mini DM | Vierer-FFA mit Rollenrunden (4, 0,800) | Der Spießrutenlauf | jeder läuft durch die Gasse der anderen | 4 | offen | Idee | L | 3 |
| 3 | Battlefield | Fünf Punkte frei (4, 0,882) | Die Belagerung · (Gefecht je Ort liegt als Rückweg im Motor) | ein Team hält, drei stürmen | 4 | offen | Idee | L | 3 |
| 4 | Gewichtheben | Hantel-Duell (T, S, 0,887) | **Die Schicht** (Sandsack) · Die Grube (Tauziehen) | 6 gegen 6 an drei Stationen · fünf Schweizer Runden 1 gegen 1 | T, S | 0,882 / Pp 15,0·17,0 · 0,895 / Pp 13,8·14,0 | im Motor · Prototyp | M · M | 1 · 2 |
| 5 | Climbing | Canyon (T, S, 0,815) | Die steigende Flut | alle an einer Wand, Wasser steigt | T, S | offen, wenig Luft | Idee | M | 3 |
| 6 | Staffel | ganze Runde (4, 0,958) | Die Verfolgung | Start gegenüber, wer einholt, gewinnt | 4 | offen | Idee | M | 3 |
| 7 | Zeitfahren | Einzelstart gegen die Uhr (T, S, 0,932) | Parallel-Slalom | 1 gegen 1 auf gespiegelten Spuren | T, S | wie Standard | Idee | S | 2 |
| 8 | Spurt | Hürdenlauf (T, S, 0,890) | **Die Hatz** · **HYROX** | Wellen-Ausscheidung · Stationen | T, S | 0,823 · 0,895 | live (Hash je Spiel) | S | 1 |
| 9 | Tennis | Duell je Platz (T, S, 0,861) | Rundlauf | alle zwölf um einen Platz, Leben | T, S | offen | Idee | M | 2 |
| 10 | Hockey | Eishockey-Spiel (T, 0,681) | **Shootout** · Der Durchbruch | je Schütze 20 s gegen den Torwart · ein Träger gegen sechs | T, S · T | 0,83 (Modell) · offen | Konzept, freigegeben · Idee | M · L | 1 · 3 |
| 11 | Showcase | Auftritt, drei Runden (T, S, 0,881) | Das Niederbrüllen | 1 gegen 1 gleichzeitig auf der Bühne | T, S | offen | Idee | M | 2 |
| 12 | Speed-Schach | drei Partien je Brett (S, 0,949) | Blitz-Gauntlet | Sieger bleibt mit Restzeit | T | offen | Idee | S | 2 |
| 13 | Takeshi | Hindernisbahn, langer Kurs (4, 0,869) | Sturm auf die Burg | Verteidiger und Stürmer, Seitenwechsel | 4 | offen | Idee | L | 3 |
| 14 | Breaking | Tag-Team 1 gegen 1 (T, 0,915) | **Gauntlet** · Die zwölf Pfähle | Kette, Sieger bleibt · alle gleichzeitig, reihum ein Henker | T | 0,856 · offen | im Motor (Rückweg) · Idee | S · L | 1 · 3 |
| 15 | Wettessen | drei Gänge (T, S, 0,950) | Das Ekelroulette | Gang für Gang: essen oder passen | T, S | offen | Idee | M | 2 |
| 16 | Basketball | Basketball-Spiel (T, 0,853) | **Dreier-Shootout 1 gegen 1** · Knockout | Slot gegen Slot, 30 s · alle zwölf, ein Korb, vier Leben | T, S | 0,87–0,92 (Modell) · 0,81–0,86 / Pp 17–21 | Modell · Prototyp | M · M | 1 · 2 |
| 17 | Football | Football-Spiel (T, 0,818) | Die Hai-Gasse | Läufer und Blocker gegen zwei Tackler | T | offen, **Konzept veraltet** | Idee | L | 3 |
| 18 | Eiskunstlauf | Kür (T, S, 0,926) | (Vorlegen – Nachmachen) | 1 gegen 1, Element für Element | T, S | offen | keine Empfehlung | M | – |
| 19 | Fechten | Duell je Bahn (T, S, 0,870) | Die Mêlée | alle zwölf im Ring, Leben | T, S | offen | Idee | M | 2 |
| 20 | I-Spy | Schatzsuche (T, S, 0,831) | Das Verhör | einer sitzt, die anderen fragen | T, S | offen | Idee | L | 3 |

Zählung: 26 Varianten in 20 Disziplinen; 5 live oder im Motor, 4 als Prototyp, Konzept oder Modell, 17 Ideen.
Zu Hockey: die Abnahme-Datei führt 0,681 (Stand 18.11.); die Messung zum Wertungsmodus vom 28.11. nennt 0,782. So oder so ist
Hockey die schwächste Disziplin im Standard — der Shootout hilft dort am meisten.

### 3.2 Je Disziplin: Kanäle, Hebel, Risiko

**1 · TDM — Die Brücke.** Ein Steg über der Grube, je Paarung ein Zweikampf, wer fällt, verliert. Kanäle: Power (28) Schub
und Schlag, Health (20) Stand an der Kante, Stamina (14) Halten, Spirit (12) Aufbäumen, Charisma (10) Einschüchtern.
Der Brainstorm sah die Brücke als Schildwall 6 gegen 6; als 1 gegen 1 bringt sie dem Kampf die fehlenden Solo-Duelle.
Risiko: die Kampf-Zielwahl ist erst seit 28.11. scharf, und ein 1 gegen 1 misst jeden nur an einem Gegner — der Spielerwert
braucht eine Referenz. Animation: walk, angriff, treffer, tod (Sturz).

**2 · Mini DM — Der Spießrutenlauf.** Jeder läuft einmal durch die Gasse der Gegner. Kanäle: Torment (24) Schlag, Health (20)
Einstecken, Power (16), Stamina (16) Strecke, Will (14) Weiterlaufen. Risiko: sehr nah am Breaking-Bild, und die
Gruppen-Buchung für vier Teams muss mit. Zuletzt.

**3 · Battlefield — Die Belagerung.** Ein Team hält ein Fort, drei stürmen, danach Tausch. Kanäle: Charisma (20) Kommando,
Intelligence (16) Angriffsweg, Spirit (16) Wall, Torment (12) Sturm. „Gefecht je Ort“ liegt fertig im Motor, wirkt neben den
Fünf Punkten aber älter (Regel „kein Gefälle“) — Empfehlung: nicht als Variante zurückholen.

**4 · Gewichtheben — Die Schicht und Die Grube.** Beide lesen dieselben fünf Teilwerte wie die Hantel (LAST, TECHNIK, NERVEN,
ANSAGE, ERHOLUNG): Power (28), Charisma (23), Health (16), Determination (12), Will (7). Stamina wiegt nur 2 — keines der
beiden darf ein Zermürbungsformat werden.
*Die Schicht:* im Motor gebaut und gemessen (rho 0,882, Pp 15,0 / 17,0, n = 24, Stand 05.10.), es fehlen Bühnenbild, HUD,
Boxscore und die Formatwahl; die Messung ist älter als Formkarten und die neue Kaderfamilie und muss aufgefrischt werden.
*Die Grube:* spielbarer Prototyp neben dem Motor; nur die Fassung mit Schweizer Runden trägt (rho 0,895, Pp 13,8 / 14,0),
der gemeinsame Ring fällt durch (0,54). Das Remake-Konzept vom 17.11. sieht für beide eigene Arenen vor.

**5 · Climbing — Die steigende Flut.** Alle an der Canyon-Wand, von unten steigt das Wasser. Kanäle: Stamina (26) Pump,
Determination (16), Speed (12), Dexterity (12), Health (10). Hebel: Stamina wäre endlich das, was die Matrix verlangt.
Risiko: Climbing steht bei rho 0,815 und Pp 23,8 — erst eine Rezept-Runde, dann ein zweites Format.

**6 · Staffel — Die Verfolgung.** Kanäle wie heute (Speed 24, Stamina 16, Spirit 16, Awareness 12). Dieselben Läufer,
dieselbe Übergabe: nah an einer bloßen Verkleidung. Schwächster Kandidat der Vierergruppen.

**7 · Zeitfahren — Parallel-Slalom.** Zwei Fahrer gleichzeitig auf gespiegelten Spuren, Slot gegen Slot. Kanäle unverändert
(Dexterity 25, Speed 22, Intelligence 18, Stamina 15, Awareness 12), die Mechanik je Meter bleibt, also ist rho wie im
Standard zu erwarten. Neu ist nur das direkte Duell im Bild und damit echte statt abgeleiteter Solo-Duelle. Der Brainstorm
sah hier kein Potenzial; das ist die kleinste ehrliche Variante, billig, aber auch wenig neu.

**8 · Spurt — Die Hatz, HYROX.** Gebaut, gemessen, im Spiel. Offen ist nur die Wahl: heute Hash je Spiel, künftig der
Saison-Stempel. Kanäle Hatz: Speed (18) Antritt je Welle, Determination (15), Will (14) und Torment (14) im Rempler,
Dexterity (12) Hürden. Risiko: die Mischung liegt bei Pp 17,7 / 22,0 — im Rahmen, aber die engste Stelle.

**9 · Tennis — Rundlauf.** Alle laufen um den Platz, wer verfehlt, verliert ein Leben. Kanäle: Intelligence (22), Awareness
(20), Spirit (18), Dexterity (12), Stamina (12). Lehre aus dem Knockout übernehmen: mehrere Leben und Neuauslosung der
Reihe, sonst hat der Erste zu wenig Daten.

**10 · Hockey — Shootout, Durchbruch.** Shootout: siehe `docs/design/hockey-shootout-konzept-29-11.md` (Branch
`claude/hockey-shootout-konzept-29-11`), Chris hat „bau das“ gesagt. Kanäle: Power (18) Härte, Health (18) Genauigkeit und
Puste, Speed (12), Spirit (12), Stamina (10), Torment (10); Intelligence und Charisma wiegen 0. Hebel: Hockey ist im
Standard die schwächste Disziplin; der Shootout gibt jedem Spieler ein eigenes Fenster. Der Durchbruch bleibt eine Idee für
später (Echtzeit-Mehrkörper auf dem Eis, dieselbe Baustelle wie das Feldspiel).

**11 · Showcase — Das Niederbrüllen.** Zwei gleichzeitig auf der Bühne. Kanäle: Charisma (27), Spirit (16), Determination (14),
Power (11) Lautstärke, Intelligence (10). Risiko: das Ergebnis hängt am Gegenüber, der eigene Wert braucht eine Referenz.

**12 · Speed-Schach — Blitz-Gauntlet.** Sieger bleibt am Brett, die Uhr läuft weiter. Kanäle: Intelligence (28), Awareness
(21), Determination (14), Will (14), Speed (10). Risiko: in einer Kette spielen die Hinteren oft gar nicht — dann fehlt ihr
Wert (Regel 2). Lösbar über mehrere Bretter oder eine feste Mindestzahl Partien je Spieler.

**13 · Takeshi — Sturm auf die Burg.** Kanäle: Will (22), Determination (18), Charisma (14) für die Wachen, Intelligence (11).
Pp 24,1 steht an der Schranke; vier Teams mit zwei Rollen sind schwer fair zu takten.

**14 · Breaking — Gauntlet, Die zwölf Pfähle.** Gauntlet liegt mit eigenen Ankern und eigener PP-Referenz im Motor (rho 0,856,
bei 2 je Seite 0,70 — dieselbe Schwäche wie das Tag-Team dort mit 0,68). Als Variante kostet es fast nichts. Die Pfähle
(Will 28, Torment 22, Health 18) sind ein eigener Bau.

**15 · Wettessen — Das Ekelroulette.** Überleben statt Menge. Kanäle: Will (26), Health (22), Stamina (22), Determination (16),
Intelligence (8) für „wann passen“. Die Wahl muss aus der Eignung kommen, nicht aus dem Würfel.

**16 · Basketball — Dreier-Shootout 1 gegen 1, Knockout.** Der Dreier-Shootout ist Chris’ eigenes Beispiel und steht in
Abschnitt 4. Knockout ist als Prototyp gemessen (vier Leben, Neuauslosung je Umlauf: rho 0,81–0,86, Pp 17–21, ein Strom
29,4; Median etwa sechs Minuten).

**17 · Football — Die Hai-Gasse. Konzept veraltet.** Der Entwurf vom 08.11. rechnete mit dem Football-Override (Power 22,
Health 18, Speed 14). Der Override ist seit 14.11. zurückgenommen; die Matrix führt Spirit (25), Torment (16), Health (14),
Awareness (11), Will (10), Power nur noch 6. Ein reiner Kraft-Drill würde also bei Pp durchfallen. Die Gasse müsste über
Zusammenspiel (Spirit), Tackle-Härte (Torment) und Einstecken (Health) neu gerechnet werden. Football besteht inzwischen im
Standard (0,818, Pp 17,6 / 15,9) — der Grund, es über ein zweites Format zu retten, ist weg.

**18 · Eiskunstlauf — keine Empfehlung.** Die Matrix kennt weder Power noch Health, Stamina oder Torment; alles Brutale
belohnt Null-Attribute. Die einzige saubere Idee („Vorlegen – Nachmachen“: Charisma 28, Dexterity 18, Spirit 16, Awareness 14)
steht der Vollständigkeit halber im Mockup. Chris vermutet selbst kein Potenzial.

**19 · Fechten — Die Mêlée.** Alle zwölf im Ring. Kanäle: Torment (25), Dexterity (20), Speed (16), Awareness (15), Power (10).
Fechten ist schon einmal als Echtzeit-Feldspiel gescheitert (rho 0,15); nur als vorab gewürfelte Bühne.

**20 · I-Spy — Das Verhör.** Kanäle: Intelligence (18), Torment (17), Spirit (13), Will (12), Charisma (9). Pp 23,7 an der
Schranke; zuletzt.

## 4. Kurzmechanik: Basketball „Dreier-Shootout 1 gegen 1“

Vorbild ist der Dreier-Wettbewerb des NBA-All-Star-Wochenendes: fünf Ballständer rund um die Dreierlinie, der letzte Ball
jedes Ständers zählt doppelt, dazu zwei weite Würfe für drei Punkte, alles gegen die Uhr. Die Zahlen unten sind auf unsere
Spiellänge gekürzt.

### 4.1 Ablauf

- **Wer gegen wen:** Slot gegen Slot, wie im Hantel-Duell. Beide Schützen werfen **gleichzeitig** an zwei Körben
  (gespiegelte Halbfelder) — man sieht das Duell und den Rückstand.
- **Fünf Ständer** auf dem Dreierbogen (Ecke, Flügel, Mitte, Flügel, Ecke), je **vier Bälle**: drei normale (1 Punkt) und der
  **Moneyball** (2 Punkte). Auf dem Weg zwischen Ständer 2 und 3 sowie 4 und 5 liegt je ein **tiefer Ball** (3 Punkte).
  Höchstwert 31.
- **Zeit: 30 Sekunden.** Im sauberen Takt schafft ein mittlerer Schütze nicht alles (20 von 22 Bällen im Modell).
- **Zwei Wege (Primär- und Nebenweg):** *sauber werfen* (Füße setzen, volle Trefferchance, kostet Zeit) oder *Schnellfeuer*
  (kurze Auslösezeit, schlechtere Chance). Die Figur wählt je Ständer, was mehr Punkte verspricht. Ein schneller Spieler
  bleibt lange sauber, ein langsamer mit gutem Wurf rettet sich über Schnellfeuer.
- **Heißlaufen:** nach zwei Treffern in Folge steigt die Chance leicht, stärker bei hohen Nerven — sichtbar als Flamme am Ball.
- **Durchgänge je Feldgröße:** 2 je Seite → 3 Durchgänge, 3 und 4 je Seite → 2, 5 und 6 je Seite → 1. Bei 36 Sekunden je
  Duell (30 s plus Wechsel) dauert das Spiel 3:00 bis 4:48 Minuten.

### 4.2 Wertung

- **Ein Maß: Punkte.** Solo-Duelle: gewonnene Paarungen (1 / ½ / 0). Team-Score: Punktesumme. Gleichstand ist Remis, kein
  Stechen — dieselbe Regel wie überall seit dem 28.11.
- **Der Spielerwert ist nicht der Stand:** ¼ Punkte + ¾ **Wurfgüte** (die Trefferchance jedes einzelnen Wurfs, sichtbar als
  „glatt durch / Ring / daneben“ am Ball). Das ist dieselbe Buchung wie im Hockey-Shootout; der Endstand sagt es in einem Satz.

### 4.3 Kanäle (Budget-Rezept, Matrix nur gelesen)

Jede Zeile verteilt genau das Matrixgewicht des Attributs auf vier Kanäle; Health, Will und Determination wiegen 0 und kommen
nicht vor.

| Kanal (Gewicht) | Was er im Spiel tut | Attribute |
|---|---|---|
| **Wurf** (38) | Trefferchance jedes Balls | Intelligence 12, Awareness 10, Spirit 10, Dexterity 6 |
| **Nerven** (22) | Moneyball, Heißlaufen | Charisma 11, Spirit 8, Torment 3 |
| **Tempo** (20) | Ständerwechsel, Auslösezeit | Speed 10, Stamina 4, Awareness 4, Dexterity 2 |
| **Weite** (20) | tiefer Ball, Beine an den letzten Ständern | Power 7, Intelligence 4, Spirit 4, Torment 3, Stamina 2 |

Es gibt bewusst keinen „Nervenstärke“-Kanal über Willen: Will und Determination wiegen im Basketball 0. Der Druck am
Moneyball kommt aus Charisma und Spirit, wie der Druck-Kanal im Knockout.

### 4.4 Reicht die Ereigniszahl? Zufallsmodell

`node scripts/miss-basketball-dreier-modell.mjs 300` — Kader-Familie live-save (5 Paarungen × 300 Spiele), Eignung =
`p.d.basketball` (reine Eignung), Budget-Rezept wie oben.

| 6 je Seite | Buchung | Würfe je Durchgang | rho Saison | Verlässlichkeit | **rho je Spiel** | schwächste Paarung |
|---|---|---:|---:|---:|---:|---:|
| 1 Durchgang | nur Punkte | 19,9 | 0,965 | 0,66 | **0,78** | 0,61 |
| 1 Durchgang | halb Punkte / halb Wurfgüte | 19,9 | 0,965 | 0,83 | **0,88** | 0,78 |
| **1 Durchgang** | **¼ Punkte, ¾ Wurfgüte** | 19,9 | 0,965 | 0,90 | **0,92** | 0,88 |
| 2 Durchgänge | nur Punkte | 19,9 | 0,958 | 0,81 | **0,86** | 0,73 |
| 2 Durchgänge | ¼ Punkte, ¾ Wurfgüte | 19,9 | 0,965 | 0,96 | **0,94** | 0,91 |

| je Seite | Durchgänge | rho je Spiel | Remis Solo-Duelle | Remis Team-Score | Team-Treue Solo | Team-Treue Team |
|---:|---:|---:|---:|---:|---:|---:|
| 2 | 3 | 0,80 | 46 % | 3 % | 90 % | 83 % |
| 3 | 2 | 0,89 | 5 % | 2 % | 81 % | 84 % |
| 4 | 2 | 0,91 | 19 % | 1 % | 95 % | 93 % |
| 5 | 1 | 0,87 | 7 % | 1 % | 84 % | 87 % |
| 6 | 1 | 0,92 | 16 % | 2 % | 87 % | 89 % |

Einfluss je Attribut im Modell (Spieler mit 50 überall, je Attribut +20; in Klammern die Matrix): Spirit 22,6 (22),
Intelligence 15,1 (16), Awareness 12,1 (14), Charisma 11,9 (11), Speed 10,1 (10), Dexterity 8,5 (8), Power 7,8 (7),
Stamina 5,5 (6), Torment 6,4 (6), Health / Will / Determination 0. **Modell-Pp 6,7.**

**Lesart, ehrlich:**

- Rund 20 Würfe je Spieler sind dreimal so viele Ereignisse wie im Hockey-Shootout (6,7 Schüsse). Mit reinen Punkten liegt
  das Spiel trotzdem nur knapp über der Mindestschranke (0,78, schwächste Paarung 0,61); erst die Wurfgüte hebt es über das Ziel.
- **Die Modellzahlen sind optimistisch.** Die Validität 0,965 folgt aus der Bauart (das Budget-Rezept ist die Matrix), die
  Konstanten sind auf eine Modell-Pp-Probe eingestellt, und Slot-, Trait- und Formkanäle fehlen. Beim Knockout hielt rho vom
  Modell in den Motor, Pp stieg aber um einige Punkte. Realistische Erwartung im Motor: **rho 0,80–0,88, Pp 12–20.**
- Bei 2 je Seite ist rho über vier Spieler wenig aussagekräftig, und fast jedes zweite Solo-Spiel endet remis (1 : 1) — das
  ist bei gerader Spielerzahl in allen Solo-Disziplinen so und laut Chris in Ordnung.
- Die Pflichtabnahme (`miss-alle-disziplinen.mjs`, `messe-arena-einfluss.mjs`, zwei Saatstämme) ersetzt das Modell nicht.

### 4.5 Darstellung

Halbfeld der bestehenden Parketthalle, gespiegelt. Figuren laufen mit `walk` von Ständer zu Ständer und werfen mit derselben
Wurf-Darstellung wie im Feldspiel (`angriff`). Ständer und Bälle sind Requisiten und können vorerst als einfache Formen im
Stil der Halle gezeichnet werden; PixelLab-Requisiten folgen, wenn wieder Guthaben da ist. Keine neue Figur, keine neue
Animation. HUD: Uhr, Punktestand beider Schützen, Ständer-Leiste mit Treffern, Moneyball in Gold.

## 5. Empfohlene Reihenfolge

### Welle 1 — was fast fertig ist

| Schritt | Inhalt | Warum jetzt |
|---|---|---|
| 0 · Fundament | Stempel `seasonState.formatVarianten`, Abfrage, Umschlag, Eingabe-Hash, Marke in Spielplan / Einsatzliste / Arena | ohne Formatwahl bleibt jede Variante ein Messschalter (so steht der Sandsack seit Oktober da) |
| 1 · Spurt | Hatz und HYROX vom Hash je Spiel in den Stempel | läuft schon, null Mechanik-Risiko, beweist das Fundament |
| 2 · Hockey-Shootout | Bau nach dem Konzept vom 29.11. | freigegeben; hilft der schwächsten Disziplin |
| 3 · Basketball Dreier 1 gegen 1 | Bau nach Abschnitt 4 | Chris’ Beispiel; gleiches Baumuster wie der Shootout (Fenster je Spieler, Güte-Buchung, HUD mit Uhr und Reihe) — der zweite Bau ist deutlich billiger als der erste |
| 4 · Gewichtheben „Die Schicht“ | Messung auffrischen, Anzeige fertigbauen | Mechanik liegt im Motor |
| 5 · Breaking-Gauntlet | nur Stempel und Marke | kostet fast nichts — braucht Chris’ Ja (Frage 3) |

Nach Welle 1 sind fünf Disziplinen freigegeben, je Saison spielen drei ihre Variante.

### Welle 2 — die Familie „Rangfolge aus einem Spiel“ und die billigen Bühnen-Varianten

Basketball Knockout und Gewichtheben Grube (beide als Prototyp gemessen), danach Tennis Rundlauf, Fechten Mêlée, Wettessen
Ekelroulette (alle drei teilen mit Knockout und Grube die Bauteile Leben, Neuauslosung, Rangpunkte, Referenz-Note), dazu die
kleinen Zeitfahren Parallel-Slalom, Speed-Schach Blitz-Gauntlet und Showcase Niederbrüllen. Jede braucht vorher ein eigenes
Mockup und eine Vorab-Sonde. Danach sind elf Disziplinen freigegeben und die Saison zeigt fünf Varianten.

### Welle 3 — teuer oder riskant

TDM Brücke, Hockey Durchbruch, Climbing Flut, Breaking Pfähle, I-Spy Verhör, Football Hai-Gasse (neu rechnen) und die vier
Vierergruppen. Gemeinsam ist ihnen: neuer Echtzeit-Bau, eine Disziplin an der Schranke oder die Gruppen-Buchung.
Eiskunstlauf bleibt ohne Variante.

## 6. Offene Fragen an Chris

1. **Je Saison oder je Halbserie?** Empfehlung: **je Saison für beide Spieltage der Disziplin** (planbar für Kader und
   Training, gleicher Takt wie der Wertungsmodus). Alternative: erster Auftritt Standard, zweiter Variante — dann sieht jede
   Saison beides, aber nichts ist mehr besonders.
2. **Wie viele Varianten je Saison?** Empfehlung: **höchstens fünf und höchstens die Hälfte der freigegebenen**, Saison 1
   eines neuen Spiels ganz im Standard. Mit Welle 1 sind das drei.
3. **Dürfen abgelöste Formate als Variante zurück?** Empfehlung: **Breaking-Gauntlet ja** (eigenes Spielgefühl, fertig
   gemessen), **Battlefield „Gefecht je Ort“ und die alte Climbing-Wand nein** (wirken neben den neuen älter).
4. **Spurt:** die Wahl zwischen Hürdenlauf, Hatz und HYROX vom Zufall je Spiel in den Saison-Stempel verlegen? Empfehlung:
   **ja** — sonst ist Spurt die einzige Disziplin, deren Format der Manager vor dem Spieltag nicht kennt.
5. **Spielerwert in allen „Fenster“-Formaten** (Hockey-Shootout, Dreier-Shootout): ¼ sichtbare Zähler + ¾ Güte des einzelnen
   Versuchs als Projektregel? Empfehlung: **ja**, mit sichtbarer Güte je Versuch. Ohne das reißen beide die Schranke oder
   stehen knapp daran.
6. **Football „Hai-Gasse“:** neu gegen die Matrix rechnen oder streichen? Empfehlung: **zurückstellen** — der Entwurf beruht
   auf dem zurückgenommenen Override, und Football besteht im Standard inzwischen.

## 7. Mockup und Sichtprüfung

`public/mockups/format-varianten-29-11.html`, im Rahmen der Mockups vom 24.11. (`modern-24-11/rahmen.css`, `bausteine.css`:
Tokens, Icon-Schiene, Regieband, RaniraSeason und Barlow Condensed lokal). Reine CSS-Gestaltung, 0 PixelLab-Generationen.

- **Katalog:** 20 Zeilen × Standardformat · Modus heute · rho · Variante · Modus der Variante · rho der Variante · Stand ·
  Aufwand · Welle, jede Spalte sortierbar. Klick auf eine Zeile öffnet rechts die Kurzbeschreibung mit Struktur,
  Siegbedingung, Matrix-Kanälen, Risiko, nächstem Schritt und Quelle; bei zwei Varianten ein Umschalter.
- **Saisonplan:** die 20 Spieltage des echten Spielplans, jede Disziplin mit Modus-Marke, Varianten gold hinterlegt; darunter
  die Varianten der Saison als Karten „sonst → diese Saison“ mit Wertung und Spieltagen, rechts die Auswahlregel in fünf
  Schritten und die Bilanz Team / Solo / Gruppen. Die graue Leiste schaltet Welle 1 bis 3 und Saison 2 bis 4 (Beispiel-Auslosung).

| Bild | Inhalt |
|---|---|
| `01-katalog-basketball-1920.jpg` / `-2560.jpg` | Katalog, Detail Dreier-Shootout |
| `02-katalog-hockey-1920.jpg` / `-2560.jpg` | Katalog, Detail Hockey-Shootout |
| `03-katalog-gewichtheben-grube-1920.jpg` / `-2560.jpg` | Katalog, zweite Variante (Grube) |
| `04-saisonplan-5-varianten-1920.jpg` / `-2560.jpg` | Saison mit fünf Varianten (Welle 2 freigegeben) |
| `05-saisonplan-welle1-1920.jpg` / `-2560.jpg` | Saison mit drei Varianten (nur Welle 1) |
| `06-saisonplan-saison3-1920.jpg` / `-2560.jpg` | andere Saison, andere Auslosung |

**Sichtprüfung** (selbst angesehen bei 1920×1080 und 2560×1440, Aufnahme unter `flock /tmp/oly-aufnahme.lock`): kein
Seitenscroll, kein Scroll in einer Tafel, kein abgeschnittener Text (automatisch über `scrollWidth` geprüft, null Treffer).
Korrigiert in der Schleife: Disziplin-Namen waren abgeschnitten (Spalte verbreitert), Legende im Tafelkopf überlappte (durch
eine Textzeile ersetzt), Kacheltexte der Spieltag-Leiste liefen über (Kurznamen der Varianten, sonst „Standard“), „rho
Variante“ und die Marke „keine Empfehlung“ waren zu lang (gekürzt). Bekannte Grenze: bei drei Varianten bleiben zwei der fünf
Kartenplätze als gestrichelte Platzhalter stehen — bewusst, sie zeigen, dass die Liste wächst. 1710×1112 nicht aufgenommen.

## 8. Quellen im Repo

`docs/design/format-varianten-brainstorm-08-11.md` · `format-varianten-machbarkeit-08-11.md` ·
`format-varianten-basketball-knockout-08-11.md` · `gewichtheben-sandsack-finale-wegc-format-05-10.md` ·
`gewichtheben-formate-remake-17-11.md` · `wertungsmodus-team-solo-28-11.md` · `breaking-tagteam-22-11.md` ·
`hatz-optik-konzept-17-11.md` · `hockey-shootout-konzept-29-11.md` und `scripts/miss-hockey-shootout-modell.mjs`
(Branch `claude/hockey-shootout-konzept-29-11`) · `data/generated/disziplin-abnahme.json` ·
`lib/player-generator/official-discipline-weights.ts` (nur gelesen) · `lib/player-generator/spiel-eignung-overrides.ts`
(Football-Override zurückgenommen) · `public/mockups/battle-mode.engine.js` (`spurtFormatWaehlen`, `BUEHNE_FLAGS`) ·
`public/mockups/battle-mode.rezepte.js` (Basketball-Teilwerte).
