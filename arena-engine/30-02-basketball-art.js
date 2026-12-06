    basketball:{
      // MATRIX: spirit 22, intelligence 16, awareness 14, charisma 11, speed 10,
      // dexterity 8, power 7, stamina 6, torment 6.
      label:"Basketball", jeSeite:6, zuegeJeSeite:12, zugDauer:60/(12*2*2),
      // BASKETBALL-DREIER-SHOOTOUT (29.11.): im Dreier-Shootout die eigene Tabelle (Wuerfe, Treffer, Guete), sonst der Feldspiel-Default.
      wertungTabelle:(basis,art)=>BD?WERTUNG_BASKETBALL_DREIER():basis,
      punkteNah:2, punkteFern:3, fernAnteil:0.32,
      wortAbwehr:"Steal", wortBlock:"Block", wortRebound:"Rebound",
      // PUSTE (22.11., docs/design/basketball-puste-22-11.md): Rezept und Begruendung stehen an BB_PUSTE_KONSTANTE
      // (Block "BASKETBALL-PUSTE" unten). Als Getter, damit die alte Regel (Rueckweg `OLY_BASKETBALL_PUSTE=alt`) exakt
      // so aussieht wie vor dem 22.11.: ohne `art.puste` ist jede Puste-Zeile im Motor wirkungslos (pusteMax 0).
      get puste(){ return bbPusteAn()?BB_PUSTE:undefined; },
      // LIVE-BLOCK: die Kennzeichnung "diese Disziplin faehrt den Live-Motor" und alles,
      // was der Motor an disziplinabhaengigen Zahlen braucht. Bis hierher stand das in
      // Konstanten mit BASKETBALL im Namen (VIERTEL_ANZAHL_BASKETBALL und so fort) und
      // in einer Handvoll `feldspielDisc==="basketball"`-Abfragen quer durch die Datei —
      // solange es nur eine Live-Disziplin gab, war das ehrlich. Mit Hockey als zweiter
      // ist es das nicht mehr: eine zweite Disziplin haette jede dieser Stellen einzeln
      // anfassen muessen. Die Zahlen selbst sind unveraendert (4 x 90 s, Pause 1,0 s,
      // Schussuhr 8 s), Basketball bleibt zeichenweise das alte Spiel.
      // periodenPause BEWUSST NICHT angehoben (06.09., Chris' Fund "da fehlt der
      // Pausenbuzzer" — Overlay+Ton kamen dazu, s. starteViertelpause, aber NICHT ueber
      // eine laengere Simulationspause): nachgemessen (scripts/miss-alle-disziplinen.mjs 24
      // basketball) verschob schon eine Anhebung auf 3,0 rho von 0,772 auf 0,771 — winzig,
      // weit innerhalb der Kader-Spannweite (~0,09-0,11), aber NICHT bit-identisch, weil die
      // zusaetzlichen Leerlauf-Ticks in bewegeSpielerLive denselben deterministischen
      // Zufallsstrom weiterschieben, aus dem alle folgenden Ballbesitze des Spiels ziehen.
      // Die sichtbare Dauer von Overlay/Buzzer haengt deshalb NICHT an dieser Zahl, sondern
      // an einer eigenen, rein kosmetischen Echtzeit-Uhr (vpSichtbarBis, wall-clock via
      // performance.now(), s. starteViertelpause/updateHudFeldspiel) — die Simulation pausiert
      // weiter exakt 1,0 Sekunde wie zuvor, das Overlay bleibt unabhaengig davon laenger
      // stehen. Damit ist die Rangtreue-Sonde bit-identisch (nachgemessen: 0,772/0,088/
      // 0,923/0,231 vor UND nach dieser gesamten Aenderung, s. PR-Beschreibung).
      live:{perioden:4, periodenDauer:90, periodenPause:1.0, schussuhr:8,
            periodeWort:"Viertel"},
      // FELD-MASSSTAB (Benchmark Basketball, 17.11., docs/design/benchmark-basketball-17-11.md):
      // der Court ist ein echtes FIBA-Feld (28 x 15 m) auf der gezeichneten Flaeche W*0,88 x
      // (H-120) — 38,97 px/m laengs, 23,33 px/m quer (Schraegsicht, Verkuerzung 0,6). Die
      // Spiellogik rechnet weiter in ihren alten "Logik-px" (DREIER_RADIUS 112,8, Slots, Wunsch-
      // distanz ...); `skala` bildet sie auf das echte Feld ab: 112,8 Logik-px = 6,75 m
      // Dreierlinie = 263 px laengs / 157,5 px quer. Kontakt-Radien (Bedraengnis, Steal, Greifen,
      // Passlinie) bleiben bewusst Bildschirm-px — sie messen Koerper, nicht Feld.
      // Rechnung: s. SPACING-MODUL (feldSkala/feldLogikDist/feldVersatz).
      // `tempo` = Faktor aufs Bildschirm-Lauftempo. 1,0 = Figuren laufen so schnell wie vorher
      // (230 px/s = 5,9 m/s). Gemessen (Node-Motor, 12 Spiele): das echte Feld ist in Logik-
      // Einheiten kuerzer (Wurfreichweite beginnt frueher), FGA steigen schon bei 1,0 von 76 auf
      // 113 je Spiel; 1,55 trieb sie auf 150 (hektisch), 0,8 senkt auf 98, wirkt aber traege.
      feld:{skala:{x:2.3321, y:1.3963}, eckeDreierY:110.3, tempo:1.0,
            // FELD-GRENZE (Runde 2, Review PR #1562): jedes Laufziel bleibt im gezeichneten Feld —
            // laengs zwischen den Grundlinien (Anteil von W), quer innerhalb der Seitenlinien
            // (7,5 m = 175 px um H/2), mit `rand` px Abstand. Ohne `grenze`: keine Begrenzung.
            grenze:{laengs:[0.06,0.94], querHalb:175, rand:0}},
      // SPACING/POSITIONSTREUE (Chris 17.11.: "spieler brauchen mehr positionstreue und nicht
      // alle nur dem puck/ball hinterher") — Parameter des generischen SPACING-MODULS (s. dort):
      //   jaegerJeSeite      wie viele je Team einem freien Ball nachlaufen (der Rest haelt Zone)
      //   jaegerRadius       nur wer in diesem Logik-Radius steht, kommt ueberhaupt als Jaeger in
      //                      Frage (vorher: JEDER binnen LAUF_ZUM_BALL_RADIUS 260 px)
      //   mitspielerMin      Mindestabstand zwischen Mitspielern im Angriff ohne Ball (Logik-px)
      //   mitspielerStaerke  wie hart dieser Abstand ins Laufziel geht (0..1)
      //   ruecklauf          Angreifer, die beim Wurf NICHT zum Rebound gehen, laufen bis zu
      //                      diesem Anteil Richtung Mittellinie zurueck (Transition-Sicherung)
      spacing:{jaegerJeSeite:2, jaegerRadius:200, mitspielerMin:58, mitspielerStaerke:0.8, ruecklauf:0.35},
      // KAMERA (Runde 2, reine Anzeige, s. KAMERA-MODUL): Halbfeld-Zoom, Zug zum angegriffenen
      // Korb, Daempfung des Schwenks (1/s), kurzer Nahzoom auf den Ring bei Dunk/Dreier/Alley-Oop.
      kamera:{zoom:1.32, korbZug:0.38, querZug:0.65, daempfung:3.2, zoomDaempfung:4.0,
              nahZoom:1.75, nahDauer:1.1, nahVersatz:0.16},
      // TEAMFOULS / BONUS (Runde 2, FIBA-Regel 41): jedes Spielerfoul zaehlt als Teamfoul im
      // laufenden Viertel. Ab dem 5. Teamfoul (`bonusAb`) gibt jedes Foul ohne Wurf zwei
      // Freiwuerfe, davor nur Einwurf (Ballbesitz bleibt, Schussuhr auf `einwurfUhr` s gedeckelt).
      // NEU ist das Foul OHNE Wurf: Reach-in beim missglueckten Steal-Versuch. Chance je Versuch
      // `reachIn.basis`, gute Verteidiger (ABWEHR) foulen seltener (`reachIn.k` je Punkt).
      //
      // GEMESSEN 17.11. (scripts/miss-alle-disziplinen.mjs-Rechnung im Node-Motor, 24 Spiele x 5
      // Kader): ohne Reach-in 0,865 | Reach-in basis 0,10 (12,5 Fouls/Spiel, Bonus-FW 0,3/Spiel)
      // 0,841 | basis 0,18 (18 Fouls/Spiel, Bonus-FW 1,3/Spiel) 0,853. Beide unter dem Stand
      // ohne Foul ohne Wurf (0,865), die erste unter 0,85. Deshalb steht `reachIn` auf null:
      // gezaehlt und angezeigt werden die Teamfouls (Wurf-Fouls), der Bonus greift, sobald eine
      // Foulquelle ohne Wurf aktiv ist. Zum Einschalten: reachIn:{basis:0.18, k:0.0020, min:0.03,
      // max:0.24} — vorher neu messen (rho >= 0,85 Pflicht, docs/design/benchmark-basketball-17-11.md 7.2).
      fouls:{bonusAb:5, reachIn:null, einwurfRest:0.5},
      // LAUFWEGE MIT ABSICHT (Runde 2, 17.11.) — Parameter des generischen LAUFWEG-MODULS (s. dort).
      // Alle Laengen in Logik-px (1 Logik-px = 1/16,7 m), Tempi als Faktor aufs Lauftempo.
      //   postBlock   Center (Slot 0) steht am Block der Ballseite (laengs vor dem Ring, quer)
      //   postUp      Innenspieler mit Ball drueckt rueckwaerts zum Korb (Profil NAH-FERN >= profil)
      //   backdoor    Cut hinter einen ueberspielenden Decker; Chance nach TECHNIK
      //   deny        Decker ueberspielt die Passlinie, wenn sein Mann eine Passstation entfernt ist
      //   pickRoll    Ballfuehrer laeuft um einen gestellten Block (gestellt = Screener am Decker)
      //   ausboxen    Verteidiger stellen sich beim Wurf zwischen Mann und Korb
      //   crash       die zwei korbnaechsten Angreifer gehen beim Wurf zum Offensiv-Rebound
      //   fastbreak   Sprinter fuellen die Aussenbahnen
      //   rotation    der naechste Verteidiger rueckt auf den Mann des Helfers
      //   tempo       Zoegern/Antritt des Ballfuehrers, Joggen nahe dem eigenen Spot
      laufwege:{
        postBlock:{laengs:28, quer:30},
        postUp:{profil:6, radius:80, innen:30, tempo:0.5},
        backdoor:{reaktion:0.7, pruefCd:1.2, cd:3.0, dauer:1.1, chanceBasis:0.35, chanceK:0.010,
                  chanceMin:0.10, chanceMax:0.70, ziel:14, zielQuer:16, sprint:1.25,
                  deckerZoegern:0.6, deckerTempo:0.75},
        deny:{passWeit:150, versatz:20},
        pickRoll:{halbfeld:175, gestellt:34, umlauf:30, antritt:1.15, popProfil:4, popRadius:122, popQuer:40},
        ausboxen:{abstand:16, tempo:1.1},
        passArt:{lobNah:14, bodenNah:20},          // Anzeige: Verteidiger so nah an der Passlinie -> Lob/Bodenpass
        wurfAbsicht:{spotupFenster:1.2},           // Anzeige: Wurf binnen x s nach der Ballannahme = Spot-up
        crash:{anzahl:1, laengs:18, quer:24},
        fastbreak:{tief:40, quer:72},
        rotation:{reichweite:220, anteil:0.35, tempo:1.2},
        tempo:{periode:1.6, zoegernAnteil:0.25, zoegern:0.55, antrittAnteil:0.31, antritt:1.3, abWeg:30,
               joggen:0.7, joggenNah:40, cutSprint:1.2}
      },
      // REZEPT: ausgelagert nach public/mockups/battle-mode.rezepte.js (Plan 1.2 Punkt 1,
      // s. rezeptAus() weiter oben). Dort steht es zeichengleich weiter — mitsamt der
      // kompletten Kalibrier-Historie: Chris' Budget-Methode, die zurueckgerechneten
      // Einfluss-Gewichte je Sub-Skill, die verworfenen Fassungen, die gescheiterte
      // Vorhersage. Basketball ist die erste ausgelagerte Disziplin und deshalb der
      // einzige Eintrag ohne eigenes `rezept:`-Feld; die uebrigen 19 fuehren ihres
      // weiter hier und werden Stueck fuer Stueck nachgezogen.
      //
      // SPIELZUEGE: eine Veredelung des Pass-Zweigs in bauFeldspiel, kein eigener
      // Ereignistyp — siehe docs/ARENA_INTERAKTION_KONZEPT.md, Abschnitt "Spielzüge".
      // Alle Zahlen hier sind PLATZHALTER, keine gemessenen Werte. `rolle` bestimmt,
      // ueber welchen Wert der Finisher aus den Mitspielern gelost wird (nicht ABSCHLUSS
      // wie beim Normalpass); `neigung` ist die Chance, dass aus einem laufenden Pass
      // dieser Zug wird; `abschluss` ersetzt die normale Technik-Erfolgsformel.
      spielzuege:{
        alleyoop:{
          label:"Alley-Oop", rolle:"ZWEITCHANCE", choreo:"hochpass", jubel:"gross",
          neigung:(pg,bf)=>Math.min(0.22,Math.max(0.02,
            0.06+(pg.TECHNIK-50)*0.0020+(bf.ZWEITCHANCE-50)*0.0020)),
          // Finish ist ein Dunk am Ring — die Abschlussguete des Finishers kommt deshalb
          // jetzt aus SCHUSS_NAH statt der generischen ABSCHLUSS (Aufgabe-1-Aufrufstellen-
          // Review: ein Alley-Oop-Finish IST ein Korbleger, keine Auswahl-Entscheidung).
          abschluss:(pg,bf)=>Math.min(0.90,0.10+bf.SCHUSS_NAH*0.0045+pg.TECHNIK*0.0025),
          text:(pg,bf)=>pg.n+" wirft hoch zum Korb — "+bf.n+" steigt ab und dankt rein"
        }
      },
      // TAKTIK-KARTE (P4 aus basketball-opus-konzeptreview-26-09.md Abschnitt "P4 —
      // Trainerkarte", gespiegelt in docs/design/fable-ideen-feldspiel-30-09.md 2.2:
      // "Eine Taktik-Karte, drei Optionssaetze"). Dies ist die BASKETBALL-Auspraegung
      // der gemeinsamen Feldspiel-Infrastruktur (s. berechneTaktikAuto/effektiverTaktik/
      // setzeTaktik weiter unten, disziplin-generisch) — Hockey (T4) und Football
      // (P2 "Spielplan") liefern spaeter ihren je eigenen `taktik`-Block nach demselben
      // Schema, ohne die Engine-Funktionen anzufassen.
      //
      // STAND DIESER RUNDE (15.10.): reines FUNDAMENT, Klasse A. Die vier Schalter
      // werden berechnet und in fsLive.taktikAuto/taktikManuell abgelegt, aber VON
      // KEINER MECHANIK GELESEN — kein rr()-Aufruf, keine Bewegung, keine Wertformel
      // liest diese Felder. Die eigentliche Bindung an den Live-Motor (Zone 3-3 als
      // Verteidigungsformation, Screen-Coverage drop/switch/blitz, Angriffs-Tempo,
      // Rebound-Crash) ist die groessere, eigene Mechanik-Runde aus dem Opus-Review
      // (P1 Foul-System, P3 Pick-and-Roll als Vorbedingungen fuer Coverage/Zone) und
      // bewusst NICHT Teil dieser Infrastruktur-Runde — s. docs/design/
      // feldspiel-taktik-karte-fundament-15-10.md Abschnitt 3 fuer die Begruendung.
      // Dadurch ist dieser ganze Block beweisbar rho-/Pp-neutral (bit-identisch): er
      // fuegt nur neue, ungelesene Felder hinzu, exakt das Muster von Task #31s
      // "Spiel des Tages"-Momenten (berechneFeldspielMomente, PR #1108).
      //
      // `vorgabe(eigen,gegner,kontext)` folgt dem Muster von berechneFokusAuto: liest
      // nur bereits vorhandene Rezeptwerte der Feldspieler (u.SCHUSS_FERN/u.SCHUSS_NAH/
      // u.LAUFTEMPO/u.AUFBAU/u.ABWEHR, alle matrixgewichtet, keine Matrixaenderung),
      // wuerfelt nichts. `kontext.liegtZurueck` kommt aus der bestehenden liegtZurueck()
      // (s. dort). Schwellen sind PLATZHALTER (am Rezept-Mittelwert 50 gespiegelt),
      // keine Kalibrierung — unkritisch, weil ungelesen.
      taktik:{
        schalter:[
          { id:"angriff", label:"Angriff",
            stufen:[
              {id:"tempo", label:"Tempo", beschreibung:"Transition suchen"},
              {id:"halbfeld", label:"Halbfeld / Pick-and-Roll", beschreibung:"Pick-and-Roll im Halbfeld (braucht P3)"},
              {id:"innen", label:"Innen", beschreibung:"Post, Drive"}
            ],
            standard:"halbfeld",
            // Gegenmittel-Logik (Opus-Review P4): Tempo gegen langsame Teams, Innen
            // gegen schwache Innenverteidigung, sonst Halbfeld/Pick-and-Roll.
            vorgabe:(eigen,gegner)=>{
              const mittel=(arr,feld)=>arr.length?arr.reduce((s,u)=>s+(u[feld]||50),0)/arr.length:50;
              const gegnerTempo=mittel(gegner,"LAUFTEMPO");
              const gegnerInnenD=mittel(gegner,"ABWEHR");
              const eigenInnen=mittel(eigen,"SCHUSS_NAH");
              if(gegnerTempo<=44)return "tempo";
              if(eigenInnen-gegnerInnenD>=8)return "innen";
              return "halbfeld";
            }
          },
          { id:"verteidigung", label:"Verteidigung",
            stufen:[
              {id:"mann_eng", label:"Mann eng", beschreibung:"mehr Druck, mehr Fouls"},
              {id:"mann_tief", label:"Mann tief / Pack-Line", beschreibung:"mehr Sag, Zone zu, Dreier offener"},
              {id:"zone_3_3", label:"Zone 3-3", beschreibung:"drei an der Dreierlinie, drei in der Zone"}
            ],
            standard:"mann_tief",
            // Zone gegen schwache Schuetzen, Mann eng gegen schwache Ballfuehrer,
            // sonst Mann tief/Pack-Line als sicherer Standard.
            vorgabe:(eigen,gegner)=>{
              const mittel=(arr,feld)=>arr.length?arr.reduce((s,u)=>s+(u[feld]||50),0)/arr.length:50;
              const gegnerFern=mittel(gegner,"SCHUSS_FERN");
              const gegnerAufbau=mittel(gegner,"AUFBAU");
              if(gegnerFern<=44)return "zone_3_3";
              if(gegnerAufbau<=44)return "mann_eng";
              return "mann_tief";
            }
          },
          { id:"coverage", label:"Screen-Coverage",
            stufen:[
              {id:"drop", label:"Drop", beschreibung:"sicherer Standard, s. P3"},
              {id:"switch", label:"Switch", beschreibung:"mehr Mismatch-Abschluesse, s. P3"},
              {id:"blitz", label:"Blitz", beschreibung:"mehr Ballverluste, mehr offene Dreier, s. P3"}
            ],
            standard:"drop",
            // VORLAEUFIG: P3 (Pick-and-Roll-Rollen) ist noch nicht gebaut, die
            // Gegenmittel-Logik des Reviews ("s. P3") hat deshalb noch kein Gegenueber.
            // Platzhalter-Heuristik aus der EIGENEN Verteidigung (switch nur mit
            // beweglichen, grossen Verteidigern; blitz nur mit druckstarken) bis P3
            // die eigentliche Logik liefert.
            vorgabe:(eigen)=>{
              const mittel=(arr,feld)=>arr.length?arr.reduce((s,u)=>s+(u[feld]||50),0)/arr.length:50;
              const beweglich=mittel(eigen,"LAUFTEMPO");
              const druck=mittel(eigen,"ABWEHR");
              if(beweglich>=56)return "switch";
              if(druck>=56)return "blitz";
              return "drop";
            }
          },
          { id:"bretter", label:"Bretter",
            stufen:[
              {id:"angreifen", label:"Angreifen", beschreibung:"2 Spieler zum Offensiv-Rebound"},
              {id:"zurueck", label:"Zurueck", beschreibung:"Transition-D"}
            ],
            standard:"zurueck",
            // Angreifen, wenn man zurueckliegt oder im Rebound-Profil (SCHUSS_NAH/
            // ABWEHR als Groessen-Proxy) klar groesser ist.
            vorgabe:(eigen,gegner,kontext)=>{
              const mittel=(arr,feld)=>arr.length?arr.reduce((s,u)=>s+(u[feld]||50),0)/arr.length:50;
              const eigenGroesse=(mittel(eigen,"SCHUSS_NAH")+mittel(eigen,"ABWEHR"))/2;
              const gegnerGroesse=(mittel(gegner,"SCHUSS_NAH")+mittel(gegner,"ABWEHR"))/2;
              if((kontext&&kontext.liegtZurueck)||eigenGroesse-gegnerGroesse>=8)return "angreifen";
              return "zurueck";
            }
          }
        ]
      }
    },
