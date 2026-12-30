  // <hash-aus> BASKETBALL RUHIGER AUFBAU (30.12., Chris "keiner nimmt sich mal Zeit, schaut sich um, passt oder versucht Fakes"): reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // Die Rechnung HAELT kurz an (es tickt kein Schritt), waehrend die Buehne zeigt: der Ballfuehrer dribbelt und schaut sich um oder taeuscht an,
  // die anderen loesen sich (kleiner Cut) und ihr Verteidiger geht mit. Alle Versaetze enden wieder bei 0, danach laeuft die gebuchte Aktion
  // unveraendert weiter. Ergebnis, Statistik und Spieluhr sind dieselben wie ohne. Keine Zeitlupe: waehrend des Haltens steht nur die Spieluhr.
  // Nicht im Schnelldurchlauf, nicht beim stummen Vorrechnen (Best-of), nicht im Fastbreak. Rueckweg: ?bbruhe=0 bzw. localStorage olyBbRuhe="0".
  // Dazu (Chris: "Tempo 1x ist immer noch viel zu schnell, alle wuseln wild rum"): Wiedergabe halb so schnell (ZEIT_DEHNUNG 70-01) und die
  // STELLUNG: wer weder Ball noch Zweikampf hat, haelt in der Anzeige seinen Platz und laeuft erst los, wenn die Rechnung ihn deutlich woanders
  // hat, dann gerade durch. So fallen die vielen kleinen Haken weg; die Figur ist nie weiter als BBR_WEG.lag von ihrer Rechen-Stelle.
  // Und der SPRUNGBALL (reine Anzeige vor dem ersten Schritt).
  // Laengen in Anzeige-Sekunden bei Tempo 1.
  const BBR_AUFBAU=1.7, BBR_FINTE=1.0, BBR_CUT=1.4, BBR_BISS=0.7, BBR_SPRUNG=3.0;
  const BBR_WEG={tot:1.8, halt:0.35, vmax:4, k:1.5, a:5, lag:2.6, nah:12, schnell:9};   // Meter, Meter je Sekunde (Uhr der Buehne)
  let bbRuhe=null, bbRuheMerk=null, bbRuheUhr=0;   // bbRuheUhr: Summe der Haltezeit, damit die Lauf-Bilder auch im Halt weiterlaufen
  const bbRuheAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]bbruhe=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyBbRuhe")==="0");
    }catch(e){ return true; }
  };
  const bbRuheLaeuft=()=>!!bbRuhe&&!!fsLive&&fsLive===bbRuhe.live;
  const bbRuheHuegel=(p)=>p<=0||p>=1?0:Math.sin(p*Math.PI);
  const bbRuheStreu=(a,b)=>{ const x=Math.sin(a*91.7+b*47.3)*43758.5453; return x-Math.floor(x); };

  // Aus loop() (71-01): nimmt die in diesem Bild dazugekommene Zeit `zugabe` wieder aus `acc`, solange gehalten wird.
  function bbRuheTakt(acc,zugabe){
    if(disc!=="basketball"||BD||!fsLive||done||schnelldurchAktiv||stumm||!bbRuheAn()||!(typeof feldIsoCfg==="function"&&feldIsoCfg())){ bbRuhe=null; return acc; }
    if(zugabe==null)return acc;
    if(!bbRuheMerk||bbRuheMerk.live!==fsLive||fsT<bbRuheMerk.t)bbRuheMerk={live:fsLive,t:fsT,traeger:null,seite:null,n:0,besitz:0};
    const M=bbRuheMerk; M.t=fsT;
    if(!bbRuhe&&!M.tipp&&fsT<0.05&&fsLive.viertel===1&&fsLive.phase==="laufend"){
      M.tipp=true;
      bbRuhe={art:"tipp",live:fsLive,u:fsLive.ball.traeger,t:0,dauer:BBR_SPRUNG,schau:0,finte:null,decker:null,cutter:[]};
    }
    if(bbRuhe){
      bbRuhe.t+=zugabe; bbRuheUhr+=zugabe;
      if(bbRuhe.t<bbRuhe.dauer&&fsLive===bbRuhe.live&&(bbRuhe.art==="tipp"||fsLive.ball.traeger===bbRuhe.u))return acc-zugabe;
      bbRuhe=null; return acc;
    }
    if(fsLive.phase!=="laufend"||(typeof bbDsLaeuft==="function"&&bbDsLaeuft()))return acc;
    const u=fsLive.ball.traeger;
    if(!u){ if(fsLive.ball.frei)M.traeger=null; return acc; }
    if(u===M.traeger)return acc;
    if(fsLive.amBall!==M.seite){ M.seite=fsLive.amBall; M.n=0; M.besitz++; }
    // Erst vorne (im Angriffs-Halbfeld) wird aufgebaut; der Gegenstoss bleibt schnell.
    if(Math.abs(u.x-korbXVon(u.side))>W*0.42)return acc;
    M.traeger=u;
    const fb=fsLive.fastbreak;
    if(fb&&fb.seite===u.side&&fsT<fb.bis){ M.n=2; return acc; }
    if(M.n>=2)return acc;
    const decker=FSTEAM[1-u.side].find(v=>v.deckt===u)||null, nah=!!decker&&bbIsoMeter(u,decker)<BB_ISO_NAH;
    const w=bbRuheStreu(M.besitz,u.slotIdx||0);
    // Erste Ballannahme: umschauen (oft mit Finte am Ende). Spaeter im selben Angriff: nur eine Finte, und nur gegen einen nahen Verteidiger.
    if(M.n>0&&(!nah||w<0.4))return acc;
    const mit=FSTEAM[u.side].filter(o=>o!==u).sort((a,b)=>bbRuheStreu(M.besitz,a.slotIdx||0)-bbRuheStreu(M.besitz,b.slotIdx||0));
    if(!mit.length)return acc;
    const finte=nah&&(M.n>0||w<0.7)?["wurf","pass","schritt"][Math.floor(bbRuheStreu(u.slotIdx||0,M.besitz+3)*3)]:null;
    const schau=M.n===0?BBR_AUFBAU:0;
    bbRuhe={live:fsLive,u,decker:nah?decker:null,a:mit[0],b:mit[1]||mit[0],cutter:mit.slice(0,2),finte,schau,t:0,dauer:schau+(finte?BBR_FINTE:0),besitz:M.besitz};
    M.n++;
    return acc-zugabe;
  }

  // ---- Was die Buehne waehrend des Haltens anders zeigt ----------------------------------------------------------------------------------
  const bbRuheFinteP=()=>bbRuhe.finte?(bbRuhe.t-bbRuhe.schau)/BBR_FINTE:-1;
  const bbRuheRichtung=(von,nach)=>{ const mx=(nach.x-von.x)/BK_FIBA.mx, my=(nach.y-von.y)/BK_FIBA.my, l=Math.hypot(mx,my)||1; return [mx/l,my/l,l]; };
  // ---- Sprungball: je ein Center im Mittelkreis direkt gegenueber, die anderen ausserhalb des Kreises auf ihrer eigenen Seite -------------
  function bbRuheTippPlan(){
    const plan=new Map(), mitte={x:W/2,y:H/2};
    for(let side=0;side<2;side++){
      const s=korbXVon(side)>W/2?-1:1;   // eigene Haelfte
      const team=FSTEAM[side].slice().sort((a,b)=>(a.slotIdx||0)-(b.slotIdx||0));
      // Stellen in Bild-Metern (quer, tief), alle ausserhalb des Kreises; keiner steht vor oder hinter den Springern.
      const stellen=[[2.6,0],[1.6,-1.15],[1.6,1.15],[3.6,-0.8],[3.6,0.8]];
      const ort=(qu,ti)=>({x:mitte.x+(qu+2*ti)*BK_FIBA.mx,y:mitte.y+(2*ti-qu)*BK_FIBA.my});
      team.forEach((u,i)=>{
        if(i===0){ plan.set(u,Object.assign(ort(s*0.75,0),{springer:true,seite:s})); return; }
        const q=stellen[(i-1)%stellen.length];
        plan.set(u,Object.assign(ort(s*q[0],q[1]),{seite:s}));
      });
    }
    return plan;
  }
  // Schon vor dem ersten Schritt (auch waehrend des Countdowns) stehen alle so, danach waehrend des Halts.
  const bbRuheTipp=()=>!!fsLive&&disc==="basketball"&&!BD&&bbRuheAn()&&((fsT<0.05&&fsLive.viertel===1&&fsLive.phase==="laufend"&&!done)||(bbRuheLaeuft()&&bbRuhe.art==="tipp"));
  const bbRuheTippPlanJetzt=()=>{ let p=bbRuhePlan.get(fsLive); if(!p){ p=bbRuheTippPlan(); bbRuhePlan.set(fsLive,p); } return p; };
  const bbRuhePlan=new WeakMap();
  const bbRuheTippZeit=()=>bbRuheLaeuft()&&bbRuhe.art==="tipp"?bbRuhe.t/bbRuhe.dauer:0;
  const bbRuheTippPaar=()=>[...bbRuheTippPlanJetzt()].filter(e=>e[1].springer).map(e=>e[0]);

  // ---- Stellung: ruhige Anzeige-Position je Figur ----------------------------------------------------------------------------------------
  let bbRuheOrt=new WeakMap();
  // Wer gerade handelt, steht an seiner gerechneten Stelle (Ballfuehrer samt nahem Verteidiger, Passempfaenger, Zweikampf, loser Ball).
  function bbRuheGebunden(u){
    if(fsLive.phase!=="laufend")return true;
    const t=fsLive.ball.traeger, fl=fsLive.ball.flug, frei=fsLive.ball.frei;
    if(u===t||(fl&&u===fl.ziel)||(t&&u.deckt===t&&bbIsoMeter(u,t)<BB_ISO_NAH)||(frei&&bbIsoMeter(u,frei)<3))return true;
    const l=bbIsoLage(); return !!l&&(u===l.a||u===l.b);
  }
  function bbRuheGlatt(u){
    if(!fsLive)return null;
    if(!bbRuheAn())return null;
    if(bbDsLaeuft()){ bbRuheOrt.delete(u); return null; }
    const jetzt=fsT+bbRuheUhr;
    let s=bbRuheOrt.get(u);
    if(bbRuheTipp()){
      const p=bbRuheTippPlanJetzt().get(u);
      if(p){ bbRuheOrt.set(u,{live:fsLive,t:jetzt,x:p.x/BK_FIBA.mx,y:p.y/BK_FIBA.my,v:0,go:true,extra:12}); return {x:p.x,y:p.y}; }
    }
    const tx=u.x/BK_FIBA.mx, ty=u.y/BK_FIBA.my;
    if(!s||s.live!==fsLive||jetzt<s.t||jetzt-s.t>1.5){ s={live:fsLive,t:jetzt,x:tx,y:ty,v:0,go:false,extra:0}; bbRuheOrt.set(u,s); return null; }
    const dt=jetzt-s.t; s.t=jetzt;
    if(dt>0){
      const P=BBR_WEG, dx=tx-s.x, dy=ty-s.y, d=Math.hypot(dx,dy);
      if(bbRuheGebunden(u)){
        const schritt=Math.min(d*Math.min(1,dt*P.nah),P.schnell*dt);
        if(d>0){ s.x+=dx/d*schritt; s.y+=dy/d*schritt; }
        s.go=false; s.v=0;
      }else{
        if(!s.go&&d>P.tot)s.go=true;
        if(s.go){
          s.v+=Math.max(-P.a*dt,Math.min(P.a*dt,Math.min(P.vmax,d*P.k)-s.v));
          const schritt=Math.min(d,Math.max(0,s.v)*dt);
          if(d>0){ s.x+=dx/d*schritt; s.y+=dy/d*schritt; }
          if(d<P.halt){ s.go=false; s.v=0; }
        }
        s.extra=Math.max(0,s.extra-3*dt);
        const r=Math.hypot(tx-s.x,ty-s.y), max=Math.max(P.lag,s.extra);
        if(r>max){ s.x=tx-(tx-s.x)*max/r; s.y=ty-(ty-s.y)*max/r; }
      }
    }
    return {x:s.x*BK_FIBA.mx,y:s.y*BK_FIBA.my};
  }
  // Fuer die Buehne: ruhige Stelle plus die Bewegung des laufenden Halts.
  function bbRuheStellung(u){
    const g=bbRuheGlatt(u), v=bbRuheVersatz(u);
    if(!v)return g;
    return {x:(g?g.x:u.x)+v.x,y:(g?g.y:u.y)+v.y};
  }

  // Verschiebung (in Feld-Punkten) waehrend eines Halts; am Anfang und Ende 0.
  function bbRuheVersatz(u){
    if(!bbRuheLaeuft()||bbRuhe.art==="tipp")return null;
    const R=bbRuhe, korb={x:korbXVon(R.u.side),y:H/2};
    let dx=0, dy=0;
    const schieb=(ziel,m)=>{ const r=bbRuheRichtung(u,ziel); dx+=r[0]*m; dy+=r[1]*m; };
    // Mitspieler loesen sich nacheinander (V-Cut: kurz zum Ball oder zum Korb und zurueck), ihr Verteidiger geht einen Moment spaeter mit.
    if(R.schau){
      R.cutter.forEach((c,i)=>{
        const start=i*R.schau*0.38, p=(R.t-start)/(R.schau*0.6);
        const ziel=i===0?R.u:korb;
        if(u===c)schieb(ziel,BBR_CUT*bbRuheHuegel(p));
        else if(u.deckt===c&&u!==R.decker){ const r=bbRuheRichtung(c,ziel), m=BBR_CUT*0.85*bbRuheHuegel(p-0.12); dx+=r[0]*m; dy+=r[1]*m; }
      });
    }
    const pf=bbRuheFinteP();
    if(pf>0&&(u===R.u||u===R.decker)){
      const spitze=bbRuheHuegel(pf/0.6), nach=bbRuheHuegel((pf-0.12)/0.75);
      if(R.finte==="schritt"){
        const r=bbRuheRichtung(R.u,korb), m=u===R.u?0.55*spitze:BBR_BISS*0.8*nach;
        dx+=r[0]*m; dy+=r[1]*m;
      }else if(R.finte==="pass"&&u===R.decker){
        const r=bbRuheRichtung(R.u,R.a); dx+=r[0]*BBR_BISS*nach; dy+=r[1]*BBR_BISS*nach;
      }else if(R.finte==="wurf"&&u===R.decker){
        const r=bbRuheRichtung(R.decker,R.u); dx+=r[0]*0.3*nach; dy+=r[1]*0.3*nach;
      }
    }
    return dx||dy?{x:dx*BK_FIBA.mx,y:dy*BK_FIBA.my}:null;
  }
  // Blick des Ballfuehrers: erst zum einen, dann zum anderen Mitspieler, dann zum Korb; bei der Passfinte zum Ziel und wieder weg.
  function bbRuheBlick(u){
    if(bbRuheTipp()){
      // Quer im Bild zur Mitte schauen (die Engine rechnet die Richtung von der Rechen-Stelle aus, nicht von der gezeigten).
      const p=bbRuheTippPlanJetzt().get(u);
      return p?{x:u.x-p.seite*10*BK_FIBA.mx,y:u.y+p.seite*10*BK_FIBA.my}:null;
    }
    if(!bbRuheLaeuft()||u!==bbRuhe.u)return null;
    const R=bbRuhe, korb={x:korbXVon(R.u.side),y:H/2}, pf=bbRuheFinteP();
    if(pf>0)return R.finte==="pass"?(pf<0.55?R.a:R.b):korb;
    const p=R.t/(R.schau||1);
    return p<0.36?R.a:p<0.72?R.b:korb;
  }
  // Ball des Ballfuehrers: ruhiges Dribbeln, bei der Finte hoch ueber den Kopf bzw. kurz Richtung Mitspieler und zurueck.
  // Sprungball: hochgeworfen, am hoechsten Punkt tippt der Center der ballbesitzenden Seite ihn zu seinem Mitspieler.
  function bbRuheTippBall(){
    const p=bbRuheTippZeit(), mitte={x:W/2,y:H/2};
    if(p<0.6){ const q=Math.max(0,(p-0.2)/0.4); return {x:mitte.x,y:mitte.y,h:1.3+2.1*Math.sin(q*Math.PI/2)}; }
    const t=fsLive.ball.traeger, ziel=t&&bbRuheTippPlanJetzt().get(t)||mitte, q=Math.min(1,(p-0.6)/0.3);
    return {x:mitte.x+(ziel.x-mitte.x)*q,y:mitte.y+(ziel.y-mitte.y)*q,h:3.4+(1.1-3.4)*q};
  }
  function bbRuheBall(t){
    if(!bbRuheLaeuft()||t!==bbRuhe.u)return null;
    const R=bbRuhe, pf=bbRuheFinteP(), g=bbRuheStellung(t), o=g||t;
    if(pf>0&&R.finte==="wurf")return {x:o.x,y:o.y,h:1.05+1.35*bbRuheHuegel(pf/0.85)};
    if(pf>0&&R.finte==="pass"){ const r=bbRuheRichtung(t,R.a), m=1.1*bbRuheHuegel(pf/0.6); return {x:o.x+r[0]*m*BK_FIBA.mx,y:o.y+r[1]*m*BK_FIBA.my,h:1.2}; }
    return {x:o.x,y:o.y,h:0.17+0.88*Math.abs(Math.sin(R.t*Math.PI/0.55))};
  }
  // Der Verteidiger springt auf die Wurffinte.
  function bbRuheSprung(u){
    if(bbRuheTipp()){ const p=bbRuheTippPlanJetzt().get(u); return p&&p.springer?0.9*bbRuheHuegel((bbRuheTippZeit()-0.35)/0.4):0; }
    if(!bbRuheLaeuft()||u!==bbRuhe.decker||bbRuhe.finte!=="wurf")return 0;
    return 0.55*bbRuheHuegel((bbRuheFinteP()-0.25)/0.55);
  }
  // Nach einem Sprung des Best-of (71-09): den laufenden Halt und die gefilterten Stellungen verwerfen, nichts Altes nachspielen.
  function bbRuheVergessen(){
    bbRuhe=null; bbRuheOrt=new WeakMap();
    bbRuheMerk=fsLive?{live:fsLive,t:fsT,traeger:fsLive.ball.traeger,seite:fsLive.amBall,n:2,besitz:0,tipp:true}:null;
  }
  // Wort an der Figur, damit die Finte lesbar ist.
  function bbRuheWort(){
    // Beim Sprungball kein Wort an der Figur: die Anpfiff-Ansage nennt ihn schon.
    if(!bbRuheLaeuft()||bbRuhe.art==="tipp")return null;
    const pf=bbRuheFinteP();
    if(pf<0.15||pf>0.95)return null;
    return {u:bbRuhe.u,text:{wurf:"Wurffinte",pass:"Passfinte",schritt:"Antäuschen"}[bbRuhe.finte]};
  }
  // </hash-aus>
