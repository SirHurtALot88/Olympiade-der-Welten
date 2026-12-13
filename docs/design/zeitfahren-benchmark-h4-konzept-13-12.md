# Zeitfahren als Benchmark für „Bahn“: Kontakt, Schiri, Spannung, Mini-Rundfahrt (Konzept H4, Fable, 13.12.)

Grundlage: `docs/design/spiel-bibel.md` (Kontakt-Check, Dreck-System), `docs/design/zeitfahren-iso-bauplan-12-12.md` (Z4 Mini-Rundfahrt), `docs/design/welten-und-hindernisse-12-12.md` (Höllenschlund, Hindernis-System), `docs/regeln/abnahme-arena.md`, `docs/regeln/wertung-spieler.md`.
Mockup zum Anklicken: `public/mockups/zeitfahren-benchmark-h4-13-12.html` (drei gestellte Momente, oben in der grauen Leiste wählbar). Aufnahmen: `docs/design/zeitfahren-benchmark-h4-13-12/`.

## Kurzfassung

1. Das Zeitfahren bleibt ein Rennen gegen die Uhr, aber die Läufer treffen sich jetzt auf der Strecke: Wer einholt, muss vorbei, und der Eingeholte kann Platz machen, die Tür zumachen oder es wird gerempelt.
2. Ein Schiedsrichter mit Charakter steht an der Strecke, pfeift sichtbar und verhängt Verwarnung, Zeitstrafe oder im äußersten Fall den Platzverweis; die Strafe steht sofort im HUD und in der Zeit.
3. Gelaufen wird eine Mini-Rundfahrt aus drei Etappen im Höllenschlund (flach, Berg, Special), gewertet wird die addierte Zeit, zusammen knapp vier Minuten ohne Zeitlupe.
4. Spannung entsteht ehrlich: drei Etappen mit drei verschiedenen Sieger-Typen, der Führende startet zuletzt, und das HUD sagt knappe Stände, Führungswechsel und Comebacks an. Es gibt kein Gummiband.
5. Die Eignungsmatrix bleibt unangetastet. Kontakt bekommt genau das kleine Gewicht, das die Matrix für Power und Torment vorsieht (zusammen 8 von 100), der Rest des Überholkampfs läuft über die Hauptwerte Dexterity, Awareness und Intelligence.

## Was heute steht und was fehlt

Steht: Iso-Welt Höllenschlund mit gemalten Wegen, Regie-Kamera, Arena-HUD „Spielerlebnis“ mit Team-Summe und Spielerkarten, echte Kader, Einzelstart im Abstand, Höhenprofil, Karte. Messstand heute: Rangtreue (rho, symmetrisch) 0,906, Pp-Abweichung 12 / 12,5.

Fehlt für den Kontakt-Check der Bibel:

| Frage der Bibel | heute | mit H4 |
|---|---|---|
| 1 Bild = Wertung | ja | bleibt: jede Sekunde, die verloren geht, hat ein sichtbares Ereignis |
| 2 Kontakt und Dreck | nein (jeder läuft für sich) | Einholen, Blocken, Rempler, Sabotage, Welt-Hindernisse |
| 3 Rollen sichtbar | nein | Rolle bestimmt die Art des Drecks (Abschnitt 2) |
| 4 Persönlichkeit sichtbar | nein | Verhalten, Sprechblasen, Kommentar |
| 5 Dreck mit Folgen | nein | Schiri, Zeitstrafe, Sturz, Verletzung |
| 6 Spannung | teils (HUD) | Rundfahrt, Führender zuletzt, Ansagen |
| 7 Dauer 3 bis 5 Minuten | zu kurz bei kleinem Kader | drei Etappen, rund 3:50 |
| 8 Varianten | Strecke alt / lang | Rundfahrt (Team und Solo-Gesamtwertung), klassisches Einzelzeitfahren bleibt als zweite Variante |
| 9 Mehrere Wege | Berg mit Nebenweg | jede Begegnung und jedes Hindernis hat zwei Wege |

## 1. Kontakt und Dreck

### 1.1 Die Begegnung: der Baustein für alles

Kontakt entsteht nur dort, wo ein schnellerer Läufer einen langsameren einholt (Abstand unter 4 m). Das nenne ich eine **Begegnung**. Sie läuft immer gleich ab und ist im Bild zu sehen:

| Schritt | Was passiert | Woraus gerechnet (nur Attribute der Matrix) | Im Bild (nur vorhandene Posen) |
|---|---|---|---|
| Einholen | Verfolger hängt sich in den Windschatten, spart Puste | Intelligence (Einteilung) | Laufen dicht dahinter, Windschatten-Striche (VFX) |
| Entscheidung des Vorderen | Platz machen, Linie halten oder Tür zumachen | Persönlichkeit (Abschnitt 2), keine Werte | Figur zieht nach innen oder außen |
| Überholen auf breitem Weg | kostet den Verfolger 0 bis 0,6 s | Verfolger: Dexterity, Awareness, Intelligence (Lücke finden, antäuschen). Blocker: Awareness, Power | Spurwechsel, Schulter an Schulter, Staub |
| Blocken | kostet den Verfolger bis 1,0 s, den Blocker 0,2 s (er verlässt seine Linie) | wie oben | Blocker schneidet die Linie |
| Rempler (an Engstelle oder Brücke, wo kein Platz ist) | Erfolg: Opfer taumelt 0,8 bis 1,5 s. Fehlschlag: Angreifer prallt ab, 0,6 s | Angreifer: Torment, Power. Opfer wählt: ausweichen (Dexterity, Awareness) oder dagegenhalten (Power, Stamina) | Angreifer: Pose „Angriff“. Opfer: Pose „Treffer“, Hieb-Effekt, Staub |
| Sturz (nur an Kante, Brücke, Glutbett) | Absturz in die Lava, Rückkehr am Brückenkopf, 2,5 s | wie Rempler, nur wenn das Opfer klar verliert | Pose „Tod“ (verbrennt), Lava-Spritzer, Wiedereinstieg |

Regeln dazu:

- **Wer nicht rempeln will, wartet.** An der Engstelle hinter dem Langsamen bleiben kostet 0,5 bis 1,5 s. Rempeln ist also eine echte Abwägung und kein Knopf, der immer hilft.
- **Die Währung ist nur Zeit.** Kein Punktabzug, keine Zufallszahl über dem Kopf. Jede verlorene Zehntel hat ein Ereignis, das man gesehen hat.
- **Das Kontakt-Budget kommt aus der Matrix.** Zeitfahren: Dexterity 25, Speed 22, Intelligence 18, Stamina 15, Awareness 12, Power 5, Torment 3. Rempeln und Dagegenhalten (Power, Torment) dürfen im Mittel höchstens rund 8 Prozent der Zeitunterschiede erklären. Der größere Teil der Begegnung (Lücke sehen, Linie finden, ausweichen) läuft über Dexterity, Awareness und Intelligence und zahlt damit auf die Hauptwerte ein. Umsetzung als Override nach dem Muster `lib/player-generator/spiel-eignung-overrides.ts`; die Matrix-Datei wird nicht angefasst.
- **Vorhandene Bausteine nutzen:** die vier Regler aus `kontaktProfil(p)` (Kontaktbereitschaft, Härte, Disziplin, Ausweichneigung; `arena-engine/20-02`) und die Sub-Skills des Zeitfahrens (WENDIGKEIT, WUCHT, ROBUST, STEHEN). Es entsteht kein zweites Persönlichkeits-System.
- **Glück ist klein und gepaart** (wie im Welten-Konzept): Heim-Starter Nr. n und Gast-Starter Nr. n bekommen an derselben Stelle dieselbe Glückszahl aus der Spielsaat.

Erwartete Menge je Spiel (zwölf Läufer, drei Etappen, Planwerte fürs End-Balancing): 10 bis 14 Begegnungen, davon 2 bis 4 Rempler, 1 bis 2 Pfiffe, 0 bis 1 Zeitstrafe, ein Sturz in etwa jedem zweiten Spiel.

### 1.2 Sabotage und Hindernisse der Welt

| Ding im Höllenschlund | Was es tut | Zwei Wege | Dreck daran |
|---|---|---|---|
| Flammendüsen im Takt (Asset vorhanden) | wer im falschen Moment kommt, wird versengt: 1,0 s | Takt lesen (Intelligence, Awareness) oder durchsprinten (Speed) | Hebel umlegen, wenn der Gegner dicht hinter einem ist: Takt springt |
| Knochensteg, Schmalsteg (Asset vorhanden) | schmal, nur einer zur Zeit | drüber balancieren (Dexterity) oder Umweg (Stamina) | Engstelle: hier wird gerempelt oder gewartet |
| Brücke über den Lavaschlund (steht) | Kante ohne Geländer | Mitte halten (Awareness) | Rempler an die Kante, Sturz möglich |
| Fallende Schlacke | Brocken fallen nach fester Saat | Schatten sehen (Awareness), ausweichen (Dexterity) | Brocken lostreten, wenn einer unter einem läuft (Kehre am Hang) |
| Lava-Spritzer am Graben | spritzt nach fester Saat über den Weg | außen laufen (kostet Weg) oder Lücke abpassen (Intelligence) | keiner, trifft alle gleich |
| Aschefeld | zehrt Puste | durch (Stamina) oder Rand entlang (Dexterity) | keiner |

- Sabotage ist immer ein Foul, wenn der Schiri sie sieht. Wer sie versucht, entscheidet die Persönlichkeit (Disziplin-Regler); ob sie trifft, entscheiden Torment und Intelligence des Täters gegen Awareness und Dexterity des Opfers.
- Jedes Hindernis folgt der Datenzeile aus dem Welten-Konzept (Abschnitt 4.1 dort). H4 baut davon nur die sechs Zeilen oben.
- Fernkämpfer und Magier sabotieren aus der Distanz: ein Pfeil oder Zauber vor die Füße (ihre vorhandene Angriffs-Animation ist genau das). Das fällt dem Schiri eher auf als ein Schubser.

### 1.3 Was im Bild neu gebraucht wird

- **Figuren und Animationen: nichts Neues.** Verwendet werden die vorhandenen Blätter Laufen, Stand, Angriff, Treffer, Tod (bei fast allen der rund 390 Figuren vorhanden) und der vorhandene Schiedsrichter mit Pfiff (`public/sprites/figuren/__schiri`).
- **Vorhandene Effekte:** Hieb, Bodenstaub, Blut, Funken (`public/sprites/arena/fx_*`).
- **Neu als VFX und Requisiten (frei bestellbar, im Mockup Platzhalter aus Code, weil PixelLab aus der Cloud gerade nicht erreichbar ist):** Pfiff-Wellen, Lava-Spritzer, Windschatten-Striche, Glutspur für „On Fire“, Sterne für „benommen“, gelbe und rote Karte als Icon, Hebel der Flammendüse, Schlacke-Brocken, Strafzeit-Tafel am Ziel. Schätzung: 6 Effekte (je 1 bis 6 Generationen) und 3 bis 4 Requisiten (je rund 13), zusammen **etwa 50 bis 80 Generationen**.
- **Würde es schöner machen, braucht aber Chris' Freigabe und ist für H4 nicht nötig:** eigene Posen für Schubsen, Stolpern und Aufrappeln, Humpeln. Siehe Frage 3.

## 2. Persönlichkeit und Rollen sichtbar

**Grundsatz: Persönlichkeit und Rolle wählen, was einer tut. Die Attribute entscheiden, ob es klappt.** So bleibt die Rangtreue an der Eignung hängen.

| Typ (aus `leitePers`, schon im Spiel) | Als Verfolger | Als Eingeholter |
|---|---|---|
| Draufgänger | rempelt sofort, auch bei schlechter Aussicht | hält voll dagegen |
| Duellant | sucht das saubere Überholen, fordert die Stärksten | hält seine Linie, ein Spurwechsel, nicht mehr |
| Opportunist | wartet auf den Fehler, rempelt Angeschlagene | macht Platz und hängt sich dann selbst in den Windschatten |
| Schleicher | sabotiert (Hebel, Schlacke), rempelt nur ungesehen | weicht aus |
| Beschützer | lässt Mitspieler vorbei, rächt gerempelte Mitspieler | blockt Gegner, wenn hinter ihm ein schneller Kollege kommt |
| Bollwerk | rempelt fast nie | macht die Tür zu und steht wie eine Wand |

- **Traits verschieben das** nach der vorhandenen Tabelle (`docs/design/kontakt-persoenlichkeit-16-11.md`, Abschnitt 2.3): Fearless weicht nicht aus, Cheater foult versteckt, Vindictive nimmt Revanche am selben Gegner bei der nächsten Begegnung, Fair zieht zurück, Timid meidet Kontakt.
- **Teamtaktik im Kleinen (Bibel):** Der Langsame blockt den Gegner härter, wenn sein Team knapp hinten liegt, und macht für den eigenen Kollegen Platz. Das ist die Zeitfahr-Fassung von „der Langsame tackelt, weil hinter ihm der Schnelle kommt“.
- **Rollen:** Nahkämpfer rempeln und halten dagegen. Fernkämpfer und Magier stören aus der Distanz. Heiler erholen sich nicht schneller per Rolle (das wäre ein versteckter Wert), sie greifen an wie alle.
- **Sprechblasen:** kurze Sprüche aus einer Bibliothek nach Anlass und Typ. Regeln: nur in der Nahaufnahme, immer nur eine Blase im Bild, 1,5 bis 2 Sekunden, keine Zahlen, Sperre gegen Wiederholung im selben Spiel. Beispiele aus dem Mockup: „Platz da, Schätzchen.“ (Verfolgerin vor dem Rempler), „Das merk ich mir.“ (Opfer mit Revanche-Neigung), „Träum weiter.“ (Bollwerk macht zu), „Tschüss.“ (nach dem Überholen), „Nicht heute.“ (Schlussläuferin).
- **Kommentar (Gorrak und Vex):** Zeilen für zwölf Anlässe: Einholen, Block, Rempler, Pfiff, Zeitstrafe, Sturz, Verletzung, Revanche, Etappensieg, Führungswechsel, Comeback, knappes Ende. Je Anlass etwa 10 Ansagen und 6 Antworten, dazu Einstieg und Ende: rund 220 Zeilen (Stufe „Basis“ aus dem Interview). Zuerst als Textzeile im HUD, vertont wird später in einem Schub mit sprachlicher Prüfung.
- **Im HUD:** Die Duell-Einblendung nennt beide Typen beim Namen („Draufgänger · furchtlos“ gegen „Bollwerk · macht die Tür zu“). Das Etikett auf der Spielerkarte zeigt, was gerade passiert („macht die Tür zu“, „überholt · sauber“, „gerempelt · +0,8 s“).

## 3. Dreck mit Folgen

### 3.1 Der Schiedsrichter

- Ein Schiedsrichter je Spiel, als Figur an der Strecke (steht an der gefährlichsten Stelle der Etappe: Brücke, Engstelle). Er pfeift sichtbar (vorhandene Pfiff-Animation) und die Regie schneidet hin.
- **Charakter, zum Start drei Stück:** streng (sieht fast alles, straft schnell), blind (sieht wenig), launisch (lässt lange laufen, greift dann hart durch). Bestechlich kommt erst mit dem Bestechungs-Konzept. Wer pfeift, steht vorher in der Einsatzliste, wie die Bibel es will. Dann lohnt es sich, beim blinden Schiri die Draufgänger zu bringen.
- **Ob er ein Foul sieht**, hängt an seinem Charakter, am Abstand zur Tat und an der Härte. Die Glückszahl dafür ist gepaart (Abschnitt 1.1), kein Team wird bevorzugt.
- **Was ein Foul ist:** Rempler mit voller Härte, Rempler an einer Kante, Schlangenlinie beim Blocken (mehr als ein Spurwechsel), jede Sabotage, Fernangriff. Schulter an Schulter und Linie halten sind erlaubt.

### 3.2 Strafen (Bibel: Verwarnung, Zeitstrafe, höchstens Platzverweis, kein Punktabzug)

| Stufe | Wofür | Folge |
|---|---|---|
| Verwarnung | erstes leichtes Foul | keine Zeit, gelbe Karte im HUD, der Schiri schaut bei diesem Läufer ab jetzt genauer hin |
| Zeitstrafe | hartes Foul, oder zweites Foul nach Verwarnung | **+3,0 s** auf die Etappenzeit, sofort im HUD und in der Team-Summe |
| Platzverweis | zweite Zeitstrafe im Spiel, oder Foul mit Verletzung | raus aus den restlichen Etappen. Gelaufene Etappen zählen weiter. Für jede fehlende Etappe gilt die Zeit des Langsamsten plus 5 s |

- Das Opfer bekommt keine Gutschrift. Ein Rempler lohnt sich also manchmal trotz Strafe nicht und manchmal doch, je nach Spielstand. Das ist die gewollte Abwägung.
- Liga-Strafen (Geld, Sperre) sind ein eigenes Konzept und nicht Teil von H4. H4 liefert nur die Zählung je Spieler (Verwarnungen, Zeitstrafen, Platzverweise), an der die Liga später ansetzt.
- Der Vorstand straft weiterhin nie mit Geld.

### 3.3 Verletzungen im Verhältnis zur Sportart

- Zeitfahren ist ein Laufsport. Verletzungen sind selten und kommen aus klaren Bildern: Sturz in die Lava, Treffer von Schlacke oder Flamme, harter Rempler an der Kante. Auch der Angreifer kann sich verletzen (Fehlschlag an der Kante), und es geht auch ohne Gegner (Flammendüse, Aschefeld bei leerer Puste).
- Planwert: **etwa eine Verletzung auf 8 bis 10 Spiele** Zeitfahren. Das passt zum Bibel-Ziel (ein Team etwa alle 3 bis 5 Spieltage über alle Disziplinen) und wird beim End-Balancing gezählt.
- **Die bestehende Regel gilt unverändert:** Verletzt heißt nicht einsetzbar (weder von Hand noch von der KI noch per Auto-Auffüllen) und in dieser Disziplin zählt nur die Hälfte der Basisleistung, gezeigt gleich gebucht (`docs/regeln/wertung-spieler.md`). Im Bild: Der Läufer humpelt mit sichtbar halbem Tempo ins Etappenziel (Treffer-Pose beim Ereignis, danach langsamer Gang) und tritt zur nächsten Etappe nicht mehr an; für die fehlenden Etappen gilt dieselbe Ersatzzeit wie beim Platzverweis. Die Spielerkarte zeigt „verletzt“, nie einen Formabzug.
- Kein Permatod. Der Sturz in die Lava ist ein „Tod“ mit Wiedereinstieg am Brückenkopf (2,5 s), wie der Respawn im TDM.
- Die +0,5 PP für das Verletzen eines Gegners aus der Bibel werden nur dann angezeigt und gebucht, wenn die Funktion dafür schon existiert; sonst ist das ein eigener kleiner PR, weil jede PP-Änderung alle Abnehmer kennen muss.

## 4. Spannung, ohne dass die Rangtreue leidet

**Was Spannung macht:**

1. **Drei Etappen mit drei Sieger-Typen.** Der Sprinter gewinnt die flache, der Kletterer den Berg, der Techniker das Knochenpflaster. Führungswechsel entstehen von selbst.
2. **Der Führende startet zuletzt.** Etappe 1 startet wie heute. In Etappe 2 und 3 wird in umgekehrter Reihenfolge der Gesamtwertung gestartet. Die Entscheidung fällt damit am Ende, und die Schnellen laufen auf die Langsamen auf: mehr Begegnungen, mehr Bild. An der Zeit ändert die Reihenfolge nichts, jeder läuft gegen die Uhr.
3. **Der Geist der Führenden.** Auf der letzten Etappe läuft die Marke der bisher besten Gesamtzeit mit (der Geist ist schon gebaut). So sieht man den knappen Moment auch dann, wenn einer allein auf der Strecke ist.
4. **Ansagen im HUD** (Platz Mitte oben, eine zur Zeit):
   - „Knapp!“ wenn die Teams in der Gesamtwertung weniger als 1,0 s trennen und noch mindestens zwei Läufer offen sind.
   - „Führungswechsel“ wenn die Gesamtführung wechselt.
   - „Comeback!“ wenn ein Team einen Rückstand von mindestens 3 s nach einer Etappe dreht.
   - „Zeitstrafe“ (gelb-schwarz), „Etappensieg“, „Bestzeit“ (gibt es schon), „Zielfoto“ unter 0,2 s.
5. **Die Regie** schneidet auf Duelle, auf den Pfiff und auf die letzte Läuferin; sie zoomt bei Sturz und knappem Ende. Keine Zeitlupe.

**Warum die Rangtreue hält:**

- Es gibt **kein Gummiband und keinen Aufholbonus**. Ein Comeback entsteht nur aus Etappenprofil, Begegnung, Strafe oder Sturz.
- **Rangtreue-Budget:** Heute rho 0,906. Eine Zeitstrafe von 3 s verschiebt einen von zwölf Läufern um etwa vier Plätze, das kostet rechnerisch rund 0,05 bis 0,07 rho in diesem Spiel; ein Rempler etwa 0,01. Bei den Planmengen aus 1.1 (im Mittel eine halbe Zeitstrafe und drei Rempler je Spiel) sind das zusammen etwa 0,04 bis 0,06. Erwartung: **rho um 0,85 bis 0,87**, also über dem Ziel 0,80 und im Bereich der angestrebten 0,85. Das ist eine Überschlagsrechnung, keine Messung. Die harte Schranke 0,75 ist weit weg.
- **Stellschrauben, falls es beim End-Balancing nicht reicht** (in dieser Reihenfolge): Strafhöhe 3 → 2 s, Rempler-Dauer kürzen, Pfiff-Häufigkeit senken. Mehr Ereignisse einbauen hilft der Rangtreue nicht.
- **Bild = Wertung:** Die Strafe wird beim Pfiff auf die Zeit gelegt und im selben Moment gezeigt (Ansage, Karte, Team-Summe, Schiri-Feld). Nichts wird nachträglich im Verborgenen verrechnet. Anzeige und Buchung lesen dieselbe Funktion.

## 5. Mini-Rundfahrt im Höllenschlund

Drei Etappen in einer Welt, gewertet wird die addierte Zeit (Team-Summe wie heute, dazu die Solo-Gesamtwertung).

| Etappe | Strecke | Charakter | Hindernisse | Zielprofil (Anteile, Summe 100) |
|---|---|---|---|---|
| 1 Aschenebene (flach) | lange Geraden, weite Bögen | Sprinter mit Kopf | zwei Flammendüsen im Takt, ein Aschefeld | Speed 34, Stamina 20, Intelligence 20, Dexterity 14, Awareness 8, Power 4 |
| 2 Schlotaufstieg (Berg) | Rampen bis +6 m, Rippenbögen, Abfahrt mit Kehre | Kletterer | fallende Schlacke, Engstelle am Grat | Stamina 24, Dexterity 22, Intelligence 18, Speed 16, Power 9, Awareness 9, Torment 2 |
| 3 Knochenpflaster (Special) | Kehren, Knochensteg, Brücke über den Lavaschlund (die heutige Strecke) | Techniker mit Nerven | Knochensteg, Brücke, Lava-Spritzer | Dexterity 38, Awareness 20, Intelligence 16, Speed 14, Torment 7, Power 3, Stamina 2 |
| **Mittel der drei** | | | | Dexterity 24,7 · Speed 21,3 · Intelligence 18 · Stamina 15,3 · Awareness 12,3 · Power 5,3 · Torment 3 |

- Einzeln weichen die Etappen stark von der Matrix ab (Planwerte 38, 26 und 50 Punkte), das ist gewollt (Chris, 12.12.). **Über den Satz** liegt der Plan bei rund 2 Punkten Abweichung; gemessen wird am Ende gegen die Pflichtschranke 25.
- Die Profile sind eine Override-Tabelle je Etappe (Muster `spiel-eignung-overrides.ts`), dieselben zwölf Attribute, andere Zusammensetzung. Die Matrix bleibt gesperrt.
- **Dauer bei vollem Kader (zwölf Läufer):** Startabstand 3,0 s wie heute, je Etappe etwa 35 s Laufzeit. Das sind 33 s bis zum letzten Start plus 35 s, also rund 68 s je Etappe, mal drei gleich 3:24. Dazu zwei Etappenwertungen zu je 8 s (die Uhr steht wirklich) und 10 s Einlauf und Schluss: **etwa 3:50**. Mit kleinem Kader ist das Spiel kürzer und wird nicht gestreckt. Kein Bild läuft langsamer als natürlich.
- **Wie es sich im Höllenschlund zeigt:** eine Welt, drei gemalte Wege. Etappe 3 ist die Strecke, die heute steht. Etappe 1 und 2 sind zwei weitere Wegführungen mit denselben gemalten Bausteinen (Wegstücke, Basalt, Lava, Knochen, Feuerkessel). Zwischen den Etappen blendet die Regie die Gesamtwertung mit Abständen und den Etappensieger ein (Formel-1-Tafel), dann Schnitt an den nächsten Start.
- **Im HUD:** rechts unter der Karte das Feld „Mini-Rundfahrt“ mit den drei Etappen, den Abständen, dem Gesamtstand und dem Verlauf als Linie; das Höhenprofil unten zeigt die laufende Etappe.
- **Zweite Variante** bleibt das klassische Einzelzeitfahren (eine lange Strecke). Welche Variante ein Spiel bekommt, zieht `formatVarianteFuer` wie bei allen Formaten.

## 6. Schnitt in Bau-PRs

Reihenfolge wie nummeriert. Gebaut wird von Sonnet, die Wertungs-PRs bekommen ein unabhängiges Opus-Review. Gemessen wird einmal am Ende (H4g), dazwischen schützt der Stempel die Live-Wertung (Chris, 09.12.).

| PR | Inhalt | Wertung berührt | Stempel und Rückweg | Messung | Aufwand |
|---|---|---|---|---|---|
| **H4a** Rundfahrt | drei Etappen als `FORMAT_VARIANTEN`-Eintrag, Profil-Override je Etappe, addierte Zeit, Etappenpause, Start in umgekehrter Gesamtwertung, Geist der Führenden. HUD: Feld „Mini-Rundfahrt“, Etappentafel, Ansagen Knapp, Führungswechsel, Comeback, Etappensieg | **ja** | `seasonState.zeitfahrenRundfahrt`, Abfrage nur `zeitfahrenRundfahrtFuer(gameState)`; Rückweg `OLY_ZEITFAHREN_RUNDFAHRT=aus`, Notbremse `=aus-sofort`; Schutzsumme; alte Strecke bleibt bit-gleich | Fingerabdruck: neue Zeilen für die Rundfahrt, alte unverändert; rho und Pp erst in H4g | groß |
| **H4b** Begegnung | Einholen, Windschatten, Überholen, Blocken, Rempler, Sturz mit Wiedereinstieg; Verhalten aus `kontaktProfil`; HUD: Duell-Einblendung, Karten-Etikett; Sprechblasen-Gerüst mit 20 Sprüchen | **ja** | `seasonState.bahnKontakt` (Liste der Disziplinen, zuerst nur Zeitfahren), `bahnKontaktFuer(gameState)`; Rückweg `OLY_BAHN_KONTAKT=aus` / `aus-sofort` | Zähler je Spiel (Begegnungen, Rempler, Stürze) als Sonde | groß |
| **H4c** Schiedsrichter | Figur an der Strecke, drei Charaktere, Pfiff, Verwarnung, Zeitstrafe, Platzverweis mit Ersatzzeit; Schiri in der Einsatzliste; HUD: Schiri-Feld, Zeitstrafen-Ansage | **ja** | Teil von `bahnKontakt` (Stufe `mit-schiri`); eigener Rückweg `OLY_BAHN_SCHIRI=aus` | Zähler Pfiffe und Strafen | mittel |
| **H4d** Welt und Sabotage | sechs Hindernisse aus 1.2 mit je zwei Wegen, Sabotage, Verletzung im Zeitfahren nach bestehender Regel | **ja** | erste Scheibe von `seasonState.weltenRegel` aus dem Welten-Konzept, `weltenRegelFuer(gameState)`; Rückweg `OLY_WELTEN=aus` / `aus-sofort` | Zähler Verletzungen | groß |
| **H4e** Stimme der Figuren | Sprechblasen-Bibliothek (Anlass mal Typ), Kommentar-Zeilen als Text (rund 220), Revanche im Log | nein (reine Anzeige, Fingerabdruck gleich Soll) | kein Stempel nötig | Sprachprüfung der Texte | mittel |
| **H4f** Effekte und Requisiten | VFX und Requisiten aus 1.3 bestellen und einsetzen, Platzhalter raus | nein | keiner | Bestellregeln (`docs/regeln/pixellab.md`), etwa 50 bis 80 Generationen | klein |
| **H4g** Abnahme | End-Balancing und Messung: rho symmetrisch je Etappe gegen ihr Profil und über den Satz gegen die reine Eignung (Schranke 0,75, Ziel über 0,80), Pp-Abweichung über den Satz höchstens 25 auf zwei Saatstämmen, Dauer bei vollem Kader 3 bis 5 Minuten (`scripts/miss-spieldauer-gebucht.mjs`), Fingerabdruck mit `--soll-schreiben` und Zeilenliste im PR, Kontaktbogen 1920 und 2560 aus der App an Chris' Spielstand, Abgleich gegen dieses Mockup | **ja** (Feinwerte) | unverändert | alles oben | mittel |

Für alle Wertungs-PRs gilt das Regel-Stempel-Muster: neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel, gebuchte Spieltage behalten ihre Regel; neue Zustände der Läufer in WeakMap oder modulweiten Listen, nie am Objekt; Engine nur über die Module unter `arena-engine/` und `node scripts/engine-zusammensetzen.mjs`; Regeln anlegen mit `node scripts/neue-regel.mjs`. Mehrspieler: Schiri, Strafen und Welt gehören zum Spiel, nicht zu einem Manager; nichts hängt an einem festen Team.

**Was Chris vorher freigeben muss:**

- Die Strafstufen samt Platzverweis und Ersatzzeit (Frage 1), weil der Platzverweis ein neues Wertungsprinzip ist.
- Den Sturz in die Lava mit Tod-Animation und Wiedereinstieg (Frage 2).
- Neue Posen nur, falls gewünscht (Frage 3). H4 kommt ohne aus.
- Nicht nötig für H4, aber eigenes Konzept laut Bibel: bestechliche Schiedsrichter, Liga-Strafen, Doping.

## 7. Offene Fragen an Chris

1. **Strafen im Zeitfahren:** Verwarnung, dann Zeitstrafe +3 s, bei der zweiten Zeitstrafe Platzverweis (raus aus den restlichen Etappen, gelaufene Etappen zählen, fehlende Etappe gleich Zeit des Langsamsten plus 5 s). **Empfehlung: so bauen.** Es folgt der Bibel (kein Punktabzug, bisherige Leistung zählt) und drei Sekunden sind spürbar, entscheiden aber selten allein ein Spiel.
2. **Sturz in die Lava als „Tod“ mit Wiedereinstieg:** Wer von der Brücke gerempelt wird, verbrennt mit seiner Tod-Animation und steigt nach 2,5 s am Brückenkopf wieder ein; kleines Verletzungsrisiko. **Empfehlung: ja.** Es ist das stärkste Bild der Disziplin, passt zum Ton und braucht keine neue Animation.
3. **Neue Posen (Schubsen, Stolpern und Aufrappeln, Humpeln):** H4 funktioniert mit Angriff, Treffer und Tod. Eigene Posen wären schöner, kosten aber grob 360 bis 540 Generationen für die Kader der drei Menschen-Teams (alle 389 Figuren rund 4.000 bis 6.000). **Empfehlung: jetzt nicht.** Erst H4 mit den vorhandenen Posen abnehmen, dann entscheiden, ob es der erste Posen-Schub wird.

## Mockup und Aufnahmen

`public/mockups/zeitfahren-benchmark-h4-13-12.html` baut auf der Fassung D des Höllenschlund-Mockups auf (Iso-Welt, gemalte Wege, Arena-HUD). Die drei Momente sind gestellt und laufen in Schleife; die übrigen Läufer rücken dafür aus dem Bild. Zahlen sind Beispielwerte.

| Moment | Was man sieht | Aufnahmen (1920×1080) |
|---|---|---|
| 1 Rempler an der Brücke | Camille rempelt Alyssa an die Kante (Angriff- und Treffer-Pose, Hieb, Staub, Lava-Spritzer), Okto Binde pfeift, gelb-schwarze Ansage „Zeitstrafe +3,0 s“, Etikett auf beiden Spielerkarten, Schiri-Feld zählt mit, Team-Summe ändert sich, Vex kommentiert, Alyssa: „Das merk ich mir.“ | `1a-rempler-stoss`, `1b-rempler-pfiff-zeitstrafe`, `1c-rempler-folge` |
| 2 Überholkampf | Devlish im Windschatten von Bubblegrim in der Kehre, Bubblegrim macht innen zu, Sprechblasen, Devlish geht außen vorbei; Duell-Einblendung mit Abstand, Windschatten-Balken und beiden Typen; „überholt · sauber“, kein Pfiff | `2a-duell-windschatten`, `2b-duell-konter`, `2c-duell-ueberholt` |
| 3 Comeback-Ansage | Rahel am Schlussanstieg, Ansage „Knapp!“ mit Restabstand, dann „Comeback!“; Feld „Mini-Rundfahrt“ mit drei Etappen, Gesamtstand und Verlaufslinie, die die Seite wechselt | `3a-comeback-knapp`, `3b-comeback-ansage` |

Neue HUD-Bausteine im Mockup, alle auf freien Plätzen und ohne Zahlen über den Köpfen: Schiri-Feld (links unter der Regie), Mini-Rundfahrt (rechts unter der Karte), Ansage und Duell-Einblendung (Mitte oben), Kommentarzeile (unten über dem Höhenprofil), Etikett auf der Spielerkarte, Sprechblase an der Figur.

Platzhalter aus Code (werden mit H4f durch PixelLab-Effekte ersetzt): Pfiff-Wellen und „PFIFF!“, Lava-Spritzer, Windschatten-Striche, Glutspur. Alles andere im Bild sind vorhandene PixelLab-Assets.

Aufnahmen neu erzeugen: `python3 -m http.server 8733 --directory public`, dann `flock /tmp/oly-aufnahme.lock node scripts/aufnahme-zeitfahren-benchmark-h4.mjs docs/design/zeitfahren-benchmark-h4-13-12`.
