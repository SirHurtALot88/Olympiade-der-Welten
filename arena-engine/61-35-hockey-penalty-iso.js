  // <hash-aus> HOCKEY PENALTYSCHIESSEN ISO (23.12.): der Shootout auf der Feld-Iso-Buehne (61-30); reine Anzeige aus HS (32-01), kein rr(), zaehlt nicht zum Motor-Hash.
  // ==================== PENALTYSCHIESSEN IN DER RAUTE: TORENDE, PUCKREIHE, ANLAUF, TAEUSCHUNG, ABSCHLUSS ===============================
  // Gezeigt wird nur, was der Motor vorab gerechnet hat: Wege (hsPos), Schuesse (HS.schuesse: Puck, Entfernung, platziert oder direkt, Tor,
  // Parade, vorbei), Zaehler. Zwei Dinge sind eine Darstellung dieser Ergebnisse, nichts Neues an der Rechnung:
  //   TAEUSCHUNG  nur beim platzierten Schuss, in der Aufnahme-und-Abzug-Zeit an der Linie; der Torwart geht mit (beim Tor kommt er nicht
  //               mehr zurueck, bei der Parade schon).
  //   PFOSTEN     der knapp vorbei gesetzte Schuss (zielY<0). Er zaehlt wie jeder Fehlschuss: kein Tor, keine Parade.
  // Weltmass Meter wie in 32-01: Schusslinie x=0, Pucks bei x=-d, Torlinie x=+7, Torwart x=+5,5. Das Tor steht im Bild oben rechts und
  // oeffnet sich zur Kamera hin. Halle, Bande, Publikum und Puck kommen aus 61-32. Rueckweg wie 61-30: ?feldiso=0.
  const HSI_TOR=7, HSI_TW=5.5, HSI_POST=1.3, HSI_TIEFE=1.35, HSI_HOCH=1.45;
  const HSI_EIS=Object.freeze({x0:-18.4,x1:9.6,y0:-6.3,y1:4.6,ecke:2.4});
  // Meter -> Leinwandpunkt der Buehne (Massstab wie das Hockey-Feld, damit Tribuene, Kreise und Bande aus 61-32 passen).
  const hsiP=(x,y)=>{ const m=hkIsoMass(); return {x:MID+y/m.mx, y:H/2-x/m.my}; };
  const hsiAn=(kr,x,y,h)=>{ const p=hsiP(x,y); return fbIsoHoch(kr,p.x,p.y,h||0); };
  const hsiV=(x,y,h)=>{ const p=hsiP(x,y); return [p.x,p.y,h||0]; };
  const hsiKl=(v)=>Math.max(0,Math.min(1,v));
  const hsiFarbe=(seite)=>css(seite?"--away":"--home");
  const hsiLicht=(seite)=>css(seite?"--away-light":"--home-light")||hsiFarbe(seite);

  // ---- Was gerade laeuft ----------------------------------------------------------------------------------
  const hsiFenster=()=>hsFensterJetzt(fsT);
  // Der Puck, den der Schuetze gerade holt, fuehrt oder gerade abgezogen hat.
  function hsiDran(f,t){ return f?HS.schuesse.find(e=>e.fenster===f.nr&&t<e.tLos+0.2)||null:null; }
  // Der Abschluss, auf den die Kamera haelt: vom Ausholen bis kurz nach dem Einschlag.
  function hsiAbschluss(t){
    for(let i=HS.schuesse.length-1;i>=0;i--){ const e=HS.schuesse[i]; if(t>=e.tLos-0.2&&t<e.tAus+0.9)return e; }
    return null;
  }
  const hsiPfosten=(e)=>!e.tor&&e.vorbei&&e.zielY<0;
  const hsiParade=(e)=>!e.tor&&!e.vorbei;
  const hsiSeiteTaeuschung=(e)=>e.zielY>0?-1:1;
  // Quer-Ablage am Schlaeger (Meter) waehrend der Taeuschung: erst zur falschen Seite, dann herueber.
  function hsiPuckQuer(e,t){
    if(!e||e.direkt||t<e.tAbzug||t>e.tLos)return 0;
    const u=(t-e.tAbzug)/Math.max(0.05,e.tLos-e.tAbzug), s=hsiSeiteTaeuschung(e);
    if(u<0.45)return s*Math.sin(u/0.45*Math.PI/2);
    return s*(1-2*hsiKl((u-0.45)/0.35));
  }
  // Wo das gerechnete Ziel im Bild liegt (Meter): im Netz, am Pfosten, am Tor vorbei bzw. in der Fanghand.
  function hsiZiel(e){
    if(e.tor)return {x:HSI_TOR+0.1,y:e.zielY*2.6,h:0.55};
    if(hsiPfosten(e))return {x:HSI_TOR,y:-HSI_POST,h:0.75};
    if(e.vorbei)return {x:HSI_TOR+0.5,y:HSI_POST+1.0,h:0.45};
    return {x:HSI_TW-0.35,y:e.zielY*2.4,h:0.6};
  }
  // Querstellung des Torwarts: folgt der Taeuschung, rutscht dann zum Puck (Parade) oder kommt nicht mehr hin (Tor).
  function hsiTwQuer(tw,t){
    let e=null;
    for(const s of HS.schuesse){ if(s.tw!==tw)continue; if(t>=(s.direkt?s.tLos:s.tAbzug)&&t<s.tAus+1.0)e=s; }
    if(!e)return 0;
    const fake=e.direkt?0:hsiSeiteTaeuschung(e)*0.6, ziel=Math.max(-0.95,Math.min(0.95,hsiZiel(e).y));
    const geht=e.direkt?0:fake*hsiKl(((t-e.tAbzug)/Math.max(0.05,e.tLos-e.tAbzug)-0.15)/0.45);
    let y=geht;
    if(t>=e.tLos){
      const ph=hsiKl((t-e.tLos)/Math.max(0.05,e.tAus-e.tLos));
      const nach=e.tor?fake-Math.sign(e.zielY)*0.12:e.vorbei?ziel*0.5:ziel;
      y=fake+(nach-fake)*hsiKl(ph*1.6);
    }
    return y*(1-hsiKl((t-e.tAus-0.6)/0.4));
  }
  // Parade-Haltung (0..1): der Torwart geht tief.
  function hsiTief(tw,t){
    const e=HS.schuesse.find(s=>s.tw===tw&&hsiParade(s)&&t>=s.tLos&&t<s.tAus+0.55);
    return e?Math.min(hsiKl((t-e.tLos)/0.15),hsiKl((e.tAus+0.55-t)/0.2)):0;
  }
  // Die Rechnung laesst den Schuetzen im Moment des Schusses schon zum naechsten Puck laufen. Gezeigt bleibt er kurz stehen und
  // sieht dem Puck nach; den Rueckstand holt er auf dem Weg ein (beim Aufnehmen steht er wieder genau wie gerechnet).
  function hsiWeg(u,t){
    const f=hsiFenster(); if(!f||u!==f.schuetze)return hsPos(u,t);
    let e=null, n=null;
    for(const s of HS.schuesse){ if(s.fenster!==f.nr)continue; if(s.tLos<=t)e=s; else { n=s; break; } }
    if(!e)return hsPos(u,t);
    const halt=Math.min(e.tAus+0.35,n?n.tAuf-0.5:e.tAus+0.35), ziel=n?n.tAuf:halt+0.6;
    if(t>=ziel)return hsPos(u,t);
    const a=hsPos(u,e.tLos), b=hsPos(u,ziel), w=hsiKl((t-halt)/Math.max(0.05,ziel-halt));
    return {x:a.x+(b.x-a.x)*w,y:a.y+(b.y-a.y)*w};
  }
  // Gezeigte Stelle einer Figur in Metern. Die Bank der Rechnung liegt weit auseinander und weit hinten: hier rueckt sie zusammen.
  function hsiOrt(u){
    const t=fsT, p=hsiWeg(u,t), k=hsiKl(-p.y/6.5);
    let x=p.x+k*((-11.2+(p.x+13.4)*0.7)-p.x), y=p.y<0?p.y*0.72:p.y;
    const f=hsiFenster();
    if(f&&u===f.tw&&k<0.3)y+=hsiTwQuer(u,t);
    if(f&&u===f.schuetze){ const e=hsiDran(f,t); y+=0.35*hsiPuckQuer(e,t); }
    return {x,y};
  }
  const hsiStellung=(u)=>{ const o=hsiOrt(u); return hsiP(o.x,o.y); };
  const hsiImTor=(u,f)=>!!(f&&u===f.tw&&hsPos(u,fsT).y>-1.5);
  // Blickziel als Versatz zur eigenen Stelle (so will es die Buehne).
  const hsiBlickAuf=(u,x,y)=>{ const o=hsiStellung(u), z=hsiP(x,y); return {x:u.x+(z.x-o.x),y:u.y+(z.y-o.y)}; };
  function hsiBlick(u){
    const f=hsiFenster(); if(!f)return null;
    if(u===f.schuetze&&hsPos(u,fsT).y>-1.5)return hsiBlickAuf(u,HSI_TOR,0);
    const s=hsiOrt(f.schuetze); return hsiBlickAuf(u,s.x,s.y);
  }
  // Der Torwart schaut zum Puck, auch wenn er rutscht.
  function hsiBlickFest(u){
    const f=hsiFenster(); if(done||!f)return null;
    // Schuetze: von der Taeuschung bis zum Ende des Schusses fest zum Tor (das Pendeln am Schlaeger dreht ihn sonst weg).
    if(u===f.schuetze)return HS.schuesse.some(e=>e.fenster===f.nr&&fsT>=(e.direkt?e.tLos-0.6:e.tAbzug)&&fsT<e.tAus+0.3)?hsiBlickAuf(u,HSI_TOR,0):null;
    if(!hsiImTor(u,f))return null;
    const p=hsiPuckLage(fsT), s=hsiOrt(f.schuetze);
    const z=p&&p.x<HSI_TW-0.4?p:s;
    return hsiBlickAuf(u,z.x,z.y*0.3);   // quer gedaempft: sonst liest sich der Blick schraeg zum Puck als Blick zum Zuschauer
  }

  // ---- Puck ---------------------------------------------------------------------------------------------
  // Lage des geschossenen bzw. gefuehrten Pucks in Metern, sonst null.
  function hsiPuckLage(t){
    const f=hsFensterJetzt(t); if(!f)return null;
    // ein geschossener Puck hat Vorrang vor dem naechsten in der Hand
    let flug=null;
    for(let i=HS.schuesse.length-1;i>=0;i--){ const e=HS.schuesse[i]; if(t>=e.tLos&&t<e.tAus+0.8){ flug=e; break; } }
    if(flug){
      const e=flug, z=hsiZiel(e), von={x:e.ausX+0.3,y:0.85-(e.direkt?0:0.6*hsiSeiteTaeuschung(e)),h:0.12};
      if(t<e.tAus){
        const a=(t-e.tLos)/Math.max(0.01,e.tAus-e.tLos);
        return {x:von.x+(z.x-von.x)*a,y:von.y+(z.y-von.y)*a,h:von.h+(z.h-von.h)*a+Math.sin(a*Math.PI)*0.25,e,flug:true,von,alpha:1};
      }
      const d=t-e.tAus;
      if(e.tor){ const q=hsiKl(d/0.18); return {x:z.x+(HSI_TOR+HSI_TIEFE*0.65-z.x)*q,y:z.y*(1-0.1*q),h:z.h*(1-q)+0.06,e,alpha:1,netz:true}; }
      const q=hsiKl(d/0.8), alpha=1-hsiKl((d-0.45)/0.35);
      if(hsiPfosten(e))return {x:z.x-2.2*q,y:z.y-1.9*q,h:Math.max(0.06,z.h*(1-q)+Math.sin(q*Math.PI)*0.5),e,alpha};
      if(e.vorbei)return {x:z.x+(HSI_EIS.x1-0.4-z.x)*hsiKl(d/0.3),y:z.y+0.7*q,h:Math.max(0.06,z.h*(1-q*2)),e,alpha};
      return {x:z.x-1.9*q,y:z.y+(e.zielY<0?-1.5:1.5)*q,h:Math.max(0.06,z.h*(1-q)+Math.sin(q*Math.PI)*0.35),e,alpha};
    }
    const e=HS.schuesse.find(s=>s.fenster===f.nr&&t>=s.tAuf&&t<s.tLos);
    if(!e)return null;
    const s=hsiOrt(e.schuetze);
    return {x:s.x+0.3,y:s.y+0.85+hsiPuckQuer(e,t)*0.6,h:0.06,e,gefuehrt:true,alpha:1};   // neben dem Koerper: sonst liegt der Puck beim Ausholen ueber der Figur
  }
  function hsiBall(){
    if(done||!HS)return null;
    const p=hsiPuckLage(fsT); if(!p||p.netz)return null;
    const q=hsiP(p.x,p.y);
    return {x:q.x,y:q.y,h:p.h,traeger:null,zeichne:(kr,px,py)=>{
      const g=1.05*kr.fig, oben=py-p.h*kr.T;
      if(p.flug){
        const a=hsiP(p.von.x,p.von.y), b=hsiP(p.x,p.y);
        hkIsoSchweif(kr,a,b,p.e.direkt?"214,52,58":"40,110,224",0.95,p.e.direkt?8:6,false);
      }
      if(p.h>0.25)feldIsoSchatten(px,py,6*g);
      ctx.save(); ctx.globalAlpha=p.alpha; hkIsoPuckMalen(px,oben-2,g,false); ctx.restore();
    }};
  }

  // ---- Schlaeger (und Schienen des Torwarts) ------------------------------------------------------------------
  function hsiStockLage(kr,u,px,py){
    const f=hsiFenster(), s=feldIsoSpur.get(u), laeuft=s&&(s.dx||s.dy), tw=hsiImTor(u,f), f0=kr.fig;
    const ort=hsiOrt(u), bank=ort.y<-3.5;
    let dx=1,dy=0;                                            // Meter: zum Tor
    if(tw){ dx=-1; dy=0; }
    const bild=(mx,my)=>{ const a=hsiP(0,0), b=hsiP(mx,my), vx=kr.m[0]*(b.x-a.x)+kr.m[2]*(b.y-a.y), vy=kr.m[1]*(b.x-a.x)+kr.m[3]*(b.y-a.y), n=Math.hypot(vx,vy)||1; return [vx/n,vy/n]; };
    let [vx,vy]=bild(dx,dy);
    if(!tw&&laeuft){ const n=Math.hypot(kr.m[0]*s.dx+kr.m[2]*s.dy,kr.m[1]*s.dx+kr.m[3]*s.dy)||1; vx=(kr.m[0]*s.dx+kr.m[2]*s.dy)/n; vy=(kr.m[1]*s.dx+kr.m[3]*s.dy)/n; }
    let hoch=0, weit=1, quer=0;
    const e=f&&u===f.schuetze?hsiDran(f,fsT):null;
    if(e){
      if(fsT>=e.tLos-0.3&&fsT<e.tLos){ vx=-vx; vy=-vy; hoch=e.direkt?34:18; }
      else if(fsT>=e.tLos){ weit=1.3; hoch=e.direkt?16:6; }
      else quer=hsiPuckQuer(e,fsT);
    }
    const seite=bank?1:vx>=0?1:-1, [qx,qy]=bild(0,1);
    const qw=quer*kr.T*0.75;
    return {vy,tw,bank,
      gx:px+seite*3*f0, gy:py-23*f0,
      hx:px+seite*(Math.max(Math.abs(vx)*18*weit,16)+6)*f0+qx*qw, hy:py+(Math.max(vy*9*weit,-3)+2-hoch)*f0+qy*qw,
      bx:px+seite*(Math.max(Math.abs(vx)*29*weit,28)+8)*f0+qx*qw, by:py+(Math.max(vy*15*weit,-4)+2-hoch*1.2)*f0+qy*qw};
  }
  function hsiStockMalen(kr,l){
    const f=kr.fig;
    ctx.save(); ctx.lineCap="round";
    if(l.bank){ l={...l,hx:l.gx+9*f,hy:l.gy+27*f,bx:l.gx+18*f,by:l.gy+27*f}; }
    ctx.strokeStyle="#1b0f06"; ctx.lineWidth=4.6*f; ctx.beginPath(); ctx.moveTo(l.gx,l.gy); ctx.lineTo(l.hx,l.hy); ctx.stroke();
    ctx.strokeStyle="#a8743c"; ctx.lineWidth=(l.tw?3.6:2.6)*f; ctx.beginPath(); ctx.moveTo(l.gx,l.gy); ctx.lineTo(l.hx,l.hy); ctx.stroke();
    ctx.strokeStyle="#0d0d10"; ctx.lineWidth=(l.tw?5.6:4.6)*f; ctx.beginPath(); ctx.moveTo(l.hx,l.hy); ctx.lineTo(l.bx,l.by); ctx.stroke();
    ctx.restore();
  }
  // Schienen vor den Beinen: daran erkennt man den Torwart auf den ersten Blick; in der Parade breit und tief.
  function hsiSchienen(kr,u,px,py,tief){
    const f=kr.fig, farbe=hsiFarbe(u.side), ab=(6+9*tief)*f, hoch=(19-7*tief)*f, br=(8+3*tief)*f;
    ctx.save(); ctx.lineWidth=1.3; ctx.strokeStyle="#0b0f17";
    for(const s of [-1,1]){
      ctx.fillStyle="#eef3f8"; ctx.beginPath();
      if(ctx.roundRect)ctx.roundRect(px+s*ab-br/2,py-hoch+1,br,hoch,3*f); else ctx.rect(px+s*ab-br/2,py-hoch+1,br,hoch);
      ctx.fill(); ctx.stroke();
      ctx.fillStyle=farbe; ctx.fillRect(px+s*ab-br/2+1,py-hoch*0.62,br-2,3*f);
    }
    ctx.restore();
  }
  function hsiFigur(kr,u,px,py,zeichnen){
    const f=hsiFenster(), tw=hsiImTor(u,f), tief=tw?hsiTief(u,fsT):0;
    const l=hsiStockLage(kr,u,px,py), hinten=!l.bank&&l.vy<-0.25;
    if(hinten)hsiStockMalen(kr,l);
    // Die Schlag- und Treffer-Bilder der Rechnung aus: Ausholen und Parade zeigen Schlaeger und Haltung selbst.
    const art=u.vizArt, prog=u.vizArtProg;
    u.vizArt=null; u.vizArtProg=0; hkIsoEigenerStock=true;
    ctx.save();
    if(tief){ ctx.translate(px,py); ctx.scale(1+0.14*tief,1-0.2*tief); ctx.translate(-px,-py); }
    try{ zeichnen(); } finally{ ctx.restore(); hkIsoEigenerStock=false; u.vizArt=art; u.vizArtProg=prog; }
    if(tw)hsiSchienen(kr,u,px,py,tief);
    if(!hinten)hsiStockMalen(kr,l);
  }

  // ---- Halle und Eis --------------------------------------------------------------------------------------
  function hsiUmriss(){
    const k=HSI_EIS, e=k.ecke, p=[];
    const ecke=(a,c,b)=>{ for(let i=1;i<=7;i++){ const t=i/7, s=1-t; p.push([s*s*a[0]+2*s*t*c[0]+t*t*b[0], s*s*a[1]+2*s*t*c[1]+t*t*b[1]]); } };
    const gerade=(a,b)=>{ const n=Math.max(1,Math.round(Math.hypot(b[0]-a[0],b[1]-a[1])/3)); for(let i=1;i<=n;i++)p.push([a[0]+(b[0]-a[0])*i/n, a[1]+(b[1]-a[1])*i/n]); };
    p.push([k.x0+e,k.y0]);
    gerade([k.x0+e,k.y0],[k.x1-e,k.y0]); ecke([k.x1-e,k.y0],[k.x1,k.y0],[k.x1,k.y0+e]);
    gerade([k.x1,k.y0+e],[k.x1,k.y1-e]); ecke([k.x1,k.y1-e],[k.x1,k.y1],[k.x1-e,k.y1]);
    gerade([k.x1-e,k.y1],[k.x0+e,k.y1]); ecke([k.x0+e,k.y1],[k.x0,k.y1],[k.x0,k.y1-e]);
    gerade([k.x0,k.y1-e],[k.x0,k.y0+e]); ecke([k.x0,k.y0+e],[k.x0,k.y0],[k.x0+e,k.y0]);
    return p;
  }
  const hsiBande=(()=>{
    let merk=null;
    return ()=>merk||(merk=hsiUmriss().slice(1).map((b,i,a)=>{
      const p=i?a[i-1]:hsiUmriss()[0], mx=(p[0]+b[0])/2-(HSI_EIS.x0+HSI_EIS.x1)/2, my=(p[1]+b[1])/2-(HSI_EIS.y0+HSI_EIS.y1)/2;
      const va=hsiP(p[0],p[1]), vb=hsiP(b[0],b[1]);
      // zur Kamera (unten im Bild) zeigt die Seite mit groesserem y und kleinerem x
      return {a:[va.x,va.y],b:[vb.x,vb.y],nah:my/((HSI_EIS.y1-HSI_EIS.y0)/2)-mx/((HSI_EIS.x1-HSI_EIS.x0)/2)>0.05};
    }));
  })();
  function hsiHintergrund(kr){
    const K=HSI_EIS;
    const feld=(x0,x1,y0,y1,farbe)=>fbIsoFlaeche(kr,[hsiV(x0,y0),hsiV(x1,y0),hsiV(x1,y1),hsiV(x0,y1)],farbe);
    feld(K.x0-30,K.x1+26,K.y0-26,K.y1+22,"#171c27");
    feld(K.x0-2,K.x1+1.6,K.y0-1.6,K.y1+1.6,"#262c39");
    // Tribuenen mit Publikum: an der fernen Laengsseite (oben links) und hinter dem Tor (oben rechts)
    hkIsoTribuene(kr,false,hsiP(K.x1+2,0).y,hsiP(K.x0-4,0).y,hsiP(0,K.y0-1.6).x,-1);
    hkIsoTribuene(kr,true,hsiP(0,K.y0-1.6).x,hsiP(0,K.y1+2).x,hsiP(K.x1+1.8,0).y,-1);
  }
  function hsiBoden(oc){
    const K=HSI_EIS, m=hkIsoMass(), umriss=hsiBande();
    if(!hkIsoEisBild)hkIsoEisBild=feldIsoBild("/sprites/arena/boden_eis.png");
    const weg=()=>{ oc.beginPath(); umriss.forEach((s,i)=>{ i?oc.lineTo(s.b[0],s.b[1]):(oc.moveTo(s.a[0],s.a[1]),oc.lineTo(s.b[0],s.b[1])); }); oc.closePath(); };
    const o=hsiP(K.x1,K.y0), u=hsiP(K.x0,K.y1);
    oc.save();
    const eis=oc.createLinearGradient(o.x,o.y,u.x,u.y);
    eis.addColorStop(0,"#d7e7f2"); eis.addColorStop(0.5,"#eef6fb"); eis.addColorStop(1,"#cfe0ee");
    weg(); oc.fillStyle=eis; oc.fill(); weg(); oc.clip();
    if(feldIsoDa(hkIsoEisBild)){ oc.imageSmoothingEnabled=false; oc.globalAlpha=0.22; oc.fillStyle=oc.createPattern(hkIsoEisBild,"repeat"); oc.fillRect(o.x,o.y,u.x-o.x,u.y-o.y); oc.globalAlpha=1; }
    oc.lineWidth=1; oc.strokeStyle="rgba(120,150,185,.22)";
    for(let i=0;i<70;i++){
      const x=o.x+kernHash(i,1,91)*(u.x-o.x), y=o.y+kernHash(i,2,91)*(u.y-o.y), r=14+kernHash(i,3,91)*40, a=kernHash(i,4,91)*6.3;
      oc.beginPath(); oc.arc(x,y,r,a,a+0.9+kernHash(i,5,91)); oc.stroke();
    }
    // Linie quer zum Anlauf bei x (Meter)
    const quer=(x,farbe,breite,y0,y1,strich)=>{ const a=hsiP(x,y0==null?K.y0:y0), b=hsiP(x,y1==null?K.y1:y1); oc.strokeStyle=farbe; oc.lineWidth=breite; if(strich)oc.setLineDash(strich); oc.beginPath(); oc.moveTo(a.x,a.y); oc.lineTo(b.x,b.y); oc.stroke(); oc.setLineDash([]); };
    quer(HSI_TOR,"rgba(198,42,48,.9)",4);
    quer(0,"rgba(32,80,184,.95)",7,-3.2,3.2,[13,8]);
    quer(-10.5,"rgba(32,80,184,.85)",9);
    // Torraum
    const t=hsiP(HSI_TOR,0), rm=2.1;
    oc.fillStyle="rgba(70,140,215,.45)"; oc.strokeStyle="rgba(198,42,48,.85)"; oc.lineWidth=2.4;
    oc.beginPath(); oc.ellipse(t.x,t.y,rm/m.mx,rm/m.my,0,0,Math.PI); oc.closePath(); oc.fill(); oc.stroke();
    // Bullykreise vor dem Tor
    for(const s of [-1,1]){
      const b=hsiP(3.0,s*3.6);
      oc.strokeStyle="rgba(198,42,48,.6)"; oc.lineWidth=2.4; hkIsoKreis(oc,b.x,b.y,1.9); oc.stroke();
      oc.fillStyle="rgba(198,42,48,.8)"; hkIsoKreis(oc,b.x,b.y,0.3); oc.fill();
    }
    // Schrift laeuft laengs des Anlaufs (im Bild nach rechts oben)
    const schrift=(text,x,y,meter,farbe,alpha,font,breit)=>{
      const p=hsiP(x,y); oc.save(); oc.translate(p.x,p.y); oc.rotate(-Math.PI/2);
      let gr=meter/m.my; oc.font=font.replace("#",String(gr)); const br=oc.measureText(text).width, max=breit/m.my;
      if(br>max){ gr*=max/br; oc.font=font.replace("#",String(gr)); }
      oc.globalAlpha=alpha; oc.fillStyle=farbe; oc.textAlign="center"; oc.textBaseline="middle"; oc.fillText(text,0,0); oc.restore();
    };
    for(const s of [0,1]){
      const name=String(VEREIN[s]&&VEREIN[s].name||(s?"Gast":"Heim")).toUpperCase();
      schrift(name,-5,s?2.9:-2.5,1.5,hsiFarbe(s),0.5,"400 #px 'RaniraSeason',Georgia,serif",9);
    }
    schrift("SCHUSSLINIE",0,4.0,0.55,"#2050b8",0.95,"800 #px 'Barlow Condensed',sans-serif",3);
    // Torlicht: rotes Leuchten hinter dem Tor
    if(hsiTorFrisch()){ const h=hsiP(HSI_TOR+1.2,0); oc.globalAlpha=0.32+0.3*Math.sin(jetztMs()/90); oc.fillStyle="#ff2d2d"; hkIsoKreis(oc,h.x,h.y,2.6); oc.fill(); oc.globalAlpha=1; }
    oc.restore();
  }
  const hsiTorFrisch=()=>HS.schuesse.some(e=>e.tor&&fsT>=e.tAus&&fsT<e.tAus+1.4);

  // Zuschauer hinter einer niedrigen Absperrung auf der kameranahen Seite, damit die Halle rundum lebt.
  function hsiVorne(kr){
    const K=HSI_EIS, y=K.y1+2.2;
    fbIsoFlaeche(kr,[hsiV(K.x0-6,y,0),hsiV(K.x1+1,y,0),hsiV(K.x1+1,y,0.5),hsiV(K.x0-6,y,0.5)],"#232a3a");
    for(let i=0,x=K.x0-4;x<K.x1;i++,x+=2.9){
      if(kernHash(i,3,97)<0.12)continue;
      const p=hsiP(x,y+1.1); hkIsoGruppe(kr,p.x,p.y,0.1,i,7,97);
    }
  }

  // ---- Tor, Bank, Huetchen -----------------------------------------------------------------------------------
  function hsiTorBau(kr){
    const x=HSI_TOR, hi=HSI_TOR+HSI_TIEFE, p=HSI_POST, h=HSI_HOCH, netz="rgba(246,249,253,.34)";
    const F=(a,farbe)=>fbIsoFlaeche(kr,a.map(q=>hsiV(q[0],q[1],q[2])),farbe), A=(mx,my,mh)=>hsiAn(kr,mx,my,mh);
    ctx.save();
    F([[hi,-p,0],[hi,p,0],[hi,p,h*0.75],[hi,-p,h*0.75]],netz);
    F([[x,-p,0],[hi,-p,0],[hi,-p,h*0.75],[x,-p,h]],netz);
    F([[x,p,0],[hi,p,0],[hi,p,h*0.75],[x,p,h]],netz);
    F([[x,-p,h],[x,p,h],[hi,p,h*0.75],[hi,-p,h*0.75]],netz);
    ctx.strokeStyle="rgba(90,104,124,.65)"; ctx.lineWidth=0.9; ctx.beginPath();
    for(let i=1;i<8;i++){ const y=-p+2*p*i/8, a=A(hi,y,0), b=A(hi,y,h*0.75), c=A(x,y,h); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); }
    for(let i=1;i<4;i++){ const z=h*0.75*i/4, a=A(hi,-p,z), b=A(hi,p,z); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); }
    ctx.stroke();
    // der Puck liegt nach dem Tor im Netz
    for(const e of HS.schuesse)if(e.tor&&fsT>=e.tAus&&fsT<e.tAus+0.8){ const l=hsiPuckLage(fsT); if(l&&l.netz&&l.e===e){ const q=A(l.x,l.y,l.h); hkIsoPuckMalen(q[0],q[1],1.05*kr.fig,false); } }
    const a=A(x,-p,0), b=A(x,-p,h), c=A(x,p,h), d=A(x,p,0), e=A(hi,-p,0), f=A(hi,p,0);
    ctx.lineCap="round"; ctx.lineJoin="round";
    ctx.strokeStyle="#c7343a"; ctx.lineWidth=2.4; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(f[0],f[1]); ctx.lineTo(d[0],d[1]); ctx.stroke();
    for(const [farbe,breite] of [["rgba(60,6,8,.85)",kr.T*0.11+2.4],["#e03a3f",kr.T*0.11]]){
      ctx.strokeStyle=farbe; ctx.lineWidth=breite; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(b[0],b[1]); ctx.lineTo(c[0],c[1]); ctx.lineTo(d[0],d[1]); ctx.stroke();
    }
    // Lampe
    const l=A(hi,0,h*0.75), o=A(hi,0,h*0.75+0.55), an=hsiTorFrisch();
    ctx.strokeStyle="#6d7480"; ctx.lineWidth=2.5; ctx.beginPath(); ctx.moveTo(l[0],l[1]); ctx.lineTo(o[0],o[1]); ctx.stroke();
    if(an){ ctx.globalAlpha=0.4+0.3*Math.sin(jetztMs()/80); ctx.fillStyle="#ff6b5e"; ctx.beginPath(); ctx.arc(o[0],o[1],0.38*kr.T,0,6.3); ctx.fill(); ctx.globalAlpha=1; }
    ctx.fillStyle=an?"#ff3b30":"#5a1f1f"; ctx.beginPath(); ctx.arc(o[0],o[1],0.14*kr.T,0,6.3); ctx.fill();
    ctx.restore();
  }
  function hsiBank(kr,seite){
    const team=FSTEAM[seite]||[]; if(!team.length)return;
    const xs=team.map(u=>-11.2+(hsBankPlatz(u).x+13.4)*0.7), x0=Math.min(...xs)-0.6, x1=Math.max(...xs)+0.6, y=-5.35;
    const F=(a,farbe)=>fbIsoFlaeche(kr,a.map(q=>hsiV(q[0],q[1],q[2])),farbe);
    ctx.save(); ctx.globalAlpha=0.9; F([[x0,y-0.25,0],[x1,y-0.25,0],[x1,y-0.25,0.95],[x0,y-0.25,0.95]],hsiFarbe(seite)); ctx.restore();
    F([[x0,y-0.2,0.45],[x1,y-0.2,0.45],[x1,y+0.3,0.45],[x0,y+0.3,0.45]],"#a07c50");
    F([[x0,y+0.3,0.25],[x1,y+0.3,0.25],[x1,y+0.3,0.45],[x0,y+0.3,0.45]],"#6b5134");
  }
  function hsiHuetchen(kr,p,nr,dran){
    const s=kr.T/40;
    ctx.save();
    ctx.fillStyle="#f2762e"; ctx.strokeStyle="rgba(30,10,0,.8)"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.moveTo(p[0],p[1]-16*s); ctx.lineTo(p[0]+7*s,p[1]); ctx.lineTo(p[0]-7*s,p[1]); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.fillStyle="rgba(255,255,255,.9)"; ctx.fillRect(p[0]-3.6*s,p[1]-9.5*s,7.2*s,2.4*s);
    hsText(String(nr),p[0],p[1]+8,{px:10,gewicht:"800",farbe:dran?"#10141d":"#fff",box:dran?"#ffd23a":"rgba(13,19,29,.8)",pad:3});
    ctx.restore();
  }
  function hsiDinge(kr){
    const liste=[], f=hsiFenster(), t=fsT, R=HS_REGEL;
    hsiBande().forEach((s,i)=>{
      if(s.nah)liste.push({t:-5e6+i,zeichne:()=>hkIsoBandenStueck(kr,s,HK_ISO_BANDE_NAH_HOCH,HK_ISO_BANDE_NAH_HOCH,0.85,i)});
      else liste.push({t:-1e7+Math.min(kernTiefe(kr,s.a[0],s.a[1]),kernTiefe(kr,s.b[0],s.b[1])),zeichne:()=>hkIsoBandenStueck(kr,s,HK_ISO_BANDE_HOCH,HK_ISO_GLAS_HOCH,1,i)});
    });
    for(const s of [0,1])liste.push({t:-4e6+s,zeichne:()=>hsiBank(kr,s)});
    liste.push({t:-3e6,zeichne:()=>hsiVorne(kr)});
    liste.push({t:hsiAn(kr,HSI_TOR,0)[1],zeichne:()=>hsiTorBau(kr)});
    // Puckreihe des laufenden Fensters: Huetchen mit Nummer, liegende Pucks verschwinden, sobald sie geholt sind
    const eigene=f?hsSchuesseVon(f):[], dran=f?hsiDran(f,t):null;
    for(let k=0;k<R.pucks;k++){
      const d=R.ersterPuck+k*R.schritt; if(-d<HSI_EIS.x0+0.8)break;
      const e=eigene.find(s=>s.puck===k)||null, p=hsiAn(kr,-d,1.0);
      liste.push({t:p[1],zeichne:()=>hsiHuetchen(kr,p,k+1,!!(dran&&dran.puck===k&&t>=f.ansage))});
      if(!done&&f&&t>=f.ansage&&!(e&&t>=e.tAuf)){
        const q=hsiAn(kr,-d,0.2);
        liste.push({t:q[1]-30,zeichne:()=>hkIsoPuckMalen(q[0],q[1],0.8*kr.fig,false)});
      }
    }
    return liste;
  }

  // ---- Schilder, Rufe, Kopfleiste -------------------------------------------------------------------------
  const hsiKurz=(n)=>{ const s=String(n||""); return s.length>18?s.slice(0,17)+"…":s; };
  function hsiSchild(u){
    const f=hsiFenster();
    if(f&&!done&&fsT>=f.ansage){
      if(u===f.schuetze)return "SCHÜTZE · "+hsiKurz(u.n);
      if(u===f.tw)return "TOR · "+hsiKurz(u.n);
    }
    return kernKuerzel(u);
  }
  // Was der Schuetze gerade tut - ein Wort, damit Anlauf, Taeuschung und Schuss auseinanderzuhalten sind.
  function hsiSchritt(e,t){
    if(!e)return null;
    if(t<e.tAuf)return ["holt den Puck","#c3ccd8"];
    if(e.direkt)return t<e.tLos-0.3?["direkt vom Puck","#ffd23a"]:["SCHLAGSCHUSS","#ff8a6a"];
    if(t<e.tAbzug)return ["ANLAUF","#9fd0ff"];
    if(t<e.tLos-0.3)return ["TÄUSCHUNG","#d9a6ff"];
    return ["SCHUSS","#ffd23a"];
  }
  const HSI_RUF={tor:["TOR!","#ffd76b","rgba(160,22,22,.95)",30],parade:["PARADE!","#fff","rgba(32,80,184,.95)",24],pfosten:["PFOSTEN!","#10141d","rgba(238,243,248,.97)",24],vorbei:["VORBEI","#fff","rgba(70,78,92,.95)",20]};
  const hsiRufArt=(e)=>e.tor?"tor":hsiPfosten(e)?"pfosten":e.vorbei?"vorbei":"parade";
  function hsiStern(x,y,r,farbe,alpha){
    ctx.save(); ctx.globalAlpha=alpha; ctx.strokeStyle=farbe; ctx.lineWidth=3; ctx.lineCap="round";
    for(let i=0;i<10;i++){ const w=i*Math.PI/5; ctx.beginPath(); ctx.moveTo(x+Math.cos(w)*r*0.45,y+Math.sin(w)*r*0.45); ctx.lineTo(x+Math.cos(w)*r,y+Math.sin(w)*r); ctx.stroke(); }
    ctx.restore();
  }
  function hsiMarken(kr,punkte){
    const t=fsT, f=hsiFenster(), R=HS_REGEL;
    ctx.save();
    // Abschluss: Funken am Pfosten, Eis am Torwart, Ruf neben dem Tor
    let e=null; for(const s of HS.schuesse)if(t>=s.tAus&&t<s.tAus+1.1)e=s;
    if(e){
      const d=t-e.tAus, art=hsiRufArt(e), z=hsiZiel(e), q=hsiAn(kr,z.x,z.y,z.h);
      if(art==="pfosten"&&d<0.4){ const p=hsiAn(kr,HSI_TOR,-HSI_POST,0.75); hsiStern(p[0],p[1],10+40*d,"#ffd23a",1-d/0.4); }
      if(art==="parade"&&d<0.3)hkIsoEisspritzer(q[0],q[1],1-d/0.3);
      const [wort,farbe,box,px]=HSI_RUF[art], o=hsiAn(kr,HSI_TOR,0,HSI_HOCH);
      const x=Math.max(250,Math.min(W-250,o[0]+92*kr.fig)), y=Math.max(112,Math.min(330,o[1]-8));   // nicht hoeher: sonst spiegelt ihn die Szene-Fortsetzung nach oben
      hsText(wort,x,y,{px,haus:true,gewicht:"400",farbe,box,rand:"#10141d",pad:12});
    }
    // ueber dem Schuetzen: Schuss Nummer, Restzeit und was er gerade tut
    const q=f?punkte.find(p=>p.u===f.schuetze):null;
    if(q&&!done&&t>=f.start&&t<f.ende){
      const rest=f.start+R.fenster-t, dran=hsiDran(f,t), eigene=hsSchuesseVon(f);
      const letzter=dran||eigene[eigene.length-1];
      const txt=(letzter?"Schuss "+(letzter.puck+1)+" · "+hsKomma(R.ersterPuck+letzter.puck*R.schritt)+" m":"Schuss 1")+" · "+(rest>0?hsKomma(rest)+" s":"letzter Puck");
      // rechts neben und unter dem Schuetzen liegt freies Eis (oben stehen Bank und Tor); steht dort jemand, weicht der Kasten aus
      const s=hsiSchritt(dran,t);
      ctx.font="800 13px "+HS_SCHRIFT_ZAHL;
      const halb=ctx.measureText(txt).width/2+8;
      const orte=[[halb+52*kr.fig,-24],[halb+40*kr.fig,6],[-halb-52*kr.fig,-24],[0,-112*kr.fig],[halb+90*kr.fig,30]].map(([dx,dy])=>[q.px+dx,q.py+dy]);
      const frei=([x,y])=>x-halb>200&&x+halb<W-200&&y>84&&y+28<H-96&&!punkte.some(o=>o!==q&&Math.abs(o.px-x)<halb+14*kr.fig&&y+28>o.py-66*kr.fig&&y-12<o.py+22);
      const [x,y]=orte.find(frei)||orte[0];
      hsText(txt,x,y,{px:13,gewicht:"800",farbe:"#fff",box:rest>5?"rgba(13,19,29,.92)":"#b3261e",rand:hsiFarbe(f.seite),pad:6});
      if(s)hsText(s[0],x,y+19,{px:14,haus:true,gewicht:"400",farbe:s[1],box:"rgba(13,19,29,.92)",pad:7});
    }
    hsiKopf(f,t);
    ctx.restore();
  }
  // Leiste oben: wer schiesst, wer im Tor steht, der wievielte Schuss, wie es steht. Vor dem Fenster die Ansage.
  function hsiKopf(f,t){
    if(!f||done)return;
    const gleich=t<f.start;
    const stand=hsSeiten(), y=24;
    const eigene=hsSchuesseVon(f), imF=eigene.filter(e=>t>=e.tAus), tore=imF.filter(e=>e.tor).length;
    const dran=hsiDran(f,t), schuss=dran?dran.puck+1:eigene.length||1;
    const teile=[
      [(gleich?"GLEICH: ":"SCHIESST: ")+hsiKurz(f.schuetze.n),hsiLicht(f.seite),hsiFarbe(f.seite)],
      ["IM TOR: "+(f.tw?hsiKurz(f.tw.n):"—"),"#fff",hsiFarbe(1-f.seite)],
      [gleich?"Start in "+hsKomma(Math.max(0,f.start-t))+" s":"Schuss "+schuss+" · "+tore+(tore===1?" Tor":" Tore")+" in diesem Lauf","#fff",null],
      [(HS.wertung==="solo"?"Duelle ":"Stand ")+hsZahl(stand[0])+" : "+hsZahl(stand[1]),"#ffd23a",null]
    ];
    ctx.save(); ctx.font="800 15px "+HS_SCHRIFT_ZAHL;
    const br=teile.map(z=>ctx.measureText(z[0]).width+22), ges=br.reduce((a,b)=>a+b,0);
    let x=W/2-ges/2;
    ctx.fillStyle="rgba(13,17,24,.93)"; ctx.beginPath();
    if(ctx.roundRect)ctx.roundRect(x-6,y-15,ges+12,30,6); else ctx.rect(x-6,y-15,ges+12,30);
    ctx.fill();
    ctx.textAlign="center"; ctx.textBaseline="middle";
    teile.forEach((z,i)=>{
      if(z[2]){ ctx.fillStyle=z[2]; ctx.fillRect(x+4,y+10,br[i]-8,3); }
      ctx.fillStyle="#fff"; if(i===3)ctx.fillStyle=z[1]; ctx.fillText(z[0],x+br[i]/2,y-1);
      x+=br[i];
    });
    ctx.restore();
    // Die Szene-Fortsetzung der App (arena-szenen-fortsetzung.ts) spiegelt den oberen Bildrand nach oben: die Leiste nicht mitnehmen.
    if(cv.dataset)cv.dataset.fortsetzungOhneKopf=String((y+18)/H);
  }
  // Nach der Buehne: Anzeigen der alten Ansicht unten (gleiche Zaehler); der knappe Fehlschuss heisst auch dort Pfosten.
  function hsiUeber(){
    const f=hsiFenster(), t=fsT;
    hsZeichneHud(f,t);
    if(f){
      const x0=W*0.215+250, y0=H-66;
      for(const e of hsSchuesseVon(f))if(t>=e.tAus&&hsiPfosten(e)){
        const x=x0+e.puck*27;
        ctx.save(); ctx.fillStyle="#2a313c"; ctx.fillRect(x+1,y0+27,22,13); ctx.restore();
        hsText("PF",x+12,y0+33,{px:9,gewicht:"800",farbe:"#fff"});
      }
    }
    hsZeichneAblauf(f,t);
    hsZeichneRegeln();
  }

  // ---- Kamera und Anmeldung ------------------------------------------------------------------------------
  function hsiPassen(){
    const t=fsT, f=hsiFenster(), punkte=[];
    const dazu=(x,y)=>{ const p=hsiP(x,y); punkte.push([p.x,p.y]); };
    dazu(HSI_TOR,-HSI_POST-0.3); dazu(HSI_TOR+HSI_TIEFE,0); dazu(HSI_TOR,HSI_POST+0.3); dazu(HSI_TW,0);
    if(done||!f){ for(const u of FSTEAM[0].concat(FSTEAM[1])){ const o=hsiOrt(u); dazu(o.x,o.y); } return punkte; }
    const e=hsiAbschluss(t), s=hsiOrt(f.schuetze);
    if(e){
      // Abschluss: die Kamera haelt kurz auf Tor, Torwart und Puck
      const p=hsiPuckLage(t); if(p&&p.e===e)dazu(p.x,p.y);
      if(HSI_TOR-s.x<10)dazu(s.x,s.y);
      dazu(2.2,0);
      return punkte;
    }
    dazu(s.x,s.y); dazu(0,1.2); dazu(-2,0);
    const n=hsiDran(f,t); if(n){ dazu(-n.d,0); dazu(-n.d,1.2); }
    return punkte;
  }
  const hsiGanz=()=>{ const f=hsiFenster(); if(!hsiImTor(f&&f.tw,f))return []; const p=hsiStellung(f.tw); return [[f.tw,p.x,p.y]]; };
  feldIsoAnmelden("hockey",{
    aktiv:()=>!!HS,   // das Feldspiel zeichnet 61-32
    T:62, Tmin:28, fig:1.5, daempfung:3.2, schnell:11, abstand:44, versatz:30, frei:true, ballOben:true, laufGezeigt:true,
    rand:{seite:200,oben:126,unten:122}, bildMitte:0.55,
    mass:hkIsoMass, passen:hsiPassen, ganz:hsiGanz,
    hintergrund:hsiHintergrund, boden:hsiBoden, dinge:hsiDinge, ball:hsiBall, stellung:hsiStellung, blick:hsiBlick, blickFest:hsiBlickFest,
    figur:hsiFigur, schritt:100, schild:hsiSchild, marken:hsiMarken
  });
  // Lesesonde (Sichtpruefung, Aufnahmen): Bildpunkte, Blickrichtung und was gerade laeuft. Read-only.
  // Die grosse Tor-Karte der App (70-01) entfaellt in der Iso-Ansicht: sie laege auf der Kopfleiste, der Ruf steht schon am Tor.
  function hsiEigenerRuf(kind){ return kind==="tor"&&disc==="hockey"&&!!HS&&!!feldIsoCfg(); }
  function hockeyPenaltyIsoStand(){
    if(!HS)return null;
    const t=fsT, f=hsiFenster(), e=f?hsiDran(f,t):null, p=hsiPuckLage(t);
    return {t,done,schuesse:HS.schuesse.map(s=>({tAuf:s.tAuf,tAbzug:s.tAbzug,tLos:s.tLos,tAus:s.tAus,direkt:s.direkt,ruf:hsiRufArt(s)})),fenster:f?f.nr:null,schritt:e?(hsiSchritt(e,t)||[null])[0]:null,
      puck:p?{x:+p.x.toFixed(2),y:+p.y.toFixed(2),h:+p.h.toFixed(2),netz:!!p.netz,flug:!!p.flug}:null,
      figuren:feldIsoBildPunkte.map(q=>({n:q.u.n,seite:q.side,x:Math.round(q.px),y:Math.round(q.py),richtung:kernBlickGezeichnet.get(q.u),
        rolle:f&&q.u===f.schuetze?"schuetze":f&&q.u===f.tw?"tw":"bank"}))};
  }
  // </hash-aus>
