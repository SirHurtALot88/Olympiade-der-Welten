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

  // FECHTEN-VARIANTE (Dokument Abschnitt 3, Q1): eine Treffer-Treppe statt einer Vorteils-
  // linie, weil seit F1 (26.09.) der Trefferstand das Ergebnis ist, nicht der Vorteil
  // (`gefechtSieg` liest die Trefferdifferenz, s. Kommentar bei BUEHNE_ART.fechten). Reine
  // Ableitung aus den bereits enthuellten `runden[]` (art.erfolgWort) -- genau das Muster,
  // das der BUEHNE_ART.fechten-Kommentar fuer den ENDGUELTIGEN Trefferstand vorschreibt
  // ("aus den vollstaendigen runden[] gezaehlt, nicht aus u.treffer"), hier fuer jeden
  // Zwischenschritt wiederholt. Liest nie ueber a.aktuell/b.aktuell hinaus.
  function zeichneTrefferTreppe(x,y,w,h,a,b,art){
    if(!a||!b)return;
    const n=Math.max(a.aktuell,b.aktuell)+1; if(n<=0)return;
    const kumuliert=(u)=>{
      let t=0; const arr=[0];
      for(let i=0;i<n;i++){ if(i<=u.aktuell){ const r=u.runden[i]; if(r&&r.ereignis===art.erfolgWort)t++; } arr.push(t); }
      return arr;
    };
    const ka=kumuliert(a), kb=kumuliert(b);
    const maxT=Math.max(1,ka[ka.length-1],kb[kb.length-1]);
    const px=(i)=>x+w*i/n;
    const py=(t)=>y+h-(h*t/maxT);
    ctx.save();
    ctx.beginPath(); ctx.rect(x,y,w,h); ctx.clip();
    const treppenlinie=(arr,farbe)=>{
      ctx.strokeStyle=farbe; ctx.lineWidth=1.6; ctx.beginPath();
      for(let i=0;i<arr.length;i++){
        const px_=px(i), py_=py(arr[i]);
        if(i===0)ctx.moveTo(px_,py_); else ctx.lineTo(px_,py_);
        if(i<arr.length-1)ctx.lineTo(px(i+1),py_);
      }
      ctx.stroke();
    };
    treppenlinie(ka,css("--home"));
    treppenlinie(kb,css("--away"));
    ctx.restore();
  }
  // ================== FECHTEN: EIGENES BUEHNENBILD (Ziel 10, 16.09.) ==================
  // Exklusiv auf `art.fechten` gegated (BUEHNE_ART.fechten) — dasselbe Muster wie die vier
  // Zweige davor (Heben/Schach/Breaking/Tennis) in zeichneBuehne(): eigener Flag, eigene
  // Funktion, kein Eingriff in den generischen Zweig, den I-Spy/Showcase/Wettessen weiterhin
  // unveraendert durchlaufen.
  //
  // PISTE STATT DER GENERISCHEN ZWEI-REIHEN-FLAeCHE (Auftrag Punkt 2): eine Fechtbahn ist ein
  // schmaler, LANGER Streifen, auf dem sich zwei Gegner aufeinander zu und wieder auseinander
  // bewegen — strukturell naeher an Tennis' Ballwechsel-Achse als an der generischen
  // Zwei-Reihen-Aufstellung (dort steht ein ganzes TEAM in einer Reihe, nicht ein Gegner-Paar
  // gegenueber). Deshalb ein voelliger Layout-Bruch mit dem generischen Zweig, nach demselben
  // Vorbild wie zeichneSchach()s eigenes Tisch-plus-Brett-Bild: JEDES Brett bekommt seine
  // eigene horizontale Bahn, Heim links, Gast rechts — blickAus() liefert bei u.vx=u.vy=0
  // (der Ruhezustand jedes Buehnen-Teilnehmers, s. bauBuehne()s `setz()`) fuer Seite 0 ohnehin
  // schon "rechts" und fuer Seite 1 "links" (s. Kommentar bei blickAus()), Heim und Gast
  // stehen sich also automatisch zugewandt gegenueber, ohne dass diese Funktion je u.vx/u.vy
  // anfasst.
  //
  // ALLE BRETTER GLEICHZEITIG, KEIN SPOTLIGHT (wie Tennis, ANDERS als Speed-Schach) — ein
  // Fechtgefecht ist mit neun Gaengen kurz genug, dass eine Spotlight-Regie hier mehr Zustand
  // gekostet als Klarheit gebracht haette. Bei mehr als zwei Brettern schrumpfen die Figuren
  // (`sk`, dieselbe ctx.scale-um-den-Fusspunkt-Technik wie bei den wartenden Eiskunstlauf-
  // Paaren, s. Kommentar bei "WER NICHT LAEUFT, WIRD KLEIN..." weiter unten), damit sich die
  // Bahnen bei jeSeite:6 nicht ueberlappen.
  //
  // BEWEGUNG UND FUNKEN LESEN AUSSCHLIESSLICH stepFechten()s viz*-Felder (vizFechtPhase/
  // vizFechtT ueber fechtVersatz(), vizFechtBob, vizFunkeT) — kein neuer buehnenBewegung()-
  // Zweig hier, kein rr()-Aufruf.
  function zeichneFechten(art){
    if(!TEILNEHMER.length)return;
    const bretter=Math.max(1,...TEILNEHMER.map(u=>(u.brett??0)+1));
    const paar=(b)=>[TEILNEHMER.find(u=>u.side===0&&u.brett===b),TEILNEHMER.find(u=>u.side===1&&u.brett===b)];
    const fertig=(u)=>u.aktuell+1>=art.rundenN;
    // AKTIV = mitten in Ausfall/Erholung/Parade, oder der Funke eines gerade gesetzten
    // Treffers ist noch sichtbar — alles ausser der ruhenden En-garde-Stellung. Fuettert
    // duellFokusWaehlen()s aktivFn (s. Kommentar dort): ein Ausfallschritt ist kurz genug,
    // dass die reine 3s-Uhr ihn oft verpassen wuerde.
    const fechtenAktiv=(u)=>(u.vizFechtPhase&&u.vizFechtPhase!=="engarde")||((u.vizFunkeT||0)>0);
    fechtenFokus=duellFokusWaehlen(fechtenFokus,bretter,paar,art.rundenN,fechtenAktiv);
    const xL=140, xR=W-140, mitte=(xL+xR)/2, bahnLen=xR-xL;
    // En-garde-Abstand ~15% der Bahnlaenge vom Zentrum je Seite — das FIE-Regelwerk setzt die
    // En-garde-Linien 2 m von der Mitte auf einer 14 m langen Bahn (~14%), hier aufgerundet
    // fuer sichtbaren Abstand zwischen den Sprites.
    const gardeAbstand=bahnLen*0.15;
    // TAUZIEH-VERSATZ (s. buehneTauziehVersatz()-Kommentar oben): hoechstens 30 % des
    // En-garde-Abstands. Selbst im Extremfall (voller Versatz UND volle gleichzeitige
    // Ausfallschritt-Auslenkung, FECHT_AUSFALL_PX=30) bleibt jeder Fechter auf seiner
    // eigenen Bahnhaelfte — gardeAbstand*0.3+30 < gardeAbstand fuer jeden Bahnmassstab
    // dieser Funktion (gardeAbstand=144 bei der Standard-Canvasbreite: 43+30=73<144),
    // die beiden koennen sich also nie ueberschneiden.
    // F-B2 -- TAUZIEH AUF TREFFERDIFFERENZ (Broadcast-Optik-Dokument 27-09, Abschnitt 5,
    // Prioritaet 2): vorher lief der Versatz auf `vorteil`, obwohl seit F1 (26.09.) der
    // Trefferstand das Ergebnis ist (`gefechtSieg`) -- derselbe Widerspruch, den F1 im
    // Ergebnis behoben hat, stand im Bild noch offen (ein Fechter mit WENIGER Treffern
    // konnte trotzdem sichtbar vorruecken). Bodenwert 5 statt eines berechneten Max
    // (Dokument-Vorschlag woertlich: "buehneTauziehVersatz(treffer_a - treffer_b, 5, …)")
    // -- ein Treffervorsprung von 5 (mehr als die Haelfte der neun Gaenge) zeigt bereits
    // den vollen Versatz.
    const vorteilVersatzPx=gardeAbstand*0.3;
    const posMap=new Map();

    ctx.textAlign="center"; ctx.textBaseline="middle";
    if(bretter>1){
      ctx.font="400 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
      ctx.fillText("Bahn "+(fechtenFokus+1)+" von "+bretter,W/2,H*0.12);
    }

    // Q2 -- MANNSCHAFTS-LEISTE (Broadcast-Optik-Dokument 27-09, Abschnitt 3): laufend der
    // Trefferstand ("4:3"), fertig ein Haekchen in Teamfarbe (Dokument: "Haekchen in
    // Teamfarbe" statt 1/½/0, weil Fechten keine Unentschieden kennt -- gefechtSieg
    // entscheidet immer eindeutig, s. BUEHNE_ART.fechten-Kommentar).
    const leisteBoxen=Array.from({length:bretter},(_,i)=>i).map(i=>{
      const [pa,pb]=paar(i);
      if(!pa||!pb)return {fertig:false,text:"–",farbVar:null,fokus:i===fechtenFokus};
      const brettFertig=fertig(pa)&&fertig(pb);
      // EIN MASS (0b): Treffergleichstand = "½" ohne Teamfarbe statt eines verdeckten Prioritaets-Siegers.
      if(brettFertig)return pa.gefechtRemis?{fertig:true,text:"½",farbVar:null,fokus:i===fechtenFokus}
        :{fertig:true,text:"✓",farbVar:pa.gefechtSieg?"--home":"--away",fokus:i===fechtenFokus};
      return {fertig:false,text:(pa.treffer||0)+":"+(pb.treffer||0),farbVar:null,fokus:i===fechtenFokus};
    });
    zeichneMannschaftsLeiste(W/2,H*0.145,Math.min(W-40,bretter*50),leisteBoxen);

    // EINE BAHN ZEICHNEN — `gross` waehlt zwischen der grossen Nahansicht des Fokus-
    // Gefechts (volle Bahn, Kopfzeile, Klingenfunke) und einer kompakten Mini-Bahn fuer
    // die uebrigen Gefechte (nur Figuren + Trefferstand, wie zeichneSchach()s Mini-Bretter).
    // Ersetzt den alten, immer-alle-Bahnen-gleich-grossen Zweig (Rang-2-Befund des Audits:
    // "sechs Duelle immer als Miniaturuebersicht, nie eine Nahansicht").
    const zeichneBahn=(i,cx,cw,laneY,sk,gross)=>{
      const [a,b]=paar(i); if(!a||!b)return;
      const halbH=15*sk;
      const baseX0=cx-cw, baseX1=cx+cw;
      if(gross){
        // BAHN: schmaler heller Streifen mit Mittellinie, zwei gelben En-garde-Linien und den
        // beiden roten Grenzlinien am Bahnende — das FIE-Bild einer Fechtbahn, keine erfundene
        // Form. Nur am Fokus-Gefecht — die Mini-Bahnen zeigen nur die Figuren selbst.
        ctx.fillStyle="rgba(60,66,82,.9)"; ctx.fillRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.35)"; ctx.lineWidth=1.5;
        ctx.strokeRect(xL,laneY-halbH,bahnLen,halbH*2);
        ctx.strokeStyle="rgba(230,232,240,.55)";
        ctx.beginPath(); ctx.moveTo(mitte,laneY-halbH); ctx.lineTo(mitte,laneY+halbH); ctx.stroke();
        ctx.strokeStyle="rgba(226,195,77,.6)"; ctx.setLineDash([3,3]);
        [baseX0,baseX1].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.setLineDash([]);
        ctx.strokeStyle="rgba(196,60,50,.75)"; ctx.lineWidth=2.5;
        [xL,xR].forEach(gx=>{ ctx.beginPath(); ctx.moveTo(gx,laneY-halbH); ctx.lineTo(gx,laneY+halbH); ctx.stroke(); });
        ctx.lineWidth=1;
        // F-B1 -- TREFFERLAMPEN (Broadcast-Optik-Dokument 27-09, Abschnitt 5, Prioritaet 1):
        // liest ausschliesslich a.vizLampeT/b.vizLampeT (stepFechten() setzt sie beim frisch
        // enthuellten Erfolg, 2,5 s Nachleuchten), zeichnet nur. ECHTE FARBEN (Q4/offene
        // Frage 1, Voreinstellung Chris): rot links (Heim steht immer links), gruen rechts --
        // unabhaengig von --home/--away, weil die Lampe an einem festen Bahnende haengt, nie
        // an einer Figur. Gleiche Zeile wie die Kopfzeile (laneY-halbH-14), aber an den
        // aeussersten Bahnenden -- die Kopfzeile ist zentriert und reicht nicht annaehernd so
        // weit nach aussen.
        const lampY=laneY-halbH-14;
        const lampeAn=(t)=>(t||0)>0;
        ctx.beginPath(); ctx.arc(xL+14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(a.vizLampeT)?"#e0463c":"rgba(224,70,60,.16)"; ctx.fill();
        ctx.strokeStyle="rgba(230,232,240,.4)"; ctx.lineWidth=1; ctx.stroke();
        ctx.beginPath(); ctx.arc(xR-14,lampY,6,0,Math.PI*2);
        ctx.fillStyle=lampeAn(b.vizLampeT)?"#3fb56a":"rgba(63,181,106,.16)"; ctx.fill();
        ctx.stroke();
        if(lampeAn(a.vizLampeT)&&lampeAn(b.vizLampeT)){
          ctx.font="800 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2d75a";
          ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.textAlign="center";
          ctx.strokeText("DOPPELTREFFER",cx,laneY-halbH-30); ctx.fillText("DOPPELTREFFER",cx,laneY-halbH-30);
        }
      }
      // TAUZIEH-VERSATZ (Chris, 22.09., s. buehneTauziehVersatz()-Kommentar oben) -- seit F-B2
      // auf die Trefferdifferenz umgestellt (s. Kommentar bei `vorteilVersatzPx` oben), NICHT
      // mehr auf `vorteil`. Positive Trefferdifferenz fuer a (Heim) schiebt BEIDE x-Koordinaten
      // in dieselbe Richtung — a nach rechts, in Richtung b (vorruecken), UND b ebenfalls
      // nach rechts, von a weg (zurueckweichen), weil b schon rechts von a steht.
      const tDiff=(a.treffer||0)-(b.treffer||0);
      const zug=buehneTauziehVersatz(tDiff,5,vorteilVersatzPx);
      // FECHTER-POSITIONEN: Grundstand +/- fechtVersatz() (Ausfall/Parade) +/- Tauzieh-Versatz,
      // plus der Grundstellungs-Wipper aus stepFechten() fuer den y-Versatz. Mini-Bahnen
      // (gross===false) lassen Ausfall/Tauzieh-Versatz weg (dxA/dxB/zug*0) — bei sk=0.42 wuerde
      // der volle Ausschlag Nachbar-Chips beruehren, und die Bewegung ist ohnehin kaum zu
      // erkennen, solange das Gefecht nicht im Fokus steht.
      const dxA=gross?fechtVersatz(a):0, dxB=gross?fechtVersatz(b):0, zugEff=gross?zug:0;
      const ax=baseX0+dxA+zugEff, ay=laneY+(gross?(a.vizFechtBob||0):0);
      const bx=baseX1-dxB+zugEff, by=laneY+(gross?(b.vizFechtBob||0):0);
      posMap.set(a.id,{x:ax,y:ay}); posMap.set(b.id,{x:bx,y:by});
      [[a,ax,ay,"--home"],[b,bx,by,"--away"]].forEach(([u,px,py,farbVar])=>{
        const c=css(farbVar);
        // KOPF-KACHEL-KOLLISION BEI VOLLBILD-KREATUREN (Review-Fund, 30.09., zu Punkt 23):
        // die Spielerkachel (zeichneSpielerKachel() unten, fest bei py-70, Radius 11 ->
        // Kachel-Unterkante bei py-59) hat KEINEN Spielraum nach oben — ihre Oberkante
        // (py-81) liegt in der UNVERAENDERTEN Basis-Geometrie nur 0-2px unter der
        // Mannschafts-Leiste darueber (H*0.145, Hoehe 20 -> Unterkante ~88px bei H=470;
        // Kachel-Oberkante bei laneY=H*0.36 ~88.2px). Die Kachel kann also nicht weiter
        // ausweichen; die erste PR-Fassung hatte diesen Abstand mit der Kachel-MITTE statt
        // der Kachel-OBERKANTE gerechnet und kam faelschlich auf ~11px "Luft".
        //
        // Die einzige verbleibende Stellschraube ist deshalb die Figur selbst. Fuer
        // `b.vollbild`-Kreaturen (Lava Golem/Krolach/Krag'Zul/Vorrak/Tidesprinter, alle
        // golem_walk.png o.ae.) reicht das Blatt nativ bis Zelle 0 (Kopf-/Hornspitze, s.
        // Kommentar am `ctx.drawImage(...,y-46*Z,...)`-Aufruf im b.vollbild-Zweig weiter
        // oben) -- die Kopf-Oberkante landet also im schlechtesten Fall (z.B. waehrend
        // eines Ausfallschritts) bei `py-46*Z*sk`, deterministisch nachgestellt per
        // `window.__arena.sondenLauf()` und Screenshot: bei sk=1.45 beruehrt Lava Golems
        // Horn sichtbar die Kachel, bei sk=1.3 (dem bisherigen, bereits als sicher
        // erprobten Wert) bestand noch ein klarer Spalt. Reiher-Mech (Seraph-11, `b.
        // reiherMech`) bleibt aussen vor: sein Scheitel sitzt nur bei Zelle 27, also 19
        // statt 46 Zellen ueber dem Anker (s. Kommentar bei `zeichneReiherMech` oben) --
        // dieselbe Groessenordnung wie ein Standardkoerper, kein Kollisionsrisiko.
        //
        // `skEff` deckelt deshalb NUR `b.vollbild`-Kreaturen auf den bisherigen Wert --
        // fuer jede ANDERE Kreatur (heutiger UND kuenftiger Kader) bleibt es exakt `sk`,
        // keine Regression fuer normal grosse Fechter. Betrifft Skalierung UND den
        // Namenszug darunter (`py+42*skEff` statt `py+42*sk`), damit Name und Figur
        // zusammen skalieren; die Kachel-Position selbst (`py-70`) bleibt unangetastet.
        const skEff=(BAU[u.n]||BAU_STD).vollbild?Math.min(sk,1.3):sk;
        ctx.save(); ctx.translate(px,py); ctx.scale(skEff,skEff); ctx.translate(-px,-py);
        ctx.fillStyle=c; ctx.globalAlpha=0.2;
        ctx.beginPath(); ctx.ellipse(px,py+19,15,5,0,0,Math.PI*2); ctx.fill();
        ctx.globalAlpha=1;
        // `true` schaltet den istFechten()-Requisitenblock in zeichneSprite() frei (Degen an
        // der Hand statt des alten Schwert-Overlays, s. FECHTEN_HAND-Kommentar oben).
        zeichneSprite(ctx,u,px,py,true);
        ctx.restore();
        // NAMEN NUR AM FOKUS-GEFECHT — bei den engen Mini-Bahnen (miniCw=22) wuerden zwei
        // Namenszuege nebeneinander kollidieren; die kombinierte "Bahn X · Treffer"-Zeile
        // unten deckt die Mini-Gefechte ab (s. else-Zweig weiter unten).
        if(!gross)return;
        ctx.textAlign="center"; ctx.textBaseline="middle";
        ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif";
        ctx.lineWidth=2.2; ctx.strokeStyle="rgba(8,10,14,.85)"; ctx.lineJoin="round";
        const name=u.n.length>13?u.n.slice(0,12)+"…":u.n;
        ctx.strokeText(name,px,py+42*skEff); ctx.fillStyle=c; ctx.fillText(name,px,py+42*skEff);
        // Q3 -- SPIELERKACHEL/"SPIELER-KAMERA" (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // ueber dem Fechter, weit genug ueber dem skalierten Kopf (sk=1.3, s. Kommentar
        // oben zu `skEff`), unterhalb der Mannschafts-Leiste.
        zeichneSpielerKachel(u,px,py-70,22,farbVar);
      });
      if(gross){
        // F-B2 -- FIE-ANZEIGETAFEL statt "Treffer/Vorteil/Gang" (Broadcast-Optik-Dokument
        // 27-09, Abschnitt 5, Prioritaet 2): "die Tafel, die ueber jeder echten Bahn
        // haengt". Trefferzahlen gross in Lampenfarbe -- echte Farben (Q4/offene Frage 1,
        // Voreinstellung Chris), dieselben Hex-Werte wie die Trefferlampen oben, weil beide
        // an derselben festen Bahnseite haengen, nie an einer Figur. "Vorteil" verschwindet
        // aus dem Bild (Dokument: "er bleibt Messwert (rho) ... im Bild konkurriert er
        // nicht mehr mit dem Trefferstand") -- `v`/`u.vorteil` bleiben unangetastet, nur
        // diese Anzeige aendert sich.
        const gangJetzt=Math.max(a.aktuell,b.aktuell)+1;
        // PERIODE + GEFECHTSUHR: dieselbe Dreiteilung wie der Ticker-Beat in stepBuehne()
        // ("PERIODE BEENDET", proPeriode=rundenN/3=3 bei Fechten). Die Uhr zaehlt NICHT aus
        // echter Zeit, sondern aus dem Enthuellungsfortschritt DIESES Brettes herunter --
        // dieselbe "erzaehlende, keine entscheidende Uhr" wie die Schachuhr, hier bewusst
        // OHNE Zehntel/Zwischenwerte (Dokument-Text), damit niemand sie fuer eine Wertung
        // haelt: ein neuer Wert nur, wenn ein neuer Gang enthuellt wird, kein rr(), kein
        // dt-getriebener Zustand.
        const proPeriode=Math.max(1,Math.round(art.rundenN/3));
        const periode=Math.min(3,Math.ceil(gangJetzt/proPeriode));
        const gangInPeriode=gangJetzt-(periode-1)*proPeriode;
        const uhrRest=Math.max(0,180-Math.round((gangInPeriode/proPeriode)*180));
        const uhrTxt=Math.floor(uhrRest/60)+":"+String(uhrRest%60).padStart(2,"0");
        // PRIORITAETS-LAMPE "P": NUR wenn `gefechtGleichstand` UND beide Fechter ihren
        // letzten Gang enthuellt haben (Abschnitt 1, Befund 2 des Dokuments: `prioritaet`
        // steht schon beim Bau fest, ist vor dem letzten Gang also ein Spoiler-Leck).
        const beideFertig=fertig(a)&&fertig(b);
        const prioA=beideFertig&&a.gefechtGleichstand&&a.prioritaet;
        const prioB=beideFertig&&b.gefechtGleichstand&&b.prioritaet;
        const tafelY=laneY-halbH-14;
        const segA=(prioA?"[P] ":"")+(a.treffer||0);
        const segMid="  ·  "+periode+". PERIODE  "+uhrTxt+"  ·  Gang "+gangJetzt+"/"+art.rundenN+"  ·  ";
        const segB=(b.treffer||0)+(prioB?" [P]":"");
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wA=ctx.measureText(segA).width, wB=ctx.measureText(segB).width;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif";
        const wMid=ctx.measureText(segMid).width;
        let tsx=cx-(wA+wMid+wB)/2;
        ctx.textAlign="left"; ctx.lineWidth=3; ctx.strokeStyle="rgba(8,10,14,.85)";
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#e0463c";
        ctx.strokeText(segA,tsx,tafelY); ctx.fillText(segA,tsx,tafelY); tsx+=wA;
        ctx.font="700 12px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#f2e9d8";
        ctx.strokeText(segMid,tsx,tafelY); ctx.fillText(segMid,tsx,tafelY); tsx+=wMid;
        ctx.font="800 15px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#3fb56a";
        ctx.strokeText(segB,tsx,tafelY); ctx.fillText(segB,tsx,tafelY);
        ctx.textAlign="center";
        // KLINGENKONTAKT-FUNKE (Auftrag Punkt 1, Treffer-Fall): stepFechten() setzt vizFunkeT
        // auf BEIDEN Beteiligten gleichzeitig — genau EINE Zeichnung am Beruehrungspunkt reicht.
        const funke=Math.max(a.vizFunkeT||0,b.vizFunkeT||0);
        if(funke>0){
          const leben=funke/FECHT_FUNKE_T;
          const fx=(ax+bx)/2, fy=(ay+by)/2;
          // PixelLab-Funke (17.11., fx_klingen, 2-fach, 7 Bilder ueber FECHT_FUNKE_T); Rueckfall: Canvas-Funke.
          if(!zeichneFxBild("fx_klingen",fx,fy,1-leben,null,2)){
          ctx.save(); ctx.globalAlpha=leben; ctx.globalCompositeOperation="lighter";
          const grad=ctx.createRadialGradient(fx,fy,0,fx,fy,16);
          grad.addColorStop(0,"#fff6d0"); grad.addColorStop(0.5,"#f2c94c"); grad.addColorStop(1,"rgba(242,201,76,0)");
          ctx.fillStyle=grad; ctx.beginPath(); ctx.arc(fx,fy,16,0,Math.PI*2); ctx.fill();
          ctx.strokeStyle="#fff6d0"; ctx.lineWidth=1.4;
          for(let s=0;s<5;s++){
            const ang=(s/5)*Math.PI*2+funke*9;
            ctx.beginPath(); ctx.moveTo(fx,fy); ctx.lineTo(fx+Math.cos(ang)*10*leben,fy+Math.sin(ang)*10*leben); ctx.stroke();
          }
          ctx.restore();
          }
        }
        // Q1 -- TREFFER-TREPPE unter der Bahn (Broadcast-Optik-Dokument 27-09, Abschnitt 3):
        // die Fechten-Variante der Verlaufskurve, weil seit F1 der Trefferstand das Ergebnis
        // ist, nicht der Vorteil.
        zeichneTrefferTreppe(xL,laneY+halbH+8,bahnLen,20,a,b,art);
      } else {
        // LESBARKEIT DER NEBENBAHNEN (Broadcast-Audit Runde 2, 30.09., Punkt 23, Abschnitt
        // 3.5: "Nebenbahnen winzig, Trefferstand kaum lesbar") -- 1.5px groessere Schrift,
        // hellerer Ton (naeher an --ink als am gedaempften --faint-Grau), reine Anzeige.
        ctx.font="600 9.5px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#c7cedb";
        const bahnTxt="Bahn "+(i+1)+" · "+(a.treffer||0)+":"+(b.treffer||0);
        ctx.fillText(bahnTxt,cx,laneY-halbH-8);
        // F-B1 MINI-LAMPE (Dokument Abschnitt 5): "wo passiert gerade was" der uebrigen
        // Bahnen auf einen Blick, ohne die kompakte Zeile zu sprengen.
        if((a.vizLampeT||0)>0||(b.vizLampeT||0)>0){
          const tw=ctx.measureText(bahnTxt).width;
          ctx.beginPath(); ctx.arc(cx+tw/2+7,laneY-halbH-10,2,0,Math.PI*2);
          ctx.fillStyle=(a.vizLampeT||0)>0?"#e0463c":"#3fb56a"; ctx.fill();
        }
      }
    };

    // GROSSE NAHANSICHT: das Fokus-Gefecht, deutlich groesser als zuvor (Broadcast-Audit
    // Runde 2, 30.09., Punkt 23, Abschnitt 3.5: "obere Canvas-Haelfte leer") -- sk 1.45
    // statt 1.3 (Rang-2-Befund des ersten Audits war bereits "sk 1.3 statt hoechstens
    // 1.0/0.55", jetzt noch etwas deutlicher). `laneY` bleibt bei H*0.36: die Mannschafts-
    // Leiste (H*0.145, Hoehe 20, Unterkante ~88px bei H=470) und die Kachel-OBERKANTE am
    // Fokusgefecht (laneY=H*0.36, ~88.2px) liegen im bestehenden Layout nur 0-2px auseinander
    // -- die Kachel kann nicht weiter ausweichen, ein Hochziehen von `laneY` wuerde sie in
    // die Leiste schieben. Die Stellschraube ist deshalb die Figur selbst: `b.vollbild`-
    // Kreaturen werden ueber `skEff` auf sk=1.3 gedeckelt, s. Kollisionsrechnung dort.
    // Reine Zeichenmasse, `gross`-Zweig liest nur a/b.treffer/aktuell/vizLampeT/vizFunkeT --
    // kein neuer Zustand.
    zeichneBahn(fechtenFokus,mitte,gardeAbstand,H*0.36,1.45,true);

    // DIE UeBRIGEN GEFECHTE KLEIN AM UNTEREN RAND — kompakte Mini-Bahnen statt eines zweiten
    // gleich grossen Streifens, dieselbe Idee wie zeichneSchach()s Mini-Bretter/zeichneTennis()s
    // Mini-Chips oben. JEDE Mini-Bahn bekommt ihr EIGENES Zentrum (rx) und einen schmalen
    // eigenen Fechter-Abstand (miniCw, fest statt gardeAbstand*Bahnlaenge) -- sonst wuerden
    // alle Mini-Gefechte exakt uebereinander auf der grossen Bahnmitte landen.
    const andere=[]; for(let i=0;i<bretter;i++){ if(i!==fechtenFokus)andere.push(i); }
    const miniY=H*0.87, miniCw=22, spanne=W-160;
    andere.forEach((i,k)=>{
      const rx=80+spanne*(andere.length>1?k/(andere.length-1):0.5);
      zeichneBahn(i, rx, miniCw, miniY, 0.42, false);
    });

    // Q3 -- BAUCHBINDE beim Fokuswechsel: unten im Bild wie ein echtes Lower-Third, zeigt
    // den Heim-Fechter des neu fokussierten Gefechts (Broadcast-Optik-Dokument Abschnitt 3).
    const [fechtenFokusHeim]=paar(fechtenFokus);
    zeichneBauchbinde("fechten-"+fechtenFokus,fechtenFokusHeim,art,W/2,H-16,260);

    // SCHWEBETEXTE ("+X"/"kommt zu spaet"/"setzt den Treffer", aus stepBuehne()s schwebe())
    // — ueber der gemeinsamen posMap (Fokus-Gefecht UND Mini-Gefechte), weil die Bahn-
    // Positionen (anders als bei Tennis) je Brett UND je Ausfall-/Parade-Phase schwanken.
    for(const f of floats){
      if(f._teilnehmer==null)continue;
      const p=posMap.get(f._teilnehmer); if(!p)continue;
      ctx.globalAlpha=Math.max(0,f.life);
      ctx.fillStyle=f.crit?css("--ok"):css("--ink");
      ctx.font=(f.crit?"700 15px":"600 13px")+" 'RaniraSeason',Georgia,'Times New Roman',serif";
      ctx.textAlign="center";
      ctx.fillText(f.txt,p.x,p.y-34-((1-f.life)*20));
      ctx.globalAlpha=1;
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): "Periode beendet" aus dem Duell-Zweig der Enthuellung (stepBuehne() -> duellEnthuellungMelden()),
  // Aufruf dort an derselben Stelle. Kein rr().
  function fechtenEnthuellungPeriode(u,fechtGegner){
    // PERIODE BEENDET (Option 1, dieselbe Stelle): Zwischenstand alle rundenN/3
    // Gaenge, genau das Reissen/Stossen-Zwischenstand-Muster von Gewichtheben
    // (baueHebenDuelle-Kommentar oben), nur mit drei statt zwei Etappen und rein
    // in der Enthuellung/im Feed — `wert()`/`rezept`/die Erfolgskurve oben lesen das
    // nicht. Die letzte Periode bekommt keinen eigenen Beat, dafuer gibt es direkt
    // darunter schon "BRETT ENTSCHIEDEN".
    // NUR EINMAL JE BRETT/PERIODE (Review-Fund PR #928, 14.09.): jedes Brett hat genau
    // eine Seite-0- und eine Seite-1-Haelfte, die unabhaengig durch dieselbe
    // Enthuellungs-Warteschlange laufen -- ohne ein Gate feuerte der Beat zweimal pro
    // Brett/Periode (einmal je Seitenperspektive, Sekundenbruchteile auseinander),
    // inklusive doppeltem Callout-Banner.
    //
    // GEGEN-GATE STATT SEITE-0-GATE (Fix 27.09., Opus-Review): das alte `u.side===0`
    // loeste zwar das Doppel-Feuer-Problem, feuerte dabei aber sofort nach dem Heim-Zug
    // dieser Periode -- BEVOR der Gastfechter seinen eigenen Zug fuer dieselbe Periode
    // geloggt hatte. Die Meldung las dadurch einen veralteten Trefferstand (Beispiel aus
    // der Review: gemeldet "3:2", der wahre Stand in diesem Moment war schon 3:3, weil
    // Krag'Zuls Aktion fuer diese Periode nur noch nicht durchgereicht war). Reine Lese-/
    // Zeitpunkt-Korrektur, KEINE Aenderung an Zaehlweise/RNG: der Beat feuert jetzt erst,
    // wenn der GEGNER diese Periodengrenze ebenfalls schon erreicht hat (`fechtGegner.
    // aktuell` faengt genau das ein) -- das ist zugleich weiterhin das einzige der beiden
    // Seiten-Ereignisse, das feuert (die zuerst ankommende Seite sieht das Gate noch
    // geschlossen, nur die zweite sieht es offen), also weiterhin genau einmal je
    // Brett/Periode, nur jetzt mit dem tatsaechlich vollstaendigen Trefferstand.
    const proPeriode=BB().rundenN/3;
    if((u.aktuell+1)%proPeriode===0&&u.aktuell+1<BB().rundenN){
      const periode=(u.aktuell+1)/proPeriode;
      const gegnerFertig=fechtGegner&&(fechtGegner.aktuell+1)>=periode*proPeriode;
      if(gegnerFertig){
        // Anzeige stabil aus Sicht von Seite 0 aufgebaut, unabhaengig davon, welche
        // Seite hier gerade als zweite ankam und den Beat damit ausgeloest hat --
        // `seite0.treffer`/`seite1.treffer` sind die eigenen, schon fest geloggten
        // Trefferstaende dieser Seiten fuer GENAU diese Periodengrenze (nicht die
        // gerade verarbeitete `u`/`fechtGegner`-Zuordnung, die je nach Seite wechselt).
        const seite0=u.side===0?u:fechtGegner, seite1=u.side===0?fechtGegner:u;
        // KEIN "Vorteil" MEHR IN DIESER ZEILE (30.09., s. duellWorte()-Kommentar
        // oben): Fechten zeigt in der Periodenmeldung nur noch den Trefferstand,
        // denselben Wert, den auch die "BRETT ENTSCHIEDEN"-Meldung und die
        // Wertungstabelle jetzt zeigen.
        // SAMMELBANNER STATT EINZELFEUER (Audit-Punkt 7, Abschnitt 3.4: "zum
        // Periodenende feuern bis zu sechs Banner im selben Tick — nur das letzte ist
        // ueberhaupt sichtbar"). s. fechtPeriodenAnstossen()/fechtPeriodenFlush() oben
        // fuer die volle Begruendung. Im stummen Messpfad (miss-alle-disziplinen.mjs)
        // bricht feed() ohnehin sofort ab (`if(stumm)return;`) -- dort direkt und
        // einzeln wie vor dieser PR aufrufen, damit kein echter Timer ueber das Ende
        // eines stummen Laufs hinaus ueberlebt.
        if(stumm){
          feed(0,"Periode "+periode+" beendet — "+seite0.n+" gegen "+seite1.n+
            ": Treffer "+seite0.treffer+":"+(seite1.treffer||0)+"."
            +fechtPeriodenSatz(seite0,seite1,periode,BB().rundenN),true,undefined,"zwischenstand");
        } else {
          fechtPeriodenAnstossen({periode,seite0,seite1,rundenN:BB().rundenN},BB().jeSeite);
        }
      }
    }
  }

  // PHASE 2 SCHRITT 2 (06.12.): Trefferzaehlung aus dem Duell-Zweig der Enthuellung (vorher zwei Abfragen
  // `if(BB().fechten&&...)u.treffer++`), Aufruf dort als `if(BB().fechten)fechtenEnthuellungTreffer(u,r);`. Kein rr().
  function fechtenEnthuellungTreffer(u,r){
    // TREFFERSTAND (Option 2, s. der grosse Kommentar bei BUEHNE_ART.fechten oben):
    // additiv, nur fuer Fechten befuellt, zaehlt jeden erfolgWort-Durchgang genau
    // einmal. Fliesst nirgends in v/u.vorteil/u.summe oder MOTOREN[...].wert() ein —
    // exakt das u.kuehneVersuche-Muster von Gewichtheben, nur live beim Enthuellen
    // hochgezaehlt statt beim Bauen des Duells.
    if(r.ereignis===BB().erfolgWort)u.treffer++;
    // F-F2 -- MENSUR-TREFFER (Paket 3, s. der grosse Kommentar bei `art.fechten` in
    // bauBuehne() oben): eigener, ZUSAETZLICHER Zaehler, bewusst nicht per `else if` an
    // den Zweig direkt darueber gehaengt -- ein Gang kann zugleich ein gelandeter
    // erfolgWort-Treffer UND die Grenzueberschreitung sein, dann zaehlt `u.treffer` beides
    // einzeln, genau wie es `taM`/`tbM` bei der `gefechtSieg`-Berechnung in bauBuehne()
    // schon vorwegnimmt. `r.mensurTreffer` steht bereits vollstaendig fest (bauBuehne()
    // rechnet die ganze Mensur-Simulation vorab durch), hier nur gelesen, kein rr().
    if(r.mensurTreffer)u.treffer++;
  }

  // PHASE 2 SCHRITT 2 (06.12.): die Fechtstaffel-Warteschlange aus bauBuehne(), Aufruf dort als
  // `if(art.fechten){ fechtenStaffelBauen(art,mine,gegner,mineGeordnet,gegnerGeordnet); return; }` an derselben Stelle. Kein rr().
  function fechtenStaffelBauen(art,mine,gegner,mineGeordnet,gegnerGeordnet){
    // F-F1 -- DIE FECHTSTAFFEL (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
    // docs/design/fable-ideen-buehne-duell-30-09.md Abschnitt F-F1, Klasse B): das olympische
    // Mannschaftsfechten ist real keine Reihe paralleler Einzelgefechte, sondern eine
    // STAFFEL -- die Gefechte laufen nacheinander auf einer Bahn. Ersetzt fuer Fechten NUR die
    // ENTHUELLUNGSREIHENFOLGE: Gefecht 1 komplett (alle `art.rundenN` Gaenge beider Fechter),
    // dann Gefecht 2, ... statt des generischen "Durchgang 1 aller Bahnen, dann Durchgang
    // 2"-Rhythmus (REIHENFOLGE-Block unten) -- dasselbe Startreihenfolge-Muster, das
    // Eiskunstlauf (E-F1)/Showcase (S-F1) oben schon nutzen (eigener fruehzeitiger `return`,
    // bevor der generische Block greift). `mineGeordnet[i]`/`gegnerGeordnet[i]` (s. Kommentar
    // bei ihrer Definition oben) stehen in Chris'
    // Aufstellungsreihenfolge (Slot 1 zuerst) -- Slot 1 eroeffnet die
    // Staffel, der letzte gesetzte Slot ist der Anker, der real einen Rueckstand noch drehen
    // kann, genau das Drama, das Chris am 22.09. fuer Breaking bestellt hat ("so kann zb ein
    // starker spieler auf slot 6 noch mal richtig aufholen"), hier aber das REALE Format der
    // Sportart, keine Uebertragung.
    //
    // RANGTREUE-NEUTRAL AUS DEMSELBEN GRUND WIE E-F1/S-F1 (Paket 1, s. deren Kommentare oben):
    // `setz()` hat beide `runden[]`-Arrays schon VOLLSTAENDIG vorberechnet, bevor diese Stelle
    // ueberhaupt laeuft -- die Reihenfolge, in der `buehneQueue` sie freigibt, aendert nichts an
    // WAS gewuerfelt wurde oder WIEVIEL rr() verbraucht wurde, nur WANN es sichtbar wird.
    // `u.summe`/`u.vorteil`/`u.verlauf`/`MOTOREN[...].wert()` bleiben bit-identisch --
    // miss-alle-disziplinen.mjs/messe-arena-einfluss.mjs sehen diese Aenderung nicht. GESAMT-
    // DAUER UNVERAENDERT: `buehneQueue` traegt exakt so viele Eintraege wie vorher
    // (`duellBretter*art.rundenN*2`), nur anders sortiert, bei unveraendertem `art.rundenDauer`
    // -- keine Klasse-T-Aenderung, keine Wanduhr-Taktungskonstante wird beruehrt.
    //
    // NUR DIE GLOBALE REIHENFOLGE AENDERT SICH, NICHT DIE BAHN-LOKALE: innerhalb eines
    // Gefechts bleibt die Abfolge a-Gang-r, b-Gang-r, a-Gang-r+1, b-Gang-r+1, ... exakt wie im
    // generischen Block unten -- die Doppelfeuer-Gates weiter unten (vorteilKipptBig,
    // "PERIODE BEENDET", "BRETT ENTSCHIEDEN"), die `gegner.aktuell` gegen `u.aktuell`
    // vergleichen, vergleichen beide Seiten DESSELBEN Gefechts und bleiben deshalb unveraendert
    // korrekt -- veraendert ist nur, WANN das naechste Gefecht ueberhaupt an die Reihe kommt.
    //
    // `mineGeordnet[i]`/`gegnerGeordnet[i]` (nicht `mine[i]`/`gegner[i]`) -- dieselbe
    // Slot-Paarung wie im `art.duell`-Block oben, sonst zeigt die Warteschlange ein anderes
    // Gefecht i, als dort tatsaechlich auf Brett i stand (Chris, 08.11., s. Kommentar bei
    // der Definition von `mineGeordnet` oben).
    buehneQueue=[];
    const duellBretter=Math.min(mine.length,gegner.length);
    for(let i=0;i<duellBretter;i++){
      const a=TEILNEHMER.find(x=>x.side===0&&x.n===mineGeordnet[i].n);
      const b=TEILNEHMER.find(x=>x.side===1&&x.n===gegnerGeordnet[i].n);
      for(let r=0;r<art.rundenN;r++){
        if(a)buehneQueue.push(a);
        if(b)buehneQueue.push(b);
      }
    }
    // DAUER NACH KADERGROESSE (30.11.): mehrere Bloecke laufen BLOCKWEISE (Runde 1 auf allen Bahnen, dann Runde 2), nicht Bahn fuer Bahn.
    if(bnBloecke(art)>1)buehneQueue=duellQueueBlockweise(buehneQueue,art);
    duellQueueNacheinander=true;
    buehneBlockGrenzenBauen(art);
    return;
  }

  // PHASE 2 SCHRITT 2 (06.12.): aus der Brett-Paarung in bauBuehne() gezogen (art.duell, je Brett nach dem Schach-Brettentscheid),
  // Aufruf dort als `if(art.fechten)fechtenGefechtAuswerten(art,a,b);` an derselben Stelle. Das rr() fuer das Los bei
  // Treffergleichstand faellt an derselben Stelle der Zufallsfolge wie vorher.
  function fechtenGefechtAuswerten(art,a,b){
    // F1 -- TREFFER SIND DER STAND (Opus-Konzeptreview Buehnen-Duell, 26.09., Abschnitt
    // 3.3): der Kern-Befund des Reviews war, dass Fechten sich selbst widerspricht -- der
    // ANGEZEIGTE Trefferstand ("Treffer 5:4") entschied nichts, das Gefecht gewann, wer
    // `vorteil` (die interne Punktdifferenz) vorn hatte, und die zaehlte "kommt zu spaet"
    // (`failWort`, kein Treffer) ueber `art.failAbzug` sogar mit. Nachgebildet traf das in
    // 11,4 % aller Gefechte den Fechter mit WENIGER Treffern zum Sieger, in weiteren 17,4 %
    // stand ein Treffergleichstand, den unsichtbare Punkte aufloesten. Im echten
    // Degenfechten IST der Trefferstand das Ergebnis -- das gilt NUR fuer Fechten
    // (`art.fechten`, dieselbe Weiche wie bei `L.treffer=0` oben): Speed-Schach und Tennis
    // teilen sich diese Schleife unveraendert und bleiben bei `vorteil`.
    //
    // `vorteil`/`verlauf` selbst bleiben unangetastet -- sie bleiben die Aktionsqualitaet,
    // der Messwert fuer rho ueber `MOTOREN[bd].wert()` (liest `u.summe`, nicht `vorteil`,
    // s. dortiger Kommentar), und die Tauzieh-Anzeige auf der Bahn. Geaendert ist nur, WELCHE
    // Groesse als Brettsieger zaehlt (`gefechtSieg`, gelesen von updateHudBuehne(),
    // WERTUNG_DUELL(), stepBuehne() und spieleBuehneDuell()).
    //
    // TREFFER AUS DEN VOLLSTAENDIGEN `runden[]` GEZAEHLT, NICHT AUS `u.treffer`: an dieser
    // Stelle (bauBuehne(), vor der Enthuellung) sind beide `runden[]`-Arrays bereits
    // komplett fuer die ganze Bahn durchgerechnet (s. "ALLE DURCHGAENGE SOFORT
    // DURCHRECHNEN"-Kommentar oben in `setz()`), `u.treffer` selbst steht dagegen noch auf 0
    // -- es waechst erst live beim Enthuellen in stepBuehne() (TREFFERSTAND-Kommentar dort).
    // Endstand ist in jedem Fall derselbe: `ta`/`tb` hier sind exakt die Zahl, auf die
    // `u.treffer` am Ende der Enthuellung steht.
    const ta=a.runden.filter(r=>r.ereignis===art.erfolgWort).length;
    const tb=b.runden.filter(r=>r.ereignis===art.erfolgWort).length;
    // F-F2 -- DIE MENSUR, VARIANTE A (Paket 3, Fable-Ideen Buehne-Duell 30.09.,
    // Abschnitt F-F2, Klasse B): Chris' Tauzieh-Auftrag vom 22.09., woertlich "der
    // gewinnende spieler [soll] den anderen immer weiter zurueck draengen", war bisher
    // reine Anzeige -- buehneTauziehVersatz() liest seit F-B2 (Broadcast-Optik-Dokument
    // 27-09, s. dortiger Kommentar bei zeichneFechten()) ohnehin schon die laufende
    // TREFFERDIFFERENZ, nicht mehr `vorteil`. Im echten Degenfechten ist das
    // Zurueckdraengen aber eine REGEL, keine Zierde: wer mit beiden Fuessen die hintere
    // Endlinie ueberschreitet, gibt dem Gegner einen Treffer. `mensur` bildet das nach:
    // ein gedachter Zustand in [-1,+1] (0 = Bahnmitte), der sich JEDEN Gang um die
    // PUNKT-DIFFERENZ dieses einen Gangs verschiebt (dieselbe Groesse, aus der `lauf`
    // oben kumulativ `verlauf[]` bildet -- hier nur nicht kumuliert, sondern je Gang auf
    // FECHTEN_MENSUR_SKALA normiert und bei Grenzueberschreitung auf 0 zurueckgesetzt,
    // wie real nach jedem Treffer). VARIANTE A (Dokument: "ich wuerde mit A anfangen"):
    // liest NUR die bereits fertige Rundenpunkt-Differenz -- kein neuer Attributkanal,
    // Torment traegt dadurch nicht staerker als heute, messe-arena-einfluss.mjs sieht
    // diese Aenderung nicht.
    //
    // NUR IN u.treffer/gefechtSieg, NIE IN u.summe: `a.runden[r].punkte`/
    // `b.runden[r].punkte` werden hier nicht veraendert -- `lauf`/`verlauf` (zwei Zeilen
    // oben) und `wert()` (liest u.summe) bleiben bit-identisch, miss-alle-
    // disziplinen.mjs sieht diese Aenderung ebenfalls nicht. Der Mensur-Treffer ist ein
    // ZUSAETZLICHER Treffer, additiv auf demselben Feld wie ein gewoehnlicher
    // erfolgWort-Treffer (s. TREFFERSTAND-Kommentar bei BUEHNE_ART.fechten oben) --
    // stepBuehne() zaehlt ihn beim Enthuellen in `r.mensurTreffer` getrennt UND
    // zusaetzlich zu `r.ereignis===art.erfolgWort` hoch (s. dortiger Kommentar), damit
    // ein Gang, der beides zugleich ist (ein gelandeter Treffer UND die Grenzueber-
    // schreitung desselben Gangs), auch beide zaehlt -- exakt das hier vorberechnete
    // `taM`/`tbM`.
    let mensur=0, mensurTrefferA=0, mensurTrefferB=0;
    for(let r=0;r<art.rundenN;r++){
      const diffGang=(a.runden[r]?a.runden[r].punkte:0)-(b.runden[r]?b.runden[r].punkte:0);
      mensur+=diffGang/FECHTEN_MENSUR_SKALA;
      if(mensur>=1){ a.runden[r].mensurTreffer=true; mensurTrefferA++; mensur=0; }
      else if(mensur<=-1){ b.runden[r].mensurTreffer=true; mensurTrefferB++; mensur=0; }
    }
    a.mensurTreffer=mensurTrefferA; b.mensurTreffer=mensurTrefferB;
    const taM=ta+mensurTrefferA, tbM=tb+mensurTrefferB;
    // ECHTE DEGEN-ZUSATZREGEL bei Treffergleichstand (FIE-Prioritaetsminute, Review
    // Abschnitt 3.2 Punkt 5): eine Zusatzminute, Prioritaet per Los, bei ausbleibendem
    // Treffer gewinnt die Seite mit Prioritaet. Die Zusatzminute selbst wird hier nicht
    // extra simuliert (keine weiteren Gaenge, keine weiteren Treffer moeglich) -- das Los
    // FAELLT VORAB, EINMAL JE GEFECHT, wie der reale Muenzwurf vor der Zusatzminute, und
    // entscheidet nur, wenn der Trefferstand danach immer noch gleich steht. `rr()` ruehrt
    // damit die deterministische Formkarten-/Ereignis-Reihenfolge dieses Gefechts nicht an
    // -- alle Punkte/Treffer beider Fechter stehen zu diesem Zeitpunkt schon fest.
    // GELESEN WIRD DER ENDSTAND NACH MENSUR (`taM`/`tbM`), NICHT `ta`/`tb`: die Mensur ist
    // seit F-F2 Teil des echten Trefferstands, der Gleichstand/die Prioritaet muessen
    // denselben Stand lesen wie `gefechtSieg` gleich darunter.
    const gleichstand=taM===tbM;
    // EIN MASS (0b, 28.11.): das Los wird WEITER gezogen (rr()-Reihenfolge und damit jede folgende Ziehung bleiben
    // bit-identisch), entscheidet aber nichts mehr -- Treffergleichstand ist ein Remis dieser Bahn (½ : ½).
    const prioA=gleichstand?rr()<0.5:null;
    const prioZaehlt=!einMassNeu();
    a.gefechtSieg=taM>tbM||(prioZaehlt&&prioA===true);
    b.gefechtSieg=tbM>taM||(prioZaehlt&&prioA===false);
    a.gefechtRemis=b.gefechtRemis=gleichstand&&!prioZaehlt;
    // NUR BEI TATSAECHLICHEM TREFFERGLEICHSTAND gesetzt (sonst bliebe `prioA` `null` und
    // beide Seiten straeflich auf `false` stehen) -- die Ticker-/Tabellen-Texte lesen
    // dieses Feld, um "Sieg nach Prioritaet" nur zu zeigen, wenn es auch einen Losentscheid
    // gab, nicht bei jedem gewoehnlichen Sieg nach mehr Treffern.
    a.gefechtGleichstand=gleichstand; b.gefechtGleichstand=gleichstand;
    a.prioritaet=prioZaehlt&&prioA===true; b.prioritaet=prioZaehlt&&prioA===false;
  }


