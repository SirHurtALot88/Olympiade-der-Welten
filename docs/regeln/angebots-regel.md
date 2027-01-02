# Angebotsregel (Stempel `angebotsRegel`, 02.01.)

Chris, 01.01.: „Bei kleinen Gehältern … Da müsste doch dann erst recht das Handgeld ordentlich reinkicken“, „junge Spieler müssen auf jeden Fall geboostet werden. 8 % denke ich passt auch besser“, „davon abhängen, wie der Charakter von dem Spieler ist“, Einsatzprämie: „soll nicht immer standardmäßig 0,05 sein … dann sollte das ja auch quasi mehr wert sein“.

Nur neue Spiele, Mensch und KI gleich. Rückweg `OLY_ANGEBOTS_REGEL=alt`, Notbremse `alt-sofort`. Abfrage nur `angebotsRegelAktivFuer(gameState)` (`lib/resolve/angebots-regel.ts`). Alle Zahlen ungemessen.

## Extra-Handgeld (`lib/market/handgeld-aufschlag.ts`)
1 C Extra zählt wie 0,6 C Gehalt (Wunsch „Vorne schwer“: 0,8 C), verteilt auf die Laufzeit. Bis +15 % Gehaltsplus linear, darüber abnehmend, höchstens +25 % (vorher höchstens 8 %).

## Laufzeit (`lib/contracts/laufzeit-forderung.ts`)
Über der WUNSCHLÄNGE kostet jede Saison 8 % (aufstrebendes Talent 10 %), gierig oder ehrgeizig +4 Punkte, loyal −3. Genau die Wunschlänge −5 %. Unter der Mindestlänge wie bisher. Vorher erst über der Höchstlänge, 4 bis 8 %.

## Einsatzprämie (`lib/market/spieler-klauseln.ts`)
3 % des Saisongehalts je Einsatz. Garantierte Einsätze = Quote der Rolle × Spieltage. Nachlass beim Gehalt = halber Wert dieser Einsätze (Stamm 10 Einsätze: 15 %). Gezahlt je Einsatz, höchstens Einsätze × Laufzeit. Ablehnen kostet wie bisher 4 bis 8 %. Achtung: spielt er alle garantierten Einsätze, zahlt der Klub mehr, als er spart.
