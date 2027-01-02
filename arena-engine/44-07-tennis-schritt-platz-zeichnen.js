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
        if(!(typeof tiRgStumm==="function"&&tiRgStumm(u))){ sfx("tennis","aufschlag"); if(warGewinner)sfx("tennis","ass"); else sfx("tennis","netz"); }   // Regie: uebersprungene Ballwechsel klingen nicht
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
        // Bei ausgelosten Baellen kann auch die Seite mit weniger Punkten gewinnen: dann kein Vorsprung (kein Ass/Winner).
        const vorsprung=tennisBallLos()&&r&&rg&&(eigenePunkte<gegnerPunkte)===warGewinner?0:Math.abs(eigenePunkte-gegnerPunkte);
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
  // ================== T-B1 -- TENNISPLATZ (Broadcast-Optik-Dokument 27-09, Abschnitt 4,
  // Prioritaet 1) ==================
  // "Die Nahansicht stellt die Spieler oben/unten -- genau die Hauptkamera-Perspektive jeder
  // Uebertragung. Ein Platz in Trapez-Perspektive dazwischen [...] Ohne diesen Schritt lesen
  // sich alle anderen Tennis-Vorschlaege nicht." Reine Kulisse -- liest nichts aus
  // TEILNEHMER, schreibt nichts, ruft nie rr() auf; dasselbe Wechsel-Fall-Bookkeeping wie
  // bodenShowcase()/bodenWettessen() daneben, falls wir GERADE von einer
  // Publikums-Loop-Buehne kommen. Belag fest Hartplatz blau (offene Frage 3 im Dokument,
  // Voreinstellung Chris: "fest Hartplatz blau; Belag bleibt reine Optik").
  // T-B3 -- GEMEINSAME PLATZ-GEOMETRIE (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b im Fable-
  // Konzept, docs/design/fable-konzept-chris-feedback-13-10.md Abschnitt 5.8): bodenTennis()
  // hielt topY/botY/netY/breiteBei()/einzugAussen bisher NUR lokal -- die Ballwechsel-Logik
  // (stepTennis()/zeichneTennis()) kannte den Platz selbst gar nicht und liess den Ball
  // deshalb immer entlang der EINEN festen Linie zwischen den beiden Spielerpunkten fliegen,
  // nie zu einer Ecke, nie wirklich ins Aus -- genau Chris' Befund ("die bälle sollen nicht
  // immer in die mitte fliegen ... auch mal ins aus"). Eine Quelle fuer die Linien wie
  // kuerFlaeche()/RINK() bei den anderen Baeuden, damit Zeichnung und Ballphysik nie
  // auseinanderlaufen.
  function tennisPlatzGeometrie(){
    // topY/botY liegen knapp ausserhalb der Spieler-Positionen aus zeichneTennis()
    // (fyOben=H*0.23/fyUnten=H*0.56), damit beide Kontrahenten sichtbar INNERHALB des
    // Platzes stehen.
    const topY=H*0.17, botY=H*0.615, netY=(topY+botY)/2;
    const topHalfAus=W*0.145, botHalfAus=W*0.30;
    const breiteBei=(y)=>topHalfAus+(botHalfAus-topHalfAus)*(y-topY)/(botY-topY);
    return {topY,botY,netY,breiteBei,einzugAussen:0.86}; // einzugAussen: Einzel-Seitenlinie als Anteil der Aussenlinie (Doppelgasse)
  }
  function bodenTennis(){
    if(hebenPublikumAn){ tonLoopStop(); hebenPublikumAn=false; }
    if(schachPublikumAn){ tonLoopStop(); schachPublikumAn=false; }
    if(eiskunstlaufPublikumAn){ tonLoopStop(); eiskunstlaufPublikumAn=false; }
    if(showcasePublikumAn){ tonLoopStop(); showcasePublikumAn=false; }
    if(ispyRaumAn){ tonLoopStop(); ispyRaumAn=false; }

    // TRAPEZ-PERSPEKTIVE: schmal oben (fern), breit unten (nah) -- dieselbe Kamera-Logik wie
    // eine echte Grundlinien-Uebertragung. Linien jetzt aus tennisPlatzGeometrie() (s.
    // Kommentar dort), nicht mehr lokal dupliziert.
    const {topY,botY,netY,breiteBei,einzugAussen}=tennisPlatzGeometrie();

    // KULISSE (Kulissen-Integration 07.11., s. kulisseZeichnen und scripts/baue-kulisse-
    // buehnen.py): Tribuene und Belag der PixelLab-Szene (Rasen, Sand, Hartplatz). Der Belag
    // liegt in der Kulisse schon genau im Trapez von tennisPlatzGeometrie() -- deshalb faellt
    // hier nur die gemalte Grundflaeche weg; Linien und Netz zeichnet der Motor weiter selbst.
    if(!kulisseZeichnen()){
    // GRUNDFLAECHE: dunkler Umraum -- der Platz selbst (unten) traegt schon genug Farbe,
    // anders als bodenBuehne()s neutrales violettes Podest braucht es hier keinen eigenen
    // Scheinwerferkegel-Akzent.
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#141826"); g.addColorStop(1,"#0a0c14");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    // Gruener Auslauf, dann blauer Hartplatz obendrauf (US-Open-Palette).
    ctx.fillStyle="#1c5c3a";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY)*1.4,topY-30); ctx.lineTo(W/2+breiteBei(topY)*1.4,topY-30);
    ctx.lineTo(W/2+breiteBei(botY)*1.35,botY+34); ctx.lineTo(W/2-breiteBei(botY)*1.35,botY+34);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle="#2a5f8f";
    ctx.beginPath();
    ctx.moveTo(W/2-breiteBei(topY),topY); ctx.lineTo(W/2+breiteBei(topY),topY);
    ctx.lineTo(W/2+breiteBei(botY),botY); ctx.lineTo(W/2-breiteBei(botY),botY);
    ctx.closePath(); ctx.fill();
    }

    // WEISSE LINIEN: Aussenlinie (Doppel), Einzel-Seitenlinien, Aufschlaglinien,
    // Mittelaufschlaglinie -- keine erfundene Form, das Standard-Tennisplatzbild.
    const linie=(x0,y0,x1,y1)=>{ctx.beginPath();ctx.moveTo(x0,y0);ctx.lineTo(x1,y1);ctx.stroke();};
    ctx.strokeStyle="rgba(255,255,255,.92)"; ctx.lineWidth=2;
    linie(W/2-breiteBei(topY),topY,W/2+breiteBei(topY),topY);
    linie(W/2-breiteBei(botY),botY,W/2+breiteBei(botY),botY);
    linie(W/2-breiteBei(topY),topY,W/2-breiteBei(botY),botY);
    linie(W/2+breiteBei(topY),topY,W/2+breiteBei(botY),botY);
    ctx.lineWidth=1.6;
    linie(W/2-breiteBei(topY)*einzugAussen,topY,W/2-breiteBei(botY)*einzugAussen,botY);
    linie(W/2+breiteBei(topY)*einzugAussen,topY,W/2+breiteBei(botY)*einzugAussen,botY);
    const aufTopY=netY-(netY-topY)*0.62, aufBotY=netY+(botY-netY)*0.62;
    linie(W/2-breiteBei(aufTopY)*einzugAussen,aufTopY,W/2+breiteBei(aufTopY)*einzugAussen,aufTopY);
    linie(W/2-breiteBei(aufBotY)*einzugAussen,aufBotY,W/2+breiteBei(aufBotY)*einzugAussen,aufBotY);
    linie(W/2,aufTopY,W/2,aufBotY);

    // NETZ: dunkles Band mit heller Bandkante auf halber Hoehe, Pfosten an beiden Enden.
    ctx.fillStyle="rgba(20,24,32,.85)";
    ctx.fillRect(W/2-breiteBei(netY)*1.08,netY-5,breiteBei(netY)*2.16,10);
    ctx.strokeStyle="rgba(255,255,255,.85)"; ctx.lineWidth=1.6;
    linie(W/2-breiteBei(netY)*1.08,netY-5,W/2+breiteBei(netY)*1.08,netY-5);
    ctx.fillStyle="#e8e2d0";
    ctx.fillRect(W/2-breiteBei(netY)*1.1-3,netY-9,6,18);
    ctx.fillRect(W/2+breiteBei(netY)*1.1-3,netY-9,6,18);
  }
  function zeichneTennis(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    tennisFokus=duellFokusWaehlen(tennisFokus,bretter,paar,art.rundenN,tennisSchlagAktiv);
    const maxVorteil=Math.max(1,...TEILNEHMER.map(x=>Math.abs(x.vorteil||0)));
    const posMap=new Map();

    ctx.textAlign="center";ctx.textBaseline="middle";
    ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif";ctx.fillStyle="#8a93a3";
    const [fa,fb]=paar(tennisFokus);
    // T-F4 -- BALLWECHSEL-LAENGE (Fable-Ideen Buehne-Duell 30.09., Abschnitt 2 "T-F4", Paket 1
    // "Regie & Bild", Klasse A). Die Rundenpunkte beider Seiten tragen bereits eine Zahl, die
    // sich als Schlagzahl des zuletzt enthuellten Ballwechsels lesen laesst (hohe Punkte beider
    // Seiten = langer Ballwechsel, ermued aus AUSDAUER macht spaete Runden kuerzer, s. Fable-
    // Dokument): reine Summe der beiden bereits vorhandenen `runden[idx].punkte`-Werte, kein
    // neues Feld auf TEILNEHMER, kein rr(). Das im selben Abschnitt vorgeschlagene "BREAK!"-
    // Banner brauchte einen diskreten Punktgewinner -- der existiert seit T-F1a (Paket 2,
    // `r.punktGewinner`/`r.aufschlag`, bauBuehne()s `art.duell`-Paarungsblock) und feuert jetzt
    // als eigene Ticker-/Callout-Zeile in stepBuehne() (s. dortiger "T-F1a -- BREAK-BANNER"-
    // Kommentar). Die volle T-F1-Mechanikaenderung (dieser Vergleich wird BRETTENTSCHEIDER
    // statt `vorteil`, plus 13-Runden-Zaehlung ohne Remis) bleibt weiterhin NICHT Teil dieses
    // Pakets -- eigene Messrunde + Chris' Zustimmung noetig, s. PR-Beschreibung.
    const letzterIdx=fa?fa.aktuell:-1;
    const schlagzahl=(letzterIdx>=0&&fa&&fb&&fa.runden[letzterIdx]&&fb.runden[letzterIdx])
      ?fa.runden[letzterIdx].punkte+fb.runden[letzterIdx].punkte:null;
    // T-F1a -- PUNKTE-STAND UND AUFSCHLAG IM FOKUS-BRETT (Paket 2). Rein additive HUD-Zeile:
    // `eigen`/`gegn` zaehlen nur bereits enthuellte Runden (`fa.aktuell`), exakt dieselbe
    // Zaehlweise wie die "vort"-Spalte in WERTUNG_DUELL() -- kein Spoiler. Aufschlag-Label
    // nennt die Seite, die laut `tennisAufschlagSeite()` den NAECHSTEN (oder, falls das Brett
    // fertig ist, letzten) Punkt aufschlaegt -- reine Anzeige, s. Kommentar bei der Funktion.
    let punkteText="";
    if(fa&&fb&&fa.aktuell>=0){
      let eigen=0,gegn=0;
      for(let ri2=0;ri2<=fa.aktuell;ri2++){
        const rr2=fa.runden[ri2]; if(!rr2||rr2.punktGewinner==null)continue;
        if(rr2.punktGewinner===fa.side)eigen++; else gegn++;
      }
      const naechste=Math.min(fa.aktuell+1,art.rundenN-1);
      const serverSeite=tennisAufschlagSeite(tennisFokus,naechste);
      const serverName=(serverSeite===fa.side?fa:fb).n;
      punkteText=" · Punkte "+eigen+":"+gegn+" · Aufschlag "+(serverName.length>12?serverName.slice(0,11)+"…":serverName);
    }
    // T-N1 DRUCKMESSER IM KOPF: Siegchance Heim : Gast des Fokus-Platzes aus `tennisDruck`
    // (nur am Gegen-Gate fortgeschrieben, also nie mit einer verdeckten Gegnerrunde). Vor der
    // ersten vollstaendigen Runde 50 : 50, nach der letzten nicht mehr gezeigt (dann steht der
    // Platz als Haekchen in der Mannschafts-Leiste).
    const fokusDruck=tennisDruck[tennisFokus];
    if(fa&&fb&&!(fertig(fa)&&fertig(fb))){
      const w=fokusDruck?fokusDruck.w:0.5;
      punkteText+=" · Siegchance "+tennisProzent(w,true)+" : "+tennisProzent(1-w,true);
    }
    // OPTISCHER BUG (Bug-Sichtung 14.10., eigener Screenshot-Durchlauf fuer diese PR, s.
    // PR-Beschreibung): diese Zeile stand bisher bei H*0.12 -- deutlich ueber der fuer die
    // Buehne bereits NACHGEMESSENEN und dokumentierten Sicherheitsgrenze des HTML-Score-Bugs
    // (.bbug/.bbugcallout, s. Kommentar bei stepKuer() oben: "15% Leinwandhoehe raeumt dem
    // Bug in jeder getesteten Groesse Platz", derselbe Fund, den Chris am 13.09. fuer
    // Eiskunstlauf meldete). Am 1300px-Teststand lag der zentrierte Punktestand-Callout
    // genau ueber dieser Zeile, "Ballwechsel"/"Aufschlag"/"Siegchance" waren dahinter
    // unleserlich. H*0.16 raeumt dem Bug Platz, ohne die Mannschafts-Leiste direkt darunter
    // zu verschieben.
    // QA 16.11. (Fix-Paket C): Zeile nie hoeher als 11px unter dem mittleren Anzeige-Kasten
    // (hudMitteUnten, waechst bei mehrzeiligem Kasten) und mit dunkler Kontur -- auf Sand/Tribuene
    // war das graue Dünnschrift-Etikett sonst kaum zu lesen.
    // EIN NAME FUER DASSELBE (29.11., Abgleich Arena-HUD Punkt 3): die Leinwand zaehlt wie Stand und Spielerkarten nach
    // DUELLEN (rubberIdx, das Doppel ist EIN Duell auf zwei Plaetzen), nicht nach Plaetzen ("Platz 5 von 6" gegen
    // "Duell 5 von 5"). Reine Anzeige.
    const tnSchluessel=[...new Set(TEILNEHMER.filter(x=>x.side===0).map(x=>x.rubberIdx??x.brett))].sort((a,b)=>a-b);
    const tnDuell=fa?(fa.rubberIdx??fa.brett):tennisFokus;
    const tnDoppel=!!fa&&TEILNEHMER.filter(x=>x.side===fa.side&&(x.rubberIdx??x.brett)===tnDuell).length>1;
    const tnInfo=(tnSchluessel.length?(tnDoppel?"Doppel · ":"")+"Duell "+(Math.max(0,tnSchluessel.indexOf(tnDuell))+1)+" von "+tnSchluessel.length
      :"Platz "+(tennisFokus+1)+" von "+bretter)
      +(fa?" · Ballwechsel "+Math.min(art.rundenN,fa.aktuell+1)+"/"+art.rundenN:"")
      +(schlagzahl!=null?" · "+schlagzahl+" Schläge":"")
      +punkteText;
    const tnInfoY=Math.max(H*0.16,hudMitteUnten()+11);
    // Im App-HUD (23.12.) stehen Duell, Stand und Sieger je Duell schon in Kopf und Duellkarten; Zeile und Leiste lagen dort
    // quer ueber dem hinteren Spieler.
    const imHud=fiImHud();
    if(!imHud){
    ctx.save(); ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.75)"; ctx.strokeText(tnInfo,W/2,tnInfoY); ctx.restore();
    ctx.fillText(tnInfo,W/2,tnInfoY);
    }

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Vorteil des Heim-Spielers ("+12"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen
    // in Teamfarbe (Fechten, Tennis)" -- ein echter Punktestand existiert erst mit T1+T2 aus
    // dem Konzeptreview, s. T-B5 im Dokument).
    // T-N1 SPANNUNGSLEISTE (Papier 3.1 Punkt 4): `spannung` = Wichtigkeit der NAECHSTEN Runde
    // dieses Platzes (tennisDruck[i].imp) -- sechs Leisten nebeneinander zeigen, wohin man
    // schauen soll. Vor der ersten vollstaendigen Runde der Startwert bei Stand 0, fertige
    // Plaetze 0.
    const startSpannung=tennisDruckStand(0,art.rundenN).imp;
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===tennisFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): fertig = Ausgang des Platzes nach Punkten (½ bei Gleichstand), laufend der sichtbare Punktestand
      // "6:4" statt des unsichtbaren Vorsprungs "+12". Rueckweg "alt" wie bisher.
      const einMassT=einMassNeu();
      if(brettFertig){
        if(einMassT){
          const pkt=duellBrettPunkte(art,pa);
          return {fertig:true,text:pkt===0.5?"½":"✓",farbVar:pkt>0.5?"--home":pkt<0.5?"--away":null,fokus:i===tennisFokus,spannung:0};
        }
        const wert=pa.vorteil||0;
        return {fertig:true,text:"✓",farbVar:wert>0?"--home":wert<0?"--away":null,fokus:i===tennisFokus,spannung:0};
      }
      const vLauf=(pa.aktuell>=0&&pa.verlauf)?pa.verlauf[pa.aktuell]:0;
      const pLauf=einMassT?tennisRubberPunkte(pa,true):null;
      const dr=tennisDruck[i];
      return {fertig:false,text:pLauf?pLauf.eigen+":"+pLauf.gegn:(vLauf>0?"+":"")+vLauf,farbVar:null,fokus:i===tennisFokus,
        spannung:dr?dr.imp:startSpannung};
    });
    // Verschoben von H*0.145 auf H*0.185, zusammen mit der Info-Zeile direkt darueber (s.
    // deren Kommentar, Bug-Sichtung 14.10.) -- sonst stuende die Leiste jetzt UeBER der
    // Zeile, die sie erklaert.
    if(!imHud)zeichneMannschaftsLeiste(W/2,tnInfoY+H*0.025,Math.min(W-40,bretter*50),leisteBoxen);

    // EIN SPIELER, GROSS ODER KLEIN — gemeinsame Zeichenroutine fuer die grosse Nahansicht
    // UND die Mini-Reihe der uebrigen Plaetze, nur mit anderem `scale`/`voll`. `voll`
    // schaltet die dritte Textzeile (Vorteil) ab, damit die Mini-Chips nicht kollidieren.
    const zeichneSpieler=(u,side,x,y,scale,voll)=>{
      if(!u)return;
      posMap.set(u.id,{x,y}); // Basisplatz bleibt stabil -- Ball/Label-Lookups rechnen weiter mit dieser Stelle.
      const c=side===0?css("--home"):css("--away");
      // T-B3 -- SPIELER IN BEWEGUNG (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b, Chris
      // woertlich: "spieler in bewegung, mal erreichen sie den ball mal nicht"). Bisher
      // standen beide Kontrahenten fuer die ganze Nahansicht bewegungslos auf demselben
      // festen Punkt -- nur der Schlaeger schwang. Waehrend der eigene Schlag laeuft, lehnt
      // sich die Figur seitlich (Bildschirm-X, dieselbe Achse wie die Platzbreite) in
      // Richtung ihres eigenen Ziels (`vizZielX`, reverskonstruiert in stepTennis()); wie
      // weit, entscheidet `vizReichweite` -- bei einem Ass/Winner GEGEN diese Seite nur
      // knapp die Haelfte (die Figur "kommt nicht mehr ganz heran"), sonst voll. Nur ein
      // Bild-Offset auf dem ohnehin festen Nahansicht-Platz, keine neue Positionslogik, kein
      // rr(), posMap haelt weiterhin die BASIS-Koordinate (Ball/Labels bleiben unberuehrt).
      let swayX=0;
      if(tennisSchlagAktiv(u)&&u.vizZielX!=null){
        const fortschritt=u.vizSchlagPhase==="ausholen"?Math.min(1,(u.vizSchlagT||0)/TENNIS_AUSHOL_T):1;
        const richtung=u.vizZielX>x?1:-1;
        swayX=richtung*Math.min(14,Math.abs(u.vizZielX-x)*0.10)*(u.vizReichweite??1)*fortschritt;
      }
      const sx=x+swayX;
      ctx.save(); ctx.translate(sx,y); ctx.scale(scale,scale); ctx.translate(-sx,-y);
      ctx.fillStyle=c; ctx.globalAlpha=0.20;
      ctx.beginPath(); ctx.ellipse(sx,y+19,16,6,0,0,6.3); ctx.fill(); ctx.globalAlpha=1;
      // `true` schaltet den istTennis()-Requisitenblock in zeichneSprite() frei (Schlaeger
      // an der Hand) und waehlt bei tennisSchlagAktiv(u) die "shoot"-Ueberkopf-Pose statt
      // eines unbewaffneten Faustschlags — dasselbe Muster wie Heben/Schach/vorher.
      zeichneSprite(ctx,u,sx,y,true);
      ctx.restore();
      const schrift=(txt,dy,farbe,groesse)=>{
        ctx.font="400 "+groesse+"px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.6;ctx.strokeStyle="rgba(8,10,14,.85)";ctx.lineJoin="round";
        ctx.strokeText(txt,x,y+dy*scale);ctx.fillStyle=farbe;ctx.fillText(txt,x,y+dy*scale);
      };
      schrift(u.n.length>15?u.n.slice(0,14)+"…":u.n,44,c,voll?12:8.5);
      if(voll){
        // GEWONNENE BALLWECHSEL statt "+38 Punkt" (28.11.): der Vorsprung `verlauf` war fuer Zuschauer nicht lesbar; jetzt
        // die eigenen Punkte des Platzes, dieselbe Zaehlung wie die Duell-Kachel im Stand (tennisRubberPunkte, nur enthuellt).
        const pz=tennisRubberPunkte(u,true);
        schrift(pz.eigen+(pz.eigen===1?" Punkt":" Punkte"),58,pz.eigen>pz.gegn?css("--ok"):(pz.eigen<pz.gegn?css("--crit"):"#8a93a3"),10.5);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // "Neben ... Namen (Tennis)" -- seitlich auf Sprite-Hoehe, weit genug ausserhalb der
        // Schattenellipse (rx=16*scale<=22.4), damit sie nie den Schlaeger/Ball ueberdeckt.
        zeichneSpielerKachel(u,x-70,y,26,side===0?"--home":"--away");
      }
    };

    // GROSSE NAHANSICHT: die zwei Kontrahenten des Fokus-Platzes, deutlich groesser
    // (NAH_SKALA) und mittig, statt in der bisherigen Reihe aus bis zu sechs Spielern —
    // genau der Rang-2-Befund des Audits ("nie eine Nahansicht des aktiven Gefechts").
    // NAH_SKALA/fyOben/fyUnten so gewaehlt, dass der Text UNTER dem oberen Spieler (Name +
    // "Vorteil", bis zu +58*NAH_SKALA px tief) klar vor dem SICHTBAREN OBERRAND des unteren
    // Spielers endet (dessen Kopf reicht bei dieser Sprite-Groesse ca. 30*NAH_SKALA px ueber
    // fyUnten hinaus) — beim ersten Screenshot dieser PR (NAH_SKALA 1.55, fyOben/fyUnten
    // 0.24/0.52) ueberlappten sie sichtbar ("Draco"-Vorteilstext lag im Kopf von
    // "Greenkraut"). 1.4/0.23/0.56 laesst beiden Seiten ca. 20-30px Luft.
    const NAH_SKALA=1.4, fx=W/2, fyOben=H*0.23, fyUnten=H*0.56;
    const [gA,gB]=paar(tennisFokus);
    zeichneSpieler(gA,0,fx,fyOben,NAH_SKALA,true);
    zeichneSpieler(gB,1,fx,fyUnten,NAH_SKALA,true);

    // Q1 -- VERLAUFSKURVE unter dem unteren Spieler (Broadcast-Optik-Dokument 27-09,
    // Abschnitt 3): der Vorteilsverlauf des Heim-Spielers dieses Platzes, dieselbe Zahl, die
    // gerade als "+X Vorteil" ueber ihr steht. Unter der Namen-/Vorteilszeile (58*NAH_SKALA
    // tief) und deutlich vor der Mini-Reihe (ry=H*0.84).
    if(gA)zeichneVerlaufKurve(fx-90,fyUnten+58*NAH_SKALA+12,180,22,gA);

    // DIE UeBRIGEN PLAeTZE KLEIN AM UNTEREN RAND — dieselbe Idee wie zeichneSchach()s
    // Mini-Bretter: eine Reihe kompakter Chips statt eines zweiten grossen Duells.
    const andere=[]; for(let b=0;b<bretter;b++){ if(b!==tennisFokus)andere.push(b); }
    const MINI_SKALA=0.5, ry=H*0.84, spanne=W-160;
    andere.forEach((b,k)=>{
      const [ma,mb]=paar(b); if(!ma||!mb)return;
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      // KEINE zusaetzliche "Platz N"-Beschriftung hier -- zeichneSpieler() zeichnet die
      // (verkuerzten) Namen ohnehin schon unter jede Mini-Figur; eine zweite Zeile an
      // fast derselben Stelle kollidierte mit dem Namen des unteren Spielers (Opus-Review-
      // Fund am ersten Screenshot dieser PR).
      zeichneSpieler(ma,0,rx-16,ry-9,MINI_SKALA,false);
      zeichneSpieler(mb,1,rx+16,ry+9,MINI_SKALA,false);
    });

    // BALLWECHSEL — genau EIN Ball zur Zeit: stepBuehne() (":13159") dequeued global immer
    // nur EINEN Teilnehmer je Tick (buehneQueue ist nicht je Brett getrennt), es gibt also
    // nie zwei gleichzeitig frisch enthuellte Zuege, fuer die zwei Baelle noetig waeren.
    // Positionen kommen jetzt aus `posMap` (oben von zeichneSpieler gefuellt), NICHT mehr aus
    // einer eigenen posVon() — dieselben Koordinaten, ob der Ballwechsel auf dem Fokus-Platz
    // oder einem Mini-Platz laeuft (aktivFn oben laesst den Fokus ohnehin meist sofort dorthin
    // springen, aber ein Restrahmen bleibt fuer den Wechsel selbst).
    // T-B3 -- ZIELPUNKT ABSOLUT AUF DEM PLATZ, NICHT MEHR NUR ANTEIL DER STRECKE SPIELER-
    // ZU-SPIELER (Ballwechsel-als-Bild, 14.10., K8/Punkt 25b): `stepTennis()` legt
    // `u.vizZielX`/`u.vizZielY` jetzt direkt in Platzkoordinaten ab (reverskonstruiert aus
    // dem echten Ausgang, s. dortiger Kommentar) -- vorher flog der Ball IMMER entlang der
    // EINEN Linie zwischen den beiden festen Spielerpunkten (Chris' Befund: "die bälle
    // sollen nicht immer in die mitte fliegen"), jetzt zu einer Ecke, ins Netz oder deutlich
    // ueber die Grundlinie hinaus. `vizFlugBogen` (TENNIS_SCHLAG_STIL) variiert zusaetzlich
    // die Bogenhoehe je Schlagart. `flugPunkt()` bleibt reine Ableitung aus u01 -- dieselbe
    // Funktion liefert hier den LIVE-Ball UND (bei kleineren u01) die Hawk-Eye-Spur, ohne
    // einen eigenen Ringpuffer/Zustand.
    const flugPunkt=(von,ziel,bogen,u01)=>({
      x:von.x+(ziel.x-von.x)*u01,
      y:von.y+(ziel.y-von.y)*u01-Math.sin(Math.min(1,u01)*Math.PI)*22*(bogen??1),
    });
    // ECHTER PUNKTGEWINNER STATT ERSTER TREFFER IN ARRAY-REIHENFOLGE: bisher nahm `.find()`
    // schlicht den ERSTEN aktiven Schlag in TEILNEHMER-Reihenfolge (immer erst alle
    // Heim-, dann alle Gast-Spieler, s. `mine.forEach`/`gegner.forEach` in bauBuehne()) --
    // ueberschnitten sich beide Seiten eines Punktes kurz (beide gleichzeitig
    // tennisSchlagAktiv), gewann IMMER die Heimseite den sichtbaren Ball, unabhaengig davon,
    // wer den Punkt wirklich gewann. Jetzt wird unter mehreren aktiven Schlaegen der
    // tatsaechliche Punktgewinner (`vizPunktGewonnen`) bevorzugt, sonst (beide verlieren
    // ihren eigenen Punkt bzw. nur einer ist aktiv) der erste wie bisher.
    const aktiveSchlaeger=TEILNEHMER.filter(u=>tennisSchlagAktiv(u)&&u.vizSchlagAktuell>=0);
    const schlaeger=aktiveSchlaeger.find(u=>u.vizPunktGewonnen)||aktiveSchlaeger[0];
    if(schlaeger){
      const von=posMap.get(schlaeger.id);
      const ziel={x:schlaeger.vizZielX,y:schlaeger.vizZielY};
      if(von&&ziel.x!=null&&ziel.y!=null){
        // Fortschritt AUS stepTennis()s Zustandsmaschine: 0 waehrend "ausholen" (Ball noch in
        // der Hand), 0->1 waehrend "treffer"/"fehlschlag" (Flugdauer `vizFlugDauer`, je nach
        // Schlagart, s. TENNIS_SCHLAG_STIL) — ersetzt die alte lineare Ableitung aus u.lunge
        // (":16122" vorher: "1-schlaeger.lunge/0.5").
        const dauer=schlaeger.vizFlugDauer||TENNIS_FLUG_T;
        const u01=schlaeger.vizSchlagPhase==="ausholen"?0:Math.min(1,Math.max(0,(schlaeger.vizSchlagT||0)/dauer));
        const bogen=schlaeger.vizFlugBogen??1;
        // HAWK-EYE-SPUR (Dokument Abschnitt 6): "die letzten ~8 Ballpositionen als
        // verblassende gelbe Punkte" -- sechs nachlaufende Punkte, aus derselben
        // `flugPunkt()`-Funktion bei kleineren u01-Werten, kein eigener Zustand.
        if(u01>0){
          for(let k=6;k>=1;k--){
            const u01k=u01-k*0.045; if(u01k<=0)continue;
            const p=flugPunkt(von,ziel,bogen,u01k);
            ctx.globalAlpha=(1-k/7)*0.5; ctx.fillStyle="#f0ff7a";
            ctx.beginPath(); ctx.arc(p.x,p.y,2.4,0,Math.PI*2); ctx.fill();
          }
          ctx.globalAlpha=1;
        }
        const ballPos=flugPunkt(von,ziel,bogen,u01);
        ctx.fillStyle="#f0ff7a"; ctx.strokeStyle="#b8d426"; ctx.lineWidth=1;
        ctx.beginPath();ctx.arc(ballPos.x,ballPos.y,4,0,Math.PI*2);ctx.fill();ctx.stroke();
      }
    }
    // T-B3 -- AUFSPRUNGMARKE AM ECHTEN ZIELPUNKT (Dokument Abschnitt 6: "bleibt 2,5s liegen
    // und verblasst") -- JEDER Teilnehmer mit einem noch laufenden `vizBallMarkT`
    // (stepTennis() setzt ihn beim Flugende, s. dortiger Kommentar), unabhaengig davon, ob
    // sein Ballwechsel gerade der fokussierte ist -- ein spaeterer Ballwechsel auf einem
    // ANDEREN Platz darf die Marke des vorherigen nicht verschlucken. Fuenf Ausgaenge statt
    // vorher drei: "Ass"/"Winner" bekommen jetzt ebenfalls ein kurzes Label (vorher gab es
    // fuer einen klaren Punktgewinn GAR KEIN Wort auf dem Platz, nur die neutrale gelbe
    // Marke) — "Kampf" (knapper, laufender Punkt) bleibt bewusst wortlos, sonst wuerde jeder
    // Punkt kommentiert.
    for(const u of TEILNEHMER){
      if(!(u.vizBallMarkT>0))continue;
      if(u.vizZielX==null||u.vizZielY==null)continue;
      const mp={x:u.vizZielX,y:u.vizZielY};
      const leben=Math.max(0,Math.min(1,u.vizBallMarkT/2.5));
      const modus=u.vizFlugModus;
      const farbe=modus==="netz"?"#c7ccd6":modus==="aus"?"#e0463c":modus==="ass"?"#f6c750":modus==="winner"?"#7fe0a0":"#f0ff7a";
      ctx.save(); ctx.globalAlpha=leben*0.85;
      ctx.fillStyle=farbe; ctx.beginPath(); ctx.ellipse(mp.x,mp.y+4,7,3,0,0,Math.PI*2); ctx.fill();
      if(modus==="netz"||modus==="aus"||modus==="ass"||modus==="winner"){
        ctx.font="700 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.textAlign="center";
        ctx.lineWidth=2; ctx.strokeStyle="rgba(8,10,14,.85)";
        const wort=modus==="netz"?"NETZ":modus==="aus"?"AUS":modus==="ass"?"ASS":"WINNER";
        ctx.strokeText(wort,mp.x,mp.y-8); ctx.fillText(wort,mp.x,mp.y-8);
      }
      ctx.restore();
    }
    // T-B2 -- HAWK-EYE-INSET bei einem knappen "Aus" (Dokument Abschnitt 6): "nur bei
    // Fehlschlaegen, die das Vorzeichen des Vorteils kippen ... sonst wird es wieder ein
    // Protokoll" — `vizFlugKipp` kommt aus genau dieser Bedingung (stepTennis()-Kommentar).
    // Vereinfachung ggue. dem Dokument-Vorschlag ("Ausschnitt 3x vergroessert"): eine feste
    // Einblendung statt einer echten Zoom-Kamera, gleiche Aussage (IN/OUT-Farbe, "OUT"),
    // weniger neuer Zustand.
    const kippAus=TEILNEHMER.find(u=>u.vizFlugModus==="aus"&&u.vizFlugKipp&&u.vizBallMarkT>0);
    if(kippAus){
      const leben=Math.max(0,Math.min(1,kippAus.vizBallMarkT/2.5));
      // UNTER dem Team-Namens-Kaestchen oben rechts (DOM `#bbug`/Score-Bug-Bereich, s.
      // Abschnitt 1 der Doku-Tabelle "Score-Bug `#bbug`") -- ein erster Screenshot dieser
      // PR zeigte das Inset direkt darunter versteckt (Opus-Review-Fund).
      const ibw=132,ibh=40, ix=W-ibw-16, iy=58;
      ctx.save(); ctx.globalAlpha=leben;
      ctx.fillStyle="rgba(8,10,14,.82)"; ctx.fillRect(ix,iy,ibw,ibh);
      ctx.strokeStyle="#e0463c"; ctx.lineWidth=1.4; ctx.strokeRect(ix,iy,ibw,ibh);
      ctx.textAlign="center";
      ctx.font="600 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("HAWK-EYE",ix+ibw/2,iy+13);
      ctx.font="800 18px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
      ctx.fillText("OUT",ix+ibw/2,iy+30);
      ctx.restore();
    }
    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Spieler des neu fokussierten Platzes (Broadcast-Optik-Dokument Abschnitt 3).
    zeichneBauchbinde("tennis-"+tennisFokus,gA,art,W/2,H-16,260);
    for(const f of floats){
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      if(f._teilnehmer!=null){
        const p=posMap.get(f._teilnehmer);
        if(p){
          ctx.fillText(f.txt,p.x,p.y-30-((1-f.life)*20));
        }
      }
      ctx.globalAlpha=1;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): Druckmesser-Meldungen aus dem Duell-Zweig der Enthuellung (stepBuehne() -> duellEnthuellungMelden()),
  // Aufruf dort als `if(tennisDruckJetzt)tennisDruckMelden(tennisDruckJetzt);` an derselben Stelle. Kein rr().
  function tennisDruckMelden(tennisDruckJetzt){
    // T-N1 DRUCKMESSER -- MELDUNGEN (s. tennisDruckRunde()). Banner nach Wichtigkeit statt
    // nach Ereignis: Matchball/Abgewehrt/Entscheidungspunkt/Comeback sind selten (gemessen
    // zusammen ~2,3 je Mannschaftskampf) und deshalb wie "Platz entschieden" ungedrosselt
    // (Prioritaets-Bypass, setzt den gemeinsamen Cooldown trotzdem neu); die Zeile fuer
    // einen grossen Ballwechsel ist "normal" (im Ticker, solange das Zeilenbudget reicht).
    for(const m of tennisDruckJetzt.meldungen){
      if(m.big)feed(m.seite,m.txt,buehneBahnGrossDrosseln(true,true),undefined,m.kind);
      else feed(m.seite,m.txt,false);
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): das BREAK-Banner aus dem Duell-Zweig der Enthuellung, Aufruf dort als
  // `if(BB().tennis)tennisEnthuellungBreak(u,r,gegner,tennisGross,worte);` an derselben Stelle (vorher eine Abfrage
  // `if(BB().tennis&&r.punktGewinner!=null&&...)`). Kein rr().
  function tennisEnthuellungBreak(u,r,gegner,tennisGross,worte){
    // T-F1a -- BREAK-BANNER (Fable-Ideen Buehne-Duell 30.09., Abschnitt T-F4: "Das im
    // selben Abschnitt vorgeschlagene 'BREAK!'-Banner braucht einen diskreten
    // Punktgewinner -- der existiert erst mit T-F1", s. der T-F4-Kommentar bei
    // zeichneTennis() [Paket 1, 01.10., seither aktualisiert]. Der diskrete
    // Punktgewinner existiert jetzt (`r.punktGewinner`, oben im `art.duell`-
    // Paarungsblock in bauBuehne() gesetzt). "Break" heisst hier: der Rueckschlaeger
    // (die Seite, die laut `r.aufschlag` NICHT aufschlug) gewinnt den Punkt.
    //
    // GATE WIE "FUEHRUNGSWECHSEL AM BRETT"/"PERIODE BEENDET": beide Seiten durchlaufen
    // denselben Zug unabhaengig voneinander (REIHENFOLGE: `mine[i]` dann `gegner[i]`,
    // Runde fuer Runde) -- ohne Gate feuerte die Meldung zweimal (einmal je
    // Seitenperspektive). Nur die Seite, deren Gegner diese Runde ebenfalls schon
    // enthuellt hat (`gegner.aktuell>=u.aktuell`), darf feuern.
    //
    // KEIN EFFEKT AUF erfolg/punkte/rr()/u.summe/u.vorteil/u.verlauf -- reine Textzeile
    // ueber ein bereits in bauBuehne() feststehendes Feld. Gedrosselt wie jeder andere
    // Routine-Wendepunkt der Buehne (buehneBahnGrossDrosseln, kein Prioritaets-Bypass):
    // ohne ein echtes Aufschlag-Handicap im Wurf selbst (bewusst NICHT Teil dieses
    // Pakets, s. PR-Beschreibung) waere ein Break sonst ein Routine-Ereignis auf
    // praktisch jedem zweiten Punkt -- TENNIS_AUFSCHLAG_H mildert das nur als reine
    // Vergleichsgroesse (s. dortiger Kommentar), macht es aber nicht selten genug, um
    // auf die Drossel zu verzichten.
    if(r.punktGewinner!=null&&gegner&&gegner.aktuell>=u.aktuell){
      const seite0=u.side===0?u:gegner, seite1=u.side===0?gegner:u;
      if(r.punktGewinner!==r.aufschlag){
        const rueckschlaeger=r.punktGewinner===0?seite0:seite1;
        const aufschlaeger=r.aufschlag===0?seite0:seite1;
        // T-N1 TICKER-DOSIS: Banner nur an einem grossen Ballwechsel ("BREAK zum
        // Matchball" statt Routine bei ~36 % aller Punkte, Papier 3.1 Punkt 3); sonst
        // steht der Break nur noch im Protokoll.
        const breakBig=tennisGross&&buehneBahnGrossDrosseln(true,false);
        feed(rueckschlaeger.side,"BREAK — "+rueckschlaeger.n+" gewinnt den Punkt gegen den Aufschlag von "
          +aufschlaeger.n+" ("+worte.brett+" "+((u.brett??0)+1)+").",
          breakBig,undefined,breakBig?"tennisBreak":undefined,undefined,undefined,
          breakBig?undefined:"routine");
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): das Davis-Cup-Doppel aus bauBuehne() (art.duell, nach der Brett-Paarung), Aufruf dort als
  // `if(art.tennis)tennisDoppelBilden(duellBretter,mineGeordnet,gegnerGeordnet);` an derselben Stelle. Kein rr().
  function tennisDoppelBilden(duellBretter,mineGeordnet,gegnerGeordnet){
    // T-F2 -- DAVIS CUP: FORMAT-STRUKTUR, EIN DOPPEL ALS GETEILTES RUBBER (Fable-Ideen
    // Buehne-Duell 30.09., Abschnitt T-F2 "Davis Cup: vier Einzel und ein Doppel", Paket
    // 5). TEILSCHRITT, bewusst (PR-Beschreibung): nur die Begegnungsstruktur (mehrere
    // Rubber inkl. einem Doppel) und AUTOMATISCHE Nominierung -- die Skalierungsregel aus
    // dem Fable-Dokument ("bei n >= 3 bilden die letzten zwei Aufstellungsplaetze das
    // Doppel, bei n = 2 gibt es nur das Doppel"), nicht die vom Dokument zusaetzlich
    // genannte Slot-Zuordnung (Serve/Net Pressure) -- deren Nominierung waere Chris'
    // echte Kapitaensentscheidung und ist eine dokumentierte Luecke fuer einen Folge-PR
    // (s. PR-Beschreibung), keine stillschweigende Abweichung.
    //
    // WARUM NUR `.vorteil`/`.verlauf`/`.rubberIdx`, NIEMALS `.runden`/`.summe`: jeder
    // Spieler hat sich in setz() LAENGST unveraendert seine eigenen `rundenN` Durchgaenge
    // gewuerfelt -- derselbe Pfad wie jeder Einzelspieler, kein zweiter `rr()`-Aufruf hier.
    // `u.summe` (der Messwert fuer rho, `MOTOREN["tennis"].wert()`) bleibt darum fuer BEIDE
    // Doppelspieler bit-identisch zu vorher -- das Fable-Dokument selbst empfiehlt genau
    // das ("die unfusionierten [Punkte], weil ein Doppelspieler nicht fuer seinen Partner
    // bewertet werden soll"), anders als die Duett-Fusion (Eiskunstlauf, direkt unten),
    // die bewusst in `runden[].punkte` hineinschreibt und damit `u.summe` mitveraendert.
    //
    // WARUM SUMMIEREN GENUEGT (keine 0,8/0,2-Fusion noetig): jedes der letzten zwei
    // Bretter ist zu diesem Zeitpunkt schon ein vollstaendiges 1:1-Rubber (Spieler i gegen
    // Spieler i). `vorteil` ist je Brett die Punktdifferenz dieses Bretts; die Summe der
    // beiden Brettdifferenzen ist linear identisch mit "(Punkte Partner 1 + Punkte
    // Partner 2) minus (Punkte Gegner 1 + Punkte Gegner 2)" -- exakt der kombinierte
    // Team-gegen-Team-Stand, den ein echtes Doppel bräuchte, ohne einen zweiten Durchgang
    // zu erfinden.
    //
    // `.brett` (die physische Platz-/Bahn-Nummer auf der Buehne) bleibt UNVERAeNDERT fuer
    // beide Doppelspieler -- nur `.rubberIdx` (neues Feld, s. duellBretterGewonnen())
    // traegt die geteilte Kennung. Die Live-Enthuellung zeigt das Doppel deshalb vorerst
    // weiterhin als zwei eigene Plaetze mit je eigenem Punkt-fuer-Punkt-Ticker (T-F1a) --
    // eine eigene 2-gegen-2-Hofpraesentation (ein gemeinsamer Platz, Serve-Rotation im
    // Paar) ist eine Ausbaustufe, kein Teil dieses Paketes (s. PR-Beschreibung).
    //
    // UNGERADE RUBBER-ZAHL (21.11., Chris: "Tennis 2:2 bei 5 Einzeln"): das Doppel fasst zwei
    // Bretter zu EINEM Rubber zusammen und senkt die Rubber-Zahl damit um eins. Bei GERADER
    // Spielerzahl (2/4/6) wird sie dadurch ungerade (1/3/5) -- genau der Sinn des Davis-Cup-
    // Formats. Bei UNGERADER Spielerzahl (3/5) machte das Doppel sie aber gerade (2/4): im
    // Live-Save endeten so 4 von 16 Tennis-Duellen an Spieltag 6 (5er-Aufstellung) 2:2, obwohl
    // Tennis kein Remis kennt. Deshalb gibt es das Doppel nur noch bei gerader Brettzahl; bei
    // ungerader spielt jeder Slot sein Einzel, die Rubber-Zahl bleibt ungerade.
    if(duellBretter>=2&&duellBretter%2===0){
      const dbA=duellBretter-2, dbB=duellBretter-1;
      const a0=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[dbA].n);
      const a1=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[dbB].n);
      const b0=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[dbA].n);
      const b1=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[dbB].n);
      if(a0&&a1&&b0&&b1){
        const rubberIdx=dbA;
        const verlaufPaar=a0.verlauf.map((v,ri)=>v+(a1.verlauf[ri]??0));
        const vorteilPaar=a0.vorteil+a1.vorteil;
        for(const u of [a0,a1]){
          u.rubberIdx=rubberIdx; u.vorteil=vorteilPaar; u.verlauf=verlaufPaar;
          u.doppel=true; u.doppelPartnerN=(u===a0?a1.n:a0.n);
        }
        for(const u of [b0,b1]){
          u.rubberIdx=rubberIdx; u.vorteil=-vorteilPaar; u.verlauf=verlaufPaar.map(v=>-v);
          u.doppel=true; u.doppelPartnerN=(u===b0?b1.n:b0.n);
        }
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Brett-Paarung in bauBuehne() gezogen (art.duell, je Brett i nach Fechten),
  // Aufruf dort als `if(art.tennis)tennisPunkteVergleichen(art,a,b,i);` an derselben Stelle. Kein rr().
  function tennisPunkteVergleichen(art,a,b,i){
    // T-F1a -- NULLSUMMEN-PUNKT DURCH VERGLEICH (Fable-Ideen Buehne-Duell 30.09.,
    // Abschnitt T-F1, Paket 2 "Tennis-Punkt"). Derselbe Geist wie F1 fuer Fechten direkt
    // darueber: ein zweites, DISKRETES Ergebnisfeld je Runde, das NICHTS an `vorteil`/
    // `verlauf`/`u.summe`/rho/Pp aendert -- Brettsieger bleibt fuer Tennis unveraendert
    // `vorteil` (s. "Stand"-Spalte, WERTUNG_DUELL()), rho/Pp bleiben darum bit-identisch
    // (keine Messrunde noetig, anders als beim vollen T-F1 aus dem Fable-Papier, das
    // diesen Vergleich zum BRETTENTSCHEIDER machen wuerde -- das ist ausdruecklich NICHT
    // Teil dieses Pakets, s. PR-Beschreibung). Reiner VERGLEICH der laengst berechneten
    // `runden[r].punkte`, kein zweiter rr()-Aufruf.
    //
    // AUFSCHLAG NUR IM VERGLEICH, NICHT IM WURF (Fable-Dokument, wortgleich): der
    // TENNIS_AUFSCHLAG_H-Zuschlag wirkt ausschliesslich auf die lokalen `pa`/`pb` dieser
    // Schleife, NIE auf `ra.punkte`/`rb.punkte` selbst -- genau die Trennung, die das
    // Fable-Papier fordert ("Aufschlag als Handicap im Vergleich, nicht im Wurf").
    //
    // GLEICHSTAND (`pa===pb`, selten): `marge` (s. setz()-Kommentar, "erfolg-wurf") der
    // JEWEILS EIGENEN Runde entscheidet, ohne zweiten Wurf -- groesserer Abstand zur
    // eigenen Erfolgschance gewinnt.
    for(let r=0;r<art.rundenN;r++){
      const ra=a.runden[r], rb=b.runden[r];
      if(!ra||!rb)continue;
      const server=tennisAufschlagSeite(i,r);
      const pa=ra.punkte+(server===0?TENNIS_AUFSCHLAG_H:0);
      const pb=rb.punkte+(server===1?TENNIS_AUFSCHLAG_H:0);
      let gewinner;
      if(tennisBallLos())gewinner=tennisBallZahl(i+"|"+r+"|"+a.n+"|"+b.n+"|"+ra.marge+"|"+rb.marge)<1/(1+Math.exp(-(pa-pb)/TENNIS_BALL_SPANNE))?0:1;
      else if(pa>pb)gewinner=0;
      else if(pb>pa)gewinner=1;
      else gewinner=(ra.marge??0)>=(rb.marge??0)?0:1;
      ra.punktGewinner=gewinner; rb.punktGewinner=gewinner;
      ra.aufschlag=server; rb.aufschlag=server;
    }
    // Ausgeloste Baelle: Verlauf und Vorteil zaehlen in Baellen, damit Kurve, Druckmesser und Banner zum Ausgang passen.
    if(tennisBallLos()){
      let lauf=0; const verlauf=[];
      for(let r=0;r<art.rundenN;r++){ const ra=a.runden[r]; if(ra&&ra.punktGewinner!=null)lauf+=ra.punktGewinner===0?1:-1; verlauf.push(lauf); }
      a.vorteil=lauf; b.vorteil=-lauf; a.verlauf=verlauf; b.verlauf=verlauf.map(v=>-v);
    }
  }


