# Start-Ziele: Vorstand und Scouting vor dem Draft, Sponsor danach (22.12./24.12., Stempel `startZiele`, `sponsorNachDraft`)

Chris (22.12.): „Sollte man nicht erst mit dem Vorstand sprechen, damit man erstens seine Ziele kennt, dann zweitens mit den Sponsoren [...], bevor man dann in den Draft reingeht und Spieler kauft, weil man muss ja wissen, wenn man [...] das Ziel hat, wäre in Power der Drittbeste, dann kaufe ich entsprechend ja da vielleicht stärkere Spieler.“

Nur neue Spiele. Rückweg `OLY_START_ZIELE=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Gilt nur in Saison 1 (ab Saison 2 gibt es keinen Startdraft).

## Reihenfolge seit 24.12. (Stempel `sponsorNachDraft`, nur neue Spiele)
Chris (24.12.): „die sponsoren etc entstehen doch schon vorher oder nicht? da ggf. sonst die reihenfogle anpassen wenn ötig“.

**Geld in der Liga → Vorstand → Scouting → Draft → Sponsor → letzte Transfers → Spieltag 1.**

- Vor dem Draft-Ende gibt es weder Sponsorangebote noch Unterschriften, auch nicht bei der KI (`sponsorWartetAufDraft`). Die Sponsorenseite sagt „Angebote kommen nach dem Draft“, Postfach und Weiter-Knopf melden nichts, der Draft wartet nur noch auf den Vorstand.
- Mit dem Draft-Ende (auch Abbruch) entstehen die Angebote aus den echten Kadern; KI-Teams und delegierte Teams unterschreiben sofort (`lib/sponsors/sponsor-nach-draft-wahl.ts`). Zu zweit wählt jeder für sich, keiner wartet auf den anderen.
- Das Farbziel kommt dann aus dem Kader (nicht aus dem festen Startwert). Vorstandsziele bleiben vor dem Draft fest.
- Bis zur Unterschrift rechnet der Vorstand mit dem erwarteten Sponsorbetrag (Vorab-Schätzung, `topfPlanungSponsor`). Niemand hängt fest: wer bis Spieltag 1 nicht wählt, bekommt am Stichtag den Vertrag von selbst (`sichereSponsorTopf`).
- „Weiter“ nach dem Draft führt auf die Sponsorenseite.
- Gilt nur für neue Spiele mit Startdraft (Draft Pick für Pick) und nur in Saison 1; laufende Spiele behalten die Reihenfolge unten. Rückweg `OLY_SPONSOR_NACH_DRAFT=alt` (neue Spiele), Notbremse `alt-sofort`.

## Reihenfolge ohne `sponsorNachDraft` (laufende Spiele)
0. „Geld in der Liga“ (24.12., nur Anzeige, unten).
1. Vorstand: Rangziel und Bereichsziel ansehen, Budget-Gespräch unterschreiben.
2. Sponsor wählen. Danach geht einmal die Saison-Vorschau („Saison 1“) auf, nicht schon beim Start (Chris, 24.12.: „würde den erst nach den infos zeigen also nach verhadnlung mit vorstand und sponsoren vor transfermarkt“). „Erledigt“ führt ins Scouting, „Später“ lässt einen auf der Seite; im Ablauf („▾“ am Weiter-Knopf) bleibt sie erreichbar. Nur das Aufgehen von selbst wartet (`saisonVorschauWartet`).
3. Scouting (überspringbar).
4. Draft. Vorstandsziel und Sponsorziel stehen als Kacheln neben dem Brett (Details beim Darüberfahren).
5. Danach der geführte Weg wie bisher (Kapitän, Training, Einsatzliste). Kaderabhängige Zahlen der Sponsorziele stehen am ersten Spieltag fest.

Der Draft wartet auf Vorstand und Sponsor jedes Menschen, der beides selbst führt (delegiert: die KI erledigt es). Nach der Unterschrift führt auch der große Knopf oben (Leertaste) erst ins Scouting, von dort zum Draft.

Mehrere eigene Teams (23.12.): Hinweis und „Weiter“ nennen die eigenen Teams, bei denen noch Budget oder Sponsor fehlt, und wechseln zum nächsten; fehlt es nur bei einem Mitspieler, steht dort, auf wen gewartet wird (`app/foundation/draft-modern/start-offen.ts`).

Online gilt dasselbe; Test mit zwei Menschen: `tests/start-ziele-zwei-menschen.test.ts`. Die festgeschriebenen Ziele (`seasonState.startZielStand`) kommen beim Speichern immer vom Server.

## Geld in der Liga (Chris, 24.12., nur Anzeige)
Chris: „vllt das mit die Gelder in der Liga verteilung als 1. screen einblenden damit man es direkt sieht wo man ungefähr steht“ und „es müsste beim picken anhand der bisherigen picks und restcash der teams nen groben forecast geben wo 1. und 2. apron liegen könnten in der liga [...] ich will ja nicht direkt -30 mio GuV haben“.

- Erster Schritt vor dem Vorstand (einmal je Spielstand und Team, im Browser gemerkt); dieselbe Ansicht als Fenster bei Sponsor, Vorstand, Scouting und im Draft.
- Inhalt: TV-Geld je Platz (beide Ligen), alle Klubs mit festen Einnahmen und Startkasse (fremde Einnahmen und Gehälter nur als 10er-Stufe), dein tragbares Gehalt, beide Apron-Linien, geschätztes Saison-Ergebnis.
- **tragbar** = feste Einnahmen + vorsichtiger Teil von Tickets und Marketing. **empfohlen** = kleinster Wert aus tragbar, geschätzter 1. Apron-Linie und Vorstands-Topf; dieselbe Zahl in Vorstandsgespräch, Ansicht und Draft. Der Topf mit `draftGeld`-Faktor steht nur klein als „höchstens möglich“.
- **Apron-Prognose** (`lib/market/apron-prognose.ts`): je Klub heutiges Gehalt + offene Plätze bis 16 x max(1,2 ; 0,024 x (Restkasse − 35 je offenem Platz)^1,7); Median der Liga x Linienfaktor; Spanne ±(3 % + 7 % x offener Anteil). Restkasse = Startkasse − Ablösen (öffentlich). Geeicht an zwei durchgerechneten Drafts (Fehler im Mittel 3 %, höchstens 8 %). Die Apron-Warnung im Draft nutzt dieselben Linien. Abrechnung, Sperren und KI bleiben unverändert.
- **Saison-Ergebnis geschätzt** = tragbar − Gehalt − Apron-Abgabe (gedeckelt am mittleren Platz) − Gebäude-Unterhalt − Zinsen; ohne Sponsor-Ziel, Farbpartner, Medaillen, Ablösen.
- Code: `lib/finance/liga-geld.ts`, `app/foundation/liga-geld/`, `app/foundation/draft-modern/DraftGeldZeile.tsx`.

## Festlegungen (PM, 22.12.)
- Rangziel und Farbziel stehen mit der Wahl fest und ändern sich durch den Draft nicht. Wer gut draftet, schafft sein Ziel leichter.
- Genau ein Bereichsziel je Klub, nach dem Vereinsprofil; je Liga verteilt auf alle vier Bereiche; Ziel-Platz zwischen 3 und 60 % der Liga.
- Das Bereichsziel zählt wie das Rangziel fürs Vertrauen (hier gilt die alte Regel „nur ein verbindliches Rang-Ziel“ nicht).
- Angebote zeigen, was sie verlangen und was sie zahlen.
- Die KI-Klubs bevorzugen beim Draften unter nahezu gleich guten Kandidaten den, der zum Bereichsziel passt.
- Dieselbe Zahl beim Rangziel auf jeder Seite.

## Code
`lib/resolve/sponsor-nach-draft.ts` (Stempel und `sponsorWartetAufDraft`), `lib/sponsors/sponsor-nach-draft-wahl.ts` (Schritt am Draft-Ende), Test `tests/start-ziele-zwei-menschen.test.ts`.
`lib/board/start-ziele-stand.ts` (Ziele, `startZielFuer`), `lib/resolve/start-ziele.ts` (Stempel). Gespeichert in `seasonState.startZielStand`.

## Rücklage im Startdraft fest auf „Normal“ (24.12., Stempel `draftRuecklageFest`)

Chris (24.12.): „dann müsste die wahl dort ja auch ausgegraut sein und nicht dass ich was anklicke und noch bonus vertrauen erzeuge also verhandelt man nur rahmen und invest“.

- Warum: im Startdraft (`kiGeldNutzen`) zählt die ganze Kasse über der Rücklage nach Finanzwert, egal welche Stufe. Die Wahl brachte dort nur Gewicht und Vertrauen.
- Vor und im Startdraft: alle Stufen grau, fest „Normal“, keine Punkte, kein Vertrauen, kein Anzapfen. Gilt für Menschen, KI und jeden Serverweg (`lib/finance/draft-ruecklage.ts`).
- Ab dem nächsten Vorstandsgespräch normal wählbar. Schon unterschriebene Vereinbarungen bleiben (nach dem Draft hält „Eisern“ weiter mehr Geld zurück als „Normal“).
- Gilt auch für laufende Spiele, die noch vor dem Draft stehen (Stempel beim Laden). Rückweg `OLY_DRAFT_RUECKLAGE_FEST=alt`.

## Saisonstart-Wahlen (25.12.)

**Chris, 25.12.:** „dauerkarten muss im flow gewählt werden“, „markenbotschafter auch“, „kapitän benenne muss auch in den flow, überleg ob noch was rein muss wo man jemanden nominiert oder wählt was noch nciht hart im flow ist und füge das ein“.

- Zwei Sammelschritte, jede Saison vor Spieltag 1 (`lib/foundation/saisonstart-wahlen.ts`, Fenster `app/foundation/saisonstart/SaisonstartSammel.tsx`):
  **Verein** (nach dem Sponsor): Dauerkarten, Werbegeld-Aufteilung. **Mannschaft** (nach den Transfers): Kapitän und Vize, Markenbotschafter, Trainingshärte, Prämien.
- Je Zeile Stand, Vorschlag aus der vorhandenen Rechnung und ein Satz Grund; „Alle Vorschläge übernehmen“. Solange etwas offen ist, führt „Weiter“ dorthin, und allein am Rechner wartet die Arena.
- KI, delegierte Bereiche und der gemeinsame Raum werden nicht aufgehalten; ohne Wahl gilt, was vorher galt. Eine schon getroffene Wahl zählt.
- Verlässt der Kapitän oder der Botschafter den Klub, kommt eine Aufgabe in die Inbox. Die Neuwahl ist dann auch mitten in der Saison frei und kostet keine Moral.
- Bewusst nicht drin: Ticketpreise (gibt es nicht), Entwicklungsplätze (ergeben sich aus dem Kader), Scouting-Aufträge (Chefscout läuft von selbst), Gebäude, Kredit und Formkarten (freiwillig bzw. je Spieltag).

## Training im Saisonstart (01.01.)
Chris (01.01.): „vor dem ersten spieltag war gar nicht training im flow jetzt hab dort nichts eingestellt! das muss mit in den flow zu beginn der season“

- Preseason-Woche 3 hat „Training“ als eigene offene Aufgabe; „Weiter“ führt auf die Trainingsseite.
- Dort steht vor Spieltag 1 die Leiste „Training steht, weiter“ (`TrainingSaisonstartLeiste`): sie bestätigt den Stand und führt zurück.
- „Alle Vorschläge übernehmen“ und „Fertig“ nehmen das Training **nicht** mit. Nur „Mach du“ bzw. „Die KI soll das machen“ tut es, mit Hinweis darunter.
- Delegiertes Training und KI-Teams: wie bisher, keine Aufgabe.

