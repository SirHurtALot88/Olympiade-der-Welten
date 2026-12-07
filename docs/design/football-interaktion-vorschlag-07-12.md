# Football: mehr Interaktion im Versuch (Vorschlag, 07.12.)

Anlass: Chris zu Spieltag 1 (Goal-Line-Stand, A-A gegen D-P): „sehe keinen football? und kaum interaktion“ und „die leute stehen einfach
nur voreinander, die müssten sich bewegen tacklen aufhalten prügeln etc“.

Dieses Papier trennt, was mit den vorhandenen Posen schon gebaut ist (PR `claude/football-ball-sicht-07-12`), von dem, was nur mit neuen
Posen oder neuen Spielzügen ginge. **Neue Posen nur mit Chris' Freigabe.** Die Wertung bleibt in allen Punkten unberührt.

## 1. Was in einem Versuch sichtbar passieren soll

Ein Versuch dauert unverändert 2,4 s vom Snap bis zum Ergebnis, davor 1,7 s Aufstellen, danach 1,8 s Ergebnis.

| Zeit ab Snap | Soll | Stand nach dem PR |
|---|---|---|
| vor dem Snap | Ball liegt vor dem Center, Linien stehen sich gegenüber, Läufer hinten | gebaut (Ball am Center, PixelLab-Sprite, 1,6-fach) |
| 0 bis 0,4 s | Snap: Ball fliegt vom Center zum Läufer | gebaut (Bogenflug 0,42 s) |
| 0 bis 0,3 s | beide Linien prallen aufeinander | gebaut (Brust an Brust, 13 px Abstand je Seite) |
| 0,3 s bis Ende | Linie gegen Linie drücken, Gerangel, Sieger schiebt | gebaut (Stöße alle 0,32 s, Zerren in x/y, Angriffs-Pose im Takt) |
| ab etwa 1,1 s | Tackler löst sich aus seinem Block und greift an | gebaut (0,5 s vor dem Treffen) |
| 1,6 s | Tackle: Läufer prallt auf den Tackler | gebaut (0,8 s vor dem Ende statt im letzten Bild) |
| 1,6 bis 2,4 s | gestoppt: Tackler treibt den Läufer zurück, Läufer geht zu Boden; Touchdown: Läufer bricht durch, Tackler rutscht ab und fällt | gebaut (Treffer-Pose plus Kippen um die Füße) |
| Ende | Block-Verlierer werden zurückgeworfen, freie Verteidiger springen auf den Haufen | gebaut |
| Ergebnis | Läufer bleibt liegen, steht beim Aufstellen wieder auf | gebaut |

Offen (braucht neue Posen oder neue Spielzüge, siehe 2 und 3):

- ein echter **Körperkontakt-Griff** (Arme um den Läufer, Umreißen); heute zeigt die Angriffs-Pose je Figur einen Schlag, Schuss oder
  Zauber, also die Kampfanimation der Figur, nicht ein Blocken mit den Schultern;
- **Am-Boden-Liegen und Aufstehen** als eigene Bilder statt gekippter Standfigur;
- **Jubel** nach dem Touchdown (heute: ein Angriffs-Stoß in die Endzone);
- **Spielzüge**: Pass (kurzer Wurf in die Endzone), Quarterback-Sneak, Pitch zur Seite. Das berührt den Ablauf und damit die
  Spieldauer und die Erzählung der Buchung; als Anzeige allein nicht ehrlich (gezeigt = gebucht), deshalb nur mit eigenem Rezept.

## 2. Posen: vorhanden und fehlend

Vorhanden je PixelLab-Figur (376 Figuren in `battle-mode.figuren.js`, gezählt): `walk`, `angriff`, `treffer`, `tod`, je in Ost, Süd
und Nord (West = Ost gespiegelt). Die Baukasten-Figuren (Spieler ohne eigene Figur, Helm plus Porträt-Marke) haben nur Gehen und eine
Angriffs-Bildfolge über `u.lunge`; Treffer gibt es dort nicht, das Kippen um die Füße wirkt aber auch bei ihnen.

Fehlend (Vorschlag, nicht bestellt):

| Pose | wofür | Richtungen | Generationen je Figur | alle 376 Figuren | nur eigene Kader (3 menschliche Teams, rund 45 Figuren) |
|---|---|---|---:|---:|---:|
| `block` (Schulter voraus, schieben) | Linie gegen Linie | nur Ost (Goal-Line ist Seitenansicht) | 1 | 376 | 45 |
| `tackle` (Hechtsprung, Arme um den Gegner) | Tackler | nur Ost | 1 | 376 | 45 |
| `liegen` / `aufstehen` (eine Folge) | Läufer gestoppt, Block-Verlierer | nur Ost | 1 | 376 | 45 |
| `jubel` | Touchdown | Süd | 1 | 376 | 45 |
| Summe | | | 4 | **1.504** | **180** |

Grundlage: eine Animation kostet je Richtung 1 Generation (`docs/regeln/pixellab.md`, Chris 07.12.). Mit Ost, Süd und Nord wären es
das Dreifache (4.512 für alle). Empfehlung, falls Chris freigibt: zuerst `block` und `tackle` nur in Ost für die drei menschlichen
Kader (90 Generationen), Stilprobe an zwei Figuren (8 Generationen), dann entscheiden. Die Posen wären auch für Hockey-Checks und
Basketball-Blocks nutzbar.

Ohne neue Posen bleibt die Angriffs-Pose der Figur das Blocken. Bei Kampffiguren (Schwert, Bogen) heißt das: sie „schlagen“ in der
Linie; im Goal-Line-Stand passt das zu „prügeln“, wirkt aber nicht wie Football.

## 3. Risiko für rho und Pp

- **Darstellung ja, Wertung nein.** Alles in Abschnitt 1 ist reine Anzeige in `arena-engine/32-03-football-goalline.js`
  (`gfZeitplanWege`, `gfFigurenSetzen`, `zeichneGoalline`): keine Zufallszahl (`rr()`/`hsNormal()`), keine Änderung an `gfVersuch`,
  an Zeitpunkten (`tSnap`, `tEnde`, `tFertig`) oder an Endpunkten (`v.ziel`, Raumgewinn). Gebucht wird weiter bei `tEnde`.
  Nachweis: Fingerabdruck gleich Soll (`env -u NODE_OPTIONS node scripts/pruefe-wertung-fingerabdruck.mjs --node --soll-pruefen`,
  GESAMT `f9631712c6ab`, Goal-Line-Zeilen unverändert).
- **Neue Posen** wären ebenfalls reine Anzeige (nur `u.vizArt`), also ohne Risiko für rho und Pp.
- **Neue Spielzüge** (Pass, Sneak, Pitch) wären Mechanik: eigenes Rezept, Pp-Abweichung ≤ 25, rho ≥ 0,75 je Spiel, Format-Stempel,
  Neuabnahme der Spieldauer. Nicht ohne eigenen Auftrag.
- **Spieldauer:** unverändert, weil kein Zeitpunkt verschoben wurde (Messung `scripts/miss-spieldauer-gebucht.mjs football-goalline`).
  Mehr Inhalt je Versuch statt Zeitlupe; die Standzeit beim Serienwechsel (4 s plus Mindestdauer-Streckung) bleibt ein Hebel für
  später (z. B. Huddle: die Teams gehen zusammen und wieder auseinander), ebenfalls nur Anzeige.

## 4. Nicht Teil dieses Vorschlags

Kamera und Zoom (gemeinsame Feldspiel-Kamera auf `claude/feldspiel-kamera-07-12`) und die Feldgröße.
