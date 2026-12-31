    tennis:{
      // CHASSIS-WECHSEL vom Feldspiel (Recherche
      // docs/design/tennis-fechten-rollout-plan.md, Abschnitt A.3/E.1). Tennis' Duell
      // ist real ein alternierendes Einzelformat (Aufschlag wechselt nach jedem Spiel,
      // kein gleichzeitig bewegtes Fuenf-gegen-fuenf) — strukturell naeher an Speed-
      // Schachs Brett-fuer-Brett-Duell als am Ballbesitz-Feldspiel, das Basketball/
      // Football/Hockey teilen. Duell wie Speed-Schach: unabhaengig gewuerfelt, dann
      // Vorteil gebildet (kein interaktiver Ballwechsel-Rechner, s. Recherche A.5).
      //
      // REZEPT 1:1 AUS FELDSPIEL_ART.tennis UEBERNOMMEN, nur auf die sieben
      // Buehnen-Rollennamen umbenannt — KEINE Gewichtsaenderung. Genau der Test aus der
      // Recherche (Scratchpad, nie committet): rho je Spiel 0,605 -> 0,919 (Saison
      // 0,762 -> 0,958), robust bei jeSeite 6/4/2 (0,919/0,860/0,833). Der Sprung kommt
      // aus zwei bereits vorhandenen Buehnen-Eigenschaften, nicht aus dem Rezept selbst:
      // wert() liest hier die eigene Punktsumme statt der Vorteils-Differenz (s. Kommentar
      // bei MOTOREN weiter unten), und die Buehnen-Punkteformel ist glatt und monoton aus
      // denselben Sub-Skills gebaut, aus denen auch die Eignung selbst entsteht.
      //
      // AUFBAU->GRUNDLAGE, ABSCHLUSS->SPITZENMOMENT, ZWEITCHANCE->NERVEN,
      // ABWEHR->WAGNIS, TEAMGEIST->PUBLIKUM — nur die Namen sind neu.
      // TENNIS:TRUE (Feinschliff 14.09.) — dasselbe Muster wie schach:true/fechten:true
      // neben demselben geteilten duell:true: eine eigene Schranke fuer zeichneBuehne()
      // (eigenes Buehnenbild, zeichneTennis()) und den Requisiten-Aufruf in zeichneSprite()
      // (Schlaeger an der Hand, DISZIPLIN_PROP.tennis). Aendert nichts an rezept/wert() —
      // rein praesentational, s. zeichneTennis()-Kommentar unten.
      label:"Tennis", jeSeite:6, rundenN:10, rundenDauer:60/(10*6*2), duell:true, tennis:true,
      // WURFSTREUUNG 0,5 (07.12., docs/design/tennis-rho-sym-07-12.md): mit symmetrischer Aufstellung (beide Seiten stellen
      // ihre Besten, wie im echten Spiel) fiel rho in EINEM Spiel von 0,880 auf 0,669. Der Messwert u.summe ist die eigene
      // Punktsumme, gegnerunabhaengig; der Fehlbetrag war reines Wurfrauschen (Erfolg/Fehlschlag je Ballwechsel ~40 Punkte
      // auseinander). Der ohnehin gezogene Wurf wird in bauBuehne() um den Erwartungswert gestaucht (punkte = E + 0,5 * (roh - E)),
      // Erwartung und Kanalgewichte bleiben gleich, kein zusaetzlicher rr(). NUR UNTER DAUER-REGEL "neu2" (buehneWurfStreuung()).
      // 0,5 ist der groesste Wert mit rho sym >= 0,80 (24x5: 0,800, 48x5: 0,812; 0,52 -> 0,796): so viel Zufall wie moeglich
      // fuer Aussenseitersiege und Comebacks. Raster: 0,6 -> 0,770, 0,55 -> 0,785, 0,45 -> 0,810, 0,4 -> 0,809, 0,35 -> 0,816.
      failAbzug:0.55, failWort:"vergibt den Punkt", erfolgWort:"gewinnt den Ballwechsel", wurfStreuung:0.5,
      // TENNIS-EIGENE KALIBRIERUNG (07.09., docs/pm-briefings/pm-gesamtstand-07-09.md
      // Abschnitt 6 Punkt 5). Das Rezept oben war bis hierher Zeile fuer Zeile aus
      // FELDSPIEL_ART.tennis uebernommen (s. Kommentar am alten Standort, engine.js
      // ~4581), nur auf die sieben Buehnen-Rollennamen umbenannt — nie eigens gegen
      // Tennis' eigene MATRIX (BASIS_JE_DISC.tennis: intelligence 22, awareness 20,
      // spirit 18, stamina 12, dexterity 12, determination 6, speed 6, charisma 4)
      // gefittet. Gemessen (kaderfest, 24 Spiele, live-save-Kaderfamilie) vor dieser
      // Aenderung: rho je Spiel 0,786 — knapp unter der 0,80-Schranke.
      //
      // Zwei Fehlstellen, dieselbe Art wie bei Gewichtheben/Breaking (s. deren
      // NACHGEZOGEN-Kommentare oben): ein LEICHTGEWICHTIGES Matrix-Attribut sass in
      // einer schwergewichtigen Rolle.
      //
      // 1) TECHNIK (einzige Rolle mit dem groessten erfolg-Koeffizienten, 0,0055 — der
      //    Ausgang jedes Ballwechsels haengt ueberproportional an ihr) trug determination
      //    (Matrixgewicht nur 6) mit 15 % Rollengewicht. Ersetzt durch dexterity
      //    (Matrixgewicht 12, doppelt so hoch) — passt nebenbei auch inhaltlich besser:
      //    Schlaegertechnik ist Handgelenk, nicht Willenskraft.
      // 2) PUBLIKUM (reiner Festzuschlag, kein Erfolgs-Wuerfel dahinter, deshalb der
      //    RAUSCHAERMSTE aller sieben Kanaele) trug charisma (Matrixgewicht 4, das
      //    NIEDRIGSTE der ganzen Matrix) mit 45 % Rollengewicht — der groesste
      //    Fehlbetrag im ganzen Rezept. Ersetzt durch awareness (Matrixgewicht 20, das
      //    ZWEITHOECHSTE), charisma bleibt mit einem kleinen Rest drin statt ganz zu
      //    verschwinden.
      // 3) NERVEN trug stamina (bereits AUSDAUERs Hauptattribut, dort mit Gewicht 50
      //    vertreten) UND determination (Matrixgewicht 6) fuer die zweite,
      //    erfolgsrelevante Rolle. "Nerven" ist mental, nicht koerperliche Ausdauer —
      //    stamina raus, awareness (20) und spirit (18) rein, determination bleibt mit
      //    reduziertem Gewicht als Rest.
      // GRUNDLAGE traf mit intelligence/awareness/spirit bereits die drei schwersten
      // Matrixattribute, nur nicht in ihrem tatsaechlichen Verhaeltnis (40:35:25 statt
      // Matrix 22:20:18 ≈ 37:33:30) — auf die Matrix-Proportion nachgezogen, keine
      // Attribute getauscht. SPITZENMOMENT/WAGNIS/AUSDAUER liessen sich sonst nicht
      // beanstanden und blieben strukturell gleich (SPITZENMOMENT nur leicht zugunsten
      // von intelligence (22) statt speed (6) verschoben). Ein Review-Anlauf hatte
      // AUSDAUER vorher testweise auf stamina:55/spirit:30/determination:15 verschoben
      // (Matrix-proportional waere das FALSCH herum: spirit (18) ist in der Matrix
      // schwerer als stamina (12), die Verschiebung machte stamina aber noch
      // dominanter) — Revert-Messung zeigte, dass das nicht tragend war (0,825 mit
      // Original-Gewichten gegen 0,830 mit der Verschiebung, beides klar ueber der
      // Schranke), also blieb AUSDAUER auf den Original-Gewichten.
      //
      // GEMESSEN NACH DIESER AENDERUNG (kaderfest, 24 Spiele, live-save-Kaderfamilie,
      // fuenf Kaderpaarungen): rho je Spiel 0,786 -> 0,825 (Saison 0,846 -> 0,839) — klar
      // ueber der 0,80-Schranke, mit einer Reserve von rund 0,025 gegenueber dem
      // Kaderrauschen dieser Disziplin (Spannweite ~0,21). s. auch
      // data/generated/rangtreue-basislinie.json und docs/design/stand-aller-disziplinen.md.
      // AUSDRUECKLICH NICHT die grosse Sinkhorn-Rezeptrunde aus Recherche-Teil F.2 (die
      // fehlt fuer die Buehne weiterhin das Werkzeug) — nur die am staerksten
      // fehlplatzierten Attribute nachgezogen, nach demselben Verfahren wie
      // Gewichthebens/Breakings NACHGEZOGEN-Korrekturen oben. Das aspirative 0,85-Ziel
      // (CLAUDE.md) ist damit nicht erreicht — dafuer braeuchte es vermutlich echte
      // Sinkhorn-Kalibrierung, nicht nur eine Attribut-Umverteilung im bestehenden
      // Sieben-Rollen-Rezept.
      // PP-FIX 27.09. (docs/design/stand-aller-disziplinen.md, Scorecard 26.09.: Tennis 53,9/
      // 56,4 Pp, VERLETZT). ERSTER ANLAUF (stamina in GRUNDLAGE ergaenzt, SPITZENMOMENT/
      // TECHNIK/WAGNIS/PUBLIKUM auf ihre EIGENE Matrix-Proportion nachgezogen) senkte n=6 nur
      // auf 36,8 Pp -- deutlich besser, aber ueber der 25-Pp-Schranke. Rollensondierung
      // (`sondiere-feldspiel-subskills.mjs tennis 6`, orthogonales Rezept) zeigte den
      // eigentlichen Fehler: JEDE der vier schwersten Rollen (GRUNDLAGE 35,8 %, TECHNIK 18 %,
      // SPITZENMOMENT 9,1 %, WAGNIS 11,5 % mechanisches Gewicht) trug intelligence UND
      // awareness, jede fuer sich exakt matrix-proportional zu ihren eigenen zwei/drei
      // Attributen -- aber die VIERFACHE Wiederholung derselben zwei schwersten Attribute ueber
      // vier Rollen summierte sich zu weit ueber die Matrix (gemessen intelligence +9,1 Pp,
      // awareness +8,4 Pp), waehrend dexterity/speed/determination/charisma, die nur in EINER
      // oder gar keiner der schweren Rollen vorkamen, weit darunter blieben (-4,7/-4,5/-4,0/
      // -3,1 Pp). Das ist ein anderer Fehlertyp als Fechtens fehlendes Attribut: hier war
      // JEDES Attribut irgendwo vertreten, aber zu wenige Rollen TEILTEN sich die schwersten
      // zwei Attribute ungleich. GEAENDERT (Budget-Rechnung: Beitrag(Attribut) = Summe ueber
      // Rollen von Rollengewicht x Rollenanteil, Zielsumme = Matrixgewicht):
      // GRUNDLAGE (35,8 %, unangetastet, war schon exakt matrix-proportional unter den vier
      // schwersten Attributen) liefert allein intelligence 11,1/awareness 9,7/spirit 9,0/
      // stamina 6,1 der Matrixziele 22/20/18/12 -- der Rest muss aus den uebrigen 64,2 %
      // Rollengewicht kommen. TECHNIK (18 %) verliert intelligence/awareness komplett und
      // traegt stattdessen ALLEIN dexterity12:speed6 (66:33 normiert -> dexterity:67,speed:33)
      // -- liefert damit dexterity/speed praktisch exakt (12,06/5,94 gegen Ziel 12/6), vorher
      // ueberhaupt nicht der Traeger dieser zwei Attribute. WAGNIS (11,5 %) traegt jetzt
      // intelligence45:awareness40:spirit15 (moderat, deckt einen Teil des GRUNDLAGE-Rests).
      // SPITZENMOMENT (9,1 %) wechselt von dexterity/speed (die jetzt TECHNIK exklusiv haelt)
      // auf intelligence45:charisma30:determination25 -- bringt charisma (vorher nur in
      // PUBLIKUM, staerkste Einzelluecke) neu in eine zweite Rolle ein. PUBLIKUM (reiner
      // Festzuschlag, 8,9 %) wechselt von spirit/awareness auf charisma35:stamina35:spirit30
      // -- traegt jetzt den zweiten charisma-Kanal und hilft stamina. NERVEN (44:40:16,
      // unangetastet) und AUSDAUER (50:30:20, dead-channel-nah, unangetastet) blieben wie vor
      // dem ersten Anlauf, weil beide schon nah an ihrer eigenen Matrix-Proportion lagen bzw.
      // nachweislich kaum mechanisches Gewicht tragen.
      // MATRIX-STAND max30 (31.12., nur neue Spiele): auf die neuen Anteile eingestellt (`matrixRezept`, docs/regeln/matrix-stand.md).
      rezeptMax30:{
        GRUNDLAGE:        {intelligence:31,spirit:24,awareness:20,stamina:17,will:8},
        TECHNIK:          {dexterity:68,speed:32},
        WAGNIS:           {intelligence:50,awareness:33,spirit:17},
        SPITZENMOMENT:    {intelligence:47,determination:32,charisma:21},
        PUBLIKUM:         {stamina:39,spirit:34,charisma:27},
        NERVEN:           {spirit:33,awareness:27,will:23,determination:17},
        AUSDAUER:         {stamina:35,determination:26,will:24,spirit:15}
      },
      rezept:{
        GRUNDLAGE:    {intelligence:31,awareness:27,spirit:25,stamina:17},
        TECHNIK:      {dexterity:67,speed:33},
        WAGNIS:       {intelligence:45,awareness:40,spirit:15},
        SPITZENMOMENT:{intelligence:45,charisma:30,determination:25},
        PUBLIKUM:     {charisma:35,stamina:35,spirit:30},
        NERVEN:       {awareness:44,spirit:40,determination:16},
        AUSDAUER:     {stamina:50,determination:30,spirit:20}
      }
    },

