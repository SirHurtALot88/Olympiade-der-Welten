# Spiel-Bibel: Olympiade der Welten

Stand 12.12. (Alter, Wirtschaft und Grundsatz „keine Hardcaps“: 20.12. nachgezogen), **von Chris am 12.12. durchgesehen** (Kern bestätigt; Kommentatoren-Stimmen seit 12.12. fest). Verdichtet aus `docs/design/spiel-bibel-interview.md`, das Chris' Antworten wörtlich enthält; im Zweifel gilt das Interview. Pflichtlektüre für jeden Konzept-, Design- und Disziplin-Auftrag. Bugfixes und kleine Teilaufträge brauchen sie nicht.

## Kern

1. Olympiade der Welten ist ein **Dark-Fantasy-Sportmanager mit Auto-Battling**. Du führst ein Team aus Kämpfern und Kreaturen durch Ligen mit 20 dreckigen Disziplinen: aufstellen, trainieren, kaufen, verkaufen. Die Spiele laufen von selbst.
2. **Was man sieht, ist, was berechnet wird.** Jede Disziplin ist eine echte Simulation, in der Figuren laufen, rempeln, kämpfen und dabei ihre Rolle und Persönlichkeit zeigen. Vorbild ist Teamfight Manager, der Ton kommt von Blood Bowl und Mean Ugly Dirty Sports.
3. **Dreckiger Sport mit schwarzem Humor:** Rempler, Fouls, Verletzungen, Revanche, Schiedsrichter, Bestechung und Doping. Brutal und blutig, aber ohne Permatod.
4. **Teams und Spieler haben Identität und Geschichte:** Rivalitäten, Stars, Legenden, Zero to Hero. Die KI spielt nach denselben Regeln und mit derselben Information wie der Mensch.
5. **Entscheiden statt Mikromanagement:** wenige, wirksame Entscheidungen, kein No-Brainer-Knopf. Eine Saison dauert etwa drei Stunden, das Saisonende mit Transfers ist der Höhepunkt.

## Grundsatz: keine harten Deckel (Chris, 20.12.)

- **Keine Hardcaps.** Chris mag keine Kappen nach dem Muster „so ist das halt, das ist das Maximum“. Alles ist dynamisch und über **Bremsen und Boosts** zu einem runden System ausbalanciert. Das gilt für Training, Entwicklung, Wirtschaft, Draft und Transfers.
- **Ausreißer sind gewollt.** Wie im Football Manager gibt es wenige Wunderkinder, die explodieren, und andere, die als Wunderkind starten und nur ordentlich werden. Nicht jeder Spieler erreicht in seiner Karriere sein Potenzial.
- **Jedes neue Spiel entwickelt sich anders.** Die Teams picken nicht jedes Mal dieselben Leute, auch der Draft hat Variation; die Welt wandelt sich von Spiel zu Spiel. Variation darf in Tests und Messungen nicht weggeglättet werden.
- **Messen heißt Gleichgewicht prüfen, nicht deckeln.** Zielkorridore (z. B. Liga-Schnitt der Entwicklung) werden über weiche Bremsen erreicht; ein fester Deckel ist höchstens eine Übergangslösung.

## App-Vision

- Später kommt zusätzlich zum Browser eine **Desktop-App mit Electron**. Der Browser bleibt, beide nutzen denselben Server. Das kommt erst nach der Wirtschaft.

## Gattung, Vorbilder, Ton

- **Gattung:** „wie ein Football-Manager in brutal, mit Multiplayer, mit Auto-Battling“. Eigener Stil, Dark Fantasy, eigene Optik.
- **Vorbilder:**
  - Teamfight Manager: Kämpfe, Rollen, kurze Matches.
  - Mean Ugly Dirty Sports und Blood Bowl: Dreck, Arenen mit Gefahren, Humor.
  - Football Manager: Zero to Hero, Karrieren, Inbox.
  - **Formel 1: moderne Übertragung und Einblendungen** (Platzierung, Abstände, UI).
  - NBA 2K und FIFA: Kommentar.
  - Pro Cycling Manager: Streckenübersicht für Renndisziplinen (Time Trial u. Ä.).
  - Robot Wars: Fallen, die angreifen.
  - Physical 100: Strongman-Stationen.
  - Nidhogg: Fecht-Variante.
- **Rahmen:** Gladiatoren der modernen Zeit. In der Zukunft ist das die beliebteste Sportart überhaupt. Stars verdienen Millionen und führen ein Leben, das sie sonst nie hätten.
- **Tabu ist nur der Standard: kein Rassismus u. Ä.** Humor und Brutalität sollen trotzdem voll rauskommen.
- **Ton: brutal mit schwarzem Humor.** Gut sind Blood Bowl, Deadpool, South Park. Nicht gewollt: flacher Humor, Boomer-Humor, alte Männersprüche. Witze müssen zum echten Ereignis passen und dürfen sich nicht wiederholen.
- **Gewalt: alles erlaubt, kein Schalter.** Blut, brutale Tode passend zum Charakter, Folter beim Breaking. TDM-Tote respawnen. **Kein Permatod.** Eine Verletzung wiegt schwerer als ein Tod, weil der Spieler ausfällt.
- **Gesinnung:** grob wie die D&D-Achse, ablesbar an Rassen und Klassen (Golden Gladiators rechtschaffen gut, Hell Raisers chaotisch böse). Trotzdem ist alles Grauzone, jedes Team hat seine Berechtigung, auch die, böse zu sein.

## Jede Disziplin muss bestehen (Kontakt-Check)

Ein Konzept, das eine dieser Fragen mit Nein beantwortet, wird Chris nicht vorgelegt.

1. **Bild = Wertung:** Entscheidet das sichtbare Geschehen das Ergebnis, und nicht ein vorab gerechneter Wert, der nur nachgespielt wird?
2. **Kontakt bzw. Dreck:** Wird gerempelt, geschubst, getroffen, geblockt oder sabotiert, passend zur Sportart? Nebeneinanderherlaufen reicht nicht.
   - Es ist ein Kontaktsport, aber nicht jede Disziplin braucht Körperkontakt (z. B. Speedschach).
   - Dort wird anders dreckig gespielt (Uhr herauszögern, ablenken). Dreckig spielen kann man immer, muss man aber nicht.
3. **Rollen sichtbar:** Erkennt man Nahkampf, Fernkampf, Magie und Heiler an Waffe und Verhalten? Das ist vor allem bei Teamkampf-Disziplinen Pflicht, bei Einzelduellen nur, wo es passt.
   - Rollen und Waffen werden per Bildsichtung als feste Spielerfelder gepflegt.
   - Heiler können immer auch angreifen.
4. **Persönlichkeit sichtbar:** Zeigt sich der Charakter (Slots, Attribute, Traits, Persönlichkeit) im Verhalten?
   - Wen greife ich an: Schwache picken, den Boss fordern, Revanche nehmen.
   - Wie riskant spiele ich: relentless und reckless Tanks, vorsichtige Typen.
   - Wen schütze ich: Tanks decken Heiler.
5. **Dreck mit Folgen:** Gibt es Fouls mit Schiedsrichter-Reaktion, und Verletzungen im Verhältnis zur Sportart (auch ohne Gegnereinwirkung)?
6. **Spannung:** Gibt es knappe Momente und Comebacks, statt dass die Besten vorwegrennen und man zum Ende skippt?
7. **Dauer:** 3 bis 5 Minuten. Das Zuschauen lohnt sich, ohne sich zu ziehen. Lieber kürzere Abschnitte (Best-of) als Leerlauf, keine Zeitlupe.
   - Chris will lieber 3–5 Minuten und **spult bei Bedarf schneller** (Vorlauf).
   - Spult er zu oft, wird nachjustiert, z. B. mit kürzeren Varianten von 1–2 Minuten.
8. **Varianten:** Mindestens zwei klar verschiedene Varianten. Über die Varianten hinweg gibt es Team- und Solo-Wertung. Ergibt Solo keinen Sinn, kommt eine dritte Variante dazu (Basketball: Streetball 1v1).
9. **Mehrere Wege zum Erfolg:** Primär- und Nebenweg über verschiedene Attribute, Eignungsmatrix unangetastet.

## Arena als Sportübertragung

- **Sie fühlt sich an wie eine moderne Sportübertragung (vor allem Formel 1, dazu NBA 2K).** Keine Zufallszahlen über den Köpfen. Stand, Position, Zeit und Rückstand stehen in Tabellen bzw. Einblendungen.
  - Man weiß immer, wo man steht.
  - Das heutige HUD mit Bandbreite, Über- oder Unterperformance und PP ist gut.
- **Kamera:**
  - Regie-Modus, der automatisch zur Action schneidet und bei Verletzung, krassem Play oder knappem Ende zoomt. **Die Kameraführung folgt immer einer guten, nachvollziehbaren Logik.**
  - Freier Modus: Klick auf einen Spieler, die Kamera folgt.
  - Streckenleiste anklickbar.
- **2,5D bzw. isometrisch als Ziel, sehr wichtig.** Bodenebene, Figuren nebeneinander statt übereinander, gekachelte Kulissen, Kamera folgt. Keine Einzel-Bitmap als Feld, außer bei Suchbild-Disziplinen.
  - **ALLE 20 Disziplinen laufen in diesem Look, nicht nur Neues** (Chris, 12.12.: „nicht nur alles was neu bestellt wird! ALLE disziplinen müssen in dem look laufen!“). Hintergründe, Kulissen und Assets werden dafür (neu) bestellt.
  - **Keine Altlasten mehr:** Disziplinen, in denen optisch nichts passiert (z. B. das heutige Gewichtheben), werden komplett neu gebaut, nicht geflickt.
- **Ton:**
  - Publikum, Treffer, Pfiffe; das Heimpublikum ist lauter, bei Highlights geht es ab.
  - Kommentatoren mit Stimme.
  - Team-Hymnen später.
- **Einlauf und Ende:** nur mit genug Kommentar-Material (Tabellenplatz, Form, Stars, Rivalität), mit Variation.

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
- **Alter gibt es** (Chris, 18.12., ersetzt „Kein Alter“; Konzept `/mnt/project-files/alter/konzept.md`, Stempel `alterRegel`). Wachstum etwa 18 bis 23, Hochphase 24 bis 29, ab etwa 30 Abbau, Ende zwischen 32 und 40; Ausnahmen in beide Richtungen (früher Peak, Spätzünder). Alterung je Rasse und Karriereende nach Leistung kommen noch; die Rasse verschiebt nur die Tendenz des Verlaufs, nicht Marktwert oder Vertragslänge. Spieler gehen weiter per Transfer, selten mit klarem Etikett: Sabbatical, auch ein Star, der nicht verlängert. Nie die halbe Liga auf einmal.
- **Spielerakte:** Verlauf der großen Ereignisse (verweigerte Wünsche, Gehaltsforderungen, Titel). Spieler erinnern sich. Legenden melden sich später in der Inbox.

## Teams, Welt, Rivalität

- **Jedes Team hat eine klare Identität, immer.** Last Ride sind Untote, die Hell Raisers Dämonen, die Peaches haben Succubi und „Bad-Bitch-Energy“.
  - Transfers sind nie zufällig, sie spiegeln die Identität.
  - Das Teamprofil wird aus vorhandenen Daten geschrieben: Ratings, Board Confidence, Schwerpunkte, Lieblings- und Hass-Traits, Rassen- und Klassenvorlieben, Logos.
  - Fehlende Rating-Werte Chris vorschlagen.
- **Fester Spielstil, den auch die KI befolgt:** die Giants brutal, die Peaches mit miesen Tricks.
- **Rivalitätenmatrix** (−5 bis +5, gerichtet) als Startwert. Sie ist schon im Code (`lib/rivalries/team-rivalries.ts`); Chris kann sie bei Bedarf neu liefern. Rivalitäten entwickeln sich aus der Geschichte weiter und wirken künftig auch auf dem Feld. **Derbys** gegen Rivalen bekommen mehr Gewicht und Aufmachung.
- **Ligen:** heute 2×16, langfristig eine dritte Liga und bis zu 20 Teams je Liga. Man pickt ein vorhandenes Team, keine selbst erstellten.

## Geld und Märkte (Chris, 20.12., entschieden, noch nicht gebaut)

Fachregel mit allen Zahlen: `docs/regeln/wirtschaftssystem-welt.md`. Vorbild ist der Football Manager.

- **Die Welt hat ein geschlossenes Geldsystem.** Jeder Klub hat einen Kontoauszug, die Kasse ist im Profil sichtbar, Geld entsteht nie aus dem Nichts. Die Klubs im Ausland spielen nach denselben Regeln wie unsere.
- **Fünf Kontinente, nach Stärke:** Aurelien, Solmara, wir, Brumeval, Vesperia. **Keine harten Kappen:** das Gleichgewicht kommt aus Gehaltsbudget, Krediten und Preisen. Kader 10 bis 16, überall.
- **Verträge:** Vertragsende ist ablösefrei (nur der erste Draft-Vertrag bringt am Ende noch Wert). Der Käufer übernimmt den Vertrag ab dem Wechsel, der Verkäufer zahlt nichts mehr. Eine Auflösung kostet eine verhandelte Abfindung. Handgeld ist nach Marktwert gestaffelt: gute Spieler schlagen viel heraus, wenn sie ablösefrei sind, billige fast nichts.
- **Ablöse und Erlös:** höchstens drei Raten, ein Drittel gilt sofort und kommt vom Transferbudget; Raten kosten Aufpreis. Vom Verkaufserlös fließt derselbe Anteil zurück wie bei der Budget-Freigabe des Vorstands.
- **TV-Geld ist Sponsorengeld.** Höchstens ein Spieler je Team ist unverkäuflich. Die KI bietet über die ganze Saison verteilt, nicht gebündelt am Anfang oder vor Fensterende.
- **Kredite:** die Bank ist am teuersten, Klubs leihen einander günstiger, die Cash Creators stehen allen offen. Ein Investor rettet nur am Limit. Die KI geht dieselben Wege wie der Mensch: erst den Vorstand um Budget bitten, dann Kredit, dann verkaufen.
- **Gehalt ist dynamisch:** das Grundniveau gilt weltweit, die Forderung je Spieler hängt von seiner Persönlichkeit (gierig oder bescheiden) und vom Reiz des Klubs ab (Prestige gegen Geld), ohne feste Regel und nicht an Marktwert oder Ablöse gekoppelt. Wer bietet, kann den Spieler auch bekommen, es gibt keinen Schutz gegen Schein-Gebote. Kredit-Zinsen lehnen sich an die heutigen an; Cash Creators dürfen auch ins Ausland leihen, ohne leer zu laufen, und unsere Teams behalten eine Notreserve.
- **Offen:** wie stark die Geldkraft der Kontinente auseinanderliegt und wie die Kredit-Vergabe genau läuft (nicht zu komplex). Messung ist vor jedem Scharfschalten Pflicht.

## Dreck-System

- **Schiedsrichter überall**, auch beim Wettessen.
  - Sie sind Charaktere: streng, blind, bestechlich. Wer pfeift, steht vorher in der Einsatzliste.
  - Strafen: Verwarnung, Zeitstrafe, höchstens Platzverweis. Kein Punktabzug in der Disziplin, bisherige Leistung zählt weiter.
- **Liga-Strafen** sind etwas anderes als Vorstands-Strafen:
  - Die Liga darf Geldstrafen gegen Team oder Spieler und Sperren verhängen.
  - Punktabzug in der Tabelle höchstens bei Wiederholungstätern.
  - Der Vorstand straft nie mit Geld.
- **Doping** im Training (schneller entwickeln, mehr Verletzungen) und am Spieltag (Schub).
  - Kontrollen zufällig, Top-Teams etwas häufiger, aber kein Freifahrtschein für Schwache.
  - Aufgeflogene Fälle sind offizielle News mit Strafen.
- **Bestechung** von Schiedsrichtern ist denkbar, nicht jeder ist bestechlich, immer mit Risiko.
- **Stand 12.12.:** Schiedsrichter-Charaktere, Liga-Strafen, Doping und Bestechung gibt es noch nicht. Sie werden als Konzept ausgearbeitet.
- **Verletzungen:**
  - Angreifer und Verteidiger, auch der Angreifer kann sich verletzen.
  - Auch ohne Gegnereinwirkung möglich.
  - Ziel: ein Team etwa alle 3–5 Spieltage, Ausdauer-Verletzungen eingerechnet.
  - **+0,5 PP** für das Verletzen eines Gegners.
- **Revanche** je nach Charakter von Opfer und Täter: kontern, verzeihen oder nachlegen. Steht im Log und im Kommentar.
- **Fair ist eine echte Strategie:** saubere Teams haben Vorteile, Manieren stehen in den Team-Werten.

## Manager, Eingriffe, KI

- **Kein Mikromanagement:** Training gibt eine Richtung vor, der Rest passiert automatisch. Taktisches Tüfteln ist erwünscht (Formkarten, schonen, Einsatz abwägen), aber nie kleinteilig.
- **Während des Spiels 2–3 Eingriffe:** Zuruf, Taktikwechsel, Auswechseln, Auszeit. Sie ändern Verhalten, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht.
- **Einsetzen macht man selbst.** Ein Assistent (optimiert einsetzen bzw. alle einsetzen) ist optional.
- **Schwierigkeitsgrade der KI** sind erwünscht, das Konzept ist offen. Leitplanke: Eine höhere Stufe trifft bessere Entscheidungen (Transfers, Training, Einsatz), bekommt aber nie bessere Zahlen und schummelt nie.
- **Die KI nutzt alle Features wie der Mensch** und sieht beim Scouting nur Bereiche. Upgrades machen auch sie besser.
  - GMs haben Investitionsvorlieben (Scouting, Training, Reha).
  - Ihre Entscheidungen erscheinen nachvollziehbar in den Liga-News (Transfers, Gerüchte, „warum geboostet“).
- **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt, auch in tieferen Ligen.

## Zwischen den Spieltagen

- **3–5 Minuten zu tun, mehr als heute, aber kein Zwang.** Gewollt:
  - Inbox-Ereignisse mit Entscheidung und Gedächtnis.
  - Trainingsereignisse.
  - Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“.
  - Liga-News: Gerüchte, Skandale, Dopingfälle.
  - Kleine Fan-Infos.
  - Ereignisse lassen sich an den GM delegieren.
- **Nicht gewollt:** Pressekonferenzen, Spielergespräche.
- **Gebäude:** wenige, mit Ausbaustufen.
- **Medien:** eine Liga-Zeitung mit schwarzem Humor, nur wenn sie sitzt (echtes Ereignis, passende Disziplin, keine Wiederholung).
- **Saisonende mit Transfers und Statistik ist das Highlight.** Saisonende-Feier ja. Derbys ja. Kein All-Star-Spiel, kein Pokal, kein Deadline Day vorerst.

## Mehrspieler

- Bis zu drei Menschen spielen **gleichzeitig** (Discord), nicht abwechselnd per Brief. Hören alle auf, ist Pause.
- **Duelle Mensch gegen Mensch** bekommen Derby-Aufmachung, Trash-Talk und Kommentar dazu. Man kann die Partie des anderen mitschauen.
- **Technik:**
  - Menschen-Partien werden zuerst gerechnet, die KI-Partien rechnet der Server im Hintergrund, nie länger als 2 Minuten.
  - In einer Konferenzschaltung sieht man andere Partien zur gleichen Spielminute.
  - Danach kann man in jede Begegnung hineinspringen.

## Kommentatoren (Stand 12.12., Stimmen fest)

- **In der Kabine, für alle 20 Disziplinen: Gorrak Schädelspalter + Vex Nightshade**, ein Mann und eine Frau (Ramonas Idee).
  - Gorrak: verbitterter, aggressiver Ork-Altveteran, der immer seine alten Geschichten erzählt („'87 …“).
  - Vex: zynische Dunkelelfe mit Deadpool-Sarkasmus.
  - Die beiden reiben sich aneinander.
- **In der Halle: Silas Velvet** (untoter, schmieriger Showmaster) **und der Radio-DJ** als Hallensprecher, je 10 Disziplinen. Sie machen Einlauf, Siegerehrung, Sponsoren-Ansagen und Werbespots und moderieren Show-Disziplinen vor Ort.
- Brutus ist raus.
- **Text und Stimme:** aus einer einmal erzeugten Bibliothek mit ganzen Sätzen. Namen nur als eigener Ruf, nie Wort für Wort zusammengesetzt. Sperre gegen Wiederholung, Spezialzeilen für dritten Titel, Derby, Revanche und Comeback.
- **Keine laufenden KI-Kosten.** Fish Audio (frei bzw. günstig), Dateien liegen dauerhaft bei uns.
- **Sauberes, idiomatisches Deutsch** (Chris, 12.12.): keine wörtlich übersetzten englischen Wendungen. Negativbeispiel: „Amber trifft. Facecloak fällt. Überraschung: niemand.“ Jede Textbibliothek wird vor dem Vertonen sprachlich geprüft.
- **Stimmen fest** (Fish): Gorrak `f389411d1f424002b029075e2d9925a5` („Orc Warlock“, ohne Filter, Chris 12.12.), Vex `d056e4cabd094165b66a1acd65e00cc0`, Silas `f7af7c05cc6042d8a8f90be8bb233044`, Werbesprecher `b6cd2532e0664256b56f776ccda2bcf9`. Schnelle Ansagen mit Tempo 1,15. Namen: englische im Original, nur nicht-englische (deutsche, fantastische) über einen Sprechtext (Chris, 12.12.).

## Arbeitsweise zu Konzepten

- **Konzepte zuerst:** Fable-Mockup und Erklärung, dann Chris' „bau das“, dann Sonnet baut, dann Chris nimmt ab. **Balancing einmal am Ende**, keine Messläufe zwischendurch.
- Neue Mechaniken laufen bis zum End-Balancing hinter einem Stempel, die Live-Wertung bleibt geschützt.
- **Ein gemeinsamer Kern für alle 20 Disziplinen** (Rollen, Verhalten, Körperkontakt, Dreck, Trefferfeedback) statt 20 Einzellösungen. Pilot ist TDM mit Respawn.
- **Animationen als Baukasten** (Schlag, Schuss/Zauber, Treffer, Niederschlag, Schubsen, Abwehr, Klettern, Steal/Rebound). Nur für aktive Charaktere, in Monatsschüben, jeder Schub mit Kostenschätzung zur Freigabe.

## Version 1.0 ist fertig, wenn

- die Hauptfeatures aus dieser Bibel drin sind,
- alle 20 Disziplinen sauber durchsimuliert werden,
- es keine Abstürze gibt und man per Leertaste durch eine ganze Saison kommt,
- Transfers über mehrere Saisons funktionieren,
- und das Spiel gebalanced bleibt, statt sich selbst kaputtzubalancieren.

## Offen (Chris)

- Zuteilung der Hallensprecher (Silas bzw. Radio-DJ) je Disziplin. Die Stimmen sind seit 12.12. fest (siehe Kommentatoren); der Radio-DJ hat die Stimme „Classic Radio DJ“ (`b6cd2532…`) und das Aussehen des Satyr-Crooners.
- Konzept für die KI-Schwierigkeitsgrade.
