# Interview: Vorab, Block 1 Kern und Ton

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

## Vorab (09.12.)

- **Gattung:** Fantasy-Sport-Manager mit Auto-Battling. „Wie ein Football-Manager in brutal, mit Multiplayer, mit Auto-Battling.“
  - Was man sieht und was ausgeführt wird, funktioniert wie bei **Teamfight Manager** (Hauptvorbild).
  - Eigener Stil, Dark Fantasy. Vorbilder: Mean Ugly Dirty Sports, Blood Bowl.
- **Dreckiger Sport:** Rempler, Angriffe, sich gegenseitig fertigmachen, Rivalität.
  - Nahkämpfer prügeln aufeinander ein.
  - Fernkämpfer (Hunter, Ranger, Magier) erkennt man an der Waffe; sie halten Abstand.
  - Die Slots geben jedem Charakter Persönlichkeit.
- **Was man sieht, ist was berechnet wird.** Kein Vorab-Ergebnis, das nur nachgespielt wird.
- **Je Disziplin zwei Varianten**, über die Varianten hinweg Team und Solo. Ergibt Solo in einer Variante keinen Sinn, kommt eine dritte dazu (Basketball: Streetball 1v1).
- **Konzepte zuerst**, von Chris abgenommen; Balancing einmal am Ende.

## Block 1: Kern und Ton (09.12.)

### 1. Der Satz

„Ein Dark-Fantasy-Sportmanager mit Auto-Battling: Du führst ein Team aus Kämpfern und Kreaturen durch eine Liga aus 20 dreckigen Disziplinen. Du stellst auf, trainierst, kaufst und verkaufst; die Spiele laufen von selbst, und was du siehst, entscheidet.“ Passt.

Ergänzungen:
- Managementteil: Sponsoren, Wohl der Spieler.
- Beziehungen zwischen Teams (Rivalitäten, Freundschaften), die sich auswirken.
- **Spieler brauchen eine Bühne:** All-Stars und Superstars („gewinnt zum 3. Mal diese Disziplin“).
  - Einzelne Spieler haben Gewicht für die Liga.
  - Spieler und Teams haben Wiedererkennung, jedes Team ein eigenes Feeling.
- Items sind ein netter Bonus. Skills und Zauber vielleicht später, kein Muss.

### 2. Ton

**b)** Brutal mit schwarzem Humor (Blood Bowl, Mean Ugly Dirty Sports).

### 3. Gewalt

**b)** Tod als Show: TDM-Tote respawnen. **Kein Permatod.** Eine Verletzung wiegt schwerer als ein Tod, weil der Spieler ausfällt.

### 4. Eingriffe während des Spiels

**b)** Zwei, drei Eingriffe: Zuruf, Taktikwechsel, Auswechseln, Auszeit. Keine laufenden Regler, nicht zu kompliziert.

- **Kein No-Brainer-Knopf:** Ein Eingriff ändert das **Verhalten** (mehr oder weniger tackeln …), kein pauschaler Boost. Mal funktioniert er, mal nicht.
  - Beispiel: Die Giants verlieren in einer Speed-Disziplin und versuchen, mit harten Tacklings noch einen Gegner zu verletzen.
- **PP-Bonus für das Verletzen eines Gegners**, Start 0,5 PP. Er ersetzt die früheren Mutatorpunkte.
- **Verletzungen:**
  - Sie brauchen Angreifer und Verteidiger. Auch der Angreifer kann sich verletzen (harter Fehlschlag, stacheliger Tank).
  - **Über alle Disziplinen im Verhältnis:** nicht 8 Verletzte im TDM und nie einer in der Staffel.
  - Auch ohne Gegnereinwirkung möglich (Ermüdung, Spielzug).
  - Früher entschied die Eignungsdifferenz; künftig wird simuliert. Das gibt es noch nicht, ein Konzept ist nötig.
- **Multiplayer:** Chris und Franky im Voice-Chat, jeder sieht sein Spiel. Optional schaut man die Spiele des anderen mit oder spielt hintereinander.

### 5. Dreck als Manager-Werkzeug

Grundsätzlich ja.

- **Schiedsrichter bestechen:** vorstellbar; nicht jeder Schiedsrichter ist bestechlich.
- **Doping:** im Training oder vor der Disziplin, mit Kontrollen und Aufdeckungsrisiko (wie die Cheat-Teile im Motorsport Manager). Nie ohne Konsequenzen.
- **Grundsatz: Die KI nutzt alle Features genauso wie der Mensch.**
  - Beim Scouting sieht auch sie nur verschwommene Werte (Bereiche, keine exakte Eignung).
  - Ein Scouting-Upgrade macht auch die KI besser.
- **GMs mit Vorlieben bei Investitionen:** Scouting, Training, Reha. Die Gebäude-Entscheidung kommt auch vom GM, nicht nur vom Team.

### 6. Rivalitäten

Eine Rivalitätenmatrix mit Startwerten gibt es.

- Eingelesen in `lib/rivalries/team-rivalries.ts`. Werte −5 bis +5, gerichtet und nicht unbedingt gegenseitig (A findet B −3, B findet A +3). Beispiel: Hell Raisers gegen Golden Gladiators.
- Sie wirkt heute u. a. in `team-relationship-dynamics`, im Captain-Rivalitätsdruck und in der Spielplananzeige, **aber noch nicht im Verhalten auf dem Feld**.

### 7. Spaß solo gegen die KI

Alles davon.

- **Am liebsten:** **Zero to Hero**, wie im Football Manager ein kleines Team aus der 6. Liga nach oben führen.
- **Spieler und Welt:**
  - Bindung zu Spielern; Stats und Karriereverläufe ansehen.
  - **Legenden melden sich** in der Inbox („finde richtig cool, wie das Team drauf ist“).
  - Lore der Welt. Als Einzelner war es früher nicht machbar, so viele Texte zu schreiben.
- **Zwischen den Spieltagen fehlt Fleisch.** Heute stellt man das Training ein und rusht durch die Saison. Es soll ein paar Minuten zu tun geben, aber nicht zu viel.
- **Am meisten Spaß:** managen und entscheiden, und **sehen, dass die Entscheidungen wirken**.
- **Nicht gemocht:** Kleinkram, jeden Spieltag jeden perfekt aufstellen müssen.
- **Gemocht:** etwas taktisches Tüfteln (Formkarten, Spieler schonen, Einsatz abwägen), aber nicht zu kleinteilig.

