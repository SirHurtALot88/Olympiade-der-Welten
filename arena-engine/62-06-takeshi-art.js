    "takeshis-castle":{
      // MATRIX: will 22, determination 18, charisma 14, intelligence 11, awareness 8,
      // torment 7, stamina 6, dexterity 6, health 4, speed 4.
      //
      // Zehn Attribute mit Gewicht, und der hoechste ist WILLE. Das ist keine Laufbahn,
      // das ist ein Spiessrutenlauf: vierzehn Fallen, jede kann einen umwerfen, und wer
      // aufsteht und weitermacht, kommt an. Speed steht mit 4 fast ganz unten — schnell
      // sein hilft hier kaum, DURCHKOMMEN ist alles.
      //
      // Deshalb drei Dinge anders als auf jeder anderen Bahn:
      //
      //   1. AUSSCHEIDEN. Wer dreimal faellt, ist raus. Das ist der Grund, warum Wille
      //      und Entschlossenheit hier oben stehen und nicht das Tempo — ein Rennen, das
      //      man verlieren kann, ohne langsam zu sein.
      //   2. Das PUBLIKUM. Charisma mit 14 ist fuer eine Hindernisbahn ungewoehnlich
      //      hoch, und es gibt nur einen Ort, an den es gehoert: die Menge traegt den,
      //      den sie mag. Wer Publikum hat, steht schneller wieder auf — Charisma sitzt
      //      deshalb in WENDIGKEIT, und Wendigkeit verkuerzt hier die Erholung.
      //   3. Die Fallen sind SCHWER (bei Technik 70 kommen 56 % sauber durch) und teuer.
      //      Eine Falle, die fast immer gelingt, waere Dekoration.
      label:"Takeshi's Castle", jeSeite:6,
      hindernisse:[0.07,0.14,0.21,0.28,0.35,0.42,0.49,0.56,0.63,0.70,0.77,0.84,0.91,0.96],
      hindernisWort:"Falle", boden:"#4a5f3a", schatten:false,
      // CHAOS AM HINDERNIS UND OUTSMART (Chris 06.09.: "takeshis castle soll halt so
      // chaotisch sein wo die leute sich tackeln rammen dann hindernisse kommen, jeder
      // versucht 'zu ueberleben'" + "faende es halt cool wenn man gegner dort auch
      // outsmarten kann ... weil takeshi ja als blaue diszi sicher auch int awareness
      // etc braucht"). Rezept aus docs/design/takeshi-chaos-tackle-plan-06-09.md,
      // Abschnitt 8.1 (Variante P10), kaderfest gemessen.
      //
      //   tackleFenster  Rempler nur in den letzten 5 % vor einer Falle — das Gedraenge
      //                  am Engpass, nicht Rempelei auf freier Strecke (Sendung, s. 2.)
      //   tackleAb 30    statt Spurts 50: WUCHT heisst hier "Durchbrettern" (Charisma 38,
      //                  Entschlossenheit 32, Torment 30) und liegt nach mengeAusEignung
      //                  im Median bei 43 — mit 50 duerften sieben von zehn nie rempeln.
      //   tackleRate 2.0 weil das Fenster die Gelegenheit auf ~0,45 s je Falle begrenzt.
      //                  Ergibt gemessen 13,3 Rempler und 5,4 Treffer je Rennen.
      //   tackleAusweichen  das Opfer sieht den Rempler kommen (TECHNIK gegen WUCHT).
      //   gedraenge      ab zwei Mann im Umkreis +-2,5 % der Strecke kostet jeder weitere
      //                  bis zu 0,12 s Stopp; `lesen` laesst dabei das Bessere aus WUCHT
      //                  und TECHNIK zaehlen (der Kluge findet die Luecke).
      //
      // Kaderfest (miss-alle-disziplinen.mjs 24, fuenf Paarungen): der Plan misst 0,860
      // (Saat 1337) und 0,872 (Saat 4242) gegen Basis 0,866 / 0,826, Star auf Rang 1 in
      // 84 % der Rennen gegen 73 %. Die Chaos-Kanaele belohnen WUCHT und ROBUST, und
      // beide korrelieren mit der Eignung zu 0,85 bzw. 0,88 — Rempler sind hier kein
      // Rauschen, sondern ein weiterer Kanal derselben Groesse.
      //
      // BEWUSST NICHT GESETZT, weil gemessen schaedlich (Abschnitt 3.3):
      //   tackleNerven  Rempler kosten Nerven und koennen ausscheiden lassen — Saison
      //                 0,937 -> 0,902. Ein Ausscheiden durch fremde Hand misst nicht die
      //                 eigene Eignung. Deshalb ist der Zweig auch nicht im Motor.
      //   lesenBonus    TECHNIK spart Stopp an JEDER Falle — 0,847 / 0,831. TECHNIK
      //                 korreliert nur 0,60 mit der Eignung; wer ihn auf vierzehn Fallen
      //                 legt, gewichtet ihn ueber die Matrix (Int 11 + Aw 8) hinaus.
      //   tackleAlleSeiten/tackleSpur  "jeder gegen jeden" (Chris 06.09.: nur gegen die
      //                 gegnerische Seite), kurse[].chaos  Intensitaet je Kurs (erst nach
      //                 der ersten Sichtung) — beide Felder liest der Motor, wenn sie da
      //                 sind; hier stehen sie absichtlich nicht.
      tackle:true, tackleAb:30, tackleRate:2.0, tackleKosten:0, tackleFenster:0.05,
      tackleAusweichen:{duell:0.35},
      gedraenge:{radius:0.025, frei:1, preis:0.12, lesen:true, melden:2},
      hindernisTypen:["TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT"], huerdePreis:0.80,
      // ZEHN FALLEN-BILDER AUF VIERZEHN STATIONEN (Teil B.3 des Plans): ein Bild je
      // Sub-Skill UND Durchgang (i<7 / i>=7), kein neuer Download — beide Schnitte aus
      // den zwei Paketen, die schon in public/sprites/arena/ liegen (s. quellen.json).
      // `takeshi:true` schaltet Burg-Kulisse und Fallen-Bilder in bodenSpurt/
      // zeichneFalleTakeshi frei; `fallenStufe` ist die Schwierigkeit je Sub-Skill fuer
      // die Burgpunkte (1-3 Sterne, s. burgpunkte() und MOTOREN["takeshis-castle"].wert).
      takeshi:true,
      // DIE ROUTE DURCH MIDORIYAMA (Chris 06.09.: "eine fortlaufende route ... bis zum
      // schloss"; docs/design/takeshi-schlammroute-plan-06-09.md). Zwoelf Wegpunkte in
      // Bruchteilen von W/H, also aufloesungsunabhaengig; dazwischen eine Catmull-Rom-
      // Kurve (s. routeTabelle/routeXY). Start unten links, Anstieg zur Mitte, Abstieg
      // ueber den See nach unten rechts, dann der Hang hinauf zur Burg oben rechts.
      // Entwurfsregeln: Leserichtung von unten links nach oben rechts, mindestens zwei
      // Richtungswechsel in y (nie drei Stationen auf einer Linie), kein Abschnitt kreuzt
      // einen anderen (bei Zoom 3,4x waere ein Kreuzungspunkt ein zweiter Pulk im Bild),
      // und die letzten 15 % laufen AUF die Burg zu — der letzte Wegpunkt IST das Tor.
      // Die Bogenlaenge ist 1390 px auf einer 1240x470-Leinwand, also 1,12 x W (Review
      // 06.09. nachgerechnet — hier stand "etwa 1,9 x W" und "fast doppelt so lang wie die
      // alte Bahn"; die alte Bahn misst camStrecke() = W-170 = 1070 px, die Route ist also
      // 1,30 x so lang, nicht 1,9 x). Sie ist damit laenger als die gerade Bahn, aber nicht
      // annaehernd doppelt — und weil `u.pos` weiter 0..1 laeuft, aendert die Laenge NUR
      // die Pixel je Streckenanteil, nie die Rennzeit oder eine gemessene Zahl.
      // ABWEICHUNG VOM ENTWURF, und zwar groesser als der Text daneben lange sagte
      // (Review 06.09.): nicht nur der LETZTE Wegpunkt ist verschoben, sondern die ganze
      // zweite Haelfte. Die Punkte 5-12 liegen um +0,02 H tiefer als in
      // takeshi-schlammroute-plan-06-09.md, die letzten drei zusaetzlich weiter rechts
      // und tiefer (0,86/0,56 -> 0,87/0,60 · 0,82/0,42 -> 0,84/0,47 · 0,77/0,31 ->
      // 0,79/0,36). Acht der zwoelf Wegpunkte weichen ab, nicht einer.
      // Der Grund ist derselbe fuer alle: das Torhaus ist 150 px hoch und steht MIT DEM
      // FUSS auf dem Routenende. Bei 0,31 H auf einer 470 px hohen Leinwand liegt seine
      // Oberkante bei Welt-y 5,7 — die Kamera ist auf [0,W]x[0,H] geklemmt und kann nicht
      // hoeher blicken, im Prototyp lief die Burgmauer deshalb am oberen Bildrand entlang,
      // ohne sichtbares Tor. Bei 0,36 H sind es 29 px Luft; die sieben Punkte davor sind
      // mitgezogen, damit der Anstieg zur Burg seine Form behaelt statt zu knicken.
      route:[[0.04,0.80],[0.13,0.86],[0.25,0.72],[0.32,0.50],[0.43,0.36],[0.55,0.44],
             [0.61,0.66],[0.71,0.82],[0.80,0.76],[0.87,0.60],[0.84,0.47],[0.79,0.36]],
      routeBreite:56,
      // FUENF GELAENDE-ZONEN wie auf dem Studiogelaende der Sendung (Chris 06.09.: "das
      // soll nicht alles Schlamm sein"). `boden` ist der Untergrund DER ROUTE in diesem
      // Abschnitt, `um` die Umgebung, die als Huelle um die Routenpunkte gelegt wird;
      // `bis` sind Bogenlaengen-Bruchteile, dieselbe Groesse wie `hindernisse[]`.
      //   Sammelplatz mit Tor (Wiese, Trampelpfad — General Tanis Aufmarsch)
      //   Holzbauten auf Kies (Knock Knock, Devil's House, Border Wall — Palisaden)
      //   der See mit Steg und Schlammufern (Dragon God's Pond, Gibraltar Strait)
      //   der Hang (Erdpfad, Felsen, trockenes Gras — Avalanche, Zweites Fort)
      //   Burghof (Kopfsteinpflaster — der Show-Down mit den Karts)
      // Schlamm gibt es damit an drei Stellen — Seeufer, Ein-/Ausstieg des Stegs und in
      // der Grube der Falle `schlamm` —, also dort, wo er in Midoriyama war.
      zonen:[{bis:0.12,boden:"pfad",    um:"wiese"},
             {bis:0.36,boden:"kies",    um:"waelle"},
             {bis:0.60,boden:"planken", um:"see"},
             {bis:0.86,boden:"pfad",    um:"huegel"},
             {bis:1.00,boden:"pflaster",um:"hof"}],
      tuempel:[[0.08,0.36,46,18],[0.30,0.14,52,18]],
      fallenBild:{TECHNIK:["labyrinth","eis"],WENDIGKEIT:["steine","walzen"],WUCHT:["tuer","seilwand"],STEHEN:["brueckenball","schlamm"],ROBUST:["raeder","spitzen"]},
      fallenStufe:{TECHNIK:2,WENDIGKEIT:1,WUCHT:3,STEHEN:2,ROBUST:3},
      // TK-1: FALLEN-NAMENSSCHILD (broadcast-optik-bahn-27-09.md Abschnitt 5.3, Tabelle).
      // Eigene, an die Show angelehnte deutsche Namen je Bild -- keine woertlich
      // uebernommenen Markennamen (Chris' Voreinstellung, Abschnitt 9, Frage 2). Reine
      // Datenzeile fuer den Wegpfahl/das Lower-Third, keine Wirkung auf burgpunkte()/wert().
      fallenName:{labyrinth:"Wabenlabyrinth",eis:"Rutschhang",steine:"Springende Steine",
        walzen:"Walzenlauf",tuer:"Klopf-Klopf-Türen",seilwand:"Seilwand",
        brueckenball:"Brückenball",schlamm:"Schlammgrube",raeder:"Riesenräder",spitzen:"Stachelgasse"},
      // WER DIESE FALLE MEISTERT — Chris 13.09. (docs/design/takeshi-hindernis-vs-
      // strecke-recherche-13-09.md):
      //
      //   "bei takeshi sollen nicht ALLE spieler immer gefuehlt an allen fallen hin fallen
      //    sondern man soll nen unterschied sehen ob jemand eine meistert und dadurch
      //    aufholt oder eben hinfaellt ... das kann auch n 80er sein der stark bei
      //    hindernissen ist und dazwischen nur avg."
      //
      // Der Befund (Abschnitt 1 der Recherche, 120 Rennen kaderfest): der Typ der Falle
      // entschied bis hier NUR ueber die Stoppdauer. Ob einer sauber durchkam, durchbrach
      // oder stuerzte, wuerfelte an ALLEN vierzehn Fallen dieselbe TECHNIK — gemessen war
      // die Sauber-Quote desselben Laeufers an seinem STAERKSTEN und seinem SCHWAECHSTEN
      // Fallentyp 1,3 Prozentpunkte auseinander. Es gab die Geschichte "er meistert DIESE
      // Falle" mechanisch also gar nicht, nur "der Techniker kommt ueberall etwas oefter
      // durch". Mit `fallenKoennen:0.75` sind es 13,8 Prozentpunkte.
      //
      // 0,75 und nicht 1,0: ein Viertel "Falle lesen" bleibt an JEDER Falle stehen — das
      // ist die blaue, mentale Seite der Disziplin (Intelligence 36 + Awareness 30 sitzen
      // in TECHNIK, s. takeshi-chaos-tackle-plan-06-09.md Abschnitt 3.2), und sie soll
      // nicht auf die vier TECHNIK-Stationen zusammenschnurren. Gemessen liegen 0,75 und
      // 1,0 bei rho gleichauf (0,883); 0,75 laesst den Star in der Abnahme-Saat seltener
      // gewinnen (75,8 % gegen 80,0 %). Die Star-Spalte haelt der Replikation ueber drei
      // Saatensaetze allerdings NICHT stand (Recherche 4.5) — die Entscheidung fuer 0,75
      // steht deshalb auf dem Konzept, nicht auf dieser Zahl.
      //
      // Warum das rho HEBT statt kostet (0,861 -> 0,883): der Wurf haengt nicht mehr an
      // TECHNIK allein, dem Sub-Skill, der mit der Eignung am schwaechsten laeuft
      // (r=0,60), sondern an der Kursmischung aus fuenf Sub-Skills (r=0,60 bis 0,88).
      // Deren Mittel IST nach `mengeAusEignung` die Eignung — der Kanal wird breiter,
      // nicht lauter. Das ist derselbe Grund, aus dem `lesenBonus` damals rausflog.
      fallenKoennen:0.75,
      // Der Durchbruch-Wurf bleibt reine WUCHT: mit Gewalt durchkommen ist Gewalt, egal
      // welche Falle davorsteht. `fallenDurchbruch` liest der Motor, wenn es da ist —
      // gemessen 0,874 gegen 0,883, also kein Gewinn, deshalb nicht gesetzt. Ebenso
      // `stufePreis` (Stoppzeit nach Schwierigkeit: 0,869 allein, 0,878 zusammen mit
      // fallenKoennen) und `fallenStolper` (Sturzdauer nach Typ: 0,869) — alle drei
      // unter den 0,883 von `fallenKoennen` allein.
      //
      // BAHN PAKET 2 (Task #28, 01.10.): `fallenDurchbruch` wurde fuer Pp bei vier
      // Werten (0,4 / 0,55 / 0,75, je zwei unabhaengige Saatstroeme n=48) GEMESSEN UND
      // WIEDER VERWORFEN — die Abweichung bewegt sich dabei nicht monoton und nicht
      // stromstabil (0,4: 31,5/23,5 — 0,55: 32,7/26,3 — 0,75: 24,4/36,3, gegen 32,0/31,8
      // ungesetzt). Kein getesteter Wert bringt BEIDE Stroeme unter die 25-Schranke.
      // Diagnose und volle Messreihe: docs/design/bahn-takeshi-pp-paket2-kalibrierung-01-10.md.
      //
      // Ab wann eine Falle eine Ticker-Zeile bekommt: der Sub-Skill dieser Falle muss
      // `fallenMelden` Punkte ueber (Glanz) oder unter (Patzer) dem Mittel seiner fuenf
      // Fallen-Sub-Skills liegen UND sein hoechster bzw. niedrigster sein. Reine Anzeige.
      fallenMelden:10,
      // WIE EINE FALLE FORDERT — Kategorisierung fuer die "Puste" (Chris 13.09., zur
      // Ausdauer-Runde: "ja das kann es beeinflussen je nach hindernis aber MUSS nicht
      // zwangsweise haengt von art und schwierigkeit ab -> du muesstest also realistisch
      // schwierigkeiten und arten von hindernissen vergeben und diese kategorisieren").
      // Die SCHWIERIGKEIT steht schon in `fallenStufe` (1-3); das hier ist die zweite
      // Achse, die ART. `koerperlich` sind die Fallen, an denen ein Muedes den Unterschied
      // spuert (Tuer und Seilwand durchbrechen, sich an Bruecke und Seil ueber dem Wasser
      // halten, Rollen und Schlaege wegstecken), `technisch` die, die ein Erschoepfter mit
      // Koennen trotzdem loest (Labyrinth, Eisflaeche — lesen und orientieren),
      // `gemischt` die Balance-Fallen (Trittsteine, Walzen: Koennen zuerst, aber muede
      // Beine wackeln).
      //
      // DIESER PR LIEST DAS FELD NICHT. Es ist reine Beschreibung, als Anschluss fuer die
      // Puste-Runde (Zweig claude/hockey-ausdauer-konzept-13-09) gedacht, damit die nicht
      // eine zweite, widerspruechliche Einteilung erfinden muss. Wer die Puste hier
      // ansetzt, misst sie kaderfest wie jede Mechanik — die Einteilung selbst ist eine
      // Behauptung ueber die Sendung, keine gemessene Zahl.
      fallenArt:{TECHNIK:"technisch",WENDIGKEIT:"gemischt",WUCHT:"koerperlich",
                 STEHEN:"koerperlich",ROBUST:"koerperlich"},
      // DREI BENANNTE KURSE (Teil B.4, Chris' Entscheidung 05.09.: fest verdrahtet, per
      // Saat gewaehlt — keine freie Ziehung). Jeder Kurs ist dieselbe Multimenge von
      // vierzehn Fallen (2x jeder der sieben Typen) in anderer Reihenfolge, deshalb
      // bewegt sich rho je Spiel gemessen nur innerhalb der Kader-Spannweite (Anhang A/B.4
      // des Plans: Basis 0,886, S3 0,876 bei einer Spannweite von 0,073). "Nordhof" ist
      // die heutige Folge zweimal — ohne Kurs-Auswahl waere sie ohnehin die einzige.
      kurse:[
        {name:"Nordhof", typen:["TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT",
                                 "TECHNIK","WENDIGKEIT","WUCHT","STEHEN","TECHNIK","ROBUST","WUCHT"]},
        {name:"Sumpfpfad", typen:["WENDIGKEIT","TECHNIK","STEHEN","WUCHT","ROBUST","TECHNIK","WUCHT",
                                   "WENDIGKEIT","STEHEN","TECHNIK","WUCHT","ROBUST","TECHNIK","WUCHT"]},
        {name:"Die Mauern", typen:["WUCHT","TECHNIK","WENDIGKEIT","ROBUST","TECHNIK","STEHEN","WUCHT",
                                    "WUCHT","TECHNIK","WENDIGKEIT","STEHEN","ROBUST","TECHNIK","WUCHT"]}
      ],
      // Falle lesen (Honeycomb Maze) · Aufstehen/Balance (Skipping Stones) · Durchbrettern (Knock Knock) ·
      // Wille (Bridge Ball) · Falle lesen · Nehmerqualitaet (Final Fall) · Durchbrettern — zweimal durch, 14 Fallen.
      // Skill 20 friert 0,67 s je Falle ein, Skill 80 nur 0,29 s. Kein Motor: stepSpurt/tempoVon lesen
      // beide Felder bereits (PR #794, fuer Spurt gebaut). Uebernommen aus
      // docs/design/staffel-offene-fragen-plus-takeshis-castle-05-09.md, Teil 3.3, Schritt 1 (T2b).
      grundTempo:92, tempoSpanne:0.70, mengeAusEignung:true,
      technikBasis:0.26, technikSpanne:0.0060, wuchtBasis:0.10, wuchtSpanne:0.0060,
      wuchtKraft:14, wuchtZeit:0.20, stolperGrund:0.80, stolperSpanne:0.95, stolperKraft:9,
      // Budgets an das Eignungs-Niveau angepasst (Kader-Mittel 42 statt Rezept-Mittel 53) — sonst
      // verdoppelt die Kopplung (mengeAusEignung) die Ausscheidequote, s. Bericht Teil 2.4/3.3 (T1f).
      wendigErholt:0.0030, kraftBasis:334, kraftSpanne:2.8, nervenKosten:27, nervenRegen:0.05,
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
      pusteRegen:1.0, leerSchonung:0.45, leerRegen:6.0, pusteFangen:0.12,
      // PUSTE AN DEN HINDERNISSEN — Chris' eigene Vorgabe, 13.09.: "ja das kann es
      // beeinflussen je nach hindernis aber MUSS nicht zwangsweise haengt von art und
      // schwierigkeit ab -> du muesstest also realistisch schwierigkeiten und arten von
      // hindernissen vergeben und diese kategorisieren".
      //
      // BEIDE KATEGORIEN GIBT ES BEREITS, und zwar genau so, wie er sie beschreibt — es
      // musste dafuer keine neue Taxonomie erfunden werden (wichtig, weil parallel eine
      // eigene Runde an Takeshis Hindernis-Balance arbeitet):
      //   ART           `hindernisTypen` — je Station der Sub-Skill, der sie entscheidet
      //                 (TECHNIK, WENDIGKEIT, WUCHT, STEHEN, ROBUST)
      //   SCHWIERIGKEIT `fallenStufe`    — 1 bis 3 Sterne je Art (WUCHT/ROBUST 3, TECHNIK/
      //                 STEHEN 2, WENDIGKEIT 1)
      //
      // `pusteHindernis` sagt je ART, wie stark ein leerer Laeufer dort zusaetzlich
      // scheitert. Die Staffelung ist die sportlich naheliegende und keine freie Wahl: an
      // einer Wucht- oder Nehmerqualitaets-Station zahlt Muedigkeit voll (man muss die
      // Kraft aufbringen, die man nicht mehr hat), an einer Technik- oder
      // Wendigkeits-Station kaum (die Bewegung sitzt oder sie sitzt nicht). Multipliziert
      // wird mit der Schwierigkeit aus `fallenStufe`, damit eine Drei-Sterne-Station
      // haerter bestraft als eine Ein-Stern-Station — genau Chris' "haengt von art UND
      // schwierigkeit ab".
      //
      // WIRKUNG NUR NACH UNTEN: bei voller Puste ist der Faktor exakt 1, die Station also
      // unveraendert. Nur ein leerer Laeufer verliert etwas.
      pusteHindernis:{WUCHT:0.30, ROBUST:0.26, STEHEN:0.20, TECHNIK:0.06, WENDIGKEIT:0.05},
      // TASK #150, SAEULE "SPEED" (16.11., UNTERSUCHT, NICHT GEAENDERT): Speed sitzt nur in
      // ANTRITT und misst 3,8 % / 0,0 % gegen Matrix 4 (messe-arena-einfluss.mjs
      // takeshis-castle 48, zwei Saatstroeme) -- einmal buchstaeblich null. ZWEI
      // Reparaturversuche, beide WIEDER VERWORFEN, weil sie Speed nicht verlaesslich anheben
      // und einen Strom sogar verschlechtern:
      //   (a) Speed zusaetzlich in ENDTEMPO (dem Kanal, der nach der kurzen ANTRITT-Phase,
      //       tempoVon()s `phase`, den Rest der Strecke traegt) -> 0,8 % / 0,0 %, EIN Strom
      //       blieb exakt bei Null.
      //   (b) Speed zusaetzlich in WENDIGKEIT ("Aufstehen", eine von Takeshis fuenf
      //       Fallen-lesenden Sub-Skills, anders als ANTRITT/ENDTEMPO) -> 2 % / 0 %, der
      //       zweite Strom blieb WIEDER exakt bei Null, der erste wurde schlechter (Pp 18,9
      //       -> 20,3).
      // BEFUND: welcher Sub-Skill es traegt, ist nicht die Ursache. Speed hat (anders als
      // Health in der Staffel, s. BAHN_ART.staffel) schon vorher ein betraechtliches
      // Rezept-Gewicht (28 in ANTRITT) bei einem winzigen Matrixgewicht (4) -- dieselbe
      // Zaehler/Nenner-Selbstkuerzung in `f=eigW/mean(w)` (art.mengeAusEignung, s. Kommentar
      // dort), die im alten Staffel-Speed/Spirit-Bug (Task #40) dokumentiert ist, nur mit
      // vertauschten Vorzeichen: ein hohes Rezept-Gewicht gegen ein niedriges Matrixgewicht
      // daempft sich IM NENNER staerker weg, je mehr Sub-Skills es zusaetzlich besetzt --
      // genau das Gegenteil von dem, was beide Versuche taten. Eine echte Schliessung
      // braeuchte entweder Speed GANZ aus jedem Sub-Skill zu entfernen (dann liefe es nur
      // ueber `eigW`, wie der Health-Fix unten) -- das aber waere eine dritte, noch nicht
      // gemessene Strukturaenderung, und ANTRITT/ENDTEMPO brauchen Speed fachlich ("Losstuermen"/
      // "Durchhaltetempo" ohne Tempo-Attribut waere unplausibel) -- oder eine Aenderung an der
      // f-Formel selbst, die ALLE Bahn-/Takeshi-Rezepte beruehrt und ausserhalb des Rahmens
      // dieser Aufgabe liegt. Rezept bewusst UNVERAENDERT gelassen, s. Bericht.
      rezept:{
        ANTRITT:    {will:40,determination:32,speed:28},
        ENDTEMPO:   {will:38,determination:33,stamina:29},
        TECHNIK:    {intelligence:36,awareness:30,dexterity:22,will:12},
        WENDIGKEIT: {charisma:40,dexterity:32,awareness:28},
        STEHEN:     {will:46,determination:34,health:20},
        // BAHN PAKET 2, WUCHT-KALIBRIERUNG (Task #45, 02.10., docs/design/
        // bahn-takeshi-wucht-kalibrierung-02-10.md): `fallenDurchbruch` war verworfen (s.
        // Kommentar bei `fallenKoennen` unten) -- die Pp-Diagnose (docs/design/
        // bahn-takeshi-pp-paket2-kalibrierung-01-10.md Abschnitt 4) empfahl stattdessen die
        // direkte Rezept-Kalibrierung. Diagnose: Torment ist in JEDEM Saatstrom das am
        // staerksten ueberzeichnete Attribut (Matrix 7, gemessen 9-16 %), weil es NUR hier
        // sitzt und dieser Kanal an allen 14 Fallen den Durchbruch-Wurf entscheidet
        // (A.fallenDurchbruch ungesetzt) UND an den 4 WUCHT-Fallen zu 75 % den Sauber-Wurf
        // (A.fallenKoennen:0.75) UND die Tackle-/Chaos-Schwelle (`u.WUCHT>tackleAb`)
        // entscheidet -- WUCHT ist dadurch der mit Abstand am staerksten "verstaerkte" Kanal
        // des Rezepts, genau wie ANSAGE es beim Gewichtheben war (PR #1102).
        //
        // ERSTER VERSUCH, VERWORFEN (reine Prozent-Umschichtung zwischen den drei
        // bestehenden Attributen, {charisma:30,determination:55,torment:15}): Determination
        // uebersteuerte dadurch IN DIESELBE Verstaerkung, die vorher Torment ueberzeichnet
        // hatte (gemessen +7,1 Pp statt vorher +2,3, Gesamt-Pp 32,0 -> 34,3 -- SCHLECHTER).
        // Torments eigene Abweichung bewegte sich dabei kaum (+2,2 -> +2,8), obwohl sein
        // Rezept-Anteil halbiert wurde -- derselbe Positiv-Summen-Normierungs-Effekt wie bei
        // `fallenDurchbruch` (s. Diagnose-Doku Abschnitt 3): ohne das Attribut zu WECHSELN,
        // das den verstaerkten Kanal belegt, wandert das Problem nur zum naechsten
        // Kandidaten, es verschwindet nicht.
        //
        // FIX (dieselbe Lehre wie die Gewichtheben-ANSAGE-Kalibrierung, die NICHT nur
        // power/charisma kuerzte, sondern die UNTERzeichneten Attribute will/dexterity/
        // health NEU in den verstaerkten Kanal aufnahm): Will ist Takeshis am staerksten
        // UNTERzeichnetes Attribut (Matrix 22, das hoechste Einzelgewicht ueberhaupt,
        // gemessen -6,2/-9,3) und fehlte im WUCHT-Rezept komplett, obwohl die Diagnose genau
        // das als Gegenstueck zu Torments Ueberzeichnung benennt (Abschnitt 1: "Will … fehlt
        // aber im Durchbruch-Wurf komplett, solange der rein WUCHT liest"). Statt Torment nur
        // zu kuerzen, nimmt WUCHT jetzt WILL neu auf -- derselbe verstaerkte Kanal, der
        // bisher ein mit 7 leichtgewichtiges Attribut ueberzeichnete, hebt jetzt gezielt das
        // mit 22 schwerste. Thema passt ebenfalls: "Durchbrettern" durch Willenskraft ist
        // dieselbe Eigenschaft, die anderswo in dieser Bahn "Wille"/"Nehmerqualitaet" heisst
        // (STEHEN/ROBUST).
        //
        // ZWEI ZWISCHENSCHRITTE bis zur hier stehenden Besetzung (volle Messreihe:
        // Commit-Botschaft/Diagnose-Doku): {charisma:35,determination:30,will:25,torment:10}
        // senkte Pp bereits deutlich (32,0/31,8 -> 26,1/25,6), liess Charisma aber zwischen
        // den Stroemen stark schwanken (+1,9/+7,5 -- dieselbe Normierungs-Empfindlichkeit
        // wie bei Torment vorher). Charisma von 35 auf 28 und Will von 25 auf 30 (bei
        // Determination unveraendert 32, Torment unveraendert 10) stabilisierte Charisma
        // (+0,6/+0,8) und drueckte Pp auf 18,9/17,7 -- beide Stroeme deutlich unter der
        // 25-Schranke, im fuer diese Runde vorgegebenen 15-18-Korridor (Auftragsvorgabe
        // Task #45, KEINE in CLAUDE.md/docs/design schriftlich festgehaltene Regel -- s.
        // Diagnose-Doku Abschnitt 7, Quellenkorrektur nach Review).
        //
        // ISOLATIONSPRUEFUNG (Diagnose-Doku Abschnitt 5/7): u.WUCHT ist EIN gemeinsam
        // berechneter Wert (`spurtWerte()`). NICHT nur `koennen`/`durch`/`tackleAb` lesen
        // ihn, sondern SECHS Stellen (volle Liste mit Zeilenankern: Diagnose-Doku Abschnitt
        // 7, von der Review nachgezogen): Hindernis-Zeitpreis + Sauber-Wurf an den 4
        // WUCHT-Fallen (ein gemeinsames `hSkill`), Durchbruch-Wurf an allen 14 Fallen,
        // Gedraenge-/Pulk-Kosten an JEDER Falle, Tackle-Schwelle, Tackle-Ausweich-Duell,
        // Tackle-Erfolgs-Duell ("stark" gegen ROBUST). Es gibt dafuer KEINEN getrennten
        // Lesepfad, ein struktureller Isolationsbeweis ("andere Mechanik, anderer Wert") ist
        // darum unmoeglich. Empirisch (scripts/takeshi-chaos-diag-02-10.mjs, volle Zahlen in
        // der Commit-Botschaft) bleiben Tackles/Getroffene/Ausgewichen/Gedraenge je Rennen
        // sowie Median/Spanne von u.WUCHT und die Sauber/Durchbruch/Sturz-Quoten an den
        // vier WUCHT-Fallen innerhalb weniger Prozentpunkte des Vorher-Stands (keine
        // Kennzahl kollabiert auf 0 % oder laeuft auf 100 % -- die Mechanik bleibt
        // praktisch unveraendert, nur WELCHE Attribute in den gemeinsamen Wert einzahlen,
        // hat sich verschoben). Diese Nettomessung deckt den Effekt aller sechs Stellen
        // zusammen ab, auch ohne dass sie hier einzeln vorgerechnet wird.
        WUCHT:      {charisma:28,determination:32,will:30,torment:10},
        ROBUST:     {health:28,will:30,determination:24,charisma:18}
      },
      lang:{ANTRITT:"Losstürmen",ENDTEMPO:"Durchhaltetempo",TECHNIK:"Falle lesen",
            WENDIGKEIT:"Aufstehen",STEHEN:"Wille",WUCHT:"Durchbrettern",ROBUST:"Nehmerqualität"},
      plaene:{
        vorsicht:{label:"Vorsichtig",  tempo:0.84, sucht:0, ab:0.80,
                  text:"Geht jede Falle langsam an. Kommt selten glanzvoll an — aber er kommt an."},
        stetig:  {label:"Beherzt",     tempo:0.93, sucht:0, ab:0.65,
                  text:"Nimmt die Fallen im Tempo und steht wieder auf, wenn es schiefgeht."},
        wild:    {label:"Kopf voran",  tempo:1.00, sucht:0, ab:0.50,
                  text:"Rennt durch und hofft. Das Publikum liebt es. Drei Stürze und Schluss."}
      },
      planJeSlot:{gatecrash:"wild", balancerun:"vorsicht", trapreader:"vorsicht",
                  ironwill:"stetig", chaosdodge:"wild", finalwall:"stetig"},
      // WERTUNGSTABELLE (Plan Abschnitt 4.3): schiebt eine "Nerv"-Spalte vor die
      // Kraftreserve — Nervenkostuem ist hier die zweite Ressource neben der Reserve,
      // und bei 0 scheidet der Laeufer aus (s. Ausscheiden-Logik oben). Dazu seit dem
      // Chaos-Rezept zwei Spalten hinter "Rempl" (die der Rennen-Default wegen
      // `tackle:true` jetzt selbst mitbringt): "Ausw" — wie oft der Laeufer einen
      // Rempler kommen sah und ihn ins Leere laufen liess, und "Gedr" — an wie vielen
      // Fallen er im Pulk stand und wie viel Zeit ihn das gekostet hat. Ohne die zwei
      // waere die Outsmart-Saeule im Boxscore unsichtbar. `schatten` bleibt aus, also
      // keine Sog-Spalte.
      // Feld heisst `wertungTabelle` (nicht `wertung`, Review-Fund 06.09.): `wertung` auf
      // BAHN_ART ist bereits aus #807 der String-Wertungsmodus fuer bahnTeamstand/bahnLauf
      // ("rang" oder Fallback "zieleinlauf") — eine Funktion hier haette das kollidieren
      // lassen (bahnTeamstand las eine Funktion statt "rang"/undefined, bahnLauf haette
      // eine Funktion statt "zieleinlauf" gemeldet).
      // WERTUNG "burg" (Prototyp 06.09.): Burgpunkte inkl. Zielbonus je Laeufer, Teamstand
      // die Summe — dieselbe Zahl wie MOTOREN["takeshis-castle"].wert (s. burgwertung).
      wertung:"burg",
      wertungTabelle:(basis,art)=>({...basis,
        spalten:basis.spalten.flatMap(s=>s.id==="res"
          // NIE UNTER NULL (Review-Fund 06.09.): der Sturz, der ausscheiden laesst, zieht
          // seinen vollen Betrag ab, BEVOR `u.nerven<=0` prueft — `u.nerven` landet damit
          // regelmaessig im Minus, und in der Tabelle stand dann "-12 %" fuer einen
          // Anteil, der per Definition zwischen 0 und 100 liegt (gemessen in einem
          // Rennen: Krag'Zul -8 %, Greenkraut -12 %). Geklemmt wird NUR in der ANZEIGE:
          // die Simulation liest `u.nerven` bereits ueberall durch `Math.max(0,…)`
          // (Tempofaktor `nerv` in stepSpurt), eine Klemme am Wert selbst waere derselbe
          // Effekt bei mehr Risiko. Der Fund ist aelter als dieser PR — die Spalte kam
          // mit der Burgpunkte-Runde (#810) und stand so schon auf `main`.
          ?[{id:"nerv",kopf:"Nerv",titel:"Nervenkostüm — bei 0 scheidet er aus",
              wert:z=>z.u.nervenMax?Math.round(Math.max(0,z.u.nerven)/z.u.nervenMax*100):null, fmt:v=>v+"%",
              farbe:v=>v<30?"var(--crit)":null}, s]
          :s.id==="rempl"
          ?[s,
            {id:"ausw",kopf:"Ausw",titel:"Rempler kommen gesehen und ins Leere laufen lassen",
              wert:z=>z.u.ausgewichen||null},
            {id:"gedr",kopf:"Gedr",titel:"Fallen, an denen er im Pulk stand",
              wert:z=>z.u.gedraengt||null, fmt:v=>v+"×"}]
          :[s]),
        fuss:"Vierzehn Fallen. „Sauber\" ist ohne Sturz und ohne Gewalt genommen, „Durch\" mit Gewalt durchgebrettert, „Sturz\" gerissen. Jeder Sturz kostet Nerven; sind sie leer, ist er raus („Stand\"). „Rempl\" ist ausgeteilt/eingesteckt vor einer Falle, „Ausw\" ein Rempler, den er kommen sah, „Gedr\" die Fallen, an denen er im Pulk stand. „Weit\" ist die erreichte Strecke, „Zeit\" nur für die, die ankommen."})
    }
  };

