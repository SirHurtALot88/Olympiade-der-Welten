# Tennis: drei Varianten für mehr Spannung (15.12.)

**Stand 15.12. (zweite Runde):** Chris hat nach der ersten Runde nur A behalten. B und C sind komplett neu (Ansatz geändert, siehe unten); A ist unverändert. Die alten B (Sand, Wischspur, Zeitspiel) und C (zwei Plätze, ein Stuhl) sind nicht mehr im Mockup; ihre besten Teile stehen unter „Optionale Reste der ersten Runde“.

Mockup: `public/mockups/tennis-varianten-15-12.html` (Reiter A, B, C; Aufruf `?v=A|B|C&t=<s>&pause=1`). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300), Schach (#2303) und Battlefield (#2305). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/tennis-varianten/`.

## Worum es geht

Tennis ist heute Level 2: Das Duell je Slot ist gerechnet (Aufschlag, Druck-Runde, Verlaufskurve), im Bild gibt es aber keinen Ball als Geschoss, kein Netz als Objekt, keine sichtbare Schlagwahl und keinen Dreck mit Folgen. Vorgaben (Chris, 15.12.): Interaktion mit Objekten und Umgebung, sichtbar gute Entscheidungen (Schlagwahl, Platzierung, Risiko), kein Rushen, knappe Momente und Comebacks, dreckiger Fantasy-Sport mit schwarzem Humor, Dreck mit Folgen durch den Schiri. Die KI bleibt dynamisch: Persönlichkeit gibt Neigungen, jede Figur entscheidet je Lage neu. Jede gerechnete Aktion ist sichtbar, Akteur und Ziel stehen beieinander, Bild = Wertung, 3 bis 5 Minuten, Arena isometrisch, Stufe 1 ohne neue Animationen.

**Verhalten bleibt Tendenz:** Im Mockup steht nirgends eine feste Quote. Die Pillen zeigen nur den Grund einer Entscheidung („Cross (riskant)“, „sieht: der Stuhl schaut weg“). Im Motor wäre es die vorhandene Formel aus dem Kampfsystem-Konzept: Nutzen = Lage × Neigung + Beziehung − Risiko.

## Gemeinsame Grundlage

- **Platz** 24 × 11 Einheiten mit echten Linien (Grundlinie, Einzel- und Doppelkorridor, Aufschlaglinie, Mittellinie), Netz als Streifen mit Wackeln (Netzroller), Pfosten, Bande an den hinteren Kanten, Hochstuhl mit Stuhlschiedsrichter. Alle drei Hartplatz; B hat zusätzlich Bretterwand, Schlammloch und Stachelfalle.
- **Ball** als gelbes Geschoss mit Flugbogen, Schatten am Boden und Aufprall-Staub, aus Flugstrecken mit Zeitmarken. Die Figuren stehen beim Schlag genau am Treffpunkt des Balls, ihre Laufwege ergeben sich aus den Treffpunkten.
- **Vorhanden und genutzt:** Figuren (Gehen, Angriff, Treffer), Schiedsrichter (Stehen, Pfiff), Boden-Texturen. **Gezeichnete Platzhalter:** Netz, Linien, Hochstuhl, Ball, Zielmarke, Schläger-Wurf, Karten, Splitter, Bretterwand, Schlammloch, Stachelfalle, Pfeile und Rufwellen. Im Mockup schwingen die Figuren ihre eigene Waffenpose, im Spiel wäre es der vorhandene Angriff mit Schläger-Handrequisit (`arena/handgeraete/geraet-tennisschlaeger.png` ist da).
- **Anzeige:** links Spielstand (Tiebreak bis 7, Aufschlag, Satzball, Verwarnungen), rechts oben die **Stuhl-Tafel** (was der Schiri sieht und entscheidet), rechts unten die **Verlaufskurve**, unten drei Momente zum Anhaken und der Vier-Minuten-Streifen. **Spielstand und Kurve werden aus den Punktzeiten abgeleitet**, nicht frei gesetzt: Bild = Wertung auch im Mockup.
- **Schiri:** hat nur Stehen und Pfiff, keine Gehen-Animation. Alle Schiri-Entscheidungen sind deshalb vom Stuhl aus gedacht (Blick, Wischspur, Pfiff, Karte). Strafen sind Verwarnung, verfallener erster Aufschlag, Strafaufschlag, **nie Punktabzug** (Konzept 12.12.).
- **Matrix bleibt gesperrt.** Schlagwahl und Platzierung hängen an Intelligence und Awareness, Aushalten und Aufholen an Spirit, Stamina und Determination, Präzision und Stopp an Dexterity (Konzept 12.12., Abschnitt 13). Vor jedem Bau gilt die Mess-Regel: rho und Pp-Abweichung messen, nur nach Chris' Ja.

## Die drei Varianten im Überblick

| | A · Schlagwahl | B · Der Platz greift ein | C · Wen greife ich an |
|---|---|---|---|
| Format | Doppel, ein Platz | Einzel (Solo), Ruinenplatz | Doppel, ein Platz, Zielwahl |
| Idee | Jeder Schlag ist eine sichtbare Wahl: Lob, Cross, Stopp, Poach, Körperschuss | Der Platz hat Wand, Schlammloch, Falle. Jeder Schlag wählt zwischen Ecke und Hindernis | Wen greife ich an: den Schwachen, den Boss, die Lücke? Pfeile zeigen es, Partner rufen zu oder decken |
| Objekte | Netz (Netzroller), Linien (IN), Hochstuhl | Bretterwand (hält einen Treffer, Rückprall), Schlammloch (Ball liegt tot, halbes Tempo), Stachelfalle (Verletzung, danach nur Slice) | Keine Hindernisse; Ziel-Pfeile, Rufwellen, Deckungslinie |
| Entscheidungen | Lob über den Netzspieler, Poach-Lücke, Stopp gegen den tiefen Gegner | Wand statt Ecke, Stopp ins Loch, Falle oder Ball verlieren | Schwachen picken, Boss herausfordern (Ehre statt Lücke), Rache, Deckung der Mitte |
| Dreck mit Folgen | Körperschuss: Verwarnung. Schläger werfen: 2. Verwarnung, Strafaufschlag | Folge trifft die Figur, nicht den Stand. Der Stuhl straft nur absichtlichen Schaden | Füße erlaubt, Körper aus kurzer Distanz wäre Verwarnung. Rache wird bemerkt |
| Comeback | Satzball abgewehrt, 7:7 | 4:5 auf 6:6 über Wand, Loch, Falle | 4:5 auf 6:6 über Schwäche, Ehre, Rache |
| Persönlichkeit | Neigung zu Lob, Cross, Risiko | Wagemut gegenüber der Falle, Kenntnis des Lochs | Hitzköpfe suchen Ehre und Rache, Ruhige die Lücke |
| Team und Solo | Team: Doppel-Summe. Solo: Beitrag je Slot | Solo: eigener Tiebreak. Team: alle teilen denselben Platz | Team: Zielwahl und Deckung, Zuruf als Support. Solo: Zielwahl gegen den Gegner |
| Neu im Bild | Ball mit Flughöhe, Zielmarke, Netzroller | Wand, Loch, Falle, Rückprall, Platsch | Pfeile, Deckungslinie, Rufwellen |
| Aufwand im Bau | mittel (Ball und Schlagwahl) | mittel (Hindernis als Ort mit Wirkung, drei Requisiten) | niedrig bis mittel (Zielwahl, Anzeige, kein neues Asset) |

**Alle drei funktionieren mit 2 bis 6 Figuren je Team.** Das Mockup zeigt 2 gegen 2 beziehungsweise 1 gegen 1. Bei mehr Figuren spielen die Slots nacheinander (Tennis-Slots sind Duelle) oder als Doppelpaare; jede Figur trifft ihre Wahl für den eigenen Schlag, die anderen sichern oder rufen zu. B: Hindernisse sind Teil des Platzes und gelten für alle gleich. C: je Schlag ein Ziel, die übrigen decken die Mitte.

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Szenen sind gestellt, die Kurven keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Spielstand, Satzball, Verlaufskurve | wie A | wie A |
| Knappe Momente | 5:6, 6:6, 6:7, 7:7 | 4:5, 5:5, 5:6, 6:6 | 4:5, 5:5, 5:6, 6:6 |
| Wendung und Comeback | Lob, Poach, Netzroller drehen den Satzball | Wand und Falle bringen zwei Punkte, das Loch einen für den Gegner | Rat ignoriert kostet, Rache mit Deckung bringt den Ausgleich |
| Nicht gerusht | Ball braucht 0,4 bis 1,5 s Flugzeit, Zielmarke 0,85 s vor dem Schlag | Wahl vor dem Schlag, Wade durch den Schlamm 2 s, Falle als Wahl | Pfeil 1 bis 2 s vor dem Schlag, Rat und Antwort nacheinander |
| Nähe-Regel | Körperschuss aus 3,3 Einheiten (Geschoss, kein Nahkampf) | Wand und Loch am Ball, Falle am Fuß der Figur (Abstand unter 0,75) | Pfeile sind Absicht, Gegner stehen am Netz, Schuss ist Ball |

**Kontakt-Check der Bibel:** 1 Bild = Wertung: Spielstand und Kurve folgen den Punktzeiten, im Spiel die Rechnung selbst. 2 Kontakt und Dreck passend: Tennis hat keinen Körperkontakt über das Netz, der Dreck läuft über Ball, Platz und Stuhl. 3 Rollen: nicht gefordert. 4 Persönlichkeit sichtbar: Pillen mit Entscheidungsgrund. 5 Dreck mit Folgen: Karte, Aufschlagverlust, bei B Verletzung durch die Falle. 6 Spannung: siehe oben. 7 Dauer: 3 bis 5 Minuten, ohne Zeitlupe, Messung steht aus. 8 Varianten: Einzel, Doppel, Team. 9 Mehrere Wege: Kopf (Schlagwahl, Platzierung, Lesen des Platzes) und Kampf (Mut, Rache) bleiben als Neigungen.

## Empfehlung

1. **A als Grundlage**, wie bisher: der Ballwechsel mit Wahl. Ball als Geschoss und Netzroller sind die Bausteine, die jede Variante braucht.
2. **C als Aufsatz auf A.** Zielwahl-Pfeil, Partner-Zuruf und Deckungslinie kosten kaum Assets und machen aus A ein Doppel, in dem man die Köpfe sieht. Das ist die billigste Steigerung.
3. **B als Zweitformat auf eigenen Plätzen**, wenn die Hindernisse gefallen. Das ist die einzige Variante mit echten Objekt-Interaktionen und braucht drei Requisiten in Iso (Wand, Loch, Falle). Zuerst nur das Loch als Probe, dann der Rest (Probe-vor-Masse).

## Offene Fragen an Chris

1. Welche **Momente** nimmst du mit (Häkchen im Mockup, „Kopieren“ gibt die Mischung)?
2. Sollen **Hindernisse auf dem Platz** (B) auf jedem Platz stehen oder nur auf einem eigenen „Ruinenplatz“ als Zweitformat?
3. Darf **Rache** ein Gedächtnis haben, also über ein Spiel hinaus wirken (C: wer mich traf, wird später gejagt)?

## Optionale Reste der ersten Runde

Aus der ersten Fassung ließen sich bei Bedarf als kleine Zusätze nachrüsten (nicht mehr im Mockup): Wischspur im Sand und Aufschlaguhr (Stuhl nach Beweislage), Schlägerbruch mit Strafaufschlag, Zuruf von der Bank als Support, Blickkegel des Stuhls. Sie ändern nichts an der Empfehlung.

## Bekannte Grenzen des Mockups

- Kein Publikum, kein Linienrichter, keine Ballkinder. Kein Heiler (nicht gefordert).
- Schläger-Handrequisit und Schläger-Wurf sind gezeichnet. Bretterwand, Schlammloch und Stachelfalle sind einfache gezeichnete Platzhalter; vorhandene Bilder (`hind_wand`, `boden_schlamm`, `falle_spitzen`) sind Seitenansicht und für Iso neu zu bestellen (Probe-vor-Masse).
- Netz im Spiel: das vorhandene Bild `arena/tennis/tennis-netz.png` ist Vorderansicht und für Iso neu zu bestellen.
- Figuren: Camille, Rahel, Suzuna, Ithuriel, Ronin, Devastator aus dem Bestand.
- Die Verletzung durch die Falle ist als vorhandene Treffer-Pose dargestellt; „humpelt“ steht nur als Pille.

## Aufnahme-Rezept

Statischer Server aus `public/` (`python3 -m http.server`), Seite mit `?v=A&t=13.8&pause=1` öffnen, mit Playwright warten bis `window.__bereit` wahr ist, Standbild nehmen. Zielgrößen 1920×1080, 2560×1440 und 1710×1112 ohne Überlauf geprüft.
