# Angebotsregel (Stempel `angebotsRegel`, 02.01.)

Chris, 01.01.: „Bei kleinen Gehältern … Da müsste doch dann erst recht das Handgeld ordentlich reinkicken“, „junge Spieler müssen auf jeden Fall geboostet werden. 8 % denke ich passt auch besser“, „davon abhängen, wie der Charakter von dem Spieler ist“, Einsatzprämie: „soll nicht immer standardmäßig 0,05 sein … dann sollte das ja auch quasi mehr wert sein“.

Nur neue Spiele, Mensch und KI gleich. Rückweg `OLY_ANGEBOTS_REGEL=alt`, Notbremse `alt-sofort`. Abfrage nur `angebotsRegelAktivFuer(gameState)` (`lib/resolve/angebots-regel.ts`). Alle Zahlen ungemessen.

## Extra-Handgeld (`lib/market/handgeld-aufschlag.ts`)
1 C Extra zählt wie 0,6 C Gehalt (Wunsch „Vorne schwer“: 0,8 C), verteilt auf die Laufzeit. Bis +15 % Gehaltsplus linear, darüber abnehmend, höchstens +25 % (vorher höchstens 8 %).

## Laufzeit (`lib/contracts/laufzeit-forderung.ts`)
Über der WUNSCHLÄNGE kostet jede Saison 8 % (aufstrebendes Talent 10 %), gierig oder ehrgeizig +4 Punkte, loyal −3. Genau die Wunschlänge −5 %. Unter der Mindestlänge wie bisher. Vorher erst über der Höchstlänge, 4 bis 8 %.

## Einsatzprämie (`lib/market/spieler-klauseln.ts`)
3 % des Saisongehalts je Einsatz. Garantierte Einsätze = Quote der Rolle × Spieltage. Nachlass beim Gehalt = halber Wert dieser Einsätze (Stamm 10 Einsätze: 15 %). Gezahlt je Einsatz, höchstens Einsätze × Laufzeit. Ablehnen kostet wie bisher 4 bis 8 %. Achtung: spielt er alle garantierten Einsätze, zahlt der Klub mehr, als er spart.

### Frei wählbar (Chris, 02.01.: „frei wählbar ob ab X einsätzen oder pro einsatz und Summe“)
An jedem Tisch (Kauf, Draft, Verlängern, Vertragslose): keine, **je Einsatz** (Betrag per Regler) oder **einmalige Summe ab X Einsätzen** (X und Betrag per Regler, X höchstens die Spieltage der Laufzeit). Darunter steht, was sie höchstens kostet und wie viel Gehalt sie spart. Rechnung `lib/contracts/einsatz-praemie.ts`, Server und Browser gleich.
- Standard ohne eigene Wahl: 3 % je Einsatz wie oben.
- Nachlass (Vorschlag, ungemessen): halbe erwartete Auszahlung je Saison nach den garantierten Einsätzen der Rolle, gemessen an seiner normalen Forderung ohne Klub. Die Summe verteilt sich auf die Laufzeit; liegt X über garantiert × Saisons, zählt sie nur mit (garantiert × Saisons / X)³. Gesamtgrenze bleibt Faktor 0,7.
- Verlangt er selbst eine Prämie und du bietest weniger als den Standard, gleitet seine Forderung vom Aufschlag zum Standard-Nachlass.
- Gebucht: je Einsatz bis garantiert × Saisons; die Summe einmal, sobald er bei diesem Klub X Einsätze im Vertrag hat. Beim Verlängern bleibt eine laufende eigene Wahl vorgewählt.
- KI bietet nur den Standard.
