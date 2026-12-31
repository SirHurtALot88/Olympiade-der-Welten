    football:{
      // MATRIX: spirit 25, torment 16, health 14, awareness 11, will 10,
      // determination 8, power 6, stamina 6, charisma 4.
      //
      // GESCHICHTE DES VORAB-PFADS (fuer die Nachwelt, jetzt abgeloest): 8 auf 24 Zuege je
      // Seite angehoben (16 -> 48 Ereignisse/Spiel), rho blieb bei 0,254 je Spiel / 0,559
      // Saison haengen — die Saisonzahl war der Deckel: die VORAB-Mechanik (48 unabhaengige
      // Zwei-Personen-Duelle ohne Downs, ohne Line of Scrimmage, ohne Serie, die enden
      // kann) belohnte nicht, was die Eignung misst. Football-Rollout-Plan (docs/design/
      // football-rollout-plan.md), frisch kaderfest nachgemessen vor dieser Runde: rho
      // 0,345 je Spiel / 0,699 Saison (schlechteste Disziplin von allen zwanzig).
      //
      // LIVE-MOTOR-MIGRATION (diese Runde, analog zu Hockeys Migration). Football bekommt
      // KEIN Schussuhr-Aequivalent im Basketball/Hockey-Sinn (eine Uhr, die einen
      // EINZELNEN Abschluss erzwingt) — die reale Entsprechung ist der Play Clock, der
      // einen SNAP erzwingt, s. `downs` unten. `schussuhr` traegt trotzdem denselben
      // Feldnamen wie bei Basketball/Hockey (generischer LIVE()-Block, s. Kommentar dort),
      // nur gelesen von football-eigenem Code (stepSnapPhase), nicht von
      // entscheideBallaktion. `perioden`/`periodenDauer` sind ECHTE NFL-Viertel (4x15min
      // real, hier wie ueberall zeitgerafft) — 4x70s haelt die Gesamt-Spielzeit nah an
      // Basketballs 360s, bei geschaetzt 12-16 Spielzuegen je Viertel (Snap-Formation +
      // Ergebnis-Anzeige brauchen je Zug laenger als ein einzelner Freiwurf).
      live:{perioden:4, periodenDauer:70, periodenPause:1.0, schussuhr:6, periodeWort:"Viertel",
        // DOWN/DISTANCE-KONZEPT statt einer reinen Schussuhr (Football-Plan Abschnitt B.2
        // Punkt 2, zengm `GameSim.football` als Formel-Referenz, Abschnitt A.2/A.3 dort).
        // PLATZHALTER, an der realen NFL-Regel orientiert, keine Kalibrierung dahinter.
        downs:{max:4, distanz:10, feldLaenge:100, startSpot:75,
          // fgReichweite: Yards bis zum GEGNERISCHEN Ziel, ab denen ein Field Goal in
          // Betracht kommt (Kick-Distanz waere spot+17, s. loeseVierterVersuch) —
          // real reicht das bis ~55-58 Yard Kickdistanz, also ~38-41 Yard Spielstand.
          fgReichweite:38, puntNetto:40, xpQuote:0.95}},
      // VESTIGIAL, wie bei Basketball/Hockey (s. dortiger Kommentar bei zuegeJeSeite):
      // der Live-Motor liest diese vier Felder nirgends, nur die Infotext-/Laufzeit-
      // Schaetzung (engine.js ~10586/16031) noch. Unveraendert aus dem Vorab-Pfad stehen
      // gelassen, keine neue Bedeutung.
      label:"Football", jeSeite:6, zuegeJeSeite:24, zugDauer:1.25,
      punkteNah:6, punkteFern:3, fernAnteil:0.30,
      // KEIN spielEignung MEHR (10.09., Fable-Entscheidung E3). Bis hierher stand hier ein
      // PROTOTYP-SCHALTER mit Footballs eigenen Gewichten (power 22, health 18, speed 14,
      // torment 12, determination 10, awareness 8, stamina 6, dexterity 4, spirit 3, will 3,
      // PR #803) — weil die Anzeige-Ordnung (p.d.football aus der Matrix) und die
      // Spiel-Ordnung auseinanderliefen (rho 0,427). Zwischen dem 10.09. und dem 14.11. las
      // die Anzeige-/Kauf-Seite GENAU DIESE Gewichte ueber einen Eintrag in
      // `lib/player-generator/spiel-eignung-overrides.ts`. RUECKGAENGIG GEMACHT (14.11.,
      // Chris: „football muss zu unserem system mit der matrix zurückkehren" —
      // docs/design/football-matrix-rueckkehr-14-11.md): der Override-Eintrag ist entfernt,
      // `p.d.football`/`BASIS_JE_DISC.football` tragen jetzt wieder die offizielle Matrix
      // (spirit 25, torment 16, health 14, awareness 11, will 10, determination 8, power 6,
      // stamina 6, charisma 4) wie jede andere Disziplin ohne Override. Eine Quelle statt zwei.
      wortAbwehr:"Tackle", wortBlock:"Sack", wortRebound:"Fumble-Recovery",
      // WERTUNGSTABELLE, WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5):
      // ERSETZT den Feldspiel-Default komplett (Basketball-Woerter/-Zaehlung passen nicht),
      // s. WERTUNG_FOOTBALL() weiter unten bei den anderen WERTUNG_*-Bauern.
      // FOOTBALL-GOAL-LINE-STAND (30.11.): im zweiten Format die eigene Tabelle (Blocks, Laeufe, Yards, Guete), sonst die Football-Tabelle.
      wertungTabelle:(basis,art)=>GF?WERTUNG_FOOTBALL_GOALLINE():WERTUNG_FOOTBALL(art),
      // KURVE: Footballs EIGENE Erfolgskurve (Struktur wie Hockeys, s. dortiger
      // KURVE-Kommentar) — AUSDRUECKLICH KEIN KURVE_BASKETBALL-Erbe, das war Hockeys
      // eigener Anfangsfehler (docs/design/hockey-eigene-erfolgskurve.md) und soll sich
      // hier nicht wiederholen.
      //
      // Anders als bei Basketball/Hockey sind die vier Tiers hier KEINE Distanz-zum-Ziel-
      // Ringe (ein Football-"Wurf" hat kein festes Ziel wie ein Korb oder ein Tor),
      // sondern PASS-TIEFEN: dunk=Checkdown/Screen hinter der Line of Scrimmage,
      // nah=kurzer Pass, mit=mittlerer Pass, fern=Deep Ball. loeseFootballPass() waehlt
      // die Tiefe aus Down/Distance (waehleFootballTier(), s. football-eigener Block
      // unten) und ruft dann dieselben drei generischen Funktionen
      // (lageBasisFuer/skillTeilFuer/steilerMake) wie jede andere Feldspiel-Disziplin.
      // Laufspielzuege (loeseFootballLauf()) nutzen diese Kurve NICHT — ein Laufzug ist
      // real eine kontinuierliche Yards-Verteilung um einen Mittelwert (zengm `truncGauss`,
      // Football-Plan Abschnitt A.3/B.4), keine Treffer/Fehltreffer-Wahrscheinlichkeit,
      // und bekommt deshalb eine eigene, kleinere Formel statt eines zweiten Kurve-Blocks.
      //
      // ALLE ZAHLEN HIER SIND PLATZHALTER — Football hat noch keinen einzigen Live-Lauf
      // hinter sich, gegen den man fitten koennte (derselbe Stand, in dem Hockeys erste
      // Kurve war, bevor scripts/miss-hockey-* sie eingemessen haben). `radien` bleibt aus
      // Struktur-Konsistenz stehen, hat fuer Football aber KEINE geometrische Bedeutung
      // (klassifiziereWurfdistanz() wird von Football nicht aufgerufen, s. dort).
      kurve:{
        // base NEU GEGEN DEN NFL-KORRIDOR GEFITTET, NACH skillMittel (Korridor-Refit-Runde,
        // Opus-Plan 10.09. Abschnitt 6.1, docs/pm-briefings/
        // opus-review-pr-884-football-runde1-09-10.md — der Nachtrag, der die Freigabe von
        // PR #884 an "Football darf NICHT in ARENA_RESOLVED_DISCIPLINE_IDS, bevor der
        // Korridor-Refit aus Runde 2 sitzt" bindet). GEMESSEN (node scripts/
        // miss-football-korridor.mjs 200, dieselbe Fit-Reihenfolge wie ueberall: steil/
        // skillMittel ZUERST, base/korrektur ZULETZT): mit dem unten neu gemessenen
        // skillMittel und unveraendertem base=0,20 lag die Completion-Quote noch bei 63,7 %
        // (Ziel 65,3 %) — 0,24 trifft 64,9 % bei Yards/Attempt 7,18 (Ziel 7,1).
        base:0.24,
        geoBonus:{dunk:0.34, nah:0.14, mit:0.0, fern:-0.18},
        radien:{dunk:0, nah:0, mit:0, fern:0}, // ohne Bedeutung, s. Kommentar oben
        // skillMittel NEU GEMESSEN (Korridor-Refit-Runde, Opus-Plan 10.09. Abschnitt 6.1):
        // der Wert unten (0,446) stammte aus der Zeit VOR fkLos()/FK_LOS_KAPPA=3 und ist
        // seit der Football-Runde-1-PR (#884) die FALSCHE Referenz — genau wie der Plan es
        // vorhersagt: "skillMittel ist mit kappa=3 die falsche Referenz geworden — die
        // Referenz muss der ERWARTETE Akteur der Lotterie sein, nicht der Kadermittelwert."
        // ALT: window.__arena.feldspielSubskills("football") auf dem 12-Spieler-Testkader
        // (Kadermittel, nicht lotteriegewichtet) lieferte PASSGENAUIGKEIT-Mittel 58,3,
        // TEAMGEIST-Mittel 48,2 -> 0,446.
        // NEU: node scripts/miss-football-korridor.mjs 120/200, ueber fsFbLog.passerPgSum/
        // passerTgSum/passerN (s. dortiger Kommentar und resolvePass unten) — misst den
        // TATSAECHLICH von fkLos(off,"PASSGENAUIGKEIT") gezogenen Passer, nicht den
        // Kaderschnitt. Gemessener Mittelwert: PASSGENAUIGKEIT 71,2 / TEAMGEIST 66,1 (zwei
        // unabhaengige 120er- bzw. 200er-Laeufe: 71,2/66,1 und 71,1/65,9) ->
        // 71,2*0,0060 + 66,1*0,0020 = 0,559. Kappa=3 zieht ueberproportional den staerksten
        // Passer je Snap — beabsichtigt fuer die Rangtreue, aber `skillMittel` MUSS diesem
        // verschobenen Erwartungswert folgen, sonst schlaegt der volle `steil`-Bonus auf
        // einen Akteur durch, der laengst ueber dem alten Mittel liegt (der mechanische
        // Grund fuer den Korridor-Shift auf 76,5 % Completion / 8,70 Yards je Attempt, den
        // die Runde-1-PR selbst schon so vorhergesagt und offengelassen hatte).
        // NFL-RUNDE (15.11.): mit dem neuen Rezept (PASSGENAUIGKEIT jetzt awareness-getragen)
        // misst miss-football-korridor.mjs 40 den gezogenen Passer bei 0,469 statt 0,559 — genau
        // die Nachziehpflicht, die dieser Kommentar beschreibt. Mit 0,469 trifft die Completion-
        // Quote 65,2 % (Ziel 65,3) bei 7,23 Yards/Versuch (Ziel 7,1).
        skillMittel:0.469,
        // steil UNVERAENDERT (rho zur Eignung 0,801 nach Rezept C, s. rezept-Kommentar
        // unten — der Steilheitsparameter selbst war nie der Befund dieser Runde).
        steil:14,
        korrektur:{dunk:0, nah:0, mit:0, fern:0},
        skillTerme:[{feld:"PASSGENAUIGKEIT",koeff:0.0060},{feld:"TEAMGEIST",koeff:0.0020}]
      },
      // SUB-SKILLS (Football-Plan Abschnitt D, Diskussionsvorschlag dort UMGESETZT statt
      // erneut entschieden): sieben Rollen wie Basketball/Hockey/Tennis, aber football-
      // eigen benannt statt der generischen AUFBAU/ABSCHLUSS/TECHNIK/ZWEITCHANCE/ABWEHR-
      // Erbschaft aus der Basketball-Ableitung. Kein FIELD-GOAL-GENAUIGKEIT-Eintrag (der
      // Plan selbst haelt fest: kein Kicker-Slot bei sechs Feldspielern, FGs laufen ueber
      // eine feste Distanzformel ohne Spielerattribut, s. loeseVierterVersuch).
      //
      // TURNOVER-ANFAELLIGKEIT DES PLANS -> hier BALLSICHERHEIT (Vorzeichen gedreht): jeder
      // andere Sub-Skill im ganzen Motor ist "hoeher = besser", und jedes generische
      // Werkzeug (Sinkhorn-Ausgleich in scripts/baue-feldspiel-rezept.mjs, die
      // Eignungs-Korrelation selbst) geht stillschweigend davon aus. Ein einzelner
      // "hoeher = schlechter"-Sub-Skill waere eine Falle fuer die naechste Rezept-Runde,
      // die dieser Auftrag nicht legen soll. BALLSICHERHEIT ist dieselbe Groesse, nur
      // positiv gedreht (real zengms `bsc`, Football-Plan Abschnitt A.4).
      //
      // SINKHORN-AUSGEGLICHEN SEIT DER REZEPT-FEINKALIBRIERUNG (s. weiter unten) — zur
      // Migrationszeit waren diese Gewichte noch reine Platzhalter, alle neun Matrix-
      // Attribute kamen nur "mindestens einmal vor". Was daraus wurde, steht direkt beim
      // `rezept:`-Feld unten.
      //
      // LAUFTEMPO NICHT VERGESSEN (Fund waehrend der Visualpruefung, Chris' Zusatzauftrag
      // 03.09.: alle zwoelf Spieler standen wie eingefroren da). `bewegeSpielerLive` liest
      // `u.LAUFTEMPO` FUER JEDE Feldspiel-Disziplin (tempoPx-Formel, engine.js Kommentar
      // "Laufen mit LAUFTEMPO als Basis") — es ist kein Basketball-eigenes Feld, sondern
      // ein ACHTER, disziplinuebergreifend erwarteter Rezept-Key neben den sieben
      // "fachlichen" Rollen (s. battle-mode.rezepte.js, Basketball/Hockey fuehren ihn
      // beide). Ohne ihn ist `u.LAUFTEMPO` `undefined`, `tempoPx` wird `NaN`, und JEDE
      // Positionsaktualisierung ab dem ersten Zielwechsel (`u.x+=NaN`) friert oder
      // zerstoert die Spielerposition dauerhaft — genau das lag hinter dem eingefrorenen
      // Spielfeld. Gewichte 1:1 von Basketball/Hockey uebernommen (`speed:52,stamina:32,
      // dexterity:16`), nicht neu erfunden: Lauftempo ist eine physische, keine football-
      // spezifische Eigenschaft.
      // REZEPT-NEUBAU (Rezept-Feinkalibrierung, Football-Kalibrierung-Runde, s.
      // docs/design/football-rezept-kalibrierung.md) NACH CHRIS' BUDGET-METHODE
      // (Sondierung + Sinkhorn, dasselbe Verfahren wie Hockey/Basketball/Arena/Bahn):
      // scripts/sondiere-feldspiel-subskills.mjs football 24 misst das mechanische
      // Gewicht jedes Sub-Skills im MOTOR (orthogonales Testrezept, ein Attribut je
      // Sub-Skill), scripts/baue-feldspiel-rezept.mjs football verteilt die neun
      // Football-Matrixattribute per Sinkhorn so auf die acht "fachlichen" Sub-Skills,
      // dass Zeile (Attributbudget) UND Spalte (gemessenes mechanisches Gewicht)
      // gleichzeitig aufgehen.
      //
      // AWARENESS BEWUSST NIE ALS TRAEGER GEWAEHLT (docs/design/football-rezept-
      // kalibrierung.md Abschnitt 2, dieselbe Falle wie Hockeys Speed/Spirit-Fund,
      // hockey-rezept-ursache.md): auf der echten Kaderfamilie (110 Spieler,
      // data/generated/kaderfamilie-live-save.json) korreliert awareness NEGATIV mit
      // der Football-Eignung (rho -0,34) — trotz drittschwerstem Matrixgewicht (11).
      // health/determination/will/power/charisma/spirit liegen alle deutlich positiv
      // (0,36 bis 0,54) und tragen die acht Sub-Skills stattdessen. Der Football-Plan
      // (Teil D) nennt awareness als EINEN moeglichen Traeger unter mehreren — die
      // Auswahl AUS den erlaubten Kandidaten ist Sache dieser Kalibrierung, keine
      // Abweichung von der Doku.
      //
      // PASSSCHUTZ/ABWEHR_LAUF lesen in der Sondierung 0 % mechanisches Gewicht (der
      // Bericht ordnet das als echten Motorbefund ein, nicht als Rezeptfehler: ihr
      // einziger Kanal zum EIGENEN feldspielWert() ist indirekt ueber eine zweite
      // gewichtete Verlosung) — MINDEST-Bodensatz 1 % wie ueberall sonst in
      // baue-feldspiel-rezept.mjs, damit kein Sub-Skill auf null Budget faellt.
      // LAUFTEMPO bleibt UNVERAENDERT (Bug-Fix vom 03.09., s. Motorkommentar oben):
      // physische Bewegungsgeschwindigkeit, kein fachlicher Sub-Skill, kein
      // Football-Matrixgewicht auf speed/dexterity — nicht Teil dieser Kalibrierung.
      // VERSUCHTE, WIEDER VERWORFENE ZWEITE FASSUNG (dokumentiert, damit die naechste
      // Runde denselben Weg nicht noch einmal geht — docs/design/football-rezept-
      // kalibrierung.md Abschnitt 4): eine Sub-Skill-Korrelation gegen die echte Football-
      // Eignung, GEMESSEN auf allen 110 Spielern der Kaderfamilie GEPOOLT (data/generated/
      // kaderfamilie-live-save.json), steigt deutlich, wenn ein Sub-Skill aus drei bis
      // fuenf gut korrelierenden Attributen gemischt wird statt aus ein bis zwei (ABWEHR_
      // PASS allein torment: rho 0,27 gepoolt; health+will+spirit+torment gemischt: rho
      // 0,92 gepoolt). Trotzdem mit genau diesen Mischungen bestueckt kaderfest GEMESSEN
      // (node scripts/miss-alle-disziplinen.mjs 24 football): rho je Spiel 0,342 (Spann-
      // weite 0,410), SCHLECHTER als die Fassung unten. Die gepoolte Korrelation ueber
      // fuenf verschiedene Kader-Paarungen hinweg ist offenbar kein verlaesslicher Proxy
      // fuer die Rangtreue INNERHALB einer einzelnen 6-gegen-6-Paarung — sie sagt, wie gut
      // ein Attribut-Mix die EignungsFORMEL nachbildet, nicht, wie gut er zwoelf konkrete
      // Spieler eines Spiels der Groesse nach ordnet. Nicht eingebaut.
      //
      // DIESE FASSUNG (Sinkhorn + EIN gezielter Nachschlag, derselbe Kaderfest-Massstab):
      // scripts/sondiere-feldspiel-subskills.mjs football 24 misst das mechanische
      // Gewicht jedes Sub-Skills im MOTOR, scripts/baue-feldspiel-rezept.mjs football
      // verteilt die neun Football-Matrixattribute per Sinkhorn auf die acht "fachlichen"
      // Sub-Skills (Zeile=Attributbudget, Spalte=mechanisches Gewicht). AWARENESS bleibt
      // bewusst nie Traeger (Kaderfamilie-Korrelation -0,34, s. Kopfkommentar oben) — die
      // dieselbe Falle wie Hockeys Speed/Spirit-Fund (hockey-rezept-ursache.md). EIN
      // Nachschlag ueber die reine Sinkhorn-Ausgabe hinaus, GEMESSEN verbessert (0,407->
      // 0,431 je Spiel): ABWEHR_PASS bekam von Sinkhorn 100 % torment (Blindfleck-Falle,
      // s. hockey-rezept-ursache.md Abschnitt 2 — torment ist mit rho 0,27 das schwaechste
      // der neun Matrixattribute), auf power/torment 70/30 verschoben (power korreliert
      // mit 0,42 fast doppelt so gut).
      // DRITTER DURCHGANG VERSUCHT UND VERWORFEN (docs/design/football-rezept-
      // kalibrierung.md Abschnitt 5): TEAMGEIST wurde zum Receiver-Los (s. resolvePass-
      // Kommentar), sein mechanisches Gewicht sprang in der Sondierung von 5,2 % auf
      // 44,5 % — bei weitem der schwerste Sub-Skill. Ein KOMPLETT NEUER Sinkhorn-Lauf
      // gegen diese Sondierung ergab {spirit:52,torment:37,charisma:11} fuer TEAMGEIST und
      // verschob auch alle anderen sieben Sub-Skills. GEMESSEN SCHLECHTER (rho je Spiel
      // 0,431->0,407, Spannweite 0,200->0,333; rho Saison 0,608->0,622 bei Spannweite
      // 0,266->0,608 — die riesige Saison-Spannweite zeigt eine kaderabhaengig instabile
      // Mechanik). Verworfen zugunsten des GEZIELTEN Einzel-Nachschlags unten: nur
      // TEAMGEIST angepasst, die uebrigen sieben Sub-Skills beim vorherigen, bereits
      // gemessenen Stand belassen.
      //
      // TEAMGEIST-MISCHUNG GEGENGEPRUEFT, NICHT GEAENDERT: vier Varianten kaderfest
      // durchgemessen (charisma:82/torment:18 — die Ausgangsfassung dieses Sub-Skills seit
      // der Live-Migration —, charisma:100, charisma:70/spirit:30, charisma:60/torment:20/
      // spirit:20). Die urspruengliche 82/18-Mischung blieb bei rho je Spiel klar vorn
      // (0,460 gegen 0,431/0,453/0,343) und bleibt deshalb unveraendert stehen — der
      // eigentliche Hebel war die Zielrolle (TEAMGEIST als Receiver-Los), nicht die
      // Attributmischung dahinter.
      // ===============================================================================
      // REZEPT C (Opus-Plan 10.09., Abschnitt 5.2) — ZWEI KOPIEN GELOEST, QB-KANAL REPARIERT.
      //
      // BEFUND 1, ZWEI SUB-SKILLS WAREN ZEICHEN FUER ZEICHEN KOPIEN: TEAMGEIST war exakt
      // LAUFKRAFT und BALLSICHERHEIT exakt PASSGENAUIGKEIT. Damit war der Hebel des
      // dritten Durchgangs (TEAMGEIST als Receiver-Los, s. resolvePass-Kommentar) wieder
      // aufgehoben: die "dritte, von Passer UND Rusher unabhaengige Kreditvergabe-Achse"
      // zog aus DERSELBEN Verteilung wie das Laeufer-Los, derselbe Spieler war Running
      // Back UND Nummer-eins-Receiver. Genau der Zustand, den die Kalibrierung als Fehler
      // beschrieb ("vereinnahmten dieselben ein bis zwei laufstarken Spieler fast den
      // GESAMTEN Offensiv-Ertrag") — nur per Rezept statt per Lotterie.
      //
      // BEFUND 2, DER QUARTERBACK-KANAL MASS NICHTS. {determination:71,dexterity:29}
      // korrelierte INNERHALB der zwoelf tatsaechlich Antretenden mit nur rho 0,135 zur
      // Football-Eignung (kaderfest, 120 Spiele) — die beiden Attribute tragen zusammen
      // 14 von 100 Gewichtspunkten in spielEignung. Passversuche, Passyards (12,6 % des
      // Impacts), Completions (8,6 %) und das Interception-Risiko haengen damit an einem
      // Wert, der mit der gemessenen Eignung fast nichts zu tun hat: ueber ein Fuenftel
      // des Box Scores war strukturell Rauschen.
      //
      // DIE AUSWAHL ist NICHT per Sinkhorn entstanden (dessen Blindfleck beschreiben die
      // Kommentare oben ausfuehrlich), sondern gegen die INNERHALB der zwoelf Antretenden
      // gemessene Korrelation zur Eignung, mit einer harten Nebenbedingung: keine zwei
      // Sub-Skills duerfen dieselbe Mischung tragen.
      //
      // GEMESSENER IRRWEG, DAMIT IHN NIEMAND NOCHMAL GEHT (Plan 5.3): der naheliegende
      // "lehrbuchmaessige" Receiver {speed:40,power:30,dexterity:30} plus ein QB aus
      // determination/torment/health (Variante B) mass rho je Spiel 0,629 / Saison 0,692
      // — SCHLECHTER als die Lotterie allein. Grund: Footballs spielEignung ist
      // power-dominant (power allein rho 0,853 zur Eignung), speed traegt nur 0,144. Die
      // Loesung ist nicht "andere Attribute", sondern "derselbe Anker, anderes Profil":
      // jeder fachliche Sub-Skill braucht einen Anteil an power/health/torment PLUS ein
      // eigenes Unterscheidungsmerkmal. Football-fachlich liest sich das genau so, wie es
      // gemeint ist — der Quarterback ist Arm (power) + Kaltbluetigkeit (determination) +
      // Griff (dexterity); der Running Back ist Wucht + Robustheit + Antritt; der Receiver
      // ist der GROSSE, ZAEHE Zielspieler (health/torment/speed) statt eines zweiten
      // Running Backs; die Passverteidigung ist Aggression + Wucht + Antritt.
      // REZEPT-C-SONDIERUNG (02.10., Task #34, Teilaufgabe "Rezept-Prozent-Umschichtung
      // innerhalb bestehender Kanaele", docs/design/football-rezept-sondierung-
      // awareness-ausdauer-spirit-02-10.md): awareness/stamina/will/spirit tragen 20 der
      // 100 Matrix-Pp (BASIS_JE_DISC.football), hatten aber praktisch keinen mechanischen
      // Kanal — awareness sass nur in PASSSCHUTZ (dessen einziger Hebel, der pSack-Term in
      // resolvePass(), strukturell duenn ist, s. Abschnitt 5 der Kalibrierungs-Doku von
      // 10.09.: der Passer wird UNABHAENGIG von PASSSCHUTZ gezogen), stamina/will nur in
      // AUSDAUER (bis heute GAR KEIN mechanischer Kanal, s. Kommentar dort), spirit nirgends.
      //
      // ZURUECKGEZOGENE ERSTE FASSUNG (unabhaengiges Review der ersten PR-Version, 02.10.):
      // PASSSCHUTZ {power:35,health:30,awareness:25,stamina:10} + BALLSICHERHEIT
      // {power:30,health:30,determination:25,will:15} mass bei n=24 rho 0,805 (bestanden) —
      // bei n=48 (groessere Stichprobe, vom Review nachgemessen UND hier selbst reproduziert)
      // faellt das auf 0,788 (DURCHGEFALLEN). Die Baseline selbst liegt bei n=48 nur bei 0,804
      // (+0,004 Marge) — Football stand schon vorher auf der Messerschneide, n=24 hatte fuer
      // diese duenne Marge schlicht nicht genug statistische Power (Bootstrap-90%-CI bei n=24:
      // [0,706; 0,848], die 0,80-Schranke lag mitten im Rauschen). AB JETZT IST n=48 PFLICHT
      // FUER DIE RHO-ABNAHME DIESER DISZIPLIN, nicht n=24.
      //
      // ISOLATIONSMESSUNG (n=48, jede Teilaenderung einzeln kaderfest nachgemessen, s.
      // PR-Dokument): PASSSCHUTZ allein (awareness 20->25, stamina 0->10) senkt rho bereits auf
      // 0,799 (knapp durchgefallen) — AWARENESS IST DER TREIBER, nicht stamina: ein reiner
      // stamina-Zusatz OHNE jede Awareness-Erhoehung (power:38,health:36,awareness:20,
      // stamina:6) mass dagegen 0,808, SOGAR UEBER der Baseline. Ein zusaetzlicher
      // BALLSICHERHEIT-will-Zusatz von nur 6 % (statt 15 %) oben drauf aendert daran nichts
      // (ebenfalls 0,808, zweimal unabhaengig reproduziert). Das Risiko war also NICHT
      // "zu viel Umschichtung insgesamt", sondern konkret "awareness bekommt mehr Gewicht" —
      // bei JEDER getesteten Groesse (+5 UND +2) durchgefallen, nicht nur bei der grossen.
      //
      // FINALE ENTSCHEIDUNG: awareness bleibt bei seinem URSPRUENGLICHEN Anteil (20 % in
      // PASSSCHUTZ) UNVERAENDERT stehen — CLAUDE.md gibt rho>0,80 ausdruecklich Vorrang vor der
      // Pp-Schranke, und awareness korreliert NEGATIV mit der echten Football-Eignung (Spearman
      // -0,335, football-rezept-kalibrierung.md Abschnitt 4.2), jede getestete Erhoehung kostet
      // messbar rho-Marge, die diese Disziplin nicht hat. Die Aufgabe „gib awareness mehr
      // Gewicht" wird damit NICHT erfuellt — bewusst, dokumentiert, mit Messbeleg, nicht
      // stillschweigend ignoriert. stamina UND will bekommen stattdessen je einen kleinen,
      // nachweislich sicheren Lesepunkt (PASSSCHUTZ bzw. BALLSICHERHEIT).
      //
      // ZWEI VON ACHT SUB-SKILLS PROZENTUAL UMGESCHICHTET (PASSSCHUTZ, BALLSICHERHEIT), die
      // anderen sechs UNANGETASTET. TEAMGEIST GEPRUEFT UND VERWORFEN: ein spirit-Nachschlag
      // dort war der naheliegendste Kanal (TEAMGEIST ist mit ~44,5 % das mit Abstand groesste
      // mechanische Gewicht aller acht Sub-Skills, s. football-rezept-kalibrierung.md 4.4) —
      // kaderfest GEMESSEN druecken schon 8 % spirit (health:45,torment:22,speed:25,spirit:8)
      // rho je Spiel von 0,814 auf 0,788 (durchgefallen, n=24-Messung), 15 % spirit auf 0,765.
      // spirit bleibt deshalb bei 0 % mechanischem Gewicht, ZIELKONFLIKT DOKUMENTIERT, NICHT
      // AUFGELOEST (s. PR-Dokument).
      //
      // LAUFKRAFT/PASSGENAUIGKEIT/ABWEHR_PASS/ABWEHR_LAUF bleiben ebenfalls unangetastet —
      // bewusst konservativ, sie tragen die am genauesten gegen den Korridor (Yards/Carry,
      // Sack-/Interception-Quote) gefitteten Kanaele.
      //
      // ALLES OBERHALB DIESES KOMMENTARS BESCHREIBT DAS ALTE REZEPT ("Rezept C") — gegen den
      // damaligen Spiel-Eignungs-Override kalibriert (power/health/speed/torment-schwer), NICHT
      // mehr der aktuelle Stand. Stehen gelassen als Nachweis, warum fruehere Entscheidungen
      // (z.B. "awareness bewusst ausgesperrt") damals Sinn ergaben.
      //
      // REZEPT-BRUCH GEFUNDEN UND BEHOBEN (15.11., CLAUDE.md-Auftrag "PPS-Bruecken abloesen").
      // Der Override-Rueckbau (b5731dd6f, 14.11., "Football-Override zurueckgebaut: Mechanik
      // liest wieder die Matrix") hat NUR die Eignungsquelle (`p.d.football`/BASIS_JE_DISC)
      // auf die offizielle Matrix zurueckgesetzt — DIESES `rezept:`-Feld hier (das die
      // Sub-Skills tatsaechlich speist) wurde dabei NIE angefasst und blieb das alte, gegen den
      // Override gefittete Rezept C stehen. Ergebnis: `spirit` (Matrixgewicht 25, das GROESSTE
      // Einzelgewicht) und `charisma` (4) kamen in KEINER Zelle vor — ihre Zeile war buchstaeblich
      // unloesbar, sie trugen 0 statt ihres vollen Budgets, waehrend die Eignung (gegen die rho
      // gemessen wird) sie voll gewichtet. Frisch gemessen VOR diesem Fix (Task #136, 15.11.,
      // node scripts/miss-alle-disziplinen.mjs 24 football + messe-arena-einfluss.mjs football 48,
      // zwei Saatstroeme): rho je Spiel 0,248 (durchgefallen, Spannweite 0,809 — groesser als der
      // Messwert selbst), Pp 113,2/116,2 (die 25er-Schranke um das Viereinhalbfache verletzt).
      //
      // DER FIX WAR SCHON FERTIG, NUR NIE VERDRAHTET: `docs/design/
      // football-rezept-matrix-budget-14-11.md` (Branch `claude/football-rezept-matrix-budget-
      // 14-11`, PR #1463, nie gemergt) hatte genau dieses Rezept am 14.11. per Budget-Methode
      // (Sinkhorn, scripts/baue-feldspiel-rezept.mjs, ERLAUBT-Zeilen-Bug fuer awareness/charisma
      // behoben) neu gebaut und am echten Motor gemessen — die PR blieb nur offen stehen. Hier
      // zum ersten Mal wirklich in die Produktion gezogen ("Runde 1" aus dem Dokument, Sondierung
      // `scripts/sondiere-feldspiel-subskills.mjs football 24`: TEAMGEIST 52,7 %, LAUFKRAFT 24,4 %,
      // ABWEHR_LAUF 8,7 %, PASSGENAUIGKEIT 8,1 %, ABWEHR_PASS 4,9 %, PASSSCHUTZ 1,2 %, BALLSICHERHEIT/
      // AUSDAUER 0 % mechanisches Gewicht — kompositionsunabhaengig, bit-identisch auf dem alten UND
      // dem neuen Rezept gemessen).
      //
      // GEMESSEN NACH DEM FIX (reproduziert 15.11., node scripts/miss-alle-disziplinen.mjs 48
      // football + messe-arena-einfluss.mjs football 48, zwei Saatstroeme, dieselbe Kaderfamilie):
      // Pp 18,3 (bestanden, nahe am angestrebten Optimum <15 — spirit 27,4 vs. 25, torment 17,2
      // vs. 16, health 16,4 vs. 14, awareness 9,6 vs. 11, alle Attribute binnen ±2,4 Pp ihres
      // Matrixgewichts ausser stamina, das wegen AUSDAUERs seit jeher fehlendem mechanischen Kanal
      // bei 0 % bleibt — ein Motor-, kein Rezeptbefund). rho je Spiel 0,525 / Saison 0,685 — MASSIV
      // besser als die 0,248 des reinen Override-Rueckbaus ohne Rezeptfix, aber WEITERHIN unter der
      // 0,75er-Mindestschranke (CLAUDE.md) und der 0,80er-Zielschranke.
      //
      // VIER WEITERE SPALTENSEITEN-VARIANTEN PROBIERT UND VERWORFEN (docs/design/
      // football-rezept-matrix-budget-14-11.md Runden 2-4, docs/design/
      // football-matrix-spirit-awareness-tausch-15-11.md, alle auf eigenen, nie gemergten
      // Branches, am 15.11. fuer diese PR nachvollzogen statt blind wiederholt): zusaetzliche
      // TEAMGEIST-Zelle fuer health (rho 0,564, aber Pp 26,3, durchgefallen), determination/will
      // aus PASSGENAUIGKEIT/PASSSCHUTZ abgezogen (rho 0,512, Pp 40 — awareness wird dort zur
      // Mehrheit und die `fkLos()`-Lotterie, FK_LOS_KAPPA=3,4, verstaerkt das ueberproportional),
      // ein `FK_LOS_KAPPA`-Sweep 3,4->1,0 (rho bleibt bei 0,498-0,548, Pp wird NIE besser als bei
      // 3,4), awareness zusaetzlich in TEAMGEIST (rho 0,578, aber Pp 22,0 — schlechter als Runde 1
      // und der rho-Unterschied liegt innerhalb der Kaderrauschen-Spannweite), und eine ECHTE
      // Matrix-Verschiebung spirit(25->15)/awareness(11->21) mit Fechten als Ausgleichspartner
      // (Pp 26,8-33,7 auf BEIDEN Saatstroemen durchgefallen, rho unveraendert bei 0,500). ALLE FUENF
      // unabhaengigen Hebel (vier Spaltenseiten-Varianten plus der Kappa-Sweep) landen rho im
      // selben engen Band 0,50-0,58 — ein konvergentes, nicht ein einzelnes falsches Detail:
      // TEAMGEIST trägt mit 52,7 % bei weitem das meiste mechanische Gewicht und ist die einzige
      // Zelle mit genug Masse fuer `spirit`s 25 Budgetpunkte, aber `spirit` korreliert in diesem
      // Motor nachweislich schwach mit dem simulierten Spielausgang (dieselbe Diagnose, die die
      // alte, jetzt zurueckgebaute Override-Fassung mit rho 0,807 erkaufte, indem sie spirit
      // komplett auf 0 % mechanisches Gewicht hielt). EIN ECHTER FIX dafuer braeuchte einen neuen
      // Kanal, ueber den `spirit` tatsaechlich den simulierten Ausgang beeinflusst (z.B. eine
      // substanzielle, nicht nur additive Clutch-/Nervenstaerke-Wirkung bei 3rd/4th-Down-
      // Entscheidungen) — eine Motorformel-Aenderung mit eigenem Korridor-Refit (Completion-Quote,
      // Yards/Attempt, Turnover-Quote), keine Rezeptfrage mehr, und deshalb eine Entscheidung fuer
      // Chris, nicht stillschweigend hier mitgemacht. Football bleibt deshalb bewusst NICHT in
      // ARENA_ANGESCHLOSSENE_DISCIPLINE_IDS/ARENA_RESOLVED_DISCIPLINE_IDS (s. dort) — dieser Fix
      // ist eine reine, risikofreie Verbesserung (beide Kennzahlen gehen hoch, kein Tausch rho
      // gegen Pp), aber keine, die die Pflichtabnahme allein schon bestehen laesst.
      //
      // ===============================================================================
      // NFL-RUNDE (15.11., docs/design/football-opus-review-nfl-15-11.md) — DER MOTOR-FIX, DEN
      // DIE DIAGNOSE OBEN VERLANGT HAT. Alles oberhalb beschreibt Rezepte fuer den ALTEN Motor.
      // Neu im Motor (s. FB_NFL bei resolveLaufNfl/resolvePassNfl): Linien-Duelle je Snap fuer
      // jeden nicht ballfuehrenden Spieler (PASSSCHUTZ gegen ABWEHR_PASS/ABWEHR_LAUF), Tackling
      // mit Yards nach Kontakt und gebrochenen Tackles (LAUFKRAFT gegen ABWEHR_LAUF), Fumbles bei
      // jedem Kontakt plus Faenger-Haende (BALLSICHERHEIT), Money Downs (TEAMGEIST) und
      // Ermuedung in der Linie (AUSDAUER, erstmals ein Live-Kanal).
      // SONDIERUNG DES NEUEN MOTORS (sondiere-feldspiel-subskills.mjs football 16): PASSSCHUTZ
      // 22,7 %, ABWEHR_LAUF 17,3 %, TEAMGEIST 14,5 % (vorher 52,7 %), LAUFKRAFT 14,2 %,
      // BALLSICHERHEIT 13,6 % (vorher 0 %), ABWEHR_PASS 10,6 %, AUSDAUER 3,8 % (vorher 0 %),
      // PASSGENAUIGKEIT 3,3 % — kein Sub-Skill traegt mehr als ein knappes Viertel.
      // REZEPT: Budget-Methode mit der neuen Suche `baue-feldspiel-rezept.mjs football <sond>
      // --kaderfamilie` (Zeilen = Matrix und Spalten = Sondierung exakt eingehalten; unter allen
      // solchen Loesungen die, deren Sub-Skills je fuer sich am besten mit der Eignung gehen).
      // DIESELBE LOESUNG IN MATRIXPUNKTEN (Chris 15.11.: „maximal die punkte aus der matrix"),
      // Zeile = Matrixgewicht, nie mehr:
      //   Attribut  PASSG LAUFK BLOCK AB_PA AB_LA BALLS TEAMG AUSD  Summe Matrix
      //   spirit      -    5,8   6,0   2,0   6,8    -    4,4    -    25,0   25
      //   torment     -    3,7   5,6   3,4   3,3    -     -     -    16,0   16
      //   health      -    3,9   0,5    -    2,8   5,3    -    1,4   14,0   14
      //   awareness  3,1    -     -    2,4    -    5,5    -     -    11,0   11
      //   will       0,1    -    4,3    -    2,6   1,6   0,6   0,9   10,0   10
      //   determin.  0,0    -     -    1,2    -    1,2   5,5    -     8,0    8
      //   power       -    0,8   1,8   1,6   1,8    -     -     -     6,0    6
      //   stamina     -     -    4,4    -     -     -     -    1,6    6,0    6
      //   charisma   0,0    -     -     -     -     -    4,0    -     4,0    4
      // GEMESSEN: s. Doku Abschnitt 4 (rho je Spiel 0,854 bei n=48, Pp auf zwei Saatstroemen).
      // MATRIX-STAND max30 (31.12., nur neue Spiele): auf die neuen Anteile eingestellt (`matrixRezept`, docs/regeln/matrix-stand.md).
      rezeptMax30:{
        PASSGENAUIGKEIT:  {awareness:94,will:3,charisma:2,determination:1},
        LAUFKRAFT:        {health:41,spirit:25,speed:16,torment:16,power:2},
        PASSSCHUTZ:       {spirit:25,torment:24,will:20,stamina:17,power:8,speed:6},
        ABWEHR_PASS:      {torment:29,awareness:22,spirit:17,power:14,determination:12,speed:6},
        ABWEHR_LAUF:      {spirit:33,health:21,torment:17,will:14,power:10,speed:5},
        BALLSICHERHEIT:   {health:45,awareness:36,will:9,determination:10},
        TEAMGEIST:        {determination:38,charisma:36,spirit:23,will:3},
        AUSDAUER:         {health:46,stamina:32,will:22},
        LAUFTEMPO:        {speed:60,stamina:35,dexterity:5}
      },
      rezept:{
        PASSGENAUIGKEIT: {awareness:95,will:3,determination:1,charisma:1},
        LAUFKRAFT:       {spirit:41,health:28,torment:26,power:5},
        PASSSCHUTZ:      {spirit:26,torment:25,stamina:20,will:19,power:8,health:2},
        ABWEHR_PASS:     {torment:33,awareness:22,spirit:19,power:15,determination:11},
        ABWEHR_LAUF:     {spirit:39,torment:19,health:16,will:15,power:11},
        BALLSICHERHEIT:  {awareness:41,health:39,will:11,determination:9},
        TEAMGEIST:       {determination:39,spirit:30,charisma:27,will:4},
        AUSDAUER:        {stamina:41,health:36,will:23},
        LAUFTEMPO:       {speed:52,stamina:32,dexterity:16}         // UNVERAENDERT, disziplinuebergreifend (Bug-Fix 03.09.), kein Matrix-Attribut
      },
      // Zwei Zuege, meine Auswahl (Chris hat keinen benannt) — nah an echten
      // Football-Konzepten. Auf die neuen Sub-Skill-Namen nachgezogen, damit hier keine
      // toten Feld-Referenzen (pg.AUFBAU etc.) stehen bleiben; loeseFootballPass()/-Lauf()
      // rufen diesen Mechanismus (art.spielzuege) in dieser Runde NICHT auf — Football
      // loest Spielzuege ueber eine eigene Zustandsmaschine auf (stepSnapPhase), nicht
      // ueber die basketball-/hockey-eigene entscheideBallaktion-Pass-Veredelung, an die
      // dieses Feld urspruenglich gerichtet war. Bleibt dokumentiert als naechster Anschluss
      // (s. Abschlussbericht), keine tote Idee.
      spielzuege:{
        screen:{
          label:"Screen Pass", rolle:"PASSSCHUTZ", choreo:"flachpass-lauf", jubel:"gross",
          neigung:(pg,bf)=>Math.min(0.20,Math.max(0.02,
            0.05+(pg.PASSGENAUIGKEIT-50)*0.0018+(bf.PASSSCHUTZ-50)*0.0018)),
          abschluss:(pg,bf)=>Math.min(0.88,0.12+bf.PASSSCHUTZ*0.0040+pg.PASSGENAUIGKEIT*0.0020),
          text:(pg,bf)=>pg.n+" legt kurz ab — "+bf.n+" schlängelt sich durch"
        },
        deepball:{
          label:"Deep Ball", rolle:"LAUFKRAFT", choreo:"weitpass-lauf", jubel:"riesig",
          neigung:(pg,bf)=>Math.min(0.16,Math.max(0.02,
            0.04+(pg.PASSGENAUIGKEIT-50)*0.0015+(bf.LAUFKRAFT-50)*0.0015)),
          abschluss:(pg,bf)=>Math.min(0.80,0.07+bf.LAUFKRAFT*0.0035+pg.PASSGENAUIGKEIT*0.0020),
          text:(pg,bf)=>pg.n+" bringt den langen Ball — "+bf.n+" gewinnt den Zweikampf"
        }
      }
    },
