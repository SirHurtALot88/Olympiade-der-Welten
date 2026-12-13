# Steckbrief: Kommentar und Stimmen

## Ziel
Kommentatoren mit Stimme, die Spielzüge kommentieren („wild und geil“), Zusammenhänge kennen (Tabellenplatz, Form, Stars, Rivalität) und sich nicht wiederholen. Text und Stimme kommen aus einer einmal erzeugten Bibliothek, ohne laufende KI-Kosten.

## Bibel-Leitplanken
- „Kommentatoren“: Kabine Gorrak + Vex (alle 20), Halle Silas + Werbesprecher (je 10), Brutus raus.
- „Kommentatoren“, Text und Stimme: ganze Sätze, Namen nur als eigener Ruf, Wiederholungssperre, Spezialzeilen (dritter Titel, Derby, Revanche, Comeback).
- „Gattung, Vorbilder, Ton“: Humor wie Blood Bowl, Deadpool, South Park; kein flacher oder Boomer-Humor; Witze passen zum echten Ereignis.
- „Arena als Sportübertragung“: Einlauf und Ende nur mit genug Kommentar-Material.

## Chris-Entscheidungen
- 12.12.: **Kabine: Gorrak Schädelspalter** (verbitterter, aggressiver Ork-Altveteran, erzählt „'87 …“) **+ Vex Nightshade** (zynische Dunkelelfe, Deadpool-Sarkasmus), ein Mann und eine Frau (Ramonas Idee), für alle 20 Disziplinen.
- 12.12.: **Halle: Silas Velvet** (untoter, schmieriger Showmaster) **und der Werbesprecher** (Radio-DJ), je 10 Disziplinen: Einlauf, Siegerehrung, Sponsoren-Ansagen, Spots, Show-Disziplinen vor Ort.
- 12.12.: Formulierungen sauber und idiomatisch auf Deutsch, keine wörtlich übersetzten englischen Wendungen. Negativbeispiel: „Amber trifft. Facecloak fällt. Überraschung: niemand.“ Jede Textbibliothek bekommt vor dem Vertonen eine Sprachprüfung.
- 09.12.: Keine Roboterstimme, nicht aus Einzelwörtern zusammengesetzt (Maßstab NBA 2K); alles per API durch den PM, Chris nichts von Hand; Preis-Leistung wichtig. Live-KI-Texte nur mit laufenden Kosten: nicht in Frage.
- 12.12.: Stimmen (Fish Audio, Modell `s3-pro-free` = 0 €, Bibliotheksstimmen): Gorrak `a118a546632c4ea8a091d250f5a8563b` („Veteran Game Announcer“); Vex `d056e4cabd094165b66a1acd65e00cc0` („Witch“, britisch) mit `(deadpan)` für Spott (seit 13.12., vorher `(sarcastic)`); Silas `f7af7c05cc6042d8a8f90be8bb233044` („Old Goblin“) mit `(excited) (theatrical)`; Werbesprecher `b6cd2532e0664256b56f776ccda2bcf9`. Gefühls-Marker am Satzanfang: `(sarcastic)`, `(angry)`, `(excited)`, `(sad)`, `(theatrical)`. **Tempo für schnelle Ansagen: `prosody.speed = 1.15`** (1,3 ist zu schnell).
- Fair Use: Erzeugung in Schüben, mit Protokoll, keine Nacht-Massenläufe; Dateien liegen dauerhaft im Repo.

## Stand
- Stimmen gewählt (siehe oben); Porträts im PR #2109 (Vex, Silas, Werbesprecher passen; **Gorrak wirkt zu jung**, Neubestellung 1 Generation, Chris fragen).
- Namen einsprechen (Gorrak und Vex, je zwei Betonungen, ca. 300 Spieler + 32 Teams): **offen**, Ablage `public/audio/kommentar/namen/<stimme>/` mit Index-JSON, Platzbedarf vorher schätzen.
- Textbibliothek: noch nicht geschrieben. Hörseiten: Demo-Szene, Casting 2 und 3 (Links in `docs/design/pm-uebergabe-12-12.md`).

## Offene Aufgaben
1. **Textablauf (Vorschlag PM, Chris noch nicht bestätigt):** Stilprobe durch Fable (Leitfaden je Figur plus ca. 40 Mustersätze) → Chris bewertet (gut, schlecht, warum) → Sonnet schreibt die Masse → Sprachprüfung jeder Zeile durch einen getrennten Prüf-Agenten (Fable oder Opus) plus Stichproben → erst dann vertonen.
2. Endgültige Vex-Stimme (britisch oder deutsch) und Zuteilung der Hallensprecher je Disziplin: **offen (Chris)**. Name des Werbesprechers: **offen**.
3. Kommentar-System im Spiel (Ereignisse → Zeilen, Sperre gegen Wiederholung): nach den Disziplin-Umbauten.

## Wichtige Dateien und Regeln
- `docs/design/spiel-bibel.md` (Kommentatoren), `docs/design/spiel-bibel-interview.md` (Stimmtests wörtlich), `docs/design/pm-uebergabe-12-12.md`
- `scripts/pixellab-gm-portraets.py kommentator-neu <name>` (Porträt-Neubestellung)
- `docs/regeln/pixellab.md` (Bestellregeln)

## Was ein Agent hier NIE tun darf
- Texte ohne Stilprobe und Sprachprüfung in Masse schreiben oder vertonen.
- Zeilen aus Einzelwörtern zusammensetzen; Namen mitten im Satz einsetzen.
- Zahlungspflichtige Stimmdienste benutzen (ElevenLabs-Gratis ist per Cloud-Proxy gesperrt, nicht weiterverfolgen) oder Passwörter und Schlüssel ins Repo legen.
- Das Tempo über 1,15 stellen oder Brutus wieder einbauen.
- Laufende KI-Textkosten im Spiel einführen.
