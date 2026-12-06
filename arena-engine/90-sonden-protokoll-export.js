  // =====================================================================================
  // SLOT-BEWUSSTE PFLICHTSONDE FUER DEN QB-SLOT (football-kickoff-slot-plan-14-10.md
  // Schritt 3, "Was Schritt 3 braucht" in football-kicker-slot-14-10.md): einflussVon() oben
  // ruft M.bau() ohne jede Lineup-Platzierung — `place` bleibt leer, jeder Spieler laeuft
  // ueber den Rundlauf-Ruecfall mit `slotGesetzt:false`. bestimmeQB() (s. fkLosPasser-
  // Kommentar) liefert dort fuer JEDEN Spieler null, unabhaengig von QB_SLOT_BONUS — exakt
  // derselbe blinde Befund, den der Kicker/Punter-Slot (Schritt 2) schon hatte UND haben
  // durfte (sein Bonus ist additiv/klein, "kein No-Slot-Fall darf brechen" war die einzige
  // Auflage). Fuer den QB-Slot reicht das nicht: Chris' Auftrag verlangt ausdruecklich eine
  // SPUERBARE Wirkung ("genauso wie die blocker oder runner"), und ein bit-identisches
  // Ergebnis waere hier kein Beweis fuer Sicherheit, sondern ein blinder Fleck, der die
  // Kalibrierung verdeckt. Diese Sonde ist deshalb ein eigener, kleiner Zwilling von
  // einflussVon() (dasselbe Muster wie einflussVonSandsackFinale weiter oben) — JEDER
  // getestete Spieler wird zusaetzlich fuer die Dauer seines eigenen Durchlaufs per
  // `u.slotId/u.slotGesetzt` explizit in den uebergebenen Slot gezwungen (NACH M.bau(), VOR
  // M.lauf() — dasselbe Muster wie `slotErzwingen` in feldspielProbe oben), waehrend der
  // Grundlauf (kein Attribut gehoben) NIEMANDEN slottet. Das misst exakt das realistische
  // Kalibrierungsszenario: "ein Manager hat seinen besten Passer-Kandidaten als QB
  // aufgestellt — wie stark zahlt sich eine bessere Passer-Eignung jetzt aus?"
  //
  // KEIN Ersatz fuer die Blindmessung, eine ZWEITE Linse daneben: die Blindmessung
  // (einflussVon) bleibt die CLAUDE.md-Pflichtzahl fuer "bricht der No-Slot-Fall nicht" (hier
  // weiterhin bit-identisch erwartet, unabhaengig von QB_SLOT_BONUS); diese Sonde hier ist die
  // Pflichtzahl fuer "wirkt der Slot ueberhaupt, wenn er gesetzt ist" — beide zusammen, nicht
  // einzeln, sind die ehrliche Abnahme fuer einen Slot-Bonus, der laut Auftrag eine echte
  // Wirkung haben soll.
  function einflussVonMitSlot(dId,slotId,n,saatVersatz){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",reihen:[]};
    const hoehe=15; const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    const erzwingeSlot=(wer)=>{
      if(!wer)return;
      for(const team of FSTEAM)for(const u of team)
        if(u.n===wer){u.slotId=slotId;u.slotGesetzt=true;}
    };
    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        M.bau(1337+versatz+i*7919);
        erzwingeSlot(wer); // NUR im Hebungslauf (wer!=null) -- Grundlauf bleibt ungeslottet.
        M.lauf();
        const e=M.wert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    const roh=EINFLUSS_ATTR.map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(3)};
    });

    ATTR_HEBUNG=hebungVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);
    // PP_MATRIX_JE_DISC statt BASIS_JE_DISC, s. Kommentar bei einflussVon() oben.
    const W=PP_MATRIX_JE_DISC[dId]||{};
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:dId, slotId, laeufe:n, anhebung:hoehe, saatVersatz:versatz,
      abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // =====================================================================================
  // E9-SONDE: WIRKT SICH DIE FORMKARTE SPUERBAR AUS? (Fable-Feedback 13.10., Abschnitt 9,
  // E9. Chris woertlich: "und funktioniert das mit der form sauber? wirkt es sich
  // spuerbar aus? Konntest du das schon messen?") Reine Messsonde, zero Wirkung auf ein
  // echtes Spiel — sie zieht Formkarten wie gewohnt (zieheFormkarten) und erzwingt danach
  // NUR FUER EINEN NAMENTLICH BENANNTEN SPIELER einen festen Kartenwert, genau wie
  // ATTR_HEBUNG ein Attribut nur fuer einen Spieler erzwingt. Gepaart wie einflussVon():
  // derselbe Lauf i liefert fuer "neutral" (Formkarte 0) und "stark" (Formkarte +hoehe)
  // denselben Mutatoren-/Gegner-Wurf, nur der eine Wert unterscheidet sich — der Unterschied
  // im Ergebnis ist deshalb ausschliesslich der Formkarte zuzuschreiben, nicht Rauschen.
  function formEinflussVon(dId,n,formPlus,saatVersatz){
    const M=MOTOREN[dId];
    if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",spieler:[]};
    const hoehe=formPlus==null?8:formPlus;
    const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const formVorher=FORMKARTE; const mutatorenVorher=MUTATOREN;
    if(M.vorher)M.vorher();

    // EIN LAUF: zieht die Formkarten wie im Spiel, zwingt danach (falls gesetzt) `wer` auf
    // `erzwinge`, zieht die Mutatoren wie im Spiel (gepaart ueber i, s. einflussVon), baut
    // und spielt. Liefert `wert()` (das Mass, an dem auch die Pp-Abnahme haengt) UND den
    // RANG von `wer` im Feld (1 = bester), weil ein kleiner Prozentwert-Unterschied in
    // einer engen Partie trotzdem einen Rangplatz kosten/gewinnen kann.
    const durchlauf=(wer,erzwinge)=>{
      let wertSumme=0, rangSumme=0;
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        if(wer!=null&&erzwinge!=null)FORMKARTE[wer]=erzwinge;
        MUTATOREN=zieheMutatorenWieSpiel(20260823+versatz+i*15485863);
        M.bau(1337+versatz+i*7919);
        M.lauf();
        const e=M.wert();
        wertSumme+=(e[wer]||0);
        if(wer!=null){
          const feld=Object.entries(e).sort((a,b)=>b[1]-a[1]);
          rangSumme+=1+feld.findIndex(([k])=>k===wer);
        }
      }
      return {wert:wertSumme/n, rang:wer!=null?rangSumme/n:null};
    };

    M.bau(1337);
    const namen=M.namen();
    const spieler=namen.map(wer=>{
      const neutral=durchlauf(wer,0);
      const stark=durchlauf(wer,hoehe);
      return {spieler:wer,
        wertNeutral:+neutral.wert.toFixed(3), wertStark:+stark.wert.toFixed(3),
        delta:+(stark.wert-neutral.wert).toFixed(3),
        rangNeutral:+neutral.rang.toFixed(2), rangStark:+stark.rang.toFixed(2),
        rangDelta:+(stark.rang-neutral.rang).toFixed(2)};
    });

    FORMKARTE=formVorher; MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const meanDelta=spieler.reduce((s,r)=>s+r.delta,0)/Math.max(1,spieler.length);
    const meanRangDelta=spieler.reduce((s,r)=>s+r.rangDelta,0)/Math.max(1,spieler.length);
    return {disziplin:dId, laeufe:n, formPlus:hoehe, saatVersatz:versatz,
      meanDelta:+meanDelta.toFixed(3), meanRangDelta:+meanRangDelta.toFixed(3), spieler};
  }

  // =====================================================================================
  // REINE DIAGNOSE-SONDE (CLAUDE.md "Formkarten-Kopplung", Punkt 30 aus chris-feedback-
  // breite-runde-13-10.md, Messrunde 15.10.): bewegt sich die MATRIX-GEWICHTETE Eignung
  // (gewichtet(a,BASIS_JE_DISC[d]) -- dieselbe Formel, mit der p.d.tdm/p.d.spurt ueberhaupt
  // erst entstanden sind, s. Kommentar bei bauSpurt) durch EXAKT den Attribut-Kanal, den die
  // Formkarte in Feldspiel/Buehne/Zeitfahren/Climbing/Spurt nimmt (mitAufschlag ueber
  // betroffeneAttribute(..,false)="breit"), um den erwarteten Kartenwert?
  //
  // Ruft NUR bestehende, reine Helferfunktionen auf (gewichtet, mitAufschlag,
  // betroffeneAttribute, BASIS_JE_DISC, SQUAD/OPP) -- schreibt NICHTS, mutiert KEINEN
  // Spielerzustand, ruft kein M.bau()/M.lauf() auf und hat keinen Bezug zu FORMKARTE/
  // MUTATOREN. Rein lesend, zero Wirkung auf ein echtes Spiel -- dasselbe Versprechen wie
  // jede andere Sonde in dieser Datei (s. z.B. formEinflussVon direkt darueber).
  //
  // Beantwortet NUR die halbe Frage: ob der ROHATTRIBUT-KANAL selbst matrixtreu ist. Die
  // andere Haelfte -- ob die tatsaechliche SPIELWERTUNG (die Sub-Skill-Rezepte R2, die die
  // jetzt veraenderten Attribute ANDERS gewichten koennen als die Matrix) denselben Effekt
  // zeigt -- deckt formEinflussVon() ab. Beide zusammen, nicht einzeln, sind die ehrliche
  // Abnahme fuer Punkt 30.
  function formAttrEigSonde(dId,formPlus){
    const hoehe=formPlus==null?4:formPlus;
    // PP_MATRIX_JE_DISC statt BASIS_JE_DISC: diese Sonde prueft ausdruecklich "ist der
    // Rohattribut-Kanal MATRIXtreu" (s. Kommentar oben), s. Begruendung bei dessen Definition.
    const W=PP_MATRIX_JE_DISC[dId]||{};
    const alle=[...SQUAD,...OPP];
    const reihen=alle.map(p=>{
      const vor=gewichtet(p.a,W);
      const nach=gewichtet(mitAufschlag(p.a,hoehe,betroffeneAttribute(null,dId,false),dId),W);
      return {spieler:p.n, eigVor:+vor.toFixed(3), eigNach:+nach.toFixed(3), delta:+(nach-vor).toFixed(3)};
    });
    const deltas=reihen.map(r=>r.delta);
    const mean=deltas.reduce((s,x)=>s+x,0)/Math.max(1,deltas.length);
    return {disziplin:dId, formPlus:hoehe, meanDelta:+mean.toFixed(3),
      minDelta:Math.min(...deltas), maxDelta:Math.max(...deltas), reihen};
  }

  // =====================================================================================
  // SANDSACK-FINALE-PFLICHTSONDE (Paket 1, Opus-Nebenbefund 1, docs/design/gewichtheben-
  // sandsack-rennen-opus-konzept-03-10.md Abschnitt 7.2/11.1): einflussVon() oben ist fuer
  // einen Teampunkt AUSSERHALB von `wert()` blind — es liest `M.wert()`, und das Finale
  // schreibt dort nie hinein (Bauregel oben bei baueSandsackFinale). Diese Sonde ist die
  // separate Budget-Methode fuer GENAU diesen Teampunkt: dieselbe Logik wie einflussVon
  // (ein Attribut bei einem Spieler um +10 heben, Gewinn messen, ueber alle Attribute
  // normieren, gegen die gesperrte Matrix vergleichen), aber mit einem ANDEREN "wert" —
  // der NEGIERTEN eigenen Rennzeit der Seite, auf der der Spieler steht (niedrigere Zeit
  // ist besser, s. sandsackFinaleWert unten). Absichtlich ein eigener, kleiner Zwilling
  // statt einer Erweiterung von einflussVon(): das haette jede bestehende Pp-Messung einer
  // Nicht-Heben-Disziplin unnoetig riskiert.
  //
  // SHARED-TEAM-ERGEBNIS, WIE BEI DER STAFFEL (vgl. VORGABE.staffel=144 oben): sechs
  // Traeger teilen sich EINE Rennzeit, deshalb gilt dieselbe n>=144-Lehre.
  function sandsackFinaleWert(){
    if(!LASTEN_FINALE)return {};
    const o={};
    for(const u of TEILNEHMER)o[u.n]=-LASTEN_FINALE.zeit[u.side];
    return o;
  }
  function einflussVonSandsackFinale(n,saatVersatz){
    const M=MOTOREN.gewichtheben;
    if(!M)return {disziplin:"gewichtheben-sandsack-finale", fehler:"kein Motor angemeldet", reihen:[]};
    const hoehe=10; // Opus 6.4: "je Spieler und Attribut +10 Punkte"
    const versatz=saatVersatz||0;
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG;
    if(M.vorher)M.vorher();

    const durchlauf=(wer,attribut)=>{
      ATTR_HEBUNG=attribut?{wer,attribut,plus:hoehe}:null;
      const w={};
      for(let i=0;i<n;i++){
        zieheFormkarten(20260823+versatz+i*104729);
        M.bau(1337+versatz+i*7919);
        messLaufStumm(M);
        const e=sandsackFinaleWert();
        for(const k in e)w[k]=(w[k]||0)+e[k]/n;
      }
      return w;
    };

    M.bau(1337);
    const namen=M.namen();
    const grund=durchlauf(null,null);
    const roh=EINFLUSS_ATTR.map(at=>{
      let summe=0;
      for(const wer of namen)summe+=(durchlauf(wer,at)[wer]-grund[wer]);
      return {attribut:at, gewinn:+(summe/namen.length).toFixed(4)};
    });

    ATTR_HEBUNG=hebungVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    const summe=roh.reduce((x,y)=>x+Math.max(0,y.gewinn),0)||1;
    const reihen=roh.map(x=>({...x, anteil:Math.round(Math.max(0,x.gewinn)/summe*1000)/10}))
                    .sort((a,b)=>b.gewinn-a.gewinn);
    const W=BASIS_JE_DISC.gewichtheben||{};
    const abweichung=EINFLUSS_ATTR.reduce((s,k)=>
      s+Math.abs((reihen.find(r=>r.attribut===k)||{anteil:0}).anteil-(W[k]||0)),0);
    return {disziplin:"gewichtheben-sandsack-finale", laeufe:n, anhebung:hoehe, saatVersatz:versatz,
      abweichungPp:Math.round(abweichung*10)/10, reihen};
  }

  // BOXSCORE-SERIE: dasselbe Bau/Lauf-Muster wie einflussVon, aber statt eines
  // Einflussvektors ueber alle Attribute liefert sie Siegquote (favoritenlastig oder
  // ausgeglichen?) und, falls `heben` gesetzt ist, die Punkte EINES benannten Spielers je
  // Lauf — die direkte Antwort auf "gewinnt der Favorit oefter, und sieht man einen Star
  // im Boxscore". `heben` hat dieselbe Form wie ATTR_HEBUNG ({wer,attribut,plus}).
  function boxscoreSerie(dId,n,heben){
    const M=MOTOREN[dId];
    if(!M)return {fehler:"kein Motor angemeldet"};
    const gesichert=M.sichern(); const hebungVorher=ATTR_HEBUNG;
    if(M.vorher)M.vorher();
    ATTR_HEBUNG=heben||null;
    let siegeL=0,siegeR=0,unentschieden=0; const punkteHeben=[], punkteTeamL=[], punkteTeamR=[];
    // AUFGABE-1-ABNAHME (Wurf-Distanz-Aufspaltung): zaehlt Feldwurf-VERSUCHE/TREFFER nach
    // Punktwert (2P="nah": dunk/nah/mit-Tier, 3P="fern": fern-Tier, s. `fern=tier==="fern"`
    // in wirf()) aus fsZuege (liegt in M.sichern() schon vor, s. MOTOREN[fd].sichern oben)
    // — insgesamt und, falls `heben` gesetzt ist, nur fuer den gehobenen Spieler. Nur
    // "treffer"/"fehlwurf" tragen `tier` im Log (block-Ereignisse nicht, s. loeseFlugAuf) —
    // bewusst nicht erweitert, um bei einer reinen Abnahme-Hilfsfunktion keine neue
    // Logging-Flaeche aufzumachen; die paar geblockten Versuche fehlen der Distanz-Zaehlung
    // dadurch, zaehlen aber weiterhin regulaer in feldwuerfe/feldwuerfeTreffer je Spieler.
    // Rein additiv, nur bei Feldspiel-Motoren gefuellt (sonst leer), aendert nichts an den
    // bisherigen Rueckgabefeldern.
    const fg={nah:{v:0,t:0},fern:{v:0,t:0}}, fgHeben={nah:{v:0,t:0},fern:{v:0,t:0}};
    for(let i=0;i<n;i++){
      zieheFormkarten(20260823+i*104729);
      M.bau(1337+i*7919);
      M.lauf();
      const s=M.sichern();
      punkteTeamL.push(s.fsPunkte[0]); punkteTeamR.push(s.fsPunkte[1]);
      if(s.fsPunkte[0]>s.fsPunkte[1])siegeL++; else if(s.fsPunkte[1]>s.fsPunkte[0])siegeR++; else unentschieden++;
      if(heben){
        const u=[...s.FSTEAM[0],...s.FSTEAM[1]].find(x=>x.n===heben.wer);
        if(u)punkteHeben.push(u.punkte);
      }
      if(s.fsZuege)for(const e of s.fsZuege){
        if(e.freiwurf||!(e.art==="treffer"||e.art==="fehlwurf")||e.tier==null)continue;
        const gruppe=e.tier==="fern"?"fern":"nah";
        fg[gruppe].v++; if(e.art==="treffer")fg[gruppe].t++;
        if(heben&&e.spieler&&e.spieler.n===heben.wer){
          fgHeben[gruppe].v++; if(e.art==="treffer")fgHeben[gruppe].t++;
        }
      }
    }
    ATTR_HEBUNG=hebungVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
    return {n,siegeL,siegeR,unentschieden,punkteTeamL,punkteTeamR,punkteHeben,fg,fgHeben};
  }

  function bahnSerie(d,n){
    // WER SICH NICHT ANMELDET, WIRD NICHT STILL DURCH SPURT ERSETZT. BA() faellt ohne
    // Eintrag in BAHN_ART auf BAHN_ART.spurt zurueck — praktisch fuer den Normalfall,
    // gefaehrlich hier: ein Aufruf mit einer Buehnen- oder Arena-Disziplin wuerde sonst
    // lautlos Spurt-Zahlen unter falschem Namen ausliefern. Genau dieses Muster (eine
    // Konstruktion faellt still auf etwas Falsches zurueck) hat in dieser Sitzung schon
    // mehrfach Messungen verfaelscht.
    if(!BAHN_ART[d])throw new Error("bahnSerie: \""+d+"\" ist keine Bahn-Disziplin");
    const alt={disc, bahnDisc, LAEUFER, rennFertig, rennT, done};
    disc=d; bahnDisc=d;
    const summe={}; let leerGesamt=0, schattenGesamt=0, laeufe=0;
    // FALLEN-TYP-DIAGNOSE (Bahn Paket 2, 02.10., Isolationspruefung fuer die rezept.WUCHT-
    // Kalibrierung, docs/design/bahn-takeshi-wucht-kalibrierung-02-10.md): sauber/durchbruch/
    // sturz je Fallen-TYP (TECHNIK/WENDIGKEIT/WUCHT/STEHEN/ROBUST), aus `u.fallen` gelesen
    // (B.5/B.6 des Takeshi-Plans, s. Schreibstelle in stepSpurt). Reiner Zaehler -- liest nur,
    // schreibt nichts zurueck, kein rr()-Aufruf, kein Einfluss auf eine laufende Simulation.
    // Ausserhalb von Takeshi/Spurt fuehrt kein Laeufer `u.fallen`, bleibt also leer.
    const fallenTyp={};
    for(let i=0;i<n;i++){
      zieheFormkarten(20260823+i*104729);
      bauSpurt(1337+i*7919);
      let g=0; while(!done&&g<bahnMaxT()){ stepSpurt(1/60); g+=1/60; }
      laeufe++;
      // EIGENE LAUFZEIT (bahnZeit), nicht die Zieluhrzeit — dieselbe Korrektur wie in
      // bahnRangliste/MOTOREN[bd].wert() (s. dort); fuer jede Bahn ausser Zeitfahren
      // bit-identisch.
      const sortiert=[...LAEUFER].sort((a,b)=>(bahnZeit(a)??99)-(bahnZeit(b)??99));
      sortiert.forEach((u,platz)=>{
        const e=summe[u.n]||(summe[u.n]={n:u.n,seite:u.seite,plan:u.plan,eig:u.eig,
          platz:0,zeit:0,schatten:0,leer:0,stolper:0,tackles:0,getackelt:0,wechsel:0,
          // CHAOS-DIAGNOSE (Takeshi's Castle): ausgewichene Rempler und Gedraenge-Stopps
          // je Laeufer. Ausserhalb von Takeshi fuehrt keine Bahn die Felder, dort bleiben
          // beide Spalten 0 — die Serie zaehlt nur mit, sie rechnet nichts.
          ausgewichen:0,gedraengt:0,gedraengeZeit:0});
        e.platz+=platz+1; e.zeit+=bahnZeit(u)??90;
        e.schatten+=u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS);
        e.leer+=u.leer?1:0; e.stolper+=u.gestolpert; e.tackles+=u.tackles; e.getackelt+=u.getackelt;
        e.ausgewichen+=u.ausgewichen||0; e.gedraengt+=u.gedraengt||0; e.gedraengeZeit+=u.gedraengeZeit||0;
        leerGesamt+=u.leer?1:0; schattenGesamt+=u.schattenS/Math.max(0.1,u.schattenS+u.spitzeS);
        for(const f of (u.fallen||[])){
          const t=fallenTyp[f.typ]||(fallenTyp[f.typ]={sauber:0,durchbruch:0,sturz:0,n:0});
          t.n++;
          if(f.aus==="durchbruch")t.durchbruch++; else if(f.aus==="sturz")t.sturz++; else t.sauber++;
        }
      });
    }
    disc=alt.disc; bahnDisc=alt.bahnDisc; LAEUFER=alt.LAEUFER; rennFertig=alt.rennFertig;
    rennT=alt.rennT; done=alt.done;
    zieheFormkarten(20260823);
    const reihen=Object.values(summe).map(e=>({n:e.n,seite:e.seite,plan:e.plan,
      eig:Math.round(e.eig*10)/10,
      platz:+(e.platz/laeufe).toFixed(2), zeit:+(e.zeit/laeufe).toFixed(2),
      schatten:Math.round(e.schatten/laeufe*100), leerQuote:Math.round(e.leer/laeufe*100),
      stolper:+(e.stolper/laeufe).toFixed(2), tackles:+(e.tackles/laeufe).toFixed(2),
      getackelt:+(e.getackelt/laeufe).toFixed(2),
      ausgewichen:+(e.ausgewichen/laeufe).toFixed(2), gedraengt:+(e.gedraengt/laeufe).toFixed(2),
      gedraengeZeit:+(e.gedraengeZeit/laeufe).toFixed(2)})).sort((a,b)=>a.platz-b.platz);
    const koepfe=Math.max(1,reihen.length);
    const fallenNachTyp=Object.fromEntries(Object.entries(fallenTyp).map(([t,c])=>[t,
      {n:c.n, sauberPct:Math.round(c.sauber/c.n*1000)/10, durchbruchPct:Math.round(c.durchbruch/c.n*1000)/10,
       sturzPct:Math.round(c.sturz/c.n*1000)/10}]));
    return {disziplin:d, laeufe, reihen,
      leerQuote:Math.round(leerGesamt/(laeufe*koepfe)*100),
      schattenAnteil:Math.round(schattenGesamt/(laeufe*koepfe)*100),
      fallenNachTyp};
  }
  const spurtSerie=(n)=>bahnSerie("spurt",n);

  // ===================================================================================
  // EIN SPIEL, EIN PROTOKOLL — FUER JEDE DISZIPLIN.
  // (Plan: docs/design/battle-arena-multi-disziplin-plan.md, Abschnitt 1.2 Punkt 2.)
  //
  // spieleBasketball(saat) gab es schon: einmal aufbauen, still zu Ende rechnen, das
  // Ereignisprotokoll zurueckgeben. Gebraucht wird dasselbe fuer die anderen 19 — und
  // zwar OHNE je Disziplin eine eigene Kopie dieser Schleife. Der gemeinsame Vertrag
  // dafuer existiert seit Langem: MOTOREN[dId] mit sichern/zurueck/vorher/bau/lauf/
  // namen/wert. Diese Funktion ist nichts weiter als dieser Vertrag, einmal abgespielt —
  // exakt das Sichern/Zurueck-Muster von namenVon()/spieleFeldspiel() daneben.
  //
  // WAS "PROTOKOLL" JE CHASSIS HEISST — und wo ehrlicherweise keins existiert:
  //   Feldspiel  fsZuege        — die Ereignisliste (Wurf, Rebound, Steal, ...).
  //   Bahn       rennFertig     — der Zieleinlauf in der Reihenfolge des Einlaufens.
  //   Buehne     je Teilnehmer seine Durchgaenge (`runden`) und die Summe.
  //   Kampf      null           — das Kampf-Chassis fuehrt keine Ereignisliste (stepSim
  //                              rechnet den Zustand fort, MESS ist reine Diagnose).
  //                              Hier wird KEINE erfunden; wer den Ausgang braucht,
  //                              liest wert().
  //
  // PUNKTE JE SEITE gibt es nur, wo das Chassis wirklich mitzaehlt: fsPunkte im
  // Feldspiel. Fuer die anderen bleibt das Feld null — eine Team-Zahl aus wert() zu
  // aggregieren waere eine erfundene Wertung, und erfundene Werte gibt es hier nicht
  // (docs/BATTLE_ARENA_UEBERGABE.md).
  //
  // `opt.fokusName` und `opt.zustandBehalten` existieren nur, damit spieleBasketball()
  // ein echter Alias auf diese eine Funktion sein kann statt eine zweite Kopie des
  // Ablaufs: `fokusName` setzt das Doppel-Ziel wie bisher, `zustandBehalten` laesst den
  // Zustand nach dem Lauf stehen (genau das hat spieleBasketball immer getan). Neue
  // Aufrufer brauchen keine davon. (Ein drittes `opt.lauf` gab es bis zum 01.09. — es
  // ersetzte M.lauf() durch die historische Schleife von spieleBasketball mit ihrem
  // veralteten 20000-Tick-Deckel und ist mit diesem weggefallen, s. dort.)
  function spieleDisziplin(dId,saat,opt){
    const M=MOTOREN[dId];
    if(!M)throw new Error("spiele: \""+dId+"\" hat keinen angemeldeten Motor (bekannt: "
      +Object.keys(MOTOREN).join(", ")+")");
    const o=opt||{};
    const gesichert=M.sichern();
    if(M.vorher)M.vorher();
    M.bau(saat||1337);
    // Fokus-Doppeln, nur im Basketball-Live-Chassis vorhanden (fsLive), s. der Kommentar
    // bei spieleBasketball unten. Seit dem 06.09.-Anschluss (berechneFokusAuto,
    // effektiverFokus) steht `fsLive.fokusZielAuto` schon nach `M.bau()` — ein Spiel ohne
    // `opt.fokusName`/`opt.fokusAus` laeuft deshalb NICHT mehr garantiert ohne Doppel:
    // die automatische Vorgabe (staerkster Feldspieler des Gegners, Mindestabstand 15
    // Eignungspunkte) greift wie in jedem echten Ligaspiel. `fokusName` erzwingt wie
    // bisher ein manuelles Ziel (setzt zugleich fokusManuell, sonst wuerde die naechste
    // Viertelpause die Vorgabe zurueckholen); `fokusAus` erzwingt das Gegenteil — ein
    // garantiertes Nie-Doppeln fuer Vorher/Nachher-Vergleiche, die genau diesen Kontrast
    // brauchen (s. window.__arena.spieleBasketballOhneFokus unten).
    if(o.fokusName&&fsLive){
      const z=FSTEAM[1].find(u=>u.n===o.fokusName);
      if(z){ fsLive.fokusZiel=z.id; fsLive.fokusManuell=true; }
    } else if(o.fokusAus&&fsLive){
      fsLive.fokusZiel=null; fsLive.fokusManuell=true;
    }
    M.lauf();
    const wert=M.wert(), namen=M.namen();
    const protokoll=istFeldspiel(dId)?fsZuege
      :istBahn(dId)?rennFertig
      :istBuehne(dId)?TEILNEHMER.map(u=>BUEHNE_ART[dId]&&BUEHNE_ART[dId].heben
        // Gewichtheben braucht mehr im Protokoll, weil die Abnahme mehr fragt: die
        // Eignung (fuer die Rangtreue), die Rolle (fuer die Archetypen), den Zweikampf
        // und die Nullwertung (fuer den Korridor). Die anderen sechs Buehnen behalten
        // ihre vier Felder unveraendert — nachgeprueft, das Protokoll ist bei den Saaten
        // 1337, 4242 und 99991 zeichengleich.
        ?({n:u.n,seite:u.side,summe:u.summe,runden:u.runden,eig:u.eig,rolle:u.rolle,
           zweikampf:u.zweikampf,nullwertung:u.nullwertung,duellGewonnen:u.duellGewonnen,
           anzeigeKg:u.anzeigeKg,groesse:u.groesse,duellNr:u.duellNr,
           LAST:u.LAST,TECHNIK:u.TECHNIK,NERVEN:u.NERVEN,ANSAGE:u.ANSAGE,ERHOLUNG:u.ERHOLUNG,
           // Rohattribute fuer die Archetypen-Probe (S4): Kraftpaket/Techniker/
           // Nervenbuendel/Zocker sind ueber ROHE Attribute definiert (power/health,
           // dexterity/speed, will/charisma, charisma/speed), nicht ueber die Subskills
           // oben — die Probe braucht deshalb beide Ebenen.
           power:u.attr?.power??null,health:u.attr?.health??null,
           dexterity:u.attr?.dexterity??null,speed:u.attr?.speed??null,
           will:u.attr?.will??null,charisma:u.attr?.charisma??null})
        :({n:u.n,seite:u.side,summe:u.summe,runden:u.runden}))
      :null;
    const punkte=istFeldspiel(dId)?[fsPunkte[0],fsPunkte[1]]:null;
    if(!o.zustandBehalten)M.zurueck(gesichert);
    return {disziplin:dId, protokoll, wert, punkte, namen};
  }

  // ABNAHME-SONDE FUER ALLE FELDSPIEL-DISZIPLINEN (Hockey-Plan PR 0, s.
  // docs/design/hockey-rollout-plan.md Teil H.8). Bis hierher hiess sie basketballProbe
  // und war auf Basketball verdrahtet — mit der Folge, dass sich fuer Hockey die halbe
  // Abnahme (Rangtreue, Rollenproben) gar nicht fahren liess. Sie bleibt als Alias
  // erhalten; die alten Aufrufer merken nichts.
  //
  // WAS EINE VORAB-DISZIPLIN NICHT LIEFERN KANN. Nur Basketball faehrt heute den
  // Live-Motor (`feldspielDisc==="basketball"` in bauFeldspiel). Alle anderen Feldspiele
  // rechnen ihr Ergebnis in bauFeldspiel vorab durch; dort gibt es kein fsLive, keine
  // Manndeckung, kein `e.tier` und kein `e.deckerAbstandBeiWurf`. Die Sonde gibt fuer
  // solche Disziplinen deshalb `live:false` und `fehlend:[...]` zurueck und laesst die
  // betroffenen Felder auf null — sie darf NICHT still Nullen ausgeben, sonst liest eine
  // Rangtreue-Auswertung "Deckerabstand 0" statt "gibt es hier nicht" (ausdrueckliche
  // Auflage aus dem Plan, PR 0).
  function feldspielProbe(dId,opt){
      const id=dId||"basketball";
      const art=FELDSPIEL_ART[id];
      if(!art)throw new Error("feldspielProbe: \""+id+"\" ist keine Feldspiel-Disziplin. "
        +"Vorhanden: "+Object.keys(FELDSPIEL_ART).join(", "));
      const o=opt||{};
      // MUTATOR ORGANISCH, NACHGEZOGEN FUER feldspielProbe() (Task #47, Messsonden-Fix,
      // 02.10.): disziplinProbe() bekam diesen Umbau am 29.09. (s. dort), feldspielProbe()
      // nie -- jede ueber diese Sonde gefahrene Messserie vererbte seitdem denselben, beim
      // letzten Seitenladen zufaellig geladenen Mutator-Zweier an ALLE n Spiele, statt ihn
      // wie im echten Spiel je Spiel neu zu ziehen (`zieheMutatoren(` kam im gesamten Motor
      // nur in serieVon() und disziplinProbe() vor). Reiner Sondenfehler, kein Rezeptfehler
      // -- dieselbe, bereits etablierte Zieh-Logik, nur additiv uebertragen: `o.mutatoren` =
      // "je-spiel" (Standard, spielnah), "aus" (Referenz V0) oder "fest" (der beim Aufruf
      // geladene Wurf gilt fuer alle Spiele, das bisherige, fehlerhafte Verhalten dieser
      // Sonde). `o.mutatorSaat` trennt wie bei disziplinProbe() einen unabhaengigen
      // Mutator-Saatstrom vom Rest.
      const mutatorModus=o.mutatoren||"je-spiel";
      const mutatorSaat=o.mutatorSaat||0;
      const mutatorenVorher=MUTATOREN;
      // SLOT-ERZWINGEN (QB-Slot-Sonde, football-kickoff-slot-plan-14-10.md Schritt 3):
      // additiver, optionaler Haken — ohne `o.slotErzwingen` unveraendertes Verhalten, s.
      // football-kicker-slot-14-10.md "Was Schritt 3 braucht": die bestehende, kaderfeste
      // Rangtreue-Sonde (miss-alle-disziplinen.mjs/feldspielProbe) setzt NIE eine Aufstellung
      // (`place` bleibt leer, jeder Spieler laeuft ueber den Rundlauf-Ruecfall mit
      // slotGesetzt:false) und ist deshalb fuer JEDEN Slot-Bonus blind, der an
      // u.slotGesetzt haengt (Kicker/Punter genauso wie jetzt der QB-Slot). `slotErzwingen:
      // {wer,slot}` zwingt NACH bauFeldspiel() (das FSTEAM frisch baut) und VOR dem
      // Simulationslauf genau EINEM benannten Spieler `u.slotId=slot,u.slotGesetzt=true` auf
      // — ohne `place[]` anzufassen (das wuerde ueber `inDisc`/`gesetzt.length` die ganze
      // Aufstellung auf nur die explizit platzierten Spieler zusammenziehen, s.
      // docs/design/football-qb-slot-14-10.md). Jeder andere Spieler bleibt exakt im
      // Rundlauf-Ruecfall, wie im unveraenderten Aufruf — die einzige Abweichung von der
      // Blindmessung ist der eine erzwungene Slot.
      const slotErzwingen=o.slotErzwingen||null;
      // SPIELDAUER JE DISZIPLIN. Basketball hat als einzige eine eigene Konstante (vier
      // Viertel a 1:30); die Vorab-Disziplinen brauchen nur so viel Zeit, wie ihre
      // vorberechneten Zuege zum Abspielen kosten — art.zuegeJeSeite*2 Zuege a
      // art.zugDauer. +5 s Zugabe wie bisher, damit der Schlusspfiff sicher faellt.
      const grunddauer=art.live?spieldauerVon(id)
        :Math.ceil(art.zuegeJeSeite*2*art.zugDauer);
      const n=o.n||10, dauer=o.dauer||(grunddauer+5), saat0=o.saat0!=null?o.saat0:1337;
      const schritt=o.schritt||7919;
      // TICK-DECKEL DER SONDE (01.09. geraeumt, zweite Fundstelle derselben Runde wie in
      // spieleBasketball unten): hier stand fest `guard<20000` — 20000 Ticks a 1/60 s,
      // also 333 s Simulationszeit, waehrend `dauer` per Vorgabe SPIELDAUER_BASKETBALL+5
      // = 365 s ist. Der Deckel griff damit VOR der Schranke, die er absichern sollte:
      // nachgemessen (12 Spiele, jeSeite 6, guard/fsT/done instrumentiert) lief JEDES
      // Spiel in den Deckel, `done` war 12 von 12 Mal false, und die Uhr stand bei 306,9
      // bis 330,3 s von 360 s — 30 bis 53 s je Spiel fehlten, mitten im vierten Viertel
      // abgeschnitten. Die Streuung kommt daher, dass angehaltene Uhr (Freiwurf-Stand-
      // phasen, Viertelpausen) Ticks verbraucht, ohne `fsT` zu bewegen. Genau dafuer
      // rechnet der Deckel jetzt eine Reserve ein — dieselbe Groesse und dieselbe
      // Begruendung wie in MOTOREN[fd].lauf() (s. der Opus-Review-Fund dort): aus `dauer`
      // abgeleitet statt als zweite Zahl gepflegt, damit beide nicht auseinanderlaufen,
      // plus 60 s fuer die Standphasen. Er bleibt eine echte Notbremse gegen eine
      // Endlosschleife, liegt aber jetzt OBERHALB der Spieldauer statt darunter.
      const tickDeckel=Math.ceil((dauer+60)*60);
      const altJeSeite=art.jeSeite;
      // Die Sub-Skills kommen aus dem REZEPT der Disziplin, nicht aus einer festen Liste.
      // Vorher standen Basketballs zehn hier ausgeschrieben; Hockey hat sieben, und der
      // Plan schlaegt zwoelf vor. Dieselbe Quelle, aus der auch feldspielSubskills() liest.
      const subskills=Object.keys(art.rezept||{});
      // Nur Basketball faehrt den Live-Motor (bauFeldspiel, die eine Weiche dort).
      const live=!!art.live;
      const M=MOTOREN[id], gesichert=M.sichern();
      if(o.jeSeite)art.jeSeite=o.jeSeite;
      M.vorher();
      const spiele=[];
      try{
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          if(mutatorModus==="je-spiel")MUTATOREN=zieheMutatorenWieSpiel(20260823+mutatorSaat+i*15485863);
          else if(mutatorModus==="aus")MUTATOREN=[];
          feldspielDisc=id; bauFeldspiel(saat0+i*schritt);
          // s. Kommentar bei `slotErzwingen` oben: NACH dem frischen Bau, VOR dem
          // Simulationslauf, nur fuer den einen benannten Spieler, nur wenn gesetzt.
          if(slotErzwingen&&slotErzwingen.wer){
            for(const team of FSTEAM)for(const u of team)
              if(u.n===slotErzwingen.wer){u.slotId=slotErzwingen.slot;u.slotGesetzt=true;}
          }
          const deckTicks=new Map(); // "angreiferId|verteidigerId" -> Ticks
          let ballwechsel=0, letzteSeite=fsLive?fsLive.amBall:null, guard=0;
          while(!done&&fsT<dauer&&guard<tickDeckel){
            stepFeldspiel(1/60); guard++;
            if(!fsLive)continue;
            if(fsLive.amBall!==letzteSeite){ ballwechsel++; letzteSeite=fsLive.amBall; }
            for(const team of FSTEAM)for(const u of team){
              if(!u.deckt||u.side===fsLive.amBall)continue;
              const k=u.deckt.id+"|"+u.id;
              deckTicks.set(k,(deckTicks.get(k)||0)+1);
            }
          }
          // Wurfprotokoll auswerten: offen vs. bedraengt im Abwurfmoment.
          //
          // NACH DISTANZSTUFE GETRENNT, nicht nur offen/eng: ein offener Wurf ist
          // ueberwiegend ein Distanzwurf (GEO_BONUS.fern 0,075), ein bedraengter
          // ueberwiegend einer am Ring (GEO_BONUS.dunk 0,70). Ohne die Trennung misst
          // "offen minus bedraengt" die Wurfdistanz und nicht die Deckung — und liest
          // dann sogar das falsche Vorzeichen (nachgemessen, s. Bericht). Dieselbe
          // Vorsicht, die der bestehende Bedraengnis-Kommentar in entscheideBallaktion
          // als "tier-isoliert" beschreibt.
          //
          // ABSTANDSBAENDER STATT EINER SCHWELLE (Hockey-Plan H.9, Auflage fuer diesen PR).
          // Die binaere Einteilung oben misst die Deckungswirkung systematisch ZU KLEIN,
          // und der Grund steht in der Wurfformel selbst: `bedraengnisGate` staffelt den
          // Malus STUFENLOS ueber
          //     max(0,(BEDRAENGT_RADIUS-deckerAbstand)/BEDRAENGT_RADIUS)*0.46
          // — ein Verteidiger auf 29 px kostet also fast nichts, einer auf Tuchfuehlung
          // fast den vollen Malus. Die Sonde warf beide in denselben Topf "bedraengt".
          // Nachgemessen (miss-basketball-rangtreue.mjs gegen origin/main, n=60, jeSeite 6):
          // binaer las der Vorteil eines offenen Wurfs +2,2 Pp, waehrend der
          // Kalibrier-Kommentar der Wurfformel eine gemessene Spanne von -12,5 Pp ausweist
          // (71,4 % offen gegen 58,9 % stark bedraengt). Kein Mechanikfehler — ein zu
          // grobes Messinstrument.
          // Die binaeren Felder (offenV/offenT/engV/engT) BLEIBEN unveraendert daneben
          // stehen, damit alle bisher erhobenen Zahlen vergleichbar bleiben.
          const BAENDER=[[0,10],[10,20],[20,30],[30,Infinity]];
          const bandVon=(d)=>{ if(d==null)return null;
            for(let b=0;b<BAENDER.length;b++)if(d>=BAENDER[b][0]&&d<BAENDER[b][1])return b;
            return BAENDER.length-1; };
          const fg=new Map();
          const leer=()=>({offenV:0,offenT:0,engV:0,engT:0,
            bandV:[0,0,0,0], bandT:[0,0,0,0]});
          const holeFg=(id)=>{ if(!fg.has(id))fg.set(id,{gesamt:leer(),
            tier:{dunk:leer(),nah:leer(),mit:leer(),fern:leer()}});
            return fg.get(id); };
          // REBOUND-GRUNDVERTEILUNG (Chris, 01.09.): Defensiv- gegen Offensiv-Rebound.
          // Zweite, voellig eigene Achse neben "wer holt ihn" — s. Plan §2.
          // Je SEITE getrennt, plus die Fehlwuerfe je Seite als Nenner: nur so laesst sich
          // die Rebound-QUOTE (OREB%/DREB%) bilden. Die rohe Rebound-ZAHL taugt als
          // Staerkemass nicht — ein starkes Angriffsteam wirft oefter, produziert also
          // mehr gegnerische Defensiv-Rebounds und sieht in der Rohzahl schwaecher aus,
          // als es ist (nachgemessen: Team-Korrelation auf der Rohzahl liest -0,48,
          // obwohl die Spielerebene gleichzeitig +0,79 liest — ein reines Nenner-Artefakt).
          let rebOff=0, rebDef=0;
          const rebOffSeite=[0,0], rebDefSeite=[0,0], fehlSeite=[0,0];
          for(const e of fsZuege){
            if(e.art==="rebound"){
              if(e.offensiv){ rebOff++; rebOffSeite[e.seite]++; }
              else { rebDef++; rebDefSeite[e.seite]++; }
            }
            if((e.art==="fehlwurf"||e.art==="block")&&!e.freiwurf)fehlSeite[e.spieler.side]++;
            // `e.wurf` holt die gehaltenen/geblockten Hockey-Schuesse mit herein (s.
            // loeseHockeySchuss); ohne sie zaehlt die Sonde nur ein Viertel der Schuesse.
            if(e.art!=="treffer"&&e.art!=="fehlwurf"&&!e.wurf)continue;
            if(e.freiwurf)continue;
            const z=holeFg(e.spieler.id);
            const d=e.deckerAbstandBeiWurf;
            const offen=(d==null||d>=BEDRAENGT_RADIUS);
            const band=bandVon(d);
            const ziele=[z.gesamt]; if(e.tier&&z.tier[e.tier])ziele.push(z.tier[e.tier]);
            for(const t of ziele){
              if(offen){ t.offenV++; if(e.art==="treffer")t.offenT++; }
              else { t.engV++; if(e.art==="treffer")t.engT++; }
              // Nur zaehlen, wenn ein Abstand UEBERHAUPT vorlag. Bei einer Vorab-
              // Disziplin ist deckerAbstandBeiWurf nicht gesetzt — dann bleiben die
              // Baender leer statt bei 0 zu stehen (s. Kopfkommentar der Funktion).
              if(band!=null){ t.bandV[band]++; if(e.art==="treffer")t.bandT[band]++; }
            }
          }
          const alle=[...FSTEAM[0],...FSTEAM[1]];
          const spieler=alle.map(u=>{
            let bester=null,bestN=0,summe=0;
            for(const v of FSTEAM[1-u.side]){
              const c=deckTicks.get(u.id+"|"+v.id)||0;
              summe+=c; if(c>bestN){ bestN=c; bester=v; }
            }
            const z=fg.get(u.id)||{gesamt:leer(),
              tier:{dunk:leer(),nah:leer(),mit:leer(),fern:leer()}};
            const zeile={n:u.n, side:u.side, eig:+u.eig.toFixed(2),
              wert:+feldspielWert(u,id).toFixed(2),
              punkte:u.punkte, rebounds:u.rebounds, assists:u.assists, steals:u.steals,
              bloecke:u.bloecke, verluste:u.verluste, fouls:u.fouls,
              // Eishockey-eigene Spalten. Ausserhalb von Hockey bleiben sie 0 — der
              // Torwart-Zaehler existiert an jeder Einheit, wird aber nur dort gefuellt.
              torwart:!!u.torwart, saves:u.saves, gegentore:u.gegentore, checks:u.checks,
              strafminuten:u.strafminuten, xg:+((u.xg||0).toFixed(3)),
              // `xgGegen` (H2, 02.10.): nur am Torwart gefuellt — Summe der
              // torwartunabhaengigen Torwahrscheinlichkeit jedes Schusses, der ihn
              // erreicht hat (s. HK_TORWART_FORMEL-Kommentar an feldspielWert).
              xgGegen:+((u.xgGegen||0).toFixed(3)),
              // PUSTE (s. FELDSPIEL_ART.hockey.puste): Endstand, tiefster Stand und die
              // tatsaechlich gelaufene Strecke in Pixeln — die drei Zahlen, aus denen die
              // Kalibrierung besteht (scripts/miss-hockey-puste.mjs). Ausserhalb einer
              // Disziplin mit Puste-Rezept alle drei 0.
              puste:+((u.puste||0).toFixed(1)), pusteMax:u.pusteMax||0,
              pusteMin:+((u.pusteMin||0).toFixed(1)), weg:Math.round(u.weg||0),
              // NUR BASKETBALL (K3-Analog zu xg oben): aufsummierte Feldkorb-Trefferwahr-
              // scheinlichkeit, s. wirf()/feldspielWert. Ausserhalb von Basketball immer 0.
              xp:+((u.xp||0).toFixed(3)),
              // NUR BASKETBALL (B1 -- Gravity-Assist Stufe 1), s. wirf()/loeseFlugAuf.
              gravityAssist:u.gravityAssist||0,
              // Football-eigene Spalten (Rezept-Feinkalibrierung), dasselbe Muster: an
              // jeder Einheit vorhanden, ausserhalb von Football immer 0.
              passYards:u.passYards, laufYards:u.laufYards, fangYards:u.fangYards,
              // F1: nur Football gefuellt, s. footballDownWeiter/vollziehFootballErgebnis.
              epa:+((u.epa||0).toFixed(3)),
              fga:u.feldwuerfe, fgm:u.feldwuerfeTreffer,
              fgOffenV:z.gesamt.offenV, fgOffenT:z.gesamt.offenT,
              fgEngV:z.gesamt.engV, fgEngT:z.gesamt.engT, fgTier:z.tier,
              // Neu (H.9): dieselben Wuerfe nach TATSAECHLICHEM Deckerabstand gebuendelt.
              fgBandV:z.gesamt.bandV, fgBandT:z.gesamt.bandT,
              // Manndeckung gibt es nur im Live-Motor. Bei einer Vorab-Disziplin bleiben
              // diese drei ausdruecklich null — nicht 0, s. Kopfkommentar.
              decker:bester?bester.n:null, deckerAbwehr:bester?(bester.ABWEHR!=null?bester.ABWEHR:null):null,
              deckerAnteil:summe?+(bestN/summe).toFixed(2):null};
            // Sub-Skills aus dem Rezept der Disziplin statt aus einer festen Liste
            // (Basketball zehn, Hockey heute sieben, nach dem Plan zwoelf).
            for(const k of subskills)zeile[k]=u[k];
            return zeile;
          });
          spiele.push({saat:saat0+i*schritt, seiten:[fsPunkte[0],fsPunkte[1]], ballwechsel,
            rebOff, rebDef, rebOffSeite, rebDefSeite, fehlSeite, spieler,
            // NUR FOOTBALL, s. fsFbLog-Kopfkommentar — ausserhalb von Football null, nicht
            // mit Nullen aufgefuellt (dieselbe Ehrlichkeitsregel wie `fehlend` oben).
            football:fsFbLog?{...fsFbLog}:null});
        }
      } finally {
        MUTATOREN=mutatorenVorher;
        art.jeSeite=altJeSeite; M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      // WAS DIESER LAUF NICHT LIEFERN KONNTE — ausdruecklich benannt statt still mit
      // Nullen aufgefuellt (Plan-Auflage fuer PR 0). Wer die Sonde fuer eine Vorab-
      // Disziplin faehrt, muss am Ergebnis SEHEN, dass die halbe Abnahme dort gar nicht
      // laeuft, statt eine Rangtreue auf Nullspalten zu rechnen.
      const fehlend=live?[]:[
        "deckerAbstandBeiWurf (keine Manndeckung im Vorab-Pfad) -> fgOffen*/fgEng*/fgBand* bleiben leer",
        "tier (keine Wurfdistanzstufen im Vorab-Pfad) -> fgTier bleibt leer",
        "decker/deckerAbwehr/deckerAnteil (kein fsLive) -> null",
        "ballwechsel (kein fsLive.amBall) -> 0"];
      return {disziplin:id, live, fehlend, subskills,
        jeSeite:o.jeSeite||altJeSeite, spiele};
  }

  // ARENA-FORMATIONSSONDE — rein diagnostisch, im selben sichern/bau/zurueck-Rahmen wie
  // namenVon und feldspielSubskills weiter unten. Sie greift NICHT in die Simulation ein:
  // sie faehrt einen echten Kampf im stepSimStumm-Takt und liest zwischendurch Positionen.
  //
  // WARUM SIE GEBRAUCHT WIRD: Chris' Meldung vom 13.09. („so richtig ne formation front und
  // backrow gibt es nciht") ist eine Aussage ueber GEOMETRIE. rho kann sie prinzipiell nicht
  // beantworten — Rangtreue sagt, ob die Mechanik das Richtige belohnt, und nichts darueber,
  // wo jemand steht. Eine Aenderung an der Formation, die man nur an rho misst, misst am
  // Vorwurf vorbei. Also wird der Vorwurf selbst zu einer Zahl gemacht:
  //
  //   reihenAbstand   Abstand der hintersten zur vordersten BESETZTEN Reihe, in
  //                   Blickrichtung der Seite. homeFor() setzt ihn beim Start auf 160 px
  //                   je Reihe; faellt er im Kampf gegen 0, war die Aufstellung ein
  //                   Startbild und sonst nichts.
  //   verkehrt        Anteil der Abtastungen, in denen die hintere Reihe VOR der vorderen
  //                   steht — die Formation ist dann nicht flach, sondern umgedreht.
  //   durchAnteil     Anteil der Einheit-Abtastungen mit aktivem Durchbruch. Der Durchbruch
  //                   hebt die Formationsleine auf; ist er der Normalfall statt der
  //                   Ausnahme, gibt es per Konstruktion keine Formation.
  //
  // Heiler zaehlen nicht mit, aus demselben Grund, aus dem teamFront()/reihenAnker() sie
  // ausschliessen: sie stehen nach eigener Regel hinter der Gruppe und wuerden eine Reihe
  // vortaeuschen, die es taktisch nicht gibt.
  function arenaFormationsProbe(dId,saat){
    const M=MOTOREN[dId]; if(!M||!istArena(dId))return null;
    const g=M.sichern();
    try{
      if(M.vorher)M.vorher();
      M.bau(saat);
      const abstaende=[];
      let einheitProben=0, durchProben=0, zwangProben=0, verkehrt=0, sim=0, seitAbtast=0;
      while(!done&&sim<120){
        stepSimStumm(1/60); sim+=1/60; seitAbtast+=1/60;
        if(seitAbtast<0.5)continue;
        seitAbtast=0;
        for(const seite of[0,1]){
          const leben=live(seite).filter(u=>!u.heiler);
          if(!leben.length)continue;
          for(const u of leben){einheitProben++; if(u.durch)durchProben++; if(u.zwang)zwangProben++;}
          const reihen=[...new Set(leben.map(u=>u.row||0))].sort((a,b)=>a-b);
          if(reihen.length<2)continue;
          const mittelX=(r)=>{const xs=leben.filter(u=>(u.row||0)===r).map(u=>u.x);
            return xs.reduce((a,b)=>a+b,0)/xs.length;};
          // "Tiefe" = wie weit hinter der Mittellinie, aus Sicht DIESER Seite. Damit ist
          // die Zahl fuer beide Seiten dieselbe Groesse und nicht spiegelverkehrt.
          const tiefe=(x)=>seite===0?(MID-x):(x-MID);
          const d=tiefe(mittelX(reihen[reihen.length-1]))-tiefe(mittelX(reihen[0]));
          abstaende.push(d); if(d<0)verkehrt++;
        }
      }
      const sortiert=[...abstaende].sort((a,b)=>a-b);
      const med=sortiert.length?sortiert[Math.floor(sortiert.length/2)]:0;
      const mit=sortiert.length?sortiert.reduce((a,b)=>a+b,0)/sortiert.length:0;
      return {disziplin:dId, saat, dauer:+sim.toFixed(2), proben:abstaende.length,
        reihenAbstandMittel:+mit.toFixed(1), reihenAbstandMedian:+med.toFixed(1),
        verkehrtAnteil:abstaende.length?+(verkehrt/abstaende.length).toFixed(3):0,
        durchAnteil:einheitProben?+(durchProben/einheitProben).toFixed(3):0,
        zwangAnteil:einheitProben?+(zwangProben/einheitProben).toFixed(3):0};
    } finally { M.zurueck(g); }
  }

  // ===================================================================================
  // SPIELTAGS-ANSICHT (02.11.): QUICK-SIM UND ENDE-MELDUNG FUER DEN HOST.
  //
  // `FoundationBattleArenaHost.tsx` zeigt im `spieltag`-Modus (eingebettet in die Arena des
  // normalen Spieltagsablaufs) das Spiel, das der Hintergrund-Vorlauf gebucht hat. Zwei Dinge
  // fehlten dafuer:
  //
  //  1. EIN QUICK-SIM: schnellDurch() spult das laufende (oder noch nicht gestartete) Spiel bis zum
  //     Ende vor. Es tickt GENAU wie loop() -- dieselbe `anzeigeSechzigstel()` (s. dort), derselbe
  //     feste Tick ((1/60)/zeitFaktor() fuer Kampf/Buehne, seit dem Anzeige-Treue-Fix A1 das feste
  //     1/60 der Buchung fuer die Bahn), dieselbe HUD-/Schwebetext-Nachfuehrung wie sondenLauf() --,
  //     nur so viele Ticks je Bild, wie in ~40 ms passen. Weil jeder Tick fest ist (das Tempo
  //     1x/2x/4x aendert nur, wie viele Ticks je Bild laufen, nie ihre Groesse), endet das Spiel
  //     exakt dort, wo es auch beim Zuschauen geendet haette: Quick-Sim ist Vorspulen, keine
  //     zweite Rechnung.
  //     Mini-DM hat seine Rundenshow statt Ticks; dort ist Quick-Sim dasselbe wie "Alles zeigen".
  //  2. EINE ENDE-MELDUNG: meldeSpielEnde() schickt `oly-arena:ende` (window-CustomEvent) mit der
  //     Disziplin und dem im Endstand gezeigten Sieger (0 = Heim, 1 = Gast, null = offen/Pod). Der
  //     Host bucht daraufhin den Snapshot, den die Arena gerade abgespielt hat.
  //
  // Beides beruehrt weder rr() noch wert()/Boxscore/Rangtreue noch einen headless Pfad
  // (window.__arena.spiele*): die zaehlende Wertung laeuft unveraendert im Vorlauf.
  function meldeSpielEnde(){
    try{
      window.dispatchEvent(new CustomEvent("oly-arena:ende",{detail:{disziplin:disc,sieger:letzterAngezeigterSieger}}));
    }catch(e){}
  }
  let schnelldurchVersprechen=null;
  function schnellDurch(){
    if(disc==="mini-dm"){
      const startBtn=document.getElementById("mdffaStart");
      if(startBtn)startBtn.disabled=true;
      if(mdffaSpringeZumEnde)mdffaSpringeZumEnde();
      return Promise.resolve({disc,done:true,ticks:0});
    }
    if(done)return Promise.resolve({disc,done:true,ticks:0});
    if(schnelldurchVersprechen)return schnelldurchVersprechen;
    const startDisc=disc;
    // Countdown/Einlauf weg, Echtzeit-Schleife anhalten: loop() tickt nur, solange `running`.
    anpfiffLauf=null; anpfiffOverlayAus(); zeigeEinlauf(false); anpfiffErfolgt=true;
    running=false;
    bkLoopStop(); tonLoopStop();
    schnelldurchAktiv=true;
    const playBtn=document.getElementById("play");
    if(playBtn){ playBtn.disabled=true; playBtn.textContent="Spult vor …"; }
    const zf=zeitFaktor();
    const GRENZE=600000; // Notbremse (~2,8 h Sendezeit) -- kein echtes Spiel kommt in die Naehe
    let ticks=0;
    schnelldurchVersprechen=new Promise((resolve)=>{
      const ende=(ergebnis)=>{
        schnelldurchAktiv=false; schnelldurchVersprechen=null;
        // QA 16.11. (Fix-Paket A): das Viertel-/Halbzeit-Pausen-Overlay wird nur in updateHudFeldspiel()
        // per Wandzeit (vpSichtbarBis) ausgeblendet -- dessen letzter Aufruf im Vorspulen liegt aber
        // oft INNERHALB der 2-3,6 s, und danach laeuft kein Frame mehr: "PAUSE Ende 3. Viertel" blieb
        // ueber dem Endstand stehen. Reine Anzeige, die Simulation ist hier schon durch.
        vpSichtbarBis=0;
        { const vpEl=document.getElementById("viertelpause"); if(vpEl)vpEl.hidden=true; }
        try{ renderKader(); renderWertungTabelle(); }catch(e){}
        if(playBtn){ playBtn.disabled=false; if(!done)playBtn.textContent="Weiter"; }
        draw();
        resolve(ergebnis);
      };
      const schritt=()=>{
        // Disziplinwechsel/Reset mitten im Vorspulen: der neue Aufbau gehoert nicht mehr dazu.
        if(disc!==startDisc){ ende({disc:startDisc,done:false,ticks,abgebrochen:true}); return; }
        const bis=wandMs()+120;
        // ANZEIGE-TREUE-FIX A1: ueber `anzeigeSechzigstel()` statt direktem stepSim()-Aufruf
        // (s. Kommentar dort, vor loop()) -- fuer die Bahn feuert die Physik dadurch mit dem
        // FESTEN 1/60-Takt der Buchung, nicht mit (1/60)/zf; Quick-Sim bleibt sonst derselbe
        // vorgespulte Echtzeit-Lauf wie vorher, nur jetzt mit derselben Zufallsfolge wie die
        // Buchung fuer jede Bahn-Disziplin.
        while(!done&&ticks<GRENZE&&wandMs()<bis){
          anzeigeSechzigstel(zf);
          stepFloats();
          ticks++;
          if(istFeldspiel(disc))updateHudFeldspiel();
          else if(istBuehne(disc))updateHudBuehne();
          else if(istBahn(disc))updateHudBahn();
        }
        if(done||ticks>=GRENZE){
          // Quick-Sim springt auch ueber den Endstand-Nachlauf (3,5 s Feierpause) direkt ans Ende.
          const n=endstandNachlauf; if(n){ endstandNachlauf=null; n.render(); }
          ende({disc,done,ticks}); return;
        }
        setTimeout(schritt,0);
      };
      setTimeout(schritt,0);
    });
    return schnelldurchVersprechen;
  }

  window.__arena={ stopp:stoppeInstanz, serie, serieVon, spurtSerie, bahnSerie, arenen:()=>Object.keys(ARENA_ART), spurtEinfluss, einflussVon, subskillEinflussVon, einflussVonSandsackFinale, einflussVonMitSlot, formEinflussVon, formAttrEigSonde, boxscoreSerie,
    // SPIELTAGS-ANSICHT (s. schnellDurch()/meldeSpielEnde() direkt darueber).
    schnellDurch,
    // KULISSE (03.11., s. kulisseWaehlen): welche illustrierte Arena gerade gezeichnet wird, und
    // fuer Screenshot-QA die Wahl zu einer anderen Saat. Reine Anzeige, kein Einfluss auf rr().
    kulisse:()=>kulisseAktiv?{...kulisseAktiv}:null,
    // ZEITFAHREN-SEITENANSICHT (Task #155): ohne Argument nur die Abfrage, ob sie gerade gezeichnet
    // wird; mit false/true wird sie fuer QA-Vergleiche (alte Draufsicht gegen neue Seitenansicht) aus-/
    // eingeschaltet. Reine Anzeige.
    zfSeite:(an)=>{ if(an!==undefined)zfSeiteErlaubt=!!an; return zfSeite(); },
    // ZEITFAHREN-FOLGEKAMERA (Rework 16.11.): Lesesonde fuer QA/Screenshots -- wer ist Fokus, wo steht die Kamera,
    // wie weit sind die Laeufer, wie voll ist ihre Puste und in welche Richtung bewegt sie sich. Schreibt nichts.
    zfProbe:()=>({rennT, fokus:bahnFokus, auto:bahnFokusAuto, done, zoom:cam.zoom, cx:cam.cx, seite:zfSeite(),
      punkte:zfBandPunkte.map(k=>({...k})),
      laeufer:LAEUFER.map(u=>({id:u.id,n:u.n,seite:u.seite,pos:u.pos,startT:u.startT||0,fertig:u.fertig,leer:!!u.leer,
        reserve:u.reserve,reserveMax:u.reserveMax,trend:zfPusteTrend(u),gefangen:u.gefangen||0,v:u.v}))}),
    // FIGUREN-STAND (03.11., s. spielLaeuft/ANPFIFF ERST MIT FIGUREN): wer im Spiel ist und wessen
    // PixelLab-Bilder noch fehlen; `laeuft` = der erste Tick ist freigegeben. Reine Anzeige-Sonde.
    figurenStand:()=>({aktiv:PIXEL_FIGUR_AKTIV, kulisse:kulisseGeladen(), engineBilder:engineBilderGeladen(), engineBilderOffen:engineBilderOffen+engineBildWarte.length, engineBildProbe, n:pixelFigurenImSpiel.length, alle:pixelFigurenAlleGeladen(),
      ohneGrundpose:pixelFigurenFuerAnpfiff().filter(n=>!pixelGrundGeladen(n)),
      ohneAlleBilder:pixelFigurenFuerAnpfiff().filter(n=>!pixelFigurGeladen(n)), wartet:!!figurenWarten, laeuft:running}),
    // AUFKLAERUNGS-NEBEL-SONDE (Bugticket #69, 10.11.: "Seraph-11 zeigt schwarzen Platzhalter
    // ('?') statt PixelLab-Figur in Battlefield" -- Nachpruefung ergab: kein Verdrahtungsfehler
    // und keine fehlende PixelLab-Figur (Seraph-11 hat eine vollstaendige, s.
    // data/generated/figuren-sprites.json), sondern der AUFKLAERUNGS-NEBEL selbst, s. dessen
    // Kommentar bei NEBEL_SICHT_RADIUS oben: jede gegnerische Figur bleibt in Battlefield
    // Silhouette mit "?", bis eine eigene Figur ihr nahegekommen ist. Reine Lesesonde, identische
    // Formel wie dort bei "imNebel" -- kein rr()/wert()/stepSim-Bezug, kein Einfluss auf eine
    // Messung. Erzwingt wie kulisseProbe() einen frischen draw(), damit nebelSichtBis die
    // aktuellen Positionen widerspiegelt, auch wenn gerade kein rAF-Frame lief.
    battlefieldNebelStand:()=>{
      try{draw();}catch(e){}
      return U.map(u=>({n:u.n, side:u.side, down:!!u.down, nebelSichtBis:u.nebelSichtBis||0, t,
        imNebel:disc==="battlefield"&&!bfPodAktiv()&&u.side===1&&!u.down&&!((u.nebelSichtBis||0)>=t)}));
    },
    // Dieselbe Sonde, aber DETERMINISTISCH und headless (wie arenaFormationsProbe() oben):
    // baut Battlefield mit `saat` ueber den aktuell geladenen SQUAD/OPP, laesst stepSimStumm()
    // +draw() (fuer die Nebel-Buchhaltung) `sekunden` virtuelle Sekunden laufen und meldet je
    // Figur, ob sie IRGENDWANN ("jeFogged") bzw. am ENDE des Fensters ("amEndeFogged") als
    // Silhouette galt. Sichert/stellt wie arenaFormationsProbe() den Motorzustand wieder her --
    // reine Messsonde, kein Einfluss auf eine echte Messung.
    battlefieldNebelProbe:(saat,sekunden)=>{
      const M=MOTOREN.battlefield; if(!M)return null;
      const g=M.sichern();
      try{
        if(M.vorher)M.vorher();
        M.bau(saat);
        const schritte=Math.max(0,Math.round((sekunden||0)*60));
        const spuren=new Map();
        for(let i=0;i<schritte&&!done;i++){
          stepSimStumm(1/60);
          try{draw();}catch(e){}
          for(const u of U){
            const imNebel=disc==="battlefield"&&!bfPodAktiv()&&u.side===1&&!u.down&&!((u.nebelSichtBis||0)>=t);
            const eintrag=spuren.get(u.n)||{side:u.side,jeFogged:false,amEndeFogged:false};
            eintrag.amEndeFogged=imNebel; eintrag.jeFogged=eintrag.jeFogged||imNebel;
            spuren.set(u.n,eintrag);
          }
        }
        return [...spuren.entries()].map(([n,v])=>({n,...v}));
      } finally { M.zurueck(g); }
    },
    kulisseProbe:(saat)=>{ kulisseWaehlen(saat); try{draw();}catch(e){} return kulisseAktiv?{...kulisseAktiv}:null; },
    kulisseQa:(id)=>{ kulisseQaId=id||null; kulisseWaehlen(seed); try{draw();}catch(e){} return kulisseAktiv?{...kulisseAktiv}:null; },
    // OBERFLAECHEN-EFFEKTE (08.11.): die Profile (Kopie), die Varianten-Wahl fuer eine Saat ohne
    // Bau, die Variante des zuletzt gebauten Buehnen-Spiels und W_variante -- reine Lesezugriffe
    // fuer Messskripte und Tests.
    kulisseProfile:()=>JSON.parse(JSON.stringify(KULISSEN_PROFILE)),
    kulisseFuerSaat:(d,saat)=>kulisseSpielId(d,saat),
    buehneKulisse:()=>buehneKulisseId,
    kulisseZielgewichte:(d,id)=>kulisseZielgewichte(d,id),
    // Sonden-Pin fuer Skripte ohne eigene Option (z.B. pruefe-wertung-fingerabdruck.mjs
    // --kulissen-effekt=aus): "aus" = Wertung ohne Oberflaechen-Effekt, eine Varianten-Id pinnt sie,
    // null = normale Wahl. Gibt den gesetzten Stand zurueck.
    kulissePin:(id)=>{ kulisseSondenPin=id||null; return kulisseSondenPin; },
    // SICHT-QA-SONDE (Uebersichts-Paket Wettessen 03.11.): Feldgroesse je Seite fuer den Standalone-
    // Entwurf setzen (die Saison spielt 2-6 je Seite, der Entwurf ohne Aufstellung immer
    // art.jeSeite=6) -- dieselbe Mutation, die disziplinProbe()/spieleBattlefieldPod() fuer
    // Messlaeufe vornehmen (`art.jeSeite=jeSeite`), nur mit anschliessendem reset(). Reine
    // Screenshot-Hilfe, kein Leser im Spiel.
    buehneJeSeiteQa:(n)=>{ const a=BUEHNE_ART[disc]; if(!a)return null; const v=Math.max(1,Math.floor(Number(n)||0)); if(v)a.jeSeite=v; reset(); return a.jeSeite; },
    spielEndeStand:()=>({disziplin:disc, done, sieger:letzterAngezeigterSieger, schnelldurch:schnelldurchAktiv}),
    // ANZEIGE-TREUE-SONDE B1 (10.11., scripts/miss-anzeige-treue-rest.mjs): eigene, additive
    // Funktion statt einer Erweiterung von spieleDisziplin()/`A.spiele()` -- deren Rueckgabeform
    // ist Teil des Wertungs-Fingerabdrucks (scripts/pruefe-wertung-fingerabdruck.mjs hasht
    // `A.spiele(d,s)` fuer alle zwanzig Disziplinen wholesale), ein zusaetzliches Feld dort
    // haette JEDEN Fingerabdruck-Eintrag veraendert, obwohl an keiner einzigen Wertung etwas
    // geaendert wird (nachgemessen: GESAMT-Hash aenderte sich, reiner Formfehler, kein Befund --
    // deshalb dieser separate Einstiegspunkt, der spieleDisziplin() NICHT beruehrt). GENAU
    // DASSELBE Sichern/Vorher/Bau/Lauf/Zurueck-Muster, nur mit `sieger` statt `protokoll`/
    // `punkte`: kampfSieger()/fsSieger()/buehneSieger() sind dieselben Funktionen, die auch
    // finish() beim ECHTEN Spielende synchron liest -- kein neuer Wertungsbegriff. `null` fuer
    // jede Disziplin ohne Motor oder ohne Zweiseiten-Sieger-Begriff (Bahn hat ihre eigene Sonde,
    // s. bahnLauf()).
    anzeigeTreueSonde:(dId,saat)=>{
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat||1337);
      M.lauf();
      const ergebnis={disziplin:dId, wert:M.wert(), namen:M.namen(),
        sieger:istKampf(dId)?kampfSieger():istFeldspiel(dId)?fsSieger():istBuehne(dId)?buehneSieger():null};
      M.zurueck(g);
      return ergebnis;
    },
    // Liest MOTOREN[disc].wert()/den Sieger-Begriff am AKTUELLEN (z.B. per sondenLauf()
    // durchlaufenen) Zustand, ohne selbst zu bauen/zu laufen -- das Gegenstueck zu
    // anzeigeTreueSonde() fuer die ANGEZEIGTE Seite des Vergleichs. Reiner Lese-Durchgriff,
    // dieselben Sieger-Funktionen wie oben.
    anzeigeTreueAktuell:()=>(MOTOREN[disc]?{disziplin:disc, wert:MOTOREN[disc].wert(), namen:MOTOREN[disc].namen(),
      sieger:istKampf(disc)?kampfSieger():istFeldspiel(disc)?fsSieger():istBuehne(disc)?buehneSieger():null}:null),
    arenaFormation:(dId,saat)=>arenaFormationsProbe(dId,saat),
    // CALLOUT-SONDE (Nachtrag 27.09., Verifikation des #bbugcallout/#bbug-Ueberlapp-Fixes):
    // ruft callout() direkt auf, ohne auf ein organisches big-Ereignis aus feed() zu warten
    // -- Playwright kann so die Bannerposition bei jeder getesteten Fensterbreite/Disziplin
    // sofort pruefen, statt Minuten Sim-Zeit abzuwarten, bis ein Highlight zufaellig faellt.
    // Reine Test-/Anzeigefunktion, dieselbe Wirkung wie ein echtes big-Ereignis auf das DOM,
    // kein Einfluss auf MESS/Wertung/RNG.
    // NACHTKONZEPT-SCHALTER (04.10., s. BUEHNE_FLAGS): Test-/QA-/Mess-Schnittstelle, dasselbe
    // Muster wie sandsackVorschau() unten. Ohne Argument nur lesen. Unbekannte Schluessel und
    // Nicht-Zahlen werden ignoriert. Kein echtes Spiel ruft das auf.
    buehneFlags:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const k of Object.keys(BUEHNE_FLAGS))
          if(Number.isFinite(Number(neu[k])))BUEHNE_FLAGS[k]=Number(neu[k]);
      // KONTAKT (Schritt 0): {kontakt:{eiskunstlauf:{...}|null}} -> BUEHNE_ART[d].kontakt.
      if(neu&&typeof neu==="object"&&neu.kontakt&&typeof neu.kontakt==="object")kontaktFlagsSetzen(neu.kontakt,BUEHNE_ART);
      return {...BUEHNE_FLAGS};
    },
    // FORMAT-FUNDAMENT SPURT (s. BAHN_FLAGS/baueHatz, 08.11.): dasselbe Muster wie
    // buehneFlags direkt darueber, nur fuer die Bahn. {spurtFormat:"hatz"} schaltet "Die
    // Hatz" fuer den naechsten bauSpurt()-Aufruf an dieser Seite ein, {spurtFormat:"klassisch"}
    // (oder weglassen) ist der unveraenderte Standard. Unbekannte Werte werden ignoriert.
    // Ohne Argument nur lesen. Kein echtes Spiel ruft das auf.
    // CLIMBING-CANYON (Bau 18.11.): Kalibrierwerte lesen/setzen (nur Messung, wie hatzGewichte) und
    // die Messwerte des zuletzt beendeten Canyon-Rennens. {zuruecksetzen:true} stellt die Vorgabe her.
    canyonParameter:(neu)=>{
      if(neu&&typeof neu==="object"){
        if(neu.zuruecksetzen)CANYON_P=JSON.parse(JSON.stringify(CANYON_P_STANDARD));
        const tief=(z,q)=>{ for(const k in q){ if(k==="zuruecksetzen")continue;
          if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])&&z[k]&&typeof z[k]==="object")tief(z[k],q[k]); else z[k]=q[k]; } };
        tief(CANYON_P,neu);
      }
      return JSON.parse(JSON.stringify(CANYON_P));
    },
    climbingRoute:(r)=>{
      const vorher=CANYON_ROUTE_EXPLIZIT;
      CANYON_ROUTE_EXPLIZIT=(r==="kurz"||r==="lang")?r:null;
      return vorher;
    },
    canyonMessung:()=>canyonLetzteMessung?JSON.parse(JSON.stringify(canyonLetzteMessung)):null,
    canyonZeitDehnung:()=>CANYON_ZEIT_DEHNUNG,
    // Zeitpunkte (Sim-s) der ersten Ereignisse je Art im gebuchten Lauf dieser Saat -- fuer Screenshots.
    canyonEreignisZeiten:(saat)=>{
      const M=MOTOREN.climbing, g=M.sichern(); M.vorher(); M.bau(saat||1337);
      stumm=true; let guard=0;
      try{ while(!done&&rennT<bahnMaxT()&&guard<20000){ stepSpurt(1/60); guard++; } } finally { stumm=false; }
      const m=bahnCanyonAktiv&&canyonLetzteMessung?canyonLetzteMessung.erste:null;
      M.zurueck(g); return m;
    },
    // Was gezeichnet wird: je Kletterer der gebuchte Ort (Motor-Welt), derselbe Ort im Wandbild (Ankertabelle),
    // die gezeichnete Position (mit Ruck/Pendeln) und der Fortschritt.
    // KAMERA-MODI DES CANYON (Canyon live, 18.11., reine Anzeige): ("regie"|"totale"|"folgen", id?) setzt,
    // ohne Argument nur lesen. Fuer Screenshots und Tests; im Spiel ueber die Bedienleiste (K) und die Dock-Leisten.
    canyonKamera:(modus,id)=>modus===undefined?{...canyonKam}:canyonKamSetzen(modus,id),
    // Was das Canyon-HUD zeigt und was gebucht ist (tests/hud-system-climbing.test.ts).
    canyonHudProbe:()=>canyonHudProbe(),
    canyonFigurenProbe:()=>{
      if(!bahnCanyonAktiv||!CANYON)return null;
      return {rennT, laeufer:LAEUFER.map(u=>{ const K=CANYON.K.get(u.id), p=canyonSicht(K,0);
        const b=canyonBildOrt(K);
        return {id:u.id, n:u.n, seite:u.seite, pos:u.pos, x:K.x, y:K.y, bildX:b.x, bildY:b.y, zustand:K.zustand, weg:K.weg,
          figurAngemeldet:Object.prototype.hasOwnProperty.call(PIXEL_FIGUREN,u.n), sichtX:p.x, sichtY:p.y}; })};
    },
    bahnFlags:(neu)=>{
      if(neu&&typeof neu==="object"&&(neu.spurtFormat==="klassisch"||neu.spurtFormat==="hatz"||neu.spurtFormat==="hyrox"))
        { BAHN_FLAGS.spurtFormat=neu.spurtFormat; BAHN_FLAGS.spurtFormatExplizit=true; }
      // HALLENRUNDE/BAHN-ANSICHT (Design-Dokument 7.1): nur fuer Vorher-/Nachher-Screenshots.
      if(neu&&typeof neu==="object"&&(neu.hyroxAnsicht==="bahn"||neu.hyroxAnsicht==="halle"))
        BAHN_FLAGS.hyroxAnsicht=neu.hyroxAnsicht;
      // CLIMBING-FORMAT (Canyon-Bau 18.11.): {climbingFormat:"canyon"|"standard"} setzt es ausdruecklich,
      // {climbingFormat:null} gibt die Wahl an den Kader-Umschlag bzw. die Vorgabe "canyon" zurueck.
      if(neu&&typeof neu==="object"&&(neu.climbingFormat==="standard"||neu.climbingFormat==="canyon"))
        { BAHN_FLAGS.climbingFormat=neu.climbingFormat; BAHN_FLAGS.climbingFormatExplizit=true; }
      if(neu&&typeof neu==="object"&&neu.climbingFormat===null)
        { BAHN_FLAGS.climbingFormat="canyon"; BAHN_FLAGS.climbingFormatExplizit=false; }
      // KONTAKT (Schritt 0): {kontakt:{spurt:{...}|null}} -> BAHN_ART[d].kontakt, s. kontaktFlags.
      if(neu&&typeof neu==="object"&&neu.kontakt&&typeof neu.kontakt==="object")kontaktFlagsSetzen(neu.kontakt,BAHN_ART);
      return {...BAHN_FLAGS};
    },
    // KALIBRIERUNGS-SCHNITTSTELLE "DIE HATZ" (nur Messung/QA, s. HATZ_W/HATZ_RAUSCHEN nahe
    // stepSpurt): erlaubt scripts/messe-spurt-hatz-einfluss.mjs/miss-spurt-hatz-rangtreue.mjs,
    // die Kombinationsgewichte INNERHALB einer Browser-Sitzung durchzuprobieren, ohne die
    // Engine jedes Mal neu zu laden. Kein echtes Spiel ruft das auf; die Matrix-Gewichte
    // selbst (BAHN_ART.spurt.rezept) bleiben unberuehrt.
    hatzGewichte:(neu)=>{
      if(neu&&typeof neu==="object"){
        for(const k of Object.keys(HATZ_W))if(Number.isFinite(Number(neu[k])))HATZ_W[k]=Number(neu[k]);
        if(neu.finale&&typeof neu.finale==="object")
          for(const k of Object.keys(HATZ_W_FINALE))if(Number.isFinite(Number(neu.finale[k])))HATZ_W_FINALE[k]=Number(neu.finale[k]);
        if(Number.isFinite(Number(neu.rauschen)))HATZ_RAUSCHEN_AKTUELL.nichtFinale=Number(neu.rauschen);
        if(Number.isFinite(Number(neu.rauschenFinale)))HATZ_RAUSCHEN_AKTUELL.finale=Number(neu.rauschenFinale);
      }
      return {...HATZ_W, finale:{...HATZ_W_FINALE}, rauschen:HATZ_RAUSCHEN_AKTUELL.nichtFinale, rauschenFinale:HATZ_RAUSCHEN_AKTUELL.finale};
    },
    // KALIBRIERUNGS-SCHNITTSTELLE "HYROX-STATIONEN" (nur Messung/QA, dasselbe Muster wie
    // hatzGewichte direkt darueber): erlaubt scripts/messe-spurt-hyrox-einfluss.mjs/
    // miss-spurt-hyrox-rangtreue.mjs, HYROX_W/HYROX_RAUSCHEN_AKTUELL/HYROX_BASIS_SEK/
    // HYROX_SKALA_SEK innerhalb einer Browser-Sitzung durchzuprobieren. Kein echtes Spiel
    // ruft das auf; BAHN_ART.spurt.rezept bleibt unberuehrt.
    hyroxGewichte:(neu)=>{
      if(neu&&typeof neu==="object"){
        for(const k of Object.keys(HYROX_W))if(Number.isFinite(Number(neu[k])))HYROX_W[k]=Number(neu[k]);
        if(Number.isFinite(Number(neu.rauschen)))HYROX_RAUSCHEN_AKTUELL.wert=Number(neu.rauschen);
        if(Number.isFinite(Number(neu.basis)))HYROX_BASIS_SEK_AKTUELL.wert=Number(neu.basis);
        if(Number.isFinite(Number(neu.skala)))HYROX_SKALA_SEK_AKTUELL.wert=Number(neu.skala);
      }
      return {...HYROX_W, rauschen:HYROX_RAUSCHEN_AKTUELL.wert, basis:HYROX_BASIS_SEK_AKTUELL.wert, skala:HYROX_SKALA_SEK_AKTUELL.wert};
    },
    // NAHKAMERA-SONDE (nur Messung/QA, Nahkamera-PR 08.11.): reiner Lesezugriff auf den
    // Kamera-Zustand, den kameraUpdate()s eigener Hyrox-Zweig pflegt (s. docs/design/
    // spurt-hyrox-nahkamera-08-11.md) -- fuer Screenshot-/Bildbeleg-Skripte, die sonst nur aus
    // Pixeln raten koennten, ob die Kamera wirklich zwischen Stationen wechselt. Kein echtes
    // Spiel ruft das auf, kein rr()-Aufruf, keine Schreibzugriffe.
    // FORMATWAHL-SONDE (16.11., s. spurtFormatWaehlen()): welches Spurt-Format haette diese Saat
    // JETZT. Reines Lesen, kein rr(), keine Schreibzugriffe.
    spurtFormatProbe:(saat)=>spurtFormatWaehlen(saat),
    formatSetzen:(id)=>{ formatSetzen(id); return formatAuswahlJetzt(); },
    hyroxKameraProbe:()=>({
      aktiv:!!bahnHyroxAktiv, halle:istHyroxHalle(), stationIdx:hyroxCamStationIdx,
      station:(bahnHyroxAktiv&&HYROX_STATIONEN&&hyroxCamStationIdx>=0)?HYROX_STATIONEN[hyroxCamStationIdx].name:null,
      // HALLENRUNDE (Stufe 2, Design-Dokument 7.9): `ziel` ist eines von "technik"/"kletter"/
      // "kraft"/"strecke" (oder null ausserhalb der Halle), `camR` die Weltmitte -- fuer den
      // Bildbeleg dieser PR (Screenshot-/QA-Skripte koennten sonst nur aus dem Bild raten, OB
      // die Kamera zwischen Zonen schneidet).
      ziel:hyroxCamZiel, camR:{x:camR.x,y:camR.y},
      naechsterSchnitt:hyroxCamNaechsterSchnitt, rennT, zoom:cam.zoom, cx:cam.cx,
      laufend:LAEUFER.filter(u=>u.fertig==null).length, gesamt:LAEUFER.length,
      // JE LAEUFER: Name/Fortschritt/aktuelle Arbeitspose -- fuer den Posen-Bildbeleg dieser PR
      // (Screenshot-Skripte koennten sonst nur raten, WANN genau u.stolper>0/u.hyroxGruppe
      // gesetzt ist, ein 0,4-s-Fenster). Reiner Lesezugriff, nichts hier schreibt. `s`/`art`/
      // `gruppe` (Halle) ergaenzen dieselbe Groesse wie hyroxFahrplanProbe(), hier zusammen
      // mit der Kamera-Zugehoerigkeit (`imBild`) an einer Stelle.
      laeufer:LAEUFER.map(u=>{ const z=(bahnHyroxAktiv&&u.hyroxPlan)?hyroxZustand(u):null;
        return {n:u.n, pos:u.pos, stolper:u.stolper, hyroxGruppe:u.hyroxGruppe||null, fertig:u.fertig!=null,
          s:z?z.s:null, art:z?z.art:null, gruppe:z?z.gruppe:null,
          imBild:!!(hyroxCamGruppe&&hyroxCamGruppe.has(u.id))}; }) }),
    // FAHRPLAN-SONDE (Hallenrunde-PR, nur Messung/QA, Design-Dokument Abschnitt 11): reiner
    // Lesezugriff auf `u.hyroxPlan`/`hyroxZustand(u)` fuer tests/spurt-hyrox-fahrplan.test.ts
    // -- ohne sie koennte ein Test die internen Felder (per Closure gekapselt) ueberhaupt
    // nicht pruefen. Kein rr()-Aufruf, kein Schreibzugriff, kein echtes Spiel ruft das auf.
    hyroxFahrplanProbe:()=>({
      aktiv:!!(bahnHyroxAktiv&&LAEUFER[0]&&LAEUFER[0].hyroxPlan),
      halle:istHyroxHalle(), rennT,
      abschnitte:((istHyroxHalle()?HYROX_WEG:HYROX_WEG_BAHN)||{abschnitte:[]}).abschnitte
        .map(a=>({art:a.art, gruppe:a.gruppe, station:a.station})),
      laeufer:LAEUFER.map(u=>{
        const P=u.hyroxPlan, z=P?hyroxZustand(u):null;
        return {n:u.n, hyroxZeit:u.hyroxZeit, fertig:u.fertig,
          teile:u.hyroxTeile?{...u.hyroxTeile}:null,
          t0:P?Array.from(P.t0):null,
          s:z?z.s:null, art:z?z.art:null, gruppe:z?z.gruppe:null, prog:z?z.prog:null};
      }) }),
    // ARENA B (17.11., tests/spurt-hyrox-arena.test.ts): Geometrie der HYROX-Arena zum Nachmessen -- die
    // Wegpunkte, die sieben Geraete und je Arbeitsabschnitt die Zeichenposition seiner Mitte (hallenXY) samt
    // Kamerastand. Reiner Lesezugriff, kein rr(), kein Schreibzugriff.
    hyroxArenaProbe:()=>({
      halle:istHyroxHalle(), zoom:cam.zoom, camR:{x:camR.x,y:camR.y}, w:W, h:H,
      pts:HYROX_WEG?HYROX_WEG.pts.map(p=>({x:p.x,y:p.y})):[],
      geraete:HYROX_GERAETE.map(g=>({...g})), inseln:JSON.parse(JSON.stringify(HYROX_INSELN)), inselY:HYROX_INSEL_Y,
      arbeitMitten:HYROX_WEG?HYROX_WEG.abschnitte.filter(a=>a.art==="arbeit")
        .map(a=>({station:a.station, gruppe:a.gruppe, ...hallenXY((a.s0+a.s1)/2)})):[],
      // Weglaenge je Abschnitt im ARENA-Weg (Pixel) fuer scripts/miss-hyrox-tempo.mjs (Pixel je Sim-Sekunde).
      segLaenge:HYROX_WEG?HYROX_WEG.seg.map(g=>g.c1-g.c0):[],
      pferch:{...HYROX_PFERCH}, ringR:HYROX_RING.r,
      // Anzeige-y der zwoelf Bahnen mitten im Arbeitsabschnitt je Station (S1: stehen sie auf den Geraete-Reihen?).
      reihen:HYROX_WEG?HYROX_WEG.abschnitte.filter(a=>a.art==="arbeit").map(a=>({station:a.station, gruppe:a.gruppe,
        bahnen:HYROX_INSELN[a.gruppe].bahnen,
        y:Array.from({length:BAHNEN_N()},(_,k)=>hyroxAnzeigeXY((a.s0+a.s1)/2,k,a.gruppe).y),
        reihenY:Array.from({length:HYROX_INSELN[a.gruppe].bahnen},(_,k)=>hyroxBahnY(k,HYROX_INSELN[a.gruppe].bahnen))})):[],
      regie:HYROX_REGIE_AN }),
    // PAUSCHALE HALTUNG JE SEITE (nur Messung, s. buehneHaltungTest oben): {0:"rechnen",
    // 1:null} usw.; null/"ki" = keine Vorgabe. Ohne Argument nur lesen.
    buehneHaltungTest:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const s of [0,1])if(s in neu)buehneHaltungTest[s]=(neu[s]&&neu[s]!=="ki")?String(neu[s]):null;
      return {...buehneHaltungTest};
    },
    // STRATEGIE-VORLAGEN (nur Messung/Tests, s. STRATEGIE_VORLAGEN oben): {wettessen:["reinhauen","reinhauen"]}
    // setzt die Vorlage je Seite fuer diese Disziplin (ueberstimmt den Umschlag), {wettessen:null} hebt
    // die Vorgabe auf (zurueck zum Umschlag/neutral), "reset" hebt alle auf. Ohne Argument nur lesen.
    // `katalog` liefert die Kennungen je Disziplin (Abgleich mit lib/lineups/strategie-vorlagen.ts).
    strategieVorlagen:(neu)=>{
      if(neu==="reset")strategieTest={};
      else if(neu&&typeof neu==="object")
        for(const d of Object.keys(neu)){
          if(neu[d]==null){ const r={...strategieTest}; delete r[d]; strategieTest=r; }
          else if(Array.isArray(neu[d]))strategieTest={...strategieTest,[d]:[neu[d][0]??null,neu[d][1]??null]};
        }
      return {gesetzt:JSON.parse(JSON.stringify(strategieTest)),
        katalog:Object.fromEntries(Object.entries(STRATEGIE_VORLAGEN).map(([d,k])=>[d,{...k}]))};
    },
    // RAUMWAHL I-SPY (I-1, s. ispyWaehleRaum()/ISPY_RAUM_MANUELL weiter oben), dasselbe
    // Muster wie buehneHaltungTest direkt darueber: {0:"archiv",1:null} usw.; null/weggelassen
    // = echter Standard ("werkstatt"), ein Raumname (ISPY_RAEUME) = genau dieser Raum,
    // "auto" = die gemessen NICHT rho-neutrale intelligente Wahl (s. Kommentar bei
    // ispyWaehleRaumKI). Alles andere faellt still auf den Standard zurueck. Ohne Argument
    // nur lesen. Kein echtes Spiel ruft das auf (noch keine Host-/Lineup-Anbindung, s.
    // Kommentar bei ISPY_RAUM_MANUELL).
    ispyRaumWahl:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const s of [0,1])if(s in neu)
          ISPY_RAUM_MANUELL[s]=(neu[s]==="auto"||(neu[s]&&ISPY_RAEUME[neu[s]]))?neu[s]:null;
      return {...ISPY_RAUM_MANUELL};
    },
    // REIN LESENDE SONDE: welchen Raum jede Seite im zuletzt gebauten Spiel tatsaechlich
    // bekommen hat (KI-Wahl ODER Messvorgabe, s. ISPY_RAUM_AKTIV/baueSchatzsuche()).
    ispyRaumSonde:()=>({...ISPY_RAUM_AKTIV}),
    // KNACK-MOTOR V2 (17.11., s. ISPY_V2): Mess-/Vergleichsschalter. ispyMotor("alt") rechnet
    // I-Spy wie bis 17.11. (ein Knackwurf je Tick), ispyMotor("v2") ist der Standard.
    // ispyParameter({v2:{...},kontakt:{...}}) ueberschreibt Kalibrierwerte fuer eine Messung;
    // ohne Argument nur lesen. Kein echtes Spiel ruft eins von beiden auf.
    ispyMotor:(neu)=>{ if(neu==="alt"||neu==="v2")ISPY_MOTOR=neu; return ISPY_MOTOR; },
    ispyParameter:(neu)=>{
      if(neu&&typeof neu==="object"){
        if(neu.v2)for(const k of Object.keys(neu.v2))if(k in ISPY_V2)
          ISPY_V2[k]=typeof ISPY_V2[k]==="object"?{...ISPY_V2[k],...neu.v2[k]}:neu.v2[k];
        if(neu.kontakt)for(const k of Object.keys(neu.kontakt))if(k in ISPY_KONTAKT)ISPY_KONTAKT[k]=neu.kontakt[k];
      }
      return {v2:JSON.parse(JSON.stringify(ISPY_V2)),kontakt:{...ISPY_KONTAKT}};
    },
    // PERSOENLICHKEITS-HANDWERK (P1, 07.10., s. persDefVon()): Mess-/QA-Schnittstelle nach dem
    // Muster buehneFlags darueber. {tdm:[], "mini-dm":["z"], ...} setzt `ARENA_ART[d].persHandwerk`
    // je Arena-Disziplin (nur "z"/"b", andere Schluessel und Nicht-Arena-Disziplinen werden
    // ignoriert); ohne Argument nur lesen. `[]` fuer alle drei ist die Nullprobe — bit-identisch
    // zum Stand vor P1. Kein echtes Spiel ruft das auf.
    persHandwerk:(neu)=>{
      if(neu&&typeof neu==="object")
        for(const d of Object.keys(ARENA_ART))
          if(Array.isArray(neu[d]))ARENA_ART[d].persHandwerk=neu[d].filter(k=>k==="z"||k==="b");
      return Object.fromEntries(Object.keys(ARENA_ART).map(d=>[d,[...(ARENA_ART[d].persHandwerk||[])]]));
    },
    // KONTAKT-SCHICHT, SCHRITT 0 (16.11., s. KONTAKT_BASIS): Mess-/QA-Schnittstelle, kein echtes
    // Spiel ruft das auf. kontaktFlags({spurt:{stufe:0}}) setzt `BAHN_ART.spurt.kontakt` (analog
    // fuer Feldspiel/Arena/Buehne), {spurt:null} schaltet aus, ohne Argument nur lesen.
    // kontaktPersZwang("bollwerk"|{typ,traits}|null): Kontrafaktik "alle ein Typ".
    // kontaktProfil(p, persKey?): das Profil eines Spielers (reine Funktion).
    // kontaktZaehler(): Zaehler je Laeufer des zuletzt gerechneten Rennens (rein lesend).
    // kontaktZufallProbe(saat,n): n Ziehungen aus dem eigenen Strom (Determinismus-Beleg).
    kontaktFlags:(neu)=>kontaktFlagsSetzen(neu),
    kontaktPersZwang:(...arg)=>arg.length?kontaktZwangSetzen(arg[0]):(kontaktZwang?{...kontaktZwang}:null),
    kontaktProfil:(p,persKey)=>kontaktProfil(p,persKey),
    kontaktBasis:()=>JSON.parse(JSON.stringify(KONTAKT_BASIS)),
    kontaktZaehler:()=>kontaktLetzteMessung.map(u=>({n:u.n, seite:u.seite, pers:u.pers, ...kontaktZaehlerVon(u)})),
    kontaktZufallProbe:(saat,n)=>{ kontaktStromSaeen(saat); const aus=[]; for(let i=0;i<(n||5);i++)aus.push(kontaktRr()); return aus; },
    calloutProbe:(txt,caption)=>callout(txt||"Callout-Sonde",caption),
    // HUD-SYSTEM (17.11.): Lesesonde (gezeigt gegen gebucht) und Schalter altes/neues HUD fuer
    // Vergleichsbilder. Reine Anzeige, kein Einfluss auf rr()/Wertung.
    hudProbe,
    // ARENA-HUD "SPIELERLEBNIS" (28.11.): Lesesonde fuer das HUD des Hosts, s. hudErlebnisStand(). Reine Anzeige.
    hudErlebnis:hudErlebnisStand,
    // SEITENRAND der Buehnen-Seitenbloecke (05.12.), logische Pixel der 1240er-Leinwand (Breite je Seite, Unterkante des Kartenstapels je Seite); ohne Argumente nur lesen. Reine Anzeige.
    seitenRand:(l,r,ul,ur)=>{ if(l!==undefined){ const k=(v,m)=>Math.max(0,Math.min(m,Math.round(Number(v)||0))); SEITEN_RAND_L=k(l,420); SEITEN_RAND_R=k(r!==undefined?r:l,420); SEITEN_UNTEN_L=k(ul,H); SEITEN_UNTEN_R=k(ur!==undefined?ur:ul,H); } return [SEITEN_RAND_L,SEITEN_RAND_R,W,SEITEN_UNTEN_L,SEITEN_UNTEN_R]; },
    hudSystem:(an)=>{ if(an!==undefined){ hudSysAn=!!an; hudSysTick(true); } return {an:hudSysAn,aktiv:!!hudProfil()}; },
    hudKarte:(id)=>{ hudKarteOeffnen(id==null?null:Number(id)); return hudKarteId; },
    // TAKTIK-KARTE, MESS-/QA-SCHNITTSTELLE (s. berechneTaktikAuto/effektiverTaktik/
    // setzeTaktik oben, docs/design/feldspiel-taktik-karte-fundament-15-10.md): die
    // Sonden-Entsprechung zu Fables Vorschlag "ein Parameter --taktik=<id>:<stufe> fuer
    // alle drei" (fable-ideen-feldspiel-30-09.md 2.2) — hier als Funktionsaufruf statt
    // CLI-Flag, weil die Headless-Sonden (miss-alle-disziplinen.mjs/messe-arena-
    // einfluss.mjs) ohnehin ueber window.__arena fahren. Muss NACH dem jeweiligen
    // bau()/bauFeldspiel()-Aufruf fuer dieses Spiel aufgerufen werden (fsLive wird dort
    // neu gebaut). Heute ohne Wirkung auf rr()/Wertformel (s. Kommentar bei
    // berechneTaktikAuto) — die Schnittstelle existiert, bevor die Mechanik es tut.
    taktikSetzen:(seite,schalterId,stufeId)=>setzeTaktik(seite,schalterId,stufeId),
    taktikLesen:(seite,schalterId)=>effektiverTaktik(seite,schalterId),
    taktikSchalterVon:(dId)=>{
      const art=(typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[dId])||null;
      return art&&art.taktik&&art.taktik.schalter
        ?art.taktik.schalter.map(s=>({id:s.id,label:s.label,standard:s.standard,
            stufen:s.stufen.map(st=>({id:st.id,label:st.label,beschreibung:st.beschreibung}))}))
        :[];
    },
    // TEAM-FEIER-SONDE (Konzept team-publikum-feiermomente, Phase 1): loest eine Feier direkt
    // aus -- dasselbe Prinzip wie calloutProbe darueber. Die Stufe "finale" hat seit 07.10.
    // einen organischen Ausloeser (Endstand-Nachlauf 2.6, endstandVormerken()); die Sonde
    // bleibt fuer gezielte Screenshots jeder Stufe. Reine Anzeige: teamFeierAusloesen()
    // schreibt nur `teamFeiern`, kein Einfluss auf MESS/Wertung/RNG (und bei `stumm` ohnehin
    // ein No-Op).
    teamFeierProbe:(seite,stufe)=>{ teamFeierAusloesen(seite===1?1:0,stufe||"gross",null); return teamFeiern.length; },
    // TEAM-FEIER STAFFEL (Phase 2, 11.10.), zwei REIN LESENDE Sonden fuer
    // scripts/verify-team-feier-staffel-paket-11-10.mjs: teamFeierStand() = Kopie der laufenden
    // Feier-Liste (nr waechst je Ausloesung, damit ein Skript jede neue Feier genau einmal
    // sieht); staffelFeierProbe() = je Laeufer dieselben Groessen, die zeichneSpurt() fuer den
    // Huepfer/die Dimmung benutzt (staffelFeierBild()), plus Zustand fuer die Zuordnung.
    teamFeierStand:()=>teamFeiern.map(f=>({seite:f.seite,stufe:f.stufe,nr:f.nr,seitMs:f.seitMs,
      anker:f.anker?{x:f.anker.x,y:f.anker.y}:null,raunen:!!f.raunen,funken:!!f.funken})),
    // GANZE RUNDE (17.11.): Kalibrier-/Sondenschnittstelle der Staffel-Puste. `staffelRundePuste(neu)`
    // setzt Felder von BAHN_ART.staffel.rundePuste fuer diese Sitzung (nur Messskripte),
    // `staffelRundeLauf(saat)` faehrt ein stummes Duell und liefert je Laeufer tiefsten Stand/Einbruch.
    staffelRundePuste:(neu)=>{
      const P=BAHN_ART.staffel.rundePuste;
      if(P&&neu&&typeof neu==="object")for(const k of Object.keys(neu))if(k in P)P[k]=neu[k];
      if(neu&&typeof neu==="object"){
        for(const k of ["kraftBasis","kraftSpanne","leerTempoBasis","zehrKoeff","zehrExponent"])
          if(Number.isFinite(neu[k]))BAHN_ART.staffel[k]=neu[k];
        if(neu.plaene&&typeof neu.plaene==="object")for(const [id,w] of Object.entries(neu.plaene))
          if(BAHN_ART.staffel.plaene[id])Object.assign(BAHN_ART.staffel.plaene[id],w);
      }
      const S=BAHN_ART.staffel;
      return P?{...P, kraftBasis:S.kraftBasis, kraftSpanne:S.kraftSpanne, leerTempoBasis:S.leerTempoBasis,
        zehrKoeff:S.zehrKoeff, zehrExponent:S.zehrExponent}:null;
    },
    // `jeSeite` (optional, 17.11. Review S1): Laeufer/Beine je Seite fuer diesen einen Lauf (2..6) --
    // die Liga und der Pod laufen meist k = 4; ohne Angabe bleibt es das Duell mit art.jeSeite (6).
    staffelRundeLauf:(saat,jeSeite)=>{
      const S=BAHN_ART.staffel, jsAlt=S.jeSeite;
      if(Number.isInteger(jeSeite)&&jeSeite>=1&&jeSeite<=6)S.jeSeite=jeSeite;
      const M=MOTOREN.staffel, g=M.sichern(); M.vorher();
      let guard=0; stumm=true;
      try{ M.bau(saat||1337); while(!done&&rennT<bahnMaxT()&&guard<20000){ stepSpurt(1/60); guard++; } }
      finally{ stumm=false; S.jeSeite=jsAlt; }
      const erg={zeit:+rennT.toFixed(3), laeufer:staffelRundeStand()};
      M.zurueck(g);
      return erg;
    },
    staffelFeierProbe:()=>BA().staffel?LAEUFER.map(u=>({id:u.id,seite:u.seite,bein:u.bein,aktiv:!!u.aktiv,
      fertig:u.fertig!=null,gestolpert:u.gestolpert||0,anteil:ovalAnteil(u),...staffelFeierBild(u)})):null,
    // ===== SENDUNGSRAHMEN-TAKTUNG (D7 / A4+A3 / Endstand-Nachlauf, 07.10.) =====
    // Ausdrueckliche SONDEN-SCHALTER fuer Skripte -- bewusst NICHT automatisch ueber
    // navigator.webdriver (sonst saehen Agenten-Screenshots etwas anderes als Chris). Ohne
    // Argument nur lesen; mit true/false setzen (nur fuer diese Seite, nicht in localStorage).
    // Gilt bis zum Neuladen der Seite, auch ueber setDisc()/reset() hinweg.
    anpfiffCountdown:(an)=>{ if(an!==undefined)anpfiffCountdownAn=!!an; return anpfiffCountdownAn; },
    finaleEchtzeit:(an)=>{
      if(an!==undefined){ finaleEchtzeitAn=!!an; finaleSchalterAnzeige(); tempoAnzeigeAktualisieren(); }
      return finaleEchtzeitAn;
    },
    endstandNachlauf:(an)=>{ if(an!==undefined)endstandNachlaufAn=!!an; return endstandNachlaufAn; },
    // Vierter Baustein neben den drei obigen (03.11., s. figurenWartenAn-Kommentar bei
    // spielLaeuft): der Anpfiff-Wartegate auf geladene Figuren/Kulisse.
    figurenWarten:(an)=>{ if(an!==undefined)figurenWartenAn=!!an; return figurenWartenAn; },
    // Bequemer Sammelschalter: alle vier Wandzeit-Bausteine an/aus.
    sendungsrahmen:(an)=>{
      // finaleEchtzeit beim Wiedereinschalten auf die gespeicherte Wahl des Zuschauers
      // zuruecksetzen statt sie fuer diese Seite pauschal auf "an" zu zwingen.
      const a=!!an; anpfiffCountdownAn=a; endstandNachlaufAn=a; figurenWartenAn=a; finaleEchtzeitAn=a&&lsLesen("finaleEchtzeit")!=="0";
      finaleSchalterAnzeige(); tempoAnzeigeAktualisieren();
      return {anpfiffCountdown:a, finaleEchtzeit:finaleEchtzeitAn, endstandNachlauf:a, figurenWarten:a};
    },
    // Fuer scripts/lib/arena-anpfiff.mjs (warteAufAnpfiff): "laeuft und erster Tick ist durch".
    anpfiffStatus:()=>({laeuft:running, countdown:!!anpfiffLauf, angepfiffen:anpfiffErfolgt,
      ticks:ticksSeitReset, done, stinger:stingerBisWand>0, stingerZahl, text:anpfiffLauf?(document.getElementById("anpfiffText")||{}).textContent||"":null}),
    anpfiffRitual:(d)=>{ const r=anpfiffRitualVon(d||disc); return r?JSON.parse(JSON.stringify(r)):null; },
    tempoStatus:()=>({speed, wirksam:wirksamesTempo(), finaleAktiv, finaleAbgewaehlt, finaleEchtzeitAn,
      drosselt:finaleDrosseltJetzt(), anzeige:(document.getElementById("spd")||{}).textContent||""}),
    // finaleProbe(z): reine Bedingung fuer einen gegebenen Zustand (Felder wie
    // finaleZustandLive(), fehlende aus dem Live-Zustand ergaenzt); ohne Argument der
    // Live-Zustand samt Ergebnis. Schreibt nichts.
    finaleProbe:(z)=>{
      const live=finaleZustandLive();
      const zz=z?{...(live||{}),...z}:live;
      return {zustand:zz, bedingung:finaleBedingungAus(zz)};
    },
    // finaleRiegelProbe([b0,b1,...]): schickt eine Folge von Bedingungs-Ergebnissen durch
    // DIESELBE Riegel-Funktion wie loop() (finaleSchritt) und gibt den Riegelstand nach jedem
    // Schritt zurueck -- Nachweis der Hysterese ohne ein passend knappes Spiel abwarten zu
    // muessen. Stellt den vorherigen Riegelstand danach wieder her.
    finaleRiegelProbe:(folge)=>{
      const vorher=finaleAktiv; finaleAktiv=false;
      try{ return (folge||[]).map(b=>{ finaleSchritt(!!b); return finaleAktiv; }); }
      finally{ finaleAktiv=vorher; }
    },
    endstandNachlaufStatus:()=>({aktiv:!!endstandNachlauf, nachlaufMs:ENDSTAND_NACHLAUF_MS,
      seitMs:endstandNachlauf?endstandNachlauf.seitMs:null, jetztMs:jetztMs()}),
    // STAFFEL "MARKE UND ZUG" (Paket O2, 04.10.) — QA-SCHALTER nach dem Muster
    // sandsackVorschau(): der EINZIGE Weg, `staffelMarkeZug.aktiv` einzuschalten. Ein echtes
    // Spiel laeuft ohne ihn exakt wie vorher (Isolationsnachweis s. Kopfkommentar bei
    // STAFFEL_MARKE). staffelMarkeZug(true,{modus,fliegMax}) schaltet ein, (false) aus.
    // `modus`: "ki" (Standard, Automatik Stufe 1), "kader", "normal", "angreifen",
    // "absichern", "zufall". Wirkt ab dem naechsten Rennaufbau (bauSpurt).
    staffelMarkeZug:(an,opt)=>{
      const o=opt||{};
      staffelMarkeZug=an
        ?{aktiv:true, modus:o.modus||"ki", fliegMax:o.fliegMax!=null?+o.fliegMax:0.24}
        :{aktiv:false, modus:"ki", fliegMax:0.24};
      return {...staffelMarkeZug};
    },
    // STAFFEL O7 "EINGESPIELTE PAARE" — MESS-SONDE (11.10.), s. staffelPaarSondeSetzen(). Ein
    // echtes Spiel ruft das nie; der Bonus kommt dort ausschliesslich ueber die Aufstellung.
    // staffelPaarSonde({modus:"zufall"|"alle"|"stufe", spiele, stufen}) schaltet ein,
    // staffelPaarSonde(null) aus. Wirkt ab dem naechsten Rennaufbau (bauSpurt).
    staffelPaarSonde:(opt)=>{
      staffelPaarSonde=opt&&typeof opt==="object"
        ?{modus:opt.modus||"zufall", spiele:opt.spiele!=null?+opt.spiele:null,
          stufen:Array.isArray(opt.stufen)?opt.stufen.map(Number):null}
        :null;
      return staffelPaarSonde?{...staffelPaarSonde}:null;
    },
    // Je Laeufer einer Staffel die O7-Felder — welcher Bonus aus Aufstellung/Sonde anlag, welcher
    // Geber erwartet war und was im Wechsel davon tatsaechlich wirkte (`wirkung` = Summand auf Q,
    // `gedaempft` = engere Streuung). Mit `saat`: baut und faehrt EIN Rennen stumm (derselbe
    // M.bau()/M.lauf()-Pfad wie spieleBahn()) und stellt den vorherigen Zustand danach wieder her;
    // ohne `saat`: liest das gerade gebaute/laufende Rennen. Fuer scripts/verify-staffel-o7-
    // eingespielte-paare-paket-11-10.mjs. Kein eigener rr()-Zug, kein Eingriff in die Simulation.
    staffelPaarProbe:(saat)=>{
      const lesen=()=>LAEUFER.map(u=>({n:u.n, seite:u.seite, bein:u.bein,
        bonus:u.wechselPaarBonus??null, geber:u.wechselPaarGeber??null,
        eingespielt:u.wechselPaarEingespielt??null, wirkung:u.wechselPaarWirkung??null,
        gedaempft:!!u.wechselPaarGedaempft, gewinn:u.wechselGewinn??null, marke:u.marke??null,
        etappe:u.etappenZeit??null, wechselKonto:+(u.wechselKonto||0).toFixed(6)}));
      if(saat==null)return BA().staffel?lesen():null;
      const M=MOTOREN.staffel; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      stumm=true;
      try{ M.bau(saat); M.lauf(); return lesen(); }
      finally{ stumm=false; M.zurueck(g); }
    },
    // TIME-TRIAL J2 AMPEL-SONDE (04.10.): faehrt n Rennen je Paarung stumm und spielt danach
    // die Ampel-Logik aus updateHudBahn() in ECHTER Zeitreihenfolge nach (Messpunkt-Ereignis
    // bei startT+mp[k], Zieleinlauf bei fertig — der Hot Seat ist zu jedem Zeitpunkt der
    // Schnellste unter den bis dahin Angekommenen). Zaehlt Kipppunkte (Farbwechsel) und Hot-
    // Seat-Wechsel je Rennen. Reine Diagnose, kein Eingriff in die Rennen.
    ttAmpelProbe:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN["time-trial"], gesichert=M.sichern(), kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN;
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const rennen=[];
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);
            M.bau(saat0+i*schritt); M.lauf();
            const P=BA().ampelPunkte||[], ev=[];
            for(const u of LAEUFER){
              (u.mp||[]).forEach((t,k)=>{ if(t!=null)ev.push({t:(u.startT||0)+t,art:"mp",u,k}); });
              if(u.fertig!=null)ev.push({t:u.fertig,art:"ziel",u});
            }
            ev.sort((a,b)=>a.t-b.t||(a.art==="ziel"?-1:1));
            const fertig=[], farbe=new Map(); let kipp=0, hsWechsel=0, hsId=null;
            for(const e of ev){
              if(e.art==="ziel"){ fertig.push(e.u);
                const hs=fertig.reduce((b,x)=>!b||bahnZeit(x)<bahnZeit(b)?x:b,null);
                if(hsId!=null&&hs.id!==hsId)hsWechsel++; hsId=hs.id; continue; }
              const hs=fertig.reduce((b,x)=>!b||bahnZeit(x)<bahnZeit(b)?x:b,null);
              let ref=null;
              if(hs&&hs!==e.u&&hs.mp&&hs.mp[e.k]!=null)ref=hs.mp[e.k];
              else for(const x of LAEUFER){ if(x===e.u||!x.mp||x.mp[e.k]==null||(x.startT||0)+x.mp[e.k]>e.t)continue; if(ref==null||x.mp[e.k]<ref)ref=x.mp[e.k]; }
              if(ref==null)continue;
              const f=e.u.mp[e.k]<ref?"gruen":"rot", vorher=farbe.get(e.u.id);
              if(vorher&&vorher!==f)kipp++;
              farbe.set(e.u.id,f);
            }
            rennen.push({label:v?v.label:null, kipppunkte:kipp, hotSeatWechsel:hsWechsel, messpunkte:ev.filter(e=>e.art==="mp").length, P:P.length});
          }
        }
      } finally {
        MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
    // SPURT "DIE SAEULE MUSS LAUFEN" (Paket S-N1+S-N2, 04.10.) — QA-SCHALTER, Muster wie
    // staffelMarkeZug() oben. spurtSaeule(true) = freigegebenes Paket (Joker + Kriechen),
    // spurtSaeule(true,{joker:false}) bzw. {kriechen:false} fuer die Einzelmessung,
    // spurtSaeule(false) aus. Wirkt ab dem naechsten Rennaufbau.
    spurtSaeule:(an,opt)=>{
      const o=opt||{};
      spurtSaeule=an
        ?{aktiv:true, joker:o.joker!==false, kriechen:o.kriechen!==false}
        :{aktiv:false, joker:true, kriechen:true};
      return {...spurtSaeule};
    },
    // SZENEN-SONDE (Spurt-Konzept 4.1/4.2): je Rennen in 1/60-Ticks — derselbe Takt wie
    // MOTOREN.spurt.lauf(), also dieselben Rennen wie disziplinProbe — Stillstand (Anteil der
    // Laeuferzeit mit Tempo 0), Saeulenzeit (Anteil der Rennzeit, in der mindestens das halbe
    // Feld an EINER Station steht), Rest-Puste im Ziel, Einbrueche, Renndauer und wo
    // gejokert wurde. Reine Diagnose mit dem gerade gesetzten Schalterstand.
    spurtSzenenProbe:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.spurt, gesichert=M.sichern(), kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN;
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const rennen=[];
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);
            M.bau(saat0+i*schritt);
            const H=HUERDEN_N(), feld=LAEUFER.length;
            let laeuferT=0, stehT=0, saeuleT=0, g=0, einbr=0;
            const warLeer=new Map(LAEUFER.map(u=>[u.id,false]));
            while(!done&&g<bahnMaxT()){
              stepSpurt(1/60); g+=1/60;
              const anStation=new Array(H.length).fill(0);
              for(const u of LAEUFER){
                if(u.fertig!=null)continue;
                laeuferT+=1/60;
                if(!(u.v>0)){ stehT+=1/60;
                  const k=H.findIndex(h=>Math.abs(u.pos-h)<0.02); if(k>=0)anStation[k]++; }
                if(u.leer&&!warLeer.get(u.id))einbr++;
                warLeer.set(u.id,!!u.leer);
              }
              if(Math.max(0,...anStation)*2>=feld)saeuleT+=1/60;
            }
            const joker={}; for(const u of LAEUFER)if(u.jokerIdx!=null){ joker[u.jokerIdx]=(joker[u.jokerIdx]||0)+1; }
            rennen.push({label:v?v.label:null, dauer:+rennT.toFixed(3),
              stillstand:laeuferT?+(stehT/laeuferT).toFixed(4):0,
              saeule:rennT?+(saeuleT/rennT).toFixed(4):0,
              restPuste:+(LAEUFER.reduce((s,u)=>s+(u.reserveMax?u.reserve/u.reserveMax:0),0)/feld).toFixed(4),
              einbrueche:einbr, stuerze:LAEUFER.reduce((s,u)=>s+(u.gestolpert||0),0), joker});
          }
        }
      } finally {
        MUTATOREN=mutatorenVorher; M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
    // BREAK-EVEN-SONDE (Konzept 5.2/7.4): faehrt fuer jeden Laeufer der echten Kader (nach
    // M.bau, also mit Slot/Form/Trait-Werten) SEIN Bein isoliert dreimal — Normal, Angreifen,
    // Absichern — mit genau der tempoVon()-Formel des Rennens, ohne Wechsel und ohne rr().
    // `gewinnAngriff` > 0 heisst: der Angriff traegt (schneller als Normal). Reine Diagnose;
    // rennT/LAEUFER/Kader werden vollstaendig wiederhergestellt.
    staffelZugProbe:(opt)=>{
      const o=opt||{}, n=o.n||8, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.staffel, gesichert=M.sichern(), kaderVorher={SQUAD,OPP};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const zeilen=[];
      const beinZeit=(u0,haltung)=>{
        const u={...u0, haltung, pos:u0.beinVon, startT:0, stolper:0, huerde:0, kraft:0,
          leer:false, imSchatten:false, wechsel:0};
        const dt=1/60, strecke=W-170; let t=0; rennT=0;
        while(t<30){
          rennT+=dt; t+=dt;
          const sch=tempoVon(u)*dt/strecke;
          if(u.pos+sch>=u.beinBis){ t-=dt*(1-(u.beinBis-u.pos)/sch); break; }
          u.pos+=sch;
        }
        return t;
      };
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            M.bau(saat0+i*schritt);
            for(const u of LAEUFER){
              const tn=beinZeit(u,null), ta=beinZeit(u,"angreifen"), ts=beinZeit(u,"absichern");
              zeilen.push({label:v?v.label:null, n:u.n, bein:u.bein, pers:u.pers,
                traeger:+staffelTraeger(u).toFixed(1), stehen:u.STEHEN,
                normal:+tn.toFixed(4), angreifen:+ta.toFixed(4), absichern:+ts.toFixed(4),
                gewinnAngriff:+(tn-ta).toFixed(4)});
            }
          }
        }
      } finally {
        M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return zeilen;
    },
    // RENN-STATISTIK (Konzept 5.3/7.3): je Rennen Sieger, Zielabstand, Patzer, Angriffe
    // getragen/eingebrochen, Fuehrungswechsel ueber die Strecke (wer erreicht jeden
    // Fortschritt 1..99 % zuerst, aus fortschrittVerlauf) und die vergebenen Haltungen —
    // mit dem GERADE gesetzten Schalterstand. Dieselbe Saatfolge wie disziplinProbe, damit
    // "Sieger kippt" zwischen zwei Schalterstaenden je Rennen vergleichbar ist.
    staffelRennStatistik:(opt)=>{
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const M=MOTOREN.staffel, gesichert=M.sichern(), kaderVorher={SQUAD,OPP};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[null];
      const art=BAHN_ART.staffel, altJeSeite=art.jeSeite;
      if(o.jeSeite)art.jeSeite=o.jeSeite;
      const rennen=[], mutatorenVorher=MUTATOREN;
      try{
        if(M.vorher)M.vorher();
        for(const v of familie){
          if(v){ SQUAD=mitKit(v.heim); OPP=mitKit(v.gast); neuPersBerechnen(); }
          for(let i=0;i<n;i++){
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=zieheMutatorenWieSpiel(20260823+i*15485863);   // wie disziplinProbe "je-spiel"
            M.bau(saat0+i*schritt); M.lauf();
            const z=[0,1].map(s=>{ const u=LAEUFER.find(x=>x.seite===s&&x.fertig!=null); return u?u.fertig:null; });
            const zeitBei=(s,p)=>{ const b=fortschrittVerlauf[s]; const k=b.findIndex(pt=>pt.p>=p); return k<0?Infinity:b[k].t; };
            let fw=0, vorn=null;
            for(let k=1;k<=99;k++){
              const t0=zeitBei(0,k/100), t1=zeitBei(1,k/100);
              if(t0===t1)continue;
              const f=t0<t1?0:1; if(vorn!=null&&f!==vorn)fw++; vorn=f;
            }
            const zaehl=(feld,wert)=>LAEUFER.filter(u=>u[feld]===wert).length;
            rennen.push({label:v?v.label:null, saat:saat0+i*schritt,
              sieger:z[0]==null?1:z[1]==null?0:(z[0]<=z[1]?0:1),
              abstand:z[0]!=null&&z[1]!=null?+Math.abs(z[0]-z[1]).toFixed(4):null,
              patzer:LAEUFER.reduce((s,u)=>s+(u.gestolpert||0),0),
              getragen:zaehl("zugErgebnis","getragen"), eingebrochen:zaehl("zugErgebnis","eingebrochen"),
              fuehrungswechsel:fw,
              bein:{angreifen:zaehl("haltung","angreifen"), absichern:zaehl("haltung","absichern"), normal:zaehl("haltung","normal")},
              marke:{angreifen:zaehl("marke","angreifen"), absichern:zaehl("marke","absichern"), normal:zaehl("marke","normal")},
              gewinnSumme:+LAEUFER.reduce((s,u)=>s+(u.wechselGewinn||0),0).toFixed(4)});
          }
        }
      } finally {
        art.jeSeite=altJeSeite; MUTATOREN=mutatorenVorher;
        M.zurueck(gesichert); zieheFormkarten(20260823);
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen();
      }
      return rennen;
    },
    // SANDSACK-FINALE-VORSCHAU (Paket 2, 04.10., Task #58): schaltet die reine
    // Anzeige-Szene aus zeichneSandsackBuehne()/stepSandsackVorschau() ein/aus -- s. deren
    // ausfuehrlichen Gate-Kommentar oben. Braucht ein bereits gebautes Gewichtheben-Duell
    // (LASTEN_FINALE wird von baueSandsackFinale() automatisch mitgefuellt, sobald die
    // Buehne gebaut ist -- also nach setDisc("gewichtheben") + dem ueblichen Spielaufbau,
    // genau wie bei jeder anderen Disziplin-Sonde hier). sandsackVorschau(false) schaltet
    // zurueck auf den normalen stepHeben()/zeichneHeben()-Pfad. Reine Anzeige: liest nur
    // bereits vorhandene Felder, schreibt ausschliesslich neue viz*-Felder, kein rr().
    sandsackVorschau:(an,vorspulenSekunden)=>{
      // Review-Auflage PR #1150: dasselbe Start/Stop-Flaggen-Muster wie hebenPublikumAn
      // (s. bodenBuehne() oben) -- sonst liefe bei interaktivem Ausschalten+Disziplinwechsel
      // der Publikums-Ton im Hintergrund weiter, und eine erneute Aktivierung starte ihn
      // nicht neu, weil die Flagge faelschlich `true` bliebe. Im echten Spiel unerreichbar
      // (das Gate verhindert jeden Aufruf ausserhalb dieser QA-Funktion), aber fuer
      // interaktive Devtools-Nutzung sauber.
      if(an===false){
        sandsackVorschauAktiv=false; SANDSACK_SZENE=null;
        if(sandsackSzenePublikumAn){ tonLoopStop(); sandsackSzenePublikumAn=false; }
        return {aktiv:false};
      }
      sandsackVorschauAktiv=true;
      // `running` erzwingen: das normale Gewichtheben-Duell ist zu diesem Zeitpunkt oft
      // laengst `done` (running=false, s. die Spielende-Stelle oben) -- ohne diese Zeile
      // riefe loop() stepSim()/buehnenBewegung() gar nicht mehr auf, und die Vorschau-Uhr
      // staende fuer immer still. stepBuehne() ruft buehnenBewegung() bewusst AUCH nach
      // `done` weiter auf (s. deren eigener "N-Fix"-Kommentar) -- das hier nutzt genau das.
      // Reine Anzeige-Zustandsaenderung, kein Einfluss auf eine bereits abgeschlossene
      // Messung/Wertung.
      running=true;
      const szene=sandsackSzeneBauen();
      // VORSPULEN (optional, fuer Playwright-Screenshots/QA): ruft stepSandsackVorschau()
      // direkt in 1/60-Schritten vor, statt auf echte Sim-Frames zu warten -- derselbe
      // Vorteil, den buehneReihenfolge()/calloutProbe() oben mit direkten Aufrufen statt
      // Warten auf ein organisches Ereignis haben. Reine Anzeige, kein rr(), kein Einfluss
      // auf LASTEN_FINALE/eine Messung.
      if(vorspulenSekunden>0)for(let i=0;i<vorspulenSekunden*60;i++)stepSandsackVorschau(1/60);
      return {aktiv:true, bereit:!!szene,
        plan:szene?szene.seiten.map(s=>s.plan):null,
        gesamtDauer:szene?szene.seiten.map(s=>+s.gesamtDauer.toFixed(1)):null,
        t:sandsackSzeneT};
    },
    // SANDSACK-FINALE-VORSCHAU, ZEITPLAN-SONDE: der volle Trip-Zeitplan beider Seiten
    // (Station/Traeger/Start/Dauer/Rutscher/Pause/Uebergabe), ohne die Szene selbst zu
    // veraendern -- fuer Playwright/QA, um gezielt auf einen Rutscher-/Pause-/Uebergabe-
    // Moment vorzuspulen, statt blind zu raten. Reine Anzeige, liest nur SANDSACK_SZENE.
    sandsackVorschauZeitplan:()=>SANDSACK_SZENE?SANDSACK_SZENE.seiten.map(s=>({side:s.side,plan:s.plan,
      trips:s.trips.map(t=>({station:t.station.fableLabel,u:t.u.n,kg:t.kg,start:+t.start.toFixed(2),
        dauer:+t.dauer.toFixed(2),rutscher:t.rutscher,pause:t.pause,doppelt:t.doppelt,uebergabe:t.uebergabe}))})):null,
    // TRAGE-POSE-SONDE (Weg C Stufe 1, 05.10.): zeichnet EINE Figur in einer Trage-Pose auf
    // eine eigene, vergroesserte Leinwand und gibt sie als PNG-Data-URL zurueck — rein
    // diagnostisch wie renderProbe daneben (kein rr(), kein Spielzustand, kein Duell noetig).
    // Ruft exakt die Produktions-Zeichenfunktion zeichneSandsackTragePose() auf, die auch
    // die Vorschau-Szene benutzt. stufe 1..6; opts: {phase:"hin"|"pause"|"rutscher"|"leer",
    // pp, puste, schritt (Gehzyklus 0..1), t, skala, breite, hoehe, vor (+1/-1)}.
    sandsackTragePoseProbe:(name,stufe,opts)=>{
      const o=opts||{}, sk=o.skala||3, bw=o.breite||80, bh=o.hoehe||92;
      const c=document.createElement("canvas"); c.width=bw*sk; c.height=bh*sk;
      const g=c.getContext("2d"); g.imageSmoothingEnabled=false;
      g.fillStyle=o.hintergrund||"#181c24"; g.fillRect(0,0,c.width,c.height);
      g.scale(sk,sk);
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const vor=o.vor===-1?-1:1;
      const u={n:name,id:o.id||0,side:vor===1?0:1,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        vizAniPhase:o.schritt!=null?o.schritt:0.3};
      const fussY=bh-8, x=bw/2-vor*6;
      const Z=groesseFaktor(u.groesse)*hoehenKorrektur(u);
      g.strokeStyle="rgba(255,255,255,.25)"; g.lineWidth=1/sk;
      g.beginPath(); g.moveTo(0,fussY-19+(HEBEN_KOERPER_STD.unten-46)*Z+0.5); g.lineTo(bw,fussY-19+(HEBEN_KOERPER_STD.unten-46)*Z+0.5); g.stroke();
      const puste=o.puste!=null?o.puste:1;
      let kopf;
      if(o.phase==="leer"){
        zeichneSprite(g,{...u,vx:vor*5,vy:0,lunge:0,down:false,hop:0,vizOhneSchild:true},x,fussY-19);
        kopf={x,y:fussY-19-46*Z+HEBEN_KOERPER_STD.oben*Z};
      }else{
        kopf=zeichneSandsackTragePose(g,u,x,fussY,{vor,stufeIdx:(stufe||1)-1,puste,
          phase:o.phase||"hin",pp:o.pp||0,t:o.t||0});
      }
      if(o.ring!==false)sandsackVizPusteRing(kopf.x,kopf.y-10,puste,g);
      return c.toDataURL();
    },
    // MINI-DM 4-TEAM-FFA (docs/design/mini-dm-4-team-ffa-recherche-06-09.md) — eigenstaendige
    // Testschnittstelle, s. Kopfkommentar bei baueMiniDmFfaRunde/spieleMiniDmFfaEvent oben. Seit
    // der Mini-DM-Spielplan-Verankerung (14.09., `lib/battle/arena-headless-runner.ts`,
    // `runMiniDmFfaPodFixtures()`) PRAESENTATIONSZWECK-angebunden, bislang mit `platzJeTeam`
    // weggelassen (reine Eignungs-Auswahl). `platzJeTeam` (20.10., PR A der Mini-DM-Anbindung,
    // drittes/optionales Argument) laesst den Aufrufer die echte Manager-Aufstellung durchreichen.
    // `slotDef`/`optionen` (PR 2 des 6-PR-Plans, 21.10.): optionale vierte/fuenfte Argumente,
    // s. Kopfkommentar bei baueMiniDmFfaRunde()/spieleMiniDmFfaEvent(). Ohne sie unveraendert.
    miniDmFfaRunde:(vierSpieler,slotId,saat,slotDef)=>baueMiniDmFfaRunde(vierSpieler,slotId,saat,slotDef),
    miniDmFfaEvent:(vierTeams,saat,platzJeTeam,optionen)=>spieleMiniDmFfaEvent(vierTeams,saat,platzJeTeam,optionen),
    // `k` (PR 2, optional): liefert die Rollen-Ids/-Labels der k-spezifischen Tabelle statt
    // der alten festen Vier. Ohne `k` unveraendert.
    miniDmFfaRollen:(k)=>k!=null?mdffaRollenFuerK(k).rollen.slice():[...MINI_DM_FFA_ROLLEN],
    miniDmFfaRollenLabel:(k)=>(k!=null?(MINI_DM_FFA_SLOTS_JE_K[k]||[]):SLOTS_JE_DISC["mini-dm"]).map(r=>({id:r.id,label:r.label})),
    // Rohe Slot-Profile je Kadergroesse (2..6) -- fuer Messskripte/Cross-Checks gegen
    // `resolveSlotRolesForDiscipline("mini-dm","mini-dm",k)` (lib/lineups/matchday-slot-roles.ts).
    miniDmFfaSlotsJeK:()=>JSON.parse(JSON.stringify(MINI_DM_FFA_SLOTS_JE_K)),
    miniDmFfaLigapunkte:()=>[...MINI_DM_FFA_LIGAPUNKTE],
    miniDmFfaRundenpunkte:()=>[...MINI_DM_FFA_RUNDENPUNKTE],
    // FFA-ABNAHME (13.10.): Rangtreue- und Pp-Sonde auf dem gespielten Format, s. miniDmFfaSonde()/
    // miniDmFfaEinfluss(). `miniDmFfaParameter()` liest die Schlagwechsel-Parameter, mit einem
    // Objekt setzt es sie fuer eine Messung um (tief gemischt), mit "grund" stellt es sie auf
    // ARENA_ART["mini-dm"].ffa zurueck. Im Spielbetrieb ruft das niemand.
    miniDmFfaSonde:(kader,opt)=>miniDmFfaSonde(kader,opt),
    miniDmFfaEinfluss:(kader,opt)=>miniDmFfaEinfluss(kader,opt),
    // Tickertexte eines Takts (dieselbe Funktion wie die Rundenshow), `namen` je side.
    miniDmFfaTaktZeilen:(takt,namen)=>mdffaTaktZeilen(takt,(side)=>namen[side]),
    // KAMPF-ZIELWAHL (28.11., s. KZW_KONSTANTE) -- MESSHEBEL fuer TDM-Gefecht und Mini-DM-FFA: kampfRegel("alt"|"neu") setzt
    // die Regel ausdruecklich (vor dem Kader-Umschlag), null = Umschlag/Vorgabe; ein Objekt mischt Parameter in KZW (Messung).
    // Liefert den vorherigen Stand zurueck.
    kampfRegel:(r)=>{
      const vorher={explizit:KZW_EXPLIZIT, neu:kampfZwNeu(), kzw:JSON.parse(JSON.stringify(KZW))};
      if(r==="alt")KZW_EXPLIZIT=false;
      else if(r==="neu")KZW_EXPLIZIT=true;
      else if(r&&typeof r==="object"){
        const misch=(ziel,q)=>{for(const k in q){if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])){ziel[k]=ziel[k]||{};misch(ziel[k],q[k]);}else ziel[k]=q[k];}};
        misch(KZW,r);
      }
      else { KZW_EXPLIZIT=null; KZW=JSON.parse(JSON.stringify(KZW_KONSTANTE)); }
      return vorher;
    },
    // ZEITFAHREN-STRECKE (28.11., s. ZF_STRECKE_KONSTANTE) -- MESSHEBEL: zeitfahrenStrecke("alt"|"lang") setzt die Regel ausdruecklich
    // (vor dem Kader-Umschlag), ein Objekt {faktor, startAbstand} misst eine Variante der langen Strecke, null = Umschlag/Vorgabe.
    // Wirkt ab dem naechsten gebauten Rennen. Liefert den vorherigen Hebel (null = keiner) und die Konstanten zurueck.
    zeitfahrenStrecke:(r)=>{
      const vorher={explizit:ZF_STRECKE_EXPLIZIT?{...ZF_STRECKE_EXPLIZIT}:null, konstante:JSON.parse(JSON.stringify(ZF_STRECKE_KONSTANTE))};
      if(r==="alt")ZF_STRECKE_EXPLIZIT=ZF_STRECKE_KONSTANTE.alt;
      else if(r==="lang")ZF_STRECKE_EXPLIZIT=ZF_STRECKE_KONSTANTE.lang;
      else if(r&&typeof r==="object")ZF_STRECKE_EXPLIZIT={...ZF_STRECKE_KONSTANTE.lang,...r,regel:"lang"};
      else ZF_STRECKE_EXPLIZIT=null;
      return vorher;
    },
    // BUEHNE MEHR INHALT (29.11., s. BUEHNE_INHALT_BLOECKE) -- MESSHEBEL: buehneInhalt("alt"|"neu") fuer alle drei Disziplinen,
    // {showcase:"alt", wettessen:"neu", "speed-schach":"alt"} je Disziplin, null = Umschlag/Vorgabe "neu". Wirkt ab dem naechsten
    // gebauten Spiel. Liefert den vorherigen Hebel und die Regel je Disziplin zurueck.
    buehneInhalt:(r)=>{
      const vorher={explizit:BUEHNE_INHALT_EXPLIZIT==null?null:(typeof BUEHNE_INHALT_EXPLIZIT==="string"?BUEHNE_INHALT_EXPLIZIT:{...BUEHNE_INHALT_EXPLIZIT})};
      if(r==="alt"||r==="neu")BUEHNE_INHALT_EXPLIZIT=r;
      else if(r&&typeof r==="object")BUEHNE_INHALT_EXPLIZIT={...r};
      else BUEHNE_INHALT_EXPLIZIT=null;
      return vorher;
    },
    // DAUER NACH KADERGROESSE (30.11., s. DAUER_BLOECKE) -- MESSHEBEL: dauerBloecke("alt"|"neu"|null): "alt" = Stand vor dem 30.11.
    // (Bloecke wie BUEHNE_INHALT_BLOECKE bzw. ein Block), null = Umschlag/Vorgabe "neu". Wirkt ab dem naechsten gebauten Spiel.
    dauerBloecke:(r)=>{ const vorher=DAUER_EXPLIZIT; DAUER_EXPLIZIT=(r==="alt"||r==="neu"||r==="neu2")?r:null; return vorher; },
    // BEST OF 3 (01.12.): Messhebel `tdmSerie(true|false|null)` schaltet die TDM-Serie unabhaengig von der Dauer-Regel (null = Regel gilt); gibt den Stand davor zurueck.
    tdmSerieMax:(v)=>{ const vorher=TDM_SERIE_MAX; TDM_SERIE_MAX=(v===5||v===7)?v:null; return vorher; },
    tdmSerie:(v)=>{ const vorher=TDM_SERIE_EXPLIZIT; TDM_SERIE_EXPLIZIT=(v===true||v===false)?v:null; return vorher; },
    // BEST OF 3 (01.12.): Stand der laufenden/letzten TDM-Wiedergabe (Siege, Gefecht, Tafel, Uhr) -- fuer Tests und die Bildfolge.
    tdmReplayStand:()=>tdmReplay?{serie:!!tdmReplay.serie, gefechte:tdmReplay.serie?tdmReplay.serie.gefechte.length:1, idx:tdmReplay.idx, siege:tdmReplay.siege.slice(),
      ko:tdmReplay.vorKo.slice(), tafel:tdmReplay.tafel>0, t, dehnung:zeitFaktor(), done}:null,
    dauerStand:()=>({regel:dauerRegel(), tabelle:JSON.parse(JSON.stringify(dauerRegel()==='neu2'?DAUER_BLOECKE_NEU2:DAUER_BLOECKE))}),
    // SONDE (Tests, Doku): spielt ein Spiel der Disziplin wie MOTOREN[d].lauf() und liefert je Teilnehmer Runden, Summe und -- bei
    // Speed-Schach im Match -- Partien und Matchpunkte, dazu den Seitenstand (buehneStand()), die Sim-Zeit bis `done` und die Zahl
    // der Zwischenstand-Pausen. Rein lesend; der vorige Stand wird zurueckgesetzt.
    buehneInhaltSonde:(d,saat)=>{
      const M=MOTOREN[d]; if(!M||!BUEHNE_ART[d])return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const grenzen=buehneBlockGrenzen?buehneBlockGrenzen.size:0;
        let t=0, pausen=0, inPause=false; const grenze=buehneLaufGrenze(d);
        while(!done&&t<grenze){ stepBuehne(1/60); t+=1/60; const p=buehneT<buehneBlockPauseBis; if(p&&!inPause)pausen++; inPause=p; }
        const st=buehneStand();
        return {disziplin:d, bloecke:bnBloecke(BUEHNE_ART[d]), rundenN:BUEHNE_ART[d].rundenN, done, simT:+t.toFixed(3), grenzen, pausen,
          seiten:[st.a,st.b],
          teilnehmer:TEILNEHMER.map(u=>({n:u.n, seite:u.side, brett:u.brett??null, gezeigt:u.aktuell+1, runden:u.runden.length,
            summe:u.summe, rundenSumme:u.runden.reduce((a,r)=>a+(r?r.punkte:0),0),
            ...(u.partien?{partien:u.partien.map(p=>({...p})), matchPunkte:u.matchPunkte, vorteil:u.vorteil}:{}),
            ...(u.runden[0]&&u.runden[0].uhr!=null?{uhr:u.runden.map(r=>r.uhr)}:{}),
            ...(u.runden[0]&&u.runden[0].gang!=null?{gang:u.runden.map(r=>r.gang)}:{})}))};
      } finally { M.zurueck(g); }
    },
    // Live-Stand des laufenden Buehnen-Spiels (Sichtpruefung): Buehnenzeit, Pause, Zwischenstand-Einblendung.
    buehneLaufStand:()=>({t:buehneT, uhrAbzug:buehneUhrAbzug, anzeigeT:buehneAnzeigeT(), done, zeiger:buehneZeiger, laenge:buehneQueue.length,
      pause:buehneT<buehneBlockPauseBis, zwischenstand:buehneZwischenstand&&buehneT<buehneZwischenstand.bis?{...buehneZwischenstand}:null,
      grenzen:buehneBlockGrenzen?[...buehneBlockGrenzen.keys()]:[]}),
    // SPIELZEIT-REGEL (30.11., s. SPIELZEIT_KONSTANTE) -- MESSHEBEL: spielzeit("alt"|"kurz") setzt die Regel ausdruecklich (vor dem Kader-Umschlag),
    // ein Objekt ueberschreibt einzelne Felder der Regel "kurz" ({hockeyDauer, basketballDauer, hebenVersuche, hatzZwischenwellen, ...}), null =
    // Umschlag/Vorgabe "kurz". Wirkt ab dem naechsten gebauten Spiel. Liefert den vorherigen Hebel zurueck.
    spielzeit:(r)=>{
      const vorher={explizit:SPIELZEIT_EXPLIZIT?{...SPIELZEIT_EXPLIZIT}:null};
      if(r==="alt")SPIELZEIT_EXPLIZIT=SPIELZEIT_KONSTANTE.alt;
      else if(r==="kurz")SPIELZEIT_EXPLIZIT=SPIELZEIT_KONSTANTE.kurz;
      else if(r&&typeof r==="object"){ const k=SPIELZEIT_KONSTANTE.kurz;
        SPIELZEIT_EXPLIZIT={...k,...r,...(r.hk&&typeof r.hk==="object"?{hk:{...k.hk,...r.hk,wert:{...k.hk.wert,...(r.hk.wert||{})},twBasisJe:{...k.hk.twBasisJe,...(r.hk.twBasisJe||{})}}}:{})}; }
      else SPIELZEIT_EXPLIZIT=null;
      return vorher;
    },
    spielzeitStand:()=>({regel:{...spielzeitRegel()}, hockeyDauer:FELDSPIEL_ART.hockey.live.periodenDauer, basketballDauer:FELDSPIEL_ART.basketball.live.periodenDauer,
      hebenRundenN:BUEHNE_ART.gewichtheben.rundenN, hatzWellenDauer:HATZ_WELLEN_DAUER, hatzSpanne:HATZ_SPANNE}),
    buehneInhaltStand:()=>{
      const o={}; for(const d of Object.keys(BUEHNE_INHALT_UMSCHLAG))o[d]={regel:buehneInhaltRegel(d), bloecke:BUEHNE_ART[d].bloecke, rundenN:BUEHNE_ART[d].rundenN};
      return o;
    },
    // Die Regel, die ein jetzt gebautes Zeitfahren nehmen wuerde, und die des zuletzt gebauten Bahnrennens (Tests/HUD-Sonden).
    zeitfahrenStreckeStand:()=>({waehlt:{...zeitfahrenStreckeWaehlen()}, rennen:{...bahnZfStrecke}}),
    // TAKESHI-KURS (29.11., s. TK_KURS_KONSTANTE) -- MESSHEBEL: takeshiKurs("alt"|"lang") setzt die Regel ausdruecklich (vor dem
    // Kader-Umschlag), ein Objekt {faktor, fallen, pusteJeRennen, route, zonen, tuempel} misst eine Variante des langen Kurses, null =
    // Umschlag/Vorgabe. Wirkt ab dem naechsten gebauten Rennen. Liefert den vorherigen Hebel (null = keiner) und die Konstanten zurueck.
    takeshiKurs:(r)=>{
      const vorher={explizit:TK_KURS_EXPLIZIT?{...TK_KURS_EXPLIZIT}:null, konstante:JSON.parse(JSON.stringify(TK_KURS_KONSTANTE))};
      if(r==="alt")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.alt;
      else if(r==="lang")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.lang;
      else if(r==="weit")TK_KURS_EXPLIZIT=TK_KURS_KONSTANTE.weit;
      else if(r&&typeof r==="object")TK_KURS_EXPLIZIT={...(r.weltF?TK_KURS_KONSTANTE.weit:TK_KURS_KONSTANTE.lang),...r,regel:r.weltF?"weit":"lang"};
      else TK_KURS_EXPLIZIT=null;
      return vorher;
    },
    // Die Regel, die ein jetzt gebautes Takeshi-Rennen nehmen wuerde, und die des zuletzt gebauten Bahnrennens (Tests/HUD-Sonden),
    // dazu die Fallen-Anteile des Kurses, den ein jetzt gebautes Rennen nehmen wuerde.
    takeshiKursStand:()=>{ const w=takeshiKursWaehlen();
      return {waehlt:{...w}, rennen:{...bahnTkKurs},
        hindernisse:[...(w.faktor!==1?tkLangArt(w):BAHN_ART["takeshis-castle"]).hindernisse]}; },
    // DAUER-REGEL "neu2" (01.12.): Parameter der langen Runden und des Finales -- "grund" stellt sie zurueck, ein Objekt mischt sie tief (nur Messung).
    miniDmFfaLang:(neu)=>{
      if(neu==="grund")MDFFA_LANG=mdffaLangGrund();
      else if(neu&&typeof neu==="object")mdffaMischTief(MDFFA_LANG,neu);
      return JSON.parse(JSON.stringify(MDFFA_LANG));
    },
    miniDmFfaParameter:(neu)=>{
      if(neu==="grund")MDFFA=mdffaGrund();
      else if(neu&&typeof neu==="object"){
        const misch=(ziel,q)=>{for(const k in q){if(q[k]&&typeof q[k]==="object"&&!Array.isArray(q[k])){ziel[k]=ziel[k]||{};misch(ziel[k],q[k]);}else ziel[k]=q[k];}};
        misch(MDFFA,neu);
      }
      return JSON.parse(JSON.stringify(MDFFA));
    },
    zielansageLauf,
    // Zielansage, read-only: WER gerade angesagt ist und wie lange noch gesperrt ist
    // (Name statt roher id, damit sich ein Klick in der UI von aussen abnehmen laesst).
    kampfAnsage:()=>{ const z=kfZiel();
      return {ziel:z?{id:z.id,n:z.n,seite:z.side}:null, sperre:+KFOKUS_CD.toFixed(2),
        folgen:z?U.filter(a=>!a.down&&a.side===0&&a.tgt===z).length:0}; },
    namenVon:(dId)=>{const M=MOTOREN[dId]; if(!M)return []; const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337); const namen=M.namen(); M.zurueck(g); return namen;},
    // STARTREIHENFOLGE-SONDE (Paket 1, 30.09., E-F1/S-F1): zerlegt `buehneQueue` in
    // zusammenhaengende BESUCHE (ein Besuch = eine ununterbrochene Folge von Enthuellungen
    // desselben Teilnehmers bzw. -- bei Eiskunstlauf -- desselben Paares, dasselbe Prinzip
    // wie kuerBesuchsliste() weiter oben) und gibt sie in genau der Reihenfolge zurueck, in
    // der `bauBuehne()` sie angelegt hat. Ohne E-F1 hat jeder Teilnehmer GENAU EINEN Besuch
    // (die schlichte "Startreihenfolge nach Eignung"); mit E-F1 hat ein Eiskunstlauf-Paar zwei
    // (Kurzprogramm, dann die neu geordnete Kuer) -- genau das macht diese Sonde sichtbar.
    // Showcase hatte hier bis zum 14.10. mit dem gleichnamigen S-F1 ebenfalls zwei Besuche je
    // Act (Casting, dann die neu geordnete Show); S-F1 ist seither gestrichen (s. Kommentar im
    // `art.showcase`-Zweig von bauBuehne()), Showcase liefert also wieder genau einen Besuch
    // je Act. Reine Diagnose fuer die Playwright-Abnahme
    // (verify-buehne-startreihenfolge-paket1-...mjs), dasselbe Sicher/Bauen/Zuruecksetzen-
    // Muster wie namenVon direkt darueber, kein rr(), kein Gameplay-Zugriff, keine Wirkung auf
    // einen laufenden Spielstand.
    buehneReihenfolge:(dId,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[dId])return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat||1337);
      const besuche=[]; let i=0;
      while(i<buehneQueue.length){
        const u=buehneQueue[i];
        if(!u){ i++; continue; }
        const partner=u.duettN?TEILNEHMER.find(x=>x.side===u.side&&x.n===u.duettN):null;
        const mitglieder=partner?[u,partner]:[u];
        const ids=new Set(mitglieder.map(x=>x.id));
        let j=i; while(j<buehneQueue.length && buehneQueue[j] && ids.has(buehneQueue[j].id))j++;
        besuche.push({
          namen:mitglieder.map(x=>x.n), seite:u.side,
          eig:Math.round(mitglieder.reduce((s,x)=>s+(x.eig||0),0)/mitglieder.length*100)/100,
          laenge:j-i
        });
        i=j;
      }
      M.zurueck(g);
      return besuche;
    },
    // AUFGABE-1-ABNAHME: reine Diagnose (kein Gameplay-Zugriff) — die Sub-Skill-Werte
    // (u.AUFBAU/SCHUSS_NAH/SCHUSS_FERN/...) einer frisch gebauten Feldspiel-Aufstellung,
    // damit sich von aussen pruefen laesst, dass SCHUSS_NAH/SCHUSS_FERN tatsaechlich
    // unterschiedliche Werte je Spieler tragen (nicht degeneriert auf denselben Wert),
    // ohne Boxscore-Rauschen ueber viele Simulationen zu brauchen. Selbes Sicher/Zurueck-
    // Muster wie namenVon direkt darueber.
    feldspielSubskills:(dId)=>{
      if(typeof FELDSPIEL_ART==="undefined"||!FELDSPIEL_ART[dId])return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337);
      const keys=Object.keys(FELDSPIEL_ART[dId].rezept||{});
      const out=[...FSTEAM[0],...FSTEAM[1]].map(u=>{
        const o={n:u.n,side:u.side}; for(const k of keys)o[k]=u[k]; return o;
      });
      M.zurueck(g);
      return out;
    },
    // u.WUCHT-VERTEILUNG (Bahn Paket 2, 02.10., Isolationspruefung fuer die rezept.WUCHT-
    // Kalibrierung): Median/Spanne des berechneten Sub-Skills ueber eine Aufstellung, reine
    // Diagnose, dasselbe Sichern/Bauen/Zuruecksetzen-Muster wie feldspielSubskills direkt
    // darueber. Gebraucht, weil `tackleAb` (s. BAHN_ART["takeshis-castle"]) gegen genau
    // diesen Median kalibriert ist ("liegt nach mengeAusEignung im Median bei 43") -- eine
    // Rezept-Aenderung, die den Median spuerbar verschiebt, verschiebt auch die Tackle-Quote,
    // ohne dass tackleAb selbst angefasst wurde.
    takeshiWuchtDiag:()=>{
      const dId="takeshis-castle";
      const M=MOTOREN[dId]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher(); M.bau(1337);
      const werte=LAEUFER.map(u=>u.WUCHT).filter(v=>v!=null).sort((a,b)=>a-b);
      M.zurueck(g);
      if(!werte.length)return null;
      const mitte=Math.floor(werte.length/2);
      const median=werte.length%2?werte[mitte]:(werte[mitte-1]+werte[mitte])/2;
      return {median:Math.round(median*10)/10, min:werte[0], max:werte[werte.length-1], n:werte.length};
    },
    // BATTLE-MODE PR5 — „EIN SPIEL, EIN ERGEBNIS" (Plan, Abschnitt 3.3a). Bisher gab es fuer
    // Feldspiel-Disziplinen keinen sauberen einzelnen Aufruf, der einmal simuliert und ein
    // Endergebnis zurueckgibt — nur Diagnose-Werkzeuge (diagPositionen, feldspielSubskills)
    // und die Serien-Messung (boxscoreSerie). Additiv, gleiches Sichern/Zurueck-Muster wie
    // namenVon()/feldspielSubskills() direkt darueber: MOTOREN[fd] snapshotten, mit dem
    // uebergebenen Seed neu aufbauen, still simulieren (M.lauf() = MOTORENs eigenes stilles
    // stepFeldspiel()-Budget, kein Rendering), Boxscore lesen, Zustand zurueckspielen.
    //
    // PUNKTESTAND JE SEITE: der Boxscore-Wert (M.wert(), „Punkte zaehlen voll, Rebounds/
    // Steals/Blocks etwas weniger, Ballverlust zieht ab") ist eine abgeleitete Kennzahl je
    // SPIELER, kein Punktestand je TEAM-SEITE. Den Punktestand traegt bereits eine eigene,
    // bisher nicht nach aussen gegebene Variable: `fsPunkte` (oben deklariert, Z. ~3426;
    // stepFeldspiel() zaehlt dort bei jedem Korb fuer die jeweilige `side` mit, s. z.B.
    // `fsPunkte[amBall]+=pkt` / `fsPunkte[schuetze.side]+=1`). Sie wird von M.sichern()/
    // M.zurueck() schon mitgefuehrt (Snapshot-Sicherheit gegen Verschmutzung), aber von
    // keinem MOTOREN[fd].wert() bisher gelesen. Hier wird sie nur GELESEN und in ein neues
    // Feld `seiten` kopiert — dieselbe Zaehlung, kein Eingriff in stepFeldspiel()/die
    // Trefferchancen-Zonen selbst.
    //
    // `torwart` (Hockey-Produktivierung, docs/design/hockey-produktivierung.md): dieselbe
    // Kennzeichnung, die `feldspielProbe()` (weiter unten, Fable-Recherche 3.1/1.1) schon lange
    // fuer die Feldspieler-only-Rangtreue mitgibt — NUR angehaengt, wenn `true`
    // (`...(u.torwart?{torwart:true}:{})`), damit jede Feldspiel-Disziplin ausser Hockey
    // (`u.torwart` dort immer `false`, s. `bestimmeTorwaerter()`) einen BYTE-IDENTISCHEN
    // Boxscore-Eintrag wie vor dieser Aenderung bekommt. Grund: Hockeys Torwart hat eine
    // STRUKTURELL ANDERE Wertverteilung als seine Feldspieler (gemessen, s.
    // scripts/ziehe-hockey-pps-referenz.ts Rollen-Diagnose) — ohne dieses Feld koennte
    // `computeIndividualBoxscorePpsFromFixtureResults()` (lib/resolve/battle-mode-arena-team-
    // points.ts) die beiden Rollen nicht getrennt gegen ihre je eigene Referenz normieren.
    // P4-MESSSCHALTER: "echt" = Einsatzlisten-Szenario je Seite statt Ersatzkarte (s.
    // zieheFormSzenarioEcht()), "ersatz" = Spielverhalten. Liefert den vorherigen Modus.
    formModusMessung:(m)=>{const v=FORM_MESS_MODUS; FORM_MESS_MODUS=m==="echt"?"echt":"ersatz";
      if(FORM_MESS_MODUS==="ersatz")FORM_MESS=null; return v;},
    spieleFeldspiel:(fd,saat)=>{
      if(typeof FELDSPIEL_ART==="undefined"||!FELDSPIEL_ART[fd])return null;
      const M=MOTOREN[fd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const torwartNamen=new Set([...FSTEAM[0],...FSTEAM[1]].filter(u=>u.torwart).map(u=>u.n));
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0,...(torwartNamen.has(n)?{torwart:true}:{})}));
      // HOCKEY-SHOOTOUT (29.11.): der Stand im gewaehlten Mass (Team-Score = Tore, Solo-Duelle = gewonnene Duelle).
      const seiten=HS?hsSeiten():(BD?bdSeiten():(GF?gfSeiten():[fsPunkte[0],fsPunkte[1]]));
      const hsInfo=HS?{hockeyModus:"shootout",wertungsModus:HS.wertung,tore:[HS.tore[0],HS.tore[1]]}
        :BD?{basketballFormat:"dreier",wertungsModus:BD.wertung,punkte:[BD.punkte[0],BD.punkte[1]]}
        :GF?{footballFormat:"goalline",wertungsModus:GF.wertung,touchdowns:[GF.td[0],GF.td[1]]}:null;
      // "SPIEL DES TAGES" (Task #31 Paket 1, Klasse A, s. Kommentar bei
      // berechneFeldspielMomente() oben): VOR M.zurueck(), das `fsZuege` auf den Stand vor
      // diesem Aufruf zuruecksetzt -- die Nachlese muss das Protokoll DIESES Laufs lesen.
      const momente=berechneFeldspielMomente(fsZuege.slice(0,fsZeiger),seiten);
      M.zurueck(g);
      return hsInfo?{disziplin:fd, seiten, boxscore, momente, ...hsInfo}:{disziplin:fd, seiten, boxscore, momente};
    },
    // BATTLEFIELD-DOMINATION-PROBE: dasselbe "ein Spiel, ein Ergebnis"-Muster wie
    // spieleFeldspiel() direkt darueber, hier fuer den Kontrollpunkt-Sieg (ARENA_DOMINATION).
    // Liefert null fuer jede Disziplin ohne Domination-Konfiguration (aktuell alle ausser
    // battlefield) -- reine Diagnose/Kalibrierung, kein Gameplay-Zugriff, keine Aenderung an
    // MOTOREN[dId] noetig, weil KP bereits ueber sichern()/zurueck() mitgefuehrt wird (s. dort).
    // `o.jeSeite` (optional, 27.10.): Kadergroesse dieses einen Spiels (2..6), wie bei
    // disziplinProbe — ohne `o` exakt wie vorher.
    // BATTLEFIELD-POD (02.11.): vier Teams gleichzeitig im selben Kampf, s. bfPodLauf() &c.
    spieleBattlefieldPod,
    battlefieldPodSonde,
    battlefieldPodEinfluss,
    // MESS-SONDE fuer die Kalibrierung des Gefechts je Ort (wie miniDmFfaParameter): `neu` wird
    // tief in den Grundwert BF_FFA_GRUND gemischt, null/undefined setzt zurueck. Im Spielbetrieb
    // ruft das niemand, BFFFA ist dann immer gleich dem Grundwert.
    battlefieldPodParameter:(neu)=>{
      const misch=(a,b)=>{ for(const k in b){ if(b[k]&&typeof b[k]==="object"&&!Array.isArray(b[k])&&a[k]&&typeof a[k]==="object")misch(a[k],b[k]); else a[k]=b[k]; } return a; };
      BFFFA=neu?misch(bfffaGrund(),JSON.parse(JSON.stringify(neu))):bfffaGrund();
      return JSON.parse(JSON.stringify(BFFFA));
    },
    // Anzeige ohne Host (Standalone/Tests/Screenshots): dieselbe Form wie echterKader.battlefieldPod;
    // null schaltet zurueck aufs Duell. Baut neu auf, wenn Battlefield gerade gezeigt wird.
    // FORMAT-UMSCHALTER (17.11.): "orte3" (Standard, bit-identisch) | "domination5". Gilt fuer
    // headless Pod-Laeufe ohne eigenes `optionen.format` (Messskripte); gibt das aktive Format zurueck.
    battlefieldFormat:(f)=>{ if(f!=null)BF_POD_FORMAT=bfPodFormatPruefen(f); return BF_POD_FORMAT; },
    // Kalibrierung des Fuenf-Punkte-Formats (nur Messskripte): flache Felder und `plan` ueberschreiben,
    // `null` setzt auf BF_D5_GRUND zurueck.
    battlefieldD5:(neu)=>{
      if(neu===null)BF_D5=JSON.parse(JSON.stringify(BF_D5_GRUND));
      else if(neu&&typeof neu==="object")for(const [k,w] of Object.entries(neu)){
        if(k==="plan"&&w&&typeof w==="object")Object.assign(BF_D5.plan,w);
        else if(k in BF_D5&&typeof BF_D5[k]==="number")BF_D5[k]=Number(w);
      }
      return JSON.parse(JSON.stringify(BF_D5));
    },
    // Kalibrierung von "domination5frei" (nur Messskripte): flache Zahlen, `plan` und `rollen` ueberschreiben,
    // `null` setzt auf BF_D5F_GRUND zurueck.
    battlefieldD5frei:(neu)=>{
      if(neu===null)BF_D5F=JSON.parse(JSON.stringify(BF_D5F_GRUND));
      else if(neu&&typeof neu==="object")for(const [k,w] of Object.entries(neu)){
        if((k==="plan"||k==="rollen")&&w&&typeof w==="object")Object.assign(BF_D5F[k],w);
        else if(k==="eroeffnung")BF_D5F.eroeffnung=w&&typeof w==="object"?JSON.parse(JSON.stringify(w)):null;
        else if(k in BF_D5F&&typeof BF_D5F[k]==="number")BF_D5F[k]=Number(w);
      }
      return JSON.parse(JSON.stringify(BF_D5F));
    },
    battlefieldPodAnzeigen:(pod)=>{ bfPodAnzeigeVorgabe=pod||null; if(disc==="battlefield")reset(); return !!bfPodAnzeigeKontext(); },
    // Welche zwei Seiten die Vorstellung gerade zeigt (einlaufSeiten(), 18.11.) -- nur gelesen.
    einlaufSeitenProbe:()=>einlaufSeiten(),
    // Sichtpruefung 28.11.: Figurenpositionen des Pods (nur lesen, keine Rueckwirkung auf die Wertung).
    battlefieldFiguren:()=>U.map(u=>({n:u.n,side:u.side,x:+u.x.toFixed(1),y:+u.y.toFixed(1),down:!!u.down})),
    battlefieldPodStand:()=>bfPodAktiv()?{...bfPodPlatzierung(), namen:Array.from({length:KP.pod.N},(_,s)=>kampfTeamName(s)), t:+t.toFixed(2), done}:null,
    // TDM-GEFECHT (seit 11.11. der echte Wertungspfad, s. Kopfkommentar bei
    // TDM_GEFECHT_GRUND/tdmDuellRoster() oben) -- `tdmGefecht` selbst bleibt die reine
    // Rechenfunktion (auch von den Mess-/Kalibrierskripten direkt genutzt), `spieleTdmGefecht`
    // ist der Headless-Einstiegspunkt (s. arena-headless-runner.ts).
    tdmGefecht,
    tdmGefechtSonde,
    tdmGefechtEinfluss,
    tdmGefechtParameter,
    spieleTdmGefecht,
    spieleArenaDomination:(dId,saat,o)=>{
      const kf=dominationVon(dId); if(!kf)return null;
      const M=MOTOREN[dId]; if(!M)return null;
      const art=ARENA_ART[dId], altJeSeite=art?art.jeSeite:undefined;
      if(art&&o&&o.jeSeite)art.jeSeite=o.jeSeite;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{ M.bau(saat); M.lauf(); }
      catch(e){ if(art)art.jeSeite=altJeSeite; M.zurueck(g); throw e; }
      if(art)art.jeSeite=altJeSeite;
      // DREI ORTE + ROLLEN-DIAGNOSE (27.10.): `besitz` je Ort, und je Kaempfer seine Rolle
      // (slot) mit Zeit am Ort, Haltezeit, Eroberungsanteil (Summe der Balkenanteile, die er
      // beigetragen hat), abgeschlossenen Eroberungen, zurueckgedraengtem Gegnerfortschritt,
      // Ortswechseln und wie viele verschiedene Orte er angesteuert hat. Reine Diagnose.
      const ergebnis={disziplin:dId, dauer:+t.toFixed(2),
        punkte:KP.punkte.map(x=>+x.toFixed(1)), besitz:KP.orte.map(o=>o.besitz),
        sieger:dominationSieger(), ueberlebende:[live(0).length,live(1).length],
        kaempfer:U.map(u=>({name:u.n, side:u.side, slot:u.slot, eig:+(+u.eig).toFixed(2),
          amOrt:+(u.kpd?u.kpd.amOrt:0).toFixed(2), halte:+(u.kpd?u.kpd.halte:0).toFixed(2),
          erob:+(u.kpd?u.kpd.erob:0).toFixed(3), eroberungen:u.kpd?u.kpd.eroberungen:0,
          abwehr:+(u.kpd?u.kpd.abwehr:0).toFixed(3), wechsel:u.kpd?u.kpd.wechsel:0,
          orte:u.kpd?u.kpd.besucht.reduce((a,b)=>a+b,0):0, besucht:u.kpd?u.kpd.besucht.slice():[], ko:u.st.ko}))};
      M.zurueck(g);
      return ergebnis;
    },
    // GEWICHTHEBEN-PRODUKTIVIERUNG (S6, docs/design/gewichtheben-produktivierung.md): dasselbe
    // "ein Spiel, ein Ergebnis"-Muster wie spieleFeldspiel() direkt darueber, aber fuer die
    // BUEHNEN-DUELL-STRUKTUR des Hebens (baueHebenDuelle) statt des Ballbesitz-Feldspiels.
    //
    // WARUM EIN EIGENER EINSTIEGSPUNKT UND NICHT spieleFeldspiel() SELBST ERWEITERT:
    // spieleFeldspiel() prueft `FELDSPIEL_ART[fd]` (fuer Gewichtheben, eine BUEHNE_ART-Disziplin,
    // immer `undefined` -- daher liefert es fuer "gewichtheben" schon heute `null`, nie einen
    // falschen Wert) und liest den Punktestand aus `fsPunkte[0]/fsPunkte[1]` -- Feldspiel-
    // internem Zustand, den BUEHNE_ART-Disziplinen nie fuellen. Ein Umbau von spieleFeldspiel()
    // haette Basketballs bereits produktiven, getesteten Pfad angefasst (Regressionsrisiko) fuer
    // eine Struktur, die strukturell nichts mit Feldspiel teilt. Dieser Einstiegspunkt beruehrt
    // spieleFeldspiel() NICHT -- jede Zeile dort bleibt exakt wie sie war.
    //
    // GENERISCH UEBER `art.heben`, NICHT AUF "gewichtheben" HARDCODIERT: jede kuenftige
    // BUEHNE_ART-Disziplin mit `heben:true` (aktuell nur Gewichtheben) laeuft hier automatisch
    // mit, ohne eine zweite Kopie dieser Funktion.
    //
    // PUNKTESTAND JE SEITE: GEWONNENE DUELLE (0..jeSeite), exakt dieselbe Zaehlung wie
    // updateHudBuehne()s BB().heben-Zweig -- NICHT die Kilogrammsumme (die waere ein
    // Feldspiel-Punktestand-Analogon, aber IWF-Gewichtheben zaehlt gewonnene Zweikaempfe, s.
    // Motoren-Kommentar bei BUEHNE_ART.gewichtheben und den Team-kg-Tiebreak fuer den Fall eines
    // Duellgleichstands in battle-mode-arena-team-points.ts).
    //
    // `gesamtKg`: die kumulierte Zweikampf-Kilogrammsumme JE SEITE -- Grundlage fuer den
    // Gesamt-kg-Tiebreak bei einem Duellgleichstand (Fable-Empfehlung 9.1,
    // docs/design/gewichtheben-gameplay-fertig.md Abschnitt 4). Bewusst hier im Motor gebildet,
    // nicht in Node aus dem Boxscore nachgerechnet: TEILNEHMER traegt bereits `u.side` und
    // `u.summe` (= Zweikampf-kg, s. baueHebenDuelle) direkt aus derselben Simulation, ohne einen
    // zweiten, potenziell abweichenden Rechenweg ueber Node-seitigen Namensabgleich aufzubauen
    // (die Namenszuordnung in arena-headless-runner.ts dient einem anderen Zweck -- playerId je
    // Boxscore-Eintrag, nicht Team-Summen).
    spieleBuehneHeben:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      // KUEHNER VERSUCH, BOXSCORE-ANHANG: rein additiv, GENAU wie `torwart` fuer Hockey
      // oben im Feldspiel-Pendant (spieleFeldspiel-Boxscore) — nur angehaengt, wenn ein
      // Spieler ueberhaupt einen kuehnen Versuch hatte, und niemals Teil von `wert` selbst.
      // Ein Downstream-Verbraucher (Boxscore-Anzeige, kuenftige individuelle Auszeichnung)
      // kann das lesen, ohne dass es je in die Rangtreue-Messung (ArenaFixtureBoxscoreEintrag
      // .wert, s. battle-mode-arena-team-points.ts) einfliesst.
      const boxscore=namen.map(n=>{
        const teiln=TEILNEHMER.find(x=>x.n===n);
        return {name:n, wert:wert[n]??0,
          ...((teiln&&teiln.kuehneVersuche)?{kuehneVersuche:teiln.kuehneVersuche,
            kuehneErfolge:teiln.kuehneErfolge||0, kuehnVerletzt:teiln.kuehnVerletzt||0}:{})};
      });
      const duelle=(s)=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen).length;
      // TODO(Sandsack-Finale, Task #60): `seiten` zaehlt bewusst weiter NUR die sechs
      // Hantel-Duelle. Der 7. Mannschaftspunkt (baueSandsackFinale/spieleSandsackFinale)
      // darf hier erst einfliessen, wenn die eigene Kalibrierrunde (Task #60) Pp-Abweichung
      // <=25 (beide Stroeme) UND Team-Validitaet >=0,80 erreicht hat -- unabhaengiges Review
      // von PR #1139 hat das ausdruecklich als Bedingung vor jeder Verdrahtung festgehalten.
      // WEG C (BUEHNE_FLAGS.gewichthebenSandsack>=1): `seiten` sind die gewonnenen LAEUFE (0..3,
      // ungerade Zahl, kein Gleichstand), `gesamtKg` das abgelieferte Sandsack-Gewicht je Seite
      // (der kg-Tiebreak bei 3:3 kann in diesem Format nicht mehr eintreten). Bei Flag 0 liefert
      // dieser Zweig exakt das bisherige Ergebnis — SANDSACK_WEGC ist dann immer null.
      if(SANDSACK_WEGC){
        const wegc=SANDSACK_WEGC;
        // DIE SCHICHT (29.11., Flag 10 bzw. Umschlag `gewichthebenFormat:"schicht"`): EIN MASS -- Team-Score = Silo-kg je Seite, Solo-Duelle =
        // gewonnene Slot-Duelle; Gleichstand = Remis (kein Los, kein kg-Tiebreak). Dieselbe Funktion wie Kopf und Endstand (ghSchichtStand).
        if(SANDSACK_PAR_FILM){
          const st=ghSchichtStand(Infinity);
          M.zurueck(g);
          return {disziplin:bd, seiten:[st.a,st.b], boxscore, gewichthebenFormat:"schicht", wertungsModus:st.modus, kg:st.kg.slice(), sandsackWegC:wegc};
        }
        M.zurueck(g);
        return {disziplin:bd, seiten:wegc.seiten.slice(), boxscore, gesamtKg:wegc.abgeliefertKg.slice(), sandsackWegC:wegc};
      }
      // WERTUNGSMODUS (28.11.): im Team-Score zaehlt die Gesamt-kg-Summe (wmBuehneStand(), dieselbe Zahl wie Kopf/Banner).
      if(wmAnders(bd)){ const st=wmBuehneStand(); M.zurueck(g); return {disziplin:bd, seiten:[st.a,st.b], boxscore}; }
      const seiten=[duelle(0),duelle(1)];
      const gesamtKg=[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0));
      M.zurueck(g);
      // EIN MASS (0b, 28.11.): ein 3 : 3 der Duelle ist ein Remis -- die Arena zeigt es als UNENTSCHIEDEN, also bucht die
      // Wertung auch eins. Ohne `gesamtKg` faellt arenaTeamPointsForFixtureMitTiebreak() auf 2/1/0 zurueck. Rueckweg "alt".
      return einMassNeu()?{disziplin:bd, seiten, boxscore}:{disziplin:bd, seiten, boxscore, gesamtKg};
    },
    // SANDSACK-FINALE-SONDE (Paket 1, 03.10.): eigener Einstiegspunkt NEBEN
    // spieleBuehneHeben(), aus demselben Grund, den spieleBuehneHeben() selbst fuer
    // spieleFeldspiel() nennt (s. dort) — ein bereits produktiver, gemessener Pfad bleibt
    // unangefasst. `seiten`/`gesamtKg`/`boxscore[].wert` oben sind nach diesem Paket
    // UNVERAENDERT bit-identisch (Isolationsnachweis in der PR-Beschreibung); diese Sonde
    // liest ausschliesslich das additive LASTEN_FINALE-Objekt und die additiven
    // u.lastKg/u.lastSaecke/u.lastRutscher/u.lastPausen/u.lastDoppelt-Felder, nie `wert`.
    spieleSandsackFinale:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const finale=LASTEN_FINALE;
      // `eig` kommt additiv mit (dieselbe Eignung, die auch disziplinProbe() fuer die
      // normale rho-Abnahme liest, s. eigVon() dort) — die Team-Validitaetsmessung
      // (Rennzeit <-> Sigma Eignung) braucht sie, ohne die Slot-/Top-6-Auswahl ein zweites
      // Mal nachzubauen.
      const boxscore=TEILNEHMER.map(u=>({name:u.n, seite:u.side,
        eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0),
        lastKg:u.lastKg||0, lastSaecke:u.lastSaecke||0, lastRutscher:u.lastRutscher||0,
        lastPausen:u.lastPausen||0, lastDoppelt:u.lastDoppelt||0}));
      M.zurueck(g);
      return {disziplin:bd, finale, boxscore};
    },
    // NACHT-PAKET-SCHALTER (s. BUEHNE_FLAGS): setzt nur bekannte Schluessel mit Zahlenwert,
    // gibt den Stand zurueck; ohne Argument nur lesen. Gleiche Schnittstelle wie auf den
    // Speed-Schach-/Wettessen-Zweigen.
    // DIE SCHICHT (29.11.) -- MESSHEBEL, Muster `basketballFormat`: `gewichthebenFormat("schicht"|"standard"|{wertung:"team"|"solo"}|null)`.
    // "schicht" = die Sandsack-Schicht fuer jedes Gewichtheben-Spiel, "standard" = sechs Hantel-Duelle, Objekt = Schicht mit
    // Wertungsmodus (`wertung`), null = Kader-Umschlag (`formatByDisciplineId.gewichthebenFormat`). Liefert den vorherigen Stand.
    // Baut neu auf, wenn Gewichtheben gerade gezeigt wird (Sichtpruefung).
    gewichthebenFormat:(m)=>{
      const vorher={explizit:GH_FORMAT_EXPLIZIT,wertung:GH_WM_EXPLIZIT};
      GH_WM_EXPLIZIT=null;
      if(m==null){ GH_FORMAT_EXPLIZIT=null; if(GH_JE_SEITE_VORHER!=null){ BUEHNE_ART.gewichtheben.jeSeite=GH_JE_SEITE_VORHER; GH_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="hantel"||m==="aus")GH_FORMAT_EXPLIZIT="standard";
      else if(m==="schicht")GH_FORMAT_EXPLIZIT="schicht";
      else if(typeof m==="object"){
        GH_FORMAT_EXPLIZIT="schicht"; if(m.wertung==="team"||m.wertung==="solo")GH_WM_EXPLIZIT=m.wertung;
        // `jeSeite`: Kadergroesse der Anzeige (Sichtpruefung), null/Aufruf mit null stellt sie zurueck.
        if(m.jeSeite){ if(GH_JE_SEITE_VORHER==null)GH_JE_SEITE_VORHER=BUEHNE_ART.gewichtheben.jeSeite; BUEHNE_ART.gewichtheben.jeSeite=m.jeSeite; }
      }
      if(disc==="gewichtheben"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    // Lesesonde (Tests, Sichtpruefung): der Stand der Schicht im gewaehlten Mass, Beitraege je Spieler. Read-only.
    gewichthebenSchichtStand:()=>{
      const F=SANDSACK_PAR_FILM; if(!F)return null;
      const st=ghSchichtStand(Infinity), G=ghSchichtGutschrift(F);
      return {modus:st.modus,seiten:[st.a,st.b],text:st.text,kg:st.kg,paare:st.paare||null,sieger:ghSchichtSieger(),
        spieler:F.seiten.flatMap((S,side)=>S.traeger.map((tr,i)=>({n:tr.u.n,seite:side,slot:tr.u.schichtSlot??null,
          kg:+G[side].filter(g=>g.i===i).reduce((a,g)=>a+g.kg,0).toFixed(3),station:tr.start+1,eig:tr.u.eig}))),
        lieferungKg:F.seiten.map(S=>S.lieferungen.reduce((a,l)=>a+l.kg,0)),T:F.T};
    },
    // KALIBRIERHEBEL Weg C (nur Messlaeufe): setzt bekannte Schluessel, gibt den Stand zurueck.
    sandsackWegCKalib:(neu)=>{
      if(neu&&typeof neu==="object")for(const k of Object.keys(SANDSACK_WEGC_KONF))
        if(k in neu)SANDSACK_WEGC_KONF[k]=typeof SANDSACK_WEGC_KONF[k]==="boolean"?!!neu[k]:Number(neu[k]);
      sandsackWegCRefCache.clear();
      SANDSACK_WEGC_STATIONEN[0].saecke=SANDSACK_WEGC_HOF_VARIANTEN[SANDSACK_WEGC_KONF.hofSaecke]||SANDSACK_WEGC_HOF_VARIANTEN[0];
      sandsackWegCAbleiten();
      return {...SANDSACK_WEGC_KONF};
    },
    // KALIBRIERHEBEL Weg C parallel (Flag 6/7, nur Messlaeufe): setzt bekannte Schluessel von
    // SANDSACK_PAR_KONF, gibt den Stand zurueck.
    sandsackParKalib:(neu)=>{
      if(neu&&typeof neu==="object")for(const k of Object.keys(SANDSACK_PAR_KONF))
        if(Number.isFinite(Number(neu[k])))SANDSACK_PAR_KONF[k]=Number(neu[k]);
      return {...SANDSACK_PAR_KONF};
    },
    // WEG-C-PARALLEL-SZENE (Stufe 3, QA/Screenshots): spult das LIVE gebaute Flag-10-Spiel ueber
    // stepBuehne() vor (dieselbe Schrittfunktion wie loop(), nur ohne auf Frames zu warten) und
    // liefert Zeitplan, Fokus und die Hoehepunkte des Films. Am Ende (`done`) zusaetzlich der
    // Abgleich Film gegen Mechanik je Spieler (Saecke, Pausen, Rutscher, Wechsel, Entscheidungen,
    // Beitrag-Summe gegen Silo-kg/Arbeitswert). Ohne gebaute Szene null.
    sandsackParSzene:(vorspulenSekunden)=>{
      if(!SANDSACK_PAR_SZENE)return null;
      const n=Math.max(0,Math.round((vorspulenSekunden||0)*60));
      for(let i=0;i<n&&!done;i++)stepBuehne(1/60);
      if(done)stepBuehne(1/60);
      const sz=SANDSACK_PAR_SZENE, fo=sspFokusGewichte(sz);
      // Bei angehaltenem Spiel zeichnet loop() weiter, aktualisiert aber die HTML-Anzeige nicht.
      try{ updateHudBuehne(); }catch(e){}
      const erg={t:+sz.t.toFixed(2), gesamt:+sz.gesamt.toFixed(2), laufVon:sz.laufVon, schlussVon:sz.schlussVon,
        fertig:sz.fertig, done, abschnitt:sspAbschnitt(sz), tau:+sspTau(sz).toFixed(2), fokus:fo.row, sieger:sz.sieger,
        stand:sspStand(), fokusWechsel:sz.fokus.length, figuren:sz.letzteFiguren||null,
        hoehepunkte:sz.hoehepunkte.filter(h=>h.prio>=1).map(h=>({t:+h.t.toFixed(2), typ:h.typ, side:h.side, s:h.s,
          n:sz.seiten[h.side].traeger[h.i].u.n, ...(h.nach!=null?{von:h.von,nach:h.nach}:{}), dauer:h.dauer!=null?+h.dauer.toFixed(2):undefined}))};
      if(done){
        erg.abgleich=sz.seiten.map(S=>({side:S.side, arbeitEnde:S.arbeitEnde, kgEnde:S.kgEnde,
          beitragSumme:S.gutschrift.reduce((a,g)=>a+g.aw,0),
          kgBeitragSumme:S.gutschrift.reduce((a,g)=>a+g.kg,0),
          spieler:S.traeger.map(tr=>{ const u=tr.u, v=sspSichtbar(u,true);
            const pe=u.parEntsch||{};
            return {n:u.n, film:{saecke:+v.saecke.toFixed(2), pausen:v.pausen, rutscher:v.rutscher, wechsel:v.wechsel, entsch:v.entsch},
              mechanik:{saecke:u.lastSaecke, pausen:u.lastPausen, rutscher:u.lastRutscher, wechsel:u.parFrei?u.parFrei.wechsel:null,
                entsch:{normal:pe.normal,durch:pe.durch,direkt:pe.direkt,erzwungen:pe.erzwungen}}}; })}));
      }
      return erg;
    },
    // buehneFlags lebt nur noch EINMAL in diesem Objekt (s. Kommentar oben bei der ersten
    // Deklaration) -- die zweite, hierher kopierte Definition war byte-identisch und hat die
    // erste als Objektliteral-Schluessel lautlos ueberschrieben (kein Laufzeitunterschied,
    // aber ein doppelter Schluessel, den der Merge hier aufgedeckt hat).
    // WEG-C-SONDE (Stufe 2): ein Spiel im Drei-Laeufe-Format, egal wie das Flag gerade steht
    // (setzt es fuer diesen einen Bau auf 1 und danach zurueck). Liefert SANDSACK_WEGC (Laeufe,
    // Plaene, Gaenge, Ende, vorzeitig, Sieger) und je Teilnehmer Eignung, Spielerwert, Lauf.
    // `opt.formSaat`/`opt.mutatorSaat` (optional): zieht Formkarten/Mutatoren vor dem Bau genau
    // wie disziplinProbe() je Spiel (20260823+i*104729 bzw. 20260823+i*15485863) — damit die
    // Sonde dieselben Spiele sieht wie miss-alle-disziplinen.mjs. Danach zurueckgesetzt.
    spieleSandsackWegC:(bd,saat,opt)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].heben)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const flagVorher=BUEHNE_FLAGS.gewichthebenSandsack, mutatorenVorher=MUTATOREN;
      const o=opt||{};
      // `opt.flag` (optional, nur Messung): 2..5 = Sechser-Bild-Messvariante (baueSandsack6v6),
      // ohne Angabe 1 = Weg C Stufe 2 wie bisher.
      BUEHNE_FLAGS.gewichthebenSandsack=o.flag!=null?Number(o.flag):1;
      try{
        if(o.formSaat!=null)zieheFormkarten(o.formSaat);
        if(o.mutatorSaat!=null)MUTATOREN=zieheMutatorenWieSpiel(o.mutatorSaat);
        M.bau(saat);
        M.lauf();
        const wegc=SANDSACK_WEGC;
        const boxscore=TEILNEHMER.map(u=>({name:u.n, seite:u.side,
          eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0), wert:u.summe, tragenote:u.tragenote,
          // DIAGNOSE: dieselbe Note, wenn dieser Spieler ALLE neun Saecke allein truege
          // (deterministisch, ohne Rutscher) — trennt "Formel gegen Eignung" von Paar-Effekten.
          soloNote:sandsackWegCNote(sandsackWegCSimuliere({traeger:SANDSACK_WEGC_SACK_STATION.map(()=>u)},[u],()=>1,null,null).gaenge),
          laufNr:u.laufNr, laufGewonnen:u.laufGewonnen, lastKg:u.lastKg, lastSaecke:u.lastSaecke,
          lastRutscher:u.lastRutscher, lastPausen:u.lastPausen, lastDoppelt:u.lastDoppelt,
          LAST:u.LAST, TECHNIK:u.TECHNIK, NERVEN:u.NERVEN, ANSAGE:u.ANSAGE, ERHOLUNG:u.ERHOLUNG,
          // nur Sechser-Bild-Messvariante (Flag 2..5): Stationen, an denen er getragen hat
          ...(u.sandsack6v6Stationen!=null?{stationen6v6:u.sandsack6v6Stationen}:{}),
          // nur Parallel-Messvariante (Flag 6/7): Station 1..3 dieses Spielers
          ...(u.parStation!=null?{parStation:u.parStation,
            // DIAGNOSE: dieselbe Note, wenn dieser Spieler die ganze Schicht an Station 1/2/3
            // truege (deterministisch, ohne Rutscher) — trennt "Formel gegen Eignung" von der
            // Stationszuteilung.
            parSoloNoten:sandsackParStationen().map(st=>sandsackParNote(sandsackParSchicht(u,st,()=>1,SANDSACK_PAR_KONF.zeitfenster),st))}:{}),
          // nur Kette mit Entscheidungen (Flag 8): Wahlen je Traeger, Persoenlichkeit, Rolle,
          // Silo-kg der Stationsmannschaft bei fester Wahl [normal, durch, direkt, KI]
          ...(u.parRolle!=null?{parRolle:u.parRolle, parEntsch:u.parEntsch, parHaltung:u.parHaltung,
            parOptionKg:u.parOptionKg}:{}),
          // nur Flag 9: Sackklassen (kg je Sack), die dieser Spieler je getragen hat —
          // Isolationsnachweis "Station 3 traegt nie leichte Saecke"
          ...(u.parSackKlassen!=null?{parSackKlassen:u.parSackKlassen}:{}),
          // nur Flag 10 (freie Stationswahl): awareness, Wechsel, Pfad, Zeit je Station,
          // Kettenwahlen je Station, Entscheidungsguete (Bedauern, Orakel-Treffer), Sackklassen
          // je Station
          ...(u.parFrei!=null?{parFrei:u.parFrei}:{})}));
        // `opt.hantelVergleich` (optional, nur Messung): DASSELBE Spiel (gleiche Saat, gleiche
        // Formkarten, gleicher Mutator-Wurf, gleiche Aufstellung) noch einmal im heutigen Format
        // (Flag 0: sechs Hantel-Duelle + additives Paket-1-Finale) -- fuer den Vergleich der
        // Mannschaftsebene (Weg-C-Doku 7.4) und den Nullanteil des Paket-1-Rennens (2.2).
        // bauBuehne() setzt SANDSACK_WEGC/LASTEN_FINALE selbst zurueck; ohne die Option laeuft
        // dieser Einstieg unveraendert.
        let hantel=null;
        if(o.hantelVergleich){
          BUEHNE_FLAGS.gewichthebenSandsack=0;
          M.bau(saat);
          M.lauf();
          const w0=M.wert();
          hantel={seiten:[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s&&u.duellGewonnen).length),
            gesamtKg:[0,1].map(s=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0)),
            finalePlan:LASTEN_FINALE?LASTEN_FINALE.plan.slice():null,
            boxscore:TEILNEHMER.map(u=>({name:u.n, seite:u.side,
              eig:u.eigOhneMutator!=null?u.eigOhneMutator:(u.eig||0), wert:w0[u.n]??0,
              finaleSaecke:u.lastSaecke||0}))};
        }
        return {disziplin:bd, wegc, boxscore, ...(hantel?{hantel}:{})};
      } finally {
        BUEHNE_FLAGS.gewichthebenSandsack=flagVorher;
        if(o.formSaat!=null)zieheFormkarten(20260823);
        if(o.mutatorSaat!=null)MUTATOREN=mutatorenVorher;
        M.zurueck(g);
      }
    },
    // PRODUKTIVIERUNGSWELLE 1 (docs/design/speed-schach-showcase-produktivierung.md, 06.09.):
    // ZWEITER NEUER EINSTIEGSPUNKT NEBEN spieleBuehneHeben(), NICHT DESSEN ERWEITERUNG -- aus
    // demselben Grund, der dort schon fuer spieleFeldspiel() galt (Kommentar oben): ein
    // bereits produktiver, getesteter Pfad bleibt unangefasst.
    //
    // BUeHNEN-DUELL-CHASSIS FUER art.duell (Speed-Schach, Tennis, Fechten -- I-Spy seit PR 1
    // NICHT MEHR, s. `schatzsuche:true` bei BUEHNE_ART["i-spy"]) -- STRUKTURELL DASSELBE
    // Zweikampf-Chassis wie art.heben (Gewichtheben): beide bauen Zweikaempfe je Slot
    // (baueHebenDuelle() bedient historisch beide, s. WERTUNG_HEBEN/WERTUNG_DUELL-Weiche bei
    // `buehne:(art)=>...` weiter unten), beide fuellen TEILNEHMER mit `.side`/`.summe`. Der
    // einzige Unterschied, den dieser Einstiegspunkt kennen muss, ist die SEITEN-ZAEHLUNG:
    // Heben kennt kein Remis (IWF-Regel, s. Kommentar bei baueHebenDuelle -- "anders als bei
    // Speed-Schach gibt es hier kein Remis"), ein Duell-Brett dagegen schon (`u.vorteil===0`
    // bei gleichem Punktestand am Rundenende). `updateHudBuehne()`s eigener `BB().duell`-Zweig
    // zaehlt deshalb NICHT ueber `duellGewonnen` (das heben-Feld kennt nur Sieg/Niederlage),
    // sondern ueber `u.vorteil>0` je Seite ("bretter") -- exakt dieselbe Zaehlung uebernimmt
    // dieser Einstiegspunkt hier, damit ein Arena-Duell dasselbe Ergebnis liefert wie das, was
    // ein Zuschauer live auf der Buehne sieht.
    //
    // GENERISCH UEBER `art.duell`, NICHT AUF "speed-schach" HARDCODIERT: jede Disziplin mit
    // `duell:true` laeuft hier automatisch mit, sobald sie in ARENA_RESOLVED_DISCIPLINE_IDS
    // und ARENA_BUEHNE_DUELL_DISCIPLINE_IDS steht -- keine weitere Kopie dieser Funktion. I-Spy
    // trug dieses Flag bis PR 1 (jetzt `schatzsuche:true`, s. BUEHNE_ART["i-spy"]) und lief
    // deshalb frueher hier mit; es stand nie in den beiden genannten Mengen (Produktivierung
    // war ohnehin gesperrt, rho unter der Schranke) und ist folgenlos herausgefallen.
    //
    // KEIN `gesamtKg`: ein Tiebreak bei Brettgleichstand ist hier nicht noetig, weil ein
    // Duell-Gleichstand (z.B. 3:3 der sechs Bretter) ein ECHTES, plausibles Unentschieden ist
    // (Remis sind Teil des Spiels) -- anders als bei Heben, wo ein 3:3 der Zweikaempfe nur aus
    // Chris' Wunsch entsteht, moeglichst wenige Unentschieden zu haben (Plan 3.5). Ohne
    // `gesamtKg` faellt `arenaTeamPointsForFixtureMitTiebreak()` fuer diese Disziplinen
    // unveraendert auf `arenaTeamPointsForFixture()` zurueck -- ein echtes Remis bleibt eins.
    spieleBuehneDuell:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      // F-F1 -- DIAGNOSEFELDER FUeR DIE FECHTSTAFFEL (Paket 3, s. der grosse Kommentar bei
      // `art.fechten` in bauBuehne() oben): reines Zusatzfeld fuer Messskripte (Mensur-
      // Haeufigkeit, Mirror-Test) -- `boxscore`-Reihen ausserhalb von Fechten bleiben
      // unveraendert (`treffer`/`mensurTreffer` stehen nur hier, `wert`/`name` wie immer).
      if(BUEHNE_ART[bd].fechten){
        for(const row of boxscore){
          const u=TEILNEHMER.find(x=>x.n===row.name);
          if(u){ row.treffer=u.treffer||0; row.mensurTreffer=u.mensurTreffer||0; }
        }
      }
      // FECHTEN LIEST `gefechtSieg`, NICHT `vorteil>0` (F1, Opus-Konzeptreview 26.09., s.
      // "F1"-Kommentar bei `art.duell` in bauBuehne()): der Trefferstand entscheidet das Brett
      // und damit den Arena-Seitenstand, nicht die interne Punktdifferenz. `boxscore`/`wert`
      // bleiben unangetastet -- der Spielerwert fuer rho ist weiterhin die eigene Punktsumme
      // (`MOTOREN[bd].wert()`, liest `u.summe`). Speed-Schach/Tennis bleiben bei `vorteil>0`.
      // TENNIS-DOPPEL (T-F2) ZAEHLT HIER PER `duellBretterGewonnen()` ALS EIN RUBBER, NICHT
      // ALS ZWEI: s. Kommentar dort. S-F1 (nur Schach, Fable-Ideen Buehne-Duell 30.09.,
      // Abschnitt 4): dieselbe Funktion traegt jetzt auch echte Brettpunkte (1/½/0) statt
      // einer reinen Sieg-Zaehlung. `M.lauf()` oben faehrt `stepBuehne()` bis `done` (s.
      // MOTOREN[bd].lauf), setzt also jedes `u.schachRemis`-Flag genauso, wie es ein live
      // beobachtetes Spiel am Ende haette -- derselbe Weg, auf dem `u.zeitSieg` (Speed-Schach
      // Stufe 1) schon laenger in den Arena-Seitenstand einfliesst. `arenaTeamPointsForFixture()`
      // (lib/resolve/battle-mode-arena-team-points.ts) vergleicht `seiten` nur mit `===`/`>`,
      // Floats mit 0,5-Schritten sind dafuer exakt und verlustfrei. Fuer Tennis/Fechten
      // bit-identisch zu vorher (`duellBrettSieg()?1:0`, immer ganzzahlig). `duellBrettSieg()`
      // liest fuer Fechten bereits `gefechtSieg` statt `vorteil>0` (s. Weiche dort), die
      // Funktion ist also unveraendert fechten-tauglich.
      const bretter=(s)=>duellBretterGewonnen(BUEHNE_ART[bd],s);
      // F-F1 -- TEAMSTAND = KUMULIERTE TREFFER, NICHT GEWONNENE BAHNEN (Paket 3, Fable-Ideen
      // Buehne-Duell 30.09., Abschnitt F-F1, Klasse B): die Fechtstaffel ist real EIN
      // Mannschaftsgefecht mit einem gemeinsamen, kumulierten Trefferstand (Ziel 45 bei neun
      // Gefechten), kein "Bahnen gewonnen"-Mannschaftsschach wie bisher uebernommen. NUR fuer
      // Fechten (`BUEHNE_ART[bd].fechten`) -- Speed-Schach/Tennis bleiben bei `bretter()` (s.
      // oben, jetzt ueber `duellBretterGewonnen()` mit T-F2-Doppel-Gruppierung und S-F1-
      // Brettpunkten), der gewonnenen-Bretter-Zaehlung.
      //
      // RANGTREUE-/Pp-NEUTRAL: `u.treffer` fliesst nirgends in `wert()` (liest u.summe) oder
      // `eig` ein -- `einflussVon()`/`disziplinProbe()` lesen beide ausschliesslich `wert()`,
      // nie `seiten`. Diese Aenderung wirkt ausschliesslich auf den ARENA-Mannschaftsvergleich
      // (den Teamstand, der ueber die Disziplin in einem Spieltag entscheidet), nicht auf die
      // individuelle Rangtreue-Messung. Gemessen werden muessen deshalb Spiegelsymmetrie
      // (scripts/miss-arena-buehne-spiegel.mjs, derselbe Code-Pfad) und die Verteilung der
      // Teamsiege selbst -- s. PR-Beschreibung.
      const treffer=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((acc,u)=>acc+(u.treffer||0),0);
      // EIN MASS (0b, 28.11.): Fechten bucht die Bahnen (1/½/0), die die Arena zeigt ("3 : 3 · BAHNEN"), nicht mehr die
      // kumulierten Treffer. Rueckweg "alt": Treffer wie bisher.
      const seiten=BUEHNE_ART[bd].fechten&&!einMassNeu()?[treffer(0),treffer(1)]:[bretter(0),bretter(1)];
      // WERTUNGSMODUS (28.11.): im Team-Score zaehlen Punkte (Tennis) bzw. Treffer (Fechten) aller Plaetze/Bahnen.
      if(wmAnders(bd)){ const st=wmBuehneStand(); seiten[0]=st.a; seiten[1]=st.b; }
      M.zurueck(g);
      return {disziplin:bd, seiten, boxscore};
    },
    // EIN-MASS-SONDE (0b, 28.11., tests/wertung-ein-mass.test.ts): spielt ein Duell GENAU wie spieleBuehneDuell() (gleicher
    // bau(), gleiche Schrittweite, kein stumm-Wechsel -- also dieselben rr()-Ziehungen) und liest dabei rein lesend alle 30
    // Schritte den Kopf-Zwischenstand (buehneDuellStandText) und die Summe der laufenden Einzelstaende je Rubber
    // (duellBrettPunkteLaufend), am Ende Kopf, Sieger-Banner-Text, Sieger und die Einzelergebnisse (duellBrettPunkte).
    // Waechter: Summe der Einzelergebnisse = Kopf = Banner = gebuchter Seitenstand.
    duellStandSonde:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const art=BUEHNE_ART[bd];
        const rubberErste=()=>{const seen=new Set(), out=[];
          for(const u of TEILNEHMER){ if(u.side!==0||u.brett==null)continue; const k=u.rubberIdx??u.brett; if(seen.has(k))continue; seen.add(k); out.push(u);}
          return out;};
        const gegnerVon=(u)=>TEILNEHMER.find(x=>x.side===1&&x.brett===u.brett);
        const laufendSumme=()=>{let a=0,b=0; for(const u of rubberErste()){const pa=duellBrettPunkteLaufend(art,u), gg=gegnerVon(u), pb=gg?duellBrettPunkteLaufend(art,gg):null; if(pa!=null)a+=pa; if(pb!=null)b+=pb;} return [a,b];};
        const verlauf=[];
        let t=0, n=0;
        const grenzeT=buehneLaufGrenze(bd);
        while(!done&&t<grenzeT){ stepBuehne(1/60); t+=1/60; n+=1; if(n%30===0)verlauf.push({kopf:buehneDuellStandText(), einzel:laufendSumme()}); }
        const einzel=rubberErste().map(u=>{const gg=gegnerVon(u); return [duellBrettPunkte(art,u), gg?duellBrettPunkte(art,gg):0];});
        const st=buehneStand();
        return {disziplin:bd, einMass:einMassNeu(), verlauf, kopfEnde:buehneDuellStandText(), banner:st.text, sieger:buehneSieger(), einzel,
          seiten:[duellBretterGewonnen(art,0),duellBretterGewonnen(art,1)]};
      } finally { M.zurueck(g); }
    },
    // BUeHNEN-AUFTRITT-CHASSIS FUER WERTUNG_AUFTRITT-Disziplinen (Showcase, Eiskunstlauf,
    // Breaking, Wettessen, Tennis, Fechten -- jede BUEHNE_ART-Disziplin ohne `.heben`/`.duell`).
    // Diese sechs Buehnen fuehren KEIN Zweikampf-Duell je Slot -- jeder Teilnehmer tritt fuer
    // sich auf und bekommt einen eigenen Punktwert (`u.summe`, aus dem Rezept). Der Seiten-
    // Punktestand ist deshalb keine Zaehlung gewonnener Duelle, sondern GENAU DIE SUMME, die
    // `updateHudBuehne()`s eigener Nicht-Heben-Nicht-Duell-Zweig schon heute live anzeigt
    // (`summe(s)=TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+u.summe,0)`) -- kein neuer
    // Wertungsbegriff, nur derselbe, den das Spiel dem Zuschauer laengst zeigt, jetzt auch fuer
    // die Arena ausgelesen.
    //
    // GENERISCH UEBER "kein heben, kein duell, kein gauntlet", NICHT AUF "showcase"
    // HARDCODIERT: jede der verbleibenden Auftritt-Buehnen laeuft hier automatisch mit,
    // sobald sie in ARENA_RESOLVED_DISCIPLINE_IDS und ARENA_BUEHNE_AUFTRITT_DISCIPLINE_IDS
    // steht. BREAKING NICHT MEHR HIER (22.09.): `gauntlet:true` schaltet den Seitenstand auf
    // spieleBuehneGauntlet() um (s.u.) -- eine Summenwertung wuerde Chris' "wer uebrig
    // bleibt scored einen Punkt" nicht abbilden, ein Team koennte mit weniger Ueberlebenden
    // trotzdem die hoehere Punktsumme haben.
    spieleBuehneAuftritt:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||BUEHNE_ART[bd].heben||BUEHNE_ART[bd].duell||BUEHNE_ART[bd].gauntlet)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      const summe=(s)=>TEILNEHMER.filter(u=>u.side===s).reduce((a,u)=>a+(u.summe||0),0);
      const seiten=[summe(0),summe(1)];
      // WERTUNGSMODUS (28.11.): Solo-Duelle -- gewonnene Paarungen Platz 1 gegen Platz 1 usw. (wmBuehneStand()).
      if(wmAnders(bd)){ const st=wmBuehneStand(); seiten[0]=st.a; seiten[1]=st.b; }
      M.zurueck(g);
      return {disziplin:bd, seiten, boxscore};
    },
    // BUeHNEN-GAUNTLET-CHASSIS FUER art.gauntlet (bisher nur Breaking, 22.09.) -- FUENFTES
    // Buehnen-Chassis neben Heben/Duell/Auftritt/Schatzsuche (letztere laeuft technisch ueber
    // spieleBuehneAuftritt(), s. dortiger Kommentar). Der Seitenstand ist hier weder eine
    // Duell-/Brettzaehlung noch eine Punktsumme, sondern die Ueberlebenden-Zaehlung -- exakt
    // Chris' "wer uebrig bleibt, scored einen Punkt". `u.raus` liest hier den FERTIGEN
    // Endstand, den `M.lauf()` (oben) schon vollstaendig durchgerechnet hat -- anders als
    // updateHudBuehne()s eigener BB().gauntlet-Zweig (der `gauntletRausJetzt()` braucht,
    // weil dort waehrend der laufenden Enthuellung angezeigt wird, s. dortiger Spoiler-
    // Kommentar) ist das hier der EINZIGE Blick auf das Ergebnis, nach Abschluss der ganzen
    // Simulation -- kein zu frueher Blick moeglich.
    //
    // KEIN GLEICHSTAND MOEGLICH (anders als Speed-Schach/Tennis/Fechten): baueGauntlet()
    // laeuft immer bis GENAU ein Team komplett aufgebraucht ist (oder beide Teams leer sind,
    // ein praktisch ausgeschlossener Randfall) -- `seiten` ist deshalb entweder [>=1,0] oder
    // [0,>=1], nie [0,0] bei echten Aufstellungen. Kein `gesamtKg`-Tiebreak noetig.
    // TAG-TEAM (22.11.): endet fast immer ebenfalls durch Aufgabe (Notbremse gemessen 0,3 %); bei der Notbremse mit gleicher Zahl Lebender
    // entscheidet der Rest-HP-Anteil ueber +0,5 (`ttSeitenZusatz`), sonst bleibt es ein Remis.
    spieleBuehneGauntlet:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].gauntlet)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const wert=M.wert();
      const namen=M.namen();
      const boxscore=namen.map(n=>({name:n,wert:wert[n]??0}));
      const alive=(s)=>gauntletLebendeEnde(s);
      // EIN MASS (0b, 28.11.): der Rest-HP-Zuschlag bei der Notbremse (+0,5) war ein verdeckter Tiebreak -- die Arena zeigt
      // nur die Verbliebenen. Gleichstand bleibt Remis; Rueckweg "alt" mit Zuschlag.
      const seiten=ttBauteAktiv&&!einMassNeu()?[alive(0)+ttSeitenZusatz[0],alive(1)+ttSeitenZusatz[1]]:[alive(0),alive(1)];
      // ANZEIGE-ZAHL (21.11., Spieltagswertung): besiegte Gegner je Seite (Chris: Breaking zaehlt besiegte Gegner, nicht
      // 1 : 0). Seite A besiegt die ausgeschiedenen Spieler von B und umgekehrt. Nur Nachlese.
      const gesamt=(s)=>gauntletGesamtEnde(s);
      const anzeige={art:"besiegt",werte:[gesamt(1)-alive(1),gesamt(0)-alive(0)]};
      M.zurueck(g);
      return {disziplin:bd, seiten, boxscore, anzeige};
    },
    // I-SPY-SONDE (PR 2, Bauplan 7.2/PR-0-Vorschlag "schatzsuchProbe()"): rein lesend, wie
    // spieleBuehneAuftritt() direkt darueber, aber zusaetzlich mit den additiven Feldern
    // u.funde/u.reaktionen (die NIE in wert()/u.summe einfliessen, s. Kommentar bei
    // ispyBaueRaum) — fuer die Korridor-Abnahme aus dem Konzept (6.4: sichtbare Ereignisse,
    // Reaktionen je Seite je Spiel) ohne eigenes miss-i-spy-korridor.mjs bauen zu muessen.
    ispyProbe:(saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART["i-spy"])return null;
      const M=MOTOREN["i-spy"]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      M.bau(saat);
      M.lauf();
      const teiln=TEILNEHMER.map(u=>({n:u.n,side:u.side,summe:u.summe||0,
        funde:{...u.funde}, reaktionen:u.reaktionen||0,
        // KNACK-MOTOR V2 (17.11.): Eignung, Sub-Skills und Kontakt-Zaehler fuer die Diagnose
        // (Knackdauer je Stufe/Sub-Skill, Ortswechsel, Schubsen) -- rein lesend.
        eig:u.eig, skills:{LOGIK:u.LOGIK,MENSCHENKENNTNIS:u.MENSCHENKENNTNIS,FINGERFERTIGKEIT:u.FINGERFERTIGKEIT,
          SPUERSINN:u.SPUERSINN,NERVEN:u.NERVEN,DURCHSETZEN:u.DURCHSETZEN,AUSDAUER:u.AUSDAUER},
        kontakt:kontaktZaehlerVon(u), pers:(kontaktProfil(kontaktSpielerMap.get(u)||{},persOf[u.n]||null)||{}).pers||null,
        haft:Math.round(ispyZ(u).haft*1000)/1000,
        // "runden" nur die additiven Anzeigefelder, keine internen _-Felder.
        runden:u.runden.map(r=>({punkte:r.punkte,ereignis:r.ereignis,art:r.art||null,
          stufe:r.stufe||null,fundort:r.fundort??null,reaktion:!!r.reaktion,hinweis:!!r.hinweis,
          fv:r.fv??null,fn:r.fn??null,bleibt:!!r.bleibt,wechsel:r.wechsel||null,neben:!!r.neben,
          schubs:r.schubs?{...r.schubs}:null}))}));
      M.zurueck(g);
      return {disziplin:"i-spy", teilnehmer:teiln};
    },
    // VIERTES CHASSIS. Eigener Einstiegspunkt statt einer Erweiterung von spieleBuehneAuftritt()
    // — aus demselben Grund, den spieleBuehneHeben() fuer spieleFeldspiel() nennt (s. dort):
    // ein produktiver, getesteter Pfad bleibt unangefasst. Bahn teilt mit der Buehne keine einzige
    // Zustandsvariable (LAEUFER statt TEILNEHMER, stepSpurt statt stepBuehne).
    spieleBahn:(bd,saat)=>{
      if(typeof BAHN_ART==="undefined"||!BAHN_ART[bd])return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      stumm=true;
      try{ M.bau(saat); M.lauf(); } finally { stumm=false; }
      const st=bahnTeamstand();
      const namen=M.namen();
      const punkteVonName=new Map(LAEUFER.map(u=>[u.n, st.punkte?(st.punkte.get(u.id)??0):0]));
      // S-N5b: gewonnene Stationsduelle als EIGENES Feld (nur Spurt) -- reine PP-Nebenspur fuer
      // computeIndividualBoxscorePpsFromFixtureResults(); `wert` und `seiten` bleiben unberuehrt.
      const duelleVonName=BAHN_ART[bd].spurt?new Map(LAEUFER.map(u=>[u.n, stationsDuellSiege(u)])):null;
      const boxscore=namen.map(n=>duelleVonName
        ?({name:n, wert:punkteVonName.get(n)??0, duelle:duelleVonName.get(n)??0})
        :({name:n, wert:punkteVonName.get(n)??0}));
      const seiten=[st.seiten[0], st.seiten[1]];
      // ANZEIGE-ZAHL (21.11., Spieltagswertung): Zeitfahren/Staffel buchen nur "1 : 0" -- die Zeiten stehen hier, damit
      // die Wertung die Summe zeigen kann. Nur Nachlese, `seiten` und `boxscore` bleiben unberuehrt.
      const anzeige=st.zeiten?{art:"zeit",werte:[st.zeiten[0],st.zeiten[1]]}:null;
      M.zurueck(g);
      return anzeige?{disziplin:bd, seiten, boxscore, anzeige}:{disziplin:bd, seiten, boxscore};
    },
    // POD-FORMAT (01.11.): N Teams auf einer Bahn, s. spieleBahnPod()/bahnPodSonde() oben.
    // Eigener Einstieg neben spieleBahn() — der Duell-Pfad bleibt unangefasst.
    spieleBahnPod,
    bahnPodSonde,
    bahnPodEinfluss,
    bahnPodDisziplinen:()=>[...BAHN_POD_DISZIPLINEN],
    // SICHTBARES VIER-TEAM-RENNEN ohne Host (Standalone/Tests/Screenshots): dieselbe Form wie
    // `echterKader.bahnPodByDisciplineId[bd]`; `pod=null` schaltet zurueck aufs Duell. Liefert, ob
    // die Arena fuer `bd` jetzt einen Pod zeigt (wirkt sofort, wenn `bd` die aktuelle Disziplin ist).
    bahnPodAnzeigen:(bd,pod)=>{
      if(!BAHN_POD_DISZIPLINEN.includes(bd))return false;
      bahnPodAnzeigeVorgabe={...(bahnPodAnzeigeVorgabe||{}),[bd]:pod||null};
      if(disc===bd)reset();
      return disc===bd?bahnPodAnzeigeAktiv():!!pod;
    },
    // Stand des sichtbaren Pods (Tests): null, wenn gerade kein Pod sichtbar ist.
    bahnPodAnzeigeStand:()=>bahnPodAnzeigeAktiv()?(()=>{const st=bahnPodLiveStand();
      return {disziplin:disc, N:st.N, done:st.done, laeufer:LAEUFER.length,
        teams:st.teams.map(t=>({side:t.side,name:t.name,platz:t.platz,ligaPunkte:t.ligaPunkte,
          anzeige:t.anzeige,zielzeit:t.zielzeit,wert:t.wert}))};})():null,
    // Reine Daten-Sonde fuer den HOCKEY-SCHUSSABLAUF (s. HOCKEY_SCHUSS/hockeySchussPhase
    // oben, Zeile ~3588): kein Gameplay, kein Rendering — nur der Zustandsrechner selbst,
    // damit sich der Ablauf ohne UI und ohne Hockey-Live-Motor pruefen laesst (naechster
    // Schritt: der Schlaeger-Zeichenagent). Selbes Prinzip wie renderProbe/figurProbe
    // direkt darunter, nur ohne Canvas — es gibt ja noch nichts zu zeichnen. Unter dem
    // eigenen Funktionsnamen (statt einem "...Probe"-Alias), damit der Aufruf von aussen
    // 1:1 der Funktionssignatur im Auftrag entspricht: window.__arena.hockeySchussPhase(t,art).
    hockeySchussPhase,
    // HOEHENKORREKTUR DIREKT ABLESEN (13.09.) statt sie aus gerenderten Pixelhoehen
    // rueckwaerts zu erraten — genau daran ist die erste Fehlermeldung zu diesem Thema
    // gescheitert (sie schloss aus "Krag'Zul ist 94 px hoch" auf "korr haengt am oberen
    // Deckel", in Wahrheit war es der Zweierzyklus der Selbstrekursion, s. Kommentar bei
    // hoehenKorrektur). `frisch` leert den Zwischenspeicher fuer diesen Namen vorher, damit
    // die Sonde die MESSUNG sieht und nicht nur, was irgendwann einmal gespeichert wurde.
    // Read-only, kein Gameplay, kein rr() — dasselbe Prinzip wie renderProbe daneben.
    hoehenKorrProbe:(name,frisch)=>{
      if(frisch)hoehenKorrSpeicher.delete(name);
      const b=BAU[name]||BAU_STD;
      return {name, korr:hoehenKorrektur({n:name}), vollbild:b.vollbild||null, bauSkala:bauSkala(b),
        bezug:HOEHEN_BEZUG, deckel:[HOEHEN_KORR_MIN,HOEHEN_KORR_MAX]};
    },
    // SHOWCASE-ACT-SONDE (PR S0, Talentshow-Konzept 17.09., Abschnitt 5): reine
    // Diagnose-Sonde, dasselbe Prinzip wie hoehenKorrProbe direkt oberhalb -- kein
    // Gameplay, kein rr(), liest den Kader (SQUAD/OPP) genauso wie renderProbe. `id:0` ist
    // ein fester Platzhalter fuer den Gleichstand-Hash (cypherHash(u.id,11) in actVon()):
    // ausserhalb eines echten Auftritts gibt es kein TEILNEHMER.id, und im Demokader
    // entscheidet ohnehin nirgends ein Gleichstand (nachgemessen, s.
    // docs/design/showcase-s0-geruest-17-09.md) -- innerhalb eines echten Spiels traegt
    // stepShowcase() das echte u.id ein, s. dort.
    showcaseActProbe:(name)=>{
      const p=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      if(!p)return null;
      const u={n:p.n,id:0,c:p.c,r:p.r,sub:p.sub,tp:p.tp,tn:p.tn,a:p.a};
      return actVon(u);
    },
    // E-F4-SONDE (Fable-Ideen Buehne-Auftritt Paket 3, 01.10., Klasse A): reine
    // Diagnose-Sonde, dasselbe Prinzip wie showcaseActProbe direkt oberhalb -- kein
    // Gameplay, kein rr(), liest den Kader (SQUAD/OPP) genauso wie renderProbe. `id:0`,
    // `duettN:null` (Solo-Fall, paarId=eigene id) -- ausserhalb eines echten Kuer-Auftritts
    // gibt es keine echte Paarung.
    eiskunstlaufProgrammProbe:(name)=>{
      const p=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      if(!p)return null;
      const u={n:p.n,id:0,side:0,c:p.c,r:p.r,sub:p.sub,tp:p.tp,tn:p.tn,a:p.a,duettN:null};
      return eiskunstlaufProgramm(u);
    },
    // W-F2-SONDE (Fable-Ideen Buehne-Auftritt Paket 3, 01.10., Klasse A): liest das fuer
    // das AKTUELL GEBAUTE Spiel gezogene Gericht (bauBuehne(), s. dort) -- reine Ablesung
    // des Modulvariable, kein rr(), kein Gameplay.
    wettessenMenuProbe:()=>wettessenMenuWahl,
    // W-F2-SONDE FUER EINE BELIEBIGE SAAT: reine Formel-Ablesung (exakt dieselbe
    // cypherHash(seed,733)-Zeile wie in bauBuehne(), s. dort), OHNE bauBuehne() selbst
    // aufzurufen -- ein echter bauBuehne()-Aufruf wuerde TEILNEHMER/buehneQueue/etc.
    // ueberschreiben und damit ein gerade laufendes Spiel im Demo-UI zerstoeren. Reine
    // Diagnose, kein rr(), kein Gameplay. Dient dem Nachweis, dass das Menue tatsaechlich
    // mit der Saat variiert (die Demo-UI startet ohne geladenen Spielstand immer mit der
    // FESTEN Saat 1337, s. normalisiereSaat()/gebuchteSaatFuerAktuelleDisziplin() -- ein
    // echtes Spiel auf dem Server zieht dagegen seine eigene Spieltags-Saat).
    wettessenMenuProbeFuerSaat:(saat)=>WETTESSEN_MENU[cypherHash(normalisiereSaat(saat),733)%WETTESSEN_MENU.length],
    // NACHFUELLFOLGE-SONDE (Opus-Gegencheck 2, 22.09., Abschnitt 3.1 als Vorlage): reine
    // Diagnose-Sonde nach demselben Prinzip wie showcaseActProbe direkt oberhalb — kein
    // Rendering, kein eigener rr()-Verbrauch (der einzige Wurf-Verbrauch ist der ganz normale
    // Spielverlauf selbst: M.bau() faehrt I-Spy synchron durch, s. bauBuehne()/
    // baueSchatzsuche() oben). Sie haengt sich ueber ISPY_NACHFUELL_SONDE (s. dort) in die
    // Tick-Schleife von baueSchatzsuche() und liest bei jedem Tick die STANDING-Punktmasse
    // beider Raeume (Heim UND Gast, je eigene Kopie), BEVOR dieser Tick verarbeitet wird —
    // Tick 0 ist damit exakt der Startzustand aus `fundorte`. n Spiele (Default 24, wie
    // miss-alle-disziplinen.mjs), Default-Kader (SQUAD/OPP), Mittel ueber beide Seiten und
    // alle Spiele je Tick. Rueckgabe: ein Eintrag je Tick mit den drei Anteilen in Prozent —
    // direkt vergleichbar mit der Tabelle in Gegencheck 2 Abschnitt 3.1 (Ziel: Tick 1-7
    // innerhalb ±3 Pp um 37,6/36,5/25,9; Tick 0 haengt am fixen Startlayout, s. Kommentar bei
    // ISPY_NACHFUELL_FOLGE_BY_ART, und bleibt bei den layoutbedingten 41,9/35,5/22,6).
    ispyNachfuellSonde:(n)=>{
      const M=MOTOREN["i-spy"];
      if(!M)return null;
      const art=BUEHNE_ART["i-spy"];
      const ticks=art.rundenN;
      const summen=Array.from({length:ticks},()=>({logik:0,verhoer:0,mechanik:0,n:0}));
      const anteil=(raum)=>{
        const s={logik:0,verhoer:0,mechanik:0};
        for(const t of raum){ if(t.leer)continue; s[t.art]+=ISPY_PUNKTWERT[t.stufeAktuell]; }
        const g=s.logik+s.verhoer+s.mechanik||1;
        return {logik:s.logik/g, verhoer:s.verhoer/g, mechanik:s.mechanik/g};
      };
      ISPY_NACHFUELL_SONDE=(tick,mineRaum,gegnerRaum)=>{
        if(tick<0||tick>=ticks)return;
        for(const raum of [mineRaum,gegnerRaum]){
          const a=anteil(raum);
          summen[tick].logik+=a.logik; summen[tick].verhoer+=a.verhoer;
          summen[tick].mechanik+=a.mechanik; summen[tick].n++;
        }
      };
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      const anzahl=Math.max(1,Math.floor(Number(n)||24));
      try{
        for(let i=0;i<anzahl;i++){ zieheFormkarten(20260823+i*104729); M.bau(1337+i*7919); }
      } finally {
        ISPY_NACHFUELL_SONDE=null; M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      return summen.map((s,tick)=>({tick,
        logik:Math.round((s.n?s.logik/s.n:0)*1000)/10,
        verhoer:Math.round((s.n?s.verhoer/s.n:0)*1000)/10,
        mechanik:Math.round((s.n?s.mechanik/s.n:0)*1000)/10}));
    },
    // A0.2 — DETERMINISTISCHER SONDEN-MODUS FUER SCREENSHOT-QA
    // (docs/design/deterministischer-sonden-modus-19-09.md, Opus-Synthese Echtzeit-vs-
    // rundenbasiert Abschnitt 5.0). Ersetzt fuer Playwright-Screenshots den bisherigen Weg
    // ueber den "Kampf starten"-Knopf + eine feste Wartezeit (`waitForTimeout`) — DAS ist die
    // Quelle des Screenshot-Rauschens: loop() zaehlt echte Millisekunden in `acc` auf
    // (`acc+=dt*speed`) und fuehrt stepSim() aus, sobald 1/60 davon zusammenkommen; wie viele
    // Sechzigstel bis zum Ablauf der Wartezeit zusammenkommen, streut je nach Bildwiederhol-
    // rate und Prozesslast um ein bis zwei Ticks. sondenLauf(ticks) umgeht diese Kopplung
    // vollstaendig: es ruft `anzeigeSechzigstel()` (s. dort, Kommentar vor loop()) GENAU
    // `ticks`-mal auf — ein Aufruf je reale Sechzigstelsekunde, exakt die Rechnung, die auch
    // loop() macht, nur ohne die Wanduhr dazwischen — und danach GENAU EINMAL draw(). Fuer
    // jede Nicht-Bahn-Disziplin loest das weiterhin GENAU EINEN stepSim()-Aufruf mit der
    // festen Tick-Groesse (1/60)/zeitFaktor() je `ticks`-Schritt aus; fuer die Bahn (seit dem
    // Anzeige-Treue-Fix A1) loest es stepSim(1/60) erst aus, wenn `bahnSimAcc` genug
    // Sechzigstel gesammelt hat (`zeitFaktor()` Sechzigstel je Tick) — in beiden Faellen
    // deterministisch an der Tick-Zahl `n`, nicht an Wanduhr/Bildrate. Zwei Aufrufe mit
    // demselben Ausgangszustand (Kader/Sitz/Saat) und derselben ticks-Zahl fuehren damit
    // exakt dieselbe Zahl an stepSim()-Aufrufen mit denselben dt-Werten aus, unabhaengig
    // davon, wie lange der Prozess vorher lief oder wie schnell die Maschine ist.
    //
    // WAS SONST NOCH AN DER WANDUHR HING (alle drei Fundstellen, s. jetztMs() bei der
    // Deklaration von sondenAktiv oben): die Viertelpause-Overlay-Restsekunden (vpSichtbarBis/
    // restMs), die Fackel-Animation der Arena (Math.floor(.../110)%9) und die Takeshi-SFX-
    // Drossel lasen performance.now() direkt. Waehrend sondenAktiv gesetzt ist, liest jetztMs()
    // stattdessen sondenSimMs, die dieser Lauf in FESTEN 1000/60-ms-Schritten je Tick
    // fortschreibt — Simulationszeit, nie die reale Wanduhr.
    //
    // `sondenAktiv` bleibt nach dem Lauf ABSICHTLICH gesetzt (kein Zuruecksetzen in einem
    // finally): der Motor treibt unabhaengig von `running` ohnehin bei JEDEM
    // requestAnimationFrame ein draw() (s. loop() oben, der Aufruf steht ausserhalb des
    // `if(running)`-Zweigs). Faellt zwischen diesem Aufruf und dem tatsaechlichen Screenshot
    // noch ein solcher Frame (Playwright wartet auf das Sceenshot-Versprechen, dazwischen kann
    // der Browser einen weiteren rAF-Tick einschieben), wuerde er sonst mit echter
    // performance.now() erneut zeichnen und den Fackel-/Overlay-Stand wieder verwuerfeln.
    // sondenAus() direkt darunter kehrt zur echten Wanduhr zurueck, falls eine Seite danach
    // noch interaktiv weiterlaufen soll (z.B. manuelles Nachschauen im Browser).
    //
    // SCHWEBETEXTE (floats): laufen im echten Spiel je GEZEICHNETEM Frame (loop() oben, ueber
    // stepFloats()), bewusst UNVERAENDERT — das ist Broadcast-Feel (Chris' ZEIT_DEHNUNG-
    // Anliegen), keine Messgroesse, und wird hier nicht angefasst. In diesem Sonden-Lauf
    // laufen sie stattdessen je TICK (stepFloats() nach jedem stepSim()), damit ihre Position/
    // Lebensdauer ausschliesslich von der Tick-Zahl abhaengt, nicht von der Bildwiederholrate.
    //
    // Ruehrt weder rr() noch wert()/Boxscore-/Rangtreue-Logik an: stepSim() ist dieselbe
    // Funktion, die auch loop() aufruft, ueber dieselbe `anzeigeSechzigstel()` — kein
    // zweiter Motor, keine Kopie. Nur die AUSSENSTEUERUNG (wie oft, mit welchem dt) ist neu,
    // rein additiv wie renderProbe/figurProbe/bahnVizProbe daneben.
    //
    // Aufruf (Playwright, ohne UI-Klick): window.__arena.setDisc(d) baut die Aufstellung
    // frisch auf (reset(), running bleibt false) UND nullt dabei die Sonden-Uhr
    // (sondenSimMs=0, s. reset()); window.__arena.sondenLauf(N) faehrt N feste Ticks und
    // zeichnet einmal; danach direkt den Screenshot ziehen (kein waitForTimeout mehr noetig).
    // Mehrere sondenLauf(k)-Aufrufe hintereinander OHNE dazwischenliegendes setDisc()/reset()
    // summieren sich zu einem sondenLauf(k1+k2+...) — sondenSimMs laeuft dabei einfach durch;
    // ERST ein erneutes setDisc()/reset() (neuer Kampf) setzt sie zurueck, NICHT dieser
    // Aufruf selbst (die Nullstellung lebt bewusst an EINER Stelle, reset(), statt hier UND
    // dort dieselbe Bedingung zu pflegen).
    sondenLauf:(ticks)=>{
      const n=Math.max(0,Math.floor(Number(ticks)||0));
      sondenAktiv=true;
      const zf=zeitFaktor();
      for(let i=0;i<n;i++){
        sondenSimMs+=1000/60;
        anzeigeSechzigstel(zf);
        stepFloats();
        // Dieselbe HUD-Nachfuehrung wie in loop() (s. dort): fuer den Kampf ruft stepSim()
        // updateHud() selbst, Feldspiel/Buehne/Bahn brauchen den Aufruf von aussen.
        if(istFeldspiel(disc))updateHudFeldspiel();
        else if(istBuehne(disc))updateHudBuehne();
        else if(istBahn(disc))updateHudBahn();
      }
      draw();
      return {disc, ticks:n, zeitFaktor:zf, simMs:+sondenSimMs.toFixed(1)};
    },
    // Kehrt zur echten Wanduhr zurueck (s. sondenLauf() oben) — z.B. wenn nach einem Sonden-
    // Lauf noch interaktiv per "Kampf starten" weitergespielt werden soll.
    // ENDSTAND-NACHLAUF (07.10., Opus-Review): ein im Sonden-Modus begonnener Nachlauf traegt
    // `seitMs` in Sonden-Zeit -- beim Wechsel auf die Wanduhr auf dieselbe verbleibende Dauer
    // umrechnen, sonst hinge er (Sonden-Zeit >> performance.now()) minutenlang.
    sondenAus:()=>{
      if(sondenAktiv&&endstandNachlauf){
        const vergangen=sondenSimMs-endstandNachlauf.seitMs;
        endstandNachlauf.seitMs=wandMs()-vergangen;
      }
      sondenAktiv=false;
    },
    renderProbe:(name,ani,feldspiel,dir,lunge,leinwand,vizPhase,anker,viz)=>{
      // LEINWAND (optional, Vorgabe 64): eine grosse Figur laeuft bei 64 Pixeln oben aus
      // dem Bild — der Sprite wird bei y-46*Z angesetzt und ist 64*Z hoch, bei Z=1,19 also
      // 76 Pixel ab -8,7. Eine Groessenmessung las die vier groessten Figuren dadurch zu
      // KLEIN und meldete eine Rangkorrelation von 0,67, wo in Wahrheit 1,00 stand. Der
      // Ankerpunkt waechst mit, damit die Figur weiter auf demselben relativen Boden steht.
      const gr=Math.max(64,Math.round(leinwand||64));
      const c=document.createElement("canvas"); c.width=gr; c.height=gr;
      const ctx=c.getContext("2d");
      // dir (0-3, optional) erzwingt eine Blickrichtung ueber vx/vy statt sich auf den
      // ani==="walk"-Normalfall (immer "rechts") zu verlassen — noetig, um Vollbild- und
      // Feuerwaffen-Ebenen aus allen vier Blattzeilen zu pruefen, nicht nur einer. lunge
      // (optional) ueberschreibt den festen 0.1-Normalfall, um einzelne Angriffs-Frames
      // (z.B. den Muendungsfeuer-Frame kurz vor Ende des Feuerwaffen-Zyklus) gezielt zu
      // pruefen statt nur die Standard-Momentaufnahme in der Mitte des Angriffs.
      // 0 hinten(vy<0), 1 links(vx<0), 2 vorn(vy>0), 3 rechts(vx>0), s. blickAus().
      const richtung=[[0,-5],[-5,0],[0,5],[5,0]];
      const [vx,vy]=dir!==undefined&&dir!==null?richtung[dir]:[ani==="walk"?5:0,0];
      // GROESSE MITGEBEN. Sie fehlte hier, und damit zeichnete die Sonde JEDE Figur mit
      // Faktor 1 — eine Groessenpruefung ueber renderProbe verglich also nur die
      // Rohbilder der Blaetter und sagte ueber die eingestellte Groesse gar nichts.
      // Gemessen fiel es auf, weil eine Figur der Groesse 5 hoeher gezeichnet wurde als
      // eine der Groesse 8. Aus dem Kader gelesen, nicht als Aufrufwert: die Sonde soll
      // zeigen, was das Spiel zeigt.
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const u={n:name,x:gr/2,y:gr*46/64,vx,vy,id:0,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        lunge:lunge!==undefined&&lunge!==null?lunge:((ani==="slash"||ani==="shoot")?0.1:0),
        down:ani==="hurt",side:0,hop:0};
      // vizPhase (optional, 13.09.): setzt dasselbe Feld, das stepHeben()/stepSchach() im
      // laufenden Spiel schreiben, damit sich EINE Requisiten-Phase gezielt ansteuern
      // laesst statt nur der, die der Fallback gerade liefert. Ohne laufendes Duell gibt
      // hebePhase() immer "boden" zurueck — die Ueberkopf-Phase "hoch" war ueber diese
      // Sonde bis dahin gar nicht messbar, und genau sie steht in Chris' Befund vom
      // 13.09. ("beim heben wird sie quasi weit ueber den kopf geworfen"). Dieselbe Rolle
      // wie `lunge`/`leinwand` darueber: ein Aufrufwert, der einen sonst festen Normalfall
      // ueberschreibt, rein diagnostisch — ohne Argument bleibt u.vizPhase undefined und
      // der Zeichenpfad waehlt exakt wie bisher.
      if(vizPhase!==undefined&&vizPhase!==null)u.vizPhase=vizPhase;
      // VIZ (optional, A0.1 19.09.): ein Objekt beliebiger viz*-Felder (u.vizMikro/
      // u.vizWaffe/u.vizFechtPhase/u.vizUhrSchlagT/u.vizEffekt/...), unveraendert auf `u`
      // kopiert -- dieselbe Rolle wie `vizPhase` direkt oberhalb, nur nicht auf ein einzelnes
      // Feld festgelegt. Ohne dieses Argument bleibt jedes viz*-Feld `undefined`, exakt wie
      // vor dieser Ergaenzung -- kein bestehender Aufrufer aendert sein Ergebnis. Noetig, um
      // die A0.1-Requisiten (Schachuhr/Schlaeger/Degen/Kampfkunst-Schuetzenkunst-Waffe/
      // Mikrofon/Effekt) an reiherMech/vollbild-Kreaturen von aussen (Playwright, ohne echtes
      // Duell) gezielt anzusteuern -- ohne laufendes stepShowcase()/stepSchach() waeren diese
      // Felder sonst nie gesetzt. Rein diagnostisch, kein rr(), kein Gameplay-Seiteneffekt.
      if(viz&&typeof viz==="object")Object.assign(u,viz);
      // ANKER (optional, 13.09. zweite Runde): der Zeichenpunkt lag hier fest auf (32,46),
      // UNABHAENGIG von `leinwand`. Eine groessere Leinwand gab einer grossen Figur damit
      // nur unten und rechts mehr Platz — nach OBEN klebte sie weiter an der Kante, weil
      // der Sprite bei y-46*Z ansetzt und bei Z=1,71 (Krag'Zul) schon bei -32 beginnt.
      // Genau daran scheiterte die Ueberkopf-Messung der groessten Kaderfiguren: die Sonde
      // meldete Scheitel 0 und Stangenmitte 0, beides nur die abgeschnittene Bildkante.
      // OHNE Argument bleibt es wortgleich bei (32,46) — jeder bestehende Aufrufer (und
      // jede im Repo dokumentierte Messung) zeichnet damit unveraendert.
      const ax=(anker&&typeof anker.x==="number")?anker.x:32;
      const ay=(anker&&typeof anker.y==="number")?anker.y:46;
      zeichneSprite(ctx,u,ax,ay,!!feldspiel);
      return c.toDataURL();
    },
    // ZEITFAHR-WESTE GEGEN DEN VOLLEN KADER (Review-Fund an PR #952, 16.09.): derselbe
    // Fehler wie beim urspruenglichen Aero-Helm-Entwurf darf sich hier nicht wiederholen —
    // "an ein, zwei Beispielfiguren sieht gut aus" ist keine Verifikation gegen die 17
    // tatsaechlichen SQUAD/OPP-Kaderfiguren, von denen JEDE eine eigene Kopf-/Vollbild-
    // Dekoration traegt (s. Kommentar bei ZF_BRUST/BAU). Rein diagnostisch wie renderProbe/
    // hockeyschlaegerProbe daneben: zeichnet die Figur GENAU wie renderProbe(name,"walk",
    // false,dir) (Anker fest bei 32/46, kein Live-Duell noetig) und haengt DANACH exakt die
    // PRODUKTIONS-Ankerformel/-Zeichenfunktion aus DISZIPLIN_PROP["time-trial"] an — kein
    // zweites, potenziell abweichendes Formel-Duplikat, dieselbe Rechnung wie in
    // zeichneSpurt(). `dir` (0-3, Default 3="rechts" — der auf der geraden Bahn praktisch
    // einzig erreichte Fall, s. Kommentar bei ZF_BRUST) waehlt die Blickrichtung wie bei
    // renderProbe. Kein rr()-Aufruf, kein Gameplay-Seiteneffekt.
    zeitfahrWesteProbe:(name,dir)=>{
      const c=document.createElement("canvas"); c.width=64; c.height=64;
      const ctx=c.getContext("2d");
      const richtung=[[0,-5],[-5,0],[0,5],[5,0]];
      const d=dir!==undefined&&dir!==null?dir:3;
      const [vx,vy]=richtung[d];
      const kaderEintrag=SQUAD.find(x=>x.n===name)||OPP.find(x=>x.n===name);
      const u={n:name,x:32,y:46,vx,vy,id:0,groesse:kaderEintrag?kaderEintrag.groesse??null:null,
        lunge:0,down:false,side:0,hop:0};
      zeichneSprite(ctx,u,32,46,false);
      const prop=DISZIPLIN_PROP["time-trial"];
      const bahnRicht=blickAus(u);
      const bp=prop.brust[bahnRicht]||prop.brust[2];
      const parcZ=groesseFaktor(u.groesse)*hoehenKorrektur(u)*bauSkala(BAU[name]||BAU_STD);
      prop.zeichne(ctx,32-32*parcZ+bp.x*parcZ,46-46*parcZ+bp.y*parcZ,parcZ,bahnRicht,"ebene");
      return c.toDataURL();
    },
    // Debug-Gegenstueck zu renderProbe, nur fuer die KADER-VORSCHAU (figur(), dieselbe
    // Funktion, die Kaderliste und Aufstellungs-Board fuer jeden Spieler aufrufen) statt
    // fuer die Live-Animation — damit sich beide Ansichten fuer denselben Namen ohne
    // Squad-Aufbau nebeneinanderstellen lassen (Sprite-Konsistenz-Checks, 25.08.). figur()
    // zeichnet selbst asynchron nach (setTimeout 300/1200, s. dort, wartet auf Bildladung),
    // deshalb hier ein Promise statt eines synchronen Rueckgabewerts.
    figurProbe:(name)=>new Promise(res=>{
      const c=figur({n:name});
      setTimeout(()=>res(c.toDataURL()),1500);
    }),
    // Debug-Zugriff auf zeichneHockeyschlaeger (02.09.) — noch NICHT verdrahtet (s.
    // Kommentar an der Funktion), deshalb ohne eigenen Sprite: reicht die Zeichenfunktion
    // roh nach draussen, damit ein zweiter Agent (Playwright, ohne UI) sie ohne Squad-/
    // Kampfaufbau aufrufen kann, um Handpositionen daran zu pruefen — dasselbe Prinzip wie
    // renderProbe/figurProbe daneben, nur fuer ein einzelnes Requisit statt eine ganze Figur.
    // groesse (optional, Default 96): auf 64 gesetzt deckt sich der Leinwand-Nullpunkt mit
    // dem von renderProbe (das ebenfalls eine 64x64-Leinwand zeichnet) — so lassen sich
    // beide PNGs deckungsgleich uebereinanderlegen, ohne Versatz auszurechnen.
    hockeyschlaegerProbe:(x,y,s,richtung,phase,groesse)=>{
      const c=document.createElement("canvas"); c.width=groesse||96; c.height=groesse||96;
      const cctx=c.getContext("2d"); cctx.imageSmoothingEnabled=false;
      const punkte=zeichneHockeyschlaeger(cctx,x??48,y??70,s??1,richtung??2,phase??"halten");
      return {dataUrl:c.toDataURL(), punkte};
    },
    // CYPHER-VIZ-PROBE (Ziel 4, Opus-Plan 7.1): rein diagnostisch, wie renderProbe/
    // figurProbe daneben — liest die fuenf viz*-Felder aller TEILNEHMER von aussen
    // (Playwright, ohne UI), damit sich die "immer nur EINER in der Mitte"-Garantie ohne
    // Pixel-Vergleich nachmessen laesst: `data.filter(d=>d.phase!=="ring").length` darf
    // ueber jede Sample-Reihe nie > 1 sein. Reines Lesen, kein Einfluss auf die Simulation.
    cypherVizProbe:()=>TEILNEHMER.map(u=>({id:u.id,n:u.n,phase:u.vizPhase,
      r:Math.round(u.vizR),a:Math.round((u.vizA||0)*100)/100,summe:u.summe,aktuell:u.aktuell})),
    // GAUNTLET-ZUG-PROBE (B1/B2/B4/B5, Fable 30.09., Paket 3): rein diagnostisch, wie
    // cypherVizProbe direkt darueber -- liest `stufe`/`familie`/`provoziert`/`schaden` der
    // komplett vorberechneten Runden aller Breaking-Teilnehmer von aussen (Playwright, ohne
    // UI), damit sich die neuen Felder nachweisen lassen, ohne den Canvas-Text zu parsen.
    // Reines Lesen aus bereits von baueGauntlet() vorberechneten Daten, kein Einfluss auf
    // die Simulation.
    gauntletZugProbe:()=>TEILNEHMER.filter(u=>u.runden&&u.runden.length).map(u=>({
      n:u.n,bout:u.bout,aktuell:u.aktuell,zuege:u.runden.length,
      stufen:u.runden.map(r=>r.stufe),familien:u.runden.map(r=>r.familie),
      provoziertAnzahl:u.runden.filter(r=>r.provoziert).length,
      schadenReihe:u.runden.map(r=>r.schaden)})),
    // STAFFEL-VIZ-PROBE (Ziel 6, Opus-Plan Abschnitt 5.2/6): rein diagnostisch, wie
    // cypherVizProbe direkt oberhalb — liest die stepStaffel()-eigenen viz*-Felder aller
    // LAEUFER von aussen. `vizInitDoneGesetzt:false` bei EINEM Laeufer beweist bereits, dass
    // stepStaffel() fuer das laufende Rennen noch nie aufgerufen wurde (die Lazy-Init in
    // stepStaffel setzt es beim allerersten Durchlauf) — das ist der schaerfere, code-nahe
    // Ton-Leck-Beweis fuer Geschwister-Bahn-Disziplinen (Takeshi/Zeitfahren/Spurt teilen
    // sich sfx()-Klangbausteine mit Staffel bis auf die Frequenz hinaus, ein reiner
    // Oszillator-Fingerabdruck waere dort mehrdeutig): stepStaffel() ist die EINZIGE Stelle,
    // die sfx("staffel",...) aufruft, und sie wird ausschliesslich ueber bahnBewegung()
    // erreicht, gegated auf art.staffel — laeuft eine andere Bahn-Disziplin, bleibt jedes
    // vizInitDoneGesetzt hier false. Reines Lesen, kein Einfluss auf die Simulation.
    staffelVizProbe:()=>(typeof LAEUFER!=="undefined"?LAEUFER:[]).map(u=>({
      n:u.n, seite:u.seite, bein:u.bein, aktiv:!!u.aktiv, durch:!!u.durch,
      vizInitDoneGesetzt:u.vizInitDone!==undefined,
      vizAnlauf:u.vizAnlauf===undefined?null:+u.vizAnlauf.toFixed(3),
      vizUebergabeT:u.vizUebergabeT===undefined?null:+u.vizUebergabeT.toFixed(3)})),
    // ZEITFAHREN-VIZ-PROBE (Chris' Fundliste 13.09.): rein diagnostisch, wie
    // cypherVizProbe/staffelVizProbe daneben — liest von aussen (Playwright, ohne UI) die
    // vier Groessen, an denen Chris' Beschwerden haengen, damit man sie MESSEN statt
    // vermuten kann:
    //   aniT       die globale Sprite-Animationsuhr `t`. Stand sie ueber ein ganzes Rennen
    //              still, ist der Laufzyklus jedes Sprites eingefroren ("alle schweben").
    //   standLive  der VORLAEUFIGE Rangpunktestand (bahnTeamstand().seiten) — die Zahl, die
    //              waehrend des Rennens oben im HUD steht.
    //   reihe      je Laeufer: Startzeit, Strecke, aktuelles Tempo, eigene Laufzeit und der
    //              vorlaeufige Platz. Damit laesst sich pruefen, ob die auf dem Bildschirm
    //              sichtbare Reihenfolge (nach `pos`) mit der Rangliste uebereinstimmt.
    // Reines Lesen, kein rr()-Aufruf, kein Einfluss auf die Simulation.
    zeitfahrenVizProbe:()=>{
      const L=(typeof LAEUFER!=="undefined"?LAEUFER:[]);
      const rl=L.length?bahnRangliste():{reihe:[],punkte:new Map()};
      const platz=new Map(rl.reihe.map((u,i)=>[u.id,i+1]));
      return {
        aniT:+t.toFixed(4), rennT:+rennT.toFixed(3), zeitFaktor:zeitFaktor(),
        standLive:L.length?bahnTeamstand().seiten:null,
        reihe:L.map(u=>({id:u.id, n:u.n, seite:u.seite,
          startT:+(u.startT||0).toFixed(2), pos:+u.pos.toFixed(4), v:+(u.v||0).toFixed(2),
          eigenzeit:u.fertig!=null?+bahnZeit(u).toFixed(3):+(rennT-(u.startT||0)).toFixed(3),
          fertig:u.fertig!=null, reserve:Math.round(u.reserve/Math.max(1,u.reserveMax)*100),
          leer:!!u.leer, platz:platz.get(u.id)||null,
          // stepZeitfahren-eigene viz*-Felder (Ziel 8): gelaufene Laufzyklen, sichtbare
          // Erschoepfung, Restwartezeit auf der Startrampe. Alle drei nur gelesen.
          vizSchritt:u.vizSchritt==null?null:+u.vizSchritt.toFixed(3),
          vizErschoepft:u.vizErschoepft==null?null:+u.vizErschoepft.toFixed(3),
          vizRampe:u.vizRampe==null?null:+u.vizRampe.toFixed(2)}))};
    },
    // BAHN-ANIMATIONS-PROBE (14.09., Bahn-Animation Staffel/Climbing/Takeshi): dieselbe
    // Idee wie zeitfahrenVizProbe()s Teil (A) direkt oberhalb, aber DISZIPLIN-GENERISCH statt
    // fest auf Time-Trial verdrahtet -- die globale Sprite-Uhr `aniT` (`t`) und je Laeufer
    // `vizSchritt` sind fuer jede der fuenf Bahn-Disziplinen dieselben zwei Groessen, an denen
    // haengt, ob der Laufzyklus in zeichneSprite() (`u.vizAniPhase!=null?u.vizAniPhase*n:
    // (t*7+u.id)`) steht oder laeuft. Nur gelesen, kein rr(), kein Einfluss auf die
    // Simulation -- exakt die Probe, mit der der Befund fuer diese PR gemessen wurde
    // (stepStaffel/stepParcours/stepClimbing setzten `u.vizSchritt` vor dieser PR nicht,
    // `aniT` steht auf der Bahn ohnehin immer still, s. bahnBewegung()-Kommentar).
    bahnVizProbe:()=>({
      disc, aniT:+t.toFixed(4), rennT:(typeof rennT!=="undefined")?+rennT.toFixed(3):null,
      reihe:(typeof LAEUFER!=="undefined"?LAEUFER:[]).map(u=>({id:u.id, n:u.n,
        fertig:u.fertig!=null, aktiv:!!u.aktiv, raus:!!u.raus,
        vizSchritt:u.vizSchritt==null?null:+u.vizSchritt.toFixed(3)}))
    }),
    // GEZEIGT = GEBUCHT, FIGUR FUER FIGUR (Chris 11.11.: "KEINE DEMOS mehr! das soll nicht einfach
    // abgespult werden! das muss sauber simuliert sein durch unsere engine"; Pilot Climbing,
    // docs/design/bahn-echte-simulation-rollout-11-11.md). Zwei reine Lese-Sonden, kein rr(),
    // kein Schreibzugriff auf LAEUFER/Saat/Wertung:
    //   bahnFigurenProbe()   die Bahn, wie sie GERADE gezeichnet wird: je Laeufer Name (= die
    //                        PixelLab-Figur, pixelFigurLaden(u.n)), Seite, Motor-Fortschritt
    //                        `pos`, die gezeichnete Stelle laeuferXY() und -- an der Wand -- der
    //                        gezeichnete Hoehenanteil climbAnzeigeAnteil().
    //   bahnSpurProbe(bd,s)  der GEBUCHTE Lauf (dieselbe Schleife wie bahnLauf(): M.bau(saat),
    //                        stepSpurt(1/60) bis done/rennT>=90), aber mit `pos` je Laeufer nach
    //                        JEDEM Tick mitgeschrieben. Danach M.zurueck() wie bahnLauf().
    // tests/bahn-climbing-gezeigt-gleich-gebucht.test.ts legt beide nebeneinander.
    bahnFigurenProbe:()=>{
      if(!istBahn(disc)||typeof LAEUFER==="undefined")return null;
      const wand=istWand();
      return {disc, rennT, wand,
        laeufer:LAEUFER.map(u=>{ const p=laeuferXY(u);
          return {id:u.id, n:u.n, seite:u.seite, pos:u.pos, fertig:u.fertig!=null, x:p.x, y:p.y,
            anzeige:wand?climbAnzeigeAnteil(u):null, sturz:wand?u.vizFallVon!=null:false,
            figurAngemeldet:pixelFigurenImSpiel.includes(u.n)}; })};
    },
    bahnSpurProbe:(bd,saat)=>{
      if(typeof BAHN_ART==="undefined"||!BAHN_ART[bd])return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const gesichert=M.sichern(); M.vorher(); M.bau(saat||1337);
      const spur=[]; let guard=0;
      stumm=true;
      try{ while(!done&&rennT<bahnMaxT()&&guard<20000){ stepSpurt(1/60); guard++; spur.push(LAEUFER.map(u=>u.pos)); } }
      finally { stumm=false; }
      const namen=LAEUFER.map(u=>({id:u.id, n:u.n, seite:u.seite}));
      M.zurueck(gesichert);
      return {disziplin:bd, saat:saat||1337, namen, spur};
    },
    // TON-SCHICHT-PROBE (PR 0, Abschnitt 3.1): rein diagnostisch, wie renderProbe/figurProbe
    // daneben — ruft sfx()/tonLoopStart()/tonLoopStop() von aussen auf (Playwright, ohne
    // UI-Klick) und meldet zurueck, ob dabei ein Fehler geworfen wurde. Ein Aufruf VOR der
    // ersten Nutzergeste MUSS ok:true liefern (stiller No-Op) — das ist die Autoplay-
    // No-Op-Garantie aus dem Plan, hier von aussen pruefbar.
    sfxProbe:(disziplin,ereignis,vol)=>{
      try{ sfx(disziplin,ereignis,vol); return {ok:true}; }
      catch(e){ return {ok:false, fehler:String(e)}; }
    },
    tonLoopProbe:(disziplin)=>{
      try{ tonLoopStart(disziplin); tonLoopStop(); return {ok:true}; }
      catch(e){ return {ok:false, fehler:String(e)}; }
    },
    renderFeldBoden:(disc)=>{ feldspielDisc=disc||feldspielDisc; bodenFeldspiel(); return cv.toDataURL(); },
    diagPositionen:(saat)=>{
      feldspielDisc="basketball"; bauFeldspiel(saat||1337);
      const eimer=[]; let naechster=5;
      while(!done&&fsT<125){
        stepFeldspiel(1/60);
        if(fsT>=naechster){
          eimer.push({t:Math.round(fsT),
            x:[...FSTEAM[0],...FSTEAM[1]].map(u=>Math.round(u.x)),
            // y ergaenzt (Fable-Spacing-Fix, 25.08.): der Court ist links/rechts
            // gerichtet (Korb-zu-Korb-Achse), Verteilung UEBER die Spielfeldbreite zeigt
            // sich also in y, nicht in x — ohne y liest man nur "die Gruppe wandert" statt
            // "die Gruppe faechert sich auf".
            y:[...FSTEAM[0],...FSTEAM[1]].map(u=>Math.round(u.y)),
            ballSeite:fsLive?fsLive.amBall:null});
          naechster+=5;
        }
      }
      return eimer;
    },
    // ANTI-STACKING-MESSUNG (30.08.): der paarweise MINDESTABSTAND aller zwoelf Figuren,
    // je Tick gemessen (nicht alle 0,5s wie diagDetail — ein Ineinanderfallen dauert oft
    // nur ein paar Frames und faellt aus einem 0,5s-Raster heraus). Gibt sowohl die
    // SIMULATIONS-Positionen (u.x/u.y) als auch die ZEICHEN-Positionen zurueck (dieselben
    // plus dem Versatz aus zeichenVersatzSchritt, s. dort) — genau die Trennung, um die es
    // beim Stacking geht: die Spiellogik darf ihre Abstaende behalten, das Bild nicht.
    // Read-only wie diagDetail/diagPositionen daneben.
    // Optionaler dritter Parameter (Football-Review, 03.09.): welche Feldspiel-Disziplin
    // gebaut wird, Vorgabe weiter "basketball" — dieselbe Anti-Stacking-Messung liest sich
    // damit auch fuer Football/Hockey ab, ohne den Aufruf fuer Basketball zu aendern.
    diagAbstaende:(saat,bis,dId)=>{
      feldspielDisc=dId||"basketball"; bauFeldspiel(saat||1337);
      const stufen=[12,18,24,30];
      const leer=()=>({min:1e9,frames:0,unter:stufen.map(()=>0),summeMin:0});
      const sim=leer(), zei=leer(), fw=leer();
      const paarMin=(hol)=>{
        const a=[...FSTEAM[0],...FSTEAM[1]].map(hol);
        let m=1e9;
        for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)
          m=Math.min(m,Math.hypot(a[i].x-a[j].x,a[i].y-a[j].y));
        return m;
      };
      const buche=(z,m)=>{ z.frames++; z.min=Math.min(z.min,m); z.summeMin+=m;
        stufen.forEach((s,i)=>{ if(m<s)z.unter[i]++; }); };
      let guard=0;
      while(!done&&fsT<(bis||60)&&guard<40000){
        stepFeldspiel(1/60); guard++;
        const mSim=paarMin(u=>({x:u.x,y:u.y}));
        buche(sim,mSim);
        // Zeichen-Versatz genauso fortschreiben, wie es zeichneFeldspiel je Bild tut —
        // sonst misst man die Zielwerte statt der wirklich gezeigten (eingeschwungenen).
        if(typeof zeichenVersatzSchritt==="function")zeichenVersatzSchritt();
        buche(zei,paarMin(u=>({x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)})));
        if(fsLive&&fsLive.phase==="freiwurf")buche(fw,paarMin(u=>({x:u.x+(u._zvx||0),y:u.y+(u._zvy||0)})));
      }
      const fasse=(z)=>({minAbstand:+z.min.toFixed(1),frames:z.frames,
        mittlererMin:z.frames?+(z.summeMin/z.frames).toFixed(1):null,
        anteilUnter:Object.fromEntries(stufen.map((s,i)=>[s,z.frames?+(z.unter[i]/z.frames*100).toFixed(1):0]))});
      return {stufen,sim:fasse(sim),zeichnung:fasse(zei),freiwurf:fasse(fw)};
    },
    // KLUMPEN-MESSUNG (Benchmark Basketball, 17.11., docs/design/spacing-modul-17-11.md):
    // Chris: "alle laufen immer nur als klumpen gefuehlt rum ... niemand steht mal separat und
    // ist frei fuer einen pass". Gemessen je Tick der LAUFENDEN Phase (keine Freiwurf-/
    // Viertelpause), Simulationspositionen, read-only wie diagAbstaende daneben:
    //   * mitAbstand    mittlerer paarweiser Abstand zwischen Mitspielern (px)
    //   * naechsterMit  mittlerer Abstand zum naechsten Mitspieler (px)
    //   * klumpen3      Anteil Ticks, in denen >=3 Spieler (beliebige Teams) in einem Kreis
    //                   von `r` px um einen von ihnen stehen
    //   * klumpenMit3   dasselbe nur unter Mitspielern
    //   * ballNah       mittlere Zahl Spieler (ohne Ballfuehrer) im Umkreis 80 px um den Ball
    //   * passFrei      Anteil Ticks mit Ballfuehrer, in denen MINDESTENS ein Mitspieler frei
    //                   anspielbar ist (offenheitFuerPass >= 1: Decker >= 60 px weg und keine
    //                   Passlinie verstellt), dazu die mittlere Zahl freier Anspielstationen
    //   * breite        mittlere Standardabweichung der Angreifer-y (Feldbreite-Nutzung, px)
    diagSpacing:(saaten,bis,dId,r)=>{
      const R=r||45, n=saaten||6, dauer=bis||120;
      const acc={ticks:0,mit:0,mitN:0,nn:0,nnN:0,k3:0,km3:0,ballNah:0,ballTicks:0,frei1:0,freiN:0,breite:0};
      for(let i=0;i<n;i++){
        feldspielDisc=dId||"basketball"; bauFeldspiel(1337+i*7919);
        let guard=0;
        while(!done&&fsT<dauer&&guard<60000){
          stepFeldspiel(1/60); guard++;
          if(!fsLive||fsLive.phase!=="laufend")continue;
          const feld=FSTEAM.map(t=>t.filter(u=>!stehtImTor(u)&&aufDemEis(u)));
          const alle=[...feld[0],...feld[1]];
          acc.ticks++;
          for(const t of feld){
            for(let a=0;a<t.length;a++){
              let best=1e9;
              for(let b=0;b<t.length;b++){ if(a===b)continue; const d=dist(t[a],t[b]); if(b>a){acc.mit+=d;acc.mitN++;} if(d<best)best=d; }
              if(best<1e9){acc.nn+=best;acc.nnN++;}
            }
          }
          const klumpen=(menge)=>menge.some(u=>menge.filter(v=>v!==u&&dist(u,v)<R).length>=2);
          if(klumpen(alle))acc.k3++;
          if(feld.some(t=>klumpen(t)))acc.km3++;
          const tr=fsLive.ball.traeger;
          if(tr&&!fsLive.ball.flug){
            acc.ballTicks++;
            acc.ballNah+=alle.filter(u=>u!==tr&&dist(u,tr)<80).length;
            const frei=feld[tr.side].filter(m=>m!==tr&&offenheitFuerPass(tr,m)>=0.999).length;
            if(frei>0)acc.frei1++; acc.freiN+=frei;
            const ys=feld[tr.side].map(u=>u.y), my=ys.reduce((s,y)=>s+y,0)/ys.length;
            acc.breite+=Math.sqrt(ys.reduce((s,y)=>s+(y-my)*(y-my),0)/ys.length);
          }
        }
      }
      const f=(x,d)=>+x.toFixed(d==null?1:d);
      return {spiele:n,dauer,r:R,ticks:acc.ticks,
        mitAbstand:f(acc.mit/Math.max(1,acc.mitN)), naechsterMit:f(acc.nn/Math.max(1,acc.nnN)),
        klumpen3Prozent:f(acc.k3/Math.max(1,acc.ticks)*100), klumpenMit3Prozent:f(acc.km3/Math.max(1,acc.ticks)*100),
        ballNah:f(acc.ballNah/Math.max(1,acc.ballTicks),2),
        passFreiProzent:f(acc.frei1/Math.max(1,acc.ballTicks)*100), freieAnspielstationen:f(acc.freiN/Math.max(1,acc.ballTicks),2),
        breite:f(acc.breite/Math.max(1,acc.ballTicks))};
    },
    // SPIELZUG-SONDE (Benchmark Basketball Runde 2, 17.11., LAUFWEG-MODUL): zaehlt je Spiel, wie
    // oft die Laufwege mit Absicht wirklich vorkommen (Backdoor-Cuts, Give-and-Go, Screens,
    // Pick-and-Roll/-Pop, Post-ups, Fast-Breaks, Deny, Help-Rotation), welche Pass-Arten und
    // Wurf-Absichten gezeigt werden und bei wie vielen Wuerfen ausgeboxt wird. Read-only wie
    // diagSpacing: dieselben Saaten, volle Spiellaenge, Werte als Mittel je Spiel.
    // TEAMFOUL-/BONUS-MODUL: Stand im laufenden Viertel (read-only, fuer HUD/Scorebug).
    teamFouls:()=>{ const r=foulRegelVon(); if(!r)return null; tfViertelPruefen();
      return {viertel:tfStand.viertel,fouls:[...tfStand.fouls],bonus:[0,1].map(sd=>tfStand.fouls[sd]>=r.bonusAb),bonusAb:r.bonusAb}; },
    // KAMERA-MODUL: an/aus (Totale), gibt den neuen Zustand zurueck. Reine Anzeige.
    // EFFEKT-/TON-MODUL: Synth-Ton an/aus (gemerkt), gibt den Zustand zurueck.
    bkSynthTon:(an)=>{ if(an!=null){ bkSynthAn=!!an; try{ localStorage.setItem("bkSynthTon",bkSynthAn?"1":"0"); }catch(e){} } return bkSynthAn; },
    feldKamera:(an)=>{ if(an!=null)fkAn=!!an; fkZustand=null; return fkAn; },
    diagSpielzuege:(n,dId)=>{
      const N=n||12, summe={}; let wuerfe=0, mitBoxout=0, boxerSumme=0, besitze=0, proben=0, aussen=0, maxQuer=0;
      // SEITENLINIEN-PROBE (Review PR #1562): jede Spielerposition je Tick gegen das gezeichnete
      // Feld (Laengs W*0,06..W*0,94, quer H/2 +- 7,5 m). Abnahme: 0 Proben ausserhalb.
      const halbQuer=7.5*BK_FIBA.my;
      for(let i=0;i<N;i++){
        feldspielDisc=dId||"basketball"; bauFeldspiel(1337+i*7919);
        let guard=0, flugAkt=null, maxBox=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++;
          for(const t of FSTEAM)for(const u of t){ proben++; const q=Math.abs(u.y-H/2); if(q>maxQuer)maxQuer=q;
            if(q>halbQuer+0.5||u.x<W*0.06-0.5||u.x>W*0.94+0.5)aussen++; }
          const fl=fsLive&&fsLive.ball.flug;
          if(fl&&(fl.art==="wurf"||fl.art==="alley")){
            if(fl!==flugAkt){ flugAkt=fl; wuerfe++; maxBox=0; }
            const n2=FSTEAM[1-fl.schuetze.side].filter(v=>lwZ(v).boxt).length;
            if(n2>maxBox){ if(maxBox===0&&n2>0)mitBoxout++; boxerSumme+=n2-maxBox; maxBox=n2; }
          }
        }
        besitze+=lwBesitzNr;
        for(const k in lwZaehler)summe[k]=(summe[k]||0)+lwZaehler[k];
        for(const k in tfZaehler)summe["foul_"+k]=(summe["foul_"+k]||0)+tfZaehler[k];
      }
      const je={}; for(const k of Object.keys(summe).sort())je[k]=+(summe[k]/N).toFixed(2);
      return {spiele:N,jeSpiel:je,besitzeJeSpiel:+(besitze/N).toFixed(1),wuerfeJeSpiel:+(wuerfe/N).toFixed(1),
        ausboxenAnteilWuerfe:+(mitBoxout/Math.max(1,wuerfe)*100).toFixed(1),boxerJeWurf:+(boxerSumme/Math.max(1,wuerfe)).toFixed(2),
        seitenlinie:{proben,ausserhalb:aussen,maxQuerPx:+maxQuer.toFixed(1),halbQuerPx:+halbQuer.toFixed(1)}};
    },
    // GEZEIGT = GEBUCHT (Benchmark Basketball 17.11.): prueft fuer jeden Wurf aus n Spielen, ob
    // die gebuchte Stufe (Zweier/Dreier) zur GEZEICHNETEN FIBA-Linie passt — rein geometrisch in
    // Metern aus BK_FIBA, unabhaengig von der Logik-Metrik — und ob die angezeigte Punktzahl
    // (fsPunkte, Anzeigetafel) der Summe der gebuchten Spielerpunkte entspricht. Read-only.
    diagGezeigtGebucht:(n)=>{
      const F=BK_FIBA; let wuerfe=0, dreier=0, falsch=0, punkteFalsch=0, spiele=0; const faelle=[];
      for(let i=0;i<(n||6);i++){
        feldspielDisc="basketball"; bauFeldspiel(4242+i*131); spiele++;
        let letzterFlug=null, guard=0;
        while(!done&&guard<60000){
          stepFeldspiel(1/60); guard++;
          const fl=fsLive&&fsLive.ball.flug;
          if(fl&&fl!==letzterFlug&&fl.art==="wurf"&&!fl.zug){
            letzterFlug=fl; wuerfe++;
            const dxm=(fl.von.x-korbXVon(fl.schuetze.side))/F.mx, dym=(fl.von.y-H/2)/F.my;
            const hinterLinie=Math.abs(dym)>=6.6||Math.hypot(dxm,dym)>=6.75;
            const gebuchtDrei=fl.punkte===3;
            if(gebuchtDrei)dreier++;
            if(hinterLinie!==gebuchtDrei){ falsch++; if(faelle.length<8)faelle.push({dxm:+dxm.toFixed(2),dym:+dym.toFixed(2),tier:fl.tier,punkte:fl.punkte}); }
          }
        }
        const summe=[0,1].map(s=>FSTEAM[s].reduce((a,u)=>a+(u.punkte||0),0));
        if(summe[0]!==fsPunkte[0]||summe[1]!==fsPunkte[1])punkteFalsch++;
      }
      return {spiele,wuerfe,dreier,stufeFalsch:falsch,anzeigeUngleichBuchung:punkteFalsch,faelle};
    },
    // SZENEN-SONDE FUER SCREENSHOTS (Benchmark Basketball, 17.11.,
    // scripts/screenshot-basketball-benchmark.mjs): baut ein Feldspiel mit fester Saat und
    // spult die Simulation (gleiche Schritte wie das Spiel) bis zu einer benannten Situation
    // vor, dann bleibt der Zustand stehen und der laufende Zeichen-Loop zeigt genau dieses Bild.
    // Situationen: "aufbau" (Halbfeld-Angriff steht, Ballfuehrer seit >=2,5 s), "wurf" (Wurf
    // kurz vor dem Ring), "dreier" (dasselbe, nur Dreier), "treffer" (Ball gerade im Netz),
    // "rebound" (freier Ball nach Fehlwurf). `ab` = fruehester Spielzeitpunkt (s).
    szeneFeldspiel:(saat,situation,ab,dId,jeSeite)=>{
      feldspielDisc=dId||"basketball";
      // HOCKEY-ROLLEN (28.11.): `jeSeite` baut die Szene mit dieser Feldgroesse (2 gegen 2, 3 gegen 3 ...); danach gleich zurueck.
      { const art=FELDSPIEL_ART[feldspielDisc], alt=art&&art.jeSeite; if(jeSeite&&art)art.jeSeite=jeSeite;
        try{ bauFeldspiel(saat||1337); } finally { if(jeSeite&&art)art.jeSeite=alt; } }
      const start=ab||0; let guard=0, nachTreffer=null;
      const passt=()=>{
        if(!fsLive||fsT<start)return false;
        const fl=fsLive.ball.flug;
        if(situation==="aufbau")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&!fl&&fsLive.angriffSeit>=2.5;
        if(situation==="wurf")return !!fl&&(fl.art==="wurf"||fl.art==="alley")&&fl.t/fl.dauer>=0.8;
        if(situation==="dreier")return !!fl&&fl.art==="wurf"&&fl.fern&&fl.t/fl.dauer>=0.55;
        if(situation==="rebound")return !!fsLive.ball.frei&&!!fsLive.reboundKampf&&fsLive.reboundKampf.t>0.2;
        // Runde 2 (LAUFWEG-MODUL): Spielzuege und Wurf-Absichten, je im sichtbarsten Moment.
        const alle=()=>[...FSTEAM[0],...FSTEAM[1]];
        if(situation==="backdoor")return fsLive.phase==="laufend"&&alle().some(u=>{const z=lwZ(u); return z.art==="backdoor"&&z.bis-fsT<0.75;});
        if(situation==="pick")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&lwZ(fsLive.ball.traeger).art==="pnr"&&feldLogikDist(fsLive.ball.traeger,{x:korbXVon(fsLive.ball.traeger.side),y:H/2})<135&&alle().some(u=>u.screent&&fsT<u.screent.bis&&fsT>u.screent.bis-0.7);
        if(situation==="roll")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&alle().some(u=>u.rollBis>fsT&&u.rollBis-fsT<1.1&&u.side===fsLive.ball.traeger.side);
        if(situation==="postup")return !!fsLive.ball.traeger&&lwZ(fsLive.ball.traeger).art==="postup"&&fsT-lwZ(fsLive.ball.traeger).postSeit>0.4;
        if(situation==="ausboxen")return !!fl&&fl.art==="wurf"&&fl.t/fl.dauer>=0.85&&FSTEAM[1-fl.schuetze.side].filter(v=>lwZ(v).boxt).length>=4;
        if(situation==="fastbreak")return !!fsLive.fastbreak&&fsT<fsLive.fastbreak.bis&&fsLive.fastbreak.bis-fsT<1.9&&!!fsLive.ball.traeger;
        // BASKETBALL-DEFENSE (28.11., Sichtpruefung docs/design/basketball-bau-28-11.md): Help Defense mitten im Hilfe-Fenster,
        // die Momente direkt nach Steal/Block/Stoerung/Offensivfoul (juengster Schwebetext) und ein Konter gegen einen Muede.
        if(situation==="hilfe")return fsLive.phase==="laufend"&&!!fsLive.ball.traeger&&!fl&&alle().some(u=>(bbRolle(u)||{}).hilfe&&u.hilfeBis-fsT>bbR.hilfeFenster-0.35&&u.hilfeBis-fsT<bbR.hilfeFenster-0.1);
        if(situation==="steal"||situation==="block"||situation==="gestoert"||situation==="offensivfoul"){
          const w={steal:"STEAL!",block:"BLOCK!",gestoert:"GESTÖRT!",offensivfoul:"OFFENSIVFOUL!"}[situation];
          const f=floats[floats.length-1]; return !!f&&f.txt===w&&!f._szeneGesehen&&(f._szeneGesehen=true);
        }
        // HOCKEY-ROLLEN (28.11., Sichtpruefung docs/design/hockey-rollen-bau-28-11.md): eigener Angriff steht (die Defensive
        // an der blauen Linie bzw. dahinter), Help Defense (die Defensive geht vor dem eigenen Tor auf den Puckfuehrer),
        // Schuss mit einem Verteidiger in der Schusslinie, Block.
        if(situation==="hk-angriff"){ const t=fsLive.ball.traeger; return fsLive.phase==="laufend"&&!!t&&!fl&&fsLive.angriffSeit>=2.2
          &&Math.abs(t.x-korbXVon(t.side))<(RINK().r-RINK().l)*0.33; }
        if(situation==="hk-hilfe"){ const t=fsLive.ball.traeger; if(!t||fl)return false;
          return FSTEAM[1-t.side].some(v=>hkIstD(v)&&v.deckt!==t&&dist(v,t)<40&&dist(t,{x:korbXVon(t.side),y:H/2})<hkR.dHilfeRadius); }
        if(situation==="hk-schusslinie"){ if(!fl||fl.art!=="wurf"||fl.t/fl.dauer<0.25||fl.t/fl.dauer>0.5)return false;
          const tor={x:korbXVon(fl.schuetze.side),y:H/2};
          return FSTEAM[1-fl.schuetze.side].some(v=>!stehtImTor(v)&&hkIstD(v)&&distZuLinie(v,fl.von,tor)<22); }
        if(situation==="muede")return !!fsLive.fastbreak&&fsLive.fastbreak.muede&&fsT<fsLive.fastbreak.bis&&!!fsLive.ball.traeger&&alle().some(u=>bbMuede(u));
        if(situation==="lob"||situation==="bodenpass")return !!fl&&fl.art==="pass"&&LW_PASS.get(fl)===situation&&fl.t/fl.dauer>=0.45&&fl.t/fl.dauer<=0.6;
        // Effekt-Momente (EFFEKT-/TON-MODUL): kurz nach dem Ereignis am Ring/Blockpunkt.
        if(situation==="fx-dunk"||situation==="fx-ring"||situation==="fx-block"){
          const e=bkFx[bkFx.length-1], tt=e?bkAnzeigeUhr-e.t0:-1;
          if(situation==="fx-dunk")return !!e&&e.art==="treffer"&&e.dunk&&tt>=0.09&&tt<0.2;
          if(situation==="fx-ring")return !!e&&e.art==="ring"&&!e.brett&&tt>=0.04&&tt<0.15;
          return !!e&&e.art==="block"&&tt>=0.08&&tt<0.2;
        }
        if(situation==="spotup"||situation==="pullup"||situation==="drive"){
          const w=alle().find(u=>lwZ(u).wurfArt===situation&&bkAnzeigeUhr-lwZ(u).wurfT>0.25&&bkAnzeigeUhr-lwZ(u).wurfT<0.32); return !!w; }
        if(situation==="treffer"){
          if(nachTreffer!=null)return fsT>=nachTreffer;
          if(fl&&fl.art==="wurf"&&fl.treffer&&fl.t+1/60>=fl.dauer)nachTreffer=fsT+0.12;
          return false;
        }
        return false;
      };
      const laengen=[]; // floats-Laenge der letzten 30 Ticks (s. unten)
      while(!done&&guard<60000){ laengen.push(floats.length); if(laengen.length>30)laengen.shift(); stepFeldspiel(1/60); guard++; if(passt())break; }
      vpSichtbarBis=0; // Viertelpausen-Tafel (Wandzeit) nicht ueber das Standbild legen
      // Schwebetexte aus dem Vorspulen ("STEAL!", "BLOCK!" laengst vergangener Szenen) nicht ins
      // Standbild uebernehmen — nur die der letzten halben Sekunde (30 Ticks) bleiben (Runde 2).
      if(laengen.length)floats.splice(0,Math.min(floats.length,laengen[0]));
      return {gefunden:!done&&guard<60000, t:+fsT.toFixed(2), punkte:[...fsPunkte]};
    },
    // BILDFOLGEN (Basketball-Bau 28.11.): nach szeneFeldspiel() die Simulation `ticks` Sechzigstel weiterlaufen lassen (gleiche
    // Schritte wie das Spiel, Schwebetexte laufen mit), dann HUD und Bild nachziehen -- mehrere Frames derselben Szene.
    szeneSchritt:(ticks)=>{
      const n=Math.max(0,Math.floor(Number(ticks)||0));
      for(let i=0;i<n&&!done;i++){ stepFeldspiel(1/60); stepFloats(); }
      vpSichtbarBis=0;
      updateHudFeldspiel(); renderWertungTabelle(); draw();
      return {t:+fsT.toFixed(2), punkte:[...fsPunkte]};
    },
    // ABNAHME DER BEWEGUNGS-DYNAMIK (30.08., Chris' Frage sinngemaess: "kommt der
    // Schnelle jetzt WIRKLICH frueher an, oder sieht es nur so aus?"). Spielt N Spiele
    // headless durch (Muster von diagAbstaende/spieleBasketball daneben, read-only) und
    // zaehlt genau die drei Dinge, an denen die neue Mechanik haengt:
    //   * ausbrueche  — wie oft ueberhaupt ein Ausbruch gestartet wurde, und wie oft der
    //                   Ausbrecher den Ball dann auch bekam,
    //   * vorstoss    — der X-Vorsprung des Ausbrechers vor dem Ballfuehrer waehrend
    //                   seines Fensters (in Feldbreiten-Prozent), also das, was Chris
    //                   sieht: laeuft da wirklich einer vorweg?
    //   * deckung     — mittlerer Deckerabstand, getrennt nach Mismatch-Staerke, plus
    //                   der Anteil der Ticks, in denen ein Verteidiger seinen Mann
    //                   gerade aus den Augen verloren hat.
    diagDynamik:(saaten,bis)=>{
      const n=saaten||8, dauer=bis||90;
      let ausbrueche=0, mitBall=0, spiele=0;
      let vorsprungSumme=0, vorsprungTicks=0;
      const deck={schwach:{s:0,n:0},stark:{s:0,n:0}};
      let verlorenTicks=0, deckTicks=0, verlorenEreignisse=0, mismatchSumme=0;
      // Merkt je Spieler den zuletzt gesehenen Wert von verlorenBis — steigt er, ist das
      // ein NEUER Sichtverlust (und nicht derselbe, der noch laeuft).
      const zuletztVerloren=new Map();
      for(let i=0;i<n;i++){
        feldspielDisc="basketball"; bauFeldspiel(1337+i*7919); spiele++;
        // EIN Ausbruch = ein Fenster, erkannt an `ausbruchBis` (nicht an der Person: der
        // schnellste Spieler bricht ueber ein Spiel hinweg mehrfach aus, und `fastbreak`
        // selbst wird bei jedem Ballwechsel geloescht).
        let laeuft=null, laeuftBis=0, hatteBall=false, guard=0;
        while(!done&&fsT<dauer&&guard<40000){
          stepFeldspiel(1/60); guard++;
          if(!fsLive)continue;
          const a=fsLive.fastbreak?fsLive.fastbreak.ausbrecher:null;
          if(a&&(a!==laeuft||a.ausbruchBis!==laeuftBis)){
            ausbrueche++; laeuft=a; laeuftBis=a.ausbruchBis; hatteBall=false;
          }
          if(laeuft&&fsT<laeuftBis){
            if(laeuft.hatBall&&!hatteBall){ mitBall++; hatteBall=true; }
            const t=fsLive.ball.traeger;
            if(t&&t!==laeuft){
              // Vorsprung Richtung ANGRIFFSKORB, auf die Feldbreite normiert.
              const richtung=laeuft.side===0?1:-1;
              vorsprungSumme+=(laeuft.x-t.x)*richtung/W*100; vorsprungTicks++;
            }
          }
          // Gezaehlt wird NUR, wer gerade wirklich verteidigt (sein Team hat den Ball
          // nicht) — `deckt` traegt jeder der zwoelf Spieler dauerhaft, auch im eigenen
          // Angriff, und ein Nenner ueber alle zwoelf halbierte jede Quote hier optisch.
          for(const team of FSTEAM)for(const u of team){
            if(!u.deckt||u.side===fsLive.amBall)continue;
            deckTicks++;
            mismatchSumme+=(u.mismatchTempo||0);
            if(fsT<(u.verlorenBis||0))verlorenTicks++;
            if((u.verlorenBis||0)>zuletztVerloren.get(u)){ verlorenEreignisse++; }
            zuletztVerloren.set(u,u.verlorenBis||0);
            const eimer=(u.mismatchTempo||0)>0.25?deck.schwach:deck.stark;
            eimer.s+=dist(u,u.deckt); eimer.n++;
          }
        }
      }
      const mit=(z)=>z.n?+(z.s/z.n).toFixed(1):null;
      return {spiele, ausbrueche, ausbruecheJeSpiel:+(ausbrueche/spiele).toFixed(2),
        ausbrecherMitBall:mitBall,
        vorsprungProzentFeld:vorsprungTicks?+(vorsprungSumme/vorsprungTicks).toFixed(1):null,
        mismatchMittel:deckTicks?+(mismatchSumme/deckTicks).toFixed(2):0,
        deckerAbstandMismatch:mit(deck.schwach), deckerAbstandEbenbuertig:mit(deck.stark),
        mannVerlorenJeSpiel:+(verlorenEreignisse/spiele).toFixed(1),
        anteilMannVerloren:deckTicks?+(verlorenTicks/deckTicks*100).toFixed(1):0};
    },
    // RANGTREUE-SONDE (NBA2K-Modell-Runde, 01.09., s. docs/design/battle-mode-nba2k-modell-plan.md).
    // Read-only wie diagDynamik/spieleBasketball daneben — spielt n Basketballspiele headless
    // durch und gibt je Spiel je Spieler genau die Groessen zurueck, die die neue Abnahme
    // braucht:
    //   * eig            — die Eignung des Spielers (basisWert+Slot+Form), der SOLL-Rang
    //   * wert           — dieselbe Impact-Formel wie MOTOREN.basketball.wert(), der IST-Rang
    //   * Boxscore       — Punkte/Rebounds/Assists/Steals/Bloecke/Verluste/FG
    //   * fgOffen/fgEng  — Feldwuerfe getrennt nach Deckerabstand im Abwurfmoment
    //                      (>=BEDRAENGT_RADIUS = offen), fuer die zwei Rollenproben
    //   * decker         — WER ihn ueber das Spiel hinweg tatsaechlich gedeckt hat (der
    //                      Verteidiger mit den meisten Deckungs-Ticks, waehrend seine Seite
    //                      angriff) samt Anteil — die Manndeckung wird live nachgezogen
    //                      (zuordneDeckung), ein Endstand-Schnappschuss waere irrefuehrend
    //   * ballwechsel    — wie oft fsLive.amBall in einem Spiel kippte (die "Ballbesitze"-
    //                      Zahl, an der Eingriff (d) haengt)
    // `jeSeite` setzt die Feldgroesse fuer die Dauer der Messung um (2v2/4v4/6v6, s.
    // resolveDisciplinePlayerCount in lib/resolve/rank-to-points.ts — playerCount ist im
    // echten Spiel NICHT fix) und wird danach zurueckgesetzt.
    // Generische Abnahme-Sonde fuer ALLE Feldspiel-Disziplinen (Hockey-Plan PR 0).
    // basketballProbe bleibt als Alias erhalten, damit bestehende Aufrufer
    // (scripts/miss-basketball-rangtreue.mjs) unveraendert weiterlaufen.
    feldspielProbe,
    basketballProbe:(opt)=>feldspielProbe("basketball",opt),
    // TEMP-DIAGNOSE (Spacing-Untersuchung, 26.08.): wie diagPositionen, aber feiner (alle 0.5s
    // statt 5s) und mit hatBall/slotIdx/deckt-Namen, um zu sehen, WELCHER Spieler wann wohin
    // zieht, nicht nur die nackte Punktwolke — s. SEITEN-BALANCE-FIX-Kommentar bei SLOTS oben.
    diagDetail:(saat,bis,fokusName)=>{
      feldspielDisc="basketball"; bauFeldspiel(saat||1337);
      // fokusName wie bei spieleBasketball (s. dort): erlaubt es, die Doppel-Dichte um
      // einen markierten Spieler direkt aus den Positionen zu messen, statt sie aus
      // Wurfereignissen zu erschliessen.
      if(fokusName&&fsLive){ const z=FSTEAM[1].find(u=>u.n===fokusName); if(z){fsLive.fokusZiel=z.id;fsLive.fokusManuell=true;} }
      const eimer=[]; let naechster=0;
      while(!done&&fsT<(bis||30)){
        stepFeldspiel(1/60);
        if(fsT>=naechster){
          eimer.push({t:+fsT.toFixed(2), ballSeite:fsLive?fsLive.amBall:null,
            traeger:fsLive.ball.traeger?fsLive.ball.traeger.n:null,
            spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,
              x:Math.round(u.x),y:Math.round(u.y),hatBall:!!u.hatBall,
              slotIdx:u.slotIdx,deckt:u.deckt?u.deckt.n:null,
              screent:!!(u.screent&&fsT<u.screent.bis),rollBis:u.rollBis>fsT,cutBis:u.cutBis>fsT}))});
          naechster+=0.5;
        }
      }
      return eimer;
    },
    // MESSWERKZEUG (Bedraengnis-Bugfix-Runde, 26.08.): spielt EIN komplettes
    // Basketballspiel headless durch (kein Rendering, feste 1/60-Ticks statt
    // Zeit-Dehnung, exakt das Muster von diagPositionen direkt darueber) und liefert das
    // rohe fsZuege()-Ereignisprotokoll zurueck — read-only wie diagPositionen/fsZuege
    // daneben, damit sich FG% nach Deckerabstand/Doppeln ueber viele Spiele auswerten
    // laesst (s. Bericht), ohne die UI zu bedienen.
    // ABNAHME DES FOKUS-DOPPELNS (29.08.): optional der Name eines GEGNERISCHEN
    // Spielers, der vor dem ersten Tick als fsLive.fokusZiel gesetzt wird — dieselbe
    // eine Zustandsvariable, die auch der Klick in der UI setzt, nur ohne UI.
    // SEIT DEM 06.09.-ANSCHLUSS NICHT MEHR DIE "KEIN FOKUS"-KONTROLLE: ohne das Argument
    // greift jetzt die automatische Vorgabe (berechneFokusAuto, staerkster Feldspieler
    // des Gegners je Viertel) wie in jedem echten Ligaspiel — der Durchlauf ist NICHT
    // mehr zeichenweise der von vorher. Ein garantierter Nie-Fokus-Lauf steht als
    // `window.__arena.spieleBasketballOhneFokus(saat)` daneben (s. dort).
    //
    // SEIT DER VERALLGEMEINERUNG (Plan 1.2 Punkt 2) ist das hier ein ALIAS auf
    // spieleDisziplin("basketball", ...) — Aufbau, Fokus-Ziel, Boxscore und Aufraeumen
    // laufen fuer alle 20 Disziplinen durch denselben Code. Rueckgabe unveraendert das
    // rohe fsZuege-Protokoll (nicht das Ergebnis-Objekt von spiele()), und der Zustand
    // bleibt wie bisher nach dem Lauf stehen — beides, damit bestehende Aufrufer nichts
    // merken. (Einziger Unterschied im Hinterlassenen: `disc` steht danach auf
    // "basketball", weil das jetzt M.vorher() mitsetzt statt nur `feldspielDisc` wie der
    // alte Aufruf. Auf den Spielverlauf hat das nachweislich keinen Einfluss — das
    // Protokoll bei Saat 1337 ist byte-identisch zum Stand davor.)
    //
    // VERALTETER TICK-DECKEL GERAEUMT (01.09., die eigene Runde, die der Umbau-Kommentar
    // hier angekuendigt hatte): dieser Aufruf brachte seine historische Laufschleife als
    // `opt.lauf` mit — `while(!done && fsT<SPIELDAUER_BASKETBALL+5 && guard<20000)`. Der
    // Deckel `guard<20000` sind 20000 Ticks a 1/60 s, also 333 s Simulationszeit; ein
    // Spiel dauert seit der Viertel-Umstellung auf 4 x 1:30 aber SPIELDAUER_BASKETBALL
    // = 360 s (s. dort). Der Deckel griff damit VOR dem Schlusspfiff und schnitt jedem
    // headless gespielten Spiel die letzten ~27 s ab — bei Saat 1337 waren das 166 statt
    // 183 Ereignisse. Beim Umbau auf spieleDisziplin() blieb er bewusst wortgleich
    // stehen, damit jener Umbau ein reiner Struktur-Umbau blieb; jetzt faellt er weg und
    // dieser Hook nimmt wie alle anderen Aufrufer M.lauf(). Kein Endlosschleifen-Risiko:
    // MOTOREN[fd].lauf() hat eine eigene Obergrenze (Budget SPIELDAUER_BASKETBALL + 60 s
    // Reserve fuer die Freiwurf-Standphasen, s. der Opus-Review-Fund dort), also
    // hoechstens 25200 Ticks statt der 20000 hier — nur eben oberhalb der Spieldauer
    // statt darunter.
    spieleBasketball:(saat,fokusName)=>spieleDisziplin("basketball",saat,{fokusName,zustandBehalten:true}).protokoll,
    // Garantiertes Nie-Doppeln (06.09.-Anschluss): seit die automatische Vorgabe
    // (berechneFokusAuto) jedes Spiel ohne `fokusName` trifft, ist `spieleBasketball(saat)`
    // KEIN "kein Fokus"-Referenzlauf mehr — wer den braucht (Vorher/Nachher-Vergleich der
    // Fokus-Mechanik selbst), nutzt diesen Einstiegspunkt.
    spieleBasketballOhneFokus:(saat)=>spieleDisziplin("basketball",saat,{fokusAus:true,zustandBehalten:true}).protokoll,
    // B2a (07.10.): read-only Einblick in den Freiwurf-Kanal fuer
    // scripts/verify-basketball-freiwurf-paket-07-10.mjs — Mischung, Band und die Formel
    // selbst (kein rr(), kein Zustand). `chance(w)` rechnet fuer einen Kanalwert w.
    freiwurfKanal:()=>({kanal:{...FREIWURF_KANAL},band:[FW_MIN,FW_MAX],
      chance:(w)=>freiwurfChance({ftWert:w}),
      chanceOhneKanal:(abschluss)=>freiwurfChance({ftWert:null,ABSCHLUSS:abschluss})}),
    // DERSELBE LAUF FUER JEDE DISZIPLIN: window.__arena.spiele(dId, saat) liefert
    // {disziplin, protokoll, wert, punkte, namen} — s. spieleDisziplin() oben, dort steht
    // auch, was "Protokoll" je Chassis heisst und warum "punkte" nur im Feldspiel
    // gefuellt ist. Anders als spieleBasketball raeumt dieser Weg den Zustand hinter sich
    // auf (M.zurueck), ist also gefahrlos mitten im Betrieb aufrufbar.
    spiele:(dId,saat)=>spieleDisziplin(dId,saat,null),
    // ABNAHME DER RENNPLAN-ANSAGE. Spielt EIN Rennen einer beliebigen Bahn headless
    // durch (feste 1/60-Ticks, kein Rendering — dasselbe Muster wie spieleBasketball
    // darueber) und kann dabei Ansagen ausloesen: `ansagen` ist eine Liste
    // {n, plan, bei}, also "wenn <n> die Streckenmarke <bei> (0..1) erreicht hat, sag
    // ihm <plan> an". Ohne die Liste ist der Durchlauf zeichenweise der von vorher —
    // genau das ist die Determinismus-Kontrolle: zweimal derselbe Aufruf, einmal mit und
    // einmal ohne Liste, und ohne Liste muessen alle Zeiten identisch sein.
    //
    // Geht durch planWechsel(), also durch DIESELBE Funktion, die auch der Klick in der
    // UI aufruft — es gibt keine zweite Wechsel-Logik fuer die Messung.
    // Standalone Funktionsdeklaration bei den MOTOREN[bd] der Bahn (s. dort) — hier nur
    // als Methode referenziert, damit window.__arena.bahnLauf unveraendert bleibt UND
    // renderEndstandBahn() (Alternativ-Rechner, Abschnitt 1.3) denselben Aufruf intern
    // nutzen kann, ohne ueber window.__arena zu gehen.
    bahnLauf,
    // ISOLATIONSNACHWEIS-WERKZEUG FUER DEN ALTERNATIV-RECHNER (Klasse A*, Abschnitt 1.3,
    // 01.10.), READ-ONLY wie bahnWahl/kampfAnsage daneben: der rohe Zustand des EINEN
    // geteilten Zufallsstroms (`seed`, s. dessen Kommentar — ein LCG fuer alle vier
    // Chassis). Dient ausschliesslich dem Nachweis in scripts/pruefe-bahn-alternativ-
    // isolation.mjs, dass ein Zweitlauf des Alternativ-Rechners `seed` zwar veraendert,
    // aber NIE in ein spaeteres `bau(saat)` hineinwirkt (jedes `bau()` ueberschreibt ihn
    // unbedingt aus der eigenen Saat). Schreibt nichts, liest nur.
    rngZustand:()=>seed,
    // Read-only wie fsFokus daneben: wer gerade fuer eine Ansage ausgewaehlt ist und
    // welchen Plan die eigenen Laeufer fahren — damit sich ein Klick in der UI von
    // aussen (Playwright) abnehmen laesst, ohne in die Leinwand hineinzumessen.
    bahnWahl:()=>{ const u=LAEUFER.find(x=>x.id===bahnWahl); return u?{id:u.id,n:u.n,plan:u.plan}:null; },
    bahnPlaene:()=>LAEUFER.map(u=>({id:u.id,n:u.n,seite:u.seite,plan:u.plan,
      ab:+u.ab.toFixed(4),pos:+u.pos.toFixed(4),ansagen:u.ansagen||0})),
    setDisc:(d)=>{ disc=d; reset(); },
    // LIVE-STAND (Welle 1): Sonde und Schalter fuer Tests/Screenshots -- reine Anzeige.
    // liveStandProbe() liest frisch (dieselbe Funktion wie die Anzeige), liveStand({modus,reiter,ohnePrognose}) schaltet.
    liveStandProbe:()=>{ let d=null; try{ d=liveStandLesen(); }catch(e){ return {fehler:String(e)}; }
      return {modus:lsModus,reiter:lsReiter,daten:d?JSON.parse(JSON.stringify(d)):null}; },
    liveStand:(o)=>{ o=o||{}; if(LS_MODI.includes(o.modus))lsModus=o.modus; if("reiter" in o)lsReiter=o.reiter==="auto"?null:o.reiter;
      if("ohnePrognose" in o)lsOhnePrognose=!!o.ohnePrognose; lsSigBand=""; lsSigTafel=""; liveStandKnopfText(); liveStandTick(performance.now(),true);
      return {modus:lsModus,reiter:lsReiter,ohnePrognose:lsOhnePrognose}; },
    // GEWICHTHEBEN: LAMPEN-STATUS, READ-ONLY (Folgefund zu PR #1091, Task #35, 01.10.) —
    // dasselbe Playwright-Abnahme-Muster wie kampfAnsage()/fsFokus()/bahnWahl() daneben: macht
    // von AUSSEN sichtbar, was sonst nur im Motor steckt, damit eine Playwright-Probe den
    // Abstand zwischen ENTHUELLUNG (`letzterHebenZug`, von stepBuehne() an jedem `u.aktuell++`
    // gesetzt) und LAMPEN-MOMENT (`letzterHebenLampenZug`, von hebenTickerAmUrteil() erst am
    // Uebergang zug->hoch|ablage gesetzt) exakt vermessen kann. Liest nur diese beiden bereits
    // bestehenden, rein praesentationalen Transients, schreibt nichts, kein rr().
    hebenZustand:()=>{
      const pack=(z)=>(z&&z.r)?{n:z.u.n,ereignis:z.r.ereignis,gueltig:z.r.gueltig,
        versuch:z.r.versuch,uebung:z.r.uebung,duellNr:z.u.duellNr,vizPhase:z.u.vizPhase}:null;
      return {enthuellt:pack(letzterHebenZug), lampe:pack(letzterHebenLampenZug)};
    },
    debugZiele:(an)=>{ FS_DEBUG_ZIELE=!!an; },
    // Nur fuer die Wurfmechanik-Abnahme (Fable, 25.08.): rohes Ereignisprotokoll der
    // Basketball-Live-Engine, dieselbe Quelle wie fsBisher(). Read-only, wie kader()/
    // einheiten() daneben.
    fsZuege:()=>fsZuege,
    // Abnahme der Standphase (Freiwurf/Schiedsrichter, 29.08.): read-only wie fsZuege
    // daneben — der Phasenzustand plus die Position des Schiedsrichters, damit sich von
    // aussen (Playwright) exakt der Moment abpassen laesst, in dem die Formation steht.
    // Fokus-Doppeln, read-only: WER gerade markiert ist (Name statt roher id, damit sich
    // ein Klick in der UI von aussen abnehmen laesst). null = niemand. Seit dem
    // 06.09.-Anschluss der WIRKSAME Fokus (effektiverFokus(0) — automatische Vorgabe
    // ODER manuelle Wahl, je nachdem was gerade gilt), mit `manuell` dabei, damit
    // Playwright/Abnahme-Skripte die beiden Faelle auseinanderhalten koennen.
    fsFokus:()=>{ if(!fsLive)return null;
      const ziel=effektiverFokus(0); if(ziel==null)return null;
      const u=FSTEAM[0].concat(FSTEAM[1]).find(x=>x.id===ziel);
      return u?{id:u.id,n:u.n,side:u.side,manuell:!!fsLive.fokusManuell}:null; },
    // Read-only Blick auf die automatische Vorgabe BEIDER Seiten (06.09.-Anschluss,
    // berechneFokusAuto) — unabhaengig von einer manuellen Uebersteuerung. `[seite0Ziel,
    // seite1Ziel]`, je Eintrag Name oder null. Fuer die Abnahme des Margin-Kriteriums
    // (FOKUS_EIG_MARGIN_MIN) und um in Tests zu belegen, dass die Vorgabe pro Viertel
    // neu bestimmt wird, statt nur einmal zu Spielbeginn.
    fsFokusAuto:()=>{ if(!fsLive)return null;
      return fsLive.fokusZielAuto.map(id=>{
        if(id==null)return null;
        const u=FSTEAM[0].concat(FSTEAM[1]).find(x=>x.id===id);
        return u?u.n:null;
      }); },
    fsPhase:()=>fsLive?{phase:fsLive.phase,
      freiwurf:fsLive.freiwurf?{schuetze:fsLive.freiwurf.schuetze.n,seite:fsLive.freiwurf.schuetze.side,
        anzahl:fsLive.freiwurf.anzahl,idx:fsLive.freiwurf.idx,gemacht:fsLive.freiwurf.gemacht,
        stufe:fsLive.freiwurf.stufe,undEins:fsLive.freiwurf.undEins}:null,
      snap:fsLive.snap?{stufe:fsLive.snap.stufe,spielTyp:fsLive.snap.spielTyp,t:fsLive.snap.t,
        losX:fsLive.snap.losX,plaetze:fsLive.snap.plaetze}:null,
      football:fsLive.football?{down:fsLive.football.down,toGo:fsLive.football.toGo,spot:fsLive.football.spot,side:fsLive.football.side}:null,
      schiri:fsSchiri?{x:Math.round(fsSchiri.x),y:Math.round(fsSchiri.y),pfiffT:+fsSchiri.pfiffT.toFixed(2)}:null}:null,
    fsSpielerPos:()=>[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,side:u.side,id:u.id,x:u.x,y:u.y,LAUFTEMPO:u.LAUFTEMPO})),
    // ============ DIE EINE SONDE FUER ALLE ZWANZIG DISZIPLINEN ============
    // Bis hierher hatte nur das Feldspiel eine (feldspielProbe). Fuer Buehne, Bahn und
    // Arena gab es gar keine — und damit fuer 16 der 20 Disziplinen KEINE Moeglichkeit,
    // die Rangtreue zu messen. "Spielreif" war fuer sie eine Meinung, keine Zahl.
    //
    // Sie ist bewusst duenn: bauen, laufen lassen, `wert()` und `eig` je Teilnehmer
    // einsammeln, mehr nicht. Genau diese vier Dinge kann JEDER der vier Motoren, und
    // genau sie braucht eine Rangtreue. Alles Disziplineigene (Boxscore, Wurfprotokoll,
    // Kilogramm) bleibt Sache der jeweiligen Spezialsonde.
    //
    // Die Teilnehmerliste kommt aus derselben Fallunterscheidung, die auch die
    // Aufstellungsanzeige benutzt (s. renderKader) — nicht aus einer zweiten Tabelle, die
    // beim naechsten neuen Chassis vergessen wuerde.
    // `kaderSetzen` tauscht SQUAD/OPP zur Laufzeit aus — derselbe Weg, den auch das Laden von
    // `window.__olyArenaKader` benutzt (s. "BRUECKE ZUR ECHTEN APP" oben, `mitKit`), nur ohne
    // Seiten-Reload. Existiert seit dem Kaderfamilien-Befund der Projektueberwachung
    // (docs/design/projekt-ueberwachung-opus.md, Abschnitt 1.3): `disziplinProbe` mass bis
    // dahin IMMER denselben 17-Spieler-Testkader in derselben Paarung, weil es keinen Weg gab,
    // SQUAD/OPP nach dem Laden auszutauschen (s. Kommentar in
    // lib/battle/arena-headless-runner.ts:48, der das fuer echte Fixtures per Re-Einhaengen des
    // ganzen Skripts loest — hier reicht der billigere Weg, weil kein neuer `<script>`-Tag noetig
    // ist). Rein additiv, veraendert kein bestehendes Verhalten.
    kaderSetzen:(kader)=>{
      if(kader&&Array.isArray(kader.heim)&&kader.heim.length)SQUAD=mitKit(kader.heim);
      if(kader&&Array.isArray(kader.gast)&&kader.gast.length)OPP=mitKit(kader.gast);
      // PERSOF-FUND (PR #982): ohne diesen Aufruf blieb persOf/persWarum auf der Belegung
      // vom Modul-Start eingefroren — jeder Spieler, der erst durch DIESEN Tausch
      // hinzukommt, fiel bei jeder der Lesestellen auf den generischen "duellant"-Fallback
      // zurueck, nie auf seine echte, aus Klasse/Rasse/Sub abgeleitete Persoenlichkeit.
      // Betraf jede Kader-Familien-Messung ab der zweiten Aufteilung — nicht nur die drei
      // ARENA_ART-Disziplinen (tdm/mini-dm/battlefield, ueber baueEinheit()/behav()),
      // sondern zusaetzlich bauSpurt() (Bahn-Chassis: liest persOf ein zweites Mal, direkt
      // und unabhaengig von baueEinheit(), fuer das `pers`-Feld jedes Laeufers — wirkt sich
      // nachweislich nur bei Spurt und Takeshi's Castle numerisch aus, weil nur dort der
      // Rempler-Mechanismus (willTackeln, s. dort) `u.pers` tatsaechlich abfragt; Staffel/
      // Time-Trial/Climbing lesen dasselbe Feld, ohne dass es dort etwas bewirkt — s.
      // PR-Beschreibung fuer den Nachweis per Vorher/Nachher-Messung).
      neuPersBerechnen();
      // MUTATOR ORGANISCH (29.09.): wie beim Laden optional der echte Spieltagswurf — ohne das
      // Feld bleibt der bisherige Wurf unangetastet.
      if(kader&&Array.isArray(kader.mutatoren)){kaderMutatoren=alsMutatorListe(kader.mutatoren);mutatorenGrundzustand();}
      return {heim:SQUAD.length,gast:OPP.length};
    },
    // MUTATOR ORGANISCH — MESSHEBEL (29.09.). `mutatorRegel(r)` stellt die Regel fuer eine
    // Messung um ({art:"flach"|"prozent", jeTreffer}) und liefert die vorherige zurueck;
    // `mutatorRegel(null)` setzt auf die Spielkonstante zurueck. Im Spielbetrieb ruft das niemand.
    mutatorRegel:(r)=>{
      const vorher={...MUTATOR_REGEL};
      MUTATOR_REGEL=r&&(r.art==="flach"||r.art==="prozent")&&Number.isFinite(r.jeTreffer)
        ?{art:r.art,jeTreffer:r.jeTreffer}:{...MUTATOR_ORGANISCH};
      return vorher;
    },
    mutatorKonstante:()=>({...MUTATOR_ORGANISCH}),
    mutatorTrefferVon:(name)=>{const p=[...SQUAD,...OPP].find(x=>x.n===name);return p?mutatorTreffer(p):null;},
    // H5 — MESSHEBEL, exakt dasselbe Muster wie mutatorRegel() darueber: `hockeyTorGewicht(r)`
    // stellt das punkte/xg-Verhaeltnis in feldspielWert("hockey") fuer eine Messung um
    // ({punkte,xg}) und liefert das vorherige zurueck; `hockeyTorGewicht(null)` setzt auf die
    // Spielkonstante zurueck. Im Spielbetrieb ruft das niemand.
    hockeyTorGewicht:(r)=>{
      const vorher={...HK_TOR_GEWICHT};
      HK_TOR_GEWICHT=r&&Number.isFinite(r.punkte)&&Number.isFinite(r.xg)
        ?{punkte:r.punkte,xg:r.xg}:{...HK_TOR_GEWICHT_KONSTANTE};
      return vorher;
    },
    hockeyTorGewichtKonstante:()=>({...HK_TOR_GEWICHT_KONSTANTE}),
    // H2 — MESSHEBEL, dasselbe Muster: `hockeyTorwartFormel("gsax"|"gsaa"|null)` stellt
    // die Torwart-Wertformel fuer eine Messung um und liefert die vorherige zurueck;
    // `null` setzt auf die Spielkonstante ("gsaa") zurueck. Im Spielbetrieb ruft das niemand.
    hockeyTorwartFormel:(f)=>{
      const vorher=HK_TORWART_FORMEL;
      HK_TORWART_FORMEL=(f==="gsax"||f==="gsaa")?f:HK_TORWART_FORMEL_KONSTANTE;
      return vorher;
    },
    // GSAx-Spreizungskonstante, dasselbe Muster — nur fuer die Kalibrierung dieser einen
    // Zahl gebraucht (die Streuung von `xgGegen-gegentore` gegen die Feldspieler-Streuung).
    // TORWART-REGEL (22.11.) -- MESSHEBEL, dasselbe Muster: `hockeyTorwart(obj|"alt"|null)` stellt die Torwart-Regel
    // fuer Messung/Rueckweg um und liefert die vorherige zurueck; "alt" = an:false, null = Spielkonstante.
    hockeyTorwart:(r)=>{
      const vorher={...HK_TW_REGEL};
      HK_TW_EXPLIZIT=r!=null;
      if(r==="alt")HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE,an:false};
      else if(r&&typeof r==="object")HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE,...r};
      else HK_TW_REGEL={...HK_TW_REGEL_KONSTANTE};
      return vorher;
    },
    // BASKETBALL-PUSTE (22.11.) -- MESSHEBEL, dasselbe Muster wie `hockeyTorwart`: `basketballPuste(obj|"alt"|null)` stellt das Rezept fuer
    // Messung/Rueckweg um und liefert das vorherige zurueck; "alt" = an:false, null = Spielkonstante.
    // DUELLE NACHEINANDER (28.11.): Messhebel fuer die Anzeige-Reihenfolge von Tennis/Speed-Schach. "parallel" = alte
    // Runde-fuer-Runde-Folge ueber alle Plaetze. Ohne Argument: aktueller Stand. Die Wertung ist in beiden gleich.
    duellReihenfolge:(f)=>{
      if(f==="parallel")duellNacheinander=false;
      else if(f==="nacheinander")duellNacheinander=true;
      return duellNacheinander?"nacheinander":"parallel";
    },
    // Reihenfolge der Enthuellung eines Duell-Spiels als Brett/Rubber-Schluessel, dazu die Folge des laufenden Duells
    // (Kamera-Anker) ueber einen vollen Durchlauf (fuer tests/duelle-nacheinander.test.ts). Baut und spielt wie spieleBuehneDuell(), stellt danach zurueck.
    duellEnthuellungsFolge:(bd,saat)=>{
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[bd]||!BUEHNE_ART[bd].duell)return null;
      const M=MOTOREN[bd]; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        const folge=buehneQueue.map(u=>u?(u.rubberIdx??u.brett??null):null);
        const fokus=[];
        let t=0;
        const grenzeT=buehneLaufGrenze(bd);
        while(!done&&t<grenzeT){ stepBuehne(1/60); t+=1/60; const k=duellLaufendesBrett(); if(fokus[fokus.length-1]!==k)fokus.push(k); }
        return {folge,fokus,nacheinander:duellQueueNacheinander};
      } finally { M.zurueck(g); }
    },
    // HOCKEY: GEZEIGT = GEBUCHT AM TOR (28.11.). hockeyPuckBild("alt") schaltet die alte Schuss-Anzeige (Tormitte, Sprung)
    // fuer Vorher-Messungen ein, "neu"/null die neue. hockeyTorSonde(saat) spielt ein Hockeyspiel wie spiele() und zaehlt
    // je Seite, wie oft der GEZEIGTE Puck die gegnerische Torlinie zwischen den Pfosten von vorn ueberquert hat, neben
    // den gebuchten Toren; dazu, wie oft ein neu freier Puck mehr als 40 px auf einmal sprang. Ohne Argument: nur lesen.
    hockeyPuckBild:(f)=>{ if(f!==undefined)hkSchussBildAn=f!=="alt"; return hkSchussBildAn?"neu":"alt"; },
    hockeyTorSonde:(saat)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat);
        // `imNetz[s]`: wie oft der GEZEIGTE Puck im Tor liegt, das Seite s angreift (zwischen den Pfosten, hinter der
        // Linie, vor der Rueckwand) -- zusammenhaengende Ticks zaehlen einmal. Soll: genau die gebuchten Tore.
        const imNetz=[0,0], spruenge={anzahl:0,max:0};
        const drin=[false,false], gemessen=new WeakSet();
        let vorher=null, freiVorher=null, t=0;
        const budget=(spieldauerVon("hockey")||240)+60;
        while(!done&&t<budget){
          stepFeldspiel(1/60); t+=1/60;
          const b=fsBall&&fsBall.sichtbar?{x:fsBall.x,y:fsBall.y}:null;
          for(const seite of [0,1]){
            const tx=korbXVon(seite), rein=tx>MID?-1:1;
            const tiefe=b?(tx-b.x)*rein:-1;
            const jetzt=!!b&&Math.abs(b.y-H/2)<TOR_HALBHOEHE&&tiefe>0.5&&tiefe<TOR_TIEFE;
            if(jetzt&&!drin[seite])imNetz[seite]++;
            drin[seite]=jetzt;
          }
          // Sprung: der erste Tick, in dem ein neu freier Puck GEZEICHNET wird (einen Tick nach dem Aufloesen), gegen
          // den Tick davor. Nur fuer Pucks ohne Bully (ein Bully setzt Spieler und Puck bewusst neu).
          const fr=fsLive&&fsLive.ball.frei;
          if(fr&&fr===freiVorher&&!gemessen.has(fr)&&vorher&&b){
            gemessen.add(fr);
            const d=Math.hypot(b.x-vorher.x,b.y-vorher.y);
            if(d>40)spruenge.anzahl++;
            spruenge.max=Math.max(spruenge.max,Math.round(d));
          }
          freiVorher=fr||null;
          vorher=b;
        }
        return {imNetz,gebucht:[fsPunkte[0],fsPunkte[1]],spruenge,feld:[FSTEAM[0].length,FSTEAM[1].length]};
      } finally { M.zurueck(g); }
    },
    // HOCKEY DEFENSIVE WALL (Prototyp 28.11.): hockeyWall(true) schaltet das Hinten-Bleiben ein, false/null aus (Standard).
    hockeyWall:(an)=>{ if(an!==undefined)HK_WALL_AN=!!an; return HK_WALL_AN; },
    basketballPuste:(r)=>{
      const vorher={...BB_PUSTE};
      BB_PUSTE_EXPLIZIT=r!=null;
      if(r==="alt")BB_PUSTE={...BB_PUSTE_KONSTANTE,an:false};
      else if(r&&typeof r==="object")BB_PUSTE={...BB_PUSTE_KONSTANTE,...r};
      else BB_PUSTE={...BB_PUSTE_KONSTANTE};
      return vorher;
    },
    // BASKETBALL-REGEL "DEFENSE" (28.11.) -- MESSHEBEL, Muster `basketballPuste`: `basketballRegel("puste"|"defense"|obj|null)`.
    // "puste" = Rueckweg (Regel vom 22.11. ohne Defense), Objekt = Rezept-Ueberschreibung (flach, `antiz`/`lage` werden
    // gemischt), null = Spielkonstante bzw. Kader-Umschlag. Liefert den vorherigen Stand zurueck.
    basketballRegel:(r)=>{
      const vorher={...BB_REGEL,explizit:BB_REGEL_EXPLIZIT};
      BB_REGEL_EXPLIZIT=r!=null;
      const basis={...BB_REGEL_KONSTANTE,antiz:{...BB_REGEL_KONSTANTE.antiz},lage:{...BB_REGEL_KONSTANTE.lage}};
      if(r==="puste"||r==="alt"||r==="aus")BB_REGEL={...basis,an:false};
      else if(r&&typeof r==="object")BB_REGEL={...basis,...r,antiz:{...basis.antiz,...(r.antiz||{})},lage:{...basis.lage,...(r.lage||{})}};
      else BB_REGEL=basis;
      return vorher;
    },
    basketballRegelKonstante:()=>JSON.parse(JSON.stringify(BB_REGEL_KONSTANTE)),
    // HOCKEY-ROLLEN (28.11.) -- MESSHEBEL, Muster `basketballRegel`: `hockeyRollen("alt"|"rollen"|obj|null)`. "alt" = Rueckweg
    // (Torwart-Regel vom 22.11. ohne Rollen), Objekt = Rezept-Ueberschreibung (flach, `koerper`/`passRolle` werden gemischt),
    // null = Spielkonstante bzw. Kader-Umschlag. Liefert den vorherigen Stand zurueck.
    hockeyRollen:(r)=>{
      const vorher={...hkRollenKopie(HK_ROLLEN),explizit:HK_ROLLEN_EXPLIZIT};
      HK_ROLLEN_EXPLIZIT=r!=null;
      const basis=hkRollenKopie(HK_ROLLEN_KONSTANTE);
      if(r==="alt"||r==="neu"||r==="aus")HK_ROLLEN={...basis,an:false};
      else if(r&&typeof r==="object")HK_ROLLEN={...basis,...r,koerper:{...basis.koerper,...(r.koerper||{})},passRolle:{...basis.passRolle,...(r.passRolle||{})},twBasisJe:{...basis.twBasisJe,...(r.twBasisJe||{})},rezept:{...basis.rezept,...(r.rezept||{})},dJe:{...basis.dJe,...(r.dJe||{})}};
      else HK_ROLLEN=basis;
      return vorher;
    },
    hockeyRollenKonstante:()=>JSON.parse(JSON.stringify(HK_ROLLEN_KONSTANTE)),
    // HOCKEY-SHOOTOUT (29.11.) -- MESSHEBEL, Muster `hockeyRollen`: `hockeyModus("shootout"|"feld"|obj|null)`. "shootout" = der
    // Shootout fuer jedes Hockeyspiel, "feld" = das Feldspiel, Objekt = Shootout mit Konstanten-Ueberschreibung (flach; `rezept`,
    // `kanal`, `twAnker`, `durchgaenge` werden gemischt; `wertung:"team"|"solo"` waehlt den Wertungsmodus), null = Kader-Umschlag.
    // Liefert den vorherigen Stand zurueck. Baut neu auf, wenn Hockey gerade gezeigt wird (Sichtpruefung).
    hockeyModus:(m)=>{
      const vorher={explizit:HS_EXPLIZIT,wertung:HS_WM_EXPLIZIT,regel:hsKopie(HS_REGEL)};
      const basis=hsKopie(HS_KONSTANTE);
      HS_WM_EXPLIZIT=null;
      if(m==null){ HS_EXPLIZIT=null; HS_REGEL=basis; if(HS_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.hockey.jeSeite=HS_JE_SEITE_VORHER; HS_JE_SEITE_VORHER=null; } }
      else if(m==="feld"||m==="spiel"||m==="aus"){ HS_EXPLIZIT="feld"; HS_REGEL=basis; }
      else if(m==="shootout"){ HS_EXPLIZIT="shootout"; HS_REGEL=basis; }
      else if(typeof m==="object"){
        HS_EXPLIZIT="shootout";
        const o=hsKopie(m); const w=o.wertung; delete o.wertung;
        // `jeSeite` (nur Sichtpruefung der Motor-Seite): Kadergroesse der Anzeige; null setzt sie zurueck.
        if(o.jeSeite){ if(HS_JE_SEITE_VORHER==null)HS_JE_SEITE_VORHER=FELDSPIEL_ART.hockey.jeSeite; FELDSPIEL_ART.hockey.jeSeite=o.jeSeite; } delete o.jeSeite;
        HS_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},
          twAnker:{...basis.twAnker,...(o.twAnker||{})},durchgaenge:{...basis.durchgaenge,...(o.durchgaenge||{})}};
        if(w==="team"||w==="solo")HS_WM_EXPLIZIT=w;
      }
      if(disc==="hockey"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    hockeyModusKonstante:()=>hsKopie(HS_KONSTANTE),
    // BASKETBALL-DREIER-SHOOTOUT (29.11.) -- MESSHEBEL, Muster `hockeyModus`: `basketballFormat("dreier"|"standard"|obj|null)`.
    // "dreier" = der Dreier-Shootout fuer jedes Basketballspiel, "standard" = das Feldspiel, Objekt = Dreier-Shootout mit
    // Konstanten-Ueberschreibung (flach; `rezept`, `kanal`, `durchgaenge` werden gemischt; `wertung:"team"|"solo"` waehlt den
    // Wertungsmodus; `jeSeite` die Kadergroesse der Anzeige), null = Kader-Umschlag (`formatByDisciplineId.basketballFormat`).
    // Liefert den vorherigen Stand zurueck. Baut neu auf, wenn Basketball gerade gezeigt wird (Sichtpruefung).
    basketballFormat:(m)=>{
      const vorher={explizit:BD_EXPLIZIT,wertung:BD_WM_EXPLIZIT,regel:bdKopie(BD_REGEL)};
      const basis=bdKopie(BD_KONSTANTE);
      BD_WM_EXPLIZIT=null;
      if(m==null){ BD_EXPLIZIT=null; BD_REGEL=basis; if(BD_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.basketball.jeSeite=BD_JE_SEITE_VORHER; BD_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="feld"||m==="aus"){ BD_EXPLIZIT="standard"; BD_REGEL=basis; }
      else if(m==="dreier"){ BD_EXPLIZIT="dreier"; BD_REGEL=basis; }
      else if(typeof m==="object"){
        BD_EXPLIZIT="dreier";
        const o=bdKopie(m); const w=o.wertung; delete o.wertung;
        if(o.jeSeite){ if(BD_JE_SEITE_VORHER==null)BD_JE_SEITE_VORHER=FELDSPIEL_ART.basketball.jeSeite; FELDSPIEL_ART.basketball.jeSeite=o.jeSeite; } delete o.jeSeite;
        BD_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},durchgaenge:{...basis.durchgaenge,...(o.durchgaenge||{})}};
        if(w==="team"||w==="solo")BD_WM_EXPLIZIT=w;
      }
      if(disc==="basketball"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    basketballFormatKonstante:()=>bdKopie(BD_KONSTANTE),
    // Lesesonde fuer Tests und Sichtpruefung: Duelle, Wuerfe, Zaehler, Stand (gezeigt = gebucht). Read-only.
    basketballDreierStand:()=>BD?{dauer:BD.dauer,n:BD.n,wertung:BD.wertung,t:fsT,done,seiten:bdSeiten(),punkte:[BD.punkte[0],BD.punkte[1]],
      fenster:BD.fenster.map(f=>({nr:f.nr,durchgang:f.durchgang,index:f.index,schuetzen:f.schuetzen.map(u=>u?u.n:null),ansage:+f.ansage.toFixed(3),start:+f.start.toFixed(3),ende:+f.ende.toFixed(3)})),
      wuerfe:BD.wuerfe.map(e=>({fenster:e.fenster,seite:e.seite,schuetze:e.schuetze.n,art:e.art,stand:e.stand,idx:e.idx,wert:e.wert,p:+e.p.toFixed(4),tor:e.tor,schnell:e.schnell,heiss:e.heiss,tRel:+e.tRel.toFixed(3),tAus:+e.tAus.toFixed(3)})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:u.eig,...(BD.zahl.get(u)||{}),wert:bdWert(u),teile:bdWertTeile(u)})),
      duelle:bdDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    // Bewegungs-Sonde (Sichtpruefung, Muster hockeyShootoutBewegung): spielt einen Dreier-Shootout und zaehlt Spruenge je Tick
    // ueber `sprungPx`, Zittern (Richtungsumkehr > 150 Grad) und Stapeln (zwei Figuren naeher als 10 px). Read-only.
    basketballDreierBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.basketball; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.basketball, alt=art.jeSeite, exAlt=BD_EXPLIZIT;
      try{
        BD_EXPLIZIT="dreier"; feldspielDisc="basketball"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||14, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++)if(Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y)<10)stapel++;
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { BD_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
    // FOOTBALL-GOAL-LINE-STAND (30.11.) -- MESSHEBEL, Muster `hockeyModus`: `footballFormat("goalline"|"standard"|obj|null)`. "goalline" =
    // das zweite Format fuer jedes Footballspiel, "standard" = das Football-Spiel, Objekt = Goal-Line-Stand mit Konstanten-Ueberschreibung
    // (flach; `rezept`, `kanal`, die Mischungen werden gemischt; `wertung:"team"|"solo"`, `jeSeite`), null = Kader-Umschlag.
    footballFormat:(m)=>{
      const vorher={explizit:GF_EXPLIZIT,wertung:GF_WM_EXPLIZIT,regel:gfKopie(GF_REGEL)};
      const basis=gfKopie(GF_KONSTANTE);
      GF_WM_EXPLIZIT=null;
      if(m==null){ GF_EXPLIZIT=null; GF_REGEL=basis; if(GF_JE_SEITE_VORHER!=null){ FELDSPIEL_ART.football.jeSeite=GF_JE_SEITE_VORHER; GF_JE_SEITE_VORHER=null; } }
      else if(m==="standard"||m==="feld"||m==="aus"){ GF_EXPLIZIT="standard"; GF_REGEL=basis; }
      else if(m==="goalline"){ GF_EXPLIZIT="goalline"; GF_REGEL=basis; }
      else if(typeof m==="object"){
        GF_EXPLIZIT="goalline";
        const o=gfKopie(m); const w=o.wertung; delete o.wertung;
        if(o.jeSeite){ if(GF_JE_SEITE_VORHER==null)GF_JE_SEITE_VORHER=FELDSPIEL_ART.football.jeSeite; FELDSPIEL_ART.football.jeSeite=o.jeSeite; } delete o.jeSeite;
        const mix=(k)=>({...basis[k],...(o[k]||{})});
        GF_REGEL={...basis,...o,rezept:{...basis.rezept,...(o.rezept||{})},kanal:{...basis.kanal,...(o.kanal||{})},
          mixBlock:mix("mixBlock"),mixLauf:mix("mixLauf"),mixTackle:mix("mixTackle"),mixBeisse:mix("mixBeisse")};
        if(w==="team"||w==="solo")GF_WM_EXPLIZIT=w;
      }
      if(disc==="football"&&!running&&!(typeof sondenAktiv!=="undefined"&&sondenAktiv)){ try{ reset(); }catch(e){} }
      return vorher;
    },
    footballFormatKonstante:()=>gfKopie(GF_KONSTANTE),
    // Lesesonde (Tests, Sichtpruefung): Serien, Versuche, Zaehler, Stand. Read-only.
    footballGoallineStand:()=>GF?{dauer:GF.dauer,n:GF.n,wertung:GF.wertung,t:fsT,done,seiten:gfSeiten(),td:[GF.td[0],GF.td[1]],
      serien:GF.serien.map(s=>({nr:s.nr,seite:s.seite,linie:s.linie,td:s.td,t0:+s.t0.toFixed(3),ende:+s.ende.toFixed(3),
        versuche:s.versuche.map(v=>({down:v.down,laeufer:v.O[v.c].n,tackler:v.T.n,rem:+v.rem.toFixed(3),yard:+v.yard.toFixed(3),mu:+v.mu.toFixed(3),rest:+v.rest.toFixed(3),td:v.td,bisse:v.bisse?{p:+v.bisse.p.toFixed(3),ok:v.bisse.ok}:null,
          bloecke:v.bl.map(e=>({o:e.o.n,d:e.d.n,p:+e.p.toFixed(3),gewinn:e.gewinn})),tSnap:+v.tSnap.toFixed(3),tEnde:+v.tEnde.toFixed(3)}))})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:u.eig,...(GF.zahl.get(u)||{}),wert:gfWert(u),teile:gfWertTeile(u)})),
      duelle:gfDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    footballGoallineBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.football; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.football, alt=art.jeSeite, exAlt=GF_EXPLIZIT;
      try{
        GF_EXPLIZIT="goalline"; feldspielDisc="football"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||14, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, stapel10=0, ticks=0, guard=0;
        while(!done&&guard<80000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++){ const dd=Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y); if(dd<6)stapel++; if(dd<10)stapel10++; }
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,stapel10,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { GF_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
    // Lesesonde fuer Tests und Sichtpruefung: Fenster, Schuesse, Zaehler, Stand (gezeigt = gebucht). Read-only.
    hockeyShootoutStand:()=>HS?{dauer:HS.dauer,n:HS.n,wertung:HS.wertung,t:fsT,done,seiten:hsSeiten(),tore:[HS.tore[0],HS.tore[1]],
      fenster:HS.fenster.map(f=>({nr:f.nr,seite:f.seite,schuetze:f.schuetze.n,tw:f.tw?f.tw.n:null,start:+f.start.toFixed(3),ende:+f.ende.toFixed(3),schuesse:f.schussZahl,durchgang:f.durchgang})),
      schuesse:HS.schuesse.map(e=>({fenster:e.fenster,seite:e.seite,schuetze:e.schuetze.n,tw:e.tw?e.tw.n:null,puck:e.puck,d:e.d,direkt:e.direkt,xg:+e.xg.toFixed(4),tor:e.tor,vorbei:e.vorbei,tAuf:+e.tAuf.toFixed(3),tLos:+e.tLos.toFixed(3),tAus:+e.tAus.toFixed(3)})),
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,torwart:!!u.torwart,eig:u.eig,...(HS.zahl.get(u)||{}),wert:hsWert(u),teile:hsWertTeile(u)})),
      duelle:hsDuelle().map(d=>({art:d.art,i:d.i,a:d.a.n,b:d.b.n,stand:d.stand,fertig:d.fertig}))}:null,
    // Bewegungs-Sonde (Sichtpruefung, Muster hockeyBewegungsSonde): spielt einen Shootout und zaehlt Spruenge je Tick ueber
    // `sprungPx`, Zittern (Richtungsumkehr > 150 Grad) und Stapeln (zwei Figuren naeher als 10 px). Read-only.
    hockeyShootoutBewegung:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.hockey, alt=art.jeSeite, exAlt=HS_EXPLIZIT;
      try{
        HS_EXPLIZIT="shootout"; feldspielDisc="hockey"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||12, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<60000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>0.5&&Math.hypot(q.vx,q.vy)>0.5){ const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>0.5){ q.vx=dx; q.vy=dy; }
          }
          for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++)if(Math.hypot(alle[i].x-alle[j].x,alle[i].y-alle[j].y)<10)stapel++;
        }
        return {ticks,dauer:+fsT.toFixed(2),stapel,spieler:alle.map(u=>({n:u.n,seite:u.side,...z.get(u),x:undefined,y:undefined,vx:undefined,vy:undefined}))};
      } finally { HS_EXPLIZIT=exAlt; art.jeSeite=alt; M.zurueck(g); }
    },
    // BEWEGUNGS-SONDE (28.11., Sichtpruefung Spielerbewegung, docs/design/hockey-rollen-bau-28-11.md Abschnitt 6): spielt ein
    // Hockeyspiel mit `jeSeite` je Seite und zaehlt je Tick Spruenge (mehr als `sprungPx` auf einmal), Zittern (Richtungsumkehr
    // von mehr als 150 Grad zwischen zwei Ticks mit mehr als 1 px Bewegung), Stapeln (zwei Mitspieler naeher als 10 px), wie weit
    // der Torwart vom Tor wegkommt (99. Perzentil, solange er im Tor steht) und den Anteil der Zeit in der eigenen Haelfte je
    // Rolle; die ersten 4 s (Einlauf auf die Startplaetze) zaehlen nicht. Read-only, stellt den Motor danach zurueck.
    hockeyBewegungsSonde:(saat,jeSeite,sprungPx)=>{
      const M=MOTOREN.hockey; if(!M)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      const art=FELDSPIEL_ART.hockey, alt=art.jeSeite;
      try{
        feldspielDisc="hockey"; if(jeSeite)art.jeSeite=jeSeite; bauFeldspiel(saat||1337); art.jeSeite=alt;
        const SP=sprungPx||12, alle=[...FSTEAM[0],...FSTEAM[1]];
        const z=new Map(alle.map(u=>[u,{x:u.x,y:u.y,vx:0,vy:0,spruenge:0,maxSchritt:0,zittern:0,bewegt:0,haelfte:0,ticks:0,tw:[]}]));
        let stapel=0, ticks=0, guard=0;
        while(!done&&guard<40000){
          stepFeldspiel(1/60); guard++; ticks++;
          for(const u of alle){
            const q=z.get(u), dx=u.x-q.x, dy=u.y-q.y, d=Math.hypot(dx,dy);
            q.x=u.x; q.y=u.y;
            if(fsT<4)continue;  // Einlauf auf die Startplaetze nicht mitzaehlen
            if(d>SP)q.spruenge++; else if(d>q.maxSchritt)q.maxSchritt=d;
            if(d>1&&Math.hypot(q.vx,q.vy)>1){ q.bewegt++; const c=(dx*q.vx+dy*q.vy)/(d*Math.hypot(q.vx,q.vy)); if(c<-0.866)q.zittern++; }
            if(d>1){ q.vx=dx; q.vy=dy; }
            q.ticks++;
            const eigTor=korbXVon(1-u.side); if(Math.abs(u.x-eigTor)<Math.abs(u.x-korbXVon(u.side)))q.haelfte++;
            if(u.torwart&&u.imTor===false)q.twRaus=fsT;  // Endphase: gezogen; nach der Rueckkehr 4 s Laufweg nicht messen
            if(u.torwart&&u.imTor!==false&&aufDemEis(u)&&!(fsT<(q.twRaus||-99)+4))q.tw.push(Math.hypot(u.x-eigTor,u.y-H/2));
          }
          for(const team of FSTEAM){ const f=team.filter(u=>!stehtImTor(u)&&aufDemEis(u));
            for(let i=0;i<f.length;i++)for(let j=i+1;j<f.length;j++)if(dist(f[i],f[j])<10)stapel++; }
        }
        return {jeSeite:jeSeite||alt,ticks,tore:[...fsPunkte],stapelTicks:stapel,
          spieler:alle.map(u=>{ const q=z.get(u), r=hkRolleRoh(u);
            return {n:u.n,seite:u.side,rolle:u.torwart?"tor":r?r.fokus:null,spruenge:q.spruenge,maxSchrittPx:+q.maxSchritt.toFixed(2),
              zitternJeMin:+(q.zittern/Math.max(1,q.ticks)*3600).toFixed(2),eigeneHaelfte:+(q.haelfte/Math.max(1,q.ticks)).toFixed(3),
              ...(u.torwart?{torwartMaxPx:+((q.tw.sort((a,b)=>a-b)[Math.floor(q.tw.length*0.99)]||0).toFixed(1))}:{})}; })};
      } finally { art.jeSeite=alt; M.zurueck(g); }
    },
    // GEZEIGT = GEBUCHT (28.11.): Rolle, Offensiv-/Abwehrteil und gebuchter Wert je Spieler des zuletzt gespielten Hockeyspiels.
    hockeyRollenStand:()=>({regel:hkR?"rollen":"neu",
      spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>{ const r=hkRolleRoh(u), t=hkWertTeile(u);
        return {n:u.n,seite:u.side,slotId:u.slotId,torwart:!!u.torwart,rolle:u.torwart?"tor":r?r.fokus:null,marke:u.torwart?"T":r?r.marke:null,
          wert:feldspielWert(u,"hockey"),teile:t}; })}),
    // Die Rollentabelle der Feldspiele (gemeinsam fuer Basketball und Hockey, Lesezugriff fuer Tests/Sonden).
    feldspielRollen:()=>JSON.parse(JSON.stringify(FELDSPIEL_ROLLEN)),
    // STUFE 0 / GEZEIGT = GEBUCHT (28.11.): die Defense-Zahlen des Boxscores (aus den Ereignissen) neben den gebuchten
    // Summen je Spieler (WeakMap, die feldspielWert liest) fuer das zuletzt gespielte Basketball-Spiel.
    basketballDefenseStand:()=>{
      const b=bbDefBisher();
      return {regel:bbR?"defense":"puste",team:b.team,
        spieler:[...FSTEAM[0],...FSTEAM[1]].map(u=>{ const e=b.spieler.get(u.id)||{}; const d=BB_DEF.get(u)||{};
          return {n:u.n,seite:u.side,slotId:u.slotId,eig:u.eig,wert:feldspielWert(u,"basketball"),
            gest:e.gest||0,stops:e.stops||0,dfgV:e.dfgV||0,dfgT:e.dfgT||0,oreb:e.oreb||0,dreb:e.dreb||0,p3V:e.p3V||0,p3T:e.p3T||0,
            offFoulGez:e.offFoulGez||0,xstopEreignis:e.xstop||0,
            xstopGebucht:d.xstop||0,offFoulGebucht:d.offFoulGez||0,abgefaelscht:d.abgefaelscht||0,antiz:d.antiz||0}; })};
    },
    // BREAKING-FORMAT (22.11.) -- MESSHEBEL: `breakingFormat("gauntlet"|"tagteam"|obj|null)` stellt das Format fuer
    // Messung/Rueckweg um und liefert den vorherigen Stand ({an, regel}) zurueck; null = Spielkonstante / Umschlag.
    breakingFormat:(r)=>{
      const vorher={an:TT_EXPLIZIT?TT_AN_HEBEL:null,regel:TT};
      TT_EXPLIZIT=r!=null; TT_AN_HEBEL=true; TT_OBJ_HEBEL=!!(r&&typeof r==="object");
      if(r==="gauntlet"){ TT_AN_HEBEL=false; }
      else if(r&&typeof r==="object"){ TT={...TT_KONSTANTE,waffen:{...TT_WAFFEN_KONSTANTE},...r}; }
      else if(r==null){ TT={...TT_KONSTANTE,waffen:{...TT_WAFFEN_KONSTANTE}}; }
      return vorher;
    },
    // WERTUNG EIN MASS (0b/0h, 28.11.) -- MESSHEBEL: `wertungEinMass("alt"|"neu"|null)` stellt die Regel fuer Messung/
    // Fingerabdruck/Rueckweg um und liefert den vorherigen Hebel zurueck; null = Kader-Umschlag bzw. Vorgabe "neu".
    wertungEinMass:(r)=>{ const vorher=EIN_MASS_EXPLIZIT; EIN_MASS_EXPLIZIT=r==null?null:(r==="alt"?"alt":"neu"); return vorher; },
    wertungEinMassAktiv:()=>einMassNeu(),
    // WERTUNGSMODUS (28.11.) -- MESSHEBEL: `wertungsModus(null | "anders" | {<disziplin>:"team"|"solo"})` stellt den Modus fuer
    // Messung/Fingerabdruck um und liefert den vorherigen Hebel zurueck; null = Kader-Umschlag bzw. heutige Zuordnung,
    // "anders" = jede Disziplin mit beiden Modi im jeweils anderen Modus. `wertungsModusVon(d)` liest den wirksamen Modus.
    wertungsModus:(r)=>{ const vorher=WM_EXPLIZIT; WM_EXPLIZIT=r==null?null:(r==="anders"?"anders":(typeof r==="object"?{...r}:null)); return vorher; },
    wertungsModusVon:(d)=>wertungsModusVon(d),
    wertungsModusTabelle:()=>({heute:{...WM_HEUTE}, beide:[...WM_BEIDE], text:{...WM_TEXT}}),
    // WERTUNGSMODUS-SONDE (tests/wertungsmodus-team-solo.test.ts): spielt die Disziplin ueber ihren produktiven Einstieg
    // (Buchung) und noch einmal still (gleiche Saat, gleiche rr()-Folge) und liest dann rein lesend Kopf, Banner-Stand,
    // Marke und die Einzelpaarungen. Waechter: Summe der Paarungen = Kopf = Banner = gebuchter Seitenstand.
    wertungsModusSonde:(d,saat)=>{
      const A=window.__arena;
      const art=typeof BAHN_ART!=="undefined"&&BAHN_ART[d]?"bahn"
        :typeof BUEHNE_ART!=="undefined"&&BUEHNE_ART[d]?(BUEHNE_ART[d].heben?"heben":BUEHNE_ART[d].duell?"duell":BUEHNE_ART[d].gauntlet?"gauntlet":"auftritt"):null;
      if(!art)return null;
      const einstieg=art==="bahn"?A.spieleBahn:art==="heben"?A.spieleBuehneHeben:art==="duell"?A.spieleBuehneDuell:art==="gauntlet"?A.spieleBuehneGauntlet:A.spieleBuehneAuftritt;
      const gebucht=einstieg(d,saat);
      const M=MOTOREN[d]; if(!M||!gebucht)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        if(art==="bahn"){
          stumm=true; try{ M.bau(saat); M.lauf(); } finally { stumm=false; }
          const st=bahnTeamstand();
          return {disziplin:d, modus:wertungsModusVon(d), gebucht:gebucht.seiten, banner:[st.seiten[0],st.seiten[1]],
            kopf:st.seiten.map(v=>st.fmt?st.fmt(v):v).join(" : "), marke:st.suffix, paare:st.paare||null};
        }
        M.bau(saat); M.lauf();
        const st=buehneStand();
        const kopf=BB().duell?buehneDuellStandText():(wmAnders(d)?wmBuehneStand().text:st.text);
        return {disziplin:d, modus:wertungsModusVon(d), gebucht:gebucht.seiten, banner:[st.a,st.b], kopf,
          bannerText:wmBuehneBanner(buehneSieger(),st), marke:buehneEinheitLabel(BB()),
          paare:st.paare||null};
      } finally { M.zurueck(g); }
    },
    // HUD-DUELL-SONDE (06.12., tests/heben-duell-leiste-06-12.test.ts): spielt eine Buehne bis zum Ende und liest rein lesend die
    // Duell-Leiste des HUD (hudErlebnisStand().duelle), den Kopf-Stand des Motors (buehneStand) und den gebuchten Seitenstand der
    // Buchung (gleiche Saat). Waechter: Leiste zaehlt dieselben gewonnenen Duelle wie Motor und Buchung, mit derselben Paarung.
    hudDuellProbe:(d,saat)=>{
      const A=window.__arena;
      if(typeof BUEHNE_ART==="undefined"||!BUEHNE_ART[d])return null;
      const art=BUEHNE_ART[d].heben?"heben":BUEHNE_ART[d].duell?"duell":null;
      if(!art)return null;
      const gebucht=(art==="heben"?A.spieleBuehneHeben:A.spieleBuehneDuell)(d,saat);
      const M=MOTOREN[d]; if(!M||!gebucht)return null;
      const g=M.sichern(); if(M.vorher)M.vorher();
      try{
        M.bau(saat); M.lauf();
        const st=buehneStand(), h=hudErlebnisStand();
        return {disziplin:d, gebucht:gebucht.seiten, banner:[st.a,st.b], leiste:h.duelle,
          paare:art==="heben"?TEILNEHMER.filter(u=>u.side===0).map(u=>[u.n,u.gegnerN,u.duellNr,!!u.duellGewonnen]):null};
      } finally { M.zurueck(g); }
    },
    breakingEnde:()=>ttEnde&&{...ttEnde},
    breakingProtokoll:()=>ttProtokoll.map(e=>({...e})),
    hockeyTwGsaxK:(k)=>{
      const vorher=HK_TW_GSAX_K;
      HK_TW_GSAX_K=Number.isFinite(k)?k:HK_TW_GSAX_K_KONSTANTE;
      return vorher;
    },
    // GEGENFAKTUS-SONDE (Konzept Abschnitt 7.3): "was ist ein Treffer wert?" — dieselbe Saat,
    // derselbe Kader, einmal ohne jeden Mutator und einmal mit `treffer` Treffern fuer GENAU
    // EINEN Spieler, reihum fuer jeden Teilnehmer. Gespielt wird ueber DIESELBEN Einstiege wie
    // im produktiven Headless-Lauf (spieleFeldspiel/spieleBuehne*/spieleBahn), damit der
    // Boxscore-Wert genau der ist, den battle-mode-arena-team-points.ts in PP umrechnet. Die
    // Umrechnung selbst macht der Aufrufer (scripts/miss-mutator-wirkung.ts), weil die
    // PPS-Referenzen und Kurvenregler dort leben, nicht in der Engine.
    mutatorGegenfaktus:(dId,opt)=>{
      const o=opt||{}, n=o.n||12, treffer=o.treffer||1, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const A=window.__arena;
      const einstieg=typeof BAHN_ART!=="undefined"&&BAHN_ART[dId]?A.spieleBahn
        :typeof BUEHNE_ART!=="undefined"&&BUEHNE_ART[dId]?(BUEHNE_ART[dId].heben?A.spieleBuehneHeben
          :BUEHNE_ART[dId].duell?A.spieleBuehneDuell:BUEHNE_ART[dId].gauntlet?A.spieleBuehneGauntlet:A.spieleBuehneAuftritt)
        :typeof FELDSPIEL_ART!=="undefined"&&FELDSPIEL_ART[dId]?A.spieleFeldspiel:null;
      if(!einstieg)return {disziplin:dId,fehler:"kein produktiver Einstieg fuer diese Disziplin"};
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:[{label:null,heim:null,gast:null}];
      const kaderVorher={SQUAD,OPP}, mutatorenVorher=MUTATOREN, zwangVorher=MUTATOR_ZWANG, regelVorher=MUTATOR_REGEL;
      if(o.regel)MUTATOR_REGEL={art:o.regel.art,jeTreffer:o.regel.jeTreffer};
      const eigNach=(name)=>{const p=[...SQUAD,...OPP].find(x=>x.n===name);
        return p?(p.d&&p.d[dId]!=null?p.d[dId]:gewichtet(p.a,BASIS_JE_DISC[dId]||{})):null;};
      const zuMap=(e)=>Object.fromEntries(e.boxscore.map(b=>[b.name,b.wert]));
      const varianten=[];
      try{
        for(const v of familie){
          if(v&&Array.isArray(v.heim)&&v.heim.length)SQUAD=mitKit(v.heim);
          if(v&&Array.isArray(v.gast)&&v.gast.length)OPP=mitKit(v.gast);
          neuPersBerechnen();
          const heimNamen=new Set(SQUAD.map(p=>p.n));
          const spiele=[];
          for(let i=0;i<n;i++){
            const saat=saat0+i*schritt;
            zieheFormkarten(20260823+i*104729);
            MUTATOREN=[]; MUTATOR_ZWANG=null;
            const basis=einstieg(dId,saat);
            if(!basis)continue;
            const laeufe=[];
            for(const b of basis.boxscore){
              MUTATOR_ZWANG={wer:b.name,treffer};
              const mit=einstieg(dId,saat);
              MUTATOR_ZWANG=null;
              if(!mit)continue;
              laeufe.push({wer:b.name, seite:heimNamen.has(b.name)?0:1, eig:eigNach(b.name),
                seiten:mit.seiten, gesamtKg:mit.gesamtKg||null, boxscore:zuMap(mit)});
            }
            spiele.push({saat, seiten:basis.seiten, gesamtKg:basis.gesamtKg||null,
              torwart:basis.boxscore.filter(b=>b.torwart).map(b=>b.name),
              boxscore:zuMap(basis), laeufe});
          }
          varianten.push({label:(v&&v.label)||null, spiele});
        }
      } finally {
        MUTATOR_ZWANG=zwangVorher; MUTATOREN=mutatorenVorher; MUTATOR_REGEL=regelVorher;
        SQUAD=kaderVorher.SQUAD; OPP=kaderVorher.OPP; neuPersBerechnen(); zieheFormkarten(20260823);
      }
      return {disziplin:dId, treffer, regel:{...(o.regel||MUTATOR_REGEL)}, varianten};
    },
    disziplinProbe:(dId,opt)=>{
      const M=MOTOREN[dId];
      if(!M)return {disziplin:dId,fehler:"kein Motor angemeldet",spiele:[]};
      const o=opt||{}, n=o.n||24, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      // ZUGANGS-DIAGNOSE (Teil 2, Opus-Konsultation Task #26, 02.10.): additiv, Standard
      // `false` — ohne `o.zielDiag` laeuft disziplinProbe byte-identisch zu vorher (ZIEL_DIAG
      // bleibt `null`, der Zaehl-Wrapper um chooseTarget ist dann ein reiner No-Op). Mit der
      // Option zaehlt die Sonde je Arena-Spiel, wie oft jede Einheit tatsaechlich als Ziel
      // gewaehlt wurde (`ZIEL_DIAG`, s. chooseTarget oben) und reicht zusaetzlich die
      // Persoenlichkeits-Kategorie (`persOf`) und — fuer Heiler — die Unterklasse durch, fuer
      // scripts/miss-arena-rangvarianz-aufschluesselung.mjs.
      const zielDiagAktiv=!!o.zielDiag;
      const spielerVonName=(name)=>SQUAD.find(p=>p.n===name)||OPP.find(p=>p.n===name);
      // MUTATOR ORGANISCH (29.09., Konzept Abschnitt 7.2): `o.mutatoren` = "je-spiel" (Standard,
      // spielnah: jedes Spiel zieht seinen eigenen Wurf "2 aus 36", wie die Formkarte), "aus"
      // (niemand trifft, Referenz V0) oder "fest" (der geladene Wurf gilt fuer alle Spiele, das
      // Verhalten vor dem 29.09.). rho wird in jedem Fall gegen `eigOhneMutator` gemessen: der
      // Mutator weicht absichtlich von der Eignung ab, die Abnahme soll das sehen, nicht
      // wegrechnen.
      const mutatorModus=o.mutatoren||"je-spiel";
      // `o.mutatorSaat`: Versatz fuer einen unabhaengigen Mutator-Saatstrom (Standard 0) — trennt
      // Mutator-Ziehungsrauschen von einer echten Wirkung, ohne Formkarten/Bau-Saaten zu aendern.
      const mutatorSaat=o.mutatorSaat||0;
      const mutatorenVorher=MUTATOREN;
      // `o.kulisse` (Oberflaechen-Effekte 08.11.): pinnt die Kulissen-Variante fuer alle Spiele
      // dieser Probe (s. kulisseSpielId). Ohne die Option unveraendert: dann waehlt jedes Spiel
      // seine Variante selbst aus der Saat (gleichverteilt -- das Mittel ueber die Varianten).
      const pinVorher=kulisseSondenPin;
      if(o.kulisse!=null)kulisseSondenPin=o.kulisse;
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      // `o.jeSeite` faehrt dieselbe Kadergroessen-Probe wie feldspielProbe (2v2/4v4/6v6):
      // die echte Aufstellung wuerfelt die Spielerzahl je Saison 2..6
      // (season-discipline-schedule.ts), und die Abnahme (Gewichtheben-Plan 8.1) verlangt
      // rho >= 0,80 bei 6, 4 UND 2 je Seite — nicht nur beim Standardwert der Disziplin.
      const art=istBahn(dId)?BAHN_ART[dId]:istBuehne(dId)?BUEHNE_ART[dId]
        :istFeldspiel(dId)?FELDSPIEL_ART[dId]:ARENA_ART[dId];
      const altJeSeite=art&&art.jeSeite;
      if(o.jeSeite&&art)art.jeSeite=o.jeSeite;
      // DREI ROUTEN-LAYOUTS EINZELN MESSEN (Climbing-PR-2, Gegencheck 3.8: "gemessen in
      // PR 2, ... Abnahme: rho ueber alle drei Layouts gemittelt UND je Layout ueber
      // 0,80"). Ohne diese Option waehlt bau() den Kurs seed-gemischt (s. dort) — fuer die
      // Einzelabnahme haelt `o.kursIndex` `art.kurse` waehrend der Probe auf GENAU einen
      // Eintrag fest, exakt dasselbe Sichern/Wiederherstellen-Muster wie `o.jeSeite` oben.
      // Jede Bahn ohne `kurse`-Feld (Spurt/Staffel/Zeitfahren) liest hier `art.kurse`
      // als `undefined`, die Bedingung bleibt `false`, unveraendertes Verhalten.
      const altKurse=art&&art.kurse;
      if(o.kursIndex!=null&&art&&art.kurse)art.kurse=[art.kurse[o.kursIndex]];
      // NEU (Kaderfamilie, Projektueberwachung Abschnitt 1.3/3.1 A): `o.kaderFamilie` ist
      // optional. Ohne sie laeuft GENAU der Code, der hier schon immer stand — ein einziges
      // SQUAD/OPP, eine `spiele`-Liste, dieselbe Rueckgabeform wie vorher. Mit ihr wird die
      // Spieleschleife fuer JEDE Aufteilung einmal gefahren (eigene `spiele`-Liste je
      // Aufteilung), SQUAD/OPP dazwischen ueber `kaderSetzen` getauscht, und am Ende exakt der
      // Kader wiederhergestellt, der vor dem Aufruf geladen war.
      const familie=Array.isArray(o.kaderFamilie)&&o.kaderFamilie.length?o.kaderFamilie:null;
      const kaderVorher={SQUAD,OPP};
      const einSpieldurchlauf=()=>{
        const spiele=[];
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          if(mutatorModus==="je-spiel")MUTATOREN=zieheMutatorenWieSpiel(20260823+mutatorSaat+i*15485863);
          else if(mutatorModus==="aus")MUTATOREN=[];
          // KAPITAEN-MESSUNG (28.11., docs/design/kapitaen-arena-28-11.md): nur mit `o.kapitaenFaktor` (Zahl, auch 0). Der erste Spieler von
          // SQUAD bekommt `faktor x Eignung` als Zuschlag im Formkanal (FORM_MESS), genau wie `kapitaenZuschlag()` im Aufstellungs-Adapter.
          // Mit 0 laeuft derselbe Pfad ohne Zuschlag (Vergleichslauf). Ohne die Option unveraendert (bit-identisch); FORM_MESS wird danach
          // auf den Stand vorher zurueckgestellt.
          let kapitaenName=null; const formMessVorher=FORM_MESS;
          if(typeof o.kapitaenFaktor==="number"&&SQUAD[0]){
            const egVon=(q)=>(q.d&&q.d[dId]!=null)?q.d[dId]:gewichtet(q.a,BASIS_JE_DISC[dId]||{});
            // Der Captain ist der eignungsbeste Spieler von SQUAD in dieser Disziplin (steht fast immer auf dem Platz; ein Captain auf der Bank
            // waere keine Messung). `o.kapitaenRang` (0 = bester, 1 = zweitbester ...) waehlt einen anderen.
            const cp=[...SQUAD].sort((x,y)=>egVon(y)-egVon(x))[o.kapitaenRang||0]||SQUAD[0]; kapitaenName=cp.n;
            const eg=egVon(cp);
            const m=FORM_MESS?new Map(FORM_MESS):new Map();
            const basis=m.get(cp.n)||{form:formVon(cp.n),int:"normal"};
            m.set(cp.n,{form:basis.form+o.kapitaenFaktor*eg,int:basis.int});
            FORM_MESS=m;
          }
          // Je Spiel neu geleert — "Zugang" ist eine EINZELSPIEL-Groesse (s. teilnehmer
          // unten), kein Lauf-Gesamtwert.
          if(zielDiagAktiv)ZIEL_DIAG={};
          M.bau(saat0+i*schritt);
          // ROLLEN-PARITAET (Basketball-Bau 28.11., nur mit `o.rolleErzwingen:{seite,rang,slot}`): der `rang`-beste Spieler
          // (nach Eignung) der Seite tauscht seine Rolle mit dem, der `slot` traegt -- nur das Verhalten wechselt, Attribute
          // und Eignung bleiben (gemessen wird, ob dieselbe Person in jeder Rolle denselben Wert holt). Ohne Option unveraendert.
          if(o.rolleErzwingen&&istFeldspiel(dId)&&FSTEAM[o.rolleErzwingen.seite||0]){
            const team=FSTEAM[o.rolleErzwingen.seite||0];
            // Hockey (28.11.): nur unter den Feldspielern (der Torwart steht nach PARADE bzw. Slot fest, s. bestimmeTorwaerter).
            const kandidaten=dId==="hockey"?team.filter(x=>!x.torwart):team;
            const ziel=[...kandidaten].sort((a,b)=>(b.eigOhneMutator??b.eig)-(a.eigOhneMutator??a.eig))[o.rolleErzwingen.rang||0];
            if(ziel&&ziel.slotId!==o.rolleErzwingen.slot){
              const halter=team.find(x=>x.slotId===o.rolleErzwingen.slot);
              if(halter)halter.slotId=ziel.slotId;
              ziel.slotId=o.rolleErzwingen.slot;
            }
            if(ziel)ziel._rolleErzwungen=true;
            // HOCKEY-ROLLEN (28.11.): die Rolle haengt am Slot -- neu vergeben und die Formation neu aufstellen.
            if(dId==="hockey"&&hkR){ hkRollenVergeben(); zuordneSlots(0); zuordneSlots(1); }
          }
          // MESS-LECK (04.10.): stumm, s. messLaufStumm() bei einflussVon().
          messLaufStumm(M);
          const bbDiagStand=o.basketballDiag&&dId==="basketball"?bbDefBisher():null;
          const w=M.wert();
          // Bei der Bahn kommen zwei Diagnosespalten mit, weil sie dort — und nur dort —
          // eine eigene Frage beantworten: `bein` sagt, welchen Abschnitt einer gelaufen
          // ist, `etappenZeit`, wie lange er dafuer gebraucht hat. Erst damit laesst sich
          // pruefen, ob eine Staffel den Abschnitt misst oder den Laeufer. Ausserhalb der
          // Staffel bleiben beide null.
          //
          // `startT` NEU (E5, 14.10.): additiv wie `bein`/`etappe` darueber — reine
          // Diagnose fuer die Startfolge (`u.startT`, s. "FAVORIT ZULETZT, TEAMS IM WECHSEL"
          // oben), fuer jede Nicht-Zeitfahren-Bahn `null`. Kein neuer Wert, nur ein ohnehin
          // vorhandenes Feld ausgelesen, veraendert keine Rangtreue.
          const eigVon=(u)=>u.eigOhneMutator!=null?u.eigOhneMutator:u.eig;
          const feld=istBahn(dId)?LAEUFER.map(u=>({n:u.n,seite:u.seite,eig:eigVon(u),
            bein:u.bein??null, etappe:u.etappenZeit??null, startT:u.startT??null,
            // KONTAKT-DIAGNOSE (Schritt 1, nur Messung, opt.kontaktDiag): Zaehler und Typ je Laeufer.
            ...(o.kontaktDiag?{kontaktDiag:{pers:u.pers,zeit:(u.fertig==null||u.raus)?null:+bahnZeit(u).toFixed(4),...kontaktBoxscore(u)}}:{})}))
            :istBuehne(dId)?TEILNEHMER.map(u=>({n:u.n,seite:u.side,eig:eigVon(u),
              // Nur mit Kulissen-Profil gesetzt (sonst fehlen beide Felder, Rueckgabe wie vorher).
              ...(u.kulisseOW!=null?{eigKulisse:u.eigKulisse,kulisse:u.kulisse,kulisseOW:u.kulisseOW}:{})}))
            // `torwart` kommt mit (Feldspieler-only-Rangtreue, Fable-Recherche 3.1/1.1):
            // in jeder Feldspiel-Disziplin ausser Hockey ist er an jeder Einheit `false`
            // und macht die Teilnehmerliste dort ununterscheidbar von vorher.
            // `slotId` NEU (Hockey-Opus-Review Abschnitt 4.4/H4, 02.10.): "eine
            // Rangtreue-Zeile je Slot-Gruppe waere der naechste Split — dieselbe Bauform
            // wie feldOnlyZusatz(), nur nach slotId statt nach torwart." Additiv wie
            // `torwart` darueber: liest ein an jeder Einheit ohnehin vorhandenes Feld
            // (s. `bauSpieler`, slotId:sl) nur aus, veraendert keine Mechanik und keinen
            // rr()-Aufruf. Fuer jede andere Disziplin einfach der dort gesetzte Slot.
            :istFeldspiel(dId)?[...FSTEAM[0],...FSTEAM[1]].map(u=>({n:u.n,seite:u.side,eig:eigVon(u),torwart:!!u.torwart,slotId:u.slotId||null,
              // HOCKEY-TORWART-DIAGNOSE (22.11., nur mit `o.hockeyDiag`): Parade-Wert, Ausdauer und die
              // Schusszaehler des Torwarts je Spiel -- reine Messhilfe, ohne die Option fehlt das Feld.
              // BETEILIGUNGS-DIAGNOSE (22.11., nur mit `o.beteiligungDiag`): Ballaktionen und Puste je Spieler
              // (scripts/miss-basketball-beteiligung.mjs) -- reine Messhilfe, ohne die Option fehlt das Feld.
              // BASKETBALL-DEFENSE-DIAGNOSE (28.11., nur mit `o.basketballDiag`): Boxscore-Zahlen und gebuchte Defense je Spieler.
              ...(bbDiagStand?{bb:(()=>{ const e=bbDiagStand.spieler.get(u.id)||{}; const d=BB_DEF.get(u)||{};
                return {fga:u.feldwuerfe||0,fgm:u.feldwuerfeTreffer||0,pkt:u.punkte||0,ast:u.assists||0,reb:u.rebounds||0,
                  stl:u.steals||0,blk:u.bloecke||0,to:u.verluste||0,fta:u.freiwuerfe||0,gest:e.gest||0,stops:e.stops||0,
                  dfgV:e.dfgV||0,dfgT:e.dfgT||0,oreb:e.oreb||0,dreb:e.dreb||0,p3V:e.p3V||0,p3T:e.p3T||0,offFoulGez:e.offFoulGez||0,
                  xstop:+((d.xstop||0).toFixed(3)),xstopE:+((e.xstop||0).toFixed(3)),abgef:d.abgefaelscht||0,
                  pusteMin:u.pusteMax>0?+((u.pusteMin/u.pusteMax).toFixed(3)):null,erzwungen:!!u._rolleErzwungen}; })()}:{}),
              // HOCKEY-ROLLEN-DIAGNOSE (28.11., nur mit `o.hockeyRollenDiag`): Rolle und Wertteile je Spieler.
              // HOCKEY-SHOOTOUT-DIAGNOSE (29.11., nur mit `o.hockeyShootoutDiag`): Wertteile und Zaehler je Spieler.
              ...(o.goallineDiag&&dId==="football"&&GF?{gf:(()=>{ const t=gfWertTeile(u)||{}; const z=GF.zahl.get(u)||{};
                return {real:+(t.real||0).toFixed(4),guete:+(t.guete||0).toFixed(4),tds:z.tds||0,yards:+(z.yards||0).toFixed(3),bloecke:z.bloecke||0,blockSiege:z.blockSiege||0,
                  xBlock:+(z.xBlock||0).toFixed(3),bisse:z.bisse||0,wand:z.wand||0,stopps:z.stopps||0,laeufe:z.laeufe||0}; })()}:{}),
              ...(o.hockeyShootoutDiag&&dId==="hockey"&&HS?{hs:(()=>{ const t=hsWertTeile(u)||{}; const z=HS.zahl.get(u)||{};
                return {feld:t.feld||0,verh:t.verh||0,tw:!!t.tw,beides:!!(z.twSchuesse&&!u.torwart),tore:z.tore||0,schuesse:z.schuesse||0,xg:+(z.xg||0).toFixed(4),
                  direkt:z.direkt||0,twSchuesse:z.twSchuesse||0,gegentore:z.gegentore||0,saves:z.saves||0}; })()}:{}),
              // BASKETBALL-DREIER-DIAGNOSE (29.11., nur mit `o.dreierDiag`): Wertteile und Zaehler je Spieler.
              ...(o.dreierDiag&&dId==="basketball"&&BD?{bd:(()=>{ const t=bdWertTeile(u)||{}; const z=BD.zahl.get(u)||{};
                return {punkte:z.punkte||0,guete:+(z.xp||0).toFixed(4),wuerfe:z.wuerfe||0,treffer:z.treffer||0,schnell:z.schnell||0,
                  money:z.money||0,moneyT:z.moneyT||0,tief:z.tief||0,tiefT:z.tiefT||0}; })()}:{}),
              ...(o.hockeyRollenDiag&&dId==="hockey"?{hk:(()=>{ const r=hkRolleRoh(u), t=hkWertTeile(u)||{};
                return {rolle:u.torwart?"tor":r?r.fokus:null,off:t.off||0,def:t.def||0,minus:t.minus||0,xgv:t.xgv||0,xa:t.xa||0,
                  gest:t.gest||0,linie:t.linie||0,tore:u.punkte,schuesse:u.feldwuerfe,vorlagen:u.assists,steals:u.steals,
                  blocks:u.bloecke,checks:u.checks,erzwungen:!!u._rolleErzwungen,x:+(HK_DIAG_POS.get(u)||0).toFixed(3),
                  // HOCKEY KUERZER (01.12., nur Diagnose): die Rohposten des Spielerwerts je Spieler.
                  roh:(()=>{ const d=HK_DEF.get(u)||{}; return {punkte:u.punkte||0,xg:u.xg||0,a1:u.assists1||0,a2:u.assists2||0,xa1:d.xa1||0,xa2:d.xa2||0,
                    fw:u.feldwuerfe||0,reb:u.rebounds||0,st:u.steals||0,xst:d.xsteal||0,bl:u.bloecke||0,xbl:d.xblock||0,xgv:d.xgv||0,ch:u.checks||0,xch:d.xcheck||0,
                    verl:u.verluste||0,strafe:u.strafminuten||0,saves:u.saves||0,gegen:u.gegentore||0,xgAkt:HK_XG_AKT.get(u)||0,
                    twBasis:u.torwart&&hkR?hkTwBasis(u):0,wert:feldspielWert(u,"hockey"),
                    sk:Object.fromEntries(Object.keys(FB().rezept||{}).map(k=>[k,u[k]]))}; })()}; })()}:{}),
              ...(o.beteiligungDiag?{bet:{fga:u.feldwuerfe||0,assists:u.assists||0,rebounds:u.rebounds||0,steals:u.steals||0,
                bloecke:u.bloecke||0,verluste:u.verluste||0,punkte:u.punkte||0,pusteMin:+((u.pusteMin||0).toFixed(1)),pusteMax:u.pusteMax||0,weg:Math.round(u.weg||0),puste:+((u.puste||0).toFixed(1))}}:{}),
              ...(o.hockeyDiag&&u.torwart?{diag:{parade:u.PARADE,ausd:u.AUSDAUER,saves:u.saves,gegentore:u.gegentore,
                xgGegen:+((u.xgGegen||0).toFixed(3)),xgAkt:+((HK_XG_AKT.get(u)||0).toFixed(3)),pusteMin:+((u.pusteMin||0).toFixed(1)),
                pusteMax:u.pusteMax||0,punkte:u.punkte}}:{})}))
            // Bei der Arena kommt die REIHE mit. Sie entscheidet, wen die Zielwahl
            // ueberhaupt findet ("naechster" sieht die hintere Reihe kaum), und ist damit
            // die Groesse, an der sich pruefen laesst, ob die Aufstellung die Starken
            // dorthin stellt, wo sie etwas bewirken koennen. `arch` (Backlog #156, Schritt 1)
            // ist der aufgeloeste Kampf-Archetyp-Name — reines Diagnosefeld fuer
            // scripts/pruefe-kampf-archetyp-abgleich.ts, veraendert kein Kampfverhalten.
            :U.map(u=>({n:u.n,seite:u.side,eig:eigVon(u),reihe:u.row,arch:u.arch??null,
              // ZUGANGS-DIAGNOSE (s. Kopfkommentar oben): nur gefuellt, wenn `o.zielDiag`
              // gesetzt ist — sonst bleiben alle drei Felder weg wie bisher.
              ...(zielDiagAktiv?{zugang:(ZIEL_DIAG&&ZIEL_DIAG[u.n])||0,
                persTyp:persOf[u.n]||null,
                heilerSub:u.heiler?(((spielerVonName(u.n)||{}).sub||[]).find(s=>HEILER.has(s))||null):null}:{})}));
          if(kapitaenName!=null)FORM_MESS=formMessVorher;
          spiele.push({saat:saat0+i*schritt,
            ...(kapitaenName!=null?{kapitaen:kapitaenName}:{}),
            ...(bbDiagStand?{bbTeam:bbDiagStand.team,bbPunkte:[fsPunkte[0],fsPunkte[1]],bbRegel:bbR?"defense":"puste"}:{}),
            ...(o.hockeyRollenDiag&&dId==="hockey"?{hkTore:[fsPunkte[0],fsPunkte[1]],hkRegel:hkR?"rollen":"neu"}:{}),
            ...(o.dreierDiag&&dId==="basketball"&&BD?{bdPunkte:[BD.punkte[0],BD.punkte[1]],bdSeiten:bdSeiten(),bdN:BD.n,bdWertung:BD.wertung,bdDauer:BD.dauer}:{}),
            ...(o.goallineDiag&&dId==="football"&&GF?{gfTd:[GF.td[0],GF.td[1]],gfSeiten:gfSeiten(),gfN:GF.n,gfWertung:GF.wertung,gfDauer:GF.dauer}:{}),
            ...(o.hockeyShootoutDiag&&dId==="hockey"&&HS?{hsTore:[HS.tore[0],HS.tore[1]],hsSeiten:hsSeiten(),hsN:HS.n,hsWertung:HS.wertung,hsDauer:HS.dauer}:{}),
            // BUEHNEN-DIAGNOSE (04.10., additiv wie `zielDiag`): nur mit `o.buehneDiag` — die
            // Brett-/Haltungskennzahlen der Nachtkonzept-Mechaniken (s. buehneDiagVon()). Ohne
            // die Option fehlt das Feld, die Rueckgabe bleibt byte-identisch.
            ...(o.buehneDiag&&istBuehne(dId)?{buehne:buehneDiagVon(dId,o.haltungEV||0)}:{}),
            // SEITEN-DIAGNOSE (29.11., BUEHNE MEHR INHALT, Anker-Messung): der Mannschaftsstand nach Spielende, wie ihn die Arena
            // zeigt und spieleBuehne*() bucht (buehneStand(), im abweichenden Wertungsmodus wmBuehneStand()). Nur lesend.
            ...(o.seitenDiag&&istBuehne(dId)?{seiten:(()=>{ if(SANDSACK_PAR_FILM&&SANDSACK_WEGC){ const g=ghSchichtStand(Infinity); return [g.a,g.b]; } const st=buehneStand(); return [st.a,st.b];})()}:{}),
            // CLIMBING-CANYON (Bau 18.11.): Wartezeiten, Wege, Hilfen je Rennen -- nur mit
            // \`o.canyonDiag\`; ohne die Option fehlt das Feld (Rueckgabe byte-identisch).
            ...(o.canyonDiag&&bahnCanyonAktiv&&canyonLetzteMessung?{canyon:JSON.parse(JSON.stringify(canyonLetzteMessung))}:{}),
            teilnehmer:feld.map(u=>({n:u.n,seite:u.seite,
              eig:Math.round((u.eig||0)*100)/100,
              wert:Math.round((w[u.n]||0)*100)/100,
              ...(u.bein!=null?{bein:u.bein,
                etappe:u.etappe==null?null:Math.round(u.etappe*1000)/1000}:{}),
              ...(u.startT!=null?{startT:Math.round(u.startT*1000)/1000}:{}),
              ...(u.reihe!=null?{reihe:u.reihe}:{}),
              ...(u.arch!=null?{arch:u.arch}:{}),
              ...(u.torwart?{torwart:true}:{}),
              // `slotId` NEU (H4, s. Kommentar an der Stelle, wo `feld` oben gebaut wird):
              // dieselbe Weiterleitung wie `torwart`/`reihe`/`arch` darueber — ohne diese
              // Zeile haette das Feld oben die Einheit NIE erreicht, weil GENAU hier aus
              // `feld` die tatsaechlich zurueckgegebenen `teilnehmer` entstehen.
              ...(u.slotId!=null?{slotId:u.slotId}:{}),
              ...(u.diag?{diag:u.diag}:{}),
              ...(u.bet?{bet:u.bet}:{}),
              ...(u.bb?{bb:u.bb}:{}),
              ...(u.hk?{hk:u.hk}:{}),
              ...(u.hs?{hs:u.hs}:{}),
              ...(u.bd?{bd:u.bd}:{}),
              ...(u.gf?{gf:u.gf}:{}),
              ...(u.kulisseOW!=null?{eigKulisse:Math.round(u.eigKulisse*100)/100,kulisse:u.kulisse,
                kulisseOW:Math.round(u.kulisseOW*100)/100}:{}),
              // ZUGANGS-DIAGNOSE durchreichen (s. `feld` oben) — `zugang` ist immer eine
              // Zahl (>=0) wenn `o.zielDiag` gesetzt war, deshalb reicht `!=null` als Schalter.
              ...(u.zugang!=null?{zugang:u.zugang,persTyp:u.persTyp??null,heilerSub:u.heilerSub??null}:{}),
              ...(u.kontaktDiag?{kontakt:u.kontaktDiag}:{})}))});
        }
        return spiele;
      };
      let ergebnis;
      try{
        if(familie){
          ergebnis=familie.map(v=>{
            if(v&&Array.isArray(v.heim)&&v.heim.length)SQUAD=mitKit(v.heim);
            if(v&&Array.isArray(v.gast)&&v.gast.length)OPP=mitKit(v.gast);
            // PERSOF-FUND (PR #982, s. kaderSetzen oben): derselbe SQUAD/OPP-Tausch, nur
            // inline statt ueber kaderSetzen() — braucht deshalb denselben Nachzug, sonst
            // liest jede Paarung AUSSER der ersten ueberhaupt keinen der Namen, die persOf
            // beim Modul-Start bekommen hat (betrifft tdm/mini-dm/battlefield UND, ueber
            // bauSpurt()s eigene persOf-Lesestelle, Spurt/Takeshi's Castle — s. Kommentar an
            // kaderSetzen oben) und faellt auf den generischen "duellant"-Fallback zurueck.
            neuPersBerechnen();
            // P0-FIX HEIM/GAST-ZIELWAHL-ASYMMETRIE IN DER KADERFAMILIE-SONDE (Opus-
            // Konsultation Task #26, 02.10.; Kausalerzaehlung einer ersten Fassung dieses
            // Kommentars am 02.10. per Review korrigiert — s.u. "RICHTIGSTELLUNG"):
            // `schlachtplan()` (die TEAM-KOORDINIERTE Taktik, die build() der GAST-Seite ueber
            // `zielP`/`ord` mitgibt, s. dort "DIE GEGNERSEITE") steht und faellt mit
            // `gegnerVorschau()`, und die liest AUSSCHLIESSLICH `inDisc("tdm")` — fest
            // verdrahtet auf die Zeichenkette "tdm", nicht auf die gerade gemessene Disziplin,
            // und zwar NUR von der SQUAD(heim)-Seite
            // (`inDisc=(d)=>SQUAD.filter(p=>place[p.n]&&place[p.n].d===d)`, s. dort). Im echten
            // Spiel steht dort immer etwas, weil der Mensch seine TDM-Aufstellung wirklich
            // setzt. Diese Sonde tauscht SQUAD aber ueber eine Kader-Familie aus, OHNE `place`
            // fuer die neuen Namen zu fuellen (dasselbe gilt fuer den Einzelkader-Pfad, s.
            // kaderSetzen) — `inDisc("tdm")` ist dadurch fuer jede Paarung AUSSER der ersten
            // (deren Namen zufaellig mit dem hartkodierten SQUAD-Default uebereinstimmen) leer,
            // `schlachtplan()` liefert `null`.
            //
            // RICHTIGSTELLUNG (nicht "Taktik vs. Geometrie"): eine erste Fassung dieses
            // Kommentars behauptete, die GAST-Seite falle dadurch in chooseTarget() komplett
            // auf `return nearest(foes)` zurueck ("reine Geometrie"). Das ist falsch und durch
            // eigenes Code-Lesen widerlegt: `baueEinheit()`s letztes Feld
            // `zielP:zielPers||PERSZIEL[persOf[p.n]||"duellant"]` greift fuer GAST GENAUSO wie
            // fuer HEIM — ist der von `schlachtplan()` kommende `zielPers`-Parameter `null`
            // (gebrochener Plan), faellt `zielP` auf den PERSZIEL-Wert der PERSOENLICHKEIT
            // dieser EINEN Einheit zurueck (bollwerk->naechster, draufgaenger->speer,
            // duellant->bedrohung, schleicher->hinten, beschuetzer->schild,
            // opportunist->schwach) — nicht bedingungslos auf "naechster". Die einzige echte
            // Ausnahme ist die Persoenlichkeit "bollwerk" (->"naechster", reine Geometrie) —
            // und die degeneriert IDENTISCH auch fuer HEIM, weil `zielOf[p.n]` (die manuelle
            // Uebersteuerung) in der automatisierten Sonde nie gesetzt ist.
            //
            // Die REALE, kleinere Luecke: ohne `schlachtplan()` verliert die GAST-Seite die
            // TEAM-KOORDINIERTE Zuteilung (wer bindet den Zaehesten/"fels", wer flankiert wen,
            // `ord:"mitlinie"`/`"flanke"` nach Team-Analyse statt nach Slot-Vorgabe) und faellt
            // auf INDIVIDUELLE, nicht team-abgestimmte Persoenlichkeits-Zielwahl zurueck —
            // "Team-Plan vs. Einzelverhalten", nicht "Taktik vs. Geometrie". Die HEIM-Seite
            // nutzt ohnehin immer nur die individuelle PERSZIEL-Zielwahl (nie `schlachtplan()`)
            // — der Unterschied ist also nicht "individuell vs. geometrisch", sondern
            // "team-abgestimmt vs. individuell", und zwar NUR auf der GAST-Seite.
            //
            // FIX NUR IN DIESER MESS-SONDE: `chooseTarget`/`PERSZIEL`/`bedrohungVon`/
            // `schlachtplan`/`gegnerVorschau` bleiben byte-identisch unangetastet. Stattdessen
            // fuellt die Sonde `place[]` fuer die SQUAD-Seite VOR dem Spieldurchlauf so, wie es
            // die echte Aufstellung (und bis zur ersten Paarung zufaellig auch diese Sonde)
            // ohnehin tut: die besten `jeSeiteVon(dId)` Namen nach TDM-Eignung (`d.tdm`,
            // dieselbe Groesse, die `gegnerVorschau()` selbst liest), mit dem Slot, den
            // `slotsVon(dId)` nach Eignungs-Rang vergeben wuerde — fuer Mini-DM/Battlefield
            // wirkungslos fuer die EIGENE Aufstellung (deren `place`-Eintrag traegt `d:"tdm"`,
            // nicht `d:dId`, `inDisc(dId)` matcht also nicht — nur `gegnerVorschau()`s
            // hartkodiertes `inDisc("tdm")` sieht sie). Einzige WIRKUNG, die beabsichtigt ist:
            // `schlachtplan()` bekommt wieder eine echte Vorschau und damit wieder eine echte
            // TEAM-Taktik fuer die GAST-Seite, so wie es im echten Spiel (und in Paarung 1
            // dieser Sonde, zufaellig) ohnehin passiert.
            //
            // GEMESSENE WIRKUNG IST NICHT EINDEUTIG GERICHTET (Review 02.10., node
            // scripts/miss-alle-disziplinen.mjs 24 <disz>, isoliert ohne Parallellast): TDM
            // rho je Spiel 0,404->0,324 (Median, Spannweite 0,912->0,861), Mini-DM
            // 0,321->0,365, Battlefield 0,399->0,399 (unveraendert) — derselbe Fix-Mechanismus
            // bewegt die drei Disziplinen NICHT in dieselbe Richtung. Das spricht dafuer, dass
            // der Fix die Kader-Familie-SLOT-Zuteilung (welcher Name welchen Rang/Slot bekommt,
            // s. `topNachTdmEignung`/`slotsFuerPlatz` oben) inzidentell neu durchmischt, nicht
            // fuer eine prinzipiengeleitete Korrektur. Dieser Fix ist deshalb eine Aenderung
            // der MESSGRUNDLAGE mit unklarem Vorzeichen, keine validierte Verbesserung der
            // Rangtreue — volle Zahlen und Einordnung:
            // docs/design/arena-zielwahl-messsonde-02-10.md. Nach dem Spieldurchlauf wird
            // jeder beruehrte `place`-Eintrag auf seinen Stand davor zurueckgesetzt (meist
            // "nicht vorhanden"), damit nichts in die naechste Paarung oder einen spaeteren
            // Probe-Aufruf durchsickert.
            let zielwahlPlatzAlt=null;
            if(ARENA_ART[dId]){
              zielwahlPlatzAlt={};
              const nFuerPlatz=jeSeiteVon(dId);
              const slotsFuerPlatz=slotsVon(dId);
              const topNachTdmEignung=[...SQUAD].sort((a,b)=>(b.d.tdm||0)-(a.d.tdm||0)).slice(0,nFuerPlatz);
              topNachTdmEignung.forEach((p,i)=>{
                zielwahlPlatzAlt[p.n]=place[p.n];
                place[p.n]={d:"tdm",slot:(slotsFuerPlatz[i%Math.max(1,slotsFuerPlatz.length)]||{}).id||null};
              });
            }
            const zielwahlEintrag={label:(v&&v.label)||null, spiele:einSpieldurchlauf()};
            if(zielwahlPlatzAlt){
              for(const name in zielwahlPlatzAlt){
                if(zielwahlPlatzAlt[name]===undefined)delete place[name];
                else place[name]=zielwahlPlatzAlt[name];
              }
            }
            return zielwahlEintrag;
          });
        } else {
          ergebnis=einSpieldurchlauf();
        }
      } finally {
        MUTATOREN=mutatorenVorher;
        M.zurueck(gesichert); zieheFormkarten(20260823); if(art&&o.jeSeite)art.jeSeite=altJeSeite;
        if(art&&o.kursIndex!=null)art.kurse=altKurse;
        if(familie){SQUAD=kaderVorher.SQUAD;OPP=kaderVorher.OPP;neuPersBerechnen();}
        ZIEL_DIAG=null;
        kulisseSondenPin=pinVorher;
      }
      const chassis=istBahn(dId)?"bahn":istBuehne(dId)?"buehne"
        :istFeldspiel(dId)?"feldspiel":"arena";
      return familie
        ? {disziplin:dId, chassis, jeSeite:(art&&art.jeSeite)||null, varianten:ergebnis}
        : {disziplin:dId, chassis, jeSeite:(art&&art.jeSeite)||null, spiele:ergebnis};
    },
    // WAND-SONDE (Climbing-Neubau PR 0, 24.09., Konzept climbing-neukonzept-22-09.md Abschnitt
    // 6.4 Schritt 1 / Gegencheck climbing-opus-gegencheck-24-09.md Abschnitt 2.4: "PR 0 sollte
    // daraus die wandProbe() machen, die das Konzept ohnehin vorsieht"). Reine Diagnose-Sonde
    // nach demselben Prinzip wie showcaseActProbe/ispyNachfuellSonde oben -- kein Gameplay,
    // kein zusaetzlicher rr()-Verbrauch (nur der normale Rennverlauf ueber
    // MOTOREN.climbing.bau()/lauf(), derselbe Pfad, den disziplinProbe() direkt oberhalb
    // nimmt). Liefert die Nulllinie, die PR 2 fuer Zeitlimit/Zonen/Balance braucht:
    // Siegerzeit-Median und -Spannweite, wie weit das Feld hinter dem Sieger liegt (fuer die
    // Top-out-Quote bei einem k-fachen Zeitlimit, s. Gegencheck 2.1/2.2), Stolperer/Kraftzuege
    // je Kopf, Reserve am Ende. Kaderfest wie disziplinProbe: n Rennen, EIN SQUAD/OPP
    // (Default-Kader), dieselbe Saatfolge.
    wandProbe:(opt)=>{
      const M=MOTOREN.climbing;
      if(!M)return {fehler:"kein Motor für climbing angemeldet"};
      const o=opt||{}, n=o.n||48, saat0=o.saat0!=null?o.saat0:1337, schritt=o.schritt||7919;
      const gesichert=M.sichern();
      if(M.vorher)M.vorher();
      const rennen=[];
      try{
        for(let i=0;i<n;i++){
          zieheFormkarten(20260823+i*104729);
          M.bau(saat0+i*schritt);
          M.lauf();
          const laeufer=LAEUFER.map(u=>({n:u.n,fertig:u.fertig,pos:u.pos,hoch:u.hoch??u.pos,
            gestolpert:u.gestolpert||0, durchbruch:u.durchbruch||0, reserve:u.reserve,
            abgerutscht:u.abgerutscht||0, umgesetzt:u.umgesetzt||0, rastCount:u.rastCount||0,
            balance:u.balance,
            gezogen:u.gezogenCount||0, wehr:u.wehrCount||0,
            zugVersuch:u.zugVersuchCount||0, seite:u.seite, bahnZ:u.bahnZ}));
          const angekommen=laeufer.filter(z=>z.fertig!=null);
          const sieger=angekommen.length?Math.min(...angekommen.map(z=>z.fertig)):null;
          rennen.push({sieger, laeufer});
        }
      } finally {
        M.zurueck(gesichert); zieheFormkarten(20260823);
      }
      const median=(arr)=>{ if(!arr.length)return null; const s=[...arr].sort((a,b)=>a-b);
        return s.length%2?s[(s.length-1)/2]:(s[s.length/2-1]+s[s.length/2])/2; };
      const perzentil=(arr,p)=>{ if(!arr.length)return null; const s=[...arr].sort((a,b)=>a-b);
        return s[Math.min(s.length-1,Math.max(0,Math.floor(p*(s.length-1))))]; };
      const runden=(x,stellen)=>x==null?null:Math.round(x*Math.pow(10,stellen))/Math.pow(10,stellen);
      const siegerzeiten=rennen.map(r=>r.sieger).filter(z=>z!=null);
      const siegerzeitMedian=median(siegerzeiten);
      // Zeit/Siegerzeit je Nicht-Sieger UND der Langsamste je Rennen (Gegencheck 2.1: beide
      // Groessen zusammen sagen, wie weit das Feld hinter dem Sieger auseinanderliegt).
      const ratios=[], langsamsteRatios=[];
      for(const r of rennen){
        if(r.sieger==null)continue;
        const an=r.laeufer.filter(z=>z.fertig!=null);
        for(const z of an)if(z.fertig!==r.sieger)ratios.push(z.fertig/r.sieger);
        if(an.length)langsamsteRatios.push(Math.max(...an.map(z=>z.fertig))/r.sieger);
      }
      const alle=rennen.flatMap(r=>r.laeufer);
      // Top-out-Quote bei einem FESTEN Limit von k * globalem Median-Siegerzeit (Gegencheck
      // 2.1-Tabelle) -- derselbe Massstab wie dort, damit PR 2 das Zeitlimit an einem
      // gemessenen Korridor eicht statt an einer geschaetzten Zahl.
      const kListe=o.k||[1.10,1.15,1.20,1.25,1.30,1.40,1.60];
      const topoutJeK={};
      if(siegerzeitMedian!=null)for(const k of kListe){
        const limit=k*siegerzeitMedian;
        const treffer=alle.filter(z=>z.fertig!=null&&z.fertig<=limit).length;
        topoutJeK[k]=runden(100*treffer/alle.length,1);
      }
      return {
        disziplin:"climbing", spiele:n,
        siegerzeitMedianSimS:runden(siegerzeitMedian,2),
        siegerzeitSpanneSimS:siegerzeiten.length?[runden(Math.min(...siegerzeiten),2),runden(Math.max(...siegerzeiten),2)]:null,
        zeitZuSiegerMedian:runden(median(ratios),3),
        zeitZuSieger90:runden(perzentil(ratios,0.90),3),
        langsamsterZuSiegerMedian:runden(median(langsamsteRatios),3),
        langsamsterZuSiegerMax:langsamsteRatios.length?runden(Math.max(...langsamsteRatios),3):null,
        stolpererJeKopf:runden(alle.reduce((s,z)=>s+z.gestolpert,0)/alle.length,2),
        kraftzuegeJeKopf:runden(alle.reduce((s,z)=>s+z.durchbruch,0)/alle.length,2),
        reserveAmEndeMedian:runden(median(alle.map(z=>z.reserve)),1),
        topoutQuoteJeK:topoutJeK,
        // PR 2 (26.09.): zusaetzliche Diagnose fuer Griffarten/Balance/Rast/Abrutschen —
        // reine Anzeige, dieselbe Sonde, kein neuer rr()-Verbrauch.
        abgerutschtJeKopf:runden(alle.reduce((s,z)=>s+z.abgerutscht,0)/alle.length,2),
        umgesetztJeKopf:runden(alle.reduce((s,z)=>s+z.umgesetzt,0)/alle.length,2),
        rastenJeKopf:runden(alle.reduce((s,z)=>s+z.rastCount,0)/alle.length,2),
        balanceAmEndeMedian:runden(median(alle.map(z=>z.balance).filter(v=>v!=null)),3),
        hoehAmEndeMedian:runden(median(alle.map(z=>z.hoch)),3),
        // KREUZUNGSGRIFFE-DIAGNOSE (Climbing-Kontakt-Bau, 14.10.) — reine Anzeige, kein
        // neuer rr()-Verbrauch gegenueber dem Kontakt-Block selbst.
        gezogenJeKopf:runden(alle.reduce((s,z)=>s+z.gezogen,0)/alle.length,2),
        wehrJeKopf:runden(alle.reduce((s,z)=>s+z.wehr,0)/alle.length,2),
        ereignisseJeRennen:runden(rennen.reduce((s,r)=>s+r.laeufer.reduce((a,z)=>a+z.gezogen+z.wehr,0),0)/n,2),
        rennenMitEreignisAnteil:runden(100*rennen.filter(r=>r.laeufer.some(z=>z.gezogen+z.wehr>0)).length/n,1),
        wehrErfolgsquote:(()=>{ const wehr=alle.reduce((s,z)=>s+z.wehr,0), zug=alle.reduce((s,z)=>s+z.gezogen,0);
          const ges=wehr+zug; return ges?runden(100*wehr/ges,1):null; })(),
        ziehenderHeimAnteil:(()=>{ const gesamt=alle.reduce((s,z)=>s+z.zugVersuch,0);
          const heim=alle.filter(z=>z.seite===0).reduce((s,z)=>s+z.zugVersuch,0);
          return gesamt?runden(100*heim/gesamt,1):null; })()
      };
    },
    motoren:()=>Object.keys(MOTOREN), matrix:(d)=>PP_MATRIX_JE_DISC[d]||{}, bahnen:()=>Object.keys(BAHN_ART), kader:()=>SQUAD, opp:()=>OPP, slots:(d)=>slotsVon(d||"tdm"), traitAufschlag, mutatoren:()=>MUTATOREN, mess:()=>MESS, nutzwert:()=>Object.keys(SCHEMA).map(id=>({id,name:SKILLS[id].name,...nutzwertStatisch(SKILLS[id])})), einheiten:()=>U.map(u=>({n:u.n,seite:u.side,hp:Math.round(u.hp),max:u.max,
    x:Math.round(u.x),y:Math.round(u.y),ziel:u.tgt?u.tgt.n:null,durch:!!u.durch,zwang:!!u.zwang,
    down:u.down,TMP:u.TMP,ANG:u.ANG,VER:u.VER,LP:u.LP,AUS:u.AUS,eig:u.eig,slot:u.slot,heiler:!!u.heiler,reach:u.reach,st:u.st})), zeit:()=>t, vorbei:()=>done };

  // BOOTSTRAP-AUFRUF (verschoben hierher bei der TDM-Gefecht-Verdrahtung 11.11., urspruenglich
  // direkt nach `zieheFormkarten(20260823)` weit oben im Modul, s. Kommentar dort): `reset()`
  // ruft `build()` synchron fuer die Standarddisziplin ("tdm", `let disc="tdm"` oben) auf, und
  // TDM baut seit dieser PR ueber `tdmGefecht()`/`tdmSchlagwechsel()` -- Funktionen, die ERST
  // HIER, am Modulende, lexikalisch alle initialisiert sind (mdffaZufall/mdffaMisch,
  // bfPodPlatzierungAus, TDM_GEFECHT u.a. sind `let`/`const`, keine gehobenen `function`-
  // Deklarationen). An der alten Stelle waere jeder dieser Bezeichner noch in seiner Temporal-
  // Dead-Zone gewesen -- nachgemessen beim ersten Playwright-Smoke-Test dieser PR
  // ("Cannot access 'TDM_GEFECHT'/'mdffaMisch' before initialization"). Reine Verschiebung,
  // keine inhaltliche Aenderung: `window.__arena` steht jetzt sogar schon VOR diesem Aufruf
  // (vorher erst danach), jeder bestehende Aufrufer wartet ohnehin erst auf dessen Erscheinen.
  renderAll();renderOpp();renderProfile();reset();requestAnimationFrame(loop);
  engineStartFertig=true;

})();
