  // <hash-aus> FOOTBALL ISO (22.12.): Football auf der Feld-Iso-Buehne (61-30) nach Mockup football-varianten-15-12 (Format A); reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== FOOTBALL IN DER RAUTE: STADION, FELD, TORPFOSTEN, BALL, SCHIEDSRICHTER ==================================================
  // Gezeigt wird nur, was der Motor rechnet: Aufstellung und Wege (FSTEAM), Ball (fsBall, fsLive.snap/kickoff), Anspiellinie und erstes Down
  // (fsLive.football), Schiedsrichter (fsSchiri). Der Goal-Line-Stand (32-03) zeichnet weiter selbst. Schalter und Rueckweg: s. 61-30.
  const FB_ISO_BILDER={rasen:null,stein:null,zuschauer:null};
  function fbIsoBilder(){
    if(!FB_ISO_BILDER.rasen){
      FB_ISO_BILDER.rasen=feldIsoBild("/sprites/arena/boden_wiese.png");
      FB_ISO_BILDER.stein=feldIsoBild("/sprites/arena/boden_stein.png");
      FB_ISO_BILDER.zuschauer=feldIsoBild("/sprites/welten/zf-requisiten/wuestenpfad/zuschauer.png");
    }
    return FB_ISO_BILDER;
  }
  const fbIsoYardPx=()=>{ const F=FIELD(); return (F.spielfeldR-F.spielfeldL)/100; };
  // Punkt in der Hoehe h (Yards) ueber dem Boden
  function fbIsoHoch(kr,x,y,h){ const p=kernPunkt(kr,x,y); p[1]-=(h||0)*kr.T; return p; }
  function fbIsoFlaeche(kr,punkte,farbe){
    ctx.beginPath(); punkte.forEach((q,i)=>{ const p=fbIsoHoch(kr,q[0],q[1],q[2]); i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]); });
    ctx.closePath(); ctx.fillStyle=farbe; ctx.fill();
  }

  // ---- Hinter dem Feld: Tribuene an der fernen Seitenlinie (Publikum), Wand hinter der Heim-Endzone --------------------------
  function fbIsoHintergrund(kr){
    const F=FIELD(), B=fbIsoBilder(), x0=F.l-70, x1=F.r+70, vorn=F.o-34, reihe=18, stufe=1.0, zu=feldIsoDa(B.zuschauer)?B.zuschauer:null;
    // Wand hinter der Heim-Endzone
    fbIsoFlaeche(kr,[[x0,vorn,0],[x0,F.u+30,0],[x0,F.u+30,3.6],[x0,vorn,3.6]],"#2b2622");
    fbIsoFlaeche(kr,[[x0,vorn,3.6],[x0,F.u+30,3.6],[x0,F.u+30,4.0],[x0,vorn,4.0]],"#4a3c30");
    for(let y=F.o+20;y<F.u;y+=110)fbIsoFlaeche(kr,[[x0,y,3.4],[x0,y+40,3.4],[x0,y+40,1.2],[x0,y+20,0.7],[x0,y,1.2]],css("--home"));
    // Tribuene: von hinten nach vorn, jede Reihe mit ihrem Publikum davor
    for(let k=4;k>=0;k--){
      const ya=vorn-k*reihe, yb=ya-reihe, h0=k*stufe, h1=(k+1)*stufe;
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],k%2?"#4d5362":"#474d5b");
      fbIsoFlaeche(kr,[[x0,ya,h1],[x1,ya,h1],[x1,ya,h0],[x0,ya,h0]],"#2a2f3a");
      if(!zu)continue;
      const bw=zu.naturalWidth*0.62*kr.fig, bh=zu.naturalHeight*0.62*kr.fig;
      for(let i=0,x=x0+10+(k%2)*11;x<x1-10;i++,x+=22){
        const z=kernHash(i,k,31); if(z<0.14)continue;
        const p=fbIsoHoch(kr,x+z*6,ya-reihe*0.45,h1); if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+60)continue;
        const sitz=Math.sin(fsT*(3+z*3)+x)>0.93?3:0;   // Schmuck: hin und wieder springt jemand auf
        ctx.drawImage(zu,p[0]-bw/2,p[1]-bh+4-sitz,bw,bh);
      }
      // hintere Reihen dunkler
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],"rgba(6,8,14,"+(0.08*k).toFixed(2)+")");
    }
    // Bande vor der ersten Reihe in den Teamfarben
    fbIsoFlaeche(kr,[[x0,vorn+6,0],[x1,vorn+6,0],[x1,vorn+6,0.9],[x0,vorn+6,0.9]],"#1c2230");
    for(let i=0,x=x0+20;x<x1-90;i++,x+=110){
      ctx.globalAlpha=0.62; fbIsoFlaeche(kr,[[x,vorn+6,0.18],[x+80,vorn+6,0.18],[x+80,vorn+6,0.72],[x,vorn+6,0.72]],css(i%2?"--away":"--home")); ctx.globalAlpha=1;
    }
  }

  // ---- Boden, in Leinwandpunkten gemalt (die Boden-Matrix legt ihn in die Raute) -------------------------------------------
  let fbIsoLinien=new WeakMap();   // Spielzug -> {los,fd}: die Linien bleiben liegen, bis die naechste Aufstellung steht
  function fbIsoBoden(oc){
    const F=FIELD(), B=fbIsoBilder(), yd=fbIsoYardPx(), h=F.u-F.o;
    oc.save();
    oc.imageSmoothingEnabled=false;
    // Auslauf rund um das Feld
    oc.fillStyle="#2c4320"; oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100);
    if(feldIsoDa(B.rasen)){ oc.fillStyle=oc.createPattern(B.rasen,"repeat"); oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100); }
    oc.fillStyle="rgba(10,14,4,.42)"; oc.fillRect(F.l-70,F.o-34,F.r-F.l+140,h+100);
    // Spielflaeche mit Maehstreifen alle 5 Yards
    if(feldIsoDa(B.rasen)){ oc.fillStyle=oc.createPattern(B.rasen,"repeat"); oc.fillRect(F.l,F.o,F.r-F.l,h); }
    else { oc.fillStyle="#3e6a2c"; oc.fillRect(F.l,F.o,F.r-F.l,h); }
    for(let i=0;i<20;i++){ oc.fillStyle=i%2?"rgba(235,255,200,.07)":"rgba(0,20,0,.13)"; oc.fillRect(F.spielfeldL+i*5*yd,F.o,5*yd,h); }
    // Endzonen in Teamfarbe mit Vereinsnamen (links Heim, rechts Gast)
    for(const [x0,x1,seite] of [[F.l,F.spielfeldL,0],[F.spielfeldR,F.r,1]]){
      oc.globalAlpha=0.55; oc.fillStyle=css(seite?"--away":"--home"); oc.fillRect(x0,F.o,x1-x0,h); oc.globalAlpha=1;
      const name=String(VEREIN[seite].name||"").toUpperCase();
      oc.save(); oc.translate((x0+x1)/2,(F.o+F.u)/2); oc.rotate(seite?Math.PI/2:-Math.PI/2);
      let gr=44; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif";
      const breit=oc.measureText(name).width; if(breit>h-30){ gr=gr*(h-30)/breit; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif"; }
      oc.fillStyle="rgba(255,255,255,.72)"; oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(name,0,0); oc.restore();
    }
    // Yard-Linien alle 5 Yards, Hashmarks jedes Yard
    oc.strokeStyle="rgba(250,250,245,.78)"; oc.lineWidth=1.3; oc.beginPath();
    for(let i=1;i<20;i++){ const x=F.spielfeldL+i*5*yd; oc.moveTo(x,F.o); oc.lineTo(x,F.u); }
    for(let i=1;i<100;i++){
      if(i%5===0)continue; const x=F.spielfeldL+i*yd;
      for(const y of [F.o+6,H/2-42,H/2+42,F.u-6]){ oc.moveTo(x,y-5); oc.lineTo(x,y+5); }
    }
    oc.stroke();
    // Zahlen alle 10 Yards, an beiden Seitenlinien
    oc.fillStyle="rgba(255,255,255,.72)"; oc.font="700 30px 'Barlow Condensed',sans-serif"; oc.textAlign="center"; oc.textBaseline="middle";
    for(let i=1;i<10;i++){
      const x=F.spielfeldL+i*10*yd, wert=String(i<=5?i*10:100-i*10);
      oc.fillText(wert,x,F.o+42); oc.fillText(wert,x,F.u-42);
    }
    // Aussenlinien und Torlinien
    oc.strokeStyle="rgba(250,250,245,.95)"; oc.lineWidth=3; oc.strokeRect(F.l,F.o,F.r-F.l,h);
    oc.lineWidth=3.4; oc.beginPath(); oc.moveTo(F.spielfeldL,F.o); oc.lineTo(F.spielfeldL,F.u); oc.moveTo(F.spielfeldR,F.o); oc.lineTo(F.spielfeldR,F.u); oc.stroke();
    // Anspiellinie (blau) und erstes Down (gelb) wie im Fernsehen
    const s=fsLive&&fsLive.phase==="snap"?fsLive.snap:null, fb=fsLive&&fsLive.football;
    if(s){
      let l=fbIsoLinien.get(s);
      if(!l&&fb){ l={los:s.losX,fd:fb.toGo<fb.spot?fkLosX(fb.side,fb.spot-fb.toGo):null}; fbIsoLinien.set(s,l); }
      if(l){
        const strich=(x,farbe)=>{ oc.strokeStyle=farbe; oc.lineWidth=3.6; oc.beginPath(); oc.moveTo(x,F.o); oc.lineTo(x,F.u); oc.stroke(); };
        strich(l.los,"#3a8cff"); if(l.fd!=null)strich(l.fd,"#ffd23a");
      }
    }
    oc.restore();
  }

  // ---- Torpfosten hinter den Endzonen, Schiedsrichter --------------------------------------------------------------------
  function fbIsoPfosten(kr,x){
    const yd=fbIsoYardPx(), halb=3.1/kr.my;
    const fuss=fbIsoHoch(kr,x,H/2,0), mitte=fbIsoHoch(kr,x,H/2,3.0), a=fbIsoHoch(kr,x,H/2-halb,3.0), b=fbIsoHoch(kr,x,H/2+halb,3.0),
      a1=fbIsoHoch(kr,x,H/2-halb,8.0), b1=fbIsoHoch(kr,x,H/2+halb,8.0);
    ctx.save(); ctx.lineCap="round"; ctx.lineJoin="round";
    for(const [farbe,breite] of [["rgba(30,20,4,.75)",kr.T*0.22+2],["#f0c35a",kr.T*0.14+1]]){
      ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath();
      ctx.moveTo(fuss[0],fuss[1]); ctx.lineTo(mitte[0],mitte[1]); ctx.moveTo(a1[0],a1[1]); ctx.lineTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(b1[0],b1[1]); ctx.stroke();
    }
    ctx.restore();
  }
  const fbIsoSchiriFigur={n:null,id:0,side:0,hp:1,x:0,y:0,vx:0,vy:0,lunge:0,vizArt:null,vizArtProg:0};
  function fbIsoDinge(kr){
    const F=FIELD(), liste=[];
    for(const x of [F.l,F.r])liste.push({t:kernPunkt(kr,x,H/2)[1],zeichne:()=>fbIsoPfosten(kr,x)});
    const s=fsSchiri;
    if(s){
      const u=fbIsoSchiriFigur; u.n=SCHIRI_FIGUR; u.x=s.x; u.y=s.y;
      u.vizArt=s.pfiffT>0?"pfiff":null; u.vizArtProg=s.pfiffT>0?Math.min(1,(1-s.pfiffT/PFIFF_DAUER)/0.35):0;
      const p=kernPunkt(kr,s.x,s.y);
      liste.push({t:p[1],zeichne:()=>{ feldIsoSchatten(p[0],p[1],12*kr.fig); feldIsoFigur(kr,u,p[0],p[1]); }});
    }
    return liste;
  }

  // ---- Ball: Bodenpunkt und Hoehe aus demselben Zug, den die alte Ansicht zeichnet ------------------------------------------
  function fbIsoBallLage(){
    if(!fsBall.sichtbar)return null;
    const tr=fsBall.traegerId!=null?FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===fsBall.traegerId):null;
    if(tr)return {x:tr.x,y:tr.y,h:1.3};
    const s=fsLive&&fsLive.phase==="snap"?fsLive.snap:null, k=fsLive&&fsLive.phase==="kickoff"?fsLive.kickoff:null;
    if(k&&k.stufe==="flug")return {x:fsBall.x,y:H/2,h:Math.max(0,(H/2-fsBall.y)/10)};
    if(s&&s.stufe!=="formation"){
      // Flug: die Rechnung legt die Hoehe als Versatz nach oben in fsBall.y ab; hier wird beides wieder getrennt.
      const start=s.vizSnapY+(s.spielTyp==="screen"?-26:0);
      const phase=s.stufe==="zug"?Math.min(1,s.t/(FK_ZUG_DAUER[s.spielTyp]||1)):1;
      const kick=s.spielTyp==="fg"||s.spielTyp==="punt";
      return {x:fsBall.x,y:kick?start:start+(H/2-start)*phase,h:Math.max(0,(start-fsBall.y)/(kick?10:14))};
    }
    return {x:fsBall.x,y:fsBall.y,h:0};
  }
  function fbIsoBall(kr){
    const b=fbIsoBallLage(); if(!b)return null;
    return {x:b.x,y:b.y,h:b.h,t:kernPunkt(kr,b.x,b.y)[1]+0.5,zeichne:(kr2,px,py,getragen)=>{
      const g=1.15*kr2.fig, hoch=getragen?28*kr2.fig:6+b.h*kr2.T;
      ctx.save();
      if(!getragen)feldIsoSchatten(px,py,6*g);
      ctx.translate(px,py-hoch);
      if(fkDa("ball_football")){ ctx.rotate(b.h>0.4?fsT*9:0.6); ctx.drawImage(fkBild.ball_football,-7*g,-8*g,14*g,16*g); }
      else { ctx.fillStyle="#7a4a26"; ctx.beginPath(); ctx.ellipse(0,0,8*g,5*g,-0.5,0,6.3); ctx.fill(); }
      ctx.restore();
    }};
  }

  // ---- Kamera: die Anspiellinie vor dem Snap, danach der Ball ----------------------------------------------------------------
  function fbIsoZiel(){
    // Schwerpunkt der Mannschaften, leicht zur fernen Seitenlinie versetzt (Tribuene bleibt im Bild)
    const alle=FSTEAM[0].concat(FSTEAM[1]);
    const my=alle.length?alle.reduce((a,u)=>a+u.y,0)/alle.length:H/2, versatz=-22;
    if(!fsLive||done||fsLive.phase==="viertelpause")return {x:W/2,y:my+versatz};
    if(fsLive.phase==="snap"&&fsLive.snap&&fsLive.snap.stufe==="formation")return {x:fsLive.snap.losX,y:my+versatz};
    const b=fbIsoBallLage();
    return b?{x:b.x,y:my+(b.y-my)*0.4+versatz}:{x:W/2,y:my+versatz};
  }
  feldIsoAnmelden("football",{
    T:27, fig:1.2, bildMitte:0.56, daempfung:5, abstand:36, versatz:26,
    mass:()=>({mx:1/fbIsoYardPx(), my:53.3/(H-100)}),
    ziel:fbIsoZiel,
    grenzen:()=>{ const F=FIELD(); return {x0:F.l+120,x1:F.r-120,y0:H/2-90,y1:H/2+30}; },
    hintergrund:fbIsoHintergrund, boden:fbIsoBoden, dinge:fbIsoDinge, ball:fbIsoBall
  });
  // </hash-aus>
