  // ==================== GEWICHTHEBEN: DAS SEIL, MODELL (30.12.) ====================
  // Mockup A „Das Seil“: beide Teams an EINEM Seil, Fahne in der Mitte; wer sie ueber die eigene Linie zieht, gewinnt den Zug.
  // DREI Zuege: 1 alle am Seil, 2 Einzelduell (je Team der staerkste, frischeste Zieher), 3 Entscheidung mit neuer Aufstellung.
  // Alle drei werden gezogen, es gewinnt die Seite mit mehr Zuegen. Erreichbar NUR ueber window.__arena.gewichthebenFormat("seil"),
  // kein Stempel, keine Ziehung: ohne den Hebel laeuft jede Zeile wie vorher.
  // Stand max30 (neue Spiele) hat eigene Mischungen, s. seilKraefte.
  // Das ganze Spiel wird beim Bau gerechnet (SEIL.bilder je 0,1 s) und vom Bild nur abgelesen: Bild = Wertung. Kein rr(), nur kernHash.
  // MATRIX ohne Speed (Tausch 6 % Speed gegen Power fuer neue Spiele; Pp 8,7/15,6 am 30.12., alte Matrix 20/22): Power 34 Zugkraft (mit Biss, Wille, Gesundheit gemischt) · Charisma 23 Takt beim Ruck · Gesundheit 16
  // Stand und Puste · Entschlossenheit 12 Biss · Wille 7 Griff · Geschick 6 Stand gegen Ausrutschen · Ausdauer 2 Erholung.
  let SEIL=null;
  const SEIL_KONF=Object.freeze({dt:0.1, takt:2.4, tempo:0.2,
    abstand:0.82, vorn:1.15,          // Meter: Abstand der Zieher am Seil, vorderster Zieher zur Fahne
    rammWeg:1.3, rammReichweite:1.4, // s je Richtung, Meter bis zum Treffer (Naehe-Regel)
    pause:4.0, nach:2.8              // s Aufstellungs-Pause vor Zug 2/3 und Nachlauf je Zug (Verlierer wird nach vorn gerissen)
  });
  const SEIL_ZUEGE=Object.freeze([
    Object.freeze({art:"alle", name:"Alle am Seil", ziel:3.0, maxZeit:36}),
    Object.freeze({art:"duell", name:"Einzelduell", ziel:2.0, maxZeit:22}),
    Object.freeze({art:"entscheidung", name:"Entscheidung", ziel:3.0, maxZeit:36})
  ]);
  const SEIL_WORT=Object.freeze({ziehen:"ZIEHT", ruck:"HAU-RUCK!", stemmen:"STEMMT", nachlassen:"LÄSST NACH"});
  const seilW=(a,b)=>kernHash(seed|0,a,b);
  function seilKraefte(u){
    const a=u.attr||{}, w=(k)=>Math.max(1,Math.min(99,a[k]==null?40:a[k]));
    // MATRIX-STAND max30 (31.12., nur neue Spiele; Power 30, Charisma 15, Wille 15, Ausdauer 6): Mischungen nachgestellt: Pp 9,6/11,0, rho 0,93.
    if(matrixStandJetzt==="max30")return {zug:w("power")*0.552+w("determination")*0.155+w("will")*0.178+w("health")*0.115, takt:w("charisma")*0.782+w("will")*0.218, stand:w("health")*0.64+w("dexterity")*0.36,
      puste:w("health")*0.596+w("stamina")*0.404, biss:w("determination"), griff:w("will")*0.582+w("dexterity")*0.418, erholung:w("stamina")*0.704+w("health")*0.296};
    return {zug:w("power")*0.55+w("determination")*0.2+w("will")*0.15+w("health")*0.1, takt:w("charisma"), stand:w("health")*0.65+w("dexterity")*0.35,
      puste:w("health")*0.75+w("stamina")*0.25, biss:w("determination"), griff:w("will")*0.6+w("dexterity")*0.4, erholung:w("stamina")*0.4+w("health")*0.6};
  }
  function baueSeil(art,mine,gegner){
    const K=SEIL_KONF, dt=K.dt;
    const teams=[0,1].map(side=>{
      const leute=TEILNEHMER.filter(u=>u.side===side);
      // Aufstellung: der Kraeftigste hinten als Anker (Tendenz, keine Rolle mit Deckel); Reihenfolge 0 = vorn an der Fahne.
      const reihe=leute.map(u=>({u,k:seilKraefte(u),cw:((side===0?mine:gegner).find(p=>p.n===u.n)||{}).cw||null})).sort((x,y)=>x.k.zug-y.k.zug||x.u.id-y.u.id);
      reihe.forEach((z,i)=>{ z.platz=i; z.puste=100; z.arbeit=0; z.abgeloest=false; z.sturz=null; z.gang=null; z.griffAus=0; z.duell=false; });
      const ansager=reihe.slice().sort((x,y)=>y.k.takt-x.k.takt||x.u.id-y.u.id)[0]||null;
      return {side, reihe, ansager, aktion:"ziehen", rammbockDa:false, ramm:null};
    });
    const bilder=[], ereignisse=[], zuege=[];
    let t=0, zi=0;
    const meld=(typ,o)=>{ ereignisse.push(Object.assign({t:+t.toFixed(2),zi,typ},o||{})); };
    const agg=(z)=>z.cw&&typeof z.cw.AGG==="number"?z.cw.AGG:50;
    const frei=(z)=>!z.sturz&&!z.gang&&t>=z.griffAus;
    const posRel=(z)=>K.vorn+z.platz*K.abstand;   // Abstand zur Fahne entlang des Seils
    for(zi=0;zi<SEIL_ZUEGE.length;zi++){
      const Z=SEIL_ZUEGE[zi], duell=Z.art==="duell";
      // PUSTE zwischen den Zuegen: Erholung aus Ausdauer und Gesundheit.
      if(zi>0)for(const T of teams)for(const z of T.reihe)z.puste=Math.min(100,z.puste+40+z.k.erholung*0.35);
      for(const T of teams){ T.rammbockDa=false; T.ramm=null; T.aktion="ziehen"; for(const z of T.reihe){ z.abgeloest=false; z.sturz=null; z.gang=null; z.griffAus=0; z.duell=false; } }
      // ENTSCHEIDUNG: neue Aufstellung -- wer jetzt am meisten Kraft UEBRIG hat, geht nach hinten als Anker.
      if(Z.art==="entscheidung")for(const T of teams){
        const reihe=T.reihe.slice().sort((a,b)=>a.k.zug*(0.5+a.puste/200)-b.k.zug*(0.5+b.puste/200)||a.u.id-b.u.id);
        reihe.forEach((z,i)=>{ z.platz=i; });
      }
      // EINZELDUELL: je Team der staerkste, frischeste Zieher.
      let duellanten=null;
      if(duell){
        duellanten=teams.map(T=>T.reihe.slice().sort((a,b)=>b.k.zug*(0.5+b.puste/200)-a.k.zug*(0.5+a.puste/200)||a.u.id-b.u.id)[0]);
        duellanten.forEach(z=>{ z.duell=true; });
      }
      const dabei=(T)=>duell?T.reihe.filter(z=>z.duell):T.reihe;
      const vorne=(T)=>dabei(T).slice().sort((a,b)=>a.platz-b.platz).find(z=>!z.gang&&!z.sturz)||null;
      const anker=teams.map(T=>T.reihe.slice().sort((a,b)=>b.platz-a.platz)[0]);
      let x=0, sieger=null, takt=-1, zt=0;
      // BILD: x = Fahne in m (negativ = Seite 0 vorn), s = Abstand zur Fahne, bank = steht neben der Bahn und feuert an.
      const bild=(ph,extra)=>{
        const verl=sieger==null?null:1-sieger, k=ph==="ende"?Math.min(1,extra/0.9):0;
        bilder.push({x:+x.toFixed(3), zi, ph, akt:[teams[0].aktion,teams[1].aktion], phase:+(zt%K.takt).toFixed(2), takt,
          z:teams.map(T=>T.reihe.map(z=>{
            const bank=duell&&!z.duell;
            let s=z.gang&&!z.gang.ramm?z.gang.a+(z.gang.b-z.gang.a)*Math.min(1,(t-z.gang.von)/(z.gang.bis-z.gang.von)):duell&&z.duell?K.vorn:posRel(z);
            let sturz=z.sturz?{p:(t-z.sturz.von)/(z.sturz.bis-z.sturz.von),art:z.sturz.art}:null;
            // NACH DEM ZUG: die Verlierer werden nach vorn gerissen und liegen.
            if(ph==="ende"&&verl===T.side&&!bank){ s=Math.max(0.6,s-k*0.7); sturz={p:Math.min(0.6,0.05+k*0.55),art:"nach vorn"}; }
            return {id:z.u.id, s:+s.toFixed(3), puste:Math.round(z.puste), im:!!z.imTakt&&T.aktion==="ruck", sturz, bank,
              jubel:ph==="ende"&&sieger===T.side, gang:z.gang?(z.gang.ramm?"ramm":"wechsel"):null, lose:ph==="zug"&&t<z.griffAus, arbeit:+z.arbeit.toFixed(1)};
          })),
          ramm:teams.map(T=>T.ramm&&ph==="zug"?{id:T.ramm.l.u.id, ziel:T.ramm.ziel.u.id, p:Math.max(0,Math.min(1,(t-T.ramm.von)/K.rammWeg)), zurueck:Math.max(0,Math.min(1,(t-T.ramm.trifft-0.5)/K.rammWeg)), treffer:T.ramm.getroffen}:null)});
      };
      // PAUSE vor Zug 2 und 3: Aufstellung wird gezeigt, noch zieht niemand.
      meld("aufstellen",{was:Z.art, wer:duellanten?duellanten.map(z=>z.u.n):anker.map(z=>z.u.n)});
      const pause=zi===0?1.6:K.pause;
      for(let i=0;i<Math.round(pause/dt);i++){ bild("pause",0); t+=dt; }
      const von=t;
      meld("start",{was:Z.art});
      while(zt<Z.maxZeit&&sieger==null){
        const neuTakt=Math.floor(zt/K.takt);
        if(neuTakt!==takt){
          takt=neuTakt;
          const tk=takt+zi*100;
          // ENTSCHEIDUNG je Team und Takt: aus Lage (Fahne, Puste) und Ansager, gewuerfelt aus der Spielsaat.
          for(const T of teams){
            const L=dabei(T), vor=T.side===0?-x:x, puste=L.reduce((s,z)=>s+z.puste,0)/Math.max(1,L.length);
            const an=duell?L[0]:T.ansager, mut=an?(agg(an)-50)/100:0;
            const g={ziehen:1.0, ruck:takt<1?0:(puste>40?0.75+mut+Math.max(0,-vor)*0.15:0.15), stemmen:puste<55?1.2:(vor>1?0.55:0.15), nachlassen:takt<2?0:0.14+(an?(an.k.griff-50)/400:0)};
            const summe=g.ziehen+g.ruck+g.stemmen+g.nachlassen;
            let w=seilW(1000+tk,T.side)*summe, wahl="ziehen";
            for(const k of ["ziehen","ruck","stemmen","nachlassen"]){ if(w<g[k]){ wahl=k; break; } w-=g[k]; }
            T.aktion=wahl;
            // RUCK: jeder trifft den Takt oder nicht (Ansager-Charisma fuehrt, das eigene Charisma und der Biss helfen).
            for(const z of T.reihe){
              const p=Math.max(0.15,Math.min(0.95,0.22+(an?an.k.takt:40)*0.003+z.k.takt*0.0035+z.k.biss*0.001));
              z.imTakt=wahl==="ruck"&&seilW(2000+tk,z.u.id)<p;
            }
            meld("aktion",{side:T.side,was:wahl,wer:an?an.u.n:null,mit:L.filter(z=>z.imTakt&&frei(z)).length});
          }
          // NACHLASSEN trifft einen RUCK: der Gegner zieht ins Leere und stolpert.
          for(const T of teams){
            const G=teams[1-T.side];
            if(T.aktion!=="nachlassen"||G.aktion!=="ruck")continue;
            meld("leer",{side:T.side,gegen:G.side});
            for(const z of dabei(G)){
              if(!frei(z))continue;
              const p=Math.max(0.06,0.42-z.k.stand*0.0035)+(z.puste<40?0.1:0);
              if(seilW(3000+tk,z.u.id)<p){ z.sturz={bis:t+1.8,von:t,art:"nach vorn"}; meld("sturz",{side:G.side,wer:z.u.n,grund:"ins Leere gezogen"}); }
            }
          }
          for(const T of teams){
            const G=teams[1-T.side];
            for(const z of dabei(T)){
              if(!frei(z))continue;
              // AUSRUTSCHEN unter dem Ruck des Gegners.
              if(G.aktion==="ruck"&&T.aktion!=="nachlassen"&&z.puste<70&&seilW(4000+tk,z.u.id)<Math.max(0.01,0.2-z.k.stand*0.0025)){
                z.sturz={bis:t+2.0,von:t,art:"weg"}; meld("sturz",{side:T.side,wer:z.u.n,grund:"ausgerutscht"}); continue; }
              // GRIFF rutscht bei leerer Puste.
              if(z.puste<30&&seilW(5000+tk,z.u.id)<0.2*(1-z.k.griff/110)){ z.griffAus=t+1.4; meld("griff",{side:T.side,wer:z.u.n}); }
            }
            if(duell)continue;
            // ABLOESUNG: der Vorderste ist leer und geht nach hinten durchatmen, die anderen ruecken auf.
            const v=vorne(T);
            if(v&&T.aktion!=="ruck"&&!v.abgeloest&&v.puste<34&&T.reihe.length>1&&frei(v)){
              v.abgeloest=true; const alt=v.platz, neu=T.reihe.length-1;
              v.gang={von:t,bis:t+2.4,a:K.vorn+alt*K.abstand,b:K.vorn+neu*K.abstand};
              for(const z of T.reihe)if(z!==v&&z.platz>alt)z.platz--;
              v.platz=neu; meld("abloesung",{side:T.side,wer:v.u.n});
            }
            // RAMMBOCK: das zurueckliegende Team, einmal je Zug. Der Laeufer laesst los und rennt den vordersten Gegner an.
            const vor=T.side===0?-x:x;
            if(!T.rammbockDa&&!T.ramm&&vor<-1.1&&T.reihe.length>2){
              const l=T.reihe.filter(frei).sort((a,b)=>(b.k.biss+agg(b))-(a.k.biss+agg(a))||a.u.id-b.u.id)[0];
              const ziel=vorne(G);
              if(l&&ziel&&seilW(6000+tk,T.side)<0.18+(agg(l)+l.k.biss-100)/400){
                T.rammbockDa=true; T.ramm={l,ziel,von:t,trifft:t+K.rammWeg,bis:t+K.rammWeg*2+0.5,getroffen:false};
                l.gang={von:t,bis:T.ramm.bis,ramm:true}; meld("rammstart",{side:T.side,wer:l.u.n,ziel:ziel.u.n});
              }
            }
          }
        }
        // RAMMBOCK: Treffer (beide stehen dann direkt voreinander, K.rammReichweite).
        for(const T of teams){
          const R=T.ramm; if(!R||R.getroffen||t<R.trifft)continue;
          R.getroffen=true;
          const p=Math.max(0.25,Math.min(0.85,0.55+(R.l.k.zug-R.ziel.k.stand)*0.006));
          const sitzt=frei(R.ziel)&&seilW(6500+takt+zi*100,R.l.u.id)<p;
          if(sitzt){ R.ziel.sturz={bis:t+2.2,von:t,art:"weg"}; R.l.arbeit+=7; }
          meld("ramm",{side:T.side,wer:R.l.u.n,ziel:R.ziel.u.n,sitzt});
        }
        // KRAFT, Puste, Seil.
        const kraft=[0,0], halt=[0,0], anteil=[new Map(),new Map()];
        for(const T of teams){
          const phase=zt%K.takt;
          for(const z of T.reihe){
            if(z.sturz&&t>=z.sturz.bis)z.sturz=null;
            if(z.gang&&t>=z.gang.bis){ if(z.gang.ramm&&T.ramm&&T.ramm.l===z)T.ramm=null; z.gang=null; }
            if(duell&&!z.duell){ z.puste=Math.min(100,z.puste+dt*2); continue; }
            if(!frei(z)){ if(z.gang&&!z.gang.ramm)z.puste=Math.min(100,z.puste+dt*9); continue; }
            const frisch=0.45+0.55*Math.sqrt(Math.max(0,z.puste)/100);
            let m=1.0, verbrauch=3.6;
            if(T.aktion==="stemmen"){ m=0.55; verbrauch=-(1.0+z.k.erholung*0.016); }
            else if(T.aktion==="nachlassen"){ m=0.3; verbrauch=0.4; }
            else if(T.aktion==="ruck"){
              const fenster=phase>0.5&&phase<1.7;
              m=fenster?(z.imTakt?1.75+z.k.takt*0.0035:0.75):0.7; verbrauch=fenster?7.5:2.2;
            }
            // Charisma feuert den eigenen Zug an (nicht nur im Ruck-Takt).
            const f=(6+z.k.zug)*frisch*m*(0.62+z.k.takt/130);
            kraft[T.side]+=f; anteil[T.side].set(z,f);
            halt[T.side]+=(T.aktion==="stemmen"?z.k.stand*1.9:z.k.stand*0.45);
            if(verbrauch>0)verbrauch*=Math.max(0.55,1.45-z.k.puste/110);
            z.puste=Math.max(0,Math.min(100,z.puste-verbrauch*dt));
          }
        }
        const F0=kraft[0], F1=kraft[1], netto=F0-F1, verlierer=netto>0?1:0;
        // Stand und Fersen bremsen die Seite, die gerade gezogen wird.
        const bremse=Math.max(0.3,1-halt[verlierer]/Math.max(1,dabei(teams[verlierer]).length)/190);
        const v=K.tempo*netto/Math.max(1,F0+F1)*2.6*bremse;
        // SCHLUSSPHASE: nach der Haelfte der Zugzeit gibt das Seil leichter nach; der Zug soll auf dem Seil entschieden werden.
        x-=v*(1+Math.max(0,zt-Z.maxZeit*0.45)/9)*dt;   // Seite 0 zieht nach links (negativ), Seite 1 nach rechts
        // ARBEIT je Spieler: was er an Kraft ins Seil bringt, mehr wert, wenn es sein Team gerade voranbringt.
        // Halten (Gesundheit) zaehlt mit, wer voran zieht nur leicht mehr: der Beitrag haengt am Spieler, nicht am Spielverlauf.
        for(const T of teams){
          const voran=(T.side===0?v:-v)>0;
          for(const [z,f] of anteil[T.side])z.arbeit+=(f+z.k.stand*(T.aktion==="stemmen"?0.55:0.2))*dt*(voran?1.06:0.95)*0.02;
        }
        t+=dt; zt+=dt;
        if(Math.abs(x)>=Z.ziel){ sieger=x<0?0:1; }
        bild("zug",0);
      }
      if(sieger==null&&Math.abs(x)>0.05)sieger=x<0?0:1;
      const ende=t;
      meld("ende",{side:sieger,x:+x.toFixed(2)});
      for(const T of teams){ T.ramm=null; for(const z of T.reihe){ z.gang=null; z.sturz=null; } }
      for(let i=0;i<Math.round(K.nach/dt);i++){ t+=dt; bild("ende",(i+1)*dt); }
      zuege.push({art:Z.art, name:Z.name, ziel:Z.ziel, von:+von.toFixed(2), ende:+ende.toFixed(2), sieger, x:+x.toFixed(2),
        duellanten:duellanten?duellanten.map(z=>z.u.n):null, anker:anker.map(z=>z.u.n)});
    }
    zi=SEIL_ZUEGE.length-1;
    // SIEGER: mehr Zuege; bei Gleichstand (Zug ohne Sieger) die groessere gesamte Seilstrecke, sonst das Los.
    const punkte=[0,1].map(sd=>zuege.filter(z=>z.sieger===sd).length), strecke=zuege.reduce((s,z)=>s+z.x,0);
    const sieger=punkte[0]!==punkte[1]?(punkte[0]>punkte[1]?0:1):Math.abs(strecke)>0.01?(strecke<0?0:1):(seilW(9000,1)<0.5?0:1);
    // SPIELERWERT: Zugarbeit je Zugzeit, auf 60 s gerechnet -- ein langes, enges Spiel hebt sonst alle ueber die Erwartung.
    const zugzeit=zuege.reduce((s,z)=>s+(z.ende-z.von),0), faktor=60/Math.max(1,zugzeit);
    for(const T of teams)for(const z of T.reihe){ z.u.runden=[]; z.u.aktuell=-1; z.u.summe=Math.round(z.arbeit*faktor); z.u.duellGewonnen=T.side===sieger; }
    buehneQueue=[];
    SEIL={faktor, t:0, T:+t.toFixed(2), bilder, ereignisse, zuege, sieger, punkte, teams:teams.map(T=>({side:T.side, namen:T.reihe.map(z=>z.u.n), ansager:T.ansager?T.ansager.u.n:null})), fertig:false, gemeldet:0};
  }
  const seilBildJetzt=()=>SEIL&&SEIL.bilder[Math.max(0,Math.min(SEIL.bilder.length-1,Math.floor(SEIL.t/SEIL_KONF.dt)))];
  // Stand fuer Kopf/Endstand: gewonnene Zuege, ein Zug erst, wenn sein Ende gezeigt ist.
  function seilStand(){ const s=SEIL; if(!s)return [0,0]; const aus=done||s.fertig;
    return [0,1].map(sd=>s.zuege.filter(z=>z.sieger===sd&&(aus||s.t>=z.ende)).length); }
  const seilArbeit=(u)=>{ const f=seilBildJetzt(); if(!f)return 0; const e=f.z[u.side].find(z=>z.id===u.id); return e?Math.round(e.arbeit*SEIL.faktor):0; };
  // Zeit laeuft nur in der Szene (kein rr()). Ein Nachlauf von 3 s haelt das Siegerbild.
  function stepSeil(dt){
    if(!SEIL)return;
    SEIL.t=Math.min(SEIL.T+3,SEIL.t+dt);
    // SPIELVERLAUF: je Zug eine Zeile, sobald sein Ende gezeigt ist (nur Anzeige, kein rr()).
    while(SEIL.gemeldet<SEIL.zuege.length&&SEIL.t>=SEIL.zuege[SEIL.gemeldet].ende){
      const z=SEIL.zuege[SEIL.gemeldet++], wort="Zug "+SEIL.gemeldet+" ("+z.name+")";
      feed(z.sieger==null?-1:z.sieger,wort+(z.sieger==null?": keiner holt ihn":": "+VEREIN[z.sieger].name+" holt ihn"),true);
    }
    if(SEIL.t>=SEIL.T+3)SEIL.fertig=true;
  }
