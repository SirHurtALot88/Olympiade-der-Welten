# Interview: Block 8 Mehrspieler und KI, Block 9 Immer und nie

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

## Block 8: Mehrspieler und KI (12.12.)

1. **Gleichzeitig spielen.** Chris und Franky sitzen im Discord, reden und spielen parallel. Kein Brief-Modus („einer schickt ab, einen Monat später geht's weiter“). Hören beide auf, ist Pause; Chris spielt dann höchstens allein weiter.
2. **Direktes Duell gegen Franky:** Derby-Aufmachung, vielleicht Trash-Talk, und **die Kommentatoren gehen darauf ein**.
3. KI-Stärke: noch nicht beantwortet.
4. **KI-GM-Entscheidungen nachvollziehbar in den Liga-News:** Gerüchte, echte Transfers, auch **warum jemand geboostet hat**. Beispiel: Die Zero Heroes (KI) treffen auf ihren Rivalen Mavericks (KI) und boosten komplett, das taucht in den News auf.
5. **Kein Gummiband.** Es gibt ein automatisches: Die Sponsoren decken die unteren Plätze so weit ab, dass man auch dort mit Plus rausgeht, wenn man Kosten spart.
   - Prüfen, ob das auch in einer zweiten bzw. dritten Liga trägt („gut durchsurfen, wenn man einspart“).
6. **Einsetzen macht man selbst.** Optional kann man einen Assistenten fragen. „Optimiert einsetzen“ und „alle einsetzen“ gibt es schon, das reicht.

## Block 9: Immer und nie (12.12.)

1. **Nie: zufällige Transfers.**
   - Transfers sollen das Team widerspiegeln, später gern noch nachschärfen.
   - Last Ride sind Untote, die Hell Raisers Dämonen. Die Peaches haben Succubi und andere „Bad Bitches“ mit „Bad-Bitch-Energy“.
   - **Teams haben immer eine klare Identität.**
2. **Immer:** klare Team-Identität (siehe 1).
3. **Nervt in anderen Manager-Spielen:**
   - **Mikromanagement.** Beispiel: Standardsituationen und Freistöße einstudieren, zu tief ins Training müssen. Das eigene Training ist gut so: Richtung angeben, der Rest passiert automatisch.
   - **Zu lange Saisons.**
   - **Sweet Spot je Disziplin:** Das Zuschauen soll sich lohnen, ohne sich zu ziehen. Wenn man nach 1–2 Minuten immer auf Quicksim drückt, muss nachgeregelt werden. Wir brauchen eine gute Grundlage, um die Zeit herunterzuregeln.
   - Vorbild Teamfight Manager: ein Match dauert ca. 1 Minute, dafür mehrere (Best-of).
4. **Momente, die sich am besten anfühlen:**
   - Die **Zero-to-Hero-Story**: Team wird stärker, Aufstieg, Klassenerhalt, den besten Spieler der 2. Liga aufgebaut.
   - **Spieler-Stories:** Einen schwächeren Spieler aufbauen, während andere Teams durchwechseln. Beispiel Terrible Teachers: „den haben wir aufgebaut, der ist immer noch da und jetzt Team-Captain“.
   - **Saisonende mit Transfers ist Chris' Highlight:** verkaufen, Stats ansehen, wie es für die Teams lief, wer wen kauft und verkauft.
5. **Saisonlänge:** nicht zu lang, 2–3 Stunden, mit Reden eher 3 Stunden, also **knapp 10 Minuten je Spieltag**. Saisonende und Transfers kommen obendrauf.
6. Tabu-Themen: noch nicht beantwortet.
7. **Version 1.0 ist fertig, wenn:**
   - die Hauptfeatures aus dem Interview drin sind,
   - die Simulation funktioniert und alle 20 Disziplinen sauber durchsimuliert werden,
   - es keine Abstürze gibt und man **per Leertaste durch die ganze Saison** kommt,
   - Transfers über mehrere Saisons funktionieren,
   - **das Spiel sich nicht selbst kaputtbalanciert**, sondern gebalanced bleibt.

- **Klarstellung Spieltagswertung (12.12.):** Die Schlösser vor dem Abpfiff sind okay. Gemeint war: **In der Ansicht „Beide Ligen“ fehlt das Ergebnis** (z. B. 3:0). Dort steht nur S/N und die Punkte. Das Ergebnis soll immer sichtbar sein. → Kleiner Fix für Welle 2.

## Rest Block 8/9 und Kommentatoren (12.12.)

- **KI-Stärke:** Mehrere Schwierigkeitsgrade wären „cool“, müssen aber ausgearbeitet werden: Wie funktioniert das, nur über Tuning von Zahlen oder anders? (Konzeptpunkt. Leitplanke aus Block 1: Die KI schummelt nie und sieht nur, was der Mensch sieht.)
- **Tabus:** erstmal keine. Nur der Standard: auf gar keinen Fall Rassismus u. Ä. Humor und Brutalität sollen trotzdem rauskommen.
- **Bibel-Entwurf:** Chris liest ihn später in Ruhe und meldet sich. Der PM schickt ihn dann noch einmal.
- **Vex:** Zum Vergleich deutsche Stimmen raussuchen, Chris ist noch nicht festgelegt. Erledigt: 5 deutsche Kandidatinnen auf der Casting-Seite.
- **Hallensprecher als Konzept gefällt:** Silas und der Radio-DJ (Werbesprecher, Stimme 19) teilen sich die Disziplinen, je 10, als Hallensprecher bzw. Werbe-Typ.
  - Daraus folgt die Kabine **Gorrak + Vex** für alle 20 Disziplinen.
  - **In der Halle Silas oder der Radio-DJ, je nach Disziplin.**

- **2,5D für alle (Chris, 12.12.):** „und zum 2,5D nicht nur alles was neu bestellt wird! ALLE disziplinen müssen in dem look laufen! Ich will dann keine altlasten mehr sehen wie dieses hässliche gewichtheben wo nix passiert etc!“

- **Stimmen fest (Chris, 12.12. abends):** Gorrak = Casting 3 Nr. 7 („Veteran Game Announcer“, `a118a546632c4ea8a091d250f5a8563b`), Vex wie bisher („Witch“). Tempo +15 % für schnelle Ansagen, +30 % ist zu stark beschleunigt.
- **Formulierungen:** „bei den Kommentaren und Sprüchen muss auf die Formulierungen geachtet werden“. Negativbeispiel: „(sarcastic) Amber trifft. Facecloak fällt. Überraschung: niemand.“
- **Porträts:** Gorrak, Vex, Silas und Werbesprecher sind bei PixelLab bestellt (PR #2109). Gorrak wirkt noch zu jung.
- **Verbrauch:** Chris' Anzeige stand nach ca. 1,6 Mio. Agenten-Tokens weiter bei 3 %. Chris will, dass der PM auch seine eigenen Tokens erfasst und meldet.
