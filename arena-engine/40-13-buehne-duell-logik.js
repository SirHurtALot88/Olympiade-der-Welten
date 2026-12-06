  };
  let buehneDisc="gewichtheben";
  const BB=()=>BUEHNE_ART[buehneDisc]||BUEHNE_ART.gewichtheben;
  const istBuehne=(d)=>!!BUEHNE_ART[d];

  // VOKABULAR-BEREINIGUNG (30.09., docs/design/f1-broadcast-audit-runde-2-30-09.md
  // Abschnitt 3.3/Prio-1-Punkt-5): Tennis und Fechten teilten sich bisher hartcodiert
  // Schach-Vokabular ("Brett"/"Zug"/"Vorteil") mit Speed-Schach, obwohl die jeweils
  // eigenen Canvas-Zeichenfunktionen (zeichneTennis/zeichneFechten) schon länger
  // "Platz"/"Ballwechsel" bzw. "Bahn"/"Gang" schreiben. EINE Stelle für alle drei
  // Duell-Disziplinen (WERTUNG_DUELL() und der Ticker-/Callout-Zweig in stepBuehne())
  // statt drei Kopien — reiner Textbaustein, liest nur `art.tennis`/`art.fechten`
  // (bereits vorhandene Flags), keine neue Simulationslogik, kein `rr()`.
  //
  // FECHTEN BEKOMMT ZUSAeTZLICH EINEN ANDEREN WERT, NICHT NUR EIN ANDERES WORT: seit F1
  // (26.09., "TREFFER SIND DER STAND") entscheidet dort der Trefferstand, nicht der
  // laufende Vorteil (`v`/`u.verlauf`) — die alte Anzeige zeigte deshalb reale Fälle wie
  // "Brett 3 verloren (Vorteil +124)", ein Widerspruch, den kein Zuschauer auflösen kann.
  // `vort`/`vortTitel` bleiben deshalb bei Fechten Worte, aber WERTUNG_DUELL() liest für
  // Fechten den Trefferunterschied (eigene Treffer minus Treffer des Gegners), nicht
  // `verlauf` — exakt der Wert, den Ticker/Callout unten ebenfalls zeigen. Tennis ändert
  // NUR das Wort, nicht die Zahl (dort gibt es keinen solchen Widerspruch, s. Auftrag).
  function duellWorte(art){
    // T-F1a (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F1, Paket 2): "Punkt" hiess hier
    // bisher woertlich der kumulierte `verlauf`-Vorsprung, nur umbenannt (30.09.-Kommentar,
    // s. Git-Historie) -- Fables eigener Befund dazu: Tennis "spricht" das Wort, ohne die
    // Sache zu haben. Seit dem Nullsummen-Punkt-Vergleich im `art.duell`-Paarungsblock
    // (bauBuehne(), `r.punktGewinner`) gibt es jetzt EINEN diskreten Punktgewinner je
    // Ballwechsel -- die Tabellenspalte "Punkt" (WERTUNG_DUELL() unten) zeigt diesen echten
    // Abstand, "Stand" bleibt bewusst unveraendert der Vorsprung-basierte Brettsieger (s.
    // dortiger Kommentar) -- der Fuss-Text unten sagt das jetzt auch ausdruecklich.
    if(art.tennis)return {
      brett:"Platz", zug:"Ballwechsel", vort:"Punkt",
      zugTitel:"gespielte Ballwechsel",
      vortTitel:"Punktabstand aus dem Nullsummen-Vergleich (pro Ballwechsel gewinnt genau eine Seite den Punkt) auf diesem Platz",
      fuss:"„Pkt\" sind die eigenen Punkte aus den Ballwechseln (das Maß der Rangtreue), „Punkt\" ist der ECHTE Punktabstand aus dem Nullsummen-Vergleich (T-F1a) — pro Ballwechsel gewinnt genau eine Seite den Punkt, nicht mehr der kumulierte Vorsprung. „Stand\" "+(einMassNeu()?"entscheidet der Punktestand des Platzes (Doppel: beide Plätze zusammen)":"wird weiterhin aus dem Vorsprung entschieden (unveraendert)")+": + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
    if(art.fechten)return {
      brett:"Bahn", zug:"Gang", vort:"Treffer",
      zugTitel:"gefochtene Gänge",
      vortTitel:"Trefferstand gegen den Gegner auf dieser Bahn (eigene Treffer minus Treffer des Gegners)",
      fuss:"„Pkt\" sind die eigenen Punkte aus den Gängen (das Maß der Rangtreue), „Treffer\" ist der Trefferstand auf dieser Bahn gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Gang entschieden: "+(einMassNeu()?"+ Sieg, = Remis bei Treffergleichstand (½ : ½), − Niederlage. Die Mannschaft gewinnt nach Bahnen.":"+ Sieg, − Niederlage (kein Remis — die Degen-Priorität löst jeden Treffergleichstand auf).")+" „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
    return {
      brett:"Brett", zug:"Zug", vort:"Vorteil",
      zugTitel:"gespielte Züge",
      vortTitel:"laufender Vorteil gegen den Gegner in dieser Zeile",
      fuss:"„Pkt\" sind die eigenen Zugpunkte (das Maß der Rangtreue), „Vort\" der laufende Vorteil am Brett gegen den Gegner in derselben Zeile. „Stand\" wird erst nach dem letzten Zug entschieden: + Sieg, = Remis, − Niederlage. „Leist\" vergleicht die Punkte mit dem, was der Einsatzwert erwarten lässt."
    };
  }

