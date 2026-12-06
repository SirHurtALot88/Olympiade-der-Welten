  // ================== TENNIS BEWEGT SICH (stepTennis, Feinschliff-Recherche 21-09, M2) ========
  // Scorecard-Fund (docs/design/tennis-feinschliff-recherche-21-09.md Abschnitt 3): M2 (eigene
  // Bewegungs-/Schrittlogik) stand offen, obwohl zeichneTennis() (:15962 ff., Feinschliff
  // 14.09.) schon einen Ballwechsel zeichnet -- der Fortschritt kam bislang aus einer reinen
  // Ableitung von u.lunge (":16011" alt: "1-schlaeger.lunge/0.5"), keiner echten Zustandsmaschine.
  // Diese Funktion ist der Nachzug, exakt nach dem Vorbild von stepFechten() (":15252" oben,
  // "Ziel 10") -- derselbe "harte Vertrag", woertlich uebernommen:
  //
  // HARTER VERTRAG WIE BEI stepFechten()/stepSchach()/stepCypher(): niemals rr(), niemals
  // u.summe/u.runden/u.aktuell/u.vorteil/u.zweikampf/u.lunge/buehneAkt/buehneZeiger/done
  // anfassen -- geschrieben werden AUSSCHLIESSLICH neue, praesentationale viz*-Felder
  // (vizSchlagPhase/vizSchlagT/vizSchlagAktuell/vizSchlagBounceT/vizSchlagBob). u.runden/
  // u.aktuell werden NUR GELESEN, nie geschrieben -- exakt das Muster, das stepFechten() fuer
  // dieselben zwei Felder nutzt. disziplinProbe()/miss-alle-disziplinen.mjs duerfen diese
  // Funktion mit jedem Frame mitlaufen lassen, ohne dass sich eine Rangtreue-Zahl bewegt.
  // Rezept/wert()/rundenN/failAbzug (BUEHNE_ART.tennis) sind in dieser PR nicht angefasst.
  //
  // VIER PHASEN STATT DER ZWEI BEI TENNIS_PHASEN (Vorbild: stepFechten()s vier Phasen ggue.
  // den zwei ruhend/schlag-Requisitenposen): "bereit" (Default/nach Rueckkehr), "ausholen"
  // (der Ball ist noch in der Hand, der Schlaeger schwingt aus -- erkannt wie bei
  // stepFechten() ueber einen u.vizSchlagAktuell-Vergleich gegen u.aktuell), "treffer" bzw.
  // "fehlschlag" (abhaengig von r.ereignis===art.erfolgWort, exakt das Feld, das
  // zeichneTennis() heute schon liest, s. dort), "erholen" (der Ballwechsel ist entschieden,
  // der Schlaeger kehrt in die Grundstellung zurueck). u.vizSchlagT ist die Phasenuhr
  // (Vorbild u.vizFechtT). Die drei Zeitkonstanten summieren sich auf genau
  // BUEHNE_ART.tennis.rundenDauer (60/(10*6*2)=0,5s) -- derselbe Gesamtrahmen, den der alte
  // u.lunge-Ablauf schon abdeckte, nur jetzt in sichtbar unterschiedene Abschnitte zerlegt
  // statt einer einzigen linearen Rampe.
  //
  // WARUM SFX() HIER UND NICHT IN zeichneTennis() (A4, Ton-Katalog TON_KATALOG.tennis unten):
  // zeichneTennis() laeuft jeden Render-Frame -- ein sfx()-Aufruf direkt in dessen
  // Treffer/Fehlschlag-Zweig ohne einen Einmal-Wächter wuerde den Ton bei jedem Frame der
  // gesamten Flugdauer neu abfeuern (spuerbares Ton-Stottern). Die Erkennungs-Schleife hier
  // laeuft dagegen garantiert nur EINMAL je frisch enthuelltem Zug (derselbe
  // u.vizSchlagAktuell-Vergleich, der auch die Phase umschaltet) -- exakt das Muster, das
  // stepFechten() fuer sfx("fechten","klingen"/"treffer"/"halt") bereits nutzt (:15274/:15280)
  // und das stepCypher() fuer Breaking ebenso (sfx("breaking","hieb") direkt aus einer
  // step*-Funktion, s. Kommentar dort). Alle drei Ereignisse (aufschlag/ass/netz) feuern damit
  // exakt einmal pro Ballwechsel, im selben Frame, in dem der Zug enthuellt wird.
  //
  // ANTI-FREEZE (wie u.vizFechtBounceT bei stepFechten()): u.vizSchlagBounceT laeuft IMMER,
  // auch ausserhalb eines aktiven Ballwechsels -- ein sehr kleiner, dauerhafter
  // Grundstellungs-Wipper (zeichneTennis() liest ihn als vizSchlagBob), damit ein wartender
  // Spieler nie als Standbild einfriert.
  const TENNIS_AUSHOL_T=0.12, TENNIS_FLUG_T=0.26, TENNIS_ERHOL_T=0.12;
  // T-B3 -- SCHLAGARTEN ALS ANIMATIONSVARIANTEN (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b:
  // "verschiedene schläge, spielbälle etc sollen gespielt werden"). Rein kosmetisch: `bogen`
  // skaliert die Flugkurvenhoehe (s. flugPunkt() in zeichneTennis()), `dauerMul` die
  // Flugdauer (TENNIS_FLUG_T*dauerMul, s. u.vizFlugDauer unten) -- keins von beiden ruehrt
  // punkte/erfolg/wert() an. Aufschlag ist immer die Schlagart des Aufschlaegers (ein
  // zweiter Aufschlag-Fehler gehoert nicht in dieses Paket, s. PR-Beschreibung); die vier
  // uebrigen Namen sind die, die Chris nennt ("verschiedene schläge"), gewaehlt per
  // kuerHash() (s. Kommentar an der Aufrufstelle), nicht rr().
  const TENNIS_SCHLAG_STIL={
    aufschlag: {bogen:0.55,dauerMul:0.85},
    grundlinie:{bogen:1.00,dauerMul:1.00},
    slice:     {bogen:0.65,dauerMul:0.92},
    volley:    {bogen:0.40,dauerMul:0.62},
    lob:       {bogen:2.10,dauerMul:1.35},
    stopp:     {bogen:0.85,dauerMul:0.58},
  };
  const TENNIS_SCHLAG_NAMEN=["grundlinie","slice","volley","lob","stopp"];
  function stepTennis(dt,art){
    if(!TEILNEHMER.length)return;
    // ERKENNUNG "FRISCH ENTHUELLT" (Vorbild: stepFechten()s u.vizFechtAktuell-Vergleich).
    // Tennis laeuft wie Fechten OHNE Spotlight -- alle Bretter gleichzeitig -- deshalb hier
    // eine Schleife ueber ALLE Teilnehmer statt nur ueber ein Brettpaar.
    for(const u of TEILNEHMER){
      if(u.brett==null)continue; // Sicherheitsnetz, sollte bei art.duell nie greifen.
      if(u.vizSchlagAktuell==null)u.vizSchlagAktuell=-1;
      if(u.aktuell>=0 && u.aktuell!==u.vizSchlagAktuell){
        u.vizSchlagAktuell=u.aktuell;
        u.vizSchlagPhase="ausholen"; u.vizSchlagT=0;
        const r=u.runden[u.aktuell];
        // T-B3 -- WIRKLICHER PUNKTGEWINNER STATT EIGENER ROLLE (Ballwechsel-als-Bild,
        // 14.10., K8/Punkt 25b): bisher entschied NUR die eigene, unabhaengige Rolle dieser
        // Seite (r.ereignis===art.erfolgWort), ob der Ball hier als Treffer oder Fehlschlag
        // lief -- das kann dem wirklichen Punktgewinner (r.punktGewinner, T-F1a/PR #1135)
        // widersprechen: eine Seite konnte ihren eigenen Ballwechsel als Treffer zeigen,
        // obwohl sie laut Nullsummen-Vergleich den Punkt verlor (und umgekehrt), weil keiner
        // der beiden Werte den anderen kannte -- einer der "optischen Bugs", die Chris ohne
        // Beleg nannte. Jetzt liest dieselbe Stelle den schon berechneten ECHTEN Vergleich,
        // gespeichert auf `u.vizPunktGewonnen` (von der Phasen-Uhr unten weitergelesen, s.
        // dortiger Kommentar), statt ihn aus `ereignis` zu raten.
        const gegnerBrett=TEILNEHMER.find(x=>x.brett===u.brett&&x.side!==u.side);
        const rg=gegnerBrett?gegnerBrett.runden[u.aktuell]:null;
        const serverSeite=r?r.aufschlag:null;
        const warGewinner=!!r&&r.punktGewinner===u.side;
        const serviert=serverSeite!=null&&serverSeite===u.side;
        u.vizPunktGewonnen=warGewinner;
        // Alle drei Ereignisse feuern hier, im Enthuellungs-Frame -- derselbe Zeitpunkt, zu
        // dem stepFechten() seine sfx()-Aufrufe abfeuert, obwohl die zugehoerige Ausfall-
        // Animation dort ebenfalls erst danach ablaeuft (s. Vertrags-Kommentar oben).
        sfx("tennis","aufschlag");
        if(warGewinner)sfx("tennis","ass"); else sfx("tennis","netz");
        // ZIEL AUS DEM AUSGANG RUeCKWAeRTS KONSTRUIERT (Fable-Konzept 5.8, woertlich: "ein
        // Winner geht in die Ecke, ein Fehler ins Aus"). `vorsprung` ist EXAKT derselbe
        // Vergleich wie bauBuehne()s art.duell-Block (":17589" ff., TENNIS_AUFSCHLAG_H nur
        // im Vergleich, nicht im Wurf) -- rein lesend, kein zweiter Wurf, keine neue
        // Konstante. Je groesser der Abstand, desto entschiedener der Punkt (Ass/Winner statt
        // knapper Kampfpunkt); `r.knapp` (derselbe Wurf wie in setz()) unterscheidet bei
        // einem verlorenen Punkt den eigenen Netzfehler (knapp daneben) vom klaren Aus
        // (deutlich geschlagen). Alle vier Werte sind Felder, die der Rundeneintrag laut
        // Konzept "schon trägt" -- kein neuer rr()-Aufruf.
        const eigenePunkte=(r?r.punkte:0)+(serviert?TENNIS_AUFSCHLAG_H:0);
        const gegnerPunkte=(rg?rg.punkte:eigenePunkte)+(!serviert&&serverSeite!=null?TENNIS_AUFSCHLAG_H:0);
        const vorsprung=Math.abs(eigenePunkte-gegnerPunkte);
        const geometrie=tennisPlatzGeometrie();
        const gegnerSeite=1-u.side; // 0=oben/topY, 1=unten/botY (s. zeichneTennis() fyOben/fyUnten)
        const cornerHash=kuerHash(u.id,u.aktuell*7+2), stilHash=kuerHash(u.id,u.aktuell*7+5);
        let modus,zielY,zielFrac;
        if(warGewinner){
          modus=(serviert&&vorsprung>=TENNIS_AUFSCHLAG_H+6)?"ass":(vorsprung>=12?"winner":"kampf");
        } else {
          modus=(r&&r.knapp)?"netz":"aus";
        }
        if(modus==="netz"){
          // Eigener unerzwungener Fehler: der Ball stirbt am Netz, meist nahe der Mitte.
          zielY=geometrie.netY; zielFrac=0.30+cornerHash*0.4-0.2;
        } else if(modus==="aus"){
          // Deutlich geschlagen oder selbst daneben: der Ball fliegt UeBER die gegnerische
          // Grundlinie hinaus -- bisher gab es diesen Fall optisch gar nicht (vizFlugFrac
          // blieb bei 0.5/1, nie darueber hinaus auf der Gegnerseite), genau Chris' "auch
          // mal ins aus".
          const tiefe=gegnerSeite===0?(geometrie.netY-geometrie.topY):(geometrie.botY-geometrie.netY);
          zielY=geometrie.netY+(gegnerSeite===0?-1:1)*tiefe*1.22;
          zielFrac=0.78+cornerHash*0.5; // oft, aber nicht immer, auch seitlich im Aus
          if(cornerHash<0.5)zielFrac=-zielFrac;
        } else {
          // "ass"/"winner"/"kampf": der Ball landet IM Feld der Gegenseite. Ass/Winner nahe
          // der Linie in einer Ecke (Primaerweg aus dem Konzept: "ein Winner geht in die
          // Ecke"), ein Kampfpunkt zentraler auf dem Platz.
          const tiefeAnteil=modus==="kampf"?(0.25+cornerHash*0.35):(0.62+cornerHash*0.3);
          const tiefeIn=gegnerSeite===0?(geometrie.netY-geometrie.topY):(geometrie.botY-geometrie.netY);
          zielY=geometrie.netY+(gegnerSeite===0?-1:1)*tiefeIn*tiefeAnteil;
          zielFrac=modus==="kampf"?(cornerHash*0.8-0.4):(0.58+cornerHash*0.35);
          if(stilHash<0.5)zielFrac=-zielFrac;
        }
        const breite=geometrie.breiteBei(zielY)*geometrie.einzugAussen;
        u.vizZielX=W/2+zielFrac*breite;
        u.vizZielY=zielY;
        u.vizFlugModus=modus;
        // Aufschlaeger schlaegt immer auf, sonst eine der vier Rest-Schlagarten aus Chris'
        // Liste -- reine Animationsvariante (TENNIS_SCHLAG_STIL), beeinflusst nur Bogen/
        // Flugdauer, nie punkte/erfolg.
        const stil=serviert?"aufschlag":TENNIS_SCHLAG_NAMEN[Math.min(TENNIS_SCHLAG_NAMEN.length-1,Math.floor(stilHash*TENNIS_SCHLAG_NAMEN.length))];
        u.vizSchlagArt=stil;
        u.vizFlugBogen=TENNIS_SCHLAG_STIL[stil].bogen;
        u.vizFlugDauer=TENNIS_FLUG_T*TENNIS_SCHLAG_STIL[stil].dauerMul;
        // "MAL ERREICHEN SIE DEN BALL MAL NICHT" (Chris, woertlich): wer einen Punkt klar
        // verliert (Ass/Winner GEGEN diese Seite), kommt nur noch halb heran -- ein eigener
        // Netzfehler oder ein knapper Kampfpunkt ist dagegen "erreicht, nur daneben/zu spaet"
        // und bleibt bei voller Reichweite. zeichneTennis() liest dieses Feld fuer den
        // seitlichen Vorbewegungs-Versatz der Spielerfigur (kein neuer Bewegungs-Zustand wie
        // u.x/u.y -- rein additiv auf dem bestehenden festen Nahansicht-Platz).
        u.vizReichweite=(warGewinner||modus==="netz"||vorsprung<12)?1:0.4;
        if(modus==="aus"){
          // T-B2 -- HAWK-EYE-INSET NUR BEI EINEM "AUS", DAS DAS VORZEICHEN DES VORTEILS
          // KIPPT (Dokument: "derselbe seltene Moment wie vorteilKipptBig") -- dieselbe
          // Bedingung wie der Fuehrungswechsel-Highlight in stepBuehne()s feed()-Kommentar
          // (":16443" ff.), hier rein aus dem bereits enthuellten `verlauf`-Paar dieses
          // Ballwechsels abgeleitet.
          const vN=(u.aktuell>=0&&u.verlauf)?u.verlauf[u.aktuell]:0;
          const vP=(u.aktuell>0&&u.verlauf)?u.verlauf[u.aktuell-1]:0;
          u.vizFlugKipp=u.aktuell>0&&Math.sign(vN)!==Math.sign(vP);
        } else u.vizFlugKipp=false;
      }
    }
    // PHASEN-UHREN. Getrennt von der Erkennungs-Schleife oben, damit ein frisch auf
    // "ausholen" gesetzter Teilnehmer in DEMSELBEN Frame schon eine (winzige)
    // Fortschrittszahl bekommt statt einen Frame lang bei 0 zu haengen -- dieselbe
    // Reihenfolge wie bei stepFechten().
    for(const u of TEILNEHMER){
      if(u.brett==null)continue;
      const phase=u.vizSchlagPhase;
      if(phase==="ausholen"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=TENNIS_AUSHOL_T){
          // T-B3: liest jetzt `u.vizPunktGewonnen` (der echte T-F1a-Punktgewinner, von der
          // Erkennungs-Schleife oben gesetzt), nicht mehr die eigene `ereignis`-Rolle -- s.
          // Kommentar dort.
          u.vizSchlagPhase=u.vizPunktGewonnen?"treffer":"fehlschlag"; u.vizSchlagT=0;
        }
      } else if(phase==="treffer"||phase==="fehlschlag"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=(u.vizFlugDauer||TENNIS_FLUG_T)){
          u.vizSchlagPhase="erholen"; u.vizSchlagT=0;
          // T-B2 -- AUFSPRUNGMARKE (Dokument Abschnitt 6): "bleibt 2,5s liegen und
          // verblasst" -- gesetzt genau am Ende des Flugs (derselbe Zeitpunkt, an dem der
          // Ball in zeichneTennis() verschwindet), liest `vizFlugModus`/`vizZielX`/
          // `vizZielY` von oben weiter, bis dieser Timer abgelaufen ist.
          u.vizBallMarkT=2.5;
        }
      } else if(phase==="erholen"){
        u.vizSchlagT=(u.vizSchlagT||0)+dt;
        if(u.vizSchlagT>=TENNIS_ERHOL_T){ u.vizSchlagPhase="bereit"; u.vizSchlagT=0; }
      }
      if(u.vizBallMarkT>0)u.vizBallMarkT=Math.max(0,u.vizBallMarkT-dt);
      // GRUNDSTELLUNGS-WIPPER (Anti-Freeze) -- laeuft immer, unabhaengig von der Phase oben;
      // `+u.id` phasenverschiebt jeden Spieler gegen die anderen, damit nicht alle im
      // Gleichtakt wippen (wortgleiches Muster zu stepFechten()s vizFechtBob).
      u.vizSchlagBounceT=(u.vizSchlagBounceT||0)+dt;
      u.vizSchlagBob=Math.sin(u.vizSchlagBounceT*6.2+u.id)*1.2;
    }
  }
  // true waehrend der Schlaeger sichtbar aktiv ist (Ausholen bis zum Ende des Ballwechsels) --
  // von zeichneTennis() fuer den Ballflug UND von zeichneSprite() fuer die Schlaeger-Pose
  // (":3477"/":3628", ersetzt das dortige `u.lunge>0`) gelesen. Reine Ableitung aus
  // u.vizSchlagPhase, kein weiterer Zustand.
  function tennisSchlagAktiv(u){
    const p=u.vizSchlagPhase;
    return p==="ausholen"||p==="treffer"||p==="fehlschlag";
  }

