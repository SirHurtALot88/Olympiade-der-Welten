# Interview: Block 3 Zwischen den Spieltagen, Block 4 Dreck-System

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

## Block 3: Zwischen den Spieltagen (09.12.)

1. **Was passieren soll:**
   - **Ja:**
     - **Inbox-Ereignisse** mit Entscheidung, auf jeden Fall.
     - **Trainingsereignisse**.
     - **Liga-News:** Transfergerüchte ab und zu, etwa über Spieler, die von Teams gescoutet werden. **Skandale** sehr wichtig, ebenso **aufgeflogene Dopingfälle mit passenden Strafen**, als offizielle Information.
     - Fanaktionen gelegentlich als kleine Info.
   - **Nein:**
     - **Pressekonferenzen** („nerven“).
     - **Spielergespräche** („kosten nur Zeit, nervt“).
2. **Zeit:** Bauchgefühl **b) 3–5 Minuten**, mehr als jetzt.
   - Heute kann man durchklicken, nichts hält einen auf, nichts in der Inbox triggert.
   - Man soll motiviert werden, auch andere Reiter anzusehen.
   - Ereignisse nach den Spieltagen fehlen noch.
3. **Delegieren:** Ja. Ereignisse können automatisch vom GM bzw. Assistenten nach dessen Charakter entschieden werden.
4. **Gedächtnis:** Ja, wenn möglich.
   - **Spielerakte** je Spieler mit Verlauf und Best-of der **größeren** Ereignisse, keine Kleinigkeiten wie „+1 Moral für Teilnahme“.
     - Beispiele: einen Wunsch verweigert; gehört zu den Top 20 der Liga und will bei der nächsten Verhandlung mehr Gehalt. Der Spieler merkt sich das.
   - **Private Ereignisse:** Urlaub; ein Star fragt „Chef, kann ich an Spieltag X fehlen?“, wie im echten Leben und im Football Manager.
5. **Besondere Spieltage:**
   - **Derbys gegen Rivalen:** ja, mehr Gewicht für die Fans; Ideen für mehr „Wumms“ gesucht.
   - **Saisonende-Feier:** ja. Prüfen, ob sie schon umgesetzt ist (Stempel `feierRegel`).
   - **Kein** All-Star-Spiel, **kein** Pokal vorerst.
   - **Kein** Deadline Day. Es gibt kein Datum, nur Spieltage, und Transfers laufen nur nach der Saison (rudimentär). Ungelöst, muss jetzt nicht gelöst werden.
6. **Gebäude: a)** wenige Gebäude mit Ausbaustufen, wie heute.
7. **Medien:** Eine Zeitung à la Blood Bowl wäre lustig, aber:
   - Sie muss **zugeschnitten sein und sitzen**: passend zum echten Ereignis und zur Disziplin.
   - Keine Wiederholungen („das 5. Mal derselbe Spruch“).
   - Schwarzer Humor ja, aber „der darf nicht kacke sein“.

## Block 4: Das Dreck-System (09.12.)

1. **Schiedsrichter: überall.** Es ist Sport, also selbst beim Wettessen, und ausdrücklich auch bei Remplern.
   - **Strafen:** Verwarnung ja, Zeitstrafe ja, **Platzverweis ist das Maximum** („eventuell“).
   - **Kein Punktabzug in der Disziplin.**
   - Auch beim Platzverweis zählt die bisherige Leistung des Spielers weiter (Basketball: 3/4 gespielt, dann zählen diese 3/4). Dem Team wird nichts aberkannt.
2. **Schiedsrichter als Charaktere: ja, definitiv.**
   - Eine vorbereitete Auswahl wie bei den GMs, jeder mit Persönlichkeit (pfeift mehr oder weniger). Der Manager kann sich darauf einstellen.
   - **In der Einsatzliste vorher sichtbar:** wer pfeift und wie er drauf ist.
3. **Liga-Strafen: ja.** Das ist etwas anderes als der Vorstand.
   - Der Vorstand straft nie mit Geld, er gibt nur weniger Budget frei. **Die Liga darf Geldstrafen verhängen**, wenn sie dich erwischt, je nach Schwere auch härter:
     - Spieler sperren
     - Geldstrafen für Teams
     - Geldstrafen für Spieler (für den Manager das kleinere Übel, schlecht für die Moral des Spielers)
   - **Punktabzug in der Tabelle eher nicht, höchstens bei Wiederholungstätern.**
   - Dieser Unterschied muss in `docs/regeln/wirtschaft.md` stehen, damit kein Agent Liga-Strafen mit Vorstands-Strafen verwechselt.
4. **Doping: beides.**
   - **Trainings-Doping:** schnellere Entwicklung, Langzeitrisiko, höhere Verletzungsanfälligkeit. Auch hier gibt es Kontrollrisiko durch Teamkontrollen.
   - **Spieltags-Doping:** ein Schub mit Kontrollrisiko.
   - **Kontrollen:** an die Realität angelehnt und zufällig. Top-Teams werden wahrscheinlich eher gescreent, aber schwache Teams haben **keinen Freifahrtschein**.
5. **Verletzungshäufigkeit:** eher **a) selten (Team alle 4–5 Spieltage) bis höchstens b) (alle 2–3 Spieltage)**.
   - Verletzungen durch zu hohen Ausdauerverbrauch kommen obendrauf; deren Rate ist unbekannt.
   - Einen gesunden Mittelweg finden. Die Gesamtrate messen, bevor Kontakt-Verletzungen dazukommen.
6. **Revanche: „mega gut“.** Wer einen Spieler verletzt hat, wird beim nächsten Duell gesucht. Die Reaktion hängt vom Charakter des Verletzten **und** des Täters ab:
   - Konterreaktion,
   - Verzeihen („ich verzeihe ihm“),
   - Täter legt nach („ich zerquetsche dich auch dieses Mal“).
7. **Gut gegen Böse:** Saubere Teams gibt es, **fair ist eine echte Strategie**.
   - Manche Teams legen viel Wert auf Manieren, andere wenig. Das steht in den Team-Stats und Team-Ratings.
   - Fehlen bei der Konzeption Werte in den Team-Ratings (neben Board Confidence, Power/Speed/Mental/Social-Fokus usw.), **Chris Bescheid sagen**, dann werden sie ergänzt.

