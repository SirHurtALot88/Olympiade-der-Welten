# Draft-Geld unserer Ligen und Auslandskader je Gebiet (21.12., Stempel `draftGeld`, `auslandKader`)

**Anlass (Chris 21.12.: „Klingt gut, setz das um und balancier es sauber“):** Nach dem Startdraft mit 40 Teams (Messung vor der Änderung) stand unsere Liga weit hinter dem Ausland: von den 30 stärksten Spielern der Welt einer bei uns (7 % der Spieler ab MW 40), Stärke Ausland zu uns 2,1 / 1,65 / 1,3 / 1,1 (Ziel 1,6 / 1,3 / 0,85 / 0,65 ±0,1), unsere Liga 2 11,9 Spieler (15 von 20 Klubs unter 12) und die reichen Auslandsligen im Schnitt 14 statt Soll 16,5 / 14,5. Drei Schrauben, alle nur für **neue Spiele** mit Rückweg.

## 1. Draft-Geld (Stempel `draftGeld`, `lib/resolve/draft-geld.ts`)

- Im **laufenden Startdraft** (`ligaDraft.status` nicht „fertig“) rechnet der Vorstand unsere Klubs mit mehr festen Einnahmen: **Liga 1 × 1,6, Liga 2 × 2,1** (`DRAFT_GELD`). Basis, harte Sperre (110 %) und Auffüll-Deckel des Gehaltsrahmens (`gehaltBasisNeuFuer` in `lib/finance/gehalt-nach-einnahmen.ts`, `draftGeldFaktorFuer`) wachsen mit. Nach dem Draft gilt wieder die normale Rechnung: wer über seiner Basis liegt, kauft nicht zu, bis Verträge auslaufen (kein Verkaufszwang, keine Strafe). Kasse und Startkasse bleiben unberührt (Test `tests/liga-format-40.test.ts` prüft sie gegen Chris' xlsx).
- Rückweg `OLY_DRAFT_GELD=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Nur neue Spiele (`ursprung`), Abfrage nur `draftGeldAktivFuer(gameState)`.
- **Warum diese Zahlen (Eichung an 8 Startdrafts mit 40 Teams, `scripts/schatten/messe-geld-gebiet.ts --draft --draft-geld=a,b`):**

| Faktor L1 / L2 | Liga 2 Kader | Liga 2 unter 12 | Stars je Klub L1 / L2 | Anteil MW ab 40 bei uns | Gehalt zu festen Einnahmen L1 / L2 |
|---|---|---|---|---|---|
| 1,0 / 1,0 (vorher) | 11,9 | 15 von 20 | 1,6 / 0,5 | 7 % | 92 / 90 % |
| 1,3 / 1,6 | 12,6 | 8 von 20 | 2,25 / 0,1 | 8 % | 121 / 89 % |
| 1,6 / 2,2 | 14,3 | 1 | 3,1 / 0,85 | 14 % | 122 / 121 % |
| 2,0 / 2,1 | 14,3 | 0 | 3,1 / 0,3 | 12 % | 138 / 110 % |
| 4,0 / 4,0 | 14,6 | 0 | 2,95 / 0,9 | 13,5 % | 138 / 160 % |

  Ab etwa 1,6 für Liga 1 bringt mehr Geld **keine weiteren Stars mehr** (Stars je Klub bleiben um 3), nur höhere Gehaltsquoten: dann bindet nicht das Gehalt, sondern die Pick-Logik der KI-Teams (Fokus des Teams, Passung zu den Bereichen; sie kaufen nicht die zehn teuersten, sondern was zu ihren Disziplinen passt). Darum 1,6 für Liga 1; Liga 2 braucht 2,1 für den Kader 14, mehr nur Gehaltsquote. Die 20 % Stars bei uns sind damit **nicht erreicht** (12 bis 14 %); das ist eine Frage der Pick-Logik, nicht des Geldes (Folge-Auftrag, nicht in dieser Regel).

## 2. Auslandskader je Gebiet und Liga (Stempel `auslandKader`, `lib/resolve/ausland-kader.ts`)

- Zielkader inklusive Entwicklungsplätze (`KADER_ZIEL_GEBIET`, gleich dem Soll des Lohn-Reglers `LOHN_GEBIET.soll`, Test): **Aurelien und Solmara 16,5 / 14,5, Brumeval 12,5 / 12,5, Vesperia 12,5 / 13** [Liga 1 / Liga 2]. Eine Kommazahl heißt: ein fester Hash je Klub (`kaderZielKlub`, kein Zufall) gibt einem Teil der Klubs einen Platz mehr. **Höchstkader 18** (`KADER_MAX_GEBIET`, 16 + 2 Entwicklungsplätze wie bei uns). Der Kern (`schatten-kern.ts`) liest es über `mitLohnKurve` (7. Parameter, `mitLohnKlassen`) für Erstverteilung, Nachfüllen, Angebote und Handel; der Bilanz-Wächter nimmt dann 18 (`kaderMax`).
- Rückweg `OLY_AUSLAND_KADER=alt` (dann wieder 14/14/13/12 und Höchstkader 16), Notbremse `alt-sofort`, nur neue Spiele. Damit drückt der Lohn-Regler die Höhe der reichen Gebiete nicht mehr jede Saison, weil das Soll erreichbar ist. Die Start-Höhen (`LOHN_GEBIET.start`) blieben: die Kader sind beim Start voll (0 Klubs unter 12, Aurelien 16,4 / 14,6, Solmara 16,5 / 14,5, Brumeval 12,5 / 12,4, Vesperia 12,5 / 13,0).
- Bei der Anlage fand die Messung einen Fehler: Auslands-Stamm und Auslands-Team nennen die Liga unterschiedlich (`ligaStufe` gegen `liga`); `kaderZielVon` nimmt `ligaStufe` zuerst (Liga 2 bekam sonst den Soll von Liga 1, 16,6 statt 14,5).

## 3. Reihenfolge der zweiten Ligen (`REICHTUM.liga2` 0,4 → 0,55)

Mit mehr Geld bei uns blieben Brumeval (0,98) und Vesperia (0,84) zu stark, weil ihre Liga 1 in der Reichtums-Reihenfolge vor den 2. Ligen von Aurelien und Solmara lag. Mit 0,55 stehen die 2. Ligen der zwei reichen Gebiete vor Vesperia Liga 1 und bei Brumeval gleichauf; die Stars der armen Gebiete werden weniger, die zweiten Ligen der reichen Gebiete stärker (Aurelien Liga 2 0,94 zu unserer oberen Hälfte, Solmara 0,72; Aurelien Liga 2 hat dadurch 2,4 Stars je Klub). Wirkt nur über den Stempel `auslandReichtum` (neue Spiele, Rückweg `OLY_AUSLAND_REICHTUM=alt`). 0,7 wäre zu viel (Brumeval 0,75, keine Stars mehr). Test `tests/ausland-reichtum.test.ts` angepasst.

## Ergebnis an zwei frischen Startdrafts (40 Teams, endgültige Zahlen)

| | Ziel | Draft 1 | Draft 2 | vorher (Basis) |
|---|---|---|---|---|
| Stärke Aurelien / Solmara / Brumeval / Vesperia (Top-6-MW Liga 1 zu unserer oberen Hälfte) | 1,6 / 1,3 / 0,85 / 0,65 ±0,1 | 1,70 / 1,26 / 0,91 / 0,64 | 1,69 / 1,26 / 0,91 / 0,64 | 2,11 / 1,65 / 1,31 / 1,13 |
| Unsere Liga 1 / Liga 2, Kader Ø | Liga 2 etwa 14 | 13,8 / 14,3 | 13,7 / 14,6 | 14,2 / 11,9 |
| Unsere Klubs unter 12 Spielern | | 3 und 0 | 4 und 0 | 4 und 15 |
| Ausland Kader Liga 1 / Liga 2 (AUR, SOL, BRU, VES) | 16,5 / 14,5, 16,5 / 14,5, 12,5 / 12,5, 12,5 / 13 | 16,4/14,6, 16,5/14,5, 12,5/12,4, 12,5/13,0 | gleich | 14/14, 14/14, 13/13, 12/12 |
| Stars (MW ab 40) je Klub bei uns Liga 1 / Liga 2 | | 3,1 / 0,55 | 2,85 / 0,6 | 1,6 / 0,5 |
| Anteil der Spieler ab MW 40 bei uns | 20 % | 12,8 % | 12,1 % | 7 % |
| Gehalt zu festen Einnahmen nach dem Draft Liga 1 / Liga 2 | | 123 / 116 % | 117 / 115 % | 92 / 90 % |
| Freier Pool | | 174 | 171 | 342 |

Die Stars der armen Gebiete sind weg (Vesperia Liga 1 0 Stars ab MW 40, Brumeval 1,8 je Klub), die Top 30 liegen zu 27 bis 28 in Aurelien Liga 1; die Spitze bleibt damit im reichen Gebiet, wie gewollt. Kasse nach dem Draft unverändert (Ausland Ø 106/73/35/28). Messung Draft-Qualität nach Fokus: nicht gerechnet (die Zahl „Stars je Klub“ misst Breite, nicht Passung); die Teams wählen nach ihren Bereichen, mehr Geld hat ihre Auswahl nicht verändert (Stars je Klub bleiben um 3).

## Prüfen

`tests/draft-geld-stempel.test.ts`, `tests/ausland-kader-stempel.test.ts`, `tests/draft-geld-ausland-kader.test.ts` (Faktor je Liga im Draft, nach dem Draft 1, Zielkader je Gebiet und Liga, Höchstkader 18, ohne Stempel wie vorher); Messung `OLY_LIGA_FORMAT=40 OLY_GELD_DB=/tmp/x.sqlite node_modules/.bin/tsx scripts/schatten/messe-geld-gebiet.ts --draft [--draft-geld=1.6,2.1]` (rund 5 Minuten, Wegwerf-Datenbank), danach in Sekunden `--welt=neu [--kader=alt] [--reichtum=liga2:0.55] [--soll=AUR:16.5/14.5] [--start=...]` auf demselben Draft, und `scripts/schatten/messe-draft-unsere-liga.ts` für unsere Ligen (Kader, Stars, Gehalt zu festen Einnahmen, Kasse). Zwei Drafts gleichzeitig laufen auf 4 Kernen. Keine Saisonläufe; die Schlussmessung (Saison 1 bis 5) nur nach Chris' Ja.

Tutorial-Satz: kein Tutorial-Satz betroffen. Wertung unberührt (Fingerabdruck unverändert, kein Lauf nötig).

## 4. Restgeld beim Auto-Draft (Stempel `draftRestgeld`, `lib/resolve/draft-restgeld.ts`, 30.12.)

**Anlass:** Haiku-Prüflauf 30.12.: nach dem Auto-Draft waren 0,0 C Transferbudget frei, kein Kauf bei anderen Klubs möglich. **Chris 30.12.** auf die Frage „Soll der Auto-Draft etwa 10 % Budget übrig lassen?“: „ja ist ok“.

- Lässt ein **Mensch** seinen GM draften, plant dieser mit **90 %** des Transferbudgets (`autoDraftPlanFuer` in `lib/draft/liga-draft-ki.ts`): Budget aus dem Budget-Gespräch, sonst die Freigabe zu Draft-Beginn, höchstens die Startkasse.
- **Der Mindestkader geht vor:** unter 12 Spielern gilt die Kasse, der Kader wird voll und der Rest kleiner.
- KI-Klubs und von Hand gewählte Picks sind nicht berührt; der Kaufweg selbst sperrt nichts Neues.
- Die Geld-Anzeige im Draft ändert sich nicht durch das Einschalten des Auto-Drafts (vorher rechnete sie dann mit der kleinen GM-Rücklage, „Transfer frei“ sprang nach oben).
- Anzeige im Draft: unter dem Auto-Pick-Schalter und im Dialog „Draft überspringen“.
- Nur neue Spiele (`ursprung`). Rückweg `OLY_DRAFT_RESTGELD=alt`, Notbremse `alt-sofort`, Abfrage nur `draftRestgeldAktivFuer(gameState)`.
- **10 % sind die Untergrenze, nicht das Ziel nach oben** (Koordinator 30.12.: rund 8 bis 13 % sollen übrig bleiben). Der Planer hatte die Vorstands-Rücklage ein zweites Mal abgezogen (13 bis 30 % Rest); jetzt bekommt er den Abzug im Deckel zurück und hält keine zweite Notrücklage. Was beim letzten Platz bis zum Zielkader noch über den 10 % liegt, geht in einen teureren Spieler (`teurererSchlusspick`, gerechnet mit dem echten Kaufpreis, nie über die Kaufsperre).
- Messung (`scripts/miss-draft-restgeld.ts`, sechs Teams vom GM gedraftet, je zwei Läufe; der Draft streut je Lauf): vorher 0 C frei. Jetzt bleiben bei fünf Teams 10 bis 13 % frei, Kader 13 bis 16 wie ohne Regel. **C-C 18 %:** hier gibt die Kaufsperre des Vorstands nur rund 236 von 287 C frei (am Ende noch 1,3 C je Kauf), mehr kann niemand ausgeben. Kader-Marktwert gegenüber „ohne Regel“ etwa 2 bis 16 % niedriger. Ein bloßer Ausgabendeckel bei unverändertem Plan wurde verworfen (Kader 12 statt 16), Aufstocken über mehrere Schlusspicks auch (Kader bis zu 2 Plätze kleiner).

## 5. Eine Kasse im Startdraft: Umschichten gesperrt, Rücklage sichtbar (01.01.2027)

**Chris, 01.01. (wörtlich):** „glaube das umschichten hat nicht geklappt, bin aber nicht sicher ob cash da oben wirklich cash ist oder mein budget, weil ich im kopf habe der vorstand wollte 40 cash als puffer“, danach „ja bitte anpassen“ und „vllt sollte man nach dem draft im ränge screen landen dass man da mal einen blick drauf wirft wie gut oder schlecht man denn im vergleich letztendlich gepickt hat“.

- Mit `kiGeldNutzen` ist der Transfertopf im Startdraft die Kasse minus Rücklage. Umschichten gab dort nie Transfer frei und kostete nur Gehaltsbudget: jetzt **gesperrt** (`umschichten.sperrGrund`), ein gespeicherter Wert wirkt nicht und fällt mit dem Draft-Ende weg (`verwerfeDraftUmschichtung`).
- Die **Rücklage** steht unter „Kasse“, beim Pick kommt eine Warnung, wenn er sie angreift. Kaufen bleibt erlaubt (bis zum Pflichtkader sperrt der Vorstand nie).
- Nach dem Draft führt „Weiter“ einmal auf **Ränge**. Dort zählen Punkte-Ränge erst ab dem ersten gewerteten Duell (vorher „–“).
