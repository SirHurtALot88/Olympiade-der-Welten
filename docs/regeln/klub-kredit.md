# Kredite zwischen Klubs (KM8, Stempel `kreditGespraech`, 27.12.)

Nur neue Spiele; wirkt nur mit `klubGespraech` und `zinsen`. Rückweg `OLY_KREDIT_GESPRAECH=alt`, Notbremse `alt-sofort`.
Sätze, Untergrenze und Rahmen sind die aus `docs/regeln/zinsen.md`; hier stehen nur die Gesprächsregeln.

## Chris' Wortlaut (27.12.)

- „Und die Cash Creators können ja generell, also jetzt als Beispiel, es können auch andere Teams machen, die Geld machen wollen. Wenn man Geld auf dem Konto hat, kann man ja trotzdem zu anderen Teams gehen und ein bisschen was anbieten. Das müssten Auslandsteams vielleicht auch machen können, aber nicht zu krass. […] Weil die sollen jetzt nicht dadurch die Wirtschaft kippen, dass die allen Rabatte geben auf Kredite.“

## Am Verhandlungstisch

- Ein Kredit ist ein **eigener Vorschlag**: Betrag (ganze C), Laufzeit (2, 3, 4, 6, 8 oder 10 Saisons), dazu höchstens eine Zugabe des Nehmers. Keine weiteren Zeilen.
- Leihen und verleihen geht in beide Richtungen. Gerechnet und gebucht wird mit demselben Aufruf wie auf der Kreditseite (`originateLoan`, gezeigt = gebucht).
- **Zugabe** senkt den Satz um einen Anteil vom Banksatz: kleiner Gefallen 5 %, großer Gefallen 10 %, Vorkaufsrecht 10 %. Deckel (25 %, Verbündete 50 %) und Untergrenze (Guthabenzins + 3 Punkte, + 1 je weitere Saison) gelten trotzdem.
- **KI als Geber:** verleiht nur Überschuss. Charakter: der Vorsichtige höchstens die Hälfte seines Rahmens und höchstens 4 Saisons; der Fuchs will ab der Hälfte ein Vorkaufsrecht oder einen Gefallen; der Hitzkopf gibt bei schlechter Stimmung nichts.
- **KI als Nehmer:** nur mit echter Lücke (Vorschau im Minus oder Kasse unter dem Puffer), nur so viel wie nötig, nur nicht teurer als bei der Bank, höchstens ein Kredit je Saison, und nicht länger als 4 Saisons, außer die Rate wäre sonst nicht tragbar. Die KI legt keine Zugabe obendrauf.
- **Zwischen Menschen** rechnet niemand eine Antwort aus: der Vorschlag geht an den anderen. Der vom Server gerechnete Satz ist zugesagt.

## Anrufe

- **Angebot:** rutscht die Vorschau eines Menschen ins Minus, ruft ein Klub mit einem Kredit über 4 Saisons an (der Geldverleiher zuerst, sonst der billigste). Höchstens einmal je Saison, im normalen Anruf-Abstand.
- **Stundung:** kann ein Mensch die nächste Rate eines Klub-Kredits nicht zahlen, bietet der Geber „eine Rate später“ gegen einen großen Gefallen oder ein Vorkaufsrecht an. Die Rate fällt aus, ohne Strafzins und ohne Verzugszähler, der Zins des Spieltags kommt auf die Restschuld, gezahlt wird sie am Ende. **Einmal je Kredit.**

Ein Anruf um Geld gilt nur in seiner Saison und zwei Wochen lang; danach ist auch der zugesagte Satz weg.

## Beziehung

Ein zurückgezahlter Kredit zählt nur dann als gute Tat, wenn er nicht vorzeitig abgelöst wurde oder bis dahin mindestens eine halbe Saison lief, und je Klubpaar und Saison nur einmal. Sofort zurückzahlen bringt nichts.

## Ausland

Nur für von Menschen geführte Klubs, bewusst zahm: nur Klubs, mit denen man schon ein Geschäft hatte, Zins = Leitzins + 2 Punkte (nie unter der Untergrenze), kein Nachlass, ein Auslandskredit gleichzeitig, höchstens ein Viertel der festen Einnahmen, ein Klub höchstens die Hälfte seiner Kasse. Geld und Raten laufen über seine Kasse. Die Angebote stehen auf der Kreditseite.

## Geldschleife

`OLY_APP_SQLITE_PATH=<Kopie> npx tsx scripts/miss-geldmaschine.ts --nur-kredit` (27.12., Abbild des Live-Stands, Regeln nur im Speicher): kein Satz unter der Untergrenze, leihen und sofort ablösen bringt 0 C. Billig leihen und teurer weiterverleihen ist möglich, aber klein: die KI nimmt nur, was ihr fehlt. Der Gewinn lag bei höchstens 1,7 C je Saison, mit mehreren Gebern und wenn man mit allen Klubs verbündet ist bis etwa 3 C, immer bei vollem Ausfallrisiko (Gegenlesen am 27.12.).

## Offen (bewusst nicht gebaut)

Kredite zwischen zwei KI-Klubs im Gespräch (sie laufen weiter wie bisher), Ausland als Nehmer, Messung über ganze Saisons. Alle Zahlen sind ungemessene Startwerte (`KLUB_KREDIT`, `AUSLAND_KREDIT`).

## Code

`lib/klub/klub-kredit.ts`, `lib/finance/ausland-kredit.ts`, `lib/finance/kredit-raten.ts` (Stundung), `app/foundation/verhandlung/KlubGespraech.tsx`.
