    eiskunstlauf:{
      // MATRIX: charisma 28, dexterity 18, spirit 16, awareness 14, speed 10,
      // intelligence 8, determination 6.
      //
      // RUNDENZAHL VERDOPPELT (07.09., Fable-Recherche
      // "fechten-eiskunstlauf-breaking-politur-recherche-07-09.md" Abschnitt 3.3/3.4):
      // Verlaesslichkeits-, kein Validitaetsproblem — die Saisonzahl (0,944) war schon vor
      // dieser Aenderung die hoechste aller drei Zieldisziplinen, nur das EINE Spiel war zu
      // laut (rho 0,792, knapp unter der 0,80-Schranke). Anders als bei Hockey (CLAUDE.md
      // warnt dort ausdruecklich vor mehr Ereignissen) hat bauBuehne() keine RNG-Kaskade —
      // jeder Durchgang ist ein unabhaengiger, vollstaendig im Voraus berechneter Erfolgs-/
      // Fehlschlag-Wurf, ein Lehrbuch-Fall fuer die Spearman-Brown-Formel. Gemessen
      // (kaderfest, live-save-Kaderfamilie): rho je Spiel 0,792 -> 0,875 (n=24) / 0,887
      // (n=96), beide klar ueber der 0,85-Zielmarke, bei kaum bewegter Saisonzahl
      // (0,944 -> 0,965/0,986) — genau das Muster einer reinen Reliabilitaetsverbesserung,
      // keiner Validitaetsaenderung. rundenDauer halbiert (0,85 -> 0,425), damit die
      // Gesamtdauer bei Chris' ~60-s-Ziel bleibt (12 x 6 x 2 x 0,425 s ≈ 61 s, vorher
      // 6 x 6 x 2 x 0,85 s ≈ 61 s). Nebenbefund: ein echtes Kuerprogramm (ISU-Wertung)
      // traegt rund 12-13 gewertete Elemente — rundenN:6 bildete strukturell nur ein halbes
      // Programm ab, rundenN:12 trifft die reale Groessenordnung deutlich besser. Fechten
      // (dieselbe Recherche) bleibt bewusst unveraendert — dort ist die Saisonzahl NIEDRIGER
      // (0,888) und der Rezeptumbau ausdruecklich fuer eine spaetere Runde zurueckgestellt.
      // DUETT (08.09., Fable-Recherche "eiskunstlauf-duett-paarlauf-recherche-08-09.md" /
      // Opus-Synthese "opus-synthese-eiskunstlauf-breaking-08-09.md" Abschnitt 3): bei
      // gerader tatsaechlicher Feldgroesse (bauBuehne(), s. dortigen "DUETT"-Kommentar)
      // laufen benachbarte Paare (nach `eig` sortiert) mit einem 80/20-Eigen-/Partneranteil
      // — `duett:true` ist die eine Weiche, analog zu `heben`/`duell` oben. Kein anderer
      // Buehnen-Achter (gewichtheben/showcase/breaking/wettessen/speed-schach/i-spy/
      // tennis/fechten) traegt dieses Flag.
      label:"Eiskunstlauf", jeSeite:6, rundenN:12, rundenDauer:0.425, duett:true,
      failAbzug:0.35, failWort:"stürzt", erfolgWort:"landet sauber",
      // BUDGET-KONSERVIERUNG (15.11., Task #133, Chris: "budget konservierung sollte eigentlich
      // jetzt fuer alle 20 diszis schon gelten!"): EIN multiplikativer Zeilenschritt gegen die
      // GEMESSENEN Anteile -- jede Zelle eines Attributs mal (Matrix/Ist)^0,6, je Rolle wieder
      // auf 100 normiert (Mittel beider Saatstroeme vorher: dexterity 24,5 % gegen Matrix 18,
      // charisma 23,8 % gegen 28, speed 5,5 % gegen 10). Gemessen (messe-arena-einfluss.mjs
      // eiskunstlauf 48): Pp 18,8/19,8 -> 10,6/12,0 (Saatversatz 0 / 10 000 000), Gegenprobe auf
      // dem ungesehenen Strom 20 000 000: 11,2. rho je Spiel (miss-alle-disziplinen.mjs 24
      // eiskunstlauf) 0,912 -> 0,927, Spannweite 0,021, Saison 0,965.
      rezept:{
        GRUNDLAGE:    {charisma:54,spirit:30,dexterity:16},
        SPITZENMOMENT:{dexterity:36,speed:41,awareness:23},
        TECHNIK:      {dexterity:38,awareness:37,intelligence:25},
        PUBLIKUM:     {charisma:71,spirit:29},
        NERVEN:       {determination:42,awareness:30,intelligence:28},
        AUSDAUER:     {spirit:43,determination:31,dexterity:26},
        WAGNIS:       {speed:57,dexterity:22,awareness:21}
      }
    },

