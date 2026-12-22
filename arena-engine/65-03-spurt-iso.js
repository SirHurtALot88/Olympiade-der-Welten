  // <hash-aus> SPURT ISO (22.12.): Huerdenlauf auf der isometrischen Bahn, reine Anzeige. Vorlage: public/mockups/spurt-varianten-15-12.html (Reiter A).
  // ===================================================================================
  // NUR DARSTELLUNG. Gelesen werden u.pos, u.bahnZ, u.v, u.reserve, u.fertig, u.seite, rennT, rennFertig, BA().hindernisse; geschrieben wird
  // nichts an Laeufern oder Spiel (eigener Speicher in modulweiten Variablen), kein rr(), kein Math.random(). Im Node-Motor wird nie gezeichnet.
  //
  // SCHALTER: Standard ist die alte Ansicht. Iso an ueber window.__arena.spurtAnsicht("iso"), ?spurtAnsicht=iso in der Adresse oder
  // localStorage "olyArenaSpurtAnsicht"="iso"; zurueck mit "alt". Gilt nur fuer das klassische Format (Huerdenlauf); Hatz und HYROX
  // behalten ihre Ansicht (dieses Modul kann sie spaeter aufnehmen: eigene Welt ueber spiWelt()).
  //
  // MASSSTAB: die Rechnung kennt nur u.pos 0..1. Ein Rempler ist gerechnet bis 0,035 Abstand und eine Spur Seitenversatz; damit beide Figuren dabei
  // im Bild hoechstens 1,4 m auseinander stehen (Regel "Bild = Wertung"), ist die Bahn SPI.L = 32 m lang und eine Spur SPI.spur = 0,75 m breit.
  // ===================================================================================
  const SPI=Object.freeze({ L:32, spur:0.75, minBreite:3, T0:80, zMin:46, zMax:80, figJeT:0.0285, figHoehe:1.82 });
  const SPI_BILDER=Object.freeze({
    huerde:{d:"../sprites/arena/hind_huerde.png", s:[3,5,26,21], h:0.42},
    balken:{d:"../sprites/arena/hind_balken.png", s:[15,0,34,10], h:0.16, hebe:0.22},
    wand:  {d:"../sprites/arena/hind_wand.png",   s:[0,15,32,49], h:0.72},
    seil:  {d:"../sprites/arena/hind_seil.png",   s:[12,5,52,27], h:0.46},
    mauer: {d:"../sprites/arena/hind_mauer.png",  s:[0,7,40,20],  h:0.46},
    heu:   {d:"../sprites/arena/hind_heu.png",    s:[9,5,42,25],  h:0.40}
  });
  const SPI_DEKO=Object.freeze({
    rasen:"../sprites/arena/rasen.png", bahn:"../sprites/arena/bahn_ocker.png", wasser:"../sprites/arena/boden_see.png",
    stein:"../sprites/arena/boden_pflaster.png", zaun:"../sprites/arena/zaun_holz.png",
    pub0:"../sprites/arena/tdm/publikum_sitz_a.png", pub1:"../sprites/arena/takeshi-iso/publikum_sitz_b.png",
    pub2:"../sprites/arena/tdm/publikum_jubel_a.png", baum0:"../sprites/arena/baum_1.png", baum1:"../sprites/arena/baum_2.png",
    start:"../sprites/arena/spurt_bogen_in.png", ziel:"../sprites/arena/spurt_bogen_finish.png"
  });
  let spiQa=null;                     // "iso" | "alt" | null (= Adresse/Speicher, sonst alt)
  let spiWunschGelesen=null;
  let spiBilder=null;
  let spiBoden=null;                  // {schluessel, cv, minX, minY}
  const spiKam={x:0,y:0,T:0,zeit:0,rennT:-1};

  function spiWunsch(){
    if(spiQa)return spiQa;
    if(spiWunschGelesen===null){
      spiWunschGelesen="alt";
      try{
        const q=new URLSearchParams(window.location.search).get("spurtAnsicht");
        const s=q||window.localStorage.getItem("olyArenaSpurtAnsicht");
        if(s==="iso")spiWunschGelesen="iso";
      }catch(err){}
    }
    return spiWunschGelesen;
  }
  function spiIsoAn(){
    return !!BA().spurt&&!bahnHatzAktiv&&!bahnHyroxAktiv&&!istRoute()&&!istHyroxHalle()&&spiWunsch()==="iso";
  }
  function spiBild(pfad){
    if(!spiBilder)spiBilder=Object.create(null);
    let im=spiBilder[pfad];
    if(!im)im=spiBilder[pfad]=engineBild(pfad);
    return im&&im.complete&&im.naturalWidth>0?im:null;
  }
  const spiBreite=()=>Math.max(SPI.minBreite,BAHNEN_N()*SPI.spur);
  const spiSpurY=(bz)=>(spiBreite()-BAHNEN_N()*SPI.spur)/2+(bz+0.5)*SPI.spur;
  // Weltstelle eines Laeufers. Eingelaufene rollen in ihrer Spur hinter die Linie aus (je Platz etwas weiter vorn, der Erste am weitesten).
  function spiOrt(u){
    const platz=rennFertig.indexOf(u);
    const x=platz>=0?SPI.L+1.1+Math.max(0,5-platz)*0.45:Math.max(0,Math.min(1,u.pos))*SPI.L;
    return {x,y:spiSpurY(u.bahnZ)};
  }
  // Welt (Meter) -> Bild
  function spiP(x,y){ const T=spiKam.T; return [W*0.5+T*0.5*((x-y)-(spiKam.x-spiKam.y)), H*0.55+T*0.25*((x+y)-(spiKam.x+spiKam.y))]; }
  // laeuferXY-Zweig (62-09): y so, dass die Fuesse bei y+16 stehen; Effekte und Klicks landen damit auf der Iso-Figur.
  function spiXY(u){ const o=spiOrt(u), p=spiP(o.x,o.y); return {x:p[0],y:p[1]-16}; }

  // ---- Kamera: alle noch Laufenden und der Fuehrende im Bild, sonst so nah wie moeglich. Weich nach der Wanduhr, keine Spruenge ----
  function spiKameraTakt(){
    const laufend=LAEUFER.filter(u=>u.fertig==null);
    const orte=(laufend.length?laufend:LAEUFER).map(spiOrt);
    let vorn=0; for(const u of LAEUFER)vorn=Math.max(vorn,spiOrt(u).x);
    const x0=Math.min(...orte.map(o=>o.x))-1.6, x1=Math.min(SPI.L+4,Math.max(x0+9,vorn+3.5,...orte.map(o=>o.x+3.5)));
    const B=spiBreite(), y0=-0.3, y1=B+0.3;
    // Ausdehnung im Bild bei T=1, oben eine Figurhoehe Platz fuer Koepfe und Schilder
    const ecken=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]];
    const ix=ecken.map(e=>0.5*(e[0]-e[1])), iy=ecken.map(e=>0.25*(e[0]+e[1]));
    const bx=Math.max(...ix)-Math.min(...ix), by=Math.max(...iy)-Math.min(...iy)+SPI.figHoehe+0.5;
    const oben=hudBandUnten()+4, ziel=Math.max(SPI.zMin,Math.min(SPI.zMax,(W-60)/bx,(H-oben-8)/by));
    const mix=(Math.max(...ix)+Math.min(...ix))/2, miy=(Math.max(...iy)+Math.min(...iy))/2-(SPI.figHoehe+0.5)/2;
    // zurueck von Bildkoordinaten (T=1) nach Welt; die Bildmitte (H*0.55) liegt mittig zwischen HUD und Unterkante
    const versatz=(H*0.55-(oben+H-8)/2)/ziel;
    const zx=mix+2*(miy+versatz), zy=2*(miy+versatz)-mix;
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-spiKam.zeit)/1000));
    if(!spiKam.T||rennT<spiKam.rennT-0.5){ spiKam.x=zx; spiKam.y=zy; spiKam.T=ziel; }
    else { const k=1-Math.exp(-dt/0.7); spiKam.x+=(zx-spiKam.x)*k; spiKam.y+=(zy-spiKam.y)*k; spiKam.T+=(ziel-spiKam.T)*k; }
    spiKam.zeit=jetzt; spiKam.rennT=rennT;
  }

  // ---- Boden, Tribuene, Zaun, Linien: einmal in eine Zwischenflaeche gemalt ----
  function spiBodenBauen(){
    const namen=["rasen","bahn","wasser","stein","zaun","pub0","pub1","pub2","baum0","baum1"];
    const da=namen.filter(k=>spiBild(SPI_DEKO[k]));
    const B=spiBreite(), schluessel=B+"|"+da.join(",")+"|"+(BA().hindernisBilder||[]).join(",");
    if(spiBoden&&spiBoden.schluessel===schluessel)return spiBoden;
    const T=SPI.T0, X0=-14, X1=SPI.L+16, Y0=-16, Y1=B+12;
    const minX=T*0.5*(X0-Y1), maxX=T*0.5*(X1-Y0), minY=T*0.25*(X0+Y0), maxY=T*0.25*(X1+Y1);
    const off=document.createElement("canvas"); off.width=Math.ceil(maxX-minX); off.height=Math.ceil(maxY-minY);
    const c=off.getContext("2d"); c.imageSmoothingEnabled=false;
    const P=(x,y)=>[T*0.5*(x-y)-minX, T*0.25*(x+y)-minY];
    const ebene=(fn)=>{ c.save(); c.setTransform(T*0.5,T*0.25,-T*0.5,T*0.25,-minX,-minY); fn(); c.restore(); };
    const flaeche=(x0,y0,x1,y1,fuell)=>ebene(()=>{ c.fillStyle=fuell; c.fillRect(x0,y0,x1-x0,y1-y0); });
    const muster=(name,meter,ersatz)=>{ const im=spiBild(SPI_DEKO[name]); if(!im)return ersatz;
      const p=c.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(meter/im.naturalWidth,meter/im.naturalHeight)); return p; };
    // Rasen ringsum
    flaeche(X0,Y0,X1,Y1,muster("rasen",1.6,"#2f6b2c"));
    flaeche(X0,Y0,X1,Y1,"rgba(6,20,10,.34)");
    // Laufbahn mit Anlauf und Auslauf
    flaeche(-3,-0.35,SPI.L+5,B+0.35,muster("bahn",2,"#b8874a"));
    flaeche(-3,-0.35,SPI.L+5,B+0.35,"rgba(70,34,10,.16)");
    // Wassergraben liegt im Boden (die anderen Stationen stehen als Dinge auf der Bahn)
    (BA().hindernisse||[]).forEach((h,i)=>{ if((BA().hindernisBilder||[])[i]!=="wasser")return;
      const x=h*SPI.L; flaeche(x-0.65,-0.05,x+0.65,B+0.05,"#3a2c1e"); flaeche(x-0.52,0.05,x+0.52,B-0.05,muster("wasser",1.4,"#2b6fa8")); });
    // Spurlinien, Raender
    for(let i=1;i<BAHNEN_N();i++){ const y=spiSpurY(i-0.5); flaeche(-1,y-0.018,SPI.L+3,y+0.018,"rgba(255,246,222,.28)"); }
    for(const y of [-0.35,B+0.23])flaeche(-3,y,SPI.L+5,y+0.12,"#efe6d2");
    // Start: weisse Linie. Ziel: Schachbrett.
    flaeche(0.34,-0.25,0.52,B+0.25,"#f4f1e6");
    for(let i=0,y=-0.25;y<B+0.25;i++,y+=0.34)for(let j=0;j<3;j++){
      flaeche(SPI.L+0.3+j*0.3,y,SPI.L+0.6+j*0.3,Math.min(B+0.25,y+0.34),(i+j)%2?"#f4f1e6":"#17171c"); }
    // Tribuene auf der abgewandten Seite (y<0): drei Stufen mit Publikum
    const stufen=3, tief=1.6, hoch=0.55;
    for(let r=stufen;r>=1;r--){
      const y1=-1.5-(r-1)*tief, y0=y1-tief, h=r*hoch*T;
      const q=[P(-6,y0),P(SPI.L+8,y0),P(SPI.L+8,y1),P(-6,y1)];
      const poly=(pts,f)=>{ c.beginPath(); pts.forEach((p,i)=>i?c.lineTo(p[0],p[1]):c.moveTo(p[0],p[1])); c.closePath(); c.fillStyle=f; c.fill(); };
      poly([[q[3][0],q[3][1]-h],[q[2][0],q[2][1]-h],q[2],q[3]],"#222834");
      poly([q[0],q[1],q[2],q[3]].map(p=>[p[0],p[1]-h]),muster("stein",2,"#3a4250"));
      poly([q[0],q[1],q[2],q[3]].map(p=>[p[0],p[1]-h]),"rgba(10,14,24,.55)");
      for(let x=-5.4;x<SPI.L+7.4;x+=1.7){
        const z=kernHash(Math.round(x*7),r,23); if(z<0.3)continue;
        const im=spiBild(SPI_DEKO["pub"+(z<0.55?0:(z<0.83?1:2))]); if(!im)continue;
        const p=P(x+(z-0.5)*0.3,y1-0.45), bw=T*1.55, bh=bw*im.naturalHeight/im.naturalWidth;
        c.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-h-bh*0.86),Math.round(bw),Math.round(bh));
      }
    }
    // Baeume hinter der Tribuene und weit vorn
    for(let x=X0+1;x<X1-1;x+=1.9)for(const [y,hoehe] of [[-7.4,3*hoch*T],[-9.6,3*hoch*T],[B+6.5,0],[B+9,0]]){
      const z=kernHash(Math.round(x*5),Math.round(y*5),31); if(z<0.35)continue;
      const im=spiBild(SPI_DEKO["baum"+(z<0.68?0:1)]); if(!im)continue;
      const p=P(x+z,y+(z-0.6)), bh=T*(1.5+z*0.6), bw=bh*im.naturalWidth/im.naturalHeight;
      c.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-hoehe-bh),Math.round(bw),Math.round(bh));
    }
    // niedriger Zaun auf der Kameraseite
    const zaun=spiBild(SPI_DEKO.zaun);
    if(zaun)for(let x=-3;x<SPI.L+5;x+=0.8){ const p=P(x,B+1.9), bw=T*0.62;
      c.drawImage(zaun,Math.round(p[0]-bw/2),Math.round(p[1]-bw*0.82),Math.round(bw),Math.round(bw)); }
    spiBoden={schluessel,cv:off,minX,minY};
    return spiBoden;
  }
  function spiBodenZeichnen(){
    const b=spiBodenBauen(), s=spiKam.T/SPI.T0, o=spiP(0,0);
    ctx.fillStyle="#0b1410"; ctx.fillRect(0,0,W,H);
    ctx.drawImage(b.cv,o[0]+b.minX*s,o[1]+b.minY*s,b.cv.width*s,b.cv.height*s);
  }

  // ---- Ein flaches Ding (Huerde, Wand, Seil, Bogen) als senkrechte Flaeche QUER zur Bahn: unten von (x,y1) nach (x,y0), Hoehe in Bildpunkten ----
  function spiQuer(im,s,x,y0,y1,hoehePx,hebePx){
    const l=spiP(x,y1), r=spiP(x,y0), sx=s?s[0]:0, sy=s?s[1]:0, sw=s?s[2]:im.naturalWidth, sh=s?s[3]:im.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled=false;
    ctx.transform((r[0]-l[0])/sw,(r[1]-l[1])/sw,0,hoehePx/sh,l[0],l[1]-hoehePx-(hebePx||0));
    ctx.drawImage(im,sx,sy,sw,sh,0,0,sw,sh);
    ctx.restore();
  }
  function spiStationen(){
    const liste=[], bilder=BA().hindernisBilder||[], fh=SPI.figHoehe*spiKam.T;
    (BA().hindernisse||[]).forEach((h,i)=>{
      const e=SPI_BILDER[bilder[i]]; if(!e)return;
      const im=spiBild(e.d); if(!im)return;
      const x=h*SPI.L+0.42;   // knapp vor der Pruefstelle: der Laeufer steht am Hindernis, nicht darin
      for(let b=0;b<BAHNEN_N();b++){
        const ym=spiSpurY(b);
        liste.push({t:x+ym, zeichne:()=>{
          if(e.hebe)for(const dy of [-0.3,0.3]){ const p=spiP(x,ym+dy); ctx.fillStyle="#3a2a1a"; ctx.fillRect(Math.round(p[0]-2),Math.round(p[1]-e.hebe*fh),4,Math.round(e.hebe*fh)); }
          spiQuer(im,e.s,x,ym-SPI.spur*0.36,ym+SPI.spur*0.36,e.h*fh,(e.hebe||0)*fh);
        }});
      }
    });
    return liste;
  }
  // ---- Ein Laeufer auf der Bahn: Fuesse auf seiner Weltstelle, Blick in Laufrichtung (im Bild Suedost) ----
  function spiLaeufer(u){
    const o=spiOrt(u), p=spiP(o.x,o.y), sk=spiKam.T*SPI.figJeT, farbe=bahnSeitenFarbe(u.seite);
    const laeuft=rennT>0&&(u.v||0)>1;
    ctx.save();
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3,spiKam.T*0.15,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    ctx.translate(p[0],p[1]); ctx.scale(sk,sk);
    zeichneSprite(ctx,{n:u.n,id:u.id,side:u.seite,vx:laeuft?3.6:0,vy:laeuft?1.8:0,vizBlick:3,vizBlick8:1,
      vizAniPhase:laeuft?u.vizSchritt:undefined, lunge:u.lungeVis>0?0.15:0, down:u.stolper>0, vizSturz:u.stolper>0,
      hp:1,max:1,groesse:u.groesse},0,-16);
    ctx.restore();
  }
  // ---- Schilder: Rang und Kuerzel in Teamfarbe, darunter die Puste; gestapelt, damit sich nichts deckt ----
  function spiPille(text,x,y,o){
    setzeFont(ctx,"700 "+(o.px||12)+"px 'Barlow Condensed','Arial Narrow',sans-serif");
    const w=ctx.measureText(text).width+9, h=(o.px||12)+5;
    ctx.fillStyle=o.bg||"rgba(8,11,17,.9)"; ctx.fillRect(Math.round(x-w/2),Math.round(y-h/2),Math.ceil(w),h);
    ctx.strokeStyle=o.rand||"rgba(244,230,196,.35)"; ctx.lineWidth=1.5; ctx.strokeRect(Math.round(x-w/2)+0.5,Math.round(y-h/2)+0.5,Math.ceil(w),h);
    ctx.fillStyle=o.col||"#eef2f8"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(text,x,y+1);
    return [w,h];
  }
  function spiRang(){
    return [...LAEUFER].sort((a,b)=>{ const pa=rennFertig.indexOf(a), pb=rennFertig.indexOf(b);
      if(pa>=0||pb>=0)return pa<0?1:(pb<0?-1:pa-pb); return b.pos-a.pos||a.id-b.id; });
  }
  function spiSchilder(){
    const rang=spiRang(), los=rennT>0.3, gelegt=[];
    const hoch=SPI.figHoehe*spiKam.T*0.98;
    // hinten zuerst legen, damit die Schilder von vorn nach oben ausweichen
    const reihe=[...LAEUFER].map(u=>{ const o=spiOrt(u), p=spiP(o.x,o.y); return {u,x:p[0],y:p[1]-hoch}; }).sort((a,b)=>b.y-a.y||a.u.id-b.u.id);
    for(const s of reihe){
      const u=s.u, platz=rang.indexOf(u), fuehrt=los&&platz===0;
      const text=(los?(platz+1)+" ":"")+kernKuerzel(u);
      setzeFont(ctx,"700 12px 'Barlow Condensed','Arial Narrow',sans-serif");
      const w=ctx.measureText(text).width+11, h=23; let y=s.y;
      for(let v=0;v<12;v++){ const hit=gelegt.find(g=>Math.abs(g.x-s.x)<(g.w+w)/2&&Math.abs(g.y-y)<h); if(!hit)break; y=hit.y-h; }
      y=Math.max(y,hudBandUnten()+10);
      gelegt.push({x:s.x,y,w});
      spiPille(text,s.x,y,{rand:bahnSeitenFarbe(u.seite),bg:fuehrt?"#f0c35a":undefined,col:fuehrt?"#1a1206":undefined});
      const a=u.reserveMax>0?Math.max(0,Math.min(1,u.reserve/u.reserveMax)):1;
      ctx.fillStyle="rgba(8,10,14,.7)"; ctx.fillRect(Math.round(s.x-w/2),Math.round(y+10),Math.ceil(w),4);
      ctx.fillStyle=u.leer?"#ff6058":(a<0.3?"#f3b54a":"#62d394"); ctx.fillRect(Math.round(s.x-w/2),Math.round(y+10),Math.ceil(w*a),4);
    }
  }
  function spiStationsSchilder(){
    const namen=BA().hindernisNamen||[];
    (BA().hindernisse||[]).forEach((h,i)=>{
      if(!namen[i])return;
      const p=spiP(h*SPI.L+0.42,spiBreite()+1.15);
      if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+10)return;
      spiPille(namen[i],p[0],p[1],{px:11,col:"#f4e6c4"});
    });
  }
  function spiZeichnen(){
    spiKameraTakt();
    spiBodenZeichnen();
    const fh=SPI.figHoehe*spiKam.T, B=spiBreite();
    const dinge=spiStationen();
    for(const u of LAEUFER){ const o=spiOrt(u); dinge.push({t:o.x+o.y,zeichne:()=>spiLaeufer(u)}); }
    // Start- und Zielbogen quer ueber die Bahn (Start hinter dem Feld)
    const start=spiBild(SPI_DEKO.start), ziel=spiBild(SPI_DEKO.ziel);
    if(start)dinge.push({t:-1e3,zeichne:()=>spiQuer(start,null,-1.3,-0.7,B+0.7,fh*1.55)});
    if(ziel)dinge.push({t:SPI.L+0.3+B*0.5,zeichne:()=>spiQuer(ziel,null,SPI.L+0.3,-0.7,B+0.7,fh*1.55)});
    dinge.sort((a,b)=>a.t-b.t);
    for(const d of dinge)d.zeichne();
    spiStationsSchilder();
    spiSchilder();
    zeichneEffekte(1/60);
    ctx.globalAlpha=1;
  }
  // </hash-aus>
