# Zurufe / Eingriffe des Managers (Stempel `eingriffeRegel`)

Konzept: `docs/design/eingriffe-im-spiel-16-12.md`. Gebaut am 30.12., angeschlossen ist zuerst nur das Zeitfahren (Rundfahrt).

## Chris

- 30.12.: "1 ok" auf "Darf ich Zurufe wie ,Angriff!' oder ,Bleib im Feld!' bauen?"
- 30.12.: Die Eingriffe (wie Sounds, Folgen, Verletzungen, Best-of) sollen später in **jede** Disziplin: "das sind ja eigentlich allgemeine Sachen".
- 02.01.: "wenn ich dem sage, schützt den Kapitän, dass der das macht, dass der Kapitän dann auch wirklich Ausdauer einspart oder Puste. Da müssen die Systeme sauber ineinander greifen und das auch zeigen." "manchmal hören die nicht auf einen" "Ich will irgendwo sehen, und wenn es erst im Endgame-Screen ist, ob sich das ausgewirkt hat."

## Regeln (für jede Disziplin gleich, Kern `arena-engine/20-10-kern-zurufe.js`)

- 3 Zurufe je Spiel und Team, danach 20 s Sperre; ein Haltungswechsel kostet auch einen (vor dem Start und in der Etappenpause frei).
- Hör-Wurf aus der Saat: 70 % + (Professionalität − 50) × 0,5 Punkte, Naturell ±12, Kapitän mit Führung +5, begrenzt 30 bis 95 %.
- Wer zuschaut, coacht selbst; der Co-Trainer ruft für KI, abwesende Menschen und beim Vorspulen. Umschaltbar.
- Ein angenommener Ruf wirkt 1 s später. Gebucht wird Saat plus Rufliste; Anzeige, Vorlauf, Buchung und Eingabe-Hash lesen dieselbe Liste.
- Nur neue Spiele. Rückweg `OLY_EINGRIFFE=alt` (ab dem nächsten Spieltag), Notbremse `=alt-sofort`. Ein laufender Spielstand bekommt die Regel nicht.
- Kein Zurückdrehen: ein Ruf darf nicht vor dem letzten liegen, und nach dem Ende des Spiels gilt für dieses Team keiner mehr.
- Im Arena-Reiter ist es eine Probe: die Rufe werden nicht gespeichert.

## Zeitfahren (`arena-engine/61-12b-zeitfahren-zurufe.js`)

Straßen-Etappen: **Angriff!**, **Bleib im Feld!**, **Opfere dich!**, Haltung Für den Kapitän / Tempo machen / Freie Fahrt. Zeitfahr-Etappe: **Volles Risiko!** (schneller in Kurven, Abfahrten, auf Belag; Sturzgefahr bei schwachen Nerven).

## Spürbare Folgen (Stempel `zurufWirkung`, 30.12.)

Chris 30.12.: "hat das spürbar mal positive und mal negative auswirkungen?" Vorher änderten 16 von 165 gehörten Rufen die Zeit um mehr als 1 s.

- Jeder Ruf hat eine passende Lage aus Kraft (im Vergleich zum Feld) und Rennstand. Passend: rund 8 s Gewinn bis ins Ziel, unpassend: rund 8 s Verlust (Tempofaktor auf den Rest, daher bei späten Rufen weniger).
- Angriff: nicht unter Feld-Schnitt und nach 15 % der Strecke zahlt sich aus, müde oder zu früh: kurzer Antritt, dann Einbruch. Feld: Müde in der Gruppe tanken, Frische verbummeln. Opfern: Gewinn beim Kapitän, wenn Helfer Kraft hat und höchstens 10 m entfernt ist, sonst zahlt der Kapitän. Risiko: Nerven und Kraft, sonst Rutscher und Zeitverlust.
- Je Fahrer und Etappe zählt nur ein Gewinn. Der Co-Trainer liegt in 40 % seiner Rufe daneben.
- Am Knopf steht die Lage (Kraft, Feld-Schnitt, Abschnitt, Gruppe), nie das Urteil.
- Nur neue Spiele (nur zusammen mit `eingriffeRegel`), Rückweg `OLY_ZURUF_WIRKUNG=alt`. Ohne Zuruf ändert sich nichts.
- Messen: `window.__arena.zurufWirkungProbe(saat)` und `zurufWirkungQa(true|false|null)`.

## Schützt den Kapitän (Stempel `zurufSchutz`, 02.01.)

Vorher war "Opfere dich!" eine Zeitgutschrift (der Helfer fuhr 0,0 s länger vor dem Kapitän), und die Haltungen "Für den Kapitän" und "Freie Fahrt" bewirkten praktisch nichts (Messung: 120 Rennen mit und ohne Ruf).

- **Team-Befehl "Schützt den Kapitän!"** (Taste T, kein Fahrer nötig): die Mitfahrer, die hören, fahren wirklich vor den Kapitän. Er spart Puste **nur**, wenn er dort in Windschatten-Lage ist (Bild = Wertung); die Helfer zahlen Mehrtempo und Führung im Wind. Keine Zeitgutschrift, die Zeit kommt allein daraus, dass die Puste länger reicht.
- **Zahlen** (`ZF_ZS` in `arena-engine/61-12b-zeitfahren-zurufe.js`): 40 % weniger Verbrauch hinter einem Helfer, 50 % hinter zweien; mitmachen kann, wer höchstens 18 m vor oder 8 m hinter dem Kapitän fährt und mindestens 10 % Kraft hat. Die gesparte Puste fährt der Kapitän im letzten Drittel (ab 65 %) bzw. sobald kein Helfer mehr da ist mit höherem Tempo aus, bezahlt aus dem Ersparten.
- **Größenordnung** (02.01., echter Kader): meist 10 bis 18 % Puste und 0 bis 7 s für den Kapitän. Deutlich schwächere Helfer kommen nicht mit, ein Ruf kurz vor dem Ziel bringt nichts; beides zeigt die Bilanz ehrlich als "keine Wirkung".
- "Opfere dich!" ist derselbe Schutz durch einen einzelnen Helfer.
- Nicht jeder macht mit: Hör-Wurf wie bisher, dazu harte Hindernisse ("zu weit weg", "zu leer", "Kapitän ist im Ziel"). Der Grund steht an der Figur, in der Trainerbank und am Ende.
- Die Haltung "Für den Kapitän" heißt unter dem Stempel "Normal fahren".
- Nur neue Spiele (Muster `ursprung` wie `eingriffeRegel`), nur zusammen mit `eingriffeRegel` und `zurufWirkung`. Laufende Spiele bekommen die Regel nicht. Rückweg `OLY_ZURUF_SCHUTZ=alt`, Notbremse `=alt-sofort`. Umschlag `formatByDisciplineId.zurufSchutz="neu"`; ohne Feld rechnet der Motor wie vorher.

## Zurufe zeigen: Muster für jede Disziplin

Die Anzeige gilt für alle Spiele mit Zurufen (reine Anzeige) und kennt keine Disziplin. Drei Stellen:

1. **Sofort:** in der Trainerbank eine Zeile "wer hört" (je Angesprochenem ein Chip: Haken = macht mit, Kreuz = hört nicht, gelber Strich = hört, kann aber nicht, jeweils mit Grund; `hoererArt()`), rund 8 s.
2. **Im Feld:** die Figur zeigt den Befehl bzw. "HÖRT NICHT: …", die Trainerbank den laufenden Zustand (Zeitfahren: "Schutz für …", gesparte Puste mit Balken, `seiten[i].schutz`).
3. **Am Ende:** Tafel "Deine Zurufe" (`ArenaZurufBilanz.tsx`, Formatlogik `lib/foundation/battle-arena/zuruf-bilanz.ts`): je Ruf Uhr, Abschnitt, wer folgte, Puste, Zeit, Plätze, Teamzeile. `window.__arena.zurufBilanz(seite)` rechnet denselben Lauf einmal mit und einmal ohne genau diesen Ruf (höchstens ein stummer Lauf je Aufruf, nichts geschätzt). Ohne eigenen Ruf keine Tafel.

Was eine Disziplin dafür in `ZR_ANSCHLUSS` meldet: `warum(befehl,w,hoert)` (kurzer deutscher Grund), `teamBefehle()` (Rufe ans ganze Team, sonst `[]`) und `lauf()` (stummer Lauf mit `{fahrer:{Schlüssel:{zeit,platz,puste,schatten}}, team:[s,s], ergebnis:[text,text]}`, dazu `betroffen`, `schluessel`, `abschnittNameVon`).

Vorschlag für die übrigen Gruppen (**ausdrücklich noch nicht gebaut**):

- Läufe und Staffeln: "Deck den Schlussläufer!"; Bilanz in Zeit und Puste.
- Mannschaftssport (Hockey, Basketball, Football): "Doppelt den Star!"; Bilanz in Gegner-Punkten und Puste.
- Kampf (TDM, Mini-DM, Battlefield): "Schützt den Heiler!"; Bilanz in erlittenem Schaden und Ausschaltungen.
- Duelle (Schach, Fechten): "Bleib ruhig!"; Bilanz in Fehlern und Duellpunkten.
- Bühne und Jury (Showcase, Wettessen): "Spar dir Kraft!"; Bilanz in Puste und Wertungspunkten.

## Die nächste Disziplin anschließen

1. Neues Engine-Modul `arena-engine/…-<disziplin>-zurufe.js`, das `ZR_ANSCHLUSS["<id>"]={…}` setzt (Vorbild 61-12b: `aktiv, saat, abschnitt, uhr, figuren, befehle, haltungen, naturell, grund, wirke, ki, zeige` …), in `reihenfolge.json` eintragen.
2. In der Disziplin je Rechenschritt `zrSchritt()`, bei Spielbeginn `zrNeu()`, in Sichern/Zurück `zrSichern()`/`zrZurueck()`, die Wirkung an ihren Entscheidungen; ohne Regel muss jeder Faktor exakt 1 sein.
3. Die Disziplin in `EINGRIFFE_DISZIPLINEN` (`lib/resolve/eingriffe-regel.ts`) aufnehmen. Knöpfe, Schreibweg, Mehrspieler und Buchung kommen dann von selbst.
4. Prüfen: Fingerabdruck unverändert, Sicht-Wächter, gleiche Liste gibt gleiches Ergebnis.

## Noch nicht gebaut

Delegation (Halbautomatik mit Vorschlag), Moral-Folge beim Überhören, Auszeit, Vorab-Anweisung an den Co-Trainer.

## Bekannt

Beim Zeitfahren weichen Live-Bild und nachgerechnetes Rennen um Zehntel ab. Das ist auch ohne Zurufe so (am 30.12. auf `main` gleich gemessen).
