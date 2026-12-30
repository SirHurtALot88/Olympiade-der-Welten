  // <hash-aus> BASKETBALL RUHIGER AUFBAU (30.12., Chris "keiner nimmt sich mal Zeit, schaut sich um, passt oder versucht Fakes"): reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // Die Rechnung HAELT kurz an (es tickt kein Schritt), waehrend die Buehne zeigt: der Ballfuehrer dribbelt und schaut sich um oder taeuscht an,
  // die anderen loesen sich (kleiner Cut) und ihr Verteidiger geht mit. Alle Versaetze enden wieder bei 0, danach laeuft die gebuchte Aktion
  // unveraendert weiter. Ergebnis, Statistik und Spieluhr sind dieselben wie ohne. Keine Zeitlupe: waehrend des Haltens steht nur die Spieluhr.
  // Nicht im Schnelldurchlauf, nicht beim stummen Vorrechnen (Best-of), nicht im Fastbreak. Rueckweg: ?bbruhe=0 bzw. localStorage olyBbRuhe="0".
  // Laengen in Anzeige-Sekunden bei Tempo 1.
  const BBR_AUFBAU=1.7, BBR_FINTE=1.0, BBR_CUT=1.4, BBR_BISS=0.7;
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
    if(bbRuhe){
      bbRuhe.t+=zugabe; bbRuheUhr+=zugabe;
      if(bbRuhe.t<bbRuhe.dauer&&fsLive===bbRuhe.live&&fsLive.ball.traeger===bbRuhe.u)return acc-zugabe;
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
  // Versatz in Metern je Figur; am Anfang und Ende 0.
  function bbRuheVersatz(u){
    if(!bbRuheLaeuft())return null;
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
    return dx||dy?{x:u.x+dx*BK_FIBA.mx,y:u.y+dy*BK_FIBA.my}:null;
  }
  // Blick des Ballfuehrers: erst zum einen, dann zum anderen Mitspieler, dann zum Korb; bei der Passfinte zum Ziel und wieder weg.
  function bbRuheBlick(u){
    if(!bbRuheLaeuft()||u!==bbRuhe.u)return null;
    const R=bbRuhe, korb={x:korbXVon(R.u.side),y:H/2}, pf=bbRuheFinteP();
    if(pf>0)return R.finte==="pass"?(pf<0.55?R.a:R.b):korb;
    const p=R.t/(R.schau||1);
    return p<0.36?R.a:p<0.72?R.b:korb;
  }
  // Ball des Ballfuehrers: ruhiges Dribbeln, bei der Finte hoch ueber den Kopf bzw. kurz Richtung Mitspieler und zurueck.
  function bbRuheBall(t){
    if(!bbRuheLaeuft()||t!==bbRuhe.u)return null;
    const R=bbRuhe, pf=bbRuheFinteP(), o=bbRuheVersatz(t)||t;
    if(pf>0&&R.finte==="wurf")return {x:o.x,y:o.y,h:1.05+1.35*bbRuheHuegel(pf/0.85)};
    if(pf>0&&R.finte==="pass"){ const r=bbRuheRichtung(t,R.a), m=1.1*bbRuheHuegel(pf/0.6); return {x:o.x+r[0]*m*BK_FIBA.mx,y:o.y+r[1]*m*BK_FIBA.my,h:1.2}; }
    return {x:o.x,y:o.y,h:0.17+0.88*Math.abs(Math.sin(R.t*Math.PI/0.55))};
  }
  // Der Verteidiger springt auf die Wurffinte.
  function bbRuheSprung(u){
    if(!bbRuheLaeuft()||u!==bbRuhe.decker||bbRuhe.finte!=="wurf")return 0;
    return 0.55*bbRuheHuegel((bbRuheFinteP()-0.25)/0.55);
  }
  // Wort an der Figur, damit die Finte lesbar ist.
  function bbRuheWort(){
    if(!bbRuheLaeuft())return null;
    const pf=bbRuheFinteP();
    if(pf<0.15||pf>0.95)return null;
    return {u:bbRuhe.u,text:{wurf:"Wurffinte",pass:"Passfinte",schritt:"Antäuschen"}[bbRuhe.finte]};
  }
  // </hash-aus>
