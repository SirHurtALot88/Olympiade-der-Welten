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
