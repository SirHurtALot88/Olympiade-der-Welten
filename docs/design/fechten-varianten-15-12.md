# Fechten: Varianten für mehr Spannung (15.12., dritte Runde mit D)

Mockup: `public/mockups/fechten-varianten-15-12.html` (Reiter A, B, C, D). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie das Showcase-, Schach- und Eiskunstlauf-Mockup. Das hier ist ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert.

**Stand 15.12. 12:30:** Chris gefällt A (Planke), B und C gefielen ihm nicht. Beide sind ersetzt: B ist jetzt „Blinder Fleck“ (der Schiri sieht nur, was im Blickkegel liegt), C ist „Brüchiger Boden“ (Plattenfeld mit Gong, Rissen und Bohle). Die erste Fassung (Touché-Staffel und Schlosshof) steht in der Git-Historie des PR, nichts davon ist mehr im Mockup.

**Stand 15.12. 13:29:** Chris fand C „kreativer, aber noch nicht das richtige“ und wollte weitere Ideen mit anderen Spielen als Vorbild. Vier Skizzen standen zur Wahl, er hat „Wortgefecht“ (Monkey Island) und „Gladiator-Gunst“ zu **D · Arena-Wortgefecht** kombiniert: Gladiatoren beleidigen sich, die Menge vergibt Gunst. D ist ein vierter Reiter, A, B und C bleiben unverändert.

## Worum es geht

Fechten ist heute Level 2: Die Duelle laufen nacheinander (Treffer-Treppe, Perioden), Kontakt ist da, aber man sieht kaum Raumgewinn, kaum Objekte und keine erkennbar kluge Entscheidung. Vorbild laut Bibel und Interview ist Nidhogg: sichtbares Vor und Zurück, Finten, Ausweichen, echte Treffer mit Blut, Dreck mit Verwarnung (Tritte, Sand in die Augen, Stoßen von der Bahn). Chris' Maßstab: 4 bis 6 Minuten zuschauen, ohne zu spulen.

Prämissen, die alle drei Varianten erfüllen sollen:

- Interaktion mit Objekten und Umgebung (nicht nur Figur gegen Figur).
- Sichtbar gute Entscheidungen: Finte, Abwarten, Risiko. Kein Rushen, Figuren dürfen tüfteln.
- Spannung aus knappen Momenten und Comebacks, nicht aus Vorwegrennen.
- Dreck passend zur Sportart, mit Folgen durch den Schiri (Karte, Zeitstrafe, Treffer zählt nicht). Kein Punktabzug aus der Bibel-Regel.
- KI dynamisch: Die Persönlichkeit gibt Neigungen, entschieden wird je Lage.
- Bild = Wertung, Akteur und Ziel sind bei jeder gerechneten Aktion zusammen im Bild, Kontakt nur bei Nähe.
- 3 bis 5 Minuten, Team- und Solo-Wertung, Arena isometrisch, Stufe 1 ohne neue Animationen.

## Die drei Varianten im Überblick

| | A · Planke (bleibt) | B · Blinder Fleck | C · Brüchiger Boden |
|---|---|---|---|
| Vorbild | Nidhogg, zweite Variante aus dem Interview | Schiri-Duell: Dreck ist nur strafbar, wenn er gesehen wird | Nidhogg im Raum, dazu ein Boden, der bricht |
| Idee in einem Satz | Planke über dem Abgrund, Treffer tötet, Respawn vor dem Sieger | Ein heller Blickkegel zeigt, was der Schiri sieht. Wartende lenken ab, Fechter schummeln im toten Winkel | Sechs Steinplatten über Wasser, Treffer stößt zurück, die Lücke tötet, der Gong lässt Platten brechen |
| Warum man zuschaut | Die Front wandert, jeder Sprung kann kippen | Man verfolgt den Kegel und fragt sich, ob der Trick klappt oder der Schiri zurückdreht | Man sieht den Riss kommen und den, der mit dem Rücken dazu steht |
| Moment 1 | Abwarten schlägt Finte | Der Blick wandert: Krug, Tritt im toten Winkel, 4 : 4 | Rücken zum Riss: Platte bricht, 1 : 0 |
| Moment 2 | Sprung, Fackelpfosten vom Rand | Ins Licht gedrängt, Enforcer wirft zu früh: Gelb | Die Bohle: Brücke gelegt, weggetreten, Gelb, 1 : 1 |
| Moment 3 | Stoß in den Abgrund, Gelb | Zu früh gewagt: Tritt im Kegel, Gelb, 5 : 4 | Der Sprung über die Lücke, 2 : 1 |
| Entscheidung | Wer wartet, wer springt | Wann ablenken, wann schummeln, wohin den Gegner drängen | Wohin schieben, wann die Brücke, wann springen |
| 2 bis 6 je Team | Kader rückt nach, 2 bis 6 Läufer | Ein Fechter, die anderen sind Ablenker oder Zeugen (1 bis 5) | Ein Fechter je Seite, die anderen Helfer und Nachrücker, mehr Platten bei mehr Slots |
| Neu im Rechenkern | Front, Respawn, Gelb verlängert den Respawn | Blickkegel des Schiris (Winkel, Dauer), Ablenkung, Sichtprüfung | Platten mit Bruchzeit, Rückstoß, Sturz, Bohle |
| Aufwand im Bau | hoch (neues Spielmodell) | niedrig bis mittel (Schicht über jedes Format) | mittel bis hoch (Platten, Gong, Bohle) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

| Kriterium | A · Planke | B · Blinder Fleck | C · Brüchiger Boden |
|---|---|---|---|
| **Lesbar, wer führt** | Front-Leiste mit fünf Arealen | Stand groß, Anzeige „Schiri schaut auf“ | Stand, sechs Plattenfelder mit Rissen, Gong-Zeit |
| **Knappe Momente** | Läufer stirbt drei Meter vor dem Ende | Matchball 4 : 3, Ausgleich im toten Winkel | Satz 1 : 1, Sprung über die Lücke |
| **Comeback** | Front dreht nach Rücken-Stich | Der Schmutzige gleicht aus, der Saubere nutzt die Gelb-Pause | Gast holt den Ausgleich über die Bohle, Heim stößt zurück |
| **Höhepunkt am Ende** | Lauf ins Ziel, Konfetti | Letzter Treffer nach der Pause | Rückstoß in die Lücke, Brücke weg |
| **Vier Minuten ohne Spulen** | Jede Minute ein neues Objekt | Jede Minute ein anderer Trick (Krug, Hut, Zuruf, Haken) | Jede Minute weniger Platten, engere Duelle |
| **Sichtbar gute Entscheidung** | Abwarten gegen Finte, Sprung | Ort wählen: im Kegel sauber, im Dunkeln schmutzig | Schieben mit dem Gegner vor dem Riss, Brücke oder Sprung |
| **Nicht gerusht** | Wartender steht still | Ithuriel wartet, merkt sich den Blick und handelt später | Wer nur wartet, steht irgendwann auf einer Lücke (der Boden zwingt, ohne zu hetzen) |
| **Dreck mit Folgen** | Gelb verlängert den Respawn | Gesehen: Gelb, Treffer zählt nicht, 4 s Pause. Ungesehen: zählt | Bohle wegtreten: Gelb, 4 s Pause |
| **Rollen nur als Tendenz** | Neigung und Lage | Ungeduldiger wirft zu früh, Vorsichtiger wartet | Wer springt, hängt an Mut und Lage |
| **Bleibt der Ausgang rangtreu?** (Einschätzung, nicht gemessen) | Risiko: Planke verstärkt den Führenden | Risiko: Ablenken ist unabhängig vom Können, muss klein bleiben (wenige Würfe, Schiri-Neigung) | Risiko: Boden bricht für beide gleich, rangtreu wenn die Risse nach Eignung gesetzt werden |

## KI: Persönlichkeit gibt Neigungen, die Lage entscheidet

| Entscheidung | Neigung aus | Lage, die sie kippt | Im Mockup |
|---|---|---|---|
| Finte statt gerader Ausfall | Torment | Gegner steht ruhig, Ausdauer hoch | A1 |
| Abwarten, Blick merken | Awareness, Determination | Der Schiri schaut gerade weg | B1, B2 |
| Ablenken (Krug) | Torment, Awareness | Eigener Fechter liegt hinten, Schiri schaut aufs Duell | B1 |
| Zu früh werfen | Ungeduld (Charakterzug) | Schiri sieht schon hin | B2 |
| Schummeln im toten Winkel | Torment | Blickkegel zeigt weg | B1, B3 |
| Gegner zum Riss schieben | Awareness, Dexterity | Riss hinter dem Gegner | C1 |
| Brücke legen, Bohle wegtreten | Torment, Speed | Gegner steht auf der Bohle, Schiri schaut hin oder nicht | C2 |
| Sprung über die Lücke | Dexterity, Mut | Platte bricht gleich | C3 |

Ausgang jeder Entscheidung: Neigung plus Lage plus Zufall, nie fest verdrahtet.

## Nähe-Regel: gemessene Abstände im Mockup

Kontakt (Stich, Tritt, Rückstoß, Treffer) nur bei echter Nähe, höchstens 1,4 m, gemessen im Mockup mit `fpos` an den Zeitpunkten der Aktionen. Objekte (Krug, Bohle, Gong) sind kein Kontakt zum Gegner.

| Szene | Wer mit wem | Abstand |
|---|---|---|
| A1 Ausfall Ronin | Ronin und Ithuriel | 1,32 m |
| A1 Riposte trifft | Ithuriel an Ronin | 0,98 m |
| A2 Sprung | Ithuriel über Yukine (Überflug) | 0,30 m |
| A2 Stich in den Rücken | Yukine an Ithuriel | 1,20 m |
| A3 Körperstoß | Devastator an Yukine | 1,17 m |
| A3 Letzter Stich, Riposte | Enforcer und Devastator | 0,84 m, 1,08 m |
| B Ausfälle im Abtasten | Ithuriel und Ronin | 0,86 m, 1,13 m |
| B1 Tritt, Stich trifft (4 : 4) | Ronin an Ithuriel | 1,16 m, 1,18 m |
| B2 Ausfälle in der Mitte | Ithuriel und Ronin | 1,19 m, 1,33 m |
| B3 Tritt im Kegel, Stich | Ronin an Ithuriel | 0,77 m, 0,90 m |
| B3 Treffer zum 5 : 4 | Ithuriel an Ronin | 0,67 m |
| B1 Krugwurf | Yukine zum Boden, Schiri 7,0 m weg (Wurf, kein Kontakt) | 7,0 m |
| C1 Ausfälle, Riposte trifft | Ithuriel und Ronin | 0,64 m bis 1,11 m, 0,95 m |
| C2 Enforcer gegen Ithuriel (Lippe und Bohle) | Enforcer und Ithuriel | 1,22 m, 1,35 m, 1,35 m |
| C2 Yukine tritt die Bohle weg | Yukine zu Ithuriel (Objekt, Ithuriel steht auf der Bohle) | 1,88 m |
| C3 Sprung, Parade, Riposte | Enforcer und Drop-Dead | 1,10 m, 1,01 m, 0,92 m |

Alles, was gerechnet wird (Stich, Stoß, Treffer, Sturz), hat Akteur und Ziel im Bild, die Kamera hält darauf. Kein Fernkontakt.

## Variante A · Planke

Fünf Areale auf einer Planke über dem Abgrund, Kampfrichter-Balkon, Wartebänke am Rand, Respawn-Pforten. Es kämpft immer einer gegen einen. Ein Treffer tötet, der Getötete kommt nach 3 Sekunden als nächster Fechter des Kaders vor dem Sieger zurück (so wie bei Nidhogg: Der Sieger hat sofort wieder einen Gegner, dazu kann er über ihn hinwegspringen). Wer das gegnerische Ende erreicht, gewinnt den Durchgang. Drei Durchgänge zu etwa 80 Sekunden.

- **Entscheidungen:** Abwarten gegen Finte, Sprung (Risiko: Der Rücken ist offen), Körperstoß in den Abgrund (Dreck).
- **Objekte:** Fackelpfosten (kippbar zum Feuerbalken), Kante, Pforten. Wartende am Rand dürfen den Pfosten bedienen, riskieren aber Gelb.
- **Gelb:** Der Bestrafte kommt 3 Sekunden später zurück. Das trifft im Mockup beide Seiten, deshalb bezahlt auch Enforcer für seinen Eingriff.
- **Gegen das Gummiband:** Respawn nach 3 s vor dem Sieger, das Ende liegt nie sicher.

## Variante B · Blinder Fleck

Eine Fechthalle mit Piste, der Kampfrichter sitzt auf einem Hochstuhl. Ein heller Blickkegel auf dem Boden zeigt, was er gerade sieht. Gefecht bis 5 Treffer, Stand im Mockup 4 : 3. Ein Fechter je Seite, die Wartenden sind Ablenker oder Zeugen.

- **Regel:** Schmutz (Tritt, Haken) ist verboten, aber nur strafbar, wenn der Schiri ihn sieht. Gesehen: Gelb, Treffer zählt nicht, 4 s Pause an der Warnlinie. Ungesehen: Der Treffer zählt. Kein Punktabzug.
- **Ablenker:** Die Wartenden haben einen oder zwei Würfe (Krug, Hut, Zuruf). Der Schiri dreht sich zum Lärm. Ein zu früher Wurf, bei dem der Kegel schon auf der Bank liegt, kostet den Werfer Gelb.
- **Entscheidungen:** Wohin schiebt der Fechter den Gegner (ins Licht, wo Schmutz nicht geht), wann wirft der Ablenker, wann schummelt der Fechter. Ithuriel wartet, merkt sich die Blickrichtung und drängt Ronin in den Kegel.
- **Objekte:** Hochstuhl, Kegel, Trefferlampen, Krüge auf den Bänken.
- **Persönlichkeit des Schiris** (Neigung, nicht fest): streng (breiter Kegel, schnelle Drehung), kurzsichtig (schmal), bestechlich (schaut lieber weg). Der Schiri lernt: Nach dem ersten Krug schaut er misstrauisch zur Bank.
- **Was dagegen spricht:** Ablenken hängt nicht am Können. Es muss selten und klein bleiben (wenige Würfe, kurze Wirkung), sonst leidet rho.

## Variante C · Brüchiger Boden

Sechs Steinplatten (je 2 × 4 m) über dunklem Wasser, links die Heim-Bank, rechts die Gast-Bank, oben der Kampfrichter-Balkon mit Gong. Ein Fechter je Seite am Zug, die anderen helfen oder rücken nach.

- **Regel:** Ein Treffer tötet nicht, er stößt einen Schritt zurück. Wer in eine Lücke fällt, gibt dem Gegner den Punkt, der Nächste rückt nach. Der Gong lässt eine Platte brechen, die Risse sind 3 Sekunden vorher zu sehen (Wackeln, Riss, Glühen im Dunkeln).
- **Entscheidungen:** Gegner mit dem Rücken zum Riss halten und schieben (Ithuriel), eine Bohle als Brücke legen (Yukine), auf der Brücke nachsetzen oder warten, über die Lücke springen (Enforcer), solange die eigene Platte noch hält.
- **Objekte:** Platten, Gong, Bohle, Wasser. Die Bohle ist ein Hilfsmittel, Wegtreten gilt als Schmutz: Gelb, 4 s Pause.
- **Gegen das Hetzen:** Wer nur wartet, steht irgendwann auf einer Lücke. Der Boden zwingt zum Handeln, aber immer sichtbar vorher.
- **Was dagegen spricht:** Aufwand (Platten, Gong, Bohle als Objekte mit Zustand), und der Boden darf Stärke nicht überstimmen: Die Bruchstellen müssen nach Lage und Eignung gesetzt werden, nicht zufällig.

## Variante D · Arena-Wortgefecht (neu, 15.12. 13:29)

Piste wie bei B, aber mit Gladiatoren-Arena: Menge auf den Rängen, Spruchbuch am Rand, Kampfrichter an der Seite. Vorbilder: der Beleidigungs-Schwertkampf aus Monkey Island (der Konter muss passen) und die Gunst der Menge in Gladiatoren-Arenen (Daumen hoch oder runter).

- **Regel:** Gefecht bis 4 Treffer. Vor jedem Treffer ruft einer einen Spruch, der andere muss mit der passenden Antwort kontern. Wer richtig kontert, bringt den Gegner aus dem Takt (er taumelt) und trifft. Wer stumm bleibt oder falsch antwortet, wird getroffen. Der Treffer selbst bleibt echtes Fechten.
- **Wie wirken die Antworten (Chris-Frage 15.12. 14:03):** Das Duell bleibt Fechten, das Wort ist nur ein Bonus. Der Wortgang verschiebt die Lage: Wer den Gang gewinnt, bekommt ein kurzes Zeitfenster, in dem der Gegner aus dem Takt ist, und eine etwas bessere Trefferchance (Größenordnung ±10 Punkte, nur ein Hebel, kein Ersatz). Ob der Stich dann sitzt, entscheiden weiter die Fechten-Attribute (Torment, Dexterity, Speed, Awareness, Power wie in der Matrix). Wer den Wortgang verliert, kann trotzdem treffen, nur schwerer. Der Spruch wird nicht von Menschen getippt: Die Stärke des Spruchs kommt aus Torment (mehr Torment, bessere Sprüche, der Gegner hat öfter keine Antwort), der Konter aus Awareness, dazu Zufall. Rechnerisch bleibt die Fechten-Matrix die Hauptsache. Vor einem Bau wird rho und Pp-Abweichung gemessen (nur nach Chris' Ja).
- **Gunst der Menge:** Gute Sprüche und Konter bringen Gunst (Anzeige −5 bis +5). Gunst gibt mehr Antwortzeit (Grundwert 4 s, je 2 Gunst-Punkte eine halbe Sekunde mehr oder weniger, zwischen 2 und 6 s). Am Ende zeigt die Menge den Daumen, das ist nur Show und zählt nicht in der Wertung.
- **Dreck mit Folgen:** Der heimliche Zettel mit der Antwort. Der Zwischenrufer lenkt den Schiri ab, der Zettelhalter hält ihn hoch. Gesehen heißt Gelb, 4 s Maulkorb für den Fechter, die Menge buht. Ungesehen funktioniert er. Kein Punktabzug.
- **KI-Neigungen:** Torment liefert den Spott (Anteil der gewagten Sprüche), Awareness den Konter. Ob gewagt wird, entscheidet die Lage: Schiri schaut weg, Fechter liegt hinten, Gunst ist niedrig.
- **Bild = Wertung:** Jeder Spruch ist eine Sprechblase am Sprecher, der Fechter reagiert sichtbar (taumelt), der Treffer folgt im Nahkampf. Die Kamera hält auf beide Fechter, bei Zettel und Gelb auch auf Zettelhalter und Schiri.
- **Was dagegen spricht:** Der Wortteil ist Kopfarbeit und kommt aus Torment und Awareness, nicht aus Intelligenz (nur 4 in der Matrix). Ob die Eignung in der Mechanik ankommt, muss vor einem Bau gemessen werden (Pp-Abweichung, rho). Texte brauchen einen Spruch-Fundus (Autorenarbeit, nicht Technik).

**Besetzung 2 bis 6 je Team** (jeder Slot hat eine sichtbare Aufgabe):

| Spieler je Team | Aufgaben |
|---|---|
| 2 | Fechter und Souffleur (Spruchbuch: flüstert die Antwort, die Wahl trifft der Fechter) |
| 3 | dazu Heizer (feuert die Menge an, bringt Gunst) |
| 4 | dazu zweites Spruchbuch (Spott oder Ehre, zwei Themen zur Auswahl) |
| 5 | dazu Aufpasser am Schiri (sagt, wann der Schiri nicht schaut, Zettel nur dann) |
| 6 | dazu Zwischenrufer (lenkt den Schiri ab oder stört die Gegenseite) |

Im Mockup stehen je Seite drei Leute: Fechter, Souffleur oder Zettelhalter, Heizer oder Zwischenrufer.

**Szene (26 s, Gefecht bis 4, Stand 2 : 2):**

1. *Der erste Konter* (1 bis 8 s): Ronin ruft „Dein Degen zittert wie dein Kinn!“, Devastator flüstert „Mut“, Ithuriel kontert, die Menge jubelt, Ronin taumelt, Treffer zum 3 : 2.
2. *Der Zettel* (8 bis 16 s): Ithuriel ruft „Du kämpfst wie ein Hahn im Regen!“, Enforcer lenkt den Schiri ab, Yukine hält einen Zettel hoch, Ronin antwortet und trifft zum 3 : 3. Dann sieht der Schiri den Zettel: Gelb für Yukine, 4 s Maulkorb für Ronin, die Menge buht.
3. *Sprachlos* (16 bis 23 s): Ithuriel ruft „Dein Zettel hat bessere Ideen als du!“, Ronin bleibt stumm, die Menge buht, Ithuriel trifft zum 4 : 3. Daumen hoch für Ronin.

Gemessene Abstände im Mockup: Ithuriel und Ronin 1,33 m im Gespräch, 1,24 m bis 1,33 m bei den Treffern (alle unter 1,4 m). Zettelhalter zu Ronin 1,6 m und Schiri zu Zettelhalter 1,9 m sind Worte und Pfiff, kein Kontakt.

## Was sich gut mischen lässt (Empfehlung)

- **A bleibt die Grundlage** (Chris' Wahl). Die Planke hat schon den Kampfrichter-Balkon und die Fackelpfosten.
- **Aus B den Blickkegel als Schiri-Regel für alle Formate übernehmen:** Dreck ist nur strafbar, wenn gesehen. Es ist die billigste Schicht (ein Winkel und eine Dauer je Schiri) und passt zu „Dreck mit Folgen“ aus der Bibel. Ablenker als seltene Würze (wenige Würfe je Spiel).
- **Aus C die Risse und die Bohle nach A holen:** Die Planke bekommt Bohlen, die brechen (Gong, Riss 3 s vorher), und Wartende können eine Bohle als Brücke legen. Das gibt A das Umfeld, ohne ein drittes Spielmodell zu bauen. C als eigenes Format nur, wenn Chris das Plattenfeld mag.
- **D (neu):** Chris' Kombination aus Wortgefecht und Gladiator-Gunst. Der Wortteil liegt als Vorspiel vor jedem Treffer und braucht keine neue Pose. Wenn D gewünscht ist, würde ich es als eigenes Format bauen (Regel und Spruch-Fundus sind neu) und den Blickkegel aus B gleich mitnutzen (der Schiri sieht den Zettel).
- **Slots 2 bis 6:** Bei A rückt der Kader nach (2 bis 6 Läufer). Bei B ist es ein Fechter und 1 bis 5 Ablenker. Bei C gibt es mehr Platten bei mehr Slots.
- **Messung:** Vor dem Bau rho und Pp-Abweichung messen, nur nach Chris' Ja (Mess-Regel). rho Fechten liegt laut Iso-Konzept bei 0,82, Puffer klein.

## Was es bräuchte (Preisschild, gemeinsam)

- **Keine neue Pose in Stufe 1.** Lauf, Angriff, Treffer und Tod sind vorhanden, die Parade ist ein Blitz, der Sprung eine Hochbewegung, Tritt und Stoß laufen mit dem Angriffsbild. Der Schiri hat ein Pfiff-Bild nur in drei Blickrichtungen, sonst Standbild mit Pfeifenring. Stufe 2 (Parade, Ausweichen) nur mit Chris' Freigabe und Kostenschätzung.
- **Requisiten D (frei bestellbar, iso und freigestellt):** Spruchbuch, Zettel, Daumen-Hand, Fahnen der Menge. Im Mockup gezeichnet oder als Overlay.
- **Requisiten (frei bestellbar, iso und freigestellt):** Planke mit Arealen, Abgrund, Fackelpfosten, Pforten, Balkon (A); Hochstuhl, Piste mit Linien, Trefferlampen, Krüge (B); Steinplatten mit Rissen, Gong, Bohle, Wasserfläche (C). Im Mockup alles gezeichnete Platzhalter.
- **Effekte:** Klingenfunke, Blut, Parade-Blitz, Feuerbalken, Sturz, Staub, Pfeifenring, Blickkegel, Gong-Welle.

## Offene Fragen an Chris

1. Welche Momente nimmst du mit (Häkchen im Mockup, die Zeile oben rechts lässt sich kopieren)?
2. Soll der Blickkegel des Schiris (Dreck nur strafbar, wenn gesehen, Ablenker als seltene Würze) in alle Formate, auch in A?
3. Soll D (Arena-Wortgefecht) als eigenes Format weiterverfolgt werden, und schreibst du oder ich den Spruch-Fundus (etwa 30 Sprüche mit Antworten)?
4. Sollen die brechenden Bohlen und die Bohle als Brücke in die Planke (A), oder willst du das Plattenfeld als eigenes Format (C)?

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Jede Figur folgt einem Drehbuch aus Zeitmarken. Stände, Anzeigen, Lampen und Kampfgericht sind frei gesetzt. Die Szenen sind Ausschnitte (A aus Durchgang 2, B Gefecht bis 5 ab Stand 4 : 3, C Satz 1), der Vier-Minuten-Streifen zeigt die ganze Disziplin.
- Bedienung: Reiter oder Tasten A, B, C, D. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C|D`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganze Halle).
- Hallen im Mockup: `planke` (A), `piste` (B und D), `platten` (C, Wasser statt Abgrund).

Sichtprüfung: Standbilder bei 1920×1080 (Bilder unter `/mnt/project-files/fechten-varianten/`), Prüfung auf Überlauf (linke Spalte, Anzeigen, Momente, Streifen, Seite) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils alle drei Varianten zu vier Zeitpunkten: keine Meldung. D danach geprüft: bei allen drei Größen und vier Zeitpunkten kein Überlauf und kein Fehler, Stills `d1` bis `d4` im selben Ordner.
