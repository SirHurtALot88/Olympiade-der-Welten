# Einsatzliste neu gedacht (Konzept, 21.12.)

Nur Entwurf, nichts gebaut. **Von Chris am 21.12. freigegeben** (Antworten und zweite Rückmeldung in Abschnitt 10, Bau-Scheiben in Abschnitt 8). Mockup: `public/mockups/einsatzliste-neu-21-12.html` (klickbar).
Bilder: `/mnt/project-files/abnahme/einsatzliste-konzept-21-12/` (Vorher und Nachher, 1920 und 2560).

Auftrag (Chris, 21.12.): Die Kürzel wie „D2 RS“ oder „D2 PA“ sagen nichts. Es sollen klare Wörter stehen
(Stärke, Widerstand, Ausdauerkosten, reale Stärke). Die Seite soll links und in der Mitte deutlich besser werden,
weil man dort viel Zeit verbringt und herumprobiert, was am besten ist. Vorbild ist die Taktikseite des Football Manager.

## 1. Was heute stört (Befund an der Live-Seite, Well Done, Spieltag 4)

| Stelle | Heute | Problem |
|---|---|---|
| Marke am Spieler | „D2 RS“, „D2 PA“ | Kürzel aus Disziplin-Nummer und englischer Rolle. Dazu ein Fehler: es steht immer „D2“, auch bei Spielern der ersten Disziplin (`EinsatzlisteModern.tsx:1508` prüft `startsWith("d1")`, der Schlüssel beginnt aber mit dem Disziplin-Namen). |
| Spalten links | Eig., Res., Last, Platz, Ausr., Ersch. | Sechs Abkürzungen, zehn Spalten auf 540 px, Namen brechen um. |
| Drei Zahlen für dieselbe Sache | Adam Tricky als Pacer: Liste 46,1, Karte 65,8, Knopf „A 75,4“ | Drei verschiedene Rechnungen. Die Liste zählt Formkarten, Kapitän und Ausrüstung nicht mit, die Karte schon, und nur „A“ ist das, was die Arena wirklich bekommt (`rechneArenaWert`). |
| Kleine rote Zahl unter „Platz“ | −14,3 | Vergleicht die Listenzahl mit der Kartenzahl des jetzigen Besetzers, also zwei verschiedene Rechnungen. Der Hover sagt „Abstand zum Besten“, das stimmt nicht. Ergebnis: Amber steht mit 51,5 über Adam mit 46,1 und hat trotzdem −14,3. |
| Platzkarte in der Mitte | „55,9 + · 13,0 – 60 +16,0 0,8 % A 55,1“ | Acht kleine Werte ohne Beschriftung. |
| Rollen | SPLIT CONTROL, PACER, RISK SEGMENT | Englisch und in Großbuchstaben. |
| Vergleich mit dem Gegner | „Wir Ø Eignung 39 · Gegner 44–65“, daneben „erwartet 363 Punkte“ | Zwei Maße, keines passt zu den Zahlen auf den Karten. |
| Kapitän | „4 frei heute · 2/6 Saison“ | „heute“ ist falsch, gemeint ist der Rest der Saison. |
| Zweite Disziplin | nur über den Kopf umschaltbar | Jeder Spieler darf nur in einer Disziplin antreten. Wer wo mehr bringt, sieht man nirgends auf einen Blick. |
| Goldrand, Raute | „kostet die Gesamtverteilung nichts“ | Gute Idee, unverständlich erklärt. |

## 2. Die Leitidee

1. **Eine Zahl für die Stärke.** Überall steht dieselbe „echte Stärke“: in der Liste, auf der Karte, im Vergleich mit dem Gegner. Es ist die Zahl, die in die Arena geht.
2. **Wörter statt Kürzel.** Vier Wörter tragen die Seite: Stärke, Widerstand, Kosten, Echte Stärke.
3. **Die Seite beantwortet die Frage „Was bringt der Wechsel?“.** Jede Zeile zeigt, was ein Klick dem Team unterm Strich bringt, ein Tausch ist schon eingerechnet.
4. **Drei Ansichten statt zehn Spalten.** Wie im Football Manager wechselt man die Sicht auf den Kader, statt alles in eine Zeile zu pressen.
5. **Beide Disziplinen im Blick.** Die zweite Disziplin steht immer als Leiste unter dem Feld, und eine eigene Ansicht zeigt, wer wohin gehört.

## 3. Die neuen Wörter

| Heute | Neu | Bedeutung in einem Satz |
|---|---|---|
| Eig. | **Stärke** | Wie gut der Spieler die Disziplin grundsätzlich kann. |
| Res. | **Widerstand** | Wie gut er die Belastung dieses Platzes wegsteckt. |
| Last | **Ausdauer** (Hover: Ausdauerkosten; Chris 21.12. 18:34, vorher „Kosten“) | So viel Erschöpfung kostet ihn dieser Einsatz. |
| Platz, Kartenzahl, „A“ | **Echte Stärke** | Was heute auf diesem Platz wirklich zählt: Stärke plus Rolle, Form, Moral, Formkarten, Ausrüstung, Kapitän. |
| kleine Zahl unter „Platz“ | **Wechsel bringt** | Um so viel ändert sich unsere Summe in der Disziplin, wenn man den Spieler anklickt. |
| Ersch. | **Erschöpfung** | Balken: voll ist jetzt, gestreift kommt durch den Einsatz dazu. |
| D2 RS | Zeichen der Disziplin + **Rollenname** | „Risikofahrer, Zeitfahren“. |
| ++ / + / · | „Rolle passt sehr gut / gut / schlecht“ | steht in der Erklärung der Zahl. |
| A 75,4 | entfällt | ist jetzt die echte Stärke selbst. |
| Raute, Goldrand | **Bestbesetzung** bzw. „besser möglich“ | Kein freier Spieler wäre hier stärker, oder eben doch. |
| Team-Score, Solo-Duelle | **Team-Wertung**, **Einzel-Duelle** | |
| Auffüllen, Optimieren | **Lücken füllen**, **Beste Aufstellung** | |
| Gegenf. −2,0 | Gegnerkarte −2,0 | Zeile in der Erklärung. |
| 4 frei heute · 2/6 Saison | „noch 4 von 6 in dieser Saison“ | |

Vorschlag für deutsche Rollennamen (Kennungen im Code bleiben englisch, Nachschlagen im Glossar wie bei den Wesenszügen):
Zeitfahren: Pacer → Tempomacher, Split Control → Zeitwächter, Aero Drive → Windbrecher, Finish Kick → Schlussspurt,
Line Reader → Linienleser, Risk Segment → Risikofahrer. Schach: Opening Prep → Eröffnung, Pattern Read → Mustererkenner,
Clock Pressure → Zeitdruck. Die übrigen 18 Disziplinen bekommen ihre Namen im Bau-Schritt, mit Liste zur Freigabe.

## 4. Aufbau der Seite

**Oben: die zwei Disziplinen als große Reiter.** Jeder zeigt Name, Plätze und Punkte (5 und 6 Plätze grün, weil 3 Punkte),
die Wertungsart als Wort und ein Urteil in einem Wort: klar vorn, vorn, offen, hinten, klar hinten.

**Links: der Kader (etwas breiter als heute, 650 statt 540 px bei 1920).** Unter dem Namen stehen Rasse und Klasse mit den neuen
flachen Zeichen, Klasse in Klassenfarbe, dazu Kapitän und Leiden-Zeichen mit Hover. Wer schon aufgestellt ist, trägt am Bild
eine kleine Marke in der Farbe seines Platzes (Hover: „Steht heute im Zeitfahren als Tempomacher“). Eine eigene Spalte
„Einsatz heute“ gibt es nicht mehr (Chris, 21.12.). Drei Ansichten, in dieser Reihenfolge:

- **Aufstellen** (Standard): Stärke, Widerstand, Kosten, Echte Stärke, Wechsel bringt, Erschöpfung. Die Zahlen gelten für den Platz, der in der Mitte gewählt ist. Klick setzt den Spieler dort ein, Ziehen geht genauso.
- **Beide Disziplinen**: bester Platz und echte Stärke in jeder der zwei Disziplinen, Rang im eigenen Kader, und die Empfehlung „Zeitfahren / Schach / Beide / Reserve“.
- **Zustand**: Erschöpfung jetzt und nach dem Spieltag mit einem Hinweis darunter (Leiden, hohes Risiko, sollte pausieren, hat heute Pause), Verletzungsrisiko, Form, Moral.

Alle Spalten sind sortierbar, jede Überschrift erklärt sich im Hover.

**Mitte: die Aufstellung.**
- Leiste mit Einsatz (Schonen, Normal, Vollgas) und Kapitän.
- **Waage in derselben Einheit wie die Karten:** unsere Summe der echten Stärke als Strich, die geschätzte Spanne des Gegners als Band. Bei Einzel-Duellen stattdessen je Platz ein Feld „vorn / offen / hinten“. Fährt man links über einen Spieler, zeigt die Waage sofort, wohin sich unsere Summe bewegen würde.
- **Platzkarte neu:** Rollenname, großes Bild, Name, Rasse und Klasse, **eine große Zahl (echte Stärke)**. Darunter eine Reihe kleiner Kacheln, die zeigt, woraus die Zahl besteht: Stärke, Rolle, Form, Moral, Karten, Einsatz bzw. Kapitän, jede mit Wort, Plus grün, Minus rot. Ganz unten der Erschöpfungs-Balken mit den Kosten und dem Verletzungsrisiko als Zahl (ab 5 % rot mit Warnzeichen). Die Karten sind breiter als im ersten Entwurf, weil der Kader links schmaler wurde.
- Fährt man über die große Zahl, klappt die **Erklärung** auf: Stärke 45,2, Rolle passt sehr gut +6,0, Moral +0,5, Formkarten +24,0, ergibt 75,7.
- **Ziehen und Ablegen (Chris, 21.12.):** Man kann jeden Spieler aus dem Kader auf einen Platz ziehen, zwei Plätze miteinander tauschen und einen Spieler zurück in den Kader ziehen. **Sobald man einen Spieler hochhebt, zeigt jeder Platz groß seine echte Stärke dort** und darunter, was der Wechsel dem Team bringt. Sein bester Platz ist golden markiert. Die Leiste „Außerdem heute“ zeigt zugleich, wie stark er in der zweiten Disziplin wäre, auch dort kann man ihn ablegen. Klicken bleibt als zweiter Weg.
- Gegner: bei Team-Wertung als Reihe unter den eigenen Karten, bei Einzel-Duellen Platz gegen Platz mit Urteil dazwischen. Weiter als Spanne, weil wir Form und Karten des Gegners nicht kennen.
- **Leiste „Außerdem heute“:** die zweite Disziplin mit ihren Besetzungen und ihrem Urteil. Ein Klick wechselt hinüber.
- Formkarten: wie heute, aber in zwei beschrifteten Reihen (Pluskarten, Minuskarten). Die Kartenregeln sind nicht angefasst.

**Rechts: die Erklärung zum gewählten Platz.** Rolle in einem Satz, „So entsteht die echte Stärke“ und „So entstehen die Kosten“
als kleine Rechnung, darunter „Wer könnte hier noch?“ mit dem, was der Wechsel dem Team unterm Strich bringt.

## 5. Was der Football Manager vormacht und wir übernehmen

| Football Manager | Bei uns |
|---|---|
| Kaderliste mit umschaltbaren Ansichten | Aufstellen, Beide Disziplinen, Zustand |
| Spieler aufs Feld ziehen, das Feld zeigt dabei die Eignung je Position | Ziehen und Ablegen, jeder Platz zeigt die echte Stärke des gehobenen Spielers |
| Spieler auf dem Feld mit Rolle und einer Eignungsanzeige | Platzkarte mit Rolle und echter Stärke |
| Kondition und Moral als kleine Zeichen am Spieler | Erschöpfungs-Balken, Moral-Gesicht, Formtrend |
| Zeichen für Verletzung, Unzufriedenheit | Ausfall-Kreuz, Leiden-Zeichen mit Hover |
| Schnellauswahl | Lücken füllen, Beste Aufstellung |
| Gegnerbericht neben der Aufstellung | Waage und erwartete Aufstellung des Gegners |

## 6. Was im Mockup echt ist und was nicht

Echt (Live-Stand 21.12.): Spieler, Bilder, Klassen, Rassen, Gegner, Platzbelegung, Stärke, Widerstand, Erschöpfung, Moral,
Formtrend, Formkarten, Gegner-Spannen. Vereinfacht: die Rechnung der echten Stärke und der Kosten (nur damit das Mockup
beim Umstellen mitrechnet), die Rollenpassung nicht aufgestellter Spieler. Beispiele: die zwei Leiden (Sgt Attin, Runenhuhn),
weil Leiden noch nicht gebaut sind. Die Rassen- und Klassen-Zeichen sind nur in der Art der neuen flachen Icons gezeichnet,
der echte Satz kommt aus dem Icon-Auftrag, die Leiden-Zeichen aus PR #2878.

## 7. Vor dem Bau zu klären (Technik, kein Chris-Thema)

1. **Eine Rechenstelle für die echte Stärke.** Heute gibt es drei: `buildPlayerBestSlotSummaryByActivePlayerId` (Liste), `buildSlotPreviewByKey` (Karte), `rechneArenaWert` (Arena). Die Seite soll nur noch die Arena-Rechnung zeigen. `arenaWertFuer(id, slotKey)` lässt sich für jedes Paar Spieler und Platz rechnen.
2. Die Arena-Rechnung enthält weder Erschöpfung noch Einsatzstufe, die beiden anderen schon. Vor dem Bau prüfen, wo diese zwei in der Wertung wirklich wirken, damit gezeigt gleich gebucht bleibt.
3. Der Rollenaufschlag wird an zwei Stellen verschieden gerechnet (`berechneSlotAufschlag` gegen `resolveProfileRoleModifier`).
4. „Wechsel bringt“ braucht eine Tausch-Rechnung über beide Disziplinen. Die Bausteine dafür gibt es (`goldPruefung`).
5. Gegner-Spanne muss dieselbe Einheit haben wie die echte Stärke, sonst vergleicht die Waage wieder Verschiedenes.
6. Mehrspieler: Team aus `activeManagerTeamId`, nichts davon ist neuer Zustand im Spielstand. Reine Anzeige, kein Stempel nötig.

## 8. Bau in Scheiben (je ein kurzer Sonnet-Thread, je ein PR)

Für alle Scheiben gilt:
- Vorlage ist das Mockup `public/mockups/einsatzliste-neu-21-12.html` und dieser Text. Gelesen werden nur die genannten Dateien und Zeilen, nicht das ganze Repo. `EinsatzlisteModern.tsx` hat 2.640 Zeilen und `LegacyLineupLabClient.tsx` 6.700: nur die genannten Ausschnitte öffnen. Zeilennummern Stand 21.12., per `grep` auf den genannten Namen nachziehen.
- Reine Anzeige. Wertung, Motor und Spielstand werden nicht angefasst, kein Stempel, der Fingerabdruck der Wertung darf sich nicht bewegen.
- Mehrspieler: Team nur aus dem vorhandenen Kontext (`context.team`, `activeManagerTeamId`), nie hart ein Team oder Benutzer.
- Immer nur ein Thread gleichzeitig an der Einsatzliste, Reihenfolge wie unten. Jede Scheibe holt vorher `main`.
- Abschluss: Aufnahme der echten Seite am Live-Abbild (Chris' Team) bei 1920×1080 und 2560×1440 neben dem Mockup, Liste drin / angepasst / fehlt. Kein Seitenscroll, kein abgeschnittener Text, keine Überlappung. Der Koordinator sichtet vor dem Merge.
- Wortlaut-Tests der Einsatzliste liegen in `tests/einsatzliste-*.test.ts`. Wer einen Text ändert, zieht den passenden Test nach (`grep -l "<alter Text>" tests/`).

**Geänderte Reihenfolge (Chris, 22.12.):** Nach E1 kommt zuerst der sichtbare Umbau (**K** Kopf und **E5** Platzkarte, ein PR), erst danach E2 und die übrigen Scheiben. Grund: Der Kopf war doppelt so hoch wie im Mockup, die Platzkarten in der Mitte waren viel kleiner.

| Nr. | Scheibe | Was gebaut wird | Dateien, die gelesen werden dürfen |
|---|---|---|---|
| E1 | **Wörter und Fehler** (klein, zuerst) | Spaltenköpfe Stärke, Widerstand, Kosten, Echte Stärke, Erschöpfung mit den Hover-Sätzen aus Abschnitt 3. Marke am Spieler: Disziplin-Zeichen plus ausgeschriebene Rolle statt „D2 RS“, dabei den „immer D2“-Fehler beheben (Seite aus dem Slot lesen, nicht aus dem Schlüssel). Kapitän-Text „noch 4 von 6 in dieser Saison“. Knöpfe „Lücken füllen“, „Beste Aufstellung“. „Team-Wertung“, „Einzel-Duelle“. Fußzeile „Bestbesetzung“ statt „Goldrand: kostet die Gesamtverteilung nichts“. **Gebaut am 22.12.**: die Spalte heißt „Ausdauer“; der „immer D2“-Fehler war schon mit #2944 behoben; „Echte Stärke“ zeigt noch die alte Listen-Rechnung, bis E2 sie vereinheitlicht (Hover sagt das). | `EinsatzlisteModern.tsx` Zeilen 1484–1690 (`spalten`), 2183–2265 (Kader-Kopf und Fuß), 2267–2420 (Kopf der Mitte, Kapitän); `WertungsartMarke.tsx`; `lib/lineups/einsatzliste-anzeige.ts` 60–100 (`slotKuerzelFuerListe`); `app/foundation/DisciplineIcon.tsx` |
| K + E5 | **Kopf und Platzkarten** (vor E2, **gebaut am 22.12.**) | Kopf flach (bei 1920 etwa 95 px): Team, zwei Disziplin-Kacheln in Disziplinfarbe mit Zeichen, Format und Wertungsart, Rang gegen Rang, erwartete Punkte, Knöpfe in zwei Reihen. Mitte: große Platzkarten im Raster ohne Spielfeld-Rahmen, sie füllen die Höhe zwischen Vergleichsbalken und Formkarten, mit Bild, Name, echter Stärke, höchstens sechs Kacheln (kleine Posten als „Sonst“), Ausdauer und Verletzungsrisiko groß, Klasse und Moral klein am Bild (Chris 22.12.); Gegner kompakt darunter; Einzel-Duelle als Zeilen Karte gegen Gegner; Formkarten in zwei Reihen Plus und Minus. Noch nicht drin: Kachel „Einsatz“ (braucht E2), Urteil „vorn“ (E6), Leiste „Außerdem heute“ (E6), Rassen-Zeichen (E8). Kaderliste und Vorschau beim Überfahren rechnen bis E2 noch anders als die Karte. | `EinsatzlisteKopf.tsx`; `EinsatzlisteModern.tsx` (`platzKarte`, `gegnerPlatz`); `einsatzliste-umbau.css`; `lib/lineups/einsatzliste-platzkarte.ts` |
| E2 | **Eine Zahl** (Kern, Opus-Review vor dem Merge) | Zuerst klären und im PR berichten: Wo wirken Erschöpfung und Einsatzstufe in der Wertung (Abschnitt 7, Punkt 2 und 3)? Dann Liste und Platzkarte auf dieselbe Rechnung wie die Arena stellen (`arenaWertFuer`), Knopf „A …“ entfernen. Neue Spalte „Wechsel bringt“ = Änderung unserer Summe in der Disziplin, Tausch eingerechnet (Chris: ganzes Team), als reine Funktion mit Test. Der falsche Hover „Abstand zum Besten“ entfällt. | `EinsatzlisteModern.tsx` 436–520 (`gold`, `eignung`, `platzWert`, `kannSpielen`), 653–740 (`kaderZeilen`), 1031–1070 (`arenaWertFuer`), 1294–1425 (`platzKarte`), 1552–1565; `lib/foundation/battle-arena/arena-wert-rechnung.ts`; `lib/lineups/einsatzliste-modern-logik.ts`; `lib/lineups/einsatzliste-anzeige.ts` 280–350 (`goldPruefung`); `lib/lineups/lineup-candidate-model.ts` 652–736 und 845–890; `lib/lineups/matchday-slot-roles.ts` 870–900 und 1054–1115; `lib/lineups/legacy-lineup-drag-drop.ts` |
| E3 | **Deutsche Rollennamen** | Anzeigenamen wie bei den Wesenszügen: neue Datei `lib/lineups/rollen-anzeige.ts` (`rollenAnzeige(kennung)`), Kennungen im Code bleiben englisch. Start mit den neun Namen aus Abschnitt 3 (Zeitfahren, Schach). Für die übrigen 18 Disziplinen legt der Thread eine Liste mit Vorschlag und Alternative vor und hält an (Probe vor Masse); erst nach Chris' Ja kommen sie hinein. Glossar ergänzen. **Stand 22.12.: Namen für alle 20 Disziplinen stehen seit #2944 in `lib/lineups/rollen-anzeige.ts`** (ohne die vorgesehene Einzelfreigabe der 18 übrigen). | `lib/lineups/matchday-slot-roles.ts` 95–425 (`roleTheme`-Liste); `lib/traits/trait-anzeige.ts` und `tests/trait-anzeige.test.ts` als Muster; `docs/regeln/glossar-namen.md`; in `EinsatzlisteModern.tsx` nur die Stellen mit `rollenZeile(` und `slotName(` |
| E4a | **Kader-Tafel: Ansicht „Aufstellen“** | Kader-Spalte bei 1920 etwa 650 px, die Erklär-Spalte rechts 320 px, der Rest geht an die Mitte. Spalten in der Reihenfolge des Mockups: Spieler, Stärke, Widerstand, Kosten, Echte Stärke, Wechsel bringt, Erschöpfung. **Keine Spalte „Einsatz heute“** (Chris), stattdessen eine kleine Marke am Bild in der Platzfarbe mit Hover. Erschöpfung als Balken jetzt plus Zuwachs, Stufenfarben über `WertKaestchen`. Reiter-Leiste in der Reihenfolge Aufstellen, Beide Disziplinen, Zustand, zunächst nur „Aufstellen“ gefüllt. Die Spalte heißt „Ausdauer“. Die Farbe der Stärke kommt aus der Liga-Regel (`lib/foundation/stufen-farbe.ts`), nicht aus dem Rang im eigenen Kader wie im Mockup (Chris, 22.12.: 45 ist im Zeitfahren nur Mittelfeld). Die Marke „Zusage“ (#2972) bleibt am Bild in der Kaderzeile erhalten. Kader- und Erklär-Spalte haben seit E1 schon die Zielbreite. | `EinsatzlisteModern.tsx` 1484–1690, 2183–2265; `einsatzliste-modern.css` (Blöcke `.elm-work`, `.elm-kader`, `.elm-kz`, `.elm-fuer`, `.elm-chips`); `components/foundation/broadcast/WertKaestchen.tsx`; `lib/foundation/stufen-farbe.ts` |
| E4b | **Ansichten „Beide Disziplinen“ und „Zustand“** | „Beide Disziplinen“: bester Platz und echte Stärke je Disziplin, Rang im Kader, Empfehlung Zeitfahren / Schach / Beide / Reserve (Regel im Mockup: unter den besten N der Disziplin, N = Zahl der Plätze). Empfehlung als reine Funktion mit Test. „Zustand“: Erschöpfung jetzt und danach mit Hinweiszeile darunter, Risiko, Form, Moral. | wie E4a, dazu `lib/lineups/einsatzliste-modern-logik.ts`, `FormMoralBausteine.tsx` (nur `FormMoralMarke`) |
| E5 | **Platzkarte neu** (mit K gebaut, s. oben) | Aufbau wie im Mockup: Rollenname, großes Bild, Name, Rasse und Klasse, große echte Stärke, darunter die Kachel-Reihe „woraus die Zahl besteht“ (Stärke, Rolle, Form, Moral, Karten, Einsatz bzw. Kapitän; die Werte sind die Schritte aus `rechneArenaWert`, nichts neu rechnen), unten Balken mit Kosten und Risiko als Zahl (Chris: immer Zahl). „Bestbesetzung“ bzw. „besser möglich“. Hover auf der großen Zahl zeigt die Rechnung Schritt für Schritt. Vorschau-Band beim Überfahren eines Kader-Spielers. Bei Einzel-Duellen die flachere Karte aus der Szene `schach`. Platzkarten in der Disziplinfarbe statt sechs verschiedenen Farben. Die Marke „Zusage“ (#2972) bleibt auf der Platzkarte erhalten. Formkarten sortiert nach Power, Speed, Mental, Social; Pluskarten mit der Disziplinfarbe zuerst, Minuskarten mit der Disziplinfarbe ganz hinten. | `EinsatzlisteModern.tsx` 1294–1481; `einsatzliste-optik.css` und `einsatzliste-modern.css` (Blöcke `.elm-slot`, `.elm-vs`, `.elm-aw`); `components/foundation/broadcast/HoverKarte.tsx`; `lib/foundation/battle-arena/arena-wert-rechnung.ts` (Typ der Schritte) |
| E5b | **Ziehen zeigt die Stärke je Platz** (nach E2 und E5) | Ziehen und Ablegen gibt es schon (Zustand `zieht`). Neu: Solange ein Spieler gehoben ist, liegt auf jedem Platz der Disziplin ein helles Band mit seiner echten Stärke dort (`arenaWertFuer(id, slotKey)`) und „fürs Team ±x“ (dieselbe Funktion wie „Wechsel bringt“ aus E2). Sein bester Platz bekommt die Marke „sein bester Platz“, der eigene Platz „steht hier“. Die Leiste „Außerdem heute“ zeigt seine Stärke in der zweiten Disziplin und nimmt ihn auch an (kommt die Leiste erst mit E6, dann dort nachziehen). Prüfen und nachziehen: Platz auf Platz tauscht, Platz zurück in den Kader macht frei, gezogene Zeile wird blass. Gesperrte und verletzte Spieler bleiben unziehbar wie heute. Vorlage: Szene `ziehen`. | `EinsatzlisteModern.tsx` 1031–1070 (`arenaWertFuer`), 1336–1365 (Ziehen am Platz), 2222–2256 (Ziehen in der Kaderliste), dazu per `grep -n "zieht" ` die übrigen Stellen; `lib/lineups/legacy-lineup-drag-drop.ts`; `einsatzliste-modern.css` (Block `.elm-slot`) |
| E6 | **Waage, Urteil, zweite Disziplin** | Waage in der Einheit der echten Stärke (unsere Summe als Strich, Gegner als Spanne), bei Einzel-Duellen je Platz vorn / offen / hinten. Urteil als Wort im Disziplin-Reiter oben und in der Fußzeile. Leiste „Außerdem heute“ unter dem Feld mit Klick zum Wechseln. Gegner bei Team-Wertung als Reihe unter den eigenen Karten. Vorher prüfen, dass die Gegner-Spanne dieselbe Einheit hat (Abschnitt 7, Punkt 5). Disziplin-Kachel oben in der Disziplinfarbe (Zeitfahren grün, nicht blau) und mit dem Disziplin-Zeichen (alle 20). Spielplan und Arena sagen noch „Team-Score“ und „Solo-Duelle“. | `EinsatzlisteModern.tsx` 738–800 (`waage`), 2100–2182 (Disziplin-Kopf), 2305–2345, 2509–2545 (Feld); `lib/lineups/gegner-schaetzung.ts`; `EinsatzlisteGegnerTab.tsx`; `lib/lineups/einsatzliste-anzeige.ts` 100–280; `tests/einsatzliste-gegner-schaetzung.test.ts`, `tests/einsatzliste-gegner-vergleich.test.ts` |
| E7 | **Erklär-Spalte rechts** | Reiter „Platz“: „So entsteht die echte Stärke“ und „So entstehen die Kosten“ als kleine Rechnung, „Wer könnte hier noch?“ mit der Wirkung fürs Team. Die übrigen Reiter bleiben. Reiter rechts Platz, Gegner, Karten, Ausrüstung, Prüfung sind in Ordnung; Ausrüstung mit Knopf „Schnell anziehen“; Prüfung nur als Marke, wenn etwas zu prüfen ist. Beim MacBook (1710×1112) liegt die letzte Zeile „Ausdauerkosten dieses Einsatzes“ unter dem Rand der Spalte (die Spalte scrollt, war vor E1 genauso): beim Neubau ohne Scrollen unterbringen. | `EinsatzlisteModern.tsx` 1692–1905; `einsatzliste-modern.css` (Blöcke `.elm-rk`, `.elm-ab`, `.elm-attr`, `.elm-kand`) |
| E8 | **Zeichen** (erst wenn die Sätze auf `main` sind) | Rassen- und Klassen-Zeichen in der Kaderzeile und rechts, Leiden-Zeichen mit Hover in Kaderzeile und Platzkarte; bei geschwächter Stärke nennt der Hover den Grund. Hängt am Icon-Auftrag (Rassen/Klassen) und an PR #2878 und L4 (Leiden). | `app/foundation/RaceIcon.tsx`, `app/foundation/ClassIcon.tsx`, `app/foundation/classVisuals.ts`; `components/foundation/leiden/LeidenIcon.tsx`, `lib/leiden/leiden-anzeige.ts`; `EinsatzlisteModern.tsx` 1495–1515 |

Nicht in diesen Scheiben: die Formkarten-Hand (bleibt, nur zwei beschriftete Reihen, kann E5 mitnehmen), die Reiter Formplan und Form-Bilanz, das Handy-Layout.

## 9. Abweichung von einer Regel, vom Koordinator beim Review von E4b zu entscheiden

In der Ansicht „Zustand“ steht unter dem Erschöpfungs-Balken ein Wort zur Zahl (frisch, belastet, müde, am Limit). Die Stil-Regel sagt
„steht eine Zahl, keine Notenstufe daneben“. Das Wort ist hier als Lesehilfe gedacht. Wenn es als Notenstufe zählt, bleibt nur die Farbe.

## 10. Chris' Entscheidungen (21.12., 18:18)

Chris wörtlich: „1 ja / 2 ja / 3 ja / 4 ganze team / 5 zahl“.

| Nr. | Frage | Entscheidung |
|---|---|---|
| 1 | Passen die Wörter Stärke, Widerstand, Kosten, Echte Stärke? | **Ja.** |
| 2 | Sollen die Rollen deutsche Namen bekommen (Tempomacher statt Pacer)? | **Ja.** |
| 3 | Drei Ansichten im Kader und der Kader dafür breiter? | **Ja.** (Nach der zweiten Rückmeldung nur noch 650 statt 780 px, weil eine Spalte wegfällt.) |
| 4 | „Wechsel bringt“: Wirkung fürs ganze Team oder nur der eine Platz? | **Ganzes Team** (Tausch eingerechnet). |
| 5 | Verletzungsrisiko auf der Platzkarte: Warnzeichen oder Zahl? | **Immer als Zahl** (im Mockup nachgezogen). |

### Zweite Rückmeldung zum Mockup (Chris, 21.12., 18:20)

Chris wörtlich: „Wichtig wären mir auch so Features wie Drag and Drop und so, und wenn ich den so hochhebe, dass man dann
sieht, wie wäre seine Stärke pro Slot. Das wäre vielleicht noch gut zu wissen. Dann nachher im Kader hier Einsatz heute, das
brauche ich eigentlich nicht wirklich. Und Wechsel bringt, ja, weiß ich nicht. Kann man stehen lassen, denke ich. Platzkarten
sind schon besser, muss ich sagen. Aber im Gesamtbild irgendwas fehlt mir noch. Gegnerische Aufstellung ist jetzt kompakt
darunter. Das ist okay, weil man eh nicht so viele Infos von denen hat. In der Mitte hast du theoretisch noch ein bisschen
Platz, die Karten was auszuschmücken. Der linke Bereich kann ja jetzt eh was kleiner werden, wenn eine Spalte wegfällt. Das mit
beide Disziplinen oben finde ich gut. Und Zustand ist auch gut. Ich würde aber aufstellen, beide Disziplinen und dann Zustand
machen in der Reihenfolge.“

| Punkt | Umsetzung im Mockup |
|---|---|
| Ziehen und Ablegen, beim Hochheben die Stärke je Platz | Eingebaut und im Browser mit echter Maus geprüft (Kader auf Platz, Platz auf Platz, Platz zurück in den Kader, hinüber in die zweite Disziplin). Szene `ziehen`. Bau-Scheibe E5b. |
| „Einsatz heute“ nicht nötig | Spalte entfernt, dafür kleine Marke am Bild. Kader von 780 auf 650 px. |
| „Wechsel bringt“ | Bleibt stehen. |
| Platzkarten ausschmücken | Größeres Bild, Rasse und Klasse, Kachel-Reihe „woraus die Zahl besteht“. Karten breiter. |
| Gegner kompakt darunter | Bleibt so. |
| Reihenfolge der Ansichten | Aufstellen, Beide Disziplinen, Zustand. |
| „Im Gesamtbild fehlt mir noch irgendwas“ | **Offen.** Chris hat nicht gesagt, was. Der Punkt bleibt bei ihm und kann in jede Scheibe einfließen, sobald er es benennt. |

### Dritte Rückmeldung (Chris, 21.12., 18:34)

„Kosten“ heißt „Ausdauer“. Formkarten nach Farbe sortiert (Power, Speed, Mental, Social; Disziplinfarbe bei Plus zuerst, bei
Minus ganz hinten). Disziplin-Kachel oben und Platzkarten in der Disziplinfarbe, die 20 Disziplin-Zeichen oben. Reiter rechts in
Ordnung, Ausrüstung mit Schnell-Anziehen, Prüfung nur als Marke, wenn etwas zu prüfen ist. Verteilt auf die Scheiben in Abschnitt 8.
