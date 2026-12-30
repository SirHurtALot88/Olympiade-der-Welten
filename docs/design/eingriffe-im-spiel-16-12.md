# Eingriffe des Managers im Spiel (Konzept 16.12.)

Stand: **gebaut am 30.12. für das Zeitfahren (Zurufe, Haltung, Co-Trainer, Mehrspieler), Regeln in `docs/regeln/eingriffe-zurufe.md`.** Alles Weitere unten ist noch Konzept. Chris hat am 16.12. die Grundzüge entschieden (Abschnitt 12), der Bau läuft in den Scheiben aus Abschnitt 11.
Mockup: `public/mockups/eingriffe-im-spiel-16-12.html` (`?d=rundfahrt|tdm&szene=1..5&still=1`), Bilder: `/mnt/project-files/eingriffe/`.

Quellen: Spiel-Bibel Abschnitt „Manager, Eingriffe, KI“, Interview Abschnitt 4 und Zwischenrunde 09.12. (Live-Eingriffe bei vorab gerechneten Partien), Rundfahrt R6/R7 (`zeitfahren-rundfahrt-14-12.md` Abschnitt 19 und 20), TDM P8a bis P9 (`tdm-benchmark-bau-13-12.md`), Persönlichkeitswerte (`persoenlichkeitswerte-16-12.md`).

## 1. Leitplanken aus der Bibel

- Während des Spiels **zwei, drei Eingriffe**: Zuruf, Taktikwechsel, Auswechseln, Auszeit. Keine laufenden Regler, kein Mikromanagement.
- Ein Eingriff ändert **Verhalten**, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht.
- **Die KI nutzt dieselben Eingriffe** mit denselben Regeln und demselben Vorrat.
- Jede gerechnete Aktion ist im Bild zu sehen (Chris, 13.12.): Akteur und Ziel zusammen im Bild, Wirkung sichtbar, die Kamera hält kurz drauf.
- Ton: ernst. Dark Fantasy mit Sci-Fi. Die Befehle sind knapp und hart, Witz bleibt den Kommentatoren.

## 2. Grundregeln (gelten für alle Disziplinen)

| Regel | Vorschlag |
|---|---|
| Vorrat | **3 Eingriffe je Spiel und Team.** Ein Zuruf, ein Haltungswechsel oder die Auszeit kostet je einen. Die Rundfahrt mit ihren drei Etappen ist ein Spiel, also 3 für alle Etappen zusammen. |
| Arten | **Zuruf** an einen Spieler (oder kurz ans Team), **Haltung** fürs ganze Team (bleibt, bis man wechselt), **Auszeit** (höchstens eine je Spiel, nur wo ein Spiel anhalten kann). |
| Abstand | Nach einem Eingriff **20 Sekunden** Sperre für das eigene Team. Kein Dauerfeuer. |
| Kein Halt | Zuruf und Haltung halten das Spiel nicht an. Keine Zeitlupe. Der Befehl wirkt **1 Sekunde nach dem Klick** (so lange dauert der Ruf im Bild; Server und alle Bildschirme rechnen ab demselben Zeitpunkt). |
| Hört er? | Jeder angesprochene Spieler würfelt, ob er dem Befehl folgt (Abschnitt 3). Hört er nicht, ist der Eingriff trotzdem verbraucht. |
| Preis | Jeder Befehl hat einen Preis, der aus dem Spiel selbst kommt (Kraft, Lücke in der Linie, verlorene Zeit), nie einen künstlichen Abzug (Abschnitt 4 und 5). |
| Freier Wechsel | Steht die Uhr ohnehin (Etappentafel der Rundfahrt, Auszeit egal welches Teams), darf jedes Team seine Haltung wechseln, ohne einen Eingriff zu zahlen. |
| Vorschau = Wirkung | Was die Trainerbank vor dem Rufen zeigt (was passiert, Preis, „hört meist“), liest dieselbe Funktion wie die Rechnung. |

**Auswechseln** kommt in Rundfahrt und TDM nicht vor: Beide haben keine Bank, die Plätze der Disziplin sind fest besetzt. In der Rundfahrt ist der Wechsel des Kapitäns an der Etappentafel das Gegenstück. Echtes Auswechseln gehört zu den Feldspielen und wird dort entworfen.

## 3. Hört er? Persönlichkeit entscheidet

Grundlage sind die neun Persönlichkeitswerte (Kern gebaut in #2375, `persoenlichkeitVon`). Grundsatz von dort: Persönlichkeit bestimmt, **was** jemand tut, nie **wie gut**.

**Folge-Chance** = 70 % + (Professionalität − 50) × 0,5, dazu:

- Befehl passt zum Naturell: +12, Befehl geht gegen das Naturell: −12 (Tabelle unten)
- eigener Kapitän mit Führung ab 70 ist im Spiel: +5
- schlechte Moral: −8
- geklemmt auf 30 % bis 95 %

| Professionalität | 20 | 50 | 80 | 100 |
|---|---|---|---|---|
| Folge-Chance ohne Zuschläge | 55 % | 70 % | 85 % | 95 % |

| Befehl | passt zu | geht gegen |
|---|---|---|
| Angriff! | Ehrgeiz oder Aggressivität ab 65 | Nervenstärke bis 35 |
| Bleib im Feld! | Teamgeist ab 65 | Ehrgeiz oder Rampenlicht ab 70 |
| Opfere dich! | Teamgeist oder Loyalität ab 65 | Ehrgeiz oder Rampenlicht ab 70 |
| Zurück zum Heiler! | Nervenstärke bis 35 | Aggressivität ab 80 (Hitzkopf) |
| Alle auf ihn! | Ziel ist ein Rivale (Beziehungen) | Ziel ist ein Freund |
| In die Falle! | Fairness bis 30 (Schlitzohr) | Fairness ab 75 (Sportsmann) |

- **Anzeige nur in Worten:** hört fast immer (ab 85 %), hört meist (70 bis 84), mal so, mal so (50 bis 69), hört selten (unter 50). Bei eigenen Spielern darf die Zahl der Professionalität dabeistehen (Chris, 16.12.: Zahlen nur im eigenen Team).
- **Haltung und Team-Zurufe:** Jeder Spieler würfelt einzeln. Es folgen also oft nur vier von sechs, und das sieht man.
- **Der Würfel ist kein Zufall der Maschine:** Er kommt aus der Saat des Spiels, dem Zeitpunkt und dem Spieler. Der Server rechnet exakt dasselbe nach.
- Hört einer nicht, steht „HÖRT NICHT“ über ihm, der Einblender sagt es, der Kommentar darf nachtreten. Später kann das in Beziehungen und Kapitäns-Themen einfließen (nicht Teil des ersten Baus).

## 4. Rundfahrt (Zeitfahren, drei Etappen)

Die Fahrer entscheiden heute schon selbst über Angriff, Mitgehen, Nachjagen, Ablösung und Schlusssprint (R6, R7). Ein Befehl greift genau in diese Entscheidungen ein.

### Zurufe an einen Fahrer (Feld-Etappen)

| Zuruf | Was er ändert | Preis und Risiko | Wirkt bis |
|---|---|---|---|
| **Angriff!** | Der Fahrer greift jetzt an (sechs Sekunden volles Tempo wie in R6), statt auf seine eigene Stelle zu warten. | Der Angriff kostet Kraft wie jeder andere. Am falschen Ort (flach, Gegner am Hinterrad) gehen andere mit, und er steht im Schlusssprint leer da. | Ende des Angriffs |
| **Bleib im Feld!** | Kein eigener Angriff, kein Nachjagen, er bleibt im Windschatten und spart Kraft. | Fährt vorn eine Gruppe weg, ist er nicht dabei. Die gesparte Kraft nützt nur, wenn hinten noch ein Berg oder Sprint kommt. | Schlusssprint (88 % der Etappe) |
| **Opfere dich!** | Ein Helfer geht an die Spitze und führt lang für den Kapitän. Ist eine Gruppe ohne eigenes Team weg, jagt er sie. | Er fährt sich leer, fällt zurück und verliert selbst Zeit. In der Team-Wertung zählt seine Zeit mit, in der Solo-Wertung kostet es seinen Platz. | seine Kraft unter 15 % fällt oder Etappenende |

In der **Zeitfahr-Etappe** (jeder allein, kein Windschatten) gibt es genau einen Zuruf: **Volles Risiko!** Der Fahrer nimmt Kurven und schwere Abschnitte (Eis, Kopfstein) schneller. Geht es gut, gewinnt er Zeit, sonst rutscht oder stürzt er öfter.

### Haltung des Teams

| Haltung | Verhalten | Preis |
|---|---|---|
| **Für den Kapitän** (Standard) | Helfer bleiben beim Kapitän und lösen vor ihm ab. | Helfer fahren nicht auf eigene Rechnung. |
| **Tempo machen** | Das Team geht geschlossen nach vorn und zieht das Feld lang. Fluchtgruppen werden gestellt, Schwache fallen ab. | Kostet die Kraft des ganzen Teams. Starke Gegner sitzen bequem dahinter. |
| **Freie Fahrt** | Jeder fährt für sich, keiner hilft. | Der Kapitän steht im Wind allein. Gut, wenn er heute nichts hat. |

**Etappentafel:** Zwischen den Etappen steht die Uhr ohnehin. Dort wechselt man Haltung und Kapitän, ohne einen Eingriff zu zahlen. Eine Auszeit gibt es in der Rundfahrt nicht, ein Rennen hält nicht an.

## 5. Team-Deathmatch (Respawn, 4:00)

Die Kämpfer stehen heute schon nach Rolle, wählen Ziele, ziehen sich unter 35 % Leben zum Heiler zurück, heilen, fangen ab, brechen Pappwände und springen über die Stachelplatte (P8a bis P9).

### Zurufe

| Zuruf | Was er ändert | Preis und Risiko | Wirkt bis |
|---|---|---|---|
| **Zurück zum Heiler!** (ein Spieler) | Er löst sich sofort und geht zum eigenen Heiler, auch wenn er noch über der Schwelle ist. | Vorn fehlt einer, die Linie hat eine Lücke, und er schaltet in der Zeit niemanden aus. Lebt kein Heiler, wartet er nur am Rand. Hitzköpfe hören schlecht. | 60 % Leben oder 8 Takte |
| **Alle auf ihn!** (Team, ein Gegner als Ziel) | Wer das Ziel erreichen kann, wechselt darauf. | Alle anderen Gegner sind frei. Steht das Ziel hinter ihrer Front, müssen die Nahkämpfer durch die Linie. Ihre Wächter können abfangen. | Ziel fällt oder 6 Takte |
| **In die Falle!** (Team) | Die Linie weicht hinter die Stachelplatte und hält dort, Nahkämpfer rempeln Gegner Richtung Falle. | Man gibt Boden auf, ihre Fernkämpfer schießen frei. Kluge Gegner springen drüber. Schnappt die Falle leer zu, war es umsonst. | nächstes Zuschnappen (höchstens 9 Takte) |

### Haltung des Teams

| Haltung | Verhalten | Preis |
|---|---|---|
| **Vorrücken** | Linie weiter vorn, Rückzug erst unter 25 % Leben. | Mehr eigene Tote, Heiler stehen weiter weg. |
| **Linie halten** (Standard) | wie heute | wie heute |
| **Einigeln** | Linie nah am eigenen Heiler, Rückzug schon unter 50 %. | Wenig eigene Ausschaltungen, der Gegner bestimmt das Spiel. Gut, um eine Führung zu halten. |

### Auszeit (eine je Spiel, zählt als Eingriff)

- Die Uhr steht **sechs Sekunden**. Beide Teams gehen in ihre Reihen zurück, das Knäuel löst sich. Wut und Revanche-Lust kühlen ab.
- **Alle regenerieren etwas Ausdauer, auch die Gegner** (Chris, 16.12.). Keine Heilung von Leben, kein Vorteil für eine Seite.
- **Neue Anweisungen in der Auszeit** (Chris, 16.12.): Beide Teams dürfen die Haltung frei wechseln und jedem Spieler einen Zuruf mitgeben, der beim Wiederanpfiff gilt. Das kostet keinen weiteren Eingriff, der Hör-Würfel gilt wie sonst. Der Gegner ordnet sich also auch.
- Sinnvoll, um einen Lauf des Gegners zu brechen oder die eigene Linie zu retten. Schlecht, wenn man selbst gerade Oberwasser hat.
- In den letzten 30 Sekunden (ohne Rückkehr) gibt es keine Auszeit.

## 6. Sichtbar im Bild

Jeder Eingriff läuft in derselben Folge ab, bei Mensch und KI gleich:

1. **Ruf:** Wellen am Boden um den Angesprochenen, Farbe des rufenden Teams.
2. **Etikett über dem Kopf** mit Ruf-Zeichen (ANGRIFF, RÜCKZUG, ZIEL, LOCKEN, TEMPO). Das Ruf-Zeichen unterscheidet „auf Befehl“ von „aus eigenem Antrieb“. Verweigert: gestricheltes graues Etikett HÖRT NICHT.
3. **Einblender** an der heutigen Stelle direkt unter der Kopfzeile: Befehl, wer, verbleibende Eingriffe. Grau, wenn keiner hört.
4. **Kamera hält mindestens 1,2 Sekunden** auf Akteur und Ziel (Rückzug: Kämpfer und Heiler, Fokus: Ziel und die Angreifer, Falle: Platte und Linie).
5. **Wirkung am Boden:** Weg zum Heiler, Ring und Fadenkreuz am Ziel, Warte-Linie hinter der Falle, bei der Auszeit beide Reihen.
6. **Kommentar** bekommt je Befehl und für „hört nicht“ eigene Anlässe.

Alles sind Etiketten, Ringe, Linien und die vorhandenen Posen. **Keine neue Figur, keine neue Animation, keine PixelLab-Bestellung.**

## 7. Trainerbank im HUD

- **Platz: unter den eigenen Spielerkarten.** Dort liegt heute links die Streckenkarte (Rundfahrt) bzw. die Rollen-Legende (TDM). Beide wechseln auf die freie Stelle unter den Karten des Gegners. Nichts Bestehendes wird verdeckt. Steuert ein Mensch das Gastteam, sitzt die Bank rechts und die Karte bleibt links.
- **Inhalt:** drei Marken (Vorrat), Sperr-Uhr, drei Zuruf-Knöpfe, Haltung als Dreier-Schalter, Auszeit (wo es sie gibt), Schalter „Co-Trainer ruft selbst“.
- **Bedienung:** Spielerkarte anklicken (wie heute), dann Zuruf. Für „Alle auf ihn!“ klickt man eine gegnerische Karte.
- **Erklärungen nur beim Darüberfahren** (Chris, 16.12., gilt für das ganze UI): Was ein Befehl tut, sein Preis und ob der Spieler hört, erscheinen als Hover am Knopf, nicht als fester Text in der Bank. Dasselbe gilt für die Hinweiszeilen („Preis: …“, „gilt für alle, bis ihr wechselt“), die im Mockup zur Erklärung fest dastehen. Fest sichtbar bleiben nur Marken, Sperr-Uhr, Knöpfe und Haltung.
- **Tasten:** 1, 2, 3 Zuruf, Q, W, E Haltung, T Auszeit, Esc lässt los. Die Leertaste bleibt bei WEITER.
- **Größe:** Die Bank ist so breit wie die Kartenspalte (313 px bei 1920) bzw. wie die Streckenkarte (428 px). Abgleich bei 1920×1080, 2560×1440 und 1710×1112 gehört zum Bau.

## 8. KI, Co-Trainer, Mehrspieler

- **KI:** gleicher Vorrat, gleiche Sperre, gleicher Hör-Würfel. Sie ruft nach festen Lage-Regeln, entschieden aus der Saat:

| Lage | Befehl der KI |
|---|---|
| Rundfahrt: bester Fahrer sitzt mit Kraft ab 60 % im Feld vor passendem Gelände | Angriff! |
| Rundfahrt: Gruppe ohne eigenes Team ist über 3 s weg | Opfere dich! oder Tempo machen |
| Rundfahrt: eigener Fahrer ist vorn in der Gruppe | Für den Kapitän, Rest: Bleib im Feld! |
| TDM: Spieler mit 3 oder mehr Ausschaltungen ohne Tod fällt unter 45 %, Heiler lebt | Zurück zum Heiler! |
| TDM: gegnerischer Heiler oder Spieler mit Lauf ist erreichbar und unter 60 % | Alle auf ihn! |
| TDM: Rückstand ab 3 und die Falle schnappt in höchstens 3 Takten | In die Falle! |
| TDM: Gegner hat 3 Ausschaltungen in Folge | Auszeit |

- **Schwierigkeitsgrade** (später): bessere Wahl des Zeitpunkts, nie mehr Eingriffe, nie bessere Zahlen.
- **Co-Trainer:** Schaut ein Mensch nicht zu (Quick-Sim, abwesend, delegiert), ruft der Co-Trainer nach denselben Regeln wie die KI. Zuschauen ist also kein Zwang. Das vorhandene Datenfeld `zurufPlan` (Anlässe Rückstand zur Hälfte, Führung im letzten Drittel, Unterzahl) wird zur Vorab-Anweisung an den Co-Trainer.
- **Delegation** (`isBereichDelegiert`, neuer Bereich „Eingriffe“): Voll selbst, Halbautomatik (Co-Trainer schlägt vor, der Knopf leuchtet, ein Klick bestätigt, sonst verfällt der Vorschlag), Voll KI. Ein Spiel wartet nie auf einen Menschen.
- **Mehrspieler:** Jeder Mensch hat seine Bank für sein Team (`activeManagerTeamId`, `canOwnerManageTeam`), nie hart ein Team oder Benutzer. Schreiben nur über `authorizeServerRoomWrite`. Spielen zwei Menschen gegeneinander, sieht jeder die Rufe des anderen im Bild wie die der KI.

## 9. Technik

- **Buchung (aus dem Interview):** Vorab gerechnet wird der Verlauf ohne Eingriff des Menschen. Ruft der Mensch, rechnet die Simulation ab diesem Zeitpunkt neu, schneller als Echtzeit. Gebucht wird **Saat plus Liste der Eingriffe**, der Server rechnet nach:
  `eingriffe: [{ t, teamId, art: "zuruf" | "haltung" | "auszeit", befehl, spielerId, zielId }]`
- Die Eingriffe der KI entstehen in der Simulation selbst aus der Saat und brauchen keinen Listeneintrag.
- **Stempel** `seasonState.eingriffeRegel` (aus | neu), Abfrage nur über `eingriffeRegelFuer(gameState)`, Rückweg `OLY_EINGRIFFE=aus` bzw. `aus-sofort`. Neues Spiel ab Saison 1, laufender Spielstand ab dem nächsten Saisonwechsel. Anlegen mit `node scripts/neue-regel.mjs`.
- **Fingerabdruck:** Mit leerer Eingriffsliste und Regel „aus“ bleibt jede Zeile gleich. Mit Regel „neu“ ändern sich die Zeilen der betroffenen Disziplin (KI ruft), dazu eine neue Schutzsumme EINGRIFFE mit fester Befehlsliste.
- **Abnahme:** rho bleibt wie bisher gegen die reine Eignung ohne Zurufe gemessen. Neu kommen zwei Prüfungen dazu (Messläufe nur nach Chris' Ja):
  - **Blind-Test (kein No-Brainer):** Eine Bank, die wahllos ruft, darf im Schnitt nicht besser abschneiden als eine Bank, die schweigt.
  - **Korridor:** Eine Bank mit den KI-Regeln gegen eine schweigende Bank gewinnt bei gleich starken Kadern etwa 3 bis 8 Prozentpunkte öfter, nicht mehr.
- **Sicht-Wächter:** neuer Punkt „Befehl sichtbar“ (Etikett da, Akteur und Ziel im Bild, Kamera hält 1,2 s).

## 10. Dasselbe Muster für die anderen Disziplinen

Jede Disziplin bekommt höchstens **drei Zurufe, drei Haltungen und, wo das Spiel anhalten kann, eine Auszeit.** Die Befehle greifen immer in eine Entscheidung ein, die die Figuren ohnehin treffen (wen angreifen, wann wagen, wo stehen). Welche drei es je Disziplin sind, gehört in das jeweilige Varianten-Konzept, nicht hierher.

## 11. Bauschritte (je ein kleiner PR)

| Schritt | Inhalt | Hinweis |
|---|---|---|
| E1 | Kern: Stempel `eingriffeRegel`, Befehls-Tabelle je Disziplin, Vorrat, Sperre, Hör-Würfel aus Saat, Vorschau-Funktion. Keine Arena-Wirkung. | Fingerabdruck gleich |
| E2 | Motor nimmt eine Eingriffsliste an und rechnet ab dem Zeitpunkt neu. Test: gleiche Liste ergibt gleiches Ergebnis, leere Liste ergibt den heutigen Verlauf. | Arena-Engine, Opus-Review |
| E3 | Rundfahrt: drei Zurufe, drei Haltungen, Volles Risiko, Etiketten und Einblender, Sonde. | Wertung, Soll-Zeilen nennen |
| E4 | Trainerbank im HUD mit Tasten und Vorschau, Karte und Legende wechseln die Seite, Abgleich gegen dieses Mockup. | reine Anzeige |
| E5 | TDM: drei Zurufe, drei Haltungen, Auszeit. | Wertung, Soll-Zeilen nennen |
| E6 | KI-Regeln, Co-Trainer, Delegation, Schreibweg für Mehrspieler. | |
| E7 | Kommentar-Anlässe, Sicht-Wächter „Befehl sichtbar“. | |
| E8 | Abnahme: Blind-Test und Korridor. | Messung nur nach Chris' Ja |

Erste spielbare Fassung nach E4 (Rundfahrt). Voraussetzung: Rundfahrt R6/R7 und TDM P8/P9 sind auf `main`, der Persönlichkeits-Kern ist gebaut.

## 12. Chris' Entscheidungen (16.12.) und was offen bleibt

- **Menge:** Drei Zurufe je Spiel sind in Ordnung, bei etwa sechs Minuten je Spiel in den größeren Runden. Die Spiele müssen dafür interessant genug sein, um diese Zeit zu füllen.
- **Haltung:** kommt rein.
- **Co-Trainer:** Bei KI-Spielen und wenn der Mensch nicht zuschaut, ruft der Co-Trainer. „Das ist klar.“
- **Auszeit:** Man gibt den Spielern noch einmal Anweisungen, und alle regenerieren etwas Ausdauer, auch die Gegner (Abschnitt 5).
- **Erklärtexte:** grundsätzlich als Hover, nicht fest im UI (Abschnitt 7).
- **Noch offen:** Ist der Eingriff weg, wenn der Spieler nicht hört? Vorschlag bleibt ja. Wie viel Ausdauer die Auszeit zurückgibt, wird beim Bau mit Zahl vorgeschlagen (Schritt E5).

## 13. Mockup: was echt ist und was gestellt

- **Echt:** Beide Hintergründe sind Aufnahmen aus der App bei 1920×1080 (Rundfahrt R7, TDM P8c vom 15.12.), also die isometrische Arena mit dem heutigen HUD. In den TDM-Nahszenen ist der Bildausschnitt doppelt groß gezogen (so hält die Regie drauf).
- **Gestellt:** Trainerbank, Etiketten, Ruf-Wellen, Wege, Einblender, alle Zahlen der Vorschau. Die Vorschau in Szene 2 und die Hinweiszeilen in der Bank zeigen den Hover-Zustand; im Bau stehen sie nicht fest da. Die Figuren bewegen sich im Mockup nicht. Im TDM-Bild ist der grüne Rückzugspfeil zum Heiler schon Teil der echten Aufnahme.
- Zehn Szenen: Rundfahrt (Ruhe, Zuruf scharf, gerufen und befolgt, hört nicht, der Gegner ruft), TDM (Ruhe, Zurück zum Heiler, Alle auf ihn, In die Falle, Auszeit des Gegners).

## 14. Verbrauch

Konzept-Thread 16.12.: 100 % Fable, keine Subagenten. Selbstschätzung etwa 2 bis 3 Mio. Tokens; die echte Zahl steht in der App.
