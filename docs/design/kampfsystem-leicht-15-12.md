# Leichtes Kampf- und Ausdauersystem (Konzept, 15.12.)

Stand: Konzept, von Chris am 15.12. durchgegangen und auf das **Paket „Empfehlung“ (mittel)** festgelegt (Entscheidungen in Abschnitt 16). **Nichts gebaut, nichts gemessen.** Auftrag Chris 15.12. (Regeneration, Ausdauer-Management, Rüstung und Durchdringung, kluge Figuren, passende Zauber). Leitplanken: `docs/design/spiel-bibel.md` (Kontakt-Check), `docs/regeln/abnahme-arena.md` (rho, Pp, Matrix-Sperre).

## 0. Kurzfassung

- **Ein neuer Wert „Regeneration“** mit zwei Unterwerten, beide fest aus den zwölf Attributen gerechnet (kein Würfel): **Lebens-Regeneration** = 50 % Health + 30 % Will + 20 % Determination, **Ausdauer-Regeneration** = 50 % Stamina + 30 % Determination + 20 % Will. Man sieht ihn am Transfermarkt und im Profil.
- **Bahn (zuerst Rundfahrt):** Zwischen den Etappen lädt die Kraft nicht mehr auf 100 %. Wer gut regeneriert, startet mit etwa 85 bis 90 %, wer schlecht regeneriert und leer ins Ziel kam, mit etwa 60 bis 65 %. Was man spart, nimmt man mit. Dazu Einteilung und Angriffe, damit es drei Ausgänge gibt: bricht ein, schafft es gerade so, hat zu viel gespart.
- **Kampf (zuerst TDM):** Jede Figur regeneriert immer, aber langsam: 0,2 bis 0,5 % Leben je Sekunde, außerhalb des Gefechts doppelt. Kein Deckel. Ein Heiler heilt mindestens sechsmal so schnell wie die Regeneration im Gefecht.
- **Tags aus dem Bild:** Waffe gibt es schon, neu kommen **Rüstung** (keine, leicht, mittel, schwer; Chitin und Stein zählen) und bei Zauberern das **Element**. Daraus **Rüstung gegen Durchdringung** in einer einzigen Tabelle, in einem einzelnen Duell zwischen etwa −10 % und +17 %. Jede Waffenklasse und jede Rüstungsklasse liegt im Schnitt bei genau 1,00, Rüstung kostet nichts extra. Schwere Treffer lassen kurz **taumeln**.
- **Die Figuren müssen es können** (Chris: Top-Prio): sechs einfache Verhaltensregeln auf der bestehenden Zielwahl. Rollen sind nur Tendenzen: Jede Figur bewertet jeden Takt die Lage neu (Lücke in der Front, bedrohte Mitspieler, eigene Lebenspunkte, Reichweite), Persönlichkeit und Beziehungen sind Gewichte. Sechs Prüfszenen werden vor der Freigabe als Aufnahme gezeigt.
- **Gewählt ist das Paket „Empfehlung“ (mittel):** Regeneration, Ausdauer, kluge Figuren, Zauber-Bild, Rüstung mit Durchdringung, Taumeln und der Gelegenheitsangriff. Flanke, Bluten, Team-Ansage und Resistenzen kommen später.
- **Messung:** eine Vorher-Messung direkt vor dem Rüstungs-Umbau, eine Nachher-Messung danach, gleiche Saat, neue Kennzahl „Bilanz je Gruppe“. Nur nach Chris' Ja.

## 1. Leitlinien und Ist-Stand

**Chris' Leitlinien (15.12.):** Die Disziplin ist der Star, Systeme nur grob. Alles kommt aus dem Charakter und ist vor dem Kauf ablesbar. Die Eignungsmatrix bleibt maßgeblich, nichts darf übermächtig werden. Der Spieler soll verstehen, was seine Figur tun könnte, aber nichts einstellen müssen.

**Was es schon gibt (gezielt nachgelesen):**

| Baustein | Stand | Fundstelle |
|---|---|---|
| Kraftvorrat auf der Bahn mit Verbrauch, Erholung, „eingebrochen“ und „fängt sich“ | vorhanden | `arena-engine/64-02`, `62-07` (`KRAFT_VON`), `63-07` (Rennplan) |
| Rundfahrt: zwischen den Etappen wieder 100 % Kraft, alle zwölf gehen einmal leer | Befund aus R5 | `arena-engine/61-12` |
| TDM-Gefecht: vorab gerechnet, Kanäle Stand (Health), Wucht (Power, Torment), Treffer (Awareness), Ermüdung (Stamina), Deckung (Spirit), Schwachstelle (Intelligence), letzter Atem (Determination), Befehl (Charisma) | vorhanden | `arena-engine/82-02` (`tdmKaempfer`) |
| Zielwahl mit Klugheit und sechs Persönlichkeiten (Bollwerk, Draufgänger, Duellant, Schleicher, Beschützer, Opportunist) | vorhanden | `arena-engine/82-01` (`kzwWahl`) |
| Rolle und Waffe je Figur (787 Figuren, 5 Rollen, 17 Waffen, 322 noch „unsicher“) | vorhanden | `data/generated/kampfrollen.json` |
| Aufstellung nach Rolle, Fernabstand, Schuss, Block, Rempler, einfache Neubewertung des Ziels | gebaut als TDM-Schritt P8a, **PR #2290 (Draft)**, noch nicht auf main | `KZW_KOERPER` in `arena-engine/82-01` |
| Heilung im gerechneten Gefecht, Rückzug, Ausweichen | **fehlt** (TDM-Schritte P8b, P8c) | `docs/design/tdm-benchmark-bau-13-12.md` |
| Rüstung, Durchdringung, Element, natürliche Erholung im Kampf | **fehlt** | neu |

Auf main laufen im TDM noch alle Figuren mit gleicher Reichweite aufeinander zu und schlagen. Mit P8a (PR #2290) stehen sie nach Rolle und Fernkämpfer halten Abstand. Rückzug, Ausweichen, Erholung und Rüstung gibt es noch nirgends. Das Konzept setzt dort an und baut auf P8a auf.

## 2. Der Wert „Regeneration“

### 2.1 Formeln (Grundwert, 0 bis 100)

```
Lebens-Regeneration   = 0,50 × Health  + 0,30 × Will          + 0,20 × Determination
Ausdauer-Regeneration = 0,50 × Stamina + 0,30 × Determination + 0,20 × Will
Regeneration          = Mittel aus beiden
```

Merksatz: Der Kern ist beim Leben der Körper (Health), bei der Ausdauer die Lunge (Stamina). Wille und Entschlossenheit stecken in beiden, nur vertauscht gewichtet.

Nachgerechnet über alle 2.984 Figuren aus `data/generated/oly-player-attributes.json`: Beide Werte liegen im Mittel bei 51 bis 52, die mittleren 90 % zwischen etwa 23 und 79 (Leben) und zwischen 27 und 76 (Ausdauer). Sie hängen zusammen (Korrelation 0,71), sind aber nicht dasselbe. Die erste Idee (beide mit Health, Stamina, Will) kam auf 0,92, das wäre fast eine Zahl zweimal gewesen.

### 2.2 Matrix-Regel: so bleibt die Eignung maßgeblich

Der Grundwert ist ein Charakterwert. In einer Disziplin wirkt er nach derselben Regel wie alle bestehenden Kanäle (Menge aus der Eignung, Form aus dem Profil):

> **Jeder Formel-Baustein, den die Matrix dieser Disziplin nicht gewichtet, wird durch die Eignung der Figur in dieser Disziplin ersetzt.**

- TDM gewichtet Health (20) und Determination (6), Will nicht. Lebens-Regeneration im TDM = 0,50 × Health + 0,30 × Eignung + 0,20 × Determination.
- Zeitfahren gewichtet Stamina (15), Will und Determination nicht. Ausdauer-Regeneration im Zeitfahren = 0,50 × Stamina + 0,50 × Eignung.

Damit kann kein Attribut in einer Disziplin wirken, das die Matrix dort mit 0 führt. Die Stärke des Kanals (Hebel) wird wie üblich über die Pp-Messung eingestellt.

**Zwei ehrliche Warnungen aus den Zahlen:**

1. Lebens-Regeneration geht mit der TDM-Eignung Hand in Hand (Korrelation 0,77). Sie verstärkt also, was die Matrix ohnehin sagt. Unkritisch.
2. Ausdauer-Regeneration hat mit der Zeitfahr-Eignung fast nichts zu tun (Korrelation 0,06). Stamina zählt dort laut Matrix nur 15 %, und der Code vermerkt, dass Stamina im Zeitfahren schon einmal überzeichnet war. **Jede neue Ausdauer-Wirkung muss deshalb an anderer Stelle Stamina-Wirkung herausnehmen** (zum Beispiel beim Stehvermögen in der zweiten Rennhälfte), sonst kippt die Pp-Abweichung. Das gehört in den Bauauftrag.

### 2.3 Anzeige

- Transfermarkt, Profil, Kaderliste: „Regeneration 46“, darunter klein „Leben 64 · Ausdauer 28“. Nur Zahlen, keine Notenstufe daneben.
- In der Arena zeigt das HUD den Wert der Disziplin (gezeigt = gebucht, dieselbe Funktion wie die Rechnung).
- Scouting-Nebel: Der Wert hängt an Attributen. Sind die verdeckt, ist auch die Regeneration verdeckt (Bereich statt Zahl, nie „~Zahl“). Sortieren und Filtern verraten nichts.

## 3. Ausdauer auf der Bahn (zuerst Rundfahrt)

Ziel nach Chris: Nicht alle kommen problemlos durch. Manche brechen ein, manche schaffen es gerade, manche sparen zu viel und fallen zurück.

### 3.1 Übertrag zwischen den Etappen

```
Erholquote      = 40 % + 0,6 × Ausdauer-Regeneration der Disziplin / 100     (geklemmt 50 bis 90 %)
Startkraft neu  = Rest im Ziel + (100 % − Rest im Ziel) × Erholquote         (mindestens 55 %)
```

| Lage im Ziel | schwache Regeneration (35) | mittlere (55) | starke (75) |
|---|---|---|---|
| leer (0 % Rest) | 61 % | 73 % | 85 % |
| knapp (10 % Rest) | 65 % | 76 % | 87 % |
| gespart (25 % Rest) | 71 % | 80 % | 89 % |

Niemand startet unter 55 %, die meisten zwischen 65 und 88 %. Wer spart, wird belohnt, aber nicht 1:1 (aus 25 Punkten mehr im Ziel werden rund 4 bis 10 Punkte mehr am nächsten Start). Die Etappentafel zeigt je Fahrer die Startkraft der nächsten Etappe als Balken.

### 3.2 Einteilung und Angriff (zusammen mit Rundfahrt-Schritt „Angriffe und Typen“)

Heute gehen alle zwölf einmal leer. Das ist Grundrauschen statt Drama. Vorschlag:

- **Einteilung:** Jede Figur plant ihr Tempo so, dass die Startkraft bis ins Ziel reichen soll. Wie genau der Plan sitzt, kommt aus Intelligence (im Zeitfahren Gewicht 18): Kluge treffen den Punkt, weniger Kluge verschätzen sich um bis zu etwa ±12 % in beide Richtungen. Daraus entstehen von selbst „zu früh leer“ und „zu viel gespart“.
- **Angriff (Ausreißversuch):** kostet den erhöhten Verbrauch der Rundfahrt-Regel. Eine Figur greift nur an, wenn ihre Rechnung „Kraft jetzt gegen Rest der Strecke“ aufgeht. Mutige Persönlichkeiten rechnen knapper, vorsichtige mit Polster.
- **Drei sichtbare Ausgänge**, jeweils mit Einblender und Kommentarzeile: „bricht ein“ (gibt es schon), „rettet sich ins Ziel“ (unter 10 % Rest), „hatte noch Körner“ (über 25 % Rest und Platz verloren).
- **Zielgröße für die Abnahme:** je Etappe 15 bis 30 % Einbrüche statt 100 %, je Etappe ein bis drei Fahrer mit „zu viel gespart“.

Später übertragbar auf Staffel, Climbing, Spurt, Takeshi (alle haben denselben Kraftvorrat).

## 4. Regeneration und Puste im Kampf (zuerst TDM, Format Respawn)

- **Lebens-Regeneration gilt immer, aber langsam** (Chris, 15.12., kein Deckel): je Sekunde **0,2 % + 0,3 % × Lebens-Regeneration der Disziplin / 100** des Maximallebens, also 0,2 bis 0,5 % je Sekunde. **Außerhalb des Gefechts** (3 Sekunden nicht getroffen worden) **doppelt**, also 0,4 bis 1,0 % je Sekunde.
- **Warum nicht 1 % je Sekunde im Gefecht:** Ein einzelner Angreifer macht im Schnitt rund 3 % Leben je Sekunde. Bei 1 % Regeneration würde jede Ausschaltung etwa anderthalbmal so lange dauern, und es gäbe rund ein Drittel weniger Ausschaltungen. Bei 0,2 bis 0,5 % sind es etwa 10 % weniger, das bleibt im Rahmen.
- **Bleiben Heiler wichtig? Ja.** Ein Heiler heilt nach Chris' Regel im selben Maß, wie er Schaden machen würde, also rund 3 % je Sekunde an einem Ziel. Das ist sechs- bis fünfzehnmal so viel wie die Regeneration im Gefecht und drei- bis siebenmal so viel wie in Ruhe. Verschnaufen hilft, ersetzt den Heiler aber nicht.
- **Warum sich Rückzug im Respawn-Format lohnt:** Eine Ausschaltung ist ein Punkt für den Gegner. Wer sich mit 20 % zurückzieht, verweigert diesen Punkt. Allein ist er nach 20 Sekunden Ruhe bei 28 bis 40 %, beim Heiler nach derselben Zeit wieder fast voll.
- **Puste im Kampf** (ersetzt die heutige starre Regel „ab Takt 10 lässt die Wucht nach“): Vorrat 100. Schlag oder Schuss kostet 4, Sprint oder Flucht 6, normales Laufen 2 je Takt. In Ruhe kommen je Takt 4 + 8 × Ausdauer-Regeneration / 100 zurück. Unter 30 Puste: Wucht und Lauftempo je −25 %. Niemand wird hilflos.
- **Fernkämpfer sind nicht übermächtig:** Wer zielt und schießt, steht (höchstens 30 % Bewegung in diesem Takt). Er kann aufhören zu schießen und weglaufen oder sich neu aufstellen, macht dann aber keinen Schaden und verbraucht Puste. Im direkten Nahkampf schießt er mit −40 % Schaden.

## 5. Tags aus dem Bild

`data/generated/kampfrollen.json` bekommt zwei Felder dazu. Sichtung wie beim ersten Mal über die Portraits, mit „sicher: ja/nein“, Chris korrigiert.

| Feld | Werte | Regel für die Sichtung |
|---|---|---|
| `ruestung` (neu) | keine, leicht, mittel, schwer | Was man sieht. Getragene und natürliche Rüstung zählen gleich: Stoff und Haut = keine, Leder, Fell, dicke Haut = leicht, Kette, Schuppen, Chitin = mittel, Platte, Stein, Metallkörper = schwer. |
| `element` (neu, nur Rolle Magie, Heiler und Waffe Stab oder Zauber, rund 260 Figuren) | feuer, eis, blitz, gift, schatten, licht, arkan | Nach Bild und Name. Zunächst nur für das Bild des Zaubers (Abschnitt 8), später für Resistenzen. |
| `waffe` (vorhanden) | 17 Arten, neu dazu **armbrust** | Die 10 Bogen- und 23 Schusswaffen-Figuren einmal nachsehen. |

**Durchdringung kommt aus der Waffe, nicht aus einem eigenen Tag:**

| Durchdringung | Waffen |
|---|---|
| 0 (stumpf, leicht) | Fäuste, Peitsche, Instrument |
| 1 | Klauen, Dolch, Schwert, Bogen, Schild, Stab als Schlagwaffe |
| 2 | Speer, Axt, Sense, Schusswaffe, Zauber |
| 3 (bricht Rüstung) | Hammer, Keule, Armbrust, Kanone |

**Assassinen-Regel (Hinterhalt):** Greift ein Assassine jemanden an, der gerade ein anderes Ziel hat, zählt seine Durchdringung als 3, egal mit welcher Waffe. Von vorn bleibt der Dolch ein Messerchen. Das ist Chris' „Rogues kommen besser durch“.

Vorgehen nach der Probe-vor-Masse-Regel: erst 30 Figuren (aktive Kader der menschlichen Teams zuerst), Sichtung durch PM und Chris, dann der Rest.

## 6. Rüstung gegen Durchdringung

### 6.1 Die eine Tabelle

```
Rüstungsstufe R:  keine 0, leicht 1, mittel 2, schwer 3
Rohwert = 1 − 0,12 × max(0, R − D)
Schaden = Grundschaden × Tabellenwert        (Tabellenwert = Rohwert, doppelt ausgeglichen, siehe 6.2)
```

| Angreifer gegen Rüstung | keine | leicht | mittel | schwer |
|---|---|---|---|---|
| Fäuste (D0) | 1,12 | 1,01 | 0,94 | 0,90 |
| Dolch, Schwert, Bogen (D1) | 1,01 | 1,04 | 0,98 | 0,96 |
| Axt, Speer, Zauber (D2) | 0,95 | 0,97 | 1,04 | 1,05 |
| Hammer, Armbrust (D3), Assassine im Hinterhalt | 0,93 | 0,95 | 1,02 | 1,17 |

Leichte Waffen sind gegen Ungepanzerte am besten und prallen an Platte ab. Schwere Waffen brechen Platte und sind gegen Ungepanzerte etwas verschenkt. An schwerer Rüstung macht eine Armbrust rund 30 % mehr als eine Faust (1,17 gegen 0,90).

### 6.2 Nullsummen-Regel (damit nichts übermächtig wird)

- **Rüstung kostet nichts extra** (Chris, 15.12.): Sie gehört zum Charakter und steckt schon in seinen Werten. Kein Abzug bei Tempo oder Puste.
- **Doppelt ausgeglichene Tabelle:** Die Tabelle wird nach der Sichtung aus der echten Verteilung so gerechnet, dass **jede Waffenklasse im Schnitt genau 1,00 austeilt und jede Rüstungsklasse im Schnitt genau 1,00 einsteckt**. Damit ist keine Rüstungs- und keine Waffenklasse insgesamt besser. Die Zahlen oben gelten für eine angenommene Rüstungsverteilung (25 % keine, 30 % leicht, 30 % mittel, 15 % schwer) und die heutige Waffenverteilung.
- **Heiler-Kombination:** Weil schwere Rüstung im Schnitt nicht weniger Schaden bekommt, wird ein Heiler dahinter nicht stärker als hinter jedem anderen. In der Nachher-Messung wird das Paar trotzdem eigens geprüft.
- Tags geben also nie rohe Stärke, sie verschieben nur, **gegen wen** eine Figur gut ist.

### 6.3 Taumeln (kurzer Stun)

Ein Treffer mit Durchdringung 3 (Hammer, Keule, Armbrust, Kanone, Assassine im Hinterhalt) lässt das Ziel mit 12 % Chance taumeln: Es verliert seine nächste Aktion (ein Takt, rund 2,5 Sekunden). Danach ist es vier Takte lang immun, damit niemand dauerhaft festgenagelt wird. Im Bild: vorhandene Treffer-Pose, Sterne über dem Kopf, Einblender „taumelt“, Kamera hält kurz drauf. Keine neue Figuren-Animation nötig.

### 6.4 Lauftempo im Kampf

Entscheidung Chris, 15.12.: **Das Lauftempo kommt nicht aus der Rüstung.** Sie gehört zum Charakter und steckt schon in seinen Werten. Das Tempo kommt aus dem Charakter selbst: Grundtempo wie heute, dazu eine kleine Spanne aus dem Speed-Attribut (Speed 1 etwa −10 %, Speed 99 etwa +10 %) und der Zustand (Puste, Schießen).

Hinweis für den Bau: Die TDM-Matrix führt Speed mit 0. Die Spanne bleibt deshalb klein, braucht eine dokumentierte Sonderregel auf tieferer Ebene (Muster `spiel-eignung-overrides.ts`) und wird in der Schlussmessung geprüft. Sehr langsame Figuren wie der Lava Golem verlieren dadurch etwas gegenüber ihrer Eignung, schnelle gewinnen etwas.

## 7. Die Figuren müssen es können (Top-Prio)

Gebaut wird auf der bestehenden Zielwahl: Jede Figur bewertet jeden Takt ihre Möglichkeiten mit Punkten und nimmt die beste. Neu sind nicht nur Ziele, sondern auch „zurückziehen“, „Abstand halten“, „zum Heiler“ als Möglichkeiten. **Klugheit** (im TDM Intelligence und Awareness) bestimmt, wie oft die Figur wirklich die beste nimmt. **Persönlichkeit** verschiebt die Schwellen.

| Nr. | Regel | Woran man es sieht |
|---|---|---|
| V1 | **Abstand nach Rolle** (in P8a schon gebaut): Nahkämpfer gehen vorn rein, Fernkämpfer und Magier bleiben auf Schussweite, Heiler hinter den eigenen Leuten. | Kein Knäuel, eine erkennbare Linie. |
| V2 | **Erreichbarkeit** (in P8a nur in einfacher Form, hier ausbauen): „Komme ich in drei Takten ran?“ Wenn nicht (Ziel flieht, ich bin zu langsam), sinkt dieses Ziel stark im Wert. | Der Golem lässt von der Schützin ab und nimmt den Nächsten. Einblender „wechselt Ziel“. |
| V3 | **Passt meine Waffe?** Ziele, an deren Rüstung ich abpralle, werden abgewertet, passende aufgewertet. | Der Faustkämpfer sucht sich den Ungepanzerten, die Armbrust den Gepanzerten. |
| V4 | **Rollen-Neigung, kein Zwang:** Assassinen und Schleicher neigen dazu, Fernkämpfer, Magier und Heiler zu jagen, bevorzugt solche, die gerade woanders hinschauen. Ob sie es tun, entscheidet die Lage (siehe 7.1). | Mal umläuft einer die Front, mal steht derselbe in der Lücke. |
| V5 | **Rückzug:** Unter 35 % Leben (mutig 25 %, vorsichtig 45 %) zieht sich die Figur zurück, zum eigenen Heiler, wenn es einen gibt, sonst weg vom Gegner. Sie kommt wieder, sobald die Lage es hergibt (mehr Leben, Mitspieler in Not, Gegner geschwächt). | Einblender „zieht sich zurück“, Lebensbalken füllt sich. |
| V6 | **Ausweichen für Fernkämpfer:** Kommt ein Nahkämpfer auf zwei Takte heran, hört die Figur auf zu schießen und stellt sich neu auf, wenn sie schneller ist. Sonst schießt sie weiter oder wechselt das Ziel. | Die Schützin weicht dem Golem aus. |

### 7.1 Wer macht was? Laufende Entscheidung statt fester Verteilung (Chris, 15.12.)

Es gibt **keine Quoten und keine festen Aufgaben**. Vorgegeben sind nur Tendenzen. Jede Figur bewertet in jedem Takt neu, was die Lage gerade braucht, und nimmt das, was für sie den höchsten Nutzen hat. Ein Team voller Ninjas stellt sich deshalb von selbst auf, wenn es nötig wird, und jagt geschlossen, wenn niemand die eigenen Leute bedroht.

**Die Möglichkeiten jeder Figur in jedem Takt:** Lücke in der Front schließen, einen bestimmten Gegner angreifen, die hintere Reihe des Gegners jagen, einen bedrohten Mitspieler schützen, Abstand halten und schießen oder heilen, zurückziehen.

**Die Bewertung:**

```
Nutzen = Lage × Neigung + Beziehung + Dranbleiben − Risiko
```

| Teil | Bedeutung | Woher |
|---|---|---|
| **Lage** (0 bis 1) | Wie sehr braucht die Situation das gerade? Lücke in der Front: wie viele Gegner laufen ungehindert auf die eigenen Schützen und Heiler zu. Jagdchance: steht die hintere Reihe des Gegners ungedeckt, und komme ich in drei Takten hin. Schutz: wird ein Mitspieler gerade angegangen. Rückzug: wie wenig Leben habe ich, ist ein Heiler nah, bin ich in Unterzahl. | aus dem Spielfeld, jeden Takt neu |
| **Neigung** (etwa 0,5 bis 1,5) | Wie gern macht diese Figur das? Reines Gewicht, kein Schalter. | Persönlichkeit (`leitePers`: Bollwerk, Beschützer, Duellant, Draufgänger, Opportunist, Schleicher), Robustheit (Lebenspunkte plus Rüstung), Kampfrolle und Waffe aus dem Bild, Slot aus der Aufstellung des Managers |
| **Beziehung** (höchstens ±0,3) | Freund in Gefahr zieht an, ein Rivale als Ziel zieht an. | siehe unten |
| **Dranbleiben** (+0,15) | Kleiner Bonus für das, was die Figur schon tut. Verhindert Flackern. | laufende Handlung |
| **Risiko** | Erwarteter Schaden auf dem Weg dorthin. Mutige ziehen wenig ab, Vorsichtige viel. | Abstand, Gegner am Weg, Persönlichkeit |

- **Die Figuren sehen einander.** Schließt einer die Lücke, sinkt die Lage „Lücke“ sofort für alle anderen. Reihum entscheidet zuerst, wer am stärksten zu etwas neigt, die Nächsten sehen das schon. So entsteht die Aufteilung aus der Situation und ändert sich mit ihr.
- **Klugheit** (im TDM Intelligence und Awareness) bestimmt, wie genau eine Figur die Lage einschätzt. Kluge lesen sie richtig, weniger Kluge verschätzen sich sichtbar. Kein Würfel entscheidet, was richtig wäre.
- **Der Manager steuert mit**, ohne etwas Neues einzustellen: Der Slot, in den er eine Figur stellt, verschiebt ihre Neigung leicht. Für KI-Teams gilt dasselbe.
- Auch die Zahlen in V1 bis V6 (zum Beispiel Rückzug ab etwa 35 % Leben) sind solche Tendenzen in derselben Bewertung, keine harten Schwellen.
- Es ist reine Entscheidung: Niemand wird stärker oder schwächer, die Figuren handeln nur anders.

**Beispiel 1: derselbe Ninja (Schleicher, Dolch, leichte Rüstung) in drei Lagen**

| Lage auf dem Feld | Lücke schließen | Jagen | Zurückziehen | Er tut |
|---|---|---|---|---|
| Zwei robuste Mitspieler halten die Front, der gegnerische Schütze steht frei. | 0,1 × 0,7 = 0,07 | 0,9 × 1,4 = 1,26 | 0,0 | **jagt den Schützen** |
| Team aus sechs Ninjas, niemand steht vorn, zwei Gegner laufen auf den eigenen Heiler zu. Der Schütze steht hinter der gegnerischen Linie. | 0,9 × 0,7 = 0,63 | 0,4 × 1,4 − 0,2 Risiko = 0,36 | 0,1 | **stellt sich in die Lücke** |
| Er steht vorn und hat nur noch 30 % Leben. | 0,6 × 0,7 = 0,42 | 0,2 | 0,7 × 1,3 = 0,91 | **zieht sich zurück**, die Lücke wächst, ein anderer rückt nach |

In der zweiten Lage entscheiden die Ninjas mit den meisten Lebenspunkten zuerst (höhere Neigung zur Front). Sobald die Gegner gebunden sind, fällt „Lücke“ für die übrigen auf etwa 0,2, und sie gehen jagen. Wie viele vorn stehen, hängt also davon ab, wie viele Gegner anlaufen, nicht von einer Quote.

**Beispiel 2: Lava Golem (robust, schwere Rüstung, hält von Haus aus die Linie) in drei Lagen**

| Lage auf dem Feld | Linie halten | Beste andere Möglichkeit | Er tut |
|---|---|---|---|
| Gegnerische Nahkämpfer drücken auf die eigene Bogenschützin. | 0,6 × 1,5 = 0,90 | jagen: 0,3 × 0,6 = 0,18 | **hält die Linie** |
| Der Gegner hat nur noch Fernkämpfer, niemand läuft an. | 0,0 | jagen: 0,8 × 0,6 − 0,1 Risiko = 0,38 | **marschiert auf die Fernkämpfer** |
| Wie in der ersten Zeile, aber sein Freund wird hinten von einem Assassinen angegangen. | 0,90 | Freund beschützen: 0,6 × 1,1 + 0,3 Beziehung = 0,96 | **dreht um und hilft dem Freund** |

**Freundschaften und Rivalitäten auf dem Feld**

- **Schon vorhanden:** die Beziehungsmatrix der Teams (−5 bis +5, `lib/rivalries/team-rivalries.ts`). Gegen ein verfeindetes Team ziehen die Figuren weniger Risiko ab und bleiben länger im Kampf, je stärker die Feindschaft, desto mehr.
- **Sobald Freundschaften und Rivalitäten zwischen einzelnen Spielern eingebaut sind:** Ein bedrohter Freund hebt den Nutzen „schützen“ um bis zu 0,3. Ein persönlicher Rivale als Ziel hebt den Nutzen „angreifen“ um bis zu 0,3. Im Bild: Einblender „eilt zu Hilfe“ und „hat noch eine Rechnung offen“, der Kommentar nennt die Beziehung.
- Der Deckel von 0,3 sorgt dafür, dass eine Beziehung eine knappe Entscheidung kippt, aber niemanden blind ins Verderben schickt.
- Auch das ändert nur Verhalten, keine Werte.

**Gegen Flackern:** Eine getroffene Entscheidung gilt mindestens zwei Takte.

**Sechs Prüfszenen (Pflicht vor jeder Freigabe, als Aufnahme mit Abstandsangabe):**

1. Langsamer Schwerer jagt Bogenschützin: Sie weicht aus, er wechselt das Ziel.
2. Assassine findet den gegnerischen Schützen oder Heiler.
3. Angeschlagener zieht sich zum Heiler zurück, wird geheilt, kommt wieder.
4. Faustkämpfer vor Plattenrüstung wechselt auf ein passendes Ziel.
5. Zehn Takte ohne Flackern (keine Figur wechselt jeden Takt die Meinung).
6. Team aus sechs Assassinen in zwei Lagen: Laufen Gegner auf die eigenen Leute zu, bildet sich von selbst eine Front. Läuft niemand an, jagen alle. Dieselbe Figur handelt in beiden Lagen verschieden.

Besteht eine Szene nicht, geht der Schritt zurück. Erst wenn das Verhalten sitzt, kommt die Rüstung dazu. Sonst bauen wir Werte, die niemand ausspielt.

## 8. Zauber, die nach Zauber aussehen

Heute schießt ein Zauberer im Bild dasselbe wie alle anderen. Vorschlag ohne neue Fähigkeiten:

- Jeder Zauberer wirft **einen kleinen Blitz in seinem Element** (Feuerblitz, Eissplitter, Funke, Giftpfeil, Schattenstachel, Lichtstrahl, Arkan-Geschoss). Klein und gerichtet, kein Flächenzauber. Einschlag in derselben Farbe.
- Gerechnet wird wie bisher (Waffe „Zauber“, Durchdringung 2). Reine Anzeige, die Wertung bewegt sich nicht.
- Bestellung: sieben Geschosse und sieben Einschläge als VFX, grob 15 bis 20 PixelLab-Generationen. VFX sind frei bestellbar. Zuerst ein einziger Feuerblitz als Stilprobe (höchstens 3 Generationen), dann Halt und Sichtung.
- Die Figuren selbst bekommen keine neuen Animationen (dafür bräuchte es Chris' Freigabe je Fall).

## 9. Vier weitere Ideen aus Rollenspielen

| Idee | Vorbild | Was sie bringt | Aufwand, Risiko | Empfehlung |
|---|---|---|---|---|
| **A. Gelegenheitsangriff:** Wer sich aus dem Nahkampf löst, kassiert einen freien Schlag. | D&D | Weglaufen kostet etwas, die Frontlinie hält wirklich, Fernkämpfer werden nicht zu stark. „Linie halten“ wird messbar für die Support-Spalte. | klein | **ja, mit der Rüstung** |
| **B. Rücken und Flanke:** Treffer von hinten oder von der Seite +15 % Schaden. | XCOM, D&D | Stellung zählt, Assassinen bekommen ihre Bühne, gut sichtbar. | mittel (braucht Blickrichtung im Gefecht) | später, nach den Prüfszenen |
| **C. Drei kleine Zustände:** Taumeln (schwere Treffer), **Bluten** (Dolch, Klauen: stoppt die natürliche Regeneration für vier Takte), Verlangsamt (Eis-Zauber). | fast jedes Rollenspiel | Leichte Waffen bekommen eine Aufgabe gegen dicke Regenerierer, Elemente fühlen sich verschieden an. Höchstens drei Zustände, jeder mit eigenem Symbol. | mittel, Balance-Risiko | Taumeln jetzt, Bluten nach der Nachher-Messung, Verlangsamt mit den Resistenzen |
| **D. Team-Ansage:** Der Manager ruft einmal je Spiel „Alle auf den Heiler“, „Linie halten“ oder „Rückzug“. | Teamfight Manager, Football Manager | Der Spieler greift ein, ohne Werte zu ändern (Bibel: zwei bis drei Eingriffe, nur Verhalten). Passt zum TDM-Schritt „Eingriffe“. | mittel, Mehrspieler und KI müssen es auch nutzen | ja, als eigener späterer Schritt |

**Bewusst nicht:** Mana und Fähigkeiten-Leisten, Talentbäume, Ausrüstungs-Gegenstände zum Anlegen, kritische Treffer als eigener Wert, Resistenz-Tabellen im ersten Schritt. Das wäre für 1 von 20 Disziplinen zu tief.

## 10. Drei Pakete zum Zusammenstellen

**Entschieden (Chris, 15.12.): Paket „Empfehlung“ (mittel).** „Voll“ wäre für ihn noch größer gedacht (mit Interaktion und allen möglichen Systemen) und kommt erst später.

| Paket | Inhalt | Wirkung |
|---|---|---|
| **Schlank** | Regeneration (Anzeige, Übertrag Rundfahrt, Erholung im Kampf), Verhaltensregeln V1, V2, V5, V6, Zauber-Bild | Rückzug und Ausdauer zählen, keine Rüstung |
| **Empfehlung** | Schlank + Tags + Rüstung und Durchdringung + Taumeln + V3, V4 + Idee A | Chris' Beispiele (Assassine, Armbrust, Messerchen gegen Platte) funktionieren sichtbar |
| **Voll** | Empfehlung + Ideen B, C, D, später Resistenzen (Lava Golem feuerfest) | meiste Tiefe, zwei weitere Messrunden |

In einem Satz: **Schlank** heißt Ausdauer, Regeneration und kluge Figuren, aber noch keine Rüstung. **Empfehlung** nimmt die Rüstung mit Durchdringung, das Taumeln und „Weglaufen aus dem Nahkampf kostet einen Schlag“ dazu. **Voll** nimmt außerdem Flanke, Bluten, Team-Ansage und später Resistenzen dazu. Die Frage ist nur, wie weit wir jetzt bauen.

Jede Zeile ist einzeln wählbar. Die Reihenfolge in Abschnitt 13 lässt nach jedem Schritt einen sauberen Halt zu.

## 11. Transfermarkt und KI-Einkauf

- **Anzeige am Markt und im Profil:** Rolle, Waffe, Rüstung, Element als kleine Symbole in einer Zeile, dazu Regeneration als Zahl. Das ist keine Vertragsrolle (die bleibt verboten), nur das, was man am Bild ohnehin sieht.
- **KI-Einkauf nach Tags: Empfehlung nicht bauen.** Die KI kauft weiter nach Eignung. Erst wenn die Praxis zeigt, dass KI-Teams einseitig werden (zum Beispiel kein einziger Fernkämpfer), käme ein winziger Zusatz: höchstens 2 % Aufschlag auf den Kaufwunsch, und nur, wenn dem Team eine Rolle ganz fehlt.

## 12. Mess-Plan (nur Plan, gemessen wird erst nach Chris' Ja)

Es gilt Chris' Regel vom 15.12.: Features zuerst bauen, gemessen wird am Ende. Die Vorher-Messung M0 ist die eine Ausnahme, die Chris selbst genannt hat (Vorher und Nachher um den Rüstungs-Umbau). Auch sie läuft erst nach seinem Ja. Bis dahin bleiben alle Wertungs-Scheiben hinter ihrem Stempel im Spiel aus.

| Punkt | Wann | Was |
|---|---|---|
| **M0 Vorher** | nach Regeneration und Verhalten, direkt vor der Rüstung. Die Tags sind dann schon gesichtet, damit man die alte Welt nach den neuen Gruppen auswerten kann. | alles unten |
| **M1 Nachher** | nach Rüstung, Durchdringung, Taumeln, Gelegenheitsangriff | dasselbe, gleiche Saat, gleiche Kader |
| M2 | später, nach Resistenzen und Bluten | dasselbe |

**Kennzahlen TDM (Respawn):**

- Pflicht wie immer: rho je Spiel gegen reine Eignung (Schranke 0,75, zuletzt 0,94), Pp-Abweichung je Kadergröße 2 bis 6 (höchstens 25, zuletzt 10 bis 21), Dauer.
- **Neu, Bilanz je Gruppe:** mittlere Leistung minus Erwartung aus der Eignung, getrennt nach Rolle, Waffenklasse (D0 bis D3), Rüstungsklasse und Regenerations-Drittel. Ziel: jede Gruppe innerhalb ±0,25 PP (ein Top-Spieler liegt um 5 PP). Dazu das Paar „schwere Rüstung plus Heiler im Team“.
- **Verhalten:** Rückzüge je Spiel und wie viele gelingen, Zielwechsel, Heilungen, Taumeln, Ausschaltungen je Spiel (soll sich um höchstens ±15 % bewegen).

Rahmen wie bei der Respawn-Messung: 48 Spiele, zwei Saatstämme, 32 KI-Teams, symmetrische Sonde. Rechenzeit je Messpunkt grob 45 bis 60 Minuten.

**Kennzahlen Bahn (in der Rundfahrt-Abnahme):** Anteil Einbrüche je Etappe (Ziel 15 bis 30 %), Anteil „zu viel gespart“, Verteilung der Startkraft in Etappe 2 und 3 (Ziel 60 bis 90 %), Stamina-Anteil in der Pp-Messung (Matrix 15).

## 13. Bauscheiben (je ein PR, Bau durch Sonnet, Wertungs-PRs mit Stempel, Rückweg und Opus-Review)

Reihenfolge nach Chris' Vorgabe „erst Zeitfahren, dann TDM“. Eine Arena, ein Thread.

| Scheibe | Inhalt | Art |
|---|---|---|
| A1 | Wert Regeneration rechnen und anzeigen (Profil, Markt, Kaderliste, Nebel) | nur Anzeige |
| A2 | Übertrag zwischen den Etappen, Startkraft an der Etappentafel | Wertung, Stempel `ausdauerHaushalt`, Rückweg `OLY_AUSDAUER_HAUSHALT=alt` |
| A3 | Einteilung, Angriff, drei Ausgänge (im Rundfahrt-Schritt Angriffe), Stamina an anderer Stelle zurücknehmen | Wertung |
| K1 | Tags sichten: Rüstung, Element, Armbrust. Probe 30, Halt, dann alle. Symbole am Markt. | Daten und Anzeige |
| K2 | Verhalten V2 ausbauen, V6 Ausweichen, „wer schießt, steht“, laufende Nutzen-Bewertung mit Team-Beziehungen (7.1), Prüfszenen 1, 5 und 6. Baut auf P8a (PR #2290, V1 ist dort schon drin) auf, im TDM-Plan Schritt P8c. | Wertung, Stempel `kampfLeicht`, Rückweg `OLY_KAMPF_LEICHT=alt` |
| K3 | Erholung, Puste, Heilung im gerechneten Gefecht, Rückzug V5, Prüfszene 3. Zusammen mit TDM-Schritt P8b. | Wertung |
| M0 | Vorher-Messung | nach Chris' Ja |
| K4 | Rüstung, Durchdringung, Taumeln, V3, V4, Gelegenheitsangriff, Prüfszenen 2 und 4 | Wertung |
| M1 | Nachher-Messung, Tabelle aus der echten Verteilung neu ausgleichen | nach Chris' Ja |
| K5 | Zauber-Bild je Element (Stilprobe, Halt, dann Rest) | nur Anzeige |
| später (nicht im gewählten Paket) | Bluten, Flanke, Team-Ansage, Resistenzen, Übernahme in Mini-DM und Battlefield | einzeln |

Das alte TDM-Format (Best of 3) bleibt unberührt.

**Stand K1 (15.12., alle 787 Figuren gesichtet):** Die Datei `data/generated/kampfrollen.json` hat die Listen `ruestungen` und `elemente`, die Waffe `armbrust` und je Figur `ruestung`, bei Zauberern `element`, dazu `tagsSicher` (false = nach Bild geschätzt, bitte prüfen; ein Wert für Rüstung und Element zusammen). Verteilung: keine 276, leicht 203, mittel 178, schwer 130; 271 Zauberer mit Element (arkan 68, licht 63, schatten 58, eis 27, gift 22, feuer 22, blitz 12); 272 von 787 Figuren sind unsicher. Armbrust-Nachsicht: bei allen 33 Bogen- und Schusswaffen-Figuren ist keine Armbrust zu sehen, die Waffe bleibt vorerst niemandem zugewiesen. Stand abfragen: `node scripts/generiere-kampfrollen.mjs --status`. Die Prüfung in `ladeKampfrollen` und `tests/arena-kern-kampfrollen.test.ts` sichert Listen, Pflichtfeld `tagsSicher` und „Element nur bei Zauberern“. Der Motor liest die Felder noch nicht (Modul 20-01 und Fingerabdruck bleiben unverändert, kein Stempel nötig). Offen: Sichtung durch PM und Chris (Kontaktbögen mit Grenzfällen unter `/mnt/project-files/kampf-k1/`), Symbole am Markt (Abschnitt 11, eigener Schritt).

**Stand K4 (16.12., Rüstung, Durchdringung, Taumeln, Selbstheilung im TDM-Respawn, Stempel `kampfLeicht`, Standard AUS):** Gebaut ist der Kern von K4 plus die Selbstheilung aus K3; Verhalten (V2 bis V6, Gelegenheitsangriff, Prüfszenen) und der Puste-Haushalt sind NICHT gebaut und bleiben für K2/K3. Regel im Spielstand `seasonState.kampfLeicht` (`lib/resolve/kampf-leicht.ts`), Umschlag `formatByDisciplineId.kampfLeicht="an"` nur für TDM, Eingabe-Hash nur unter „an“, Schalter `OLY_KAMPF_LEICHT=neu` (leer = aus, `aus-sofort` Notbremse), neues Spiel ab Saison 1, laufender Spielstand ab Saisonwechsel, Messhebel `window.__arena.kampfLeicht("an"|"aus"|null)`. Motor in `82-02`: Rüstungsstufe je Figur steht als `KAMPFRUESTUNG` im erzeugten Block von `20-01` (aus `kampfrollen.json`, wertungsrelevant, daher außerhalb des Hash-Aus-Bereichs), Durchdringung aus der Waffe (`KL_D_WAFFE`), Assassine im Hinterhalt (Ziel hat gerade ein anderes Ziel) zählt D3. Die doppelt ausgeglichene Tabelle (Sinkhorn über die echte Verteilung der 787 Figuren, jede Klasse im Schnitt 1,000) steht als `KL_TABELLE`: Fäuste 1,103 / 0,993 / 0,927 / 0,893, D1 1,006 / 1,030 / 0,979 / 0,967, D2 0,954 / 0,976 / 1,054 / 1,061, D3 0,931 / 0,953 / 1,030 / 1,178 (gegen keine / leicht / mittel / schwer). Wächter `tests/kampf-leicht-k4.test.ts` rechnet den Ausgleich gegen die Datei nach; werden Tags in `kampfrollen.json` korrigiert, wird er rot und die Tabelle muss neu ausgeglichen werden. Taumeln: Treffer mit D3, der nicht ausschaltet, 12 % (Zwecknummer 26), das Ziel steht im nächsten Takt still und verliert seine Aktion, danach vier Takte immun; Anzeige: Einblender „taumelt“, Stoß-Strich, Feed-Zeile. Selbstheilung: je Takt (2,5 s) `(0,2 % + 0,3 % × Lebens-Regeneration/100) × Max-Leben × 2,5`, doppelt, wenn die Figur seit mehr als einem Takt nicht getroffen wurde; Lebens-Regeneration nach Abschnitt 2 mit Matrix-Ersatz (Will wird im TDM durch die Eignung ersetzt); eine Sammel-Meldung `regen` je Takt, die Lebensleiste steigt. Nicht umgesetzt: Rüstung als Symbol am Markt, Kamera-Halt auf dem Taumeln (es hängt an der Wichtigkeit 4), Bluten, Flanke, Mini-DM und Battlefield. Fingerabdruck unverändert (Stempel aus), keine Messung gelaufen.

## 14. Beispiele an drei echten Figuren

Tags nach Sichtung der Portraits (Rüstung und Element sind Vorschläge für die neue Spalte).

| | Lava Golem | Camille | Elyssa Nightclaw |
|---|---|---|---|
| Bild | Steinkoloss in Flammen | vermummte Bogenschützin in Leder | Echsen-Assassine mit Dolch |
| Rolle, Waffe (vorhanden) | Nahkampf, Fäuste | Fernkampf, Bogen | Assassine, Dolch, heilt (Tag) |
| Rüstung (neu) | **schwer** (Stein) | **leicht** | **leicht** |
| Element (neu) | Feuer (erst für Resistenzen) | keines | keines |
| Health / Stamina / Will / Determination | 99 / 29 / 35 / 21 | 43 / 34 / 10 / 49 | 45 / 38 / 53 / 50 |
| Lebens-Regeneration | **64** | **34** | **48** |
| Ausdauer-Regeneration | **28** | **34** | **45** |
| Regeneration (Anzeige) | 46 | 34 | 47 |
| Eignung TDM / Zeitfahren | 64 / 13 | 44 / 64 | 46 / 64 |
| Lebens-Regeneration im TDM | 73 | 44 | 46 |
| Regeneration je Sekunde im Gefecht / in Ruhe | 0,42 % / 0,84 % | 0,33 % / 0,66 % | 0,34 % / 0,68 % |
| Lauftempo im Kampf (aus Speed 1 / 85 / 85) | rund −10 % | rund +7 % | rund +7 % |
| Ausdauer-Regeneration im Zeitfahren | 21 | 49 | 51 |
| Erholquote zwischen Etappen | 53 % | 69 % | 71 % |

**Rundfahrt:** Camille fährt Etappe 1 zu forsch und kommt leer ins Ziel: Etappe 2 beginnt sie mit 69 %. Elyssa teilt besser ein und hat 25 % übrig, verliert dafür zwei Plätze: Sie startet mit 78 % und kann in Etappe 2 früher angreifen. Der Lava Golem bekäme nur die Untergrenze von 55 %, er gehört mit Eignung 13 aber ohnehin nicht aufs Rad.

**Kampf:** Der Golem (Fäuste, D0) macht gegen beide leicht Gerüsteten 1,01. Camilles Pfeile (D1) machen an seinem Stein 0,96, an Elyssa 1,04. Elyssas Dolch macht von vorn am Golem ebenfalls 0,96, im Hinterhalt 1,17 mit Taumel-Chance. Eine Armbrust käme am Golem auf 1,17 mit Taumel-Chance, ein Faustkämpfer nur auf 0,90.

**Die Szene aus Chris' Beispiel:** Der Golem (Speed 1, rund 16 % langsamer als sie) läuft auf Camille zu. Sie steht und schießt, bis er auf zwei Takte heran ist (V6), hört dann auf und stellt sich neu auf. Der Golem merkt nach drei Takten, dass er sie nicht erreicht (V2), und nimmt den nächsten Gegner. Camilles Pfeile bringen am Stein wenig (V3), bei sonst gleicher Lage schießt sie lieber auf einen leicht Gerüsteten. Elyssa sieht, dass zwei Robustere die Front halten und der gegnerische Heiler ungedeckt steht, umläuft die Linie und sticht ihn von hinten (V4). Wird der Golem auf 30 % heruntergeschossen, zieht er sich zurück, steht nach 20 Sekunden Ruhe wieder bei rund 47 % und entscheidet dann nach Lage, ob er wieder reingeht.

## 15. Kontakt-Check der Bibel

| Frage | Antwort |
|---|---|
| 1 Bild = Wertung | ja: jede neue Rechnung hat ein Bild (Rückzug, Taumeln, Zielwechsel, Blitz), Prüfszenen mit Abstandsprüfung |
| 2 Kontakt passend | ja: Nahkampf nur bei echter Nähe, Schuss nur in Schussweite |
| 3 Rollen sichtbar | ja: Abstand nach Rolle, Element-Blitze |
| 4 Persönlichkeit sichtbar | ja: Persönlichkeit und Beziehungen als Gewichte in jeder Entscheidung |
| 5 Dreck mit Folgen | unverändert (Schiri kommt mit dem eigenen TDM-Schritt) |
| 6 Spannung | ja: Rückzug und Rückkehr, Einbruch und „noch Körner“ |
| 7 Dauer | unverändert 4:00, Rundfahrt wie geplant |
| 8 Varianten | unverändert |
| 9 Mehrere Wege, Matrix unangetastet | ja: Matrix-Regel 2.2, Nullsummen-Regel 6.2 |

## 16. Entscheidungen von Chris (15.12.)

| Nr. | Frage | Antwort Chris |
|---|---|---|
| 1 | Lauftempo im Kampf aus der Rüstung? | **Nein.** Die Rüstung gehört zum Charakter und ist in seinen Werten schon einberechnet. Umgesetzt: kein Tempo- und kein Puste-Abzug für Rüstung, Tempo aus dem Charakter (6.2, 6.4). |
| 2 | Startkraft zwischen den Etappen 55 bis 90 %? | **Ja.** |
| 3 | Selbstheilung nur bis 70 %? | **Nein.** Regeneration gilt immer, nur langsam, kein Deckel. Umgesetzt mit 0,2 bis 0,5 % je Sekunde, in Ruhe doppelt (Abschnitt 4). Chris: „passt erstmal“. |
| 4 | Welches Paket (Schlank, Empfehlung, Voll) und welche Zusatzideen? | **Empfehlung (mittel).** Damit gebaut werden die Scheiben A1 bis A3 und K1 bis K5 samt Idee A (Gelegenheitsangriff). Die Ideen B, C (außer Taumeln) und D sowie Resistenzen bleiben für später. |
| 5 | KI kauft weiter nur nach Eignung, Tags nur als Symbole am Markt? | **Ja.** |

Dazu aus dem Verlauf: Rollen und Aufgaben nie fest verteilen, nur Tendenzen, Entscheidung je Situation (7.1). Freundschaften und Rivalitäten sollen auf dem Feld wirken (7.1).

Offen ist damit nichts mehr. Nächster Schritt ist der Bau in der Reihenfolge von Abschnitt 13, jede Scheibe in einem eigenen kurzen Thread. Eine Annahme ist noch unbestätigt: Lauftempo im Kampf mit kleiner Spanne aus dem Speed-Attribut (6.4).

## 17. Hinweise für den Bau

- Kanäle nach dem Muster `kanal(hebel, [attribute])` in `tdmKaempfer` (`arena-engine/82-02`): gewichtet automatisch mit der Matrix, Attribute mit Gewicht 0 wirken nicht. Die Regel aus 2.2 ist dasselbe Prinzip mit festen Anteilen.
- Verhalten als weitere Summanden und Möglichkeiten in `kzwWahl` und `kzwBewegen` (`arena-engine/82-01`), nach P8a auf `KZW_KOERPER` aufsetzen (Lehre von dort: Zielwechsel und Rempler hart drosseln). Eigene Würfel-Zwecknummern, damit alte Würfe sich nicht verschieben.
- Respawn-Pfad ist `tdmSchlagwechselRespawn`. Heilung existiert bisher nur im alten Echtzeit-Pfad (`52-01`) und muss ins gerechnete Gefecht.
- Bahn: Übertrag in `zfRfEtappenEnde()` (`61-12`), Vorrat `u.reserve` und `u.reserveMax` (`62-07`, `64-02`), Rennplan `u.tempo` und `u.ab` (`63-07`).
- Neue Felder an Kämpfer- und Läuferobjekten, die nur der Anzeige dienen, in eine WeakMap. Engine nur über die Module ändern, dann `node scripts/engine-zusammensetzen.mjs`.
- Jede Wertungs-Scheibe: Fingerabdruck-Soll neu schreiben und die geänderten Zeilen im PR nennen, Sicht-Wächter (Nähe, Blick, Kamera, Weg) erweitern, Mehrspieler und Delegation beachten.
- Tags erzeugen über `scripts/generiere-kampfrollen.mjs` (`--pruefen` schützt die Mischrollen-Regel).

## 18. K4-Anzeige: Taumeln sichtbar (19.12.)

Nur Anzeige und Regie, Wertung und Fingerabdruck unverändert (GESAMT e66607abe917), Stempel `kampfLeicht` bleibt aus. Code: `tdmKoerperTaumeln` und FX-Typ `taumel` in `82-02`, Zeitpunkt in `tdmRespZeitpunkt` (82-02) und `tdmRegieZeitpunkt` (82-04), Satz in `tdmRegieTexte` (82-04).
- **Rück-Ruck und Wanken:** das Ziel wird zuerst 22 Punkte vom Angreifer weggeworfen (und zurück, 0,45 Takte), dann schwingt es für 1,35 Takte breit hin und her (Beinarbeit in `tdmReplayLaufen`, WeakMap `TDM_TAUMEL_BIS`); die Rechnung hält es auf der Stelle.
- **Sterne und Schild am Kopf:** drei Sterne (3,2 s sichtbar, folgen der Figur) kreisen, links daneben ein großes Schild mit der Rüstungsstufe des Ziels (0 leer, 1 Bronze, 2 Stahl, 3 Gold, Querstriche zählen die Stufe). Größe nach `kr.fig`, Lage über `kernPunkt` minus Körperhöhe (nicht über die Iso-Diagonale: dort lag es neben dem Kopf).
- **Stoß-Strich nur bei Nähe** (höchstens 120 Punkte); Fernschüsse (nur die Kanone hat D3) zeigen ihr Geschoss, keinen Strich über das Feld.
- **Regie:** „taumelt“ mit dunklem Rand und großer Schrift (`randHell`, `gross` an der Schwebe-Karte, 82-05), Wichtigkeit 4 → 5, eigener Satz „X taumelt unter dem Schlag von Y“, Zeitpunkt unmittelbar nach dem auslösenden Schlag (vorher 0,9 des Taktes). Bei gleichzeitigem K.o. (8) an anderer Stelle gewinnt der K.o.; das Taumeln läuft dann im Regie-Fenster bzw. am Bildrand weiter.
- **Wächter:** `tests/tdm-taumeln-sicht.test.ts` (Nähe in der Rechnung: Nahkampf höchstens 100 Punkte, Fern nur mit eigenem Treffer im selben Takt; Regie-Satz und Zeitpunkt; Kamera hält mindestens 2 s). Aufnahme: `scripts/aufnahme-tdm-taumeln.mjs`.
- **Rollen-Positionen** (Fernkämpfer Abstand, Heiler hinten, Nahkämpfer vorn) sind seit P8a/P8c gebaut und wurden hier nicht angefasst.

## 19. K2: Verhalten nach Rolle (19.12.)

Chris 14.12.: Figuren stehen dynamisch nach Rolle (Fernkämpfer halten Abstand, Heiler bleiben hinten bei ihren Leuten, Nahkämpfer gehen vorn rein, kein Knäuel, sichtbar wer wen trifft). Rollen-Positionen, Front, Rückzug, Ausweichen, Abfangen, Heilen sind seit P8a bis P8f gebaut. K2 ergänzt die Entscheidung dahinter aus 7.1. **Wertung:** nur im Format Respawn und nur mit dem Stempel `kampfLeicht` ("an"; Server-Standard bis zur Schlussabnahme aus, damit gilt K2 mit K4 zusammen). Messhebel `window.__arena.tdmVerhalten("alt")` rechnet den Stand von K4 Zeichen fuer Zeichen; ohne Stempel ändert der Hebel nichts (Test). Fingerabdruck GESAMT unverändert gegenüber dem Soll (Stempel aus).

- **Halt** (`kzwEinsatz`, 82-01): eine neu getroffene Zielwahl gilt mindestens zwei Takte (`KZW_VERH.halt`); Ausnahmen: Ziel ist weg, oder der Verfolger kommt nicht heran (`nichtRan`). Dazu `bindungPlus` 0,5 in der Zielwahl für das bisherige Ziel. Messung (Node, 10 Spiele, Kaderfamilien): Kehrtwenden A-B-A binnen zwei Takten 1117 → 254, Zielwechsel je Figur und Takt 0,49 → 0,33, Wechsel mit nur einem Takt Ruhe 57 → 27 %. Der Rest sind Schutz, Rückzug und Heilen (K3, laufen nach dem Halt).
- **Wer schießt, steht** (`kzwBewegen`, Parameter `verh`): steht das Ziel zu Taktbeginn in Schussweite (Reichweite 290 minus 40), bleibt der Fernkämpfer/Magier auf seinem Platz und schießt von dort. Anteil der Fernschüsse bei höchstens 30 % Normalschritt Bewegung: 37 → 84 %. Schüsse je Spiel 78 → 84, Treffer 55 → 62 (er steht und schießt, statt zu laufen).
- **V2 Erreichbarkeit** (`kzwWahl`): Ziele, die mehr als 3 Takte weg sind (Abstand bis 86 durch Nettoschritt; ein ausweichendes Ziel zieht 140 ab), verlieren je weiterem Takt 0,6.
- **Lage-Bewertung 7.1** (`kzwEinsatz`): für Nahkämpfer und Assassinen Nutzen = Lage × Neigung + Dranbleiben − Risiko für **Lücke schließen** (gegnerischer Nahkämpfer an der eigenen Linie vorbei oder in 230 Punkten an eigenen Schützen/Heilern, den kein Mitspieler angeht; die Figuren sehen einander, wer zuerst entscheidet, senkt die Lage für den Nächsten), **Jagen** (ungedeckter Fernkämpfer/Magier/Heiler, kein gegnerischer Nahkämpfer in 170 Punkten, in drei Takten erreichbar; die Lage sinkt, wenn die Lücke offen ist) und die bisherige Zielwahl (**Front**). Neigungen aus `leitePers` in `KZW_VERH.neigung`, Assassinen ×1,1 zur Jagd. Anzeige: das bestehende Ereignis `zielwechsel` (gedrosselt, höchstens eine Meldung je 5 Takte).
- **Prüfszenen:** 5 (zehn Takte ohne Flackern) und 6 (fünf Assassinen und ein Heiler: laufen Gegner auf den Heiler zu, jagen die Assassinen in 61 % der Zielwahl-Takte die Hinterreihe, vorher 71 %; läuft niemand an, in 100 %) mit `scripts/messe-tdm-verhalten-k2.mjs [--szene gemischt|assassinen] [--verhalten alt|neu]`. Szene 1 (langsamer Schwerer gegen Bogenschützin) fehlt: alle Figuren haben im TDM dasselbe Lauftempo (die Speed-Spanne aus 6.4 ist unbestätigt und braucht eine Sonderregel in der Eignung), Szenen 2, 3 und 4 gehören zu K3/K4.
- **Wächter:** `tests/tdm-verhalten-k2.test.ts`. Aufnahme: `scripts/aufnahme-tdm-verhalten-k2.mjs <ordner> [--funde=steht,jagd,luecke] [--je=1]` (statische Seite, Funde aus Rollen und Orten, Protokoll `k2.json`).
- **Nicht gemessen** (Chris: messen erst ab 90 %): rho, Pp-Abweichung, Dauer. Stelle für die Schlussmessung: Ausschaltungen je Spiel (Node 38 → 36), Fernkämpfer-Anteil an Impact.

## 20. K3: Puste und Rückzug (19.12.)

Gebaut auf K2 (PR #2620), gleiche Bedingungen: nur Format Respawn, nur mit dem Stempel `kampfLeicht` ("an"; Server-Standard bis zur Schlussabnahme aus), Messhebel `window.__arena.tdmPuste("alt")` rechnet den Stand von K2 Zeichen für Zeichen. Fingerabdruck GESAMT unverändert gegenüber dem Soll (`e66607abe917`, Stempel aus). Alle Zahlen in `KZW_PUSTE` (82-01).

- **Puste** (Abschnitt 4, 82-02 `kpZ`): Vorrat 100, je Figur und Leben (Rückkehr = voll). Kosten je Takt: Schlag, Schuss oder Heilen 4, Sprint oder Flucht 6 (Rückzug, Ausweichen, Lücke/Jagd mit vollem Schritt), normales Laufen (mehr als 30 % des Schritts) 2. Erholung je Takt 4 + 8 × Ausdauer-Regeneration / 100; in Ruhe voll, **mitten im Kampf nur 10 %** davon (`kampfErholung`). Abweichung vom Konzept: ohne Kampf-Erholung kam Stamina im Dauerkampf nie zum Zug, und mit 40 % wurde die Puste nie knapp (Messung: 0 Meldungen). Unter 30 Puste: Wucht und Lauftempo je −25 %; wieder „bei Atem“ ab 50.
- **Matrix:** Ausdauer-Regeneration = 50 % Stamina + 30 % Determination + 20 % Will; Will gewichtet die TDM-Matrix mit 0, dort steht die Eignung (`kpAusdauerRegen`, wie bei der Lebens-Regeneration). Die alte starre Regel (`muede`: Wucht lässt ab Takt 10 nach, Stamina-Kanal) **entfällt unter K3**: die Stamina-Wirkung zieht von dort in die Puste um und verdoppelt sich nicht.
- **Rückzug V5** (82-01 `kzwRueckzug`): Schwelle je Persönlichkeit statt fest 35 %: Draufgänger 25, Duellant 28, Bollwerk 30, Beschützer 35, Opportunist 40, Schleicher 45 % Leben; Rückkehr ab 60 % oder nach 8 Takten, danach 10 Takte Pause (P8c). **Mit Heiler** wie bisher zu ihm, **ohne Heiler weg vom nächsten Gegner** (nur wenn der Gegner höchstens 300 Punkte entfernt ist; 230 Punkte, am Feldrand an der Kante entlang). Wer flieht, schlägt nicht und deckt niemanden.
- **Verfolger:** Wer einen Fliehenden angeht, läuft an dessen alten Ort (er holt ihn nicht ein, ein Nahkampf-Schlag scheitert an der 2-m-Regel); ein Ziel im Rückzug zählt in V2 (Erreichbarkeit) wie ein ausweichendes. Messung (234 Rückzüge ohne Heiler): in nur 2 % der Rückzug-Takte trifft ein Nahkämpfer den Fliehenden, in den fünf Folgetakten 5 %; Fernkämpfer, Magier und Heiler treffen weiter.
- **Anzeige** (jede gerechnete Aktion sichtbar, Akteur und Ziel zusammen im Bild): Ereignis `puste` („außer Atem“: Schweißtropfen und Atemwolken am Kopf, Einblender mit Rand, Feed-Zeile, Regie-Wichtigkeit 5 = die Kamera hält kurz drauf; „bei Atem“ nur Einblender, Wichtigkeit 2). Ereignis `rueckzug` mit `weg: 1`: Strich in Fluchtrichtung, der Gegner (`ziel`) steht im Bild (Wichtigkeit 5, bei 4 hielt die Kamera in 12 Minuten nie darauf), Text „zieht sich vor X zurück und holt Luft“.
- **Zählung** (Node, 10 Spiele, Kaderfamilien, **keine Messung**, `scripts/messe-tdm-puste-k3.mjs [--puste alt|neu]`): außer Atem 9,7 % der Figur-Takte, 6,1 Meldungen je Spiel; Rückzüge ohne Heiler 23 je Spiel (mit Heiler 2); Ausschaltungen 35,8 → 33,8, Schläge je Spiel 652 → 438 (die Rückzügler schlagen in dem Takt nicht). Stelle für die Schlussmessung: Ausschaltungen, Schläge, Anteil der Rückzug-Takte an der Kampfzeit (derzeit viele: etwa zwei Rückzüge je dritter Figur und Leben).
- **Nicht gebaut:** Puste-Balken an der Figur oder im HUD (heute nur die Meldung bei Schwelle), Prüfszenen 1, 2 und 4, Ausdauer-Regeneration als Anzeige im Profil (Abschnitt 2.3).
- **Wächter** `tests/tdm-puste-k3.test.ts` (ohne Stempel keine Puste, Hebel „alt“, Rückzug-Abstand und Schlag-Anteil), Aufnahme `scripts/aufnahme-tdm-puste-k3.mjs <ordner> [--funde=keuch,weg] [--je=1]`.

## 21. T1a: Rückzug seltener, Verfolger folgen, Puste-Balken (19.12.)

Aus der Benchmark-Sichtung Runde 3 (T1a). Gleiche Bedingungen wie K3 (nur Respawn, nur mit `kampfLeicht`); Fingerabdruck GESAMT unverändert (`e66607abe917`). Messhebel `window.__arena.tdmRueckzug("alt")` rechnet den Stand von K3 Zeichen für Zeichen (Rückzug und Verfolger; der Puste-Balken ist reine Anzeige).

- **Rückzug ohne Heiler** (82-01 `KZW_RUECK2`): Die Mutigen (Draufgänger, Duellant, Bollwerk) weichen ohne Heiler nie; Beschützer 14, Opportunist 18, Schleicher 22 % Leben; Gegner höchstens 170 statt 300 Punkte entfernt; danach 30 statt 10 Takte Pause. Mit Heiler bleibt alles wie in K3. Zählung (Node, 10 Spiele, keine Messung): Rückzüge ohne Heiler 23,4 → 6,4 je Spiel; Ausschaltungen 33,8 → 46,5, Schläge 438 → 579 (weniger Flucht, mehr Kampf).
- **Verfolger:** Wer einem Fliehenden folgt, läuft an dessen Ort NACH seinem Schritt (`kzwFliehOrt`, ausser Atem 25 % kürzer), nicht an den alten. Die 2-m-Regel für Schläge ist unverändert. Treffer auf Fliehende je Flucht (8 Takte): 1,4 → 2,2; im Startakt des Rückzugs trifft jetzt in etwa jedem dritten bis vierten Fall ein Nahkämpfer (vorher 2 %).
- **Puste-Balken** (reine Anzeige): `puste` (0 bis 100, am gezeigten Takt, aus einer WeakMap `KP_TAKT` je Takt-Eintrag, nichts am Takt-Objekt) in der Lesesonde `hudKampf`; auf der Spielerkarte eine dünne Zeile „Puste“ unter Impact/Support: blau bei Atem, gelb unter 50, rot unter 30 (ausser Atem). Hover nennt den Wert und die Wirkung (Schläge und Lauftempo je 25 % schwächer). Ohne Stempel kein Balken.
- **Werkzeuge:** `scripts/messe-tdm-puste-k3.mjs [--rueck alt|neu]` (neu: Block `fliehende`), Tests `tests/tdm-puste-k3.test.ts` (Hebel, halb so oft) und `tests/arena-hud-kampf-puste.test.ts`.

## 22. T2: Rollen-Staffel, Figuren nach Rolle statt Knäuel (20.12.)

Chris 14.12.: Fernkämpfer halten Abstand, Heiler bleiben hinten bei ihren Leuten, Nahkämpfer gehen vorn rein, kein Knäuel, sichtbar wer wen trifft. Befund aus PR #2758 (Testansicht mit `kampfLeicht`): 6 bis 8 Figuren auf der roten Platte, der Heiler mittendrin.

**Gemessen vor dem Bau** (`scripts/messe-tdm-rollen-t2.mjs --rollen alt`, 24 Gefechte, je Seite 3 Nahkämpfer, 1 Assassine, 1 Fern/Magie, 1 Heiler, Format Respawn, `kampfLeicht` an, Node, keine Wertungsmessung): in 41 % der Takte standen fünf oder mehr Figuren in 100 Punkten (rund 2,3 m), ein Heiler hatte in 13 % der Takte drei oder mehr Figuren um sich, ein Heiler war in 27 % der Takte näher als 70 Punkte an einem Gegner, ein Fernkämpfer in 46 % näher als 100. Ursache: die Reihen standen nur 90 bis 150 Punkte hinter der eigenen Front, die Zweikämpfe liegen eng (Reviere 150 Punkte auseinander), und Heiler und Fernkämpfer wichen erst bei 150 bis 180 Punkten aus.

**Regel** (nur Format Respawn, nur mit Körper und Front, nur mit `kampfLeicht` UND Stempel `tdmRollen`; Hebel `window.__arena.tdmRollen("an"|"alt"|null)`; `KZW_ROLLEN` in 82-01, alles Abstände, keine Quoten, kein Deckel):

| Wert | vorher | jetzt | Wirkung |
|---|---|---|---|
| Heiler hinter dem Schwerpunkt der eigenen Nahkämpfer (`heilerRuecken`) | 150 | 280 | Staffel: ganz hinten |
| Heilender Heiler bleibt hinter ihnen (`heilerHinter`) | 90 | 220 | Patient kommt zum Heiler (Rückzug), der Heiler geht nicht in den Pulk |
| Fernkampf/Magie hinter dem Schwerpunkt (`fernHinter`) | 110 | 220 | Mittelreihe |
| Heiler weicht aus ab Gegner-Abstand (`heilerFlucht`) | 180 | 250 | früher |
| Fernkämpfer weicht aus ab (`fernGefahr`) | 150 | 220 | früher |
| Pause zwischen zwei Ausweichschritten (`warte`) | 3 Takte | 2 | |
| Abstand der Zweikampf-Reviere (`versatz`, höchstens `breite` insgesamt) | 150 | 300 (1000) | die Zweikämpfe liegen weiter auseinander, nicht in einem Haufen |

Schaden, Reichweiten, die 2-m-Regel der Schläge und die Zielwahl sind unverändert.

**Zählung mit Stempel** (gleiche 24 Gefechte, keine Messung von rho, Pp, Dauer): fünf oder mehr in 100 Punkten 41 → 22 % der Takte, Heiler mit drei oder mehr Figuren um sich 13 → 7 %, mittlere größte Gruppe in 100 Punkten 4,3 → 3,8, Anteil der Figur-Takte innerhalb 300 Punkten der Feldmitte 84 → 66 %, in der Stachelfalle 11 → 6 %; Schläge je Spiel 241 → 226, Heilungen 8,3 → 6,9, Ausschaltungen 37,4 → 34,1. **Offen und ehrlich:** Heiler und Fernkämpfer sind trotzdem in etwa 25 bzw. 44 % der Takte näher als 100 Punkte an einem Gegner (Assassinen jagen sie absichtlich, Verfolger laufen einem Rückzügler zum Heiler nach); ein Heiler außer Reichweite des Gefechts heilt nur noch, wer zu ihm zurückkommt. Stelle für die Schlussmessung: Heilungen, Anteil Support am Impact, Fernschüsse je Spiel.

**Stempel:** `seasonState.tdmRollenAufstellung`, Resolver `lib/resolve/tdm-rollen-aufstellung.ts`, Server `OLY_TDM_ROLLEN` (Standard `alt` bis zur Sichtung der Bilder; `neu` ab dem nächsten Saisonwechsel, Notbremse `aus-sofort`), Umschlag `formatByDisciplineId.tdmRollen = "an"` (nur TDM und „alle“), Eingabe-Hash nur für TDM unter „neu“, Testansicht zeigt die Staffel wie ein neues Spiel. Fingerabdruck GESAMT unverändert (`e66607abe917`).

**Werkzeuge und Wächter:** `scripts/messe-tdm-rollen-t2.mjs [--rollen alt|an] [--spiele N]`, `scripts/aufnahme-tdm-rollen-t2.mjs <ordner> --name=vorher|nachher --rollen=alt|an` (statische Seite, Protokoll mit Pulk, Heiler- und Fernkämpfer-Abständen), Tests `tests/tdm-rollen-t2.test.ts` (ohne Stempel Zeichen für Zeichen gleich, ohne `kampfLeicht` wirkungslos, mit Stempel weniger Pulk bei gleichem Kampf) und `tests/tdm-rollen-aufstellung-stempel.test.ts`.

**T2b: Verfolger brechen ab, Assassinen jagen seltener (20.12., gleicher Stempel `tdmRollen`).** Befund nach der Staffel: Heiler waren noch in 42 % der Takte näher als 100 Punkte an einem Gegner, Fernkämpfer in 46 %. Wer in der Nähe war (Zählung der Figuren in 100 Punkten, 24 Gefechte): überwiegend Assassinen mit dem Heiler als Ziel, dazu Nahkämpfer, die einem Rückzügler bis zum Heiler nachliefen. Regel in `kzwRollenZiele` (82-01, nach `kzwEinsatz`, nur mit `KZW_ROLLEN_AN`): ein Nahkämpfer (nicht die Assassine) bricht ab, wenn sein Ziel ein Heiler oder Fernkämpfer ist, näher als `hinterZone` (190) an einem gegnerischen Heiler/Fernkämpfer steht, oder er selbst mehr als `tiefe` (400) hinter dem Schwerpunkt der gegnerischen Nahkämpfer steht. Er wählt dann den nächsten Gegner der Front (Entfernung plus `lastGewicht` 200 je schon zugeteiltem Angreifer, kein gemeinsamer Pulk) und läuft ohne Leine dorthin zurück (`x.abbruch`). Assassinen dürfen Heiler und Fernkämpfer weiter gezielt jagen (die Meldung „Jagd“ bleibt), aber höchstens `jagdMax` (10) Takte am Stück, danach `jagdWarte` (20) Takte Pause (`KZW_JAGD_ASS`, je Gefecht geleert). Fernkämpfer-Ausweichen unverändert (Schritt 240 je Takt: ein Verfolger holt einen Flüchtenden nur durch das Abbrechen der Verfolger ein, nicht durch mehr Weg).

**Zählung T2b** (gleiche 24 Gefechte, Node, keine Messung von rho, Pp, Dauer): Heiler näher als 70 Punkte an einem Gegner 27 → 12 % der Takte, näher als 100: 42 → 17 %; Fernkämpfer näher als 100: 46 → 22 %; mittlerer Abstand Heiler zum nächsten Gegner 145 → 274, Fernkämpfer 139 → 232; Schläge je Spiel 241 → 198, Ausschaltungen 37,4 → 26,8 (weniger Heiler und Fernkämpfer fallen), Heilungen 8,3 → 8,3, Rückzüge 22 → 18. **Ehrlich:** fünf oder mehr in 100 Punkten liegt bei 33 % (Staffel allein 22 %, ganz ohne Rollen 41 %), weil die Verfolger jetzt vorn bleiben und dort zusammen kämpfen; Assassinen erreichen Fernkämpfer in jedem fünften Takt trotzdem noch (gewollt, sichtbar, jetzt seltener). Im Bild bleibt der Abstand der Fernkämpfer von der Lage abhängig; die Aufnahmen stehen unter `/mnt/project-files/abnahme/tdm-rollen2-20-12/`.

**T2c: Staffel für neue Spiele eingeschaltet (21.12.).** Prüfung auf main vor dem Einschalten: `kampfLeicht` ist seit 20.12. Server-Standard, T1a (Abschnitt 21) steht im Code. Die zwei gemeldeten Mängel bestehen nicht mehr: Rückzüge ohne Heiler 23,4 → 6,4 je Spiel (`scripts/messe-tdm-puste-k3.mjs --rueck neu`, 10 Spiele), Treffer auf Fliehende 2,3 je Flucht (vorher 5 von 234 Rückzügen, also etwa 2 %). Das Knäuel war der Rest: die Staffel (T2/T2b) lag fertig hinter `tdmRollen`, Server-Standard `alt`. Jetzt compose `OLY_TDM_ROLLEN:-neu`: neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel, Rückweg `OLY_TDM_ROLLEN=alt` in `deploy/hetzner/.env`, Notbremse `aus-sofort`. Code-Standard bleibt `alt`, deshalb Fingerabdruck GESAMT unverändert gegenüber dem Soll (`e66607abe917`, nichts zu schreiben).

Zählung am Stand von main (Node, 24 Gefechte, keine Messung von rho, Pp, Dauer; `scripts/messe-tdm-rollen-t2.mjs --rollen alt|an`): Heiler näher als 100 Punkte an einem Gegner 42 → 17 % der Takte, Fernkämpfer 46 → 22 %, Heiler im Pulk (3 und mehr um sich) 13 → 3 %, mittlerer Abstand Heiler zum nächsten Gegner 145 → 274, Figur-Takte innerhalb 300 Punkten der Feldmitte 84 → 67 %; fünf oder mehr in 100 Punkten 41 → 33 % (die restlichen sind Nahkämpfer, die vorn zusammen kämpfen); Schläge 241 → 198, Ausschaltungen 37,4 → 26,8, Heilungen 8,3 → 8,3. Versuch, die Reviere weiter auseinanderzulegen (`versatz` 420 und 520): 5+ in 100 Punkten 32 %, also kein Gewinn, Werte bleiben. Die Nahkampfgruppe in der Mitte ist Absicht (Front); der Hebel für weniger Haufen dort wäre die Zielwahl, nicht der Abstand.

**Aufnahme-Werkzeug:** `scripts/aufnahme-tdm-rollen-video.mjs <ordner> --name=alt|an --rollen=alt|an [--sekunden=60] [--tempo=2]` nimmt ein Gefecht als Video auf (Playwright braucht dafür sein ffmpeg: in der Cloud `mkdir -p /opt/pw-browsers/ffmpeg-1013 && ln -sf /usr/bin/ffmpeg /opt/pw-browsers/ffmpeg-1013/ffmpeg-linux`), dann `ffmpeg -ss 8 -i <name>.webm -vf fps=0.5 <name>-f%02d.jpg`.

## 23. T3: Ziele verteilen, Luft zwischen den Figuren, Namensschilder (21.12.)

Chris 14.12.: Nahkämpfer gehen vorn rein, kein Knäuel, sichtbar wer wen trifft. Befund nach T2c (Abschnitt 22): in 33 % der Takte stehen fünf oder mehr Figuren in 100 Punkten (rund 2,3 m), meist drei Angreifer auf einem Gegner, dazu in 18 % der Takte zwei Figuren näher als 45 Punkte (1 m).

**Regel** (gleicher Stempel `tdmRollen`, gilt also nur mit `kampfLeicht` UND Rollen-Staffel; Hebel `window.__arena.tdmVerteilung("alt")` rechnet den Stand von T2 Zeichen für Zeichen; `KZW_VERT` in 82-01, alles Abstände und Gewichte, keine Quoten, kein Deckel; Schaden, Reichweiten und die 2-m-Regel der Schläge bleiben):

| Wert | Wirkung |
|---|---|
| `last` 4 | Zielwahl der Nahkämpfer und Assassinen: jeder Mitspieler der Front, der das Ziel schon angeht (Stand vom letzten Takt), kostet 4. Heiler, Fern und Magie als Ziel bleiben davon unberührt (dafür gelten T2b und die Assassinen-Jagd). |
| `weit` 1,2, `weitAb` 60 | der nächste erreichbare Gegner gewinnt: wer weiter weg steht als der nächste Gegner (ab 60 Punkten mehr), kostet 1,2 je 100 Punkte. |
| `luft` 132 | Nahkämpfer und Assassinen derselben Seite halten 132 Punkte Mindestabstand (T2: 100). Gegner untereinander `luftAlle` 68 (Schlagweite `nahMax` 86 bleibt, Zweikämpfe stehen weiter dicht). |
| Zusatzdurchgang | nach Feldmitte, Feldrand-Klemme und Pappwand wird der Abstand noch einmal in drei Durchgängen hergestellt und neu geklemmt (vorher blieb am Rand und an der Wand ein Stapel). |

**Zählung** (Node, 24 Gefechte, `scripts/messe-tdm-rollen-t2.mjs --rollen an --heb "tdmVerteilung:alt|an"`, keine Messung von rho, Pp, Dauer): fünf oder mehr in 100 Punkten 33 → 17 % der Takte, größte Gruppe in 100 Punkten im Mittel 4,09 → 3,77, zwei Figuren näher als 45 Punkte 18,5 → 14,1 % (übrig sind überwiegend Gegner im Zweikampf); Schläge je Spiel 197,5 → 190,6, Ausschaltungen 26,8 → 24,7, Heilungen 8,3 → 7,5, Abfangen 0,88 → 0,29. **Ehrlich:** Heiler und Fernkämpfer in 100 Punkten eines Gegners 17/22 → 18/24 % (innerhalb des Rauschens, T2b bleibt der Hebel), der mittlere Mindestabstand Heiler zum nächsten Gegner 274 → 253. Abfangen wird seltener, weil der Beschützer 132 Punkte Luft zu seinen Leuten braucht.

**Namensschilder** (reine Zeichnung, `70-01`, kein Stempel, Fingerabdruck unberührt): die Entzerrung probiert zehn weitere Lagen (bis 84 Punkte tiefer, zwei Schildbreiten seitlich); passt der Block nirgends frei hin, fällt zuerst die Rollenzeile (HEILER) weg, danach (Überdeckung über 30 % der Schildfläche) das Schild selbst (ausgedünnt, die Figur behält Ring und Lebensleiste). Hebel `tdmSchilder("alt")` = Entzerrung davor, Lesesonde `tdmSchilderStand()` = `{schilder, aus, ohneRolle, paare, flaeche}` (Paare verschiedener Figuren, die sich noch überdecken). In 485 gezeichneten Bildern der Aufnahme gab es keine überdeckten Paare, auch mit dem alten Verfahren nicht (die Aufnahme-Kader haben sechs Figuren je Seite); der neue Zweig greift erst in dichteren Lagen und ist ein Sicherheitsnetz.

**Werkzeug und Wächter:** `scripts/aufnahme-tdm-knaeuel-t3.mjs <ordner> --name=vorher|nachher [--verteilung=alt|an] [--schilder=alt|an] [--sekunden=70]` (Echtzeit, Zeitbilder alle 2 s und Ereignisbilder bei Schuss, Schlag, Block, Heilen, Rempler; Protokoll `.json` und `-bericht.md` mit Akteur, Ziel und Abstand in Punkten und Metern; 44 Punkte = 1 m). Tests `tests/tdm-verteilung-t3.test.ts` (ohne Staffel wirkungslos, wiederholbar, weniger Pulk, Schläge und Ausschaltungen bleiben, Wortlaut der Schilder). Stempel: kein neuer, der Hebel hängt an `tdmRollen` (Rückweg `OLY_TDM_ROLLEN=alt`, Notbremse `aus-sofort`, `tdmRollen` steht erst seit 21.12. auf `neu`, laufende Spiele gelten ab dem nächsten Saisonwechsel). Fingerabdruck GESAMT unverändert (`e66607abe917`, Code-Standard `alt`).
