  // =====================================================================================
  // SANDSACK-FINALE: PRAeSENTATION (Paket 2, 04.10., Task #58,
  // docs/design/gewichtheben-sandsack-finale-paket2-praesentation-04-10.md). Baut
  // ausschliesslich auf bereits ENTHUELLTEN, von baueSandsackFinale() oben gelieferten Daten
  // auf: LASTEN_FINALE, u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/u.lastDoppelt, sowie
  // den rein deterministischen (KEIN rr(), KEIN neuer Zufallsverbrauch, kein Seiteneffekt)
  // Helfern sandsackZuteilung()/SANDSACK_STATIONEN. KEINE Aenderung an einer SANDSACK_*-
  // Konstante, an baueSandsackFinale()/sandsackSeiteLauf()/sandsackGang()/sandsackWuerfe()/
  // sandsackLastenplan()/sandsackPersoenlichkeit() oder an LASTEN_FINALE selbst — diese
  // gesamte Sektion LIEST nur, so wie der Auftrag es verlangt ("nur LESEN der Datenfelder,
  // die die Mechanik bereits liefert").
  //
  // GATE (wie `seiten` in spieleBuehneHeben(), s. dort): diese Szene laeuft NUR, wenn
  // `sandsackVorschauAktiv` true ist — gesetzt ausschliesslich vom Probe-Einstieg
  // window.__arena.sandsackVorschau() (s. window.__arena-Objekt weiter unten). Ein echtes
  // Spiel zeigt sie nie, solange Chris nicht entscheidet, WANN/OB das Sandsack-Finale
  // Sendezeit bekommt (Fable-Papier gewichtheben-sandsack-rennen-fable-praesentation-03-10.md
  // Abschnitt 8, Weg A/B/C — dieselbe offene Frage, die Paket 1 schon bei `seiten` liegen
  // liess). Bei sandsackVorschauAktiv===false (Default, jeder echte Spielstand) erreichen
  // buehnenBewegung()/zeichneBuehne() diesen gesamten Block gar nicht (s. die beiden
  // Gate-Zeilen dort, direkt vor den bestehenden stepHeben()/zeichneHeben()-Zweigen) — der
  // Isolationsnachweis ist dadurch strukturell erfuellt, nicht nur gemessen.
  let sandsackVorschauAktiv=false;
  let SANDSACK_SZENE=null, sandsackSzeneT=0, sandsackSzenePublikumAn=false;

  // SACK-STUFEN (Fable-Papier 3.1): sechs Stufen, rein optisch, KEIN Motorwert — dieselbe
  // Idee wie HEBEN_SCHEIBEN_STUFEN weiter oben. `anker` "schulter" fuer die Stufen 1-3,
  // "brust" (= der bestehende Front-Rack-Anker HEBEN_PHASEN.zug.anteil, den die Ladestrecke
  // schon fuer den Scheibenstapel nutzt) fuer 4-6.
  // 05.10. (Chris/Ramona zur Trage-Pose: "Das sieht aus wie Kuchen, eher wie Sandsaecke waere
  // gut"): laenglicher statt fast quadratisch (w/h ~1,6 statt ~1,4), dazu `bauch` (wie prall
  // gestopft — schwere Saecke beulen staerker aus). `naht` zaehlt jetzt Kreuzstich-Naehte
  // (1 = zugenaehtes Ende, 2 = + Laengsnaht, 3 = + aufgenaehter Flicken) statt waagrechter
  // Trennstriche, `band` ist ein zweiter, quer umgeschlungener Strick (Stufe 6).
  const SANDSACK_VIZ_STUFEN=[
    {w:16,h:10,  farbe:"#c9a86a",naht:1,anker:"schulter",bauch:0.90},
    {w:17,h:10.5,farbe:"#bd9b5e",naht:1,anker:"schulter",bauch:0.95},
    {w:19,h:11.5,farbe:"#ab8a50",naht:2,anker:"schulter",bauch:1.00},
    {w:21,h:13,  farbe:"#937444",naht:2,anker:"brust",   bauch:1.05},
    {w:23,h:14,  farbe:"#7d6239",naht:3,anker:"brust",   bauch:1.10},
    {w:26,h:15.5,farbe:"#6a5230",naht:3,anker:"brust",   bauch:1.15,band:true},
  ];
  // Stufen-Index 0..5 aus dem Sackgewicht relativ zur schwersten Station (105 kg, Ladekante)
  // — reine Anzeige-Ableitung ohne jede Wirkung auf eine Formel.
  function sandsackVizStufe(kg){
    const r=Math.max(0,Math.min(1,(kg||0)/105));
    return SANDSACK_VIZ_STUFEN[Math.min(5,Math.floor(r*6))];
  }

  // Praesentationszeiten (Sekunden) fuer die Pantomimen — NICHT Teil der Mechanik, reine
  // Pacing-Werte aus dem Fable-Papier Abschnitt 3.3/3.4. Aendern diese Werte spaeter einmal,
  // bleibt LASTEN_FINALE/die Rangtreue davon vollstaendig unberuehrt (s. Gate-Kommentar oben).
  const SANDSACK_VIZ_RUTSCHER_DAUER=1.3, SANDSACK_VIZ_PAUSE_DAUER=1.8;
  const SANDSACK_VIZ_UEBERGABE_DAUER=0.9, SANDSACK_VIZ_AUFSTELLUNG_DAUER=1.5;
  const SANDSACK_VIZ_ZIELEINLAUF_DAUER=1.2, SANDSACK_VIZ_MAX_DAUER=150;

  // SZENE BAUEN, EINE SEITE. Liest TEILNEHMER (bereits mit u.last* befuellt) und
  // LASTEN_FINALE.plan[side]; ruft sandsackZuteilung() ein ZWEITES Mal auf, um zu erfahren,
  // WER welche Station bekam — LASTEN_FINALE selbst traegt das nicht einzeln, nur Summen je
  // Seite. sandsackZuteilung() ist eine reine Funktion (kein rr(), kein globaler Zustand,
  // s. deren eigener Kopfkommentar oben) — ein zweiter Aufruf mit denselben Eingaben liefert
  // exakt dasselbe Ergebnis wie der erste in baueSandsackFinale(), aendert also nichts.
  //
  // EHRLICH (Design-Dokument Abschnitt 3): die genaue Position jedes Rutschers/jeder Pause/
  // jedes Doppel-Gangs ist von der Mechanik NICHT einzeln exponiert — LASTEN_FINALE und
  // u.lastRutscher/u.lastPausen/u.lastDoppelt tragen nur die SUMME je Athlet. Die Verteilung
  // unten (greedy, in Stations-/Gangreihenfolge) ist deshalb eine deterministische
  // Anzeige-Heuristik, keine Replik der echten, internen Simulation.
  function sandsackSzeneSeite(side){
    const u6=TEILNEHMER.filter(u=>u.side===side&&u.lastSaecke!=null);
    const plan=(LASTEN_FINALE&&LASTEN_FINALE.plan)?LASTEN_FINALE.plan[side]:"stationen";
    const bahnen=sandsackZuteilung(plan,u6);
    const budget=new Map(u6.map(u=>[u,{doppelt:u.lastDoppelt||0,rutscher:u.lastRutscher||0,pausen:u.lastPausen||0}]));
    const trips=[];
    SANDSACK_STATIONEN.forEach((station,s)=>{
      const leute=((bahnen[s]&&bahnen[s].leute)||[]).filter(Boolean);
      if(!leute.length)return;
      let i=0,partnerIdx=0;
      while(i<station.saecke.length){
        const carrier=leute[partnerIdx%leute.length];
        const b=budget.get(carrier)||{doppelt:0,rutscher:0,pausen:0};
        let doppelt=false,n=1;
        if(station.doppelnErlaubt&&i+1<station.saecke.length&&b.doppelt>0){ doppelt=true;n=2;b.doppelt--; }
        let rutscher=false; if(b.rutscher>0){ rutscher=true; b.rutscher--; }
        let pause=false; if(b.pausen>0){ pause=true; b.pausen--; }
        trips.push({stationIdx:s,station,u:carrier,
          kg:doppelt?station.saecke[i]+station.saecke[i+1]:station.saecke[i],
          doppelt,rutscher,pause,
          uebergabe:leute.length===2&&partnerIdx>0});
        i+=n; if(leute.length===2)partnerIdx++;
      }
    });
    return {side,plan,u6,bahnen,trips};
  }

  // ZEITPLAN: verteilt die bereits bekannte ECHTE Gesamtzeit LASTEN_FINALE.zeit[side] auf die
  // oben gebauten Trips, gewichtet nach Sackgewicht plus einem festen Aufschlag fuer
  // Doppeln/Rutscher/Pause/Uebergabe — reines Pacing fuer die Anzeige, aendert nichts an der
  // Zahl selbst (sie wird nur umverteilt, nicht neu berechnet). Faellt LASTEN_FINALE.zeit auf
  // Infinity (Randfall leeres Team, s. Kommentar in baueSandsackFinale()), wird stattdessen
  // direkt die Basiszeit verwendet.
  function sandsackSzeneZeitplan(seite){
    const basis=seite.trips.map(tr=>
      0.6+0.045*tr.kg+(tr.doppelt?0.4:0)+(tr.rutscher?SANDSACK_VIZ_RUTSCHER_DAUER:0)
      +(tr.pause?SANDSACK_VIZ_PAUSE_DAUER:0)+(tr.uebergabe?SANDSACK_VIZ_UEBERGABE_DAUER:0));
    const summeBasis=basis.reduce((s,x)=>s+x,0)||1;
    const echtZeit=LASTEN_FINALE?LASTEN_FINALE.zeit[seite.side]:null;
    const ziel=(typeof echtZeit==="number"&&isFinite(echtZeit)&&echtZeit>0)
      ?Math.min(echtZeit,SANDSACK_VIZ_MAX_DAUER):summeBasis;
    const faktor=ziel/summeBasis;
    let t=SANDSACK_VIZ_AUFSTELLUNG_DAUER;
    const geplant=seite.trips.map((tr,i)=>{
      const dauer=Math.max(0.5,basis[i]*faktor);
      const start=t; t+=dauer; return {...tr,start,dauer,_tickerDone:false};
    });
    return {...seite,trips:geplant,gesamtDauer:t+SANDSACK_VIZ_ZIELEINLAUF_DAUER};
  }

  // EINSTIEG: baut beide Seiten aus dem AKTUELLEN LASTEN_FINALE. Jeder gebaute
  // gewichtheben-Buehnenaufbau hat LASTEN_FINALE bereits gesetzt (baueSandsackFinale() laeuft
  // unmittelbar nach baueHebenDuelle(), s. Aufrufstelle oben) — diese Funktion rechnet selbst
  // nichts Neues, sie liest nur und ordnet fuer die Anzeige.
  function sandsackSzeneBauen(){
    if(!LASTEN_FINALE)return null;
    SANDSACK_SZENE={seiten:[0,1].map(side=>sandsackSzeneZeitplan(sandsackSzeneSeite(side)))};
    sandsackSzeneT=0;
    return SANDSACK_SZENE;
  }

  function sandsackBadgeText(side){
    const seite=SANDSACK_SZENE&&SANDSACK_SZENE.seiten[side]; if(!seite)return "";
    const label=seite.plan==="staffel"?"Staffel":seite.plan==="anker"?"Alleingang":"Stationen";
    return (side===0?"Heim":"Gast")+": "+label;
  }
  function sandsackTickerName(u){ return ((u&&u.n)||"").split(" ")[0]||"Jemand"; }

  // TICKER (Fable-Papier Abschnitt 5, Haus-Stil wie hebenTickerAmUrteil()): jede Zeile wird
  // AM MOMENT des Ereignisses geschrieben (ein Trip meldet sich erst, wenn sandsackSzeneT
  // seinen Start erreicht hat — Spoiler-Regel wie bei den Kampfrichterlampen), nie an einer
  // Enthuellung vorab. Elf unterscheidbare Zeilenarten (aufstellung/start/station/last/
  // uebergabe/rutscher(2)/pause(2)/laufsieg(2)/nachlese) decken Fable's Tabelle ab.
  function sandsackTickerPruefen(){
    if(!SANDSACK_SZENE)return;
    if(!SANDSACK_SZENE._aufstellungGemeldet&&sandsackSzeneT>=0.05){
      SANDSACK_SZENE._aufstellungGemeldet=true;
      SANDSACK_SZENE.seiten.forEach(seite=>{
        const wer=seite.plan==="anker"
          ?sandsackTickerName(seite.u6[0])+" trägt allein, sechs Säcke."
          :seite.bahnen.map((b,i)=>{
              const namen=(b.leute||[]).filter(Boolean).map(sandsackTickerName);
              return namen.length?namen.join(" & ")+" an "+SANDSACK_STATIONEN[i].fableLabel:null;
            }).filter(Boolean).join(", ")+".";
        feed(seite.side,"Sandsack-Rennen: "+sandsackBadgeText(seite.side)+" — "+wer,false,undefined,"aufstellung");
        sfx("gewichtheben","hupe");
      });
    }
    SANDSACK_SZENE.seiten.forEach(seite=>{
      seite.trips.forEach((tr,idx)=>{
        if(tr._tickerDone||sandsackSzeneT<tr.start)return;
        tr._tickerDone=true;
        const name=sandsackTickerName(tr.u), st=tr.station.fableLabel;
        const vorige=idx>0?seite.trips[idx-1]:null;
        if(!vorige||vorige.stationIdx!==tr.stationIdx){
          feed(seite.side,name+" erreicht "+st+" — "+tr.kg+" kg.",false,undefined,"zwischenstand");
          sfx("gewichtheben","sack_auf");
        }
        if(tr.station.kante&&tr.kg>=90)
          feed(seite.side,"Schwerer Sack: "+tr.kg+" kg auf der Ladekante für "+name+".",false,undefined,"last");
        if(tr.uebergabe){
          feed(seite.side,"Übergabe an "+st.toLowerCase()+": "+name+" übernimmt.",false,undefined,"uebergabe");
          sfx("gewichtheben","uebergabe");
        }
        if(tr.rutscher){
          feed(seite.side,name+" verliert den Sack auf "+st+" — rutscht ihm weg.",false,undefined,"rutscher");
          sfx("gewichtheben","sack_fall");
        }
        if(tr.pause){
          const txt=seite.plan==="anker"
            ?name+" setzt ab, wieder — allein alle Säcke zu tragen, das kostet."
            :name+" muss durchatmen — der Sack steht neben sich.";
          feed(seite.side,txt,false,undefined,"pause");
          sfx("gewichtheben","sack_ab");
        }
      });
    });
    if(!SANDSACK_SZENE._zielGemeldet){
      const seiten=SANDSACK_SZENE.seiten;
      const fertig=seiten.every(s=>{
        const letzter=s.trips[s.trips.length-1];
        return !letzter||sandsackSzeneT>=letzter.start+letzter.dauer;
      });
      if(fertig){
        SANDSACK_SZENE._zielGemeldet=true;
        sfx("gewichtheben","sack_silo");
        const sieger=LASTEN_FINALE?LASTEN_FINALE.sieger:null;
        if(sieger==null){
          feed(0,"Beide Seiten gleichzeitig im Silo — denkbar knapp.",true,undefined,"laufsieg");
        }else{
          const verlierer=1-sieger;
          const zA=LASTEN_FINALE.zeit[sieger], zB=LASTEN_FINALE.zeit[verlierer];
          const knapp=isFinite(zA)&&isFinite(zB)&&(zB-zA)<zA*0.08;
          const siegName=(side=>side===0?"Heim":"Gast")(sieger);
          feed(sieger,knapp
            ?"Letzter Sack im Silo — "+siegName+" gewinnt das Sandsack-Rennen hauchdünn."
            :"Letzter Sack im Silo — das Sandsack-Rennen geht klar an "+siegName+".",
            true,undefined,"laufsieg");
          sfx("gewichtheben","laufsieg");
          if(knapp)feed(verlierer,"So nah dran — "+((side=>side===0?"Heim":"Gast")(verlierer))+" verliert das Rennen um Schritte.",false,undefined,"nachlese");
        }
      }
    }
  }

  // SCHRITT: treibt die Trips der Reihe nach, schreibt AUSSCHLIESSLICH neue viz*-Felder auf
  // die betroffenen TEILNEHMER-Objekte (u.vizSandsack*/u.vizPuste/u.vizSchritt/u.vizAniPhase)
  // — exakt derselbe Vertrag wie stepFechten()/stepTennis()/stepSchatzsuche() (s. deren
  // Kopfkommentare): nie u.summe/u.runden/u.lastKg/..., nie rr(). Nur aktiv, solange
  // sandsackVorschauAktiv true ist (s. Gate-Kommentar oben).
  function sandsackTripAktiv(trips,tSzene){
    for(const tr of trips) if(tSzene>=tr.start&&tSzene<tr.start+tr.dauer) return tr;
    return null;
  }
  function stepSandsackVorschau(dt){
    if(!SANDSACK_SZENE){ sandsackSzeneBauen(); if(!SANDSACK_SZENE)return; }
    sandsackSzeneT+=dt;
    SANDSACK_SZENE.seiten.forEach(seite=>{
      const tr=sandsackTripAktiv(seite.trips,sandsackSzeneT);
      seite.u6.forEach(u=>{
        if(!tr||tr.u!==u){ u.vizSandsackAktiv=false; return; }
        u.vizSandsackAktiv=true;
        const p=Math.max(0,Math.min(0.999,(sandsackSzeneT-tr.start)/tr.dauer));
        const sonderDauer=tr.rutscher?SANDSACK_VIZ_RUTSCHER_DAUER:tr.pause?SANDSACK_VIZ_PAUSE_DAUER:0;
        const sonderAnteil=Math.min(0.7,sonderDauer/tr.dauer);
        const sonderStart=sonderDauer?Math.max(0.15,0.5-sonderAnteil/2):0;
        const sonderEnde=sonderStart+sonderAnteil;
        let phase="hin",phaseP=p/Math.max(0.0001,sonderDauer?sonderStart:0.55);
        if(sonderDauer&&p>=sonderStart&&p<sonderEnde){
          phase=tr.rutscher?"rutscher":"pause"; phaseP=(p-sonderStart)/Math.max(0.0001,sonderEnde-sonderStart);
        }else if(p>=(sonderDauer?sonderEnde:0.55)){
          phase="rueck"; phaseP=(p-(sonderDauer?sonderEnde:0.55))/Math.max(0.0001,1-(sonderDauer?sonderEnde:0.55));
        }
        u.vizSandsackPhase=phase; u.vizSandsackPhaseP=Math.max(0,Math.min(1,phaseP));
        u.vizSandsackKg=tr.kg; u.vizSandsackStation=tr.stationIdx;
        u.vizSandsackLast=phase==="rueck"?0:Math.max(0,Math.min(1,tr.kg/105));
        const anstrengung=(phase==="hin"?p:phase==="rueck"?0:0.6)*(1+u.vizSandsackLast);
        let puste=Math.max(0,Math.min(1,1-anstrengung*0.22-(u.lastRutscher||0)*0.03));
        if(phase==="pause")puste=Math.min(1,puste+phaseP*0.55);
        u.vizPuste=puste;
        if(u.vizSchritt==null)u.vizSchritt=(u.id||0)*2.3;
        if(phase!=="rutscher"&&phase!=="pause")u.vizSchritt+=dt*(2.3-1.1*u.vizSandsackLast);
        u.vizAniPhase=(u.vizSchritt/9)%1;
      });
    });
    sandsackTickerPruefen();
  }

  // ZEICHNEN: Sack als abgerundetes Rechteck mit Zipfel/Naht/Schatten — Sackleinen, kein Logo,
  // keine Zahl (Fable 3.1: "waere unter 9 px"). x/y ist die MITTE des Sacks.
  // `g` (optional, Trage-Pose 05.10.): Zielkontext. Ohne Argument wie bisher die Buehne
  // (`ctx`) — fuer die bestehenden Aufrufer (Depot-Stapel, Rutscher/Pause) zeichengleich.
  // `ohneSchatten` (optional): am Koerper getragen wirft der Sack keinen eigenen
  // Bodenschatten-Fleck auf Brust/Schulter.
  //
  // NEU 05.10. (Chris/Ramona zur Trage-Pose: "Das sieht aus wie Kuchen, eher wie Sandsaecke
  // waere gut"): das abgerundete Rechteck mit waagrechten Trennstrichen und Dreiecks-Zipfel
  // las als Tortenschicht. Jetzt ein LIEGENDER JUTESACK: unregelmaessiger, praller Umriss mit
  // zwei Eck-"Ohren" am zugenaehten Ende, am anderen Ende zum Hals zusammengerafft und mit
  // einer Kordel abgebunden, darueber der ausgefranste Zipfel (schraeg nach oben); Falten
  // laufen vom Abbinder in den Bauch, Sackleinen-Webmuster, Kreuzstich-Naehte (stufe.naht),
  // bei Stufe 6 zusaetzlich ein quer umgeschlungener Strick (stufe.band).
  // `o` (optional, 05.10.): {richtung: +1 = Bindeende rechts / -1 links (Default +1),
  // haengen: 0..1 = die Enden sacken nach unten, wie ueber die Schulter gelegt}.
  // Reine Anzeige wie bisher — Groesse/Farbe weiter nur aus SANDSACK_VIZ_STUFEN.
  // Umriss in Einheiten von (w/2, h/2), Bindeende rechts: Start oben links am Eck-Ohr, dann
  // quadratische Segmente [kontrollX,kontrollY, endX,endY].
  const SANDSACK_UMRISS_START=[-0.97,-0.82];
  const SANDSACK_UMRISS=[
    [-0.30,-1.00,  0.40,-0.80],  // Oberkante, leicht gewoelbt
    [ 0.62,-0.76,  0.74,-0.70],  // verjuengt sich zum Hals (oben)
    [ 0.83,-0.59,  0.92,-0.48],  // Hals, abgebunden
    [ 1.08, 0.02,  0.78, 0.66],  // pralles Ende unter dem Hals
    [ 0.30, 1.12, -0.45, 0.96],  // Bauch, sackt nach unten durch
    [-0.82, 0.94, -0.98, 0.86],  // unteres Eck-Ohr
    [-0.80, 0.00, -0.97,-0.82],  // zugenaehtes Ende, zwischen den Ohren eingezogen
  ];
  const SANDSACK_ZIPFEL=[[0.74,-0.70],[0.78,-1.08],[0.88,-0.92],[0.98,-1.14],[1.03,-0.88],[1.17,-0.90],[1.05,-0.62],[0.92,-0.48]];
  function sandsackVizZeichneSack(zx,zy,s,stufe,g,ohneSchatten,o){
    const c=g||ctx; o=o||{};
    const w=stufe.w*s,h=stufe.h*s,a=w/2,b=h/2;
    const dir=o.richtung===-1?-1:1, haengen=Math.max(0,Math.min(1,o.haengen||0));
    const bauch=stufe.bauch||1, saat=stufe.w*1.7;
    // Einheits- -> Sackkoordinaten (vor der Spiegelung): Bauch beult die Mitte aus, `haengen`
    // biegt die Enden nach unten, ein fester (pro Stufe gleicher) Wellenanteil macht den Umriss
    // unregelmaessig — fest, damit nichts von Bild zu Bild flackert.
    const P=(u,v)=>{
      let vv=v*(1+(bauch-1)*(1-Math.min(1,u*u)));
      vv+=0.035*Math.sin(u*9+saat)+haengen*(0.75*u*u-0.22);
      const uu=u+0.02*Math.sin(v*7+saat);
      return [uu*a,vv*b];
    };
    const lw=Math.max(0.55,0.8*s);
    // Umriss abtasten (quadratische Bezier, je Segment 7 Punkte) und durch P() verformen.
    const umriss=[];
    let p0=SANDSACK_UMRISS_START;
    umriss.push(P(p0[0],p0[1]));
    for(const sg of SANDSACK_UMRISS){
      for(let i=1;i<=7;i++){
        const t=i/7, m=1-t;
        umriss.push(P(m*m*p0[0]+2*m*t*sg[0]+t*t*sg[2], m*m*p0[1]+2*m*t*sg[1]+t*t*sg[3]));
      }
      p0=[sg[2],sg[3]];
    }
    const pfad=(pts)=>{ c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]); c.closePath(); };
    const linie=(pts)=>{ c.beginPath(); c.moveTo(pts[0][0],pts[0][1]); for(let i=1;i<pts.length;i++)c.lineTo(pts[i][0],pts[i][1]); };
    // Kreuzstich entlang einer Strecke (Einheitskoordinaten), ein "x" etwa alle 2,6*s px.
    const kreuznaht=(u1,v1,u2,v2)=>{
      const A=P(u1,v1), B=P(u2,v2), len=Math.hypot(B[0]-A[0],B[1]-A[1]);
      const n=Math.max(2,Math.round(len/(2.6*s))), k=Math.max(0.6,0.75*s);
      c.beginPath();
      for(let i=0;i<n;i++){
        const t=(i+0.5)/n, q=P(u1+(u2-u1)*t, v1+(v2-v1)*t);
        c.moveTo(q[0]-k,q[1]-k); c.lineTo(q[0]+k,q[1]+k);
        c.moveTo(q[0]+k,q[1]-k); c.lineTo(q[0]-k,q[1]+k);
      }
      c.stroke();
    };
    c.save(); c.translate(zx,zy);
    if(!ohneSchatten){
      c.fillStyle="rgba(0,0,0,.28)";
      c.beginPath(); c.ellipse(0,h*0.58,w*0.52,h*0.2,0,0,Math.PI*2); c.fill();
    }
    c.scale(dir,1);
    c.lineJoin="round"; c.lineCap="round";
    // Zipfel ueber dem Abbinder (hinter dem Hals, der Bauch ueberdeckt seinen Ansatz).
    const zipfel=SANDSACK_ZIPFEL.map(q=>P(q[0],q[1]));
    c.fillStyle=stufe.farbe; pfad(zipfel); c.fill();
    c.fillStyle="rgba(0,0,0,.18)"; c.fill();
    c.strokeStyle="rgba(38,24,10,.85)"; c.lineWidth=lw; c.stroke();
    // Sackkoerper.
    c.fillStyle=stufe.farbe; pfad(umriss); c.fill();
    c.save(); pfad(umriss); c.clip();
    // Licht oben, Last unten (der Sand sackt in den Bauch).
    const lg=c.createLinearGradient(0,-b,0,b*1.1);
    lg.addColorStop(0,"rgba(255,238,200,.22)"); lg.addColorStop(0.45,"rgba(255,238,200,0)");
    lg.addColorStop(0.7,"rgba(0,0,0,0)"); lg.addColorStop(1,"rgba(0,0,0,.30)");
    c.fillStyle=lg; c.fillRect(-a*1.3,-b*1.6,a*2.6,b*3.2);
    // Sackleinen: grobes Webmuster aus zwei Diagonalscharen.
    c.strokeStyle="rgba(40,26,12,.13)"; c.lineWidth=Math.max(0.4,0.45*s);
    const sp=Math.max(1.6,1.9*s);
    c.beginPath();
    for(let d=-a-b*2;d<a+b*2;d+=sp){ c.moveTo(d,-b*1.4); c.lineTo(d+b*2.8,b*1.4); c.moveTo(d,b*1.4); c.lineTo(d+b*2.8,-b*1.4); }
    c.stroke();
    // Falten: vom Abbinder in den Bauch gezogen — das zusammengeraffte Leinen.
    c.strokeStyle="rgba(30,18,6,.32)"; c.lineWidth=Math.max(0.5,0.6*s);
    linie([P(0.80,-0.56),P(0.58,-0.42),P(0.36,-0.40)]); c.stroke();
    linie([P(0.82,-0.50),P(0.66,-0.20),P(0.50,-0.02)]); c.stroke();
    linie([P(0.86,-0.44),P(0.80,-0.10),P(0.70,0.22)]); c.stroke();
    // Kreuzstich-Naehte: zugenaehtes Ende immer; Laengsnaht ab naht 2; Flicken ab naht 3.
    c.strokeStyle="rgba(42,26,10,.80)"; c.lineWidth=Math.max(0.45,0.5*s);
    kreuznaht(-0.80,-0.62,-0.82,0.64);
    if(stufe.naht>=2)kreuznaht(-0.62,0.70,0.52,0.66);
    if(stufe.naht>=3){
      const fl=[P(-0.34,-0.46),P(0.10,-0.52),P(0.14,0.10),P(-0.30,0.16)];
      c.fillStyle="rgba(255,228,170,.16)"; pfad(fl); c.fill();
      c.fillStyle="rgba(0,0,0,.08)"; c.fill();
      c.strokeStyle="rgba(42,26,10,.55)"; c.lineWidth=Math.max(0.4,0.45*s); c.stroke();
      c.strokeStyle="rgba(42,26,10,.80)"; c.lineWidth=Math.max(0.45,0.5*s);
      kreuznaht(-0.34,-0.46,0.10,-0.52); kreuznaht(0.14,0.10,-0.30,0.16);
    }
    c.restore();
    c.strokeStyle="rgba(38,24,10,.85)"; c.lineWidth=lw; pfad(umriss); c.stroke();
    // Stufe 6: zweiter Strick, quer um den Sack geschlungen (gedrehte Kordel).
    if(stufe.band){
      const bA=[-0.22,-0.98], bB=[-0.10,1.02];
      const seil=[0,0.25,0.5,0.75,1].map(t=>P(bA[0]+(bB[0]-bA[0])*t,bA[1]+(bB[1]-bA[1])*t));
      c.strokeStyle="#3a2412"; c.lineWidth=Math.max(1.2,1.7*s); linie(seil); c.stroke();
      c.strokeStyle="rgba(214,178,120,.70)"; c.lineWidth=Math.max(0.4,0.45*s);
      c.beginPath();
      for(let i=1;i<9;i++){ const q=P(bA[0]+(bB[0]-bA[0])*i/9,bA[1]+(bB[1]-bA[1])*i/9);
        c.moveTo(q[0]-0.6*s,q[1]-0.5*s); c.lineTo(q[0]+0.6*s,q[1]+0.5*s); }
      c.stroke();
    }
    // Kordel um den Hals, mit herabhaengendem Ende.
    c.strokeStyle="#3a2412"; c.lineWidth=Math.max(1.1,1.5*s);
    linie([P(0.68,-0.78),P(0.97,-0.42)]); c.stroke();
    c.lineWidth=Math.max(0.7,0.9*s);
    linie([P(0.95,-0.45),P(1.08,-0.28),P(1.10,-0.08)]); c.stroke();
    c.strokeStyle="rgba(214,178,120,.65)"; c.lineWidth=Math.max(0.35,0.4*s);
    linie([P(0.72,-0.74),P(0.93,-0.47)]); c.stroke();
    c.restore();
  }
  // PUSTE-RING (Fable 3.2): Kreisbogen ueber dem Kopf, Fuellung = puste, Farbe amber->grau->
  // crit. Bewusst AUSSERHALB jeder Rotation/Stauchung der Figur gezeichnet (bleibt lesbar wie
  // ein HUD-Element, dieselbe Entscheidung wie die Kampfrichterlampen ueber der Plattform).
  function sandsackVizPusteRing(x,y,puste,g){
    const c=g||ctx; // optionaler Zielkontext wie bei sandsackVizZeichneSack (Posen-Probe)
    const p=Math.max(0,Math.min(1,puste==null?1:puste));
    const farbe=p>0.5?"#d6ac36":p>0.2?"#5f6675":(css("--crit")||"#e05a4e");
    c.save();
    c.strokeStyle="rgba(255,255,255,.18)"; c.lineWidth=2.5;
    c.beginPath(); c.arc(x,y,7,0,Math.PI*2); c.stroke();
    c.strokeStyle=farbe; c.lineWidth=2.5;
    c.beginPath(); c.arc(x,y,7,-Math.PI/2,-Math.PI/2+p*Math.PI*2); c.stroke();
    c.restore();
  }
  // =====================================================================================
  // TRAGE-POSE (Weg C, Stufe 1, 05.10. — docs/design/gewichtheben-sandsack-trage-pose-05-10.md).
  // Ersetzt die Behelfsloesung "ganze Figur kippen + Sack an einen Anker haengen" durch eine
  // eigene Koerperhaltung je Last-Stufe. REINE PRAESENTATION (Klasse A) wie der ganze
  // Paket-2-Block: kein rr(), kein neuer Spielzustand, liest nur u.vizSandsack*/u.vizPuste/
  // u.vizAniPhase (von stepSandsackVorschau() aus u.last*/LASTEN_FINALE abgeleitet) und
  // zeichnet. Laeuft ausschliesslich hinter sandsackVorschauAktiv (s. Gate-Kommentar oben).
  //
  // WIE, OHNE NEUES SPRITE-BLATT: das Blatt kennt nur walk/slash/shoot/hurt, keine
  // Trage-Animation. Die Figur wird deshalb zweimal in eine Zwischenleinwand gezeichnet
  // (ueber die ECHTE zeichneSprite()-Pipeline, also mit Kopf/Ruestung/Haar/Helm jeder Figur):
  //   (A) im laufenden Schrittbild — liefert die BEINE,
  //   (B) im Ruhebild des Gehzyklus (Arme anliegend) — liefert RUMPF und KOPF. Wer einen
  //       Sack schleppt, schwingt die Arme nicht: das ist der erste sichtbare Posenwechsel.
  // Danach wird die Figur in Streifen wieder zusammengesetzt, jeder Streifen mit eigener
  // Transformation — ein Gelenk-Rig aus vier Teilen auf einem Pixelblatt:
  //   Unterschenkel (Sohle fest, Knie nach vorn geschert), Oberschenkel (Knie -> Huefte,
  //   Becken nach hinten geschert, Huefte abgesenkt) = KNIEBEUGE;
  //   Rumpf um den Hueftpunkt gedreht = RUECKENBEUGE;
  //   Kopf um den Nackenpunkt gedreht/abgesenkt = KOPFHALTUNG.
  // Dazu Unterarme/Haende als Canvas-Striche in der GEMESSENEN Hand-/Aermelfarbe der Figur
  // (sandsackHandFarbe(), Pixelprobe am Frontbild wie sprite-handpunkte.md), die um den
  // Sack greifen bzw. in der Pause auf die Knie gestuetzt sind.
  //
  // KOERPERANTEILE (0 = Scheitel, 1 = Sohle), am Standardkoerper NEU gemessen (Zeilenbreiten
  // der Alpha-Silhouette, renderProbe("__Std","walk",false,3)): Kinn/Nacken 0,41, Schulter
  // 0,45, Guertel/Huefte 0,68, Knie 0,83. Nicht die Hantel-Schulter 0,30 (HEBEN_PHASEN-
  // Kommentar, Zelle 26,8): die liegt beim grossen LPC-Chibi-Kopf auf AUGENHOEHE — genau
  // deshalb sass der alte Brust-Anker (0,326) des Sacks vor dem Gesicht.
  const SANDSACK_KOERPER_ANTEIL={nacken:0.41, schulter:0.45, huefte:0.68, knie:0.83};
  // Rumpfbild (B) je Griff — alle 13 Bilder des "shoot"-Blatts per renderProbe (vizJubel/
  // vizAniPhase) gesichtet, 05.10.; ein echtes Umarm-Bild gibt es im Baukasten NICHT:
  //  - Schulter/Pause: Spalte 0 des 9er-Gehzyklus (Arme anliegend, sprite-handpunkte.md).
  //  - Brust: shoot-Bild 2 — der nahe Arm ist angewinkelt, Ellbogen hinten, Unterarm vor
  //    dem Bauch nach vorn. Der gezeichnete Unterarm unter dem Sack setzt genau diese
  //    Bewegung fort; zusammen liest es sich als "Arm um den Sack".
  //  - Buecken: shoot-Bild 3 — beide Arme nach vorn gestreckt; mit dem Rumpf tief gekippt
  //    zeigen sie von selbst nach unten zum gefallenen Sack.
  // Ueber u.vizJubel erreicht (lunge 0, feldspiel false -> keine Hantel), u.vizWaffe=null
  // unterdrueckt Bogen/Muendungsfeuer, die sonst am shoot-Bild haengen.
  const SANDSACK_TP_RUHEBILD=0.5/9, SANDSACK_TP_UMARMBILD=2.5/13, SANDSACK_TP_GREIFBILD=3.5/13;
  // SECHS POSEN, eine je Sack-Stufe (SANDSACK_VIZ_STUFEN), im Stil von HEBEN_PHASEN: wenige
  // benannte Groessen, alles Winkel (rad) oder Anteile, nichts in festen Pixeln.
  //   rumpf   Vorneigung des Oberkoerpers um die Huefte
  //   kopf    Kopf relativ zum Rumpf (+ nickt nach vorn/unten, - Kinn hoch, Blick nach vorn)
  //   knie    Kniebeuge 0..1 (Huefte sinkt, Knie wandert vor, Becken zurueck)
  //   schwank Ausschlag des Torkelns je Schritt (px bei Z=1), zittern: Zittern von Armen/Sack
  //   griff   "schulter" (Sack auf der Schulter, eine Hand haelt) / "brust" (umarmt, vor dem
  //           Bauch, beide Haende); sackY Hoehe der Sackmitte als Koerperanteil
  const SANDSACK_TRAGE_POSEN=[
    {rumpf:0.02, kopf:-0.03, knie:0.00, schwank:0.3, zittern:0,    griff:"schulter", sackY:0.44}, // 1 beilaeufig
    {rumpf:0.05, kopf: 0.00, knie:0.10, schwank:0.6, zittern:0,    griff:"schulter", sackY:0.44}, // 2 locker
    {rumpf:0.10, kopf: 0.06, knie:0.22, schwank:1.0, zittern:0,    griff:"schulter", sackY:0.45}, // 3 Kopf weicht dem Sack
    {rumpf:0.15, kopf:-0.08, knie:0.36, schwank:1.5, zittern:0.25, griff:"brust",    sackY:0.57}, // 4 umarmt
    {rumpf:0.24, kopf:-0.14, knie:0.55, schwank:2.1, zittern:0.5,  griff:"brust",    sackY:0.59}, // 5 gebeugt
    {rumpf:0.34, kopf:-0.20, knie:0.74, schwank:2.8, zittern:0.85, griff:"brust",    sackY:0.61}, // 6 kaempft
  ];
  // Sonderhaltungen der beiden Pantomimen (Fable 3.3/3.4): Pause = vornuebergebeugt, Haende
  // auf den Knien, Atemheben; Buecken = tief nach dem gefallenen Sack greifen.
  const SANDSACK_POSE_PAUSE ={rumpf:0.42, kopf:-0.16, knie:0.40, schwank:0, zittern:0, griff:"knie",    sackY:0.6, atem:1};
  const SANDSACK_POSE_BUECKEN={rumpf:0.66, kopf:-0.30, knie:0.72, schwank:0, zittern:0, griff:"greifen", sackY:0.6, atem:0};

  function sandsackPoseMisch(a,b,k){
    const m=(p,q)=>(p||0)+((q||0)-(p||0))*k;
    return {rumpf:m(a.rumpf,b.rumpf), kopf:m(a.kopf,b.kopf), knie:m(a.knie,b.knie),
      schwank:m(a.schwank,b.schwank), zittern:m(a.zittern,b.zittern), sackY:m(a.sackY,b.sackY),
      atem:m(a.atem,b.atem), griff:k<0.5?a.griff:b.griff};
  }
  // Pose aus Stufe, Puste und Pantomimen-Phase. Erschoepfung (puste klein) beugt zusaetzlich
  // und laesst den Kopf haengen — dieselbe Zahl, die der Puste-Ring zeigt.
  function sandsackTragePoseAus(stufeIdx,puste,phase,pp){
    const i=Math.max(0,Math.min(5,stufeIdx|0));
    const basis={...SANDSACK_TRAGE_POSEN[i],atem:0};
    const muede=1-Math.max(0,Math.min(1,puste==null?1:puste));
    basis.rumpf+=muede*(0.03+0.015*i); basis.kopf+=muede*0.14; basis.knie=Math.min(1,basis.knie+muede*0.08);
    const glatt=k=>{ k=Math.max(0,Math.min(1,k)); return k*k*(3-2*k); };
    if(phase==="pause"){
      if(pp<0.15)return sandsackPoseMisch(basis,SANDSACK_POSE_PAUSE,glatt(pp/0.15));
      if(pp>0.85)return sandsackPoseMisch(SANDSACK_POSE_PAUSE,basis,glatt((pp-0.85)/0.15));
      return {...SANDSACK_POSE_PAUSE};
    }
    if(phase==="rutscher"){
      if(pp<0.3)return basis;
      if(pp<0.5)return sandsackPoseMisch(basis,SANDSACK_POSE_BUECKEN,glatt((pp-0.3)/0.2));
      if(pp<0.85)return {...SANDSACK_POSE_BUECKEN};
      return sandsackPoseMisch(SANDSACK_POSE_BUECKEN,basis,glatt((pp-0.85)/0.15));
    }
    return basis;
  }

  // HAND-/AERMELFARBE JE FIGUR, gemessen statt geraten (Muster hoehenKorrektur()): einmal je
  // Name das Frontbild (Ruhebild) in eine Messleinwand, Pixelprobe an der vermessenen
  // linken Hand (Zelle 20/47, sprite-handpunkte.md) bzw. am Unterarm (21/41). Bei jedem
  // Fehlschlag die Standard-Hautfarbe des Blatts.
  const sandsackHandFarbeSpeicher=new Map();
  function sandsackHandFarbe(u){
    const key=(u&&u.n)||"";
    if(sandsackHandFarbeSpeicher.has(key))return sandsackHandFarbeSpeicher.get(key);
    let erg={hand:"#f9d5ba",aermel:"#f9d5ba",kontur:"#4a2c25"};
    sandsackHandFarbeSpeicher.set(key,erg);
    try{
      const b=BAU[key]||BAU_STD, M=128, ax=64, ay=88;
      const Zm=hoehenKorrektur({n:key})*bauSkala(b);
      const c=document.createElement("canvas"); c.width=M; c.height=M;
      const cx=c.getContext("2d"); cx.imageSmoothingEnabled=false;
      zeichneSprite(cx,{n:key,vx:0,vy:5,id:0,lunge:0,down:false,side:0,hop:0,vizAniPhase:SANDSACK_TP_RUHEBILD,vizOhneSchild:true},ax,ay,false);
      const px=cx.getImageData(0,0,M,M).data;
      const probe=(zx,zy)=>{
        const kand=[];
        for(let dy=-1;dy<=1;dy++)for(let dx=-1;dx<=1;dx++){
          const X=Math.round(ax+(zx-32)*Zm)+dx, Y=Math.round(ay+(zy-46)*Zm)+dy, o=(Y*M+X)*4;
          if(X<0||Y<0||X>=M||Y>=M||px[o+3]<200)continue;
          kand.push([px[o],px[o+1],px[o+2]]);
        }
        if(!kand.length)return null;
        kand.sort((p,q)=>(p[0]+p[1]+p[2])-(q[0]+q[1]+q[2]));
        return kand[Math.floor(kand.length*0.6)]; // hell-mittig: Kontur-Pixel fallen heraus
      };
      const hand=probe(21,47), arm=probe(21,41)||hand;
      if(hand){
        const rgb=p=>"rgb("+p[0]+","+p[1]+","+p[2]+")";
        erg={hand:rgb(hand),aermel:rgb(arm),kontur:rgb(hand.map(v=>Math.round(v*0.32)))};
        sandsackHandFarbeSpeicher.set(key,erg);
      }
    }catch(e){}
    return erg;
  }

  // Zwei wiederverwendete Zwischenleinwaende (Beine/Rumpf), gross genug fuer Z bis ~1,8
  // samt Fluegeln/Hoernern; Zeichenpunkt der Figur darin fest bei (AX,AY).
  const SANDSACK_TP_LEINWAND=200, SANDSACK_TP_AX=100, SANDSACK_TP_AY=136;
  let sandsackTpBeine=null, sandsackTpRumpf=null;
  function sandsackTpLeinwand(alt){
    if(alt)return alt;
    const c=document.createElement("canvas"); c.width=SANDSACK_TP_LEINWAND; c.height=SANDSACK_TP_LEINWAND;
    return c;
  }

  // ZEICHNET DEN TRAEGER in Pose. g = Zielkontext (Buehne oder Probe-Leinwand), x/fussY wie
  // bisher in zeichneSandsackTraeger(), o = {vor (+1 rechts/-1 links), stufeIdx 0..5, puste,
  // phase "hin"/"pause"/"rutscher", pp 0..1, t Szenenzeit}. Gibt den Scheitelpunkt zurueck
  // (fuer Puste-Ring/Schweiss). Vollbild-Kreaturen/Reiher-Mech haben kein Ebenen-Rig mit
  // diesen Koerperanteilen — sie bekommen die Posenwerte als Ganzkoerper-Neigung/-Stauchung
  // (ehrliche Grenze wie Fable 7.3, dieselbe wie bei der Hantel).
  function zeichneSandsackTragePose(g,u,x,fussY,o){
    const b=BAU[u.n]||BAU_STD;
    const vor=o.vor>=0?1:-1, t=o.t||0;
    const stufe=SANDSACK_VIZ_STUFEN[Math.max(0,Math.min(5,o.stufeIdx|0))];
    const pose=sandsackTragePoseAus(o.stufeIdx,o.puste,o.phase,o.pp||0);
    const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(b);
    const kh=(HEBEN_KOERPER_STD.unten-HEBEN_KOERPER_STD.oben)*Z;
    const y0=fussY-19, sohleY=y0+(HEBEN_KOERPER_STD.unten-46)*Z;
    const sk=0.85*Z, sw=stufe.w*sk, sh=stufe.h*sk;
    // Schrittpuls aus derselben Schrittphase, die die Beine treibt (u.vizAniPhase): zwei
    // Schritte je Gehzyklus -> sin(4*pi*phase). Torkeln = Vorwaertsruck plus Wanken des Rumpfs.
    const sp=(((u.vizAniPhase||0)%1)+1)%1;
    const puls=Math.sin(sp*Math.PI*4);
    const wankX=vor*puls*pose.schwank*0.6*Z;
    const zit=Math.sin(t*2*Math.PI*11+(u.id||0))*pose.zittern*(1.3-(o.puste==null?1:o.puste))*0.8*Z;
    const atem=(pose.atem||0)*Math.sin(t*2*Math.PI*1.6);
    const theta=vor*(pose.rumpf+puls*0.012*pose.schwank+atem*0.05);
    const sackBoden=(gx)=>({x:gx,y:sohleY-sh/2+0.5});
    const zeichneBodenSack=()=>{
      // Rutscher: faellt vom Trageplatz nach vorn auf den Boden, Sandwolke, liegt, wird
      // gegen Ende wieder aufgenommen. Pause: wird abgestellt und wieder gegriffen.
      const ziel=sackBoden(x+vor*0.30*kh), pp=o.pp||0;
      let p=ziel, start=o._tragePunkt||ziel;
      if(o.phase==="rutscher"){
        if(pp<0.3){ const k=pp/0.3; p={x:start.x+(ziel.x-start.x)*k, y:start.y+(ziel.y-start.y)*k*k-Math.sin(k*Math.PI)*3*Z}; }
        else if(pp>0.88){ const k=(pp-0.88)/0.12; p={x:ziel.x+(start.x-ziel.x)*k, y:ziel.y+(start.y-ziel.y)*k}; }
        if(pp>=0.3&&pp<0.5){
          const k=(pp-0.3)/0.2;
          g.fillStyle="rgba(138,122,85,"+(0.55*(1-k)).toFixed(3)+")";
          for(let i=0;i<7;i++){ const a=i/7*Math.PI*2;
            g.beginPath(); g.arc(ziel.x+Math.cos(a)*(4+8*k)*Z,ziel.y+sh*0.4+Math.sin(a)*2*Z-k*3*Z,1.2*Z,0,Math.PI*2); g.fill(); }
        }
      }else{
        if(pp<0.15){ const k=pp/0.15; p={x:start.x+(ziel.x-start.x)*k, y:start.y+(ziel.y-start.y)*k}; }
        else if(pp>0.85){ const k=(pp-0.85)/0.15; p={x:ziel.x+(start.x-ziel.x)*k, y:ziel.y+(start.y-ziel.y)*k}; }
      }
      sandsackVizZeichneSack(p.x,p.y,sk,stufe,g,false,{richtung:vor});
      return p;
    };

    // ---- Vollbild/Reiher-Mech: Ganzkoerper-Rueckfall --------------------------------
    if(b.vollbild||b.reiherMech){
      const scheitelY=y0-46*Z+HEBEN_KOERPER_STD.oben*Z;
      const anker={x:x+(pose.griff==="schulter"?-0.10:0.14)*vor*kh, y:scheitelY+kh*(pose.griff==="schulter"?0.30:0.50)};
      g.save();
      g.translate(x,fussY); g.rotate(theta*0.6); g.scale(1,1-0.10*pose.knie); g.translate(-x,-fussY);
      zeichneSprite(g,{...u,vx:vor,vy:0,lunge:0,down:false,vizOhneSchild:true},x,y0);
      if(o.phase==="hin")sandsackVizZeichneSack(anker.x+zit,anker.y,sk,stufe,g,true,
        pose.griff==="schulter"?{richtung:-vor,haengen:0.6}:{richtung:vor});
      g.restore();
      if(o.phase!=="hin"){ o._tragePunkt=anker; zeichneBodenSack(); }
      return {x, y:scheitelY};
    }

    // ---- Ebenen-Figur: Gelenk-Rig aus Streifen ---------------------------------------
    const OS=SANDSACK_TP_LEINWAND, ax=SANDSACK_TP_AX, ay=SANDSACK_TP_AY;
    sandsackTpBeine=sandsackTpLeinwand(sandsackTpBeine);
    sandsackTpRumpf=sandsackTpLeinwand(sandsackTpRumpf);
    const cb=sandsackTpBeine.getContext("2d"), cr=sandsackTpRumpf.getContext("2d");
    cb.setTransform(1,0,0,1,0,0); cr.setTransform(1,0,0,1,0,0);
    cb.clearRect(0,0,OS,OS); cr.clearRect(0,0,OS,OS);
    cb.imageSmoothingEnabled=false; cr.imageSmoothingEnabled=false;
    // vizOhneSchild (05.10., Chris: "Die Leute sollten kein Schild tragen"): beim Schleppen
    // keinen Schild am Arm; Waffen unterdrueckt schon vizWaffe:null. Helm/Krone/Ruestung bleiben.
    const arg={...u,vx:vor*5,vy:0,lunge:0,down:false,hop:0,vizJubel:false,vizPose:undefined,vizWaffe:null,vizOhneSchild:true};
    zeichneSprite(cb,arg,ax,ay);
    zeichneSprite(cr,
      pose.griff==="brust"?{...arg,vizJubel:true,vizAniPhase:SANDSACK_TP_UMARMBILD}
      :pose.griff==="greifen"?{...arg,vizJubel:true,vizAniPhase:SANDSACK_TP_GREIFBILD}
      :{...arg,vizAniPhase:SANDSACK_TP_RUHEBILD},ax,ay);
    const T=ay+(HEBEN_KOERPER_STD.oben-46)*Z, S=ay+(HEBEN_KOERPER_STD.unten-46)*Z;
    const A=SANDSACK_KOERPER_ANTEIL;
    const nackY=T+A.nacken*kh, huefY=T+A.huefte*kh, knieY=T+A.knie*kh;
    // Aus (A) nur die Beine: alles oberhalb von knapp unter dem Guertel loeschen — damit
    // auch die im Schrittbild schwingenden Haende (Gehzyklus-Spalten 3-6 auf Hueft-/
    // Guertelhoehe, sprite-handpunkte.md). Rumpf, Arme und Kopf kommen allein aus (B).
    const bis=huefY+3*Z;
    cb.clearRect(0,0,OS,bis);

    const tiefe=pose.knie*0.075*kh+(1-Math.cos(sp*Math.PI*4))*0.5*pose.knie*0.9*Z;
    const knieVor=vor*pose.knie*0.07*kh, beckenZurueck=-vor*pose.knie*0.05*kh;
    const wx=x+wankX, wy=y0;
    const streifen=(quelle,y1,y2,Y1,Y2,o1,o2)=>{
      const d=(Y2-Y1)/(y2-y1), c=(o2-o1)/(y2-y1);
      g.save(); g.transform(1,0,c,d,wx-ax+o1-c*y1,wy-ay+Y1-d*y1);
      g.drawImage(quelle,0,y1,OS,y2-y1,0,y1,OS,y2-y1);
      g.restore();
    };
    // Unterschenkel (Sohle bleibt stehen), dann Oberschenkel bis an die Huefte.
    streifen(sandsackTpBeine,knieY-1,S+3,knieY-1+tiefe*0.45,S+3,knieVor,0);
    streifen(sandsackTpBeine,bis-0.5,knieY+0.6,bis-0.5+tiefe,knieY+0.6+tiefe*0.45,beckenZurueck,knieVor);

    // Rumpf-Transformation: Hueftpunkt der Leinwand -> Weltpunkt, Drehung theta.
    const hX=wx+beckenZurueck, hY=wy-ay+huefY+tiefe;
    const ct=Math.cos(theta), st=Math.sin(theta);
    const welt=(px,py)=>{ const dx=px-ax, dy=py-huefY; return {x:hX+dx*ct-dy*st, y:hY+dx*st+dy*ct}; };
    const imRumpf=(fn)=>{ g.save(); g.translate(hX,hY); g.rotate(theta); g.translate(-ax,-huefY); fn(); g.restore(); };
    // Kopf: zusaetzlich um den Nacken, bei schwerer Last etwas zwischen die Schultern gezogen.
    const kopfWinkel=vor*pose.kopf, kopfSenk=pose.knie*0.6*Z;
    const zeichneKopf=()=>imRumpf(()=>{
      g.translate(ax,nackY+kopfSenk); g.rotate(kopfWinkel); g.translate(-ax,-nackY);
      g.drawImage(sandsackTpRumpf,0,0,OS,nackY+1.5*Z,0,0,OS,nackY+1.5*Z);
    });
    const zeichneRumpf=()=>imRumpf(()=>{
      g.drawImage(sandsackTpRumpf,0,nackY-1,OS,huefY+3*Z-(nackY-1),0,nackY-1,OS,huefY+3*Z-(nackY-1));
    });
    // Sackmitte im Rumpf-Rahmen (Leinwandkoordinaten vor der Drehung).
    const schulter=pose.griff==="schulter";
    // Schulter: hinter dem Kopf auf der Schulterlinie, so weit nach hinten, dass der grosse
    // Chibi-Kopf ihn nicht ganz verdeckt. Brust: vor dem Bauch, Kinn knapp darueber.
    const sackL={x:ax+(schulter?-vor*(0.15*kh+sw*0.10):vor*(0.10*kh+sw*0.16)), y:schulter?T+A.schulter*kh-sh*0.30:T+pose.sackY*kh};
    const sackW=welt(sackL.x,sackL.y);
    o._tragePunkt=sackW;
    const farbe=sandsackHandFarbe(u);
    const strich=(p,q,breite,col)=>{
      g.save(); g.lineCap="round";
      g.strokeStyle=farbe.kontur; g.lineWidth=breite+1.3*Z;
      g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke();
      g.strokeStyle=col; g.lineWidth=breite;
      g.beginPath(); g.moveTo(p.x,p.y); g.lineTo(q.x,q.y); g.stroke();
      g.restore();
    };
    const hand=(p,r,dunkel)=>{
      g.save(); g.fillStyle=farbe.kontur;
      g.beginPath(); g.arc(p.x,p.y,r+0.65*Z,0,Math.PI*2); g.fill();
      g.fillStyle=farbe.hand; if(dunkel)g.globalAlpha=0.8;
      g.beginPath(); g.arc(p.x,p.y,r,0,Math.PI*2); g.fill();
      g.restore();
    };
    const armB=1.9*Z, handR=1.25*Z;
    // Pause/Rutscher: der Sack wandert in zeichneBodenSack() vom Trageplatz (o._tragePunkt)
    // auf den Boden und zurueck, die Arme folgen der Sonderhaltung.
    const getragen=o.phase==="hin";

    if(getragen&&schulter){
      // Schulter: Sack liegt hinter dem Kopf auf der Schulter. Der Arm kommt hinter dem Kopf
      // hervor (Schultergelenk am Nacken, vom Kopf verdeckt) und die Hand haelt den Sack
      // oben — der Kopf wird ZULETZT gezeichnet, damit nichts quer uebers Gesicht laeuft.
      zeichneRumpf();
      // Bindeende nach hinten, Enden haengen ueber die Schulter (05.10.).
      imRumpf(()=>sandsackVizZeichneSack(sackL.x,sackL.y+zit*0.3,sk,stufe,g,true,{richtung:-vor,haengen:0.6}));
      const H=welt(sackL.x+vor*sw*0.12,sackL.y-sh*0.42+zit*0.3);
      const E=welt(ax-vor*0.05*kh,T+0.50*kh);
      strich(E,H,armB,farbe.aermel); hand(H,handR);
      zeichneKopf();
    }else if(getragen){
      // Brust: Sack vor dem Bauch, Kinn knapp darueber. Der angewinkelte Arm des Umarm-Bilds
      // (SANDSACK_TP_UMARMBILD) fuehrt vor den Bauch; der gezeichnete Unterarm setzt ihn
      // waagrecht unter dem Sack nach vorn fort, die Hand fasst die vordere Unterkante. Die
      // hintere Hand greift oben vorn an.
      zeichneRumpf();
      zeichneKopf();
      imRumpf(()=>sandsackVizZeichneSack(sackL.x+zit*0.4,sackL.y+zit*0.3,sk,stufe,g,true,{richtung:vor}));
      hand(welt(sackL.x+vor*sw*0.40+zit*0.4,sackL.y-sh*0.36),handR*0.9,true);
      const uy=sackL.y+sh*0.36;
      const E=welt(ax-vor*0.04*kh,uy), H=welt(sackL.x+vor*sw*0.40+zit*0.4,uy);
      strich(E,H,armB,farbe.aermel); hand(H,handR);
    }else{
      // Pause/Rutscher: Sack am Boden (bzw. auf dem Weg dorthin/zurueck), Figur darueber.
      zeichneBodenSack();
      zeichneRumpf();
      zeichneKopf();
      if(pose.griff==="knie"){
        // Pause: Hand auf dem vorderen Knie abgestuetzt (beim Buecken zeigen die Arme des
        // Umarm-Bilds von selbst nach unten zum Sack, ohne zusaetzlichen Strich).
        const E=welt(ax+vor*0.06*kh,T+0.56*kh);
        const K={x:wx+knieVor+vor*1.2*Z, y:wy-ay+knieY+tiefe*0.45-1*Z};
        strich(E,K,armB,farbe.aermel); hand(K,handR);
      }
    }
    return welt(ax,T);
  }

  // FIGUR MIT SACK (Paket 2, seit 05.10. ueber zeichneSandsackTragePose() oben): hin = Pose
  // der Last-Stufe, Rutscher/Pause = eigene Pantomimen-Haltungen, rueck = leer, normaler
  // Gang mit Armschwung — der Kontrast "beladen/leer" ist Teil der Erzaehlung (Fable 3.5).
  function zeichneSandsackTraeger(u,side,zoneX0,zoneW,laneY){
    const s=u.vizSandsackStation||0, x0=zoneX0+s*zoneW, x1=x0+zoneW;
    const phase=u.vizSandsackPhase||"hin", pp=u.vizSandsackPhaseP||0;
    let x;
    if(phase==="hin")x=x0+(x1-x0)*Math.min(1,pp*1.08);
    else if(phase==="rutscher"||phase==="pause")x=x0+(x1-x0)*0.55;
    else x=x1-(x1-x0)*Math.min(1,pp*1.08);
    const fussY=laneY;
    const puste=u.vizPuste==null?1:u.vizPuste;
    // BLICKRICHTUNG (05.10., Nebenbefund): BEIDE Bahnen laufen von x0 nach x1, also nach
    // rechts (Fable 2.1 "zwei Bahnen, gleiche Richtung"). Die Paket-2-Fassung setzte
    // side===0?1:-1 — der Gast lief damit auf dem Hinweg rueckwaerts (Blick nach links).
    // Mit einer Vorbeuge-Haltung waere das ein Ruecklehnen gegen die Laufrichtung.
    const vorRichtung=1;
    let kopf;
    if(phase==="rueck"){
      const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
      ctx.save();
      ctx.translate(x,fussY); ctx.rotate(-0.03); ctx.translate(-x,-fussY);
      zeichneSprite(ctx,{...u,vx:-1,vy:0,lunge:0,down:false,vizOhneSchild:true},x,fussY-19);
      ctx.restore();
      kopf={x,y:fussY-19-46*Z+HEBEN_KOERPER_STD.oben*Z};
    }else{
      const stufeIdx=Math.max(0,SANDSACK_VIZ_STUFEN.indexOf(sandsackVizStufe(u.vizSandsackKg||0)));
      kopf=zeichneSandsackTragePose(ctx,u,x,fussY,{vor:vorRichtung,stufeIdx,puste,phase,pp,t:sandsackSzeneT});
    }
    sandsackVizPusteRing(kopf.x,kopf.y-10,puste);
    if(puste<0.4&&phase!=="rueck"){
      ctx.fillStyle="rgba(207,227,255,.75)";
      ctx.beginPath(); ctx.arc(kopf.x+3*vorRichtung,kopf.y+6+((sandsackSzeneT*3)%6),1.3,0,Math.PI*2); ctx.fill();
    }
  }

  // BUEHNENBILD "DER HOF" (Fable-Papier Abschnitt 2): zwei Bahnen, drei Stationen (Depot/
  // Steg/Rampe & Silo — SANDSACK_STATIONEN[*].fableLabel, reines Flavour-Feld aus Paket 1),
  // Silo als Spielstand-ohne-Zahl (2.3), Wartezone hinter dem Depot (2.4), Taktik-Badge
  // (4.3). Alles Canvas-Formen, kein neues Sprite-Blatt (Ehrlichkeits-Prinzip, Fable 7.3).
  function zeichneSandsackBuehne(art){
    if(!SANDSACK_SZENE)sandsackSzeneBauen();
    if(!SANDSACK_SZENE)return;
    if(!sandsackSzenePublikumAn){ tonLoopStart("gewichtheben"); sandsackSzenePublikumAn=true; }
    const g=ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0,"#181c24"); g.addColorStop(0.55,"#101319"); g.addColorStop(1,"#0a0b0e");
    ctx.fillStyle=g; ctx.fillRect(0,0,W,H);

    ctx.textAlign="center"; ctx.textBaseline="middle";
    // Review-Auflage PR #1150: H*0.08/H*0.14 lag genau unter der bestehenden Spielstand-HUD
    // (Team-Boxen/Uhr, oberer Bildrand) und war dort unleserlich -- auf H*0.20/H*0.26
    // verschoben, klar unterhalb der HUD und mit Abstand ueber den Bahnen (ab H*0.36).
    ctx.font="700 11px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#d6ac36";
    ctx.fillText("SANDSACK-RENNEN",W/2,H*0.20);
    ctx.font="400 9px 'RaniraSeason',Georgia,'Times New Roman',serif"; ctx.fillStyle="#8a93a3";
    ctx.fillText(sandsackBadgeText(0)+"   ·   "+sandsackBadgeText(1),W/2,H*0.26);

    const laneY=[H*0.36,H*0.62], laneH=H*0.17;
    const zoneX0=W*0.08, zoneX1=W*0.92, zoneW=(zoneX1-zoneX0)/SANDSACK_STATIONEN.length;
    const FLOOR=["#3b3426","#20242c","#181c22"];

    SANDSACK_STATIONEN.forEach((station,s)=>{
      const x0=zoneX0+s*zoneW;
      [0,1].forEach(side=>{
        ctx.fillStyle=FLOOR[s]; ctx.globalAlpha=0.55;
        ctx.fillRect(x0,laneY[side]-laneH/2,zoneW,laneH); ctx.globalAlpha=1;
      });
    });
    ctx.strokeStyle="rgba(255,255,255,.2)"; ctx.lineWidth=1;
    SANDSACK_STATIONEN.forEach((station,s)=>{
      const x0=zoneX0+s*zoneW;
      if(s>0){ ctx.beginPath(); ctx.moveTo(x0,laneY[0]-laneH/2-8); ctx.lineTo(x0,laneY[1]+laneH/2+8); ctx.stroke(); }
      ctx.font="400 9px Georgia,'Times New Roman',serif"; ctx.fillStyle="rgba(255,255,255,.6)";
      ctx.fillText(station.fableLabel,x0+zoneW/2,laneY[0]-laneH/2-12);
    });
    ctx.strokeStyle="rgba(255,255,255,.14)";
    [0,1].forEach(side=>{
      ctx.beginPath(); ctx.moveTo(zoneX0,laneY[side]+laneH/2); ctx.lineTo(zoneX1,laneY[side]+laneH/2); ctx.stroke();
      ctx.save(); ctx.strokeStyle=(side===0?css("--home"):css("--away"))||"rgba(255,255,255,.3)";
      ctx.globalAlpha=0.35; ctx.lineWidth=2;
      ctx.beginPath(); ctx.moveTo(zoneX0,laneY[side]+laneH/2); ctx.lineTo(zoneX1,laneY[side]+laneH/2); ctx.stroke();
      ctx.restore();
    });

    // Depot-Stapel (Station 0): noch nicht abgeholte Saecke dieser Seite, als Pyramide.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const stationTrips=seite.trips.filter(t=>t.stationIdx===0);
      const rest=stationTrips.filter(t=>sandsackSzeneT<t.start).length;
      const bx=zoneX0+16, by=laneY[side]+laneH/2-6;
      for(let i=0;i<Math.min(rest,6);i++)
        sandsackVizZeichneSack(bx+(i%3)*5,by-6-Math.floor(i/3)*9,0.8,SANDSACK_VIZ_STUFEN[0],undefined,false,{richtung:i%2?-1:1});
    });

    // Silo je Seite am rechten Rand der letzten Station — Fuellstand statt Zahl (2.3).
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const gesamtKg=seite.trips.reduce((s,t)=>s+t.kg,0)||1;
      const abgeliefertKg=seite.trips.filter(t=>sandsackSzeneT>=t.start+t.dauer).reduce((s,t)=>s+t.kg,0);
      const fuell=Math.max(0,Math.min(1,abgeliefertKg/gesamtKg));
      const sx=zoneX1-20, sTop=laneY[side]-laneH/2-6, sH=laneH+10, sW=16;
      ctx.fillStyle="#3a3f4c"; ctx.fillRect(sx,sTop,sW,sH);
      ctx.fillStyle="#0c0d10"; ctx.fillRect(sx+2,sTop+2,sW-4,sH-4);
      const farbe=(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
      const fH=(sH-4)*fuell;
      ctx.fillStyle=farbe; ctx.fillRect(sx+2,sTop+2+(sH-4-fH),sW-4,fH);
      if(fuell>=0.999){ ctx.save(); ctx.globalAlpha=0.5; ctx.fillStyle=farbe;
        ctx.fillRect(sx-3,sTop-3,sW+6,sH+6); ctx.restore(); }
      ctx.font="700 8px Georgia,serif"; ctx.fillStyle="#cfd6e3";
      const erledigt=seite.trips.filter(t=>sandsackSzeneT>=t.start+t.dauer).length;
      ctx.fillText(erledigt+"/"+seite.trips.length,sx+sW/2,sTop+sH+9);
    });

    // Wartezone hinter dem Depot: wer gerade keinen Trip faehrt.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      const wartend=seite.u6.filter(u=>!u.vizSandsackAktiv);
      if(wartend.length)
        // Kopien mit vizOhneSchild (05.10.): auch wer am Depot wartet, traegt keinen Schild —
        // sonst taucht er zwischen zwei Gaengen auf und verschwindet wieder.
        zeichneTeambank(wartend.map(u=>({...u,vizOhneSchild:true})),side,{x0:W*0.015,x1:W*0.065,fussY:laneY[side]+laneH/2+6},0.7,0);
    });

    // Taktik-Badge am Bahnanfang (4.3), bleibt den ganzen Lauf sichtbar.
    ctx.textAlign="left";
    [0,1].forEach(side=>{
      ctx.font="700 9px Georgia,'Times New Roman',serif";
      ctx.fillStyle=(side===0?css("--home"):css("--away"))||(side===0?"#8ab4f8":"#f28b82");
      ctx.fillText(sandsackBadgeText(side),zoneX0,laneY[side]-laneH/2-24);
    });

    // Aktive Traeger je Seite.
    [0,1].forEach(side=>{
      const seite=SANDSACK_SZENE.seiten[side]; if(!seite)return;
      seite.u6.forEach(u=>{ if(u.vizSandsackAktiv)zeichneSandsackTraeger(u,side,zoneX0,zoneW,laneY[side]); });
    });
  }

