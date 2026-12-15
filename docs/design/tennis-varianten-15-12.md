# Tennis: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/tennis-varianten-15-12.html` (Reiter A, B, C; Aufruf `?v=A|B|C&t=<s>&pause=1`). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300), Schach (#2303) und Battlefield (#2305). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/tennis-varianten/`.

## Worum es geht

Tennis ist heute Level 2: Das Duell je Slot ist gerechnet (Aufschlag, Druck-Runde, Verlaufskurve), im Bild gibt es aber keinen Ball als Geschoss, kein Netz als Objekt, keine sichtbare Schlagwahl und keinen Dreck mit Folgen. Vorgaben (Chris, 15.12.): Interaktion mit Objekten und Umgebung, sichtbar gute Entscheidungen (Schlagwahl, Platzierung, Risiko), kein Rushen, knappe Momente und Comebacks, dreckiger Fantasy-Sport mit schwarzem Humor, Dreck mit Folgen durch den Schiri. Die KI bleibt dynamisch: Persönlichkeit gibt Neigungen, jede Figur entscheidet je Lage neu. Jede gerechnete Aktion ist sichtbar, Akteur und Ziel stehen beieinander, Bild = Wertung, 3 bis 5 Minuten, Arena isometrisch, Stufe 1 ohne neue Animationen.

**Verhalten bleibt Tendenz:** Im Mockup steht nirgends eine feste Quote. Die Pillen zeigen nur den Grund einer Entscheidung („Cross (riskant)“, „sieht: der Stuhl schaut weg“). Im Motor wäre es die vorhandene Formel aus dem Kampfsystem-Konzept: Nutzen = Lage × Neigung + Beziehung − Risiko.

## Gemeinsame Grundlage

- **Platz** 24 × 11 Einheiten mit echten Linien (Grundlinie, Einzel- und Doppelkorridor, Aufschlaglinie, Mittellinie), Netz als Streifen mit Wackeln (Netzroller), Pfosten, Bande an den hinteren Kanten, Hochstuhl mit Stuhlschiedsrichter. A und C Hartplatz, B Sand mit Abdrücken.
- **Ball** als gelbes Geschoss mit Flugbogen, Schatten am Boden und Aufprall-Staub, aus Flugstrecken mit Zeitmarken. Die Figuren stehen beim Schlag genau am Treffpunkt des Balls, ihre Laufwege ergeben sich aus den Treffpunkten.
- **Vorhanden und genutzt:** Figuren (Gehen, Angriff, Treffer), Schiedsrichter (Stehen, Pfiff), Boden-Texturen. **Gezeichnete Platzhalter:** Netz, Linien, Hochstuhl, Ball, Zielmarke, Ballkorb, Schlägertasche, Schläger-Wurf, Karten, Blickkegel, Zuruf-Wellen, Splitter. Im Mockup schwingen die Figuren ihre eigene Waffenpose, im Spiel wäre es der vorhandene Angriff mit Schläger-Handrequisit (`arena/handgeraete/geraet-tennisschlaeger.png` ist da).
- **Anzeige:** links Spielstand (Tiebreak bis 7, Aufschlag, Satzball, Verwarnungen), rechts oben die **Stuhl-Tafel** (was der Schiri sieht und entscheidet), rechts unten die **Verlaufskurve**, unten drei Momente zum Anhaken und der Vier-Minuten-Streifen. **Spielstand und Kurve werden aus den Punktzeiten abgeleitet**, nicht frei gesetzt: Bild = Wertung auch im Mockup.
- **Schiri:** hat nur Stehen und Pfiff, keine Gehen-Animation. Alle Schiri-Entscheidungen sind deshalb vom Stuhl aus gedacht (Blick, Wischspur, Pfiff, Karte). Strafen sind Verwarnung, verfallener erster Aufschlag, Strafaufschlag, **nie Punktabzug** (Konzept 12.12.).
- **Matrix bleibt gesperrt.** Schlagwahl und Platzierung hängen an Intelligence und Awareness, Aushalten und Aufholen an Spirit, Stamina und Determination, Präzision und Stopp an Dexterity (Konzept 12.12., Abschnitt 13). Vor jedem Bau gilt die Mess-Regel: rho und Pp-Abweichung messen, nur nach Chris' Ja.

## Die drei Varianten im Überblick

| | A · Schlagwahl | B · Der Platz mischt mit | C · Zwei Plätze, ein Stuhl |
|---|---|---|---|
| Format | Doppel, ein Platz, Hartplatz | Einzel (Solo), Sandplatz | Team: Doppel plus Einzel gleichzeitig |
| Idee | Jeder Schlag ist eine sichtbare Wahl: Lob, Cross, Stopp, Poach, Körperschuss. Pille und Zielmarke vor dem Schlag | Der Platz behält, was passiert: Abdruck, Wischspur, Ballkorb, Schlägertasche. Mogeln hat sichtbare Folgen | Ein Stuhl sieht nur einen Platz. Ablenken am einen, Mogeln am anderen. Die Bank ruft Zurufe |
| Objekte | Netz (Netzroller), Linien (IN), Hochstuhl | Ballabdruck, Ballkorb, Schlägertasche, Aufschlaguhr | Stuhl-Blick, Zaun, Zuruf, zwei Netze |
| Entscheidungen | Lob über den Netzspieler, Poach-Lücke, Stopp gegen den tiefen Gegner | Wischen, wenn der Stuhl wegschaut (Abwägung sichtbar), Zeitspiel, Wut | Wo sieht der Stuhl hin, wer lenkt ab, welchem Zuruf folge ich |
| Dreck mit Folgen | Körperschuss: Verwarnung. Schläger werfen: 2. Verwarnung, Strafaufschlag | Wischspur: Punkt für den Gegner plus Verwarnung. Zeitspiel: erster Aufschlag verfällt. Schlägerbruch: Strafaufschlag | Protest und Wischspur: zwei Verwarnungen, Punkt Ronin |
| Comeback | Satzball abgewehrt, 7:7 | Satzball Ronin, Zornschlag, 6:6 | Team 6:6 bis 10:7, Entscheidungsplatz |
| Team und Solo | Team: Doppel-Summe. Solo: Beitrag je Slot | Solo: eigener Tiebreak | Team: Summe beider Plätze. Solo: eigener Tiebreak. Support für Zuruf |
| Neu im Bild | Ball mit Flughöhe, Zielmarke, Netzroller | Abdruck, Wischspur, Uhr-Ring, Splitter | Blickkegel, Zuruf-Wellen, zwei Plätze |
| Aufwand im Bau | mittel (Ball und Schlagwahl) | mittel (Zustände am Platz, Stuhl-Beweislage) | hoch (zwei Plätze, Regie, Stuhl-Aufmerksamkeit) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Szenen sind gestellt, die Kurven keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Spielstand, Satzball, Verlaufskurve | wie A | Team-Summe plus Stand je Platz |
| Knappe Momente | 5:6, 6:6, 6:7, 7:7 | 4:5, 5:5, 6:5, 6:6 | 6:6 bis 10:7, Linie haarscharf |
| Wendung und Comeback | Lob, Poach, Netzroller drehen den Satzball | Nerven und Zorn drehen das Spiel zweimal | Zwei Verwarnungen und Zuruf drehen den Team-Stand |
| Nicht gerusht | Ball braucht 0,4 bis 1,5 s Flugzeit, Zielmarke 0,85 s vor dem Schlag | Aufschlaguhr, Ballwahl: Tüfteln darf Sekunden dauern | Stuhl-Blick wandert, Protest dauert 4 s |
| Nähe-Regel | Körperschuss aus 3,3 Einheiten (Geschoss, kein Nahkampf), alle anderen Aktionen am Ball | Wisch am Abdruck (0,5), Wurf unter 2 Einheiten | Zuruf ist Stimme (Wellen), Wisch am Abdruck |

**Kontakt-Check der Bibel:** 1 Bild = Wertung: Spielstand und Kurve folgen den Punktzeiten, im Spiel die Rechnung selbst. 2 Kontakt und Dreck passend: Körperschuss, Wisch, Zeitspiel, Schläger. Tennis hat keinen Körperkontakt über das Netz, der Dreck läuft über Ball, Platz und Stuhl. 3 Rollen: nicht gefordert. 4 Persönlichkeit sichtbar: Pillen mit Entscheidungsgrund, Wut hilft oder kostet je nach Charakter. 5 Dreck mit Folgen: Stuhl mit Karte, Aufschlagverlust, Strafaufschlag. 6 Spannung: siehe oben. 7 Dauer: 3 bis 5 Minuten, ohne Zeitlupe, Messung steht aus. 8 Varianten: Einzel (Solo), Doppel (Team), Team mit zwei Plätzen. 9 Mehrere Wege: Kopf (Schlagwahl, Platzierung) und Kampf (Zorn, Aushalten) bleiben als Neigungen.

## Empfehlung

1. **A als Grundlage.** Es ist das, was Tennis zum Tennis macht: der Ballwechsel mit Wahl. Ball als Geschoss und Netzroller sind die Bausteine, die jede andere Variante auch braucht.
2. **Aus B übernehmen:** Wischspur und Beweislage (der Stuhl entscheidet nie nach Würfel) und die Aufschlaguhr als zweite Dreck-Art. Abdruck und Ballkorb sind günstige Requisiten.
3. **C als gezogenes Zweitformat, später.** Der eine Stuhl und der Zuruf sind die schönsten Ideen für Teamplay, aber zwei Plätze mit Regie sind der größte Bau. Der Zuruf als Support passt auch zur Teamhilfe-Spalte.

## Offene Fragen an Chris

1. Welche **Momente** nimmst du mit (Häkchen im Mockup, „Kopieren“ gibt die Mischung)?
2. Darf der **Stuhl nach Beweislage** entscheiden (Wischspur, Blickrichtung) und nie nach Würfel, mit Strafen nur als Verwarnung, Aufschlagverlust oder Strafaufschlag?
3. Soll **Tennis ein zweites Format** bekommen (C, zwei Plätze mit Team-Summe), oder bleibt es bei Einzel und Doppel auf einem Platz?

## Bekannte Grenzen des Mockups

- Kein Publikum, kein Linienrichter, keine Ballkinder. Kein Heiler (nicht gefordert).
- Schläger-Handrequisit und Schläger-Wurf sind gezeichnet. Für den Bau wäre ein Wurf-Asset ein kleiner Requisit-Auftrag (frei bestellbar).
- Netz im Spiel: das vorhandene Bild `arena/tennis/tennis-netz.png` ist Vorderansicht und für Iso neu zu bestellen (Probe-vor-Masse).
- Figuren: Camille, Rahel, Suzuna, Ithuriel, Ronin, Devastator, Sir Percival aus dem Bestand.

## Aufnahme-Rezept

Statischer Server aus `public/` (`python3 -m http.server`), Seite mit `?v=A&t=13.8&pause=1` öffnen, mit Playwright warten bis `window.__bereit` wahr ist, Standbild nehmen. Zielgrößen 1920×1080, 2560×1440 und 1710×1112 ohne Überlauf geprüft.
