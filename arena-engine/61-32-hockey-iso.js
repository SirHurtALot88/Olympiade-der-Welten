  // <hash-aus> HOCKEY ISO (22.12.): Hockey-Feldspiel auf der Feld-Iso-Buehne (61-30) nach Mockup hockey-varianten-15-12; reine Anzeige, kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== HOCKEY IN DER RAUTE: HALLE, EIS, BANDE, TORE, PUCK, AKTIONEN ================================================
  // Gezeigt wird nur, was der Motor rechnet: Stellungen (FSTEAM), Puck (fsBall, fsLive.ball), Strafen (u.strafeBis), Check/Stockcheck
  // (u.wuchtVis/u.steckVis), Schuss/Pass (fsLive.ball.flug), Tor/Parade/Block (floats), Schiedsrichter (fsSchiri). Der Shootout (32-01)
  // hat seine eigene Ansicht und bleibt dabei. Raumpunkte kommen aus 61-31 (fbIsoHoch, fbIsoFlaeche), das Publikum sind die Bilder aus dem Breaking-Kerker.
  // Weltmass: Meter. Die Spielflaeche zwischen den Banden ist 60 x 26 m.
  const hkIsoMass=()=>{ const k=RINK(); return {mx:60/(k.r-k.l), my:26/(k.u-k.o)}; };
  const hkIsoMann=(id)=>id==null?null:FSTEAM[0].concat(FSTEAM[1]).find(u=>u.id===id)||null;
  const hkIsoBlau=()=>{ const k=RINK(), b=(k.r-k.l)*0.27; return [korbXVon(1)+b, korbXVon(0)-b]; };
  const HK_ISO_BANDE_HOCH=1.1, HK_ISO_GLAS_HOCH=2.1, HK_ISO_BANDE_NAH_HOCH=0.5, HK_ISO_TOR_HOCH=1.35;

  // Umriss der Eisflaeche (abgerundetes Rechteck) als Punktzug, je Abschnitt mit "nah" (Aussennormale zeigt zur Kamera) oder "fern".
  function hkIsoUmriss(){
    const k=RINK(), e=k.ecke, p=[];
    const ecke=(a,c,b)=>{ for(let i=1;i<=7;i++){ const t=i/7, s=1-t; p.push([s*s*a[0]+2*s*t*c[0]+t*t*b[0], s*s*a[1]+2*s*t*c[1]+t*t*b[1]]); } };
    const gerade=(a,b)=>{ const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/90)); for(let i=1;i<=n;i++)p.push([a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n]); };
    p.push([k.l+e,k.o]);
    gerade([k.l+e,k.o],[k.r-e,k.o]); ecke([k.r-e,k.o],[k.r,k.o],[k.r,k.o+e]);
    gerade([k.r,k.o+e],[k.r,k.u-e]); ecke([k.r,k.u-e],[k.r,k.u],[k.r-e,k.u]);
    gerade([k.r-e,k.u],[k.l+e,k.u]); ecke([k.l+e,k.u],[k.l,k.u],[k.l,k.u-e]);
    gerade([k.l,k.u-e],[k.l,k.o+e]); ecke([k.l,k.o+e],[k.l,k.o],[k.l+e,k.o]);
    const m=hkIsoMass(), seg=[];
    for(let i=1;i<p.length;i++){
      const a=p[i-1], b=p[i], nx=(b[1]-a[1])*m.my, ny=-(b[0]-a[0])*m.mx;
      seg.push({a,b,nah:nx+ny>0.01});
    }
    return seg;
  }
  function hkIsoBandenStueck(kr,s,hoch,glas,alpha,nr){
    const [a,b]=[s.a,s.b], V=(p,h)=>[p[0],p[1],h];
    ctx.globalAlpha=alpha;
    fbIsoFlaeche(kr,[V(a,0),V(b,0),V(b,hoch),V(a,hoch)],"#e7ebf0");
    fbIsoFlaeche(kr,[V(a,0),V(b,0),V(b,hoch*0.2),V(a,hoch*0.2)],"#d6ac36");
    fbIsoFlaeche(kr,[V(a,hoch*0.86),V(b,hoch*0.86),V(b,hoch),V(a,hoch)],"#2c5fa8");
    if(glas>hoch){
      fbIsoFlaeche(kr,[V(a,hoch),V(b,hoch),V(b,glas),V(a,glas)],"rgba(200,230,250,.14)");
      ctx.strokeStyle="rgba(235,245,255,.75)"; ctx.lineWidth=1.2;
      const p=fbIsoHoch(kr,a[0],a[1],hoch), q=fbIsoHoch(kr,a[0],a[1],glas), r=fbIsoHoch(kr,b[0],b[1],glas);
      ctx.beginPath(); ctx.moveTo(p[0],p[1]); ctx.lineTo(q[0],q[1]); ctx.lineTo(r[0],r[1]); ctx.stroke();
      if(nr%3===0){ const g=fbIsoHoch(kr,b[0],b[1],hoch); ctx.beginPath(); ctx.moveTo(g[0],g[1]); ctx.lineTo(r[0],r[1]); ctx.stroke(); }
    }
    ctx.globalAlpha=1;
  }

  // ---- Hinter dem Eis: Hallenboden, Tribuenen mit gemischtem Publikum (dieselben Bilder wie im Breaking-Kerker), Fahnen in Teamfarben ----
  let hkIsoPubBilder=null;
  function hkIsoPublikum(){
    if(!hkIsoPubBilder)hkIsoPubBilder=["sitz","sitz","jubel","jubel"].map(n=>feldIsoBild("/sprites/arena/publikum/frost/bank_"+n+".png"));
    return hkIsoPubBilder;
  }
  function hkIsoFahne(kr,x,y,h,farbe,takt){
    const fuss=fbIsoHoch(kr,x,y,h), f=kr.fig, hoch=44*f, w=Math.sin(jetztMs()/260+takt);
    ctx.strokeStyle="#c9ced8"; ctx.lineWidth=2*f; ctx.beginPath(); ctx.moveTo(fuss[0],fuss[1]); ctx.lineTo(fuss[0]+3*w*f,fuss[1]-hoch); ctx.stroke();
    const sx=fuss[0]+3*w*f, sy=fuss[1]-hoch;
    ctx.fillStyle=farbe; ctx.beginPath(); ctx.moveTo(sx,sy);
    ctx.quadraticCurveTo(sx+13*f,sy+(3+4*w)*f,sx+28*f,sy+2*f); ctx.lineTo(sx+27*f,sy+17*f); ctx.quadraticCurveTo(sx+13*f,sy+(19+4*w)*f,sx+1*f,sy+16*f); ctx.closePath(); ctx.fill();
    ctx.strokeStyle="rgba(8,11,17,.8)"; ctx.lineWidth=1.2; ctx.stroke();
  }
  // Eine Publikumsgruppe (Bild mit mehreren Leuten) an (x,y,h); gespiegelt je nach Platz, damit die Reihe nicht kachelt.
  function hkIsoGruppe(kr,x,y,h,i,k,saat){
    const b=hkIsoPublikum(), jubel=!!hkIsoTorFloat(), z=kernHash(i,k,saat);
    const im=publikumBank(b[(jubel?2:0)+(z<0.5?0:1)],i*3+k*5); if(!feldIsoDa(im))return;
    const p=fbIsoHoch(kr,x,y,h); if(p[0]<-70||p[0]>W+70||p[1]<-10||p[1]>H+60)return;
    const bw=im.naturalWidth*0.95*kr.fig, bh=im.naturalHeight*0.95*kr.fig, sitz=Math.sin(fsT*(3+z*3)+i*2+k)>(jubel?0.2:0.93)?4*kr.fig:0;
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.translate(p[0],p[1]-sitz); if(kernHash(i,k,saat+5)<0.5)ctx.scale(-1,1);
    ctx.drawImage(im,-bw/2,-bh+6*kr.fig,bw,bh); ctx.restore();
  }
  function hkIsoTribuene(kr,laengs,von,bis,kante,richtung){
    // laengs=true: Reihen laufen in x (hinter der fernen Bande), sonst in y (hinter dem linken Tor). `richtung` = weg vom Eis.
    const m=hkIsoMass(), tief=1.15/(laengs?m.my:m.mx), stufe=0.55, reihen=5;
    const P=(l,t,h)=>laengs?[l,t,h]:[t,l,h];
    for(let k=reihen-1;k>=0;k--){
      const a=kante+richtung*k*tief, b=a+richtung*tief, h0=0.6+k*stufe, h1=h0+stufe;
      fbIsoFlaeche(kr,[P(von,b,h1),P(bis,b,h1),P(bis,a,h1),P(von,a,h1)],k%2?"#3f4556":"#393f4f");
      fbIsoFlaeche(kr,[P(von,a,h1),P(bis,a,h1),P(bis,a,h0),P(von,a,h0)],"#222734");
      for(let i=0,l=von+30+(k%2)*29;l<bis-20;i++,l+=58){
        if(kernHash(i,k,laengs?37:53)<0.1)continue;
        const q=P(l,a+richtung*tief*0.45,h1);
        hkIsoGruppe(kr,q[0],q[1],q[2],i,k,laengs?41:59);
      }
      // Fahnen: links die Heimfarbe, rechts die Gastfarbe (hinter dem linken Tor die Heimfarbe)
      if(k===1||k===3)for(let i=0,l=von+80+(k===3?95:0);l<bis-30;i++,l+=190){
        const q=P(l,a+richtung*tief*0.5,h1);
        hkIsoFahne(kr,q[0],q[1],q[2],css(!laengs||l<MID?"--home":"--away"),i*1.7+k);
      }
      fbIsoFlaeche(kr,[P(von,b,h1),P(bis,b,h1),P(bis,a,h1),P(von,a,h1)],"rgba(6,8,14,"+(0.1+0.07*k).toFixed(2)+")");
    }
  }
  // Nah an der Kamera (vor der vorderen Bande): zwei Spielerbaenke mit Ruecklehne in Teamfarbe, dahinter eine flache Zuschauerreihe.
  function hkIsoVorne(kr){
    const k=RINK(), m=hkIsoMass(), y0=k.u+0.7/m.my, y1=k.u+2.1/m.my;
    for(const seite of [0,1]){
      const x0=seite===0?k.l+80:MID+55, x1=seite===0?MID-55:k.r-80, farbe=css(seite?"--away":"--home");
      fbIsoFlaeche(kr,[[x0,y0,0],[x1,y0,0],[x1,y1,0],[x0,y1,0]],"#3a4254");
      fbIsoFlaeche(kr,[[x0+8,y0+10,0.4],[x1-8,y0+10,0.4],[x1-8,y0+22,0.4],[x0+8,y0+22,0.4]],"#a07c50");
      fbIsoFlaeche(kr,[[x0+8,y0+22,0],[x1-8,y0+22,0],[x1-8,y0+22,0.4],[x0+8,y0+22,0.4]],"#6b5134");
      // Trinkflaschen und angelehnte Ersatzschlaeger
      for(let x=x0+34,i=0;x<x1-30;x+=62,i++){
        const a=fbIsoHoch(kr,x,y0+16,0.4); ctx.fillStyle=i%2?"#e9eef5":farbe; ctx.fillRect(a[0]-2*kr.fig,a[1]-9*kr.fig,5*kr.fig,9*kr.fig);
        if(i%2){ const u=fbIsoHoch(kr,x+28,y1-8,0), o=fbIsoHoch(kr,x+24,y1-2,1.25); ctx.strokeStyle="#5a3a1c"; ctx.lineWidth=2.4*kr.fig; ctx.beginPath(); ctx.moveTo(u[0],u[1]); ctx.lineTo(o[0],o[1]); ctx.stroke(); }
      }
      // niedriger Sockel in Teamfarbe (hoeher verdeckte er die Bank)
      fbIsoFlaeche(kr,[[x0,y1,0],[x1,y1,0],[x1,y1,0.18],[x0,y1,0.18]],farbe);
    }
    // Absperrung, dahinter eine Reihe Zuschauer
    const r=k.u+4.4/m.my;
    fbIsoFlaeche(kr,[[k.l-60,r,0],[k.r+40,r,0],[k.r+40,r,0.55],[k.l-60,r,0.55]],"#232a3a");
    for(let i=0,x=k.l-30;x<k.r+10;i++,x+=60)hkIsoGruppe(kr,x,r+1.3/m.my,0.15,i,7,83);
  }
  function hkIsoStrafbankBox(seite){
    const k=RINK(), zwei=seite===0?-1:1, x=MID+zwei*72;
    return {x0:x-36,x1:x+56,y0:k.o-44,y1:k.o-4};
  }
  function hkIsoHintergrund(kr){
    const k=RINK(), m=hkIsoMass();
    const xa=k.l-4/m.mx, xb=k.r+3/m.mx, ya=k.o-9/m.my, yb=k.u+3.5/m.my;
    fbIsoFlaeche(kr,[[xa-200,ya-60,0],[xb+200,ya-60,0],[xb+200,yb+260,0],[xa-200,yb+260,0]],"#171c27");
    // Gummimatten rund um die Bande
    fbIsoFlaeche(kr,[[k.l-2/m.mx,k.o-2.4/m.my,0],[k.r+1.4/m.mx,k.o-2.4/m.my,0],[k.r+1.4/m.mx,k.u+1.4/m.my,0],[k.l-2/m.mx,k.u+1.4/m.my,0]],"#262c39");
    // Rueckwand, dann Tribuenen: fern (oben rechts) und hinter dem linken Tor (oben links)
    const oben=k.o-3.2/m.my, links=k.l-2.6/m.mx;
    hkIsoTribuene(kr,true,k.l-6,k.r+40,oben,-1);
    hkIsoTribuene(kr,false,k.o-6,k.u+30,links,-1);
    // Werbeband vor der ersten Reihe
    fbIsoFlaeche(kr,[[k.l-6,oben,0],[k.r+40,oben,0],[k.r+40,oben,0.8],[k.l-6,oben,0.8]],"#1c2230");
    for(let i=0,x=k.l+20;x<k.r-60;i++,x+=140){
      ctx.globalAlpha=0.55; fbIsoFlaeche(kr,[[x,oben,0.15],[x+96,oben,0.15],[x+96,oben,0.65],[x,oben,0.65]],css(i%2?"--away":"--home")); ctx.globalAlpha=1;
    }
    // Strafbaenke: Boden, Rueckwand in Teamfarbe, Sitzbank
    for(const seite of [0,1]){
      const b=hkIsoStrafbankBox(seite), farbe=css(seite?"--away":"--home");
      fbIsoFlaeche(kr,[[b.x0,b.y0,0],[b.x1,b.y0,0],[b.x1,b.y1,0],[b.x0,b.y1,0]],"#10141d");
      ctx.globalAlpha=0.85; fbIsoFlaeche(kr,[[b.x0,b.y0,0],[b.x1,b.y0,0],[b.x1,b.y0,1.3],[b.x0,b.y0,1.3]],farbe); ctx.globalAlpha=1;
      fbIsoFlaeche(kr,[[b.x0+4,b.y0+8,0.45],[b.x1-4,b.y0+8,0.45],[b.x1-4,b.y0+18,0.45],[b.x0+4,b.y0+18,0.45]],"#8a6a45");
      fbIsoFlaeche(kr,[[b.x0,b.y0,0],[b.x0,b.y1,0],[b.x0,b.y1,1.0],[b.x0,b.y0,1.0]],"rgba(220,235,255,.28)");
    }
  }

  // ---- Das Eis, in Leinwandpunkten gemalt (die Boden-Matrix legt es in die Raute) ---------------------------------------------
  let hkIsoEisBild=null;
  // Kreis mit Radius r METERN (in Leinwandpunkten eine Ellipse, in der Welt rund)
  function hkIsoKreis(oc,x,y,r,von,bis){ const m=hkIsoMass(); oc.beginPath(); oc.ellipse(x,y,r/m.mx,r/m.my,0,von==null?0:von,bis==null?6.3:bis); }
  function hkIsoBoden(oc){
    const k=RINK(), mitte=(k.o+k.u)/2, breite=k.r-k.l, m=hkIsoMass();
    if(!hkIsoEisBild)hkIsoEisBild=feldIsoBild("/sprites/arena/boden_eis.png");
    oc.save();
    const eis=oc.createLinearGradient(k.l,k.o,k.r,k.u);
    eis.addColorStop(0,"#d7e7f2"); eis.addColorStop(0.5,"#eef6fb"); eis.addColorStop(1,"#cfe0ee");
    eisRundweg(k,0); oc.fillStyle=eis; oc.fill();
    eisRundweg(k,0); oc.clip();
    if(feldIsoDa(hkIsoEisBild)){ oc.imageSmoothingEnabled=false; oc.globalAlpha=0.22; oc.fillStyle=oc.createPattern(hkIsoEisBild,"repeat"); oc.fillRect(k.l,k.o,breite,k.u-k.o); oc.globalAlpha=1; }
    // Kufenspuren (fest gestreut, reiner Schmuck)
    oc.lineWidth=1; oc.strokeStyle="rgba(120,150,185,.22)";
    for(let i=0;i<60;i++){
      const x=k.l+kernHash(i,1,71)*breite, y=k.o+kernHash(i,2,71)*(k.u-k.o), r=14+kernHash(i,3,71)*40, a=kernHash(i,4,71)*6.3;
      oc.beginPath(); oc.arc(x,y,r,a,a+0.9+kernHash(i,5,71)); oc.stroke();
    }
    // Vereinsnamen dezent auf dem Eis: laengs in der neutralen Zone, Heim an der fernen, Gast an der nahen Bande
    for(const seite of [0,1]){
      const name=String(VEREIN[seite].name||"").toUpperCase(), y=seite===0?k.o+(k.u-k.o)*0.12:k.u-(k.u-k.o)*0.12;
      oc.save(); let gr=24; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif";
      const br=oc.measureText(name).width, max=breite*0.26; if(br>max){ gr=gr*max/br; oc.font="400 "+gr+"px 'RaniraSeason',Georgia,serif"; }
      oc.globalAlpha=0.18; oc.fillStyle=css(seite?"--away":"--home"); oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(name,MID,y); oc.restore();
    }
    // Linien
    const strich=(x,farbe,b)=>{ oc.strokeStyle=farbe; oc.lineWidth=b; oc.beginPath(); oc.moveTo(x,k.o); oc.lineTo(x,k.u); oc.stroke(); };
    strich(MID,"rgba(198,42,48,.92)",8);
    for(const x of hkIsoBlau())strich(x,"rgba(32,80,184,.9)",9);
    for(const seite of [0,1])strich(korbXVon(seite),"rgba(198,42,48,.85)",3);
    // Mittelkreis und vier Bullykreise
    oc.lineWidth=2.6; oc.strokeStyle="rgba(32,80,184,.75)"; hkIsoKreis(oc,MID,mitte,4.2); oc.stroke();
    oc.fillStyle="rgba(32,80,184,.85)"; hkIsoKreis(oc,MID,mitte,0.38); oc.fill();
    for(const links of [true,false])for(const oben of [true,false]){
      const bx=links?korbXVon(1)+breite*0.105:korbXVon(0)-breite*0.105, by=oben?mitte-(k.u-k.o)*0.28:mitte+(k.u-k.o)*0.28;
      oc.strokeStyle="rgba(198,42,48,.72)"; hkIsoKreis(oc,bx,by,3.6); oc.stroke();
      oc.fillStyle="rgba(198,42,48,.85)"; hkIsoKreis(oc,bx,by,0.38); oc.fill();
      oc.beginPath();
      for(const dx of [-1,1])for(const dy of [-1,1]){ const x=bx+dx*0.7/m.mx, y=by+dy*0.55/m.my; oc.moveTo(x,y+dy*0.9/m.my); oc.lineTo(x,y); oc.lineTo(x+dx*0.9/m.mx,y); }
      oc.stroke();
    }
    for(const x of hkIsoBlau())for(const dy of [-1,1]){
      oc.fillStyle="rgba(198,42,48,.8)"; hkIsoKreis(oc,x+(x<MID?1:-1)*1.6/m.mx,mitte+dy*(k.u-k.o)*0.28,0.3); oc.fill();
    }
    // Torraeume (halbrund, ins Feld offen)
    for(const seite of [0,1]){
      const tx=korbXVon(seite), l=tx<MID;
      oc.fillStyle="rgba(70,140,215,.45)"; hkIsoKreis(oc,tx,mitte,2.2,l?-Math.PI/2:Math.PI/2,l?Math.PI/2:1.5*Math.PI); oc.closePath(); oc.fill();
      oc.strokeStyle="rgba(198,42,48,.8)"; oc.lineWidth=2; oc.stroke();
    }
    // Torlicht: rotes Leuchten hinter dem getroffenen Tor
    const tor=hkIsoTorFloat();
    if(tor){
      const u=hkIsoMann(tor._spieler), tx=u?korbXVon(u.side):null;
      if(tx!=null){ const hinten=tx+(tx<MID?-1:1)*TOR_TIEFE; oc.globalAlpha=0.3+0.3*Math.sin(jetztMs()/90); oc.fillStyle="#ff2d2d"; hkIsoKreis(oc,hinten,mitte,3.4); oc.fill(); oc.globalAlpha=1; }
    }
    oc.restore();
  }

  // ---- Tore mit Netz (als Koerper), Banden, Schiedsrichter -----------------------------------------------------------------
  function hkIsoTor(kr,seite){
    const tx=korbXVon(seite), l=tx<MID, hinten=l?tx-TOR_TIEFE:tx+TOR_TIEFE, hy=H/2, y0=hy-TOR_HALBHOEHE, y1=hy+TOR_HALBHOEHE, h=HK_ISO_TOR_HOCH;
    const netz="rgba(246,249,253,.34)", nah=!l;
    ctx.save();
    ctx.globalAlpha=nah?0.75:1;
    fbIsoFlaeche(kr,[[hinten,y0,0],[hinten,y1,0],[hinten,y1,h*0.75],[hinten,y0,h*0.75]],netz);
    fbIsoFlaeche(kr,[[tx,y0,0],[hinten,y0,0],[hinten,y0,h*0.75],[tx,y0,h]],netz);
    fbIsoFlaeche(kr,[[tx,y1,0],[hinten,y1,0],[hinten,y1,h*0.75],[tx,y1,h]],netz);
    fbIsoFlaeche(kr,[[tx,y0,h],[tx,y1,h],[hinten,y1,h*0.75],[hinten,y0,h*0.75]],netz);
    ctx.strokeStyle="rgba(90,104,124,.6)"; ctx.lineWidth=0.8; ctx.beginPath();
    for(let i=1;i<6;i++){ const y=y0+(y1-y0)*i/6, a=fbIsoHoch(kr,hinten,y,0), b=fbIsoHoch(kr,hinten,y,h*0.75), c=fbIsoHoch(kr,tx,y,h); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); }
    for(let i=1;i<3;i++){ const z=h*0.75*i/3, a=fbIsoHoch(kr,hinten,y0,z), b=fbIsoHoch(kr,hinten,y1,z); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); }
    ctx.stroke();
    ctx.globalAlpha=1;
    const a=fbIsoHoch(kr,tx,y0,0), b=fbIsoHoch(kr,tx,y0,h), c=fbIsoHoch(kr,tx,y1,h), d=fbIsoHoch(kr,tx,y1,0), e=fbIsoHoch(kr,hinten,y0,0), f=fbIsoHoch(kr,hinten,y1,0);
    ctx.lineCap="round"; ctx.lineJoin="round";
    for(const [farbe,breite] of [["rgba(60,6,8,.85)",kr.T*0.11+2.4],["#e03a3f",kr.T*0.11]]){
      ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.lineTo(d[0],d[1]); ctx.stroke();
    }
    ctx.strokeStyle="#c7343a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(f[0],f[1]); ctx.lineTo(d[0],d[1]); ctx.stroke();
    // Leeres Tor (Endphase, Torwart raus): Torraum pulsiert
    if(fsLive&&fsLive.hockeyEndphase===seite){
      const p=fbIsoHoch(kr,tx,hy,h+0.5); ctx.globalAlpha=0.5+0.4*Math.sin(jetztMs()/140); ctx.strokeStyle="#ffd23f"; ctx.lineWidth=3;
      ctx.beginPath(); ctx.arc(p[0],p[1],9,0,6.3); ctx.stroke(); ctx.globalAlpha=1;
    }
    ctx.restore();
  }
  function hkIsoDinge(kr){
    const liste=[];
    hkIsoUmriss().forEach((s,i)=>{
      // beide Banden und die Baenke liegen HINTER den Figuren: die ferne zuerst, dann die nahe (niedrig). So bleibt auch sichtbar, wer an der Bande liegt.
      if(s.nah)liste.push({t:-5e6+i,zeichne:()=>hkIsoBandenStueck(kr,s,HK_ISO_BANDE_NAH_HOCH,HK_ISO_BANDE_NAH_HOCH,0.85,i)});
      else liste.push({t:-1e7+Math.min(kernTiefe(kr,s.a[0],s.a[1]),kernTiefe(kr,s.b[0],s.b[1])),zeichne:()=>hkIsoBandenStueck(kr,s,HK_ISO_BANDE_HOCH,HK_ISO_GLAS_HOCH,1,i)});
    });
    liste.push({t:-4e6,zeichne:()=>hkIsoVorne(kr)});
    // Torlicht (31.12.): steht hinter jedem Tor, blinkt nur, solange das gerechnete Tor frisch ist.
    { const tor=hkIsoTorFloat(), u=tor?hkIsoMann(tor._spieler):null, treffer=u?korbXVon(u.side):null;
      for(const seite of [0,1]){ const tx=korbXVon(seite), p=kernPunkt(kr,tx+(tx<MID?-1:1)*(TOR_TIEFE+14),H/2), an=treffer===tx&&Math.floor(jetztMs()/180)%2===0;
        liste.push({t:kernPunkt(kr,tx,H/2)[1]-1,zeichne:()=>arenaAnimMalen(ctx,"torlicht",an?1:0,p[0],p[1],0.8*kr.fig)}); } }
    for(const seite of [0,1])liste.push({t:kernPunkt(kr,korbXVon(seite),H/2)[1],zeichne:()=>hkIsoTor(kr,seite)});
    const s=fsSchiri;
    if(s&&feldIsoSchiriBereit()){
      const ref=hkBuSchiri()||s;
      const u=feldIsoSchiriFigur; u.n=SCHIRI_FIGUR; u.x=ref.x; u.y=ref.y; u.tgt=hkBuSzene()?hkBuSzene().punkt:null;
      u.vizArt=s.pfiffT>0?"pfiff":null; u.vizArtProg=s.pfiffT>0?Math.min(1,(1-s.pfiffT/PFIFF_DAUER)/0.35):0;
      const p=kernPunkt(kr,u.x,u.y);
      // der Schiedsrichter verdeckt niemanden: steht er bei einem Spieler, wird er durchscheinend
      const nah=!hkBuSzene()&&FSTEAM[0].concat(FSTEAM[1]).some(v=>Math.hypot(v.x-s.x,v.y-s.y)<75);
      liste.push({t:nah?-3e6:p[1],zeichne:()=>{ ctx.save(); ctx.globalAlpha=nah?0.6:1; feldIsoSchatten(p[0],p[1],12*kr.fig); hkIsoEigenerStock=true; try{ feldIsoFigur(kr,u,p[0],p[1]); } finally{ hkIsoEigenerStock=false; } ctx.restore(); }});
    }
    return liste;
  }

  // ---- Was die Rechnung gerade tut: Schuss, Pass, Check, Stockcheck, Parade, Tor --------------------------------------------
  const hkIsoTorFloat=()=>floats.find(f=>f.txt==="TOR!"&&f._spieler!=null&&f.life>0.2)||null;
  // Gegner, auf den sich ein Check bzw. Stockcheck richtet: der naechste am festgehaltenen Zielpunkt. Nur bei echter Naehe (Chris 13.12.).
  const HK_ISO_NAH=78;
  function hkIsoOpfer(u,zx,zy){
    let best=null, bd=1e9;
    for(const v of FSTEAM[1-u.side]){ const d=Math.hypot(v.x-zx,v.y-zy); if(d<bd){ bd=d; best=v; } }
    return best&&Math.hypot(best.x-u.x,best.y-u.y)<HK_ISO_NAH?best:null;
  }
  // Alle laufenden Zweikaempfe: [{art:"check"|"steal", von, zu}]
  function hkIsoKontakte(){
    const out=[];
    if(done||!fsLive||hkBuSzene())return out;
    for(const u of FSTEAM[0].concat(FSTEAM[1])){
      if(u.wuchtVis>0){ const v=hkIsoOpfer(u,u.wuchtZielX,u.wuchtZielY); if(v)out.push({art:"check",von:u,zu:v,rest:u.wuchtVis/HK_CHECK_VIS}); }
      else if(u.steckVis>0){ const v=hkIsoOpfer(u,u.steckZielX,u.steckZielY); if(v)out.push({art:"steal",von:u,zu:v,rest:u.steckVis/HK_STEAL_VIS}); }
    }
    return out;
  }
  const hkIsoSchussFlug=()=>{ const f=fsLive&&!done?fsLive.ball.flug:null; return f&&f.hockey&&f.art!=="pass"?f:null; };
  // Die Angriffs-Bilder der Figuren (Hieb samt Funken) nur beim Bodycheck: Schuss, Parade und Stockcheck zeigt der Schlaeger selbst.
  function hkIsoPose(u){
    if(hkBuSzene())return null;
    const P=hkDsPose(u);
    if(P)return P.pose==="tod"?{sturz:true,kipp:Math.min(1,(P.seit||0)/0.35),ds:P}:P.pose==="ausweich"?(P.steht?{angriff:P.zu,rempelt:true,ds:P}:{ds:P}):{angriff:P.weg&&P.zu?{x:2*u.x-P.zu.x, y:2*u.y-P.zu.y}:P.zu,rempelt:isiDsRempler(u),ds:P};
    for(const k of hkIsoKontakte()){
      if(k.art!=="check")continue;
      if(u===k.von)return {angriff:k.zu};
      if(u===k.zu&&u.down){
        // wer an der Bande faellt, faellt ins Eis hinein (+1 = im Uhrzeigersinn), sonst vom Angreifer weg (Kern)
        const r=RINK(), seite=(r.u-u.y<HK_BANDE_NAH||u.x-r.l<HK_BANDE_NAH)?1:(u.y-r.o<HK_BANDE_NAH||r.r-u.x<HK_BANDE_NAH)?-1:0;
        return {sturz:true,kipp:Math.min(1,(1-k.rest)/0.2),seite};
      }
    }
    return null;
  }

  // ---- BULLY (30.12., Chris: "da stehen doch immer 2 leute gegenueber"): reine Anzeige --------------------------------------------
  // Die Rechnung setzt nach Tor, Fanghand, Pfiff und Pause nur den Puck neu. Die Anzeige haelt dafuer die Ticks an (loop(), 71-01),
  // stellt beide Teams wie beim echten Anspiel auf, laesst den Puck fallen und gibt ihn dem, der ihn auch in der Rechnung hat.
  // Gelesen wird nur (fsZuege, fsLive.viertel, hkVm); kein Feld am Spieler wird dauerhaft veraendert, kein rr().
  const HK_BU={vor:{tor:1.0,halt:0.35,sofort:0}, auf:0.75, set:{kurz:0.3,lang:0.9}, fall:0.3, sieg:0.45, zurueck:0.6, meter:1.6};
  let hkBu={live:null,uhr:0,szene:null,n:0,viertel:1,pause:false,vm:false,offen:null,nach:null,log:[]};
  const hkBuSzene=()=>!done&&hkBu.live===fsLive?hkBu.szene:null;
  const hkBuGlatt=(x)=>{ const t=Math.max(0,Math.min(1,x)); return t*t*(3-2*t); };
  const hkBuAlle=()=>FSTEAM[0].concat(FSTEAM[1]);
  function hkBuPunkte(){
    const k=RINK(), mitte=(k.o+k.u)/2, br=k.r-k.l, p=[{x:MID,y:mitte}];
    for(const x of [korbXVon(1)+br*0.105,korbXVon(0)-br*0.105])for(const d of [-1,1])p.push({x,y:mitte+d*(k.u-k.o)*0.28});
    return p;
  }
  // Aufstellung zum Anspielpunkt: die Center Gesicht zu Gesicht, alle anderen auf der eigenen Seite des Punkts.
  function hkBuAufstellung(punkt,center,start){
    const k=RINK(), m=hkIsoMass(), ziel=new Map(), mittig=Math.abs(punkt.x-MID)<1;
    for(const side of [0,1]){
      const vor=Math.sign(korbXVon(side)-korbXVon(1-side))||1, tx=korbXVon(1-side);   // vor = zum gegnerischen Tor, tx = eigenes
      const rand=(o)=>{
        let x=Math.max(k.l+22,Math.min(k.r-22,o.x)), y=Math.max(k.o+22,Math.min(k.u-22,o.y));
        const dx=(x-tx)*m.mx, dy=(y-H/2)*m.my, d=Math.hypot(dx,dy);
        if(d<2.8){ const s=2.8/Math.max(0.1,d); x=tx+dx*s/m.mx; y=H/2+dy*s/m.my; }
        return {x,y};
      };
      const bei=(vorwaerts,quer)=>rand({x:punkt.x+vor*vorwaerts/m.mx, y:punkt.y+quer/m.my});
      const c=center[side];
      if(c)ziel.set(c,bei(-HK_BU.meter,0));
      const rest=[];
      for(const u of FSTEAM[side]){
        if(u===c)continue;
        if(u.strafeBis>fsT||!aufDemEis(u)){ ziel.set(u,start.get(u)); continue; }
        if(stehtImTor(u)){ ziel.set(u,{x:tx+vor*HK_TW_TIEFE,y:H/2}); continue; }
        rest.push(u);
      }
      rest.sort((a,b)=>(start.get(b).x-start.get(a).x)*vor);
      const fluegel=rest.slice(0,2).sort((a,b)=>start.get(a).y-start.get(b).y), hinten=rest.slice(2).sort((a,b)=>start.get(a).y-start.get(b).y);
      const quer=mittig?6.2:5.4;
      fluegel.forEach((u,i)=>ziel.set(u,bei(-2.3,(i?1:-1)*quer)));
      // an einem Bullypunkt vor einem Tor stehen die Verteidiger zur Eismitte versetzt, nicht in der Bande
      const zurMitte=mittig?0:Math.sign(H/2-punkt.y), tief=mittig?8.5:(Math.abs(punkt.x-tx)*m.mx<12?4.6:8);
      hinten.forEach((u,i)=>ziel.set(u,bei(-tief-(i>1?3:0),mittig?(i%2?1:-1)*4.2:zurMitte*(i%2?8.5:2.6))));
    }
    return ziel;
  }
  function hkBuStart(anlass,start){
    const alle=hkBuAlle(), punkte=hkBuPunkte(), m=hkIsoMass();
    const halter=hkIsoMann(fsBall.traegerId!=null?fsBall.traegerId:null);
    const ort=(u)=>start.get(u)||{x:u.x,y:u.y};
    const nah=(p)=>punkte.slice().sort((a,b)=>Math.hypot((a.x-p.x)*m.mx,(a.y-p.y)*m.my)-Math.hypot((b.x-p.x)*m.mx,(b.y-p.y)*m.my))[0];
    let punkt=punkte[0], sieger=null;
    if(anlass.art==="bully"){ sieger=anlass.sieger; punkt=nah({x:sieger.x,y:sieger.y}); }
    else if(anlass.art==="strafe"){
      // Anspiel in der Zone des Bestraften, auf der Seite des Fouls
      const t=anlass.taeter, zone=punkte.slice(1).filter(p=>Math.abs(p.x-korbXVon(1-t.side))<Math.abs(p.x-korbXVon(t.side)));
      const o=ort(anlass.opfer||t);
      punkt=zone.sort((a,b)=>Math.abs(a.y-o.y)-Math.abs(b.y-o.y))[0]||punkt;
    }
    else if(anlass.art==="verletzung")punkt=nah(anlass.ort);
    const feld=(side)=>FSTEAM[side].filter(u=>!stehtImTor(u)&&aufDemEis(u)&&!(u.strafeBis>fsT));
    const center=[0,1].map(side=>{
      const l=feld(side);
      if(sieger&&sieger.side===side)return sieger;
      if(sieger)return l.sort((a,b)=>Math.hypot(ort(a).x-punkt.x,ort(a).y-punkt.y)-Math.hypot(ort(b).x-punkt.x,ort(b).y-punkt.y))[0]||null;
      return l.sort((a,b)=>b.TECHNIK-a.TECHNIK)[0]||null;
    });
    const seite=sieger?sieger.side:halter?halter.side:null;
    const vor=anlass.art==="bully"?(anlass.tor?HK_BU.vor.tor:HK_BU.vor.halt):HK_BU.vor.sofort;
    const lang=anlass.art!=="bully"||anlass.tor;
    const von=new Map(alle.map(u=>[u,anlass.art==="anfang"?null:ort(u)]));
    const ziel=hkBuAufstellung(punkt,center,new Map(alle.map(u=>[u,ort(u)])));
    hkBu.szene={t:0,anlass:anlass.art,tor:!!anlass.tor,punkt,center,seite,halter,von,ziel,vor,auf:anlass.art==="anfang"?0:HK_BU.auf,
      set:lang?HK_BU.set.lang:HK_BU.set.kurz, fall:HK_BU.fall, sieg:HK_BU.sieg};
    const z=hkBu.szene; z.dauer=z.vor+z.auf+z.set+z.fall+z.sieg;
    hkBu.nach=null;
    hkBu.log.push({art:anlass.art,tor:!!anlass.tor,t:+fsT.toFixed(2),dauer:+z.dauer.toFixed(2),punkt:{x:Math.round(punkt.x),y:Math.round(punkt.y)},
      center:center.map(u=>u&&u.n),seite});
  }
  // Nach jedem Tick: gab es eine Unterbrechung? Liefert den Anlass oder null.
  function hkBuPruefen(){
    let anlass=null;
    for(;hkBu.n<fsZuege.length;hkBu.n++){
      const e=fsZuege[hkBu.n];
      if(e.art==="bully"&&e.spieler){ anlass={art:"bully",sieger:e.spieler,tor:!!hkIsoTorFloat()&&Math.abs(e.spieler.x-MID)<80}; hkBu.offen=null; }
      else if(e.art==="strafe"&&e.verteidiger)hkBu.offen={art:"strafe",taeter:e.verteidiger,opfer:e.spieler};
    }
    const pause=fsLive.phase==="viertelpause";
    if(hkBu.pause&&!pause){ anlass={art:"pause"}; hkBu.offen=null; }
    hkBu.pause=pause;
    const vm=hkVmHaelt();
    if(vm)hkBu.vm={x:hkVm.szene.u.x,y:hkVm.szene.u.y};
    else if(hkBu.vm){ hkBu.offen={art:"verletzung",ort:hkBu.vm}; hkBu.vm=false; }
    // Pfiff waehrend eines Streits: erst wenn die Szene vorbei ist
    if(!anlass&&hkBu.offen&&!vm&&!pause&&!hkDsLaeuft()){ anlass=hkBu.offen; hkBu.offen=null; }
    return anlass;
  }
  // Sprung (Best-of, Schnelldurchlauf): laufendes und vorgemerktes Bully verwerfen, verpasste Anlaesse gelten als gesehen.
  function hkBuVergessen(){
    hkBu.szene=null; hkBu.nach=null; hkBu.offen=null; hkBu.vm=false;
    if(hkBu.live===fsLive&&fsLive){ hkBu.n=fsZuege.length; hkBu.viertel=fsLive.viertel; hkBu.pause=fsLive.phase==="viertelpause"; }
  }
  function hkBuTakt(acc,zugabe){
    if(zugabe==null||!istHockey()||HS||done||sondenAktiv||schnelldurchAktiv||!fsLive){ if(schnelldurchAktiv)hkBuVergessen(); return acc; }
    if(hkBu.live!==fsLive){
      hkBu={live:fsLive,uhr:0,szene:null,n:fsZuege.length,viertel:fsLive.viertel,pause:false,vm:false,offen:null,nach:null,log:[]};
      if(fsT<0.2)hkBuStart({art:"anfang"},new Map());
    }
    const z=hkBu.szene;
    if(z){
      z.t+=zugabe; hkBu.uhr+=zugabe;
      if(z.t>=z.dauer){ hkBu.szene=null; hkBu.nach={t:0,von:new Map(hkBuAlle().map(u=>[u,z.ziel.get(u)]))}; }
      return acc-zugabe;
    }
    if(hkBu.nach){ hkBu.nach.t+=zugabe; if(hkBu.nach.t>=HK_BU.zurueck)hkBu.nach=null; }
    viSchnappAn=true;
    try{
      while(acc>=1/60){
        const vorher=new Map(hkBuAlle().map(u=>[u,hkIsoStellungRoh(u)]));
        anzeigeSechzigstel(zeitFaktor()); acc-=1/60;
        if(done)break;
        const anlass=hkBuPruefen();
        if(anlass){ hkBuStart(anlass,vorher); return 0; }
      }
    } finally { viSchnappAn=false; }
    return acc;
  }
  // Wo eine Figur waehrend des Bullys bzw. auf dem Weg zurueck ins Spiel gezeigt wird; null = dort, wo die Rechnung sie hat.
  function hkBuStellung(u){
    if(done||hkBu.live!==fsLive)return null;
    const z=hkBu.szene;
    if(z){
      const a=z.von.get(u), b=z.ziel.get(u); if(!b)return null;
      if(!a)return b;
      const q=hkBuGlatt((z.t-z.vor)/(z.auf||1));
      return {x:a.x+(b.x-a.x)*q, y:a.y+(b.y-a.y)*q};
    }
    const n=hkBu.nach, a=n&&n.von.get(u); if(!a)return null;
    const q=hkBuGlatt(n.t/HK_BU.zurueck);
    return {x:a.x+(u.x-a.x)*q, y:a.y+(u.y-a.y)*q};
  }
  // Schlittschuh-Schritt auf dem Weg zum Punkt, sonst Stand (die Laufspur der Rechnung steht ja).
  function hkBuGang(u){
    const z=hkBuSzene(); if(!z)return null;
    const a=z.von.get(u), b=z.ziel.get(u), q=(z.t-z.vor)/(z.auf||1);
    if(!a||!b||q<=0||q>=1)return {dx:0,dy:0};
    const dx=b.x-a.x, dy=b.y-a.y, d=Math.hypot(dx,dy);
    return d>25?{dx:dx/d*12,dy:dy/d*12}:{dx:0,dy:0};
  }
  // Blickziel im Stand, in den Koordinaten der Rechnung (feldIsoFigur rechnet vom Standort u.x/u.y aus).
  const hkIsoZuPunkt=(u,von,zu)=>({x:u.x+(zu.x-von.x), y:u.y+(zu.y-von.y)});
  function hkIsoBlickFest(u){
    const z=hkBuSzene();
    if(z){
      const b=z.ziel.get(u); if(!b||hkBuGang(u).dx||hkBuGang(u).dy||z.t<z.vor)return null;
      return hkIsoZuPunkt(u,b,z.punkt);
    }
    if(!fsLive||done)return null;
    const k=hkIsoKontakte().find(c=>c.art==="steal"&&c.von===u); if(k)return {x:k.zu.x,y:k.zu.y};
    const f=hkIsoSchussFlug();
    if(f&&f.schuetze===u&&f.t/f.dauer<0.5)return {x:korbXVon(u.side),y:H/2};
    if(stehtImTor(u)&&fsBall.sichtbar)return hkIsoZuPunkt(u,hkIsoOrt(u),fsBall);
    return null;
  }
  // Wer steht, schaut zum Puck.
  const hkIsoBlick=(u)=>fsBall.sichtbar&&fsBall.traegerId!==u.id?{x:fsBall.x,y:fsBall.y}:{x:korbXVon(u.side),y:H/2};
  function hkBuSchiri(){
    const z=hkBuSzene(); if(!z||z.t<z.vor)return null;
    const k=RINK();
    return {x:z.punkt.x,y:Math.max(k.o+14,z.punkt.y-3.1/hkIsoMass().my)};
  }
  function hkBuPuck(){
    const z=hkBuSzene(); if(!z||z.t<z.vor)return null;
    const t=z.t-z.vor-z.auf, p=z.punkt;
    let x=p.x, y=p.y, h=1.5;
    if(t>=z.set&&t<z.set+z.fall){ const q=(t-z.set)/z.fall; h=1.5*(1-q*q); }
    else if(t>=z.set+z.fall){
      h=0;
      // der Sieger zieht ihn zu sich; hat ihn in der Rechnung ein anderer, geht der Pass weiter zu dem
      const q=(t-z.set-z.fall)/z.sieg, c=z.seite!=null?z.center[z.seite]:null, a=c&&z.ziel.get(c), b=z.halter&&z.ziel.get(z.halter);
      if(a){
        const weiter=b&&z.halter!==c, k1=hkBuGlatt((q-0.2)/(weiter?0.35:0.8));
        x=p.x+(a.x-p.x)*0.6*k1; y=p.y+(a.y-p.y)*0.6*k1;
        if(weiter&&q>0.55){ const k2=hkBuGlatt((q-0.55)/0.45); x+=(b.x-x)*k2; y+=(b.y-y)*k2; }
      }
    }
    return {x,y,h:0,traeger:null,zeichne:(kr)=>{ const s=fbIsoHoch(kr,x,y,h); hkIsoPuckMalen(s[0],s[1],1.1*kr.fig,false); }};
  }
  function hkBuPassen(){
    const z=hkBuSzene(); if(!z)return null;
    if(z.t<z.vor)return null;
    // Nah am Punkt: die beiden Center und ihre Fluegel gross, die Verteidiger am Rand des Bildes.
    const m=hkIsoMass(), p=[[z.punkt.x,z.punkt.y]];
    for(const [dx,dy] of [[-7,0],[7,0],[0,-6],[0,6]])p.push([z.punkt.x+dx/m.mx,z.punkt.y+dy/m.my]);
    return p;
  }
  const hkBuNah=()=>{ const z=hkBuSzene(); return !!z&&z.t>=z.vor; };
  // Lesesonde fuer Aufnahmen: laufende Szene und alle bisherigen Bullys.
  function hkBuStand(){
    const z=hkBuSzene();
    return {szene:z?{art:z.anlass,tor:z.tor,t:+z.t.toFixed(2),dauer:z.dauer,vor:z.vor,auf:z.auf,set:z.set,fall:z.fall,
      stellen:hkBuAlle().map(u=>{ const o=hkIsoStellung(u)||u; return {n:u.n,side:u.side,center:z.center.includes(u),x:o.x,y:o.y}; }),punkt:z.punkt}:null,log:hkBu.log.slice()};
  }
  const hkIsoStellungRoh=(u)=>{ const o=hkIsoStellung(u)||u; return {x:o.x,y:o.y}; };
  // ---- Puck -------------------------------------------------------------------------------------------------------------
  let hkIsoSpurAlt=null;   // letzter Schussweg, verblasst nach dem Aufloesen (nur Anzeige)
  function hkIsoPuckMalen(px,py,g,frei){
    ctx.save();
    const halo=ctx.createRadialGradient(px,py,2,px,py,17*g);
    halo.addColorStop(0,"rgba(255,214,64,.75)"); halo.addColorStop(1,"rgba(255,214,64,0)");
    ctx.fillStyle=halo; ctx.beginPath(); ctx.arc(px,py,17*g,0,6.3); ctx.fill();
    ctx.fillStyle="#0c0f14"; ctx.beginPath(); ctx.ellipse(px,py,7.5*g,4.4*g,0,0,6.3); ctx.fill();
    ctx.fillStyle="#2a3038"; ctx.beginPath(); ctx.ellipse(px,py-2.2*g,7.5*g,4.4*g,0,0,6.3); ctx.fill();
    ctx.strokeStyle="#fff"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.ellipse(px,py-2.2*g,7.5*g,4.4*g,0,0,6.3); ctx.stroke();
    if(frei){ ctx.globalAlpha=0.55+0.45*Math.sin(jetztMs()/150); ctx.strokeStyle="#ffd23a"; ctx.lineWidth=1.8; ctx.beginPath(); ctx.ellipse(px,py,13*g,7*g,0,0,6.3); ctx.stroke(); }
    ctx.restore();
  }
  function hkIsoSchweif(kr,von,bis,farbe,alpha,breite,gestrichelt){
    const a=kernPunkt(kr,von.x,von.y), b=kernPunkt(kr,bis.x,bis.y);
    if(Math.hypot(b[0]-a[0],b[1]-a[1])<6)return;
    ctx.save(); ctx.lineCap="round";
    const g=ctx.createLinearGradient(a[0],a[1],b[0],b[1]);
    g.addColorStop(0,"rgba("+farbe+",0)"); g.addColorStop(1,"rgba("+farbe+","+alpha+")");
    ctx.strokeStyle=g; ctx.lineWidth=breite; if(gestrichelt)ctx.setLineDash([9,7]);
    ctx.beginPath(); ctx.moveTo(a[0],a[1]-3); ctx.lineTo(b[0],b[1]-3); ctx.stroke();
    ctx.restore();
  }
  // ---- Schlaeger: Griff in den Haenden, Schaft schraeg nach vorn, Kelle flach auf dem Eis in Blickrichtung ----------------------
  // Die Richtung ist IMMER die, in die die Figur gerade gezeichnet wird (acht Richtungen, kernBlick8Gezeichnet), damit Figur und
  // Schlaeger nie auseinanderlaufen. Gehalten wird auf der rechten Koerperseite; zeigt sie von der Kamera weg, liegt er dahinter.
  function hkIsoStockRichtung(kr,u){
    const k=kernBlick8Gezeichnet.get(u);
    if(k!=null)return k;
    const dx=korbXVon(u.side)-u.x;   // noch nie gezeichnet: zum gegnerischen Tor
    return ((Math.round(Math.atan2(kr.m[1]*dx,kr.m[0]*dx)/(Math.PI/4))%8)+8)%8;
  }
  function hkIsoStock(kr,u,px,py){
    const flug=hkIsoSchussFlug(), ph=flug?flug.t/flug.dauer:0, zweikampf=hkIsoKontakte().find(z=>z.art==="steal"&&z.von===u);
    let weit=1, hoch=0, zurueck=false;
    if(zweikampf)weit=1.35;
    else if(flug&&flug.schuetze===u&&ph<0.5){ if(ph<0.12){ zurueck=true; hoch=30; } else { weit=1.25; hoch=12; } }
    else if(flug&&flug.hockey.torwart===u&&ph>0.55)weit=1.3;
    const k=hkIsoStockRichtung(kr,u), w=k*Math.PI/4, c=zurueck?-Math.cos(w):Math.cos(w), s=zurueck?-Math.sin(w):Math.sin(w);
    const f=kr.fig, g=Math.min(FELD_ISO_MAX_GROESSE,Math.max(0.85,groesseFaktor(u.groesse)));
    const nw=c<-0.3&&s<-0.3;   // nach Nordwesten laege die rechte Seite ganz hinter dem Koerper: dort links gehalten
    const lage=(seite,reich)=>{
      const hand=nw?-seite:seite;
      const rx=-Math.sin(w)*hand, ry=Math.cos(w)*0.5*hand, hinten=s*11+ry*13<-3;
      // hinter dem Koerper weiter zur Seite, sonst verschwaende er bei breiten Figuren ganz
      const quer=13+(hinten?20*Math.max(0,-s):0), hx=px+(c*19*weit*reich+rx*quer)*g*f, hy=py+(s*11*weit*reich+ry*13+2-hoch)*g*f;
      return {hand,vx:c,vy:s,hinten,
        gx:px+(c*4+rx*6)*g*f, gy:py-(23-s*2)*g*f,
        hx,hy, bx:hx+(c*12-rx*8*Math.abs(s))*f, by:hy+(s*7-hoch*0.2)*f};
    };
    if(hoch||fsBall.traegerId!==u.id||hkBuSzene())return lage(1,1);
    // Wer den Puck fuehrt: Vorhand oder Rueckhand, nah oder weit -- die erste Lage, in der der Puck auf dem Eis und frei liegt.
    const lagen=[[1,1],[1,1.3],[-1,1],[-1,1.3]];
    const frei=([h,r])=>{ const l=lage(h,r); return hkIsoAufEis(kr,l.bx,l.by)&&!hkIsoVerdeckt(u,l.bx,l.by,f); };
    const alt=hkIsoSeiteMerk.get(u);
    const wahl=alt&&frei(alt)?alt:lagen.find(frei)||lagen[0];
    hkIsoSeiteMerk.set(u,wahl);
    return lage(wahl[0],wahl[1]);
  }
  let hkIsoSeiteMerk=new WeakMap();
  // Liegt der Bildpunkt (x,y) auf dem Eis (Kamera-Umkehrung)?
  function hkIsoAufEis(kr,x,y){
    const [a,b,c,d,ex,ey]=kr.m, det=a*d-b*c, qx=x-ex, qy=y-ey, sx=(d*qx-c*qy)/det, sy=(a*qy-b*qx)/det, k=RINK();
    return sx>k.l+6&&sx<k.r-6&&sy>k.o+6&&sy<k.u-6;
  }
  // Liegt der Bildpunkt (x,y) auf dem Koerper einer anderen Figur?
  const hkIsoVerdeckt=(u,x,y,f)=>feldIsoBildPunkte.find(o=>o.u!==u&&Math.abs(o.px-x)<26*f&&y>o.py-70*f&&y<o.py+7*f)||null;
  function hkIsoStockMalen(kr,u,px,py){
    const k=hkIsoStock(kr,u,px,py), f=kr.fig, tw=stehtImTor(u);
    ctx.save(); ctx.lineCap="round";
    ctx.strokeStyle="#1b0f06"; ctx.lineWidth=4.6*f; ctx.beginPath(); ctx.moveTo(k.gx,k.gy); ctx.lineTo(k.hx,k.hy); ctx.stroke();
    ctx.strokeStyle="#a8743c"; ctx.lineWidth=(tw?3.6:2.6)*f; ctx.beginPath(); ctx.moveTo(k.gx,k.gy); ctx.lineTo(k.hx,k.hy); ctx.stroke();
    ctx.strokeStyle="#0d0d10"; ctx.lineWidth=(tw?5.6:4.6)*f; ctx.beginPath(); ctx.moveTo(k.hx,k.hy); ctx.lineTo(k.bx,k.by); ctx.stroke();
    ctx.fillStyle="#f1ead8"; ctx.beginPath(); ctx.arc(k.gx,k.gy,2.6*f,0,6.3); ctx.fill();
    ctx.restore();
  }
  // Figur samt Schlaeger: zeigt die Kelle nach hinten (oben im Bild), liegt der Schlaeger hinter der Figur, sonst davor.
  function hkIsoFigurRahmen(kr,u,px,py,zeichnen){
    if(hkBuSzene()&&!(u.strafeBis>fsT)){   // Bully: alle stehen, auch wer in der Rechnung noch liegt
      const down=u.down, vs=u.vizSturz; u.down=false; u.vizSturz=false; hkIsoEigenerStock=true;
      try{ const hinten=hkIsoStock(kr,u,px,py).hinten; if(hinten)hkIsoStockMalen(kr,u,px,py); zeichnen(); if(!hinten)hkIsoStockMalen(kr,u,px,py); }
      finally{ hkIsoEigenerStock=false; u.down=down; if(vs===undefined)delete u.vizSturz; else u.vizSturz=vs; }
      return; }
    if(hkVmFigur(u,px,py,zeichnen))return;   // 34-06: verletzt, die Figur kippt bzw. bleibt liegen
    const P=hkDsPose(u);
    if(P){ const sturz=P.pose==="tod", down=u.down, vs=u.vizSturz; u.down=false; u.vizSturz=false; hkIsoEigenerStock=true;
      try{ hkDsFigurMalen(kr,u,px,py,P,zeichnen); if(!sturz&&!hkDsOhneStock(u))hkIsoStockMalen(kr,u,px,py); } finally{ hkIsoEigenerStock=false; u.down=down; if(vs===undefined)delete u.vizSturz; else u.vizSturz=vs; }
      return; }
    const sturz=!!(hkIsoPose(u)||{}).sturz, liegt=sturz||!!u.down, hinten=!liegt&&hkIsoStock(kr,u,px,py).hinten;
    if(hinten)hkIsoStockMalen(kr,u,px,py);
    // Beim Sturz kippt die Buehne die stehende Figur selbst: die Liege-Bilder der Rechnung fuer diesen Aufruf abschalten (sonst doppelt gekippt).
    const down=u.down, vs=u.vizSturz;
    if(sturz){ u.down=false; if(vs)u.vizSturz=false; }
    hkIsoEigenerStock=true; try{ zeichnen(); } finally{ hkIsoEigenerStock=false; if(sturz){ u.down=down; if(vs)u.vizSturz=vs; } }
    if(!hinten&&!liegt)hkIsoStockMalen(kr,u,px,py);
  }
  // Der Torwart steht im Bild in seinem Tor, auch wenn die Rechnung ihn (Anpfiff) noch aus der Reihe dorthin fahren laesst.
  function hkIsoStellung(u){
    const bu=hkBuStellung(u); if(bu)return bu;
    const vm=hkVmStellung(u); if(vm)return vm;   // 34-06: Verletzten und Gegner freistellen
    if(!stehtImTor(u))return null;
    const tx=korbXVon(1-u.side), x=tx+(tx<MID?1:-1)*HK_TW_TIEFE;
    return Math.hypot(u.x-x,u.y-H/2)>70?{x,y:H/2}:null;
  }
  function hkIsoBall(kr){
    if(done)return null;
    const bu=hkBuPuck(); if(bu)return bu;
    const tor=hkIsoTorFloat(), held=tor&&tor.life>1.1?hkIsoMann(tor._spieler):null;
    const g=1.1*kr.fig;
    if(held){
      const tx=korbXVon(held.side), x=tx+(tx<MID?-1:1)*TOR_TIEFE*0.6;
      return {x,y:H/2,h:0,traeger:null,zeichne:(kr2,px,py)=>hkIsoPuckMalen(px,py,g,false)};
    }
    if(!fsBall.sichtbar)return null;
    const tr=hkIsoMann(fsBall.traegerId);
    if(tr){
      // gefuehrt: am Schlaegerblatt
      return {x:tr.x,y:tr.y,h:0,traeger:tr.id,zeichne:(kr2,px,py)=>{
        const k=hkIsoStock(kr2,tr,px-11*kr2.fig,py);
        hkIsoPuckMalen(k.bx+k.vx*6*kr2.fig,k.by+k.vy*3*kr2.fig,g,false);
      }};
    }
    const f=fsLive&&fsLive.ball.flug;
    return {x:fsBall.x,y:fsBall.y,h:0,traeger:null,zeichne:(kr2,px,py)=>{
      // ein liegender Puck wird neben die Figur gelegt, nie auf sie
      if(!f){
        const o=hkIsoVerdeckt(null,px,py-2,kr2.fig);
        if(o){ const s=px>=o.px?1:-1, ort=[[s,6],[-s,6],[s,-10],[-s,-10]].map(([r,t])=>[o.px+r*36*kr2.fig,o.py+t]).find(q=>hkIsoAufEis(kr2,q[0],q[1])); if(ort){ px=ort[0]; py=ort[1]; } }
      }
      hkIsoPuckMalen(px,py-2,g,!f&&!!(fsLive&&fsLive.ball.frei));
    }};
  }

  // ---- Streit im Bild (34-04, nur Anzeige): Posen, gefallene Handschuhe, Duell-Tafel, Kamera ------------------------------
  const HK_DS_NACH=new WeakMap();   // Nachbild des Duells -> Uhr beim ersten Bild (fuer den letzten Schlag)
  let HK_DS_KARTEN=null;
  const hkDsBild=()=>hkDsLaeuft()&&!done?hkDs.d:null;
  function hkDsSeit(n,d){ let t=HK_DS_NACH.get(n); if(t==null){ t=d.t; HK_DS_NACH.set(n,t); } return d.t-t; }
  // Die Pose einer Figur im Streit, sonst null (dann zeigt sie ihr Hockey).
  function hkDsPose(u){
    const d=hkDsBild(); if(!d)return null;
    const n=d.nachbild;
    if(n&&d.t<n.bis&&(u===n.a||u===n.b)){
      // Der letzte Schlag nach der Rechnung: der Sieger holt aus, erst dann ist der Balken leer und der andere faellt.
      const t=hkDsSeit(n,d), gegner=u===n.a?n.b:n.a;
      if(u===n.sieger)return {pose:t<0.55?"angriff":"steh", prog:Math.min(0.999,t/0.55), seit:t, zu:gegner, vor:t<0.55?0.3*Math.sin(Math.PI*t/0.55):0};
      if(t<0.3)return {pose:"treffer", prog:t/0.8, seit:t, zu:gegner, vor:0};
      return {pose:"tod", seit:t-0.3, zu:gegner, vor:-0.25};
    }
    const s=dsSzeneVon(d,u);
    if(s&&s.art==="tackling"&&s.weicht)return hkDsAusweichPose(s,u);
    const P=dsPose(d,u);
    return P&&(P.zu||P.geste)&&P.pose!=="walk"?P:null;
  }
  // AUSWEICHEN (nur Anzeige): beide fahren in ihren Laufbildern. Vor dem Sprung steht der andere und schaut hin; danach huepft er
  // weg, und der Angreifer kippt nach vorn ins Leere.
  function hkDsAusweichPose(s,u){
    const zu=s.a===u?s.b:s.a, seit=s.sprung==null?-1:s.t-s.sprung;
    if(s.a!==u)return {pose:"ausweich", zu, steht:seit<0, hub:seit>=0&&seit<0.35?22*Math.sin(Math.PI*seit/0.35):0};
    // Bildrichtung: in der Raute laeuft (x-y) waagerecht, dahin kippt er.
    const r=s.richtung, kipp=r&&seit>0.1?0.55*Math.min(1,(seit-0.1)/0.2)*Math.max(0,Math.min(1,(1.5-seit)/0.3))*(r.x-r.y>=0?1:-1):0;
    return {pose:"ausweich", zu, kipp};
  }
  // Wer gerade in einem Kampf steckt, hat den Schlaeger fallen lassen.
  function hkDsOhneStock(u){
    const d=hkDsBild(); if(!d)return false;
    const s=dsSzeneVon(d,u), n=d.nachbild;
    return !!(s&&(s.art==="duell"||s.art==="rangelei"))||!!(n&&d.t<n.bis&&(u===n.a||u===n.b));
  }
  const hkDsDuellPaar=()=>{ const d=hkDsBild(); if(!d)return null; const s=dsGross(d); if(s)return [s.a,s.b]; const n=d.nachbild; return n&&d.t<n.bis?[n.a,n.b]:null; };
  // WOHIN DIE KAMERA SCHAUT: das Duell, sonst die laufende Szene, sonst der Beschuetzer unterwegs. `teil` steht frei, alle anderen werden blass.
  // TOR WAEHREND DES STREITS: das Spiel laeuft in der Rechnung weiter. Fuer den Torjubel gibt die Szene Kamera und Buehne frei
  // (sonst faellt das Tor unbemerkt), danach gehoert das Bild wieder den Streitenden. Nur Anzeige.
  const HK_DS_TOR_AB=0.25;   // Restleben der Flugschrift "TOR!" (startet bei 1,7, faellt um 1,1 je Sekunde): gut eine Sekunde Schnitt
  function hkDsTorSchnitt(){
    const d=hkDsBild(); if(!d||!(dsGross(d)||dsZoff(d)||d.szenen.length||d.helfer.length||(d.nachbild&&d.t<d.nachbild.bis)||dsGesteJetzt(d)))return null;
    const f=hkIsoTorFloat();
    return f&&f.life>HK_DS_TOR_AB?f:null;
  }
  function hkDsFokus(){
    const d=hkDsBild(); if(!d||hkDsTorSchnitt())return null;
    const paar=hkDsDuellPaar(); if(paar)return {duell:true, teil:paar};
    const z=dsZoff(d); if(z)return {duell:false, streit:true, teil:[z.a,z.b]};   // Streit im eigenen Team: beide frei, der Rest blass
    const g=dsGesteJetzt(d); if(g)return {duell:false, streit:true, geste:true, teil:[g.u]};   // Abwinken: kurz hin, damit man es sieht
    const s=d.szenen.find(x=>x.art!=="hilfe");
    if(s)return {duell:false, weicht:!!s.weicht, teil:s.schuetzt?[s.a,s.b,s.schuetzt]:[s.a,s.b]};
    const h=d.helfer[0]; return h?{duell:false, teil:[h.u,h.opfer,h.gegen]}:null;
  }
  // Beim Streit im eigenen Team laeuft das Spiel weiter, tritt aber stark zurueck (Deckung 0,2 statt 0,38).
  const hkDsBlass=(u)=>{ const f=hkDsFokus(); return !!f&&!f.teil.includes(u)&&(f.streit?0.2:true); };
  const hkDsBleibtStehen=(u)=>{ const f=hkDsFokus(); return !!f&&f.teil.includes(u); };
  const hkDsZoom=()=>{ const f=hkDsFokus(); return !f?1:f.duell?2.5:f.streit?3.2:f.weicht?4.2:1.8; };
  const hkDsPlatz=()=>hkDsFokus()?1.8:1;
  const hkDsPaarAbstand=()=>{ const f=hkDsFokus(); return !f?46:f.duell||f.streit?78:f.weicht?34:60; };
  const hkDsTempo=()=>hkDsFokus()||hkDsTorSchnitt()?7:0;
  // Die Figur selbst: Schlag- oder Treffer-Bilder statt Lauf. Wer mit Bogen oder Zauber kaempft, rempelt (seine Angriffs-Bilder schiessen).
  function hkDsFigurMalen(kr,u,px,py,P,zeichnen){
    const alt={art:u.vizArt, prog:u.vizArtProg};
    let art=P.pose==="angriff"||P.pose==="treffer"?P.pose:null, prog=P.prog!=null?P.prog:Math.min(0.999,(P.seit||0)/0.6), hub=0, vor=P.vor||0;
    if(art==="angriff"&&isiDsRempler(u)){ art=null; hub=5*Math.sin(Math.PI*Math.min(1,prog)); vor+=0.2*Math.sin(Math.PI*Math.min(1,prog)); }
    ctx.save();
    if(P.zu&&(vor||P.zittern)){
      const q=feldIsoBildPunkte.find(o=>o.u===u), z=feldIsoBildPunkte.find(o=>o.u===P.zu);
      if(q&&z){ const l=Math.hypot(z.px-q.px,z.py-q.py)||1, weit=vor*kr.T*kr.mx; ctx.translate((z.px-q.px)/l*weit+Math.sin(d0Zeit()*46)*(P.zittern||0),(z.py-q.py)/l*weit); }
    }
    if(P.hub)hub+=P.hub;
    if(hub)ctx.translate(0,-hub);
    if(P.kipp){ ctx.translate(px,py); ctx.rotate(P.kipp); ctx.translate(-px,-py); }
    if(art){ u.vizArt=art; u.vizArtProg=Math.max(0,Math.min(0.999,prog)); }
    try{ zeichnen(); }
    finally{ ctx.restore(); if(alt.art===undefined)delete u.vizArt; else u.vizArt=alt.art; if(alt.prog===undefined)delete u.vizArtProg; else u.vizArtProg=alt.prog; }
  }
  const d0Zeit=()=>hkDs?hkDs.d.t:0;
  // Balken im Duell: keiner ist leer, bevor der letzte Schlag sitzt.
  // Jeder Treffer zieht sichtbar mehr ab, je weiter das Duell ist; der Verlierer ist bis zum letzten Schlag fast leer, dann ganz. Nur Anzeige.
  function hkDsAnzeige(d){
    const n=d.nachbild, rest=(k,a,b,p,leer)=>new Map([a,b].map(u=>[u,u===leer?0:Math.max(0.1,1-(1-k.get(u))*(1+1.6*p))]));
    return {...d,
      szenen:d.szenen.filter(s=>s.art==="duell"||DS_FRUST_SZENEN.includes(s.art)).map(s=>s.art!=="duell"?s:{...s,kraft:rest(s.kraft,s.a,s.b,Math.min(1,s.schlaege.length/s.anzahl),null)}),
      nachbild:n&&{...n, kraft:rest(n.kraft,n.a,n.b,1,hkDsSeit(n,d)>=0.3?(n.sieger===n.a?n.b:n.a):null)}};
  }
  function hkDsTorBand(tor,d){
    const u=hkIsoMann(tor._spieler), px=Math.round(H*0.034), y=H*0.17;
    const text="TOR während "+(dsGross(d)||d.nachbild&&d.t<d.nachbild.bis?"des Duells":"des Streits")+(u?"  ·  "+u.n:"")+"  ·  "+fsPunkte[0]+":"+fsPunkte[1];
    ctx.save(); ctx.font="700 "+px+"px 'Barlow Condensed',sans-serif";
    const w=ctx.measureText(text).width+px*1.6;
    dsKasten(ctx,(W-w)/2,y-px,w,px*2,px*0.35,DS_BILD.grund,u?css(u.side===0?"--home":"--away"):DS_BILD.gold,3);
    dsSchrift(ctx,text,W/2,y+1,px,"#fff"); ctx.restore();
  }
  // Puste nach dem Ausweichen: der Balken laeuft sichtbar auf den neuen Stand, das verlorene Stueck bleibt rot stehen.
  function hkDsPusteBalken(u,x,y,weg){
    if(!(u.pusteMax>0))return;
    const vor=HK_DS_PUSTE_VORHER.get(u); if(vor==null)return;
    const w=76, h=9, neu=u.puste/u.pusteMax, alt=Math.max(neu,vor/u.pusteMax), jetzt=alt-(alt-neu)*weg;
    ctx.save();
    ctx.fillStyle="rgba(12,14,20,.88)"; ctx.fillRect(x-w/2-3,y-21,w+6,h+24);   // samt Beschriftung: auf dem Eis waere freie Schrift unlesbar
    ctx.fillStyle="#e2533f"; ctx.fillRect(x-w/2,y,w*alt,h);
    ctx.fillStyle="#5fd38a"; ctx.fillRect(x-w/2,y,w*neu,h);
    ctx.fillStyle="#f4f1e8"; ctx.fillRect(x-w/2+w*neu,y,w*(jetzt-neu),h);
    ctx.restore();
    dsSchrift(ctx,"PUSTE",x,y-10,16,"#fff","center",true);
  }
  function hkDsMarken(kr,punkte){
    const d=hkDsBild(); if(!d)return;
    if(!HK_DS_KARTEN)HK_DS_KARTEN={gelb:engineBild("../sprites/dirty-sport/karte-gelb.png"), rot:engineBild("../sprites/dirty-sport/karte-rot.png")};
    const ok=(im)=>im&&im.complete&&im.naturalWidth>0?im:null;
    const schirm=(u)=>{ const p=punkte.find(q=>q.u===u), b=p?[p.px,p.py]:kernPunkt(kr,u.x,u.y); return {x:b[0], y:b[1], h:kr.fig*74}; };
    const tor=hkDsTorSchnitt();
    if(tor){ hkDsTorBand(tor,d); return; }   // Duell-Tafel und Abdunkeln treten fuer das Tor zurueck
    const bild=hkDsAnzeige(d);
    dsZeichne(ctx,bild,{w:W,h:H*1.45,schirm,farbe:(u)=>css(u.side===0?"--home":"--away"),oben:H*0.11/1.45,spruchOben:H*0.11,tafel:true,karten:{gelb:ok(HK_DS_KARTEN.gelb),rot:ok(HK_DS_KARTEN.rot)}});
    // Szenentexte im dunklen Kasten: auf dem weissen Eis ist freie Schrift nicht lesbar.
    for(const s of d.szenen){
      const a=schirm(s.a), b=schirm(s.b), x=(a.x+b.x)/2, mitte=(a.y+b.y)/2-a.h*0.55, oben=Math.min(a.y-a.h,b.y-b.h)-18;
      if(s.art==="tackling"){
        if(s.weicht){
          // Wort oben, Balken darunter, ueber dem Kopf des Entwischten (die Figur ist rund 0,55 * h hoch), nie auf dem Gesicht.
          // Die Untergrenze haelt das Wort unter der Spielstandsleiste hervor; `oben` der Kamera schafft den Platz dafuer.
          const seit=s.sprung==null?-1:s.t-s.sprung;
          const wy=Math.max(H*0.045,b.y-b.h*0.55*feldIsoMass(s.b)-80);
          if(seit>=0.45&&seit<1.55)dsSchildchen(ctx,s.weicht==="flucht"?"ENTWISCHT!":"AUSGEWICHEN!",b.x,wy,"#ffd34d",19);
          if(s.pusteGebucht&&seit<1.9){ const weg=Math.min(1,(s.t-DS.weich.pusteAbS)/0.5); hkDsPusteBalken(s.a,a.x,a.y-a.h*0.78,weg); hkDsPusteBalken(s.b,b.x,wy+37,weg); }
          continue;
        }
        const k=s.t/s.dauer; if(k<0.45)dsStrahlen(ctx,x,mitte,a.h*0.55,k/0.45);
        dsSchildchen(ctx,s.sitzt?(s.dreckig?"VON HINTEN!":"SCHUBS!"):"HÄLT STAND",x,oben,"#ffd34d",19);
      } else if(s.art==="rangelei"){
        dsStrahlen(ctx,x,mitte,a.h*0.45,(s.t%0.55)/0.55);
        dsSchildchen(ctx,"GERANGEL",x,oben,"#ffd34d",19);
      } else if(s.art==="abschirmen"&&s.schuetzt){
        const h=schirm(s.schuetzt);
        if(s.t<0.5)dsStrahlen(ctx,x,mitte,a.h*0.6,s.t/0.5);
        dsSchildchen(ctx,s.a.n+(s.t<0.9?" stellt sich vor "+s.schuetzt.n:" blockt ab!"),x,Math.max(a.y,b.y,h.y)+48,"#ffd34d",19);
      }
    }
  }

  // ---- Zuletzt, ueber allem: Schweif, Strafbank, Zweikampf, Parade ---------------------------------------------------------
  function hkIsoEisspritzer(x,y,rest){
    const r=1-Math.max(0,Math.min(1,rest));
    ctx.save();
    ctx.fillStyle="rgba(238,248,255,"+(0.85*(1-r*0.7)).toFixed(2)+")";
    for(let i=0;i<9;i++){ const w=i*0.72, weit=8+26*r+(i%3)*5; ctx.beginPath(); ctx.arc(x+Math.cos(w)*weit,y-8+Math.sin(w)*weit*0.55,3.4*(1-r)+1.4,0,6.3); ctx.fill(); }
    ctx.restore();
  }
  function hkIsoMarken(kr,punkte){
    const q=(u)=>punkte.find(p=>p.u===u), k=RINK();
    ctx.save();
    // Puste unter den Figuren, Fokus-Gegner (die Rollenbuchstaben der alten Ansicht fallen weg: ohne Erklaerung unverstaendlich)
    { const b=hkBuSzene(); if(b&&b.t>=b.vor+b.auf&&b.t<b.vor+b.auf+b.set+b.fall){ const q2=fbIsoHoch(kr,b.punkt.x,b.punkt.y,2.9); fbIsoWort(q2[0],q2[1],"BULLY","#ffd23a"); } }
    for(const p of punkte){
      const u=p.u;
      if(u.pusteMax>0){
        const anteil=Math.max(0,Math.min(1,u.puste/u.pusteMax)), bw=24;
        ctx.fillStyle="rgba(8,10,14,.6)"; ctx.fillRect(p.px-bw/2,p.py+4,bw,3);
        ctx.fillStyle=anteil<=0?"#c0504a":anteil<0.2?"#d98b3a":"#5FD08A"; ctx.fillRect(p.px-bw/2,p.py+4,bw*anteil,3);
      }
      if(fsLive&&effektiverFokus(0)===u.id){
        ctx.strokeStyle=FOKUS_FARBE; ctx.lineWidth=2.5; ctx.setLineDash([7,5]); ctx.lineDashOffset=-(fsT*22)%12;
        ctx.beginPath(); ctx.ellipse(p.px,p.py,27*kr.fig,13.5*kr.fig,0,0,6.3); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    // Schussweg (dick, fern rot) bzw. Passweg (gestrichelt); der Schussweg verblasst kurz nach
    const f=fsLive&&!done?fsLive.ball.flug:null, schuss=hkIsoSchussFlug();
    if(schuss){
      hkIsoSpurAlt={von:{x:schuss.von.x,y:schuss.von.y},bis:{x:fsBall.x,y:fsBall.y},fern:!!schuss.fern,t:fsT};
      hkIsoSchweif(kr,schuss.von,fsBall,schuss.fern?"214,52,58":"40,110,224",0.95,7,false);
    } else if(hkIsoSpurAlt){
      const alter=fsT-hkIsoSpurAlt.t;
      if(alter<0||alter>0.35)hkIsoSpurAlt=null; else hkIsoSchweif(kr,hkIsoSpurAlt.von,hkIsoSpurAlt.bis,hkIsoSpurAlt.fern?"214,52,58":"40,110,224",(0.8*(1-alter/0.35)).toFixed(2),5,false);
    }
    if(f&&f.art==="pass"){
      // der ganze Passweg blass, darauf der schon geflogene Teil kraeftig
      { const a=kernPunkt(kr,f.von.x,f.von.y), b=kernPunkt(kr,f.nach.x,f.nach.y); ctx.strokeStyle="rgba(30,90,190,.45)"; ctx.lineWidth=2.5; ctx.setLineDash([4,6]); ctx.beginPath(); ctx.moveTo(a[0],a[1]-3); ctx.lineTo(b[0],b[1]-3); ctx.stroke(); ctx.setLineDash([]); }
      hkIsoSchweif(kr,f.von,fsBall,"30,90,190",0.95,5,true);
      const ziel=q(f.ziel);
      if(ziel){ ctx.strokeStyle="rgba(30,90,190,.8)"; ctx.lineWidth=2; ctx.setLineDash([5,4]); ctx.beginPath(); ctx.ellipse(ziel.px,ziel.py,23*kr.fig,11.5*kr.fig,0,0,6.3); ctx.stroke(); ctx.setLineDash([]); }
    }
    // Parade: Eisspritzer am Torwart, wenn der Schuss bei ihm ankommt
    if(schuss&&schuss.hockey.torwart&&(schuss.hockey.ausgang==="fest"||schuss.hockey.ausgang==="abpraller")&&schuss.t/schuss.dauer>0.7){
      const t=q(schuss.hockey.torwart); if(t){ hkIsoEisspritzer(t.px,t.py,1-(schuss.t/schuss.dauer-0.7)/0.3); if(feldIsoWortFrei(t.px,t.py-82*kr.fig,70))fbIsoWort(t.px,t.py-82*kr.fig,"PARADE","#cfe6ff"); }
    }
    // Zweikampf: Eisspritzer und Wort am Getroffenen, an der Bande auch dort
    for(const z of hkIsoKontakte()){
      const a=q(z.von), b=q(z.zu); if(!a||!b)continue;
      const mx=(a.px+b.px)/2, my=(a.py+b.py)/2;
      if(z.art==="check"){
        hkIsoEisspritzer(mx,my,z.rest);
        const v=z.zu, bande=Math.min(v.x-k.l,k.r-v.x,v.y-k.o,k.u-v.y);
        if(bande<HK_BANDE_NAH)fbIsoWort(b.px,b.py+34*kr.fig,"AN DIE BANDE","#ffd23a");
      } else {
        ctx.strokeStyle=css("--crit"); ctx.lineWidth=3; ctx.setLineDash([6,4]); ctx.beginPath(); ctx.moveTo(a.px,a.py-24*kr.fig); ctx.lineTo(b.px,b.py-10*kr.fig); ctx.stroke(); ctx.setLineDash([]);
      }
    }
    hkDsMarken(kr,punkte);
    hkVmSchild(kr,q);   // 34-06
    // Strafbank: Name und Restzeit (wie die Anzeigetafel auf Sendezeit gerechnet) ueber dem Sitzenden
    for(const u of FSTEAM[0].concat(FSTEAM[1])){
      if(!(u.strafeBis>fsT))continue;
      const duell=hkDsDuellPaar(); if(duell&&duell.includes(u))continue;   // waehrend des Duells sagt es die Tafel (zwei Schilder laegen uebereinander)
      const ziel=strafbankZiel(u); if(Math.hypot(u.x-ziel.x,u.y-ziel.y)>46)continue;   // das Schild erst auf der Bank
      const p=q(u); if(!p)continue;
      const r=Math.max(0,Math.ceil((u.strafeBis-fsT)*zeitFaktor())), text="STRAFBANK "+Math.floor(r/60)+":"+String(r%60).padStart(2,"0");
      ctx.font="700 12px 'Barlow Condensed',sans-serif"; ctx.textAlign="center"; ctx.textBaseline="middle";
      const br=ctx.measureText(text).width+12, y=p.py+36*kr.fig, tx=Math.max(br/2+4,Math.min(W-br/2-4,p.px));   // unter dem Namensschild, damit klar ist, wem es gehoert
      ctx.fillStyle="rgba(14,19,30,.92)"; ctx.fillRect(tx-br/2,y-9,br,18); ctx.strokeStyle=css(u.side===0?"--home":"--away"); ctx.lineWidth=1.6; ctx.strokeRect(tx-br/2,y-9,br,18);
      ctx.fillStyle="#fff"; ctx.fillText(text,tx,y+0.5);
    }
    ctx.restore();
  }

  // ---- Kamera: Puck, wer dabei ist, und bei Schuss/Pass Start und Ziel ------------------------------------------------------
  const HK_ISO_NAEHE=235;
  const hkIsoOrt=(u)=>hkIsoStellung(u)||u;   // die gezeigte Stelle
  function hkIsoPassen(){
    const alle=FSTEAM[0].concat(FSTEAM[1]);
    const bu=hkBuPassen(); if(bu)return bu;
    // Streit: die Kamera gehoert den Beteiligten (samt Platz fuer Koepfe und Schrift).
    const vmF=hkVmFokus(); if(vmF)return vmF;   // 34-06: Verletzung, die Kamera haelt drauf
    const f0=hkDsFokus();
    if(f0){ const n=f0.teil.length, x=f0.teil.reduce((a,u)=>a+u.x,0)/n, y=f0.teil.reduce((a,u)=>a+u.y,0)/n, r=f0.duell?45:f0.streit?34:f0.weicht?35:60;
      return f0.teil.map(u=>[u.x,u.y]).concat([[x-r,y],[x+r,y],[x-r*0.7,y-r*0.7],[x+r*0.7,y+r*0.7]]); }
    const tor=hkIsoTorFloat();
    if(tor&&(tor.life>1.1||hkDsTorSchnitt())){ const u=hkIsoMann(tor._spieler); if(u)return [[u.x,u.y],[korbXVon(u.side),H/2],[korbXVon(u.side),H/2-60]]; }
    if(done||!fsLive||fsT<1.2||fsLive.viertelpause)return alle.map(u=>{ const o=hkIsoOrt(u); return [o.x,o.y]; });
    const b=fsBall.sichtbar?{x:fsBall.x,y:fsBall.y}:{x:MID,y:H/2}, punkte=[[b.x,b.y]];
    for(const u of alle)if(Math.hypot(u.x-b.x,u.y-b.y)<HK_ISO_NAEHE)punkte.push([u.x,u.y]);
    const f=fsLive.ball.flug;
    if(f){ punkte.push([f.von.x,f.von.y],[f.nach.x,f.nach.y]); if(f.schuetze)punkte.push([f.schuetze.x,f.schuetze.y]); if(f.ziel&&f.art==="pass")punkte.push([f.ziel.x,f.ziel.y]); }
    for(const z of hkIsoKontakte())punkte.push([z.von.x,z.von.y],[z.zu.x,z.zu.y]);
    for(const u of alle)if(u.strafeBis-fsT>HK_STRAFE_DAUER-2.4)punkte.push([u.x,u.y],[u.x-50,u.y-75]);   // samt Platz fuer das Schild
    for(const seite of [0,1])if(Math.abs(b.x-korbXVon(seite))<300)punkte.push([korbXVon(seite),H/2]);
    return punkte;
  }
  const hkIsoGanz=()=>hkBuSzene()||hkVmFokus()||(hkDsFokus()||{}).weicht?[]:FSTEAM[0].concat(FSTEAM[1]).filter(stehtImTor).map(u=>{ const o=hkIsoOrt(u); return [u,o.x,o.y]; });
  // Ausrufe auf Deutsch (die Rechnung nennt den Save "SAVE!")
  const hkIsoWortFuer=(t)=>hkVmWortWeg()||(hkBuNah()&&(t==="TOR!"||t==="SAVE!"))?"":t==="SAVE!"?"PARIERT!":t==="BLOCK!"?"GEBLOCKT!":t;
  // Das Tor-Wort traegt den Namen des Schuetzen und steht unter ihm, mit Goldring um seine Fuesse.
  function hkIsoTorWort(f,q){
    if(f.txt!=="TOR!"||hkBuNah())return null;   // Aufstellung zum Anspiel steht: Tor-Wort ist weg
    ctx.save(); ctx.strokeStyle="#ffd34d"; ctx.lineWidth=3; ctx.globalAlpha=Math.max(0,Math.min(1,f.life*1.6));
    ctx.beginPath(); ctx.ellipse(q.px,q.py-2,24,11,0,0,6.3); ctx.stroke(); ctx.restore();
    return "TOR! "+q.u.n;
  }
  // Lesesonde (Sichtpruefung, Aufnahmen): was gerade laeuft. Read-only.
  function sondenHockeyIso(){ return {
    hockeyBully:()=>hkBuStand(),
    hockeyIsoStand:()=>{
      if(!fsLive)return null;
      const f=fsLive.ball.flug;
      return {t:fsT,done,punkte:[fsPunkte[0],fsPunkte[1]],
        flug:f?{art:f.art,ph:f.t/f.dauer,weite:Math.hypot(f.nach.x-f.von.x,f.nach.y-f.von.y),ausgang:f.hockey?f.hockey.ausgang:null,fern:!!f.fern}:null,
        frei:!!fsLive.ball.frei,traeger:fsBall.traegerId!=null?fsBall.traegerId:null,
        kontakte:hkIsoKontakte().map(z=>({art:z.art,von:z.von.n,zu:z.zu.n,abstand:Math.hypot(z.von.x-z.zu.x,z.von.y-z.zu.y),sturz:!!z.zu.down,bande:Math.min(z.zu.x-RINK().l,RINK().r-z.zu.x,z.zu.y-RINK().o,RINK().u-z.zu.y),rest:z.rest})),
        strafen:FSTEAM[0].concat(FSTEAM[1]).filter(u=>u.strafeBis>fsT).map(u=>({n:u.n,rest:u.strafeBis-fsT})),
        texte:floats.map(x=>({txt:x.txt,life:x.life})),
        leute:FSTEAM[0].concat(FSTEAM[1]).map(u=>({id:u.id,n:u.n,side:u.side,x:u.x,y:u.y,tw:!!u.torwart}))};
    }
  }; }
  feldIsoAnmelden("hockey",{
    aktiv:()=>!HS,   // Shootout (32-01) zeichnet weiter selbst
    uhr:()=>fsT+hkBu.uhr, gang:hkBuGang, blick:hkIsoBlick, blickFest:hkIsoBlickFest,
    T:30, Tmin:11, fig:1.15, get rand(){ if(hkBuNah())return {seite:70,oben:150,unten:120}; if(hkVmFokus())return {seite:70,oben:Math.round(H*0.24),unten:110}; const f=hkDsFokus(); return {seite:70,oben:f&&f.weicht?Math.round(H*0.45):112,unten:f&&f.streit?Math.round(H*0.3):82}; }, schnell:14, ganz:hkIsoGanz, daempfung:4, abstand:54, versatz:66, frei:true, bildMitte:0.56,
    mass:hkIsoMass, passen:hkIsoPassen, wort:hkIsoWortFuer, wortUnten:hkIsoTorWort, ballOben:true,
    hintergrund:hkIsoHintergrund, boden:hkIsoBoden, dinge:hkIsoDinge, ball:hkIsoBall, pose:hkIsoPose,zoom:()=>hkBuNah()?1.7:hkVmFokus()?2.3:hkDsZoom(),blass:(u)=>hkVmBlass(u)||hkDsBlass(u),platz:hkDsPlatz,bleibt:hkDsBleibtStehen,paarAbstand:hkDsPaarAbstand,tempo:()=>hkBuNah()?7:hkDsTempo(), marken:hkIsoMarken, figur:hkIsoFigurRahmen, schritt:100, stellung:hkIsoStellung
  });
  // </hash-aus>
