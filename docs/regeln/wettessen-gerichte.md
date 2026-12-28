# Wettessen mit Gerichten (27.12.)

Stempel `seasonState.wettessenGerichte`, nur neue Spiele. Schalter `OLY_WETTESSEN_GERICHTE`: leer/`neu` an, `alt`/`aus` Rückweg
ab dem nächsten Spieltag, `alt-sofort`/`aus-sofort` Notbremse. Motor `arena-engine/40-22`, Bild `45-17` (in `45-16`),
Bilder `public/sprites/arena/wettessen/gerichte/` (Herkunft `quellen.json`, Bestellskript `scripts/pixellab-wettessen-gerichte.py`).

## Chris (27.12., wörtlich)

- „wettessen geht vom essen und den punkten zu schnell -> ich hätte gerne eigene assets für jedes food! also die sollen gebaut und
  wirklich runter genommen werden und alles muss eine bewusste wahl sein ob man es nimmt oder stehen lässt -> nicht wildes hoch
  gehen von irgendwelchen zahlen. Manchmal übernimmt man sich dann bekommt man es nicht schnell genug runter und es gibt keine
  punkte und kleine schwächere sachen geben weniger punkte“
- „sondern auch mal kleinere, sodass so 2, 3 nebeneinander liegen können [...] Man darf aber pro Platz immer nur 1 nehmen“
- „Nee, wir verändern das nicht. [...] Die Matrix ist fix.“
- „dass man Durchgänge hat, und da wäre jetzt auch [...] die Puste [...] eher so der geistige Widerstand.“

## Regel

- Drei Gänge zu je drei Runden, härter werdend, letzte Runde großes Finale.
- Je Runde stehen vor jedem Platz dieselben drei Gerichte. Jeder nimmt eines oder lässt alle stehen.
- Punkte gibt es nur für den leeren Teller. Wer es nicht schafft, bekommt nichts, wer sich übergibt, setzt eine Runde aus.
- Puste: jedes Gericht zehrt nach Größe und Art, erholt sich nur zum Teil. Leer heißt: es kommt hoch.
- Werte: Intelligenz wählt (Augenmaß, Einschätzen), Willenskraft bringt es runter und hält es unten, Determination den letzten Bissen.
- Matrix unverändert. Konstanten: `WE_GER` in `40-22`.

## Messung (Node-Motor, synthetische Kader, ein Saatstamm)

rho je Spiel 0,81 (Schranke 0,75), Pp-Abweichung 11 (Schranke 25). Ohne die Regel ist der Fingerabdruck unverändert.
`disziplin-abnahme.json` und die Rangtreue-Zahl im HUD sind nicht angepasst. Vor dem Scharfschalten mit zweitem Saatstamm nachmessen.

## Bild (Nachbesserung 27.12.)

Jeder Esser hat seinen eigenen Takt (`weGerTakt`, nur Anzeige-Zeiten, kein `rr()`), der Bissen wandert vom Teller zum Mund (`weGbHand`), die Nahaufnahme bleibt je Runde beim Hauptesser und seinem Nachbarn (`weGbGeschichte`), dort höchstens eine Blase und eine Zahl. Während der Duell-Tafel kein „On Fire“-Einblender (`cv.dataset.duellTafel`).

## Puste beim Prügeln

Chris 28.12.: „puste ist heir auch wichtig, wenn maan vom essen schon angeschlagen ist ist man beim prügeln natürlcih auch nicht mehr top fit!“ Haken `c.fit` = Puste zu Beginn der Runde: voll gegen leer sind 24 Punkte Vorteil bei Stoß, Rangelei und Duell, und ein Ausgelaugter startet den Duellbalken bei 65 
## Puste beim Prügeln

Chris 28.12.: „puste ist heir auch wichtig, wenn maan vom essen schon angeschlagen ist ist man beim prügeln natürlcih auch nicht mehr top fit!“

Haken `c.fit` im Dirty-Sport-Kern, gesetzt nur mit Gerichten: Puste zu Beginn der Runde. Voll gegen leer sind 24 Punkte Vorteil bei Stoß, Rangelei und Duell, und ein Ausgelaugter startet den Duellbalken bei 65 %. Er sucht nicht seltener Streit: ein Lust-Abzug verzerrte die Attribute (Pp 24,5 statt 13).

## Bild, zweite Sichtung (28.12.)

Ganze Tafel nur am Rundenanfang (Karte mit dem Angebot), sonst Nahaufnahme; bei Streit geht die Kamera zu den Beteiligten. Vordere Figuren, die Teller oder den Hauptesser verdecken, werden halb durchsichtig. „On Fire“ und das Banner „Führungswechsel“ je höchstens zweimal. Wer unter 45 Puste prügelt, steht grünlich und gebeugt da, mit Puste-Balken.

## Bessere Esser gewinnen öfter (28.12.)

Stempel `seasonState.wettessenKoennen`, Umschlag `formatByDisciplineId.wettessenKoennen="neu"`. Neue Spiele ab Saison 1, laufende Spiele von selbst ab dem
nächsten Saisonwechsel (ebenso `streitZeit`). Schalter `OLY_WETTESSEN_KOENNEN`: leer an, `alt`/`aus` Rückweg ab dem nächsten Spieltag, `alt-sofort`/`aus-sofort` Notbremse. Konstanten `WE_GER_KOENNEN` in `40-22`.

Was sich ändert (Matrix unverändert):

- Der zufällige Geschmack zählt bei der Wahl weniger (1,1 auf 0,4).
- Die Puste hängt stärker an NERVEN und zehrt härter, gutes Essen zählt beim Tempo mehr.
- NERVEN kommt aus Willenskraft, Gesundheit, Determination, Ausdauer und Torment; die Wahl (TECHNIK) aus Intelligenz 80 und Determination 20.
- Nach einem Streit hängt die fehlende Zeit am Teller an NERVEN (Faktor 0,3 bis 1,6).
- Nach einem Fehlschlag übergibt man sich seltener (`speiBasis` 0,5), es soll das Bild nicht beherrschen.
- Die starken Esser sind nicht mehr das bevorzugte Ziel beim Stören.

### Warum es früher 0,81 waren

Keine spätere Änderung: Alle Stände seit der ersten Fassung messen auf demselben Weg gleich. 0,81 bis 0,85 kommt von
synthetischen Kadern, die Abnahme misst an den echten Team-Paarungen (`kaderfamilie-live-save.json`), dort 0,70.

### Messung (Node-Motor, Gast sym, 24 Spiele je Paarung, 6 Saatströme, Dirty Sport und streitZeit an)

| | vorher | mit `wettessenKoennen` |
|---|---|---|
| rho je Spiel (Median, Mittel der Ströme) | 0,69 | 0,77 (kleinster Strom 0,756) |
| Pp-Abweichung (zwei Stämme) | 27,8 / 19,5 (24 Läufe) | 22,5 / 13,7 (48 Läufe) |
| Punkte je Spiel durch Streit verloren | 558 | 449 |
| Übergeben je Spiel | 2,1 | 3,8 |
| Teller nicht geschafft je Spiel | 6,6 | 8,8 |

Die schwächste Paarung der Familie bleibt unter 0,75 (etwa 0,68), die Schranke gilt für den Median.

