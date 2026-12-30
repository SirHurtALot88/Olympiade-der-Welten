  // ==================== GEWICHTHEBEN: DAS SEIL, MODELL (30.12., Probe) ====================
  // Mockup A „Das Seil“ (public/mockups/gewichtheben-varianten-15-12.html): beide Teams an EINEM Seil, Fahne in der Mitte; wer sie
  // 3 m ueber die eigene Linie zieht, gewinnt den Zug. PROBE: genau ein Zug. Erreichbar NUR ueber window.__arena.gewichthebenFormat("seil"),
  // kein Stempel, keine Ziehung: ohne den Hebel laeuft jede Zeile wie vorher.
  // Der ganze Zug wird beim Bau gerechnet (SEIL.bilder je 0,1 s) und vom Bild nur abgelesen: Bild = Wertung. Kein rr(), nur kernHash.
  // MATRIX ohne Speed (Tausch 6 % Speed gegen Power fuer neue Spiele): Power 34 Zugkraft · Charisma 23 Takt beim Ruck · Gesundheit 16
  // Stand und Puste · Entschlossenheit 12 Biss · Wille 7 Griff · Geschick 6 Stand gegen Ausrutschen · Ausdauer 2 Erholung.
  let SEIL=null;
  const SEIL_KONF=Object.freeze({dt:0.1, takt:2.4, ziel:3.0, maxZeit:75, tempo:0.19,
    abstand:0.95, vorn:1.2,          // Meter: Abstand der Zieher am Seil, vorderster Zieher zur Fahne
    rammWeg:1.3, rammReichweite:1.4  // s je Richtung, Meter bis zum Treffer (Naehe-Regel)
  });
  const SEIL_WORT=Object.freeze({ziehen:"ZIEHT", ruck:"HAU-RUCK!", stemmen:"STEMMT", nachlassen:"LÄSST NACH"});
  const seilW=(a,b)=>kernHash(seed|0,a,b);
  function seilKraefte(u){
    const a=u.attr||{}, w=(k)=>Math.max(1,Math.min(99,a[k]==null?40:a[k]));
    return {zug:w("power")*0.85+w("determination")*0.15, takt:w("charisma"), stand:w("health")*0.65+w("dexterity")*0.35,
      puste:w("health")*0.75+w("stamina")*0.25, biss:w("determination"), griff:w("will")*0.6+w("dexterity")*0.4, erholung:w("stamina")*0.4+w("health")*0.6};
  }
  function baueSeil(art,mine,gegner){
    const K=SEIL_KONF, dt=K.dt;
    const teams=[0,1].map(side=>{
      const leute=TEILNEHMER.filter(u=>u.side===side);
      // Aufstellung: der Kraeftigste hinten als Anker (Tendenz, keine Rolle mit Deckel); Reihenfolge 0 = vorn an der Fahne.
      const reihe=leute.map(u=>({u,k:seilKraefte(u),cw:((side===0?mine:gegner).find(p=>p.n===u.n)||{}).cw||null})).sort((x,y)=>x.k.zug-y.k.zug||x.u.id-y.u.id);
      reihe.forEach((z,i)=>{ z.platz=i; z.puste=100; z.arbeit=0; z.abgeloest=false; z.sturz=null; z.gang=null; z.griffAus=0; });
      const ansager=reihe.slice().sort((x,y)=>y.k.takt-x.k.takt||x.u.id-y.u.id)[0]||null;
      return {side, reihe, ansager, aktion:"ziehen", rammbockDa:false, ramm:null};
    });
    const bilder=[], ereignisse=[];
    let x=0, t=0, sieger=null, takt=-1;
    const meld=(typ,o)=>{ ereignisse.push(Object.assign({t:+t.toFixed(2),typ},o||{})); };
    const agg=(z)=>z.cw&&typeof z.cw.AGG==="number"?z.cw.AGG:50;
    const frei=(z)=>!z.sturz&&!z.gang&&t>=z.griffAus;
    const vorne=(T)=>T.reihe.slice().sort((a,b)=>a.platz-b.platz).find(z=>!z.gang&&!z.sturz)||null;
    const posRel=(z)=>K.vorn+z.platz*K.abstand;   // Abstand zur Fahne entlang des Seils
    meld("start",{text:"Griff gefasst. Zug 1: alle am Seil."});
    while(t<K.maxZeit&&sieger==null){
      const neuTakt=Math.floor(t/K.takt);
      if(neuTakt!==takt){
        takt=neuTakt;
        // ENTSCHEIDUNG je Team und Takt: aus Lage (Fahne, Puste) und Ansager, gewuerfelt aus der Spielsaat.
        for(const T of teams){
          const vor=T.side===0?-x:x, puste=T.reihe.reduce((s,z)=>s+z.puste,0)/Math.max(1,T.reihe.length);
          const an=T.ansager, mut=an?(agg(an)-50)/100:0;
          const g={ziehen:1.0, ruck:takt<1?0:(puste>40?0.75+mut+Math.max(0,-vor)*0.15:0.15), stemmen:puste<55?1.2:(vor>1?0.55:0.15), nachlassen:takt<2?0:0.14+(an?(an.k.griff-50)/400:0)};
          const summe=g.ziehen+g.ruck+g.stemmen+g.nachlassen;
          let w=seilW(1000+takt,T.side)*summe, wahl="ziehen";
          for(const k of ["ziehen","ruck","stemmen","nachlassen"]){ if(w<g[k]){ wahl=k; break; } w-=g[k]; }
          T.aktion=wahl;
          // RUCK: jeder trifft den Takt oder nicht (Ansager-Charisma fuehrt, das eigene Charisma und der Biss helfen).
          for(const z of T.reihe){
            const p=Math.max(0.15,Math.min(0.95,0.22+(an?an.k.takt:40)*0.003+z.k.takt*0.0035+z.k.biss*0.001));
            z.imTakt=wahl==="ruck"&&seilW(2000+takt,z.u.id)<p;
          }
          meld("aktion",{side:T.side,was:wahl,wer:an?an.u.n:null,mit:T.reihe.filter(z=>z.imTakt&&frei(z)).length});
        }
        // NACHLASSEN trifft einen RUCK: der Gegner zieht ins Leere und stolpert.
        for(const T of teams){
          const G=teams[1-T.side];
          if(T.aktion!=="nachlassen"||G.aktion!=="ruck")continue;
          meld("leer",{side:T.side,gegen:G.side});
          for(const z of G.reihe){
            if(!frei(z))continue;
            const p=Math.max(0.06,0.42-z.k.stand*0.0035)+(z.puste<40?0.1:0);
            if(seilW(3000+takt,z.u.id)<p){ z.sturz={bis:t+1.8,von:t,art:"nach vorn"}; meld("sturz",{side:G.side,wer:z.u.n,grund:"ins Leere gezogen"}); }
          }
        }
        for(const T of teams){
          const G=teams[1-T.side];
          for(const z of T.reihe){
            if(!frei(z))continue;
            // AUSRUTSCHEN unter dem Ruck des Gegners.
            if(G.aktion==="ruck"&&T.aktion!=="nachlassen"&&z.puste<70&&seilW(4000+takt,z.u.id)<Math.max(0.01,0.2-z.k.stand*0.0025)){
              z.sturz={bis:t+2.0,von:t,art:"weg"}; meld("sturz",{side:T.side,wer:z.u.n,grund:"ausgerutscht"}); continue; }
            // GRIFF rutscht bei leerer Puste.
            if(z.puste<30&&seilW(5000+takt,z.u.id)<0.2*(1-z.k.griff/110)){ z.griffAus=t+1.4; meld("griff",{side:T.side,wer:z.u.n}); }
          }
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
            if(l&&ziel&&seilW(6000+takt,T.side)<0.18+(agg(l)+l.k.biss-100)/400){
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
        const sitzt=frei(R.ziel)&&seilW(6500+takt,R.l.u.id)<p;
        if(sitzt){ R.ziel.sturz={bis:t+2.2,von:t,art:"weg"}; R.l.arbeit+=14; }
        meld("ramm",{side:T.side,wer:R.l.u.n,ziel:R.ziel.u.n,sitzt});
      }
      // KRAFT, Puste, Seil.
      const kraft=[0,0], halt=[0,0], anteil=[[],[]];
      for(const T of teams){
        const phase=t%K.takt;
        for(const z of T.reihe){
          if(z.sturz&&t>=z.sturz.bis)z.sturz=null;
          if(z.gang&&t>=z.gang.bis){ if(z.gang.ramm&&T.ramm&&T.ramm.l===z)T.ramm=null; z.gang=null; }
          if(!frei(z)){ if(z.gang&&!z.gang.ramm)z.puste=Math.min(100,z.puste+dt*9); anteil[T.side].push(0); continue; }
          const frisch=0.45+0.55*Math.sqrt(Math.max(0,z.puste)/100);
          let m=1.0, verbrauch=3.6;
          if(T.aktion==="stemmen"){ m=0.55; verbrauch=-(1.0+z.k.erholung*0.016); }
          else if(T.aktion==="nachlassen"){ m=0.3; verbrauch=0.4; }
          else if(T.aktion==="ruck"){
            const fenster=phase>0.5&&phase<1.7;
            m=fenster?(z.imTakt?1.75+z.k.takt*0.0035:0.75):0.7; verbrauch=fenster?7.5:2.2;
          }
          // Charisma feuert den eigenen Zug an (nicht nur im Ruck-Takt).
          const f=(6+z.k.zug)*frisch*m*(0.78+z.k.takt/230);
          kraft[T.side]+=f; anteil[T.side].push(f);
          halt[T.side]+=(T.aktion==="stemmen"?z.k.stand*1.9:z.k.stand*0.45);
          if(verbrauch>0)verbrauch*=Math.max(0.55,1.45-z.k.puste/110);
          z.puste=Math.max(0,Math.min(100,z.puste-verbrauch*dt));
        }
      }
      const F0=kraft[0], F1=kraft[1], netto=F0-F1, verlierer=netto>0?1:0;
      // Stand und Fersen bremsen die Seite, die gerade gezogen wird.
      const bremse=Math.max(0.3,1-halt[verlierer]/Math.max(1,teams[verlierer].reihe.length)/190);
      const v=K.tempo*netto/Math.max(1,F0+F1)*2.6*bremse;
      // SCHLUSSPHASE: nach 30 s sind alle muede, das Seil gibt leichter nach; der Zug soll auf dem Seil entschieden werden, nicht an der Uhr.
      x-=v*(1+Math.max(0,t-30)/14)*dt;   // Seite 0 zieht nach links (negativ), Seite 1 nach rechts
      // ARBEIT je Spieler: was er an Kraft ins Seil bringt, mehr wert, wenn es sein Team gerade voranbringt.
      // Halten (Gesundheit) zaehlt mit, wer voran zieht nur leicht mehr: der Beitrag haengt am Spieler, nicht am Spielverlauf.
      for(const T of teams){
        const voran=(T.side===0?v:-v)>0;
        T.reihe.forEach((z,i)=>{ const f=anteil[T.side][i]||0; if(f>0)z.arbeit+=(f+z.k.stand*(T.aktion==="stemmen"?0.55:0.2))*dt*(voran?1.06:0.95)*0.04; });
      }
      t+=dt;
      if(Math.abs(x)>=K.ziel){ sieger=x<0?0:1; }
      bilder.push({x:+x.toFixed(3), akt:[teams[0].aktion,teams[1].aktion], phase:+(t%K.takt).toFixed(2), takt,
        z:teams.map(T=>T.reihe.map(z=>({id:z.u.id, s:z.gang&&!z.gang.ramm?z.gang.a+(z.gang.b-z.gang.a)*Math.min(1,(t-z.gang.von)/(z.gang.bis-z.gang.von)):posRel(z),
          puste:Math.round(z.puste), im:!!z.imTakt&&T.aktion==="ruck", sturz:z.sturz?{p:(t-z.sturz.von)/(z.sturz.bis-z.sturz.von),art:z.sturz.art}:null,
          gang:z.gang?(z.gang.ramm?"ramm":"wechsel"):null, lose:t<z.griffAus, arbeit:+z.arbeit.toFixed(1)}))),
        ramm:teams.map(T=>T.ramm?{id:T.ramm.l.u.id, ziel:T.ramm.ziel.u.id, p:Math.max(0,Math.min(1,(t-T.ramm.von)/K.rammWeg)), zurueck:Math.max(0,Math.min(1,(t-T.ramm.trifft-0.5)/K.rammWeg)), treffer:T.ramm.getroffen}:null)});
    }
    if(sieger==null&&Math.abs(x)>0.05)sieger=x<0?0:1;
    meld("ende",{side:sieger,x:+x.toFixed(2)});
    for(const T of teams)for(const z of T.reihe){ z.u.runden=[]; z.u.aktuell=-1; z.u.summe=Math.round(z.arbeit); z.u.duellGewonnen=T.side===sieger; }
    buehneQueue=[];
    SEIL={t:0, T:+t.toFixed(2), bilder, ereignisse, sieger, teams:teams.map(T=>({side:T.side, namen:T.reihe.map(z=>z.u.n), ansager:T.ansager?T.ansager.u.n:null})), fertig:false, gemeldet:0};
  }
  const seilBildJetzt=()=>SEIL&&SEIL.bilder[Math.max(0,Math.min(SEIL.bilder.length-1,Math.floor(SEIL.t/SEIL_KONF.dt)))];
  // Stand fuer Kopf/Endstand: gewonnene Zuege, erst wenn der Zug gezeigt ist.
  function seilStand(){ const s=SEIL; const aus=!!(s&&(done||s.fertig)); return [aus&&s.sieger===0?1:0, aus&&s.sieger===1?1:0]; }
  const seilArbeit=(u)=>{ const f=seilBildJetzt(); if(!f)return 0; const e=f.z[u.side].find(z=>z.id===u.id); return e?Math.round(e.arbeit):0; };
  // Zeit laeuft nur in der Szene (kein rr()). Ein Nachlauf von 3 s haelt das Siegerbild.
  function stepSeil(dt){
    if(!SEIL)return;
    SEIL.t=Math.min(SEIL.T+3,SEIL.t+dt);
    if(SEIL.t>=SEIL.T+3)SEIL.fertig=true;
  }
