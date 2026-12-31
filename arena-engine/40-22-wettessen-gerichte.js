  // ================== WETTESSEN: DIE GERICHTE (27.12.) ==================
  // Chris 27.12.: "wettessen geht vom essen und den punkten zu schnell -> ich hätte gerne eigene assets für jedes food! also die
  // sollen gebaut und wirklich runter genommen werden und alles muss eine bewusste wahl sein ob man es nimmt oder stehen lässt ->
  // nicht wildes hoch gehen von irgendwelchen zahlen. Manchmal übernimmt man sich dann bekommt man es nicht schnell genug runter
  // und es gibt keine punkte und kleine schwächere sachen geben weniger punkte". Doku: docs/regeln/wettessen-gerichte.md.
  // Nur neue Spiele (Stempel `seasonState.wettessenGerichte`, Umschlag `formatByDisciplineId.wettessenGerichte="an"`); ohne
  // Feld rechnet Wettessen Zeichen fuer Zeichen wie vorher.
  //
  // Chris 27.12. (nach der Bildprobe): "so 2, 3 nebeneinander [...] vielleicht nochmal was Nettes [...] so wie eine Banane [...]
  // Man darf aber pro Platz immer nur 1 nehmen und der ist dann ja trotzdem beschäftigt [...] bringt aber nur sehr wenig
  // Punkte, aber dann sind da vielleicht auch noch eine Chili drauf und ein Stierhoden [...] mit Schärfe und mit Ekel".
  //
  // REGEL: Drei Gaenge zu je fuenf Runden. Je Runde stehen vor jedem Platz dieselben drei Gerichte (eines klein, eines mit
  // eigener Art, eines groesser). Jeder nimmt hoechstens EINES und ist die Runde damit beschaeftigt; wer keines will, laesst
  // alle stehen (Magen erholt sich). Die Art (scharf, eklig, zaeh) bringt mehr Punkte und braucht einen eigenen Wert.
  //
  // Chris 27.12. (Werte): "wie intelligent bin ich, die richtigen Sachen mir rauszupicken und mich nicht zu übernehmen [...]
  // Willpower [...] ob du es schaffst, die Sachen auch wirklich runterzuwürgen [...] dass sie eine Pause machen müssen, dass sie
  // sich übergeben müssen und eine Pause machen müssen [...] wir simulieren hier ein echtes Wettessen."
  // Also: Wahl = TECHNIK (vor allem Intelligenz), Runterbringen = NERVEN (vor allem Willenskraft), letzter Bissen =
  // PUBLIKUM (Willenskraft + Determination). Wer es nicht schafft und sich dabei nicht zusammenreisst, uebergibt sich und
  // setzt die naechste Runde aus. Niemand scheidet aus (Chris 15.12.).
  // Punkte gibt es NUR fuer den leeren Teller und erst in dem Moment, in dem er leer ist. Wer es nicht in der Zeit schafft,
  // bekommt nichts, der Magen ist trotzdem voller.
  // Chris 27.12.: "dass man Durchgänge hat, und da wäre jetzt auch [...] die Puste [...] eher so der geistige Widerstand. Wie
  // lange halte ich aus, diesen scheiß Fraß zu essen, bis er mir hochkommt". Zuschauen hoechstens 3, eher 2 Minuten (Chris 26.12.).
  const WE_GER=Object.freeze({
    runden:3, gaenge:3, dauer:14,
    // PUSTE 0..100: jedes Gericht zehrt nach Groesse und Art, weniger bei hoher Widerstandskraft (NERVEN = vor allem Willenskraft).
    // Bei 0 kommt es hoch. Je Runde etwas, zwischen den Durchgaengen nur ein Teil des Fehlenden zurueck.
    zehrung:Object.freeze({normal:9, scharf:26, eklig:30, zaeh:22}), zehrGroesse:Object.freeze({klein:0.8, mittel:1.0, gross:1.3, riesig:1.6}),
    widerstandBasis:0.45, widerstandNerven:0.011, atem:4, gangErholung:0.5,
    // Von Durchgang zu Durchgang heftiger, die letzte Runde ist das grosse Finale.
    stufePunkte:Object.freeze([1,1.15,1.3]), stufeZehrung:Object.freeze([1,1.2,1.4]), finale:1.3,                 // Zuschauersekunden je Runde
    start:0.24, spanne:0.62,                      // gewaehlt wird bis `start`; Essfenster 1,0 = `spanne` der Runde danach
    kBasis:90, kAusdauer:2.4, erholung:25,        // Magen: Kapazitaet in Gerichtpunkten
    tempoBasis:0.50, grundTempo:0.0095, tempoPublikum:0.0015,
    mauerBasis:0.50, mauerNerven:0.004, mauerMin:0.55, mauerMax:0.92,
    streu:0.8, streuTechnik:0.006, schaetz:0.9, schaetzTechnik:0.008,
    bissRest:1.12, bissChance:0.85,               // letzter Bissen mit Gewalt (PUBLIKUM: Willenskraft + Determination)
    speiBasis:0.85, speiNerven:0.008, speiSchwer:1.3,   // Uebergeben nach einem Fehlschlag: Chance = basis - NERVEN*k
    verzicht:6, rueckstand:30, geschmack:1.1, einteilen:0, atempause:0.035, passen:0.03, passPuste:30
  });
  // Stufe -> Punkte, Zeitbedarf eines durchschnittlichen Essers (Anteil des Essfensters).
  const WE_GER_STUFE=Object.freeze({
    klein:Object.freeze({punkte:20, bedarf:0.38}), mittel:Object.freeze({punkte:40, bedarf:0.60}),
    gross:Object.freeze({punkte:65, bedarf:0.80}), riesig:Object.freeze({punkte:100, bedarf:1.00})
  });
  // Art: `wert` = der Sub-Skill, der neben GRUNDLAGE zaehlt (Anteil `anteil`), `punkte`/`bedarf` = Faktoren.
  const WE_GER_ART=Object.freeze({
    normal:Object.freeze({wert:null, anteil:0, punkte:1, bedarf:1}),
    scharf:Object.freeze({wert:"SPITZENMOMENT", anteil:0.7, punkte:1.3, bedarf:1.3}),
    eklig:Object.freeze({wert:"NERVEN", anteil:0.7, punkte:1.3, bedarf:1.3}),
    zaeh:Object.freeze({wert:"NERVEN", anteil:0.5, punkte:1.25, bedarf:1.12})
  });
  // Die Karte: 18 Gerichte, mehr kleine als grosse. `bild` = Datei unter sprites/arena/wettessen/gerichte/, `gang` 0..2.
  const WE_GERICHTE=Object.freeze([
    ["banane","Banane","klein","normal",[0,2]], ["brezel","Brezel","klein","normal",[0,2]],
    ["wurst","Würstchen","klein","normal",[1]], ["keule","Hähnchenkeule","klein","normal",[1]],
    ["donut","Donut","klein","normal",[2]], ["schote","Chilischote","klein","scharf",[0,2]],
    ["austern","Austern","klein","eklig",[0]], ["insekten","Käfer und Grillen","klein","eklig",[1,2],"insekten2"],
    ["stierhoden","Stierhoden","mittel","eklig",[1],"stierhoden2"], ["wings","Höllenflügel","mittel","scharf",[0,1]],
    ["chili","Chili-Topf","mittel","scharf",[0]], ["spaghetti","Spaghetti","mittel","normal",[0]],
    ["burger","Doppelburger","mittel","normal",[1]], ["pfannkuchen","Pfannkuchenturm","mittel","normal",[2]],
    ["pizza","Riesenpizza","gross","normal",[0,2]], ["rippchen","Rippchen","gross","zaeh",[1]],
    ["ferkel","Spanferkel","riesig","zaeh",[1],"spanferkel2"], ["torte","Festtorte","riesig","normal",[2]]
  ].map(([id,n,s,art,gang,bild])=>Object.freeze({id,n,s,art,gang,bild:bild||id})));
  // Punkte stehen am Gericht: Groesse, Art, Durchgang (Finale obendrauf).
  const weGerPunkte=(g,gang,finale)=>Math.round(WE_GER_STUFE[g.s].punkte*WE_GER_ART[g.art].punkte*WE_GER.stufePunkte[gang||0]*(finale?WE_GER.finale:1)/5)*5;
  const weGerFinale=(art,ri)=>ri===art.rundenN-1;
  // Welcher Wert bei welcher Handlung mitspielt (Chris 27.12.: "Die Matrix ist fix. Wie du es verteilst, musst du dir
  // überlegen"). Die Matrix bleibt unberuehrt; nur mit Gerichten gilt diese Verteilung:
  //   Wahl (TECHNIK)          Intelligenz fuehrt, Determination gegen die Gier, Gefuehl fuer den Magen (Gesundheit, Ausdauer)
  //   Runterbringen (NERVEN)  Willenskraft fuehrt (Ekliges, Zaehes, Uebelkeit)
  //   Schaerfe (SPITZENMOMENT) Torment mit Willenskraft
  //   Letzter Bissen (PUBLIKUM) Determination mit Willenskraft
  //   Tempo (GRUNDLAGE) und Magen (AUSDAUER) Ausdauer und Gesundheit
  const WE_GER_REZEPT=Object.freeze({
    GRUNDLAGE:    {stamina:40,health:35,will:25},
    SPITZENMOMENT:{torment:45,will:35,determination:20},
    TECHNIK:      {intelligence:50,determination:20,health:15,stamina:15},
    PUBLIKUM:     {determination:60,will:40},
    NERVEN:       {will:65,health:20,determination:15},
    AUSDAUER:     {stamina:50,health:50},
    WAGNIS:       {torment:50,stamina:30,intelligence:20}
  });
  // BESSERE ESSER GEWINNEN OEFTER (28.12., Stempel `wettessenKoennen`, Umschlag `formatByDisciplineId.wettessenKoennen="neu"`; ohne Feld
  // rechnet alles wie vorher): weniger Zufall beim Geschmack, die Puste haengt staerker an NERVEN und zehrt haerter, gutes Essen
  // zaehlt beim Tempo mehr. Damit NERVEN dann nicht alles entscheidet, verteilt sich der Wert breiter (auch Ausdauer und Torment),
  // und die Wahl haengt noch klarer an der Intelligenz. Die zwei Haken im Streit stehen in 46-18. Matrix unveraendert.
  const WE_GER_KOENNEN=Object.freeze({
    geschmack:0.4, widerstandBasis:0.08, widerstandNerven:0.0185, stufeZehrung:Object.freeze([1.25,1.5,1.75]),
    tempoBasis:0.35, grundTempo:0.012,
    speiBasis:0.5,                    // Uebergeben nach einem Fehlschlag seltener: es soll nicht das Bild beherrschen
    // MATRIX-STAND max30 (31.12., nur neue Spiele): auf die neuen Anteile eingestellt (`matrixRezept`, docs/regeln/matrix-stand.md).
    rezeptMax30:{
      GRUNDLAGE:        {health:39,stamina:36,will:16,charisma:9},
      SPITZENMOMENT:    {torment:51,determination:28,will:21},
      TECHNIK:          {intelligence:60,determination:20,health:20},
      PUBLIKUM:         {determination:49,charisma:37,will:14},
      NERVEN:           {will:27,determination:22,torment:18,health:18,stamina:15},
      AUSDAUER:         {health:56,stamina:44},
      WAGNIS:           {torment:41,intelligence:31,stamina:19,charisma:9}
    },
    rezept:Object.freeze({...WE_GER_REZEPT,
      TECHNIK:{intelligence:80,determination:20},
      NERVEN:{will:40,health:15,determination:15,stamina:15,torment:15}}),
    // Nach einem Streit: Anteil verlorener Zeit je nach NERVEN (wer sich zusammenreisst, ist schneller wieder am Teller).
    fassBasis:2.1, fassNerven:0.02, fassMin:0.3, fassMax:1.6
  });
  let WE_KOENNEN_EXPLIZIT=null;
  function weKoennenAn(){
    if(WE_KOENNEN_EXPLIZIT!=null)return WE_KOENNEN_EXPLIZIT;
    const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId;
    return !!f&&f.wettessenKoennen==="neu";
  }
  let WE_GER_EXPLIZIT=null, WE_GER_PROBE=null;
  function weGerAn(){
    if(WE_GER_EXPLIZIT!=null)return WE_GER_EXPLIZIT;
    const f=(typeof echterKader!=="undefined")&&echterKader&&echterKader.formatByDisciplineId;
    return !!f&&f.wettessenGerichte==="an";
  }
  // Laenge des Spiels (aus bauBuehne(), nach buehneInhaltAnwenden): mit Gerichten drei Gaenge zu je fuenf langen Runden.
  function weGerFormatAnwenden(){
    const art=BUEHNE_ART.wettessen;
    if(art.rundenDauerBasis==null)art.rundenDauerBasis=art.rundenDauer;
    art.rundenDauer=art.rundenDauerBasis;
    if(art.rezeptBasis==null)art.rezeptBasis=art.rezept;
    art.rezept=art.rezeptBasis;
    if(art.rezeptMax30Basis===undefined)art.rezeptMax30Basis=art.rezeptMax30||null;
    art.rezeptMax30=art.rezeptMax30Basis;
    if(buehneDisc==="wettessen"&&weGerAn()){ art.bloecke=WE_GER.gaenge; art.blockN=WE_GER.runden; art.rundenN=WE_GER.runden*WE_GER.gaenge; art.rundenDauer=WE_GER.dauer; const g=weKoennenAn()?WE_GER_KOENNEN:{rezept:WE_GER_REZEPT}; art.rezept=(WE_GER_PROBE&&WE_GER_PROBE.rezept)||g.rezept; art.rezeptMax30=(WE_GER_PROBE&&WE_GER_PROBE.rezept)?null:(g.rezeptMax30||null); }
  }
  const weGerW=()=>{ const w=weKoennenAn()?{...WE_GER,...WE_GER_KOENNEN}:WE_GER; return WE_GER_PROBE?{...w,...WE_GER_PROBE}:w; };
  // Die Wuerfe je Esser (vier je Runde aus rr()) und je Runde das Angebot, beides beim Bauen des Spiels.
  const weGerWurf=new WeakMap();
  let WE_GER_ANGEBOT=[], WE_GER_GEBUCHT=new Set(), WE_GER_BILANZ=null;
  function weGerWuerfeln(L,art){ const w=[]; for(let i=0;i<art.rundenN*4;i++)w.push(rr()); weGerWurf.set(L,w); L.runden=[]; }
  // Drei Gerichte je Runde: eines klein und harmlos, eines mit eigener Art, eines groesser. Nur Hash, kein rr().
  function weGerAngebot(art){
    const aus=[];
    for(let ri=0;ri<art.rundenN;ri++){
      const g=bnBlockVon(art,ri)%3, liste=WE_GERICHTE.filter(x=>x.gang.includes(g));
      const aus1=(l,salz)=>l[cypherHash(seed,9100+ri*3+salz*977)%l.length];
      const a=aus1(liste.filter(x=>x.s==="klein"&&x.art==="normal"),0);
      const b=aus1(liste.filter(x=>x.art!=="normal"),1);
      const gross=liste.filter(x=>x.s!=="klein"&&x!==b), riesen=gross.filter(x=>x.s==="riesig");
      const c=aus1(weGerFinale(art,ri)&&riesen.length?riesen:gross,2);
      const drei=[a,b,c], dreh=cypherHash(seed,9400+ri)%3;   // Reihenfolge auf dem Tisch
      aus.push([drei[dreh],drei[(dreh+1)%3],drei[(dreh+2)%3]]);
    }
    return aus;
  }
  function weGerKapazitaet(L){ const W=weGerW(); return W.kBasis+L.AUSDAUER*W.kAusdauer; }
  // Risikolust: Exponent auf die Erfolgsaussicht. Gross = vorsichtig (nimmt Kleines), klein = Draufgaenger.
  function weGerVorsicht(L,rl,NB,zurueck){
    let a=L.haltung==="sprint"?(rl<2?0.5:0.9):L.haltung==="schlussspurt"?(rl>=NB-2?0.5:1.3):1.0;
    a-=(L.WAGNIS-50)*0.012;
    if(zurueck)a-=0.35;
    return Math.max(0.35,Math.min(2.6,a));
  }
  // EINE Runde eines Essers. `z` = {fuell, mauerGesehen}; wird fortgeschrieben.
  function weGerRunde(L,z,art,ri,angebot,zurueck){
    const W=weGerW(), w=weGerWurf.get(L), NB=bnBlockN(art), rl=bnLokal(art,ri);
    if(rl===0){ z.fuell=0; z.mauerGesehen=false; z.pause=false; z.puste=ri===0?100:z.puste+(100-z.puste)*W.gangErholung; }
    else z.puste=Math.min(100,z.puste+W.atem);
    const gang=Math.min(2,bnBlockVon(art,ri)), finale=weGerFinale(art,ri);
    const widerstand=W.widerstandBasis+L.NERVEN*W.widerstandNerven;
    const zehrt=(g)=>W.zehrung[g.art]*W.zehrGroesse[g.s]*W.stufeZehrung[gang]/widerstand;
    // Wer sich uebergeben hat, sitzt diese Runde mit dem Eimer da.
    if(z.pause){
      z.pause=false;
      return {punkte:0, ereignis:"Pause", knapp:false, mauer:false, mauerNeu:false, fuell:Math.round(z.fuell), gang:bnBlockVon(art,ri),
        ger:{wahl:0, pause:true, start:W.start, fertig:null, rest:1, need:0, puste:Math.round(z.puste), pusteVor:Math.round(z.puste)}};
    }
    const K=weGerKapazitaet(L), hinter=z.fuell>K, mauerNeu=hinter&&!z.mauerGesehen; if(hinter)z.mauerGesehen=true;
    const mf=Math.max(W.mauerMin,Math.min(W.mauerMax,W.mauerBasis+L.NERVEN*W.mauerNerven));
    const w1=w[ri*4], w2=w[ri*4+1], w3=w[ri*4+2], w4=w[ri*4+3];
    // Was er sich zutraut (TECHNIK = Augenmass) und was das Gericht wirklich braucht (TECHNIK = sauberes Essen).
    const augen=1+(w2-0.5)*Math.max(0.08,W.schaetz-L.TECHNIK*W.schaetzTechnik);
    const streu=1+(w1-0.5)*Math.max(0.1,W.streu-L.TECHNIK*W.streuTechnik);
    const vorsicht=weGerVorsicht(L,rl,NB,zurueck);
    const bedarf=(g)=>{
      const A=WE_GER_ART[g.art], koennen=A.wert?L.GRUNDLAGE*(1-A.anteil)+L[A.wert]*A.anteil:L.GRUNDLAGE;
      const tempo=(W.tempoBasis+koennen*W.grundTempo+(L.PUBLIKUM-50)*W.tempoPublikum)*(hinter?mf:1);
      return WE_GER_STUFE[g.s].bedarf*A.bedarf/tempo;
    };
    // STEHEN LASSEN: Wer bei knapper Puste klug ist, sagt lieber "Nee, danke", als sich zu uebernehmen.
    let wahl=0, bester=W.verzicht+Math.max(0,45-z.puste)*L.TECHNIK*W.passen;
    angebot.forEach((g,i)=>{
      const p=Math.max(0,Math.min(1,0.5+(1-bedarf(g)*augen)/0.34)), punkte=weGerPunkte(g,gang,finale);
      // GESCHMACK: jeder mag anderes (aus dem ohnehin gezogenen Wurf, kein neues rr()). So greift nicht der ganze Tisch zum selben Teller.
      const mag=cypherHash((w[0]*1e9)|0, 9700+WE_GERICHTE.indexOf(g))%1000/1000;
      let u=Math.pow(p,vorsicht)*punkte*(1+(mag-0.5)*W.geschmack);
      // Etwas Kleines, Harmloses ist eine Atempause -- das nimmt, wer merkt, dass die Puste knapp wird.
      if(g.s==="klein"&&g.art==="normal")u*=1+(1-z.puste/100)*L.TECHNIK*W.atempause;
      // Wer klug ist, teilt sich die Puste ein.
      u*=Math.max(0.3,1-zehrt(g)/Math.max(1,z.puste)*L.TECHNIK*W.einteilen);
      if(z.fuell+punkte>K&&rl<NB-1)u*=0.85;
      // Wer klug ist, merkt, dass ihm das gleich hochkommt.
      if(zehrt(g)*augen>=z.puste)u*=Math.max(0.03,1-L.TECHNIK*0.016);
      // Draufgaenger reizt das Besondere, Vorsichtige scheuen es.
      if(g.art!=="normal")u*=1+(L.WAGNIS-50)*0.005;
      if(u>bester){ bester=u; wahl=i+1; }
    });
    const basis={mauer:hinter, mauerNeu, gang:bnBlockVon(art,ri)};
    if(!wahl){
      z.fuell=Math.max(0,z.fuell-W.erholung);
      const pv=Math.round(z.puste); z.puste=Math.min(100,z.puste+W.passPuste);
      return {...basis, punkte:0, ereignis:"lässt stehen", knapp:false, fuell:Math.round(z.fuell),
        ger:{wahl:0, start:W.start, fertig:null, rest:1, need:0, puste:Math.round(z.puste), pusteVor:pv}};
    }
    const g=angebot[wahl-1], punkte=weGerPunkte(g,gang,finale);
    const need=bedarf(g)*streu;
    let ok=need<=1;
    // Ganz knapp: mit Gewalt den letzten Bissen (SPITZENMOMENT).
    const gewalt=!ok&&need<=W.bissRest&&w3<L.PUBLIKUM/100*W.bissChance;
    if(gewalt)ok=true;
    // Die Puste: ist sie leer, kommt alles wieder hoch -- auch wenn der Teller schon fast leer war.
    const pv=Math.round(z.puste); z.puste-=zehrt(g);
    if(g.s==="klein"&&g.art==="normal")z.puste=Math.min(100,z.puste+W.zehrung.normal*2);
    const leer=z.puste<=0;
    if(leer)ok=false;
    const anteil=ok?1:Math.max(0.1,Math.min(leer?0.7:0.95,1/need));
    z.fuell+=punkte*anteil/WE_GER.stufePunkte[gang];
    // Nicht geschafft und bei Scharfem, Ekligem, Zaehem oder weit daneben: kommt es wieder hoch? (NERVEN haelt es unten.)
    const spei=leer||(!ok&&(g.art!=="normal"||need>W.speiSchwer)&&w4<W.speiBasis-L.NERVEN*W.speiNerven);
    if(spei){ z.pause=true; z.fuell=Math.max(0,z.fuell-K*0.5); z.puste=Math.max(z.puste,30); }
    const wuergt=g.art!=="normal"&&(need>0.85||z.puste<30);
    return {...basis, punkte:ok?punkte:0, ereignis:ok?art.erfolgWort:art.failWort, knapp:!ok&&anteil>0.85, fuell:Math.round(z.fuell),
      ger:{wahl, start:W.start, fertig:ok?W.start+Math.min(need,1)*W.spanne:null, rest:1-anteil, need, gewalt, spei, wuergt, punkte, leer,
        puste:Math.round(Math.max(0,z.puste)), pusteVor:pv}};
  }
  // ALLE Runden aller Esser, Runde fuer Runde, damit der Spielstand die Wahl beeinflusst (wer zurueckliegt, wagt mehr).
  function wettessenGerichteBauen(art){
    WE_GER_ANGEBOT=[]; WE_GER_GEBUCHT=new Set();
    if(!art.wettessen||!weGerAn()||!TEILNEHMER.length)return;
    WE_GER_ANGEBOT=weGerAngebot(art);
    WE_GER_BILANZ={wahl:[0,0,0,0], art:{normal:0,scharf:0,eklig:0,zaeh:0}, voll:0, gewalt:0, spei:0};
    const zst=TEILNEHMER.map(()=>({fuell:0,mauerGesehen:false,puste:100})), stand=[0,0];
    for(let ri=0;ri<art.rundenN;ri++){
      const zurueck=[stand[1]-stand[0]>WE_GER.rueckstand, stand[0]-stand[1]>WE_GER.rueckstand];
      TEILNEHMER.forEach((u,i)=>{ u.runden[ri]=weGerRunde(u,zst[i],art,ri,WE_GER_ANGEBOT[ri],zurueck[u.side]); });
      for(const u of TEILNEHMER)stand[u.side]+=u.runden[ri].punkte;
    }
    for(const u of TEILNEHMER){
      u.mauerK=weGerKapazitaet(u);
      for(const r of u.runden){ const g=r.ger; WE_GER_BILANZ.wahl[g.wahl]++; if(g.wahl)WE_GER_BILANZ.art[WE_GER_ANGEBOT[u.runden.indexOf(r)][g.wahl-1].art]++; if(g.wahl&&!r.punkte)WE_GER_BILANZ.voll++; if(g.gewalt)WE_GER_BILANZ.gewalt++; if(g.spei)WE_GER_BILANZ.spei++; }
      const m=u.runden.findIndex(r=>r.mauerNeu); u.mauerMinute=m>=0?m+1:null;
    }
    weGerTakt(art);
  }
  // JEDER IN SEINEM TAKT (Koordinator-Sichtung 27.12.): wann einer zugreift und wann er fertig ist. Der Gierige (WAGNIS) greift
  // sofort, der Kluge (TECHNIK) schaut laenger, die Essdauer folgt dem Zeitbedarf. Nur Zeiten fuer Bild und Gutschrift-Moment:
  // Wahl, Punkte und Erfolg stehen vorher fest, kein rr().
  const WE_GER_TAKT=Object.freeze({fruehest:0.12, spaetest:0.42, dauer:0.46, schluss:0.90});
  function weGerTakt(art){
    TEILNEHMER.forEach((u,i)=>{
      for(let ri=0;ri<art.rundenN;ri++){
        const r=u.runden[ri], G=r&&r.ger; if(!G||G.pause)continue;
        const streu=(cypherHash(seed,9900+ri*37+i)%1000)/1000;
        const start=Math.max(WE_GER_TAKT.fruehest,Math.min(WE_GER_TAKT.spaetest,0.10+u.TECHNIK*0.0022-(u.WAGNIS-50)*0.0012+streu*0.18));
        G.start=start;
        G.ende=r.punkte?Math.min(WE_GER_TAKT.schluss,start+Math.max(0.2,Math.min(1,G.need))*WE_GER_TAKT.dauer):Math.min(WE_GER_TAKT.schluss,start+WE_GER_TAKT.dauer);
        G.fertig=r.punkte?G.ende:null;
      }
    });
  }
  const weGerGericht=(u,ri)=>{ const r=u.runden&&u.runden[ri]; return r&&r.ger&&r.ger.wahl?WE_GER_ANGEBOT[ri][r.ger.wahl-1]:null; };
  // Fortschritt der laufenden Runde 0..1.
  function weGerPhase(){ const art=BB(); return done?1:Math.min(1,Math.max(0,1-buehneAkt/(art.rundenDauer||1))); }
  // PUNKTE ERST BEI LEEREM TELLER: je Tick aus stepBuehne() gerufen; bucht, sobald der Teller leer ist (spaetestens am
  // Rundenende, damit die Endsumme nie von der Bildrate abhaengt).
  function wettessenGerichteBuchen(){
    if(!WE_GER_ANGEBOT.length||!BB().wettessen)return;
    const ph=weGerPhase();
    let schluss=null;
    for(const u of TEILNEHMER){
      const ri=u.aktuell; if(ri<0)continue;
      const r=u.runden[ri], key=u.id+":"+ri;
      if(!r||!r.ger||WE_GER_GEBUCHT.has(key))continue;
      const ab=r.punkte?r.ger.fertig:0.88;
      if(ph<ab&&ph<0.999)continue;
      WE_GER_GEBUCHT.add(key);
      const g=weGerGericht(u,ri);
      if(r.punkte){
        u.summe+=r.punkte;
        schwebe({x:0,y:0,txt:"+"+r.punkte,life:1.4,crit:r.punkte>=65,_teilnehmer:u.id});
        sfx("wettessen","klapp");
        if(r.punkte>=65||g.art==="eklig")feed(u.side,u.n+" verputzt "+(g.s==="riesig"?"ein Riesending: ":"")+g.n+(r.ger.gewalt?" mit dem letzten Bissen":"")+" (+"+r.punkte+").",false);
      } else if(g&&r.ger.spei){
        feed(u.side,u.n+" muss sich übergeben: "+g.n+" war zu viel. Keine Punkte, eine Runde Pause.",true);
      } else if(g){
        feed(u.side,u.n+" hat sich übernommen: "+g.n+" bleibt "+(r.ger.gestoert?"nach dem Streit ":"")+"auf dem Teller, keine Punkte.",false);
      }
    }
    // Rundenfazit, wenn alle gebucht sind.
    const ri=TEILNEHMER[0]?TEILNEHMER[0].aktuell:-1;
    if(ri>=0&&!WE_GER_GEBUCHT.has("runde:"+ri)&&TEILNEHMER.every(u=>WE_GER_GEBUCHT.has(u.id+":"+ri))){
      WE_GER_GEBUCHT.add("runde:"+ri);
      const art=BB();
      const sortiert=TEILNEHMER.slice().sort((a,b)=>b.summe-a.summe), f=sortiert[0];
      const vorher=TEILNEHMER.slice().sort((a,b)=>(b.summe-(b.runden[ri].punkte))-(a.summe-(a.runden[ri].punkte)))[0];
      const wechsel=ri>0&&vorher.id!==f.id&&f.summe>vorher.summe;
      const letzte=ri>=art.rundenN-1;
      // Das grosse Banner "Fuehrungswechsel" hoechstens zweimal je Spiel (Sichtung 28.12.), der Ticker meldet jeden.
      const banner=[...WE_GER_GEBUCHT].filter(x=>x.startsWith("banner:")).length;
      const big=(letzte||(wechsel&&banner<2))&&buehneBahnGrossDrosseln(true,letzte);
      if(big&&!letzte)WE_GER_GEBUCHT.add("banner:"+ri);
      feed(f.side,letzte?f.n+" ist Tagesbester mit "+f.summe+" Punkten."
        :wechsel?f.n+" zieht an "+vorher.n+" vorbei: "+f.summe+" zu "+vorher.summe+" Punkten."
        :weGerFinale(art,ri+1)?"Jetzt kommt das große Finale! "+f.n+" führt mit "+f.summe+" Punkten."
        :"Runde "+(bnLokal(art,ri)+1)+" ("+WETTESSEN_GANG_NAMEN[bnBlockVon(art,ri)]+"): "+f.n+" führt mit "+f.summe+" Punkten.",
        big,undefined,big?(letzte?"bestmarke":"fuehrungswechsel"):undefined);
    }
  }
  function sondenWettessenGerichte(){ return {
    // Messhebel: an/aus unabhaengig vom Stempel (null = Stempel), Stellschrauben ueberschreiben.
    wettessenKoennen:(an)=>{ WE_KOENNEN_EXPLIZIT=an==null?null:!!an; },
    wettessenGerichte:(an,werte)=>{ WE_GER_EXPLIZIT=an==null?null:!!an; WE_GER_PROBE=werte||null; },
    wettessenGerichteStand:()=>({bilanz:WE_GER_BILANZ, angebot:WE_GER_ANGEBOT.map(a=>a.map(g=>g.id)),
      esser:TEILNEHMER.map(u=>({n:u.n, seite:u.side, summe:u.summe, runden:u.runden.map(r=>r&&r.ger?{wahl:r.ger.wahl,punkte:r.punkte,need:Math.round(r.ger.need*100)/100}:null)}))}),
  }; }
