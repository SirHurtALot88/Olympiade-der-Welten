  // <hash-aus> SPURT ISO (22.12.): Huerdenlauf auf der isometrischen Bahn, reine Anzeige. Vorlage: public/mockups/spurt-varianten-15-12.html (Reiter A).
  // ===================================================================================
  // NUR DARSTELLUNG. Gelesen werden u.pos, u.bahnZ, u.v, u.reserve, u.fertig, u.seite, rennT, rennFertig, BA().hindernisse; geschrieben wird
  // nichts an Laeufern oder Spiel (eigener Speicher in modulweiten Variablen), kein rr(), kein Math.random(). Im Node-Motor wird nie gezeichnet.
  //
  // SCHALTER: Standard ist die alte Ansicht. Iso an ueber window.__arena.spurtAnsicht("iso"), ?spurtAnsicht=iso in der Adresse oder
  // localStorage "olyArenaSpurtAnsicht"="iso"; zurueck mit "alt". Gilt nur fuer das klassische Format (Huerdenlauf); Hatz und HYROX
  // behalten ihre Ansicht (dieses Modul kann sie spaeter aufnehmen: eigene Welt ueber spiWelt()).
  //
  // MASSSTAB: die Bahn ist SPI.L = 100 m lang, die Kamera faehrt mit der Spitze mit. Ein Rempler ist gerechnet bis 0,035 Abstand (3,5 m) und 1,6 Spuren
  // Seitenversatz; damit man ihn nur bei echter Naehe sieht (Regel "Bild = Wertung"), schliesst der Remplende im Bild kurz zum Getroffenen auf
  // (spiRempler, nur Anzeige) und steht waehrend des Stosses direkt neben ihm.
  // ===================================================================================
  const SPI=Object.freeze({ L:100, spur:1.35, minBreite:4, zMin:34, zMax:68, figJeT:0.027, figHoehe:1.82, gMin:3, gMax:5, hinter:0.6 });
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
    zaun:"../sprites/arena/zaun_holz.png",
    pub0:"../sprites/arena/tdm/publikum_sitz_a.png", pub1:"../sprites/arena/takeshi-iso/publikum_sitz_b.png",
    pub2:"../sprites/arena/tdm/publikum_jubel_a.png", baum0:"../sprites/arena/baum_1.png", baum1:"../sprites/arena/baum_2.png",
    start:"../sprites/arena/spurt_bogen_in.png", ziel:"../sprites/arena/spurt_bogen_finish.png"
  });
  let spiQa=null;                     // "iso" | "alt" | null (= Adresse/Speicher, sonst alt)
  let spiWunschGelesen=null;
  let spiBilder=null;
  const spiKam={x:0,y:0,T:0,zeit:0,rennT:-1};
  const spiStoesse=new Map();         // id des Remplenden -> {ziel, ab (Wanduhr ms)}
  const spiGesehen=new WeakSet();     // schon ausgewertete Schwebetexte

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
  function spiGrundOrt(u){
    const platz=rennFertig.indexOf(u);
    const x=platz>=0?SPI.L+1.4+Math.max(0,5-platz)*0.6:Math.max(0,Math.min(1,u.pos))*SPI.L;
    return {x,y:spiSpurY(u.bahnZ)};
  }
  // Rempler: 0,25 s hin, 1 s daneben, 0,6 s zurueck (Wanduhr). Anteil 0..1.
  function spiStossAnteil(s){
    const t=(jetztMs()-s.ab)/1000;
    return t<0.25?t/0.25:(t<1.25?1:Math.max(0,1-(t-1.25)/0.6));
  }
  function spiOrt(u){
    const o=spiGrundOrt(u), s=spiStoesse.get(u.id);
    if(!s)return o;
    const z=LAEUFER.find(x=>x.id===s.ziel); if(!z)return o;
    const k=spiStossAnteil(s), zo=spiGrundOrt(z), dy=o.y<=zo.y?-0.95:0.95;
    return {x:o.x+(zo.x-0.25-o.x)*k, y:o.y+(zo.y+dy-o.y)*k};
  }
  // Neue Rempler erkennt die Anzeige an den gebuchten Schwebetexten: Ziel = _laeufer, Taeter = der Gegner mit der frischesten Stoss-Pose.
  function spiRempler(){
    if(rennT<=0){ spiStoesse.clear(); return; }
    for(const f of floats){
      if(spiGesehen.has(f)||f._laeufer==null)continue;
      spiGesehen.add(f);
      if(!/^(getackelt|gerammt|h\u00e4lt stand|weicht aus|foul)/i.test(f.txt||""))continue;
      const z=LAEUFER.find(x=>x.id===f._laeufer); if(!z)continue;
      const zo=spiGrundOrt(z);
      const taeter=LAEUFER.filter(u=>u!==z&&u.lungeVis>0).map(u=>({u,d:Math.hypot(spiGrundOrt(u).x-zo.x,spiGrundOrt(u).y-zo.y)}))
        .sort((a,b)=>b.u.lungeVis-a.u.lungeVis||a.d-b.d)[0];
      if(taeter)spiStoesse.set(taeter.u.id,{ziel:z.id,ab:jetztMs()});
    }
    for(const [id,s] of spiStoesse)if((jetztMs()-s.ab)/1000>1.9)spiStoesse.delete(id);
  }
  // Welt (Meter) -> Bild
  function spiP(x,y){ const T=spiKam.T; return [W*0.5+T*0.5*((x-y)-(spiKam.x-spiKam.y)), H*0.55+T*0.25*((x+y)-(spiKam.x+spiKam.y))]; }
  // laeuferXY-Zweig (62-09): y so, dass die Fuesse bei y+16 stehen; Effekte und Klicks landen damit auf der Iso-Figur.
  function spiXY(u){ const o=spiOrt(u), p=spiP(o.x,o.y); return {x:p[0],y:p[1]-16}; }

  // ---- Kamera: faehrt mit der Spitze mit und zieht auf, wenn das Feld auseinandergeht; wer dann noch zu weit zurueck ist, bekommt eine Randmarke ----
  function spiKameraTakt(){
    const laufend=LAEUFER.filter(u=>u.fertig==null);
    const orte=(laufend.length?laufend:LAEUFER).map(u=>spiOrt(u));
    let vorn=0; for(const u of LAEUFER)vorn=Math.max(vorn,spiOrt(u).x);
    const B=spiBreite(), y0=-0.4, y1=B+0.4, dy=y1-y0;
    const oben=hudBandUnten()+4, hMass=SPI.figHoehe+0.5;
    // groesste Streckenlaenge, die bei zMin noch in die Hoehe passt
    const spann=Math.max(9,((H-oben-8)/SPI.zMin-hMass)*4-dy);
    const x1=Math.min(SPI.L+5,Math.max(...orte.map(o=>o.x))+4);
    const hinten=Math.min(...orte.map(o=>o.x))-1.8;
    let x0=Math.max(hinten,x1-spann);
    if(x1-x0<9)x0=x1-9;
    // Ausdehnung im Bild bei T=1, oben eine Figurhoehe Platz fuer Koepfe und Schilder
    const ecken=[[x0,y0],[x1,y0],[x0,y1],[x1,y1]];
    const ix=ecken.map(e=>0.5*(e[0]-e[1])), iy=ecken.map(e=>0.25*(e[0]+e[1]));
    const bx=Math.max(...ix)-Math.min(...ix), by=Math.max(...iy)-Math.min(...iy)+hMass;
    // die Spielerkarten der App liegen links und rechts ueber der Leinwand (seitenRand): das Feld bleibt dazwischen
    const frei=Math.max(W*0.5,W-60-SEITEN_RAND_L-SEITEN_RAND_R);
    const ziel=Math.max(SPI.zMin,Math.min(SPI.zMax,frei/bx,(H-oben-8)/by));
    const mix=(Math.max(...ix)+Math.min(...ix))/2, miy=(Math.max(...iy)+Math.min(...iy))/2-hMass/2;
    // zurueck von Bildkoordinaten (T=1) nach Welt; die Bildmitte (H*0.55) liegt mittig zwischen HUD und Unterkante
    const versatz=(H*0.55-(oben+H-8)/2)/ziel;
    const quer=mix-(SEITEN_RAND_L-SEITEN_RAND_R)*0.5/ziel;
    const zx=quer+2*(miy+versatz), zy=2*(miy+versatz)-quer;
    const jetzt=jetztMs(), dt=Math.min(0.1,Math.max(0,(jetzt-spiKam.zeit)/1000));
    if(!spiKam.T||rennT<spiKam.rennT-0.5){ spiKam.x=zx; spiKam.y=zy; spiKam.T=ziel; }
    else { const k=1-Math.exp(-dt/0.7); spiKam.x+=(zx-spiKam.x)*k; spiKam.y+=(zy-spiKam.y)*k; spiKam.T+=(ziel-spiKam.T)*k; }
    spiKam.zeit=jetzt; spiKam.rennT=rennT;
  }
  // ---- Boden: je Bild gemalt (Rasen bis zum Rand, Bahn, Linien, Metermarken, Schatten der Hindernisse) ----
  function spiSicht(){
    const ecken=[[0,0],[W,0],[0,H],[W,H]].map(([sx,sy])=>{
      const a=spiKam.x-spiKam.y+(sx-W*0.5)/(0.5*spiKam.T), b=spiKam.x+spiKam.y+(sy-H*0.55)/(0.25*spiKam.T);
      return [(a+b)/2,(b-a)/2]; });
    return { xa:Math.min(...ecken.map(e=>e[0]))-4, xb:Math.max(...ecken.map(e=>e[0]))+4,
      ya:Math.min(...ecken.map(e=>e[1]))-4, yb:Math.max(...ecken.map(e=>e[1]))+4 };
  }
  const spiMuster=Object.create(null);
  function spiFuell(name,meter,ersatz){
    const im=spiBild(SPI_DEKO[name]); if(!im)return ersatz;
    let p=spiMuster[name];
    if(!p){ p=spiMuster[name]=ctx.createPattern(im,"repeat"); p.setTransform(new DOMMatrix().scale(meter/im.naturalWidth,meter/im.naturalHeight)); }
    return p;
  }
  function spiBodenZeichnen(v){
    const T=spiKam.T, B=spiBreite(), o=spiP(0,0);
    ctx.save();
    ctx.imageSmoothingEnabled=false;
    ctx.fillStyle="#2a5f27"; ctx.fillRect(0,0,W,H);
    ctx.transform(T*0.5,T*0.25,-T*0.5,T*0.25,o[0],o[1]);
    const flaeche=(x0,y0,x1,y1,f)=>{ if(x1<v.xa||x0>v.xb||x1<=x0)return; ctx.fillStyle=f; ctx.fillRect(x0,y0,x1-x0,y1-y0); };
    flaeche(v.xa,v.ya,v.xb,v.yb,spiFuell("rasen",1.6,"#2f6b2c"));
    flaeche(v.xa,v.ya,v.xb,v.yb,"rgba(6,20,10,.3)");
    const x0=Math.max(-4,v.xa), x1=Math.min(SPI.L+8,v.xb);
    flaeche(x0,-0.45,x1,B+0.45,spiFuell("bahn",2,"#b8874a"));
    flaeche(x0,-0.45,x1,B+0.45,"rgba(70,34,10,.16)");
    for(let i=1;i<BAHNEN_N();i++){ const y=spiSpurY(i-0.5); flaeche(x0,y-0.025,x1,y+0.025,"rgba(255,246,222,.3)"); }
    for(const y of [-0.45,B+0.31])flaeche(x0,y,x1,y+0.14,"#efe6d2");
    // Zehnermarken quer ueber die Bahn
    for(let m=10;m<SPI.L;m+=10)flaeche(m-0.04,-0.3,m+0.04,B+0.3,"rgba(255,246,222,.45)");
    // Start: weisse Linie. Ziel: Schachbrett.
    flaeche(0.45,-0.35,0.66,B+0.35,"#f4f1e6");
    for(let i=0,y=-0.35;y<B+0.35;i++,y+=0.45)for(let j=0;j<3;j++)
      flaeche(SPI.L+0.3+j*0.4,y,SPI.L+0.7+j*0.4,Math.min(B+0.35,y+0.45),(i+j)%2?"#f4f1e6":"#17171c");
    // Stationen: Wassergraben im Boden, unter jedem Hindernis ein Schatten und zwei Standfuesse
    (BA().hindernisse||[]).forEach((h,i)=>{
      const x=h*SPI.L+SPI.hinter, art=(BA().hindernisBilder||[])[i];
      if(x+2<v.xa||x-2>v.xb)return;
      if(art==="wasser"){ flaeche(x-0.9,-0.1,x+0.9,B+0.1,"#3a2c1e"); flaeche(x-0.7,0.05,x+0.7,B-0.05,spiFuell("wasser",1.4,"#2b6fa8")); return; }
      for(let b=0;b<BAHNEN_N();b++){
        const ym=spiSpurY(b), r=SPI.spur*0.36;
        flaeche(x-0.12,ym-r-0.04,x+0.55,ym+r+0.04,"rgba(30,16,4,.36)");
        for(const y of [ym-r,ym+r])flaeche(x-0.22,y-0.07,x+0.22,y+0.07,"#2a1c10");
      }
    });
    ctx.restore();
  }
  // ---- Kulisse auf der abgewandten Seite: niedrige Bande, dahinter lockere Zuschauer direkt an der Bahn, dahinter Baeume; vorn ein niedriger Zaun ----
  function spiStell(name,x,y,breiteM,hoch){
    const im=spiBild(SPI_DEKO[name]); if(!im)return;
    const p=spiP(x,y), bw=spiKam.T*breiteM, bh=bw*im.naturalHeight/im.naturalWidth;
    if(p[0]<-bw||p[0]>W+bw||p[1]<-20||p[1]>H+bh+40)return;
    ctx.drawImage(im,Math.round(p[0]-bw/2),Math.round(p[1]-bh*(hoch||0.92)),Math.round(bw),Math.round(bh));
  }
  function spiKulisse(v){
    const B=spiBreite();
    ctx.save(); ctx.imageSmoothingEnabled=false;
    const xa=Math.floor(Math.max(-8,v.xa-4)), xb=Math.min(SPI.L+12,v.xb+4);
    for(let k=Math.floor(xa/2.6);k*2.6<xb;k++)for(const [y,hoehe] of [[-6.6,0],[-8.8,1]]){
      const z=kernHash(k,hoehe,31); if(z<0.3)continue;
      spiStell("baum"+(z<0.65?0:1),k*2.6+z+hoehe,y-z,0.95+z*0.35);
    }
    // Stehplatz-Streifen unter den Zuschauern, damit sie nicht im Rasen schweben
    const s0=Math.max(-6,xa), s1=Math.min(SPI.L+10,xb);
    if(s1>s0)for(const [ya,yb,f] of [[-3.9,-2.45,"#565c6a"],[-2.45,-0.75,"#6b7280"]]){
      const q=[spiP(s0,ya),spiP(s1,ya),spiP(s1,yb),spiP(s0,yb)];
      ctx.fillStyle=f; ctx.beginPath(); q.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#2c313c"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(q[3][0],q[3][1]); ctx.lineTo(q[2][0],q[2][1]); ctx.stroke(); }
    for(const [y,reihe] of [[-3.1,1],[-1.8,0]])for(let k=Math.floor(xa/1.9);k*1.9<xb;k++){
      const z=kernHash(k,reihe,23); if(z<0.45||Math.floor(k/6)%3===2)continue;
      spiStell("pub"+(z<0.65?0:(z<0.85?1:2)),k*1.9+reihe*0.9,y,1.15,0.86);
    }
    // Bande zwischen Bahn und Zuschauern
    const b0=Math.max(-4,xa), b1=Math.min(SPI.L+8,xb), hb=spiKam.T*0.2;
    if(b1>b0){ const a=spiP(b0,-0.75), e=spiP(b1,-0.75);
      ctx.fillStyle="#232a38"; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(e[0],e[1]); ctx.lineTo(e[0],e[1]-hb); ctx.lineTo(a[0],a[1]-hb); ctx.closePath(); ctx.fill();
      ctx.strokeStyle="#f0c35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]-hb); ctx.lineTo(e[0],e[1]-hb); ctx.stroke(); }
    for(let k=Math.floor(xa);k<xb;k++)spiStell("zaun",k,B+1.7,0.6,0.85);
    for(let k=Math.floor(xa/3);k*3<xb;k++){ const z=kernHash(k,7,31); if(z>0.5)spiStell("baum"+(z<0.75?0:1),k*3+z,B+6+z*2,0.95+z*0.35); }
    ctx.restore();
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
      const x=h*SPI.L+SPI.hinter;   // knapp hinter der Pruefstelle: der Laeufer steht am Hindernis, nicht darin
      if(bilder[i]==="wasser")return;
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
    const laeuft=rennT>0&&(u.v||0)>1&&u.stolper<=0&&u.fertig==null;
    ctx.save();
    // Staubfahne hinter dem Laeufer (Tempo sichtbar), aus der Schrittzahl, ohne Zufall
    if(laeuft)for(let i=0;i<3;i++){
      const f=((u.vizSchritt||0)*2+i/3)%1, q=spiP(o.x-0.35-f*1.3,o.y+(i-1)*0.14);
      ctx.fillStyle="rgba(236,214,170,"+(0.5*(1-f)).toFixed(3)+")"; ctx.beginPath(); ctx.arc(q[0],q[1]-spiKam.T*(0.04+f*0.12),spiKam.T*(0.05+f*0.1),0,6.283); ctx.fill();
    }
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.3,spiKam.T*0.15,0,0,6.283); ctx.fill();
    ctx.strokeStyle=farbe; ctx.lineWidth=2; ctx.beginPath(); ctx.ellipse(p[0],p[1],spiKam.T*0.31,spiKam.T*0.155,0,0,6.283); ctx.stroke();
    ctx.translate(p[0],p[1]); ctx.scale(sk,sk);
    zeichneSprite(ctx,{n:u.n,id:u.id,side:u.seite,vx:laeuft?3.6:0,vy:laeuft?1.8:0,vizBlick:3,vizBlick8:1,
      vizAniPhase:laeuft?u.vizSchritt:undefined, lunge:u.lungeVis>0?0.15:0, down:u.stolper>0, vizSturz:u.stolper>0,
      hp:1,max:1,groesse:Math.max(SPI.gMin,Math.min(SPI.gMax,u.groesse||SPI.gMax))},0,-16);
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
      const p=spiP(h*SPI.L+SPI.hinter,spiBreite()+1.0);
      if(p[0]<-40||p[0]>W+40||p[1]<-10||p[1]>H+10)return;
      spiPille(namen[i],p[0],p[1],{px:11,col:"#f4e6c4"});
    });
  }
  // Zehnerschilder am vorderen Rand, Randmarken fuer Abgehaengte, Schwebetexte der Rempler ueber der Figur
  function spiMarken(){
    for(let m=10;m<SPI.L;m+=10){
      const p=spiP(m,spiBreite()+0.9);
      if(p[0]<-30||p[0]>W+30||p[1]<-10||p[1]>H+10||(BA().hindernisse||[]).some(h=>Math.abs(h*SPI.L+SPI.hinter-m)<3))continue;
      spiPille(m+" m",p[0],p[1],{px:11,col:"#d9e2ee"});
    }
    const rang=spiRang(), spitze=rang.length?spiOrt(rang[0]).x:0;
    let n=0;
    for(const u of rang){
      const o=spiOrt(u), p=spiP(o.x,o.y);
      if(p[0]>=8&&p[1]>=hudBandUnten()+20&&p[0]<=W-8)continue;
      spiPille((rang.indexOf(u)+1)+" "+kernKuerzel(u)+"  "+Math.max(1,Math.round(spitze-o.x))+" m zur\u00fcck",70,hudBandUnten()+22+(n++)*20,{rand:bahnSeitenFarbe(u.seite)});
    }
  }
  function spiSchwebe(){
    for(const f of floats){
      if(f._laeufer==null||!/^(getackelt|gerammt|h\u00e4lt stand|weicht aus|foul|eingebrochen)/i.test(f.txt||""))continue;
      const u=LAEUFER.find(x=>x.id===f._laeufer); if(!u)continue;
      const o=spiOrt(u), p=spiP(o.x,o.y);
      ctx.globalAlpha=Math.max(0,Math.min(1,f.life));
      spiPille(f.txt,p[0]+spiKam.T*1.1,p[1]-spiKam.T*(0.6+(1-f.life)*0.25),{px:f.crit?15:13,col:f.crit?"#ff8a7a":"#f4e6c4"});
      ctx.globalAlpha=1;
    }
  }
  function spiZeichnen(){
    spiRempler();
    spiKameraTakt();
    const v=spiSicht();
    spiBodenZeichnen(v);
    spiKulisse(v);
    const fh=SPI.figHoehe*spiKam.T, B=spiBreite();
    const dinge=spiStationen();
    for(const u of LAEUFER){ const o=spiOrt(u); dinge.push({t:o.x+o.y,zeichne:()=>spiLaeufer(u)}); }
    // Start- und Zielbogen quer ueber die Bahn (Start hinter dem Feld)
    const start=spiBild(SPI_DEKO.start), ziel=spiBild(SPI_DEKO.ziel);
    if(start)dinge.push({t:-1e3,zeichne:()=>spiQuer(start,null,-1.5,-0.8,B+0.8,fh*1.5)});
    if(ziel)dinge.push({t:SPI.L+0.3+B*0.5,zeichne:()=>spiQuer(ziel,null,SPI.L+0.3,-0.8,B+0.8,fh*1.5)});
    dinge.sort((a,b)=>a.t-b.t);
    for(const d of dinge)d.zeichne();
    spiStationsSchilder();
    spiMarken();
    spiSchilder();
    zeichneEffekte(1/60);
    spiSchwebe();
    ctx.globalAlpha=1;
  }
  // </hash-aus>
