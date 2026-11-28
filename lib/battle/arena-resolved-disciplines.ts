/**
 * ZWEI MENGEN SEIT DER PPS-DUELL-BRUECKE (16.10., docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md):
 *
 *  - `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS` (weiter unten, frueher `ARENA_RESOLVED_DISCIPLINE_IDS`):
 *    die Disziplinen, deren Motor an die Arena-Pipeline ANGESCHLOSSEN ist — Chassis-Dispatch im
 *    Headless-Runner, PPS-Referenz, Impact-Konfig. Die gesamte Herleitung unten (Wellen,
 *    Kalibrierungen) beschreibt diese Menge.
 *  - `ARENA_RESOLVED_DISCIPLINE_IDS` (ganz unten): die Teilmenge, deren Arena-Ergebnis in einem
 *    Battle-Save TATSAECHLICH zaehlt. Nur wer die Pflichtabnahme aus CLAUDE.md besteht (rho je Spiel
 *    > 0,75 -- Mindestschranke seit 17.11., vorher 0,80 -- UND Pp-Abweichung ≤ 25 in zwei Saatstroemen,
 *    Tabelle data/generated/disziplin-abnahme.json)
 *    oder fuer das verfehlte Kriterium auf Chris' Ausnahmeliste steht (`ARENA_ABNAHME_AUSNAHMEN`, je Kriterium), darf hier stehen
 *    — `tests/disziplin-abnahme-guard.test.ts` schlaegt sonst fehl. Jede angeschlossene, aber nicht
 *    abgenommene Disziplin laeuft in Battle Mode ueber die PPS-Duell-Bruecke (2/1/0 aus dem
 *    PPS-Score desselben Fixtures), nie mehr ueber die Rangtabelle.
 *
 * ARENA_RESOLVED_DISCIPLINE_IDS — eigene Datei ohne Fremd-Importe (A3-Nachtrag, docs/pm-
 * briefings/projektmanager-plan-kampfmodell-umsetzung-20-09.md §3.2), aus demselben Grund wie
 * `arena-seed.ts` daneben: `FoundationBattleArenaHost.tsx` ("use client", Browser-Bundle) muss
 * wissen, ob die aktuell gezeigte Disziplin arena-aufgeloest ist, OHNE dafuer
 * `lib/resolve/battle-mode-arena-team-points.ts` zu importieren — jene Datei zieht ueber
 * `arena-headless-runner.ts` Playwright/`node:fs`/`node:net` etc. mit, die in einem Next.js-
 * Client-Bundle nicht aufloesbar sind (`Module not found: Can't resolve 'fs'/'dns'/'net'/'tls'/
 * 'http2'`). Diese Datei ist deshalb bewusst der EINE Ort fuer diese Menge; `battle-mode-arena-
 * team-points.ts` re-exportiert sie von hier, damit bestehende Importe unveraendert weiterlaufen.
 *
 * Arena-aufgeloeste Disziplinen (Plan Abschnitt 3.2, Option a, seit der Gewichtheben-
 * Produktivierung erweitert). JEDER Code-Pfad, der wissen muss "wird dieser Spieltag arena-
 * aufgeloest", prueft Mitgliedschaft in DIESER Menge -- nie einen Disziplins-Literal-Vergleich
 * (`=== "basketball"` o.ae.) direkt. Ein Eintrag hier reicht NICHT allein: eine neue Disziplin
 * braucht zusaetzlich einen Eintrag in `ARENA_IMPACT_KONFIG_JE_DISZIPLIN` (individuelle PPs) und,
 * falls sie ein anderes Chassis als Feldspiel/Buehnen-Heben braucht, Motor-Anbindung in
 * `arena-headless-runner.ts`.
 *
 * PRODUKTIVIERUNGSWELLE 1 (docs/design/speed-schach-showcase-produktivierung.md, 06.09.):
 * Speed-Schach und Showcase sind die vierte und fuenfte Arena-aufgeloeste Disziplin -- ueber
 * ZWEI NEUE Buehnen-Chassis (`ARENA_BUEHNE_DUELL_DISCIPLINE_IDS`/`ARENA_BUEHNE_AUFTRITT_
 * DISCIPLINE_IDS`, arena-headless-runner.ts), nicht ueber das bestehende Feldspiel-/Buehnen-
 * Heben-Chassis. STAFFEL WAR IN DIESER WELLE NOCH NICHT DABEI (Stand 06.09.) -- der Grund von
 * damals ist SEIT PR #827 UEBERHOLT und wird hier korrigiert statt stehen gelassen: der
 * Kommentar sprach von einem `bahnTeamstand()`-Befund `{seiten:[...], gewertet:false}` fuer
 * Staffel. NACHGESEHEN (10.09., Audit Abschnitt 4.1, docs/design/
 * gesamtstand-fertigstellungsgrad-alle-disziplinen-09-10.md): das stimmt seit PR #827 fuer KEINE
 * der fuenf Bahnen mehr -- `bahnTeamstand()` liefert fuer Staffel `wertung:"etappe"` mit
 * `gewertet:true` (Rang der Etappenleistung je Laeufer aus `bahnRangliste()`), fuer Takeshi's
 * Castle `wertung:"burg"`/`gewertet:true` (burgwertung), fuer Spurt/Time-Trial/Climbing
 * `wertung:"rang"`/`gewertet:true`. Der eigentliche Blocker war nie die fehlende Wertung,
 * sondern ACHSE 2 (kein Arena-Chassis fuer die Bahn) -- s. `ARENA_BAHN_DISCIPLINE_IDS`
 * (arena-headless-runner.ts) und `spieleBahn()` (battle-mode.engine.js). Mit der Bahn-
 * Produktivierung (10.09., Ziel 3) faellt dieser Blocker fuer Staffel/Spurt/Takeshi's
 * Castle/Time-Trial weg -- alle vier stehen jetzt unten in `ARENA_RESOLVED_DISCIPLINE_IDS`.
 *
 * PRODUKTIVIERUNGSWELLE 2 (docs/pm-briefings/opus-overseer-plan-naechste-disziplinen-09-09.md,
 * 09.09.): EISKUNSTLAUF, BREAKING, WETTESSEN, TENNIS und FECHTEN -- die sechste bis zehnte
 * arena-aufgeloeste Disziplin. Damit laeuft die HAELFTE des Feldes ueber die Arena statt ueber
 * den alten PPS-Rang-Pfad.
 *
 * WARUM GENAU DIESE FUENF, UND WARUM DAS EINE REINE KONFIGURATIONSAENDERUNG IST. Zwei
 * unabhaengige Achsen muessen erfuellt sein, und beide sind es hier nachweislich:
 *
 *  1. RANGTREUE BESTANDEN. Alle fuenf liegen kaderfest ueber der 0,80-Schranke aus CLAUDE.md
 *     (`data/generated/rangtreue-basislinie.json`, 24 Spiele je Kader-Variante, Median ueber
 *     fuenf echte Team-Paarungen): Eiskunstlauf 0,875 · Breaking 0,869 · Wettessen 0,845 ·
 *     Tennis 0,825 · Fechten 0,816. Sie sind damit die fuenf am hoechsten bewerteten
 *     Disziplinen des Feldes, die die Schranke bestehen UND noch nicht angeschlossen waren.
 *  2. CHASSIS EXISTIERT BEREITS. Keine der fuenf braucht eine neue Motor-Funktion: Eiskunstlauf/
 *     Breaking/Wettessen laufen ueber `spieleBuehneAuftritt()` (Showcases Chassis aus Welle 1),
 *     Tennis/Fechten ueber `spieleBuehneDuell()` (Speed-Schachs Chassis). Das ist EXAKT der Fall,
 *     den der Kommentar oben vorhersagt -- "eine reine Konfigurationsaenderung (Eintrag hier plus
 *     eigene PPS-Referenz/Kurvenkonstanten) statt eines zweiten Sonderfalls". Der Diff dieser
 *     Welle an `public/mockups/battle-mode.engine.js` ist deshalb LEER.
 *
 * BAHN-PRODUKTIVIERUNG (10.09., docs/pm-briefings/opus-plan-feinschliff-vier-disziplinen-09-10.md
 * Abschnitt 6): STAFFEL (rho 0,915, die beste des Feldes), TAKESHI'S CASTLE (0,861) und
 * TIME-TRIAL (0,828) sind die elfte bis dreizehnte arena-aufgeloeste Disziplin -- ueber das NEUE
 * Bahn-Chassis (`ARENA_BAHN_DISCIPLINE_IDS`, arena-headless-runner.ts,
 * `window.__arena.spieleBahn()`), das ERSTE MAL fuer ein ganzes Chassis statt einer Buehnen-
 * Unterart. Der Dispatch ist fuer diese drei identisch (`MOTOREN[bd]` wird fuer jede `BAHN_ART`-
 * Disziplin in derselben Schleife registriert, battle-mode.engine.js) -- ein `spieleBahn()`, das
 * nur Takeshi bediente, haette kuenstlich verengt werden muessen.
 *
 * SPURT JETZT DABEI, DER OPUS-REVIEW-FUND F1 IST BEHOBEN (Produktionsanbindung 14.09.): am
 * 10.09. bestand rho 0,871 die Schranke, ABER `BAHN_ART.spurt.jeSeite` war 4 statt 6 -- die
 * einzige der vier Bahnen, bei der Motor-Feldgroesse und Saison-Maximalfeldgroesse
 * auseinanderfielen (die Saison wuerfelt fuer JEDE Disziplin gleichverteilt 2..6 Laeufer je
 * Seite, `buildSeasonPlayerCountByDiscipline()`). Gegen den echten Spielstand gemessen
 * (`runArenaFixtures()`, 32 Teams, 64 Fixtures) fuehrte das in ALLEN 64 Fixtures zu einem
 * Boxscore mit zu wenigen Eintraegen (512 statt 768) UND in 4 von 64 Fixtures zu einem Team,
 * das seine Aufstellung nicht angewendet bekam (4 gegen 2 statt 4 gegen 4) -- echte
 * Punkteverzerrung, kein kosmetischer Fehler.
 *
 * DER FIX: `BAHN_ART.spurt.jeSeite` 4 -> 6 (public/mockups/battle-mode.engine.js), dieselbe
 * Feldgroesse wie die anderen drei Bahnen, plus die zwei fehlenden Slots (drivephase/
 * photofinish, `lib/lineups/matchday-slot-roles.ts` fuehrte sie schon). Kaderfest (n=24)
 * gemessen: rho/Spiel 0,894 (Spannweite 0,138, Saison 0,916) -- BESSER als vorher bei jeSeite
 * 4 (0,871/0,236/0,905). Die PPS-Referenz unten wurde GEGEN DEN REPARIERTEN MOTOR neu gezogen
 * (die alte Datei war bei n=4..6 auf denselben 512 Boxscore-Eintraegen je 64 Fixtures
 * eingefroren, s. deren `hinweis`-Feld vor dieser PR).
 *
 * FOOTBALL-VORARBEIT (PPS-Referenz gezogen 15.09.), ABER **NICHT PRODUKTIV GESCHALTET** --
 * ACHSE 2 (eigener `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`-Eintrag, `scripts/ziehe-football-pps-
 * referenz.ts`, `data/generated/football-pps-referenz.json`) ist fertig und unten eingetragen,
 * aber ACHSE 1 (Rangtreue) ist zwischenzeitlich WIEDER GERISSEN. Der Korridor-Refit Runde 2
 * (14.09., docs/pm-briefings/opus-review-pr-884-football-runde1-09-10.md) hatte rho je Spiel auf
 * 0,516 -> 0,813 gehoben, ueber der 0,80-Schranke -- DIESE MESSUNG GALT VOR PR #934. #934
 * ("eine Wahrheit" fuer Footballs Gewichtsquelle: Kaderbildschirm-Anzeige, KI-Kauf UND
 * Minispiel-Rezept lesen jetzt DENSELBEN Wert) hat densselben Fund behoben, den Hockey/
 * Basketball/Buehne/Bahn schon hatten (`p.d[disziplin] || 0` fehlte), UND DAMIT rho je Spiel
 * (kaderfest, `node scripts/miss-alle-disziplinen.mjs 24 football`) auf 0,722 GESENKT -- unter
 * die Schranke. Root Cause (Review-Konsens): die jetzt erstmals wirklich einkoppelnden Slot-
 * Rollen-Ziele auf power/health/speed/torment verstaerken den Slot-Bonus-Effekt im Feldspiel-
 * Chassis staerker, als der Korridor-Refit vorausgesetzt hatte. Football laeuft ueber DASSELBE
 * Feldspiel-Chassis wie Basketball/Hockey (`spieleFeldspiel()`, `FELDSPIEL_ART.football` existiert
 * bereits im Motor) -- kein neuer Dispatch, keine neue Verzweigung in `ppsAusArenaImpact()`.
 * ANDERS ALS HOCKEY braucht Football KEINE eigene Rolle mit eigener Wertformel: der Football-Plan
 * sieht bewusst keinen Kicker-Slot vor (Field Goals laufen ueber eine feste Distanzformel), und
 * der Passer wird motor-intern pro Snap per gewichteter Verlosung gezogen
 * (`fkLos(off,"PASSGENAUIGKEIT")`), nicht ueber einen fest zugewiesenen Aufstellungs-Slot wie
 * Hockeys Torwart -- die Referenz-Ziehung braucht deshalb nur die besten n nach Football-Eignung,
 * genau wie Basketballs Skript (s. `scripts/ziehe-football-pps-referenz.ts` Kopfkommentar fuer
 * die volle Begruendung). DIE REFERENZ UND DER `ARENA_IMPACT_KONFIG_JE_DISZIPLIN`-EINTRAG BLEIBEN
 * BEWUSST STEHEN -- das ist die Vorarbeit fuer den Moment, in dem eine dedizierte Football-
 * Balance-Runde rho unter der neuen, einzig wahren Gewichtsquelle wieder ueber 0,80 bringt
 * (Ansatzpunkt: Slot-Bonus-Staerke fuer Football reduzieren, oder Rezept C neu fitten). Bis
 * dahin steht Football unten ABSICHTLICH NICHT in `ARENA_RESOLVED_DISCIPLINE_IDS` -- ein
 * Eintrag in `ARENA_IMPACT_KONFIG_JE_DISZIPLIN` OHNE Eintrag in `ARENA_RESOLVED_DISCIPLINE_IDS`
 * ist der Normalzustand fuer eine vorbereitete, aber noch nicht produktiv geschaltete Disziplin
 * (die Querpruefung in `battle-mode-arena-team-points.ts` prueft nur die Richtung "resolved -> hat
 * Konfig", nie umgekehrt, s. dortiger Kommentar) und aendert am Laufzeitverhalten nichts:
 * `loeseArenaImpactKonfigAuf()` wird fuer eine nicht-resolved Disziplin nie mit ihrer
 * `disciplineId` aufgerufen.
 *
 * FOOTBALL-NACHTRAG (14.10., docs/design/football-kickoff-slot-plan-14-10.md, vier gemergte
 * Schritte: Kicker/Punter-Slot #1225, QB-Slot #1226, Kickoff-Return #1227 -- Konsistenz-Audit
 * 25.10., Opus-Review): DIE 0,722 IM ABSATZ OBEN IST NICHT MEHR DER AKTUELLE STAND, auch wenn sie
 * dort als historische Tatsache (Stand #934, 15.09.) weiter richtig steht. Nach den drei Schritten
 * (je kaderfest gemessen, `scripts/miss-alle-disziplinen.mjs 48 football` UND
 * `scripts/messe-arena-einfluss.mjs football`, zwei unabhaengige Saatstroeme) steht Football
 * zuletzt bei **rho 0,807 je Spiel** (Median, n=48, rho Saison 0,902) -- WIEDER UEBER der
 * 0,80-Schranke. **Der Blocker ist seither Pp, nicht mehr rho** -- aber die am 14.10. gemessene
 * Pp-Abweichung (64,6/61,7, zwei Stroeme) war selbst UNGUELTIG: sie verglich gegen
 * `BASIS_JE_DISC.football`, und das ist seit PR #934 der Spiel-Eignungs-Override
 * (`spiel-eignung-overrides.ts`), nicht die gesperrte Matrix -- Football ist die einzige der
 * zwanzig Disziplinen mit dieser Abweichung (Task #196, 25.10., `PP_MATRIX_JE_DISC` in
 * `battle-mode.engine.js` behebt das fuer alle Pp-Messwerkzeuge). FRISCH KORRIGIERT GEGEN DIE
 * ECHTE MATRIX: Pp-Abweichung **121,0/120,1** -- NOCH WEITER ueber der 25-Pp-Schranke als vorher
 * berichtet, nicht naeher daran. spirit (Matrixgewicht 25, mechanisch 0 %) ist die groesste
 * Einzelabweichung; sechs der zwoelf Matrixattribute (awareness, will, spirit, intelligence,
 * charisma, stamina) tragen weiterhin mechanisch praktisch nichts bei (s. `stand-aller-
 * disziplinen.md` Abschnitt 14 fuer die volle Attributtabelle und die Begruendung, warum keine
 * neue Rezeptkalibrierung versucht wurde -- der einzige Hebel mit genug Gewicht, TEAMGEIST, ist
 * im aktuellen Rezept bereits nachweislich gescheitert). Football steht deshalb WEITERHIN nicht
 * unten in `ARENA_RESOLVED_DISCIPLINE_IDS`. `data/generated/disziplin-abnahme.json` (Schluessel
 * "football") haelt den korrigierten Stand (25.10.) jetzt fest; die frueher kursierenden Zahlen
 * (0,722/47,3 hier, 0,818/47,3 in frueheren Doku-Stellen, UND die 64,6/61,7 vom selben Tag) sind
 * alle ueberholt.
 *
 * FOOTBALL-NACHTRAG 2 (15.11., Chris: "bitte keine PPS Bruecken mehr nutzen [...] ich wuerde es
 * bevorzugen wenn du es auf ueber 0,8 gebalanced bekommst"): der Override-Rueckbau (b5731dd6f,
 * 14.11.) hat Footballs Eignungsquelle auf die offizielle Matrix zurueckgesetzt, aber das
 * `rezept:`-Feld in `FELDSPIEL_ART.football` (battle-mode.engine.js) NIE mitgezogen -- es blieb
 * das alte, gegen den Override gefittete "Rezept C" stehen, in dem `spirit` (Matrixgewicht 25,
 * das GROESSTE Einzelgewicht) und `charisma` (4) in KEINER Zelle vorkommen. Frisch nachgemessen
 * (Task #136, 15.11.): rho je Spiel **0,248** (Spannweite 0,809 -- groesser als der Messwert
 * selbst), Pp **113,2/116,2** -- das Fuenffache der 25er-Schranke. Diese PR behebt den
 * Verdrahtungsfehler: das am 14.11. bereits fertig entworfene, aber nie gemergte "Runde 1"-Rezept
 * (`docs/design/football-rezept-matrix-budget-14-11.md`, Branch
 * `claude/football-rezept-matrix-budget-14-11`, PR #1463) ist jetzt wirklich im `rezept:`-Feld
 * produktiv -- Pp **18,3** (bestanden, nahe am Optimum <15), rho je Spiel **0,525** / Saison
 * **0,685** (unabhaengig reproduziert 15.11., bit-identisch zum 14.11.-Wert). Massive Verbesserung
 * auf BEIDEN Kennzahlen gegenueber dem stehen gelassenen Rezept-Bug, aber rho bleibt WEITERHIN
 * unter der 0,75er-Mindestschranke und der 0,80er-Zielschranke aus CLAUDE.md. FUENF unabhaengige
 * weitere Hebel (vier Spaltenseiten-Varianten plus ein `FK_LOS_KAPPA`-Sweep, s. Rezept-Kommentar
 * in `battle-mode.engine.js` fuer die volle Liste und Zahlen) wurden am 14./15.11. probiert und
 * verworfen -- alle landen rho im selben Band 0,50-0,58. Befund: `TEAMGEIST` traegt 52,7 % des
 * GESAMTEN mechanischen Gewichts der Disziplin und ist die einzige Zelle mit genug Masse fuer
 * `spirit`s 25 Budgetpunkte, aber `spirit` korreliert in diesem Motor nachweislich schwach mit dem
 * simulierten Spielausgang -- ein struktureller Befund, kein weiter optimierbares Rezeptdetail.
 * Ein echter Durchbruch braeuchte einen neuen, substanziellen Motor-Kanal fuer `spirit` (eigene
 * Formelaenderung mit Korridor-Refit, keine Rezeptfrage mehr) -- eine Entscheidung fuer Chris,
 * s. Rezept-Kommentar. Football bleibt deshalb bewusst NICHT in
 * `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS`/`ARENA_RESOLVED_DISCIPLINE_IDS` (rho-Schranke verfehlt,
 * keine Chris-Ausnahme dafuer vergeben -- Chris' Auftrag war ausdruecklich "keine PPS-Bruecken
 * mehr", nicht "noch eine Ausnahme").
 *
 * FOOTBALL-NACHTRAG 3 (15.11., NFL-RUNDE, docs/design/football-opus-review-nfl-15-11.md -- Chris:
 * "lass opus das diesmal bitte zu ende bearbeiten [...] dass das abgenommen ist"): der in
 * NACHTRAG 2 geforderte MOTOR-Kanal ist gebaut. Vier neue Mechaniken in `battle-mode.engine.js`
 * (FB_NFL, resolveLaufNfl/resolvePassNfl): Linien-Duelle je Snap fuer jeden nicht ballfuehrenden
 * Spieler (ESPN Pass Block/Pass Rush/Run Stop Win Rate als Vorbild), Tackling mit Yards nach
 * Kontakt und gebrochenen Tackles, Fumbles bei jedem Kontakt plus Faenger-Haende
 * (BALLSICHERHEIT: mechanisch 0 % -> 13,6 %), Money Downs (TEAMGEIST: 52,7 % -> 14,5 %), dazu
 * erstmals ein Live-Kanal fuer AUSDAUER (Ermuedung in der Linie). Rezept per Budget-Methode neu
 * gebaut (Zeilen = gesperrte Matrix, Spalten = neue Sondierung; Matrix selbst unangetastet).
 * GEMESSEN: rho je Spiel **0,854** (n=48, Median der Kaderfamilie, Saison 0,937; n=24: 0,874),
 * Pp **15,3 / 16,0** (n=48, Saatstroeme 0 / 10 000 000). BEIDE Pflichtkriterien regulaer
 * bestanden -- KEINE Ausnahme noetig, die von Chris erlaubte 0,75er-Mindestschranke wird gar nicht
 * gebraucht. Die 19 anderen Disziplinen sind bit-identisch (pruefe-wertung-fingerabdruck.mjs:
 * nur die drei Football-Eintraege aendern sich). Football steht seither in beiden Mengen unten.
 *
 * BASKETBALL-NACHTRAG (18.10., PR #1289 "Give-and-Go-Schneiden", Task #123 -- Konsistenz-Audit
 * 25.10.): dieselbe Verschiebung wie bei Football, nur in die andere Richtung. Vorher 0,795 je
 * Spiel (16.10., unter der Schranke), nach PR #1289 **rho 0,810** (n=12 statt der sonst ueblichen
 * 24/48 -- wiederholte Browser-Abstuerze in dieser Session, s. PR-Text -- deshalb schwaecher
 * abgesichert als der Standardumfang, aber die einzige vorliegende Nachmessung) -- Rangtreue
 * besteht jetzt. **Pp verbesserte sich deutlich (43,0/44,7 -> 25,9/30,1), bleibt aber ueber der
 * 25-Pp-Schranke** -- der Blocker fuer Basketball ist seither Pp, nicht mehr rho.
 * `data/generated/disziplin-abnahme.json` (Schluessel "basketball") haelt diesen Stand (Commit
 * f6098377) fest; die 0,795 unten im Mengen-Kommentar war der Stand VOR dieser PR.
 *
 * BASKETBALL-NACHTRAG 2 (25.10., Task #194 Teil 2, docs/design/stand-aller-disziplinen.md
 * Abschnitt 17): letzter Blocker (Pp) geschlossen, OHNE ABWEHR oder LAUFTEMPO anzufassen -- der
 * Hebel war ZWEITCHANCE (torment/speed runter, awareness hoch, spirit hoch, isoliert von ABWEHR
 * gedreht, s. Kommentar dort in `public/mockups/battle-mode.rezepte.js`). Pp 25,9/30,1 -> 22,9/
 * 17,6 (beide Stroeme unter der 25-Schranke). rho dabei NICHT nur gehalten, sondern verbessert:
 * miss-feldspiel-rangtreue.mjs 0,832/0,825 -> 0,877/0,883, miss-alle-disziplinen.mjs (kaderfamilie-
 * Median, 5 Kader, n=24) 0,832. Basketball ist deshalb seit dieser Runde vollstaendig gewertet --
 * das macht Basketball zur VIERZEHNTEN Disziplin in `ARENA_RESOLVED_DISCIPLINE_IDS`, NICHT "20/20":
 * sechs Disziplinen bleiben weiterhin draussen (Football, Hockey, I-Spy, Battlefield, TDM, Mini-DM
 * -- s. die Liste "WER BEWUSST DRAUSSEN BLEIBT" unten). Die urspruengliche PR-Beschreibung von
 * Task #194 Teil 2 behauptete faelschlich "20/20"; das ist eine unabhaengig gepruefte Korrektur
 * (Opus-Review 26.10., s. docs/design/stand-aller-disziplinen.md).
 *
 * CLIMBING-KALIBRIERUNG (16.09., docs/design/climbing-kalibrierung-16-09.md): Climbing stand
 * bis hierhin bewusst draussen (rho 0,782 je Spiel kaderfest, 0,010 unter der 0,80-Schranke) --
 * derselbe Fall wie Football unten, nur mit dem billigeren Ausgang. `scripts/messe-arena-
 * einfluss.mjs climbing 48` zeigte 35 Pp Abweichung zur Matrix: Stamina/Determination/Speed
 * liefen 5-7 Pp ueber ihrem Matrixgewicht, waehrend WILL (Matrix 8) mit 2,3 % praktisch tot las
 * und HEALTH (Matrix 10) mit 4,8 % nur gut halb so viel wie sein Gewicht brachte.
 * `scripts/sondiere-feldspiel-subskills.mjs climbing` fand die Ursache: ROBUST -- wo genau
 * diese beiden Attribute mit 24/32 % ihr groesstes Zuhause hatten -- traegt mechanisch 0,0 %
 * (sein einziger Kanal, das 0,3-Gewicht in der Reserve-Obergrenze neben STEHENs 0,7, ist zu
 * schwach, um je zu zaehlen), waehrend STEHEN mit 30 % der schwerste aller sieben Sub-Skills
 * ist. Einziger Eingriff: `BAHN_ART.climbing.rezept.STEHEN` nimmt WILL/HEALTH statt eines
 * Teils von Stamina/Determination auf (public/mockups/battle-mode.engine.js) -- Abweichung zur
 * Matrix 35 -> 19,4 Pp, rho je Spiel kaderfest **0,782 -> 0,834** (Spannweite 0,191 -> 0,209,
 * Saison 0,839 -> 0,860). Alle uebrigen neunzehn Disziplinen bit-identisch nachgemessen (reine
 * Sub-Skill-Gewichtsverschiebung innerhalb eines einzelnen Bahn-Rezepts, kein gemeinsamer
 * Bahn-Code beruehrt). Eigene PPS-Referenz gezogen (`scripts/ziehe-buehne-pps-referenz.ts
 * climbing`, `chassis:"bahn"`, `katalogStandardgroesse` 6 aus dataAdapter.ts) -- derselbe
 * Dispatch wie die anderen vier Bahnen, `ARENA_BAHN_DISCIPLINE_IDS` in arena-headless-
 * runner.ts erweitert.
 *
 * WER BEWUSST DRAUSSEN BLEIBT, und aus welchem Grund (zuletzt nachgezogen 15.11.,
 * Konsistenz-Audit -- volle Zahlen/Quellen je Disziplin in data/generated/disziplin-abnahme.json):
 *  - FOOTBALL: SEIT 15.11. NICHT MEHR DRAUSSEN, s. FOOTBALL-NACHTRAG 3 oben (NFL-Runde: rho 0,854
 *    je Spiel, Pp 15,3/16,0, beide regulaer bestanden).
 *  - SHOWCASE und I-SPY: root-caused (15.11., s. SHOWCASE-I-SPY-AUSNAHME-NACHTRAG unten) --
 *    reines Kaderfamilie-Rauschen (A/B-Test: derselbe Code auf der alten Kaderfamilie liefert
 *    0,839/0,817, auf der aktuellen nur 0,781/0,776), keine Mechanik-Luecke. Beide stehen seitdem
 *    wieder in `ARENA_RESOLVED_DISCIPLINE_IDS`, gedeckt durch Chris' rho-Ausnahme (Pp besteht fuer
 *    beide regulaer).
 *  - BATTLEFIELD (0,399, 15.10.) und TDM (0,324, 07.10.) -- NICHT mehr 0,251/0,253, die Zahlen aus
 *    der allerersten Produktivierungswelle (05.09., ueberholt von mehreren seitherigen Messrunden,
 *    u. a. Domination-Layer 22.09. und V9-Handwerk-Versuch 07.10.): ACHSE 1 fehlt bei beiden klar.
 *  - MINI-DM: kein Mitglied dieser Chassis-Menge und wird es nie (eigener Pod-Resolve-Pfad, s.
 *    MINI_DM_FFA_VORLAUF_AKTIV unten) -- strukturell aussen, nicht "durchgefallen". Die alte
 *    0,094 hier war die FFA-Variante VOR dem 13.10./21.10.-Umbau und nicht mehr aussagekraeftig:
 *    das feste 4-Team-Chassis besteht (rho je Runde 0,80, 13.10.), die neue variable-k-FFA-
 *    Spieler-Ebene (rhoJeEvent) besteht dagegen bei KEINEM k=2..6 (0,608-0,686, 24.10.) -- s.
 *    disziplin-abnahme.json Schluessel "mini-dm"/"mini-dm-ffa" fuer beide Zahlen.
 *  - BASKETBALL: ab dieser Zeile NICHT mehr in dieser Liste, s. BASKETBALL-NACHTRAG 2 oben --
 *    Task #194 Teil 2 (25.10.) hat den letzten Blocker (Pp) geschlossen und Basketball steht
 *    seitdem in `ARENA_RESOLVED_DISCIPLINE_IDS` (als vierzehnte Disziplin).
 *  - HOCKEY: ab dieser Zeile NICHT mehr in dieser Liste (15.11., s. HOCKEY-NACHTRAG unten) --
 *    Pp besteht jetzt regulaer (richtig gepoolt gemessen), rho bleibt unter der Schranke und wird
 *    weiterhin durch Chris' Ausnahme gedeckt. Hockey steht deshalb seit dieser Runde in
 *    `ARENA_RESOLVED_DISCIPLINE_IDS`.
 *
 * HOCKEY-NACHTRAG (15.11., Chris' Top-Prio-Auftrag "Hockey/Football ueber die echte Simulation"):
 * die bis dahin gueltige Pp-Zahl (38,5/81,5, Task #195, 25.10.) war ein MESSFEHLER, nicht ein
 * Mechanik-Befund -- sie stand auf n=24 und zwei EINZELNEN, UNGEPOOLTEN Stroemen. Die eigene
 * spaetere Diagnose (docs/design/hockey-pp-messbasis-10-11.md, 10.11.) deckte auf: ein einzelner
 * Hockey-Strom hat wegen der geringen Ereignisdichte je Attributhebung einen RAUSCHBODEN von
 * 35-40 Pp -- auch dann, wenn die Mechanik die Matrix exakt trifft. Erst der ueber drei
 * UNABHAENGIGE Roh-Stroeme GEPOOLTE Wert (`scripts/poole-arena-einfluss.mjs`) ist aussagekraeftig;
 * eine Simulation mit dem gemessenen Rauschen sagt dafuer einen Median von 22,5 Pp voraus (n=144).
 *
 * Ein paralleler Opus-/Fable-Review (PR #1475, docs/design/
 * hockey-matrix-verbesserungsvorschlaege-15-11.md) vermutete genau das ("der heute gueltige
 * Pp-Wert ist wahrscheinlich nah an 10,4, aber nicht neu verifiziert") und riet von einer vollen
 * Sinkhorn-Budget-Rezeptumstellung (wie bei Football/Basketball/Bahn) ausdruecklich AB: zweimal
 * zuvor durchgerechnet (`hockey-rezept-ursache.md`, `hockey-ueber-080-versuch2.md`), beide Male
 * verschlechterte sie rho (0,582/0,755 bzw. 0,595/0,769 gegen die committete 0,647/0,860-Basis),
 * weil sie Hockeys fuehrendes, am staerksten mit der Eignung korrelierendes Attribut (power)
 * gegen schwach oder negativ korrelierende Attribute (spirit, speed) tauscht -- ein Verstoss
 * gegen CLAUDE.mds eigene Vorrangregel (rho vor Pp-Optimierung, "nicht die Pp-Zahl auf Kosten
 * von rho optimieren").
 *
 * DIESE RUNDE AENDERT DESHALB KEINE ZEILE DES REZEPTS -- nur die Messmethode: zwei unabhaengige
 * GEPOOLTE Stroeme (je drei Roh-Saatstroeme a n=48, 288 Laeufe insgesamt), exakt nach der in
 * hockey-pp-messbasis-10-11.md festgelegten Vorschrift. ERGEBNIS: Pool 1 (Saaten 0/1e7/2e7)
 * 13,9 Pp, Pool 2 (Saaten 3e7/4e7/5e7) 21,8 Pp -- BEIDE unter der 25-Pp-Schranke (volle
 * Einzelstrom-Werte und Attributtabellen in `data/generated/disziplin-abnahme.json`, Eintrag
 * "hockey"). rho bleibt bei 0,700 je Spiel / 0,784 (nur Feldspieler) -- unveraendert unter der
 * 0,80-Schranke, weiterhin durch `ARENA_ABNAHME_AUSNAHMEN` gedeckt (deckt NUR rho, nie Pp).
 * Hockey besteht damit erstmals BEIDE Pflichtkriterien (Pp regulaer, rho per Ausnahme) und steht
 * ab dieser Runde unten in `ARENA_RESOLVED_DISCIPLINE_IDS`.
 *
 * SHOWCASE-I-SPY-AUSNAHME-NACHTRAG (15.11., Task #136/#144): dieselbe Runde, die Hockey oben
 * bestehen liess, fand fuer Showcase und I-Spy zunaechst das Gegenteil -- frisch gemessen bei
 * n=48 (zwei Saatstroeme, gegen die aktuelle live-save-Kaderfamilie) fiel Showcase auf rho 0,781
 * und I-Spy auf rho 0,776, beide bestaetigt unter der 0,80-Schranke (kein n=24-Zufallsbefund wie
 * bei Climbing im selben Audit). Beide wurden deshalb kurzzeitig aus `ARENA_RESOLVED_DISCIPLINE_IDS`
 * genommen (PR #1481). Root-Cause-Untersuchung (noch am selben Tag): ein direkter A/B-Test --
 * derselbe Code, einmal gegen die ALTE Kaderfamilie (03.09.-Save, auf der I-Spy zuletzt 0,817/0,811
 * und Showcase 0,835 mass) und einmal gegen die AKTUELLE (31.10.-Save) -- reproduzierte die alten
 * Werte fast exakt auf der alten Kaderfamilie (I-Spy 0,817, Showcase 0,839) und die neuen, durch-
 * gefallenen Werte auf der aktuellen. Das isoliert die Ursache zweifelsfrei: reines Kaderfamilie-
 * Rauschen (ein einzelnes Teampaar bei I-Spy, coldsteel-direlegion, faellt von 0,817 auf 0,676 --
 * genau das Phaenomen aus CLAUDE.mds "Was rho drueckt, ist oft gar kein Fehler"), keine Mechanik-
 * oder Code-Regression. `dd6be9df9` (Buehnen-Slot-Paarungs-Fix, selber Tag) wurde direkt per Diff
 * ausgeschlossen -- er beruehrt nur den `art.duell`-Block/`baueHebenDuelle()`/`baueGauntlet()`, nie
 * `baueSchatzsuche()` (I-Spy) oder die generische Buehne-Auftritt-Kette (Showcase).
 *
 * Chris, 15.11., auf genau diese Zahlen (0,781/0,776, beide Pp bestehen regulaer) hin: rho-Ausnahme
 * eintragen wie bei Hockey, damit beide von der PPS-Duell-Bruecke runter sind. Eine echte
 * Mechanik-Ueberarbeitung der geteilten Buehne-Auftritt-Formel (um die Kaderfamilie-Empfindlichkeit
 * zu senken) bliebe riskant fuer die anderen sieben Disziplinen auf demselben Chassis
 * (Eiskunstlauf/Breaking/Wettessen/Tennis/Fechten/Gewichtheben/Speed-Schach) und wurde deshalb
 * NICHT versucht. Beide stehen seitdem wieder in `ARENA_RESOLVED_DISCIPLINE_IDS`, mit einer neuen
 * `ARENA_ABNAHME_AUSNAHMEN`-Zeile je Disziplin (deckt nur rho). Volle Zahlen weiterhin in
 * `data/generated/disziplin-abnahme.json`.
 *
 * I-SPY-NACHTRAG (27.10., Task #197, docs/design/organisch-tdm-battlefield-ispy-27-10.md):
 * Chris' Leitlinie vom 27.10. ("alle muessen organisch durchlaufen, die Bruecke ist nur
 * Notfall-Backup") hat die alte offene Frage (G1*-Toleranz statt rho-Schranke, s.
 * docs/design/i-spy-fable-empfehlung-02-10.md 10.5) ueberholt: statt einer Ausnahme eine
 * Kalibrierrunde, die die Schranke regulaer nimmt. Zwei Hebel, beide im Motorkommentar
 * "KALIBRIERRUNDE 3" bei BUEHNE_ART["i-spy"] hergeleitet: 32 statt 8 Ticks (Verlaesslichkeit;
 * die alte "+0,011"-Zahl war ueberholt, und die Tick-Messung braucht mitskalierte rundenDauer
 * wegen des 120-s-Deckels in MOTOREN.lauf()) und Tresor 45 statt 60 (Validitaet: verdiente
 * Punktmasse je Raetselart naeher an der Matrix). Kaderfest, n=48 je Paarung: rho je Spiel
 * 0,749 -> 0,817 (Standard-Saatstrom) / 0,710 -> 0,811 (zweiter Strom), 5 von 5 Paarungen
 * besser; Pp 14,6 / 15,0 (messe-arena-einfluss.mjs i-spy 48, Saatversatz 0 / 10 000 000);
 * G1* auf beiden Stroemen erfuellt; Kadergroessen 2..5 alle ueber 0,84; Spiegeltest 480 Laeufe
 * 51,7 %. Chassis: `spieleBuehneAuftritt()` (ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS), eigene
 * PPS-Referenz (data/generated/i-spy-pps-referenz.json). Beobachtungsliste: der Abstand zur
 * Schranke ist auf dem zweiten Strom nur 0,011.
 *
 * I-SPY-NACHTRAG 2 (17.11., Knack-Motor V2, docs/design/ispy-knacken-ortswahl-schubsen-17-11.md):
 * Knacken als Balken je Truhe, Ortswahl mit Persoenlichkeit, Schubsen am Doppelmoebel. rho je Spiel
 * 0,776 -> 0,845 (n=48), Pp 16,4 / 14,0; PPS-Referenz neu gezogen. Die rho-Ausnahme in
 * ARENA_ABNAHME_AUSNAHMEN ist damit nicht mehr tragend.
 */
export const ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS: ReadonlySet<string> = new Set([
  "basketball",
  "gewichtheben",
  "hockey",
  "speed-schach",
  "showcase",
  // Produktivierungswelle 2 (09.09.), s. Kommentar oben.
  "eiskunstlauf",
  "breaking",
  "wettessen",
  "tennis",
  "fechten",
  // Bahn-Produktivierung (10.09., Ziel 3), s. Kommentar oben.
  "staffel",
  "takeshis-castle",
  "time-trial",
  // Spurt-Produktionsanbindung (14.09.): Feldgroessen-Fund F1 behoben, s. Kommentar oben.
  "spurt",
  // Climbing-Kalibrierung (16.09.): eigene Rezeptkalibrierung hebt rho ueber die Schranke,
  // s. Kommentar oben.
  "climbing",
  // I-Spy (27.10., Task #197): Kalibrierrunde 3, s. I-SPY-NACHTRAG im Kommentar oben.
  "i-spy",
  // FOOTBALL (15.11., NFL-Runde, s. FOOTBALL-NACHTRAG 3 im Kommentar oben): Motor-Ueberarbeitung
  // (Linien-Duelle, Tackling, Ballsicherheit, Money Downs) plus Budget-Rezept -- rho 0,854 je
  // Spiel, Pp 15,3/16,0, beide regulaer bestanden. PPS-Referenz gegen den neuen Motor neu gezogen.
  "football",
  // TDM (TDM-Gefecht-Verdrahtung 11.11.): `tdmGefecht()` ueber das neue Kampf-Chassis
  // (`ARENA_KAMPF_DISCIPLINE_IDS`, arena-headless-runner.ts), s. TDM_GEFECHT_VORLAUF_AKTIV und
  // den Eintrag in ARENA_RESOLVED_DISCIPLINE_IDS unten fuer die Abnahmezahlen.
  "tdm",
]);

/** Die zwei Pflichtkriterien aus CLAUDE.md: Rangtreue (rho je Spiel > 0,75 Mindestschranke seit 17.11., Ziel > 0,80) und Budget-Methode (Pp ≤ 25). */
export type AbnahmeKriterium = "rho" | "pp";

export type AbnahmeAusnahme = {
  /** GENAU die Kriterien, die Chris abgenommen hat — jedes andere prueft der Waechter normal weiter. */
  deckt: readonly AbnahmeKriterium[];
  begruendung: string;
};

/**
 * CHRIS' AUSDRUECKLICH BESTAETIGTE AUSNAHMEN von der Pflichtabnahme, JE KRITERIUM (Projektaufsicht
 * 16.10.): eine Ausnahme deckt nur das, was Chris tatsaechlich abgenommen hat. Nur mit Zitat/Quelle,
 * neue Eintraege und neue Kriterien NUR mit Chris' Bestaetigung.
 *
 * HOCKEY: Chris hat die Rangtreue abgenommen — vor dem 21.09., also bevor die Pp-Pruefung Pflicht
 * wurde. Eine Pp-Ausnahme gibt es nicht und war auch nie noetig: die Pp-Zahl, die Hockey lange
 * verfehlen liess (38,5 / 81,5, Task #195, 25.10.), war selbst ein Messfehler (zwei einzelne,
 * UNGEPOOLTE n=24-Stroeme bei einem Rauschboden von 35-40 Pp je Einzelstrom) -- richtig, nach der
 * fuer Hockey dokumentierten Methode (drei Roh-Stroeme gepoolt,
 * `docs/design/hockey-pp-messbasis-10-11.md`) gemessen, BESTEHT Hockey Pp inzwischen regulaer
 * (13,9 / 21,8 Pp, zwei unabhaengige Pools, 15.11., s. HOCKEY-NACHTRAG oben und
 * `data/generated/disziplin-abnahme.json`). Diese Ausnahme deckt deshalb weiterhin nur das, was sie
 * schon immer gedeckt hat -- rho, das unveraendert unter der 0,80-Schranke liegt (0,700 je Spiel,
 * kaderfest) und auch unter der seit 17.11. geltenden Mindestschranke 0,75.
 *
 * SHOWCASE/I-SPY: Chris, 15.11., auf den root-gecausten Befund hin (reines Kaderfamilie-Rauschen,
 * s. SHOWCASE-I-SPY-AUSNAHME-NACHTRAG oben) -- rho-Ausnahme analog Hockey, NICHT weil die Mechanik
 * die Matrix falsch trifft, sondern weil die aktuelle Kaderfamilie zufaellig ein paar enge Paare
 * zieht, die kein Motor ordnen kann. Pp besteht fuer beide regulaer (Showcase 11,1/12,7, I-Spy
 * 14,6/15,0).
 *
 * MINDESTSCHRANKE 0,75 (Chris, 17.11.: "Rangtreue auf 0,75 als min legen"): Showcase (0,781) und
 * I-Spy (0,776) liegen damit ueber der harten Untergrenze und bestehen rho REGULAER -- ihre beiden
 * Eintraege unten sind seither nicht mehr tragend (tests/disziplin-abnahme-guard.test.ts haelt das
 * fest), bleiben aber bis zu Chris' Entscheidung stehen. Tragend bleibt nur Hockey (0,700 < 0,75).
 */
export const ARENA_ABNAHME_AUSNAHMEN: ReadonlyMap<string, AbnahmeAusnahme> = new Map([
  [
    "hockey",
    {
      deckt: ["rho"],
      begruendung:
        "CLAUDE.md, Abschnitt 'Die Abnahme jeder Disziplin': Chris hat die Feldspieler-Rangtreue von Hockey " +
        "ausdruecklich abgenommen (Star Rang 1 in 58 %, erste zwei 78 %, kaderfest; docs/design/hockey-opus-review-nhl.md 5.3). " +
        "Gilt NUR fuer rho — eine Pp-Ausnahme hat Chris nie gegeben.",
    },
  ],
  [
    "showcase",
    {
      deckt: ["rho"],
      begruendung:
        "Chris, 15.11., nach root-gecaustem Befund (A/B-Test: derselbe Code liefert auf der alten Kaderfamilie " +
        "0,839, auf der aktuellen nur 0,781 -- reines Kaderfamilie-Rauschen, keine Mechanik- oder Code-Regression, " +
        "s. SHOWCASE-I-SPY-AUSNAHME-NACHTRAG oben): rho-Ausnahme analog Hockey statt Mechanik-Risiko fuer die " +
        "anderen sieben Disziplinen auf demselben Buehne-Auftritt-Chassis. Pp besteht regulaer (11,1/12,7).",
    },
  ],
  [
    "i-spy",
    {
      deckt: ["rho"],
      begruendung:
        "Chris, 15.11., nach root-gecaustem Befund (A/B-Test: derselbe Code liefert auf der alten Kaderfamilie " +
        "0,817, auf der aktuellen nur 0,776 -- reines Kaderfamilie-Rauschen, ein einzelnes Teampaar " +
        "(coldsteel-direlegion) faellt von 0,817 auf 0,676, keine Mechanik- oder Code-Regression, s. " +
        "SHOWCASE-I-SPY-AUSNAHME-NACHTRAG oben): rho-Ausnahme analog Hockey. Pp besteht regulaer (14,6/15,0).",
    },
  ],
]);

/**
 * DIE DISZIPLINEN, DEREN ARENA-ERGEBNIS IN EINEM BATTLE-SAVE ZAEHLT (s. Kopfkommentar). Jeder
 * Eintrag MUSS in `ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS` stehen UND laut
 * data/generated/disziplin-abnahme.json bestehen (oder in `ARENA_ABNAHME_AUSNAHMEN` stehen) —
 * erzwungen von tests/disziplin-abnahme-guard.test.ts. Stand 16.10.: Messwerte und Begruendung je
 * Disziplin in docs/design/pps-duell-bruecke-punkteverhaeltnis-16-10.md Abschnitt 3 -- seither
 * zweimal einzeln nachgezogen (Football 14.10., Basketball 18.10., s. "WER BEWUSST DRAUSSEN
 * BLEIBT" im Kommentar oben); aktuellster Stand je Disziplin immer in
 * data/generated/disziplin-abnahme.json.
 */
/**
 * MINI-DM-FFA-VORLAUF-SCHALTER (PR 5 des 6-PR-Opus-Plans 21.10., "Vorlauf-Verdrahtung", 24.10.).
 *
 * Mini-DM laeuft NICHT ueber dieses generische Chassis-Set — es hat einen eigenen Pod-Resolve-Pfad
 * (`lib/resolve/mini-dm-pod-resolve.ts`, vier Teams statt eines Zweier-Duells, 2-1-0-0 statt
 * Sieg/Unentschieden/Niederlage) und wird deshalb hier NIEMALS eingetragen (s.
 * `tests/disziplin-abnahme-guard.test.ts`, "Mini-DM ist NICHT arena-gewertet"). Dieser Schalter ist
 * der Mini-DM-eigene Analog-Schalter dazu: `lib/battle/arena-vorlauf-service.ts` prueft ihn, um zu
 * entscheiden, ob ein Mini-DM-Spieltag echte FFA-Rohdaten bekommt (`MiniDmFfaPodRohdaten`, ueber
 * `lib/resolve/mini-dm-ffa-matchday.ts` -> `berechneMiniDmPodOverrides({ ffaRohdatenByPodId })`,
 * mini-dm-pod-resolve.ts PR 4) oder beim bisherigen PPS-Pod-Pfad bleibt.
 *
 * CHRIS' ENTSCHEIDUNG (24.10., per Rueckfrage auf PR 3s ehrlichen Befund
 * `data/generated/disziplin-abnahme.json` Schluessel "mini-dm-ffa"): die Spieler-Ebene-Rangtreue
 * (rho je Event, die CLAUDE.md-massgebliche Zahl) liegt bei JEDEM k=2..6 unter 0,80 (0,608-0,686) —
 * schlechter als das bereits live geschaltete Hockey (0,670). TROTZDEM werden ALLE k=2..6
 * verdrahtet, weil CLAUDE.md ("Die Abnahme jeder Disziplin", Abschnitt zu Star-/Paartreue bei
 * kleinem n) genau diesen Fall vorwegnimmt: eine Saison hat je Disziplin nur eine Handvoll Spiele,
 * die nackte Rangkorrelation ist bei kleinem n die UNEHRLICHERE Abnahme. Mini-DMs Stern-/Paartreue
 * ist durchweg GUT (Star Rang 1 76-81 %, erste zwei 93-95 %, Paare ab 15 Punkten Abstand 99 %
 * richtig, bei jedem k) — vergleichbar mit Hockeys bereits von Chris abgenommener Star-Rangtreue
 * (58 %/78 %, `ARENA_ABNAHME_AUSNAHMEN` oben). Diese Faelle sind nicht identisch (Hockeys Ausnahme
 * deckt nur `rho`, Mini-DM steht nicht einmal in `ARENA_RESOLVED_DISCIPLINE_IDS` und braucht deshalb
 * keinen Eintrag in jener Map), aber dieselbe Begruendung trifft hier zu — Chris hat sie fuer
 * Mini-DM ausdruecklich bestaetigt, nicht diese PR von sich aus angewendet.
 *
 * NORMALER ROLLOUT-SCHALTER, wie jede andere Disziplin beim Scharfschalten einen hatte (hier ein
 * eigener Boolean statt eines Mengen-Eintrags, weil Mini-DM kein Chassis-Set-Mitglied ist/wird):
 * `false` faellt sofort und vollstaendig auf den bisherigen PPS-Pod-Pfad zurueck (Rollback in einer
 * Zeile, kein Deploy-Wettlauf) — `berechneMiniDmPodOverrides()` behandelt fehlende
 * `ffaRohdatenByPodId` ohnehin schon immer als "kein FFA-Ergebnis fuer diesen Pod", s. dortiger
 * Kommentar.
 */
export const MINI_DM_FFA_VORLAUF_AKTIV = true;

/**
 * BATTLEFIELD-POD-VORLAUF-SCHALTER (02.11. abends, docs/design/battlefield-pod-ffa-02-11.md
 * Abschnitt 7). Battlefield laeuft wie Mini-DM NICHT ueber das generische Chassis-Set (vier Teams je
 * Pod, 2-1-0-0) und steht deshalb NIE in `ARENA_RESOLVED_DISCIPLINE_IDS`. Dieser Schalter entscheidet,
 * ob der Arena-Vorlauf fuer einen Battlefield-Spieltag das GEFECHT JE ORT rechnet
 * (`runBattlefieldPodMatchday()`) und der Pod daraus gebucht wird, oder ob er beim PPS-Pod bleibt.
 *
 * ABNAHME (Chris' Entscheidung fuer das Mini-DM-Muster, 02.11.; beide Pflichtkriterien regulaer
 * bestanden, KEINE Ausnahme noetig): rho je Kampf k=2..6 0,861-0,923 (zwei Saatstroeme, kaderfest),
 * Pp 4,8-20,2 (n=48, zwei Stroeme), data/generated/battlefield-pod-gefecht-abnahme.json. Chris'
 * Ausnahme fuer k=2/3 vom 01.11. galt nur dem PPS-Pod und wird fuer den Motor nicht gebraucht.
 * FRISCH NACHGEMESSEN 15.11. (Budget-Konservierung fuer alle 20): rho je Kampf 0,874-0,917 bei
 * jedem k=2..6 in beiden Saatstroemen, Pp 4,3-8,2 -- beide Kriterien bestanden, Pp unter dem
 * Optimum <15. Seither traegt auch `data/generated/disziplin-abnahme.json` (Schluessel
 * "battlefield") diese Pod-Zahlen als Kopfwerte statt der des ungewerteten Zweier-Duells.
 *
 * `false` (oder `OLY_BATTLEFIELD_POD_VORLAUF=aus` auf dem Server, s. arena-vorlauf-service.ts) faellt
 * sofort auf den PPS-Pod zurueck; bereits fertig gerechnete Snapshots buchen wie bei Mini-DM weiter
 * mit ihrem Ergebnis.
 */
export const BATTLEFIELD_POD_VORLAUF_AKTIV = true;

/**
 * BATTLEFIELD-POD-FORMAT (17.11., docs/design/vier-teams-staffel-battlefield-17-11.md Abschnitt 3).
 * Chris am 17.11.: "battlefield hat auch 0 dynamik ... 5 Punkte zum Dominieren ... pro sekunde ein
 * punkt". `"orte3"` ist das abgenommene Gefecht je Ort (Nord/Mitte/Sued, bit-identisch zum Stand vor
 * dem 17.11.); `"domination5"` das Fuenf-Punkte-Format mit Respawn, 1 Punkt je Sekunde und gehaltenem
 * Punkt und Teams, die sich selbst aufteilen (`bfd5Gefecht()` in battle-mode.engine.js).
 *
 * EINE Konstante fuer Buchung UND Anzeige: der Liga-Runner (`runBattlefieldPodFixtures`) reicht sie als
 * `optionen.format`, der Arena-Host als `echterKader.battlefieldPod.format` -- gezeigt = gebucht. Im
 * Standard wird das Feld gar nicht erst gesetzt (Eingabe-Hash und Ergebnis Zeichen fuer Zeichen wie
 * vorher). Umschalten ist Chris' Entscheidung nach Sichtung; die Abnahmezahlen stehen im Dokument.
 */
export type BattlefieldPodFormat = "orte3" | "domination5" | "domination5frei";
/**
 * SEIT 22.11. STEHT DER STANDARD AUF "domination5" (Welle 4 der Arbeitsliste 21.11., docs/design/
 * battlefield-5punkte-22-11.md). Das ist nur die VORGABE fuer Aufrufer ohne Spielstand; gebucht und gezeigt wird
 * das Format je Spieltag aus dem Spielstand-Stempel (`battlefieldFormatFuer()`, lib/resolve/battlefield-format.ts,
 * Rueckweg-Schalter `OLY_BATTLEFIELD_FORMAT=alt`): ein im alten Format gebuchter Spieltag bleibt "orte3".
 * SEIT 28.11. "domination5frei" (docs/design/battlefield-bau-28-11.md); Rueckweg `OLY_BATTLEFIELD_FORMAT=domination5`.
 */
export const BATTLEFIELD_POD_FORMAT: BattlefieldPodFormat = "domination5frei";

/**
 * `optionen`-Zusatz fuer `spieleBattlefieldPod()`: IMMER ausdruecklich `{ format }` (seit 22.11.; vorher fehlte das
 * Feld im Standard "orte3"). Ausdruecklich, damit Buchung und Anzeige nie auf die Motor-Vorgabe angewiesen sind.
 */
export function battlefieldPodFormatOption(
  format: BattlefieldPodFormat = BATTLEFIELD_POD_FORMAT,
): { format: BattlefieldPodFormat } {
  return { format };
}

/**
 * BAHN-POD-VORLAUF-SCHALTER (Liga-Verdrahtung 02.11., docs/design/bahn-pod-vier-teams-01-11.md
 * Abschnitt 6). Takeshi's Castle und Staffel stehen in `VIERER_POD_DISCIPLINE_IDS` UND hier in
 * `ARENA_RESOLVED_DISCIPLINE_IDS`: an einem Spieltag MIT Pods faehrt der Arena-Vorlauf fuer sie kein
 * Zweier-Duell mehr, sondern das echte Vier-Team-Rennen (`lib/resolve/bahn-pod-matchday.ts`), und die
 * Liga bucht dessen Platzierung (`lib/resolve/bahn-pod-resolve.ts`). An einem Spieltag OHNE Pods
 * (Liga nicht durch 4 teilbar) laeuft wie bisher das Duell.
 *
 * Abgenommen im Vier-Team-Format ohne Ausnahme: rho je Rennen 0,84-0,93 bei jeder Kadergroesse,
 * Pp 9,3-22,0 in zwei Saatstroemen (Dokument Abschnitt 5.3), das Duell bleibt bit-identisch.
 *
 * `false` (bzw. `OLY_BAHN_POD_VORLAUF=aus` auf dem Server, s. arena-vorlauf-service.ts) laesst das
 * Rennen weg: die Pods fallen dann auf den PPS-Pod zurueck (Eignungs-Score, wie Battlefield) -- das
 * Zweier-Duell kommt dadurch NICHT zurueck, weil der Pod in der Wertung Vorrang hat.
 */
export const BAHN_POD_VORLAUF_AKTIV = true;

/**
 * TDM-GEFECHT-VORLAUF-SCHALTER (TDM-Gefecht-Verdrahtung 11.11., docs/design/
 * tdm-gefecht-abnahme-10-11.md). ANDERS ALS Mini-DM-FFA/Battlefield-Pod/Bahn-Pod oben ist TDM
 * ein normales ZWEISEITIGES Duell (kein Vier-Team-Pod) und braucht deshalb KEINE eigene
 * Vorlauf-/Rohdaten-Infrastruktur -- `tdmGefecht()` laeuft ueber dieselbe generische
 * Chassis-Weiche wie Buehne/Bahn (`ARENA_KAMPF_DISCIPLINE_IDS`, arena-headless-runner.ts,
 * `window.__arena.spieleTdmGefecht()`), und TDM steht deshalb UNTEN tatsaechlich in
 * `ARENA_RESOLVED_DISCIPLINE_IDS`, nicht nur in einem eigenen Boolean wie Battlefield/Mini-DM.
 * Dieser Schalter ist trotzdem derselbe Server-Notschalter-Typ wie die drei oben (eigene
 * Variable, weil diese Datei client-importierbar ist und kein `process.env` lesen darf, s.
 * Kopfkommentar) -- `determineArenaDisciplineContexts()` (arena-vorlauf-service.ts) prueft ihn
 * VOR der generischen `ARENA_RESOLVED_DISCIPLINE_IDS`-Mitgliedschaft und laesst "tdm" bei
 * `false`/`OLY_TDM_GEFECHT_VORLAUF=aus` aus den Kandidaten faellt -- der Spieltag faellt dann
 * automatisch auf die PPS-Duell-Bruecke zurueck (keine Mitgliedschaft in dieser Menge mehr nur
 * fuer diesen einen Aufruf, nicht ein zweiter Dispatch-Pfad).
 *
 * ABNAHME (10.11., beide Pflichtkriterien regulaer bestanden, KEINE Ausnahme noetig, neu
 * nachgemessen auf dem main-Stand dieser PR nach dem Anzeige-Treue-Fix PR #1372): rho je
 * Gefecht (Median) 0,800-0,827 bei jeder Kadergroesse k=2..6 und beiden Saatstroemen -- ueber
 * der 0,80-Schranke; Pp-Abweichung 14,2-16,8 (k=6, zwei Stroeme) -- klar unter der 25-Schranke.
 * FRISCH NACHGEMESSEN 15.11. (Protokollstandard n=48 statt n=24): rho 0,801-0,839, Pp 14,6/14,7
 * -- unter dem Optimum <15, ohne Code- oder Hebelaenderung.
 * `scripts/miss-tdm-gefecht-abnahme.mjs`, `data/generated/disziplin-abnahme.json` Schluessel
 * "tdm". OHNE jede Kalibrierung (BF_FFA_GRUND-Werte 1:1 uebernommen, wie beim Prototyp 10.11.).
 */
export const TDM_GEFECHT_VORLAUF_AKTIV = true;

export const ARENA_RESOLVED_DISCIPLINE_IDS: ReadonlySet<string> = new Set([
  "gewichtheben",
  "speed-schach",
  // SHOWCASE (15.11., s. SHOWCASE-I-SPY-AUSNAHME-NACHTRAG im Kopfkommentar): rho 0,781 je Spiel
  // (n=48, bestaetigt) liegt unter der 0,80-Schranke, root-gecaust als reines Kaderfamilie-
  // Rauschen -- Chris' rho-Ausnahme (ARENA_ABNAHME_AUSNAHMEN) deckt das, Pp besteht regulaer.
  "showcase",
  "eiskunstlauf",
  "breaking",
  "wettessen",
  "tennis",
  "fechten",
  "staffel",
  "takeshis-castle",
  "time-trial",
  "spurt",
  "climbing",
  // BASKETBALL (Task #194 Teil 2, 25.10., s. BASKETBALL-NACHTRAG 2 im Kopfkommentar): letzter
  // Blocker (Pp 25,9/30,1) auf 22,9/17,6 gesenkt, rho dabei verbessert statt nur gehalten --
  // bestanden auf beiden Pflichtkriterien, deshalb ab jetzt gewertet.
  "basketball",
  // I-SPY (seit 27.10., Kalibrierrunde 3; 15.11. kurz entfernt und per rho-Ausnahme zurueckgeholt,
  // s. SHOWCASE-I-SPY-AUSNAHME-NACHTRAG im Kopfkommentar): rho 0,776 je Spiel (n=48, bestaetigt)
  // liegt unter der 0,80-Schranke, root-gecaust als reines Kaderfamilie-Rauschen -- Chris' rho-
  // Ausnahme deckt das, Pp besteht regulaer.
  "i-spy",
  // HOCKEY (15.11., s. HOCKEY-NACHTRAG im Kopfkommentar): Pp 13,9/21,8 (zwei unabhaengige GEPOOLTE
  // Stroeme, je drei Roh-Saatstroeme a n=48) -- die alte Zahl 38,5/81,5 war ein Messfehler
  // (ungepoolte Einzelstroeme bei Hockeys dokumentiertem Rauschboden). Pp besteht damit regulaer;
  // rho (0,700 je Spiel) bleibt unter der Schranke und wird weiterhin durch Chris' bestehende
  // Ausnahme gedeckt (ARENA_ABNAHME_AUSNAHMEN, deckt nur rho). Sechzehnte gewertete Disziplin.
  "hockey",
  // TDM (TDM-Gefecht-Verdrahtung 11.11., s. TDM_GEFECHT_VORLAUF_AKTIV im Kommentar oben):
  // `tdmGefecht()` ersetzt die alte PPS-Duell-Bruecke (rho dort nur 0,324-0,404) -- rho
  // 0,800-0,827 / Pp 14,2-16,8, beide Pflichtkriterien regulaer bestanden, keine Ausnahme
  // (frisch 15.11., n=48: rho 0,801-0,839, Pp 14,6/14,7).
  // Siebzehnte gewertete Disziplin (Hockey ist die sechzehnte, s. oben).
  // `determineArenaDisciplineContexts()` prueft zusaetzlich
  // `TDM_GEFECHT_VORLAUF_AKTIV`, bevor TDM wirklich als Kandidat gilt (s. dort).
  "tdm",
  // FOOTBALL (15.11., NFL-Runde, s. FOOTBALL-NACHTRAG 3 im Kopfkommentar): der in NACHTRAG 2
  // verlangte Motor-Kanal ist gebaut -- Linien-Duelle je Snap, Tackling/Yards nach Kontakt,
  // Ballsicherheit bei jedem Kontakt, Money Downs. rho 0,854 je Spiel (n=48, Saison 0,937), Pp
  // 15,3/16,0 (zwei Saatstroeme) -- beide Pflichtkriterien regulaer bestanden, keine Ausnahme.
  // Achtzehnte gewertete Disziplin; draussen bleiben nur noch Battlefield und Mini-DM (beide mit
  // eigenem Pod-Pfad).
  "football",
]);
