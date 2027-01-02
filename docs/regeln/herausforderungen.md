# Herausforderungen zwischen Spielern (`herausforderung`, 02.01.2027)

Chris, wörtlich (02.01.): „Ich finde das fast cooler, wenn es dafür keine Ansagen gibt, sondern die Storylines organisch entstehen, sage ich mal. Und Vahiro jetzt Gargon zum Beispiel herausfordern würde. […] wenn er jetzt ein 60er Stärkespieler ist und Gargon ein 85er, da muss man aber schon sehr ambitioniert und wild sein, um den herauszufordern. […] das ist ja wirklich so ein Duell von unten nach oben.“ Auf die Skizze mit „Rücken stärken“ und „Bremsen“: „Ja, so bauen“.

Teil `herausforderung` der Regel `menschenRegel`, nur neue Spiele mit Kalender. Ersetzt die Ansage (`ansageTeilAktiv`), den Brief L19 und K09. Rückweg `OLY_MENSCHEN_AUS=herausforderung` (bringt die Ansage zurück). Code `lib/herausforderung/`, Skizze und Konzept im Projektordner `plan/ansagen-02-01/`.

## Regeln (Zahlen in `HERAUSFORDERUNG`)
- **Ohne Anlass nichts:** Fehde (Beziehung ab Reibung), Revanche, alter Klub, Wort in der Zeitung (Presse), Derby, heißer Lauf, Nachbarn in der Bestenliste, Formkrise (leise gewichtet).
- **Charakter:** Schüchtern, Feige (zaghaft), Gelassen, Faul fordern nie. Selbstverliebt, Ehrgeizig, Furchtlos, Zocker auch nach oben (ab 12 Punkten: David gegen Goliath). Alle anderen nur bis 8 Punkte Unterschied. Nach unten niemand.
- **Nebel:** der Abstand wird mit dem gemessen, was der beteiligte Mensch sieht (Scouting-Mitte).
- **Häufigkeit:** höchstens eine je Paarung, derselbe Spieler frühestens nach drei Spieltagen.
- **Wertung:** wer in der Disziplin mehr PP holt. Läuft einer nicht auf, verfällt es. David gilt ab 60 % der PP des Großen als „gut dagegengehalten“.
- **Folgen:** nur Fan-Stimmung und Moral der zwei Spieler, nie Punkte. Augenhöhe ±3/±3. David: Sensation +10 (+16 ab 25 Punkten) und Moral +8, dagegen +2/+2, unter −3/−3; Goliath verliert −3/−4, gewinnt 0.
- **Manager:** nichts tun ist normal. Rücken stärken: eigene Folgen mal 1,5. Bremsen: fällt aus, eigener Spieler Moral −2. Zu, sobald die Arena offen war oder Ergebnisse stehen. Jeder nur beim eigenen Spieler. KI und abgegebener Bereich „ereignisse“: der GM.
- **KI-Aufstellung:** ein beteiligter Spieler eines KI-Klubs wird in der Disziplin aufgestellt (`buildKiLineupPreview`), sonst verfielen die meisten Duelle.
- **Arenabote K18**, mit Fakten für den Textschreiber.

Schritt 2 (offen): Anzeige in der Arena, Kabine, wachsende Rivalität und Revanche-Geschichten.
