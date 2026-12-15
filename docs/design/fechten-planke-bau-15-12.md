# Fechten: Planke mit Wortgefecht, Bau Scheibe 1 (15.12.)

Konzept: `docs/design/fechten-varianten-15-12.md` (Reiter A Planke, Reiter D Arena-Wortgefecht, PR #2309), Mockup `public/mockups/fechten-varianten-15-12.html`.
Chris 15.12.: Das Wort ist ein Bonus, gekämpft wird weiter mit den Fechten-Attributen; Torment kann auch für Beleidigungen genutzt werden (bessere Sprüche). „Spielkonzept geht vor Messung.“

## Was Scheibe 1 ist (und nicht ist)

Nur die Rechnung. Kein Bild (Planke, Sprechblasen, Gunst-Anzeige: Scheibe 3), kein Spruch-Fundus (Scheibe 2, steht jetzt in `docs/design/fechten-fundus-15-12.md`), kein Schiri-Zettel, kein Gelb (Scheibe 4).
Keine Messläufe (nur nach Chris' Ja). Eignungsmatrix unberührt.

## Regel in einfachen Worten

- **Planke:** fünf Areale, die Front startet in der Mitte. Je Gang-Paar (Heim-Gang r und Gast-Gang r): trifft nur einer, schiebt sich die Front einen Schritt zum Ende des Getroffenen. Treffen beide (Doppeltreffer) oder keiner, bleibt sie stehen (der Getroffene steht vor dem Sieger wieder auf).
- **Durchgang:** drei Schritte (`PLANKE.ende`) gewinnen einen Durchgang, die Front springt in die Mitte zurück.
- **Brett:** gewinnt, wer mehr Durchgänge hat; gleich: wer die Front weiter vorn stehen hat; sonst Remis. Die Mensur entfällt (die Front ersetzt sie).
- **Wortgefecht vor jedem Gang-Paar:** Heim spricht in geraden, Gast in ungeraden Gängen. Konter sitzt mit `0,5 + (Awareness des Konterers − Torment des Sprechers)/250 + 0,02 × Gunst für den Konterer`, begrenzt auf 0,2 bis 0,8. Sitzt der Konter, gewinnt der Konterer das Wort, sonst der Sprecher. Gunst (−5 bis +5, aus Heim-Sicht): Sieger +1, Sprecher ohne Antwort +2.
- **Bonus:** Der Wort-Sieger hat im Gang etwa +10 Punkte Trefferchance, der Verlierer −10. Umgesetzt als Erwartungswert: ein verfehlter Gang des Siegers wird mit 0,10/(1−c) zum Treffer, ein Treffer des Verlierers mit 0,10/c zum Fehlschlag (c = Trefferanteil des Fechters im Gefecht, 0,15 bis 0,85). Die Attribute bleiben die Hauptsache.
- **Slots 2 bis 6:** je Brett eine Planke, getestet für 1 bis 6 Fechter je Seite.

## Wo es im Code liegt

| Was | Wo |
|---|---|
| Stempel `seasonState.fechtenPlanke`, Schalter `OLY_FECHTEN_PLANKE`, Umschlag `formatByDisciplineId.fechtenPlanke = "planke"` | `lib/resolve/fechten-planke.ts`, `lib/resolve/climbing-format.ts`, Eingabe-Hash `lib/battle/arena-eingabe-hash.ts` (nur Fechten unter „neu“) |
| Rechnung | `arena-engine/44-11-fechten-planke.js` (Aufruf aus `fechtenGefechtAuswerten` in 44-06; laufender Stand in 40-19; Brett-Meldung in 44-01) |
| Messhebel und Sonde | `window.__arena.fechtenPlanke("planke"\|"alt"\|null)`, `fechtenPlankeSonde(saat, jeSeite)` |
| Tests | `tests/fechten-planke-stempel.test.ts`, `tests/fechten-planke-motor.test.ts` |

Neue Felder liegen in WeakMaps (`PLANKE_STAND`, `PLANKE_RUNDE`), nichts am Teilnehmer oder am Gang-Eintrag. Je Gang-Paar drei `rr()` (Wort, Heim-Umschlag, Gast-Umschlag), immer gezogen.
`ereignis` eines Gangs kann durch das Wort kippen (Treffer ↔ „kommt zu spät“); `punkte`, `u.summe` und damit der Spielerwert (rho) bleiben unberührt. Das Bild liest beim Enthüllen dieselben Einträge, also gilt gezeigt = gebucht.

## Rückweg und Freischaltung

Im Code leer = neue Regel; die compose-Datei setzt auf dem Server den Standard `alt` (Chris 15.12.: erst messen, wenn die Features stehen). Freischalten: `OLY_FECHTEN_PLANKE=neu` in `deploy/hetzner/.env`; neue Spiele ab Saison 1, laufende ab dem nächsten Saisonwechsel. Rückweg `alt`, Notbremse `aus-sofort` (gilt sofort auch für gestempelte Spiele).
Fingerabdruck der Wertung: gleich Soll (`GESAMT c955c324e0e6`), weil ohne Umschlag-Feld nichts davon läuft. Die Planke selbst hat keine Schutzsumme, solange sie nicht eingeschaltet ist; vor der Freischaltung messen: rho Fechten (laut Iso-Konzept 0,82, Puffer klein), Pp-Abweichung, Häufigkeit Remis und Durchgänge, Wirkung des Wort-Bonus nach Torment/Awareness.

## Offen für die nächsten Scheiben

2: erledigt, Spruch-Fundus mit 30 Sprüchen (`docs/design/fechten-fundus-15-12.md`). 3: Sprechblasen, Gunst-Anzeige, Planke im Bild (der laufende Stand und die Wort-Einträge je Gang liegen bereit). 4: Schiri-Zettel und Gelb (Zettel im Wort, Maulkorb). Die Anzeige „Treffer a:b“ in den Perioden-Meldungen zählt weiter Treffer; Durchgänge stehen in der Brett-Meldung.
