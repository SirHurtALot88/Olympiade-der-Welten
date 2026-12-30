  // <hash-aus> FOOTBALL GOAL LINE ISO (23.12.): der Goal-Line-Stand auf der Feld-Iso-Buehne (61-30); reine Anzeige aus GF (32-03), kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== GOAL LINE IN DER RAUTE: TORRAUM, TORLINIE, LINIENDUELLE, TACKLE ==========================================================
  // Gezeigt wird nur, was der Motor vorab gerechnet hat: Wege und Rollen je Versuch (GF, gfFigurenSetzen), Ergebnis (td, yard, bisse). Die Buehne
  // rechnet in denselben Leinwandpunkten wie 32-03: ein Yard laengs = GF_YPX() Punkte, quer GFI_QUER Punkte. Stadion und Publikum teilt sie mit
  // dem Football-Feld (61-31). Rueckweg wie 61-30: ?feldiso=0.
  const GFI_QUER=26;          // Leinwandpunkte je Yard quer zum Feld
  const GFI_HALB=6.5;         // halbe Feldbreite im Bild (Yards)
  const GFI_ENDE=5;           // Tiefe der gezeigten Endzone (Yards)
  const GFI_PAAR=66;          // gezeigter Abstand: Verteidiger im Kontakt je so weit nach hinten, Angreifer nach vorn (rund 1 m zwischen beiden)
  const gfiY0=()=>H*0.52;     // Feldmitte quer (Mitte der Lanes von 32-03)
  const gfiX=(yd)=>GF_XG()+yd*GF_YPX(), gfiY=(q)=>gfiY0()+q*GFI_QUER;   // Yards (ab Torlinie, ab Mitte) -> Leinwandpunkt
  const gfiLaeufer=(v)=>v.O[v.c];
  // Der Kontaktversatz waechst beim Snap an und klingt im naechsten Aufstellen ab (sonst spraengen die Figuren).
  function gfiVersatz(u,v,staerke){
    const r=v&&v.rolle&&v.rolle.get(u); if(!r||staerke<=0)return 0;
    if(r.art!=="block"&&r.art!=="tackler")return 0;
    return (u.side===v.seite?-1:1)*GFI_PAAR*staerke;
  }
  function gfiStellung(u){
    const vmZ=fbVmSzene(); if(vmZ)return vmZ.u===u?null:fbVmStellung(u);   // 33-06
    const v=gfVersuchJetzt(fsT); if(!v||fbVmRaus(u))return null;
    let dx=fsT<v.tSnap?0:gfiVersatz(u,v,hsKl((fsT-v.tSnap)/GF_ZEIG.prall,0,1));
    const pv=v.vorher;
    if(pv&&fsT<pv.tFertig+0.5)dx+=gfiVersatz(u,pv,1-hsKl((fsT-pv.tFertig)/0.5,0,1));
    return dx?{x:u.x+dx,y:u.y}:null;
  }
  const gfiOrt=(u)=>gfiStellung(u)||{x:u.x,y:u.y};
  // Blick: stehend zum Gegner (Angriff immer zur Torlinie).
  function gfiBlick(u){
    const v=gfVersuchJetzt(fsT), vor=v?(u.side===v.seite):u.side===0;
    return {x:u.x+(vor?200:-200),y:u.y};
  }
  // Im Kontakt schaut jeder sein Gegenueber an, auch wenn er gerade zurueckgeschoben wird.
  function gfiBlickFest(u){
    const v=gfVersuchJetzt(fsT); if(!v||fsT<v.tSnap)return null;
    const r=v.rolle&&v.rolle.get(u); if(!r)return null;
    if(r.art==="block"&&fsT<=r.t1)return gfiBlick(u);
    if(r.art==="tackler"&&fsT>=r.tK-0.35){ const c=gfiLaeufer(v); return {x:c.x,y:c.y}; }
    if(r.art==="laeufer"&&fsT>=r.tK&&!r.td)return {x:v.T.x,y:v.T.y};
    return null;
  }
  // Das Paar des Tackles liegt obenauf, damit es nie hinter der Linie verschwindet.
  function gfiVorn(u){
    const v=gfVersuchJetzt(fsT);
    return !!(v&&fsT>=v.tK-0.35&&(u===gfiLaeufer(v)||u===v.T));
  }
  // Kippen (Tackle, zurueckgeworfen, liegen) um die Fuesse, Winkel aus 32-03.
  function gfiFigur(kr,u,px,py,zeichnen){
    let w=GF_KIPPE.get(u)||0;
    { const z=fbVmSzene(); if(z&&z.u===u)w=-fbVmKipp(z)*GF_ZEIG.liegt; else if(fbVmRaus(u)&&fsT>=fbVm.je.get(u).seit)w=-GF_ZEIG.liegt; }   // 33-06
    if(w){ ctx.translate(px,py-6); ctx.rotate(w); ctx.translate(-px,-(py-6)); }
    PIXEL_NUR_SCHUBSEN=true;   // Blocken und Tackeln ohne Geschoss
    try{ zeichnen(); }finally{ PIXEL_NUR_SCHUBSEN=false; }
  }

  // ---- Kamera: der ganze Versuch samt Torlinie; beim Tackle kurz nah auf Laeufer und Tackler -----------------------------------------
  function gfiPassen(){
    const vmF=fbVmFokus(); if(vmF)return vmF;   // 33-06
    const v=gfVersuchJetzt(fsT);
    if(v&&fsT>=v.tK-0.45&&fsT<v.tFertig-0.4){
      const c=gfiLaeufer(v), a=gfiOrt(c), b=gfiOrt(v.T);
      const nah=[[a.x,a.y],[b.x,b.y],[a.x-GF_YPX()*1.3,a.y],[b.x+GF_YPX()*1.3,b.y]];
      if(gfiX(0)-b.x<GF_YPX()*2.2)nah.push([gfiX(0),a.y]);
      return nah;
    }
    const punkte=FSTEAM[0].concat(FSTEAM[1]).map(u=>{ const p=gfiOrt(u); return [p.x,p.y]; });
    let y0=1e9, y1=-1e9; for(const p of punkte){ y0=Math.min(y0,p[1]); y1=Math.max(y1,p[1]); }
    punkte.push([gfiX(0),y0],[gfiX(0),y1],[gfiX(1.4),gfiY0()]);
    return punkte;
  }

  // ---- Hinter dem Feld: Tribuene an der fernen Seitenlinie, Wand weit hinter dem Angriff ----------------------------------------------
  function gfiHintergrund(kr){
    const x0=gfiX(-17), x1=gfiX(GFI_ENDE+5), vorn=gfiY(-GFI_HALB-1.2), reihe=GFI_QUER*1.1, stufe=0.55, fans=[fbIsoPublikum(css("--home")),fbIsoPublikum(css("--away"))];
    fbIsoFlaeche(kr,[[x0,vorn,0],[x0,gfiY(GFI_HALB+4),0],[x0,gfiY(GFI_HALB+4),2],[x0,vorn,2]],"#2b2622");
    fbIsoFlaeche(kr,[[x0,vorn,2],[x0,gfiY(GFI_HALB+4),2],[x0,gfiY(GFI_HALB+4),2.25],[x0,vorn,2.25]],"#4a3c30");
    for(let k=5;k>=0;k--){
      const ya=vorn-k*reihe, yb=ya-reihe, h0=k*stufe, h1=(k+1)*stufe;
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],k%2?"#4d5362":"#474d5b");
      fbIsoFlaeche(kr,[[x0,ya,h1],[x1,ya,h1],[x1,ya,h0],[x0,ya,h0]],"#2a2f3a");
      if(!fans[0]||!fans[1])continue;
      const bw=fans[0].width*0.66*kr.fig, bh=fans[0].height*0.66*kr.fig, step=GF_YPX()*0.62;
      for(let i=0,x=x0+step*(0.4+(k%2)*0.5);x<x1-20;i++,x+=step){
        const z=kernHash(i,k,77); if(z<0.12)continue;
        const p=fbIsoHoch(kr,x+z*14,ya-reihe*0.45,h1); if(p[0]<-60||p[0]>W+60||p[1]<-20||p[1]>H+90)continue;
        const sitz=Math.sin(fsT*(3+z*3)+i*7)>0.93?3:0;
        ctx.drawImage(fans[x<gfiX(-5)?0:1],p[0]-bw/2,p[1]-bh+4-sitz,bw,bh);
      }
      fbIsoFlaeche(kr,[[x0,yb,h1],[x1,yb,h1],[x1,ya,h1],[x0,ya,h1]],"rgba(6,8,14,"+(0.07*k).toFixed(2)+")");
    }
    fbIsoFlaeche(kr,[[x0,vorn+6,0],[x1,vorn+6,0],[x1,vorn+6,0.45],[x0,vorn+6,0.45]],"#1c2230");
    for(let i=0,x=x0+20;x<x1-180;i++,x+=GF_YPX()*2.4){
      ctx.globalAlpha=0.62; fbIsoFlaeche(kr,[[x,vorn+6,0.09],[x+GF_YPX()*1.7,vorn+6,0.09],[x+GF_YPX()*1.7,vorn+6,0.36],[x,vorn+6,0.36]],css(i%2?"--away":"--home")); ctx.globalAlpha=1;
    }
  }

  // ---- Boden: Rasen, Yard-Linien, Torlinie, Endzone der verteidigenden Seite ------------------------------------------------------------
  function gfiSeiteVon(v){ return v?v.seite:0; }
  function gfiName(seite){ return String((VEREIN[seite]&&VEREIN[seite].name)||(seite?"Gast":"Heim")); }
  function gfiBoden(oc){
    const v=gfVersuchJetzt(fsT), off=gfiSeiteVon(v), def=1-off, B=fbIsoBilder(), grund=feldIsoDa(B.rasen)?B.rasen:null;
    const Q=GFI_HALB, E=GFI_ENDE;
    oc.save();
    oc.translate(gfiX(0),gfiY0()); oc.scale(GF_YPX(),GFI_QUER);   // ab hier: Yards, Nullpunkt Torlinie Feldmitte
    oc.imageSmoothingEnabled=false;
    const muster=(x,y,w,h,dunkel)=>{
      if(grund){ oc.save(); oc.scale(1/40,1/40); oc.fillStyle=oc.createPattern(grund,"repeat"); oc.fillRect(x*40,y*40,w*40,h*40); oc.restore(); }
      else { oc.fillStyle="#3e6a2c"; oc.fillRect(x,y,w,h); }
      if(dunkel){ oc.fillStyle=dunkel; oc.fillRect(x,y,w,h); }
    };
    muster(-20,-Q-2,34,2*Q+12,"rgba(10,14,4,.45)");                 // Auslauf
    muster(-16,-Q,16+E,2*Q,null);                                   // Spielflaeche
    for(let i=1;i<=16;i++){ oc.fillStyle=i%2?"rgba(235,255,200,.07)":"rgba(0,20,0,.13)"; oc.fillRect(-i,-Q,1,2*Q); }
    // Endzone in der Farbe der Seite, die sie verteidigt, mit ihrem Namen
    oc.globalAlpha=0.55; oc.fillStyle=css(def?"--away":"--home"); oc.fillRect(0,-Q,E,2*Q); oc.globalAlpha=1;
    const linie=(x,dick,farbe)=>{ oc.fillStyle=farbe; oc.fillRect(x-dick/2,-Q,dick,2*Q); };
    for(let i=1;i<=15;i++)linie(-i,i%5?0.035:0.09,i%5?"rgba(250,250,245,.42)":"rgba(250,250,245,.8)");
    for(let i=1;i<15;i++)for(const y of [-2.2,2.2]){ oc.fillStyle="rgba(250,250,245,.55)"; oc.fillRect(-i+0.5-0.03,y-0.3,0.06,0.6); }
    linie(E,0.12,"#fff");
    oc.fillStyle="#fff"; oc.fillRect(-16,-Q-0.06,16+E,0.14); oc.fillRect(-16,Q-0.08,16+E,0.14);
    // Yard-Zahlen: Abstand zur Torlinie, an beiden Seiten
    const zahl=(text,x,y,px,farbe,winkel)=>{
      oc.save(); oc.translate(x,y); oc.rotate(winkel||0); oc.scale(1/60,1/60);
      oc.font=px; oc.fillStyle=farbe; oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(text,0,0); oc.restore();
    };
    for(const k of [1,2,3,4,5,10])for(const y of [-4.9,5.2])zahl(String(k),-k,y,"800 40px 'Barlow Condensed',sans-serif","rgba(255,255,255,.82)");
    // Name in der Endzone, laengs der Torlinie
    { const name=gfiName(def).toUpperCase();
      oc.save(); oc.translate(E*0.4,1.2); oc.rotate(-Math.PI/2); oc.scale(1/60,1/60);   // neben den Torpfosten, sie verdecken die Buchstaben nicht
      let gr=96; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif";
      const breit=oc.measureText(name).width, platz=330;          // rund 5,5 Yards quer
      if(breit>platz){ gr=gr*platz/breit; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif"; }
      oc.fillStyle="rgba(255,255,255,.78)"; oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(name,0,0); oc.restore(); }
    // Torlinie
    linie(0,0.2,"#ffffff");
    if(v){
      // Anspiellinie (blau) und der Rest bis zur Torlinie (gelbes Mass)
      linie(-v.rem,0.11,"rgba(70,150,255,.95)");
      const mass=gfRestLive(v,fsT);
      oc.fillStyle="rgba(255,210,58,.95)";
      if(mass>0){ oc.fillRect(-mass,3.55,mass,0.14); oc.fillRect(-mass-0.04,3.15,0.08,0.95); oc.fillRect(-0.04,3.15,0.08,0.95); }
    }
    oc.restore();
  }

  // ---- Torpfosten hinten in der Endzone, Pylone an der Torlinie ----------------------------------------------------------------------
  function gfiPfosten(kr){
    const x=gfiX(GFI_ENDE), y=gfiY0(), halb=GFI_QUER*1.3;
    const p=(dy,h)=>fbIsoHoch(kr,x,y+dy,h);
    const fuss=p(0,0), mitte=p(0,1.0), a=p(-halb,1.0), b=p(halb,1.0), a1=p(-halb,2.4), b1=p(halb,2.4);
    ctx.save(); ctx.globalAlpha=0.58; ctx.lineCap="round"; ctx.lineJoin="round";
    for(const [farbe,breite] of [["rgba(30,20,4,.75)",kr.T*0.09+3],["#f0c35a",kr.T*0.06+1]]){
      ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath();
      ctx.moveTo(fuss[0],fuss[1]); ctx.lineTo(mitte[0],mitte[1]); ctx.moveTo(a1[0],a1[1]); ctx.lineTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(b1[0],b1[1]); ctx.stroke();
    }
    ctx.restore();
  }
  function gfiPylon(kr,x,y){
    const p=fbIsoHoch(kr,x,y,0), o=fbIsoHoch(kr,x,y,0.55), b=kr.T*0.09;
    ctx.save(); ctx.fillStyle="#ff7a1a"; ctx.strokeStyle="rgba(30,10,0,.85)"; ctx.lineWidth=1.5;
    ctx.beginPath(); ctx.moveTo(p[0]-b,p[1]); ctx.lineTo(p[0]+b,p[1]); ctx.lineTo(o[0]+b*0.6,o[1]); ctx.lineTo(o[0]-b*0.6,o[1]); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
  }
  function gfiDinge(kr){
    const liste=[{t:kernPunkt(kr,gfiX(GFI_ENDE),gfiY0())[1],zeichne:()=>gfiPfosten(kr)}];
    for(const q of [-GFI_HALB,GFI_HALB])liste.push({t:kernPunkt(kr,gfiX(0),gfiY(q))[1],zeichne:()=>gfiPylon(kr,gfiX(0),gfiY(q))});
    return liste;
  }

  // ---- Ball: liegt vor dem Center, fliegt beim Snap zum Laeufer, steckt dann in seinem Arm ------------------------------------------
  function gfiBall(kr){
    const v=gfVersuchJetzt(fsT); if(!v||fbVmSzene())return null;
    const c=gfiLaeufer(v), ziel=gfiOrt(c), von=v.snapVon||{x:v.ballX0,y:gfiY0()};
    // vor dem Snap liegt der Ball direkt vor dem Center (32-03: snapVon = Center + 0,36 Yard und 14 Punkte quer, quer las er sich beim Gegner)
    let x=von.x-GF_YPX()*0.12, y=von.y-14, h=0, traeger=null;
    const x0=x, y0=y;
    if(fsT>=v.tSnap){
      const f=(fsT-v.tSnap)/GF_ZEIG.snap;
      if(f<1){ x=x0+(ziel.x-x0)*f; y=y0+(ziel.y-y0)*f; h=0.25+Math.sin(Math.PI*f)*0.7; }
      else { x=ziel.x; y=ziel.y; traeger=c.id; }
    }
    return {x,y,h,traeger,zeichne:(kr2,px,py,getragen)=>{
      const g=(getragen?1.1:1.3)*kr2.fig;
      if(!getragen){ feldIsoSchatten(px,py,7*g); fbIsoBallMalen(kr2,px,py-7-h*kr2.T,g,h>0?fsT*11:0.6); return; }
      // im Arm: dreht mit, wenn der Laeufer faellt (px,py sind hier schon 11 Punkte neben dem Fusspunkt)
      const w=GF_KIPPE.get(c)||0, dx=11*kr2.fig, dy=-30*kr2.fig+6, co=Math.cos(w), si=Math.sin(w);
      fbIsoBallMalen(kr2,px-11*kr2.fig+dx*co-dy*si,py-6+dx*si+dy*co,g,0.6+w);
    }};
  }

  // ---- Schilder und Ausrufe -----------------------------------------------------------------------------------------------------------
  function gfiSchild(u,traegt){
    const v=gfVersuchJetzt(fsT);
    if(v&&(traegt||(fsT>=v.t0&&u===gfiLaeufer(v))||(u===v.T&&fsT>=v.tK-0.35))){ const n=String(u.n); return n.length>16?n.slice(0,15)+"…":n; }
    return kernKuerzel(u);
  }
  // Namensschilder nie ueber anderen Figuren: unter den Fuessen, sonst daneben oder tiefer. Ohne freien Platz liegt das Kuerzel in der
  // Bildtiefe seiner Figur (vordere Figuren verdecken es); nur Laeufer und Tackler bleiben dann obenauf.
  function gfiSchildOrt(kr,punkte,schilder,dinge){
    const v=gfVersuchJetzt(fsT), f=kr.fig, h=14, gesetzt=[], oben=[];
    const koerper=punkte.map(q=>{ const c=Math.min(1.15,groesseFaktor(q.u.groesse)); return {q,x0:q.px-17*f*c,x1:q.px+17*f*c,y0:q.py-62*f*c,y1:q.py+2}; });
    const wichtig=(i)=>schilder[i].stark||!!(v&&((fsT>=v.t0&&punkte[i].u===gfiLaeufer(v))||(punkte[i].u===v.T&&fsT>=v.tK-0.35)));
    ctx.font="700 11px 'Barlow Condensed',sans-serif";
    for(const i of schilder.map((s,i)=>i).sort((a,b)=>wichtig(b)-wichtig(a)||punkte[b].py-punkte[a].py)){
      const s=schilder[i], q=punkte[i], w=ctx.measureText(s.text).width+10;
      const stoert=(x,y)=>y-h/2<2||y+h/2>405||x-w/2<2||x+w/2>W-2||koerper.some(k=>k.q!==q&&x+w/2>k.x0&&x-w/2<k.x1&&y+h/2>k.y0&&y-h/2<k.y1)
        ||gesetzt.some(g=>Math.abs(g.x-x)<(g.w+w)/2+1&&Math.abs(g.y-y)<h+1);
      const o=[[0,0],[0,h],[-(w/2+14*f),-8*f],[w/2+14*f,-8*f],[-(w/2+10*f),h-4*f],[w/2+10*f,h-4*f],[0,2*h],[-(w/2+18*f),-30*f],[w/2+18*f,-30*f]].concat(wichtig(i)?[[0,-102*f]]:[]).find(o=>!stoert(s.x+o[0],s.y+o[1]));
      if(o||wichtig(i)){ const n=o?Object.assign({},s,{x:s.x+o[0],y:s.y+o[1]}):s; gesetzt.push({x:n.x,y:n.y,w}); oben.push(n); }
      else dinge.push({t:q.py+0.2,zeichne:()=>feldIsoSchilder([s])});
    }
    return oben;
  }
  function gfiTafel(x,y,text,farbe,px){
    ctx.font="800 "+(px||14)+"px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
    const w=ctx.measureText(text).width+14, h=(px||14)+7;
    ctx.fillStyle=farbe; ctx.fillRect(x-w/2,y-h/2,w,h);
    ctx.strokeStyle="rgba(8,11,17,.9)"; ctx.lineWidth=1.6; ctx.strokeRect(x-w/2,y-h/2,w,h);
    ctx.fillStyle="#0b0f17"; ctx.fillText(text,x,y+0.5);
  }
  // Schild an der Torlinie bzw. am Mass: die erste Stelle, an der keine Figur darunter liegt.
  function gfiSchildAn(kr,orte,text,farbe,punkte){
    ctx.font="800 14px 'Barlow Condensed',sans-serif";
    const w=ctx.measureText(text).width+14;
    for(const [x,y] of orte){
      const p=kernPunkt(kr,x,y);
      if(p[0]<w/2+185||p[0]>W-w/2-185||p[1]<24||p[1]>H-80)continue;
      if(punkte.some(q=>Math.abs(q.px-p[0])<w/2+20*kr.fig&&p[1]>q.py-84*kr.fig&&p[1]<q.py+40*kr.fig))continue;
      gfiTafel(p[0],p[1],text,farbe); return;
    }
  }
  // Ausruf an die erste Stelle beim Paar, an der er keine Figur verdeckt: darueber, seitlich, darunter; sonst ueber allen Figuren.
  function gfiRuf(txt,farbe,px,c,t,kr,punkte){
    const w=ctx.measureText(txt).width, f=kr.fig, mx=(c.px+t.px)/2, oben=Math.min(c.py,t.py), unten=Math.max(c.py,t.py);
    const rechts=Math.max(c.px,t.px), links=Math.min(c.px,t.px);
    const orte=[[mx,oben-104*f],[rechts+w/2+48*f,oben-30*f],[links-w/2-48*f,oben-30*f],[rechts+w/2+48*f,unten+20*f],[links-w/2-48*f,unten+20*f],[mx,unten+62*f],
      [mx,Math.min(...punkte.map(q=>q.py))-100*f]];
    const klemm=([x,y])=>[Math.max(190+w/2,Math.min(W-190-w/2,x)),Math.max(px+8,Math.min(H-78,y))];
    const frei=([x,y])=>!punkte.some(q=>Math.abs(q.px-x)<w/2+20*f&&y>q.py-88*f&&y-px<q.py+28*f);
    const [x,y]=orte.map(klemm).find(frei)||klemm(orte[0]);
    ctx.textAlign="center"; ctx.textBaseline="alphabetic";
    ctx.strokeStyle="rgba(8,11,17,.92)"; ctx.lineWidth=5; ctx.strokeText(txt,x,y); ctx.fillStyle=farbe; ctx.fillText(txt,x,y);
  }
  function gfiMarken(kr,punkte){
    const v=gfVersuchJetzt(fsT); if(!v)return;
    if(fbVmSzene()){ ctx.save(); fbVmSchild(kr,punkte); ctx.restore(); return; }   // 33-06
    ctx.save();
    const torOrte=[], massOrte=[];
    for(const q of [-5,4.9,-3.6,3.4,-6.2,6.2,-2,2])torOrte.push([gfiX(0),gfiY(q)]);
    for(const q of [3.6,4.3,5.2,6])for(const f of [0.5,0.1,0.9,1.3])massOrte.push([gfiX(-v.rem*f),gfiY(q)]);
    gfiSchildAn(kr,torOrte,"TORLINIE","#ffffff",punkte);
    const rest=gfRestLive(v,fsT);
    if(!(fsT>=v.tEnde&&v.td))gfiSchildAn(kr,massOrte,"noch "+hsKomma(rest)+" Yd","#ffd23a",punkte);
    const c=punkte.find(q=>q.u===gfiLaeufer(v)), t=punkte.find(q=>q.u===v.T);
    // Tackle: Staub zwischen den beiden, Wort dazu; am letzten Yard sagt es, ob der Laeufer sich durchbeisst.
    if(c&&t&&fsT>=v.tK&&fsT<v.tEnde){
      const mx=(c.px+t.px)/2, my=(c.py+t.py)/2, r=Math.min(1,(fsT-v.tK)/0.35);
      ctx.fillStyle="rgba(214,196,150,"+(0.55*(1-r*0.75)).toFixed(2)+")";
      for(let i=0;i<7;i++){ const w=i*0.9; ctx.beginPath(); ctx.arc(mx+Math.cos(w)*(10+24*r),my-4+Math.sin(w)*(5+10*r),4+3*r,0,6.3); ctx.fill(); }
      fbIsoWort(mx,Math.min(c.py,t.py)-96*kr.fig,v.td?"DURCHBRUCH":"TACKLE","#fff1d0");
    }
    // Ergebnis des Versuchs, ueber dem Laeufer
    if(c&&fsT>=v.tEnde&&fsT<v.tFertig){
      let txt, farbe="#fff1d0", gross=false;
      if(v.td){ txt=v.bisse?"DURCHGEBISSEN, TOUCHDOWN!":"TOUCHDOWN!"; farbe="#ffd76b"; gross=true; }
      else if(v.letzter){ txt="GOAL-LINE-STAND!"; farbe="#9ec9ff"; gross=true; }
      else if(v.bisse&&!v.bisse.ok)txt="KURZ VOR DER LINIE GEHALTEN";
      else txt=v.yard>=0.05?"+"+hsKomma(v.yard)+" Yd":(v.yard<=-0.05?hsKomma(v.yard)+" Yd":"gestoppt");
      ctx.font="800 "+(gross?28:19)+"px 'RaniraSeason',Georgia,serif";
      gfiRuf(txt,farbe,gross?28:19,c,t||c,kr,punkte);
    }
    fbVmSchild(kr,punkte);
    ctx.restore();
  }
  feldIsoAnmelden("football",{
    aktiv:()=>!!GF,   // das Mannschaftsspiel zeichnet 61-31
    T:104, Tmin:30, fig:1.6, daempfung:5, abstand:30, versatz:14,
    rand:{seite:185,oben:62,unten:122},
    mass:()=>({mx:1/GF_YPX(), my:1/GFI_QUER}),
    passen:gfiPassen,
    hintergrund:gfiHintergrund, boden:gfiBoden, dinge:gfiDinge, ball:gfiBall, stellung:gfiStellung, blick:gfiBlick, blickFest:gfiBlickFest,
    vorn:gfiVorn, figur:gfiFigur, schild:gfiSchild, schildOrt:gfiSchildOrt, marken:gfiMarken,
    zoom:()=>fbVmSzene()?1.35:1, blass:fbVmBlass
  });
  // Lesesonde (Sichtpruefung): Abstaende der Kontakte dieses Versuchs in Metern (Rechnung = u.x/u.y, Bild = gezeigte Stelle) und die Bildpunkte.
  function gfiStand(){
    if(!GF)return null;
    const v=gfVersuchJetzt(fsT); if(!v)return null;
    const meter=(a,b)=>+(Math.hypot((a.x-b.x)/GF_YPX(),(a.y-b.y)/GFI_QUER)*0.9144).toFixed(2);
    const paar=(art,a,b)=>({art,a:a.n,b:b.n,rechnung:meter(a,b),bild:meter(gfiOrt(a),gfiOrt(b))});
    return {t:fsT,serie:v.serie,down:v.down,tSnap:v.tSnap,tK:v.tK,tEnde:v.tEnde,td:v.td,
      // nur laufende Zweikaempfe: das Tackle ab dem Treffen, die Bloecke zwischen Prall und Ende des Laufs.
      kontakte:(fsT>=v.tK?[paar("tackle",gfiLaeufer(v),v.T)]:[]).concat(v.bl.filter(e=>{ const r=v.rolle.get(e.o);
        return r&&r.art==="block"&&fsT>=v.tSnap+GF_ZEIG.prall&&fsT<=Math.min(r.t1,v.tEnde)&&v.pro[e.j]===e; }).map(e=>paar("block",e.o,e.d))),
      figuren:feldIsoBildPunkte.map(q=>({n:q.u.n,x:Math.round(q.px),y:Math.round(q.py),richtung:kernBlickGezeichnet.get(q.u)}))};
  }
  // </hash-aus>
