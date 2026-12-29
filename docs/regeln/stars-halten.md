# Stars halten und im Ausland einkaufen (Stempel `starsHalten`, 29.12.)

**Chris (29.12.):** Ziel ist, dass nach 20 Saisons 45 bis 50 der 300 Stärksten bei uns spielen (Richtwert, kein Deckel), langsam aufholend. Anfangs ans Ausland zu verkaufen ist gewollt. Konzept: Claude Doc „Gesamtkonzept: unsere Ligen und das Ausland“.

Nur neue Spiele, Rückweg `OLY_STARS_HALTEN=alt` (ab dem nächsten gewerteten Spieltag), Notbremse `alt-sofort`. Abfrage `starsHaltenAktivFuer`. Zahlen `STARS_HALTEN_WERTE` in `lib/market/stars-halten.ts`. Haltefrist: `haltefrist.md` (gemeinsam genutzt). Alles nur KI-Klubs (auch keine Menschen, die die Verträge delegieren), kein zusätzliches Geld.

| Was | Regel |
|---|---|
| Stars | die 6 wertvollsten eines Klubs |
| Früh fragen | alle 6 im vorletzten Vertragsjahr (bis 30 Jahre), schon vor der Saisonmitte (vorher: die 3 wertvollsten) |
| Staffeln | Laufzeit so, dass möglichst höchstens 2 Stars im selben Jahr auslaufen (früh und bei auslaufenden Verträgen, dort höchstens 1 Jahr neben der Empfehlung) |
| Verkaufen | wer gefragt wurde und nicht verlängert hat (Vermerk `seasonState.starsNein`), kommt mit 2 Saisons Vertrag zum vollen Preis auf die Liste (höchstens 2 je Klub und Saison, auch nach einem Verkauf; nie während der Haltefrist). Wer nie gefragt wurde, bleibt |
| Im Ausland kaufen | reiche Klubs (Kasse mindestens ein Jahresgehalt, kein Geldverleiher, Sparwille unter 9) suchen Spieler, die besser sind als ihr achtbester und zur Linie passen: Schwelle wie für einen Wunsch gesenkt, in der Zielliste vorn |
| Preisgrenze | zwischen zwei KI-Klubs höchstens 1,3 × Marktwert, ab 40 C Marktwert 1,5 ×; Untergrenze des Handelsklubs bleibt. Menschen und Ausland unberührt |
| Ausbau im Ausland | Auslandsklubs bauen nur mit Geld, das über einem Jahresgehalt in der Kasse liegt |
