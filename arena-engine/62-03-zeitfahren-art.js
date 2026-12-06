    "time-trial":{
      // MATRIX: dexterity 25, speed 22, intelligence 18, stamina 15, awareness 12,
      // power 5, torment 3.
      //
      // K5-UMSETZUNG (07.09., docs/design/zeitfahren-recherche-06-09.md, Chris' Auftrag
      // 06.09.: "time trial wie gesagt keine hindernisse ... manchmal wirds auch etwas
      // huegelig oder so wo dann andere stats noch rein spielen"). Die neun Kurven mit
      // echtem Sturzrisiko (`hindernisse`, dieselbe Technik/Wucht/Stolper-Mechanik wie
      // eine Spurt-Huerde, nur "Kurve" genannt) sind ERSATZLOS gestrichen — ein
      // Zeitfahren hat keine Gegner, die man umreissen oder von denen man gerempelt
      // werden koennte, und ein Sturz ohne Gegner war ohnehin nur eine verkleidete
      // Huerde. An ihre Stelle tritt ein STRECKENPROFIL aus Huegel- und technischen
      // Kurvenzonen (`gelaende`, s. gelaendeAn/gelaendeFaktor) — STETIG, ohne rr()-Wurf,
      // ohne Ausscheiden: eine Zone kostet Tempo an ihrem Rand nichts und in ihrer Mitte
      // am meisten, wie ein echtes Hoehenprofil statt einer Falle.
      //
      // Fable-Entscheidung 1 (Streckenanteil, Recherche Abschnitt 6 Frage 1): das
      // AUSGEDEHNTE Profil (~75 % der Strecke huegelig/technisch, nicht die moderaten
      // 57 %) — die Recherche mass fuer das moderate Profil einen Puffer von nur 0,024
      // ueber der 0,80-Schranke bei 0,087 Kaderrauschen (kleiner als das Rauschen selbst,
      // statistisch nicht von einem Fehlschlag zu unterscheiden). Das ausgedehnte Profil
      // gibt Dexterity/Awareness (ueber WENDIGKEIT) auf drei statt zwei Kurvenzonen einen
      // Kanal und bleibt trotzdem "mal huegelig, mal technisch" statt eines Dauer-
      // Slaloms — die beiden Huegel liegen an denselben Stellen wie im moderaten Profil,
      // nur die drei Kurvenzonen sind breiter (13 % statt 7 % je Zone).
      //
      // Fable-Entscheidung 2 (Tagesform, Frage 2): ±1,5 % Tempo, einmal je Rennen gezogen
      // (`tagesform`, s. `formTag` in bauSpurt) — der kleinste der drei gemessenen Werte
      // (0/1,5/3 %), gerade genug, damit dieselbe Kaderpaarung nicht jedes Mal exakt
      // dasselbe Rennen liefert, ohne den ohnehin duennen Puffer weiter zu verkleinern.
      technikBasis:0.20, technikSpanne:0.0060, wuchtBasis:0.12, wuchtSpanne:0.0085,
      wendigErholt:0.0050,
      wuchtKraft:16, wuchtZeit:0.16, stolperGrund:0.75, stolperSpanne:0.90, stolperKraft:6,
      // KRAFTBASIS 290 -> 170, KRAFTSPANNE 2.7 -> 1.0 (TT-P1, 26.09.: "Reserve knapper").
      // Vorher blieb Attacke im Ziel im Schnitt bei 14 % Rest, Gleichmaß bei 17 % — die
      // Reserve band nicht, ein Plan, der Kraft spart, sparte etwas, das niemand brauchte.
      // Beide Zahlen sind gemessen (Plan-Sonde/Pp-Gegenprobe, s. PR-Beschreibung), nicht
      // geschaetzt: 170 laesst Attacke real in die Reserve laufen; `kraftSpanne` ist bewusst
      // KLEINER als vorher (2.7 -> 1.0), sonst haette die Reservegroesse selbst so stark an
      // STEHEN/ROBUST gehaengt, dass die Pp-Abweichung ueber 25 gestiegen waere (gemessen:
      // 32 Pp bei 2.7) — Stamina soll durchreichen, aber nicht die Terrain-/Tempo-Kanaele
      // (Dexterity/Speed) verdraengen, die die Matrix schwerer gewichtet.
      kraftBasis:170, kraftSpanne:1.0,
      // ZEHR-EXPONENT/EINBRUCH (TT-P1, 26.09.): s. ausfuehrlicher Kommentar an `zehrExp` in
      // stepSpurt und an `leerTempoBasis` in tempoVon. Nur hier und in BAHN_ART.spurt
      // gesetzt; jede andere Bahn bleibt bit-identisch (Konvention, s. CLAUDE.md/Review
      // Abschnitt 6.1).
      zehrExponent:3, zehrKoeff:2.6, leerTempoBasis:0.50,
      // PUSTE-ERHOLUNG (13.09., Chris: "man laedt in pausen etwas auf oder wenn man weniger
      // rennt", "manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag"). Die vier Zahlen liest stepSpurt; ihre Bedeutung steht dort
      // ausfuehrlich. Kurz: `pusteRegen` ist die Grund-Gutschrift je Sekunde (skaliert mit
      // STEHEN), `leerSchonung` senkt den Verbrauch eines Eingebrochenen (er schleppt sich),
      // `leerRegen` ist sein Erholungsfaktor, `pusteFangen` der Anteil des Vorrats, ab dem
      // er wieder voll laeuft. DIE LETZTEN BEIDEN ZAHLEN SIND GEMESSEN: der erste Satz
      // (leerRegen 3,2 / pusteFangen 0,22) ergab ueber 960 Laeufer 0,0 % Erholungen — die
      // Schwelle war fuer einen Eingebrochenen unerreichbar, das Feature also tot, und die
      // Rangtreue haette das nie gezeigt (eine tote Zeile aendert nichts). Mit 0,02 trat das
      // Flackern auf, vor dem der Kommentar an der Fang-Zeile warnt (2,3 Erholungen je
      // Laeufer). 6,0/0,12 liefert genau eine Verschnaufpause je betroffenem Laeufer bei
      // Takeshi und 1,2 beim Klettern. Nachgewiesen mit scripts/miss-bahn-puste.mjs.
      // PUSTEFANGEN 0,12 -> 0,30 (TT-P1, Opus-Konzeptreview 26.09., Abschnitt 1c: "Fangen
      // erst bei 30 %" statt 12 %). Ein Eingebrochener soll die Reserveknappheit nicht
      // binnen Sekunden wieder los sein — sonst ist der Einbruch nur ein kurzes Ruckeln,
      // keine Entscheidung. `zehrExponent`/`leerTempoBasis` (unten) schaerfen den
      // Verbrauch bzw. den Einbruch selbst, `kraftBasis` (oben, 290 -> s. dort) macht die
      // Reserve insgesamt knapper. Alle vier NUR fuer time-trial gesetzt (Konvention: ein
      // ungesetztes Feld ist wirkungslos), jede andere Bahn bleibt bit-identisch.
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.30,
      // `zeitfahren:true` VORAB ERGAENZT IN PR 0.3 (Opus-Plan Zehn-Disziplinen 09-10,
      // Abschnitt 3.3), aus demselben Grund wie `spurt:true` oben: bahnBewegung() braucht
      // eine eigene Schranke fuer Time-Trial. `startAbstand` waere als Weiche verfuegbar
      // gewesen (nur hier gesetzt), ist aber fuer den gestaffelten Start gedacht, nicht als
      // Disziplin-Erkennung — eine eigene, deskriptive Flagge haelt beides auseinander.
      // Rein deskriptiv, ohne Wirkung, bis Ziel-PR 8 `stepZeitfahren()` liefert.
      label:"Time-Trial", jeSeite:6, zeitfahren:true, hindernisse:[],
      boden:"#3c3f45", schatten:false, tackle:false, grundTempo:96, tempoSpanne:0.82,
      // GESTAFFELTER START (Fable-Entscheidung, Recherche Abschnitt 4.2): jeder Laeufer
      // faehrt fuer sich, ein Startrampen-Feld statt eines Massenstarts. ACHTUNG,
      // ZEIT_DEHNUNG.time-trial=4,38 (weiter unten) streckt jede SIMULATIONSSEKUNDE auf
      // 4,38 echte Sekunden Zuschauzeit — ein zu grosser Abstand wuerde nicht nur das Feld
      // gut staffeln, sondern die Zuschauzeit explodieren lassen: mit 2,2 s Abstand allein
      // fuer die Startrampe (11 Luecken bis der letzte Laeufer los faehrt) waeren das
      // 11×2,2×4,38 ≈ 106 REALE Sekunden, in denen nur EINER auf einer sonst leeren Bahn
      // zu sehen ist — deutlich laenger, als das alte Massenstart-Zeitfahren insgesamt
      // dauerte. 0,8 s haelt die Rampe sichtbar gestaffelt (jeder Start ≈3,5 reale
      // Sekunden nach dem vorigen), ohne dass die Gesamtzuschauzeit eines Zeitfahrens
      // (Rampe + Laufzeit, gestreckt) die anderer Bahnen sprengt. Betrifft NUR die
      // Praesentation (`stepSim`-Streckung, s. ZEIT_DEHNUNG-Kommentar) — Rangtreue haengt
      // an `bahnZeit()` (eigene Laufzeit), nicht am Abstand selbst; nachgemessen
      // unveraendert bei 0,8 wie bei 2,2 (s. PR-Beschreibung). `startT` existiert als
      // generisches Feld bereits (bisher nur von der Staffel gesetzt), `tempoVon()` liest
      // es schon generisch — s. `bahnZeit()` fuer die dazugehoerige Korrektur der Wertung
      // (eigene Laufzeit statt Zieluhrzeit).
      startAbstand:0.8,
      // ZWISCHENZEITEN (Recherche Abschnitt 4.4): an den Geraenden Uebergaengen der
      // beiden Huegel platziert — genau dort, wo ein Zuschauer fragt "haelt er den
      // Vorsprung vom Berg auf der Abfahrt?". Fable-Entscheidung 3: Diff gegen den BIS
      // DAHIN schnellsten Laeufer im Feld (dieselbe "vorlaeufig, aber ehrlich"-Logik wie
      // bahnRangliste fuer den laufenden Punktestand), nicht gegen einen festen Rivalen.
      zwischenzeiten:[0.40,0.76],
      // J2 "DIE LIVE-AMPEL" (docs/design/time-trial-nachtkonzept-03-10.md Abschnitt 3.3,
      // Klasse A): STILLE Messpunkte alle 10 % — ein EIGENES Feld, bewusst NICHT in
      // `zwischenzeiten` (das wuerde die Endstand-Spalten und die ZZ-Toene verlaengern, s.
      // Warnung dort). Erfasst wird nur die eigene Laufzeit je Punkt (`u.mp`), kein rr(), nie
      // zurueckgelesen in die Simulation; sie erscheinen nicht als Tafel, nur als Ampelfarbe.
      ampelPunkte:[0.1,0.2,0.3,0.4,0.5,0.6,0.7,0.8,0.9],
      gelaende:[
        {von:0.04,bis:0.17,art:"kurve"},
        {von:0.22,bis:0.34,art:"steigung"},{von:0.34,bis:0.40,art:"abfahrt"},
        {von:0.42,bis:0.55,art:"kurve"},
        {von:0.58,bis:0.70,art:"steigung"},{von:0.70,bis:0.76,art:"abfahrt"},
        {von:0.80,bis:0.93,art:"kurve"}
      ],
      bergSkill:"ENDTEMPO", bergKosten:0.22, bergZehr:1.1,
      // bergNebenSkill/-Anteil: s. Nebenweg-Kommentar an gelaendeFaktor() oben.
      // 0,30 -> 0,40 (Pp-Fix, 23.09., vierter Kalibrierschritt, nach n=24/n=48-Bestaetigung
      // von 38,0/34,6 Pp mit 0,30). Gemessen blieben Stamina (+9,8) und Dexterity/Awareness/
      // Torment (-6,3/-6,2/-2,5) die groessten Restausschlaege — und WUCHT (torment40,
      // dexterity32,awareness28) hat KEIN Stamina im Rezept, waehrend ENDTEMPO (das den
      // restlichen bergSkill-Anteil traegt) Stamina fuehrt. Den Nebenweg-Anteil anzuheben
      // verschiebt die Berg-Zone deshalb doppelt richtig: weniger Stamina-Gewicht, mehr
      // Dexterity/Awareness/Torment-Gewicht, exakt die vier groessten Restausschlaege. 0,40
      // haelt ENDTEMPO immer noch als klaren Primaerweg (60 %), nicht gleichauf.
      bergNebenSkill:"WUCHT", bergNebenAnteil:0.40,
      // GESPUER (Pp-Fix, 23.09., fuenfter Kalibrierschritt). Nach den ersten vier Schritten
      // (kurveSkill->TECHNIK, WUCHT-Nebenweg am Berg, Speed/Stamina in ANTRITT/ENDTEMPO/
      // STEHEN gesenkt, bergNebenAnteil 0,30->0,40) blieben Stamina (+9,8 Pp) und Speed
      // (+5,3 Pp) die groessten Ueberzeichner, Dexterity (-6,3) und Awareness (-6,2) die
      // groessten Loecher — TROTZ TECHNIK/WENDIGKEIT/WUCHT, weil alle drei nur an ihren
      // Gelaendezonen wirken (Kurve 3x13%, Berg/Abfahrt je 2x12%/2x6% der Strecke, macht
      // zusammen rund 45 %, nicht 100 %). Speed/Stamina dagegen sitzen ueber ANTRITT/
      // ENDTEMPO/STEHEN auf der GANZEN Strecke.
      // GESPUER schliesst genau diese Luecke: ein NEUER, zonen-UNABHAENGIGER Subskill
      // (`rezept.GESPUER`, reines Dexterity/Awareness — kein Speed/Stamina/Intelligence-
      // Beimix, damit er die beiden Loecher trifft, ohne Intelligence, das mit +2,2 Pp
      // schon nah am Ziel liegt, weiter zu ueberzeichnen), der in tempoVon() UEBER DIE
      // GESAMTE FAHRT wirkt — dasselbe Muster wie STEHEN in `mued` (dort schon
      // streckenweit), nur jetzt fuer Dexterity/Awareness. `gespuerSkill`/`gespuerGrad`
      // sind NUR fuer time-trial gesetzt; jede andere Bahn liest `BA().gespuerSkill`
      // als `undefined` und bleibt in tempoVon() bit-identisch (Faktor exakt 1).
      // Kein neuer Kanal in gelaendeFaktor/stepSpurt noetig — reiner Zusatzfaktor in
      // tempoVon(), additiv zu Antritt/Endtempo/Mued/Leer/Nerv wie die anderen dort.
      gespuerSkill:"GESPUER", gespuerGrad:0.00090,
      abfahrtSkill:"WENDIGKEIT", abfahrtBonus:0.08,
      // KURVE LIEST TECHNIK STATT WENDIGKEIT (Pp-Fix, 23.09., Folgeauftrag zu PR #1013 /
      // Anhang A der Recherche 06.09.: "TECHNIK bleibt dort ungenutzt ... ein offener
      // Anschlusspunkt, kein Fehler dieser Runde"). Seit K5 hatte TECHNIK
      // (intelligence:40,dexterity:34,awareness:26} — genau die drei Attribute, die die
      // Matrix nach Dexterity am schwersten fuehrt) UEBERHAUPT KEINEN Kanal: sein einziger
      // Leser war der Huerden-Sturz-Zweig, und Time-Trial fuehrt seit dem K5-Umbau
      // `hindernisse:[]` (keine Stuerze mehr). Gemessen (messe-arena-einfluss.mjs
      // time-trial 48): Dexterity 5,0 % (Matrix 25 — das mit Abstand groesste Loch),
      // Awareness 2,6 % (Matrix 12), macht zusammen mit dem toten Intelligence-Anteil den
      // groessten Teil der 68,7 Pp Abweichung aus, waehrend Speed/Stamina (in ANTRITT/
      // ENDTEMPO/STEHEN ueberall dabei) mit +16,5/+16,6 ueberzeichnen. WENDIGKEIT deckte
      // beide Gelaende-Kanaele (Kurve UND Abfahrt) allein ab, obwohl sein eigenes
      // TECHNIK-Geschwister danebenstand und nichts tat.
      // Die Kurve ("Linie" — TECHNIKs eigener `lang`-Name, s. unten) ist die technischere
      // der beiden Gelaendearten (Zignoli 2021, "in der Kurve ist die Leistung null",
      // docs/design/bahn-disziplinen-recherche-fable.md Abschnitt 3.2) und passt inhaltlich
      // zu TECHNIK; die Abfahrt bleibt bei WENDIGKEIT ("Umsetzen" — die Line unter Tempo
      // AUSFUEHREN). Reine Config-Zeile, `gelaendeFaktor()` selbst liest den Skill-Namen
      // ohnehin generisch (`A.kurveSkill||"WENDIGKEIT"`) — keine Aenderung an
      // tempoVon/gelaendeFaktor/stepSpurt, keine andere Bahn betroffen (kurveSkill/
      // abfahrtSkill existieren nur in BAHN_ART["time-trial"]).
      kurveSkill:"TECHNIK", kurveKosten:0.16,
      tagesform:0.015,
      // TEAMWERTUNG NACH ZEITSUMME, NICHT MEHR NACH RANGPUNKTEN (Chris, 22.09., woertlich:
      // "beim time trial gelten nicht die punkte wie zb beim spurt, sondern da werden wie
      // bei tour de france oder so die zeiten aller im team addiert und das team hat dann
      // gewonnen! und ich haette gedacht dass jeder spieler einzeln startet"). Der
      // gestaffelte Einzelstart war bereits da (`startAbstand` oben, K5) — nur der
      // TEAMSTAND folgte bis hierhin derselben Rangpunkte-Regel wie Spurt/Climbing
      // (`wertung:"rang"`, docs/design/time-trial-einzelzeitfahren-wertung-plan-05-09.md).
      // Jetzt eigen: `wertung:"zeit"`, NUR fuer Time-Trial (Spurt und Climbing behalten
      // "rang" unveraendert, s. dort) — bahnTeamstand() liest die neue Wertung ueber einen
      // dritten Sonderzweig, analog zu "etappe" (Staffel) und "burg" (Takeshi's Castle).
      //
      // WAS SICH NICHT AENDERT: die PUNKTE JE LAEUFER (die Groesse, an der die Rangtreue
      // gemessen wird, s. CLAUDE.md) bleiben exakt `bahnRangliste().punkte` — dieselben
      // Rangpunkte wie vorher, unangetastet. Nur `seiten`, das TEAM-Ergebnis, wechselt von
      // "Summe der Rangpunkte" auf "kleinste Summe der Zielzeiten gewinnt". Gleichstand
      // bleibt weiter Unentschieden (unveraendert aus der 06.09.-Entscheidung, jetzt auf
      // die Zeitsumme statt auf Rangpunkte angewandt).
      wertung:"zeit",
      // PP NACH ZEIT STATT PLATZ (Task #105, Margin-Formel, 15.10.-Umsetzung): die
      // Diagnose in docs/design/time-trial-sequenzieller-start-pp-zeit-15-10.md Abschnitt
      // 2 fand die Formel implementierungsreif (Variante D/E, 15-25 % Margin-Anteil,
      // Anker N..1 wie bisher), wartete aber auf Puffer — der Stamina-Kalibrierung vom
      // selben Tag (Zwanzigster Nachtrag, stand-aller-disziplinen.md) schuf ihn (Pp-
      // Abweichung 22,3/24,1 -> 13,5/14,1). `bahnRangliste()` liest DIESES Feld (s. dort,
      // "MARGIN-FORMEL"); 0 oder fehlend = unveraendertes Verhalten (reine Rangpunkte),
      // deshalb ist das Feld NUR hier gesetzt — jede andere Bahn (Spurt/Climbing/Staffel/
      // Takeshi's Castle) bleibt bit-identisch. 0,20 liegt in der Mitte des geprueften
      // 15-25-%-Korridors (Variante D/E), nicht an dessen Rand.
      marginAnteil:0.20,
      rezept:{
        // Dexterity stand hier in SECHS von sieben Werten und las sich mit 32 %, wo die
        // Matrix 25 sagt — waehrend Intelligence (18) und Awareness (12) bei 6 und 0
        // lagen. Ein Attribut, das ueberall mitzaehlt, gewinnt immer. Jetzt tragen Kopf
        // und Blick die Linie, und Dexterity haelt sie nur noch.
        // SPEED/STAMINA-ANTEIL GESENKT (Pp-Fix, 23.09., dritter Kalibrierschritt). ANTRITT
        // und ENDTEMPO tragen `grund` (tempoVon) UEBER DIE GESAMTE STRECKE, STEHEN die
        // Ermuedung (mued) UND, ueber KRAFT_VON, die Reservengrenze — anders als TECHNIK/
        // WENDIGKEIT/WUCHT, deren Wirkung auf ihre Gelaendezonen begrenzt bleibt (s.
        // gelaendeFaktor). Speed/Stamina sassen bisher in ALLEN DREI streckenweiten Kanaelen
        // (Speed in ANTRITT+ENDTEMPO, Stamina in ENDTEMPO+STEHEN) und ueberzeichneten deshalb
        // strukturell, unabhaengig vom kurveSkill-Fix oben: gemessen (n=24 nach Fix) Speed
        // 36,3 % (Matrix 22, +14,3), Stamina 30,5 % (Matrix 15, +15,5), waehrend Dexterity
        // mit 5,7 % (Matrix 25) und Awareness mit 2,7 % (Matrix 12) trotz TECHNIK/WENDIGKEIT/
        // WUCHT weiterhin das groesste Loch blieben, weil deren Zonen nur einen Teil der
        // Strecke abdecken. Die drei Kanaele bekommen deshalb selbst einen Dexterity-/
        // Awareness-Anteil auf Kosten von Speed/Stamina — moderat (Speed/Stamina bleiben
        // jeweils der groesste oder zweitgroesste Posten), aber strecken- statt zonenweit,
        // damit Dexterity/Awareness endlich ebenfalls die GANZE Fahrt lang zaehlen, nicht nur
        // in 75 % ihrer Gelaendezonen.
        ANTRITT:    {speed:40,power:28,dexterity:24,awareness:8},
        ENDTEMPO:   {speed:32,stamina:26,intelligence:24,dexterity:18},
        TECHNIK:    {intelligence:40,dexterity:34,awareness:26},
        WENDIGKEIT: {dexterity:44,awareness:38,speed:18},
        // STEHEN NACHGEZOGEN (Stamina-Kalibrierrunde, 15.10., docs/design/
        // time-trial-sequenzieller-start-pp-zeit-15-10.md Abschnitt 2.5, Ansatzpunkt "dieselbe
        // Budget-Methode wie bei Climbing 16.09."). STEHEN und ENDTEMPO sind die beiden
        // STRECKENWEITEN Stamina-Kanaele (mued/KRAFT_VON/leer/pusteRegen lesen u.STEHEN ueber
        // das GANZE Rennen, s. tempoVon/stepSpurt) — Stamina sass deshalb doppelt und
        // ueberzeichnete strukturell: Basislinie (messe-arena-einfluss.mjs time-trial 24, zwei
        // Saatstroeme) Stamina +8,8/+10,3 Pp, der groesste Einzelposten auf JEDEM Strom, bei
        // Dexterity (Matrix 25, das schwerste Attribut) als groesstem Loch (-4,4/-4,1).
        // STEHEN war vorher {stamina:34,intelligence:26,awareness:32,dexterity:8} — derselbe
        // Fehler wie Climbings vorreformiertes STEHEN (ein ueberzeichneter Kanal haelt ein
        // zonengebundenes Attribut knapp). Zwei Schritte, wie bei Climbing einzeln gemessen:
        // (1) dexterity 8->24 auf Kosten von stamina 34->18 schloss das Dexterity-Loch fast
        // vollstaendig (n=24: -4,4 -> -0,1), liess Stamina aber noch bei +5,1 Pp stehen; (2)
        // ein zusaetzlicher, kleiner Torment-Anteil (Matrix nur 3, aber auf 0,4-0,7 % tot,
        // weil sein einziger Kanal WUCHT nur in den Berg-Zonen wirkt) auf weitere Kosten von
        // Stamina (18->10) senkte Stamina auf +3,5/+4,2 Pp — unter die Haelfte des
        // Ausgangswerts auf BEIDEN Stroemen, ohne Dexterity erneut zu verschieben.
        // ROBUST/ANTRITT/TECHNIK/WENDIGKEIT/WUCHT/GESPUER unveraendert — ein Hebel (STEHEN),
        // zwei Messschritte, um Ursache und Wirkung sauber zuzuordnen, exakt wie beim
        // Climbing-Vorbild. rho je Spiel (kaderfest, n=24) 0,923 -> 0,943 (verbessert, nicht
        // nur gehalten), Spannweite 0,064 -> 0,049. Isolationsnachweis:
        // `miss-alle-disziplinen.mjs 24 staffel spurt time-trial takeshis-castle climbing`
        // — alle vier anderen Bahn-Disziplinen unveraendert (eigene, getrennte rezept-Dicts).
        STEHEN:     {stamina:10,intelligence:26,awareness:32,dexterity:24,torment:8},
        WUCHT:      {torment:40,dexterity:32,awareness:28},
        ROBUST:     {awareness:30,dexterity:26,stamina:24,intelligence:20},
        // GESPUER: reiner Dexterity/Awareness-Kanal, s. Kommentar bei `gespuerSkill` oben.
        // Existiert nur in time-trial (achter Rezept-Eintrag) — spurtWerte() liest
        // `for(const k in R)` generisch, jede andere Bahn bleibt bei ihren sieben Eintraegen.
        GESPUER:    {dexterity:58,awareness:42}
      },
      lang:{ANTRITT:"Antritt",ENDTEMPO:"Renntempo",TECHNIK:"Linie",WENDIGKEIT:"Umsetzen",
            STEHEN:"Durchhalten",WUCHT:"Risiko",ROBUST:"Fahrsicherheit",GESPUER:"Gespür"},
      plaene:{
        gleich:  {label:"Gleichmaß",     tempo:0.93, sucht:0, ab:0.75,
                  text:"Hält das Tempo konstant und kommt mit der Reserve hin. Der Klassiker im Zeitfahren."},
        negativ: {label:"Negativ-Split", tempo:0.88, sucht:0, ab:0.55,
                  text:"Erste Hälfte verhalten, zweite Hälfte alles. Verlangt Kopf und Reserve."},
        // Label "Attacke" bewusst NICHT umbenannt (Gegencheck 10.11.): `spiele()` schreibt das
        // Plan-Label mit in sein Ergebnis, ein geaenderter Name verschiebt dadurch trotz
        // identischer Zeiten/Raenge/Punkte den Fingerabdruck-Hash (GESAMT) -- s. Befund im
        // Nachtrag unten. Um die Pflicht-Regressionsschranke strikt byte-identisch zu halten,
        // bleibt der Schluessel UND das angezeigte Label "Attacke"; Chris kann das separat
        // entscheiden, falls ihm der Name noch wichtig ist.
        attacke: {label:"Attacke",       tempo:1.00, sucht:0, ab:0.60,
                  text:"Von Beginn an über der eigenen Schwelle. Geht auf oder geht schief."}
      },
      planJeSlot:{pacer:"gleich", linereader:"gleich", aerodrive:"attacke",
                  splitcontrol:"negativ", risksegment:"attacke", finishkick:"negativ"}
    },

