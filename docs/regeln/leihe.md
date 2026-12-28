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

- Listenpreis der Gebühr: 8 % des Marktwerts je Saison, halbe Saison die Hälfte, mindestens 0,5 C, sofort. Verhandelbar.
- Der Ausleiher trägt 50 bis 100 % des Gehalts für die Leihzeit. Jede Gehaltssumme (Buchung, Budget, 1st Apron, 2nd Apron) rechnet ihm nur
  seinen Anteil an und dem Verleiher den Rest (`lib/leihe/leihe-gehalt.ts`). Nur ohne Gehalt je Spieltag fließt bei Halbjahres-Leihen ein Ausgleich.
- Einsatz-Versprechen: ab 60 % Einsätzen halbe Gebühr zurück, unter 30 % die Gebühr noch einmal.
- Kaufoption (nur bis Saisonende): Preis steht vorher fest, mindestens Marktwert. Ziehen nach dem letzten Spieltag, vollzogen beim Saisonwechsel; der
  Spieler muss mindestens die halbe Zeit gespielt haben. Der Vertrag geht mit.
- Rückruf nur in der Winterpause und nur, wenn vereinbart.

- **Menschen:** Gebühr und gezogene Kaufoption brauchen freies Geld (ohne Reserviertes) und die Vorstandsfreigabe; eine gezogene Kaufoption ist bis zum Vollzug reserviert.
  Zwischen zwei Menschen: Gebühr höchstens das Doppelte des Listenpreises, Kaufoption höchstens das Vierfache des Marktwerts.
- Gebühr, Ausgleich, Versprechen und Kaufoption stehen im Kontoauszug (`seasonState.klubZahlungen`); im Vorstands-Topf zählen alle außer dem Gehaltsausgleich.

## Verhandeln

Der KI-Manager antwortet auf Gebühr, Gehaltsanteil, Einsatz-Versprechen und Kaufoption mit ja, Gegenvorschlag oder Nein mit Grund
(`kiLeihUrteil`). Als Verleiher: Gebühr ab 90 % vom Listenpreis (Freunde 70 %), ein Versprechen senkt sie um weitere 20 %; Gehalt ab 60 %
(Freunde 50 %, mit Versprechen 10 Punkte weniger); Kaufoption ab Marktwert mal 1,15. Als Ausleiher: Gebühr bis 105 % (Freunde 120 %), Gehalt bis
80 %, Kaufoption bis Marktwert mal 1,6. Alle Zahlen ungemessen.

## Geliehen heißt geliehen

Kein Verkauf, Tausch, Abwerben, Verlängern oder Auflösen (`frischVerlaengertGrund` meldet `frisch_verlaengert:leihe`). Punkte und Medaillen zählen
normal, die Entwicklung nimmt er mit.

## KI

Eigene einfache Regel (`lib/leihe/leihe-ki.ts`): Klubs geben junge Spieler (bis 23) außerhalb ihrer besten 8 her, höchstens 6 Leihen je Fenster, je
Klub eine je Richtung. Läuft zum Ende der Preseason Woche 3 und nach Winterpause Woche 1. **Anschlussstelle für den Saisonplan:** `kiLeihPlan`.

## Code

`lib/leihe/leihe{,-ki,-ansicht}.ts`, `app/api/klub/leihe/`, `app/foundation/leihe/LeihFenster.tsx` (Knopf „Leihe“ in der Klub-Akte). Daten:
`RosterEntry.leihe`, `seasonState.leihBuch`.

## Postfach

Am Saisonende steht jede noch offene Kaufoption einmal im Postfach (`lib/foundation/inbox-leihe.ts`).

## Offen

Zahlen messen. Anruf-Karte und Zeile im Klubgespräch: `klub-abmachungen.md`.

## Ausland (28.12.)

Chris 28.12.: „Wir hatten doch gesagt, die Regeln gelten für alle, auch im Ausland.“ Stempel `auslandLeihe` (nur neue Spiele, braucht `leihe`, die
Schatten-Welt und Gehalt je Spieltag), Rückweg `OLY_AUSLAND_LEIHE=alt`, Notbremse `alt-sofort`. Code `lib/leihe/leihe-ausland.ts`.

- Dieselben Regeln wie in der Liga: Gebühr, Gehaltsanteil, Einsatz-Versprechen, Kaufoption, Manager-Antwort, Grenzen. Richtung: nie nach oben,
  gleiche Ligastufe ist erlaubt (ein Auslandsklub ist nie „in unserer Liga“). Keine Leihen zwischen zwei Auslandsklubs.
- **Immer bis Saisonende** (auch ab Winter), kein Rückruf.
- **Einsätze** im Ausland kommen aus der Schnell-Wertung der Welt; sie zählen für Versprechen und Kaufoption.
- **Entwicklung:** wir trainieren ihn dort nicht. Er entwickelt sich zum Saisonende wie jeder Auslandsspieler mit seinen Einsätzen dort, ab Winter
  nur anteilig (Restanteil der Saison). Geliehene aus dem Ausland entwickeln sich bei uns wie jeder andere.
- **Geld:** Gebühr Kasse an Kasse. Der Auslandsklub rechnet Gehalt nur bei Leihbeginn ab (er bucht nicht je Spieltag). Kommt er zu uns, zahlen
  wir unseren Anteil je Spieltag; geht er hinaus, zahlen wir unseren Rest-Anteil als Ausgleich an den Klub, der den vollen Rest trägt.
- Auslandskader höchstens 16. Bei Auflösung der Welt kommen zuerst alle zurück.
- KI: je Fenster bis zu 4 Leihen ins Ausland und 4 herein, zusätzlich zu den Inlandsleihen.
