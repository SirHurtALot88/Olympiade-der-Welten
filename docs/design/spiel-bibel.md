# Spiel-Bibel: Olympiade der Welten

Stand 30.12. (Kern, Ton und Arena: 12.12., **von Chris am 12.12. durchgesehen**; Disziplinen, Spielerleben, Teams, Wirtschaft, Märkte, Dreck und Ereignisse: am 30.12. an die Entscheide und den Code auf `main` angeglichen, **noch nicht von Chris durchgesehen**). Verdichtet aus `docs/design/spiel-bibel-interview.md`, das Chris' Antworten wörtlich enthält; bei Widerspruch gilt Chris' neuere Entscheidung, sonst das Interview. „Heute“ heißt gebaut, „im Bau“ heißt noch nicht auf `main`. **Neue Regeln gelten seit 29.12. nur für neue Spiele** (Chris; Regel-Stempel); ältere greifen teils auch in laufenden, die Regeldatei sagt es. **Pflege:** Wer eine Spielregel ändert, ändert im selben PR den passenden Abschnitt hier mit (alt ersetzen, nicht danebenstellen). Pflichtlektüre für jeden Konzept-, Design- und Disziplin-Auftrag. Bugfixes und kleine Teilaufträge brauchen sie nicht.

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
7. **Dauer:** 1 bis 2 Minuten in allen Disziplinen (Chris, 30.12.: „eher 1-2 minuten bei allen diszis“), höchstens 3 (26.12.). Keine Zeitlupe, lieber kürzere Abschnitte oder ein Best-of (Zusammenschnitt der Momente, abschaltbar) als Leerlauf. Best-of gibt es heute beim Zeitfahren und in einigen Disziplinen mit eigenem Zusammenschnitt; das gemeinsame Best-of ist im Bau (PR #3789).
8. **Varianten:** Mindestens zwei klar verschiedene Varianten. **Reihenfolge** (Chris, 23.12.): erst alle 20 Disziplinen in **einer** guten Fassung, die zweiten Varianten danach. Über die Varianten hinweg gibt es Team- und Solo-Wertung. Ergibt Solo keinen Sinn, kommt eine dritte Variante dazu (Basketball: Streetball 1v1).
9. **Mehrere Wege zum Erfolg:** Primär- und Nebenweg über verschiedene Attribute, Eignungsmatrix unangetastet.

**Gilt für jede Disziplin** (Chris, 30.12.; noch nicht überall gebaut): Zurufe, Ton, Charakterfolgen, Verletzungen und Best-of; alle Attribute sollen überall mitspielen. Es zählen nur noch die neuesten Disziplin-Fassungen, alte werden abgeschaltet (im Bau, PR #3799). Fertige Figuren haben immer alle 8 Blickrichtungen und alle aktuellen Animationen.

**TDM** (Chris, 30.12., neue Spiele): Das Team in Unterzahl oder im Rückstand sammelt sich, bevor es wieder reingeht (gebaut, Stempel `tdmSammeln`); Spawn-Camping ist verboten; Starke machen spürbar mehr Schaden, keine „bullet sponges“ (gebaut, Stempel `tdmFaellt`); Schnellere laufen sichtbar schneller. Dafür tauscht die Eignungsmatrix: TDM Power 28 → 22 und Speed 0 → 6, Gewichtheben Speed 6 → 0 und Power 28 → 34 (die Summen je Attribut bleiben gleich). **Ruhiger und wuchtiger** (Chris, 31.12., Stempel `tdmAngriffstempo`, ab dem nächsten Spieltag): seltener zuschlagen, dafür härter; Assassinen und Geschickte schneller, schwer Gerüstete langsamer (`docs/regeln/tdm-angriffstempo.md`). **Flink gegen wuchtig** (Chris, 31.12., Stempel `tdmWendigkeit`): Schnelle laufen sichtbar agiler, schlagen öfter und schwächer und durchdringen Rüstung besser; Schwere langsam und wuchtig (`docs/regeln/tdm-wendigkeit.md`).

**Mini-Deathmatch** (Chris, 02.01., neue Spiele): Hinten stehen und draufballern darf sich nicht lohnen. Wer beschossen wird, geht auf den Schützen los, bedrängt schießt es sich schlechter, Punkte gibt es nach echtem Anteil am Schaden (gebaut, Stempel `minidmSchuetzen`).

## Maßstab je Disziplin (Chris, 23.12.)

- **Ziel: etwa 80 % je Disziplin in einer guten Fassung**, mit sichtbaren Aktionen, Anzeige und voll eingebunden.
- **Alle Systeme wirken in jeder Disziplin**, auch gleich in ersten Fassungen neuer Disziplinen: Verletzungen passend zur Disziplin (im Bild, nicht erst danach), Freundschaft und Feindschaft, Charakter und Anweisungen. Alles nur bei echter Nähe.
- **Die letzten 10 % kommen später:** Kommentare, Sprachaufnahmen und teure Animationen.
- **Stand 30.12.:** Alle 20 haben eine neue isometrische Bühne und eine Anzeige; im Mittel rund die Hälfte des Ziels (29.12.: 52 %). Tauziehen (Gewichtheben, drei Züge) gibt es in neuen Spielen. Groß fehlen noch: Wagen (Battlefield), Rundlauf (Tennis), Boulder-Halle (Climbing), Lebendschach, Football mit Graben und Korb, Casting (Showcase). Verletzungen im Bild, Freundschaften und Anweisungen fehlen in den meisten Disziplinen. Das Climbing-Format „Mauersturm“ (2 gegen 2 bis 6 gegen 6: zwei Burgen zugleich, je Team wirft einer beim Gegner mit begrenztem Vorrat und berät sich, neutrale Schiris werfen auf beide gleich, Kletterer warnen, schirmen und helfen einander) ist seit 31.12. in neuen Spielen an (`abnahme-arena.md`). Im Projektordner: `plan/disziplin-fassungen-30-12.md`.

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
  - **Topstars bringen Fans** (Chris, 02.01., neue Spiele): je Topstar 1 bis 5 % mehr Fans, solange er im Kader steht; jeder weitere zählt halb so viel (`docs/regeln/wirtschaft.md`).
  - Eigener Auftritt (Einlauf, Jubel, Spotlight), Beinamen durch Erfolge, On-Fire-Icon.
- **Persönlichkeit ist laut:** Verhalten, Sprechblasen-Sprüche und Kommentator-Zeilen.
- **Wohl der Spieler:**
  - Spielzeit, Verhältnis zu GM und Kapitän, Teamerfolg, Verletzungsangst.
  - Gehalt im Vergleich zu Mitspielern und zur Liga. Böse Teams zahlen so im Verhältnis mehr.
- **Beziehungen im Kader:** Freundschaften und Feindschaften mit Wirkung, z. B. schützt ein Aggro-Spieler einen Freund. Teamtaktik im Kleinen: Ein langsamer Läufer tackelt den Gegner, weil hinter ihm ein schneller Kollege kommt. **Heute** (neue Spiele): ein Beziehungsnetz über alle 2.984 Spieler mit Geschichten, Reiter „Beziehungen“ in der Spielerakte, Bekannte aus dem eigenen Kader in Draft und Transfermarkt. Freunde und Rivalen wirken in TDM, Zeitfahren, Takeshi's Castle, Mini-DM, Breaking, Gewichtheben (nur Sandsack-Schicht) und Großer Staffel (`docs/regeln/sozial-baustein.md`); die übrigen Disziplinen sind offen.
- **Anweisungen** (gebaut in TDM und Zeitfahr-Rundfahrt, neue Spiele): je Spieler vor dem Spiel Angreifen, Stellung halten, Mitspieler schützen oder Gegner jagen, sonst Automatisch nach Rolle und Persönlichkeit. Eigensinnige hören nicht immer. Die vier Anweisungen sind ein Vorschlag des Koordinators, Chris kann sie ändern (`docs/regeln/charakter-anweisungen.md`). Zurufe während des Zeitfahrens sind im Bau (PR #3787).
- **Familie und Ehe** (Chris, 2.1.): Verwandte sind keine bloßen Freunde. Ehe, Eltern, Kinder und Geschwister zählen in Moral und Wechsel deutlich mehr, verblassen nie und heißen überall beim Namen („meine Tochter“); Zoff in der Familie schmerzt stärker (neue Spiele, `menschen.md`, „Teil familie“).
- **Charakter und Stimmung** (neue Spiele): neun Persönlichkeitswerte, gestreut angelegt; **Prägung** verändert sie durch Erlebtes (höchstens 10 je Saison, 30 insgesamt). Form wirkt mit 2,5 % je Stufe, Moral mit 1,2 % je 10 Punkte; Moral wirkt auch auf Training (±8 %) und Wechselwunsch. Dass alle neun Werte im TDM sichtbar wirken, ist im Bau (PR #3791). Details `menschen.md`, `praegung.md`.
- **Spieler geben Tipps** (02.01., neue Spiele): Wo der Kader schwach ist, nennt ein zufriedener Spieler kurz vor einem Transferfenster einen Bekannten, der helfen könnte und bezahlbar ist. Wie er redet, folgt seinem Charakter; ob der Tipp gut war, zeigt sich auf dem Platz und merkt sich (`docs/regeln/menschen.md`).
- **Alte Kameraden** (02.01., neue Spiele): Wer den Klub wechselt, bringt bis zu zwei alte Mannschaftskameraden als Bekannte mit und kann sie empfehlen. In der Akte steht, woher man sich kennt (`docs/regeln/menschen.md`, „Teil bekannte“).
- **Nicht jeder geht still** (31.12.): Wer auf die Transferliste kommt und Einfluss hat, kann rebellieren, Freunde ziehen mit, Aussitzen landet in der Zeitung. Nie eine Totalverweigerung (`transferliste.md`).
- **Alter gibt es** (Chris, 18.12., ersetzt „Kein Alter“). Details im Abschnitt „Spielerleben“ (Entwicklung und Alter).
- **Spielerakte:** Verlauf der großen Ereignisse (verweigerte Wünsche, Gehaltsforderungen, Titel). Spieler erinnern sich. Legenden melden sich später in der Inbox.

## Spielerleben: Stärke, Entwicklung, Verletzung, Leiden (Stand 21.12.)

Je System: **Vision** (was Chris will), **Heute** (was gilt oder gebaut ist), **Offen** (Ziele und Lücken). Alles Neue gilt zuerst nur für neue Spiele (Regel-Stempel, Rückweg-Schalter); die Zahlen dazu stehen in den Regeldateien unter `docs/regeln/`, die Zielwerte in `docs/design/spiel-ziele-spielbar.md`.

### Stärke und Marktwert

- **Vision:** Zwei Zahlen, die jeder versteht. Die **Stärke** sagt, wie gut einer ist. Der **Marktwert** sagt, was der Markt von ihm erwartet, wie im Football Manager aus Stärke, Potenzial, Alter, Leistung und Ruf (Wichtigkeit nach Chris, 20.12.: erst Stärke, dann Potenzial, dann Ruf). Wunderkinder sind für Fremde ein Wagnis: ungescoutet ist ihr Wert „doll verschleiert“, mit Scouten klarer, in der Verhandlung ganz klar (Chris, 21.12.).
- **Heute** (nur neue Spiele): Der unsichtbare **Leistungswert** (LW) bestimmt, was der Spieler bekommt (Gehalt, Lohnklasse, Verlängerung). Der **Marktwert** (MW) = LW × Zukunft (3 Saisons voraus) × Leistung (±12 %) × Ruf (−5 bis +15 %), dazu ein Aufschlag für Wunderkinder (unter 24, Potenzial über 70) und ein Abzug nach schwerer Verletzung; er bestimmt alles zwischen Klubs (Draft, Ablöse, Kaderwert, Kreditlinie), das Handgeld liest den höheren von beiden. Der Weltfaktor wirkt nur aufs Geld, nie auf Marktwerte. Eigene Spieler sieht man beim MW exakt, Fremde als **Spanne** nach Scouting-Stufe, auch den Kaderwert fremder Teams. **Das Potenzial ist nur eine Schätzung**, auch bei eigenen Spielern, und kann stürzen oder steigen. Die **Stärke-Anzeige** ist rangbasiert gestreckt (Superstars über 70), nur Anzeige. Attribute sind gleichmäßig verteilt angelegt; Klassenwechsel gibt es nur am Saisonwechsel, die Klassen bleiben weltweit etwa gleich besetzt (alle Stände). Details `marktwert.md`, `wertung-spieler.md`, `klassen-ausgleich.md`.
- **Offen:** Rest laut `marktwert.md` (u. a. Gehaltsspanne Fremder außerhalb des Drafts).

### Entwicklung und Alter

- **Vision:** Karrieren mit Bogen: Talent entfaltet sich, Hochphase, Abbau, Ende, Wiedergeburt als neue Generation. Die Spitze hält über 30 bis 40 Saisons, eine Karriere dauert etwa 18 bis 20 Saisons (Chris, 20.12.). Wenige Wunderkinder explodieren, manche enttäuschen, **nicht jeder erreicht sein Potenzial**. Keine Hardcaps: wo manche schneller wachsen, bauen andere im Alter auch stärker ab. Spiele zählen: ein Bank-Talent im Topteam wächst nicht schneller als ein spielendes.
- **Heute:** Alter gibt es: Wachstum etwa 18 bis 23, Hochphase 24 bis 29, ab etwa 30 Abbau, Ende zwischen 32 und 40; der Verlaufstyp ist verdeckt und zeigt sich nur über Scouting-Wörter. **Wachstum** (Chris, 22.12.) = (Training + Leistung je Spiel + 2,5 Grundwert) × Alter × Potenzial, ohne eigenen Talentposten; Potenzial und heutige Stärke stehen auf einer Skala (02.01., nur neue Spiele); die Leistung hängt seit 31.12. am einzelnen Spiel (allein der Platz im Feld an dem Tag, ohne Preisklasse; ein schwaches Spiel bringt nur wenig, ein starkes deutlich mehr als Training, Stempel `leistungJeSpiel`); Nachwuchs hat einen Schub (Wunderkind ×3,6, Blitzstarter ×2,8). **Abbau** höchstens etwa 5 je Attribut und Saison; das **Volk** verschiebt Abbau und Ende um bis zu ±2 Jahre, hartes Training ab 33 erhöht die Verletzungsgefahr (Schub, Volk und Alters-Risiko greifen ab dem nächsten Saisonwechsel auch in laufenden Spielen). Korridor ist der Welt-Schnitt der Stärke mit weicher Bremse, Ausland und Pool entwickeln sich mit. **Karriereende** wird am Spieltag 10 entschieden, mit Abschiedssaison; selten beendet eine Verletzung die Karriere. Danach kommt ein **Nachfolger** (neue Figur mit Bild und Charakter des Alten). **Entwicklungsplätze:** 16 + 2 für Spieler bis 23. Details `wachstums-formel.md`, `alter-nach-volk.md`, `karriere-ende.md`.
- **Offen:** Messung der neuen Wachstumsformel über mehrere Saisons (Zielwerte in der Zielliste).

### Verletzungen mit Folgeschäden

- **Vision:** Eine Verletzung wiegt schwerer als ein Tod, Permatod gibt es nicht. Schwere Verletzungen können **Attribute kosten, passend zur Art** (Knie trifft Tempo). Die Verletzung geschieht **in der Disziplin und im Bild** (Chris, 23.12.); danach zählt der Verletzte nicht die ganze Disziplin voll. Keine Hardcaps.
- **Heute** (neue Spiele): zwei Arten. **Einsatzverletzungen** mit Art und vier Schweregraden, Chris' Richtung „zwischen Fußball und Rugby, Tendenz Rugby“: rund 6 je Team und Saison, davon 0,35 schwere (Modellrechnung 22.12., kein Messlauf), auch im Ausland. Dazu **Erschöpfungsverletzungen** (ein Spieltag Ausfall, etwa 250 bis 300 je Saison in zwei Ligen). Der **Moment** wirkt in Wertung und Bild (vorher voll, danach 50 % bzw. 0) in TDM, Zeitfahren, Mini-DM, Breaking, Gewichtheben, Großer Staffel und Hockey. **Reha-Zentrum:** je Stufe −6 % Dauer und Chance. Regeln: `verletzung-folgen.md`, `verletzungs-quote.md`.
- **Offen:** **Schwere Verletzungen kosten Attribute**: entschieden (21.12.), im Bau (PR #3782). Der Werteverlust erholt sich nur zu 20 bis 50 %, nie ganz (Chris, 30.12.). Der Moment in den übrigen Disziplinen.

### Langzeit-Leiden

- **Vision:** Seelische und körperliche Leiden (Depression, Abschottung, Grob- und Feinmotorik) als Statuseffekt, teils heilbar, teils bleibend. Sie haben **einen Auslöser** und treten nur sehr selten einfach so auf (Chris, 23.12.). Ernst und knapp erzählt, Humor nur in Kommentar und Liga-Zeitung. Gilt in **allen Ligen**, auch im Ausland.
- **Heute** (neue Spiele): rund 25 neue Fälle je Saison in einer Liga, mit Icons und Hover-Erklärung. Die Behandlung im Reha-Zentrum wählt man selbst (15 bis 10 % Tagesgehalt je Spieltag und Fall, je nach Reha-Stufe; Spezialtrakt billiger); selten verweigert ein Spieler. Regeln: `spieler-leiden.md`.
- **Potenzial** (Chris, 01.01.; nur neue Spiele): Schwere Verletzungen senken das Potenzial um das, was nicht zurückkommt; schwere und chronische Leiden drücken es, nach der Heilung kommt das meiste zurück; leichte ändern nichts. Selten wächst jemand daran mental. Details `verletzung-folgen.md`, Abschnitt „Potenzial“.
- **Offen:** Sonderwirkungen (Beziehungen, Müdigkeit, Verletzungsgefahr), Linderung durch Freunde und Kapitän, KI schont Leidende, Ereigniskarten, Schübe, Kachel auf der Teamseite; die Fallzahlen am echten Spiel sind nicht gemessen.

## Teams, Welt, Rivalität

- **Jedes Team hat eine klare Identität, immer.** Last Ride sind Untote, die Hell Raisers Dämonen, die Peaches haben Succubi und „Bad-Bitch-Energy“.
  - Transfers sind nie zufällig, sie spiegeln die Identität.
  - Das Teamprofil wird aus vorhandenen Daten geschrieben: Ratings, Board Confidence, Schwerpunkte, Lieblings- und Hass-Traits, Rassen- und Klassenvorlieben, Logos.
  - Fehlende Rating-Werte Chris vorschlagen.
- **Fester Spielstil, den auch die KI befolgt:** die Giants brutal, die Peaches mit miesen Tricks.
- **General Manager** (100 GMs mit Power, Speed, Mental, Social, Charakter und Vorlieben, dazu 300 Auslands-GMs) färben ihren Verein; die KI draftet und handelt nach der Mischung und pflegt Kapitän, Training und Talente. **Einfluss 30 bis 50 %** nach Vorstandsvertrauen (Chris, 27.12.). **Manager-Karussell** (neue Spiele, nur KI-Klubs): Entlassung auch mitten in der Saison (ab Spieltag 5, höchstens eine je Klub und Saison). Noch nicht gebaut (Chris, 24.12.): krassere GMs (höchstens 2 bis 3 extreme je Liga), je neuem Spiel neu ausgelost, in Teamauswahl und Profil sichtbar, ein GM auch für menschliche Teams (nur Bonus), Saisonvorschau der Liga-Zeitung mit allen GMs.
- **Rivalitätenmatrix** (−5 bis +5, gerichtet) als Startwert. Sie ist schon im Code (`lib/rivalries/team-rivalries.ts`); Chris kann sie bei Bedarf neu liefern. Rivalitäten entwickeln sich aus der Geschichte weiter und wirken künftig auch auf dem Feld. **Derbys** gegen Rivalen bekommen mehr Gewicht und Aufmachung.
- **Ligen:** neue Spiele starten mit **40 Teams in 2 Ligen zu je 20** (ältere 32-Team-Spiele laufen unverändert weiter). Langfristig kommt eine dritte Liga. Man pickt ein vorhandenes Team. Dazu kommt das **Ausland** als Welt von 160 Klubs in vier Gebieten (spielt jeden Spieltag mit). **Auf- und Abstieg mit Playoff** (Best of 3), auch in den Auslandsgebieten.

## Geld, Gehalt und Märkte (Stand 30.12.)

Vorbild ist der Football Manager. Zahlen und Rückwege stehen in `docs/regeln/`, hier nur Absicht und was gilt. Vor jedem Scharfschalten wird gemessen.

### Geld der Welt

- **Vision:** Ein **geschlossenes Geldsystem** mit Kontoauszug je Klub. Fünf Gebiete nach Reichtum: Aurelien, Solmara, wir (Olympiade), Brumeval, Vesperia; das Ausland spielt **nach denselben Regeln wie wir**. Der **Wirtschaftsfaktor ist die eine Stellschraube** (Chris, 24.12.): Bei 1,00 bleibt die Summe aller Kassen beider Ligen gleich, bei 1,01 etwa +1 %. Gute und schlechte Jahre dürfen zweimal am Stück kommen. **Die Schere ist die Veränderung je Klub seit dem Start** (Chris, 29.12.), nicht der Unterschied zu Beginn.
- **Heute:** **Geldregel** (`geld-rest.md`): Einnahmen beider Ligen = Kosten + (Faktor − 1) × Kassensumme; TV-Geld und fester Sponsor zahlen den Rest. **Liga 1 zu Liga 2 = 1,75 : 1.** In neuen Spielen: Tickets, Dauerkarten und Marketing × 1,25 (TV und fester Sponsor sinken entsprechend), Aufsteiger bekommen mindestens das TV-Geld von Rang 14, obendrauf +3,5 C je Klub in Liga 1 und +2 C in Liga 2. Faktor und Welt-Börse: `welt-boerse.md`.
- **Kredite** (neue Spiele, `klub-geldplan.md`, `zinsen.md`): Leitzins Start 10 %, Dispo höchstens 20 %; Schulden höchstens 100 % der festen Einnahmen, höchstens 2 Kredite je Saison; Kredite auch zwischen Klubs. **Geld aus einem neuen Kredit ist voll frei für Transfers und Gebäude** (Chris, 01.01.; füllt weder Rücklage noch Überzug, hebt das Gehaltsbudget nicht; auch in laufenden Spielen, `kredit-geld.md`). Jeder KI-Klub führt einen Geldplan und folgt nach 20 % Wertverlust eine Saison einem Sparkurs.
- **Offen:** Das Ausland rechnet noch nicht nach derselben Geldregel. Ob die Schere passt, zeigen erst die Mehrsaisonläufe (Lauf am 30.12. läuft).

### Gehalt und Vorstand

- **Vision:** Gehalt ist **dynamisch** (Gebiet, Leistungsklasse, Wesen, Reiz des Klubs). Wer unbedingt kommen will, gibt spürbar nach. **Erst das Geld, dann das Gehalt.** Kein harter Gehaltsdeckel; der Vorstand straft nie mit Geld.
- **Heute:** Das Gehalt liest den Leistungswert. KI-Klubs haben beim Kauf eine Gehaltsgrenze als Pleiteschutz (darüber nur Tausch; bleibt so, 30.12.). Die persönliche Lage wirkt um höchstens ±30 %; wer altersbedingt nachlässt, bekommt höchstens 2 Saisons. **Liga-Klausel** in jedem neuen Vertrag (neue Spiele): Abstieg −25 %, Aufstieg +33 % Gehalt. **Spielerwünsche** und Nachlass für Spieler, die zu uns wollen (`spieler-wuensche.md`, `gehalts-nachlass.md`). Die KI verlangt nie über 2 × MW, ab 50 C 1,6 × (alle Stände).
- **Stars und Talente** (1.1., Entwurf, `star-lohn.md`): Wer zum Star wird, will spätestens bei der Verlängerung wie ein Star verdienen; Talente preisen ihr Wachstum ein, selbstbewusste binden sich nur kurz.
- **Vorstand:** Verhandlungstisch zum Zusammenstellen (`verhandlungstisch.md`, alle Stände). Die Saison hat ein Saisonziel plus Nebenziele (`vorstand-ziele.md`); Sommergeld wird nach der Abrechnung sofort frei.
- **Apron** (Luxusabgabe) ist scharf: in neuen Spielen ab dem 1,15- bzw. 1,42-Fachen des Median-Gehalts, sonst 1,00 bzw. 1,15; schon im Startdraft berücksichtigt.
- **Startdraft, eine Kasse** (01.01.): Umschichten Transfer ↔ Gehalt gibt es erst nach dem Draft; die Rücklage des Vorstands ist sichtbar, beim Pick wird gewarnt, Kaufen bleibt erlaubt. Nach dem Draft geht es einmal auf „Ränge“.

### Kader, Draft und Sponsor

- **Vision:** Jedes neue Spiel anders; die Teams folgen ihrer Identität. Lücken und Teams ohne Star sind erlaubt. Kader **14 bis 16** (Chris, 24.12.).
- **Heute:** Mindestkader **12**, höchstens 16 plus 2 Entwicklungsplätze bis 23; arme KI-Klubs bleiben nach dem Draft bei 14 bis 15. Start eines neuen Spiels: **Geld in der Liga, Vorstand, Scouting, Draft, dann Sponsor, letzte Transfers, Spieltag 1** (`start-ziele.md`). Im Draft wird jeder Vertrag verhandelt (Laufzeit 1 bis 5), mit Wunschliste; die KI beachtet Alter und Apron. Lässt ein Mensch seinen GM draften, bleiben rund 10 % des Transferbudgets für spätere Käufe frei, der Mindestkader geht vor (`draft-geld.md`, neue Spiele). Gleichzeitiges Draften zu zweit ist zurückgestellt (Chris, 23.12.).
- **Sponsoren** (neue Spiele, `sponsor-vertragsform.md`): etwa 60 % fest für alle, 30 % nach Marketing-Wert, 10 % Ziele, die auch Schwache schaffen können (Chris, 29.12.). Drei Angebotstypen (Sicher bzw. Förderer, Werbepartner, Zielsponsor) und eine kleine Stufe nach Vorjahresplatz. Die Sterne zählen wieder mehr (Chris, 30.12.: „definitiv“): bei 22 C Basiswert rund 17 C mit 1 Stern und 28 C mit 5 Sternen (Stempel `sponsorSterneGewicht`).

### Transfers und Verhandlung

- **Vision:** Verhandlungen sind **Chris' Lieblingsteil**: Hin und Her mit FM-Tiefe, bei Klubs (Ablöse) wie bei Spielern (Vertrag). Reger Handel, loyale Spieler, alte Veteranen für kleine Teams. „Krüppel auslaufen lassen, Star ablösefrei holen“ muss teuer sein. Kein ständiges Hin und Her derselben Spieler.
- **Heute:** Zwei Fenster (Saisonmitte, Saisonwechsel), dazwischen vormerken oder verbindlich zusagen. Höchstens ein Wechsel je Spieler und Fenster, frisch verlängert heißt kein Wechsel im nächsten Fenster. Vertragsende ist ablösefrei, **aber jeder ablösefreie Neuzugang kostet Handgeld** (10 bis 55 % des MW; `handgeld.md`). Raten wie im FM. Dazu **Kaderrollen mit Einsatzversprechen** (Chris, 21.12.), Angebots-Tisch, **Leihe mit Kaufoption**, **Rückkaufrecht**, Interesse-Aufschlag, „Zu haben“ und Marktwoche in drei Runden. **Angebote (02.01., nur neue Spiele):** Extra-Handgeld zählt wie 60 % eines Gehalts-C (80 % bei „Vorne schwer“), jede Saison über der Wunschlänge kostet 8 % (Talent 10 %, Charakter zählt), die Einsatzprämie ist 3 % des Saisongehalts je Einsatz (`angebots-regel.md`).
- **Arme Klubs** (01.01.): wer klamm ist, verlängert nichts Überteuertes, leiht günstig aus dem Ausland, und die erste Stufe Fanshop und Marketing lohnt sich auch für Kleine (`gehalts-falle.md`).
- **KI-Klubs** halten Stars und Stamm, ersetzen Abgänge früh, zahlen untereinander höchstens das 1,3-Fache (ab 40 C 1,5-fache) des MW und geben ab hoher Ablöse mindestens 2 Vertragsjahre. Die Cash Creators handeln nur mit Gewinn.
- **Ausland:** zahlt normal höchstens den MW, bei echter Kaderlücke 20 % mehr; **für unsere Stammkräfte und besten sechs bis zum 1,6-Fachen** (Chris, 28.12.; alle Stände). Direktkauf bei Auslandsklubs geht. Ziel (Chris, 29.12., Richtwert): nach 20 Saisons spielen 45 bis 50 der besten 300 bei uns. Brumeval und Vesperia zahlen für die Aussortierten aus Aurelien und Solmara keine Ablöse, damit sie nicht ausbluten (01.01.).
- **Offen:** Verhandlungsfenster in voller FM-Tiefe; der Satz „Mehr Geld ändert daran nichts“ soll nicht immer stimmen (zu prüfen).

### Gebäude und Stadion

- **Vision:** Wenige Gebäude mit Ausbaustufen, jedes mit spürbarer Wirkung, zusammen eine **sinnvolle Geld-Senke**. Stadien und Fanbasis unterscheiden sich nach der Geschichte des Klubs (Chris, 24.12.).
- **Heute:** Bauzeit je Stufe 1 bis 7 Spieltage. Akademie, Spezialtrakt, Trainingszentrum, Fanartikel-Gebäude und Marketing-Zentrale lohnen sich, die KI baut sie (`gebaeude-werte.md`, `gebaeude-arten.md`). Stadien von 5.500 bis 42.000 Plätzen bei gleichem Ticketgeld zum Start. Reiter „Stadt“ mit Iso-Bildern.
- **Offen:** Messung der Rendite am echten Spiel.

### Stärke-Anzeige und Scouting

- **Vision:** **Nebel statt Zahl**: nie „~Zahl“ um den wahren Wert, Sortieren und Filtern verraten nichts. Scouting-Aufträge wie im FM; die KI nutzt dasselbe.
- **Heute:** Scouting in neuen Spielen mit Punkten (`scouting-kraft.md`), fremde Werte als Spanne (auch Gehalt im Startdraft), Alters-Wörter nur über die Scouting-Stufe, Duelle geben Wissen.
- **Offen:** Ob der eigene Kader erst ab Büro 5 exakt sichtbar ist.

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
- **Heute** (neue Spiele, `dirty-sport.md`, `schiri-strafen.md`): Schiedsrichter, Karten und Sperren in TDM und Zeitfahren (Rot = 1 Spieltag, 5 Gelbe = 1 Spieltag); in einem Viertel der ersten Vergehen nur eine Ermahnung. **Dreck** (Stoßen, Duell, Beschützen) gibt es außerdem in I Spy (nur Text), Showcase, Hockey, Wettessen, Football, Eiskunstlauf, Basketball, Takeshi, Schach und Climbing, mit Frust im eigenen Team; harte Aktionen bringen 0,3/0,2/0,1 PP (höchstens 0,8). **Geldstrafen nach Gehalt** (Chris, 29.12.): Gelb ¼, Zeitstrafe ½, Rot 2 Spieltagslöhne, je früherer Karte +50 %; das Geld geht an die Ligaklubs.
- **Offen:** Doping ist nicht gebaut. Bestechung (30.12.): Skrupellose Spieler bestechen von sich aus, vor oder mitten im Spiel, und wollen ihr Geld zurück Nach dem Spieltag gestehen sie im Kabinenbrief: zahlen und loben, zahlen und verbieten, nicht zahlen oder bestrafen. Die Antwort erzieht (Moral, Neigung, Prägung), zweimal leer ausgegangen heißt Wechselwunsch (`docs/regeln/bestechung.md`).
- **Verletzungen:** Vision und Regel heute stehen im Abschnitt „Spielerleben“ (Verletzungen mit Folgeschäden).
  - Angreifer und Verteidiger, auch der Angreifer kann sich verletzen. Auch ohne Gegnereinwirkung möglich.
  - **+0,5 PP** für das Verletzen eines Gegners (Vision, noch nicht gebaut).
- **Revanche** je nach Charakter von Opfer und Täter: kontern, verzeihen oder nachlegen. Steht im Log und im Kommentar.
- **Fair ist eine echte Strategie:** saubere Teams haben Vorteile, Manieren stehen in den Team-Werten.

## Manager, Eingriffe, KI

- **Kein Mikromanagement:** Training gibt eine Richtung vor, der Rest passiert automatisch. Taktisches Tüfteln ist erwünscht (Formkarten, schonen, Einsatz abwägen), aber nie kleinteilig.
- **Während des Spiels 2–3 Eingriffe:** Zuruf, Taktikwechsel, Auswechseln, Auszeit. Sie ändern Verhalten, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht. *Stand 30.12.: Konzept (Trainerbank, PR #2381) liegt vor, erste Zurufe im Zeitfahren sind im Bau (PR #3787); vor dem Spiel wirken Aufstellung, Kapitän, Formkarte, Anweisungen (TDM, Zeitfahr-Rundfahrt) und Delegation.*
- **Einsetzen macht man selbst.** Ein Assistent (optimiert einsetzen bzw. alle einsetzen) ist optional.
- **Schwierigkeitsgrade der KI:** Stand 31.12. (`docs/regeln/ki-stufen.md`): „Leichenschmaus“, „Blutzoll“ (= KI von heute) und „Fegefeuer“ sind gebaut, „Höllenschlund“ folgt später. Wahl beim neuen Spiel, später jederzeit änderbar (ab sofort, mit Zustimmung aller Manager). Leitplanke: Eine höhere Stufe trifft bessere Entscheidungen, bekommt aber nie bessere Zahlen oder mehr Information und schummelt nie.
- **Die KI nutzt alle Features wie der Mensch** und sieht beim Scouting nur Bereiche. Upgrades machen auch sie besser. Sie geht beim Geld denselben Weg wie der Mensch: erst den Vorstand um Budget bitten, dann Kredit, dann verkaufen; sie kauft nur, was sie halten kann, füllt zuerst den Kader und baut Gebäude aus Überschuss. KI-Teams treffen Entscheidungen mit einem **Grund**, der im Transferverlauf steht.
- **KI-Klubs wollen wettbewerbsfähig bleiben** (Chris 01.01., `klub-haltung.md`): Verkaufsgewinne sind gut, aber wer Geld hat, hält seine Leistungsträger, ersetzt Abgänge und steckt Geld zuerst in den Kader, dann in Gebäude.
- **Hochtraden lohnt sich** (Chris 01.01., `kauf-rechnung.md`): Verkaufserlös ist zuerst Transfergeld; die KI rechnet beim Kauf ein, dass ein fertiger Spieler sofort hilft und später wieder etwas einbringt.
- **Reiche KI-Klubs setzen ihr Geld ein** (Chris, 01.01.): je mehr übrig ist, desto eher und teurer kaufen sie Bessere; Sparen wird nicht bestraft (`docs/regeln/ki-ueberschuss-kauf.md`).
- Im Transferfenster darf jeder Kader kurz auf 20; bis Fensterschluss wieder höchstens 18, sonst geht es nicht weiter (Chris 1.1.; `ki-ueberschuss-kauf.md`).
  - GMs haben Investitionsvorlieben (Scouting, Training, Reha).
  - Ihre Entscheidungen erscheinen nachvollziehbar in den Liga-News (Transfers, Gerüchte, „warum geboostet“).
- **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt, auch in tieferen Ligen.

## Zwischen den Spieltagen

- **3–5 Minuten zu tun, mehr als heute, aber kein Zwang.** Gewollt:
  - Inbox-Ereignisse mit Entscheidung und Gedächtnis. **Gebaut** (neue Spiele, `docs/regeln/ereignisse.md`; Welt-Ereignisse sperren „Weiter“, Folgen sieht man erst nach der Wahl) und eine **Liga-Zeitung**, der Arenabote (`docs/regeln/zeitung.md`). Absicht (Konzept 21.12.): Ereignis-Briefe auf **drei Ebenen**, Spieler, Team, Liga/Welt, selten und mit einfachen Entscheidungen (2 bis 3 Antworten mit festen, sichtbaren Folgen, Frist 2 Spieltage, Standardantwort, Gedächtnis im Ereignisbuch). Takt: **3 Briefe je Halbserie und Team**, höchstens ein neuer je Spieltag. Balancing: die Wertung bleibt unberührt, Geld hat immer eine Gegenpartei (Strafen gehen in den Ligageld-Topf, der Vorstand straft nie), Gewöhnung statt Deckel. Welt: zuerst nur Schlagzeile zum bestehenden Weltfaktor, ein Zwischenschock (±5 bis 12 %) erst nach Modellrechnung und Chris' Ja. Ton der Briefe ernst, Humor nur in Kommentar und Liga-Zeitung. Auslöser liefern auch die Langzeit-Leiden. **Dazu heute:** Kabinen- und Endspurt-Briefe (Spieltag 15 bis 19), seltene Schicksalstage (0 bis 2 je Saison, Pflicht), Derbys mit Moral, Fanstimmung und Wanderpokal; die Zeitung erklärt, warum ein Duell so ausging, bringt Ausblick und Abschiede.
  - Trainingsereignisse.
  - Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“.
  - Liga-News: Gerüchte, Skandale, Dopingfälle.
  - Kleine Fan-Infos.
  - Ereignisse lassen sich an den GM delegieren. Seit 31.12. gilt das auch für die neueren Dinge (Ansage, Ausfall-Meldungen, Reparaturen, bei abgegebenen Verträgen auch Auflösungs-Wünsche und Kredit); was der GM entschieden hat, steht kurz im Postfach (`arbeitsweise.md`, „Mehrspieler“). Wer Käufe, Verkäufe und Verträge abgibt, dessen Klub handelt am ganzen Markt wie ein KI-Klub (Chris, 01.01.).
- **Nicht gewollt:** Pressekonferenzen und lange Gesprächsfenster. Es gibt die **Ansprache** (Loben, Klartext oder Ruhe geben) als einen Klick, höchstens eine je Spieltag (Chris, 26.12.), dazu Versprechen, Beschwerde- und Karten-Gespräch mit festen Antworten (`menschen.md`). Fragt einer im Gespräch nach mehr Gehalt, wird am Spieler-Tisch verhandelt statt sofort voll gezahlt (Chris, 31.12.; `spieler-tisch.md`). Gefordert wird nur bis zum eigenen Wert; wer fair bezahlt ist und einen Überbezahlten neben sich hat, ist kurz neidisch (Chris, 31.12.; `menschen.md` „Wann ein Gehalt zählt“).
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
  - **Heute:** Der Spieltag-Abschluss wartet, bis alle „Bereit“ sind (Notausgang nach 30 s), Zuschauer sehen das Ergebnis nicht vorab. Konferenz und gemeinsames Schauen fehlen.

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
- KI-Schwierigkeitsgrade: drei Stufen gebaut (31.12.), Höllenschlund offen.

## Backstage-Vorfälle (Chris, 31.12.)

Hinter den Kulissen passieren Dinge, die man am Spieltag wiedersieht: Wetten zwischen Rivalen, Freunde beim Gegner, übergangene Formkarten, teure Neuzugänge mit Preisschild, eine Kurve, die ihren Liebling ruft. Jeder Vorfall verlangt eine Entscheidung, keine Antwort hat nur Vorteile (`docs/regeln/ereignisse.md`).
