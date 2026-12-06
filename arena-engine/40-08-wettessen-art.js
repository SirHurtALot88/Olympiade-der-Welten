    wettessen:{
      // MATRIX: will 26, health 22, stamina 22, determination 16, intelligence 8,
      // torment 6. Auch hier kein Charisma — das Publikum feuert an, aber es ist der
      // eigene Wille, der den naechsten Bissen nimmt.
      //
      // EIGENES BUEHNENBILD (Opus-Plan Naechste-Drei-Disziplinen 17-09, Abschnitt 3.2, D2.a;
      // umgebaut auf die "Coney-Island-Tafel" nach dem Opus-Gegencheck 23.09.,
      // docs/design/wettessen-format-opus-gegencheck-23-09.md): wettessen:true schaltet
      // zeichneBuehne()/buehnenBewegung() auf zeichneWettessen()/stepWettessen() um — eine
      // lange Bankett-Tafel zum Publikum, Wendetafeln in Wuerstchen, eine laufende 10:00-Uhr
      // und ein Kopf-an-Kopf-Spotlight-Band statt der generischen Zwei-Reihen-Darstellung,
      // s. dortige Kommentare. Dasselbe Muster wie BUEHNE_ART.fechten/.tennis/.showcase:
      // rein deskriptiv, ohne Wirkung auf rezept/wert()/rundenN/failAbzug/failWort/
      // erfolgWort.
      //
      // rundenN 8 -> 10 (S4, EINZIGE Zahlenaenderung des Gegenchecks): hebt rho je Spiel in
      // beiden gemessenen Saatstroemen (Abschnitt 3.4: 6v6 0,845->0,883 und 0,872->0,902,
      // 4v4 0,794->0,819 und 0,797->0,822) und senkt die Pp-Abweichung von 13,8 auf 7,8
      // (Abschnitt 3.3) -- der Spearman-Brown-Fall wie Eiskunstlauf/Breaking, weil Wettessen
      // unabhaengige, vorab gewuerfelte Durchgaenge hat statt einer RNG-Kaskade wie Hockey.
      // Zehn Durchgaenge sind zugleich das realistische Mass: zehn Minuten, ein Durchgang je
      // Minute (Nathan's, s. Gegencheck Abschnitt 1.1).
      //
      // rundenDauer 60/rundenN=6: MIT S3 (buehneGruppenGroesse, s. bauBuehne()/stepBuehne())
      // enthuellt ein Tick nicht mehr EINEN Esser, sondern eine GANZE Runde (alle Esser
      // beider Seiten) -- die Gesamtlaenge des Auftritts haengt deshalb nur noch an rundenN,
      // nicht mehr an jeSeite. 60 s ist derselbe Gesamtrahmen, auf den auch die anderen
      // Duell-Buehnen normiert sind (BUEHNE_ART.tennis/."speed-schach"/.fechten/."i-spy":
      // rundenDauer=60/(rundenN*jeSeite*2)) -- hier reicht die einfache Form, weil die
      // Gruppierung den Faktor jeSeite*2 bereits aus der Rechnung nimmt. Eine Runde = eine
      // Spielminute, sechs Sekunden Bildschirmzeit dafuer.
      // mauer:true (04.10., Nachtkonzept K1/K2): eigene Weiche fuer den Fuellstand-Rechner
      // wettessenMauerSetz() — Muster `heben`/`gauntlet`/`schatzsuche`. Wirkt NUR, solange
      // BUEHNE_FLAGS.wettessenMauer>=1; bei 0 (Standard) laeuft Wettessen unveraendert durch den
      // generischen Auftritt-Block in setz(). Die fuenf anderen Buehnen tragen das Flag nicht
      // und bleiben in jedem Fall unberuehrt (ihr `ermued` bleibt).
      label:"Wettessen", jeSeite:6, rundenN:10, rundenDauer:60/10, wettessen:true, mauer:true,
      failAbzug:0.65, failWort:"muss kurz pausieren", erfolgWort:"schlingt durch",
      rezept:{
        GRUNDLAGE:    {stamina:40,health:35,will:25},
        SPITZENMOMENT:{torment:45,will:30,determination:25},
        TECHNIK:      {intelligence:45,determination:30,health:25},
        PUBLIKUM:     {will:50,determination:50},
        NERVEN:       {will:45,health:35,determination:20},
        AUSDAUER:     {stamina:50,health:30,will:20},
        WAGNIS:       {torment:50,stamina:30,intelligence:20}
      },
      // WERTUNGSTABELLE (Plan Abschnitt 4.2): nur die Woerter — Spalten kommen aus
      // WERTUNG_AUFTRITT. "Pause" ist Chris' eigenes Wort fuer failWort.
      // Feld heisst `wertungTabelle` (nicht `wertung`), um mit PR #807s `BAHN_ART.*.wertung`
      // (String-Wertungsmodus fuer bahnTeamstand) nicht zu kollidieren, s. Review 06.09.
      //
      // FUSS UM DIE WUERSTCHEN-SPALTE ERGAeNZT (S2, Coney-Island-Tafel, 23.09.): "Durchgang"
      // heisst nach S3/S4 dasselbe wie "Minute" (ein Durchgang je Minute, s.
      // BUEHNE_ART.wettessen.rundenN/rundenDauer oben) -- der Fusstext nennt jetzt beide
      // Worte, und die letzte Zeile erklaert die neue "Wü"-Spalte, die keine eigene Wertung
      // ist (s. Kommentar bei WERTUNG_AUFTRITT()).
      wertungTabelle:{failKopf:"Pause",
        // W-F2 (01.10.): die Zusatzspalte rechnet "Pkt" in die Einheit des GERICHTS DES
        // SPIELTAGS um, nicht mehr fest "Würstchen" -- der Fusstext bleibt deshalb
        // dish-neutral formuliert (der Spaltenkopf selbst zeigt die jeweilige Einheit, s.
        // WERTUNG_AUFTRITT()).
        fuss:"Jeder Durchgang (eine Minute am Tisch) bringt Punkte; „Pause\" zählt, wie oft er kurz aussetzen musste (die Minute zählt dann nur 65 %). „Abfall\" vergleicht die späten Minuten mit den frühen — wer hinten raus einbricht, steht hier im Minus. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt. Die letzte Spalte rechnet „Pkt\" nur in die Einheit des heutigen Gerichts um (Anzeige, keine eigene Wertung)."}
    },

