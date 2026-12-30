    showcase:{
      // MATRIX: charisma 27, spirit 16, determination 14, power 11, intelligence 10,
      // dexterity 9, speed 8, health 3, torment 2.
      //
      // SHOWCASE:TRUE (PR S0, Talentshow-Konzept 17.09., docs/design/showcase-talentshow-
      // konzept-17-09.md Abschnitt 5): dasselbe Muster wie heben/duell/schach/tennis/
      // fechten oben -- eine eigene Schranke fuer buehnenBewegung()/zeichneBuehne(), damit
      // die vier Showcase-PRs (S0-S3) ihre eigenen Zweige bekommen, ohne den generischen
      // Rest (Wettessen, I-Spy) zu beruehren. Rezept/rundenN/rundenDauer/failAbzug bleiben
      // in dieser PR unangetastet (Abschnitt 4.1: rho 0,892 wird nicht angefasst).
      label:"Showcase", jeSeite:6, rundenN:5, rundenDauer:1.0, showcase:true,
      failAbzug:0.55, failWort:"verpatzt", erfolgWort:"reißt das Publikum mit",
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Showcase 28,4/
      // 29,3 Pp, VERLETZT). ERSTER ANLAUF (jede Rolle einzeln auf ihre EIGENE Matrix-Proportion
      // nachgezogen, s. Git-Historie) verschlimmerte die Zahl auf 43,7 Pp bei n=6 -- derselbe
      // Fehlertyp wie Tennis oben, nur staerker: Rollensondierung
      // (`sondiere-feldspiel-subskills.mjs showcase 6`, orthogonales Rezept: GRUNDLAGE 40,1 %,
      // TECHNIK 18,1 %, WAGNIS 9,7 %, SPITZENMOMENT 9,5 %, NERVEN 9,5 %, PUBLIKUM 8,8 %,
      // AUSDAUER 4,3 % mechanisches Gewicht) zeigte: `determination` (Matrixgewicht nur 14, das
      // DRITTSCHWERSTE Attribut) sass in VIER Rollen (GRUNDLAGE, TECHNIK mit 43 % Rollengewicht,
      // NERVEN, AUSDAUER) und summierte sich weit ueber die Matrix (gemessen +12,3 Pp), ebenso
      // charisma/spirit in je drei Rollen (+4,4/+5,1 Pp), waehrend power/intelligence/dexterity/
      // speed/health je nur in ein bis zwei schwachen Rollen sassen (-5,1/-3,2/-5,7/-4,2/-3,0 Pp).
      // GEAENDERT (Budget-Rechnung wie bei Tennis: Beitrag(Attribut) = Summe ueber Rollen von
      // Rollengewicht x Rollenanteil, Zielsumme = Matrixgewicht): GRUNDLAGE (40,1 %, unangetastet)
      // bleibt auf charisma47:spirit28:determination25 -- war bereits exakt matrix-proportional
      // fuer die drei schwersten Attribute und deckt allein schon 18,9/11,2/10,0 der Matrixziele
      // 27/16/14. TECHNIK (18,1 %) verliert determination KOMPLETT (der Hauptfund) und traegt
      // jetzt NUR intelligence10:dexterity9 (53:47 normiert) -- deckt beide fast vollstaendig
      // allein ab, vorher gar keine gemeinsame Heimat fuer dieses Paar. SPITZENMOMENT (9,5 %)
      // verliert charisma (das GRUNDLAGE/PUBLIKUM schon uebersaettigen wuerden) und traegt jetzt
      // power11:speed8 (58:42 normiert) -- ergaenzt WAGNIS fuer beide seltene Attribute. WAGNIS
      // (torment2:power11:speed8 = 10:52:38, unangetastet -- war schon exakt matrix-proportional,
      // s. GROESSTER-EINZELFUND-Historie unten). NERVEN (9,5 %) verliert intelligence (das
      // TECHNIK jetzt exklusiv haelt) und traegt spirit16:determination14:health3 (49:42:9
      // normiert) -- deckt den GRUNDLAGE-Rest fuer genau die zwei ueberdehnten Attribute plus
      // etwas health. PUBLIKUM (reiner Festzuschlag, 8,8 %) verliert spirit (schon durch
      // GRUNDLAGE/NERVEN gedeckt) und traegt charisma27:torment2:health3 (84:6:10 normiert) --
      // liefert den GRUNDLAGE-Rest fuer charisma plus die zwei leichtesten Attribute einen
      // zweiten, rauscharmen Kanal. AUSDAUER (spirit40:determination35:health25, unangetastet --
      // dead-channel-nah, s. Fechten-Kommentar oben zu buehneErfolgschance) blieb wie vor dem
      // ersten Anlauf.
      rezept:{
        GRUNDLAGE:    {charisma:47,spirit:28,determination:25},
        TECHNIK:      {intelligence:53,dexterity:47},
        WAGNIS:       {torment:10,power:52,speed:38},
        SPITZENMOMENT:{power:58,speed:42},
        NERVEN:       {spirit:49,determination:42,health:9},
        PUBLIKUM:     {charisma:84,torment:6,health:10},
        AUSDAUER:     {spirit:40,determination:35,health:25}
      },
      // MATRIX-STAND tdm-power (30.12., Chris: Tausch mit TDM): charisma 27 -> 30, power 11 -> 8. SPITZENMOMENT gibt Power an Charisma ab, das
      // Publikum haengt etwas staerker an Charisma; sonst wie `rezept`.
      rezeptTdmPower:{
        GRUNDLAGE:    {charisma:47,spirit:28,determination:25},
        TECHNIK:      {intelligence:53,dexterity:47},
        WAGNIS:       {torment:10,power:52,speed:38},
        SPITZENMOMENT:{power:32,speed:42,charisma:26},
        NERVEN:       {spirit:49,determination:42,health:9},
        PUBLIKUM:     {charisma:90,torment:4,health:6},
        AUSDAUER:     {spirit:40,determination:35,health:25}
      }
    },

