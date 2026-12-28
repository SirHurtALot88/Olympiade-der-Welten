# Das Herz spricht mit (Chris, 28.12.; „Lebendige Welt“, Schritt 8)

Code: `lib/wechsel/herz.ts`. Teil `herz` im Stempel `seasonState.menschenRegel` (neue Spiele; nachrüstbar beim Saisonwechsel),
Rückweg `OLY_MENSCHEN_AUS=herz`. Braucht das Klub-Buch (`klubVerhaeltnis`); ohne gebuchte Saisons gibt es keine Heimkehr.

Chris' Vorgaben (28.12. 13:37 UTC): „Heimkehr zum Karriereende: Verzicht bis 25 % (statt 15 %); der alte Klub darf Nein sagen
(kann oder will nicht)“ und „Verbleibende Karrierejahre nie verraten“.

- **Herzensklub:** der Klub mit der höchsten Bindung unter denen mit mindestens 4 gebuchten Saisons. Fürs Kommen reicht Bindung 60 (nach
  dem Abschied verblasst sie, 60 heißt „ging als Herzensklub“), fürs Bleiben braucht es 70.
- **Heimkehr:** ab 31, der Spieler ist nicht dort, einmal je Karriere (Marke `heimkehr` an der Buchung).
- **Verzicht:** 15 % an der Schwelle bis 25 % bei Bindung 100, Söldner 40 % davon. Er ist ein Boden des Gehaltsnachlasses
  (`gehaltsNachlass`): es zählt der größere Wert, nie die Summe. Der Altersabschlag (`alterLaufzeitRegel`) kommt dazu.
  Ohne `gehaltsNachlass` gibt es keinen Verzicht. Wer nach geplatztem Gespräch angefressen ist, schenkt nichts.
- **Treue Seele:** bis 8 % Nachlass bei der Verlängerung, nur bei positiver Bindung zu diesem Klub und ohne Wechselwunsch. Die
  Loyal- und Harmonie-Abzüge der Vorschau zählen darauf an (`lib/contracts/loyal-harmonie-abzug.ts`).
- **Wiedergeburt:** die Bindung und die Heimkehr-Marke des alten Lebens zählen nicht; mit Teil `herz` räumt die Wiedergeburt
  die Klub-Paare des Spielers.
- **Zwei Ja:** Heimkehr bzw. Bleiben beim Herzensklub ist der Grund „Heimat“ (ersetzt „Heimatklub und ab 32“), das verzichtete
  Gehalt ist kein Gegengrund. Weltenbummler wollen nach 3 Saisons spürbar weiter.
- **Klub-Nein:** nichts Eigenes. „Kann nicht“ sind Kasse, Vorstand und Kaderplatz beim Kauf, „will nicht“ die Klubseite von Zwei Ja.
- **Postfach:** Menschen-Klubs erfahren, wenn ein Heimkehrer frei ist oder sein Vertrag ausläuft (im Ausland erst im letzten
  Vertragsjahr, mit Klubnamen). **Zeitung:** K14 Heimkehr; Heimkehr am Saisonende steht in der ersten Ausgabe der neuen Saison.
