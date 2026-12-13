# Spiel-Bibel: Interview mit Chris (Rohmaterial)

Quelle für `docs/design/spiel-bibel.md`; daraus wird verdichtet, höchstens ca. 150 Zeilen. Chris' Antworten stehen hier möglichst getreu, nach Blöcken. Neue Antworten unten anhängen, nichts löschen.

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

## Zwischenrunde: Arena-Technik und Übertragung (09.12.)

- **Live-Eingriffe bei vorab gerechneten Partien:** Vorab gerechnet wird nur der Verlauf ohne Eingriff, als Startpuffer.
  - Ruft der Mensch etwas zu (z. B. „geht aufs Tackeln“), rechnet die Simulation ab genau diesem Zeitpunkt mit dem geänderten Verhalten neu weiter, schneller als Echtzeit.
  - Gebucht wird: Saat plus Liste der Eingriffe (Zeitpunkt, Befehl). Der Server rechnet nach und kommt exakt zum selben Ergebnis.
  - Die KI-Partien bleiben davon unberührt.
- **Rollenfeld in den Spielerdaten:** Chris gibt frei („kannst du dann also auch übernehmen“).
- **2,5D / isometrisch:** Chris sieht bei den bisherigen Kulissen verschenktes Potenzial (flach 2D, Time Trial nur seitlich). Gewünscht ist eine Art 3D-Perspektive.
- **Kamera:**
  - Zooms.
  - Klick auf einen Spieler im HUD (links/rechts): Die Kamera fährt zu ihm.
  - Time Trial: Die Streckenleiste unten ist klickbar, wie im **Pro Cycling Manager** (Peloton, Ausreißergruppe usw.).
- **Übertragungs-Prinzip (Grundsatz):** Die Arena ist eine **Sportübertragung**.
  - Keine zufälligen Zahlen über den Köpfen.
  - Position, Zeit und Rückstand stehen in einer sauberen Tabelle bzw. Einblendung, wie bei der **Formel 1**.
  - Man weiß jederzeit, wo man steht (Führende und eigene Position), auch wenn die Kamera einem einzelnen Spieler folgt.

## Block 2: Spieler und Stars (09.12.)

1. **Superstar erkennen:** alles davon.
   - **c)** Ruhmeshalle und Rekordbuch je Disziplin, auf jeden Fall.
   - **d)** Die Welt reagiert (Marktwert, Fans, Sponsoren, Respekt oder Angst der Gegner): „cool“.
   - **b)** Eigener Auftritt in der Arena (Einlauf, Jubel, Spotlight) und **a)** Beinamen durch Erfolge: „hat auch Style“.
2. **Persönlichkeit auf dem Feld:** a) Verhalten, b) Sprechblasen-Sprüche und c) Kommentator mit schwarzem Humor im Log, **alles drei**. „Das ist genau das, was ich will.“
3. **Wohl der Spieler:**
   - Zählen sollen: Spielzeit, Verhältnis zu GM und Kapitän, Teamerfolg, Verletzungsangst.
   - **Gehalt im Vergleich zu Mitspielern und zur Liga.**
   - Das hilft auch beim Balancing: Böse Teams wie die Hell Raisers (Spieler mit hohem Will u. a.) müssen über die Modifikatoren im Verhältnis teurere Gehälter zahlen als gute Teams.
4. **Beziehungen im Kader:** „Ja, mega.“ Freundschaften und Feindschaften unter Teamkollegen mit Wirkung, z. B. schützt ein Aggro-Spieler eher einen Kollegen.
   - Chris' Bild: Ein langsamer Spieler im Time Trial wird überholt und tackelt den Gegner, weil ein schneller Teamkollege gleich hinter ihm startet und überholen kann.
   - Team gegen Team sowieso.
5. **Karrieren:** **kein Alter**, auch nicht geplant. **a)** Spieler gehen per Transfer.
   - Ehemalige, auch aus anderen Teams oder nach Seasons, können sich zu früheren Teams äußern (Legenden-Nachrichten).
   - Denkbar: Je nach Charakter sagt ein Spieler nach ein paar Seasons „ich mache 1–2 Seasons Pause“.
     - Offen: wie man das kennzeichnet, damit es nicht wie ein Bug wirkt.
     - Es darf nie die halbe Liga plötzlich inaktiv sein.
6. **Team-Identität:** Vieles davon ist wichtig, auch ein fester Spielstil, den die KI befolgt (Giants brutal, Peaches mit miesen Tricks).
   - Es gibt schon viel, nur noch nicht als Teamprofil zusammengeschrieben:
     - Team-Ratings, Board Confidence, Schwerpunkte (Speed, Power …)
     - Vorgaben im Picker, welche Traits ein Team mag oder hasst
     - Rassen- und Klassenvorlieben (`data/source/team-identities.json`, `team-fit-matrix.json`)
     - Logos
   - Hymnen hat Chris für fast alle Teams mit Suno gebaut. Sie müssen nicht ins Spiel.
7. **Lore und Texte:** **b)** einmal eine große Textbibliothek je Team und Spieler erzeugen, dann fest im Spiel. **a)** Textbausteine nur als Einstieg zum Testen. **c)** live per KI kommt **nicht in Frage** (laufende API-Kosten).
   - **Nachtrag Sabbatical (09.12.):**
     - Ein Spieler kann eine Verlängerung ablehnen („ich bin raus, Sabbatical“), auch ein Topstar ohne Lust auf Team oder Liga.
     - Bei Vertragsende gilt der aktuelle Marktwert. Das kann ein Team einige Millionen kosten, und das Team muss damit klarkommen.
     - Es darf nur selten vorkommen (niedrige Rate) und nicht übermäßig zum Nachteil des Teams sein.
     - PM-Vorschlag: höchstens wenige Spieler gleichzeitig, klares Etikett „Sabbatical bis Saison X“ und eine Inbox-Nachricht des Spielers.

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

## Block 5: Teams, Welt und Lore (09.12.)

1. **Rahmen:** Es gibt keinen Grund, warum sich die Welten treffen. Die Idee: **Gladiatoren der modernen Zeit.**
   - In der Zukunft ist das die beliebteste Sportart überhaupt.
   - Superstars verdienen Millionen und führen ein gutes Leben, das sie sonst nicht hätten, auch wenn es brutal und anstrengend ist.
2. **Vorhandene Lore:** wenig.
   - Es gab per ChatGPT erzeugte Spieler- und Team-Infos, basierend auf den Bildern. Sie klangen „sehr larifari“, nicht gut.
   - PM sucht nach, was davon im Repo liegt. Für die Textbibliothek nur als Rohstoff nutzbar, nicht als Vorbild.
3. **Gesinnung:** grob eine Achse wie in D&D bzw. Baldur's Gate, z. B. Hell Raisers chaotisch böse, Golden Gladiators rechtschaffen gut.
   - Sie ergibt sich aus Rassen und Klassen und dem, was ein Team pickt (Gladiators: Angels/Divine; Hell Raisers: Prime Evil).
   - **Kein starres Gut/Neutral/Böse: Die Olympiade ist eine große Grauzone.** Jedes Team hat seine Berechtigung, manchmal auch die, böse zu sein.
4. **Ligen:**
   - Langfristig mehr Ligen, auf jeden Fall eine dritte, potenziell 20 Teams je Liga.
   - Man kann jedes vorhandene Team picken. **Keine selbst erstellten Teams.**
5. **Humor-Maßstab:**
   - **Gut:** Blood Bowl, **Deadpool**, **South Park**.
   - **Nicht:** Monty Python eher nicht, kein flacher Humor („Kugel rollt um die Ecke und fällt um“), kein Boomer-Humor, keine alten Männersprüche.
6. **Kommentatoren-Duo:** „wäre ja legendär“, wie Jim und Bob in Blood Bowl.
   - Chris fragt nach Namensideen.
   - Gewünscht: Kommentatoren, die **Spielzüge kommentieren** („wild und geil“).
7. **Sprache:**
   - Teamnamen englisch. Spielernamen teils deutsch, teils englisch. Oberfläche bleibt deutsch.
   - Präferenz: **Sprüche, Zeitung und Texte sauber auf Deutsch.**
   - Bei **Sprachausgabe**: offen für einen englischen Test, falls Deutsch schlecht klingt (z. B. deutsche Texte, englische Stimme). Erst testen, dann entscheiden.

## Kommentatoren (09.12.)

- **Vier Kommentatoren in zwei Duos**, die sich abwechseln:
  - **Duo 1:** Ork-Ex-Champion mit zu vielen Kopftreffern (Name offen, „Grimbart Krull“ passt nicht) + **Silas Velvet** (untoter, schmieriger Showmaster, Name bleibt so).
  - **Duo 2:** **Vex Nightshade** (zynische Dunkelelfen-Reporterin, Deadpool-Mundwerk) + **Brutus Bonecrack** (gutmütiger Riese, versteht keinen Sarkasmus). Chris: „die liebe ich“.
  - Der Troll ist raus.
- **Anforderung Stimme:** klingt wie Menschen, **keine Roboterstimme**.
  - Muss automatisch durchprogrammiert sein, kein manuelles Copy-Paste durch Chris.
  - Chris würde bei Bedarf ein Abo buchen; Suno nutzt er bisher manuell für Vorlesungen.
- **Antwort des PM (Weg ohne laufende Kosten):**
  - Die Simulation liefert Ereignisse.
  - Eine einmal erzeugte Textbibliothek liefert Zeilen mit Platzhaltern, als Duo-Dialoge, mit Sperre gegen Wiederholung.
  - Die Stimmen werden einmalig über einen TTS-Dienst mit menschlich klingenden Stimmen vertont (Kandidat ElevenLabs; Preise vorher prüfen) und liegen als Audiodateien fest im Spiel.
  - Namen wie in FIFA als Namensruf plus Satz. Der Text-Log nennt immer alle Namen.
  - **Zuerst ein Stimmtest** (Deutsch gegen Englisch, je Kommentator ca. 20 Zeilen), dann Entscheidung.

## Block 6: Was man in der Arena sieht (09.12.)

1. **Tempo:** 3–5 Minuten je Disziplin, ca. 10 Minuten je Spieltag, keine Zeitlupe.
   - Höchstens **automatische Zooms**, sobald passende Animationen da sind: bei Verletzungen, krassen Plays oder einem knappen Ende („wer landet den Final Blow“).
2. **Kamera, zwei Modi:**
   - **Regie-Kamera**, die automatisch zum Geschehen geht.
   - **Freie Kamera**, Chris klickt selbst, was er sehen will.
3. **HUD:** orientiert an modernen Sportübertragungen. Immer sichtbar:
   - Stand und Ergebnis.
   - Tabelle mit eigener Position.
   - Spieler mit ihrer aktuellen Leistung.
   - **Das heutige HUD gefällt:** Spieler mit Bandbreite (auch beim Gegner sieht man grob, wer wie stark sein könnte), Über- oder Unterperformance und die PP daraus.
4. **Blut und Gore: alles erlaubt, kein Schalter.** „Die Olympiade ist ein brutaler Sport und darf all out gehen.“
   - Tode, Blutspritzer.
   - Theoretisch abgehackte Körperteile, dafür gibt es noch keine Animationen.
5. **Ton:**
   - Ja zu Arena-Geräuschen: Publikum, Treffer, Pfiffe.
   - Bei Highlights geht das Publikum mehr ab. **Heimpublikum ist bevorzugt** (es gibt immer Heim und Gast), relativ klassisch.
   - **Suno-Hymnen beim Einlauf: noch nicht**, für später merken.
6. **Publikum:** siehe Ton. Heim und Gast klassisch.
7. **Einlauf und Ende:** grundsätzlich gut, lohnt aber nur mit genügend Textbausteinen.
   - Die Kommentatoren sollen Zusammenhänge verstehen. Beispiel-Einführung: „Team X, momentan Platz 3, in dieser Disziplin stark gerankt“, „dieser Spieler ist einer der besten der Liga“.
   - Mit Variation.
   - „Auf der Audiospur kann man eine Menge rausholen.“

(Offen aus dem Kommentatoren-Teil: der Name für den Ork. Vorschläge: Gorrak Schädelspalter, Urzog „Eisenkiefer“ Morg, Thrak Zweimal-Tot.)

## Kommentatoren: Entscheidungen und Kosten (09.12.)

- **Ork-Kommentator: Gorrak Schädelspalter.**
  - Duo 1: Gorrak Schädelspalter + Silas Velvet.
  - Duo 2: Vex Nightshade + Brutus Bonecrack.
- **Spezialzeilen** (dritter Titel, Derby, Revanche, Comeback): „richtig nice“.
- **Stimme:** Chris weiß aus eigener Erfahrung (Moosgrab-Erzähler mit Hintergrundmusik), dass es menschlich klingen kann.
  - Suno ist inzwischen bei Downloads limitiert, kein Weg.
  - **Es muss komplett über den PM per API laufen, Chris darf nichts von Hand machen.**
  - Chris ist bereit zu zahlen, muss aber die Kosten kennen. Vorbild: wie NBA 2K und FIFA kommentieren.
- **Kostenschätzung PM (Stand Drittquellen 12/2026, vor dem Kauf auf elevenlabs.io prüfen):**
  - Bedarf: ca. 3.600 Zeilen × ca. 100 Zeichen ≈ 360k Zeichen, Namensrufe ca. 20k, Neuversuche ca. 30 %, zusammen **ca. 500k Zeichen**.
  - **ElevenLabs Pro (99 $/Monat, 600k Credits): ein Monat reicht**, danach kündigen.
  - Alternative Creator (22 $/Monat, 121k): ca. 4–5 Monate, kostet am Ende ähnlich viel, dauert länger.
  - Die kommerzielle Lizenz ist ab Starter enthalten.
  - Chris' einziger Handgriff: Abo buchen und den Schlüssel einmal ins sichere Formular eintragen (`request_credential`).

## Block 7: Die 20 Disziplinen (09.12.)

### Gruppe A: Kampf

1. **TDM:** Vorbild Teamfight Manager; Respawn, Rollen und Persönlichkeiten sichtbar.
   - **Zweite Variante: Last Team Standing** (ohne Respawn).
   - King of the Hill passt eher zu Battlefield.
2. **Mini-DM:** kleine Duelle 1v1 oder 2v2 in einer Grube mit Fallen. Wer hineingestoßen wird, nimmt Schaden.
   - Fallen nicht nur am Rand. **Vorbild Robot Wars** (die Sendung mit den kämpfenden Robotern): Hindernisse und Fallen, die **von sich aus angreifen**, sobald man in die Nähe kommt.
   - **Käfigkampf (schrumpfender Ring): nein.** Die Spieler suchen sich ohnehin, und Fernkämpfer würden benachteiligt. Zweite Variante noch offen.
   - **Heiler können immer auch normal angreifen**, sie sind nur keine Top-Kämpfer. Kein Heiler ist irgendwo nutzlos; das beim Taggen beachten.
3. **Fechten:** sichtbares Vor und Zurück auf der Planche, Finten, Ausweichen, echte Treffer mit Blut.
   - Dreck: Tritte, Sand in die Augen, Stoßen außerhalb der Bahn, mit Schiedsrichter-Verwarnungen.
   - **Zweite Variante nach Vorbild Nidhogg:** Man kämpft sich durch mehrere Areale.
     - Ein Treffer tötet, der Getroffene respawnt.
     - Man muss den Gegner mehrfach (ca. 3×) zurückdrängen und kann über ihn hinwegspringen.
     - Wer in die gegnerische Base kommt, gewinnt.
4. **Breaking (Folter):** Schmerz zufügen, aushalten, wechseln, bis einer aufgibt (Tag-Team, Gauntlet). Sichtbar sein sollen:
   - Folterwerkzeuge, Reaktionen der Opfer, ein Publikum, das mitleidet oder johlt.
   - **Optisch komplett offen, darf wirklich brutal werden**, Blut spritzt.
   - Abgehackte Körperteile pro Charakter wären zu teuer.
5. **Battlefield:** **Vorherrschaft / Domination** wie Unreal Tournament Double Domination, Overwatch, Dawn of War. Das aktuelle Konzept hat 5 Punkte.
   - Allein auf einem neutralen Punkt nimmt man ihn ein. Steht ein Gegner mit darauf, nimmt keiner ein.
   - Ein eigener Punkt bleibt eigen, solange man darauf steht; der Gegner muss einen erst töten.
   - Ein gegnerischer Punkt wird erst neutral gemacht, dann eingenommen.
   - **Zweite Variante:** Capture the Flag (oder King of the Hill).
   - Solo-Variante noch offen.

## Kommentatoren: Aufteilung und Neuberechnung (09.12.)

- **Chris' Vorschlag:** **beide Duos, aber fest Disziplinen zugewiesen** (10 Disziplinen Duo A, 10 Duo B). So gibt es Abwechslung, ohne alles doppelt zu vertonen.
  - Alternative: nur ein Duo, Vex Nightshade + Silas Velvet. Brutus könnte langweiliger sein; offen.
- **Jeder der 4 spricht jeden Namen.**
- **Qualität:** **Es darf nicht aus Einzelwörtern zusammengesetzt sein** („klingt hingeschissen“). Maßstab NBA 2K, „wie aus einem Guss“.
  - PM-Lösung: nur ganze Sätze. Namen höchstens als eigener Ruf am Satzanfang oder -ende, mit Pause, wie bei FIFA. Viele Sätze kommen ganz ohne Namen aus.
- **Neuberechnung PM** (Preise Drittquellen, vor Kauf prüfen; ca. 90 Zeichen je Zeile, +30 % Reserve):
  - **Je Disziplin (Beispiel Basketball, voll):** ca. 25 Ereignistypen × (10 Ansagen + 6 Antworten) + 30 Disziplin-Intro und -Ende ≈ 430 Zeilen ≈ **50k Zeichen**.
  - **Allgemein je Duo** (Pre-Show: Tabellenplatz, Form, Star, Derby, Heim/Gast; Verletzung, Foul, Schiri, Revanche usw.): ca. 520 Zeilen, für 2 Duos ≈ **120k Zeichen**.
  - **Namen:** 4 Stimmen × ca. 330 Namen (300 aktive Spieler + 32 Teams) × 2 Betonungen ≈ **40k Zeichen**.
  - **Stufe „voll“** (20 × 50k + 120k + 40k ≈ 1,16 Mio.): 1 Monat Scale (299 $) oder 2 Monate Pro (198 $).
  - **Stufe „Basis“** (ca. 200 Zeilen je Disziplin, ≈ 680k): ca. 1 Monat Pro + kleiner Zukauf, ≈ 100–120 $.
  - **Eine Disziplin voll inkl. Pre-Show** passt in **1 Monat Creator (22 $)**.
  - Die Duo-Aufteilung halbiert die Disziplin-Zeilen gegenüber „alle 4 sprechen alles“.
- **Stimmtest im 6-$-Starter-Monat:** 4 Stimmen, kurze Basketball-Sequenz mit Namensruf. Prüft, ob es aus einem Guss klingt, dazu Deutsch gegen Englisch.

- **Nachtrag Gruppe A:**
  - **Battlefield Solo = Duell um einen Punkt:** Jeder steht an einem Punkt, wer ihn hält bzw. gewinnt, punktet.
  - Mini-DM, zweite Variante: weiter offen.

### Gruppe B: Ballsport und Schläger

6. **Basketball:**
   - **Teamspiel** in verschiedenen Größen (6v6, 5v5, 2v2 …).
   - **Dreier-Shootout.**
   - **Streetball 1v1** als Solo-Variante: „passt, wunderschön“.
   - **Dreck, gern alles:** Bodychecks, Steals, Screens, Fouls.
   - „Brennen“ muss nicht sein, aber **On-Fire-Icon** wie in NBA 2K.
7. **Football:**
   - **Normal:** wie Mutant League Football, späte Hits, Tackles mit Anlauf. Chris kennt sich mit Football nicht aus und ist offen für echte Spielzüge: „Hauptsache, es sieht cool und realistisch aus.“
   - **Zweite Variante wie Mean Ugly Dirty Sports:** verschiedene Arenen mit Gefahren, an denen Spieler sich verletzen können, z. B. **Wasser mit einer Kreatur vor der Endzone**.
     - Chris hat das schon einmal erzählt; Fundstelle in `docs/design` am Samstag suchen.
     - Offen: ersetzt diese Variante Goal-Line-Stand oder kommt sie als dritte dazu.
8. **Hockey:** passt. Checks gegen die Bande, **echte Eishockey-Schlägereien** (Handschuhe fallen, Prügelei, Strafbank): „Genau, sowas will ich.“
9. **Tennis:** Einzel als Solo-Variante, Doppel als Team-Variante.
   - Offen: Aufteilung bei 5v5 bzw. 3v3 (PM schlägt eine Paarung vor).
   - In der Team-Variante wird aufsummiert (z. B. gewonnene Sätze bzw. Spiele).
   - Dreck: zerschmetterte Schläger, Beschimpfungen; **Schläger werfen** als Asset.

- **Kommentatoren, Haupt-Duo (09.12.):** Chris ist unsicher, ob Brutus als Gegenpart zu Vex zu langweilig ist. Vex wäre die Hauptkommentatorin, Brutus der gutmütige, ruhige Part.
  - **PM-Empfehlung: zuerst Gorrak + Silas.**
    - Zwei sehr verschiedene, gut unterscheidbare Stimmen.
    - Silas als Showmaster führt (Namen, Ansagen, Sponsoren-Werbung als Running Gag).
    - Gorrak liefert die Gewalt-Expertise. Passt zu den Kampf-Disziplinen und zum Pilot TDM.
    - Sarkasmus (Vex) ist für Text und Sprachsynthese am schwersten zu treffen. Deshalb Vex + Brutus als zweites Duo, wenn der Stimmtest zeigt, dass Ironie trägt.
  - **Brutus aufwerten:** Er wird der Statistik- und Herz-Typ, mit Rekorden, „sein dritter Titel“ und Karrieren. Er ist rührselig, weint bei Verletzungen und nennt alle „mein Freund“. Damit hat er eine Funktion, die die Kommentare ohnehin brauchen.
  - Entscheidung durch Chris offen.
  - **Entscheidung Chris (09.12.): Haupt-Duo Gorrak + Silas.** Mit ihnen startet der Stimmtest. Sie bekommen 10 Disziplinen (Zuteilung offen), Vex + Brutus später.
    - Running Gags: Silas mit Sponsoren-Werbung und anderen Verweisen. **Gorrak ist ein Altveteran**, der ständig von früher erzählt, als er selbst in der Arena stand.
  - **Preis-Leistung ist das Wichtigste**, kein Geld für die teuersten Sprecher.
    - Günstigere Anbieter laut Herstellerseiten (ungeprüft): Inworld TTS ca. 5–10 $ je 1 Mio. Zeichen; Fish Audio als Pay-as-you-go; ElevenLabs-API ca. 50 $ je 1 Mio. Zeichen.
    - Damit würde die volle Bibliothek (ca. 1,16 Mio. Zeichen) bei Inworld bzw. Fish nur einen Bruchteil kosten.
    - **Stimmtest als Blindvergleich:** dieselben Zeilen mit ElevenLabs, Fish Audio und Inworld. Chris wählt nach Gehör, die deutsche Qualität ist ungeprüft.

### Gruppe C: Rennen und Parcours (09.12.)

10. **Spurt:** passt.
    - Ellbogen in der Kurve, umgetretene Hürden, die dem Hintermann vor die Füße fallen, Beinstellen.
    - Varianten Hürden, Hatz und HYROX bleiben.
11. **Staffel:** Rempeln auf der Bahn, Stabübergaben stören, dem Gegner den Stab aus der Hand schlagen: gut.
    - **Hindernis-Staffel: nein.** Hürden gibt es schon beim Spurt.
    - **Die Staffel muss etwas anderes bieten.** Zweite Variante offen, neue Idee nötig.
12. **Time Trial: ist ein Lauf.**
    - Ausscheidungsrennen: nein, das ist schon die Hatz.
    - Zweite Variante offen, später überlegen.
13. **Takeshi:** Wellenstarts gegen den Klumpen, **Vierergruppen gegeneinander**.
    - Hindernisse wie bei Wipeout; andere vom Hindernis zu stoßen ist erlaubt.
    - **Zweite Variante: K.-o.-Parcours** über mehrere Runden. Passt, Takeshi ist ohnehin so etwas.
14. **Climbing:** echte Kletteranimationen.
    - Dreck: auf die Finger treten, Steine runterwerfen, Seil kappen („böse, ja“).
    - **Varianten:** Speed-Duell Kopf an Kopf an der Wand; Lead (wer am höchsten kommt).

- **Stimmen-Recherche (09.12., Blogs und Bestenlisten, nicht unabhängig geprüft):**
  - **Artificial Analysis Speech Arena:** Blindtests mit Elo-Wertung. Die Spitze wechselt je nach Stand: ElevenLabs v4, Qwen-Audio 3.1, Cartesia Sonic 3.6, Fish Audio Drama 3 (bestes offenes Modell).
  - **Deutsch:** ElevenLabs gilt in deutschen Tests meist als natürlichste Wahl. Cartesia und Google Gemini TTS liegen international teils gleichauf.
  - Fish Audio gilt als Preis-Leistungs-Tipp (Plus ca. 11 $/Monat). Zu Inworld gibt es keine deutschen Tests.
  - Kostenlos bzw. offline: Piper (eher einfach); Google Cloud TTS mit großem Gratis-Kontingent.
  - **Plan Blind-Hörtest:**
    - Kandidaten: ElevenLabs, Cartesia, Fish Audio, Google Gemini TTS, dazu ein lokales offenes Modell als 0-€-Basis.
    - Dieselben Gorrak- und Silas-Zeilen, Deutsch und Englisch.
    - Als Hörseite (Artifact) mit verdeckten Namen.
    - Chris muss nur Gratis-Konten anlegen und die Schlüssel ins sichere Formular eintragen.

### Gruppe D: Kraft, Bühne und Kopf (09.12.)

15. **Gewichtheben: Strongman statt nur Gewichte heben**, ausdrücklich gewollt.
    - Die Sandsack-Idee bleibt. Vorbild **Physical 100**: verschiedene Bereiche, Sandsäcke über Hindernisse von A nach B tragen u. Ä.
    - Dreck nach PM-Vorschlag: heimlich Gewicht auflegen, Kreide sabotieren, beim Heben anrempeln.
16. **Wettessen:** Die Speisen müssen **sichtbar** sein: Assets, die Leute haben das Essen vor sich, **das Essen bewegt sich** (lebende Würmer, Maden, Trollfüße).
    - Würgen und Platzen gehören dazu.
    - **Zweite Variante „Höllenschärfe“:** Ausdauer-Duell, jede Runde schärfer. „Kann man mal machen.“
17. **Eiskunstlauf:** okay, mal Duo, mal Solo.
    - Wichtig: **Man selbst und der Gegner sind gleichzeitig auf dem Eis**, damit es Interaktion und Kollisionen gibt.
    - Dreck: Kufen-Attacken, Sabotage (Tonya Harding), bestechliche Punktrichter.
18. **Showcase:** Talentshow mit Jury. Singen oder sonst etwas, alles ist möglich.
    - Buhrufe, Tomatenwürfe, **Unterhosen auf die Bühne, wenn es richtig gut war**, sabotierte Bühnentechnik.
    - Am Ende Buzzer (weiter oder raus) **oder** Jury-Wertung 1–10.
19. **I Spy:** Suchspiel im Wimmelbild, man löst einen **Mystery-Fall** und bekommt Punkte.
    - **Verstecke brauchen verschiedene Attribute:** Intelligenz für Rätsel, Power zum Tür-Eintreten usw.
    - **Awareness und Intelligenz entscheiden, welches Hindernis man angeht.** Ein Dummer müht sich zu lange am Rätsel ab, statt einfach die Tür einzutreten. Das fließt über die Stats ein.
20. **Schach:** von Chris noch nicht beantwortet. PM-Vorschlag: Dreck (Figuren klauen, Uhr manipulieren, Brett umwerfen), zweite Variante **Schachboxen**.

- **Stimmtest (Chris 09.12.: „mach das mal“):** Blind-Hörtest mit Gorrak- und Silas-Sprüchen.
  - **Nie Passwörter teilen.** Für Anbieter-Tests legt Chris ein Gratis-Konto an und trägt den API-Schlüssel ins sichere Formular ein (`request_credential`).
  - Ohne Anmeldung: lokale offene Modelle im Container als 0-€-Basis.

## Stimmtest, Ergebnisse (09.12. abends)

- **ElevenLabs:** Der Schlüssel war eingetragen, aber das Gratis-Konto wurde sofort gesperrt („unusual activity“, Cloud-Proxy). Eigene Stimmen und Bibliotheksstimmen (z. B. „Roderich“, Chris' Tipp für Gorrak) gehen per API nur im bezahlten Abo (Starter 6 $). Verbraucht: 0 Zeichen.
- **Fish Audio:** Die freien Modelle `s2.1-pro-free` und `s3-pro-free` funktionieren über die API ohne Guthaben. Hörseite: https://claude.ai/artifact/P7vNnnPaE92AY1TeuLMDBY (Skripte im Scratchpad `stimmtest/`).
  - **Gorrak: Favorit Stimme 2 = Fish-Bibliotheksstimme „Orc Warlock“** (`f389411d1f424002b029075e2d9925a5`), Modell S3 Pro. Chris: „schon mega“.
  - **Silas:** bisher bestes ist Stimme 7 = „Dramatischer Antagonist“ (deutsch, `bc6bcdf0c25e438d8e0b3746341a6f01`, S3). Klingt aber nicht nach untotem, übertriebenem Showmaster. Runde 3 (Silas 10–16): Zirkusdirektoren, Showmaster, Vampire sowie Stimme 7 mit Gefühls-Markern.
- **„Free“ bei Fish:** laut Doku 0 $ unter Fair-Use, gedacht für Test, Prototyp und Entwicklung.
  - Keine Garantie für Latenz und Verfügbarkeit; Gleichzeitigkeit nach Tarif begrenzt (429 → später erneut versuchen).
  - **Kommerzielle Nutzung des freien Endpunkts ist nicht eindeutig geregelt.** Vor einer Veröffentlichung die AGB prüfen bzw. das Bezahlmodell nutzen.
  - **Bibliotheksstimmen sind von Nutzern hochgeladen.** Für das fertige Spiel eine eigene Stimme anlegen, keine Promi- oder Figuren-Klone.
- **Stand 09.12. spät:**
  - Gorrak bleibt bei **Stimme 2 (Orc Warlock)**. Silas 9 („Rubilax“, deutsch, `12a8291411d24cc9966c2a0ec31e8e54`) „könnte auch für den Ork passen“, 2 ist aber besser.
  - **Silas: neuer Favorit Stimme 15** = „Dramatischer Antagonist“ **mit Gefühls-Markern** `(excited) (theatrical)`, `(sarcastic)`, `(sad)` im Text (S3 versteht sie). Trifft aber den „untoten, krassen, evtl. nervigen Game-Master“ noch nicht.
  - Runde 4 auf der Hörseite: Gorrak 10–15 (Troll, Oger, Haudegen), Silas 17–23 (schrille Showtypen, alle mit Markern).
  - **Chris: „wenn es fürs Erste free ist, können wir einiges damit generieren“.** Plan: Die ganze Bibliothek kostenlos mit `s3-pro-free` erzeugen, sobald Stimmen und Texte stehen. In Schüben (Fair Use, keine Nacht-Massenläufe), mit Protokoll; die Dateien liegen dauerhaft bei uns.

## Nachträge 09.–12.12.

- **Stimmen (Fish, `s3-pro-free`):**
  - **Silas: Favorit Stimme 21 = „Old Goblin“** (`f7af7c05cc6042d8a8f90be8bb233044`) mit Gefühls-Markern, vor Stimme 17.
  - Stimme 17 („Cackling Character Voice“, `63ec10d7424b4cc9a3ce87af53d01161`) „klingt wie die Katze aus Dungeon Crawler Carl“.
  - **Stimme 19 („Classic Radio DJ“, `b6cd2532e0664256b56f776ccda2bcf9`) ist perfekt für Werbespots** und wird damit die Stimme der Sponsoren-Werbung.
  - Chris: „Können wir dann damit was bauen und probieren?“
  - Fish-Preise laut Chris' Konto (12/2026): `s3-pro-free` 0 $, `s3-pro` 15 $ je 1 Mio. UTF-8-Bytes, `drama-3` 10 $ (Einführungspreis, sonst 50 $). `s1` wird am 31.12.2026 eingestellt. Gleichzeitigkeit im Nutzungstarif: 5.
- **Trio Infernale statt zwei Duos (Chris):** drei Kommentatoren für **alle** Disziplinen: Gorrak, Silas, Vex.
  - Ein Hauptkommentator, die anderen sind Color Commentators, jeder mit eigenen Sprüchen in seine Richtung.
  - Die Anteile wechseln je Disziplin: Gorrak mehr in Kampf-Disziplinen, Silas mehr bei Showcase u. Ä., Vex z. B. beim Fechten.
  - Teils reden alle drei, teils nur einer. Disziplinen werden nicht mehr zwischen den Duos aufgeteilt. Brutus entfällt vorerst.
- **Samstag-Reihenfolge (Chris):** **zuerst das Interview fertig machen, bevor irgendetwas Konzeptionelles gebaut wird.**
  - Erlaubt vorab: Bugfixes, grundlegende Fixes ohne neue Features, den Wächter aufbauen.
  - Nicht mit 100 Agenten.
  - Konzeptionelles erst nach Chris' Feedback zum Interview.
  - „Ich hoffe, dass du die Nachrichten hier alle durchliest, bevor du dann loslegst.“

## 12.12. abends

- **Schach (Block 7, Nr. 20):**
  - Geklaute Figuren, manipulierte Uhr, umgeworfenes Brett sind Chris zu extrem bzw. „schwierig“.
  - Beim Speedschach sieht er Dreck am ehesten darin, die Uhr zu manipulieren, sie maximal herauszuzögern oder den Gegner abzulenken, damit er das Drücken vergisst.
  - **Schachboxen: „nicht meins“.** **Fable soll überlegen**, was man mit Zeit-Schach sonst machen kann und welche zweite Variante passt.
- **Ramonas Idee:** Jedes Kommentatoren-Duo besteht aus einem Mann und einer Frau. Entweder wird Silas eine untote Showmasterin oder Gorrak eine Ork-Veteranin.
  - Chris will Samples des vierten Kommentators (Brutus) hören. Vielleicht doch zwei Duos zu je 10 Disziplinen.
  - Casting-Seite 2: https://claude.ai/artifact/DSjRkN34FnxSoCEwsmgts6 mit Referenzen (Gorrak, Silas, Werbesprecher), 5× Vex, 3× Brutus, 2× Orkin, 3× Showmasterin.
- **Freigabe Chris:** Die 12 Positionen ohne Neukonzept und ohne Interview sollen auf die Liste und ab sofort abgearbeitet werden. Welle 1 läuft: Kapitän, Sponsoren-Sterne, Steuerleiste.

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

## Kommentatoren, Casting 2 (12.12.)

- **Vex: Favorit Stimme 4 = Fish-Bibliotheksstimme „Witch“** (britisch, edel; `d056e4cabd094165b66a1acd65e00cc0`, S3, Sarkasmus-Marker).
- **Brutus ist raus.** „gefällt mir nicht … den brauchen wir nicht.“
- Ramonas Idee (je Duo ein Mann und eine Frau) gefällt. Chris überlegt laut:
  - Silas weiblich zusammen mit dem Ork, oder
  - **Gorrak + Vex als ein Duo** und Silas vorerst weglassen, „weil der einfach nur so Wortwitze macht“.
  - Chris: „Ich mag den Sarkasmus von ihr, so Deadpool-mäßige Sprüche wäre richtig geil. Und dann noch so ein verbitterter alter Orkkrieger, der immer seine Geschichten erzählt und auch ein bisschen mehr aggro drauf ist.“
- **PM-Vorschlag** (offen, bis Chris bestätigt):
  - **In der Kabine Gorrak + Vex** für alle 20 Disziplinen: Mann und Frau, Aggro-Veteran und Sarkasmus.
  - **Silas wird Hallensprecher bzw. Showmaster in der Arena** statt Kommentator. Er macht Einlauf, Siegerehrung, Sponsoren-Ansagen (die Spots spricht der Werbesprecher) und moderiert Show-Disziplinen (Showcase, Wettessen, Takeshi) vor Ort.
  - Damit braucht Silas keinen Partner, und nichts wird doppelt vertont.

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
