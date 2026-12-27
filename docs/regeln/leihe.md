# Leihe mit Kaufoption (KM6, 27.12.)

Stempel `leihe` (nur neue Spiele), Rückweg `OLY_LEIHE=alt`, Notbremse `alt-sofort`. Laufende Leihen enden auch dann wie vereinbart.
Vorgabe Chris (27.12.): Konzept Transfermarkt und Klubbeziehungen „bitte einbauen“; ein Spieler schafft höchstens 20 Einsätze je Saison.

## Wer, wann

- Von oben nach unten (Liga 1 an Liga 2), in derselben Liga nur unter Freunden, nie nach oben.
- Abschluss nur vor der Saison und in der Winterpause. Dauer bis zum Winter oder bis Saisonende.
- Verliehen wird, wer unter 30 % der möglichen Einsätze liegt (ohne Geschichte: nicht unter den besten 8 nach Marktwert), dessen Vertrag über die
  Saison hinaus läuft, nicht frisch verlängert ist und ohne den der Verleiher noch 12 eigene Spieler hat.
- Höchstens zwei Geliehene, auf den Zusatzplätzen. Sie zählen nicht für die 16 und nicht für 1st Apron und 2nd Apron.
- Der Spieler geht nur, wo er unter die besten 10 käme. Nicht zweimal hintereinander zum selben Klub.

## Geld (Startwerte, ungemessen)

- Gebühr 8 % des Marktwerts je Saison, halbe Saison die Hälfte, mindestens 0,5 C, sofort.
- Der Ausleiher trägt 50 bis 100 % des Gehalts für die Leihzeit. Die Saisonabrechnung bucht das volle Gehalt bei dem, der den Spieler dann führt
  (bis Saisonende der Ausleiher, bis zum Winter wieder der Verleiher); den Anteil der anderen Seite zahlt man sich deshalb gleich beim Abschluss.
- Einsatz-Versprechen: ab 60 % Einsätzen halbe Gebühr zurück, unter 30 % die Gebühr noch einmal.
- Kaufoption (nur bis Saisonende): Preis steht vorher fest, mindestens Marktwert. Ziehen nach dem letzten Spieltag, vollzogen beim Saisonwechsel; der
  Spieler muss mindestens die halbe Zeit gespielt haben. Der Vertrag geht mit.
- Rückruf nur in der Winterpause und nur, wenn vereinbart.

## Geliehen heißt geliehen

Kein Verkauf, Tausch, Abwerben, Verlängern oder Auflösen (`frischVerlaengertGrund` meldet `frisch_verlaengert:leihe`). Punkte und Medaillen zählen
normal, die Entwicklung nimmt er mit.

## KI

Eigene einfache Regel (`lib/leihe/leihe-ki.ts`): Klubs geben junge Spieler (bis 23) außerhalb ihrer besten 8 her, höchstens 6 Leihen je Fenster, je
Klub eine je Richtung. Läuft zum Ende der Preseason Woche 3 und nach Winterpause Woche 1. **Anschlussstelle für den Saisonplan:** `kiLeihPlan`.

## Code

`lib/leihe/leihe{,-ki,-ansicht}.ts`, `app/api/klub/leihe/`, `app/foundation/leihe/LeihFenster.tsx` (Knopf „Leihe“ in der Klub-Akte). Daten:
`RosterEntry.leihe`, `seasonState.leihBuch`.

## Offen

Anruf-Karte „ein Klub will leihen“, Postfach-Hinweis zur Kaufoption, Leihe als Zeile im Klubgespräch, Gehaltsbudget anteilig (heute trägt der
Ausleiher das volle Gehalt im Budget, der Anteil des Verleihers kommt als Geld), Zahlen messen.
