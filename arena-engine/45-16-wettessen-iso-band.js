  // <hash-aus> WETTESSEN ISO „DAS BAND“ (22.12.): reine Anzeige, kein rr(), kein Feld an Teilnehmern (nur WeakMaps und modulweite Zustaende); die Wertung steht in bauBuehne() fest.
  // ==================== WETTESSEN: DIE ISOMETRISCHE FESTHALLE MIT DEM BAND ====================
  // Vorlage: docs/design/wettessen-varianten-15-12.md, Variante B (Chris 15.12.), Mockup public/mockups/wettessen-varianten-15-12.html.
  // Gezeigt wird nur, was wettessenMauerRunden() wirklich rechnet (Teller je Minute, Pause, Mauer, Haltung).
  //
  // SCHALTER: Standard ist die alte Ansicht (zeichneWettessen, 45-15). `?wettessenAnsicht=iso` in der Adresse schaltet ein,
  // `?wettessenAnsicht=alt` zurueck; die Wahl bleibt im Browser (localStorage). Keine Spielregel, kein Stempel.
  //
  // WELT in Metern: die Tafel laeuft laengs x (im Bild von links oben nach rechts unten), Heim sitzt hinten (y<0), Gast vorn
  // (y>0), jedes Paar direkt gegenueber. In der Mitte das Band.
  const WI=Object.freeze({ABSTAND:1.62,RAND:0.75,HALB:0.72,SITZ:1.2,HOCH:0.6,HOCKER:0.3,WAND:1.5,WAND_Y:-4.4,WAND_X:3.4,
    BILD:Object.freeze({x0:236,x1:1004,y0:84,y1:414}),TMAX:92,FIGH:1.25,FIGB:1.02});   // FIGH/FIGB: Riesen nur im Bild auf diese Meter verkleinert, sonst verdecken sie die Nachbarn
  const WI_SPEICHER="wettessenAnsicht";
  let wiAn=(()=>{ try{
      const q=(typeof location!=="undefined"&&location.search)?new URLSearchParams(location.search).get(WI_SPEICHER):null;
      if(q==="iso"||q==="alt")localStorage.setItem(WI_SPEICHER,q);
      return (q||localStorage.getItem(WI_SPEICHER))==="iso";
    }catch(e){ return false; } })();
  const wettessenIsoAktiv=()=>wiAn&&disc==="wettessen";
  const wiSt={bilder:Object.create(null),gestartet:false,fertig:0,gesamt:0,bake:null,schluessel:"",mass:new WeakMap(),sicht:new WeakMap(),flaeche:null};
  const WI_BILDER=Object.freeze({
    boden:"../sprites/arena/boden_pflaster.png", stein:"../sprites/arena/tdm/stein_oben.png", holz:"../sprites/arena/bruecke_wackel_heil.png",
    pub_a:"../sprites/arena/tdm/publikum_sitz_a.png", pub_b:"../sprites/arena/tdm/publikum_jubel_a.png",
    fackel:"../sprites/arena/fackel.png", eimer:"../sprites/arena/wettessen/wettessen-eimer.png", flaschen:"../sprites/arena/wettessen/wettessen-flaschen.png",
    wimpel:"../sprites/arena/wettessen/wettessen-wimpelkette.png", schild:"../sprites/arena/wettessen/menueschild.png"});
  function wiBilderStart(){
    if(wiSt.gestartet)return; wiSt.gestartet=true;
    for(const n of Object.keys(WI_BILDER)){
      const im=engineBild(WI_BILDER[n]); wiSt.bilder[n]=im; wiSt.gesamt++;
      const fertig=()=>{ wiSt.fertig++; wiSt.bake=null; if(wiSt.fertig>=wiSt.gesamt){ try{ if(!running)draw(); }catch(e){} } };
      if(im.complete&&im.naturalWidth>0)fertig(); else { im.addEventListener("load",fertig); im.addEventListener("error",fertig); }
    }
  }
  const wiBild=(n)=>{ const im=wiSt.bilder[n]; return (im&&im.complete&&im.naturalWidth>0)?im:null; };

  // ---------------- Kamera: die ganze Tafel zwischen die Kartenspalten der Seite einpassen ----------------
  function wiLage(){
    const paare=wettessenPaare(), n=paare.length; if(!n)return null;
    const L=(n-1)*WI.ABSTAND+2*WI.RAND, halbX=(n-1)*WI.ABSTAND/2, B=WI.BILD;
    // Breite: aeusserste Sitze (+- SITZ quer), Hoehe: Kopf hinten bis Namensschild vorn.
    const breitM=halbX+WI.SITZ+0.55, hochT=(halbX+0.55)*0.5+1.55;
    const T=Math.min(WI.TMAX,(B.x1-B.x0)/breitM,(B.y1-B.y0-30)/hochT);
    const ex=W/2, ey=B.y0+14+(B.y1-B.y0-30-hochT*T)/2+((halbX+WI.SITZ)*0.25+1.05)*T;
    return {paare,n,L,halbX,T,ex,ey,fig:T*0.0178};
  }
  const wiP=(k,x,y,z)=>[k.ex+k.T*0.5*(x-y), k.ey+k.T*0.25*(x+y)-(z||0)*k.T];
  const wiSitzX=(k,i)=>i*WI.ABSTAND-k.halbX;

  // ---------------- Gebackene Halle: Boden, Teppich, zwei Waende, Publikum ----------------
  function wiBacken(k,farben){
    const f=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const c=document.createElement("canvas"); c.width=Math.round(W*f); c.height=Math.round(H*f);
    const g=c.getContext("2d"); g.imageSmoothingEnabled=false; g.setTransform(f,0,0,f,0,0);
    const T=k.T, pt=(x,y,z)=>wiP(k,x,y,z);
    const poly=(pts,fill,stroke,lw)=>{ g.beginPath(); pts.forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); if(fill){ g.fillStyle=fill; g.fill(); } if(stroke){ g.strokeStyle=stroke; g.lineWidth=lw||1.5; g.stroke(); } };
    const boden=(fn)=>{ g.save(); g.setTransform(f*T*0.5,f*T*0.25,-f*T*0.5,f*T*0.25,f*k.ex,f*k.ey); fn(); g.restore(); };   // Ebene (x,y) in Metern
    const muster=(im,breite,x0,y0,w,h)=>{ if(!im)return false; g.save(); const s=breite/im.naturalWidth; g.translate(x0,y0); g.scale(s,s); g.fillStyle=g.createPattern(im,"repeat"); g.fillRect(0,0,w/s,h/s); g.restore(); return true; };
    g.fillStyle="#140c09"; g.fillRect(0,0,W,H);
    const wx=-(k.halbX+WI.WAND_X), wy=WI.WAND_Y, weit=26;
    boden(()=>{
      g.fillStyle="#6a4a30"; g.fillRect(wx,wy,weit,weit);
      muster(wiBild("boden"),1.6,wx,wy,weit,weit);
      g.fillStyle="rgba(48,18,6,.50)"; g.fillRect(wx,wy,weit,weit);
      const rx=k.L/2+0.7, ry=2.0;                                   // Teppich unter Tafel und Hockern
      g.fillStyle="rgba(100,22,24,.92)"; g.fillRect(-rx,-ry,2*rx,2*ry);
      g.strokeStyle="#d9a94a"; g.lineWidth=0.08; g.strokeRect(-rx+0.12,-ry+0.12,2*rx-0.24,2*ry-0.24);
      g.strokeStyle="rgba(217,169,74,.45)"; g.lineWidth=0.03; g.strokeRect(-rx+0.3,-ry+0.3,2*rx-0.6,2*ry-0.6);
      const gr=g.createRadialGradient(0,0,0.5,0,0,8); gr.addColorStop(0,"rgba(255,206,130,.20)"); gr.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=gr; g.fillRect(-8,-8,16,16);
    });
    // Zwei Rueckwaende (Ecke links hinter der Tafel)
    const wand=(von,bis,farbe)=>{
      const a=pt(von[0],von[1],0), b=pt(bis[0],bis[1],0), a1=pt(von[0],von[1],WI.WAND), b1=pt(bis[0],bis[1],WI.WAND);
      poly([a,b,b1,a1],"#3a241c");
      const stein=wiBild("stein");
      if(stein){ g.save(); g.beginPath(); [a,b,b1,a1].forEach((p,i)=>i?g.lineTo(p[0],p[1]):g.moveTo(p[0],p[1])); g.closePath(); g.clip();
        const len=Math.hypot(bis[0]-von[0],bis[1]-von[1]), ux=(b[0]-a[0])/len, uy=(b[1]-a[1])/len;
        g.setTransform(f*ux,f*uy,0,-f*T,f*a[0],f*a[1]); muster(stein,3.4*T/1,0,0,len,WI.WAND); g.restore(); }
      poly([a,b,b1,a1],farbe);
      poly([a1,b1,pt(bis[0],bis[1],WI.WAND+0.1),pt(von[0],von[1],WI.WAND+0.1)],"#6a4526","#1d1007",1);
      poly([a,b,pt(bis[0],bis[1],0.14),pt(von[0],von[1],0.14)],"#2a190f");
    };
    wand([wx,wy],[wx+weit,wy],"rgba(26,10,8,.45)");
    wand([wx,wy],[wx,wy+weit],"rgba(8,4,3,.62)");
    // Banner in den Vereinsfarben, Wimpel
    const banner=(x,y,laengs,farbe)=>{ const d=(o,z)=>laengs?pt(x+o,y,z):pt(x,y+o,z);
      poly([d(0,1.34),d(0.7,1.34),d(0.7,0.52),d(0.35,0.36),d(0,0.52)],farbe,"#1d1007",1.5);
      const m=d(0.35,0.92); g.fillStyle="rgba(255,246,224,.55)"; g.beginPath(); g.arc(m[0],m[1],T*0.09,0,6.2832); g.fill(); };
    for(const x of [wx+1.0,wx+4.6,wx+8.2,wx+11.8]){ banner(x,wy,true,farben[x<wx+6?0:1]); }
    for(const y of [wy+1.4,wy+4.4]){ banner(wx,y,false,farben[0]); }
    const wim=wiBild("wimpel");
    if(wim)for(let x=wx+2.2;x<wx+14;x+=3.6){ const p=pt(x,wy,1.42), w=T*1.5; g.drawImage(wim,p[0]-w/2,p[1]-w*0.06,w,w*wim.naturalHeight/wim.naturalWidth); }
    // Publikum hinter einem Gelaender vor den Waenden
    const reihe=(punkt,von,bis,schritt,saat)=>{ g.save(); g.globalAlpha=0.7; for(let s=von,i=0;s<bis;s+=schritt,i++){ const im=wiBild("pub_a"); if(!im)break; const p=punkt(s+kernHash(i,saat,7)*0.4), w=T*1.0, h=w*im.naturalHeight/im.naturalWidth; g.drawImage(im,p[0]-w/2,p[1]-h,w,h); } g.restore(); };
    reihe((s)=>pt(s,wy+0.55,0.06),wx+1.6,wx+16,2.3,1);
    reihe((s)=>pt(wx+0.55,s,0.06),wy+2.0,wy+11,2.3,2);
    const zaun=(a,b)=>{ const len=Math.hypot(b[0]-a[0],b[1]-a[1]), n=Math.max(2,Math.round(len/1.3));
      g.strokeStyle="#5b3a20"; g.lineWidth=Math.max(2,T*0.045); g.lineCap="round";
      for(let i=0;i<=n;i++){ const x=a[0]+(b[0]-a[0])*i/n, y=a[1]+(b[1]-a[1])*i/n, u=pt(x,y,0), o=pt(x,y,0.3); g.beginPath(); g.moveTo(u[0],u[1]); g.lineTo(o[0],o[1]); g.stroke(); }
      const p=pt(a[0],a[1],0.3), q=pt(b[0],b[1],0.3); g.beginPath(); g.moveTo(p[0],p[1]); g.lineTo(q[0],q[1]); g.stroke(); };
    zaun([wx+0.95,wy+0.95],[wx+16,wy+0.95]); zaun([wx+0.95,wy+0.95],[wx+0.95,wy+11]);
    // Randdunkel
    const vg=g.createRadialGradient(W/2,H*0.55,H*0.45,W/2,H*0.55,W*0.62); vg.addColorStop(0,"rgba(0,0,0,0)"); vg.addColorStop(1,"rgba(0,0,0,.55)");
    g.fillStyle=vg; g.fillRect(0,0,W,H);
    return c;
  }

  // ---------------- Figuren ----------------
  // Masse der Figur (Kopf und Fuss relativ zum Zeichenpunkt), einmal je Teilnehmer und Blick aus der Silhouette gemessen.
  function wiMass(u,sicht){
    let m=wiSt.mass.get(u); if(m)return m;
    m={oben:-60,unten:-3,breit:36};
    try{
      if(!wiSt.flaeche){ const c=document.createElement("canvas"); c.width=200; c.height=200; wiSt.flaeche=c.getContext("2d",{willReadFrequently:true}); }
      const g=wiSt.flaeche; g.setTransform(1,0,0,1,0,0); g.clearRect(0,0,200,200); g.imageSmoothingEnabled=false; g.translate(100,150);
      zeichneSprite(g,sicht,0,-19,true);
      const d=g.getImageData(0,0,200,200).data; let o=-1,un=-1;
      for(let y=0;y<200;y++){ let n=0; for(let x=60;x<140;x++)if(d[(y*200+x)*4+3]>200)n++; if(n>3){ if(o<0)o=y; un=y; } }
      let l=200,r=0; for(let x=0;x<200;x++){ let n=0; for(let y=0;y<200;y++)if(d[(y*200+x)*4+3]>200)n++; if(n>3){ if(x<l)l=x; r=x; } }
      // Erst merken, wenn der Figuren-Satz wirklich geladen ist, sonst misst man den Ersatz-Koerper dauerhaft.
      if(o>=0){ m={oben:o-150,unten:un-150,breit:Math.max(1,r-l+1)}; if(pixelFigurBereit(u.n))wiSt.mass.set(u,m); }
    }catch(e){}
    return m;
  }
  // Sicht-Objekt: Blick ueber den Tisch (hinten nach Suedwesten, vorn nach Nordosten). Nie ein Feld am Teilnehmer.
  function wiSicht(u,vorn){
    let s=wiSt.sicht.get(u); if(!s){ s=Object.create(u); wiSt.sicht.set(u,s); }
    s.vx=0; s.vy=0; s.lunge=0; s.vizAniPhase=null; s.vizArt=null; s.vizJubel=u.vizJubel;
    s.vizBlick=vorn?3:1; s.vizBlick8=vorn?7:3;
    return s;
  }
  function wiHocker(k,x,y){
    const p=wiP(k,x,y,0), q=wiP(k,x,y,WI.HOCKER), r=k.T*0.2;
    ctx.fillStyle="rgba(0,0,0,.38)"; ctx.beginPath(); ctx.ellipse(p[0],p[1],r*1.35,r*0.68,0,0,6.2832); ctx.fill();
    ctx.fillStyle="#4a2e18"; ctx.fillRect(q[0]-r*0.75,q[1],r*1.5,p[1]-q[1]);
    ctx.fillStyle="#8a5b2e"; ctx.strokeStyle="#2a1a0c"; ctx.lineWidth=1.2; ctx.beginPath(); ctx.ellipse(q[0],q[1],r,r*0.5,0,0,6.2832); ctx.fill(); ctx.stroke();
  }
  // Sitzende Figur: die vorhandene Stehpose sinkt um den Unterkoerper ab und wird an der Sitzflaeche abgeschnitten.
  function wiEsser(k,u,x,vorn,farbe,fuehrt){
    const y=vorn?WI.SITZ:-WI.SITZ, sicht=wiSicht(u,vorn), m=wiMass(u,sicht);
    const s=Math.min(k.fig,k.T*WI.FIGH/Math.max(1,m.unten-m.oben),k.T*WI.FIGB/Math.max(1,m.breit));
    const boden=wiP(k,x,y,0), sitz=wiP(k,x,y,WI.HOCKER);
    ctx.strokeStyle=fuehrt?"#ffd45a":farbe; ctx.lineWidth=fuehrt?3.2:2; ctx.beginPath(); ctx.ellipse(boden[0],boden[1],k.T*0.34,k.T*0.17,0,0,6.2832); ctx.stroke();
    wiHocker(k,x,y);
    const hoch=(m.unten-m.oben)*s, fussY=sitz[1]+hoch*0.28;                  // 28 % der Figur (Beine) liegen unter der Sitzflaeche
    ctx.save(); ctx.beginPath(); ctx.rect(boden[0]-k.T,0,2*k.T,sitz[1]+k.T*0.04); ctx.clip();
    ctx.translate(boden[0],fussY-m.unten*s); ctx.scale(s,s);
    zeichneSprite(ctx,sicht,0,-19,true);
    ctx.restore();
    return {x:boden[0],kopf:fussY-hoch,boden:boden[1]};
  }

  // ---------------- Tafel und Band ----------------
  function wiPoly(pts,fill,stroke,lw){ ctx.beginPath(); pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1])); ctx.closePath(); if(fill){ ctx.fillStyle=fill; ctx.fill(); } if(stroke){ ctx.strokeStyle=stroke; ctx.lineWidth=lw||1.2; ctx.stroke(); } }
  function wiTafel(k){
    const x0=-k.L/2, x1=k.L/2, y0=-WI.HALB, y1=WI.HALB, z=WI.HOCH, p=(x,y,zz)=>wiP(k,x,y,zz);
    wiPoly([p(x0,y1,0),p(x1,y1,0),p(x1+0.3,y1+0.3,0),p(x0+0.3,y1+0.3,0)],"rgba(0,0,0,.30)");
    wiPoly([p(x0,y1,z),p(x1,y1,z),p(x1,y1,0.12),p(x0,y1,0.12)],"#7a2528","#3a1012");           // Tischtuch vorn
    wiPoly([p(x1,y0,z),p(x1,y1,z),p(x1,y1,0.12),p(x1,y0,0.12)],"#54181b","#3a1012");           // rechte Stirnseite
    for(let x=x0+0.2;x<x1;x+=0.55){ wiPoly([p(x,y1,0.12),p(x+0.28,y1,0.12),p(x+0.14,y1,0.03)],"#d9a94a"); }
    wiPoly([p(x0,y0,z),p(x1,y0,z),p(x1,y1,z),p(x0,y1,z)],"#e8dcb6","#a98c4e",1.6);             // Platte
  }
  function wiBand(k){
    const x0=-k.L/2+0.15, x1=k.L/2-0.15, z=WI.HOCH+0.02, b=0.2, p=(x,y,zz)=>wiP(k,x,y,zz==null?z:zz);
    wiPoly([p(x0,-b),p(x1,-b),p(x1,b),p(x0,b)],"#2c2f36","#12141a",1.4);
    ctx.strokeStyle="rgba(190,200,215,.35)"; ctx.lineWidth=1.2;
    for(let x=x0+0.12;x<x1;x+=0.26){ const a=p(x,-b+0.03), c=p(x,b-0.03); ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(c[0],c[1]); ctx.stroke(); }
    for(const y of [-b,b]){ const a=p(x0,y), c=p(x1,y); ctx.strokeStyle="#c9a35a"; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(a[0],a[1]); ctx.lineTo(c[0],c[1]); ctx.stroke(); }
    for(const x of [x0,x1]){ const q=p(x,0); ctx.fillStyle="#59606c"; ctx.strokeStyle="#12141a"; ctx.lineWidth=1.4; ctx.beginPath(); ctx.ellipse(q[0],q[1],k.T*0.14,k.T*0.1,0.46,0,6.2832); ctx.fill(); ctx.stroke(); }
  }
  // Teller mit dem Gericht des Tages (Pfannkuchen haben ein Bild, sonst gezeichneter Platzhalter).
  function wiTeller(k,x,y,z){
    const q=wiP(k,x,y,z), r=k.T*0.17;
    ctx.fillStyle="rgba(0,0,0,.28)"; ctx.beginPath(); ctx.ellipse(q[0],q[1]+1.5,r,r*0.52,0,0,6.2832); ctx.fill();
    const bild=(wettessenMenuWahl.n==="Pfannkuchen"&&aDa("wettessen_teller_normal"))?aBild.wettessen_teller_normal:null;
    if(bild){ ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(bild,q[0]-r*1.15,q[1]-r*1.05,r*2.3,r*1.44); ctx.restore(); return; }
    ctx.fillStyle="#f4efe3"; ctx.strokeStyle="#9a8f78"; ctx.lineWidth=1; ctx.beginPath(); ctx.ellipse(q[0],q[1],r,r*0.5,0,0,6.2832); ctx.fill(); ctx.stroke();
    ctx.fillStyle=wettessenMenuWahl.servFarbe; ctx.strokeStyle="rgba(0,0,0,.4)";
    for(const [dx,dy] of [[-0.32,0.02],[0.3,0.06],[0,-0.14],[0.02,0.16]]){ ctx.beginPath(); ctx.ellipse(q[0]+dx*r,q[1]+dy*r-r*0.1,r*0.3,r*0.17,0,0,6.2832); ctx.fill(); ctx.stroke(); }
  }
  function wiBildAmBoden(k,name,x,y,hoch,z){
    const im=wiBild(name); if(!im)return null; const q=wiP(k,x,y,z||0), h=hoch*k.T, w=h*im.naturalWidth/im.naturalHeight;
    ctx.save(); ctx.imageSmoothingEnabled=false; ctx.drawImage(im,q[0]-w/2,q[1]-h*0.94,w,h); ctx.restore(); return {x:q[0],y:q[1],w,h};
  }

  // ---------------- Schilder ----------------
  function wiStandSchild(x,y,u,fuehrt){
    const txt=wettessenWuerstchenText(wettessenWuerstchen(wettessenAnzeigeSumme(u)))+" "+wettessenMenuWahl.einheit;
    ctx.font="800 11px 'Barlow Condensed','Roboto Condensed','Arial Narrow',sans-serif";
    const w=ctx.measureText(txt).width+12;
    ctx.fillStyle="rgba(10,6,4,.88)"; wettRundrect(x-w/2,y-7,w,14,4); ctx.fill();
    ctx.strokeStyle=fuehrt?"#ffd45a":"rgba(242,193,78,.45)"; ctx.lineWidth=fuehrt?1.6:1; ctx.stroke();
    ctx.fillStyle=fuehrt?"#ffd45a":"#f4ead0"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.fillText(txt,x,y+0.5);
  }

  function wettessenIsoZeichnen(art){
    wiBilderStart();
    const k=wiLage(); if(!k)return;
    const farben=[css("--home"),css("--away")];
    const f=(typeof cvScharf!=="undefined"&&cvScharf&&cvScharf.faktor)?cvScharf.faktor():1;
    const schluessel=[k.n,farben.join(),wiSt.fertig,f.toFixed(3)].join("|");
    if(!wiSt.bake||wiSt.schluessel!==schluessel){ wiSt.bake=wiBacken(k,farben); wiSt.schluessel=schluessel; }
    ctx.drawImage(wiSt.bake,0,0,W,H);
    const rang=[...TEILNEHMER].sort((a,b)=>wettessenAnzeigeSumme(b)-wettessenAnzeigeSumme(a));
    const vorn=(rang[0]&&wettessenAnzeigeSumme(rang[0])>0)?rang[0]:null;
    const schilder=[];
    // hintere Reihe (Heim), von hinten nach vorn
    k.paare.forEach((p,i)=>{ const u=p.heim; if(!u)return; const x=wiSitzX(k,i), q=wiEsser(k,u,x,false,farben[0],u===vorn); schilder.push({u,x:q.x,y:q.kopf-8,farbe:farben[0],fuehrt:u===vorn,oben:true}); });
    wiBildAmBoden(k,"eimer",-k.L/2-0.75,0.2,0.62);
    wiTafel(k);
    // Teller vor den hinteren Essern, Band, Flaschen, Teller vor den vorderen
    k.paare.forEach((p,i)=>{ if(p.heim)wiTeller(k,wiSitzX(k,i)-0.05,-0.47,WI.HOCH); });
    wiBand(k);
    for(const x of [-k.L/2+0.22,k.L/2-0.22])wiBildAmBoden(k,"flaschen",x,0.42,0.34,WI.HOCH);
    for(let x=-k.halbX-0.1,i=0;x<k.halbX+0.4;x+=1.05,i++)wiTeller(k,x,0,WI.HOCH+0.03);
    k.paare.forEach((p,i)=>{ if(p.gast)wiTeller(k,wiSitzX(k,i)+0.12,0.47,WI.HOCH); });
    k.paare.forEach((p,i)=>{ const u=p.gast; if(!u)return; const x=wiSitzX(k,i), q=wiEsser(k,u,x,true,farben[1],u===vorn); schilder.push({u,x:q.x,y:q.boden+k.T*0.2,farbe:farben[1],fuehrt:u===vorn,oben:false}); });
    // Menueschild mit dem Gericht des Tages am Tischende
    const sb=wiBildAmBoden(k,"schild",k.L/2+0.9,-0.3,0.95);
    if(sb){ ctx.fillStyle="#f4efe3"; ctx.textAlign="center"; ctx.textBaseline="middle"; ctx.font="700 9px 'RaniraSeason',Georgia,serif"; ctx.fillText("HEUTE",sb.x,sb.y-sb.h*0.70);
      ctx.font="800 10px 'RaniraSeason',Georgia,serif"; ctx.fillText(wettessenMenuWahl.n,sb.x,sb.y-sb.h*0.54,sb.w*0.6); }
    // Namen und Staende zuletzt, damit nichts sie verdeckt
    for(const s of schilder){
      zeichneWettessenNameChip(s.x,s.oben?s.y-15:s.y,s.u.n,s.farbe);
      wiStandSchild(s.x,s.oben?s.y:s.y+15,s.u,s.fuehrt);
    }
    zeichneWettessenBand(rang[0]||null,rang[1]||null,art);
    zeichneWettessenCountdown(art);
  }
  function sondenWettessenIso(){ return {
    // Ansicht umschalten ("iso" oder "alt"), nur fuer diese Seite; ohne Argument nur lesen.
    wettessenIsoQa:(v)=>{ if(v!=null){ wiAn=v==="iso"; try{ draw(); }catch(e){} } return wiAn?"iso":"alt"; },
  }; }
  // </hash-aus>
