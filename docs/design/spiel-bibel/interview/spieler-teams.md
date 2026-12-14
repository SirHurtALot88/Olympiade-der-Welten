# Interview: Block 2 Spieler und Stars, Block 5 Teams, Welt, Lore

Teil des Interview-Rohmaterials (Chris' Antworten wörtlich), am 14.12. aus `docs/design/spiel-bibel-interview.md` aufgeteilt; Inhalt unverändert. Neue Antworten unten an die passende Themen-Datei anhängen, nichts löschen. Verzeichnis: `docs/design/spiel-bibel-interview.md`.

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

