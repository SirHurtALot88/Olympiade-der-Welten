# Spiel-Bibel: Olympiade der Welten

Stand 24.12. (Kern, Ton und Arena: 12.12., **von Chris am 12.12. durchgesehen**; Disziplin-Maßstab, Spielerleben, Teams, Wirtschaft, Gebäude, Ereignisse und Ziele: am 24.12. an die Entscheide und den Stand auf `main` angeglichen, **noch nicht von Chris durchgesehen**). Verdichtet aus `docs/design/spiel-bibel-interview.md`, das Chris' Antworten wörtlich enthält; bei Widerspruch gilt Chris' neuere Entscheidung, sonst das Interview. „Heute“ heißt gebaut; fast alles Neue gilt nur in neuen Spielen (Regel-Stempel). Pflichtlektüre für jeden Konzept-, Design- und Disziplin-Auftrag. Bugfixes und kleine Teilaufträge brauchen sie nicht.

**Was „gut genug“ heißt, steht mit Zahlen in `docs/design/spiel-ziele-spielbar.md`** („Was heißt spielbar und macht Spaß“). Neue Systeme und jede Messung werden daran gehalten. Zahlen in dieser Bibel sind Richtwerte, die Absicht gilt; wer eine Zahl wörtlich nimmt, hat Chris falsch verstanden (Chris, 20.12.).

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
- **Richtschnur bei Balancing-Detailfragen: Realität bzw. Football Manager** (Chris, 21.12.). Daran annähern und selbst entscheiden, nur große Richtungsfragen gehen an Chris. Keine eigenen Logiken erfinden, wo der FM eine hat.
- **Erst im Rechenmodell messen, dann bauen, dann real messen** (Chris, 21.12.). Standardtest am echten Spiel ist **eine Saison bis Start Saison 2**, mit echtem Draft; längere Läufe nur nach Chris' Ja. Nach jedem Lauf wertet der Koordinator gegen die Ziele aus und schlägt Verbesserungen vor.
- **Messpunkt der Wirtschaft** (Chris, 24.12.): **Vermögen = Kasse + Marktwert + Gebäudewert**, zu Beginn der Folgesaison **nach den Transfers**, gegen den Faktor, auch im Ausland. Das 12-Saisons-Rechenmodell ist Stand 24.12. nicht belastbar und wird erst an echten Läufen geeicht.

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
7. **Dauer:** höchstens 3, eher 2 Minuten (Chris, 26.12.; die älteren Angaben „3 bis 5“ sind überholt). Das Zuschauen lohnt sich, ohne sich zu ziehen. Lieber kürzere Abschnitte (Best-of) als Leerlauf, keine Zeitlupe.
   - Chris will lieber 3–5 Minuten und **spult bei Bedarf schneller** (Vorlauf).
   - Spult er zu oft, wird nachjustiert, z. B. mit kürzeren Varianten von 1–2 Minuten.
8. **Varianten:** Mindestens zwei klar verschiedene Varianten. **Reihenfolge** (Chris, 23.12.): erst alle 20 Disziplinen in **einer** guten Fassung, die zweiten Varianten danach. Über die Varianten hinweg gibt es Team- und Solo-Wertung. Ergibt Solo keinen Sinn, kommt eine dritte Variante dazu (Basketball: Streetball 1v1).
9. **Mehrere Wege zum Erfolg:** Primär- und Nebenweg über verschiedene Attribute, Eignungsmatrix unangetastet.

## Maßstab je Disziplin (Chris, 23.12.)

- **Ziel: etwa 80 % je Disziplin in einer guten Fassung**, mit sichtbaren Aktionen, Anzeige und voll eingebunden.
- **Alle Systeme wirken in jeder Disziplin**, auch gleich in ersten Fassungen neuer Disziplinen: Verletzungen passend zur Disziplin (im Bild, nicht erst danach), Freundschaft und Feindschaft, Charakter und Anweisungen. Alles nur bei echter Nähe.
- **Die letzten 10 % kommen später:** Kommentare, Sprachaufnahmen und teure Animationen.
- **Stand 24.12.:** 9 von 20 fehlt noch das Kernstück der gewählten Fassung; Verletzungen im Bild, Freundschaften und Anweisungen fehlen in den meisten Disziplinen. Bewertung je Disziplin und Arbeitspakete liegen im Projektordner (`plan/disziplin-vision-23-12.md`, `plan/arbeitsliste-ab-26-12.md`).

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
- **Beziehungen im Kader:** Freundschaften und Feindschaften mit Wirkung, z. B. schützt ein Aggro-Spieler einen Freund. Teamtaktik im Kleinen: Ein langsamer Läufer tackelt den Gegner, weil hinter ihm ein schneller Kollege kommt. **Heute** (neue Spiele): ein Beziehungsnetz über alle 2.984 Spieler mit Geschichten, Reiter „Beziehungen“ in der Spielerakte, Bekannte aus dem eigenen Kader in Draft und Transfermarkt. Freunde und Rivalen wirken in TDM, Zeitfahren, Takeshi's Castle, Mini-DM, Breaking, Gewichtheben (nur Sandsack-Schicht) und Großer Staffel (`docs/regeln/sozial-baustein.md`); die übrigen Disziplinen sind offen.
- **Anweisungen** (gebaut in TDM und Zeitfahr-Rundfahrt, neue Spiele): je Spieler vor dem Spiel Angreifen, Stellung halten, Mitspieler schützen oder Gegner jagen, sonst Automatisch nach Rolle und Persönlichkeit. Eigensinnige hören nicht immer. Die vier Anweisungen sind ein Vorschlag des Koordinators, Chris kann sie ändern (`docs/regeln/charakter-anweisungen.md`).
- **Alter gibt es** (Chris, 18.12., ersetzt „Kein Alter“). Details im Abschnitt „Spielerleben“ (Entwicklung und Alter).
- **Spielerakte:** Verlauf der großen Ereignisse (verweigerte Wünsche, Gehaltsforderungen, Titel). Spieler erinnern sich. Legenden melden sich später in der Inbox.

## Spielerleben: Stärke, Entwicklung, Verletzung, Leiden (Stand 21.12.)

Je System: **Vision** (was Chris will), **Heute** (was gilt oder gebaut ist), **Offen** (Ziele und Lücken). Alles Neue gilt zuerst nur für neue Spiele (Regel-Stempel, Rückweg-Schalter); die Zahlen dazu stehen in den Regeldateien unter `docs/regeln/`, die Zielwerte in `docs/design/spiel-ziele-spielbar.md`.

### Stärke und Marktwert

- **Vision:** Zwei Zahlen, die jeder versteht. Die **Stärke** sagt, wie gut einer ist. Der **Marktwert** sagt, was der Markt von ihm erwartet, wie im Football Manager aus Stärke, Potenzial, Alter, Leistung und Ruf (Wichtigkeit nach Chris, 20.12.: erst Stärke, dann Potenzial, dann Ruf). Wunderkinder sind für Fremde ein Wagnis: ungescoutet ist ihr Wert „doll verschleiert“, mit Scouten klarer, in der Verhandlung ganz klar (Chris, 21.12.).
- **Heute** (nur neue Spiele): Der unsichtbare **Leistungswert** (LW) bestimmt, was der Spieler bekommt (Gehalt, Lohnklasse, Verlängerung). Der **Marktwert** (MW) = LW × Zukunft (der Markt schaut 3 Saisons voraus) × Leistung (±12 %) × Ruf (−5 bis +15 %) bestimmt alles zwischen Klubs (Draft, Ablöse, Kaderwert, Kreditlinie); das Handgeld liest den höheren von beiden. Der Weltfaktor wirkt nur aufs Geld, nie auf Marktwerte. Eigene Spieler sieht man exakt, Fremde als **Spanne** nach Scouting-Stufe; das Wissen wächst mit Einsätzen, Potenzial-Rest 7 Punkte, Duelle geben Wissen (PR #2880). Die **Stärke-Anzeige** ist rangbasiert gestreckt (Superstars über 70), nur Anzeige, Attribute und Trainingskosten bleiben gleich. Eine Streckung der Attribute selbst (Stempel `attributSkala`, PR #2885) ist Entwurf. Details `docs/regeln/marktwert.md`.
- **Offen:** Reste des Baus (Verkaufswert entfernen, KI-Leser auf den neuen Marktwert, Ruf-Baustein, Gehaltsspanne Fremder) stehen mit Reihenfolge in `marktwert.md`; ihr Stand dort ist maßgeblich, nicht diese Zeile.

### Entwicklung und Alter

- **Vision:** Karrieren mit Bogen: Talent entfaltet sich, Hochphase, Abbau, Ende, Wiedergeburt als neue Generation. Die Spitze hält über 30 bis 40 Saisons, eine Karriere dauert etwa 18 bis 20 Saisons (Chris, 20.12.). Wenige Wunderkinder explodieren, manche enttäuschen, **nicht jeder erreicht sein Potenzial**. Keine Hardcaps: wo manche schneller wachsen, bauen andere im Alter auch stärker ab. Spiele zählen: ein Bank-Talent im Topteam wächst nicht schneller als ein spielendes.
- **Heute:** Alter gibt es (Stempel `alterRegel`): Wachstum etwa 18 bis 23, Hochphase 24 bis 29, ab etwa 30 Abbau, Ende zwischen 32 und 40; der Verlaufstyp je Spieler ist verdeckt und zeigt sich nur über Scouting-Wörter. Entwicklung je Saison nach der Verteilung 10/20/40/20/10 %, aus Ursachen, nicht Würfel. **Regel „neu8“** (nur neue Spiele): Entfaltung ×1,5, Abbau ×1,5 mit weichem Boden, 60 % der Entfaltung fest und 40 % aus Einsätzen; Ausland und Pool entwickeln sich mit; der Korridor ist der Welt-Schnitt der Stärke, keine feste Kappe (Rückweg `OLY_ENTWICKLUNG=neu7`). **Karriereende** wird am Spieltag 10 entschieden (Chance weiterzuspielen aus Alter, Ehrgeiz, Professionalität, Verlauf, Verletzung), **Wiedergeburt** mit 18 (gleicher Name, nächstes Leben, startet bei 55 bis 72 % des neuen Potenzials, seltene Wunder-Chance 0,4 %). **Entwicklungsplätze:** 16 + 2 Plätze für Spieler bis 23. Die Trainingsseite zeigt die Quellen des Zuwachses (Einsätze, Training, Einrichtung); „Attributpunkte“ statt „Skillpunkte“.
- **Offen:** Rassen-Tendenzen im Alter (Konzept da, nicht gebaut), stärkere Streuung im hohen Alter (heute kaum Einbrüche über 6 Punkte), Pool-Entwicklung, Messung am echten Spiel (Zielwerte in der Zielliste).

### Verletzungen mit Folgeschäden

- **Vision:** Eine Verletzung wiegt schwerer als ein Tod, Permatod gibt es nicht. Schwere Verletzungen können **Attribute kosten, passend zur Art** (Knie trifft Tempo). Die Verletzung geschieht **in der Disziplin und im Bild** (Chris, 23.12.); danach zählt der Verletzte nicht die ganze Disziplin voll. Keine Hardcaps.
- **Heute** (neue Spiele): Einsatzverletzung mit Art und vier Schweregraden, geeicht auf etwa **1,4 je Team und Saison**; benannte Verletzungen mit passendem Katalog je Disziplin und Anzeige. Der **Moment** wirkt in der Wertung und im Bild (vorher voll, danach 50 % bzw. 0) in TDM, Zeitfahren, Mini-DM, Breaking, Gewichtheben und Großer Staffel. **Reha-Zentrum:** je Stufe −6 % Dauer und Chance. Regeln: `docs/regeln/verletzung-folgen.md`.
- **Offen:** **bleibender Schaden ist entschieden, aber nicht gebaut** (21.12.: bei „sehr schwer“ etwa −12 % Marktwert, Erholung nach der Rückkehr, Anfälligkeit); der Moment in den übrigen Disziplinen; Fortführung über das Saisonende. Das Bibel-Ziel „ein Team etwa alle 3 bis 5 Spieltage“ ist mit der Zählweise der Eichung noch nicht abgeglichen (siehe Zielliste).

### Langzeit-Leiden

- **Vision:** Seelische und körperliche Leiden (Depression, Abschottung, Grob- und Feinmotorik) als Statuseffekt, teils heilbar, teils bleibend. Sie haben **einen Auslöser** und treten nur sehr selten einfach so auf (Chris, 23.12.). Ernst und knapp erzählt, Humor nur in Kommentar und Liga-Zeitung. Gilt in **allen Ligen**, auch im Ausland.
- **Heute** (neue Spiele, Stempel `spielerLeiden`): im Spiel, rund 25 neue Fälle je Saison in einer Liga, mit Icons und Hover-Erklärung; Behandlung im Reha-Zentrum (15 % Tagesgehalt je Spieltag und Fall). Regeln: `docs/regeln/spieler-leiden.md`.
- **Offen:** Sonderwirkungen (Beziehungen, Müdigkeit, Verletzungsgefahr), Linderung durch Freunde und Kapitän, KI schont Leidende, Ereigniskarten, Schübe, Kachel auf der Teamseite; die Fallzahlen am echten Spiel sind nicht gemessen.

## Teams, Welt, Rivalität

- **Jedes Team hat eine klare Identität, immer.** Last Ride sind Untote, die Hell Raisers Dämonen, die Peaches haben Succubi und „Bad-Bitch-Energy“.
  - Transfers sind nie zufällig, sie spiegeln die Identität.
  - Das Teamprofil wird aus vorhandenen Daten geschrieben: Ratings, Board Confidence, Schwerpunkte, Lieblings- und Hass-Traits, Rassen- und Klassenvorlieben, Logos.
  - Fehlende Rating-Werte Chris vorschlagen.
- **Fester Spielstil, den auch die KI befolgt:** die Giants brutal, die Peaches mit miesen Tricks.
- **General Manager** (100 GMs mit Power, Speed, Mental, Social, Charakter und Vorlieben) färben ihren Verein; die KI draftet und handelt nach der Mischung. **Gewicht** (Chris, 24.12.): es bleibt je Verein **20 bis 50 % nach Vorstandsvertrauen**. GMs werden beim Saisonwechsel nach Vertrauen und Druck des Vorstands entlassen (gebaut). **Lebendige Vereine** (Chris, 24.12., entschieden, noch nicht gebaut): krassere GMs, auch in Einstellung und Charakterzügen; bei der Verteilung zum Start höchstens 2 bis 3 extreme je Liga; je neuem Spiel neu ausgelost; in Teamauswahl und Profil sichtbar (gezeigt wird die gewichtete Ausrichtung, die Aufteilung in Verein und GM samt Anteil beim Überfahren, offen nur im Profil der anderen Teams); auch von Menschen geführte Vereine haben einen GM, der die Wünsche des Vorstands anpasst (Ausrichtung, Vorlieben, Kadergröße; bei Menschen nur Bonus, kein Abzug); Entlassung und Einstellung an jedem Spieltag; die Liga-Zeitung berichtet darüber und bringt eine Saisonvorschau mit allen GMs. Regeln dafür sind noch offen (Konzept zuerst).
- **Rivalitätenmatrix** (−5 bis +5, gerichtet) als Startwert. Sie ist schon im Code (`lib/rivalries/team-rivalries.ts`); Chris kann sie bei Bedarf neu liefern. Rivalitäten entwickeln sich aus der Geschichte weiter und wirken künftig auch auf dem Feld. **Derbys** gegen Rivalen bekommen mehr Gewicht und Aufmachung.
- **Ligen:** neue Spiele starten mit **40 Teams in 2 Ligen zu je 20** (Server-Standard `OLY_LIGA_FORMAT=40`; ältere 32-Team-Spiele laufen unverändert weiter). Langfristig kommt eine dritte Liga. Man pickt ein vorhandenes Team, keine selbst erstellten. Dazu kommt das **Ausland** als Welt von 160 Klubs in vier Kontinenten (Schatten-Welt, spielt jeden Spieltag mit, siehe „Geld, Gehalt und Märkte“). **Auf- und Abstieg mit Playoff** (Best of 3, Standard seit 22.12., `docs/regeln/aufstieg-playoff.md`).

## Geld, Gehalt und Märkte (Stand 24.12.)

Vorbild ist der Football Manager. Zahlen und Rückwege stehen in den Regeldateien unter `docs/regeln/`, hier nur die Absicht und was gilt. Vor jedem Scharfschalten wird gemessen.

### Geld der Welt

- **Vision:** Ein **geschlossenes Geldsystem**: Geld entsteht nie aus dem Nichts, jeder Klub hat einen Kontoauszug. Fünf Kontinente nach Reichtum: Aurelien, Solmara, wir (Olympiade), Brumeval, Vesperia; das Ausland spielt **nach denselben Regeln wie wir**. Der **Wirtschaftsfaktor ist die eine Stellschraube** (Chris, 24.12.): Bei 1,00 bleibt die Summe aller Kassen beider Ligen gleich, bei 1,01 etwa +1 %. Die Wirtschaft soll leicht anwachsen, Transfers kommen obendrauf. Er wirkt aufs Geld, nie auf Marktwerte. Gute und schlechte Jahre dürfen auch zweimal am Stück kommen.
- **Heute** (neue Spiele bzw. in laufenden ab Saison 2): **Geldregel** (`geld-rest.md`): Einnahmen beider Ligen = Kosten + (Faktor − 1) × Kassensumme; TV-Geld und fester Sponsor zahlen, was Tickets, Marketing, Fanartikel, Medaillen und erwartete Boni nicht decken. **Liga 1 zu Liga 2 = 1,75 : 1 auf alle Einnahmen** (feste Vorgabe). Neue Verträge wachsen um 1,5 % je Saison (auch `geld-rest.md`). Faktor und Welt-Börse: `welt-boerse.md`. Kleine Notreserve statt Horten, Kredite bei Bank, Klubs und Investor, Kontobuch mit Wächter „Geld bleibt erhalten“.
- **Offen:** Erste gespielte Saison (Faktor 1,08): Schere 1,59 statt 1,75, weil Liga 1 weniger Sponsorboni erreicht als geplant; wird erst nach dem 5-Saisons-Test eingestellt. Noch nicht gebaut: Liga-Bilanz sichtbar, Ausland nach derselben Geldregel, Arztkosten, Zufallsereignisse (Frage offen). Eine Inflationsbremse ist geparkt, Nachsteuern über den Folgejahr-Faktor gestrichen.

### Gehalt und Vorstand

- **Vision:** Gehalt ist **dynamisch** (Gebiet, Leistungsklasse, Wesen des Spielers, Reiz des Klubs). Wer unbedingt kommen will, gibt spürbar nach (Chris, 24.12.). **Erst das Geld, dann das Gehalt.** Kein harter Gehaltsdeckel, der Vorstand straft nie mit Geld, er gibt nur weniger Budget frei.
- **Heute:** Das Gehalt liest den Leistungswert (Lohnklassen, Regler je Gebiet). Das **Vorstandsgespräch ist ein Verhandlungstisch** zum Zusammenstellen wie bei Civilization oder Total War (`verhandlungstisch.md`, alle Spielstände), mit **einem** Saisonziel. Gehaltsnachlass bis 25 % bei Spielern, die zu uns wollen (`gehalts-nachlass.md`). Apron (Luxusabgabe) ist scharf. Die KI kauft nur, was sie halten kann, und füllt zuerst den Kader.
- **Offen:** Ob Gehalt und Vorstandsrahmen nach dem Draft passen, zeigt erst der Mehrsaisonlauf.

### Kader, Draft und Sponsor

- **Vision:** Jedes neue Spiel anders; die Teams folgen ihrer Identität, nicht der Abdeckung aller Disziplinen. Lücken und Teams ohne Star sind erlaubt. Kader **14 bis 16** (Chris, 24.12.).
- **Heute:** Mindestkader **12** überall, höchstens 16 plus 2 Entwicklungsplätze bis 23. Start eines neuen Spiels: **Geld in der Liga, Vorstand, Scouting, Draft, dann Sponsor, letzte Transfers, Spieltag 1** (`start-ziele.md`). Im Draft wird der Vertrag verhandelt, mit Wunschliste; zu zweit kann gleichzeitig gedraftet werden. Lässt ein Mensch seinen GM draften, bleiben rund 10 % des Transferbudgets für spätere Käufe frei, der Mindestkader geht vor (`draft-geld.md`, neue Spiele). **Sponsoren:** ein bis fünf Sterne (60 bis 150 %), je mehr Sterne desto schwerer; Angebote Sicher, Ausgewogen oder Risiko, Boni anteilig (`sponsor-vertragsform.md`).

### Transfers und Verhandlung

- **Vision:** Verhandlungen sind **Chris' Lieblingsteil**: echtes Hin und Her mit Football-Manager-Tiefe, bei Klubs (Ablöse) wie bei Spielern (Vertrag). Reger Handel zwischen Klubs, loyale Spieler, alte Veteranen für kleine Teams. „Krüppel auslaufen lassen, Star ablösefrei holen“ muss teuer sein.
- **Heute:** Zwei Fenster (Saisonmitte, Saisonwechsel), dazwischen vormerken oder verbindlich zusagen. Vertragsende ist ablösefrei, **aber jeder ablösefreie Neuzugang kostet Handgeld**, je höher der Marktwert, desto mehr; Verlängerung und Wechsel mit laufendem Vertrag nicht (`handgeld.md`). Raten wie im FM. **Das Ausland zahlt höchstens den Marktwert**, bei echter Kaderlücke höchstens 20 % mehr (`schatten-welt.md`). Frisch verlängert heißt kein Wechsel im nächsten Fenster (`verlaengert-sperre.md`).
- **Offen:** Rollen-Versprechen, Bindung und Fristen, Verhandlungsfenster in voller FM-Tiefe. Der Satz „Mehr Geld ändert daran nichts“ soll nicht immer stimmen (zu prüfen).

### Gebäude und Stadion

- **Vision:** Wenige Gebäude mit Ausbaustufen, jedes mit spürbarer Wirkung und lohnend, zusammen eine **sinnvolle Geld-Senke**. Ein Spezialgebäude bringt je betroffenem Spieler mehr als das allgemeine Trainingszentrum. Die Karte zeigt die Wirkung auf den eigenen Kader. Stadien und Fanbasis unterscheiden sich nach der Geschichte des Klubs (Chris, 24.12.).
- **Heute:** Bauzeit je Stufe 1 bis 7 Spieltage. **Akademie** (Spieler bis 23), **Spezialtrakt** und **Trainingszentrum** neu gestaffelt, Fanartikel-Gebäude und Marketing-Zentrale lohnen sich, die KI baut sie (`gebaeude-werte.md`, `gebaeude-arten.md`). **Stadien** von 5.500 Plätzen (Vigorous Vikings) bis 42.000 (Mayhem Mavericks) bei gleichem Ticketgeld zum Start (`arena-start-spreizung.md`). Reiter „Stadt“ mit Iso-Bildern.
- **Offen:** Messung der Rendite am echten Spiel; Rest des KI-Bauplans.

### Stärke-Anzeige und Scouting

- **Vision:** **Nebel statt Zahl**: nie „~Zahl“ um den wahren Wert, Sortieren und Filtern verraten nichts. Scouting-Aufträge wie im FM; die KI nutzt dasselbe.
- **Heute:** Scouting in neuen Spielen mit Punkten (`scouting-kraft.md`), Marktwert fremder Spieler als Spanne, Alters-Wörter nur über die Scouting-Stufe, Duelle geben Wissen.
- **Offen:** Ob der eigene Kader erst ab Büro 5 exakt sichtbar ist; Gehaltsspanne Fremder.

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
- **Stand 21.12.:** Schiedsrichter, Karten und Sperren laufen im Zeitfahren und in TDM (seit 16.12. Server-Standard, Rot = 1 Spieltag Sperre, 5 Gelbe = 1 Spieltag Sperre, Karten stehen in den Spielerstats). Die Strafen der übrigen 18 Disziplinen (`dreck-katalog-15-12.md`), Liga-Nachspiel, Doping und Bestechung gibt es noch nicht.
- **Verletzungen:** Vision und Regel heute stehen im Abschnitt „Spielerleben“ (Verletzungen mit Folgeschäden).
  - Angreifer und Verteidiger, auch der Angreifer kann sich verletzen. Auch ohne Gegnereinwirkung möglich.
  - **+0,5 PP** für das Verletzen eines Gegners.
- **Revanche** je nach Charakter von Opfer und Täter: kontern, verzeihen oder nachlegen. Steht im Log und im Kommentar.
- **Fair ist eine echte Strategie:** saubere Teams haben Vorteile, Manieren stehen in den Team-Werten.

## Manager, Eingriffe, KI

- **Kein Mikromanagement:** Training gibt eine Richtung vor, der Rest passiert automatisch. Taktisches Tüfteln ist erwünscht (Formkarten, schonen, Einsatz abwägen), aber nie kleinteilig.
- **Während des Spiels 2–3 Eingriffe:** Zuruf, Taktikwechsel, Auswechseln, Auszeit. Sie ändern Verhalten, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht. *Stand 21.12.: Konzept (Trainerbank, Befehle für Rundfahrt und TDM, PR #2381) ist gemergt, Code fehlt in allen Disziplinen; vor dem Spiel wirken Aufstellung, Kapitän, Formkarte, Anweisungen (TDM, Zeitfahr-Rundfahrt) und Delegation.*
- **Einsetzen macht man selbst.** Ein Assistent (optimiert einsetzen bzw. alle einsetzen) ist optional.
- **Schwierigkeitsgrade der KI:** Konzept steht und ist von Chris freigegeben (13.12., `docs/design/ki-schwierigkeitsgrade-konzept-13-12.md`), gebaut ist noch nichts. Vier Stufen (Leichenschmaus, Blutzoll = KI von heute, Fegefeuer, Höllenschlund). Leitplanke: Eine höhere Stufe trifft bessere Entscheidungen (Transfers, Training, Einsatz), bekommt aber nie bessere Zahlen oder mehr Information und schummelt nie.
- **Die KI nutzt alle Features wie der Mensch** und sieht beim Scouting nur Bereiche. Upgrades machen auch sie besser. Sie geht beim Geld denselben Weg wie der Mensch: erst den Vorstand um Budget bitten, dann Kredit, dann verkaufen; sie kauft nur, was sie halten kann, füllt zuerst den Kader und baut Gebäude aus Überschuss. KI-Teams treffen Entscheidungen mit einem **Grund**, der im Transferverlauf steht.
  - GMs haben Investitionsvorlieben (Scouting, Training, Reha).
  - Ihre Entscheidungen erscheinen nachvollziehbar in den Liga-News (Transfers, Gerüchte, „warum geboostet“).
- **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt, auch in tieferen Ligen.

## Zwischen den Spieltagen

- **3–5 Minuten zu tun, mehr als heute, aber kein Zwang.** Gewollt:
  - Inbox-Ereignisse mit Entscheidung und Gedächtnis. **Gebaut** (neue Spiele, `docs/regeln/ereignisse.md`; Welt-Ereignisse sperren „Weiter“, Folgen sieht man erst nach der Wahl) und eine **Liga-Zeitung**, der Arenabote (`docs/regeln/zeitung.md`). Absicht (Konzept 21.12.): Ereignis-Briefe auf **drei Ebenen**, Spieler, Team, Liga/Welt, selten und mit einfachen Entscheidungen (2 bis 3 Antworten mit festen, sichtbaren Folgen, Frist 2 Spieltage, Standardantwort, Gedächtnis im Ereignisbuch). Takt: **3 Briefe je Halbserie und Team**, höchstens ein neuer je Spieltag. Balancing: die Wertung bleibt unberührt, Geld hat immer eine Gegenpartei (Strafen gehen in den Ligageld-Topf, der Vorstand straft nie), Gewöhnung statt Deckel. Welt: zuerst nur Schlagzeile zum bestehenden Weltfaktor, ein Zwischenschock (±5 bis 12 %) erst nach Modellrechnung und Chris' Ja. Ton der Briefe ernst, Humor nur in Kommentar und Liga-Zeitung. Auslöser liefern auch die Langzeit-Leiden.
  - Trainingsereignisse.
  - Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“.
  - Liga-News: Gerüchte, Skandale, Dopingfälle.
  - Kleine Fan-Infos.
  - Ereignisse lassen sich an den GM delegieren.
- **Nicht gewollt:** Pressekonferenzen, Gesprächsfenster mit Spielern. Seit Chris 26.12. gibt es die **Ansprache** (Loben, Klartext oder Ruhe geben) als einen Klick ohne Dialog, höchstens eine je Spieltag (`docs/regeln/menschen.md`).
- **Tutorials** erklären den Saisonstart kurz, auch die Aprons (Chris, 24.12.; Ergänzung offen).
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

- **Stand 24.12.** (Chris): „ja wir bringen das zu ende und dann ist nur noch balancing und bugfixes wenn ich dir was sage“. Neues wird gebaut, wenn Chris es sagt.
- **Konzepte zuerst:** Mockup und Erklärung (Opus; Fable ruht seit 24.12. bis zu einem neuen Fable-Modell), dann Chris' „bau das“, dann Sonnet baut, dann Chris nimmt ab. **Balancing einmal am Ende**, keine Messläufe zwischendurch.
- Neue Mechaniken laufen bis zum End-Balancing hinter einem Stempel, die Live-Wertung bleibt geschützt.
- **Ein gemeinsamer Kern für alle 20 Disziplinen** (Rollen, Verhalten, Körperkontakt, Dreck, Trefferfeedback) statt 20 Einzellösungen. Pilot ist TDM mit Respawn.
- **Animationen als Baukasten** (Schlag, Schuss/Zauber, Treffer, Niederschlag, Schubsen, Abwehr, Klettern, Steal/Rebound). Nur für aktive Charaktere, in Monatsschüben, jeder Schub mit Kostenschätzung zur Freigabe.

## Version 1.0 ist fertig, wenn

- die Hauptfeatures aus dieser Bibel drin sind,
- alle 20 Disziplinen sauber durchsimuliert werden,
- es keine Abstürze gibt und man per Leertaste durch eine ganze Saison kommt,
- Transfers über mehrere Saisons funktionieren,
- und das Spiel gebalanced bleibt, statt sich selbst kaputtzubalancieren.

**Wann Chris selbst spielt (Early Access, Chris 21.12.):** Sobald die echte Schlussmessung (echter Draft, eine Saison bis Start Saison 2, dann weitere Kontrollpunkte) die Ampeln der Zielliste im Wesentlichen auf Grün zeigt, meldet der Koordinator „spielbar“. Was „gut genug“ heißt, steht in `docs/design/spiel-ziele-spielbar.md`; ob die Werte dort Chris' Maß sind, ist offen (siehe unten).

## Offen (Chris)

- Zuteilung der Hallensprecher (Silas bzw. Radio-DJ) je Disziplin. Die Stimmen sind seit 12.12. fest (siehe Kommentatoren); der Radio-DJ hat die Stimme „Classic Radio DJ“ (`b6cd2532…`) und das Aussehen des Satyr-Crooners.
- **Zielliste bestätigen:** Die Zahlen in `docs/design/spiel-ziele-spielbar.md` sind teils Chris-Entscheide, teils Messwerte, teils Vorschläge des Koordinators (dort gekennzeichnet). Vorschläge gelten, bis Chris widerspricht.
- **Offene Fragen** (Messrunde, Breaking, Wettessen, Eingreifen, Zufallsereignisse, mehr Risiko der KI in guten Jahren u. a.) stehen gesammelt in `plan/arbeitsliste-ab-26-12.md` im Projektordner.
- Pflicht für 1.0 gegen Ausbau trennen: welche Punkte je Disziplin müssen sein, welche sind Kür (Maßstab oben).
- KI-Schwierigkeitsgrade: Konzept freigegeben, Bau offen.
