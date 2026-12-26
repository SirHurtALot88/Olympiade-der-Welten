# Climbing-Kurzfassung (Probe, 26.12.)

Chris, 26.12.: „simulieren wir sauber aber zeigen nur das bestof der sportschau quasi“ · „für die zusammenfassung muss aber kamerafürhung und verständnis der kamera ki und szenen die gezeigt werden sauber programmiert sein damit es nicht willkührlich ist“ · „so ne zusammenfassung vom climbing mit allen kannst du gerne mal probieren und vorbereiten“. Ramona: die Kommentatoren sollen sich wirklich unterhalten.

**Grundsatz:** Das Spiel wird gerechnet wie bisher (jeder Tick, gleiche Saat, gleicher Zufall). Die Kurzfassung ist nur eine Auswahl, welche Ticks man sieht. Normales Tempo in jeder Szene, dazwischen harte Schnitte; kein Zeitraffer, keine Zeitlupe. Reine Anzeige: alles in `<hash-aus>`-Blöcken, kein `rr()`, kein Feld an Läufern/Kletterern, Fingerabdruck und Eingabe-Hash unverändert.

## 1. Ablauf

1. **Mitschnitt** (vor dem Anpfiff, stumm): das Spiel einmal über `MOTOREN.climbing.sichern/vorher/bau(saat)/…/zurueck` durchrechnen (Muster `canyonEreignisZeiten`), alle 0,25 Sim-s eine Probe: je Kletterer Anteil (`u.hoch`), Zustand, Puste, Gebiet; dazu `bahnTeamstand().seiten` und Rangfolge; am Ende `CANYON.ereignisse`, Zielzeiten, Endstand.
2. **Drehbuch** = reine Funktion `kfDrehbuch(mitschnitt)`. Kein Zufall, keine Uhr, kein localStorage, **nicht abhängig vom eigenen Team**. Damit bekommen zwei Zuschauer desselben Spiels zwingend dasselbe Drehbuch (`kennung` = Hash über Szenen und Dialog).
3. **Abspielen:** `loop()` tickt normal. Ist das Ende einer Szene erreicht: Schnitt (Blende 0,5 s, `acc` steht), dahinter werden die ausgelassenen Ticks stumm gerechnet (`schnelldurchAktiv`, dieselbe `anzeigeSechzigstel()`), dann springt die Kamera hart auf die nächste Szene.
4. **Sicherung:** Weicht das sichtbare Spiel vom Mitschnitt ab (Ereignis oder Stand am Schnitt passt nicht), schaltet die Kurzfassung ab und zeigt das ganze Spiel weiter.

## 2. Regie-Regeln (je Regel ein Test)

Zeiten in Zuschauersekunden (Sim-s × `CANYON_ZEIT_DEHNUNG`).

| # | Regel |
|---|---|
| R1 | **Zuerst die Geschichte.** Genau eine, in dieser Reihenfolge: `sensation` (Sieger-Team war nach Eignungssumme mindestens 8 % schwächer, oder Tagessieger war in der unteren Hälfte der Eignungsrangliste) · `aufholjagd` (Sieger-Team lag nach der Halbzeit des Siegerlaufs noch hinten, oder der Tagessieger war dort höchstens Dritter bei k=2 bzw. Fünfter) · `drama` (Sturz oder Abrutschen hat die letzte Führung gedreht) · `duell` (Hauptfiguren wechseln mindestens zweimal die Führung oder kommen binnen 6 s an) · sonst `machtprobe`. |
| R2 | **Zwei Hauptfiguren**, je Team eine: das Paar mit der größten Spannung = Führungswechsel ×3 + 4 wenn Zielabstand < 6 s + 3 wenn beteiligt an der letzten Wende + 2 je Bester des Teams nach Eignung. Gleichstand: kleinere ids. Favorit = höhere Eignung. |
| R3 | **Wendepunkte sind Pflicht.** Wende = die Führung im Spielstand geht von Team X zu Team Y und beide Zustände halten ≥ 8 s (die letzte Führungsübernahme des Siegers immer, auch wenn kürzer). Jede Wende bekommt eine Szene. Passen nicht alle ins Budget, fallen zuerst die Kür-Szenen weg, dann werden Pflichtszenen auf ihr Mindestmaß gekürzt; eine Pflichtszene fällt nie weg. |
| R4 | **Ursache zeigen.** Zu jeder Wende wird das Paar gesucht, dessen Reihenfolge kippte, und dessen letzte Ursache in den 14 s davor (Sturz, Abrutschen, Fehlgriff, Wackeln, Rast, Wegwechsel des Verlierers; Rangeln, Überholen, Hilfe für den Gewinner). Liegt die Ursache weiter als 9 s zurück, wird sie eine eigene Szene davor. |
| R5 | **Vier Teile je Szene:** Anlauf 4,5 s, Aktion, Ergebnis, Reaktion 3,5 bis 5 s. Mindestens 8 s, höchstens 20 s (Finale 26 s, weil dort die Wette eingelöst wird). |
| R6 | **Kür nach Punkten:** Sturz 8, Abrutschen 7, Rangeln 7, fremdes Team überholt 5, zieht hoch 5, Seilbrücke wackelt 4, Lippe 4, Wegwechsel 4, Fehlgriff 3, schiebt 3; +3 wenn das Ereignis binnen 8 s einen Platz zwischen den Teams kostet oder bringt (steht als „Folge“ in der Begründung), +2 Hauptfigur, +1 in den Top 3, −3 je schon gezeigter Szene gleicher Art. Fehlgriff und Wegwechsel zählen **nur** mit Folge. Berührungen (Rangeln, Überholen, Hilfe) zählen **nur bei echter Nähe** (höchstens 150 Welt-Einheiten); Hochziehen und Anschieben im Solo-Duell gar nicht. **Roter Faden:** Gibt es zwischen Vorstellung und Finale kein sichtbares Überholen der Hauptfiguren, zeigt eine Szene den Zwischenstand ihres Duells, und zwar dort, wo beide nah beieinander sind und die Rangliste zum Bild passt. Mindestens eine Szene je Gebiet, wenn dort etwas ab 4 Punkten passiert ist. |
| R7 | **Vorstellung** 16 s ab Start (Hauptfiguren im Bild, Wette). **Glocke:** War vor den Hauptfiguren schon jemand oben, eine kurze Szene dazu. **Finale:** die letzten 12 s bis zur Glocke der vorderen Hauptfigur, danach die Reaktion der unterlegenen. **Entscheidung:** der Moment, in dem der Sieg rechnerisch feststeht (Solo-Duelle: genug Paare entschieden; sonst der letzte Wechsel im Spielstand), wenn ihn das Finale nicht schon zeigt. **Schluss:** die letzten 8 s des Letzten. **Solo-Duelle, nach dem sicheren Sieg Schluss:** nach der Szene, in der der Sieg feststeht, kommt nur noch der Schluss (Wenden und Kür danach scheiden aus; die Hauptfiguren werden so gewählt, dass die frühere Glocke ihres Paars spätestens beim sicheren Sieg fällt). Gibt es vorn nicht genug Momente, wird die Fassung kürzer, nie gestreckt. |
| R8 | **Länge:** Ziel 120 s bei k=2, 130 s bei k=3/4, 140 s bei k=5/6; nie über 180 s. Fenster, die sich überlappen oder weniger als 4 s auseinanderliegen, werden zu einer Szene verschmolzen (dann gilt die 20-s-Grenze nicht). |
| R9 | **Stand nach jedem Schnitt:** Tafel für 3 s, links neben der Anzeigetafel unter den Kärtchen oben links, nie tiefer als deren Unterkante; die Kamera hält Figuren darunter weg: neue Uhr, Gebiet, Spielstand, wer vorn ist und wie viel Meter Vorsprung, und ein Satz „Seitdem:“ (was in der Lücke passiert ist, höchstens 2 Punkte). |
| R10 | **Kamera:** je Szene fest: Beteiligte aus der Szene, Akteur und Ziel zusammen im Bild, in der Reaktion auf den, für den sich etwas geändert hat (2 s), dann zurück auf beide. Eine Szene = eine Einstellung mit Fahrt, kein Schnitt in der Szene. |
| R11 | **Begründung:** jede Szene trägt `grund` (deutscher Satz mit Namen und Zahlen). Abrufbar über `window.__arena.kurzfassungProbe()`; auf der Zeitleiste als Hinweis, erst wenn die Szene vorbei ist. |
| R12 | **Grosser Stand in Solo-Duellen:** solange die Kurzfassung läuft, zählen Anzeigetafel, Zeile darunter („noch offen“ bei Gleichstand), Tafel und Sätze nur **entschiedene** Duelle (Duell i = i-ter Ankömmling gegen i-ten, entschieden mit der früheren Glocke, `kfEntschieden`); die kleinen Duellkästen bleiben live. |
| R13 | **Nichts verraten:** vor dem Ende steht nirgends der Sieger, der Geschichten-Typ oder die Zahl der Szenen, die noch kommen. |

**Ziel-Aufstellung (65-05, `CI_PLATZ`):** Wer oben ist, bleibt 1,2 s an der Glocke und geht dann auf seinen festen Platz nach Rang: zwei Reihen auf der Dachfläche, Fahne und Buzzer bleiben frei. Vordere Reihe Name unter den Füßen, hintere über dem Kopf. Gilt auch für „Ganzes Spiel“.

**Ein Klick genügt:** „Kurzfassung ansehen“ und „Ganzes Spiel“ in der Vorstellung starten das Spiel von selbst (`starteVonSelbst` in `arena-kurzfassung.ts`; als Vollfläche liegt der Startknopf in der Leiste über der Bühne).

## 3. Gespräch

Dateien: `arena-engine/70-03-climbing-gespraech.js` (Texte, von Opus geschrieben), Auswahl darin als reine Funktion. Eine **Wette** zieht sich durch: Gorrak setzt auf den Favoriten der beiden Hauptfiguren, Vex auf die andere. Vier Einsätze stehen zur Wahl (Zeche, Stiefel putzen, laut loben, im Stehen kommentieren), die Kennung des Drehbuchs wählt aus; so lesen zwei Zuschauer dasselbe. Am Anfang der Einsatz, im Anlauf der Szenen geht der Streit darüber weiter (`faden`), das Geschehen unterbricht ihn (`KG_EREIGNIS`, eigene Fassung, wenn es Gorraks oder Vex’ Wahl trifft), beim Zwischenstand oder Überholen der Rückgriff auf die Wette, im Finale die Auflösung, danach das Nachspiel und der Ausklang. Zeilen überlappen nie und werden nie vom Schnitt abgeschnitten, keine Zeile fällt zweimal. Der Endstand wartet höchstens 3,4 s, bis sie ausgeredet haben. Dauer einer Zeile: `max(1.8, 0.8 + 0.33 × Wörter)` s, 0,25 s Pause. Passt ein Wortwechsel nicht, wird eine kürzere Fassung genommen; der Streit um den Einsatz weicht immer dem Geschehen.

## 4. Bedienung

Vorstellung (nur Climbing): **Kurzfassung ansehen** (Hauptknopf) · **Ganzes Spiel** · **Nur Ergebnis** (heutiges Quick-Sim). Im Spiel dieselben Wege in der Leiste. Rückweg: `localStorage olyKurzfassung=0`.

## 5. Vorschläge zur Rechnung (nicht gebaut, Chris entscheidet)

Die Probe ändert an der Rechnung nichts. Beim Ansehen fiel auf:

1. **Solo-Duell trotz Seilschaft:** Auch wenn Bester gegen Besten geklettert wird, zieht und schiebt die Rechnung noch Mitspieler (im Beispiel mit sechs Spielern 13-mal hochziehen). Im Bild gibt es dort kein Seil. Vorschlag: im Solo-Duell keine Hilfe, neuer Stempel, Neuabnahme.
2. **Hilfe über die halbe Wand:** Hochziehen wird auch gerechnet, wenn beide weit auseinander sind (bis 819 Einheiten, gut acht Figurenbreiten). Das widerspricht der Regel vom 13.12. (Kontakte nur bei echter Nähe). Vorschlag: Hilfe nur bei höchstens 150 Einheiten.
3. **Rangliste und Bild:** Der Platz zählt den Anteil am eigenen Weg. Bei verschieden langen Wegen steht jemand kurz als „vorn“ da, der sichtbar dahinter ist. Vorschlag: Rest der Strecke in Zeit statt Anteil.
4. **Zu wenig Kampf um den Stand:** In rund 40 geprüften Spielen kippte die Führung kein einziges Mal nach dem Anfang. Mehr Berührungen (Rangeln, Überholen) an Engstellen würden Wendepunkte erzeugen, die die Regie schon zeigen kann.
5. **Schwache Kletterer brauchen sehr lang** (sechs gegen sechs: der Letzte kommt nach 7:33 an, entschieden ist es nach 2:52). Vorschlag: Zeitgrenze oder das Spiel endet, wenn alle Paare entschieden sind.

## 6. Wo was steht

| Baustein | Datei |
|---|---|
| Mitschnitt, Drehbuch (R1 bis R9, R11, R12) | `arena-engine/65-06-climbing-kurzfassung-regie.js` |
| Abspielen, Schnitt, Kamera (R10), Tafel, Zeitleiste, Sonden | `arena-engine/65-07-climbing-kurzfassung-abspielen.js` |
| Gespräch | `arena-engine/70-03-climbing-gespraech.js` |
| Knöpfe, zu zweit | `app/foundation/battle-arena/arena-kurzfassung.ts`, `lib/room/arena-sync-state.ts` |
| Tests | `tests/climbing-kurzfassung-regie.test.ts`, `tests/climbing-gespraech.test.ts`, `tests/climbing-kurzfassung-app.test.ts` |

Drehbuch mit Begründungen im Browser: `window.__arena.kurzfassungProbe()`. Bild für Bild (Aufnahme): `window.__arena.kurzfassungBild(0.05)`.

**Weitere Disziplinen:** Drehbuch und Gespräch sind reine Funktionen über einem Mitschnitt; neu sind je Disziplin nur Ereignispunkte, Kamera und die Wortwechsel zum Geschehen. Zuerst Chris’ Urteil zur Probe abwarten.
