# Vorlage für neue Figuren

Das führende Dokument für jeden Thread, der Figuren baut. Chris, 30.12.: „dass wir die Langfassung haben von der Beschreibung, aber auch die Kurzfassung, dass in die Datenbank geschrieben wird, wie der Charakter aussieht … dass wir das mit Nahkampf, Fernkampf und so weiter haben, dass wir die Rüstung haben“ und „halte das dann auch up to date, wenn jetzt neue Sachen dazukommen“.

## Ablauf (eine Nachricht rein, fertige Figur raus)

Chris beschreibt grob, alles andere wird passend ergänzt. Keine Rückfragen, kein PR, keine CI (Chris, 29.12.).

Arbeitsordner: `/mnt/project-files/creator/werkstatt/` (`listen.json`, `massstab/rassen.md`, `lernen/auswertung.md` einmal je Thread lesen).

1. Gibt es die Figur schon? `werkzeug/namen.mjs "<Name>"`, `werkzeug/massstab.mjs --suche <Rasse|alle> "<Muster>"`. Kein Name doppelt, auch nicht ähnlich.
2. Langtext nach `originale/<slug>.md`: Ramonas Text wörtlich, sonst Chris' Worte und unsere Ausarbeitung.
3. Figur nach `vorschlaege/<slug>.json`, Aussehen nach `optik/<slug>.json` (auch ohne Bild, aus dem Bild-Prompt; kommt das Bild, anpassen).
4. `werkzeug/pruefe.mjs vorschlaege/<slug>.json --schreiben` bis „bestanden“. Es meldet jedes fehlende Pflichtfeld aus der Tabelle unten und rechnet Klasse, Marktwert, Gehalt, Disziplinen.
5. `sh werkzeug/ablegen.sh vorschlaege/<slug>.json`. Freischalten macht nur Chris.
6. `werkzeug/luecken.mjs` sagt, wie voll die Ecke der Figur ist.

## Felder

`Pflicht`: **ja** = muss gefüllt sein, **leer** = muss da sein, darf leer sein, **nein** = freiwillig. `pruefe.mjs` liest diese Tabelle.

| Feld | Pflicht | Was gehört hinein |
|---|---|---|
| `name` | ja | Eigenname, gern Englisch oder Oldschool; keine Berufs-Titel, keine deutschen Berufs- oder Dingnamen |
| `gender` | ja | `m`, `f`, `n` |
| `race` | ja | genau eine aus `listen.json` |
| `subclasses` | ja | 2 bis 3, die wichtigste zuerst |
| `alignment` | ja | Gesinnung, z. B. `N-G` |
| `traitsPositive` | leer | 0 bis 3; gut und schlecht zusammen mindestens eine |
| `traitsNegative` | leer | 0 bis 3 |
| `height` | ja | 1 Maus, 2 Katze, 3 Zwerg/Goblin, 4 kleiner Mensch, 5 Mensch, 6 Ork, 7 Tauren, 8 Oger, 9 Drache, 10 riesig |
| `attributes` | ja | die 12 Werte 1 bis 99 (siehe „Werte“) |
| `persoenlichkeit` | ja | nur die Netz-Achsen, die der Text trägt |
| `persoenlichkeitGrund` | ja | je Achse ein wörtliches Zitat aus dem Langtext |
| `originalText` | ja | **Langfassung** des Charakters; `ablegen.sh` nimmt sonst `originale/<slug>.md` |
| `kurztext` | ja | **Kurzfassung**, 250 bis 450 Zeichen (Spielerakte) |
| `kurzzeile` | ja | Spruch oder Zeitungszeile, höchstens 90 Zeichen; Gesprochenes in „…“ |
| `beziehungen` | leer | 1 bis 3 zu vorhandenen Spielern vorschlagen (`zu`, `name`, `stufe`, `anlass`), auf beiden Seiten |
| `vergleich` | ja | 3 bis 5 ähnliche vorhandene Spieler |
| `ort` | ja | wo die Figur im Bild steht, mit Grund |
| `bildPrompt` | ja | Englisch, nach `bildprompt-vorlage.md` im Arbeitsordner |
| `unsicher` | leer | höchstens drei Annahmen als Aussage |
| `kampfart.rolle` | ja | `nahkampf`, `fernkampf`, `magie`, `heiler`, `assassine`; `heiler` nur mit Unterklasse Cleric, Healer, Shaman oder Druid |
| `kampfart.waffe` | ja | Wort aus `data/generated/kampfrollen.json` (`waffen`) |
| `kampfart.ruestung` | ja | `keine`, `leicht`, `mittel`, `schwer` |
| `kampfart.element` | nein | bei Magie und Heilern: `feuer`, `eis`, `blitz`, `gift`, `schatten`, `licht`, `arkan` |
| `von` | nein | wer den Text schrieb (ohne Angabe Ramona) |
| `wunsch` | nein | `potenzial`, `entwicklung`; kein Alter, das würfelt das Spiel |
| `start` | nein | wie `wunsch`, fest statt Wunsch |
| `optik.wesen` | ja | Art (`mensch`, `ork`, `tier`, `roboter_konstrukt` …) |
| `optik.wesenFrei` | nein | genauer in 2 bis 6 Wörtern |
| `optik.geschlecht` | ja | `maennlich`, `weiblich`, `neutral`, `unklar` |
| `optik.koerperbau` | ja | Körperbau und Gewicht: `schmaechtig` bis `massig` |
| `optik.groesse` | nein | `klein`, `mittel`, `gross`, `riesig` |
| `optik.gesicht` | ja | Augen, Haut, Narben, Zähne |
| `optik.mimik` | nein | ein Wort |
| `optik.haareKopf` | nein | Haare, Hörner, Helm |
| `optik.ruestung` | ja | `art`, `gewicht`, `details`; passt zu `kampfart.ruestung` |
| `optik.waffen` | leer | `art` und `reichweite` (`nah`, `fern`, `magie`) |
| `optik.kleidung` | ja | was die Figur trägt |
| `optik.farben` | ja | 2 bis 4 Hauptfarben (auch für die spätere Pixel-Figur) |
| `optik.pose` | nein | Haltung im Bild |
| `optik.wirkung` | nein | 1 bis 3 Wörter |
| `optik.hintergrund` | nein | Kulisse in 1 bis 4 Wörtern |
| `optik.besonderheiten` | leer | markante Merkmale |
| `optik.schlagworte` | nein | 5 bis 8 |
| `optik.sicherheit` | nein | ohne Bild `mittel` |
| `optik.alter` | nein | `jung`, `erwachsen`, `alt` … (das wirkliche Alter ist frei) |
| `optik.bildstil` | nein | z. B. `foto_realistisch` |
| `optik.wiedererkennung` | ja | **Aussehen kurz**: das eine Merkmal in 3 bis 8 Wörtern |
| `optik.fanWirkung` | nein | ein Satz |
| `optik.detail` | ja | **Aussehen lang**: die 12 Abschnitte `gesamteindruck`, `stil`, `groesseStatur`, `gesicht`, `haareKopfschmuck`, `mimik`, `gestikPose`, `ruestung`, `kleidung`, `waffenGegenstaende`, `farbenLichtHintergrund`, `ausstrahlungCharakter` (je 2 bis 5 Sätze, Anleitung `docs/design/spieler-optik-anleitung-18-12.md`) |

Die festgelegte Kampfart gilt in neuen Spielen und geht vor der abgeleiteten. Steht der Name schon in `data/generated/kampfrollen.json`, zählt die Zeile dort.

## Feste Regeln

- Nichts Neues erfinden: Rasse, Unterklassen, Eigenschaften, Gesinnung nur aus `listen.json`.
- Die Klasse vergibt niemand, sie folgt aus den zwölf Werten.
- Ramonas Text bleibt wörtlich und geht vor. Keine Rückfragen an Ramona.
- Jeder Wert braucht in `belege` ein Zitat oder `"annahme": true` mit Grund.
- Von Chris verstellte Werte nie überschreiben.
- Götter und Prime Evil nur auf Wunsch.
- Vorgabe von Chris (30.12.): „Eine neue Figur ist erst fertig, wenn sie alle 8 Richtungen und alle aktuellen Animationen hat (Lauf, Angriff, Treffer, Tod; gezeichnet S, SO, O, NO, N, der Rest wird gespiegelt).“ Bestellt wird bei PixelLab nur mit seiner Freigabe (`pixellab.md`).

## Werte

- Trainierter Mensch etwa 35 im Schnitt. Meist Schnitt 33 bis 45, nur wenige Spitzen. Stark nur auf Wunsch.
- Stufe je Bereich 1 bis 5 (`stufen`): Schnitt 1–20, 21–40, 41–60, 61–80, 81–99. `torment` zählt nicht zur Stufe Social.
- Power = `power`, `health`, `stamina`. Speed = `speed`, `dexterity`. Mental = `intelligence`, `awareness`, `determination`. Social = `will`, `charisma`, `spirit`, `torment`.
- Keine glatten Reihen; Sanfte haben `torment` unter 20. Vorsicht bei Charisma, Speed, Spirit, Stamina (dort lagen wir am weitesten daneben).
- Neue Figuren füllen möglichst dünne Rassen und Unterklassen, ohne Werte zu verbiegen.

## Noch nicht im Spiel (nicht erfassen)

Fortbewegung (läuft, kriecht, fliegt), Stimme und Sprechweise, Klang bei Treffern, Schwachstelle für Verletzungen. Nutzt das Spiel eines davon, wandert es in die Tabelle.

## Neues Feld im Spiel? Hier eintragen

Wer ein Feld an neuen Figuren einführt (Schnittstelle, Bildbeschreibung, Kampfart, Spieler), ergänzt **im selben PR**:

1. eine Zeile in der Tabelle „Felder“ (bei Pflicht „ja“ prüft `pruefe.mjs` sie von selbst),
2. den Ablege-Weg (`lib/werkstatt/direkt.ts`), damit das Feld ankommt.

`tests/figur-vorlage.test.ts` wird rot, wenn ein Feld der Schnittstelle oder der Bildbeschreibung hier fehlt.
