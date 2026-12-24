# Start-Ziele: Vorstand, Sponsor und Scouting vor dem Draft (22.12., Stempel `startZiele`)

Chris (22.12.): „Sollte man nicht erst mit dem Vorstand sprechen, damit man erstens seine Ziele kennt, dann zweitens mit den Sponsoren [...], bevor man dann in den Draft reingeht und Spieler kauft, weil man muss ja wissen, wenn man [...] das Ziel hat, wäre in Power der Drittbeste, dann kaufe ich entsprechend ja da vielleicht stärkere Spieler.“

Nur neue Spiele. Rückweg `OLY_START_ZIELE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Gilt nur in Saison 1 (ab Saison 2 gibt es keinen Startdraft).

## Reihenfolge
1. Vorstand: Rangziel und Bereichsziel ansehen, Budget-Gespräch unterschreiben.
2. Sponsor wählen. Danach geht einmal die Saison-Vorschau („Saison 1“) auf, nicht schon beim Start (Chris, 24.12.: „würde den erst nach den infos zeigen also nach verhadnlung mit vorstand und sponsoren vor transfermarkt“). „Erledigt“ führt ins Scouting, „Später“ lässt einen auf der Seite; im Ablauf („▾“ am Weiter-Knopf) bleibt sie erreichbar. Nur das Aufgehen von selbst wartet (`saisonVorschauWartet`).
3. Scouting (überspringbar).
4. Draft. Vorstandsziel und Sponsorziel stehen als Kacheln neben dem Brett (Details beim Darüberfahren).
5. Danach der geführte Weg wie bisher (Kapitän, Training, Einsatzliste). Kaderabhängige Zahlen der Sponsorziele stehen am ersten Spieltag fest.

Der Draft wartet auf Vorstand und Sponsor jedes Menschen, der beides selbst führt (delegiert: die KI erledigt es). Nach der Unterschrift führt auch der große Knopf oben (Leertaste) erst ins Scouting, von dort zum Draft.

Mehrere eigene Teams (23.12.): Hinweis und „Weiter“ nennen die eigenen Teams, bei denen noch Budget oder Sponsor fehlt, und wechseln zum nächsten; fehlt es nur bei einem Mitspieler, steht dort, auf wen gewartet wird (`app/foundation/draft-modern/start-offen.ts`).

Online gilt dasselbe; Test mit zwei Menschen: `tests/start-ziele-zwei-menschen.test.ts`. Die festgeschriebenen Ziele (`seasonState.startZielStand`) kommen beim Speichern immer vom Server.

## Festlegungen (PM, 22.12.)
- Rangziel und Farbziel stehen mit der Wahl fest und ändern sich durch den Draft nicht. Wer gut draftet, schafft sein Ziel leichter.
- Genau ein Bereichsziel je Klub, nach dem Vereinsprofil; je Liga verteilt auf alle vier Bereiche; Ziel-Platz zwischen 3 und 60 % der Liga.
- Das Bereichsziel zählt wie das Rangziel fürs Vertrauen (hier gilt die alte Regel „nur ein verbindliches Rang-Ziel“ nicht).
- Angebote zeigen, was sie verlangen und was sie zahlen.
- Die KI-Klubs bevorzugen beim Draften unter nahezu gleich guten Kandidaten den, der zum Bereichsziel passt.
- Dieselbe Zahl beim Rangziel auf jeder Seite.

## Code
`lib/board/start-ziele-stand.ts` (Ziele, `startZielFuer`), `lib/resolve/start-ziele.ts` (Stempel). Gespeichert in `seasonState.startZielStand`.

## Rücklage im Startdraft fest auf „Normal“ (24.12., Stempel `draftRuecklageFest`)

Chris (24.12.): „dann müsste die wahl dort ja auch ausgegraut sein und nicht dass ich was anklicke und noch bonus vertrauen erzeuge also verhandelt man nur rahmen und invest“.

- Warum: im Startdraft (`kiGeldNutzen`) zählt die ganze Kasse über der Rücklage nach Finanzwert, egal welche Stufe. Die Wahl brachte dort nur Gewicht und Vertrauen.
- Vor und im Startdraft: alle Stufen grau, fest „Normal“, keine Punkte, kein Vertrauen, kein Anzapfen. Gilt für Menschen, KI und jeden Serverweg (`lib/finance/draft-ruecklage.ts`).
- Ab dem nächsten Vorstandsgespräch normal wählbar. Schon unterschriebene Vereinbarungen bleiben (nach dem Draft hält „Eisern“ weiter mehr Geld zurück als „Normal“).
- Gilt auch für laufende Spiele, die noch vor dem Draft stehen (Stempel beim Laden). Rückweg `OLY_DRAFT_RUECKLAGE_FEST=alt`.
