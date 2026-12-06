  // ===================================================================================
  // DAS BUeHNE-CHASSIS.
  //
  // Fuenf Disziplinen sind weder Rennen noch Kampf: Gewichtheben, Showcase,
  // Eiskunstlauf, Breaking, Wettessen. Niemand tritt gegeneinander an, niemand laeuft
  // eine Strecke — jeder tritt EINZELN auf, in mehreren Durchgaengen, und wird bewertet.
  //
  // Sieben Rollen, wie bei Bahn und Arena — aber sie messen nicht Tempo oder Kampfkraft,
  // sondern eine AUFTRITTSBEWERTUNG:
  //
  //   GRUNDLAGE      der verlaessliche Kern jedes Durchgangs
  //   SPITZENMOMENT  was ein gelungener grosser Versuch zusaetzlich bringt
  //   TECHNIK        wie oft der grosse Versuch gelingt
  //   PUBLIKUM       ein Bonus, der immer kommt, ohne Risiko
  //   NERVEN         traegt zur Gelingchance bei, unter Wettkampfdruck
  //   AUSDAUER       wie wenig die spaeten Durchgaenge gegenueber den fruehen abfallen
  //   WAGNIS         wie gross der Bonus ausfaellt, wenn der Versuch gelingt — und seit
  //                  26.09. im generischen Auftritt-Block auch, wie OFT er misslingt
  //                  (echter Trade-off, s. BUEHNE_WAGNIS_RISIKO vor bauBuehne())
  //
  // WIE EIN DURCHGANG BEWERTET WIRD — eine Formel fuer alle fuenf, die Zutaten kommen
  // aus der jeweiligen Matrix:
  //
  //   Basis    = 20 + GRUNDLAGE * 0,7, gedaempft durch Ermuedung (niedrige AUSDAUER
  //              kostet in spaeten Durchgaengen)
  //   Erfolg   = TECHNIK und NERVEN entscheiden, ob der Durchgang gelingt; WAGNIS ueber 50
  //              senkt die Chance, darunter hebt es sie (generischer Block, seit 26.09.)
  //   Gelingt  = Basis + SPITZENMOMENT-Bonus, skaliert mit WAGNIS
  //   Misslingt= Basis * failAbzug — bei Gewichtheben hart (0: ein verpatzter Versuch
  //              zaehlt nichts), bei den anderen weich (ein Patzer kostet, wirft aber
  //              nicht auf null)
  //   Publikum = PUBLIKUM-Bonus kommt immer oben drauf, ohne Risiko
  //
  // Die Ergebniszahl ist die Summe aller Durchgaenge — direkt verwendbar als wert() fuer
  // die Abnahmemessung, groesser ist besser, keine Platzierung noetig.
  // RUNDENDAUER: darauf gezielt, dass ein Auftritt insgesamt rund 60 Sekunden dauert
  // (Chris: "am besten so bauen, dass die Runde immer so ungefaehr 60 Sekunden dauert").
  // Ein Auftritt enthuellt rundenN * jeSeite * 2 Durchgaenge, also rundenDauer =
  // 60 / (rundenN * jeSeite * 2). Sicher, weil rein kosmetisch: jeder Durchgang wird
  // beim Aufbau vollstaendig durchgerechnet (siehe bauBuehne), die Rundendauer steuert
  // nur, wie schnell das Ergebnis ENTHUELLT wird — sie aendert nichts an der Punktzahl
  // und nichts an der Pp-Messung.
  // ===================================================================================
  // DAS FELDSPIEL-CHASSIS.
  //
  // Vierter Motor, Chris' eigener Vorschlag: Hockey, Basketball, Football und Tennis
  // sind alle eine BALLWECHSEL-SCHLEIFE — kein Rennen, kein Kampf mit Skills, kein
  // Auftritt in Durchgaengen, sondern BALLBESITZ, der zwischen zwei Teams wechselt.
  // Genau das unterscheidet es von Buehne: dort tritt jeder fuer sich an, hier haengt
  // das Ergebnis eines Zugs vom GEGNER ab (Abwehr kann den Zug beenden).
  //
  // Sieben Rollen, dieselbe Sprache wie Bahn und Buehne, aber fuer Ballbesitz:
  //
  //   AUFBAU       bringt den Ball in Abschlussposition, ohne ihn zu verlieren
  //   ABSCHLUSS    die Wurf-/Schuss-Mechanik selbst
  //   TECHNIK      wie oft der Abschluss gelingt
  //   ZWEITCHANCE  wer den verpassten Abschluss aufsammelt — Rebound, nicht Sturz
  //   ABWEHR       vom VERTEIDIGENDEN Team: kann den Zug per Steal/Block beenden
  //   TEAMGEIST    ein risikofreier Bonus — Assists, Chemie (spirit fuehrt drei der
  //                vier Matrizen, das ist die Rolle dafuer)
  //   AUSDAUER     wie sehr spaete Ballwechsel gegenueber fruehen abfallen
  //
  // EIN ZUG: das Team am Ball schickt reihum einen Spieler; AUFBAU des Ballfuehrers
  // gegen ABWEHR des staerksten Verteidigers entscheidet, ob der Zug ueberhaupt zum
  // Abschluss kommt (sonst: Steal, Ballbesitz wechselt sofort). Kommt er durch,
  // entscheiden TECHNIK und TEAMGEIST ueber Erfolg; bei Erfolg Punkte (der schwerere
  // Wurftyp bringt mehr, gewichtet nach WAGNIS-Analogon in ABSCHLUSS selbst). Bei
  // Misslingen entscheidet ZWEITCHANCE gegen die ABWEHR des Gegners, wer den Ball
  // bekommt — eigenes Team (zweiter Versuch) oder der Gegner (Ballbesitzwechsel).
  //
  // Wie bei Buehne wird die ganze Partie beim Aufbau durchgerechnet und dann ueber die
  // Zeit enthuellt — sicher fuer die Pp-Messung, weil die Enthuellungsgeschwindigkeit
  // nichts am Ergebnis aendert.
  const FELDSPIEL_ART={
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
    hockey:{
      // MATRIX: power 18, health 18, speed 12, spirit 12, stamina 10, torment 10,
      // awareness 8, determination 4, dexterity 4, will 4.
      label:"Hockey", jeSeite:6, zuegeJeSeite:14, zugDauer:60/(14*2*2),
      punkteNah:1, punkteFern:1, fernAnteil:0,
      wortAbwehr:"Check", wortBlock:"Save", wortRebound:"Abpraller",
      // ZWEI VERSCHIEDENE AKTIONEN, ZWEI VERSCHIEDENE WOERTER (Chris, 13.09.: "ich sehe
      // keine checks oder tackles"). Nachgemessen (docs/design/hockey-ausdauer-checks-
      // konzept-13-09.md, Abschnitt 3.4): der Bodycheck faellt 10,5-mal je Spiel und der
      // Stockcheck am Traeger 8,1-mal — und BEIDE schrieben denselben Schwebetext "CHECK!",
      // weil der Steal-Zweig `wortAbwehr` liest und das hier "Check" ist. `wortSteal`
      // trennt die beiden Woerter; wo es fehlt (Basketball, Football), faellt der Code auf
      // `wortAbwehr` zurueck und schreibt zeichengleich dasselbe wie bisher.
      wortSteal:"Stockcheck",
      // ============================== PUSTE ==============================
      // Chris, 13.09.: „die health bars sind ja hier quatsch, die koennten eher ausdauer
      // sein und tackles kosten ggf. ausdauer? nicht zu verwechseln mit unserer fatigue ich
      // meine speziell fuer die diszi. man laedt in pausen etwas auf oder wenn man weniger
      // rennt etc aber verliert was wenn man tacklet oder getackled wird je nachdem welcher
      // spieler staerker war". Und auf die Frage nach dem Endzustand: „haengt ab von den
      // Spieler-Stats, manche laufen aus und muessen kurz regenerieren, manche schaffen den
      // kompletten Spieltag." Name „Puste" ist seine Entscheidung („ja erstmal okay") —
      // ausdruecklich NICHT „Ausdauer", weil dieses Wort im Spiel schon zweimal vergeben ist
      // (der Sub-Skill AUSDAUER und die Saison-Fatigue).
      //
      // NICHT ZU VERWECHSELN MIT DER SAISON-FATIGUE, und das ist nachgemessen, nicht
      // versprochen: der Kader-Adapter (lib/foundation/battle-arena/arena-kader-adapter.ts)
      // uebergibt dem Motor {n,id,c,r,sub,tp,tn,d,groesse,a} — KEIN fatigue-Feld. Die
      // Saison-Fatigue wirkt VOR dem Spiel auf den Score (fatiguePenalty), die Puste
      // WAEHREND des Spiels auf die Bewegung. Sie treffen sich an keiner Zeile.
      //
      // KEIN WERTPOSTEN. `feldspielWert` bleibt unangetastet — der Check-Posten wurde
      // bewusst gestrichen (s. dort, "CHECKS GESTRICHEN"), weil Hit-Differenzen real
      // NEGATIV mit Tordifferenzen korrelieren. Die Puste wirkt ueber Tempo und
      // Zweikaempfe, nicht ueber die Wertformel.
      //
      // DIE STREUUNG KOMMT AUS `basis + AUSDAUER*jeAusdauer` — genau Chris' „haengt ab von
      // den Spieler-Stats". Auf der echten Kader-Familie liegt AUSDAUER zwischen 21 und 75
      // (Median 59); der Vorrat spreizt sich damit um rund den Faktor 1,7 zwischen dem
      // zaehesten und dem schwaechsten Feldspieler. AUSDAUER hatte im Eishockey bis heute
      // genau EINEN mechanischen Kanal (den wucht-Kontrast im Bodycheck, gemessen 4,4 %
      // Gewicht) — die Puste ist sein zweiter, und zwar ein sichtbarer.
      //
      // ALLE ZAHLEN SIND KALIBRIERT, NICHT GESETZT: s. docs/design/
      // hockey-puste-kalibrierung-13-09.md und scripts/miss-hockey-puste.mjs.
      puste:{
        basis:20, jeAusdauer:1.42,   // Vorrat: 50 (AUSDAUER 21) bis 127 (AUSDAUER 75)
        regen:0.34,                  // Punkte je Sekunde, IMMER gutgeschrieben (Netto-Modell)
        jePx:0.0038,                 // Punkte je tatsaechlich gelaufenem Pixel
        strafbankRegen:2.2,          // Faktor auf `regen`, solange er auf der Strafbank sitzt
        pause:0.28,                  // Anteil des Vorrats, der beim Drittelwechsel zurueckkommt
        checkGeben:5, checkNehmen:9, // Kosten des Koerpereinsatzes, s. kontrast* unten
        kontrastSkala:40, kontrastGewicht:0.5,
        // WIRKUNG AUF DEN AUSGANG: ABGESCHALTET, und zwar nachgemessen begruendet.
        // Zwei Laeufe (24 Spiele x 5 Kader) mit wirksamer Puste ergaben rho je Spiel 0,616
        // (tempoMin 0,86 / wuchtMin 0,70 / zweikampfMin 0,78) und 0,628 (0,95 / 0,75 / 0,94)
        // gegen eine Basislinie von 0,669. Das Abschwaechen um zwei Drittel der Wirkung holte
        // NICHTS zurueck — die Einbusse haengt also nicht an der Staerke der Faktoren, sondern
        // daran, DASS Positionen und Zweikampfgewichte ueberhaupt verschoben werden: das
        // aendert die Zahl der versucheSteal()-Aufrufe und damit die Zufallsbahn aller
        // folgenden Ereignisse (dieselbe Kaskade wie beim Zoneneintritt, s.
        // hockey-zoneneintritt-umsetzung.md). Dazu haengt der Verbrauch an der gelaufenen
        // Strecke, und die korreliert mit LAUFTEMPO (0,852) — die Puste bestrafte damit
        // teilweise genau das, wofuer die Eignung bezahlt.
        // Auf 1 ist jede Multiplikation exakt neutral (x*1 === x, auch in Gleitkomma), die
        // Simulation also bitgleich. Die Leiste, die Kosten und der Vorrat laufen weiter und
        // sind vollstaendig sichtbar — nur der AUSGANG bleibt unberuehrt, bis die Einbusse
        // verstanden ist. Siehe docs/design/hockey-puste-kalibrierung-13-09.md, Abschnitt 4.2.
        tempoMin:1,                  // 0,95 gemessen: rho 0,669 -> 0,628
        wuchtMin:1,                  // 0,75 gemessen: s.o.
        zweikampfMin:1               // 0,94 gemessen: s.o.
      },
      // WERTUNGSTABELLE, WELLE 2 (wertungstabelle-je-disziplin-plan-05-09.md Abschnitt 5):
      // ERSETZT den Feldspiel-Default komplett (Basketball-Woerter/-Zaehlung passen nicht,
      // und der Torwart hat keine eigene Zeile), s. WERTUNG_HOCKEY() weiter unten bei den
      // anderen WERTUNG_*-Bauern.
      // HOCKEY-SHOOTOUT (29.11.): im Shootout die eigene Tabelle (Tore, Schuesse, xG, Paraden) -- sonst unveraendert.
      wertungTabelle:(basis,art)=>HS?WERTUNG_HOCKEY_SHOOTOUT():WERTUNG_HOCKEY(art),
      // LIVE-BLOCK (Hockey-Plan 6.3, von Chris entschieden: "3 drittel zu 1:20").
      // 3 x 80 s = 240 s Simulationszeit, mit ZEIT_DEHNUNG rund 8 Minuten Zuschauzeit —
      // etwas kuerzer als Basketballs 360 s, weil im Eishockey weniger Ereignisse fallen
      // und ein leeres Drittel schnell lang wirkt. Die Schussuhr ist KEINE echte
      // Eishockeyregel; sie steht hier als Tempo-Garantie, damit eine Mannschaft den Puck
      // nicht laufen lassen kann (dann faellt die Abschlusszahl und die Trefferquote
      // muesste zum Ausgleich unrealistisch hoch werden, s. Plan 6.3). Sie loest kein
      // Vergehen aus, sondern erzwingt einen Abschluss oder ein Klaeren.
      live:{perioden:3, periodenDauer:80, periodenPause:1.0, schussuhr:8,
            periodeWort:"Drittel"},
      // ENDPHASE: TORWART RAUS / FUEHRUNGS-RIEGEL (Konzeptreview T1, 26.09., von Chris
      // ausdruecklich bestaetigt: "Torwart kann in der Endphase rauskommen, wenn es knapp
      // ist", s. docs/design/hockey-opus-konzeptreview-26-09.md Abschnitt "T1 — Die
      // Endphase"). NUR HOCKEY HAT DIESES FELD — `hockeyEndphaseSeite()`/
      // `aktualisiereHockeyEndphase()` lesen `FB().endphase` als Torwaechter und geben ohne
      // dieses Feld sofort null/nichts zurueck, ohne FSTEAM oder fsPunkte ueberhaupt
      // anzusehen. Basketball/Football/Gewichtheben bleiben dadurch GARANTIERT
      // bit-identisch, nicht nur zufaellig unberuehrt.
      //   tEndAnteil    Anteil der Spieldauer, ab dem die Endphase im letzten Drittel
      //                 greift. Vorschlag aus dem Review: 10 % (24 s von 240 s) — die
      //                 analytische Empfehlung (~6 von 60 Real-Minuten) auf unsere Uhr
      //                 gebracht; die NHL-PRAXIS zieht eher bei ~5 s.
      //   ruckstandMin/Max  nur ein Rueckstand von 1 oder 2 Toren loest die Endphase aus
      //                 (Chris' eigene Formulierung: "wenn es knapp ist") — bei 3 oder mehr
      //                 Toren Rueckstand bleibt der Torwart im Tor, genau wie in der Praxis
      //                 kaum ein Team bei 3 Toren Rueckstand schon zieht.
      endphase:{tEndAnteil:0.10, ruckstandMin:1, ruckstandMax:2},
      // REZEPT: ausgelagert nach public/mockups/battle-mode.rezepte.js (Hockey-Plan PR 1,
      // Fortsetzung von #726, s. rezeptAus() weiter oben). Dort steht es zeichengleich
      // weiter, mitsamt dem Nachzieh-Kommentar zu TEAMGEIST. Zweite ausgelagerte
      // Disziplin nach Basketball und deshalb wie diese ohne eigenes `rezept:`-Feld;
      // die uebrigen 18 fuehren ihres weiter hier und werden Stueck fuer Stueck
      // nachgezogen.
      //
      // KURVE: Hockeys EIGENE Erfolgskurve (Opus-Konsultation, docs/design/
      // hockey-eigene-erfolgskurve.md) statt des KURVE_BASKETBALL-Rueckfalls.
      //
      // skillTerme OHNE TEAMGEIST. TEAMGEIST blieb bislang in der Skill-Formel, weil sie
      // 1:1 von Basketball geerbt war — bei Basketball-Mittelwerten traegt TEAMGEIST dort
      // 57% des Skill-Terms, der eigentliche Schuss-Skill nur 43%, und macht denselben
      // Spieler zugleich (ueber offensterMitspieler/qualitaet()) zum bevorzugten
      // Passempfaenger statt zum Passgeber — der eigentliche TEAMGEIST-Inversions-Kanal
      // (rho -0,86 bis -0,90 zu Assists, s. Bericht). Chris hat NICHT "Linienspiel"
      // beauftragt (das war eine Erfindung einer frueheren Planungsrunde, s. Bericht) —
      // TEAMGEIST wird ERSATZLOS gestrichen, nicht durch einen neuen Sub-Skill ersetzt.
      // TEAMGEIST bleibt unangetastet in qualitaet()/offensterMitspieler und in
      // hockeyPassQualBonus (Chemie als attraktives Anspielziel) — nur aus DIESEM
      // Skill-Term verschwindet es.
      //
      // Koeffizient 0,0022->0,0050 (Richtung des Auftrags, NEU GEFITTET nicht blind
      // uebernommen, s. Bericht Abschnitt "steil/koeff"): mit dem TEAMGEIST-Term weg
      // MUSS der verbleibende schussSkillFuer-Koeffizient staerker wirken, sonst schrumpft
      // der gesamte Skill-Term auf weniger als die Haelfte seiner alten Groesse und die
      // Kurve wird insgesamt flacher, nicht praeziser.
      //
      // skillMittel ist GEMESSEN (scripts/miss-hockey-skillmittel.mjs 24 0.0050), NICHT
      // gesetzt: mit Schussversuchen gewichteter Mittelwert von schussSkillFuer ueber den
      // echten Kader (57,79) mal 0,0050 = 0,2889. Herleitung/Rohzahlen im Bericht.
      //
      // steil=20 ist GEFITTET, nicht die geschaetzte Mitte 18-22 blind uebernommen:
      // durchprobiert 14/18/20/22/24 (korrektur=0, Vorlauf-Fit) gegen
      // scripts/miss-hockey-archetypen.mjs (Sniper-Terzil-Spreizung SCHUSS_NAH/FERN) und
      // scripts/miss-hockey-korridor.mjs (Torzahl-/Fangquote-Drift). Die Terzil-Trennung
      // wird in diesem Fenster mit steigendem steil eher staerker (24 trennt SCHUSS_FERN
      // sogar noch schaerfer als 20), aber die Messreihe bei n=32 ist deutlich verrauscht
      // (SCHUSS_NAH-rho sprang nicht monoton: 0,358/0,515/0,480/0,697/0,564 fuer
      // 14/18/20/22/24) — kein klares Optimum, nur ein Trend. 20 gewaehlt als solider
      // Punkt innerhalb der urspruenglichen Schaetzung, der nach dem korrektur-Fit (s.
      // unten) den Torkorridor OHNE jede HK_TOR_SKALA/HK_TW_*-Nachziehung haelt (s.
      // Bericht) — ein hoeherer Wert (22/24) waere ebenfalls vertretbar und eine
      // legitime Option fuer eine kuenftige, straffere Runde.
      //
      // korrektur je Tier ZULETZT gefittet, NACHDEM skillMittel/steil standen (Fehler vom
      // 26.08. laut Motorkommentar bei steilerMake: zweimal fitten, wenn die Reihenfolge
      // nicht stimmt) — Zielwerte aus echten NHL-Torwahrscheinlichkeiten nach Distanz
      // (docs/design/hockey-torwart-puck-tore-recherche-fable.md, Abschnitt 8.4: ~19-21%
      // Torraum-Rand, ~14-16% Slot, ~7-10% hoher Slot/Bullykreis, ~3,5-5% Point/blaue
      // Linie), logit(Soll)-logit(Ist) wie bei Basketballs MAKE_KORREKTUR (scripts/
      // miss-hockey-tier-quote.mjs). DREI statt Basketballs zwei Durchgaenge noetig (die
      // Korrektur selbst verschiebt wieder leicht die getroffene Quote je Tier) — alle drei
      // Rohzahlen im Bericht. `dunk` bleibt die unsicherste Stufe (nur ~2 % aller
      // Schussversuche, 30-90 Beobachtungen je Lauf, entsprechend verrauscht).
      //
      // base/geoBonus/radien UNVERAENDERT von Basketball uebernommen — dieser Auftrag
      // fittet ausdruecklich nur skillTerme/skillMittel/steil/korrektur (s. Opus-
      // Konsultation Punkt 4), nicht die geometrische Bonus-Tabelle. radien hier NUR
      // Dokumentation (muss mit HK_RADIUS_ABSTAUBER/SLOT/HOCHSLOT/MAX weiter unten
      // uebereinstimmen, die die eigentliche Stufen-Zuordnung in
      // klassifiziereWurfdistanz() treffen) — HK_RADIUS_* selbst sind hier wegen TDZ noch
      // nicht deklariert (sie stehen erst nach der Live-Motor-Sektion), deshalb Literale.
      kurve:{
        base:-0.02,
        geoBonus:{dunk:0.70, nah:0.20, mit:0.09, fern:0.075},
        radien:{dunk:58, nah:140, mit:215, fern:330}, // = HK_RADIUS_ABSTAUBER/SLOT/HOCHSLOT/MAX
        skillMittel:0.2889,   // GEMESSEN (24 Spiele, miss-hockey-skillmittel.mjs)
        steil:20,             // GEFITTET (16/18/20/22/24 durchgemessen, s. Bericht)
        korrektur:{dunk:-1.351, nah:0.353, mit:-1.057, fern:-1.879}, // GEMESSEN, s. Bericht
        skillTerme:[{feld:"SCHUSS_TIER",koeff:0.0050}]
      }
    }
    // TENNIS AUSGEZOGEN, CHASSIS-WECHSEL AUF DIE BUeHNE (03.09., Recherche
    // docs/design/tennis-fechten-rollout-plan.md). Der Eintrag steht jetzt in
    // BUEHNE_ART.tennis, Rezept 1:1 uebernommen. WICHTIG, wie die Recherche (E.1)
    // ausdruecklich warnt: die MOTOREN-Registrierung unten laeuft ARENA_ART -> BAHN_ART
    // -> BUEHNE_ART -> FELDSPIEL_ART, in dieser Reihenfolge, spaetere Schleifen
    // ueberschreiben fruehere. Ein "tennis" in BEIDEN Tabellen haette hier weiter
    // gewonnen — der alte Eintrag MUSSTE raus, nicht nur der neue rein.
  };
  let feldspielDisc="basketball";
  const FB=()=>FELDSPIEL_ART[feldspielDisc]||FELDSPIEL_ART.basketball;
  // LIVE-KENNUNG. Eine Disziplin faehrt genau dann den Live-Motor, wenn sie einen
  // `live`-Block in FELDSPIEL_ART hat — nicht mehr, weil ihr Name "basketball" ist.
  // `LIVE()` liefert den Block der GERADE laufenden Disziplin, `liveVon(id)` den einer
  // beliebigen (die Sonde und die Motoren-Registry brauchen das, bevor feldspielDisc
  // gesetzt ist). Beide geben null zurueck, wenn die Disziplin vorab rechnet.
  const LIVE=()=>FB().live||null;
  const liveVon=(id)=>(FELDSPIEL_ART[id]&&FELDSPIEL_ART[id].live)||null;
  // Gesamte Spielzeit einer Live-Disziplin: Perioden mal Periodendauer. Bewusst KEINE
  // zweite, unabhaengig gepflegte Zahl (genau daran ist die Viertel-Umstellung schon
  // einmal gescheitert, s. SPIELDAUER_BASKETBALL-Kommentar unten).
  const spieldauerVon=(id)=>{const L=liveVon(id); return L?L.perioden*L.periodenDauer:null;};
  const istFeldspiel=(d)=>!!FELDSPIEL_ART[d];
  // ===== SPIELZEIT-REGEL (30.11., docs/design/lange-disziplinen-kuerzen-30-11.md) =====
  // Chris 30.11.: „Ein Match dauert 3-5 Minuten, Ziel etwa 4 ... Mach mal 4 statt 6 Minuten, sonst sind die Viertel im Basketball auch
  // super lang und man spult doch vor.“ Vier Disziplinen waren zu lang (Hockey 484 s, Basketball 358 s, Gewichtheben 442 s bei k=6,
  // Spurt-Hatz 804 s). Gekuerzt wird der INHALT, nie ueber einen schnelleren Abspielfaktor (ZEIT_DEHNUNG bleibt je Disziplin wie sie ist):
  //   hockey       Drittel zu `hockeyDauer` Sim-s (drei Drittel bleiben): 40 statt 80 (01.12., docs/design/hockey-kuerzer-01-12.md, k=6 245 s). Allein
  //                gekuerzt fiel rho je Spiel auf 0,715 (Verlaesslichkeit 0,73 statt 0,86); das Paket `hk` hebt die Validitaet, nur im Feldspiel der
  //                Regel "rollen" (Torwart-alt, Rollen-alt und der Shootout spielen unveraendert, auch mit 80-s-Dritteln):
  //                  schaerfe/mitte/unten/oben/nur  ZWEIKAMPF-SCHAERFE: ABSCHLUSS, SCHUSS_FERN, TEAMGEIST, ABWEHR, AUFBAU und (seit 05.12.) TECHNIK
  //                                werden um 55 mal 2,5 gespreizt, Grenzen 1..115; Zweikampf, Passweg und Abschluss entscheiden sich im kurzen Spiel
  //                                deutlicher nach dem Abstand der Teilwerte (Matrix unveraendert). Nicht geschaerft: LAUFTEMPO/AUSDAUER (Figurentempo,
  //                                Puste) und ZWEITCHANCE/SCHUSS_NAH/PARADE -- alle Teilwerte geschaerft trieb health/awareness auf Pp 71 (gemessen).
  //                  rezept        (05.12.) drei Zeilen der geschaerften Teilwerte anders gemischt, nur innerhalb der Hockey-Matrix: AUFBAU (weniger
  //                                spirit/speed, dazu awareness/dexterity/determination), SCHUSS_FERN (speed -> awareness/dexterity), ABSCHLUSS (ein
  //                                Teil spirit -> dexterity). Die Schaerfe hob speed und spirit ueber die Matrix, dexterity/determination/will lagen bei 0.
  //                  wert          Spielerwert: Tore 1/4 und xG 3/4 (wie im Shootout), erwartete Vorlagen x1,5, Schussvolumen 0,2 statt 0,3.
  //                  twEig         (05.12.) STETIGE TORWART-BASIS: B + s x (Eignung - ref) je Feldspielerzahl, die Gerade Feldspieler-Wert gegen
  //                                Eignung (s = Feldspieler-Steigung minus der Steigung, die der Torwart ueber seine Paraden schon hat). Vorher eine
  //                                Konstante je Feldgroesse (twBasisJe): wer ins Tor rueckte (Rundlauf: bester PARADE-Wert), sprang auf diesen festen
  //                                Wert -- ein Schwellensprung, der health/awareness ueber die Matrix zog (PARADE-Gewinn 0,9 statt 0,15).
  //                                `twGueteEig`: der Eignungs-Nebenweg der Torwart-Guete liest dieselbe gespielte Eignung.
  //                                `twWahlGuete`: ohne gesetzten Torwart-Slot waehlt der Rundlauf nach der Torwart-Guete (PARADE und Eignung, die Groesse,
  //                                mit der er haelt) statt nach dem rohen PARADE-Teilwert -- sonst rueckte ein Spieler mit hohem PARADE und niedriger
  //                                Eignung ins Tor und sprang dort ueber seinen Feldwert (gemessen: health +7, awareness +5,5 ueber der Matrix).
  //   basketball   Viertel zu `basketballDauer` Sim-s statt 90 (vier Viertel bleiben).
  //   gewichtheben `hebenVersuche` Versuche je Uebung und Heber statt 3 (Hantel-Duell; die Schicht bleibt unberuehrt). Bei zwei Versuchen
  //                sind es Eroeffnung und Entscheidungsversuch: derselbe Gewichtsweg in EINEM Sprung; der Entscheidungsversuch hat den
  //                Gewichtsweg des alten dritten Versuchs und dessen Duellreaktion, aber die Erfolgsquote des alten zweiten (`hebenFinalStufe` 1;
  //                mit Stufe 2 fiel rho je Spiel auf 0,775, mit Stufe 1 bleibt es bei 0,887).
  //   hatz         `hatzZwischenwellen` Zwischenwellen: die erste scheidet alle bis auf vier aus (statt je zwei), danach die Finalwelle
  //                `hatzW.endtempo` (06.12., docs/design/spurt-mischung-pp-06-12.md): Hauptwert der Zwischenwelle zu 55 % Endtempo statt reinem Antritt (Pp Hatz 25,6 -> 7,9).
  //                der Vier; Wellendauer und Neuordnung kuerzer.
  //   alt          wie bis zum 30.11. (bit-gleich, Fingerabdruck `SPIELZEIT-ALT`).
  // GEZEIGT = GEBUCHT: die Regel steht je Saison im Spielstand (`seasonState.spielzeitRegel`, lib/resolve/spielzeit-regel.ts) und reist im
  // Kader-Umschlag als `formatByDisciplineId.spielzeit` ("alt" | "kurz") zu Host, Chromium-Runner und Node-Motor. Ohne Umschlag "kurz".
  // Messhebel `window.__arena.spielzeit("alt"|"kurz"|{...}|null)`.
  const SPIELZEIT_KONSTANTE=Object.freeze({
    alt:Object.freeze({regel:"alt", hockeySchussuhr:8, hebenFinalStufe:2, hockeyDauer:80, basketballDauer:90, hebenVersuche:3, hatzZwischenwellen:0, hatzWellenDauer:12, hatzNeuordnung:3}),
    kurz:Object.freeze({regel:"kurz", hatzW:Object.freeze({haupt:0.42, technik:0.12, wendig:0.04, wucht:0.08, robust:0.02, stehen:0.24, endtempo:0.55}), hockeySchussuhr:8, hebenFinalStufe:1, hockeyDauer:40, basketballDauer:60, hebenVersuche:2, hatzZwischenwellen:1, hatzWellenDauer:11, hatzNeuordnung:2.5,
      hk:Object.freeze({schaerfe:2.5, mitte:55, knie:0, unten:1, oben:115, ohne:Object.freeze(["LAUFTEMPO","AUSDAUER"]),
        nur:Object.freeze(["ABSCHLUSS","SCHUSS_FERN","TEAMGEIST","ABWEHR","AUFBAU","TECHNIK"]),
        rezept:Object.freeze({
          AUFBAU:Object.freeze({spirit:15, stamina:24, speed:10, health:12, awareness:15, dexterity:14, determination:10}),
          SCHUSS_FERN:Object.freeze({power:52, speed:10, awareness:28, dexterity:10}),
          ABSCHLUSS:Object.freeze({power:74, spirit:16, dexterity:10})}),
        wert:Object.freeze({punkte:0.75, xg:2.25, xa:1.5, fw:0.2, reb:0.2}), twBasisJe:Object.freeze({2:18, 3:14, 5:7.5}),
        twEig:Object.freeze({ref:64, je:Object.freeze({2:Object.freeze([16.39,0.280]), 3:Object.freeze([11.70,0.232]), 4:Object.freeze([9.71,0.161]), 5:Object.freeze([8.79,0.101])})}),
        twGueteEig:true, twWahlGuete:true})})
  });
  let SPIELZEIT_EXPLIZIT=null;
  function spielzeitRegel(){
    if(SPIELZEIT_EXPLIZIT)return SPIELZEIT_EXPLIZIT;
    const f=echterKader&&echterKader.formatByDisciplineId&&echterKader.formatByDisciplineId.spielzeit;
    return f==="alt"?SPIELZEIT_KONSTANTE.alt:SPIELZEIT_KONSTANTE.kurz;
  }
  const hebenVersucheAnzahl=()=>spielzeitRegel().hebenVersuche;
  // Setzt die Periodendauer der beiden Feldspiele auf die Regel dieses Spiels (einmal je bauFeldspiel()).
  function spielzeitFeldAnwenden(){
    const R=spielzeitRegel();
    if(FELDSPIEL_ART.hockey&&FELDSPIEL_ART.hockey.live){ FELDSPIEL_ART.hockey.live.periodenDauer=R.hockeyDauer; FELDSPIEL_ART.hockey.live.schussuhr=R.hockeySchussuhr; }
    if(FELDSPIEL_ART.basketball&&FELDSPIEL_ART.basketball.live)FELDSPIEL_ART.basketball.live.periodenDauer=R.basketballDauer;
  }

  let FSTEAM=[[],[]], fsZuege=[], fsZeiger=0, fsAkt=0, fsAktMax=1, fsT=0, fsPunkte=[0,0];
  // LINESCORE (Broadcast-Paket A, Punkt 4, 06.10.): reiner Anzeige-Merker, EIN Eintrag je
  // Periode/Drittel -- {periode, a, b}, a/b = die PUNKTE DIESER EINEN PERIODE je Seite
  // (DELTA gegen den vorigen Eintrag, nicht der kumulierte Spielstand) -- nur so ergibt die
  // Summe der Spalten am Ende den Endstand, genau wie bei jeder echten Linescore (NBA/NHL/
  // NFL zeigen auch Periodenpunkte, keine laufende Summe je Spalte). Gefuellt aus zwei
  // Stellen: starteViertelpause() (s. dort) fuer jede VOR dem Spielende abgeschlossene
  // Periode -- dieselbe Funktion fuer alle drei Feldspiel-Chassis (Football/Hockey/
  // Basketball), EIN Fuellpfad fuer alle drei -- und stepFeldspielLive()s Schlusssirenen-
  // Zweig fuer die LETZTE Periode (die nie durch starteViertelpause() laeuft, weil
  // naechsterAngriff()s Viertelgrenzen-Pruefung ausdruecklich NUR vor der letzten Periode
  // greift, s. dortiger Kommentar). `fsPeriodenVorPunkte` haelt den fsPunkte-Stand beim
  // vorigen Eintrag fest, damit jeder neue Eintrag nur das Delta seit dort traegt. Nur
  // Anzeige: `renderLinescore()` liest `fsPeriodenStand` fuer die "Q1 | Q2 | ... |
  // Gesamt"-Zeile, sonst niemand -- kein Einfluss auf fsPunkte/fsZuege/die Wertung. Im
  // stillen Messmodus (`stumm`, s. dort) bleiben beide ungefuellt, exakt wie HIGHLIGHTS/die
  // anderen reinen Broadcast-Merker -- die Abnahme-Sonden lesen sie nie.
  let fsPeriodenStand=[], fsPeriodenVorPunkte=[0,0];
  // ENDSTAND-OVERLAY-WAECHTER FUERS FELDSPIEL (Broadcast-Audit Runde 2, Punkt 4, 30.09.):
  // dasselbe Einmal-Melden-Muster wie `buehneEndeGemeldet`/`bahnEndeGemeldet` weiter unten
  // in dieser Datei -- s. Kommentar bei deren Reset in bauFeldspiel()/updateHudFeldspiel().
  let fsEndeGemeldet=false;
  // NUR FOOTBALL — SPIEL-WEITER KORRIDOR-MITSCHNITT (Rezept-Feinkalibrierung, s.
  // docs/design/football-rezept-kalibrierung.md und scripts/miss-football-korridor.mjs).
  // Weder Yards/Completions/Sacks NOCH Field-Goals lassen sich vollstaendig aus den
  // ohnehin generischen Feldspieler-Zaehlern (passYards/verluste/bloecke/steals/rebounds)
  // zurueckrechnen — "Passversuch" existiert als Ereignis gar nicht (ein "incomplete"
  // erhoeht heute KEINEN Zaehler), und ein Field Goal hat keinen echten Spieler, der es
  // tragen koennte (Football-Plan D: kein Kicker-Slot). Ein zweites, rein additives
  // Mitschnitt-Objekt statt neuer Spieler-Felder fuer Werte ohne Spielerbezug — bei jedem
  // bauFeldspiel() zurueckgesetzt, ausserhalb von Football nie gelesen.
  let fsFbLog=null;
  let fsAktuell=null, fsBall={sichtbar:false,x:0,y:0};
  // Nur waehrend eines Basketball-Spiels gesetzt (initBasketballLive) — Ballzustand und
  // Team-Timer der Live-Engine, gebuendelt statt einzelner Globals, damit sichern()/
  // zurueck() (MOTOREN.basketball) sie mit einer Zeile mitnehmen koennen.
  let fsLive=null;
  // Wandzeit-Zeitstempel (performance.now()), bis wann das Viertelpause-Overlay sichtbar
  // bleibt — s. starteViertelpause()/updateHudFeldspiel() fuer die Herleitung: bewusst
  // ENTKOPPELT von fsLive.viertelpause.dauer (der Rangtreue-kritischen Simulationspause),
  // sonst wuerde ein laenger sichtbares Overlay dieselbe Zufallskette verschieben.
  let vpSichtbarBis=0;
  // PAUSE-FIX (30.11.): Anzeige-Timer, die in Wandzeit ablaufen (Callout-Banner, HUD-Einblender), halten mit dem Spiel an --
  // sonst verschwand ein Banner waehrend der Leertasten-Pause von selbst. ptSet/ptClear ersetzen setTimeout/clearTimeout fuer genau diese
  // Timer; loop() ruft ptPause(true/false) beim Wechsel von running. Reine Anzeige, ohne rr() und ohne Wertung.
  const ptListe=new Set();
  const ptJetzt=()=>(typeof performance!=="undefined"?performance.now():Date.now());
  function ptScharf(rec){ rec.start=ptJetzt(); rec.id=setTimeout(()=>{ ptListe.delete(rec); rec.id=0; rec.fn(); },rec.rest); }
  function ptSet(fn,ms){ const rec={fn,rest:ms,start:0,id:0}; ptListe.add(rec); ptScharf(rec); return rec; }
  function ptClear(rec){ if(!rec)return; clearTimeout(rec.id); ptListe.delete(rec); }
  function ptPause(an){
    const jetzt=ptJetzt();
    for(const rec of ptListe){
      if(an&&rec.id){ clearTimeout(rec.id); rec.id=0; rec.rest=Math.max(0,rec.rest-(jetzt-rec.start)); }
      else if(!an&&!rec.id)ptScharf(rec);
    }
    for(const id of ["hudEinblender","bbugcallout"]){ const e=document.getElementById(id); if(e&&e.style)e.style.animationPlayState=an?"paused":""; }
  }
  let anzeigeLief=false;
  // PAUSE-FIX (30.11.): steht die Spielpausen-Tafel (Viertel/Drittel/Halbzeit) noch auf dem Schirm, haelt loop() die Anzeige-Zeit an.
  function spielpauseHaelt(){
    if(sondenAktiv||done||vpSichtbarBis<=jetztMs())return false;
    const vp=document.getElementById("viertelpause");
    return !!(vp&&!vp.hidden);
  }
  // SCHIEDSRICHTER (Chris' Auftrag, 29.08.: "wir brauchen einen schiedsrichter der fouls
  // pfeifen kann"). Bewusst NICHT in FSTEAM: er ist kein Spieler, hat keine Sub-Skills,
  // keinen Slot, keine Deckung und darf in keiner der Spieler-Schleifen (zuordneDeckung,
  // bewegeSpielerLive, Rebound-Kandidaten, Separation) auftauchen — ein eigenes, kleines
  // Objekt mit x/y/Ziel und einem eigenen Pfiff-Timer ist deshalb billiger und sicherer
  // als ein 13. Eintrag in einem der beiden Teams.
  //
  // ZEITBASIS BEWUSST dt STATT fsT: die Standphase haelt die Spieluhr an (s.
  // stepBasketballLive), fsT steht waehrend des Pfiffs also still — ein `pfiffBis`-
  // Zeitstempel gegen fsT waere genau dann eingefroren, wenn die Geste laufen soll.
  let fsSchiri=null;
  // Debug-Anzeige der rollenbasierten Ziel-Position VOR der Separation (s.
  // bewegeSpielerLive), nur ueber window.__arena.debugZiele(true) einschaltbar — im
  // normalen Spiel unsichtbar, dient nur der Spacing-Abnahme/Feinjustage.
  let FS_DEBUG_ZIELE=false;

  // GEWICHTETE ZUFALLSAUSWAHL STATT "IMMER DER BESTE". Frueher waehlte die Simulation
  // fuer Verteidigung/Rebound reduce()-artig IMMER den staerksten Spieler des Teams —
  // damit haengte sich der ganze gegnerische Erfolg an eine einzige Person. Jetzt ist
  // die Chance proportional zum eigenen Wert. Modulweit statt lokal in bauFeldspiel,
  // damit die Live-Basketball-Engine (stepBasketballLive) dieselbe Funktion nutzt statt
  // eine zweite Kopie zu pflegen.
  const gewichtetesLos=(spieler,rolle)=>{
    const summe=spieler.reduce((s,x)=>s+Math.max(1,x[rolle]),0);
    let r=rr()*summe;
    for(const x of spieler){ r-=Math.max(1,x[rolle]); if(r<=0)return x; }
    return spieler[spieler.length-1];
  };

  // ===================================================================================
  // EINGRIFF (a) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3a).
  //
  // Im Basketball-Live-Pfad standen bis hierher DREI verschiedene Lotterie-Formen
  // nebeneinander: quadratisch mit Nullpunkt 20 (spielmacherLos, Rebound-Zweikampf),
  // linear ohne Nullpunkt (Spielzug-Kandidat, Screener) und die rollenbasierte
  // gewichtetesLos() oben. Die lineare Form ist der Kern von Chris' Beschwerde: bei
  // ABSCHLUSS 70 gegen 36 sind das 66:34 Ereignisanteil — praktisch ein Muenzwurf
  // zwischen einem klaren Star und einem Mitlaeufer.
  //
  // EINE Form, EINE Steilheits-Konstante. Nullpunkt 20 ist NICHT neu, sondern der bereits
  // in spielmacherLos/Rebound eingefuehrte und dort begruendete Wert ("bei realistischen
  // Werten 83 gegen 54 sind das 26 % gegen 17 %, also fast Reihum") — er wird hier nur
  // von zwei Aufrufstellen auf alle vier gezogen.
  //
  // WIRKUNG an echten Werten dieses Kaders (ABSCHLUSS King Arlen 70, Gram 36):
  //   linear    70 : 36                   = 66 : 34
  //   kappa 2   50^2 : 16^2               = 91 :  9
  //   kappa 3   50^3 : 16^3               = 97 :  3
  //
  // gewichtetesLos() SELBST bleibt bewusst unangetastet: seine Aufrufstellen (Zeilen im
  // Vorab-Durchlauf von bauFeldspiel) laufen fuer Basketball nie (die Funktion springt
  // vorher in initBasketballLive). Zum Zeitpunkt dieses Eingriffs (25.08.) haette eine
  // Aenderung ausschliesslich Football/Hockey/Tennis verschoben — das gilt nicht mehr:
  // Hockey ist am 02.09. auf die eigene Live-Engine umgezogen, Football am 03.09.,
  // Tennis auf die Buehne (s. :4750). Der Vorab-Durchlauf faehrt seitdem fuer KEINE
  // Disziplin mehr (Fable-Befund E2, s. Kommentar bei der Vorab-Schleife weiter unten) —
  // eine Aenderung an gewichtetesLos() selbst bewegt heute nichts in Produktion.
  const LOS_NULLPUNKT=20;
  const LOS_KAPPA=3;   // GESETZT, gegen kappa 2 durchgemessen (s. Bericht/PR-Tabelle)
  const losGewicht=(wert,kappa)=>Math.pow(Math.max(1,wert-LOS_NULLPUNKT),
    kappa===undefined?LOS_KAPPA:kappa);
  // EINGRIFF (c), s. offensterMitspieler. Getrennte Konstanten, weil die Pass-Lotterie
  // eine Auswahl-KASKADE ist und nicht ein einzelnes Ereignis vergibt (Begruendung dort).
  const USAGE_KAPPA=2;        // GESETZT
  const USAGE_ABWEHR_K=0.010; // GESETZT
  const ABWEHR_MITTEL=41.7;   // GEMESSEN (40 Spiele, mittlere ABWEHR aller Spieler)
  const USAGE_TEILER_MIN=0.6, USAGE_TEILER_MAX=1.6;
  // EINGRIFF (e), s. Rebound-Zweikampf in stepBasketballLive. KALIBRIERT, nicht gesetzt:
  // der Startwert 2,85 (= 74/26) wurde gegen den gemessenen Offensiv-Rebound-Anteil
  // eingestellt, Zielkorridor 24-28 % (NBA-Ligamittel ~26 %). Durchgemessen, 6v6:
  //   2,85 -> 31,7 %   4,5 -> 23,8 %   6,0 -> 20,4 %   4,0 -> 25,2 %  (gewaehlt)
  // Der Startwert reichte nicht, weil die Zahl der Kandidaten je Seite schwankt — ein
  // reines Gewichtsverhaeltnis 74:26 uebersetzt sich nicht eins zu eins in die Quote.
  const REB_BOXOUT=4.0;

  // BASKETBALL-LIVE-ENGINE — Konstanten. Alle PLATZHALTER, wie ueberall in diesem
  // Entwurf; nachzuziehen, sobald das Spielgefuehl gegengemessen ist (docs/
  // ARENA_INTERAKTION_KONZEPT.md).
  // STANDPHASE FREIWURF — alle vier PLATZHALTER, in SPIELZEIT-Sekunden (die Uhr steht
  // waehrend der Phase still, s. stepBasketballLive; ZEIT_DEHNUNG.basketball streckt sie
  // fuer den Zuschauer wie jede andere Sekunde auch, aktuell Faktor 1, s. die
  // ZEIT_DEHNUNG-Tabelle weiter unten). Summe fuer zwei Freiwuerfe: 1,6 +
  // 2x(0,9+0,5+0,7) = 5,8s Simulationszeit.
  const FW_FORMATION=1.6;           // Aufstellen an der Linie/an der Zone, bevor der erste Ball fliegt
  const FW_ANLAUF=0.9;              // Ritual am Ball, bevor der Schuetze abdrueckt
  const FW_FLUG=0.5;                // Ballflug zum Ring (Muster wie flug.dauer bei einem Feldwurf)
  const FW_NACH=0.7;                // Nachklang, bevor der naechste Freiwurf beginnt bzw. die Phase endet
  // Opus-Review-Fund (30.08.): NICHT "echte Sekunden" — bewegeSchiri()/pfiffT zaehlen in
  // `dt`, und `dt` kommt im interaktiven Spiel bereits durch zeitFaktor() geteilt (Faktor 2
  // fuer Basketball, s. ZEIT_DEHNUNG) beim Aufrufer an. Die Geste haelt also 1,8 Simulations-
  // sekunden, was bei laufendem Spiel ~3,6 echten Sekunden entspricht.
  const PFIFF_DAUER=1.8;            // Simulationssekunden, s. Kommentar oben
  const SCHIRI_TEMPO=300;           // px/s, mit denen der Schiedsrichter laeuft

  // ===================================================================================
  // HOCKEY — SCHUSSABLAUF (Daten fuer einen Bewegungsablauf, keine Entscheidungslogik).
  // Hockey hat seit dem 02.09. eine eigene Live-Engine (stepFeldspielLive, mit
  // hockey-eigenen Verzweigungen ueber istHockey(), s. dort) — das hier bleibt trotzdem
  // reine Vorarbeit fuer den Zeichenagent: WANN welche Haltung gilt, nicht WIE sie
  // gezeichnet wird (das macht der Schlaeger-Zeichenagent) oder WER wann schiesst (das
  // entscheidet der Live-Motor selbst, per Zweikampf-Los, nicht dieser Ablauf). Nach
  // demselben Muster wie die Freiwurf-Sequenz oben (FW_*, freiwurfGeo/-Aufstellung,
  // stepFreiwurfPhase): eine Zeitvariable je Phase, keine Bildnummern-Tabelle.
  //
  // ZWEI SCHUSSARTEN, nicht eine — begruendet aus demselben Rezept, das Hockey im Plan
  // schon hat (docs/design/hockey-rollout-plan.md, Abschnitt B.2/B.3): SCHUSS_NAH
  // (dexterity-gefuehrt, Ablenker/Nachschuss aus dem Slot) und SCHUSS_FERN (power-
  // gefuehrt, Schusshaerte von der blauen Linie) sind dort bereits als zwei verschiedene
  // Schuetzentypen angelegt. Ein einzelner Ablauf fuer beide waere fuer den einen zu lang
  // und fuer den anderen zu kurz — Handgelenk- und Schlagschuss unterscheiden sich in der
  // Technik, nicht nur in der Staerke. "handgelenk" bedient das SCHUSS_NAH-Profil, "schlag"
  // das SCHUSS_FERN-Profil.
  //
  // ZEITEN, NICHT GERATEN:
  //  - Schlagschuss ("schlag"): das lange Ausholen ist die Pointe der Bewegung UND ihr
  //    bekannter Nachteil im echten Spiel. Wikipedia ("Slapshot"): "a player usually
  //    cannot take a slapshot while under any significant pressure ... because they could
  //    easily interfere during the windup". Ein NHL-Analytics-Zitat bei Yahoo Sports
  //    ("The slap shot is dying", 2024) beziffert die Groessenordnung konkret: "A 90 MPH
  //    shot from the point takes nearly half a second to get on net" — schon der Flug
  //    allein liegt bei ~0,5s, das Ausholen davor kommt zeitlich VOR diesem Wert obendrauf.
  //    Gesamtdauer hier: 0,82s (0,42 Ausholen + 0,14 Schuss + 0,26 Halten) — innerhalb der
  //    von Chris vorgegebenen Groessenordnung "eine halbe bis eine Sekunde vom Ausholen
  //    bis zum Treffen".
  //  - Handgelenkschuss ("handgelenk"): keine harte Sekundenzahl in den erreichbaren
  //    Quellen (Exploratorium "Science of Hockey: Wrist Shots & Contact Time"; die Wrist-
  //    vs-Slap-Vergleichsstudien auf ResearchGate blieben hinter einer Bezahlschranke),
  //    aber uebereinstimmend qualitativ: "minimal amount of setup", "much quicker release
  //    than a slap shot" (Tim Turk Hockey; Cross Ice Hockey, "Slapshots vs. Wrist Shots").
  //    Gesamtdauer hier: 0,42s, knapp halb so lang wie der Schlagschuss — Richtung UND
  //    Verhaeltnis stuetzen sich auf diese Quellen, die exakte Sekundenzahl ist eine
  //    kalibrierte Annahme (wie die PLATZHALTER bei FW_* oben: nachmessbar, sobald ein
  //    Hockey-Live-Motor existiert, hier bewusst nicht vorgetaeuscht als Messwert).
  //  - Die Drei-Phasen-Einteilung folgt der Fachliteratur, nur verdichtet: thesportjournal.
  //    org ("Biomechanics of Ice Hockey Slap Shots") nennt "backswing, downswing, pre-
  //    loading, loading, release, and follow through" — hier auf die drei fuers Spiel
  //    sichtbaren/zeichenbaren Abschnitte zusammengefasst (ausholen=backswing, schuss=
  //    downswing+release, halten=follow-through).
  //
  // WARUM SMOOTHSTEP STATT LINEARER INTERPOLATION JE PHASE: linear wechselt an jeder
  // Phasengrenze schlagartig die Geschwindigkeit (bei "schlag" z.B. von "92 Grad in 0,42s
  // rueckwaerts" auf "120 Grad in 0,14s vorwaerts", ohne Uebergang) — genau der Sprung/
  // Knick, vor dem der Auftrag warnt. smoothstep(u)=u²(3-2u) hat an BEIDEN Enden jeder
  // Phase Geschwindigkeit 0: die Kurve kommt an jeder Grenze zur Ruhe und beschleunigt neu
  // — dieselbe kurze Pause, die ein echter Schlagschuss am Scheitelpunkt des Rueckschwungs
  // ohnehin macht (Coaching-Fachbegriff: "pause at the top"). Sichtbar geprueft im
  // Kurvenbild, s. scripts/hockey-schussablauf-kurve.py.
  const HOCKEY_SCHUSS={
    // Winkelangaben in Grad. schlaegerWinkel: 0 = Ruhehaltung (Schlaegerblatt unten vor
    // dem Spieler, an der Kelle). Negativ = nach hinten/oben ausgeholt (Rueckschwung).
    // Positiv = durchgezogen/ausgeschwungen, durch den Treffpunkt hindurch Richtung Ziel.
    // koerperDrehung: 0 = Schulterachse zum Ziel. Negativ = weggedreht, Gewicht auf dem
    // hinteren Bein (Ladephase). Positiv = durchgedreht, Gewichtsverlagerung im Durchzug.
    handgelenk:{
      ausholen:{dauer:0.12, schlaegerVon:-8,   schlaegerBis:-55,  koerperVon:0,   koerperBis:-12},
      schuss:  {dauer:0.10, schlaegerVon:-55,  schlaegerBis:15,   koerperVon:-12, koerperBis:8},
      halten:  {dauer:0.20, schlaegerVon:15,   schlaegerBis:40,   koerperVon:8,   koerperBis:18}
    },
    schlag:{
      ausholen:{dauer:0.42, schlaegerVon:-8,   schlaegerBis:-100, koerperVon:0,   koerperBis:-25},
      schuss:  {dauer:0.14, schlaegerVon:-100, schlaegerBis:20,   koerperVon:-25, koerperBis:15},
      halten:  {dauer:0.26, schlaegerVon:20,   schlaegerBis:55,   koerperVon:15,  koerperBis:30}
    }
  };
  // Ease-in-out ohne Bibliothek, s. Begruendung oben. Geklemmt auf [0,1], damit ein
  // Aufrufer, der lokal leicht ausserhalb [0,1] uebergibt (Rundungsfehler), keinen Sprung
  // ins Negative/Ueber-1 bekommt statt nur eines flachen Endstuecks.
  function hockeySchussSmooth(u){ u=u<0?0:(u>1?1:u); return u*u*(3-2*u); }
  // Reiner Zustandsrechner, s. Auftrag: t=Sekunden seit Schussbeginn, art="handgelenk"
  // oder "schlag" (Default "schlag" — die von Chris vorgegebene Groessenordnung bezog
  // sich konkret auf den Schlagschuss). Keine Seiteneffekte, kein Zugriff auf fsLive/
  // u.lunge — der Aufrufer (spaeter der Hockey-Live-Motor) entscheidet, WANN ein Schuss
  // beginnt und was mit den Werten passiert. Nach Ende von "halten" bleibt der Rueckgabe-
  // wert eingefroren (fortschritt saettigt bei 1, abgeschlossen wird true) statt mit
  // weiterlaufendem t unbegrenzt weiterzuschwingen — dieselbe Idee wie das gehaltene
  // "nach"-Bild am Ende der Freiwurf-Sequenz (s. stepFreiwurfPhase oben).
  function hockeySchussPhase(t, art){
    const gewaehlteArt=HOCKEY_SCHUSS[art]?art:"schlag";
    const def=HOCKEY_SCHUSS[gewaehlteArt];
    const tt=Math.max(0, t||0);
    const t1=def.ausholen.dauer, t2=t1+def.schuss.dauer;
    const werte=(seg,lokal)=>{
      const u=hockeySchussSmooth(lokal);
      return {schlaegerWinkel:seg.schlaegerVon+(seg.schlaegerBis-seg.schlaegerVon)*u,
        koerperDrehung:seg.koerperVon+(seg.koerperBis-seg.koerperVon)*u};
    };
    if(tt<t1){
      const lokal=tt/t1;
      return {phase:"ausholen", fortschritt:lokal, ...werte(def.ausholen,lokal), art:gewaehlteArt, abgeschlossen:false};
    }
    if(tt<t2){
      const lokal=(tt-t1)/def.schuss.dauer;
      return {phase:"schuss", fortschritt:lokal, ...werte(def.schuss,lokal), art:gewaehlteArt, abgeschlossen:false};
    }
    const lokal=Math.min(1,(tt-t2)/def.halten.dauer);
    return {phase:"halten", fortschritt:lokal, ...werte(def.halten,lokal), art:gewaehlteArt, abgeschlossen:lokal>=1};
  }
  // ===================================================================================

  // ===================================================================================
  // EINGRIFF (d) DES NBA2K-MODELLS (docs/design/battle-mode-nba2k-modell-plan.md §3d).
  //
  // DAS PROBLEM. Mit 28,9 Feldwuerfen je Spiel auf zwoelf Spieler nimmt jeder 2,4 Wuerfe.
  // Auf 2,4 Versuchen ist keine Rangfolge messbar, egal wie steil (a)-(c) sind: zwei
  // Spieler mit 60 % und 40 % erwarteter Quote unterscheiden sich auf drei Wuerfen in
  // ueber einem Drittel der Faelle gar nicht. Das ist die Rauschgrenze, an der alle
  // anderen Eingriffe haengen.
  //
  // WAS NICHT FUNKTIONIERT HAT, durchgemessen statt vermutet:
  //   * `zuegeJeSeite` ist fuer Basketball WIRKUNGSLOS — der Live-Motor liest es nirgends
  //     (es steuert nur den Vorab-Durchlauf von Football/Hockey/Tennis und zwei UI-Texte).
  //   * Schussuhr 8 -> 6 s:            FGA 29,1 -> 29,0. Nichts.
  //   * Schussuhr 8 -> 5 s:            FGA 28,7. Nichts.
  //   * Geduld-Abbau 4 -> 1,5 -> 1,0 s: bit-identisch, die Schwelle bindet gar nicht.
  //   * Schussuhr 8 -> 3 s:            FGA 36,5, rho 0,774 — wirkt, aber nur, weil fast
  //     jeder Angriff in einen ERZWUNGENEN Wurf laeuft (`erzwingen` ueberspringt die
  //     Shot-Selection komplett). Das erkauft Volumen mit schlechterer Wurfauswahl.
  // Grund: bei ~3,75 s mittlerer Possession-Laenge bindet eine 8-Sekunden-Uhr praktisch
  // nie. Die Zahl der Ballbesitze haengt an der Spielzeit, nicht an der Uhr.
  //
  // WAS FUNKTIONIERT (n=30, 6v6, gegen den Stand nach (a)-(c)):
  //   120 s: FGA 29,1  Punkte 34,9  rho 0,718
  //   180 s: FGA 43,7  Punkte 52,3  rho 0,785  Rollenprobe V -11,1 Pp / -21,8 %
  // Das ist der Zielkorridor (>=45 FGA) und zugleich der einzige Weg dorthin, der die
  // Wurfauswahl nicht verzerrt.
  //
  // ==> BEWUSSTE ERLEBNIS-ENTSCHEIDUNG, DIE CHRIS GEHOERT. Diese eine Konstante ist die
  // einzige Aenderung dieser Runde, die das Zuschauen selbst veraendert: bei
  // ZEIT_DEHNUNG.basketball=2 werden aus ~4 Minuten Zuschauzeit ~6. Sie steht bewusst
  // als EINE Zeile da, damit ein `180` -> `120` sie vollstaendig zuruecknimmt (alles
  // andere in dieser Runde bleibt dann bestehen; es kostet nur rho 0,785 -> 0,718).
  // Die Richtung entspricht Chris' eigener, zweimal nachjustierter Vorgabe
  // (25.08.: 45->90; 29.08.: nochmal laenger) — die Groesse braucht seine Zustimmung.
  // VIERTEL-STRUKTUR (Chris' Folgeauftrag nach der Spieldauer-Verlaengerung, 01.09.,
  // korrigiert 01.09.: "hatten wir nicht gesagt ein Viertel dauert 1:30 Minute?"):
  // echtes Basketball laeuft in 4 Vierteln, nicht in 2 Halbzeiten oder einem durchgehenden
  // Block — s. docs/BATTLE_ARENA_UEBERGABE.md, "keine erfundene Struktur, wo ein reales
  // Vorbild existiert". Chris hatte zwischen 2x3min und 4x1,5min gewaehlt — 4x1,5min, NICHT
  // 4 Viertel aus dem BESTEHENDEN 180s-Budget herausgeschnitten (das war der Fehler dieser
  // Runde: SPIELDAUER_BASKETBALL blieb bei 180, macht 4x45s statt 4x90s). Jetzt richtig:
  // die Spieldauer selbst ist das Produkt aus Viertelzahl und Viertellaenge, keine zweite,
  // unabhaengige Zahl — 4 Viertel zu je 90s macht 360s Gesamt-Spielzeit. Bei
  // ZEIT_DEHNUNG.basketball=1 (06.09. auf 1 zurueckgenommen, s. ZEIT_DEHNUNG-Tabelle weiter
  // unten fuer die Herleitung) sind das 90 reale Sekunden = 1,5 Minuten je Viertel, wie von
  // Chris vorgegeben — vorher (Faktor 2) waren es 3 Minuten je Viertel/12 Minuten Gesamt.
  const VIERTEL_ANZAHL_BASKETBALL=4;
  const VIERTEL_DAUER_BASKETBALL=90;
  const SPIELDAUER_BASKETBALL=VIERTEL_ANZAHL_BASKETBALL*VIERTEL_DAUER_BASKETBALL; // 360s (4x1:30)
  // Sichtbare Unterbrechung zwischen den Vierteln — bewusst KEINE eigene Standphase mit
  // Formation/Animation wie beim Freiwurf (FW_*): die Uhr steht ohnehin schon (s.
  // stepBasketballLive), hier reicht ein kurzer, im Feed lesbarer Break, waehrend die
  // Spieler sanft auslaufen (bewegeSpielerLive, dasselbe Muster wie nach Spielende).
  // PLATZHALTER-Dauer wie ueberall in diesem Entwurf, in Simulationssekunden, seit dem
  // ZEIT_DEHNUNG-Wechsel auf 1 (06.09., s. ZEIT_DEHNUNG-Tabelle weiter unten) 1:1 auch die
  // reale Sekundenzahl. BEWUSST NICHT angehoben, obwohl das naheliegend gewirkt haette, um
  // Overlay/Buzzer (06.09., Chris' Fund "da fehlt der Pausenbuzzer") mehr Zeit zu geben —
  // nachgemessen zieht eine laengere Simulationspause hier rho winzig, aber messbar (0,772
  // -> 0,771, s. Kommentar bei FELDSPIEL_ART.basketball.live), weil die zusaetzlichen
  // Leerlauf-Ticks denselben deterministischen Zufallsstrom weiterschieben. Die sichtbare
  // Dauer von Overlay/Buzzer laeuft deshalb ueber eine eigene, rein kosmetische Echtzeit-Uhr
  // (vpSichtbarBis, s. starteViertelpause/updateHudFeldspiel), nicht ueber diese Zahl.
  const VIERTELPAUSE_DAUER_BASKETBALL=1.0;
  const SCHUSSUHR_BASKETBALL=8;     // erzwingt einen Abschluss, sonst dribbelt ein Angriff endlos
  // Die Geduld-Abbauzeit, bis hierher ein Literal 4 mitten in `schwelle`. Nur benannt,
  // NICHT geaendert — durchgemessen (s. Eingriff (d) unten) bindet sie gar nicht: 1,0 s
  // und 1,5 s liefern bit-identische Ergebnisse, weil `technikGate` bei normalen Werten
  // ohnehin ueber der Schwelle liegt, lange bevor sie abgebaut ist.
  const SCHWELLE_ABBAU=4;
  const KORB_NAH_RADIUS=94;         // Abstand zum Korb, ab dem ein Nahwurf moeglich ist
  const DUNK_RADIUS=42;             // Fable-Fund (Wurfmechanik-Runde, 25.08.): ganz nah dran ist in echtem
  // Basketball praktisch automatisch — bisher gab es diese Stufe gar nicht, ein Korbleger
  // aus 90px und ein Dunk aus 20px liefen durch dieselbe "nah"-Formel. Eigene, engere
  // Reichweite dafuer (s. GEO_BONUS/schussSkillFuer unten fuer den Erfolgs-Bonus).
  // DREIER_RADIUS MUSS den gezeichneten Bogen treffen (bodenFeldspiel: ctx.arc(korbX,H/2,
  // H*0.24,...)) — stand vorher bei 145 (freihaendig gewaehlt, nie gegen die Zeichnung
  // geprueft). Der Bogen liegt bei H*0.24 = 470*0.24 = 112.8px. Nachgemessen (nicht
  // vermutet): bei 145 zaehlte jeder Wurf zwischen 94 und 145px als Dreier, obwohl der
  // gezeichnete Bogen schon bei 112.8px endet — ein Wurf von z.B. 100px (innerhalb des
  // sichtbaren Bogens) gab also 3 Punkte fuer einen sichtbar Zweier-Wurf. Direkt aus H
  // abgeleitet waere schoener, aber H existiert an dieser Stelle im Skript noch nicht
  // (const H=cv.width... erst im ARENA-Setup viel weiter unten, TDZ) — deshalb der
  // ausgerechnete Literalwert, mit Herleitung im Kommentar statt eines zweiten
  // "145-PLATZHALTER"-Raetsels.
  const DREIER_RADIUS=112.8;        // = H*0.24 bei H=470 (cv.height, s. ARENA-Setup) — ab hier ein Dreier
  // BENCHMARK-RUNDE 17.11.: 170 -> 140. Seit der FIBA-Feldmetrik (SPACING-MODUL) ist ein
  // Logik-px 1/16,7 m; 170 waren 10,2 m — ein ungezwungener Wurf von fast der Mittellinie. 140 =
  // 8,4 m ("tiefer Dreier"), die Slots liegen mit 117-130 sicher darunter. Gemessen (Node-Motor,
  // 12 Spiele): Dreieranteil 46 % statt 67 % bei 170, FGA 113 statt 127 je Spiel.
  const FERN_RADIUS_MAX=140;        // aeusserste Distanz fuer einen UNGEZWUNGENEN Dreier (deckt die
  // Fluegel-/Eckenslots ab, s. SLOTS: radius bis 150) — jenseits davon wird nur per
  // Schussuhr-Zwang abgeschlossen (entscheideBallaktion, erzwingen-Zweig).
  // WURF_BONUS/GEO_BONUS-Historie: bis zu dieser Runde trug der Distanzunterschied
  // zwischen einem Korbleger und einem Distanzschuetzen ALLEIN ein flacher, fuer jeden
  // Spieler gleicher Bonus/Malus je Wurftyp (0,20/0,03/-0,06/-0,14 additiv auf dieselbe
  // TECHNIK+TEAMGEIST-Formel fuer jeden Wurf) — zwei Spieler mit identischem TECHNIK/
  // TEAMGEIST trafen aus jeder Distanz IDENTISCH oft, ein reiner Werfer und ein reiner
  // Korbleger waren in der Simulation ununterscheidbar (Chris' Wunsch: "starke Werfer
  // dann aus dem Main-Attribut abgeleitet werden"). GROESSE DER ALTEN STUFEN durchgemessen
  // (messe-arena-einfluss.mjs basketball 48), mit einem wichtigen Vorbehalt: JEDE
  // nicht-null Belegung (0,06/0,01/-0,02/-0,06 genauso wie 0,34/0,05/-0,10/-0,18) hob die
  // Pp-Abweichung in jener Session auf etwa 50-65, unabhaengig von der Spannweite —
  // waehrend der Bonus komplett auf 0 die Abweichung bei ~31 hielt. Wahrscheinlichste
  // Ursache (s. damaliger Bericht): einflussVon() vergleicht Basis- und Hebungslauf ueber
  // DENSELBEN Seed und DIESELBE Anzahl rr()-Aufrufe pro Tick — jeder neue bedingte
  // rr()-Aufruf (Foul-/Freiwurf-Wuerfel) verschiebt die Zufallsfolge, sobald er in Basis-
  // und Hebungslauf zu unterschiedlichen Zeitpunkten faellt — ein Messartefakt der
  // Methode, keine belegte Schieflage. Diese Runde (Wurf-Skill-Aufspaltung, s. rezept:
  // SCHUSS_NAH/SCHUSS_FERN oben) ersetzt TECHNIK in technikMake durch schussSkillFuer
  // (echten, je Spieler unterschiedlichen Skill statt eines fuer alle gleichen Werts).
  // GEO_BONUS selbst BEWUSST auf denselben Zahlen wie die alte WURF_BONUS-Tabelle
  // belassen, nicht verkleinert: ein erster Versuch mit einer zehnmal kleineren Spanne
  // (0,08/0,02/-0,02/-0,05) hob die Abweichung auf 51-56 Pp — wieder genau das alte
  // 50-65-Pp-Plateau von oben. Ursache vermutlich: ein kleinerer Fern-Malus schiebt mehr
  // TEAMGEIST-starke Spieler naeher an den 0,92-Deckel in technikMake, wo schussSkillFuer
  // kaum noch etwas bewirken kann (Saettigung) — derselbe Mechanismus wie beim verworfenen
  // Assist-Bonus oben. Die alte, groessere Spanne haelt den Fern-Malus tief genug, dass der
  // Deckel seltener erreicht wird und schussSkillFuer tatsaechlich durchschlaegt.
  // BASIS-KALIBRIERUNG (Balance-Runde, 26.08., s. Bericht): die Zahlen oben (0,20/0,03/
  // -0,06/-0,14) stammen aus der Zeit VOR der Wurf-Skill-Aufspaltung und waren nie gegen
  // reale FG%-Referenzwerte kalibriert — durchgemessen lag ein Spieler mit SCHUSS-Wert 50
  // (Skalenmitte) bei 92,5 % 2P / 83,8 % 3P (NBA-Referenz: Career-Bestwerte 3P ~42-45 %,
  // 2P-Finisher ~65-76 %). Ursache: BASE(0,16)+TEAMGEIST-Koeffizient(0,0060) allein liegen
  // bei durchschnittlichem TEAMGEIST (~52) schon bei ~0,55, der 0,92-Deckel war fuer jeden
  // guten Schuetzen in Reichweite. Neu kalibriert (BASE -0,02 statt 0,16, schussSkillFuer-
  // Koeffizient 0,0022 statt 0,0050, TEAMGEIST-Koeffizient 0,0030 statt 0,0060 — Verhaeltnis
  // der beiden bewusst nahe am alten 0,833 gehalten, jetzt 0,733, um die relative Gewichtung
  // nicht zu verschieben) plus GEO_BONUS unten NEU verteilt (nicht mehr nur unten links
  // sitzend, sondern selbst der Haupt-Hebel, der Dunk deutlich vom Rest abhebt: Dunk faengt
  // die Deckel-Naehe fast immer ab, waehrend Fern absichtlich kaum noch positiven Ausschlag
  // hat, weil sein Koeffizienten-Beitrag allein schon reicht). Gemessen (400+ Spiele, s.
  // Bericht): durchschnittlich(<60) 2P ~50 %/3P ~35 %, gut(60-84) 2P ~61-62 %/3P ~38-41 %,
  // Dunk separat ~88 % (nicht 100 %). Bedraengnis-Effekt (bedraengnisGate/kontestFaktor/
  // doppelMalus, s. dort) UNVERAENDERT gelassen — Verifikation zeigt ihn weiterhin fallend
  // (tier-isoliert "nah", kein Fastbreak: offen ~44 % -> stark bedraengt ~15 %).
  const GEO_BONUS={dunk:0.70, nah:0.20, mit:0.09, fern:0.075};
  // SCHUSS_NAH deckt dunk+nah ab (Korblegen/Post-Game/Kraft am Ring), SCHUSS_FERN deckt
  // mit+fern ab (Distanztechnik/Touch) — genau die zwei Distanzgruppen, die
  // klassifiziereWurfdistanz() unterscheidet. Bewusst KEIN speed hier drin: schnelle
  // Spieler bekommen ihren Vorteil schon ueber Fastbreaks/mehr Abstand zum Verteidiger
  // (weniger bedraengnisMake, s. entscheideBallaktion) — ein direkter Speed-Bonus auf die
  // Trefferchance selbst waere Doppel-Zaehlung desselben Attributs.
  const schussSkillFuer=(u,tier)=>(tier==="dunk"||tier==="nah")?u.SCHUSS_NAH:u.SCHUSS_FERN;

  // ===================================================================================
  // NBA2K-MODELL, EINGRIFF (b) — docs/design/battle-mode-nba2k-modell-plan.md §3b.
  //
  // (b1) KONTEST AUF DEN PAAR-ABSTAND. Konstanten, angewandt in entscheideBallaktion.
  // KONTEST_PIVOT ist KEIN gesetzter Wert, sondern eine MESSUNG: der mittlere
  // schussSkillFuer ueber 1074 genommene Feldwuerfe des eingefrorenen Vorher-Stands
  // (40 Spiele, window.__arena.basketballProbe). Genau dieser Wert macht die neue Formel
  // mittelwerttreu gegen die alte — Herleitung an der Aufrufstelle.
  const KONTEST_PIVOT=57.3;   // GEMESSEN (40 Spiele, n=1074 Wuerfe)
  const KONTEST_K=0.006;      // UNVERAENDERT gegenueber der alten Formel. Durchgemessen:
  // 0,011 (also fast doppelte Kontest-Wirkung) verbessert die Rollenprobe V nur von
  // -3,5 auf -3,9 Pp und verschlechtert die Punkt-Unterdrueckung (-30,3 -> -25,4 %). Der
  // begrenzende Faktor ist NICHT die Staerke des Kontests, sondern eine Auswahlwirkung:
  // gegen einen starken Decker gibt der Ballfuehrer haeufiger ab (kickOutChance), die
  // genommenen Wuerfe sind also die leichteren. Genau dieselbe Selektionsverzerrung, die
  // der Bedraengnis-Bugfix vom 26.08. an anderer Stelle schon einmal aufgedeckt hat.
  const KONTEST_MIN=0.55, KONTEST_MAX=1.45;  // GESETZT, weiter als die alten 0,70/1,30
  //
  // (b2) LOGISTISCHE STEILHEIT — AUFGESTEILT WIRD NUR DIE SKILL-ABWEICHUNG.
  //
  // ERSTER ANLAUF WAR FALSCH GEBAUT, und der Fehler ist lehrreich genug, um ihn hier
  // stehen zu lassen: er verankerte die Logistik am gemessenen FG%-MITTEL JE
  // DISTANZSTUFE und steilte den GESAMTEN Ausdruck auf —
  //   technikMake = sigma( logit(M_tier) + STEIL*(roh - M_tier) ).
  // Damit wurde auch `bedraengnisMake` (Spanne 0 bis 0,72) zwoelffach verstaerkt, obwohl
  // dieser Term am 26.08. gegen echte NBA-Werte kalibriert wurde und genau so bleiben
  // soll. Nachgemessen (60 Spiele): dunk fiel von 92,3 auf 80,1 %, nah stieg von 43,9 auf
  // 55,4 % — ein bedraengter Dunk (roh ~0,24) landete rechnerisch bei 0,3 % statt 24 %.
  // Der Mittelwert war je Stufe verankert, aber nicht je SITUATION, und die Situationen
  // sind innerhalb einer Stufe weit auseinander.
  //
  // RICHTIG IST DER ANKER JE SITUATION. Zerlegt wird der bestehende Ausdruck in
  //   skillTeil = schussSkillFuer*0,0022 + TEAMGEIST*0,0030      (was der SPIELER kann)
  //   lage      = roh - skillTeil                                 (BASE + GEO_BONUS
  //                                                                - Bedraengnis + Fastbreak)
  // und aufgesteilt wird ausschliesslich die Abweichung des Spielers vom Ligamittel:
  //
  //   mitte       = lage + SKILL_MITTEL      // dieselbe Lage, aber mit Durchschnitts-Skill
  //   technikMake = sigma( logit(mitte) + STEIL_MAKE * (skillTeil - SKILL_MITTEL) )
  //
  // VIER EIGENSCHAFTEN, alle nachrechenbar:
  //   1. Ein Spieler mit durchschnittlichem Skill trifft in JEDER Lage exakt so oft wie
  //      bisher (skillTeil = SKILL_MITTEL -> technikMake = mitte). Die Mittelwerttreue
  //      gilt damit je Situation, nicht nur je Distanzstufe — die deutlich staerkere
  //      Zusicherung, und die, die die 26.08.-Kalibrierung wirklich schuetzt.
  //   2. GEO_BONUS, bedraengnisGate/kontestFaktor/doppelMalus und der Fastbreak-Bonus
  //      behalten ihre kalibrierte Groesse. Sie verschieben den Anker, sie werden nicht
  //      selbst gestreckt.
  //   3. Die Ableitung nach dem Skill ist STEIL_MAKE*p*(1-p) statt 1 — bei p=0,44 also
  //      x2,96, bei p=0,92 nur noch x0,88. Die Kurve steilt dort auf, wo Platz ist, und
  //      saettigt am Rand von selbst. Eine Konstante erledigt beides.
  //   4. Der harte 0,92-Deckel entfaellt. Die in dieser Datei mehrfach dokumentierte
  //      Saettigungsfalle (Attributzuwaechse zahlen sich am Deckel nicht mehr aus,
  //      Attribute ohne Deckelberuehrung vergroessern relativ ihren Anteil — s. der
  //      verworfene Assist-Bonus im GEO_BONUS-Kommentar oben) verschwindet damit
  //      strukturell: sigma hat keinen Knick, nur asymptotische Saettigung.
  //
  // SKILL_MITTEL ist ein MESSWERT, keine gesetzte Zahl: 0,0022*57,3 + 0,0030*55,2, also
  // der mit Wurfversuchen gewichtete Mittelwert von schussSkillFuer und TEAMGEIST ueber
  // 1074 Feldwuerfe des eingefrorenen Vorher-Stands (40 Spiele, basketballProbe).
  const SKILL_MITTEL=0.2917;  // GEMESSEN (40 Spiele, n=1074 Wuerfe)
  const STEIL_MAKE=12;        // GESETZT, gegen 8 durchgemessen (s. Bericht/PR-Tabelle)
  const MAKE_MIN=0.02, MAKE_MAX=0.97;
  // JENSEN-KORREKTUR, je Distanzstufe, in Logit-Einheiten.
  //
  // Punkt 1 oben haelt den Mittelwert fuer den DURCHSCHNITTLICHEN Spieler exakt. Der
  // Mittelwert ueber die ganze STREUUNG der Spieler wandert trotzdem, und zwar
  // systematisch: sigma ist unterhalb von 0,5 konvex und oberhalb konkav, also hebt
  // jede Aufsteilung die niedrigen Quoten und senkt die hohen (Jensensche Ungleichung).
  // Nachgemessen (60 Spiele, nur (a)+(b)): dunk -4,9 Pp, nah -2,4, mit +8,8, fern +7,3.
  //
  // Das ist kein Fehler der Konstruktion, sondern ihr Preis — und er ist mit EINER
  // gemessenen Konstante je Stufe exakt bezahlbar: logit(Soll) - logit(Ist). Die Werte
  // unten sind gegen den VOLLSTAENDIGEN Umbau ((a) bis (e)) gemessen, bewusst erst am
  // Ende — eine fruehere Korrektur haette zweimal gefittet werden muessen, weil (d) die
  // Wurfmischung noch einmal verschiebt.
  //
  // ZWEI Durchgaenge waren noetig, nicht einer: der erste (dunk +0,304 / nah -0,404 /
  // mit -0,551 / fern -0,267) brachte drei der vier Stufen auf +-1,8 Pp, liess `fern`
  // aber bei +4,9 Pp stehen — die Korrektur veraendert selbst wieder die Wurfauswahl
  // (wer haeufiger trifft, wirft anders), also ist ein Restfehler zu erwarten. Der zweite
  // Durchgang addiert nur den gemessenen Rest. Beide Durchgaenge sind Messungen, keine
  // Handjustage; der Endstand steht im Bericht.
  const MAKE_KORREKTUR={dunk:0.491, nah:-0.473, mit:-0.624, fern:-0.474}; // GEMESSEN
  const logistisch=(z)=>1/(1+Math.exp(-z));
  const logitVon=(p)=>Math.log(p/(1-p));

  // ===================================================================================
  // KURVE-STRUKTUR — Chris, woertlich: "ja jede diszi braucht eine eigene success kurve!"
  //
  // Bis hierher war die komplette Erfolgsformel (BASE -0,02, GEO_BONUS, SKILL_MITTEL,
  // STEIL_MAKE, MAKE_KORREKTUR, UND welche Sub-Skills ueberhaupt in den Skill-Term
  // eingehen) in genau dieser Funktion hartcodiert und wurde von JEDER Feldspiel-
  // Disziplin mit `live`-Block unveraendert geerbt — obwohl sie ausschliesslich gegen
  // 1074 echte NBA-Feldwuerfe kalibriert ist (s. Kommentare oben, b1/b2). Hockey lief
  // bis zu dieser Runde durch exakt dieselbe Kurve wie Basketball (dokumentiert als
  // offener Punkt seit battle-mode.rezepte.js:437-440 und Design-Frage C1 in
  // docs/design/hockey-mechanik-angleichen.md).
  //
  // `kurve` macht die Erfolgsformel zu DATEN je Disziplin (FELDSPIEL_ART[d].kurve) statt
  // zu einem zweiten Funktionsklon: `steilerMake`/`skillTeilFuer`/`lageBasisFuer` lesen
  // `FB().kurve || KURVE_BASKETBALL`. Eine Disziplin OHNE eigenen `kurve`-Block faehrt
  // damit unveraendert die Basketball-Kurve weiter — der heutige, unangetastete Stand.
  // Nichts bewegt sich fuer sie, das ist die Rueckfall-Garantie, nicht ein Nebeneffekt.
  //
  // FELDER:
  //   base        BASE der Erfolgsformel (Basketball: -0,02)
  //   geoBonus    {dunk,nah,mit,fern} — Distanzstufen-Bonus/Malus auf `lage`
  //   radien      {dunk,nah,mit,fern} — nur Dokumentation/Sonden-Konsistenz: die
  //               tatsaechliche Stufen-Zuordnung bleibt in klassifiziereWurfdistanz()
  //               (dort haengt sie an istHockey(), nicht an FB().kurve), radien hier
  //               MUSS mit den dortigen Konstanten uebereinstimmen.
  //   skillMittel MESSWERT (gewichtetes Mittel der eigenen skillTerme ueber den echten
  //               Kader) — NIEMALS handgesetzt, s. Hockey-Block unten fuer die Herleitung.
  //   steil       STEIL_MAKE-Aequivalent, gegen die reale Trefferquote der Disziplin
  //               gefittet (Basketball p~0,44, Hockey p~0,09 — sehr unterschiedliche
  //               Ableitung STEIL*p*(1-p), s. Kommentar oben bei (b2)).
  //   korrektur   {dunk,nah,mit,fern} — MAKE_KORREKTUR-Aequivalent, ZULETZT gefittet,
  //               NACHDEM steil/skillMittel stehen (Fehler vom 26.08. laut Motor-
  //               kommentar: zweimal fitten, wenn die Reihenfolge nicht stimmt).
  //   skillTerme  [{feld,koeff},...] — welche Sub-Skills mit welchem Koeffizienten in
  //               den Skill-Term eingehen. "SCHUSS_TIER" ist ein Sonderfeld-Name (kein
  //               echtes u.-Attribut): skillTeilFuer() ersetzt ihn durch
  //               schussSkillFuer(u,tier), also SCHUSS_NAH bei dunk/nah, sonst
  //               SCHUSS_FERN — jeder andere feld-Name liest u[feld] direkt.
  const KURVE_BASKETBALL={
    base:-0.02,
    geoBonus:GEO_BONUS,
    radien:{dunk:DUNK_RADIUS, nah:KORB_NAH_RADIUS, mit:DREIER_RADIUS, fern:FERN_RADIUS_MAX},
    skillMittel:SKILL_MITTEL,
    steil:STEIL_MAKE,
    korrektur:MAKE_KORREKTUR,
    skillTerme:[{feld:"SCHUSS_TIER",koeff:0.0022},{feld:"TEAMGEIST",koeff:0.0030}]
  };
  // Skill-Term aus der Kurve der GERADE LAUFENDEN Disziplin (Daten, kein Code je
  // Disziplin) — s. KURVE_BASKETBALL-Kommentar oben fuer die Feldbedeutung.
  const skillTeilFuer=(u,tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    let s=0;
    for(const t of kurve.skillTerme)
      s+=(t.feld==="SCHUSS_TIER"?schussSkillFuer(u,tier):(u[t.feld]||0))*t.koeff;
    return s;
  };
  // BASE+GEO_BONUS der GERADE LAUFENDEN Disziplin, ohne Bedraengnis/Fastbreak/Passqualitaet
  // (die bleiben situativ am Aufrufort, s. entscheideBallaktion).
  const lageBasisFuer=(tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    return kurve.base+(kurve.geoBonus[tier]||0);
  };
  const steilerMake=(lage,skillTeil,tier)=>{
    const kurve=FB().kurve||KURVE_BASKETBALL;
    const mitte=Math.max(MAKE_MIN,Math.min(MAKE_MAX,lage+kurve.skillMittel));
    return Math.max(MAKE_MIN,Math.min(MAKE_MAX,
      logistisch(logitVon(mitte)+kurve.steil*(skillTeil-kurve.skillMittel)
                 +((kurve.korrektur&&kurve.korrektur[tier])||0))));
  };
  // Klassifiziert eine Wurfdistanz in eine der vier Stufen. `erzwingen` haengt den oberen
  // Deckel (FERN_RADIUS_MAX) aus: ein per Schussuhr erzwungener Verzweiflungswurf aus
  // Halbfeld-Distanz ist geometrisch trotzdem ein Dreier, kein "kein Wurf".
  // `querL` (optional, Benchmark Basketball 17.11.): Querablage zur Korbachse in Logik-px. Die
  // gezeichnete FIBA-Dreierlinie laeuft in den Ecken GERADE (6,6 m statt 6,75 m vom Ring, s.
  // FELDSPIEL_ART.basketball.feld.eckeDreierY) — wer dort hinter der Linie steht, wirft einen
  // Dreier, auch wenn sein Abstand knapp unter DREIER_RADIUS liegt. Gezeigt = gebucht.
  function klassifiziereWurfdistanz(zumKorb,erzwingen,querL){
    // EISHOCKEY HAT EIGENE SCHUSSWEITEN, s. HK_RADIUS_* — Basketballs Staffel endet bei
    // 170 px, die blaue Linie liegt bei 295. Ohne diese Weiche gibt jeder Verteidiger,
    // der auf seinem Slot steht, `null` zurueck: kein Schuss, nie, ausser die Schussuhr
    // zwingt ihn. Der Schuss von der blauen Linie — im echten Eishockey die zweithaeufigste
    // Schussart — kam im Spiel damit ueberhaupt nicht vor.
    if(istHockey()){
      if(zumKorb<HK_RADIUS_ABSTAUBER)return "dunk";
      if(zumKorb<HK_RADIUS_SLOT)return "nah";
      if(zumKorb<HK_RADIUS_HOCHSLOT)return "mit";
      if(erzwingen||zumKorb<HK_RADIUS_MAX)return "fern";
      return null;
    }
    if(zumKorb<DUNK_RADIUS)return "dunk";
    if(zumKorb<KORB_NAH_RADIUS)return "nah";
    if(zumKorb<DREIER_RADIUS){
      const fa=feldArtLive();
      if(querL!=null&&fa&&fa.feld&&fa.feld.eckeDreierY&&Math.abs(querL)>=fa.feld.eckeDreierY)return "fern";
      return "mit";
    }
    if(erzwingen||zumKorb<FERN_RADIUS_MAX)return "fern";
    return null; // ausserhalb jeder Reichweite fuer einen ungezwungenen Wurf
  }
  const STEAL_TRAUBE=0.06;         // Abzug auf die Ballsicherheit je Decker ueber den ersten hinaus (nur in Unterzahl wirksam)
  const STEAL_REICHWEITE=45;        // wie nah ein Decker sein muss, um es auf einen Steal ankommen zu lassen
  // BASKETBALL-STEAL-KALIBRIERUNG (02.10., Fable-Recherche
  // docs/design/basketball-finalisierung-recherche-fable.md Abschnitt 4.1): NBA-Referenz ist
  // ~14 Ballverluste je 100 Ballbesitze, davon ~55% Steals (Rest Fehlpaesse u.ae.) — gemessen
  // lieferte der Motor vor dieser Runde 30-37 Ballverluste bei 84-87% Steal-Anteil, weil JEDER
  // Decker JEDEN Tick gegen eine feste 2,0-Sekunden-Abklingzeit auf 45 px Reichweite wuerfelt.
  // Eine reine Konstantenfamilie fuer Basketball, ueber dieselbe `feldspielDisc==="basketball"`-
  // Weiche wie ueberall sonst im Motor (z.B. BK_DRIBBEL_*) — KEIN neuer rr()-Aufruf, KEINE neue
  // Mechanik, Hockeys Stockcheck laeuft ueber denselben Code weiterhin mit STEAL_REICHWEITE/
  // STEAL_TRAUBE und der festen 2,0-Sekunden-Abklingzeit unveraendert. Basketball bekommt:
  // (a) eine kuerzere Reichweite (weniger Gelegenheiten je Zug), (b) eine laengere Abklingzeit
  // (seltenere Versuche je Decker), (c) einen Skalar auf `proVersuch` (haelt die Rangfolge der
  // Formel — AUFBAU/ABWEHR/TEAMGEIST/TRAUBE — unveraendert, senkt nur die absolute Hoehe, damit
  // die Matrixgewichte ihr Verhaeltnis zueinander behalten, s. messe-arena-einfluss.mjs).
  const BK_STEAL_REICHWEITE=22;      // runter von STEAL_REICHWEITE 45
  const BK_STEAL_CD=5.5;             // hoch von den festen 2,0 s
  const BK_STEAL_SKALA=0.22;         // Faktor auf proVersuch, NACH der 1-basis^(1/3)-Formel
  // EIGENE FEHLPAESSE (Rest-Turnover-Anteil, s. passeAb/eigenerFehler): derselbe Zweig wie fuer
  // Hockey, aber mit hoeherer Rate — real stammt gut die Haelfte aller Ballverluste NICHT aus
  // einem Steal (schlechter Pass, Travel, Schrittfehler, 24-Sekunden-Verstoss — alles, was der
  // Motor bisher nicht einzeln modelliert und hier zusammen in den Fehlpass-Zweig faellt). Basis
  // UND Deckel um denselben Faktor angehoben, damit sich an der AUFBAU-Abhaengigkeit nichts
  // dreht (ein Spielmacher mit AUFBAU 85 bleibt relativ sicherer als einer mit AUFBAU 30).
  const BK_FEHLPASS_SKALA=0.85;
  // PASS-INTERCEPTION (s. passeAb/PASSLINIE_RADIUS unten): Messung waehrend dieser Runde
  // zeigte, dass der weit groessere Teil der "Steals" im Basketball-Boxscore ueberhaupt
  // nicht aus versucheSteal() stammt, sondern aus genau dieser Passlinien-Abfangchance —
  // mit BK_STEAL_SKALA=0 (versucheSteal komplett stumm) blieben 17,8 von 18,7 Steals je
  // Spiel stehen. Dieselbe Konstantenfamilie wie oben, nur fuer den zweiten, tatsaechlich
  // dominanten Kanal: `BK_PASSLINIE_SKALA` sitzt NACH der bestehenden Formel (Form bleibt,
  // nur die Hoehe sinkt), `BK_PASSLINIE_RADIUS` ersetzt PASSLINIE_RADIUS nur fuer
  // Basketball. Hockey (passeAb wird von beiden Disziplinen aufgerufen) behaelt die alte
  // Formel und PASSLINIE_RADIUS unveraendert.
  const BK_PASSLINIE_RADIUS=38;      // runter von PASSLINIE_RADIUS 55
  const BK_PASSLINIE_SKALA=0.25;     // Faktor auf die Abfangchance, NACH der bestehenden Formel
  const GREIF_REICHWEITE=40;        // wie nah jemand an einem freien Ball sein muss, um ihn zu greifen
  const LAUF_ZUM_BALL_RADIUS=260;   // ab wann jemand seinen Posten verlaesst, um einen freien Ball zu holen
  const BEDRAENGT_RADIUS=30;        // Deckerabstand, innerhalb dessen ein Wurf-Malus greift
  const HILFE_RADIUS=90;            // ab wann ein NICHT zustaendiger Verteidiger als Doppel-Helfer in Frage kommt (s. bewegeSpielerLive)
  // B1 -- GRAVITY-ASSIST, STUFE 1 (docs/design/fable-ideen-feldspiel-30-09.md Abschnitt 3,
  // "der Schuetze ohne Ball hat einen Wert"). NUR Buchhaltung (Klasse W, K3-Bauform): kein
  // neuer Wurf, keine neue Bewegung, nutzt ausschliesslich Deckerabstaende, die der Motor im
  // Wurfmoment ohnehin kennt. SCHUSS_FERN = intelligence50/awareness22/spirit16/dexterity12
  // (s. battle-mode.rezepte.js) -- bewusst die drei laut Pp-Sonde unterbelichteten Attribute
  // (Spirit 17,8% statt Ziel 22, Awareness 9,1% statt Ziel 14). Schwelle 55 = spuerbar ueber
  // dem Rezept-Mittel (ein "respektierter" Distanzschuetze, kein Durchschnittswerfer).
  const GRAVITY_SCHUSS_FERN_SCHWELLE=55;
  // GEWICHT PLATZHALTER, MESSPFLICHT (Auftrag): je gewertetem Feldkorb EIN Gravity-Assist
  // moeglich. 0.5 haelt den Posten klein neben Assist (1.0)/Rebound (1.2) in feldspielWert.
  const GRAVITY_ASSIST_GEWICHT=0.5;
  // FOKUS-DOPPELN (Chris, 29.08.: „ich kann zb einen spieler der gegner selektieren und
  // der wird dann mehr von help defense gedoppelt"). Die Hilfsverteidigung existierte
  // bereits (s. bewegeSpielerLive, HILFE_RADIUS oben) — neu ist ausschliesslich eine
  // GEWICHTUNG ihrer Tore, wenn der Ballfuehrer der vom Nutzer gewaehlte Spieler ist
  // (fsLive.fokusZiel). Bewusst ein Bias, keine Sperre: der Fokussierte darf weiter
  // alles tun, es kommt nur oefter und frueher ein zweiter Mann.
  //
  // WICHTIGSTE NEBENBEDINGUNG: ohne gesetzten Fokus (fsLive.fokusZiel===null) muss JEDER
  // dieser Faktoren wirkungslos sein UND die Zahl der rr()-Wuerfe unveraendert bleiben —
  // sonst verschoebe sich die in PR #682 eingestellte Pp-Balance. Deshalb steht der
  // Wuerfel unten weiterhin an genau derselben Stelle, nur sein Schwellwert aendert sich.
  // Nachgewiesen, nicht behauptet: ohne Fokus liefert die Engine ueber 60 volle Spiele
  // (Saaten 1337 + i*7919) bit-identische Ereignisprotokolle wie der Stand vor dieser
  // Aenderung.
  //
  // Signalfarbe der Fokus-Markierung (Feld-Ring, Kopf-Pfeil, HUD-Zeile, Kaderleiste) —
  // EINE Konstante, damit Canvas und CSS nicht auseinanderlaufen koennen; das Gegenstueck
  // in battle-mode.css heisst --fokus.
  const FOKUS_FARBE="#ffb02e";
  const FOKUS_RADIUS_MUL=2.2;       // PLATZHALTER: Helfer-Suchradius 90 -> 198px
  const FOKUS_BEDRAENGT_MUL=2.6;    // PLATZHALTER: der Erstverteidiger muss weniger dicht dran sein (30 -> 78px), damit Hilfe ueberhaupt anlaeuft
  const FOKUS_CHANCE_MUL=3.2;       // PLATZHALTER: Hilfe-Chance je Gelegenheit, gedeckelt auf 0,95
  const FOKUS_FENSTER=2.2;          // PLATZHALTER: Dauer des Hilfe-Fensters (statt 1,0s)
  const FOKUS_CD=0.5;               // PLATZHALTER: Sperre gegen Neuwuerfeln (statt 1,2s)
  // Der Helfer muss auch ANKOMMEN. Nachgemessen (fokus-mess.mjs, erste Fassung): mit dem
  // urspruenglichen 1,15x-Anlauftempo und einem 1,7-fachen Suchradius startete der Helfer
  // oft so weit weg, dass das Hilfe-Fenster ablief, bevor er nah genug stand, um
  // ueberhaupt als zweiter Mann zu zaehlen (BEDRAENGT_RADIUS, s. entscheideBallaktion) —
  // die gemessene Doppel-Dichte am markierten Spieler stieg nur von 5,1 auf 7,0 %. Nur im
  // Fokus-Fall und nur solange das Fenster laeuft; ohne Fokus bleibt es beim unveraenderten
  // 1,15x, das jeder Verteidiger ohnehin traegt.
  const FOKUS_ANLAUF_MUL=1.35;      // PLATZHALTER: Tempo des Helfers im Fokus-Hilfe-Fenster
  // Greifradius fuer den Klick AUF DAS FELD (s. verdrahteFokusAuswahl): grosszuegiger als
  // der gezeichnete Team-Ring (r=20), weil die Figuren waehrend des Spiels laufen — wer
  // knapp danebenklickt, soll trotzdem den gemeinten Spieler bekommen. Ein Klick weiter
  // draussen trifft niemanden und laesst den Fokus stehen, statt ihn versehentlich zu
  // loeschen.
  const FOKUS_GREIF_RADIUS=30;

  // ===================================================================================
  // FOKUS-DOPPELN, VORGABE OHNE KLICK (06.09., Anschluss an die Recherche in
  // docs/design/basketball-doppeln-taktik-pause-recherche-06-09.md, PR #834). Der
  // wichtigste Fund dort: die Mechanik selbst (oben) und ihre Bedienung (unten,
  // fokusUmschalten) sind seit PR #685 fertig UND kalibriert — es fehlte nur die
  // Anbindung an die Spiele, die wirklich zaehlen (spieleFeldspiel(), s. dort und
  // arena-headless-runner.ts), weil dort nie irgendjemand fokusZiel setzte.
  //
  // CHRIS' ZUSATZ (heute, woertlich): "Basketball recommend ist ok ai soll das aber
  // nicht immer nur nutzen gibt ja sonst ne Luecke in der defense" — der Default darf
  // also NICHT bedingungslos immer den staerksten Gegner doppeln. Zwei Fragen, zwei
  // Antworten:
  //
  // 1) KOSTET EIN DOPPEL SCHON ETWAS? Ja, strukturell, schon vor dieser Aenderung: der
  //    Helfer, der zum Ballfuehrer ruckt, bleibt Manndecker seines EIGENEN Mannes
  //    (`u.deckt` unveraendert, s. bewegeSpielerLive/DOPPELN-Kommentar dort), laeuft ihn
  //    aber fuer die Dauer des Hilfe-Fensters nicht mehr an — dessen deckerAbstand
  //    steigt ganz ueber dieselbe dist()-Messung, die entscheideBallaktion ohnehin schon
  //    fuer JEDEN Wurf liest (BEDRAENGT_RADIUS/bedraengnisGate). Es gibt also bereits
  //    eine echte Luecke: kein zweites System noetig, nur eine Vorgabe, die diese Luecke
  //    ERNST NIMMT statt sie zu ignorieren (Punkt 2).
  //
  // 2) WANN LOHNT SICH DER TAUSCH? Nur, wenn der freigegebene Mann deutlich schwaecher
  //    ist als der gedoppelte — sonst tauscht man einen gefaehrlichen Gegner gegen einen
  //    fast ebenso gefaehrlichen, offenen. Schwelle direkt aus CLAUDE.md uebernommen,
  //    nicht neu erfunden: "Paare mit mindestens 15 Eignungspunkten Abstand werden zu
  //    99% richtig geordnet" — unterhalb von 15 Punkten ist der Abstand nicht
  //    verlaesslich genug, um zu wissen, wer tatsaechlich der gefaehrlichere von beiden
  //    ist; ein Doppel dort ist eine Wette, kein Vorteil. `berechneFokusAuto()` doppelt
  //    deshalb nur, wenn der beste Feldspieler des Gegners den zweitbesten um mindestens
  //    diesen Abstand schlaegt (oder gar keinen zweiten Feldspieler auf dem Feld hat).
  const FOKUS_EIG_MARGIN_MIN=15;
  // Bestimmt fuer BEIDE Seiten unabhaengig, welchen gegnerischen Feldspieler ihre
  // Hilfsverteidigung automatisch bevorzugt doppeln soll — aufgerufen einmal beim
  // Spielaufbau (initFeldspielLive) und erneut bei jedem Viertelwechsel
  // (starteViertelpause), s. Chris' eigene Vorgabe aus der Recherche: "neu bestimmt bei
  // jedem Viertelwechsel", nicht einmalig zu Spielbeginn (ein Rotationswechsel oder ein
  // Foulausstieg soll den Fokus mitnehmen). Wuerfelt nichts (kein rr()-Aufruf) — der
  // historisch gemessene Rho-Schaden eines vorgezogenen zuordneDeckung(true) an genau
  // diesen drei Zeitpunkten (s. starteViertelpause-Kommentar) betraf die Zufallskette
  // der Bewegungssimulation, die hier unberuehrt bleibt.
  //
  // NUR BASKETBALL: `naechsterAngriff`/`starteViertelpause` sind geteilter Feldspiel-
  // Code (die Viertel-/Perioden-Struktur gilt fuer jede Disziplin mit `LIVE().perioden`),
  // das Doppel-Ziel selbst ist aber weiterhin ein rein Basketball-eigenes System (s.
  // Kommentar bei FOKUS_FARBE oben) — andere Feldspiel-Disziplinen bleiben unangetastet.
  function berechneFokusAuto(){
    if(feldspielDisc!=="basketball"||!fsLive)return;
    for(let seite=0;seite<2;seite++){
      const gegner=FSTEAM[1-seite].filter(u=>!u.torwart&&aufDemEis(u));
      const sortiert=gegner.slice().sort((a,b)=>(b.eig||0)-(a.eig||0));
      const top=sortiert[0], naechster=sortiert[1];
      fsLive.fokusZielAuto[seite]=(top&&(!naechster||(top.eig-naechster.eig)>=FOKUS_EIG_MARGIN_MIN))
        ?top.id:null;
    }
  }
  // Der WIRKSAME Fokus, den die Hilfsverteidigung der Seite `seite` gerade verfolgt.
  // Seite 0 (die Seite, die in der Arena "man selbst" ist, s. fokusUmschalten/"nur
  // Gegner sind waehlbar") bevorzugt eine manuelle Wahl, SOBALD je geklickt wurde
  // (fsLive.fokusManuell) — danach ist es "sein" Fokus, nicht mehr die Vorgabe, exakt
  // das Verhalten, das die Recherche fuer das PERS-System an anderer Stelle beschreibt
  // ("man stellt nur ein, was einen wirklich stoert, der Rest bleibt Charakter"). Seite 1
  // hat keine eigene Bedienseite (nur EIN Betrachterstandpunkt in der Arena) und laeuft
  // deshalb immer auf der Vorgabe — das ist genau das, was jedes reine KI-vs-KI-Spiel
  // eines Spieltags braucht (arena-headless-runner.ts, keine Seite hat dort je geklickt).
  function effektiverFokus(seite){
    if(!fsLive)return null;
    if(seite===0)return fsLive.fokusManuell?fsLive.fokusZiel:fsLive.fokusZielAuto[0];
    return fsLive.fokusZielAuto[1];
  }

  // ===================================================================================
  // TAKTIK-KARTE: gemeinsame Infrastruktur fuer alle Feldspiel-Disziplinen (Basketball
  // P4, kuenftig Hockey T4 und Football P2 "Spielplan" — docs/design/fable-ideen-
  // feldspiel-30-09.md 2.2, "Eine Taktik-Karte, drei Optionssaetze"). DISZIPLIN-
  // GENERISCH: liest nur `FB().taktik.schalter` (leer/undefined ausserhalb Basketball in
  // dieser Runde -> no-op, exakt das Muster, mit dem berechneFokusAuto schon heute jede
  // Nicht-Basketball-Disziplin unberuehrt laesst). Eine Disziplin, die spaeter einen
  // eigenen `taktik`-Block bekommt, braucht KEINE Aenderung an diesen drei Funktionen.
  //
  // Aufgerufen an denselben zwei Zeitpunkten wie berechneFokusAuto (Spielaufbau,
  // initFeldspielLive; jeder Viertel-/Periodenwechsel, starteViertelpause) — derselbe
  // Rhythmus, falls eine kuenftige Mechanik "neu bestimmt bei jedem Viertelwechsel"
  // braucht, wie Chris es fuer den Fokus vorgegeben hat.
  //
  // STAND 15.10.: reines Fundament (Klasse A). `berechneTaktikAuto` schreibt nur in
  // `fsLive.taktikAuto`/`taktikManuell` — Felder, die AUSSERHALB dieser drei Funktionen
  // nirgends gelesen werden (nachgewiesen: Suche nach `taktikAuto`/`taktikManuell`/
  // `effektiverTaktik` im Rest der Datei liefert ausser hier nur die Initialisierung in
  // initFeldspielLive und die beiden Aufrufstellen). Kein rr()-Aufruf, keine Bewegung,
  // keine Wertformel betroffen — bit-identisch per Konstruktion, wie Task #31s
  // "Drei Momente" (PR #1108) und wie in docs/design/feldspiel-taktik-karte-
  // fundament-15-10.md Abschnitt 2 gemessen.
  function berechneTaktikAuto(){
    if(!fsLive)return;
    const art=FB();
    if(!art||!art.taktik||!art.taktik.schalter||!art.taktik.schalter.length)return;
    for(let seite=0;seite<2;seite++){
      const eigen=FSTEAM[seite].filter(u=>!u.torwart&&aufDemEis(u));
      const gegner=FSTEAM[1-seite].filter(u=>!u.torwart&&aufDemEis(u));
      const kontext={seite, liegtZurueck:typeof liegtZurueck==="function"?liegtZurueck(seite):false};
      const auto={};
      for(const schalter of art.taktik.schalter){
        let stufe=schalter.standard;
        if(typeof schalter.vorgabe==="function"){
          try{ stufe=schalter.vorgabe(eigen,gegner,kontext)||schalter.standard; }
          catch(e){ stufe=schalter.standard; }
        }
        auto[schalter.id]=stufe;
      }
      fsLive.taktikAuto[seite]=auto;
    }
  }
  // Der WIRKSAME Schalterstand: eine manuelle Wahl (fsLive.taktikManuell[seite], noch
  // von keiner UI gesetzt in dieser Runde, s. Fundament-Dokument Abschnitt 4) geht vor
  // der automatischen Vorgabe — exakt die effektiverFokus-Reihenfolge.
  function effektiverTaktik(seite,schalterId){
    if(!fsLive)return null;
    const manuell=fsLive.taktikManuell&&fsLive.taktikManuell[seite];
    if(manuell&&manuell[schalterId]!=null)return manuell[schalterId];
    const auto=fsLive.taktikAuto&&fsLive.taktikAuto[seite];
    return (auto&&auto[schalterId])||null;
  }
  // Manuelle Uebersteuerung (Manager-Wahl oder, bis die UI steht, die Mess-Sonde ueber
  // `--taktik=<id>:<stufe>`, s. Fundament-Dokument Abschnitt 4). Setzt NUR das Datenfeld
  // — ohne eine lesende Mechanik (s. oben) ist ein Aufruf dieser Funktion heute wirkungs-
  // los auf die Simulation, aber bereits das richtige Scharnier fuer beides.
  function setzeTaktik(seite,schalterId,stufeId){
    if(!fsLive)return;
    if(!fsLive.taktikManuell)fsLive.taktikManuell=[{},{}];
    if(!fsLive.taktikManuell[seite])fsLive.taktikManuell[seite]={};
    fsLive.taktikManuell[seite][schalterId]=stufeId;
  }

  // ===================================================================================
  // BEWEGUNGS-DYNAMIK (Chris, 30.08., woertlich): "Momentan gibt's quasi immer nur eine
  // Manndeckung und keine verschiedenen Bewegungen. Agile Spieler sollten zum Beispiel
  // das nutzen koennen, dass sie schneller sind und dann schneller zum anderen Korb
  // kommen, falls sie dann den Pass kriegen, um den Dunk zu machen. Und schlechte
  // Verteidiger koennten sie vielleicht aus den Augen verlieren oder haben nicht die
  // Power, um starke Angreifer zu verteidigen."
  //
  // Zwei Mechaniken, beide bewusst ALS AUFSATZ auf das Vorhandene gebaut, nicht als
  // zweites System daneben:
  //
  //   1. AUSBRUCH — das Fastbreak-Fenster (startFastbreak, seit der Dynamik-Runde da)
  //      bekommt einen benannten Spieler. Bisher sprinteten pauschal "die ersten beiden
  //      im Array" mit (PLATZHALTER, reine Aufstellungsreihenfolge, s. bewegeSpielerLive),
  //      und niemand lief ueberhaupt an den gegnerischen Korb — der Ballfuehrer trug den
  //      Ball selbst hoch. Jetzt loest sich der SCHNELLSTE Spieler des Teams vom Feld,
  //      laeuft direkt an den Ring, ist bevorzugtes Passziel und zieht mit dem Ball ohne
  //      Aufbauspiel durch. Wer nicht schneller ist als der schnellste Gegner, bricht
  //      auch nicht aus — der Vorsprung ist RELATIV, nicht absolut.
  //
  //   2. MISMATCH — die Manndeckung (zuordneDeckung) war bis hierher attributblind in
  //      der ZUORDNUNG (naechster freier Angreifer) und kannte nur EINEN Attributkanal
  //      (reevDeckung ueber ABWEHR). Jetzt traegt jeder Verteidiger zwei Abstaende zu
  //      SEINEM Mann mit sich, und beide wirken ausschliesslich ueber Bewegung: Tempo-
  //      Vorsprung, Laufziel, Abstand. Die Erfolgsformel-Zone (technikMake/technikGate/
  //      GEO_BONUS/bedraengnisGate/bedraengnisMake/kontestFaktor/0,92-Deckel) ist
  //      unangetastet — die schwaechere Kontest-Wirkung entsteht allein daraus, dass ein
  //      ueberforderter Verteidiger WEITER WEG steht, gemessen von derselben dist(), die
  //      entscheideBallaktion ohnehin schon liest.
  //
  // WELCHE ATTRIBUTE — aus den fertigen Basketball-Rezepten (s. rezept: oben), nicht
  // geraten. Es gibt in dieser Disziplin genau EINEN Verteidigungswert, ABWEHR
  // (torment 26 / speed 24 / awareness 20 / intelligence 12 / dexterity 10 / charisma 8);
  // "Antizipation" und "Haerte im Zweikampf" stecken beide schon darin, ein zweiter,
  // separat gebauter Verteidigungswert waere eine Doppelzaehlung derselben Attribute.
  // Ihm gegenueber stehen zwei Angreiferwerte:
  //   * "verliert ihn aus den Augen"  -> LAUFTEMPO (speed 52/stamina 32/dexterity 16)
  //     zusammen mit AUFBAU (charisma 36/dexterity 26/intelligence 14/awareness 12/
  //     speed 8/spirit 4) — Antritt plus Ballbehandlung, das, womit ein Angreifer sich
  //     tatsaechlich loest.
  //   * "nicht die Power, ihn zu verteidigen" -> SCHUSS_NAH (power 34/spirit 30/
  //     stamina 16/awareness 12/dexterity 6/torment 2) — der einzige Rezeptwert der
  //     Disziplin, den power anfuehrt, und zugleich genau der Spielertyp, gegen den
  //     Koerperlichkeit am Ring zaehlt.
  // Alle Zahlen unten sind PLATZHALTER.
  const AUSBRUCH_VORSPRUNG_MIN=6;   // LAUFTEMPO-Vorsprung vor dem SCHNELLSTEN Gegner, ab dem ein Ausbruch ueberhaupt zur Debatte steht
  const AUSBRUCH_CHANCE_BASIS=0.15; // Chance genau an der Schwelle
  const AUSBRUCH_CHANCE_K=0.022;    // Zuwachs je weiterem Punkt Vorsprung
  const AUSBRUCH_CHANCE_MAX=0.85;   // nie Gewissheit — ein Ausbruch bleibt eine Gelegenheit, kein Automatismus
  const AUSBRUCH_FENSTER=3;         // Sekunden, dieselbe Dauer wie das Fastbreak-Fenster selbst (s. startFastbreak)
  const AUSBRUCH_TEMPO_MUL=1.55;    // Lauftempo des Ausbrechers; der uebrige Fastbreak bleibt beim bekannten 1,3x
  const AUSBRUCH_PASS_MUL=2;        // Passgewicht, solange sein Fenster laeuft — knapp unter dem bestehenden Roll-Bonus (3, s. offensterMitspieler), s. BALANCE unten
  const AUSBRUCH_PASS_ABSCHLAG=0.55;// wie stark der Ausbrecher MIT Ball seine eigene Passbereitschaft drosselt (er zieht durch, statt aufzubauen)
  const AUSBRUCH_SUCHT_PASS_MUL=0.2;// derselbe Gedanke eine Stufe frueher: er laesst eine Wurfgelegenheit im Ausbruch kaum noch fuer ein Zuspiel liegen
  // BALANCE DIESER DREI ZAHLEN — durchgemessen, nicht gewaehlt (messe-arena-einfluss.mjs
  // basketball 48, jeweils gegen den eingefrorenen Stand von origin/main mit 31,6 Pp):
  //   PASS_MUL 3 / ABSCHLAG 0,25 / SUCHT_PASS 0 (= harte Sperre)   37,7 Pp
  //   PASS_MUL 2 / ABSCHLAG 0,55 / SUCHT_PASS 0,2 (gewaehlt)       32,6 Pp
  // Der Unterschied sitzt genau da, wo die Kommentare in dieser Datei ihn immer wieder
  // verorten: in der Pass-LOTTERIE (offensterMitspieler) und in der Passbereitschaft, also
  // darin, WER den Ball bekommt — nicht in einem Erfolgswert. Die schaerfere Fassung nahm
  // dem Spielmacher-Kanal (AUFBAU/charisma) zu viel weg; die gewaehlte laesst den Ausbruch
  // sichtbar (Fastbreak-Wuerfe und Dunks steigen weiterhin deutlich, s. Commit-Text) und
  // liest speed mit 10,3 % bei Matrixvorgabe 10 — genauer als der Ausgangsstand mit 8,7 %.
  // MISMATCH_SPANNE — der Attributabstand, ab dem ein Mismatch VOLL zaehlt. Erster
  // Anlauf normierte auf 100 (also "0 bis maximal moeglicher Abstand"); nachgemessen war
  // das praktisch wirkungslos: in einer echten Paarung liegen die Rezeptwerte zweier
  // Spieler selten mehr als 10-25 Punkte auseinander, der Faktor blieb damit unter 0,25
  // und der Mann wurde in 0,6 % der Ticks verloren — nicht sichtbar, also keine Mechanik.
  // 40 Punkte Abstand sind ein GROSSER Unterschied (etwa der zwischen einem Spezialisten
  // und einem Mitlaeufer) und stehen jetzt fuer die volle Wirkung; darueber wird gedeckelt.
  const MISMATCH_SPANNE=40;
  const VERLIEREN_CD=1.3;           // Sekunden Sperre gegen staendiges Neuwuerfeln, Muster wie hilfeCd
  const VERLIEREN_FENSTER=0.6;      // so lange laeuft der Verteidiger noch zur LETZTEN gesehenen Position seines Mannes
  const VERLIEREN_K=0.70;           // Chance je Gelegenheit, linear im Beweglichkeits-Abstand
  const VERLIEREN_MAX=0.30;         // Deckel: auch der hoffnungslos unterlegene Verteidiger verliert ihn nicht bei jeder Gelegenheit
  const MISMATCH_TEMPO_ABZUG=0.22;  // wie viel vom 1,15x-Deckungsvorsprung der Beweglichkeits-Abstand hoechstens frisst
  const MISMATCH_TEMPO_MIN=0.95;    // Untergrenze: er faellt nicht hinter seinen Mann zurueck, er holt ihn nur nicht mehr ein
  const MISMATCH_WUCHT_SAG=0.45;     // wie stark der Wucht-Abstand den ohnehin vorhandenen Rueckzug (`sag`) aufweitet

  // ASSIST-FENSTER (Playmaker-Runde, s. passChance/frischerPassVon unten): wie lange nach
  // einem Zuspiel ein Abschluss noch als vom Passgeber vorbereitet gilt. Vorher gab es gar
  // kein Zeitfenster, sondern ein ENTSCHEIDUNGS-Fenster von genau eins: `frischerPassVon`
  // wurde bei der naechsten Ballaktion des Empfaengers gelesen UND sofort geleert — wer den
  // Ball annahm, einmal andribbelte und ERST DANN warf, brachte seinem Passgeber nie einen
  // Assist ein. Da `reevBall` nach der Annahme 0,25s betraegt und danach 0,4-1,2s je
  // Entscheidung, deckt 1,6s zuverlaessig die Annahme plus eine Zwischen-Entscheidung ab —
  // und bleibt zugleich innerhalb dessen, was real als Assist gilt (Abschluss unmittelbar
  // aus dem Zuspiel, ein bis zwei Dribblings). Laenger waere kein Assist mehr, sondern nur
  // noch "hat den Ball irgendwann mal beruehrt".
  const ASSIST_FENSTER=1.6;         // Sekunden Spielzeit, s. frischerPassBis
  // GIVE-AND-GO-SCHNEIDEN (Option B, docs/design/basketball-tempo-passing-diagnose-14-10.md
  // Abschnitt 6, 18.10.): "zu wenig Passspiel" einzeln geprueft (Abschnitt 3.2) fand jede
  // naheliegende Stellschraube bereits gebaut/gemessen/verworfen (passChance-Mittel,
  // Zonen-Anker, Schussuhr) — Option B ist der einzige dort NICHT versuchte Hebel: nach
  // einem erfolgreichen Zuspiel schneidet der Passgeber kurz zum Korb, statt sofort in
  // seinen Slot zurueckzulaufen. Exakt dasselbe Bewegungsziel wie das bestehende Roll-
  // Fenster (u.rollBis, s. bewegeSpielerLive) — bewusst ein ZWEITES Feld (u.cutBis) statt
  // desselben, weil der Ausloeser ein anderes Ereignis ist (abgeschlossener Pass statt
  // abgeschlossener Screen) und beide Fenster unabhaengig voneinander laufen/ablaufen
  // muessen (ein Spieler kann z.B. kurz nach einem Zuspiel noch zum Screen gerufen werden).
  // Dauer identisch zum bestehenden Roll-Fenster uebernommen (1,5s, s. "u.rollBis=fsT+1.5"
  // weiter unten) statt einer neuen Zahl — dieselbe Groessenordnung wie die anderen
  // Bewegungsfenster dieser Datei (Screen 1,2s, Ausbruch AUSBRUCH_FENSTER=3s). PLATZHALTER,
  // noch nicht gegen Alternativen durchgemessen (s. Bericht).
  const GIVE_AND_GO_CUT_DAUER=1.5;
  // Passgewicht-Bonus fuer den Schneider, solange sein Fenster laeuft — sonst ist das
  // Schneiden reine Optik ohne Wirkung auf das Passspiel, das die Beschwerde eigentlich
  // meint (s. offensterMitspieler unten). Identisch zum bestehenden Roll-Bonus (3), weil es
  // dieselbe Belohnungsfigur ist: "wer sich gerade frei in den Korbraum bewegt hat, ist eine
  // naheliegende Anspielstation".
  const GIVE_AND_GO_PASS_MUL=3;
  // Dribbel-Animation (Fables Animations-Runde, 25.08.): der gehaltene Ball sass bisher
  // auf fester Handhoehe (traeger.y+18, s. fsBall dort) — kein Auf-und-Ab, keine
  // Dribbel-Bewegung zu sehen. Kurze Recherche zum ueblichen Muster (gamedev.net/
  // GDC-Devlogs zu Footstep-/Bounce-Sync, 25.08.): der Standardweg ist NICHT ein
  // Wanduhr-Timer fuer den Sound, sondern ein Phasenwert aus derselben Formel, die auch
  // die Bewegung zeichnet — der Ton feuert exakt dort, wo die Y-Kurve von fallend auf
  // steigend dreht (Bodenkontakt). Genau das macht BK_DRIBBEL unten: EIN sin-Bogen pro
  // Periode, ueber denselben `dt` wie die restliche Simulation fortgeschrieben — damit
  // bleibt der Bodenkontakt-Frame exakt, egal ob bei 1x oder 4x Tempo (stepSim laeuft bei
  // hoeherem Tempo nur OEFTER mit demselben festen dt, s. loop()/ZEIT_DEHNUNG oben, nicht
  // mit groesserem dt) — ein Wanduhr-Timer wuerde bei 4x dagegen sofort auseinanderlaufen.
  const BK_DRIBBEL_PERIODE=0.5;     // Sekunden je Bodenkontakt — ~2 Dribbel/s, echtes Tempo
  const BK_DRIBBEL_AMPLITUDE=13;    // px, wie tief der Ball Richtung Boden eintaucht
  // Muss exakt den gezeichneten Ring treffen (bodenFeldspiel, korbX dort: 0,076/0,924) —
  // vorher stand hier 0,90/0,10, ein Opus-Review-Fund: jeder Wurf landete ~20px NEBEN
  // dem Ring, und genau dort blieb ein Fehlwurf als freier Ball liegen.
  //
  // KORB-ABSTAND ZUR GRUNDLINIE (Chris' Fund, 29.08., nachgemessen von Fable 03.09.): mit
  // 0,115/0,885 haengte der Korb 0,055*W (~68px) hinter der Grundlinie (grundX bei
  // 0,06/0,94) — fast am Freiwurfkreis. Die erste Korrektur (0,915/0,085) blieb noch
  // 0,025*W (~31px) zurueck; Fables Pixelmessung am echten Sprite (nicht nur der
  // Ring-Mitte, sondern der gezeichneten Brett-Ruecckante) zeigte dort weiterhin eine
  // 11px-Luecke zum Spielfeldrand UND keinen verbindenden Staender — der Korb wirkte,
  // als schwebe er frei im Feld statt an einer Wand zu haengen. 0,016*W (~21px, also
  // nochmal 11px naeher) schliesst die Luecke; der Staender unten (bodenFeldspiel)
  // schliesst den Rest optisch.
  // KORB_NAH_RADIUS/DREIER_RADIUS haengen relativ an korbX, nicht an einer absoluten
  // Position — die Verschiebung aendert nur die Optik, keine Distanz-Klassifizierung.
  // WO DAS ZIEL STEHT. Basketball haengt den Korb an die Grundlinie (W*0.924/0.076);
  // im Eishockey steht das Tor bewusst weiter im Feld, weil HINTER dem Tor gespielt wird
  // — das ist keine Kosmetik, sondern der Grund, warum ein Eishockeyfeld anders aussieht
  // als ein Basketballfeld. Real liegt die Torlinie 3,7 m von der Bande, also rund 4,5 %
  // der Feldlaenge; auf unserem Canvas sind das die 10 % unten, weil die Bande selbst
  // schon bei 4,5 % sitzt. Alles andere (Schussdistanz, Ballflug, gezeichnete Torlinie)
  // liest diese eine Funktion — getrennte Literale waren beim Basketballkorb schon
  // einmal die Ursache dafuer, dass der Wurf das gezeichnete Ziel verfehlte.
  // BASKETBALL-KORBLAGE (Benchmark-Runde 17.11., s. FELDSPIEL_ART.basketball.feld): der Ring
  // bleibt bei W*0,076 / W*0,924 (0,5 m vor der Grundlinie). FIBA saehe 1,575 m vor — die
  // PixelLab-Korbanlage (public/sprites/basketball/korb_*_hinten/vorne.png, Fable 17.11.) traegt
  // ihr Brett aber direkt am Mast, 35 px vor dem Sockel: bei 1,575 m stuende der Sockel 40 px im
  // Spielfeld. Alle LINIEN sind deshalb relativ zum RING FIBA-genau (Freiwurflinie 4,225 m vor
  // dem Ring, Dreier 6,75 m, No-Charge 1,25 m), nur der Abstand Ring-Grundlinie ist verkuerzt.
  // Als eigene Zeile, damit eine spaetere Anlage mit langem Ausleger ihn auf 1,575 m setzen kann.
  const BK_KORB_X_ANTEIL=0.076;
  // Zeichenmassstab der Korb-PNGs: 1,0 = Ring 59 px ueber dem Boden = 3,05 m bei ~19,5 px/m
  // Figurenhoehe (eine 1,95-m-Figur ist ~38 px hoch); freie Ringoeffnung 16 px, Ball 12 px.
  // Fables Vorschlag 1,25 (Ring 74 px, Ball 18 px) wirkt lesbarer, ist aber ~3,8 m hoch.
  const BK_KORB_SKALA=1.0;
  // FIBA-MASSE IN PX (Benchmark Basketball 17.11.) — Zeichnung (bodenFeldspiel,
  // zeichneKorbAnlage, scripts/baue-basketball-assets.py) und Freiwurf-Aufstellung lesen nur
  // diese Tabelle. Literale fuer die Leinwand 1240x470 (W/H existieren hier noch nicht, TDZ —
  // dieselbe Begruendung wie bei DREIER_RADIUS): laengs 1240*0,88/28 = 38,971 px/m, quer
  // 350/15 = 23,333 px/m. Hoehen im Figurenmassstab 19,5 px/m.
  const BK_FIBA=(()=>{
    const mx=1240*0.88/28, my=350/15, mz=19.5, ringVonGrund=(BK_KORB_X_ANTEIL-0.06)*1240;
    return {mx, my, mz, ringVonGrund,
      zoneTiefe:ringVonGrund+4.225*mx, zoneHalb:2.45*my,
      kreisRx:1.8*mx, kreisRy:1.8*my,
      noChargeRx:1.25*mx, noChargeRy:1.25*my,
      dreierRx:6.75*mx, dreierRy:6.75*my,
      eckeY:6.6*my, eckeLaengeX:Math.sqrt(6.75*6.75-6.6*6.6)*mx,
      // Rueckfall-Zeichnung (Primitive, falls die PNGs fehlen): Brett 0,375 m hinter dem Ring.
      brettVonGrund:ringVonGrund-0.375*mx, brettHalb:0.9*my,
      ringZ:59*BK_KORB_SKALA, brettUntenZ:56, brettObenZ:77,
      ringRx:10.5, ringRy:5, netzTiefe:15, ballD:12,
      staenderHinterGrund:0.65*mx, staenderZ:3.35*mz};
  })();
  // ANZEIGE-ZUSTAND DER KORBANLAGE (rein kosmetisch, nie von der Wertung gelesen): was der Ball
  // NACH dem Wurf sichtbar tut — durchs Netz fallen (Treffer) oder vom Ring abprallen (Fehlwurf).
  // Eigene Anzeige-Uhr, damit die Animation auch in Freiwurf-/Viertelpausen-Phasen weiterlaeuft,
  // in denen fsT steht.
  let bkNachlauf=null, bkAnzeigeUhr=0;
  // Ballhoehe ueber dem Boden (px) entlang eines Wurfs: aus Handhoehe (26) auf Ringhoehe, mit
  // Scheitel `scheitel` — so endet jeder Wurf GENAU im gezeichneten Ring, nicht auf dem Boden-
  // punkt darunter (Chris: "es muss dafuer gesorgt werden dass ein treffer auch im korb landet").
  const bkBogenZ=(phase,scheitel)=>26+(BK_FIBA.ringZ-26)*phase+Math.sin(phase*Math.PI)*scheitel;
  const korbXVon=(side)=>feldspielDisc==="hockey"
    ?(side===0?W*0.90:W*0.10)
    :feldspielDisc==="basketball"
    ?(side===0?W*(1-BK_KORB_X_ANTEIL):W*BK_KORB_X_ANTEIL)
    :(side===0?W*0.924:W*0.076);

  // ===================================================================================
  // SPACING-MODUL — Positionstreue fuer die Ballsportarten (17.11., Chris: "spieler brauchen
  // mehr positionstreue und nicht alle nur dem puck/ball hinterher, niemand steht mal separat
  // und ist frei fuer einen pass etc — da brauchen wir nen generellen fix").
  // Doku: docs/design/spacing-modul-17-11.md. Erste Anwendung: Basketball. Hockey/Football
  // schliessen an, indem sie in FELDSPIEL_ART[d] einen `feld`- und/oder `spacing`-Block
  // eintragen — ohne Block liefern alle Funktionen hier das alte Verhalten (Massstab 1,
  // keine Jaeger-Auswahl, kein Mitspielerabstand), zeichengleich.
  //
  // Vier Bausteine:
  //   1. FELD-METRIK   feldLogikDist/feldVersatz: die Spiellogik rechnet in "Logik-px", das
  //                    Feld ist massstabsgetreu gezeichnet; die Skala verbindet beides, damit
  //                    Dreierlinie, Slots und Wurfdistanz GENAU auf den gezeichneten Linien
  //                    liegen (gezeigt = gebucht).
  //   2. JAEGER        spacingJaeger: einem freien Ball laufen je Team nur die `jaegerJeSeite`
  //                    Naechsten nach; alle anderen bleiben in ihrer Rolle (Slot/Deckung).
  //   3. MITSPIELER-   spacingMitspielerZiel: ein Laufziel im Angriff ohne Ball haelt
  //      ABSTAND       `mitspielerMin` Logik-px zu jedem Mitspieler — Anspielstationen entstehen,
  //                    weil niemand neben dem anderen parkt.
  //   4. RUECKLAUF     spacingRuecklauf: wer beim Fehlwurf nicht jagt, sichert nach hinten ab.
  // Heimatpositionen/Rollen je Slot liefern weiter SLOTS/SLOTS_HOCKEY/SLOTS_FOOTBALL
  // (zuordneSlots) — das Modul legt sie nur in den echten Feldmassstab.
  // ===================================================================================
  const feldArtLive=()=>(typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[feldspielDisc])||null;
  const feldSkala=()=>{ const a=feldArtLive(); return a&&a.feld?a.feld.skala:null; };
  const spacingVon=()=>{ const a=feldArtLive(); return a&&a.spacing?a.spacing:null; };
  // Abstand in Logik-px (ohne Feld-Block: gewoehnlicher Bildschirmabstand).
  function feldLogikDist(a,b){
    const s=feldSkala();
    return s?Math.hypot((a.x-b.x)/s.x,(a.y-b.y)/s.y):Math.hypot(a.x-b.x,a.y-b.y);
  }
  // Versatz in Logik-px -> Bildschirm-px.
  function feldVersatz(dxL,dyL){
    const s=feldSkala();
    return s?{x:dxL*s.x,y:dyL*s.y}:{x:dxL,y:dyL};
  }
  // FELD-GRENZE: Laufziel auf das gezeichnete Feld begrenzen (ohne `feld.grenze`: unveraendert).
  function feldGrenze(zx,zy){
    const a=feldArtLive(), g=a&&a.feld&&a.feld.grenze; if(!g)return null;
    return {x:Math.max(W*g.laengs[0]+g.rand,Math.min(W*g.laengs[1]-g.rand,zx)),
            y:Math.max(H/2-g.querHalb+g.rand,Math.min(H/2+g.querHalb-g.rand,zy))};
  }
  // Querablage zur Korbachse in Logik-px (fuer die Ecken-Dreier-Regel).
  function feldLogikDy(p){ const s=feldSkala(); return (p.y-H/2)/(s?s.y:1); }
  // Laufgeschwindigkeit im Feldmassstab: ein groesseres, echtes Feld braucht ein hoeheres
  // Bildschirmtempo, damit Ballbesitze nicht laenger werden (gleiche Zahl Ereignisse je Spiel).
  const feldTempoSkala=()=>{ const a=feldArtLive(); return a&&a.feld&&a.feld.tempo?a.feld.tempo:1; };
  // JAEGER: je Team die `jaegerJeSeite` Naechsten zum freien Ball (Logik-Abstand, innerhalb
  // `jaegerRadius`), Torhueter und Strafbank ausgenommen. null = Modul aus (alte Regel).
  function spacingJaeger(ball){
    const sp=spacingVon(); if(!sp||!ball)return null;
    const menge=new Set();
    for(const team of FSTEAM){
      const kand=team.filter(u=>!stehtImTor(u)&&aufDemEis(u))
        .map(u=>({u,d:feldLogikDist(u,ball)})).filter(e=>e.d<sp.jaegerRadius)
        .sort((a,b)=>a.d-b.d).slice(0,sp.jaegerJeSeite);
      for(const e of kand)menge.add(e.u);
    }
    // Liegt der Ball ausserhalb jedes Jaeger-Radius, geht wenigstens der Naechste insgesamt
    // hin — sonst bliebe er liegen.
    if(!menge.size){
      let best=null,bd=Infinity;
      for(const team of FSTEAM)for(const u of team){
        if(stehtImTor(u)||!aufDemEis(u))continue;
        const d=feldLogikDist(u,ball); if(d<bd){bd=d;best=u;}
      }
      if(best)menge.add(best);
    }
    return menge;
  }
  // MITSPIELER-ABSTAND: schiebt ein Laufziel (zx,zy) aus dem `mitspielerMin`-Kreis jedes
  // Mitspielers (aktuelle Position) heraus, in Logik-Koordinaten, dann zurueck in px.
  function spacingMitspielerZiel(u,zx,zy){
    const sp=spacingVon(); if(!sp||!sp.mitspielerMin)return {x:zx,y:zy};
    const s=feldSkala()||{x:1,y:1};
    let px=0, py=0;
    for(const m of FSTEAM[u.side]){
      if(m===u||stehtImTor(m)||!aufDemEis(m))continue;
      const dx=(zx-m.x)/s.x, dy=(zy-m.y)/s.y, d=Math.hypot(dx,dy)||0.01;
      if(d<sp.mitspielerMin){ const f=(sp.mitspielerMin-d)/d; px+=dx*f; py+=dy*f; }
    }
    let rx=zx+px*s.x*sp.mitspielerStaerke, ry=zy+py*s.y*sp.mitspielerStaerke;
    // Keine eigene Begrenzung hier: das Spielfeld haelt die FELD-GRENZE (feldGrenze, Parameter
    // FELDSPIEL_ART.basketball.feld.grenze) am Ende der Zielrechnung fuer JEDES Laufziel. Die
    // Ziel-Begrenzung aus dem Review-Fix #1562 (nur Spacing-Ziele, 12 px Rand) ist beim Zusammen-
    // fuehren mit Runde 2 entfallen: allein liess sie 4 792 von 3,27 Mio. Proben ausserhalb
    // (Laufweg-/Abstossungsziele), s. docs/design/benchmark-basketball-17-11.md Abschnitt 7.9.
    return {x:rx, y:ry};
  }
  // RUECKLAUF: Laufziel eines Nicht-Jaegers der werfenden Seite Richtung Mittellinie ziehen.
  function spacingRuecklauf(zx){
    const sp=spacingVon(); if(!sp||!sp.ruecklauf)return zx;
    return zx+(W/2-zx)*sp.ruecklauf;
  }
  // ===================================================================================
  // LAUFWEG-MODUL — Laufwege mit Absicht (Benchmark Basketball Runde 2, 17.11.,
  // docs/design/benchmark-basketball-17-11.md Abschnitt 7, docs/design/spacing-modul-17-11.md
  // Abschnitt 6). Das SPACING-MODUL oben sorgt dafuer, dass niemand klumpt; dieses Modul gibt
  // den Laufwegen eine erkennbare ABSICHT: Center am Block, Post-up, Deny + Backdoor-Cut,
  // Pick-and-Roll / Pick-and-Pop als Formation, Ausboxen beim Wurf, Fast-Break-Lanes, Help-
  // Rotation, Tempowechsel (Zoegern/Antritt statt Dauerlauf). Parameter je Disziplin in
  // FELDSPIEL_ART[d].laufwege — ohne Block liefert jede Funktion `null` bzw. das alte Ziel,
  // die Aufrufstellen bleiben dann zeichengleich (Hockey/Football unberuehrt).
  //
  // Zustand NICHT an den Spielerobjekten (CLAUDE.md, Fingerabdruck): eine WeakMap je Spieler,
  // mit Spiel-Generation, damit ein neues bauFeldspiel() nie alten Zustand erbt.
  // Zaehler (lwZaehler) sind reine Sonde (window.__arena.diagSpielzuege), keine Formel liest sie.
  // ===================================================================================
  const laufwegeVon=()=>{ const a=feldArtLive(); return a&&a.laufwege?a.laufwege:null; };
  const LW_ZUST=new WeakMap();
  let lwGen=0, lwZaehler={}, lwBesitzNr=0;
  function lwZ(u){
    let z=LW_ZUST.get(u);
    if(!z||z.gen!==lwGen){
      z={gen:lwGen,art:null,bis:0,cd:0,denySeit:null,deny:false,boxt:false,rot:false,
         postSeit:null,pnrFuer:null,ballSeit:null,denyBesitz:-1,ueberspieltBis:0,rollZaehlt:0,cutZaehlt:0,rotZaehlt:0,wurfArt:null,wurfT:-9};
      LW_ZUST.set(u,z);
    }
    return z;
  }
  function lwNeuesSpiel(){ lwGen++; lwZaehler={}; lwBesitzNr=0; }
  function lwZaehle(k,n){ lwZaehler[k]=(lwZaehler[k]||0)+(n==null?1:n); }
  // Logik-Punkt relativ zum Korb (radius laengs, quer) -> Bildschirm.
  function lwKorbPunkt(korbX,side,laengsL,querL){
    const v=feldVersatz((side===0?-1:1)*laengsL,querL);
    return {x:korbX+v.x,y:H/2+v.y};
  }
  // TEMPOWECHSEL (Ballfuehrer): Zoegern -> Antritt -> Reisetempo, je Ballbesitz phasenversetzt
  // nach Spieler-id. Mittel ueber eine Periode ~1,0 (kein Netto-Tempogewinn), sichtbar als
  // Rhythmus statt Dauerlauf.
  function lwTempoBall(u,lw){
    const T=lw.tempo, p=((fsLive.angriffSeit+u.id*0.37)%T.periode)/T.periode;
    return p<T.zoegernAnteil?T.zoegern:p<T.zoegernAnteil+T.antrittAnteil?T.antritt:1;
  }
  // BALLFUEHRER: Post-up, Nutzung eines gestellten Blocks (Pick-and-Roll), Tempowechsel.
  function lwBallfuehrer(u,zx,zy,korbX,lw){
    const z=lwZ(u);
    const zumKorb=feldLogikDist(u,{x:korbX,y:H/2});
    const innen=u.slotIdx===0||(u.SCHUSS_NAH-u.SCHUSS_FERN)>=lw.postUp.profil;
    if(lw.postUp&&innen&&zumKorb<lw.postUp.radius&&zumKorb>lw.postUp.innen){
      if(z.postSeit==null){ z.postSeit=fsT; lwZaehle("postUps"); }
      z.art="postup";
      return {x:korbX,y:H/2,tempo:lw.postUp.tempo};
    }
    z.postSeit=null;
    const screener=FSTEAM[u.side].find(s=>s.screent&&s.screent.fuer===u&&fsT<s.screent.bis);
    const decker=FSTEAM[1-u.side].find(v=>v.deckt===u);
    if(lw.pickRoll&&screener&&decker&&zumKorb<lw.pickRoll.halbfeld&&dist(screener,decker)<lw.pickRoll.gestellt){
      if(z.pnrFuer!==screener.screent){ z.pnrFuer=screener.screent; lwZaehle("pickNutzung"); }
      // Um den Block herum: auf die vom Decker abgewandte Seite des Screeners, Richtung Korb.
      const ax=screener.x-decker.x, ay=screener.y-decker.y, al=Math.hypot(ax,ay)||1;
      const k=lwKorbPunkt(korbX,u.side,0,0), kx=k.x-screener.x, ky=k.y-screener.y, kl=Math.hypot(kx,ky)||1;
      z.art="pnr";
      return {x:screener.x+ax/al*lw.pickRoll.umlauf+kx/kl*lw.pickRoll.umlauf,
              y:screener.y+ay/al*lw.pickRoll.umlauf+ky/kl*lw.pickRoll.umlauf,tempo:lw.pickRoll.antritt};
    }
    z.art=null;
    const weg=Math.hypot(zx-u.x,zy-u.y);
    return {x:zx,y:zy,tempo:lw.tempo.periode&&weg>lw.tempo.abWeg?lwTempoBall(u,lw):1};
  }
  // ANGREIFER OHNE BALL (Halbfeld): Center am Block der Ballseite, Backdoor-Cut gegen einen
  // ueberspielenden Decker, Joggen statt Sprinten in der Naehe des eigenen Spots.
  // Rueckgabe {x,y,tempo} oder null (= Slotziel bleibt).
  function lwAngreifer(u,bx,by,korbX,lw){
    const z=lwZ(u);
    const traeger=fsLive.ball.traeger;
    if(z.art==="backdoor"&&fsT<z.bis){
      const quer=Math.sign(u.y-H/2)||1;
      const p=lwKorbPunkt(korbX,u.side,lw.backdoor.ziel,quer*lw.backdoor.zielQuer);
      return {x:p.x,y:p.y,tempo:lw.backdoor.sprint};
    }
    if(z.art==="backdoor"){ z.art=null; z.cd=fsT+lw.backdoor.cd; }
    if(traeger&&traeger.side===u.side&&traeger!==u){
      const decker=FSTEAM[1-u.side].find(v=>v.deckt===u);
      const dz=decker?lwZ(decker):null;
      if(lw.backdoor&&dz&&dz.deny&&dz.denySeit!=null&&fsT-dz.denySeit>=lw.backdoor.reaktion&&fsT>=z.cd&&u.slotIdx!==0){
        z.cd=fsT+lw.backdoor.pruefCd;
        const chance=Math.min(lw.backdoor.chanceMax,Math.max(lw.backdoor.chanceMin,
          lw.backdoor.chanceBasis+(u.TECHNIK-50)*lw.backdoor.chanceK));
        if(rr()<chance){
          z.art="backdoor"; z.bis=fsT+lw.backdoor.dauer; lwZaehle("backdoorCuts");
          dz.denySeit=null; dz.ueberspieltBis=fsT+lw.backdoor.deckerZoegern;
        }
      }
      if(lw.postBlock&&u.slotIdx===0){
        // Center: Block-zu-Block auf der Ballseite (unter dem Korb, nicht an der Freiwurflinie).
        const seite=Math.sign(traeger.y-H/2)||(u.id%2?1:-1);
        const p=lwKorbPunkt(korbX,u.side,lw.postBlock.laengs,seite*lw.postBlock.quer);
        return {x:p.x,y:p.y,tempo:Math.hypot(p.x-u.x,p.y-u.y)<lw.tempo.joggenNah?lw.tempo.joggen:1};
      }
    }
    return lw.tempo.joggen&&Math.hypot(bx-u.x,by-u.y)<lw.tempo.joggenNah?{x:bx,y:by,tempo:lw.tempo.joggen}:null;
  }
  // FAST-BREAK-LANES: die zwei Sprinter fuellen die Aussenbahnen, der Rest trabt hinterher.
  function lwFastbreakLane(u,korbX,lw,istSprinter){
    if(!istSprinter||!lw.fastbreak)return null;
    const tr=fsLive.ball.traeger;
    const quer=(tr?Math.sign(u.y-tr.y):0)||(u.id%2?1:-1);
    return lwKorbPunkt(korbX,u.side,lw.fastbreak.tief,quer*lw.fastbreak.quer);
  }
  // VERTEIDIGER: Ausboxen beim Wurf/Abpraller, Deny eine Passstation vom Ball, Help-Rotation.
  // Rueckgabe {x,y,tempo} oder null (= Manndeckung wie bisher).
  function lwVerteidiger(u,eigenerKorbX,lw,jaeger){
    const z=lwZ(u), man=u.deckt;
    z.boxt=false; z.rot=false;
    if(!man)return null;
    const flug=fsLive.ball.flug;
    const wurfInDerLuft=flug&&(flug.art==="wurf"||flug.art==="alley")&&flug.schuetze&&flug.schuetze.side!==u.side;
    const abpraller=fsLive.ball.frei&&fsLive.ball.frei.vonSeite!==u.side&&!(jaeger&&jaeger.has(u));
    if(lw.ausboxen&&(wurfInDerLuft||abpraller)){
      const kx=eigenerKorbX-man.x, ky=H/2-man.y, kl=Math.hypot(kx,ky)||1;
      z.boxt=true; z.deny=false; z.denySeit=null;
      return {x:man.x+kx/kl*lw.ausboxen.abstand,y:man.y+ky/kl*lw.ausboxen.abstand,tempo:lw.ausboxen.tempo};
    }
    const tr=fsLive.ball.traeger;
    if(!tr||tr.side===u.side){ z.deny=false; z.denySeit=null; return null; }
    // HELP-ROTATION: hilft ein Mitspieler am Ball, rueckt der naechste freie Verteidiger auf
    // dessen Mann zwischen ihn und den Korb (X-out light).
    const helfer=FSTEAM[u.side].find(h=>h!==u&&h.hilfeBis&&fsT<h.hilfeBis&&h.deckt&&h.deckt!==tr);
    if(lw.rotation&&helfer&&u.deckt!==tr){
      const offen=helfer.deckt;
      let naechster=null, nd=Infinity;
      for(const v of FSTEAM[u.side]){
        if(v===helfer||v.deckt===tr||(v.hilfeBis&&fsT<v.hilfeBis))continue;
        const d=dist(v,offen); if(d<nd){nd=d;naechster=v;}
      }
      if(naechster===u&&nd<lw.rotation.reichweite){
        if(z.rotZaehlt!==helfer.hilfeBis){ z.rotZaehlt=helfer.hilfeBis; lwZaehle("rotationen"); }
        z.rot=true;
        const kx=eigenerKorbX-offen.x, ky=H/2-offen.y;
        return {x:offen.x+kx*lw.rotation.anteil,y:offen.y+ky*lw.rotation.anteil,tempo:lw.rotation.tempo};
      }
    }
    // DENY: steht mein Mann eine Passstation vom Ball (Fluegel/Ecke), ueberspiele ich die
    // Passlinie — jeder zweite Ballbesitz (gerade/ungerade Spieler-id), nie gegen den Center.
    const passWeit=feldLogikDist(man,tr);
    const ueberspielt=fsT<(z.ueberspieltBis||0);
    // Hysterese: wer schon ueberspielt, bleibt dabei, bis sein Mann 25 % weiter weg ist
    // (sonst flackert die Deny-Stellung bei jedem Dribbling an der Grenze).
    const grenze=lw.deny.passWeit*(z.deny?1.25:1);
    if(lw.deny&&!ueberspielt&&man.slotIdx!==0&&passWeit<grenze&&((u.id+lwBesitzNr)%2===0)){
      if(!z.deny){ z.deny=true; z.denySeit=fsT; if(z.denyBesitz!==lwBesitzNr){ z.denyBesitz=lwBesitzNr; lwZaehle("denies"); } }
      const dx=tr.x-man.x, dy=tr.y-man.y, dl=Math.hypot(dx,dy)||1;
      return {x:man.x+dx/dl*lw.deny.versatz,y:man.y+dy/dl*lw.deny.versatz,tempo:1.1};
    }
    z.deny=false; z.denySeit=null;
    if(ueberspielt&&lw.backdoor){ const kx=eigenerKorbX-man.x; return {x:man.x+Math.sign(kx)*10,y:man.y,tempo:lw.backdoor.deckerTempo}; }
    return null;
  }
  // CRASH: waehrend ein eigener Wurf fliegt, gehen die zwei korbnaechsten Mitspieler zum
  // Abpraller-Raum (Offensiv-Rebound), die anderen bleiben/sichern (SPACING Ruecklauf).
  function lwCrash(u,korbX,lw){
    const flug=fsLive.ball.flug;
    if(!lw.crash)return null;
    if(!flug||!(flug.art==="wurf"||flug.art==="alley")||!flug.schuetze||flug.schuetze.side!==u.side||flug.schuetze===u)return null;
    const k={x:korbX,y:H/2};
    const nah=FSTEAM[u.side].filter(m=>m!==flug.schuetze&&!stehtImTor(m))
      .sort((a,b)=>feldLogikDist(a,k)-feldLogikDist(b,k)).slice(0,lw.crash.anzahl);
    if(nah.indexOf(u)<0)return null;
    const quer=(Math.sign(u.y-H/2)||1)*lw.crash.quer;
    return lwKorbPunkt(korbX,u.side,lw.crash.laengs,quer);
  }
  // PASS-ART (reine Anzeige + Sonde): Lob zum Cutter/Abroller am Korb, Bodenpass, wenn ein
  // Verteidiger nahe der Passlinie steht, sonst Brustpass. Bestimmt aus der Geometrie beim
  // Abspiel, kein Zufall, keine Formel liest es.
  const LW_PASS=new WeakMap();
  function lwPassArtBestimmen(flug,von,nach,minD){
    const nz=lwZ(nach), lw0=laufwegeVon();
    const amKorb=feldLogikDist(nach,{x:korbXVon(nach.side),y:H/2})<KORB_NAH_RADIUS;
    const schneidet=nz.art==="backdoor"||(nach.cutBis||0)>fsT||(nach.rollBis||0)>fsT;
    const art=(schneidet&&amKorb)||(amKorb&&minD<lw0.passArt.lobNah)?"lob":minD<lw0.passArt.bodenNah?"bodenpass":"brustpass";
    LW_PASS.set(flug,art); lwZaehle("pass_"+art);
    return art;
  }
  // WURF-ABSICHT (reine Anzeige + Sonde): Spot-up (gefangen und sofort hoch), Drive (mit Tempo
  // zum Ring), Pull-up (aus dem Dribbling gestoppt), Post-up (mit dem Ruecken zum Korb).
  function lwWurfAbsicht(schuetze,tier,zug){
    const z=lwZ(schuetze);
    const tempo=Math.hypot(schuetze.vx||0,schuetze.vy||0);
    const art=zug?"alleyoop":z.art==="postup"?"postup":(tier==="dunk"||tier==="nah")&&tempo>1.5?"drive"
      :fsT-(z.ballSeit==null?-9:z.ballSeit)<laufwegeVon().wurfAbsicht.spotupFenster?"spotup":"pullup";
    z.wurfArt=art; z.wurfT=bkAnzeigeUhr; lwZaehle("wurf_"+art);
    return art;
  }
  // ---- Anzeige der Laufwege (liest nur, schreibt nichts, das eine Formel liest) ----
  // Ballhoehe je Pass-Art: Brustpass flach, Bodenpass mit Aufsetzer bei 55 %, Lob im Bogen.
  function lwPassZ(art,phase){
    if(art==="lob")return 26+Math.sin(phase*Math.PI)*58;
    if(art==="bodenpass"){ const k=0.55; return phase<k?26*(1-phase/k)+2:2+24*Math.sin((phase-k)/(1-k)*Math.PI/2); }
    return 24;
  }
  const LW_WURF_LABEL={spotup:"SPOT-UP",pullup:"PULL-UP",drive:"DRIVE",postup:"POST-UP",alleyoop:"ALLEY-OOP"};
  const LW_WURF_DAUER=0.75;
  // Figur mit Haltung zeichnen: Wurf-Absicht als Sprung (Squash/Stretch, Hoehe, Vorlage),
  // Post-up mit dem Ruecken zum Korb, Ausboxen geduckt mit Blick auf den Mann. Nur ctx-
  // Transformationen und eine kurzzeitig gedrehte Blickrichtung (vx/vy werden sofort
  // zurueckgesetzt), kein neues Animationsblatt (CLAUDE.md: neue PixelLab-Animationen gesperrt).
  function lwZeichneFigur(u,x,y){
    const z=lwZ(u), fussY=y+19;
    let sx=1, sy=1, dx=0, dy=0, vxAlt=u.vx, vyAlt=u.vy, blickTausch=false;
    const tw=bkAnzeigeUhr-z.wurfT;
    if(z.wurfArt&&tw>=0&&tw<LW_WURF_DAUER){
      const p=tw/LW_WURF_DAUER, sprung=Math.sin(Math.min(1,Math.max(0,(p-0.12)/0.88))*Math.PI);
      const zumKorb=Math.sign(korbXVon(u.side)-u.x)||1;
      if(p<0.12){ sx=1.08; sy=0.88; } else { sx=1-0.05*sprung; sy=1+0.07*sprung; }
      if(z.wurfArt==="spotup")dy=-12*sprung;
      else if(z.wurfArt==="pullup")dy=-16*sprung;
      else if(z.wurfArt==="drive"){ dy=-20*sprung; dx=zumKorb*10*p; sy+=0.04*sprung; }
      else if(z.wurfArt==="postup"){ dy=-11*sprung; dx=-zumKorb*7*p; }
    }
    if(u.hatBall&&z.art==="postup"){ u.vx=-(u.vx||0)||-(Math.sign(korbXVon(u.side)-u.x)||1); u.vy=-(u.vy||0); blickTausch=true; sx*=1.03; sy*=0.95; }
    else if(z.boxt&&u.deckt){ u.vx=(Math.sign(u.deckt.x-u.x)||1)*3; u.vy=0; blickTausch=true; sx*=1.07; sy*=0.9; }
    ctx.save();
    if(sx!==1||sy!==1||dx||dy){ ctx.translate(x+dx,fussY+dy); ctx.scale(sx,sy); ctx.translate(-x,-fussY); }
    zeichneSprite(ctx,u,x,y,true);
    ctx.restore();
    if(blickTausch){ u.vx=vxAlt; u.vy=vyAlt; }
    if(z.wurfArt&&tw>=0&&tw<LW_WURF_DAUER&&LW_WURF_LABEL[z.wurfArt]){
      ctx.save(); ctx.globalAlpha=Math.max(0,1-tw/LW_WURF_DAUER)*0.85;
      ctx.font="700 10px system-ui,sans-serif"; ctx.textAlign="center";
      ctx.fillStyle="rgba(0,0,0,.55)"; ctx.fillText(LW_WURF_LABEL[z.wurfArt],x+1,fussY+15);
      ctx.fillStyle="#fff"; ctx.fillText(LW_WURF_LABEL[z.wurfArt],x,fussY+14);
      ctx.restore();
    }
  }
  // Spielzug-Zeichen am Boden (Taktiktafel-Stil): gestrichelter Pfeil fuer Cuts (Backdoor,
  // Give-and-Go, Roll/Pop, Fast-Break-Lane, Post-up), ein Balken fuer den gestellten Block.
  function lwZeichneBoden(){
    const lw=laufwegeVon(); if(!lw||!fsLive||fsLive.phase!=="laufend")return;
    const pfeil=(u,farbe,alpha,txt)=>{
      const tx=u._zielHomeX, ty=u._zielHomeY; if(tx==null)return;
      const x0=u.x+(u._zvx||0), y0=u.y+(u._zvy||0)+19, x1=tx, y1=ty+19;
      const l=Math.hypot(x1-x0,y1-y0); if(l<26)return;
      const ux=(x1-x0)/l, uy=(y1-y0)/l;
      ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle=farbe; ctx.fillStyle=farbe; ctx.lineWidth=2;
      ctx.setLineDash([6,5]); ctx.beginPath(); ctx.moveTo(x0+ux*14,y0+uy*14); ctx.lineTo(x1-ux*8,y1-uy*8); ctx.stroke();
      ctx.setLineDash([]); ctx.beginPath(); ctx.moveTo(x1,y1); ctx.lineTo(x1-ux*9-uy*5,y1-uy*9+ux*5); ctx.lineTo(x1-ux*9+uy*5,y1-uy*9-ux*5); ctx.closePath(); ctx.fill();
      if(txt){ ctx.globalAlpha=alpha*1.4; ctx.font="700 9px system-ui,sans-serif"; ctx.textAlign="center";
        ctx.fillStyle="rgba(0,0,0,.5)"; ctx.fillText(txt,(x0+x1)/2+1,(y0+y1)/2-3);
        ctx.fillStyle="#fff"; ctx.fillText(txt,(x0+x1)/2,(y0+y1)/2-4); }
      ctx.restore();
    };
    const fb=fsLive.fastbreak&&fsT<fsLive.fastbreak.bis?fsLive.fastbreak:null;
    for(const team of FSTEAM)for(const u of team){
      const c=u.side===0?css("--home"):css("--away"), z=lwZ(u);
      if(z.art==="backdoor"&&fsT<z.bis)pfeil(u,c,0.75,"BACKDOOR");
      else if(u.rollBis>fsT)pfeil(u,c,0.6,(u.SCHUSS_FERN-u.SCHUSS_NAH)>=(lw.pickRoll?lw.pickRoll.popProfil:99)?"POP":"ROLL");
      else if(u.cutBis>fsT&&!u.hatBall)pfeil(u,c,0.4,null);
      else if(fb&&fb.seite===u.side&&!u.hatBall&&Math.hypot(u.vx||0,u.vy||0)>2)pfeil(u,c,0.35,null);
      else if(u.hatBall&&z.art==="postup")pfeil(u,c,0.45,"POST-UP");
    }
  }
  // Ueber den Figuren: der gestellte Block (PICK) — am Boden verdeckte ihn der Screener selbst.
  function lwZeichneOben(){
    const lw=laufwegeVon(); if(!lw||!fsLive||fsLive.phase!=="laufend")return;
    for(const team of FSTEAM)for(const u of team){
      if(u.screent&&fsT<u.screent.bis){
        const bf=u.screent.fuer, d=FSTEAM[1-bf.side].find(v=>v.deckt===bf);
        if(d&&dist(u,d)<(lw.pickRoll?lw.pickRoll.gestellt:34)){
          const ax=d.x-bf.x, ay=d.y-bf.y, al=Math.hypot(ax,ay)||1, nx=-ay/al, ny=ax/al;
          const bx=u.x+(u._zvx||0), by=u.y+(u._zvy||0)+19;
          const c=u.side===0?css("--home"):css("--away");
          ctx.save(); ctx.globalAlpha=0.85; ctx.lineCap="round";
          ctx.strokeStyle="rgba(0,0,0,.55)"; ctx.lineWidth=7;
          ctx.beginPath(); ctx.moveTo(bx-nx*15,by-8-ny*15*0.6); ctx.lineTo(bx+nx*15,by-8+ny*15*0.6); ctx.stroke();
          ctx.strokeStyle=c; ctx.lineWidth=4;
          ctx.beginPath(); ctx.moveTo(bx-nx*15,by-8-ny*15*0.6); ctx.lineTo(bx+nx*15,by-8+ny*15*0.6); ctx.stroke();
          ctx.font="800 10px system-ui,sans-serif"; ctx.textAlign="center";
          ctx.fillStyle="rgba(0,0,0,.6)"; ctx.fillText("PICK",bx+1,by+7); ctx.fillStyle="#fff"; ctx.fillText("PICK",bx,by+6); ctx.restore();
        }
      }
    }
  }
  // HANDPUNKTE FUER DEN GETRAGENEN BALL (Chris, 03.09.: "die Spieler den tragen mit den
  // Animationen"). Reine Uebernahme der Messung aus docs/design/sprite-handpunkte.md
  // (Profil-Laufbilder, Spalten 0-8 = ANIBILDER.walk, Zellen-Pixel mit Fusspunkt bei
  // (32,46)) — nur die "vordere Hand" (in Bewegungsrichtung), das reicht fuer einen
  // einhaendig getragenen Ball. Spalten ohne eigene Handkontur (0-2, 7-8) tragen dort
  // schon die im Dokument empfohlene Interpolation, keine eigene Messung.
  const BK_HAND_LINKS=[[24,46],[24,46],[24,46],[25,36],[22,45],[20,45],[23,45],[24,44],[24,44]];
  const BK_HAND_RECHTS=[[40,46],[40,46],[40,46],[38,36],[41,45],[43,45],[40,45],[40,44],[40,44]];
  // NACHTRAG 26.09. (Ball-Pose-Fix, Bewegungs-Audit + Fable-Recherche Abschnitt 2.3, Weg
  // A): die Handpunkte oben decken nur "links"/"rechts" (Profil) ab — "hinten"/"vorn"
  // fielen bisher auf einen ungemessenen Festwert ([44,47], nie eigens vermessen, nur von
  // HOCKEY_HAND uebernommen) zurueck, der Bild fuer Bild GLEICH blieb: der Ball klebte in
  // diesen beiden Blickrichtungen sichtbar unbewegt am Rumpf statt mit dem Laufzyklus zu
  // schwingen (Sichtbeleg: renderProbe-Serie im Scratchpad dieser Runde, Charakter "vorn"/
  // "hinten" zeigte den Ball praktisch mittig ueber dem Torso ueberlappend, waehrend
  // "links"/"rechts" mit den vermessenen Werten oben bereits sauber neben dem Koerper
  // sitzt — s. PR-Beschreibung fuer die Vergleichsbilder). Per Pixelscan derselben
  // Guertelband-Methode wie HOCKEY_HAND/BK_HAND_LINKS/-RECHTS neu vermessen
  // (scripts/messe-basketball-dribbel-handpunkt.mjs, y-Band 28..54 statt 44..50, weil der
  // Ausschlag bei Spalte 3 sonst abgeschnitten wird — derselbe Spalte-3-Ausschlag, den
  // BK_HAND_LINKS/-RECHTS an dieser Stelle mit y=36 schon zeigen). In Front-/Ruecken-
  // ansicht bewegt sich nur die X-Koordinate spuerbar (± 1 px, Spalte 3 macht die
  // erwartete Ausnahme); Y bleibt bewusst ungenutzt wie bei BK_HAND_LINKS/-RECHTS auch
  // (nur hp[0] geht unten in handOffX ein, s. dort) — der Baukasten-Torso in Front-/
  // Ruecken-Projektion zeigt keinen zweiten, separat messbaren Hoehen-Freiheitsgrad.
  const BK_HAND_HINTEN=[[48,38],[48,38],[48,38],[47,36],[48,38],[48,38],[48,39],[48,40],[48,39]];
  const BK_HAND_VORN=[[48,38],[48,38],[48,38],[48,39],[48,38],[48,38],[48,39],[47,38],[48,39]];

  // AUFGABE 3 (Chris' Wunsch: "Positionen unterschiedliche Gewichtungen ... eine
  // Scoring-Maschine oder ein Rebound-Monster bauen, wenn der richtige Spieler da
  // reinkommt"): ein kleiner, basketball-spezifischer Modifier je Slot auf die SUB-SKILLS
  // selbst — nicht auf `eig`/engP wie slotAufschlag oben, das bleibt unveraendert und
  // unabhaengig davon bestehen. Verschiebt nur, WESSEN Attribute in einem Slot mehr
  // zaehlen, nicht WELCHE der neun fuer Basketball erlaubten Attribute insgesamt benutzt
  // werden. Groessenordnung bewusst klein gegenueber slotAufschlag (dort +-8,5 auf den
  // GESAMTwert, SLOT_PROFILE_MODIFIER_SCALE): hier +-1 bis +-4 auf einen einzelnen
  // Sub-Skill, weil es zusaetzlich zum bestehenden engP/breitP-Zuschlag kommt, statt ihn
  // zu ersetzen. rimpressure (Center/Pivot-artig, attackiert laut Slot-Text den Ring)
  // bekommt genau den von Chris verlangten Bonus auf ZWEITCHANCE/SCHUSS_NAH und Malus auf
  // SCHUSS_FERN/AUFBAU; floorgeneral (Guard-artig, fuehrt Possessions) das Spiegelbild
  // davon. Die vier uebrigen Slots (perimeter/helpdefense/clutchshot/fastbreak) folgen
  // demselben Prinzip an ihrem jeweiligen Slot-Text (SLOTS_JE_DISC.basketball oben).
  const BASKETBALL_POS_MOD={
    floorgeneral: {AUFBAU:4,  SCHUSS_FERN:2, SCHUSS_NAH:-2, ZWEITCHANCE:-3},
    rimpressure:  {SCHUSS_NAH:4, ZWEITCHANCE:3, SCHUSS_FERN:-4, AUFBAU:-3},
    perimeter:    {SCHUSS_FERN:3, AUFBAU:1, SCHUSS_NAH:-2},
    helpdefense:  {ABWEHR:3,  ZWEITCHANCE:2, SCHUSS_FERN:-1},
    clutchshot:   {SCHUSS_FERN:4, SCHUSS_NAH:-2},
    fastbreak:    {AUFBAU:2,  SCHUSS_NAH:2, ZWEITCHANCE:-2}
  };
  // ROLLE -> COURT-PLATZ (26.09., Konzeptreview-Fund L1/Abschnitt 2.2: "wo ein Spieler
  // steht, entscheidet sein SCHUSS_NAH-Rang" statt seiner tatsaechlichen Rolle — Chris
  // woertlich: "Ein Center ist viel mehr innen als ein Shooting Guard"). Bildet jede der
  // sechs Rollen auf GENAU EINEN der sechs SLOTS-Plaetze ab (s. SLOTS oben: 0 Korbnaehe/
  // Paint, 1 Top of Key/zentral, 2/3 Fluegelpaar, 4/5 Eckenpaar):
  //   rimpressure  (Center/Power-Forward-artig, attackiert den Ring)      -> 0, Paint
  //   floorgeneral (Point-Guard-artig, fuehrt Possessions)                -> 1, Top of Key
  //   fastbreak    (Slasher/Umschaltspieler, SCHUSS_NAH-lastig)           -> 2, Fluegel
  //   helpdefense  (Rotations-/Rebound-Verteidiger, kaum Fernwurf)        -> 3, Fluegel
  //   perimeter    (Winkelspieler, SCHUSS_FERN-lastig)                    -> 4, Ecke
  //   clutchshot   (reinster Distanzschuetze, hoechster SCHUSS_FERN-Bonus)-> 5, Ecke
  // Reihenfolge der vier aeusseren Rollen (fastbreak/helpdefense/perimeter/clutchshot)
  // folgt der Netto-Neigung aus BASKETBALL_POS_MOD (SCHUSS_NAH minus SCHUSS_FERN: +2/+1/
  // -5/-6) — je naeher am Ring ein Sub-Skill-Profil liegt, desto naeher am Paint-Ende der
  // vier verbleibenden Plaetze (Fluegel vor Ecke). Wing/Ecke sind sich radial fast gleich
  // (150 gegen 145 px, s. SLOTS) — hier bleibt kein starker Unterschied, nur eine klare,
  // dokumentierte statt zufaellige Zuordnung.
  //
  // NUR WIRKSAM, WENN DIE GANZE AUFSTELLUNG ECHTE ROLLEN TRAEGT (s. zuordneSlots): jeder
  // Rueckfall (Kader ohne Aufstellung, Unterzahl, doppelt vergebene Rolle) bleibt exakt
  // beim alten SCHUSS_NAH-Sortierverfahren. Insbesondere die kaderfeste Rangtreue-Sonde
  // (miss-alle-disziplinen.mjs/feldspielProbe) setzt nie eine Aufstellung (`place` bleibt
  // leer) — sie durchlaeuft diesen Zweig also nie und misst bit-identisch weiter.
  const BASKETBALL_ROLLE_SLOT={
    rimpressure:0, floorgeneral:1, fastbreak:2, helpdefense:3, perimeter:4, clutchshot:5
  };
  function bauFeldspiel(saat){
    bkNachlauf=null;
    spielzeitFeldAnwenden(); // SPIELZEIT-REGEL (30.11.): Periodendauer von Hockey/Basketball
    seed=normalisiereSaat(saat); kontaktStromSaeen(saat);
    // Eigener Kickoff-Saatstrom, fester Versatz auf denselben Spiel-Seed (s. Kommentar bei
    // `kickoffRr` oben) -- deterministisch reproduzierbar, aber unkorreliert zu `seed`/`rr`.
    kickoffSeed=(normalisiereSaat(saat)+777777)>>>0;
    fsT=0; done=false; fsZeiger=0; fsAkt=0; fsAktMax=1; fsAktuell=null;
    lwNeuesSpiel(); // LAUFWEG-MODUL: Zustand/Zaehler je Spiel neu (WeakMap-Generation)
    tfNeuesSpiel(); // TEAMFOUL-/BONUS-MODUL
    bkFxNeuesSpiel(); // EFFEKT-/TON-MODUL
    bbNeuesSpiel(); // BASKETBALL-REGEL "DEFENSE" (28.11.) und Defense-Zaehler (Stufe 0)
    hkNeuesSpiel(); // HOCKEY-ROLLEN (28.11.): Regel dieses Spiels, Zaehler und Rollen (WeakMaps)
    // HOCKEY-SHOOTOUT (29.11.): gilt das zweite Format fuer dieses Spiel? Sonst bleibt alles Zeichen fuer Zeichen das Feldspiel.
    HS=null; HS_SKILL=new WeakMap();
    const hsBau=feldspielDisc==="hockey"&&hsModusAn();
    // HOCKEY KUERZER (01.12., docs/design/hockey-kuerzer-01-12.md): das Paket der Spielzeit-Regel "kurz" gilt nur im Feldspiel der Regel "rollen".
    // Ohne es (Torwart-alt, Rollen-alt, Shootout) bleiben auch die Drittel bei der alten Laenge -- kurze Drittel ohne das Paket fielen auf rho 0,71.
    hkK=(hkR&&!hsBau&&feldspielDisc==="hockey")?(spielzeitRegel().hk||null):null;
    if(feldspielDisc==="hockey"&&!hkK&&FELDSPIEL_ART.hockey.live)FELDSPIEL_ART.hockey.live.periodenDauer=SPIELZEIT_KONSTANTE.alt.hockeyDauer;
    // BASKETBALL-DREIER-SHOOTOUT (29.11.): gilt das zweite Basketball-Format fuer dieses Spiel? Sonst bleibt alles das Feldspiel.
    BD=null; BD_SKILL=new WeakMap();
    const bdBau=feldspielDisc==="basketball"&&bdAn();
    // FOOTBALL-GOAL-LINE-STAND (30.11.): gilt das zweite Football-Format fuer dieses Spiel? Sonst bleibt alles das Football-Spiel.
    GF=null; GF_SKILL=new WeakMap();
    const gfBau=feldspielDisc==="football"&&gfAn();
    // ENDSTAND-OVERLAY-WAECHTER (Broadcast-Audit Runde 2, Punkt 4, 30.09.): dasselbe
    // Einmal-Melden-Muster wie `buehneEndeGemeldet`/`bahnEndeGemeldet` (s. dort) -- ohne
    // diese Bremse wuerde updateHudFeldspiel() das #endstand-Overlay bei JEDEM Frame nach
    // `done` erneut aufbauen. Reset hier statt in reset(), aus demselben Grund wie
    // buehneEndeGemeldet/bahnEndeGemeldet: bauFeldspiel() laeuft garantiert bei jedem
    // neuen Feldspiel-Match.
    fsEndeGemeldet=false;
    fsBall={sichtbar:false,x:0,y:0}; fsPunkte=[0,0]; floats.length=0; fsLive=null; fsSchiri=null; hkPuckGleit=null;
    // LINESCORE-RESET (Broadcast-Paket A, Punkt 4): gehoert zum ABGELAUFENEN Spiel, s.
    // HIGHLIGHTS-Reset in reset() fuer dasselbe Muster.
    fsPeriodenStand=[]; fsPeriodenVorPunkte=[0,0];
    // passerPgSum/passerTgSum/passerN NEU (Korridor-Refit-Runde, Opus-Plan 10.09. Abschnitt
    // 6.1): messen den TATSAECHLICH von fkLos(off,"PASSGENAUIGKEIT") gezogenen Passer statt
    // den Kadermittelwert — genau der Unterschied, den kappa=3 zwischen "Referenzakteur der
    // Lotterie" und "Kadermittel" aufreisst (s. FELDSPIEL_ART.football.kurve.skillMittel-
    // Kommentar). scripts/miss-football-korridor.mjs liest sie ueber denselben generischen
    // fsFbLog-Mechanismus wie jede andere Kennzahl hier.
    fsFbLog=feldspielDisc==="football"?{passAtt:0,passComp:0,passInt:0,sacks:0,rushAtt:0,
      fumbles:0,fumblesLost:0,tds:0,fgAtt:0,fgMade:0,punts:0,
      passerPgSum:0,passerTgSum:0,passerN:0,
      // F1 -- EPA-MESSPUNKTE (scripts/messe-football-epa-tabelle.mjs), reine Buchfuehrung,
      // kein rr()-Aufruf: `epaZustaende` haelt JEDEN Snap als {down,toGo,spot,side} in
      // Spielreihenfolge fest (gefuellt in starteSnap(), s. dort), `epaScores` jeden
      // tatsaechlichen Punktgewinn (Touchdown/Field-Goal) als {idx,side,punkte} mit `idx`
      // = Index des Snaps in `epaZustaende`, der den Punkt erzielt hat. Aus beiden zusammen
      // zieht die Sonde "mittlere Folge-Punkte je Zustand" (EP), dieselbe Ehrlichkeit wie
      // `passerPgSum` oben. Ausserhalb der Messsonde ungelesen -- footballEpVon() liest
      // ausschliesslich die EINMAL gezogene Konstante FOOTBALL_EP_TABELLE, nicht diese Arrays.
      epaZustaende:[],epaScores:[]}:null;
    // HOCKEY-ROLLEN (Pp-Runde 28.11.): die Regel "rollen" ersetzt einzelne Rezeptzeilen (`hkR.rezept`, je Sub-Skill eine ganze
    // Zeile); die Matrix bleibt unberuehrt, ohne die Regel gilt das Rezept Zeichen fuer Zeichen.
    // HOCKEY KUERZER (05.12.): das Paket der Spielzeit-Regel "kurz" ersetzt darueber hinaus die Zeilen der geschaerften Teilwerte (`hkK.rezept`).
    const art=FB(), n=art.jeSeite, R0=(hkR&&feldspielDisc==="hockey"&&hkR.rezept&&Object.keys(hkR.rezept).length)?{...art.rezept,...hkR.rezept}:art.rezept,
      R=(hkK&&hkK.rezept)?{...R0,...hkK.rezept}:R0;
    const slotListe=slotsVon(feldspielDisc);
    const gesetzt=inDisc(feldspielDisc);
    // WER GESETZT IST, SPIELT — auch wenn es weniger als n sind.
    //
    // Chris ausdruecklich: „pruefe dass man auch mit 3v6 antreten kann, das ist erlaubt
    // aber natuerlich ist man dann deutlich schwaecher." Eine unvollstaendige Aufstellung
    // ist also kein Versehen, das der Motor stillschweigend repariert, sondern eine
    // Entscheidung des Managers mit einer Folge. Ein Auffuellen nach Disziplinwert wuerde
    // ihm genau diese Entscheidung wegnehmen.
    //
    // Ein Zwischenstand dieses PRs hatte das falsch herum gebaut (auffuellen bis n), weil
    // ein Review den 3-gegen-6-Fall als Bruchstelle gemeldet hatte. Er ist keine: der
    // Motor traegt Unterzahl (nachgemessen, s. unten), sie ist nur teuer — und teuer sein
    // soll sie.
    //
    // Ohne jede Aufstellung gilt weiterhin der Rueckfall: die besten n nach
    // Disziplinwert.
    const ersatz=[...SQUAD].sort((a,b)=>(b.d[feldspielDisc]||0)-(a.d[feldspielDisc]||0)).slice(0,n);
    const mine=(gesetzt.length?gesetzt:ersatz).slice(0,n);
    // DIE GASTSEITE LIEST DIE AUFSTELLUNG GENAUSO — sonst macht dieses Rohr die beiden
    // Seiten ungleich, und Ungleichheit zwischen Heim und Gast ist genau der Fehler, gegen
    // den der Spiegeltest (scripts/miss-arena-feldspiel-spiegel.mjs) als Waechter steht.
    // Ein Overseer-Review hat den Punkt gefunden: `place` enthaelt beide Aufstellungen,
    // und slotFuer wirkt deshalb laengst auf beiden Seiten — aber die AUSWAHL, wer
    // ueberhaupt antritt, las bisher nur die Heimseite aus der Aufstellung.
    //
    // Dieselbe Regel wie oben, Unterzahl eingeschlossen: wer gesetzt ist, spielt. Ohne
    // Aufstellung Zeichen fuer Zeichen das alte `OPP.slice(0,n)`.
    const gastGesetzt=OPP.filter(p=>place[p.n]&&place[p.n].d===feldspielDisc);
    const gegner=(gastGesetzt.length?gastGesetzt:OPP).slice(0,n);
    // Eine Slot-Kennung, die der Motor nicht kennt, liefert stillschweigend Aufschlag 0.
    // Das passiert real: vier Disziplinen fuehren im Motor nur vier Slots, ihre
    // Themenliste im Spiel aber sechs — ein gespeicherter slotIndex 4 oder 5 zeigt dann
    // ins Leere. Ein Hinweis auf der Konsole statt eines lautlosen Nullwerts, damit der
    // naechste, der eine ausbleibende Wirkung sucht, ihn nicht erst messen muss.
    // `slotGesetzt` unterscheidet eine ECHTE Manager-Entscheidung (Aufstellungsbildschirm,
    // `place[p.n]`) vom reinen Rundlauf-Ruecfall unten (`i % slotListe.length`) — ohne
    // diese Unterscheidung sah `bestimmeTorwaerter` (dort) beide Faelle gleich aus und
    // hielt den Ruecfall-Slot faelschlich fuer eine Wahl (Fund: hockey-archetypen-probe.md).
    const slotFuer=(p,i)=>{
      const gesetzterSlot=(place[p.n]&&place[p.n].d===feldspielDisc)?place[p.n].slot:null;
      if(gesetzterSlot){
        if(!SLOTVON[gesetzterSlot]&&typeof console!=="undefined"&&console.warn){
          console.warn("[arena] Slot \""+gesetzterSlot+"\" ist in "+feldspielDisc
            +" nicht angemeldet — "+p.n+" bekommt keinen Slot-Aufschlag.");
        }
        return {sl:gesetzterSlot,gesetzt:true};
      }
      return {sl:(slotListe[i%Math.max(1,slotListe.length)]||{}).id||null,gesetzt:false};
    };
    let id=0;
    // BEIDE SEITEN GLEICH BAUEN (Chris' Fund, urspruenglich im TDM: 0:6 in 24 von 24
    // Kaempfen, weil unsere Einheiten Slot, Form und Stufe bekamen, der Gegner nur seinen
    // Disziplinwert — s. docs/BATTLE_ARENA_UEBERGABE.md Fehler #1). Im Kampf (baueEinheit)
    // und auf der Bahn (bauSpurt) laengst behoben; hier im Feldspiel stand derselbe Fehler
    // noch: `istGegner` schaltete Slot-Aufschlag, Positions-Modifier UND Intensitaet fuer
    // die Gegnerseite komplett ab. Nachgemessen per Spiegeltest (identischer Kader gegen
    // sich selbst, scripts/miss-arena-feldspiel-spiegel.mjs): der Bug erzeugt keinen dramatischen
    // Sieganteil-Ausschlag (die Wirkung ist fit-abhaengig, nicht einseitig), aber er baut
    // die zwei Seiten nachweisbar durch verschiedene Formeln — der Gegner bekam nie den
    // Aufgabe-3-Positions-Modifier (BASKETBALL_POS_MOD), egal welchen Slot er stellte.
    // Jetzt genau derselbe Aufruf fuer beide Seiten, kein `istGegner`-Sonderfall mehr.
    const bauSpieler=(p,seite,idx)=>{
      const {sl,gesetzt:slotGesetzt}=slotFuer(p,idx);
      const engP=sl?slotAufschlag(p,sl,feldspielDisc):0;
      const breitP=breitPunkteVon(p,feldspielDisc);
      let attr=mitAufschlag(gehoben(p),engP,betroffeneAttribute(sl,feldspielDisc,true),feldspielDisc);
      attr=mitAufschlag(attr,breitP,betroffeneAttribute(sl,feldspielDisc,false),feldspielDisc);
      const R2={}; for(const k in R)R2[k]=Math.round(mische({a:attr},R[k]));
      // SUB-SKILL-SONDE mit `vor` (05.12., nur Messung): Hebung VOR der Schaerfe, so wirkt sie wie eine Attribut-Hebung (geschaerft mal Faktor).
      if(SKILL_HEBUNG&&SKILL_HEBUNG.vor&&SKILL_HEBUNG.wer===p.n&&R2[SKILL_HEBUNG.skill]!=null)R2[SKILL_HEBUNG.skill]=Math.max(1,Math.min(99,R2[SKILL_HEBUNG.skill]+SKILL_HEBUNG.plus));
      if(hkK&&hkK.schaerfe&&hkK.schaerfe!==1)hkSchaerfen(R2);
      // SUB-SKILL-SONDE (Hockey-Rollen Pp-Runde 28.11., nur Messung): hebt EINEN Sub-Skill eines benannten Spielers direkt an
      // (s. subskillEinflussVon). Ohne Sonde (null) kein Unterschied.
      // HOCKEY KUERZER (01.12.): unter der Zweikampf-Schaerfe liegt die Obergrenze bei `hkK.oben` (sonst klebte die Sonde an 99).
      if(SKILL_HEBUNG&&!SKILL_HEBUNG.vor&&SKILL_HEBUNG.wer===p.n&&R2[SKILL_HEBUNG.skill]!=null)R2[SKILL_HEBUNG.skill]=Math.min(hkK&&hkK.oben>99?hkK.oben:99,R2[SKILL_HEBUNG.skill]+SKILL_HEBUNG.plus);
      // Positions-Modifier (Aufgabe 3, s. BASKETBALL_POS_MOD oben) — nur fuer Basketball
      // und nur, wenn ein Slot gesetzt ist (jede Seite bekommt einen, s. `sl` oben).
      if(feldspielDisc==="basketball"&&sl&&BASKETBALL_POS_MOD[sl]){
        const mod=BASKETBALL_POS_MOD[sl];
        for(const k in mod)if(R2[k]!=null)R2[k]=Math.max(1,Math.min(99,R2[k]+mod[k]));
      }
      // Chris' Fund (25.08.): p.d haelt nur "tdm"/"spurt" vorberechnet — fuer jede neuere
      // Disziplin (Basketball eingeschlossen) fiel das auf 0 zurueck, und `eig` bestand nur
      // noch aus den kleinen Slot-/Form-Zuschlaegen (typisch -5 bis +10 statt eines echten
      // Fertigkeitswerts). gewichtet(p.a, BASIS_JE_DISC[...]) ist dieselbe Formel, mit der
      // p.d.tdm ueberhaupt erst entstanden ist — hier live nachgerechnet statt vorgebacken.
      // Bis zum 10.09. stand hier eine Verzweigung auf `FB().spielEignung` — ein
      // Prototyp-Schalter, mit dem NUR Football seine Eignung an der Anzeige-Ordnung vorbei
      // aus p.a rechnete. Der ist weg: zwischen dem 10.09. und dem 14.11. standen Footballs
      // eigene Gewichte stattdessen in lib/player-generator/spiel-eignung-overrides.ts; seit
      // deren Rueckbau (Chris 14.11., docs/design/football-matrix-rueckkehr-14-11.md) hat
      // Football dort gar keinen Eintrag mehr und faellt wie jede andere Disziplin auf die
      // offizielle Matrix zurueck. `produktionsWert`/`p.d.football`/`BASIS_JE_DISC.football`
      // liefern damit alle dieselbe, matrixbasierte Rangfolge — eine Zeile, eine Quelle.
      const basisWert=p.d[feldspielDisc]!=null?p.d[feldspielDisc]:gewichtet(p.a,BASIS_JE_DISC[feldspielDisc]||{});
      const spielerNeu={id:id++,n:p.n,side:seite,seite,vx:0,vy:0,down:false,lunge:0,
        // groesse (Skala 1-10, s. groesseFaktor): reine ZEICHEN-Angabe fuer zeichneSprite,
        // faehrt in KEINE hier oben schon berechnete Zahl ein (eig/R2 stehen VOR dieser
        // Zeile fest) — kann also nichts an TDM/Formkarte/Slot-Rechnung aendern.
        groesse:p.groesse??null,
        eig:basisWert+engP+breitP,mutatorTreffer:mutatorTreffer(p),...R2,
        // B2a (fable-ideen-feldspiel-30-09.md §3 B2, nur der Freiwurf-Teil): Eingang der
        // Freiwurf-Formel, s. FREIWURF_KANAL bei verbucheFreiwurf. Nur Basketball rechnet
        // ihn aus; jede andere Disziplin traegt null und liest ihn nie.
        ftWert:feldspielDisc==="basketball"?mische({a:attr},FREIWURF_KANAL):null,
        // `slotId` haelt fest, AUF WELCHEN Slot dieser Spieler gesetzt wurde — bisher
        // wurde die Rolle nur zum Berechnen des Aufschlags gebraucht und danach
        // weggeworfen. Der Torwart ist aber ein Slot, kein Attributwert: der Motor muss
        // spaeter noch wissen, wer im Tor steht (s. bestimmeTorwaerter).
        slotId:sl, slotGesetzt, torwart:false,
        // Nach einem Bodycheck: `taumeltBis` bremst, `downBis` legt kurz hin. Beide in
        // Spielzeit (fsT), beide ausserhalb von Hockey immer 0 und damit wirkungslos.
        taumeltBis:0, downBis:0,
        // REINE ZEICHEN-FELDER fuer den Bodycheck-Aufprall (s. HK_CHECK_VIS/versucheSteal).
        // Keine Formel liest sie, ausserhalb von Hockey setzt sie nichts.
        wuchtVis:0, wuchtZielX:0, wuchtZielY:0,
        // Dasselbe fuer den leichten Stockcheck (s. HK_STEAL_VIS/versucheSteal,
        // Erfolgszweig ohne Koerpereinsatz). Ebenfalls reine Zeichnung.
        steckVis:0, steckZielX:0, steckZielY:0,
        // PUSTE (s. FELDSPIEL_ART.hockey.puste). `pusteMax` bleibt 0, wo die Disziplin
        // kein Puste-Rezept fuehrt — dann ist jede Puste-Zeile im Motor wirkungslos.
        // `pusteMin` haelt den TIEFSTEN Stand des Spiels fest (fuer die Abnahme: ein
        // Spieler, der einmal leer war und sich wieder gefangen hat, sieht am Ende aus
        // wie einer, der nie leer war). `weg` ist die gelaufene Strecke in Pixeln.
        puste:pusteMaxVon(R2), pusteMax:pusteMaxVon(R2), pusteMin:pusteMaxVon(R2), weg:0,
        // Strafbank: `strafeBis` ist der Zeitpunkt (Spielzeit fsT), ab dem er wieder
        // aufs Eis darf, `strafminuten` die Statistikspalte. Ausserhalb von Hockey
        // bleiben beide 0 — `aufDemEis` liest dann immer true.
        strafeBis:0, strafminuten:0,
        // Laufende Schusssequenz (s. HOCKEY_SCHUSS/hockeySchussPhase). null = kein Schuss.
        schussSeit:null, schussArt:null,
        punkte:0,rebounds:0,steals:0,bloecke:0,verluste:0,assists:0,
        // Nur Hockey: A1/A2 getrennt gezaehlt (s. loeseHockeySchuss/feldspielWert) — der
        // NHL Game Score gewichtet eine erste Vorlage hoeher als eine zweite (0,7 gegen
        // 0,55), `assists` bleibt die Summe fuer Boxscore/Anzeige unveraendert.
        assists1:0,assists2:0,
        // NUR HOCKEY: aufsummierte Torwahrscheinlichkeit (pTor) jedes Schusses, der aufs
        // Tor kam (K3, hockey-naechster-hebel-recherche-fable.md 3.3). Ausserhalb von
        // Hockey immer 0 und ungelesen (feldspielWert liest u.xg nur im Hockey-Zweig).
        xg:0,
        // NUR BASKETBALL: aufsummierte Trefferwahrscheinlichkeit (technik) jedes Feldkorb-
        // versuchs (K3-Analog, s. wirf()/feldspielWert). Ausserhalb von Basketball immer 0
        // und ungelesen.
        xp:0,
        // NUR BASKETBALL (B1 -- Gravity-Assist Stufe 1, s. wirf()/loeseFlugAuf/
        // feldspielWert): Anzahl der gefallenen Feldkoerbe eines Mitspielers, bei denen
        // dieser Spieler SELBST nicht geworfen hat, aber sein Verteidiger im Abwurfmoment
        // naeher an der Hilfe-/Ball-Position stand als an ihm. Ausserhalb von Basketball
        // immer 0 und ungelesen.
        gravityAssist:0,
        checks:0,saves:0,gegentore:0,
        fouls:0,freiwuerfe:0,freiwurfTreffer:0,feldwuerfe:0,feldwuerfeTreffer:0,
        // NUR FOOTBALL: Yards nach Quelle getrennt (feldspielWert unten), wie eine reale
        // Box-Score-Zeile. Ausserhalb von Football immer 0 und ungelesen.
        passYards:0,laufYards:0,fangYards:0,
        // NUR FOOTBALL (F1 -- EPA statt Yards, s. footballDownWeiter/vollziehFootballErgebnis):
        // aufsummierte Expected-Points-Added, aus Passer-/Receiver-Split, vollem Laeufer-
        // Kredit, negativer Defensiv-Gutschrift (Tackler/Rusher/Interceptor) und Punter-
        // Feldpositionswert. Ausserhalb von Football immer 0 und ungelesen.
        epa:0,
        x:0,y:0};
      // BASKETBALL-REGEL "DEFENSE" (28.11.): Antizipation der Help Defense -- zweites Rezept auf denselben Attributen
      // (inkl. Slot-/Form-Aufschlag), in der WeakMap statt am Spielerobjekt (Fingerabdruck).
      if(bbR)bbDef(spielerNeu).antiz=mische({a:attr},bbR.antiz);
      // HOCKEY-ROLLEN (28.11.): KOERPER (Primaerweg der Defensive) -- zweites Rezept auf denselben Attributen, WeakMap.
      if(hkR)hkDef(spielerNeu).koerper=mische({a:attr},hkR.koerper)+(SKILL_HEBUNG&&SKILL_HEBUNG.wer===p.n&&SKILL_HEBUNG.skill==="KOERPER"?SKILL_HEBUNG.plus:0);
      // HOCKEY KUERZER (05.12.): die Eignung, an der die stetige Torwart-Basis abliest (`hkK.twEig`) -- dieselbe Eignung wie `eig`, aber aus den
      // Attributen, mit denen er tatsaechlich spielt (Messhebel und Mutator wie bei den Teilwerten). WeakMap, kein Feld am Spieler.
      if(hkK&&hkK.twEig){ const W=BASIS_JE_DISC.hockey||{}; HK_TW_EIG.set(spielerNeu,spielerNeu.eig+gewichtet(gehoben(p),W)-gewichtet(p.a,W)); }
      // HOCKEY-SHOOTOUT (29.11.): die vier Kanaele des Budget-Rezepts auf denselben Attributen (inkl. Aufschlag), WeakMap.
      if(hsBau)HS_SKILL.set(spielerNeu,hsSkillVon(attr));
      // BASKETBALL-DREIER-SHOOTOUT (29.11.): die vier Kanaele des Budget-Rezepts auf denselben Attributen, WeakMap.
      if(bdBau)BD_SKILL.set(spielerNeu,bdSkillVon(attr));
      // FOOTBALL-GOAL-LINE-STAND (30.11.): die fuenf Kanaele des Budget-Rezepts auf denselben Attributen, WeakMap.
      if(gfBau)GF_SKILL.set(spielerNeu,gfSkillVon(attr));
      return spielerNeu;
    };
    FSTEAM=[mine.map((p,i)=>bauSpieler(p,0,i)), gegner.map((o,i)=>bauSpieler(o,1,i))];
    FSTEAM.forEach((team,side)=>team.forEach((u,i)=>{
      const p=fsIdlePos(side,i,team.length); u.x=p.x; u.y=p.y;
    }));
    // HOCKEY-SHOOTOUT (29.11.): eigener Baupfad -- der ganze Ablauf steht danach fest, stepFeldspiel spielt ihn ab.
    if(hsBau){ hsBauen(); return; }
    if(bdBau){ bdBauen(); return; } // BASKETBALL-DREIER-SHOOTOUT (29.11.)
    if(gfBau){ gfBauen(); return; } // FOOTBALL-GOAL-LINE-STAND (30.11.)

    // FELDSPIEL LAEUFT AB HIER LIVE, wenn die Disziplin einen `live`-Block traegt (Chris'
    // Entscheidung: Feldspiel soll sich wie Kampf/Bahn anfuehlen — Ereignisse entstehen
    // beim Zusehen, nicht vorab feststehend). Basketball war am 25.08. der erste Umzug
    // (initFeldspielLive/stepFeldspielLive, damals nur fuer diese eine Disziplin
    // geschrieben) — Hockey ist am 02.09. gefolgt, Football am 03.09.; beide haengen
    // heute am selben `art.live`-Zweig, mit eigenen istHockey()/istFootball()-
    // Verzweigungen im Live-Motor selbst. Tennis ist stattdessen auf die Buehne
    // umgezogen (:4750) und durchlaeuft bauFeldspiel ueberhaupt nicht mehr.
    if(art.live){ initFeldspielLive(art); return; }

    // ALLE ZUEGE VORAB DURCHRECHNEN — dieselbe Ehrlichkeit wie Buehne: der Spielstand
    // steht fest, bevor die Enthuellung beginnt.
    //
    // STAND 10.09.: dieser Durchlauf faehrt fuer KEINE Disziplin mehr. Nicht Tennis'
    // Umzug auf die Buehne (03.09., 15:10 UTC) hat das bewirkt — Football lief hier bis
    // zum selben Nachmittag noch durch —, sondern Footballs eigene Live-Migration rund
    // zwei Stunden spaeter (03.09., 17:12 UTC); Hockey war schon am 02.09. gegangen.
    // NICHT LOESCHEN: der Block bleibt die Naht fuer eine spaetere Vorab-Disziplin (und
    // das Denkduell-Muster), nur die Beschriftung war falsch.
    fsZuege=[];
    const gesamtZuege=art.zuegeJeSeite*2;
    let amBall=0; // 0 oder 1, wer beginnt
    for(let z=0;z<gesamtZuege;z++){
      const team=FSTEAM[amBall], gegnerTeam=FSTEAM[1-amBall];
      // AUFBAU statt Reihum — wer den Zug einleitet, war bisher schlicht team[z%n], also
      // voellig unabhaengig vom eigenen Wert. Jetzt gewichtet nach AUFBAU: ein Spielmacher
      // hat den Ball haeufiger in der Hand als jemand, dessen Matrix dort nichts hergibt.
      const anspieler=gewichtetesLos(team,"AUFBAU");
      const verteidiger=gewichtetesLos(gegnerTeam,"ABWEHR");
      // TEAMGEIST — ERST TEAM-DURCHSCHNITT, DANN VERWORFEN. Ein Durchschnitt ueber
      // sechs Spieler verduennt jede Messung: hebt einflussVon() EINEN Spieler um 15,
      // bewegt das den Sechser-Schnitt nur um 2,5 — egal wie hoch der Koeffizient steht,
      // das Signal bleibt schwach. Jetzt zaehlt TEAMGEIST des Ballfuehrers selbst (seine
      // eigene Spielverbindung, wenn ER am Ball ist) — dasselbe Prinzip wie ueberall
      // sonst in diesem Entwurf: der Beitrag haengt an der Person, nicht am Teamschnitt.
      const ermued=1-Math.max(0,(60-anspieler.AUSDAUER))*0.003*(z/Math.max(1,gesamtZuege-1));
      const aufbauChance=Math.min(0.94,Math.max(0.20,
        0.50+(anspieler.AUFBAU-verteidiger.ABWEHR)*0.0035+anspieler.TEAMGEIST*0.0060))*Math.max(0.5,ermued);
      const eintrag={seite:amBall,spieler:anspieler,verteidiger,art:"steal",punkte:0,passgeber:null,zug:null};
      if(rr()>=aufbauChance){
        eintrag.art="steal"; verteidiger.steals++; anspieler.verluste++;
        amBall=1-amBall; fsZuege.push(eintrag); continue;
      }
      // DER PASS. Vorher endete jeder Zug beim Ballfuehrer selbst — kein Zuspiel, keine
      // Assists, nichts, das "den Ball hin- und herspielen" sichtbar machte. Jetzt gibt
      // der Aufbauspieler den Ball oft an den besten Abschluss-Spieler im Team weiter
      // (ABSCHLUSS war bis hierhin ein Wert, der berechnet, aber NIE gelesen wurde — tote
      // Kalibriermasse, jetzt hat er eine Aufgabe). Faellt der Korb, bekommt der
      // Passgeber den Assist.
      //
      // SPIELZUEGE: bevor der normale Passempfaenger (nach ABSCHLUSS) gelost wird,
      // prueft die Simulation der Reihe nach jeden in art.spielzuege deklarierten Zug —
      // eine Veredelung DIESES Passes, kein eigener Ereignistyp (docs/
      // ARENA_INTERAKTION_KONZEPT.md, Abschnitt "Spielzüge"). Der erste, der auslöst,
      // gewinnt; sein Finisher wird über die zugeigene Rolle gelost (z. B. ZWEITCHANCE
      // beim Alley-Oop), nicht über ABSCHLUSS wie beim Normalpass.
      let ballfuehrer=anspieler, passgeber=null, zug=null;
      if(team.length>1){
        const passChance=Math.min(0.75,Math.max(0.20,0.35+anspieler.AUFBAU*0.0030));
        if(rr()<passChance){
          const mitspieler=team.filter(x=>x!==anspieler);
          for(const key in (art.spielzuege||{})){
            const sz=art.spielzuege[key];
            const kandidat=gewichtetesLos(mitspieler,sz.rolle);
            if(rr()<sz.neigung(anspieler,kandidat)){
              zug=key; ballfuehrer=kandidat; passgeber=anspieler; break;
            }
          }
          if(!zug){
            ballfuehrer=gewichtetesLos(mitspieler,"ABSCHLUSS");
            passgeber=anspieler;
          }
        }
      }
      eintrag.spieler=ballfuehrer; eintrag.passgeber=passgeber; eintrag.zug=zug;
      const szDef=zug?art.spielzuege[zug]:null;
      // Spielzuege sind Nahdistanz-Kombinationen — ein Alley-Oop von der Dreierlinie
      // gibt es nicht, ein Field Goal ist semantisch etwas anderes als ein Deep Ball.
      const fernwurf=szDef?false:(rr()<art.fernAnteil);
      const technik=szDef ? szDef.abschluss(passgeber,ballfuehrer)
        : Math.min(0.92,0.16+ballfuehrer.TECHNIK*0.0050+ballfuehrer.TEAMGEIST*0.0060
          -(fernwurf?0.10:0));
      if(rr()<technik){
        const pkt=fernwurf?art.punkteFern:art.punkteNah;
        eintrag.art="treffer"; eintrag.punkte=pkt; eintrag.fern=fernwurf;
        ballfuehrer.punkte+=pkt; fsPunkte[amBall]+=pkt;
        if(passgeber)passgeber.assists++;
        amBall=1-amBall;
      } else {
        // ZWEITCHANCE vs. ABWEHR: wer sammelt den verpassten Abschluss auf.
        const rebounder=gewichtetesLos(team,"ZWEITCHANCE");
        const chance=Math.min(0.85,Math.max(0.15,
          0.45+(rebounder.ZWEITCHANCE-verteidiger.ABWEHR)*0.0035));
        if(rr()<chance){
          eintrag.art="rebound"; rebounder.rebounds++; eintrag.fern=fernwurf; eintrag.rebounder=rebounder;
          // Ballbesitz bleibt beim Team — derselbe Zugindex zaehlt nicht doppelt gegen
          // das Kontingent, aber fuer die Enthuellung ist es ein eigenes Ereignis.
        } else {
          eintrag.art="block"; verteidiger.bloecke++; eintrag.fern=fernwurf;
          amBall=1-amBall;
        }
      }
      fsZuege.push(eintrag);
    }
  }

  // WAS BISHER ENTHUELLT IST — nicht, was am Ende herauskommt. Das alte Vorab-Modell (oben,
  // seit Footballs Live-Migration (03.09.) fuer KEINE Disziplin mehr aktiv, s. Kommentar
  // bei der Vorab-Schleife) rechnet die ganze Partie im Voraus durch
  // und schreibt dabei direkt in die Spielerobjekte (punkte, assists, rebounds, steals,
  // bloecke, verluste) und in fsPunkte: bequem zum Bauen, aber als Anzeige wären es
  // Spoiler — genau der Fehler, der im Denkduell schon einmal behoben wurde (u.vorteil
  // statt u.verlauf[u.aktuell]). Jede Stelle, die live etwas anzeigt (Score, Kader-Panel,
  // Spielerzeile auf dem Feld), fragt deshalb HIER nach statt die Objektfelder direkt zu
  // lesen — nur bis fsZeiger, dem Stand der Enthuellung.
  //
  // Fuer die Basketball-Live-Engine (unten) ist dieselbe Funktion ein reiner Mitschnitt:
  // logZug() haengt jedes Ereignis an, sobald es passiert, und haelt fsZeiger dabei
  // deckungsgleich mit fsZuege.length — "bisher enthuellt" ist dort automatisch "alles".
  // Ein Feldname weicht ab: die Live-Engine traegt den Rebounder als e.spieler statt
  // e.rebounder (logZug(...,"rebound",{spieler:gewinner})), daher der Fallback unten.
  function fsBisher(){
    const team=[0,0], spieler=new Map();
    const s=(u)=>{ if(!spieler.has(u.id))spieler.set(u.id,{punkte:0,assists:0,rebounds:0,steals:0,bloecke:0,verluste:0,fouls:0,feldwuerfe:0,feldwuerfeTreffer:0});
      return spieler.get(u.id); };
    for(const e of fsZuege.slice(0,fsZeiger)){
      if(e.art==="treffer"){
        team[e.seite]+=e.punkte; s(e.spieler).punkte+=e.punkte;
        if(e.passgeber)s(e.passgeber).assists++;
        // Zweite Vorlage (nur Hockey, s. loeseHockeySchuss/merkeBeruehrung) — sonst
        // zeigt die Live-Enthuellung eine Vorlage weniger als am Ende im Boxscore steht.
        if(e.zweitpassgeber)s(e.zweitpassgeber).assists++;
        // FG-ZAEHLUNG (Chris' Fund: "Trefferquote als FG 3/6 im Boxscore"): ein Freiwurf
        // (e.freiwurf, s. verbucheFreiwurf) ist kein Feldwurf-Versuch, zaehlt hier also
        // NICHT mit — real-basketball-konform (FT% und FG% sind getrennte Statistiken).
        if(!e.freiwurf){ s(e.spieler).feldwuerfe++; s(e.spieler).feldwuerfeTreffer++; }
      }
      else if(e.art==="rebound") s(e.rebounder||e.spieler).rebounds++;
      else if(e.art==="block"){ s(e.verteidiger).bloecke++; s(e.spieler).feldwuerfe++; } // geblockter Versuch zaehlt als FGA
      else if(e.art==="fehlwurf") s(e.spieler).feldwuerfe++;
      else if(e.art==="steal"){ s(e.verteidiger).steals++; s(e.spieler).verluste++; }
      else if(e.art==="turnover") s(e.spieler).verluste++; // eigener Fehlpass, s. passeAb — kein Steal-Gutschrift fuer einen Verteidiger
      // Fouls: keine eigene Box-Score-Spalte (die Wertungstabelle hat feste 6 Spalten,
      // geteilt mit Kampf — s. Bericht, bewusst nicht angefasst), aber fuer Feed/Debug
      // mitgezaehlt, gleiches Muster wie die anderen Zaehler. Ein gefoulter FEHLWURF (kein
      // and-eins) hat keinen eigenen "fehlwurf"-Eintrag (der Pfiff ersetzt ihn komplett,
      // s. loeseFlugAuf) — zaehlt hier trotzdem als FGA, echtem Basketball-Boxscore-Verhalten
      // entsprechend.
      else if(e.art==="foul"){ s(e.verteidiger).fouls++; if(!e.undEins&&!e.ohneWurf)s(e.spieler).feldwuerfe++; }
    }
    return {team,spieler};
  }

