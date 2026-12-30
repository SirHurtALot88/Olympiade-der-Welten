  // <hash-aus> FOOTBALL-REGIE (29.12., Chris "Football wirkt sehr starr, man muss erst verstehen, was man sieht"): Zusammenschnitt des Downs-Formats.
  // REINE ANZEIGE: die Rechnung tickt exakt wie ohne Regie (dieselben anzeigeSechzigstel()), kein rr(), kein Feld an Spielerobjekten. Jeder gezeigte
  // Spielzug wird zum Zeitpunkt, an dem die Rechnung sein Ergebnis gezogen hat (Stufe "zug"), angehalten und als Choreografie gezeigt: Ansage mit
  // Laufweg vor dem Snap, Bloecke an der Line, Wurf mit Flugbahn, Tackle, Ergebnis mit dem Grund aus der Rechnung. Unwichtige Zuege werden stumm
  // vorgerechnet und in einer Zeile zusammengefasst; jeder Punkt und jeder Ballverlust wird immer gezeigt. Goal-Line-Stand (32-03) bleibt wie er ist.
  // Rueckweg: ?footballregie=0, localStorage olyFootballRegie="0"; Knopf "Ganzes Spiel" zeigt jeden Zug.

  // ---- AUSWAHL (ohne Football-Wissen, damit andere Disziplinen sie nutzen koennen) ----------------------------------------------------------------
  // stufe 0 = immer zeigen, 1 = wichtig (auch ueber dem Zeitplan), 2 = nur, solange der Zeitplan Luft hat. `anteil` = Spielanteil 0..1.
  function regieWaehle(merk,o){
    const plan=o.zielS*o.anteil;
    if(o.stufe===0)return true;
    if(o.stufe===1)return merk.gezeigtS<plan+o.luftS*2;
    if(o.stufe===2)return merk.gezeigtS+o.dauer<plan+o.luftS*0.5;
    return false;
  }

  const FB_RG=Object.freeze({blende:0.16, blendeStark:0.38, zielS:140, luftS:16, vor:1.7, nach:1.9, ganzVor:0.8, ganzNach:0.9,
    spiel:Object.freeze({lauf:2.6,screen:2.4,kurz:2.8,mittel:3.2,tief:3.8,fg:2.6,punt:2.6})});
  const FB_RG_ANSAGE=Object.freeze({lauf:"Lauf durch die Mitte",screen:"Screen Pass (kurz und flach)",kurz:"kurzer Pass",mittel:"mittlerer Pass",tief:"tiefer Pass",fg:"Field Goal",punt:"Punt (Ball weit wegschießen)"});
  let fbRg=null, fbRgKnopf=null, fbRgModus=null;
  const fbRgAn=()=>{
    try{
      const q=typeof location!=="undefined"&&/[?&]footballregie=([01])\b/.exec(location.search||"");
      if(q)return q[1]==="1";
      return !(typeof localStorage!=="undefined"&&localStorage.getItem("olyFootballRegie")==="0");
    }catch(e){ return true; }
  };
  const fbRgGanz=()=>{ if(fbRgModus==null){ try{ fbRgModus=localStorage.getItem("olyFootballGanz")==="1"; }catch(e){ fbRgModus=false; } } return fbRgModus; };
  const fbRgPasst=()=>istFootball()&&!GF&&!!LIVE()&&!!fsLive&&feldIsoGewaehlt()&&fbRgAn()&&!schnelldurchAktiv;
  const fbRgMerk=()=>{
    if(!fbRg||fbRg.live!==fsLive)fbRg={live:fsLive, uhr:0, gezeigtS:0, szene:null, vor:null, gesehen:new Set(), erledigt:new WeakSet(), luecke:null, schnitt:0, log:[]};
    return fbRg;
  };
  const fbRgUhr=()=>fbRg&&fbRg.live===fsLive?fbRg.uhr:0;
  const fbRgSzene=()=>fbRg&&fbRg.live===fsLive&&!done&&fbRgPasst()?fbRg.szene:null;

  function fbRgKnopfPflegen(){
    if(typeof document==="undefined")return;
    const sichtbar=istFootball()&&!GF&&feldIsoGewaehlt()&&fbRgAn();
    if(!fbRgKnopf){
      const vor=document.getElementById("spd"); if(!sichtbar||!vor||!vor.parentNode)return;
      fbRgKnopf=document.createElement("button"); fbRgKnopf.type="button"; fbRgKnopf.className="btn g"; fbRgKnopf.id="fbregie";
      fbRgKnopf.title="Zusammenschnitt (nur die wichtigen Spielzuege) oder jedes Spielzug";
      fbRgKnopf.onclick=()=>{ fbRgModus=!fbRgGanz(); try{ localStorage.setItem("olyFootballGanz",fbRgModus?"1":"0"); }catch(e){} fbRgKnopfPflegen(); };
      vor.parentNode.insertBefore(fbRgKnopf,vor.nextSibling);
    }
    const text=fbRgGanz()?"Ganzes Spiel":"Zusammenschnitt";
    if(fbRgKnopf.textContent!==text)fbRgKnopf.textContent=text;
    fbRgKnopf.hidden=!sichtbar;
  }

  // Ein Tick der Rechnung, stumm (kein Ton); Ausrufe altern mit.
  function fbRgTick(){
    const alt=schnelldurchAktiv; schnelldurchAktiv=true;
    try{ anzeigeSechzigstel(zeitFaktor()); stepFloats(); } finally{ schnelldurchAktiv=alt; }
  }
  const fbRgOffen=()=>!done&&!fbDsHaelt()&&!fbVmHaelt()&&!spielpauseHaelt();
  const fbRgSnap=()=>fsLive.phase==="snap"?fsLive.snap:null;
  // Zaehlerstand der Linienduelle vor dem Wurf: daraus liest die Regie, wer sein Duell gewonnen hat.
  function fbRgZaehler(){ const m=new Map(); for(const u of FSTEAM[0].concat(FSTEAM[1]))m.set(u,[u.fbBlockSiege||0,u.fbDruck||0]); return m; }

  // ---- Takt (aus loop(), 71-01): gibt die neue Anzeige-Zeit `acc` zurueck. `zugabe` = in diesem Bild dazugekommene Sim-Zeit (null = steht). --------
  function fbRegieTakt(acc,zugabe){
    fbRgKnopfPflegen();
    if(zugabe==null||!fbRgPasst())return acc;
    const R=fbRgMerk();
    if(fbDsHaelt()){ R.szene=null; return acc; }   // Streit nach dem Pfiff: normal weiter, die Uhr steht schon
    if(fbVmHaelt()&&!R.szene)return acc;   // 33-06: die Verletzungs-Szene laeuft in der normalen Ansicht (nach dem gezeigten Zug)
    R.uhr+=zugabe; R.schnitt=Math.max(0,R.schnitt-zugabe);
    if(R.szene){
      const Z=R.szene; Z.t+=zugabe;
      if(!Z.verbucht&&Z.t>=Z.vor+Z.spiel){ Z.verbucht=true; fbRgVerbuchen(Z); }
      if(Z.t>=Z.vor+Z.spiel+Z.nach)R.szene=null;
      return acc-zugabe;
    }
    // Kein gezeigter Zug: stumm vorrechnen, bis ein Spielzug gezeigt werden soll.
    for(let i=0;i<1500&&fbRgOffen()&&!R.szene;i++){
      const s=fbRgSnap();
      if(s&&s.stufe==="formation"&&(!R.vor||R.vor.s!==s))R.vor={s,z:fbRgZaehler(),fb:{...fsLive.football},punkte:[...fsPunkte]};
      if(s&&s.stufe==="zug"&&s.ergebnis&&!R.erledigt.has(s)){ R.erledigt.add(s); fbRgPruefen(R,s); if(R.szene)break; }
      fbRgTick();
    }
    return acc-zugabe;
  }
  // Nach der Choreografie: die Rechnung bucht den Zug (bis die naechste Aufstellung steht).
  function fbRgVerbuchen(Z){
    for(let i=0;i<400&&fbRgOffen();i++){
      const s=fbRgSnap();
      if(!s||s!==Z.s)break;
      fbRgTick();
    }
    Z.standNach=[...fsPunkte];
  }

  // ---- Soll dieser Zug gezeigt werden? -------------------------------------------------------------------------------------------------------
  function fbRgPruefen(R,s){
    const vor=R.vor&&R.vor.s===s?R.vor:{z:fbRgZaehler(),fb:{...fsLive.football},punkte:[...fsPunkte]};
    const fb=vor.fb, e=s.ergebnis, dauer=spieldauerVon("football")||280, anteil=Math.min(1,fsT/dauer), ganz=fbRgGanz();
    const yards=e.yards||0, td=(e.typ==="lauf"||e.typ==="komplett")&&fb.spot-yards<=0, verlust=e.typ==="interception"||e.typ==="fumble";
    const eng=Math.abs(fsPunkte[0]-fsPunkte[1])<=8, schluss=fsT>dauer-28&&eng;
    const beteiligt=[e.spieler,e.receiver,e.verteidiger,e.erstTackler].filter(Boolean);
    const neu=beteiligt.some(u=>!R.gesehen.has(u));
    const serienStart=!R.serie||R.serie.side!==fb.side||fb.down===1&&R.serie.neu;
    const erstes=R.log.length===0;
    let stufe=null, grund="";
    if(td||e.typ==="fg"||verlust){ stufe=0; grund=td?"touchdown":e.typ==="fg"?"fieldgoal":"ballverlust"; }
    else if(erstes){ stufe=0; grund="auftakt"; }
    else if(schluss){ stufe=1; grund="schlussphase"; }
    else if(fb.down===fb.max&&e.typ!=="punt"){ stufe=1; grund="vierter"; }
    else if(yards>=19&&e.typ!=="punt"){ stufe=1; grund="weit"; }
    else if(e.typ==="sack"||yards>=12&&e.typ!=="punt"||(fb.down>=3&&fb.toGo>=3&&e.typ!=="punt")){ stufe=2; grund="drama"; }
    else if(serienStart||neu){ stufe=2; grund=neu?"neu":"serienstart"; }
    R.serie={side:fb.side,neu:false};
    const art=e.typ==="fg"||e.typ==="punt"?e.typ:s.spielTyp;
    const vorS=ganz?FB_RG.ganzVor:FB_RG.vor, nachS=ganz?FB_RG.ganzNach:FB_RG.nach, spiel=(FB_RG.spiel[art]||2.8)*(ganz?0.7:1);
    const zeigen=ganz||(stufe!=null&&regieWaehle(R,{stufe,anteil:Math.max(anteil,0.04),zielS:FB_RG.zielS,luftS:FB_RG.luftS,dauer:vorS+spiel+nachS}));
    R.log.push({t:+fsT.toFixed(1),typ:e.typ,yards,down:fb.down,toGo:fb.toGo,spot:fb.spot,side:fb.side,gezeigt:zeigen,grund,td});
    if(!zeigen){
      if(!R.luecke)R.luecke={n:0,von:fb,punt:0,wechsel:0,yards:0,side:fb.side};
      const L=R.luecke; L.n++; if(e.typ==="punt")L.punt++;
      if(fb.side===L.side)L.yards+=e.typ==="punt"?0:yards; else { L.wechsel++; L.side=fb.side; L.yards=e.typ==="punt"?0:yards; }
      return;
    }
    beteiligt.forEach(u=>R.gesehen.add(u));
    R.gezeigtS+=vorS+spiel+nachS;
    R.szene={s,fb,e,art,t:0,vor:vorS,spiel,nach:nachS,verbucht:false,punkte:vor.punkte,luecke:fbRgLueckenText(R.luecke,fb),grund};
    R.luecke=null; R.schnitt=FB_RG.blende;
    calloutAus(); { const h=typeof document!=="undefined"&&document.getElementById("hudEinblender"); if(h)h.hidden=true; }   // Banner uebersprungener Zuege nicht stehen lassen
    fbRgPlan(R.szene,vor.z);
    floats.length=0;
  }
  function fbRgLueckenText(L,fb){
    if(!L||!L.n)return null;
    const wer=VEREIN[fb.side].kurz||VEREIN[fb.side].name, zug=L.n===1?"1 Zug später":L.n+" Züge später";
    const ort=fbRgSpot(fb.spot);
    if(fb.side!==L.von.side||L.wechsel)return zug+": "+(L.punt?"Punt. ":"Ballwechsel. ")+wer+" am Ball, "+ort+".";
    return zug+": "+(Math.round(L.yards)>0?"+"+Math.round(L.yards)+" Yards":Math.round(L.yards)<0?Math.round(L.yards)+" Yards":"kein Raumgewinn")+", "+wer+" jetzt "+ort+".";
  }

  // ---- Die Choreografie eines Zuges: Wege je Figur in Leinwandpunkten, p = 0..1 ueber die Spielzeit -------------------------------------------
  const fbRgKlemm=(x,y)=>{ const F=FIELD(); return {x:Math.max(F.l+4,Math.min(F.r-4,x)), y:Math.max(F.o+10,Math.min(F.u-10,y))}; };
  // Weg durch Stuetzpunkte [[p,{x,y}],...]
  function fbRgWeg(pkte){
    return (p)=>{
      if(p<=pkte[0][0])return pkte[0][1];
      for(let i=1;i<pkte.length;i++){
        const [pb,b]=pkte[i];
        if(p<=pb){ const [pa,a]=pkte[i-1], k=(p-pa)/Math.max(1e-6,pb-pa), g=k*k*(3-2*k); return {x:a.x+(b.x-a.x)*g, y:a.y+(b.y-a.y)*g}; }
      }
      return pkte[pkte.length-1][1];
    };
  }
  // Vor dem Snap niemand uebereinander: in Bild-Richtungen messen (Iso-Raute: quer = x-y, hoch = x+y) und nur quer zum Feld (y) auseinanderruecken,
  // damit keiner die Anspiellinie wechselt. Reine Anzeige.
  function fbRgFaechern(start){
    const mx=1/fbIsoYardPx(), my=53.3/(H-100), alle=[...start.values()];
    for(let r=0;r<40;r++){
      let fest=true;
      for(let i=0;i<alle.length;i++)for(let j=i+1;j<alle.length;j++){
        const a=alle[i], b=alle[j], dx=(a.x-b.x)*mx, dy=(a.y-b.y)*my;
        if(Math.abs(dx-dy)*0.5>=1.6||Math.abs(dx+dy)*0.25>=3.4)continue;
        const s=a.y>=b.y?1:-1, schritt=0.3/my;
        a.y=fbRgKlemm(a.x,a.y+s*schritt).y; b.y=fbRgKlemm(b.x,b.y-s*schritt).y; fest=false;
      }
      if(fest)break;
    }
  }
  function fbRgPlan(Z,zaehler){
    const {s,fb,e}=Z, zf=s.zumFeld, yd=(FIELD().spielfeldR-FIELD().spielfeldL)/100, los=s.losX;
    // Wer in DIESEM Zug genannt ist, spielt ihn mit, auch wenn er sich gerade darin verletzt hat (raus erst danach).
    const dabei=(side)=>{ const t=fbVmTeam(side); if(t===FSTEAM[side])return t; const g=Object.values(e);
      return FSTEAM[side].filter(u=>t.includes(u)||g.includes(u)); };
    const off=dabei(fb.side), def=dabei(1-fb.side), mitte=H/2;
    const P=(yards,y)=>fbRgKlemm(los+zf*yards*yd,y);
    const start=new Map();
    for(const u of off.concat(def)){
      const p=s.plaetze[u.id]||{x:u.x,y:u.y}, seite=u.side===fb.side?-1:1, d=(p.x-los)*zf*seite;
      start.set(u,fbRgKlemm(d<2*yd?los+seite*zf*2*yd:p.x,p.y));
    }
    fbRgFaechern(start);
    const wege=new Map(), eng=new Map(), ereig=[];   // eng: Figur -> Gegner im Block; ereig: {p,art,u,v}
    const center=off[0];
    let passer=null, traeger=null, ball=null, ende=null;
    const rusherLane=(u)=>start.get(u).y;
    const fertig=(u,w)=>wege.set(u,fbRgWeg(w));
    const kick=e.typ==="fg"||e.typ==="punt";
    if(kick){
      const F=FIELD(), zielX=e.typ==="fg"?(zf>0?F.r:F.l):P(Math.max(1,fb.spot-e.yards-0),mitte).x;
      const ziel={x:e.typ==="fg"?zielX:fkLosX(fb.side,Math.max(1,fb.spot-e.yards)), y:mitte+(e.typ==="fg"&&!e.erfolg?70:0)};
      const kicker=off.length>1?off[1]:center, ks=start.get(kicker), kp=P(-7,mitte);
      fertig(kicker,[[0,ks],[0.25,kp],[1,kp]]);
      ball={flug:[0.25,0.95],von:kp,nach:ziel,hoch:e.typ==="fg"?5:7,vonHand:center};
      traeger=kicker;
      ereig.push({p:0.95,art:e.typ==="fg"?(e.erfolg?"gut":"daneben"):"punt",ort:ziel});
    } else if(e.typ==="lauf"||(e.typ==="fumble"&&!e.fangFumble&&!e.sackFumble)){
      traeger=e.spieler; const k=e.verteidiger, k0=e.erstTackler&&e.gebrochen?e.erstTackler:null;
      const y=e.typ==="fumble"?e.yards:e.yards, ly=rusherLane(traeger), gap=mitte+(ly>mitte?34:-34);
      const t0=start.get(traeger), uebergabe=P(-4,mitte+(gap-mitte)*0.4);
      ende=P(y,gap+(y>8?(gap>mitte?30:-30):0));
      const durch=P(Math.min(y,1),gap);
      const wg=[[0,t0],[0.22,uebergabe],[0.48,durch],[0.92,ende],[1,ende]];
      fertig(traeger,wg);
      const laeuft=fbRgWeg(wg);
      if(center!==traeger)fertig(center,[[0,start.get(center)],[0.2,P(-4.6,mitte)],[1,P(-4.6,mitte)]]);
      if(k0){ const mit=laeuft(0.62); fertig(k0,[[0,start.get(k0)],[0.62,{x:mit.x+zf*16,y:mit.y}],[1,{x:mit.x+zf*16,y:mit.y}]]); ereig.push({p:0.62,art:"bruch",u:traeger,v:k0}); }
      if(k&&k!==k0){ fertig(k,[[0,start.get(k)],[0.45,P(Math.max(y,4)+1,gap-24)],[0.92,{x:ende.x+zf*15,y:ende.y-4}],[1,{x:ende.x+zf*15,y:ende.y-4}]]); }
      ball={vonHand:center,an:traeger,ab:0.2};
      ereig.push({p:0.93,art:e.typ==="fumble"?"fumble":"tackle",u:traeger,v:k||k0});
    } else {
      passer=e.spieler; const R=e.receiver||null, D=e.typ==="komplett"?e.deckung:(e.typ==="interception"||e.typ==="incomplete"?e.verteidiger:null), K=(e.typ==="komplett"||e.fangFumble)?e.verteidiger:null;
      const sack=e.typ==="sack"||e.sackFumble;
      if(e.fangFumble){ passer=e.passer; traeger=e.spieler; }
      const empf=e.fangFumble?e.spieler:R;
      const p0=start.get(passer), tasche=P(-6,mitte+((p0.y>mitte)?14:-14));
      const sp=sack?P(e.yards,tasche.y):tasche;
      fertig(passer,[[0,p0],[0.3,tasche],[sack?0.72:1,sp],[1,sp]]);
      if(center!==passer&&center!==empf)fertig(center,[[0,start.get(center)],[0.2,P(-2,mitte)],[1,P(-2,mitte)]]);
      if(empf&&empf!==passer){
        const tier=e.tier||(s.spielTyp==="tief"?"fern":"nah");
        const tiefe={dunk:2,nah:5,mit:9,fern:15}[tier]||6;
        const e0=start.get(empf), seite=e0.y>mitte?1:-1;
        const fang=e.typ==="komplett"||e.fangFumble?Math.min(tiefe,Math.max(0,e.yards)):tiefe;
        const C=P(fang,e0.y+(tier==="mit"?-seite*46:tier==="dunk"?-seite*24:tier==="nah"?seite*30:-seite*14));
        const knick=P(tier==="dunk"?0:Math.max(0,fang-3),e0.y);
        const wg=[[0,e0],[0.42,knick],[0.74,C]];
        if(e.typ==="komplett"||e.fangFumble){
          ende=P(e.yards,C.y+(e.yards-fang>3?seite*18:0));
          wg.push([0.95,ende],[1,ende]);
          traeger=empf;
        } else wg.push([1,{x:C.x+zf*10,y:C.y}]);
        fertig(empf,wg);
        const lauf=fbRgWeg(wg);
        if(D&&D!==empf){
          const ab=e.typ==="interception"?{x:-zf*4,y:-seite*6}:e.typ==="incomplete"?{x:zf*13,y:-seite*8}:{x:zf*4,y:-seite*34};
          const d42=lauf(0.42), d74=lauf(0.74);
          const dw=[[0,start.get(D)],[0.42,{x:d42.x+zf*26,y:d42.y-seite*18}],[0.74,{x:d74.x+ab.x,y:d74.y+ab.y}]];
          if(e.typ==="komplett"&&K===D){ const an={x:ende.x+zf*15,y:ende.y-4}; dw.push([0.95,an],[1,an]); }   // der Deckende ist auch der Stopper: direkt dran
          else dw.push(e.typ==="komplett"?[1,{x:ende.x-zf*20,y:ende.y-seite*26}]:[1,{x:d74.x+ab.x+(e.typ==="interception"?-zf*30:0),y:d74.y+ab.y}]);
          fertig(D,dw);
        }
        if(K&&K!==D){ fertig(K,[[0,start.get(K)],[0.6,P(Math.max(e.yards,fang)+2,C.y-seite*40)],[0.95,{x:ende.x+zf*15,y:ende.y-4}],[1,{x:ende.x+zf*15,y:ende.y-4}]]); }
        ball={vonHand:center,an:passer,ab:0.16,wurf:[0.5,0.74],ziel:C,
          fang:e.typ==="incomplete"?null:e.typ==="interception"?D:empf,
          hoch:tier==="fern"?4.5:tier==="mit"?2.8:tier==="nah"?1.8:0.9};
        if(e.typ==="incomplete")ereig.push({p:0.76,art:"faellt",u:empf,v:D,ort:C});
        else if(e.typ==="interception")ereig.push({p:0.76,art:"interception",u:D,v:empf,ort:C});
        else {
          ereig.push({p:0.75,art:"fang",u:empf,v:D});
          ereig.push({p:0.96,art:e.fangFumble?"fumble":"tackle",u:empf,v:K||D});
        }
      } else ball={vonHand:center,an:passer,ab:0.16};
      if(sack){
        const v=e.verteidiger;
        fertig(v,[[0,start.get(v)],[0.3,P(1,sp.y+(start.get(v).y>mitte?44:-44))],[0.74,{x:sp.x+zf*15,y:sp.y-3}],[1,{x:sp.x+zf*15,y:sp.y-3}]]);
        traeger=passer; ende=sp;
        ereig.push({p:0.76,art:e.sackFumble?"fumble":"sack",u:passer,v});
      }
    }
    // LINIENDUELLE wie in der Rechnung (fbLinienDuelle): gleiche Paarung, Sieger aus den Zaehlern.
    let siege=0, paare=0;
    const linie={w:0,v:0};
    for(const u of off){ const a=zaehler.get(u)||[0,0]; linie.w+=(u.fbBlockSiege||0)-a[0]; }
    for(const u of def){ const a=zaehler.get(u)||[0,0]; linie.v+=(u.fbDruck||0)-a[1]; }
    Z.linie=linie;
    if(!kick){
      const lauf=e.typ==="lauf"||(e.typ==="fumble"&&!e.fangFumble&&!e.sackFumble);
      const deckung=lauf?(e.erstTackler||e.verteidiger):(e.typ==="komplett"?e.deckung:e.verteidiger);
      const empf=e.fangFumble?e.spieler:e.receiver;
      const bl=lauf?off.filter(u=>u!==e.spieler):off.filter(u=>u!==(passer||e.spieler)&&u!==empf);
      const vt=def.filter(u=>u!==deckung);
      const rot=fsLive.fbSnapNr||0, n=bl.length&&vt.length?Math.max(bl.length,vt.length):0;
      const paarY=[];
      const freiY=(y)=>{ for(let i=0;i<8&&paarY.some(o=>Math.abs(o-y)<46);i++)y+=(y<mitte?-1:1)*24; paarY.push(y); return fbRgKlemm(los,y).y; };
      for(let k=0;k<n;k++){
        const b=bl[k%bl.length], d=vt[(k+rot)%vt.length];
        if(wege.has(b)&&wege.has(d))continue;
        const alt=zaehler.get(b)||[0,0], altD=zaehler.get(d)||[0,0];
        const gewonnen=(b.fbBlockSiege||0)>alt[0]&&!((d.fbDruck||0)>altD[1]);
        const bs=start.get(b), ds=start.get(d), y=freiY((bs.y+ds.y)/2);
        const treff=P(0,y), bx={x:treff.x-zf*12,y}, dx={x:treff.x+zf*12,y};
        const schub=gewonnen?2.2:-2.6;
        if(!wege.has(b)){ paare++; if(gewonnen)siege++;
          fertig(b,[[0,bs],[0.22,bx],[0.8,{x:bx.x+zf*schub*yd*(gewonnen?1:0.4),y}],[1,{x:bx.x+zf*schub*yd*(gewonnen?1:0.4),y}]]); eng.set(b,d); }
        if(!wege.has(d)){
          fertig(d,gewonnen?[[0,ds],[0.22,dx],[0.8,{x:dx.x+zf*schub*yd,y}],[1,{x:dx.x+zf*schub*yd,y}]]
            :[[0,ds],[0.22,dx],[0.42,{x:dx.x-zf*8,y:y+(y>mitte?30:-30)}],[0.85,{x:dx.x+zf*schub*yd,y:y+(y>mitte?30:-30)}],[1,{x:dx.x+zf*schub*yd,y:y+(y>mitte?30:-30)}]]);
          eng.set(d,b);
        }
      }
    }
    for(const u of off.concat(def))if(!wege.has(u))fertig(u,[[0,start.get(u)],[1,start.get(u)]]);
    Object.assign(Z,{wege,eng,ereig,passer,traeger,ball,ende,start,siege,paare,center});
  }

  const fbRgP=(Z)=>Math.max(0,Math.min(1,(Z.t-Z.vor)/Z.spiel));
  // ---- Anschluss an die Iso-Buehne (61-31) ----------------------------------------------------------------------------------------------------
  function fbRgStellung(u){ const Z=fbRgSzene(); if(!Z)return null; const w=Z.wege.get(u); return w?w(fbRgP(Z)):null; }
  // Blick zum Gegner: beim Tackle der Angreifer auf den Gefallenen, im Block die beiden Partner aufeinander. Wer laeuft, schaut in Laufrichtung.
  function fbRgBlick(u){
    const Z=fbRgSzene(); if(!Z)return null; const p=fbRgP(Z), P=fbRgPose(u);
    if(P&&P.angriff)return Z.wege.get(P.angriff)(p);
    const g=Z.eng.get(u); return g&&p>0.2&&p<0.85?Z.wege.get(g)(p):null;
  }
  const fbRgNah=(Z,a,b,p)=>{ const x=Z.wege.get(a)(p), y=Z.wege.get(b)(p); return Math.hypot(x.x-y.x,x.y-y.y)<FB_ISO_NAH*1.2; };
  function fbRgPose(u){
    const Z=fbRgSzene(); if(!Z)return null;
    const p=fbRgP(Z);
    for(const k of Z.ereig){
      if(p<k.p||!k.v)continue;
      const seit=(p-k.p)*Z.spiel;
      if((k.art==="tackle"||k.art==="sack"||k.art==="fumble")&&fbRgNah(Z,k.u,k.v,p)){
        if(u===k.u)return {sturz:true,kipp:Math.min(1,seit/0.18)};
        if(u===k.v&&seit<1.2)return {angriff:k.u};
      }
      if(k.art==="bruch"&&u===k.v&&seit<0.9)return {sturz:true,kipp:Math.min(1,seit/0.2)};
    }
    return null;
  }
  function fbRgBall(){
    const Z=fbRgSzene(); if(!Z)return undefined;
    const B=Z.ball, p=fbRgP(Z), hand=(u)=>{ const o=Z.wege.get(u)(p); return {x:o.x,y:o.y,h:1.3,traeger:u.id}; };
    const bogen=(a,b,k,hoch)=>({x:a.x+(b.x-a.x)*k, y:a.y+(b.y-a.y)*k, h:1.2+Math.sin(Math.PI*k)*hoch, traeger:null});
    if(p<=0.001)return {x:Z.s.losX,y:H/2,h:0,traeger:null};
    const fum=Z.ereig.find(k=>k.art==="fumble");
    if(fum&&p>=fum.p){ const o=Z.wege.get(fum.u)(fum.p), k=Math.min(1,(p-fum.p)*Z.spiel/0.8+(Z.t-Z.vor-Z.spiel>0?Z.t-Z.vor-Z.spiel:0));
      return {x:o.x-Z.s.zumFeld*26*k,y:o.y+22*k,h:Math.abs(Math.sin(k*Math.PI*2))*1.4*(1-k),traeger:null}; }
    if(B.flug){   // Kick
      if(p<B.flug[0]){ const a=Z.start.get(B.vonHand); return bogen(a,B.von,p/B.flug[0],0.5); }
      const k=Math.min(1,(p-B.flug[0])/(B.flug[1]-B.flug[0])); return bogen(B.von,B.nach,k,B.hoch);
    }
    if(B.ab&&p<B.ab&&B.an!==B.vonHand)return bogen(Z.wege.get(B.vonHand)(p),Z.wege.get(B.an)(p),p/B.ab,0.3);
    if(B.wurf){
      const [a,b]=B.wurf;
      if(p<a)return hand(B.an);
      if(p<b)return bogen(Z.wege.get(B.an)(a),B.ziel,(p-a)/(b-a),B.hoch);
      if(B.fang)return hand(B.fang);
      const k=Math.min(1,(p-b)/0.2); return {x:B.ziel.x+Z.s.zumFeld*14*k,y:B.ziel.y+6*k,h:1.2*(1-k),traeger:null};
    }
    return hand(B.an);
  }
  function fbRgPassen(){
    const Z=fbRgSzene(); if(!Z)return null;
    const p=fbRgP(Z), dazu=(a)=>a.filter(u=>Z.wege.has(u)).map(u=>{ const o=Z.wege.get(u)(p); return [o.x,o.y]; });   // Ausgefallene (33-06) haben keinen Weg
    const b=fbRgBall(), ball=b?[[b.x,b.y]]:[];
    if(Z.t<Z.vor){ const alle=dazu(FSTEAM[0].concat(FSTEAM[1])); if(Z.ball.ziel)alle.push([Z.ball.ziel.x,Z.ball.ziel.y]); return alle; }
    const kern=[Z.passer,Z.traeger].concat(Z.ereig.flatMap(k=>[k.u,k.v])).filter(Boolean);
    if(p>0.6||Z.t>Z.vor+Z.spiel){
      const letzte=Z.ereig[Z.ereig.length-1];
      const nah=letzte?[letzte.u,letzte.v].filter(Boolean):kern;
      const pk=dazu(nah.length?nah:kern).concat(ball);
      if(letzte&&letzte.ort)pk.push([letzte.ort.x,letzte.ort.y]);
      return pk;
    }
    return dazu(kern.concat(Z.eng.size?[Z.center]:[])).concat(ball);
  }
  // Zoom: vor dem Snap die ganze Aufstellung, am Ereignis nah heran.
  const fbRgZoom=()=>{ const Z=fbRgSzene(); if(!Z)return 1; return Z.t<Z.vor?1:fbRgP(Z)>0.6?1.45:1.2; };

  // ---- Einblendungen -------------------------------------------------------------------------------------------------------------------------
  const fbRgKurz=(side)=>VEREIN[side].kurz||VEREIN[side].name;
  const fbRgY=(n)=>Math.max(1,Math.round(n));   // Yards koennen nach einer Flagge gebrochen sein
  const fbRgZuGo=(n)=>fbRgY(n)+(fbRgY(n)===1?" Yard":" Yards");
  function fbRgSpot(spot){ return spot<=50?"noch "+fbRgZuGo(spot)+" bis zur Endzone":"an der eigenen "+fbRgY(100-spot)+"-Yard-Linie"; }
  function fbRgVorText(Z){
    const fb=Z.fb, s=Z.s, p=Z.punkte;
    const stand=p[0]===p[1]?"Gleichstand "+p[0]+":"+p[1]:(p[0]>p[1]?fbRgKurz(0):fbRgKurz(1))+" führt "+Math.max(...p)+":"+Math.min(...p);
    const abwehr=Z.e.typ==="fg"||Z.e.typ==="punt"?"":" · Abwehr: "+(s.formDef==="nickel"?"Passschutz (zwei Mann tief)":"gegen den Lauf (vorn dicht)");
    return {kopf:VEREIN[fb.side].name+" am Ball · "+fb.down+". Versuch, noch "+fbRgZuGo(fb.toGo),
      mitte:"Ansage: "+(FB_RG_ANSAGE[s.spielTyp]||s.spielTyp)+abwehr, unten:fbRgSpot(fb.spot)+" · "+stand};
  }
  // DER GRUND, DER DEN AUSSCHLAG GAB -- nur aus Groessen, die in die Aufloesung des Zuges eingehen (resolveLaufNfl/resolvePassNfl, 33-02):
  // Linienduelle (hier die exakten Zaehler dieses Zuges) und die Werte-Vergleiche Passgenauigkeit / Fangsicherheit / Deckung / Laufkraft /
  // Tackle-Staerke. Spricht kein Vergleich fuer den Ausgang, sagt die Zeile genau das (es war der Wurf der Wuerfel), statt etwas zu erfinden.
  function fbRgGrund(Z){
    const e=Z.e, L=Z.linie||{w:0,v:0}, n=(u)=>u?u.n:"", w=(u,k)=>u&&u[k]||0;
    const paare=L.w+L.v, lineWeg=paare&&L.v>L.w, lineHaelt=paare&&L.w>L.v;
    if(e.typ==="lauf"){
      const gut=(e.yards||0)>=4, st=w(e.spieler,"LAUFKRAFT")-w(e.erstTackler||e.verteidiger,"ABWEHR_LAUF");
      if(e.gebrochen)return n(e.spieler)+" ist kräftiger als der Griff";
      if(gut)return lineHaelt?"Die Blocker machen die Lücke frei":st>0?n(e.spieler)+" ist stärker als "+n(e.verteidiger):"Trotz voller Abwehr durchgekommen";
      return lineWeg?"Die Abwehr macht vorn dicht":st<0?n(e.verteidiger)+" ist stärker":"Kein Platz zum Laufen";
    }
    if(e.typ==="sack")return lineWeg?"Die Blocker halten nicht":n(e.verteidiger)+" setzt sich allein durch";
    if(e.typ==="fumble"){
      if(e.sackFumble)return w(e.verteidiger,"ABWEHR_PASS")>w(e.spieler,"BALLSICHERHEIT")?"Der Zugriff ist härter als sein Griff":"Pech: der Ball rutscht weg";
      return w(e.verteidiger,"ABWEHR_LAUF")>w(e.spieler,"BALLSICHERHEIT")?"Der Tackle ist härter als sein Griff":"Pech: der Ball rutscht weg";
    }
    const passer=e.fangFumble?e.passer:e.spieler, deck=e.typ==="komplett"?e.deckung:e.verteidiger;
    if(e.typ==="interception")return w(deck,"ABWEHR_PASS")>w(passer,"PASSGENAUIGKEIT")?n(deck)+" liest den Wurf":lineWeg?"Wurf unter Druck":"Ein seltener Fehlwurf";
    const fang=w(e.receiver,"BALLSICHERHEIT")-w(deck,"ABWEHR_PASS");
    if(e.typ==="incomplete")return lineWeg?"Der Druck stört den Wurf":fang<0?n(deck)+" deckt zu eng":"Der Wurf kommt nicht an";
    const vor=lineWeg?"Trotz Druck: ":"";
    if(fang>0)return vor+n(e.receiver)+" fängt sicherer, als "+n(deck)+" deckt";
    if(w(passer,"PASSGENAUIGKEIT")>w(deck,"ABWEHR_PASS"))return vor+n(passer)+" wirft genau";
    if(lineHaelt)return "Die Blocker geben Zeit zum Werfen";
    return vor+"Schwerer Ball, trotzdem gefangen";
  }
  function fbRgNachText(Z){
    const e=Z.e, fb=Z.fb, y=e.yards||0, n=(u)=>u?u.n:"";
    const td=(e.typ==="lauf"||e.typ==="komplett")&&fb.spot-y<=0;
    const grund=fbRgGrund(Z);
    const weiter=td?"Sechs Punkte!":y>=fb.toGo?"Neuer 1. Versuch.":fb.down>=fb.max?"Vierter Versuch gescheitert: Ball weg.":"Noch "+fbRgZuGo(fb.toGo-y)+".";
    const yt=(y>0?"+":"")+y+" Yards";
    if(e.typ==="komplett")return {kopf:td?"TOUCHDOWN!":"Pass kommt an: "+yt, mitte:e.verteidiger===e.deckung&&!td?n(e.receiver)+" fängt, "+n(e.verteidiger)+" stoppt ihn":n(e.receiver)+" fängt vor "+n(e.deckung)+(td?"":", "+n(e.verteidiger)+" stoppt ihn"), unten:grund+" · "+weiter, farbe:td||y>=fb.toGo?"#7fe08a":"#ffd23a"};
    if(e.typ==="incomplete")return {kopf:"Pass unvollständig", mitte:n(e.verteidiger)+" deckt "+n(e.receiver)+", der Ball fällt zu Boden", unten:grund+(fb.down>=fb.max?" · Ball weg.":" · Noch "+fbRgZuGo(fb.toGo)+"."), farbe:"#ff9a6a"};
    if(e.typ==="interception")return {kopf:"ABGEFANGEN!", mitte:n(e.verteidiger)+" ist vor "+n(e.receiver)+" am Ball und fängt den Wurf von "+n(e.spieler)+" ab", unten:grund+" · Ballwechsel", farbe:"#ff6a6a"};
    if(e.typ==="sack")return {kopf:"SACK: "+yt, mitte:n(e.verteidiger)+" holt "+n(e.spieler)+" noch vor dem Wurf", unten:grund+" · "+weiter, farbe:"#ff6a6a"};
    if(e.typ==="fumble")return {kopf:"BALL VERLOREN!", mitte:n(e.spieler)+" lässt ihn fallen, als "+n(e.verteidiger)+" zupackt", unten:grund, farbe:"#ff6a6a"};
    if(e.typ==="lauf")return {kopf:td?"TOUCHDOWN!":"Lauf: "+yt, mitte:e.gebrochen?n(e.spieler)+" reißt sich von "+n(e.erstTackler)+" los"+(td?"":", dann holt ihn "+n(e.verteidiger)):n(e.spieler)+(td?" läuft durch bis in die Endzone":" wird von "+n(e.verteidiger)+" gestoppt"), unten:grund+" · "+weiter, farbe:td||y>=fb.toGo?"#7fe08a":"#ffd23a"};
    if(e.typ==="fg")return {kopf:e.erfolg?"FIELD GOAL: 3 Punkte":"Field Goal verschossen", mitte:"Schuss aus "+Math.round(e.distanz)+" Yards", unten:e.erfolg?"Zwischen die Stangen.":"Ball wechselt die Seite.", farbe:e.erfolg?"#7fe08a":"#ff9a6a"};
    return {kopf:"Punt: "+y+" Yards", mitte:fbRgKurz(fb.side)+" gibt den Ball weit zurück", unten:"Ballwechsel", farbe:"#ffd23a"};
  }
  function fbRgTafel(y,t,farbe,breit){
    ctx.save(); ctx.textBaseline="middle"; ctx.textAlign="center";
    ctx.font="800 22px 'RaniraSeason',Georgia,serif"; let w=ctx.measureText(t.kopf).width;
    ctx.font="700 16px 'Barlow Condensed',sans-serif"; w=Math.max(w,ctx.measureText(t.mitte).width,ctx.measureText(t.unten).width)+36;
    w=Math.min(W-20,Math.max(w,breit||0));
    const x=W/2-w/2;
    ctx.fillStyle="rgba(8,11,17,.88)"; ctx.fillRect(x,y,w,74); ctx.fillStyle=farbe; ctx.fillRect(x,y,w,3);
    ctx.fillStyle=farbe; ctx.font="800 22px 'RaniraSeason',Georgia,serif"; ctx.fillText(t.kopf,W/2,y+19,w-16);
    ctx.fillStyle="#f4f1e8"; ctx.font="700 16px 'Barlow Condensed',sans-serif"; ctx.fillText(t.mitte,W/2,y+43,w-16);
    ctx.fillStyle="#b9c2d4"; ctx.fillText(t.unten,W/2,y+62,w-16);
    ctx.restore();
  }
  // Schild frei setzen: unter der Figur, sonst darueber, rechts oder links -- dort, wo keine andere Figur und kein anderes Schild steht.
  function fbRgName(kr,punkte,u,farbe,vorsatz,belegt){
    const q=punkte.find(o=>o.u===u); if(!q)return;
    ctx.save(); ctx.font="800 15px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const text=(vorsatz||"")+u.n, w=ctx.measureText(text).width+12, f=kr.fig;
    const orte=[[0,38],[0,62],[0,-92],[w/2+30,-20],[-w/2-30,-20],[w/2+30,38],[-w/2-30,38],[0,-116]].map(([dx,dy])=>[q.px+dx*(Math.abs(dx)>0?1:f),q.py+dy*f]);
    const frei=([x,y])=>x-w/2>4&&x+w/2<W-4&&y>14&&y<H-70
      &&!punkte.some(o=>Math.abs(o.px-x)<w/2+18*f&&y+10>o.py-72*f&&y-10<o.py+28*f)
      &&!(belegt||[]).some(o=>Math.abs(o.x-x)<(o.w+w)/2+4&&Math.abs(o.y-y)<22);
    const [x,y]=orte.find(frei)||orte[0];
    if(belegt)belegt.push({x,y,w});
    ctx.fillStyle="rgba(8,11,17,.88)"; ctx.fillRect(x-w/2,y-10,w,20); ctx.fillStyle=farbe; ctx.fillRect(x-w/2,y-10,w,2); ctx.fillText(text,x,y);
    ctx.restore();
  }
  // Laufweg vor dem Snap: gestrichelt, vom Empfaenger bzw. Laeufer.
  function fbRgLinie(kr,Z){
    const u=Z.ball.wurf?Z.ball.fang||Z.ereig[0]&&Z.ereig[0].u:Z.traeger;
    const wer=Z.ball.wurf?[Z.e.fangFumble?Z.e.spieler:Z.e.receiver]:[Z.e.typ==="sack"||Z.e.sackFumble?null:u];
    if(Z.e.typ==="fg"||Z.e.typ==="punt")return;
    for(const w of wer){
      if(!w)continue; const weg=Z.wege.get(w), bis=Z.ball.wurf?0.74:0.92;
      ctx.save(); ctx.strokeStyle="#ffd23a"; ctx.lineWidth=3.2; ctx.setLineDash([10,7]); ctx.beginPath();
      let letzt=null;
      for(let i=0;i<=16;i++){ const o=weg(bis*i/16), p=kernPunkt(kr,o.x,o.y); i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); letzt=p; }
      ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle="#ffd23a"; ctx.beginPath(); ctx.arc(letzt[0],letzt[1],6,0,6.3); ctx.fill(); ctx.restore();
    }
  }
  function fbRgMarken(kr,punkte,schilder){
    const Z=fbRgSzene(); if(!Z)return false;
    // Die App haelt "On Fire"/"Laeuft nicht" zurueck, solange eine Szene laeuft (sie lagen ueber der Ansage-Karte). draw() loescht die Marke je Bild.
    if(cv.dataset)cv.dataset.duellTafel="1";
    const p=fbRgP(Z), farbe=css(Z.fb.side?"--away":"--home");
    if(Z.t<Z.vor){
      fbRgLinie(kr,Z);
      if(Z.e.typ!=="fg"&&Z.e.typ!=="punt"){
        const belegt=(schilder||[]).slice(); fbRgName(kr,punkte,Z.passer||Z.traeger,"#ffd23a",Z.passer?"Wirft: ":"Läuft: ",belegt);
        const ziel=Z.e.fangFumble?Z.e.spieler:Z.e.receiver; if(Z.passer&&ziel&&ziel!==Z.passer&&Z.e.typ!=="sack"&&!Z.e.sackFumble)fbRgName(kr,punkte,ziel,"#ffd23a","Ziel: ",belegt);
      }
      { const h=document.getElementById("hudEinblender"); if(h&&!h.hidden)h.hidden=true; }
      fbRgTafel(8,fbRgVorText(Z),"#ffd23a",420);
      if(Z.luecke){ ctx.save(); ctx.font="700 16px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
        const w=ctx.measureText(Z.luecke).width+28; ctx.fillStyle="rgba(30,38,56,.92)"; ctx.fillRect(W/2-w/2,86,w,26); ctx.fillStyle="#dfe6f5"; ctx.fillText(Z.luecke,W/2,99); ctx.restore(); }
    } else {
      // Ballfuehrer mit vollem Namen
      const b=fbRgBall(), wer=b&&b.traeger!=null?FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===b.traeger):null;
      if(wer&&Z.t<Z.vor+Z.spiel)fbRgName(kr,punkte,wer,"#ffd23a");
      for(const k of Z.ereig){
        const seit=(p-k.p)*Z.spiel; if(p<k.p||seit>0.9)continue;
        const wort={tackle:"GESTOPPT!",sack:"SACK!",fumble:"BALL VERLOREN!",bruch:"LOSGERISSEN!",fang:"GEFANGEN",faellt:"NICHT GEFANGEN",interception:"ABGEFANGEN!",gut:"DURCH!",daneben:"DANEBEN",punt:"PUNT"}[k.art];
        const q=punkte.find(o=>o.u===k.u), o=q?[q.px,q.py]:k.ort?kernPunkt(kr,k.ort.x,k.ort.y):null;
        if(!wort||!o)continue;
        klangKontakt(k); // Aufprall-Ton je Ereignis einmal (61-50)
        if(k.art==="tackle"||k.art==="sack"||k.art==="bruch"){
          const v=punkte.find(x=>x.u===k.v);
          if(q&&v){ const mx=(q.px+v.px)/2, my=(q.py+v.py)/2, r=Math.min(1,seit/0.35);
            ctx.fillStyle="rgba(214,196,150,"+(0.55*(1-r*0.8)).toFixed(2)+")";
            for(let i=0;i<8;i++){ const w=i*0.8; ctx.beginPath(); ctx.arc(mx+Math.cos(w)*(10+24*r),my-4+Math.sin(w)*(5+10*r),4+3*r,0,6.3); ctx.fill(); } }
        }
        fbIsoWort(o[0],o[1]-(k.art==="bruch"?40:112)*kr.fig,wort,k.art==="tackle"||k.art==="fang"?"#fff1d0":"#ffd23a");
      }
      if(Z.t>=Z.vor+Z.spiel){ const t=fbRgNachText(Z); fbRgTafel(H-136,t,t.farbe,420); }
      else if(Z.t<Z.vor+1.0){ ctx.save(); ctx.font="800 20px 'RaniraSeason',Georgia,serif"; ctx.textAlign="center"; ctx.textBaseline="middle"; 
        const t=VEREIN[Z.fb.side].name+": "+(FB_RG_ANSAGE[Z.s.spielTyp]||""); const w=ctx.measureText(t).width+28; ctx.fillStyle="rgba(8,11,17,.86)"; ctx.fillRect(W/2-w/2,8,w,32); ctx.fillStyle=farbe; ctx.fillRect(W/2-w/2,37,w,3); ctx.fillStyle="#f4f1e8"; ctx.fillText(t,W/2,23); ctx.restore(); }
    }
    if(fbRg.schnitt>0){ ctx.save(); ctx.fillStyle="rgba(6,8,14,"+(FB_RG.blendeStark*Math.min(1,fbRg.schnitt/FB_RG.blende)).toFixed(2)+")"; ctx.fillRect(0,0,W,H); ctx.restore(); }
    return true;
  }
  // Pruef- und Aufnahmehilfe (reine Anzeige): ein Anzeigebild weiter, wie loop() es taete.
  if(typeof window!=="undefined"){
    let fbRgAcc=0;
    window.__fbRegie={
      bild:(dt)=>{
        if(!done&&!spielpauseHaelt()){ fbRgAcc=fbRegieTakt(fbRgAcc+dt,dt); while(fbRgAcc>=1/60){ anzeigeSechzigstel(zeitFaktor()); stepFloats(); fbRgAcc-=1/60; } }
        vpSichtbarBis=0; updateHudFeldspiel(); renderWertungTabelle(); draw();
        return {t:+fsT.toFixed(2), uhr:+fbRgUhr().toFixed(2), szene:!!fbRgSzene(), punkte:[...fsPunkte], done};
      },
      stand:()=>fbRg?{gezeigtS:fbRg.gezeigtS, uhr:fbRg.uhr, log:fbRg.log, gesehen:[...fbRg.gesehen].map(u=>u.n)}:null
    };
  }
  // </hash-aus>
