# Climbing: neues Format, zwei Fassungen (30.12.)

**Entschieden (Chris, 30.12.): „mauersturm aber muss ja auch 2v2 bis 6v6 laufen“.** Der Mauersturm wird das neue Climbing-Format, für jede Teamgröße von 2 gegen 2 bis 6 gegen 6. „Drei Versuche“ (Fassung 2) bleibt als Idee stehen und wird nicht gebaut.

Diese Datei ist Entwurf und Mockup, hier ist nichts gerechnet und nichts an Arena oder Wertung geändert. Gebaut wird in eigenen PRs.

Chris, 30.12.: „für climbing müssen wir uns was ausdenken, dass alle gleichzeitig da rum wuseln macht irgendwie keinen sinn“, dann zu den Vorschlägen (3 Burgsturm, 4 Seilschaft, 5 Boulder-Halle): „3 + 4 oder 5 könnte ich mir vorstellen“.

Lesart: **Fassung 1** ist Burgsturm mit Seilschaft, **Fassung 2** ist die Boulder-Halle.

## Was beide lösen

- Nie mehr als sechs Figuren handeln (Fassung 2: zwei). Alle anderen stehen sichtbar im Bild und warten.
- Man sieht jederzeit an der Wand selbst, wer führt, nicht nur in einer Tabelle.
- Akteur und Ziel jeder Aktion sind zusammen im Bild, die Kamera hält kurz drauf.
- Die Wand ist ein Körper mit Vorsprüngen, Absätzen und Schatten, keine Tapete.
- Ganzes Spiel 1 bis 2 Minuten.
- Attributgewichte bleiben: Stamina 26, Determination 16, Speed 12, Dexterity 12, Health 10, Power 8, Awareness 8, Will 8.

## Fassung 1: Mauersturm

Eine Seilschaft klettert die Burgmauer hoch, die Gegner stehen oben und werfen. Danach wird getauscht. **Es zählen nur Höhenmeter**, und zwar die Höhe, auf der jeder am Ende des Durchgangs hängt. Wer stürzt, verliert Höhe. Ein Treffer bringt den Verteidigern keinen Punkt, er kostet den Kletterer Kraft und Zeit. Kein Nahkampf, keine Fahne, niemand hält ein Gebiet: das ist der Abstand zum Battlefield.

> **Gültig seit 30.12. abends (Chris):** **Zwei Burgen**, beide Teams klettern gleichzeitig, ein Lauf von 90 s; je Team wirft **ein** Spieler oben auf der Gegner-Burg, dazu neutrale Schiris. Von 2 gegen 2 bis 6 gegen 6. Ablauf und Seil-Tabelle darunter sind der alte Entwurf (Stand der Rechnung: `docs/regeln/abnahme-arena.md`, Mauersturm).

**Ablauf (6 gegen 6).** Jedes Team teilt sich in zwei Seile zu je drei. Vier Durchgänge zu je höchstens 25 Sekunden:

| Durchgang | klettert | verteidigt |
|---|---|---|
| 1 | Heim, Seil 1 | Gast, Seil 2 |
| 2 | Gast, Seil 1 | Heim, Seil 2 |
| 3 | Heim, Seil 2 | Gast, Seil 1 |
| 4 | Gast, Seil 2 | Heim, Seil 1 |

Jeder klettert einmal und verteidigt einmal, aus demselben Kraftvorrat. Wer beim Werfen alles gibt, dem fehlt es an der Wand.

**Jede Teamgröße (Vorgabe von Chris):**

| Spiel | Seile je Team | Durchgänge |
|---|---|---|
| 6 gegen 6 | 3 + 3 | 4 |
| 5 gegen 5 | 3 + 2 | 4 |
| 4 gegen 4 | 2 + 2 | 4 |
| 3 gegen 3 | 3 | 2 |
| 2 gegen 2 | 2 | 2 |

Bei 2 und 3 Plätzen klettert das ganze Team an einem Seil, das ganze Gegnerteam verteidigt, dann wird getauscht. Das Mockup zeigt nur 6 gegen 6; Bühne und Abnahme müssen alle fünf Größen zeigen.

**Wer führt:** Eine Marke in Teamfarbe hängt an der Mauer auf der Höhe, die der Gegner zum selben Zeitpunkt hatte („Geist“). Klettert die eigene Seilschaft darüber, führt sie. Oben im Bild steht nur ein Satz: „Heim 1,4 m vorn“.

**Seil:** höchstens 3 m zwischen zwei Kletterern. Ist es gespannt, zieht der Starke den Schwachen mit (kostet Kraft) oder wartet (kostet Zeit). Fällt einer, hält der Nächste: Reicht seine Kraft, pendelt der Gestürzte und steigt wieder ein. Reicht sie nicht, reißt es beide auf den nächsten Absatz. Zwei Absätze (4 m und 8 m) sind Rast und Fangnetz.

**Verteidiger:** Stein (Schatten an der Wand kündigt ihn 1,2 s vorher an), Öl (langsame Bahn, die Griffe bleiben kurz glitschig), Leiter wegdrücken (nur wer darauf steht, pendelt). Jeder Wurf kostet Kraft.

**Dreck:** Seil kappen ist verboten. Nur ein Verteidiger, dessen Hand am obersten Haken ist, kann es (Armlänge). Sieht es der Schiri auf dem Turm: Rot, er muss von der Mauer, sein Kletterdurchgang wird um 2 m gekürzt. Sieht er es nicht, fehlt der Seilschaft ein Mann. Ein Treuer hält seinen Partner bis zur letzten Kraft, ein Egoist lässt los, und der Gestürzte merkt sich das.

**Verletzung:** Sturz über 4 m ohne Seil oder ein Stein am Kopf. Der Verletzte bleibt auf dem Absatz sitzen, dessen Höhe für ihn zählt, die anderen klettern mit einem Mann weniger am Seil.

**Zurufe**

| Zuruf | wirkt gut, wenn | geht schief, wenn |
|---|---|---|
| „Zieh ihn mit!“ | der Vordere über halber Kraft ist: der Letzte gewinnt 2 m | er müde ist: er rutscht selbst, beide verlieren |
| „Wartet!“ | ein Stein unterwegs ist: er fällt vorbei | nichts kommt: 2 s verschenkt, der Geist zieht davon |
| „Alles raus!“ | oben die letzten Meter fehlen | noch die halbe Wand kommt: Kraft leer am Überhang |

**Welches Attribut welche Handlung trägt**

| Attribut | Gewicht | Klettern | Verteidigen |
|---|---:|---|---|
| Stamina | 26 | Kraftvorrat: Griffe, Halten, Ziehen | Würfe aus demselben Vorrat |
| Determination | 16 | klettert unter 30 % Kraft weiter, steigt nach Sturz schneller wieder ein | wirft auch müde weiter |
| Speed | 12 | Griffe je Sekunde | Nachladen |
| Dexterity | 12 | sicherer Griff, seitlich ausweichen | Zielgenauigkeit |
| Health | 10 | Treffer und Stürze wegstecken | (nur Klettern) |
| Power | 8 | Gestürzten halten, Partner ziehen | schwere Steine |
| Awareness | 8 | Steinschatten früh sehen, Rast klug wählen | Moment wählen, wenn einer ungesichert ist |
| Will | 8 | bei Öl und gespanntem Seil nicht loslassen | (nur Klettern) |

**Wertung.** Solo: eigene Höhenmeter plus Restzeit oben, dazu gehaltene Stürze und gezogene Meter als eigene Zeilen; Verteidigen zählt klein mit (verhinderte Meter gegenüber dem Schnitt). Team: Summe aller Höhenmeter.

**Offen für die Rechnung:** Der Gegner beeinflusst jeden Kletterer, das drückt die Rangtreue. Gegenmittel ist, dass Würfe vor allem Kraft kosten statt Höhe. Ob rho 0,75 hält, zeigt erst eine Messung.

## Fassung 2: Drei Versuche

Zwei gleiche Kletterblöcke stehen nebeneinander, gespiegelt. Immer ein Duell: einer Heim, einer Gast, dieselbe Aufgabe, 15 Sekunden, je drei Versuche. Höchster Griff gewinnt das Duell. Danach treten die Nächsten an. Bei sechs Plätzen sind das sechs Duelle, etwa 95 Sekunden. Die übrigen sitzen auf der Bank vor der Tribüne.

**Drei Blöcke, drei Fragen:** Platte mit winzigen Griffen (Geschick), Überhang (Ausdauer und Kraft), Kante mit Sprung (Tempo und Mut). Reihum.

**Das Rätsel:** An der Schlüsselstelle gibt es zwei Wege: ein kurzer Sprung, der viel spart und schiefgehen kann, oder ein sicherer Umweg, der Kraft kostet. Beide Wege leuchten kurz auf, man fragt sich mit: Welchen nimmt er? Der zweite Versuch weiß, was der erste gelernt hat.

**Wer führt:** Neben jedem Block steigt eine Marke auf den höchsten erreichten Griff. Beide Blöcke haben dieselbe Höhe, man vergleicht mit einem Blick.

**Dreck:** Die Blöcke berühren sich an einer Kante. Wer dort hängt, erreicht den Nachbargriff (1,2 m): Griff losdrehen oder Seife drauf. Gesehen: Gelb, ein Versuch weg. Nicht gesehen: Der Nächste rutscht ab.

**Verletzung:** Wer beim Sprung neben die Matte fällt, verknackst sich den Knöchel, außer der Teamkollege steht richtig und fängt.

**Charakter:** Der Angeber springt, sobald das Publikum tobt. Der Vorsichtige nimmt den Umweg, auch wenn die Zeit nicht reicht. Der Sturkopf versucht dreimal denselben falschen Weg.

**Zurufe**

| Zuruf | wirkt gut, wenn | geht schief, wenn |
|---|---|---|
| „Spring!“ | er geschickt und frisch ist: drei Griffe gespart | er müde ist: Matte, Versuch weg |
| „Schüttel aus!“ | noch Zeit ist: Kraft kommt zurück | die Uhr unter 5 s ist: Zeit läuft ab |
| „Lies nochmal!“ | er zweimal falsch lag: findet den richtigen Weg | er schon richtig lag: er zweifelt, verliert Schwung |

**Welches Attribut welche Handlung trägt**

| Attribut | Gewicht | Handlung |
|---|---:|---|
| Stamina | 26 | Kraft je Griff, Erholung zwischen den Versuchen |
| Determination | 16 | Qualität des zweiten und dritten Versuchs |
| Speed | 12 | Griffe in 15 Sekunden |
| Dexterity | 12 | kleine Griffe, Sprung treffen |
| Health | 10 | Stürze wegstecken, Knöchel |
| Power | 8 | Überhang |
| Awareness | 8 | richtigen Weg lesen, lockeren Griff bemerken |
| Will | 8 | nicht loslassen, wenn die Kraft leer ist |

**Wertung.** Solo: höchster Griff (0 bis 8), bei Gleichstand weniger Versuche, dann Zeit. Team: gewonnene Duelle, wie heute bei den Solo-Duellen (Bester gegen Besten).

## Vergleich und Empfehlung

| | Mauersturm | Drei Versuche |
|---|---|---|
| Figuren in Aktion | 6 (3 klettern, 3 werfen) | 2 |
| Wer führt | Geist an der Mauer, Höhenmeter | Lampen neben den Blöcken, Duelle |
| Teamgefühl | hoch: Seil, Halten, Ziehen, Tausch | gering: sechs Einzelduelle |
| Eigen gegenüber den anderen 19 | hoch, keine Disziplin hat Angriff und Abwehr an einer Wand | mittel, Duellform gibt es schon |
| Rangtreue (Einschätzung, nicht gemessen) | Risiko, der Gegner wirkt auf jeden Kletterer | gut, jeder klettert für sich |
| Neue Rechnung | Seil, Halten, Würfe, gemeinsamer Kraftvorrat, vier Durchgänge | Versuche, Wegwahl, Kraft; Duellwertung gibt es |
| Neue Bilder | Burg als Bühne (im Mockup aus vorhandenen Texturen gezeichnet), Kletterhaltung | Kletterblöcke (gezeichnet), Kletterhaltung |
| Bauaufwand grob | groß: etwa 5 PRs (Bühne, Klettern mit Seil, Verteidiger, Zurufe mit Charakter und Dreck, Abnahme) | mittel: etwa 3 PRs (Bühne, Rechnung, Zurufe mit Abnahme) |

**Empfehlung (von Chris so gewählt): Mauersturm als neues Hauptformat.** Er löst das Gewusel, ist auf den ersten Blick zu verstehen und fühlt sich nach Team an. Drei Versuche passt danach als zweites Format, das je Spiel gezogen wird, denn Kamera, Figuren und Kletterbewegung sind dieselben. Vor dem vollen Ausbau des Mauersturms zuerst nur die Rechnung bauen und messen: Fällt die Rangtreue unter 0,75, wirken Würfe schwächer, und hilft das nicht, wird Drei Versuche das Hauptformat.

## Stand des Mockups

- `public/mockups/climbing-format-30-12.html`, Reiter 1 und 2; Adresse `?v=1|2&t=<Sekunde>&pause=1&film=1`. Drehbuch, nichts gerechnet. Je Fassung drei Zurufe mit gutem und schlechtem Ausgang.
- Filme und Bilder: `/mnt/project-files/abnahme/climbing-format-30-12/`.
- Geprüft im Mauersturm über alle 64 Zuruf-Wege: Seil nie länger als 2,98 m, angezeigte Höhe höchstens 0,05 m neben der gezeichneten. Seil kappen auf 0,7 m Abstand, Griff losdrehen auf 0,95 m.
- Bekannte Grenzen: Es gibt keine Kletterhaltung, die Figuren benutzen Rückansicht und Gehbilder. Breite Figuren verdecken zeitweise einen Partner. Wartende sind starr. Kein PixelLab bestellt.

## Offen für Chris

Eine echte Kletterhaltung je Figur braucht PixelLab und damit seine Freigabe, erst mit einer Figur als Probe. Das kommt beim Bau zur Sprache.
