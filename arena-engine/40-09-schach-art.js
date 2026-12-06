    "speed-schach":{
      // MATRIX: intelligence 28, awareness 21, determination 14, will 14, speed 10,
      // dexterity 7, charisma 6.
      //
      // DUELL STATT EINZELAUFTRITT (Fables Rat, kein fuenfter Motor): Brett i ist mein
      // Teilnehmer i gegen Gegner i, wie ein Schach-Mannschaftskampf mit mehreren
      // Brettern. Dieselbe Punkteformel wie ueberall — nur die Auswertung ist jetzt
      // relativ (Vorteil = eigene Punkte minus die des Gegners je Zug), nicht absolut.
      // EIGENES BUEHNENBILD (Fable-Plan 05.09., Teil A, nach dem art.heben-Muster):
      // schach:true schaltet zeichneBuehne() auf zeichneSchach() um — Fokus-Brett samt
      // Figuren statt der Reihen-Darstellung. Rein zeichnerisch: rezept/vorteil/duell
      // bleiben unveraendert, das Brett zeigt nur eine plausible Zugfolge dazu.
      label:"Speed-Schach", jeSeite:6, rundenN:10, rundenDauer:60/(10*6*2), duell:true, schach:true,
      failAbzug:0.55, failWort:"verliert Zeit am Zug", erfolgWort:"findet den starken Zug",
      rezept:{
        GRUNDLAGE:    {intelligence:45,awareness:35,determination:20},
        SPITZENMOMENT:{intelligence:40,determination:35,awareness:25},
        TECHNIK:      {intelligence:40,awareness:35,dexterity:25},
        PUBLIKUM:     {charisma:55,will:45},
        NERVEN:       {will:45,determination:30,speed:25},
        AUSDAUER:     {will:40,determination:35,speed:25},
        WAGNIS:       {speed:45,dexterity:30,charisma:25}
      },
      // WERTUNGSTABELLE (Plan Abschnitt 4.1): nur die Woerter — Spalten kommen aus
      // WERTUNG_DUELL. Sortierung nach Brett statt Punkten ist der Default (Chris'
      // Entscheidung, 06.09.), gilt also automatisch mit.
      // Feld heisst `wertungTabelle` (nicht `wertung`), s. Kommentar bei Wettessen oben.
      wertungTabelle:{duellWort:"Brett", erfolgKopf:"Stark", failKopf:"Zeit−",
        fuss:"„Pkt\" sind die eigenen Zugpunkte (das Maß der Rangtreue), „Vort\" der laufende Vorteil am Brett gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Zug entschieden: + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."}
    },

