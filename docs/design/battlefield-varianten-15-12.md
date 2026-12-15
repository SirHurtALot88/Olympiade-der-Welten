# Battlefield: drei Varianten für mehr Spannung (15.12.)

Mockup: `public/mockups/battlefield-varianten-15-12.html` (Reiter A, B, C). Format nach `docs/design/disziplinen-spannung-15-12.md`, Abschnitt 8, gleiche Bauweise wie Showcase (PR #2300) und Schach (PR #2303). Ein günstiges Varianten-Mockup, kein Bau-Entwurf: Chris hakt an, was ihm gefällt, erst die Mischung wird ausgearbeitet. Nichts wird gerechnet, nichts bestellt, nichts an der Arena geändert. Standbilder: `/mnt/project-files/battlefield-varianten/`.

## Worum es geht

Battlefield ist die Vier-Team-Disziplin der Kategorie Social (Chris 01.11.). Heute läuft „Fünf Punkte frei“ (gebaut 28.11., `docs/design/battlefield-bau-28-11.md`): Punkte bleiben ohne Besatzung im Besitz, die Mitte zählt doppelt, Rollen teilen sich auf. Das Gefecht ist also schon lebendig. Was fehlt, ist das **Soziale**: Bündnisse, Verrat, Rache, und sichtbare Gelegenheiten, die ein Zuschauer als Entscheidung versteht.

Vorgaben (Chris, 15.12.): vier Teams gleichzeitig, Social-Kategorie. Die KI ist dynamisch: Persönlichkeit gibt nur Neigungen vor, jede Figur entscheidet je Lage neu, nie feste Quoten oder Aufgaben. Freundschaften und Rivalitäten schieben leicht. Benutzbare Hindernisse und Fallen sind willkommen. Jede gerechnete Aktion ist sichtbar, Akteur und Ziel stehen beieinander, die Kamera hält kurz drauf. Knappe Momente und Comebacks, Bild = Wertung, 3 bis 5 Minuten, Arena isometrisch ohne Gitter-Wege, Stufe 1 ohne neue Animationen.

**Verhalten bleibt Tendenz:** Im Mockup steht nirgends eine feste Zahl für Figuren-Verhalten. Die Pillen über den Köpfen zeigen nur den Grund einer Entscheidung („Gelegenheit“, „sieht das Fass“, „zu spät“). Im Motor wäre es die vorhandene Formel aus dem Kampfsystem-Konzept (Abschnitt 7.1, `kampfsystem-leicht-15-12.md`): Nutzen = Lage × Neigung + Beziehung (höchstens ±0,3) + Dranbleiben − Risiko.

## Gemeinsame Grundlage

- **Feld** 22 × 22 Einheiten, Wiese mit gemalten Kurvenwegen und Steinplätzen (kein Kästchen-Raster), Erdkante, Bäume am Rand. Vier Lager in den Ecken (Heim Orange unten, Blau links, Grün oben, Lila rechts), fünf Orte (Nord, West, Mitte, Ost, Süd) wie im gebauten Format.
- **Vier Teams, je drei Figuren** im Mockup (im Spiel 2 bis 6): Death Peaches (Ronin Nahkampf, Camille Fernkampf, Rahel Magie), Stronghold Crusaders (Devastator Nahkampf, Suzuna Magie, Ithuriel Assassine), Grave Wardens (Enforcer, Yukine, Buttercup, alle Nahkampf), Dire Legion (Ironhoof Nahkampf, Drop Dead Assassine, Devlish Magie). Rollen aus `data/generated/kampfrollen.json`. Nur vorhandene Bilder: Gehen, Angriff, Treffer, Tod.
- **Vorhanden und genutzt:** Figuren, Wiesen-, Kies-, Stein- und Pflasterböden, Bäume, Palisade, Pechfass, Burgturm, Truhe, Barrikade, Fegearm. **Gezeichnete Platzhalter:** Fahnen, Mauern, Tor, Fallgitter, Hebel, Wehrgang, Rammbock, Ringe, Bund-Linie, Wurfbögen, Geschosse.
- **Anzeige** wie bei den anderen Varianten-Mockups: links die Tabelle der vier Teams mit den fünf Orten (Besitzer in Teamfarbe, umkämpft gestrichelt), rechts oben die **Beziehungs-Tafel** (Bund, Verrat, Rivalen, Freunde), rechts unten die **Karte** in derselben Raute, unten drei Momente zum Anhaken und der Vier-Minuten-Streifen. **Punktestand und Karte werden aus den Besitz-Zeitmarken abgeleitet**, nicht frei gesetzt: Bild = Wertung auch im Mockup.
- **Matrix bleibt gesperrt.** Zielwahl hängt an Intelligence und Awareness, Erobern und Halten an Charisma (heute schon der Kanal der Besitz-Rente), Wucht an Power, Torment und Health, Durchhalten an Determination und Spirit. Bund und Verrat sind ein kleines Gewicht in der Zielwahl, nie ein eigener Hauptkanal. Vor jedem Bau gilt die Mess-Regel: rho und Pp-Abweichung messen, nur nach Chris' Ja. Die Abnahme aus `battlefield-konzept-28-11.md` (Abschnitt 4) bleibt Pflicht.

## Die drei Varianten im Überblick

| | A · Bündnisse | B · Belagerung | C · Kriegskasse |
|---|---|---|---|
| Idee | Das gebaute „Fünf Punkte frei“ mit Sozialem: Wer vorn liegt oder aufholt, wird Ziel. Zwei Teams verbünden sich je Lage, der Bund kann brechen | Die Mitte ist eine Burg mit Mauer, Tor, Fallgitter, Seitenpforte. Der Rammbock braucht zwei Träger, auch aus zwei Teams | Statt Punkten eine Kriegskasse. Der Träger ist langsam und bringt Punkte, alle jagen ihn, Wurf und Geleit sind möglich |
| Warum man zuschaut | Absprachen entstehen und platzen, der lachende Dritte holt still einen Punkt | Ein Ort, an dem man alles liest: Tor, Hof, Mauer. Zweckbündnisse entstehen von selbst und zerbrechen am Gitter | Immer steht eine Figur im Mittelpunkt, alle Teams müssen sich zu ihr verhalten |
| Bund | Handschlag, gestrichelte Linie, Waffenruhe | Zweckbund beim Tragen, endet am Fallgitter | Geleit (Beute teilen), endet im Verrat |
| Verrat | Stich in den Rücken in der gerade eroberten Mitte | Gitter fällt zwischen die Verbündeten (Verrat der Lage, nicht der Person) | Stich am Lagertor, Kasse fällt |
| Hindernisse und Fallen | Palisade mit Engstelle, Pechfass (Zauberbolt zündet es) | Pechfass von der Mauer, Tor, Fallgitter mit Hebel, Seitenpforte | Barrikade (kippen), Fegearm am Lagertor (Falle) |
| Comeback | Der Führende fällt auf Platz 4, der Vierte holt einen Punkt | Die unscheinbaren Wardens brechen die Seitenpforte | Wurf bringt die Kasse in Sekunden zur anderen Mannschaft, Wardens lauern |
| Team und Solo | Team: Punkte-Ticks wie heute; Solo: Kampfrichterwertung unverändert, dazu kleine Gutschrift für Absprache | Team: Burg ×2; Solo: Rammbock-Beitrag und Burgeroberung zählen | Team: Punkte je Sekunde mit Kasse; Solo: Trägerzeit, Wurf, Schutz |
| Neu im Kern | Bund-Zustand, Beziehung als Zielwahl-Gewicht, Pechfass als Wurf | Burg als Ort mit Zuständen, Tragen zu zweit, Hebel | Träger-Zustand, Wurf als Aktion, Geleit, Kasse statt Orte: neues Format |
| Neu im Bild | Fahnen, Ringe, Bund-Linie | Mauern, Tor, Gitter, Hebel, Rammbock | Strahl, Wurfbogen, Tragebild |
| Aufwand im Bau | niedrig bis mittel (baut auf `domination5frei` auf) | mittel (Zeichnung plus Zustände) | hoch (eigene Wertung, eigenes Format) |

## Spannungs-Check (Chris' Prämissen, 15.12.)

Die Szenen sind gestellt, die Kurven keine Messung.

| Kriterium | A | B | C |
|---|---|---|---|
| Lesbar, wer führt | Tabelle mit Rang und Abstand, Besitz-Leiste, Fahnen | wie A, dazu Zustand von Tor, Gitter und Pforte | Tabelle, Zeile „Kriegskasse: Träger, Team, Punkte pro Sekunde“, Kasse auf der Karte |
| Knappe Momente | Abstand zwischen Platz 1 und 4 liegt am Ende bei wenigen Punkten | Burg wechselt in den letzten Sekunden | Kasse wechselt dreimal in 26 Sekunden |
| Wendung und Comeback | Bund bricht, Mitte wechselt, Ost kippt an die Wardens | Gitter trennt, Burg wechselt zweimal | Verrat, Wurf, Hinterhalt |
| Höhepunkt am Ende | Dreikampf an der Mitte, Rache | Wardens im Hof gegen Rahel | Tackle an der Mitte, Kasse weg |
| Vier Minuten ohne Spulen | jeder Spieltag andere Bündnisse und Verräter | jede Belagerung anderer Weg und andere Träger | jeder Beutezug andere Hindernisse und Träger |
| Nicht gerusht | Suzuna zielt auf das Fass etwa 1,5 s, Tüfteln vor dem Bund | Rammbock braucht Anlauf, Gitter fällt erst nach dem Hebel | Wurf mit Bogen, Geleit braucht Läufe |
| Nähe-Regel | Handschlag 1,0, Stich 1,1, Tausch 1,3 bis 1,6 Einheiten; Fernkampf als sichtbares Geschoss | Träger Schulter an Schulter, Kämpfe 1,0 bis 1,5; Wurf des Fasses als Bogen | Stich 1,3, Tackle 1,2, Fegearm trifft in 1,0; Wurf 2,6 als Bogen |

**Kontakt-Check der Bibel:** 1 Bild = Wertung: Punktestand und Karte folgen den Zeitmarken, im Spiel die Rechnung selbst. 2 Kontakt und Dreck passend: Hinterhalt, Verrat, Fallen. 3 Rollen sichtbar: Nahkampf, Fernkampf, Magie, Assassine; **Heiler fehlt im Mockup** (die Heiler-Bilder sind nicht vollständig, Heilung kommt mit dem TDM-Körper). 4 Persönlichkeit sichtbar: Pillen mit Entscheidungsgrund. 5 Dreck mit Folgen: Verrat macht Rivalen, Fegearm und Fass töten (Respawn). 6 Spannung: siehe oben. 7 Dauer: 3 bis 5 Minuten, ohne Zeitlupe. 8 Team- und Solo-Wertung: Tabelle oben. 9 Mehrere Wege: Stoßtrupp, Mitte, Rückraum bleiben Tendenzen, jetzt auch Geleit und Verrat.

## Was sich gut mischen lässt (Empfehlung)

1. **A als Grundlage.** Kleinster Bau: Das Format läuft schon (Stempel `battlefieldFormat`, Wert `domination5frei`), neu sind Bund-Zustand, Beziehung als Zielwahl-Gewicht (leicht), das Pechfass als erstes benutzbares Hindernis und die Beziehungs-Tafel. Das ist genau das, was Chris an Battlefield „Social“ nennen würde, und es passt zu den vier Teams.
2. **B als gezogenes Zweitformat** („Belagerung“) für den Schauwert. Die Burg macht aus der Mitte einen Ort, den man liest, der Rammbock zu zweit ist das schönste Zweckbündnis, und das Gitter erzeugt den Bruch ohne Verrat durch eine Person. Braucht Zeichnung (Mauer, Tor, Gitter, Hebel in Iso) und PixelLab-Bestellungen nach der Probe-vor-Masse-Regel.
3. **C nur, wenn Chris den Beutezug mag.** Es ist die lebendigste Jagd, aber ein eigenes Format mit eigener Wertung und der größte Rechenbau. Sinnvoll erst nach A und B, und die Würfe wären auch als Baustein für Basketball und Football nützlich.

Aus B in A übernehmen: Zweckbund beim gemeinsamen Tragen (Rammbock als Hindernis-Aufgabe auch ohne Burg). Aus C in A übernehmen: Barrikade und Fegearm als weitere benutzbare Hindernisse.

## Chris' Entscheidung (15.12., 12:28)

- **A und C gefallen, alle Momente nimmst du mit.** B bleibt als Reserve (Burg, Rammbock zu zweit), wird nicht weiterverfolgt.
- **Das Mockup bleibt bewusst unverändert** und zeigt für C noch die Kriegskasse. Die neue Richtung für C steht nur als Text unten; gebaut oder gezeichnet ist nichts. Den Bau plant der Koordinator zentral.

## Idee für C: der Wagen (Textvorschlag, nicht gezeichnet)

Chris' Bild: wie bei Overwatch eine Fracht, die man hin und her schiebt. Sie kommt nur voran, wenn jemand direkt daneben steht, und wird zum Gegner gedrängt. Für vier Teams gedacht so:

- **Ein Wagen auf einem Gleis in Kreuzform.** Er startet in der Mitte, jeder der vier Arme endet am Tor eines Teams. Gemalter Weg und Schienen, kein Gitter-Look.
- **Er bewegt sich nur, wenn Figuren am Wagen stehen** und ihn schieben. Nähe gilt in Rechnung und Bild gleich (Schulter an Schulter), nie aus der Ferne. Ohne Schieber steht er.
- **Welche Richtung?** Jedes schiebende Team entscheidet je Situation, auf welches Tor es zielt: auf den Führenden, auf einen Rivalen, auf den Schwächsten. Das ist Persönlichkeit und Lage, keine feste Regel und keine Quote. Wer zusammen schiebt, schiebt in eine Richtung. Das passt zu den Bündnissen aus A: zwei Teams schieben gemeinsam und teilen sich den Erfolg, bis einer das Gleis „verrät“ und umlenkt.
- **Streit am Wagen:** Schieben mehrere Teams in verschiedene Richtungen, zählt, wer stärker schiebt. Bei Gleichstand steht er, so wie bei Overwatch. Man gewinnt den Wagen also, indem man die Schieber der anderen wegdrängt oder ausschaltet. Kämpfe entstehen damit von selbst am Wagen, nicht quer über das Feld.
- **Punkte:** Strecke Richtung eines Tors bringt dem schiebenden Team laufend etwas, das Tor erreichen bringt einen großen Bonus. Der Wagen geht danach zurück in die Mitte. Wer weit hinten liegt, kann das Tor des Führenden anschieben und aufholen. Zahlen kommen später und erst nach Chris' Ja (Stempel, Messung am Ende).
- **2 bis 6 Spieler je Team:** Am Wagen gibt es nur eine begrenzte Zahl Griffe, und jede zusätzliche Figur schiebt weniger als die davor. So überrollen sechs Figuren zwei nicht einfach, und die Frage „wer schiebt, wer deckt, wer hält den Rückraum“ wird zur Entscheidung. Stärke kommt aus den Werten der Figuren.
- **Hindernisse und Fallen aus A und C bleiben nutzbar:** Barrikade auf dem Gleis, Fegearm am Rand, Pechfass gegen die Schieber. Eine Figur kann den Wagen auch blockieren, indem sie davor steht.
- **Sichtbar:** Schieber haben Pose und Anstrengung am Wagen, die Kamera hält auf dem Wagen, die Anzeige zeigt Richtung und Fortschritt je Arm. Alles aus vorhandenen Figuren und Requisiten für Stufe 1; Wagen, Gleis und vier Tore in Iso wären neue Bestellungen (Probe-vor-Masse).
- **Aufwand:** eigenes Format mit eigener Wertung, also Stempel, Rückweg, Fingerabdruck. Neu zu rechnen: Schiebekraft je Wagen, Richtungswahl der Teams, Gleichstand. Das ist ähnlich groß wie die Kriegskasse, aber leichter zu lesen.
- **Entschieden (Chris, 15.12., 13:07): Der Wagen rollt ohne Schieber zurück**, wie bei Overwatch. Das macht es hektischer: Wer nicht mehr schiebt, verliert Boden.

## Offene Fragen an Chris

1. ~~Welche Momente?~~ Entschieden: alle.
2. ~~Richtung?~~ Entschieden: A und C, B nur Reserve.
3. ~~Dürfen Verrat und Bündnis über das Spiel hinaus wirken?~~ Entschieden (Chris, 15.12., 13:07): **Ja. Verrat bleibt unter den Spielern in Erinnerung, über Saisons hinaus und dauerhaft.** Daraus entstehen von selbst Rivalitäten und Bündnisse. Beim Bau: Beziehungen je Spieler-Paar speichern (nicht je Spiel), sie wirken nur leicht als Neigung bei der Zielwahl, nie als feste Regel; Mehrspieler-getrennt je Manager.

## Zum Mockup selbst

- Gestellte Szenen von 26 Sekunden in Schleife, **nichts ist gerechnet**. Figuren folgen Drehbüchern aus Zeitmarken; Besitz, Punktestand, Karte und Beziehungen leiten sich aus den Marken ab. Die Szenen sind Ausschnitte (A Minute 2:10 bis 2:36, B 2:50 bis 3:16, C 1:40 bis 2:06), der Vier-Minuten-Streifen zeigt die ganze Disziplin.
- Bedienung: Reiter oder Tasten A, B, C. Klick auf einen Moment oder Tasten 1, 2, 3 springt dorthin. Leertaste hält an. Die Häkchen merkt sich der Browser.
- Aufruf zum Prüfen: `?v=A|B|C`, `&t=Sekunde`, `&pause=1`, `&karte=1` (ganzes Feld).
- Aufbau der Datei wie beim Schach-Mockup: Kern (Feld, Figuren, Effekte, Anzeigen) und Drehbücher (`VAR.A` bis `VAR.C`) getrennt; neu sind Feld-Generator mit Kurvenwegen, Besitz-Zeitmarken mit abgeleitetem Punktestand, Bund-Linie, Verrat-Ring, Fass- und Wurf-Effekte, Kasse, Mini-Karte in Iso.
- Sichtprüfung: je Variante Standbilder bei 1920×1080; Prüfung auf Überlauf (Tafeln, Texte, Momente, Streifen) und JS-Fehler bei 1920×1080, 2560×1440 und 1710×1112, jeweils drei Varianten zu zehn Zeitpunkten: keine Meldung. Aufnahme: `python3 -m http.server` in `public/`, Playwright, warten auf `window.__bereit`.
- Bekannte Grenzen: Palisade, Fass, Barrikade, Fegearm, Truhe und Turm sind vorhandene Bilder in Seiten- bzw. Frontansicht, für den Bau in Iso neu zu bestellen. Zuschauer fehlen am Rand. Kein Heiler. Die Kamera folgt einfachen Zeitmarken, nicht der Regie des Zeitfahrens.

## Verbrauch dieses Threads

Grobe Selbstschätzung: 6 bis 9 Mio. Tokens, 100 % Sonnet, keine Subagenten. Die Selbstschätzungen lagen bisher 5 bis 10 mal zu tief, die echte Zahl steht in der App.
