  // ================= stepParcours(): DER LAEUFER SELBST REAGIERT (Ziel 3, Opus-Plan =========
  // Zehn-Disziplinen 10.09., Abschnitt 4.3, M2). Bisher reagierte an einer Falle sichtbar nur
  // die Falle (zeichneFalleTakeshi, Ticker, schwebende Texte) — der Laeufer selbst lief mit
  // unveraendertem Schrittzyklus weiter, auch waehrend er festhing oder gerade lag. Diese
  // Funktion liest AUSSCHLIESSLICH Felder, die stepSpurt() (oben, `:19486ff`) laengst schreibt
  // und die schon VOR dieser PR fuer die eigentliche Simulation galten (`u.huerde`, `u.stolper`,
  // `u.fallen[].aus`, `u.raus`) — genau der "NUR gelesen, nie geschrieben"-Vertrag, den
  // stepKuer() fuer u.aktuell/u.summe vormacht (s. Kommentar dort, `:12013`). Geschrieben
  // werden nur NEUE, praesentationale `viz*`-Felder: kein `rr()`, kein `u.pos`, keine
  // Ruecklesung durch `MOTOREN["takeshis-castle"].wert()` — derselbe Vertrag wie
  // `buehnenBewegung()` (`:11870-11878`) und `bahnBewegung()` selbst (Kommentar oben, `:20020`).
  //
  // ZUSTAENDE, alle aus vorhandenen Daten abgeleitet (Plan-Wortlaut):
  //   laufen         -- Normalzustand, weder Falle noch Sturz.
  //   fallenkontakt  -- u.huerde>0: der Laeufer haengt gerade in einer Falle (Zeitpreis
  //                     laeuft, egal ob es am Ende sauber, mit Durchbruch oder als Sturz
  //                     endet). u.vizFalleTyp haelt fest WELCHE (aus u.fallen[].typ), fuer M4.
  //   sturz          -- die Falle endete als echter Sturz (u.fallen[].aus==='sturz'), solange
  //                     der physische Stolper-Malus (u.stolper) laeuft. `durchbruch` (WUCHT
  //                     gelingt, kurzer u.stolper) zaehlt bewusst NICHT als Sturz -- das ist
  //                     Muskel, kein Fallen, s. BAHN_ART-Kommentar "durchgebrochen" `:19708`.
  //   aufrappeln     -- rein kosmetischer Nachlauf, sobald u.stolper physisch abgelaufen ist:
  //                     ohne ihn sprang die Figur im selben Bild von "liegt" auf "rennt voll",
  //                     was bei einer Sturzdisziplin unglaubwuerdig aussah. `vizAufrappelnT`
  //                     ist ein NEUER, rein visueller Timer -- er verlaengert nichts an der
  //                     Simulation (die laeuft ab `u.stolper<=0` bereits mit vollem Tempo
  //                     weiter, s. tempoVon `:19372`), nur die Anzeige zeigt kurz ein Taumeln.
  //   ausgeschieden  -- u.raus (die bestehende Nerven-Ausscheide-Bedingung, `:19749-19769`,
  //                     im Rezept-Kommentar "wer dreimal faellt, ist raus" beschrieben, `:18350`
  //                     -- ein Zaehler dafuer ist nicht noetig, u.raus deckt es ab).
  //
  // Kein init-Block in der LAEUFER-Fabrik noetig: wie u.vizSpur bei stepKuer (`:12033`)
  // initialisiert sich jedes Feld beim ersten Bild dieser Funktion selbst.
  const PARCOURS_AUFRAPPELN_T=0.35;
  function stepParcours(dt,art){
    // EIGENE SCHRITTPHASE STATT DER EINGEFRORENEN WELTUHR (Bahn-Animation, 14.09.), derselbe
    // Befund und dieselbe Formel wie bei stepStaffel (s. dortiger Kommentar) und stepZeitfahren
    // (Ursprung, PR #908): `t` zaehlt auf der Bahn nie hoch, also braucht jede Bahn-Disziplin
    // ihre eigene, aus `u.v` gespeiste Phase, sonst bleibt der Bildindex in zeichneSprite()
    // je Laeufer konstant. Anders als bei Staffel gibt es bei Takeshi keinen "wartet"-Zustand
    // -- alle Laeufer starten gemeinsam (kein `startAbstand`, s. BAHN_ART-Kommentar bei
    // bahnRangliste) -- deshalb reicht dieselbe Bedingung wie bei Zeitfahren/Climbing,
    // `u.fertig==null`. u.v ist ueber tempoVon() bereits 0, waehrend `u.huerde>0` (in einer
    // Falle haengend, s. dort `*(u.huerde>0?0:1)`) -- die Schrittphase bleibt also von selbst
    // stehen, waehrend der Laeufer feststeckt, ohne dass diese Funktion das extra pruefen
    // muesste. Waehrend eines echten Sturzes (u.stolper>0, vizZustand "sturz") zeigt
    // zeichneSprite ohnehin die feste "liegt"-Pose ueber `u.down` (s. dort `u.down?n-1:...`),
    // unabhaengig vom Wert dieser Phase -- ein Weiterlaufen der Phase waehrend des Liegens
    // aendert also nichts Sichtbares. DERSELBE VERTRAG wie oben: neues, rein
    // praesentationales viz*-Feld, kein rr(), keine Ruecklesung in wert().
    const dtSicht=dt*zeitFaktor();
    for(const u of LAEUFER){
      if(u.vizZustand==null){ u.vizZustand="laufen"; u.vizFalleTyp=null; u.vizAufrappelnT=0; u.vizSchritt=(u.id||0)*2.3; }
      if(u.fertig==null)u.vizSchritt+=dtSicht*Math.max(0,u.v||0)/BAHN_SCHRITT_PX;
      if(u.raus){ u.vizZustand="ausgeschieden"; continue; }
      if(u.fertig!=null){ u.vizZustand="laufen"; u.vizFalleTyp=null; continue; }
      const letzteFalle=(u.fallen&&u.fallen.length)?u.fallen[u.fallen.length-1]:null;
      if(u.stolper>0 && letzteFalle && letzteFalle.aus==="sturz"){
        u.vizZustand="sturz"; u.vizFalleTyp=letzteFalle.typ; u.vizAufrappelnT=PARCOURS_AUFRAPPELN_T;
      } else if(u.vizZustand==="sturz"){
        // u.stolper ist in diesem Bild abgelaufen -- physisch rennt die Figur schon wieder
        // voll (s. Kommentar oben), der Uebergang bleibt rein kosmetisch beim Taumeln.
        u.vizZustand="aufrappeln";
      } else if(u.vizZustand==="aufrappeln"){
        u.vizAufrappelnT=Math.max(0,u.vizAufrappelnT-dt);
        if(u.vizAufrappelnT<=0){ u.vizZustand="laufen"; u.vizFalleTyp=null; }
      } else if(u.huerde>0){
        u.vizZustand="fallenkontakt";
        if(letzteFalle)u.vizFalleTyp=letzteFalle.typ;
      } else {
        u.vizZustand="laufen"; u.vizFalleTyp=null;
      }
    }
  }

