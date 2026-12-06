  // ================== ZIEL 10: FECHTEN BEWEGT SICH (stepFechten) ==================
  // Scorecard-Fund (docs/design/gesamtstand-fertigstellungsgrad-alle-disziplinen-09-10.md,
  // Fechten-Zeile, 16.09.): Movement 35 %, Assets 55 % — mit Abstand die schwaechsten zwei
  // Achsen. Seit dem Chassis-Umzug (03.09., docs/design/tennis-fechten-buehne-umsetzung.md)
  // lief Fechten rein optisch ueber den generischen Buehnen-Duell-Zweig (wie Speed-Schach/
  // Tennis VOR deren eigener Politur): kein eigenes Buehnenbild, keine eigene Bewegung, keine
  // Waffen-Requisite in der Hand (s. FECHTEN_HAND-Kommentar oben bei DISZIPLIN_PROP).
  // `BUEHNE_ART.fechten` traegt das Flag `fechten:true` und buehnenBewegung() den
  // typeof-gewachten Aufruf schon seit PR 0.3 ("Ziel 10") — diese Funktion ist der Nachzug,
  // den der Kommentar dort ankuendigt.
  //
  // HARTER VERTRAG WIE BEI stepSchach()/stepCypher() (Kommentar dort woertlich uebernommen):
  // niemals rr(), niemals u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/
  // buehneZeiger/done anfassen — nur neue, praesentationale `viz*`-Felder auf `u`.
  // disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese Funktion mit jedem Frame
  // mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt. Rezept/wert()/Erfolgskurve/
  // rundenN/failAbzug (BUEHNE_ART.fechten) sind in dieser PR nicht angefasst.
  //
  // WARUM EINE ECHTE ZUSTANDSMASCHINE, NICHT NUR u.lunge ABLESEN (wie zeichneTennis() es fuer
  // den Ballwechsel tut): ein Ausfallschritt braucht drei sichtbar unterschiedene Phasen (hin,
  // zurueck, Grundstellung), eine Parade eine vierte, unabhaengige — die noetig ist, WEIL sie
  // an ein Ereignis (den Fehlschlag) auf einem ANDEREN Teilnehmer haengt als dem, der gerade
  // enthuellt wurde (dem Angreifer). Dafuer gibt es kein bestehendes viz*-Feld, deshalb der
  // eigene, u.aktuell-getriebene Zustandsautomat wie bei stepSchach()/stepCypher().
  //
  // ZUSTAENDE (u.vizFechtPhase): "engarde" (Grundstellung, Default/nach Rueckkehr), "ausfall"
  // (der Angreifer stoesst nach vorn), "erholung" (derselbe Angreifer geht zurueck in die
  // Grundstellung), "parade" (der GEGNER weicht/pariert bei einem Fehlschlag des Angreifers,
  // s. Auftrag Punkt 1). u.vizFunkeT ist unabhaengig davon ein reiner Anzeige-Timer fuer den
  // Klingenkontakt-Effekt bei einem Treffer (auf BEIDEN Beteiligten gesetzt, s.
  // zeichneFechten()).
  //
  // ANTI-FREEZE (M1, dasselbe wiederkehrende Risikomuster wie in der Scorecard unter
  // "eingefrorene Sprite-Animation" beschrieben): u.vizFechtBounceT laeuft IMMER, auch
  // ausserhalb von Ausfall/Parade — ein sehr kleiner, dauerhafter Grundstellungs-Wipper
  // (zeichneFechten() liest ihn als vizFechtBob), damit ein wartender Fechter nie als
  // Standbild einfriert, selbst wenn gerade kein Treffer/Fehlschlag enthuellt wird.
  const FECHT_AUSFALL_T=0.22, FECHT_ERHOL_T=0.24, FECHT_PARADE_T=0.28, FECHT_FUNKE_T=0.24;
  const FECHT_AUSFALL_PX=30, FECHT_PARADE_PX=11;
  // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1): 2,5 s
  // Nachleuchten, genau das "Nachleuchten"-Prinzip aus Abschnitt 2.4 des Dokuments (ein
  // Ereignis von 0,5 s hinterlaesst eine Spur, die laenger stehen bleibt als das Ereignis
  // selbst).
  const FECHT_LAMPE_T=2.5;
  function stepFechten(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild schachUhrWert()/vizSchachHalb-Vergleich bei
    // stepSchach oben): u.vizFechtAktuell haelt fest, welchen Durchgang diese Funktion fuer
    // `u` zuletzt gesehen hat. Anders als bei Speed-Schach (ein einzelnes Fokus-Brett) laeuft
    // Fechten OHNE Spotlight — alle Bretter gleichzeitig, wie bei Tennis — deshalb hier eine
    // Schleife ueber ALLE Teilnehmer statt nur ueber ein Brettpaar.
    for(const u of TEILNEHMER){
      if(u.brett==null)continue; // Sicherheitsnetz, sollte bei art.duell nie greifen.
      if(u.vizFechtAktuell==null)u.vizFechtAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizFechtAktuell){
        u.vizFechtAktuell=u.aktuell;
        u.vizFechtPhase="ausfall"; u.vizFechtT=0;
        const r=u.runden[u.aktuell];
        // F-B1 -- TREFFERLAMPE (s. FECHT_LAMPE_T-Kommentar oben): leuchtet auf der Seite
        // dieses Fechters, unabhaengig vom Gegner (der eigene Erfolg zaehlt, auch wenn der
        // Gegner denselben Gang ebenfalls trifft -- Doppeltreffer, Dokument-Tabelle
        // Abschnitt 5: beide Lampen leuchten dann unabhaengig voneinander, eine je Seite).
        if(r&&r.ereignis===art.erfolgWort)u.vizLampeT=FECHT_LAMPE_T;
        const gegner=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        if(gegner){
          if(r&&r.ereignis===art.erfolgWort){
            // TREFFER: Klingenkontakt-Funke auf BEIDEN Fechtern dieses Brettes
            // (zeichneFechten() zeichnet ihn einmal am Beruehrungspunkt, s. dort) — der Gegner
            // bleibt sonst in seiner aktuellen Phase (kein Ausweich-Sonderfall bei einem
            // Treffer, nur bei einem Fehlschlag, s. Auftrag Punkt 1).
            u.vizFunkeT=FECHT_FUNKE_T; gegner.vizFunkeT=FECHT_FUNKE_T;
            sfx("fechten","klingen"); sfx("fechten","treffer");
          } else {
            // FEHLSCHLAG: der Gegner pariert/weicht aus — eigener Zustand auf dem GEGNER,
            // nicht auf dem Angreifer (der bleibt im Ausfall, s. Auftrag Punkt 1: "ein
            // Parade-Ausweichen bei Fehlschlag" ist eine Reaktion des Verteidigers).
            gegner.vizFechtPhase="parade"; gegner.vizFechtT=0;
            sfx("fechten","klingen"); sfx("fechten","halt");
          }
        }
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein FRISCH auf
    // "ausfall"/"parade" gesetzter Teilnehmer in DEMSELBEN Frame schon eine (winzige)
    // Fortschrittszahl bekommt statt einen Frame lang bei 0 zu haengen — dieselbe Reihenfolge
    // wie bei stepKuer/stepCypher (erst Ereignis erkennen, danach alle Uhren einmal
    // weiterlaufen lassen).
    for(const u of TEILNEHMER){
      if(u.brett==null)continue;
      if(u.vizFunkeT>0)u.vizFunkeT=Math.max(0,u.vizFunkeT-dt);
      if(u.vizLampeT>0)u.vizLampeT=Math.max(0,u.vizLampeT-dt);
      const phase=u.vizFechtPhase;
      if(phase==="ausfall"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_AUSFALL_T){ u.vizFechtPhase="erholung"; u.vizFechtT=0; }
      } else if(phase==="erholung"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_ERHOL_T){ u.vizFechtPhase="engarde"; u.vizFechtT=0; }
      } else if(phase==="parade"){
        u.vizFechtT=(u.vizFechtT||0)+dt;
        if(u.vizFechtT>=FECHT_PARADE_T){ u.vizFechtPhase="engarde"; u.vizFechtT=0; }
      }
      // GRUNDSTELLUNGS-WIPPER (M1, Anti-Freeze) — laeuft immer, unabhaengig von der Phase
      // oben; `+u.id` phasenverschiebt jedes Brett gegen die anderen, damit nicht alle
      // Fechter im Gleichtakt wippen.
      u.vizFechtBounceT=(u.vizFechtBounceT||0)+dt;
      u.vizFechtBob=Math.sin(u.vizFechtBounceT*6.2+u.id)*1.4;
    }
  }
  // Vorschub in Pixeln Richtung Gegner (positiv) bzw. von ihm weg (negativ), aus dem
  // aktuellen u.vizFechtPhase/u.vizFechtT — reine Ableitung, kein weiterer Zustand. Von
  // zeichneFechten() gelesen, direkt neben der Zustandsmaschine platziert, deren Felder sie
  // liest.
  function fechtVersatz(u){
    const t=u.vizFechtT||0;
    if(u.vizFechtPhase==="ausfall")return FECHT_AUSFALL_PX*Math.min(1,t/FECHT_AUSFALL_T);
    if(u.vizFechtPhase==="erholung")return FECHT_AUSFALL_PX*Math.max(0,1-t/FECHT_ERHOL_T);
    if(u.vizFechtPhase==="parade")return -FECHT_PARADE_PX*Math.sin(Math.PI*Math.min(1,t/FECHT_PARADE_T));
    return 0;
  }

