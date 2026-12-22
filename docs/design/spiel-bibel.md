# Spiel-Bibel: Olympiade der Welten

Stand 21.12. (Kern, Ton und Disziplinen: 12.12., **von Chris am 12.12. durchgesehen**; Wirtschaft, Spielerleben, Gebäude, Scouting, Ereignisse und Ziele: am 21.12. aus den Entscheiden der letzten Tage nachgezogen, **noch nicht von Chris durchgesehen**). Verdichtet aus `docs/design/spiel-bibel-interview.md`, das Chris' Antworten wörtlich enthält; im Zweifel gilt das Interview. Pflichtlektüre für jeden Konzept-, Design- und Disziplin-Auftrag. Bugfixes und kleine Teilaufträge brauchen sie nicht.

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
- **Beziehungen im Kader:** Freundschaften und Feindschaften mit Wirkung, z. B. schützt ein Aggro-Spieler einen Freund. Teamtaktik im Kleinen: Ein langsamer Läufer tackelt den Gegner, weil hinter ihm ein schneller Kollege kommt. Heute gebaut: Beziehungen aus Zeitfahren- und TDM-Kontakten, Reiter „Beziehungen“ in der Spielerakte; die übrigen Disziplinen folgen mit ihrem Bau.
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

- **Vision:** Eine Verletzung wiegt schwerer als ein Tod, Permatod gibt es nicht. Schwere Verletzungen können **Attribute kosten, passend zur Art** (Knie trifft Tempo). Die Verletzung geschieht **im Bild**; danach zählt der Verletzte nicht die ganze Disziplin voll (heute 50 %, zu hart gerechnet). Keine Hardcaps.
- **Heute** (PR #2835, V1, nur neue Spiele, Stempel `verletzungsFolgen`, Rückweg `OLY_VERLETZUNG_FOLGEN=aus`): Wurf mit Art und vier Schweregraden, geeicht auf etwa **1,4 Einsatzverletzungen je Team und Saison**. Entschieden am 21.12.: bleibender Schaden bei „sehr schwer“ etwa **−12 % Marktwert** (Hauptattribut 8/21/42 % je Schwere, Nebenattribut halb, Narbe 50 %), Erholung 10 Spieltage nach der Rückkehr (sehr schwer 20), Tags „Verletzungsanfällig“ und „Robust“ (je rund 3 % beim Start). **Reha-Zentrum:** je Stufe −6 % Dauer und −6 % Chance (Stufe 5 = −30 %).
- **Offen:** V2 Moment in der Wertung (vor dem Moment voll, danach 50 % bzw. 0 bei schwer), Bild zuerst in Zeitfahren und TDM, Fortführung über das Saisonende, Messung nur nach Chris' Ja. Das Bibel-Ziel „ein Team etwa alle 3 bis 5 Spieltage“ ist mit der Zählweise der Eichung noch nicht abgeglichen (siehe Zielliste).

### Langzeit-Leiden

- **Vision:** Seelische und körperliche Leiden (Depression, Abschottung, Grob- und Feinmotorik) als Statuseffekt, teils heilbar, teils bleibend. Ernst und knapp erzählt, Humor nur in Kommentar und Liga-Zeitung. Gilt in **allen Ligen**, auch im Ausland (Chris, 21.12.).
- **Heute:** Nur Konzept und Icons. Konzept: 14 Leiden in vier Bereichen (Power 3, Speed 4, Mental 4, Social 3), Stufe 1 bis 3, der Spieler bleibt einsetzbar (Stufe 3 Depression oder Sucht kann selten zur Verweigerung führen); Hebel sind ein Abzug am Attribut (5/12/25 %, dasselbe Konto wie die Verletzungsfolgen, **eine Ursache, ein Abzug**), die Trainingsrate (−10/−25/−45 %) und die Moral. Behandlung im Reha-Zentrum (Zweig „Psychologischer Dienst“ ab Stufe 3), laufend 15 % Tagesgehalt je Spieltag und Fall. Gebaut sind die 14 Icons mit Hover-Erklärung (PR #2878); das Icon steht überall, wo Spieler-Attribute gezeigt werden.
- **Offen:** Bau L1 bis L8 (Stempel `spielerLeiden`) in frischen Threads nach der Schlussmessung; Fallzahl je Liga skalieren (Modell: rund 25 neue Fälle je Saison in einer Liga).

## Teams, Welt, Rivalität

- **Jedes Team hat eine klare Identität, immer.** Last Ride sind Untote, die Hell Raisers Dämonen, die Peaches haben Succubi und „Bad-Bitch-Energy“.
  - Transfers sind nie zufällig, sie spiegeln die Identität.
  - Das Teamprofil wird aus vorhandenen Daten geschrieben: Ratings, Board Confidence, Schwerpunkte, Lieblings- und Hass-Traits, Rassen- und Klassenvorlieben, Logos.
  - Fehlende Rating-Werte Chris vorschlagen.
- **Fester Spielstil, den auch die KI befolgt:** die Giants brutal, die Peaches mit miesen Tricks.
- **Rivalitätenmatrix** (−5 bis +5, gerichtet) als Startwert. Sie ist schon im Code (`lib/rivalries/team-rivalries.ts`); Chris kann sie bei Bedarf neu liefern. Rivalitäten entwickeln sich aus der Geschichte weiter und wirken künftig auch auf dem Feld. **Derbys** gegen Rivalen bekommen mehr Gewicht und Aufmachung.
- **Ligen:** neue Spiele starten mit **40 Teams in 2 Ligen zu je 20** (Server-Standard `OLY_LIGA_FORMAT=40`; ältere 32-Team-Spiele laufen unverändert weiter). Langfristig kommt eine dritte Liga. Man pickt ein vorhandenes Team, keine selbst erstellten. Dazu kommt das **Ausland** als Welt von 160 Klubs in vier Kontinenten (Schatten-Welt, spielt jeden Spieltag mit, siehe „Geld, Gehalt und Märkte“). Ein Auf-/Abstiegs-Playoff (Best of 3, Plätze 17/18 gegen 3/4 der Liga 2) ist als Stempel `aufstiegPlayoff` gebaut; ob es auf dem Server scharf ist, steht in `docs/regeln/aufstieg-playoff.md`.

## Geld, Gehalt und Märkte (Stand 21.12.)

Vorbild ist der Football Manager. Fachregeln mit allen Zahlen: `docs/regeln/wirtschaftssystem-welt.md`, `ligageld.md`, `lohn-klassen.md`, `gehalts-markt.md`, `verhandlung.md`, `kauf-haltbar.md`. Wirtschaft gilt zuerst nur in neuen Spielen; vor jedem Scharfschalten wird gemessen (Rechenmodell, dann Startdraft, dann eine Saison).

### Geld der Welt

- **Vision:** Ein **geschlossenes Geldsystem**: Geld entsteht nie aus dem Nichts, jeder Klub hat einen Kontoauszug, die Kasse steht im Profil. Fünf Kontinente nach Reichtum: Aurelien, Solmara, wir (Olympiade), Brumeval, Vesperia. Das Ausland spielt **nach denselben Regeln wie wir** (Chris, 21.12.), nur mit anderem Reichtum. Konjunktur (Weltfaktor) wirkt auf Einnahmen, nie auf Marktwerte. Keine künstlichen Abgaben von Reichen an Ärmere; Geld fließt über natürliche Senken ab (Gehaltsniveau je Gebiet, Gebäude, Polster, Apron).
- **Heute:** Stempel `geldKreislauf` (Abgaben an den freien Pool bringen nichts, Vertragsende ist ablösefrei, Kontobuch mit Wächter „Geld bleibt erhalten“). **Ligageld wie in der Bundesliga**: Sockel 50 %, der Rest nach der Fünfjahreswertung 5:4:3:2:1, laufend während der Saison, kein Preisgeld am Ende, kein Fallschirm, keine Aufsteiger-Hilfe; Liga 1 zu Liga 2 mindestens 2:1. **TV-Geld je Gebiet** als Vielfaches von unserem (Aurelien 3,3, Solmara 2,0, Brumeval 0,55, Vesperia 0,3; Stempel `geldGebiet`), Lohn je Gebiet steigt mit dem Geld, aber weniger als 1:1. Eigene Sponsoren nach Marke und träge laufendem Ruf, ein Posten „TV-Gelder“. Kleine Notreserve (Stempel `notReserve`): was darüber liegt, soll investiert werden, nicht horten. Kredite: die Bank ist am teuersten, Klubs leihen einander günstiger, ein Investor rettet nur am Limit (Konzept, Stand in `wirtschaftssystem-welt.md`).
- **Offen:** Reiche Auslandsklubs horten noch (Befund etwa 15 bis 17 % Zuwachs je Jahr); Lösung wäre derselbe rollierende Polster-Bonus wie bei uns. Startbudgets und Lohnhöhe je Gebiet sind nur am Startdraft geeicht, nicht über Saisons. Chris will die echte Schlussmessung mit echtem Draft und Kontrollpunkten, bevor er selbst spielt.

### Gehalt und Vorstand

- **Vision:** Gehalt ist **dynamisch**: Grundniveau je Gebiet und Leistungsklasse, die Forderung je Spieler hängt von seinem Wesen (gierig oder bescheiden) und dem Reiz des Klubs ab (Prestige gegen Geld), nicht starr an Marktwert oder Ablöse. **Erst das Geld, dann das Gehalt** (Chris, 20.12.). Ein Kauf muss **als Paket für die laufende Saison passen**: Ablöse plus Gehalt dieser Saison aus dem verfügbaren Geld (Chris, 21.12.); höheres Gehalt senkt den künftigen Spielraum. Kein harter Gehaltsdeckel, der Vorstand straft nie mit Geld, er gibt nur weniger Budget frei.
- **Heute:** Das Gehalt liest den Leistungswert. Vier Lohnklassen, „Lohn unten“ macht schwache Spieler billig, der Lohn-Regler je Gebiet stellt das Niveau nach Kadergröße nach (höchstens ±3 % je Saison, Boden 0,40). Der Vorstand rechnet die Gehaltsquote aus den **festen Einnahmen** (Basis 75 bis 110 %), ab Saison 2 mit Boost bis +50 % bei gedecktem Polster (Stempel `vorstandGehaltBasis`, Marke `quote`). Die KI kauft nur, was sie über die Laufzeit halten kann, und füllt zuerst den Kader (Entwurf PR #2888, Stempel `kaufHaltbar`). Apron (Luxusabgabe) ist scharf.
- **Offen:** Nach dem Startdraft liegt das Gehalt zu festen Einnahmen noch bei 117 bis 123 % (Liga 1), Ziel etwa 100 %; Liga 2 hat im Kurztest Kader von nur 10 bis 11 wegen des Gehaltsrahmens je Platz. Frage an Chris: Löhne der Stars je Liga-1-Team ein Drittel runter, oder nicht.

### Draft

- **Vision:** Jedes neue Spiel anders; die Teams folgen ihrer Identität (Schwerpunkt Power, Speed, Mental oder Social, Lieblings- und Hass-Traits), nicht der Abdeckung aller Disziplinen. Lücken und Teams ohne Star sind erlaubt. Der Draft läuft nach dem einen Marktwert.
- **Heute:** Gehaltsrahmen im Startdraft = feste Einnahmen × 1,6 (Liga 1) bzw. × 2,1 (Liga 2), Mindestkader 11, Entwicklungsplätze. Draft-Vielfalt gemessen: Team-Übereinstimmung zwischen Drafts im Schnitt 19,6 %.
- **Offen:** Stars sättigen bei uns bei etwa 3 je Liga-1-Klub (nur 12 bis 14 % der Spieler mit MW 40 und mehr bei uns, Ziel etwa 20 %); der Engpass ist die Pick-Logik der KI nach Schwerpunkt, nicht das Geld.

### Transfers und Verhandlung

- **Vision:** Verhandlungen sind **Chris' Lieblingsteil**: echtes Hin und Her mit Football-Manager-Tiefe, nicht „Football Executive“ (Chris, 21.12.), bei Klubs (Ablöse) wie bei Spielern (Vertrag). Scouting junger Talente, alte Veteranen für kleine Teams, reger Handel zwischen Klubs, loyale Spieler. Man darf Stars ablösefrei holen, aber „Krüppel auslaufen lassen, Star ablösefrei holen“ muss teuer sein.
- **Heute:** Zwei Fenster (Saisonmitte, Saisonwechsel), dazwischen nur vormerken. **Vertragsende ist ablösefrei**, der Käufer übernimmt den Vertrag ab dem Wechsel. **Handgeld nur bei ablösefreien Wechseln**, nach Marktwert gestaffelt; bei Kauf mit Ablöse gibt es keins. **Raten wie im FM** (bis zu fünf Jahre, erste Rate in dieser Saison, Sofortgeld ist mehr wert, der Verkäufer zinst ab); das ersetzt das alte „höchstens drei Raten, ein Drittel sofort“. **Abgabe ohne Käufer** ist eine Auflösung gegen Abfindung (halbes Restgehalt), kein Verkauf für Geld (Entwurf PR #2883). Das Verhandlungsfenster hat Spielraum und bewegliches Gegenangebot, Interessen (Mitbieter, Rivale), Geduld und Scheitern, Klauseln (Weiterverkaufsanteil nur vom Gewinn, Einsatzprämie, Ausstiegsklausel); der Spieler sagt nach der Einigung der Klubs selten nein.
- **Offen:** Rollen-Versprechen (Star bis Reserve, als erwartete Einsatzzahl, mit Folgen für Zufriedenheit), Bindung und Fristen, Spieler redet mit, KI als Käufer, Spieler-Geduld; das Verhandlungsfenster in FM-Tiefe ist als Mockup da und wartet. Im Kurztest gab es **keinen Handel zwischen Teams** (alles über den freien Markt), das Ausland handelt nur zum Saisonende; beides muss sich ändern.

### Gebäude

- **Vision:** Wenige Gebäude mit Ausbaustufen, jedes mit spürbarer Wirkung, zusammen eine **sinnvolle Geld-Senke**. Die KI baut sie wie der Mensch.
- **Heute:** Acht Gebäude, Bauzeit je Stufe 1/2/3/5/7 Spieltage. **Reha** senkt je Stufe Dauer und Chance von Verletzungen um 6 %. Der Fanshop wird zum **Fanartikel-Gebäude** (Ertrag × Fan-Faktor), neu ist die **Marketing-Zentrale** (Ertrag × Beliebtheit, Stempel `gebaeudeArten`). Die KI baut aus Überschuss in mehr Stufen (Stempel `gebaeudeUeberschuss`). Reiter „Stadt“ mit Iso-Bildern der Gebäude.
- **Offen:** Die Rendite der Gebäude soll etwa 15 % der Einnahmen betragen, im Live-Stand wurde zuletzt fast nichts gebaut; Lagezentrum und Akademie sind teils ohne Wirkung; Messung am echten Spiel.

### Scouting

- **Vision:** **Nebel statt Zahl**: nie „~Zahl“ um den wahren Wert, Sortieren und Filtern verraten nichts. Scouting-Aufträge wie im FM (Bereich oder Stärken wählen, nach Marktwert und Gehalt filtern, fortlaufend aufdecken); die KI nutzt dasselbe.
- **Heute:** Aufträge (der erste gratis, jeder weitere kostet je Spieltag, mit Office-Stufe günstiger, KI bzw. Chefscout ist Standard), Marktwert als Spanne, Alters-Wörter nur über die Scouting-Stufe, Duelle geben Wissen (PR #2880).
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
- **Während des Spiels 2–3 Eingriffe:** Zuruf, Taktikwechsel, Auswechseln, Auszeit. Sie ändern Verhalten, nie pauschal Werte. **Kein No-Brainer-Knopf**, mal klappt es, mal nicht. *Stand 21.12.: Konzept (Trainerbank, Befehle für Rundfahrt und TDM, PR #2381) ist gemergt, Code fehlt in allen Disziplinen; vor dem Spiel wirken Aufstellung, Kapitän, Formkarte und Delegation.*
- **Einsetzen macht man selbst.** Ein Assistent (optimiert einsetzen bzw. alle einsetzen) ist optional.
- **Schwierigkeitsgrade der KI:** Konzept steht und ist von Chris freigegeben (13.12., `docs/design/ki-schwierigkeitsgrade-konzept-13-12.md`), gebaut ist noch nichts. Vier Stufen (Leichenschmaus, Blutzoll = KI von heute, Fegefeuer, Höllenschlund). Leitplanke: Eine höhere Stufe trifft bessere Entscheidungen (Transfers, Training, Einsatz), bekommt aber nie bessere Zahlen oder mehr Information und schummelt nie.
- **Die KI nutzt alle Features wie der Mensch** und sieht beim Scouting nur Bereiche. Upgrades machen auch sie besser. Sie geht beim Geld denselben Weg wie der Mensch: erst den Vorstand um Budget bitten, dann Kredit, dann verkaufen; sie kauft nur, was sie halten kann, füllt zuerst den Kader und baut Gebäude aus Überschuss. KI-Teams treffen Entscheidungen mit einem **Grund**, der im Transferverlauf steht.
  - GMs haben Investitionsvorlieben (Scouting, Training, Reha).
  - Ihre Entscheidungen erscheinen nachvollziehbar in den Liga-News (Transfers, Gerüchte, „warum geboostet“).
- **Kein Gummiband.** Sponsoren sichern die unteren Plätze so ab, dass man mit Sparen im Plus bleibt, auch in tieferen Ligen.

## Zwischen den Spieltagen

- **3–5 Minuten zu tun, mehr als heute, aber kein Zwang.** Gewollt:
  - Inbox-Ereignisse mit Entscheidung und Gedächtnis. **Konzept 21.12. (entschieden, nichts gebaut; Bericht im Projektordner `inbox-events/konzept-21-12.md`):** Ereignis-Briefe auf **drei Ebenen**, Spieler, Team, Liga/Welt, selten und mit einfachen Entscheidungen (2 bis 3 Antworten mit festen, sichtbaren Folgen, Frist 2 Spieltage, Standardantwort, Gedächtnis im Ereignisbuch). Takt: **3 Briefe je Halbserie und Team**, höchstens ein neuer je Spieltag. Balancing: die Wertung bleibt unberührt, Geld hat immer eine Gegenpartei (Strafen gehen in den Ligageld-Topf, der Vorstand straft nie), Gewöhnung statt Deckel. Welt: zuerst nur Schlagzeile zum bestehenden Weltfaktor, ein Zwischenschock (±5 bis 12 %) erst nach Modellrechnung und Chris' Ja. Ton der Briefe ernst, Humor nur in Kommentar und Liga-Zeitung. Auslöser liefern auch die Langzeit-Leiden. Baureihenfolge E0 Kern, E1 Börsen-Schlagzeile, E2 Brief im Postfach, danach Liga-Zeitung, Spieler-Briefe, Kabine, Verein, Gerüchte (dürfen scheitern, Zahlen nie), Liga-Lagen, Doping und Legenden.
  - Trainingsereignisse.
  - Private Ereignisse: Urlaub, „Chef, kann ich an Spieltag X fehlen?“.
  - Liga-News: Gerüchte, Skandale, Dopingfälle.
  - Kleine Fan-Infos.
  - Ereignisse lassen sich an den GM delegieren.
- **Nicht gewollt:** Pressekonferenzen, Spielergespräche.
- **Gebäude:** wenige, mit Ausbaustufen und Bauzeit; Vision und Stand im Abschnitt „Geld, Gehalt und Märkte“.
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

**Wann Chris selbst spielt (Early Access, Chris 21.12.):** Sobald die echte Schlussmessung (echter Draft, eine Saison bis Start Saison 2, dann weitere Kontrollpunkte) die Ampeln der Zielliste im Wesentlichen auf Grün zeigt, meldet der Koordinator „spielbar“. Was „gut genug“ heißt, steht in `docs/design/spiel-ziele-spielbar.md`; ob die Werte dort Chris' Maß sind, ist offen (siehe unten).

## Offen (Chris)

- Zuteilung der Hallensprecher (Silas bzw. Radio-DJ) je Disziplin. Die Stimmen sind seit 12.12. fest (siehe Kommentatoren); der Radio-DJ hat die Stimme „Classic Radio DJ“ (`b6cd2532…`) und das Aussehen des Satyr-Crooners.
- **Zielliste bestätigen:** Die Zahlen in `docs/design/spiel-ziele-spielbar.md` sind teils Chris-Entscheide, teils Messwerte, teils Vorschläge des Koordinators (dort gekennzeichnet). Vorschläge gelten, bis Chris widerspricht.
- Pflicht für 1.0 gegen Ausbau trennen (Messlatte der 20 Disziplinen, `/mnt/project-files/plan/disziplin-vision-20-12.md`): welche Punkte müssen sein, welche sind Kür.
- Stand der KI-Schwierigkeitsgrade ist Konzept (freigegeben), Bau offen; die Reihenfolge gegenüber Verletzungsfolgen, Leiden und Ereignissen legt der Koordinator fest.
