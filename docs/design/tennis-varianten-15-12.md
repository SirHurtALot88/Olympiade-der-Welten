# Tennis: drei Varianten für mehr Spannung (15.12.)

**Stand 15.12. (dritte Runde):** Chris hat nach der ersten Runde nur A behalten, nach der zweiten (Hindernisse, Zielwahl) kein Format als echte Tennis-Alternative akzeptiert und den **Rundlauf** als neues B gewählt. A ist unverändert, B ist der Rundlauf. **C ist noch die Zielwahl der zweiten Runde und wird ersetzt:** Vorschlag **Multiball** (drei Bälle gleichzeitig, jede Figur deckt einen), wartet auf Chris' Ja. Die Hindernis-Fassung von B (Bretterwand, Schlammloch, Stachelfalle) ist nicht mehr im Mockup, Bilder und Text stehen unter „Verworfen“.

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

## Die Varianten im Überblick

| | A · Schlagwahl | B · Rundlauf (neu) | C · Zielwahl (wird ersetzt) |
|---|---|---|---|
| Format | Doppel, ein Platz | 3 gegen 3 am Netz, 2 bis 6 je Team, alle laufen reihum | Doppel, ein Platz |
| Idee | Jeder Schlag ist eine sichtbare Wahl: Lob, Cross, Stopp, Poach, Körperschuss | Ein Schlag, dann hinten anstellen. Wer den Ball nicht erreicht, scheidet aus und stört vom Rand. Das letzte Team mit Figuren gewinnt | Wen greife ich an: Schwachen, Boss, Lücke? Pfeile, Zuruf, Deckung |
| Entscheidungen | Lob über den Netzspieler, Poach-Lücke, Stopp gegen den tiefen Gegner | Ecke oder der Nächste in der Reihe (wer ist noch nicht da, wer kommt zurück, wer ist müde) | Schwachen picken, Ehre statt Lücke, Rache mit Deckung |
| Dreck mit Folgen | Körperschuss: Verwarnung. Schläger werfen: 2. Verwarnung, Strafaufschlag | Der Ausgeschiedene am Rand stellt das Bein, der andere lenkt den Stuhl ab. Der Stuhl sieht nur eine Stelle und verwarnt den Falschen | Füße erlaubt, Körper aus kurzer Distanz wäre Verwarnung |
| Comeback | Satzball abgewehrt, 7:7 | Peaches liegen 2 gegen 3 hinten und gewinnen über Ausfälle und den Störer am Rand | 4:5 auf 6:6 |
| Alle beteiligt | Doppelpaare | Ja: ständig dran, und wer raus ist, stört weiter | Zielwahl und Deckung |
| Neu im Bild | Ball mit Flughöhe, Zielmarke, Netzroller | Reihe, Ausscheiden, Rand, Stolpern, „Noch dabei“-Anzeige | Pfeile, Rufwellen |
| Aufwand im Bau | mittel | mittel (Reihe, Ausfall, Störer mit Nähe unter 1,4 m) | niedrig |

**Zählweise im Mockup:** die Zahl oben ist „ausgeschiedene Gegner“, darunter steht „Noch dabei“ je Team. Die Verlaufskurve folgt den Ausfällen.

**2 bis 6 je Team (B):** die Reihe wird einfach länger, jede Figur ist ständig dran, und es gibt mehr Figuren am Rand, die stören können. Die Störer wirken nur aus unter 1,4 Einheiten Abstand, nie aus der Ferne. A und C gelten ebenfalls für 2 bis 6 (je Schlag eine Figur, die anderen sichern).

## Spannungs-Check B (Rundlauf)

| Kriterium | B |
|---|---|
| Lesbar, wer führt | „Noch dabei 2 : 3“, Zahl der Ausfälle, Verlaufskurve |
| Knappe Momente | 2 gegen 3, 2 gegen 2, 2 gegen 1, dann 2 gegen 0 |
| Wendung und Comeback | Ausfälle drehen das Spiel, der Störer vom Rand entscheidet einen |
| Nicht gerusht | Ecke, Reihe wechseln, 1,4 bis 1,6 s je Schlag, Protest und Stolpern je 2 s |
| Nähe-Regel | Ronin ist 1,2 Einheiten von Devastator, als er das Bein stellt; Pfeile zeigen nur die Wahl |

**Kontakt-Check der Bibel:** 1 Bild = Wertung: Ausfall und Zahlen folgen den Zeiten. 2 Kontakt und Dreck: Bein stellen aus Nähe, Protest. 3 Rollen: nicht gefordert. 4 Persönlichkeit: Pillen mit Grund. 5 Dreck mit Folgen: Karte für den Falschen. 6 Spannung: oben. 7 Dauer: 3 bis 5 Minuten, Messung steht aus. 8 Varianten: 2 bis 6 je Team. 9 Mehrere Wege: Kopf (Ziel in der Reihe wählen) und Kampf (Störer).

## Empfehlung

1. **A als Grundlage**, wie bisher.
2. **B Rundlauf als zweites Format**: es ist die echte Alternative, alle sind immer im Spiel, und der Ausfall mit dem Störer am Rand ist neu. Es braucht keine neue Pose.
3. **C: Multiball vorschlagen** (drei Bälle, jede Figur deckt einen), erst nach Chris' Ja ins Mockup. Die alte Zielwahl bliebe höchstens als Aufsatz auf A.

## Offene Fragen an Chris

1. Passt der **Rundlauf** so, auch als gezogenes Format neben dem Doppel?
2. Soll **C Multiball** werden (drei Bälle: Feuer, Eis, Blei)?
3. Darf die **Störerin oder der Störer** vom Rand nur Bein und Ablenkung, oder auch Ball ablenken?

## Verworfen (zweite Runde)

Hindernis-Fassung von B: Bretterwand mit Rückprall, Schlammloch (Ball tot, halbes Tempo), Stachelfalle (Verletzung). Chris: keine Tennis-Alternative. Bilder und Skripte sind im Verlauf des PR (Commit e4741be48).

## Optionale Reste der ersten Runde

Aus der ersten Fassung ließen sich bei Bedarf als kleine Zusätze nachrüsten (nicht mehr im Mockup): Wischspur im Sand und Aufschlaguhr (Stuhl nach Beweislage), Schlägerbruch mit Strafaufschlag, Zuruf von der Bank als Support, Blickkegel des Stuhls. Sie ändern nichts an der Empfehlung.

## Bekannte Grenzen des Mockups

- Kein Publikum, kein Linienrichter, keine Ballkinder. Kein Heiler (nicht gefordert).
- Schläger-Handrequisit, Schläger-Wurf, Pfeile und Karten sind gezeichnet. Der Rundlauf braucht keine neuen Assets; „Bein stellen“ ist im Mockup die vorhandene Angriff-Pose des Störers, das Stolpern die Treffer-Pose.
- Netz im Spiel: das vorhandene Bild `arena/tennis/tennis-netz.png` ist Vorderansicht und für Iso neu zu bestellen.
- Figuren: Camille, Rahel, Suzuna, Ithuriel, Ronin, Devastator aus dem Bestand.
- Die Zählweise („ausgeschiedene Gegner“) ist für das Mockup gewählt; im Spiel wäre sie ein Teil der Team-Wertung und noch zu klären.

## Aufnahme-Rezept

Statischer Server aus `public/` (`python3 -m http.server`), Seite mit `?v=A&t=13.8&pause=1` öffnen, mit Playwright warten bis `window.__bereit` wahr ist, Standbild nehmen. Zielgrößen 1920×1080, 2560×1440 und 1710×1112 ohne Überlauf geprüft.
