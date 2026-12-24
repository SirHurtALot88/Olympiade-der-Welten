# Der Arenabote (Liga-Zeitung)

Konzept: `docs/design/arenabote-dynamisch-23-12.md`. Code: `lib/zeitung/`, `app/foundation/zeitung/`, `/api/zeitung`. Reine Anzeige, kein Regel-Stempel.

## Chris, wörtlich (23.12.)

- „sollte nicht schon eine nach dem draft kommen und die highlights hervorheben?“ (24.12.)
- „das soll jetzt nicht auf jedes Team zugeschnitten sein, sondern das muss ja für alle gleichermaßen passen.“
- „Vielleicht dann auch nicht nur Fox pausiert wegen einer Depression, sondern wie war denn die Leistung? Ist das so ein Leistungsträger im Team, dass man so ein Gefühl für die Spieler bekommt“
- „Apropos Gesicht, da solltest du wahrscheinlich auch mal die Profilbilder dann von den Spielern zeigen, wenn es um die geht. Selbst wenn es erstmal nur klein ist oder so. Also bei der Zeitung.“
- „Können wir die Zeitung in so einem Paperwhite machen mit schwarzer Schrift? […] so ein gräuliches und dann schwarz drauf geschrieben, als wäre es so eine echte, richtige Zeitung. Das kann auch sogar am Rand noch quasi wirklich so aussehen wie eine Zeitung, die dann da vor dir liegt.“

## Regeln

- **Eine Zeitung für alle:** keine Zusatzpunkte, Pflichtplätze oder Markierungen für Klubs von Menschen; die Ausgabe hängt nicht vom Leser ab. Privat bleiben Pläne, Merklisten, Summen und Kassen.
- **Gespielte Liga** = jede Liga mit mindestens einem Menschen. Eine Liga: Kasten „Aus Liga n“ unter der Tabelle. Beide: zwei kurze Tabellen, Meldungen wechseln sich ab.
- **Eingefroren** (`seasonState.zeitungsArchiv`, `lib/zeitung/archiv.ts`): beim Spieltagswechsel, nur laufende Saison, fährt nicht zum Browser. Halbzeit erst einen Spieltag später, Schlussausgabe nie. Bausteine dürfen für alte Ausgaben nie vom heutigen Kader ausgehen.
- **Wer ist das?** `einordneSpieler` (`lib/zeitung/einordnung.ts`) für jede Meldung über Spieler, auch im Ausland; nur gebuchte, öffentliche Werte.
- **Gesichter** setzt `mitPortraets` zentral: Aufmacher groß, sonst klein, Listenzeilen mini; Klick öffnet die Akte.
- **Ton bei Verletzungen:** ohne Witz.
- **Kein Zitat zweimal** in derselben Ausgabe, auch über beide Ligen.
- **Draft-Ausgabe** (`lib/zeitung/draft.ts`): Ausgabe 1 („Spieltag 0“), sobald `ligaDraft` fertig ist. Nur Picks, Ablösen und Kaderstärke-Ränge, keine Gehälter, keine Merklisten, kein Abschnitt für den Leser. Eingefroren mit dem ersten Spieltag; fehlt sie, wird sie bis zur Halbzeit nachgeholt, danach nicht mehr.
- **Aussehen:** graues Zeitungspapier mit schwarzer Schrift auf dem dunklen Tisch der App (Papierkorn, Falz, Schnittkante, zweiter Bogen darunter), Bilder schwarzweiß, Rubriken dunkelrot. Alles in `arenabote.css`, ohne Bilddateien.
