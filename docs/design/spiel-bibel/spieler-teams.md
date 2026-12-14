# Spiel-Bibel: Spieler, Stars, Teams, Rivalität

Teil der Spiel-Bibel, am 14.12. aus `docs/design/spiel-bibel.md` aufgeteilt; Inhalt unverändert. Verzeichnis und Lesehinweis: `docs/design/spiel-bibel.md`. Im Zweifel gilt das Interview (`docs/design/spiel-bibel/interview/`).

## Spieler und Stars

- **Stars brauchen eine Bühne:**
  - Ruhmeshalle und Rekordbuch je Disziplin.
  - Die Welt reagiert: Marktwert, Fans, Sponsoren, Respekt der Gegner.
  - Eigener Auftritt (Einlauf, Jubel, Spotlight), Beinamen durch Erfolge, On-Fire-Icon.
- **Persönlichkeit ist laut:** Verhalten, Sprechblasen-Sprüche und Kommentator-Zeilen.
- **Wohl der Spieler:**
  - Spielzeit, Verhältnis zu GM und Kapitän, Teamerfolg, Verletzungsangst.
  - Gehalt im Vergleich zu Mitspielern und zur Liga. Böse Teams zahlen so im Verhältnis mehr.
- **Beziehungen im Kader:** Freundschaften und Feindschaften mit Wirkung, z. B. schützt ein Aggro-Spieler einen Freund. Teamtaktik im Kleinen: Ein langsamer Läufer tackelt den Gegner, weil hinter ihm ein schneller Kollege kommt.
- **Kein Alter.** Spieler gehen per Transfer. Selten und mit klarem Etikett: Sabbatical, auch ein Star, der nicht verlängert. Nie die halbe Liga auf einmal.
- **Spielerakte:** Verlauf der großen Ereignisse (verweigerte Wünsche, Gehaltsforderungen, Titel). Spieler erinnern sich. Legenden melden sich später in der Inbox.

## Teams, Welt, Rivalität

- **Jedes Team hat eine klare Identität, immer.** Last Ride sind Untote, die Hell Raisers Dämonen, die Peaches haben Succubi und „Bad-Bitch-Energy“.
  - Transfers sind nie zufällig, sie spiegeln die Identität.
  - Das Teamprofil wird aus vorhandenen Daten geschrieben: Ratings, Board Confidence, Schwerpunkte, Lieblings- und Hass-Traits, Rassen- und Klassenvorlieben, Logos.
  - Fehlende Rating-Werte Chris vorschlagen.
- **Fester Spielstil, den auch die KI befolgt:** die Giants brutal, die Peaches mit miesen Tricks.
- **Rivalitätenmatrix** (−5 bis +5, gerichtet) als Startwert. Sie ist schon im Code (`lib/rivalries/team-rivalries.ts`); Chris kann sie bei Bedarf neu liefern. Rivalitäten entwickeln sich aus der Geschichte weiter und wirken künftig auch auf dem Feld. **Derbys** gegen Rivalen bekommen mehr Gewicht und Aufmachung.
- **Ligen:** heute 2×16, langfristig eine dritte Liga und bis zu 20 Teams je Liga. Man pickt ein vorhandenes Team, keine selbst erstellten.

